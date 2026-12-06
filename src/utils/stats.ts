// src/utils/stats.ts
// 봇 사용량 통계 수집기
import * as fs from "fs";
import * as path from "path";
import { logger } from "./logger";

const MOD = "Stats";
const STATS_PATH = path.join(process.cwd(), "data", "usage-stats.json");

interface UsageStats {
  totalMessages: number;
  toolCalls: Record<string, number>;
  hourlyDistribution: Record<number, number>;
  peakHour: number;
  topQueries: string[];
  dailyMessages: Record<string, number>;
  lastUpdated: string;
}

let stats: UsageStats | null = null;

function load(): UsageStats {
  if (stats) return stats;

  try {
    const dir = path.dirname(STATS_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    if (fs.existsSync(STATS_PATH)) {
      stats = JSON.parse(fs.readFileSync(STATS_PATH, "utf-8"));
      return stats!;
    }
  } catch {}

  stats = {
    totalMessages: 0,
    toolCalls: {},
    hourlyDistribution: {},
    peakHour: 0,
    topQueries: [],
    dailyMessages: {},
    lastUpdated: new Date().toISOString(),
  };
  return stats;
}

function save() {
  try {
    const dir = path.dirname(STATS_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const data = load();
    data.lastUpdated = new Date().toISOString();

    // 피크 시간 계산
    let maxCount = 0;
    for (const [hour, count] of Object.entries(data.hourlyDistribution)) {
      if (count > maxCount) {
        maxCount = count;
        data.peakHour = parseInt(hour);
      }
    }

    fs.writeFileSync(STATS_PATH, JSON.stringify(data, null, 2));
  } catch (e: any) {
    logger.error(MOD, "통계 저장 실패", e.message);
  }
}

// ── 메시지 기록 ──
export function recordMessage(query: string) {
  const data = load();
  data.totalMessages++;

  // 시간대 분포
  const hour = new Date().getHours();
  data.hourlyDistribution[hour] = (data.hourlyDistribution[hour] || 0) + 1;

  // 일별 메시지
  const today = new Date().toISOString().slice(0, 10);
  data.dailyMessages[today] = (data.dailyMessages[today] || 0) + 1;

  // Top 쿼리 (최근 50개 유지)
  data.topQueries.push(query.slice(0, 100));
  if (data.topQueries.length > 50) {
    data.topQueries = data.topQueries.slice(-50);
  }

  save();
}

// ── 도구 호출 기록 ──
export function recordToolCall(toolName: string) {
  const data = load();
  data.toolCalls[toolName] = (data.toolCalls[toolName] || 0) + 1;
  save();
}

// ── 통계 조회 ──
export function getStats(): UsageStats {
  return load();
}
