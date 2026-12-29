// src/dashboard/server.ts
// 🖥️ 웹 대시보드 서버 (Express + SSE 실시간 로그)
import * as http from "http";
import * as fs from "fs";
import * as path from "path";
import { config, getAvailableServices } from "../utils/config";
import { getStats } from "../utils/stats";
import { logger } from "../utils/logger";
import { handleAdminRoute } from "./admin-api";
import { handleWebhookRoute, initWebhookGateway } from "../webhook/gateway";
import { handleMonitoringRoute } from "../services/monitoring-service";
import { handleApiDocsRoute } from "./api-docs";
import { serveDashboardV2 } from "./dashboard-v2";
import { accessControlEnabled, hasAdminAccess, handleAdminLogin, needsAdminAccess, denyAdminAccess } from "./access";

const MOD = "Dashboard";
const PORT = parseInt(process.env.DASHBOARD_PORT || "3000");

// SSE 클라이언트 목록 (실시간 로그 스트리밍)
const sseClients: http.ServerResponse[] = [];

// 로그 버퍼 (최근 200줄)
const logBuffer: string[] = [];
const MAX_LOG_LINES = 200;

export function pushLog(level: string, module: string, message: string) {
  const entry = JSON.stringify({
    time: new Date().toISOString(),
    level,
    module,
    message,
  });
  logBuffer.push(entry);
  if (logBuffer.length > MAX_LOG_LINES) logBuffer.shift();

  // SSE 브로드캐스트
  for (const client of sseClients) {
    try {
      client.write(`data: ${entry}\n\n`);
    } catch (_) { /* non-critical */ }
  }
}

