// src/webhook/gateway.ts
// 🔗 웹훅 게이트웨이
// 외부 시스템(국가법령정보센터, RISS, 커스텀)에서 이벤트 수신

import * as http from "http";
import * as crypto from "crypto";
import { logger } from "../utils/logger";
import { checkAlertRules } from "../services/notification-service";
import { auditLog } from "../security";

const MOD = "Webhook";

// ── 웹훅 핸들러 레지스트리 ──
type WebhookHandler = (payload: any, headers: Record<string, string>) => Promise<{ status: number; body: any }>;

const handlers = new Map<string, { handler: WebhookHandler; secret?: string; description: string }>();

// ── 내장 핸들러 등록 ──
function registerBuiltinHandlers() {
  // 1. 법령 개정 알림 (실제 Discord/Slack 알림 + DB 갱신 트리거)
  register("law-revision", {
    description: "국가법령정보센터 법령 개정 웹훅",
    // 이 핸들러는 법령 DB 재구축(npx tsx)을 띄우므로 서명이 필요하다.
    secret: process.env.LAW_WEBHOOK_SECRET,
    handler: async (payload) => {
      const lawName = payload.lawName || "알 수 없음";
      const revDate = payload.revisionDate || new Date().toISOString().slice(0, 10);
      logger.info(MOD, `법령 개정 수신: ${lawName} (${revDate})`);

      // 1) 알림 규칙 체크 → Discord/Slack 자동 알림
      checkAlertRules({ type: "law_revision", ...payload });

      // 2) 직접 알림 발송 (알림 규칙과 별개로 항상 발송)
      try {
        const { sendNotification } = await import("../services/notification-service");
        await sendNotification({
          title: `⚖️ 법령 개정: ${lawName}`,
          message: `시행일: ${revDate}\n${payload.summary || "상세 내용은 법제처에서 확인하세요."}`,
          channel: "all",
          priority: "high",
        });
      } catch (e: any) {
        logger.warn(MOD, `알림 발송 실패: ${e.message}`);
      }

      // 3) 법령 DB 갱신 트리거 (비동기)
      if (payload.autoRebuild !== false) {
        logger.info(MOD, "법령 DB 갱신 예약 (백그라운드)");
        import("child_process").then(({ exec }) => {
          exec("npx tsx scripts/update-law-db.ts", { cwd: process.cwd() }, (err) => {
            if (err) logger.error(MOD, `DB 갱신 실패: ${err.message}`);
            else logger.info(MOD, "법령 DB 갱신 완료");
          });
        }).catch(() => {});  // nextsast:ignore KR-GOV-KISA-4-03-EXCEPT-001 — 의도적으로 무시하는 정리 경로 catch
      }

      auditLog("webhook_law_revision", { lawName, revisionDate: revDate });
      return { status: 200, body: { received: true, event: "law_revision", lawName, revisionDate: revDate } };
    },
  });

  // 2. RISS 학술자료 알림
  register("riss-alert", {
    description: "RISS 신규 학술자료 키워드 알림",
    handler: async (payload) => {
      logger.info(MOD, `RISS 알림: "${payload.keyword}" 신규 ${payload.count}건`);
      auditLog("webhook_riss", { keyword: payload.keyword, count: payload.count });
      return { status: 200, body: { received: true, event: "riss_alert", count: payload.count } };
    },
  });

  // 3. 교육 시스템 연동
  register("education-system", {
    description: "교육 관리 시스템 이벤트 (수강신청, 수료 등)",
    handler: async (payload) => {
      const eventType = payload.event || "unknown";
      logger.info(MOD, `교육 이벤트: ${eventType}`);

      if (eventType === "enrollment_deadline") {
        checkAlertRules({ type: "education_deadline", event: payload });
      }

      auditLog("webhook_education", { event: eventType, data: payload });
      return { status: 200, body: { received: true, event: eventType } };
    },
  });

  // 4. GitHub (CI/CD 결과)
  register("github", {
    description: "GitHub Actions 빌드/배포 결과",
    secret: process.env.GITHUB_WEBHOOK_SECRET,
    handler: async (payload, headers) => {
      const event = headers["x-github-event"] || "push";
      logger.info(MOD, `GitHub ${event}: ${payload.repository?.full_name || ""}`);

      if (event === "workflow_run" && payload.workflow_run?.conclusion === "failure") {
        checkAlertRules({ type: "ci_failure", repo: payload.repository?.name, workflow: payload.workflow_run?.name });
      }

      return { status: 200, body: { received: true, event } };
    },
  });

  // 5. 범용 (커스텀 웹훅)
  register("custom", {
    description: "범용 커스텀 웹훅 (JSON payload)",
    handler: async (payload) => {
      logger.info(MOD, `커스텀 웹훅: ${JSON.stringify(payload).slice(0, 100)}`);
      auditLog("webhook_custom", payload);
      return { status: 200, body: { received: true } };
    },
  });
}

