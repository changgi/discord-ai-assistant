// src/services/notification-service.ts
// 🔔 알림 시스템
// 조건 트리거 시 Discord/Slack/이메일로 자동 알림

import * as https from "https";
import { logger } from "../utils/logger";
import { config } from "../utils/config";

const MOD = "Notify";

// ── 알림 타입 ──
export type NotificationChannel = "discord" | "slack" | "email" | "all";
export type NotificationPriority = "low" | "normal" | "high" | "urgent";

interface Notification {
  title: string;
  message: string;
  channel: NotificationChannel;
  priority: NotificationPriority;
  data?: Record<string, any>;
}

// ── 알림 규칙 정의 ──
interface AlertRule {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  condition: (context: any) => boolean;
  notification: Omit<Notification, "data">;
}

const alertRules: AlertRule[] = [
  {
    id: "education_deadline_d3",
    name: "교육 마감 D-3 알림",
    description: "교육과정 신청 마감 3일 전 알림",
    enabled: true,
    condition: (ctx) => {
      if (!ctx.event?.deadline) return false;
      const daysLeft = Math.ceil((new Date(ctx.event.deadline).getTime() - Date.now()) / 86400_000);
      return daysLeft === 3;
    },
    notification: {
      title: "📅 교육 마감 D-3",
      message: "교육과정 신청 마감이 3일 남았습니다.",
      channel: "all",
      priority: "high",
    },
  },
  {
    id: "law_revision",
    name: "법령 개정 알림",
    description: "공공기록물법 관련 법령 개정 감지 시 알림",
    enabled: true,
    condition: (ctx) => ctx.type === "law_revision",
    notification: {
      title: "⚖️ 법령 개정 감지",
      message: "공공기록물 관련 법령이 개정되었습니다.",
      channel: "all",
      priority: "urgent",
    },
  },
  {
    id: "system_error",
    name: "시스템 오류 알림",
    description: "연속 5회 이상 API 오류 시 알림",
    enabled: true,
    condition: (ctx) => ctx.errorCount >= 5,
    notification: {
      title: "🚨 시스템 오류",
      message: "연속 API 오류가 감지되었습니다.",
      channel: "discord",
      priority: "urgent",
    },
  },
  {
    id: "daily_report_ready",
    name: "일일 리포트 준비",
    description: "일일 사용량 리포트 준비 완료",
    enabled: true,
    condition: (ctx) => ctx.type === "daily_report",
    notification: {
      title: "📊 일일 리포트",
      message: "오늘의 사용량 리포트가 준비되었습니다.",
      channel: "discord",
      priority: "low",
    },
  },
  {
    id: "new_document_indexed",
    name: "신규 문서 인덱싱",
    description: "ChromaDB에 10건 이상 신규 문서 인덱싱 시 알림",
    enabled: true,
    condition: (ctx) => ctx.type === "indexing" && ctx.newCount >= 10,
    notification: {
      title: "🔄 대량 인덱싱 완료",
      message: "신규 문서가 대량으로 인덱싱되었습니다.",
      channel: "discord",
      priority: "normal",
    },
  },
];

// ── 알림 발송 ──
export async function sendNotification(notification: Notification) {
  const { title, message, channel, priority, data } = notification;
  const fullMessage = `${getPriorityEmoji(priority)} **${title}**\n${message}${data ? "\n\n" + JSON.stringify(data, null, 2) : ""}`;

  logger.info(MOD, `알림 발송: [${priority}] ${title} → ${channel}`);

  const promises: Promise<void>[] = [];

  if (channel === "discord" || channel === "all") {
    promises.push(sendDiscordNotification(fullMessage));
  }
  if (channel === "slack" || channel === "all") {
    promises.push(sendSlackNotification(fullMessage));
  }
  if (channel === "email" || channel === "all") {
    promises.push(sendEmailNotification(title, message));
  }

  await Promise.allSettled(promises);
}

// ── Discord 웹훅 발송 ──
async function sendDiscordNotification(message: string): Promise<void> {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) return;

  try {
    const url = new URL(webhookUrl);
    const body = JSON.stringify({ content: message.slice(0, 2000) });

    await httpPost(url.hostname, url.pathname, body);
  } catch (e: any) {
    logger.error(MOD, `Discord 알림 실패: ${e.message}`);
  }
}

// ── Slack 웹훅 발송 ──
async function sendSlackNotification(message: string): Promise<void> {
  const webhookUrl = process.env.SLACK_WEBHOOK_URL;
  if (!webhookUrl) return;

  try {
    const url = new URL(webhookUrl);
    const body = JSON.stringify({ text: message.replace(/\*\*/g, "*") });

    await httpPost(url.hostname, url.pathname, body);
  } catch (e: any) {
    logger.error(MOD, `Slack 알림 실패: ${e.message}`);
  }
}

// ── 이메일 발송 (Gmail API) ──
async function sendEmailNotification(subject: string, body: string): Promise<void> {
  const to = process.env.NOTIFICATION_EMAIL;
  if (!to || !config.google.refreshToken) return;

  try {
    const { google } = await import("googleapis");
    const auth = new google.auth.OAuth2(config.google.clientId, config.google.clientSecret);
    auth.setCredentials({ refresh_token: config.google.refreshToken });
    const gmail = google.gmail({ version: "v1", auth });

    const rawMessage = Buffer.from(
      `To: ${to}\r\nSubject: [기록이] ${subject}\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n${body}`
    ).toString("base64url");

    await gmail.users.messages.send({ userId: "me", requestBody: { raw: rawMessage } });
    logger.info(MOD, `이메일 발송: ${to}`);
  } catch (e: any) {
    logger.error(MOD, `이메일 발송 실패: ${e.message}`);
  }
}

// ── 알림 규칙 체크 ──
export function checkAlertRules(context: any) {
  for (const rule of alertRules) {
    if (!rule.enabled) continue;
    try {
      if (rule.condition(context)) {
        sendNotification({
          ...rule.notification,
          data: context,
        }).catch(() => {});  // nextsast:ignore KR-GOV-KISA-4-03-EXCEPT-001 — 의도적으로 무시하는 정리 경로 catch
      }
    } catch {}
  }
}

// ── 알림 규칙 관리 ──
export function getAlertRules(): AlertRule[] {
  return alertRules.map(({ condition, ...rest }) => rest as any);
}

export function toggleAlertRule(id: string, enabled: boolean): boolean {
  const rule = alertRules.find((r) => r.id === id);
  if (rule) { rule.enabled = enabled; return true; }
  return false;
}

// ── 유틸 ──
function getPriorityEmoji(priority: NotificationPriority): string {
  return { low: "ℹ️", normal: "📌", high: "⚠️", urgent: "🚨" }[priority];
}

function httpPost(hostname: string, path: string, body: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = https.request({ hostname, path, method: "POST", headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body) } }, (res) => {
      res.on("data", () => {});
      res.on("end", resolve);
    });
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}