export function startDashboard() {
  const server = http.createServer(async (req, res) => {  // nextsast:ignore ULTRA-TLS-002 — 로컬 대시보드 HTTP 서버(내부 전용) — 외부 노출 서비스 아님
    const url = new URL(req.url || "/", `http://localhost:${PORT}`);

    // CORS
    res.setHeader("Access-Control-Allow-Origin", "*");  // nextsast:ignore ULTRA-FW-002 — 로컬 관리자 대시보드 CORS 허용 — 관리자 API는 ADMIN_API_TOKEN 쿠키 게이트
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Admin-Token, Authorization");
    if (req.method === "OPTIONS") { res.writeHead(200); res.end(); return; }

    // 로그인: /dashboard?token=<ADMIN_API_TOKEN> → 쿠키를 심고 토큰을 주소에서 지운다
    if (handleAdminLogin(req, res, url)) return;

    // 관리자 API·대화 이력: ADMIN_API_TOKEN 이 맞아야 통과한다. 미설정이면 403 으로 닫는다.
    if (needsAdminAccess(url.pathname) && !hasAdminAccess(req)) {
      denyAdminAccess(req, res);
      return;
    }

    // ── 관리자 API ──
    if (url.pathname.startsWith("/api/admin") || url.pathname === "/admin") {
      if (handleAdminRoute(req, res, url)) return;
    }

    // ── 웹훅 게이트웨이 ──
    if (url.pathname.startsWith("/webhook")) {
      if (handleWebhookRoute(req, res, url)) return;
    }

    // ── 모니터링 ──
    if (url.pathname === "/metrics" || url.pathname.startsWith("/health")) {
      if (handleMonitoringRoute(req, res, url)) return;
    }

    // ── 대화 이력 API ──
    if (url.pathname === "/api/history") {
      try {
        const exp = await import("../services/export-service");
        const q = url.searchParams.get("q") || "";
        const format = url.searchParams.get("format") || "json";
        const conversations = exp.searchConversations(q, { limit: 50 });
        if (format === "csv") {
          res.writeHead(200, { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=history.csv" });
          res.end(exp.exportToCSV(conversations));
        } else if (format === "md") {
          res.writeHead(200, { "Content-Type": "text/markdown; charset=utf-8", "Content-Disposition": "attachment; filename=history.md" });
          res.end(exp.exportToMarkdown(conversations));
        } else {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(exp.exportToJSON(conversations));
        }
      } catch (e: any) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify([]));
      }
      return;
    }

    // ── 플러그인 API ──
    // ── 피드백 API ──
    if (url.pathname === "/api/feedback" && req.method === "POST") {
      let body = "";
      req.on("data", (c) => body += c);
      req.on("end", async () => {
        try {
          const { rating, comment, query, response } = JSON.parse(body);
          const fb = await import("../services/feedback-service");
          fb.recordFeedback({
            userId: "web-user", channelId: "dashboard",
            query: query || "", response: response || "",
            agentType: "general", rating: rating || 3,
            comment, toolsUsed: [],
          });
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: true }));
        } catch (e: any) {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: false, error: e.message }));
        }
      });
      return;
    }

    // ── 비용 통계 API ──
    if (url.pathname === "/api/cost") {
      try {
        const { getCostStats } = await import("../services/cost-optimizer");
        const { getCacheStats } = await import("../services/smart-cache");
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ cost: getCostStats(), cache: getCacheStats() }));
      } catch (e: any) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ cost: {}, cache: {} }));
      }
      return;
    }

    // ── 월간 리포트 API ──
    if (url.pathname === "/api/report") {
      try {
        const { generateMonthlyReport } = await import("../services/monthly-report");
        const month = url.searchParams.get("month") ? parseInt(url.searchParams.get("month")!) : undefined;
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ report: generateMonthlyReport(undefined, month) }));
      } catch (e: any) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: e.message }));
      }
      return;
    }

    // ── 체크리스트 API ──
    if (url.pathname === "/api/checklist") {
      try {
        const { getMonthlyChecklist, getQuarterlyChecklist, getAnnualCalendar } = await import("../services/checklist-service");
        const type = url.searchParams.get("type") || "monthly";
        const month = url.searchParams.get("month") ? parseInt(url.searchParams.get("month")!) : undefined;
        let result = "";
        if (type === "quarterly") result = getQuarterlyChecklist(month ? Math.ceil(month / 3) : undefined);
        else if (type === "annual") result = getAnnualCalendar();
        else result = getMonthlyChecklist(month);
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ checklist: result }));
      } catch (e: any) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: e.message }));
      }
      return;
    }

    // ── 이관 계산 API ──
    if (url.pathname === "/api/transfer") {
      try {
        const { calculateTransfer, formatTransferResult } = await import("../services/transfer-calculator");
        const year = parseInt(url.searchParams.get("year") || "2020");
        const period = url.searchParams.get("period") || "5년";
        const result = calculateTransfer(year, period as any);
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ result, formatted: formatTransferResult(result) }));
      } catch (e: any) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: e.message }));
      }
      return;
    }

    // ── 기관 검색 API ──
    if (url.pathname === "/api/directory") {
      try {
        const dir = await import("../services/directory-service");
        const q = url.searchParams.get("q") || "";
        const results = q ? dir.searchInstitutions(q) : dir.getAllInstitutions();
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ count: results.length, institutions: results }));
      } catch (e: any) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: e.message }));
      }
      return;
    }

    // ── 배치 법령 질의 API ──
    if (url.pathname === "/api/batch/law" && req.method === "POST") {
      let body = "";
      req.on("data", (c) => body += c);
      req.on("end", async () => {
        try {
          const { queries } = JSON.parse(body); // [{ query: string, limit?: number }]
          if (!Array.isArray(queries) || queries.length === 0) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "queries 배열이 필요합니다" }));
            return;
          }
          if (queries.length > 20) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "최대 20개 질의까지 가능합니다" }));
            return;
          }
          const { searchLaw } = await import("../services/law-vector-db");
          const results = queries.map((q: any) => ({
            query: q.query,
            results: searchLaw(q.query, q.limit || 3),
          }));
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ total: results.length, results }));
        } catch (e: any) {
          res.writeHead(500, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: e.message }));
        }
      });
      return;
    }

    if (url.pathname === "/api/plugins") {
      try {
        const pm = await import("../plugins/plugin-manager");
        if (req.method === "GET") {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(pm.listPlugins()));
        } else if (req.method === "POST") {
          let body = "";
          req.on("data", (c) => body += c);
          req.on("end", () => {
            const { action, id } = JSON.parse(body);
            if (action === "reload") pm.reloadPlugin(id);
            else if (action === "reload-all") pm.reloadAllPlugins();
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ ok: true, plugins: pm.listPlugins() }));
          });
        }
      } catch (e: any) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify([]));
      }
      return;
    }

    // ── SSE 스트리밍 채팅 API ──
    if (url.pathname === "/api/chat/stream" && req.method === "POST") {
      let body = "";
      req.on("data", (c) => body += c);
      req.on("end", async () => {
        try {
          const { channelId, message } = JSON.parse(body);
          res.writeHead(200, {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "Access-Control-Allow-Origin": "*",  // nextsast:ignore ULTRA-FW-002 — 로컬 관리자 대시보드·공개 읽기 API의 CORS 허용(자격 증명 없음) — 관리자 API는 ADMIN_API_TOKEN 게이트
          });
          const { processMessageStream } = await import("../ai-engine");
          for await (const chunk of processMessageStream(channelId || "web-dashboard", message)) {
            res.write(`data: ${JSON.stringify(chunk)}\n\n`);
          }
          res.end();
        } catch (e: any) {
          res.writeHead(500);
          res.end(JSON.stringify({ error: e.message }));
        }
      });
      return;
    }

    // ── 지식그래프 API ──
    if (url.pathname === "/api/graph") {
      try {
        const { getVisualizationData } = await import("../services/knowledge-graph");
        const filterStr = url.searchParams.get("type") || undefined;
        const data = getVisualizationData(filterStr ? { type: filterStr } : undefined);
        res.setHeader("Content-Type", "application/json");
        res.writeHead(200);
        res.end(JSON.stringify(data));
      } catch (e: any) {
        res.writeHead(500);
        res.end(JSON.stringify({ error: e.message }));
      }
      return;
    }

    // ── 시나리오 가이드 API ──
    if (url.pathname === "/api/scenario") {
      try {
        const { getScenario, listScenarios } = await import("../services/scenario-engine");
        const id = url.searchParams.get("id");
        const result = id ? getScenario(id) : listScenarios();
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.writeHead(200);
        res.end(JSON.stringify({ content: result }));
      } catch (e: any) {
        res.writeHead(500);
        res.end(JSON.stringify({ error: e.message }));
      }
      return;
    }

    // ── 컴플라이언스 점검 API ──
    if (url.pathname === "/api/compliance") {
      try {
        const { runComplianceCheck, formatComplianceReport } = await import("../services/compliance-checker");
        const report = runComplianceCheck(
          [{ name: "2018 회의록", year: 2018, period: "5년" }, { name: "2015 계약서", year: 2015, period: "10년" }],
          [],
          [{ name: "인사기록", classifiedDate: "2018-01-01" }]
        );
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.writeHead(200);
        res.end(JSON.stringify({ report, formatted: formatComplianceReport(report) }));
      } catch (e: any) {
        res.writeHead(500);
        res.end(JSON.stringify({ error: e.message }));
      }
      return;
    }

    // ── 학습 경로 API ──
    if (url.pathname === "/api/learning") {
      try {
        const { generateLearningPath, formatLearningPath } = await import("../services/learning-path");
        const level = (url.searchParams.get("level") || "입문") as any;
        const path = generateLearningPath(level);
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.writeHead(200);
        res.end(JSON.stringify({ path, formatted: formatLearningPath(path) }));
      } catch (e: any) {
        res.writeHead(500);
        res.end(JSON.stringify({ error: e.message }));
      }
      return;
    }

    // ── 명령어 레퍼런스 API ──
    if (url.pathname === "/api/commands") {
      try {
        const { getCommandReference } = await import("../services/command-reference");
        const platform = url.searchParams.get("platform") || "all";
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.writeHead(200);
        res.end(JSON.stringify(getCommandReference(platform)));
      } catch (e: any) {
        res.writeHead(500);
        res.end(JSON.stringify({ error: e.message }));
      }
      return;
    }

    // ── API 문서 ──
    if (url.pathname.startsWith("/api/docs") || url.pathname === "/api/openapi.json") {
      if (handleApiDocsRoute(req, res, url)) return;
    }

    // ── 대시보드 v2 ──
    if (url.pathname === "/" || url.pathname === "/dashboard") {
      if (serveDashboardV2(req, res)) return;
    }

    // ── API 라우트 ──
    if (url.pathname === "/api/status") {
      const services = getAvailableServices();
      const stats = getStats();
      const uptime = process.uptime();

      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        bot: { name: config.bot.name, model: config.anthropic.model, uptime: Math.floor(uptime) },
        services,
        stats,
        system: {
          memory: process.memoryUsage(),
          nodeVersion: process.version,
          platform: process.platform,
        },
      }));
      return;
    }

    if (url.pathname === "/api/logs") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(logBuffer.map((l) => JSON.parse(l))));
      return;
    }

    // SSE 실시간 로그 스트림
    if (url.pathname === "/api/logs/stream") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      });
      sseClients.push(res);
      req.on("close", () => {
        const idx = sseClients.indexOf(res);
        if (idx >= 0) sseClients.splice(idx, 1);
      });
      return;
    }

    // ── HTML 대시보드 ──
    if (url.pathname === "/" || url.pathname === "/dashboard") {
      // 토큰이 설정되어 있는데 쿠키가 없으면, 토큰을 붙여 다시 열도록 안내한다.
      if (accessControlEnabled() && !hasAdminAccess(req)) {
        res.writeHead(401, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("관리자 토큰이 필요합니다. /dashboard?token=<ADMIN_API_TOKEN> 으로 여세요.");
        return;
      }
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(getDashboardHTML());
      return;
    }

    res.writeHead(404);
    res.end("Not Found");
  });

  const tryListen = (port: number, retries = 5) => {
    server.listen(port, () => {
      logger.info(MOD, `🖥️ 대시보드: http://localhost:${port}`);
      if (!accessControlEnabled()) {
        logger.warn(MOD, "ADMIN_API_TOKEN 미설정 — /api/admin·/api/history 가 403 으로 잠겨 있습니다. 대시보드를 쓰려면 토큰을 설정하세요.");
      }
    });
    server.on("error", (err: NodeJS.ErrnoException) => {
      if (err.code === "EADDRINUSE" && retries > 0) {
        logger.info(MOD, `포트 ${port} 사용 중 → ${port + 1} 시도`);
        server.removeAllListeners("error");
        tryListen(port + 1, retries - 1);
      } else {
        logger.info(MOD, `대시보드 서버 생략 (${err.code})`);
      }
    });
  };
  tryListen(PORT);

  return server;
}

