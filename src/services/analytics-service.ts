// src/services/analytics-service.ts
// 📊 대화 분석 서비스
// 질문 유형 분석, FAQ TOP 10, 에이전트별 사용 통계

import * as fs from "fs";
import * as path from "path";
import { logger } from "../utils/logger";
import { AgentType } from "../agents/coordinator";

const MOD = "Analytics";
const DATA_PATH = path.join(process.cwd(), "data", "analytics.json");

interface ConversationLog {
  timestamp: string;
  userId: string;
  platform: string;       // discord, slack, kakao
  query: string;
  agentType: AgentType;
  toolsUsed: string[];
  responseTime: number;    // ms
  satisfaction?: number;   // 1-5 (사용자 평가)
  queryCategory?: string;  // 자동 분류
}

interface AnalyticsData {
  conversations: ConversationLog[];
  lastUpdated: string;
}

let data: AnalyticsData = { conversations: [], lastUpdated: "" };

// ── 초기화 ──
export function initAnalytics() {
  try {
    if (fs.existsSync(DATA_PATH)) {
      data = JSON.parse(fs.readFileSync(DATA_PATH, "utf-8"));
    }
  } catch {}
  logger.info(MOD, `📊 분석 데이터 로드: ${data.conversations.length}건`);
}

function save() {
  data.lastUpdated = new Date().toISOString();
  const dir = path.dirname(DATA_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(DATA_PATH, JSON.stringify(data));
}

// ── 대화 기록 추가 ──
export function logConversation(log: Omit<ConversationLog, "queryCategory">) {
  const category = classifyQuery(log.query);
  data.conversations.push({ ...log, queryCategory: category });

  // 메모리 관리: 최대 10,000건
  if (data.conversations.length > 10_000) {
    data.conversations = data.conversations.slice(-8_000);
  }

  save();
}

// ── 만족도 기록 ──
export function recordSatisfaction(userId: string, satisfaction: number) {
  // 최근 대화에 만족도 추가
  for (let i = data.conversations.length - 1; i >= 0; i--) {
    if (data.conversations[i].userId === userId && !data.conversations[i].satisfaction) {
      data.conversations[i].satisfaction = Math.max(1, Math.min(5, satisfaction));
      save();
      return true;
    }
  }
  return false;
}

// ── 질문 자동 분류 ──
function classifyQuery(query: string): string {
  const q = query.toLowerCase();

  const categories: [string, string[]][] = [
    ["법령/규정", ["법", "조항", "시행령", "지침", "규정", "규칙"]],
    ["이관/폐기", ["이관", "폐기", "보존기간", "평가"]],
    ["교육/일정", ["교육", "일정", "수강", "강의", "연수"]],
    ["문서/검색", ["문서", "찾아", "검색", "파일", "회의록"]],
    ["메일/소통", ["메일", "이메일", "발송", "연락"]],
    ["영상/유튜브", ["영상", "유튜브", "채널", "구독"]],
    ["기록관 운영", ["기록관", "서고", "보존", "관리"]],
    ["시스템/기술", ["오류", "버그", "설정", "연동"]],
    ["인사/일반", ["안녕", "감사", "도움"]],
  ];

  for (const [category, keywords] of categories) {
    if (keywords.some((kw) => q.includes(kw))) return category;
  }
  return "기타";
}

// ═══════════════════════════════════════
// 분석 리포트 생성
// ═══════════════════════════════════════

export interface AnalyticsReport {
  period: { from: string; to: string };
  summary: {
    totalConversations: number;
    uniqueUsers: number;
    avgResponseTime: number;
    avgSatisfaction: number;
  };
  topQuestions: { query: string; count: number }[];
  categoryDistribution: { category: string; count: number; percentage: number }[];
  agentUsage: { agent: string; count: number; avgTime: number; avgSatisfaction: number }[];
  platformUsage: { platform: string; count: number }[];
  hourlyDistribution: { hour: number; count: number }[];
  toolUsage: { tool: string; count: number }[];
  trends: { date: string; count: number }[];
}

export function generateReport(days: number = 7): AnalyticsReport {
  const cutoff = new Date(Date.now() - days * 86400_000).toISOString();
  const recent = data.conversations.filter((c) => c.timestamp >= cutoff);

  // 기본 통계
  const uniqueUsers = new Set(recent.map((c) => c.userId)).size;
  const avgResponseTime = recent.length > 0
    ? Math.round(recent.reduce((sum, c) => sum + c.responseTime, 0) / recent.length)
    : 0;
  const rated = recent.filter((c) => c.satisfaction);
  const avgSatisfaction = rated.length > 0
    ? Math.round(rated.reduce((sum, c) => sum + (c.satisfaction || 0), 0) / rated.length * 10) / 10
    : 0;

  // FAQ TOP 10 (유사 질문 그룹핑)
  const queryGroups = new Map<string, number>();
  for (const c of recent) {
    const normalized = c.query.slice(0, 30).replace(/[?？！!]/g, "").trim();
    queryGroups.set(normalized, (queryGroups.get(normalized) || 0) + 1);
  }
  const topQuestions = [...queryGroups.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([query, count]) => ({ query, count }));

  // 카테고리 분포
  const catCount = new Map<string, number>();
  for (const c of recent) {
    const cat = c.queryCategory || "기타";
    catCount.set(cat, (catCount.get(cat) || 0) + 1);
  }
  const categoryDistribution = [...catCount.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([category, count]) => ({
      category,
      count,
      percentage: Math.round((count / Math.max(recent.length, 1)) * 100),
    }));

  // 에이전트별 사용량
  const agentData = new Map<string, { count: number; totalTime: number; totalSat: number; satCount: number }>();
  for (const c of recent) {
    const d = agentData.get(c.agentType) || { count: 0, totalTime: 0, totalSat: 0, satCount: 0 };
    d.count++;
    d.totalTime += c.responseTime;
    if (c.satisfaction) { d.totalSat += c.satisfaction; d.satCount++; }
    agentData.set(c.agentType, d);
  }
  const agentUsage = [...agentData.entries()].map(([agent, d]) => ({
    agent,
    count: d.count,
    avgTime: Math.round(d.totalTime / d.count),
    avgSatisfaction: d.satCount > 0 ? Math.round(d.totalSat / d.satCount * 10) / 10 : 0,
  })).sort((a, b) => b.count - a.count);

  // 플랫폼별 사용량
  const platCount = new Map<string, number>();
  for (const c of recent) platCount.set(c.platform, (platCount.get(c.platform) || 0) + 1);
  const platformUsage = [...platCount.entries()].map(([platform, count]) => ({ platform, count })).sort((a, b) => b.count - a.count);

  // 시간대별
  const hourly: number[] = new Array(24).fill(0);
  for (const c of recent) {
    const hour = new Date(c.timestamp).getHours();
    hourly[hour]++;
  }
  const hourlyDistribution = hourly.map((count, hour) => ({ hour, count }));

  // 도구 사용량
  const toolCount = new Map<string, number>();
  for (const c of recent) {
    for (const tool of c.toolsUsed) {
      toolCount.set(tool, (toolCount.get(tool) || 0) + 1);
    }
  }
  const toolUsage = [...toolCount.entries()].map(([tool, count]) => ({ tool, count })).sort((a, b) => b.count - a.count).slice(0, 10);

  // 일별 추이
  const dateCount = new Map<string, number>();
  for (const c of recent) {
    const date = c.timestamp.slice(0, 10);
    dateCount.set(date, (dateCount.get(date) || 0) + 1);
  }
  const trends = [...dateCount.entries()].map(([date, count]) => ({ date, count })).sort((a, b) => a.date.localeCompare(b.date));

  return {
    period: { from: cutoff.slice(0, 10), to: new Date().toISOString().slice(0, 10) },
    summary: { totalConversations: recent.length, uniqueUsers, avgResponseTime, avgSatisfaction },
    topQuestions,
    categoryDistribution,
    agentUsage,
    platformUsage,
    hourlyDistribution,
    toolUsage,
    trends,
  };
}

// ── 텍스트 리포트 ──
export function formatReportText(report: AnalyticsReport): string {
  let text = `📊 **기록이 사용 분석 리포트** (${report.period.from} ~ ${report.period.to})\n\n`;

  text += `**📌 요약**\n`;
  text += `• 총 대화: ${report.summary.totalConversations}건\n`;
  text += `• 이용자: ${report.summary.uniqueUsers}명\n`;
  text += `• 평균 응답 시간: ${(report.summary.avgResponseTime / 1000).toFixed(1)}초\n`;
  text += `• 평균 만족도: ${report.summary.avgSatisfaction}/5.0\n\n`;

  if (report.topQuestions.length > 0) {
    text += `**❓ 자주 묻는 질문 TOP 5**\n`;
    report.topQuestions.slice(0, 5).forEach((q, i) => {
      text += `${i + 1}. "${q.query}" (${q.count}회)\n`;
    });
    text += "\n";
  }

  if (report.agentUsage.length > 0) {
    text += `**🤖 에이전트별 사용량**\n`;
    report.agentUsage.forEach((a) => {
      text += `• ${a.agent}: ${a.count}건 (${(a.avgTime / 1000).toFixed(1)}초, 만족도 ${a.avgSatisfaction})\n`;
    });
  }

  return text;
}