// ── 핸들러 등록 ──
export function register(id: string, opts: { handler: WebhookHandler; secret?: string; description: string }) {
  handlers.set(id, opts);
}

// ── HTTP 요청 처리 ──
export function handleWebhookRoute(req: http.IncomingMessage, res: http.ServerResponse, url: URL): boolean {
  // /webhook/:id 패턴
  const match = url.pathname.match(/^\/webhook\/([a-z0-9-]+)$/);
  if (!match) return false;

  const webhookId = match[1];

  // GET /webhook — 목록
  if (url.pathname === "/webhook" && req.method === "GET") {
    res.setHeader("Content-Type", "application/json");
    res.writeHead(200);
    const list = [...handlers.entries()].map(([id, h]) => ({ id, description: h.description, url: `/webhook/${id}` }));
    res.end(JSON.stringify(list));
    return true;
  }

  // POST /webhook/:id
  if (req.method !== "POST") {
    res.writeHead(405);
    res.end(JSON.stringify({ error: "POST only" }));
    return true;
  }

  const entry = handlers.get(webhookId);
  if (!entry) {
    res.writeHead(404);
    res.end(JSON.stringify({ error: `웹훅 없음: ${webhookId}` }));
    return true;
  }

  let body = "";
  req.on("data", (chunk) => (body += chunk));
  req.on("end", async () => {
    try {
      // 시크릿 검증
      if (entry.secret) {
        const sig = req.headers["x-hub-signature-256"] as string || req.headers["x-signature"] as string;
        if (!verifySignature(body, entry.secret, sig)) {
          logger.warn(MOD, `서명 검증 실패: ${webhookId}`);
          auditLog("webhook_auth_fail", { webhookId });
          res.writeHead(401);
          res.end(JSON.stringify({ error: "Invalid signature" }));
          return;
        }
      }

      const payload = JSON.parse(body);
      const headers: Record<string, string> = {};
      for (const [k, v] of Object.entries(req.headers)) {
        if (typeof v === "string") headers[k] = v;
      }

      const result = await entry.handler(payload, headers);
      res.setHeader("Content-Type", "application/json");
      res.writeHead(result.status);
      res.end(JSON.stringify(result.body));
    } catch (e: any) {
      logger.error(MOD, `웹훅 처리 오류 [${webhookId}]: ${e.message}`);
      res.writeHead(500);
      res.end(JSON.stringify({ error: e.message }));
    }
  });

  return true;
}

// ── HMAC 서명 검증 ──
function verifySignature(body: string, secret: string, signature?: string): boolean {
  if (!signature) return false;
  const expected = "sha256=" + crypto.createHmac("sha256", secret).update(body).digest("hex");
  // 길이가 다르면 timingSafeEqual 이 예외를 던진다 — 401 로 끝나도록 먼저 걸러낸다.
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// ── 초기화 ──
export function initWebhookGateway() {
  registerBuiltinHandlers();
  logger.info(MOD, `🔗 웹훅 게이트웨이: ${handlers.size}개 엔드포인트`);
}