function getDashboardHTML(): string {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>🏛️ 기록이 대시보드</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@300;400;600;700&family=JetBrains+Mono:wght@400;500&display=swap');
    * { margin: 0; padding: 0; box-sizing: border-box; }
    :root {
      --bg: #0f1117; --surface: #1a1d27; --surface2: #242834;
      --border: #2d3148; --text: #e4e6f0; --text2: #8b8fa8;
      --primary: #4f7cff; --green: #34d399; --red: #f87171;
      --yellow: #fbbf24; --purple: #a78bfa;
    }
    body { font-family: 'Noto Sans KR', sans-serif; background: var(--bg); color: var(--text); min-height: 100vh; }

    .header {
      background: linear-gradient(135deg, #1e2a4a 0%, #162035 100%);
      border-bottom: 1px solid var(--border);
      padding: 20px 32px; display: flex; align-items: center; justify-content: space-between;
    }
    .header h1 { font-size: 20px; font-weight: 700; }
    .header h1 span { color: var(--primary); }
    .header .uptime { color: var(--text2); font-size: 13px; }
    .header .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--green); display: inline-block; margin-right: 6px; animation: pulse 2s infinite; }
    @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }

    .container { max-width: 1400px; margin: 0 auto; padding: 24px; }

    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 24px; }
    .card {
      background: var(--surface); border: 1px solid var(--border); border-radius: 12px;
      padding: 20px; transition: border-color 0.2s;
    }
    .card:hover { border-color: var(--primary); }
    .card .label { font-size: 12px; color: var(--text2); margin-bottom: 8px; text-transform: uppercase; letter-spacing: 1px; }
    .card .value { font-size: 28px; font-weight: 700; }
    .card .sub { font-size: 12px; color: var(--text2); margin-top: 4px; }

    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; }
    @media (max-width: 900px) { .row { grid-template-columns: 1fr; } }

    .panel {
      background: var(--surface); border: 1px solid var(--border); border-radius: 12px;
      padding: 20px; overflow: hidden;
    }
    .panel h2 { font-size: 15px; font-weight: 600; margin-bottom: 16px; display: flex; align-items: center; gap: 8px; }

    .service-list { display: flex; flex-direction: column; gap: 8px; }
    .service-item {
      display: flex; align-items: center; justify-content: space-between;
      padding: 10px 14px; background: var(--surface2); border-radius: 8px;
    }
    .service-item .name { font-size: 14px; }
    .badge { padding: 3px 10px; border-radius: 20px; font-size: 11px; font-weight: 600; }
    .badge.on { background: rgba(52,211,153,0.15); color: var(--green); }
    .badge.off { background: rgba(248,113,113,0.15); color: var(--red); }

    .tool-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 8px; }
    .tool-item {
      padding: 8px 12px; background: var(--surface2); border-radius: 8px;
      font-size: 12px; display: flex; justify-content: space-between;
    }
    .tool-item .count { color: var(--primary); font-weight: 600; font-family: 'JetBrains Mono', monospace; }

    .log-container {
      background: #0a0c10; border-radius: 8px; padding: 12px;
      height: 360px; overflow-y: auto; font-family: 'JetBrains Mono', monospace; font-size: 12px;
    }
    .log-line { padding: 2px 0; white-space: pre-wrap; word-break: break-all; }
    .log-line .time { color: #555; }
    .log-line.debug { color: #06b6d4; }
    .log-line.info { color: var(--green); }
    .log-line.warn { color: var(--yellow); }
    .log-line.error { color: var(--red); }

    .chart-bar { display: flex; align-items: end; gap: 4px; height: 120px; margin-top: 12px; }
    .chart-bar .bar {
      flex: 1; background: var(--primary); border-radius: 4px 4px 0 0;
      min-height: 2px; transition: height 0.3s; position: relative;
    }
    .chart-bar .bar:hover { background: #6b93ff; }
    .chart-bar .bar .tip {
      position: absolute; top: -22px; left: 50%; transform: translateX(-50%);
      font-size: 10px; color: var(--text2); white-space: nowrap; display: none;
    }
    .chart-bar .bar:hover .tip { display: block; }
    .chart-labels { display: flex; gap: 4px; margin-top: 4px; }
    .chart-labels span { flex: 1; text-align: center; font-size: 10px; color: var(--text2); }
  </style>
</head>
<body>
  <div class="header">
    <h1><span class="dot"></span>🏛️ <span>기록이</span> 대시보드</h1>
    <div class="uptime" id="uptime">가동시간: 로딩 중...</div>
  </div>

  <div class="container">
    <!-- 핵심 지표 -->
    <div class="grid" id="metrics"></div>

    <div class="row">
      <!-- 서비스 상태 -->
      <div class="panel">
        <h2>🔗 연동 서비스</h2>
        <div class="service-list" id="services"></div>
      </div>

      <!-- 도구 사용 통계 -->
      <div class="panel">
        <h2>🔧 도구 호출 통계</h2>
        <div class="tool-grid" id="tools"></div>
      </div>
    </div>

    <div class="row">
      <!-- 시간대별 사용량 -->
      <div class="panel">
        <h2>📊 시간대별 사용량</h2>
        <div class="chart-bar" id="hourlyChart"></div>
        <div class="chart-labels" id="hourlyLabels"></div>
      </div>

      <!-- 실시간 로그 -->
      <div class="panel">
        <h2>📋 실시간 로그</h2>
        <div class="log-container" id="logs"></div>
      </div>
    </div>
  </div>

  <script>
    const serviceNames = {
      notion: '📝 Notion', googleDrive: '📁 Google Drive', gmail: '📧 Gmail',
      googleCalendar: '📅 Google Calendar', youtube: '🎬 YouTube', lawRag: '📚 법령 DB'
    };

    function formatUptime(seconds) {
      const d = Math.floor(seconds / 86400);
      const h = Math.floor((seconds % 86400) / 3600);
      const m = Math.floor((seconds % 3600) / 60);
      if (d > 0) return d + '일 ' + h + '시간 ' + m + '분';
      if (h > 0) return h + '시간 ' + m + '분';
      return m + '분';
    }

    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    async function refresh() {
      try {
        const res = await fetch('/api/status');
        const data = await res.json();

        // 가동시간
        document.getElementById('uptime').textContent = '가동시간: ' + formatUptime(data.bot.uptime);

        // 핵심 지표
        const mem = Math.round(data.system.memory.heapUsed / 1024 / 1024);
        const activeServices = Object.values(data.services).filter(Boolean).length;
        const totalTools = Object.values(data.stats.toolCalls || {}).reduce((a, b) => a + b, 0);

        document.getElementById('metrics').innerHTML = [  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 관리자 대시보드 인라인 렌더링 — 서버 내부 통계(숫자·서비스 상태)만 템플릿에 삽입
          { label: '총 대화', value: data.stats.totalMessages || 0, sub: '누적 메시지 수', color: 'var(--primary)' },
          { label: '도구 호출', value: totalTools, sub: '누적 API 호출', color: 'var(--purple)' },
          { label: '연동 서비스', value: activeServices + '/6', sub: '활성 서비스', color: 'var(--green)' },
          { label: '메모리', value: mem + 'MB', sub: 'Heap 사용량', color: 'var(--yellow)' },
          { label: 'AI 모델', value: 'Sonnet', sub: data.bot.model, color: 'var(--primary)' },
        ].map(m => '<div class="card"><div class="label">' + m.label + '</div><div class="value" style="color:' + m.color + '">' + m.value + '</div><div class="sub">' + m.sub + '</div></div>').join('');

        // 서비스 상태
        document.getElementById('services').innerHTML = Object.entries(data.services)  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 관리자 대시보드 인라인 렌더링 — 서버 내부 통계(숫자·서비스 상태)만 템플릿에 삽입
          .map(([k, v]) => '<div class="service-item"><span class="name">' + (serviceNames[k] || k) + '</span><span class="badge ' + (v ? 'on' : 'off') + '">' + (v ? '연결됨' : '미연결') + '</span></div>').join('');

        // 도구 통계
        const tools = data.stats.toolCalls || {};
        document.getElementById('tools').innerHTML = Object.entries(tools)  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 관리자 대시보드 인라인 렌더링 — 서버 내부 통계(숫자·서비스 상태)만 템플릿에 삽입
          .sort((a, b) => b[1] - a[1])
          .map(([k, v]) => '<div class="tool-item"><span>' + k + '</span><span class="count">' + v + '</span></div>').join('') || '<div style="color:var(--text2);font-size:13px;">아직 도구 호출 기록이 없습니다</div>';

        // 시간대별 차트
        const hourly = data.stats.hourlyDistribution || {};
        const maxH = Math.max(...Object.values(hourly).map(Number), 1);
        let bars = '', labels = '';
        for (let h = 0; h < 24; h++) {
          const val = hourly[h] || 0;
          const pct = (val / maxH * 100);
          bars += '<div class="bar" style="height:' + Math.max(pct, 2) + '%"><span class="tip">' + h + '시 ' + val + '건</span></div>';
          labels += '<span>' + (h % 3 === 0 ? h : '') + '</span>';
        }
        document.getElementById('hourlyChart').innerHTML = bars;  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 관리자 대시보드 인라인 렌더링 — 서버 내부 통계(숫자·서비스 상태)만 템플릿에 삽입
        document.getElementById('hourlyLabels').innerHTML = labels;  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 관리자 대시보드 인라인 렌더링 — 서버 내부 통계(숫자·서비스 상태)만 템플릿에 삽입

      } catch (_) { /* refresh non-critical */ }
    }

    // 실시간 로그 SSE
    function connectSSE() {
      const es = new EventSource('/api/logs/stream');
      const container = document.getElementById('logs');

      es.onmessage = (e) => {
        const log = JSON.parse(e.data);
        const time = log.time.slice(11, 23);
        const line = document.createElement('div');
        line.className = 'log-line ' + log.level;
        line.innerHTML = '<span class="time">' + esc(time) + '</span> [' + esc(log.level.toUpperCase()) + '][' + esc(log.module) + '] ' + esc(log.message);  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 로그 필드 esc() 이스케이프 처리
        container.appendChild(line);
        if (container.children.length > 200) container.removeChild(container.firstChild);
        container.scrollTop = container.scrollHeight;
      };

      es.onerror = () => { setTimeout(connectSSE, 3000); es.close(); };
    }

    // 초기 로그 로드
    async function loadLogs() {
      try {
        const res = await fetch('/api/logs');
        const logs = await res.json();
        const container = document.getElementById('logs');
        for (const log of logs.slice(-50)) {
          const time = log.time.slice(11, 23);
          const line = document.createElement('div');
          line.className = 'log-line ' + log.level;
          line.innerHTML = '<span class="time">' + esc(time) + '</span> [' + esc(log.level.toUpperCase()) + '][' + esc(log.module) + '] ' + esc(log.message);  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 로그 필드 esc() 이스케이프 처리
          container.appendChild(line);
        }
        container.scrollTop = container.scrollHeight;
      } catch (_) { /* non-critical */ }
    }

    refresh();
    loadLogs();
    connectSSE();
    setInterval(refresh, 5000);
  </script>
</body>
</html>`;
}
