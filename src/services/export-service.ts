// src/services/export-service.ts
// 📤 대화 내보내기
// 대화 이력을 JSON/CSV/마크다운으로 내보내기 + 검색

import * as fs from "fs";
import * as path from "path";
import { logger } from "../utils/logger";

const MOD = "Export";
const HISTORY_DIR = path.join(process.cwd(), "data", "conversations");

interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  agent?: string;
  toolsUsed?: string[];
}

interface Conversation {
  id: string;
  channelId: string;
  platform: string;
  userId: string;
  userName: string;
  startedAt: string;
  lastMessageAt: string;
  messages: Message[];
  metadata: Record<string, any>;
}

// ── 대화 저장 ──
export function saveConversation(conv: Conversation) {
  if (!fs.existsSync(HISTORY_DIR)) fs.mkdirSync(HISTORY_DIR, { recursive: true });
  const filePath = path.join(HISTORY_DIR, `${conv.id}.json`);
  fs.writeFileSync(filePath, JSON.stringify(conv, null, 2));
}

// ── 대화 검색 ──
export function searchConversations(query: string, options?: {
  platform?: string; userId?: string; from?: string; to?: string; limit?: number;
}): Conversation[] {
  if (!fs.existsSync(HISTORY_DIR)) return [];

  const files = fs.readdirSync(HISTORY_DIR).filter((f) => f.endsWith(".json"));
  const results: Conversation[] = [];
  const q = query.toLowerCase();

  for (const file of files) {
    try {
      const conv: Conversation = JSON.parse(fs.readFileSync(path.join(HISTORY_DIR, file), "utf-8"));

      // 필터
      if (options?.platform && conv.platform !== options.platform) continue;
      if (options?.userId && conv.userId !== options.userId) continue;
      if (options?.from && conv.startedAt < options.from) continue;
      if (options?.to && conv.lastMessageAt > options.to) continue;

      // 검색
      const matches = conv.messages.some((m) => m.content.toLowerCase().includes(q));
      if (matches || conv.userName.toLowerCase().includes(q)) {
        results.push(conv);
      }
    } catch {}
  }

  results.sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
  return results.slice(0, options?.limit || 50);
}

// ── JSON 내보내기 ──
export function exportToJSON(conversations: Conversation[]): string {
  return JSON.stringify(conversations, null, 2);
}

// ── CSV 내보내기 ──
export function exportToCSV(conversations: Conversation[]): string {
  const lines = ["날짜,사용자,플랫폼,에이전트,질문,답변,도구"];

  for (const conv of conversations) {
    for (let i = 0; i < conv.messages.length; i += 2) {
      const user = conv.messages[i];
      const bot = conv.messages[i + 1];
      if (!user || user.role !== "user") continue;

      const row = [
        user.timestamp?.slice(0, 19) || "",
        escapeCSV(conv.userName),
        conv.platform,
        bot?.agent || "",
        escapeCSV(user.content.slice(0, 200)),
        escapeCSV((bot?.content || "").slice(0, 200)),
        (bot?.toolsUsed || []).join(";"),
      ];
      lines.push(row.join(","));
    }
  }

  return "\uFEFF" + lines.join("\n"); // BOM for Excel
}

// ── 마크다운 내보내기 ──
export function exportToMarkdown(conversations: Conversation[]): string {
  let md = "# 기록이 대화 이력\n\n";
  md += `> 내보내기 일시: ${new Date().toISOString().slice(0, 19)}\n`;
  md += `> 대화 수: ${conversations.length}건\n\n---\n\n`;

  for (const conv of conversations) {
    md += `## ${conv.userName} (${conv.platform}) — ${conv.startedAt.slice(0, 10)}\n\n`;

    for (const msg of conv.messages) {
      if (msg.role === "user") {
        md += `**사용자:** ${msg.content}\n\n`;
      } else {
        const agent = msg.agent ? `[${msg.agent}] ` : "";
        md += `**${agent}기록이:** ${msg.content}\n\n`;
        if (msg.toolsUsed?.length) {
          md += `> 도구: ${msg.toolsUsed.join(", ")}\n\n`;
        }
      }
    }
    md += "---\n\n";
  }

  return md;
}

// ── HTML 리포트 ──
export function exportToHTML(conversations: Conversation[]): string {
  let html = `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8">
<title>기록이 대화 이력</title>
<style>
body{font-family:'Noto Sans KR',sans-serif;max-width:800px;margin:0 auto;padding:20px;background:#f8f9fa}
h1{color:#1e3a5f}.conv{background:#fff;border-radius:8px;padding:16px;margin:16px 0;box-shadow:0 1px 3px rgba(0,0,0,0.1)}
.conv h3{color:#2e75b6;margin-bottom:8px}.msg{padding:8px 0;border-bottom:1px solid #eee}
.msg:last-child{border:none}.user{color:#333;font-weight:600}.bot{color:#1e3a5f}
.meta{font-size:12px;color:#999}.tools{font-size:11px;color:#666;background:#f0f0f0;padding:2px 6px;border-radius:3px}
</style></head><body>
<h1>🏛️ 기록이 대화 이력</h1>
<p>내보내기: ${new Date().toISOString().slice(0, 19)} | ${conversations.length}건</p>`;

  for (const conv of conversations) {
    html += `<div class="conv"><h3>${conv.userName} (${conv.platform}) — ${conv.startedAt.slice(0, 10)}</h3>`;
    for (const msg of conv.messages) {
      const cls = msg.role === "user" ? "user" : "bot";
      const prefix = msg.role === "user" ? "사용자" : (msg.agent || "기록이");
      html += `<div class="msg"><span class="${cls}">${prefix}:</span> ${escapeHTML(msg.content)}`;
      if (msg.toolsUsed?.length) html += ` <span class="tools">${msg.toolsUsed.join(", ")}</span>`;
      html += `</div>`;
    }
    html += `</div>`;
  }

  html += `</body></html>`;
  return html;
}

// ── 대화 통계 ──
export function getConversationStats(): {
  total: number; today: number; thisWeek: number;
  byPlatform: Record<string, number>; avgMessages: number;
} {
  if (!fs.existsSync(HISTORY_DIR)) return { total: 0, today: 0, thisWeek: 0, byPlatform: {}, avgMessages: 0 };

  const files = fs.readdirSync(HISTORY_DIR).filter((f) => f.endsWith(".json"));
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const weekAgo = new Date(now.getTime() - 7 * 86400_000).toISOString();

  let today = 0, thisWeek = 0, totalMessages = 0;
  const byPlatform: Record<string, number> = {};

  for (const file of files) {
    try {
      const conv: Conversation = JSON.parse(fs.readFileSync(path.join(HISTORY_DIR, file), "utf-8"));
      if (conv.startedAt.startsWith(todayStr)) today++;
      if (conv.startedAt >= weekAgo) thisWeek++;
      byPlatform[conv.platform] = (byPlatform[conv.platform] || 0) + 1;
      totalMessages += conv.messages.length;
    } catch {}
  }

  return {
    total: files.length, today, thisWeek, byPlatform,
    avgMessages: files.length > 0 ? Math.round(totalMessages / files.length) : 0,
  };
}

function escapeCSV(s: string): string {
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

function escapeHTML(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
