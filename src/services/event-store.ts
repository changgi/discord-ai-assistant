// src/services/event-store.ts
// 이벤트 소싱 패턴 — 모든 시스템 이벤트를 불변 로그로 기록
// 감사 추적, 디버깅, 리플레이에 활용

import * as fs from "fs";
import * as path from "path";
import { logger } from "../utils/logger";

const MOD = "EventStore";

export type EventType =
  | "message.received"     // 사용자 메시지 수신
  | "message.routed"       // 에이전트 라우팅 결정
  | "tool.called"          // AI 도구 호출
  | "tool.result"          // 도구 실행 결과
  | "response.generated"   // AI 응답 생성
  | "response.sent"        // 응답 전송 완료
  | "cache.hit"            // 캐시 히트
  | "cache.miss"           // 캐시 미스
  | "model.selected"       // 모델 선택 (Haiku/Sonnet/Local)
  | "feedback.received"    // 피드백 수신
  | "quality.scored"       // 품질 평가
  | "error.occurred"       // 에러 발생
  | "security.rateLimit"   // Rate Limit 발동
  | "system.startup"       // 시스템 시작
  | "system.shutdown"      // 시스템 종료
  | "law.searched"         // 법령 검색
  | "quiz.generated"       // 퀴즈 생성
  | "webhook.received";    // 웹훅 수신

export interface SystemEvent {
  id: string;
  type: EventType;
  timestamp: string;
  channelId?: string;
  userId?: string;
  agentType?: string;
  data: Record<string, any>;
  metadata?: {
    latencyMs?: number;
    tokenCount?: number;
    modelUsed?: string;
  };
}

const EVENT_DIR = path.join(process.cwd(), "data", "events");
let eventCounter = 0;

function generateEventId(): string {
  eventCounter++;
  return `evt_${Date.now()}_${eventCounter.toString().padStart(6, "0")}`;
}

function getEventFilePath(): string {
  if (!fs.existsSync(EVENT_DIR)) fs.mkdirSync(EVENT_DIR, { recursive: true });
  const date = new Date().toISOString().slice(0, 10);
  return path.join(EVENT_DIR, `events-${date}.jsonl`);
}

// ── 이벤트 발행 ──
export function emitEvent(
  type: EventType,
  data: Record<string, any>,
  options?: {
    channelId?: string;
    userId?: string;
    agentType?: string;
    latencyMs?: number;
    tokenCount?: number;
    modelUsed?: string;
  }
): SystemEvent {
  const event: SystemEvent = {
    id: generateEventId(),
    type,
    timestamp: new Date().toISOString(),
    channelId: options?.channelId,
    userId: options?.userId,
    agentType: options?.agentType,
    data,
    metadata: {
      latencyMs: options?.latencyMs,
      tokenCount: options?.tokenCount,
      modelUsed: options?.modelUsed,
    },
  };

  // 파일 저장
  try {
    fs.appendFileSync(getEventFilePath(), JSON.stringify(event) + "\n");
  } catch { /* non-critical */ }

  // 리스너 실행
  for (const listener of eventListeners) {
    try { listener(event); } catch { /* non-critical */ }
  }

  return event;
}

// ── 이벤트 리스너 ──
type EventListener = (event: SystemEvent) => void;
const eventListeners: EventListener[] = [];

export function addEventListener(listener: EventListener) {
  eventListeners.push(listener);
}

export function removeEventListener(listener: EventListener) {
  const idx = eventListeners.indexOf(listener);
  if (idx >= 0) eventListeners.splice(idx, 1);
}

// ── 이벤트 조회 ──
export function queryEvents(options: {
  type?: EventType;
  channelId?: string;
  since?: string;        // ISO 날짜
  until?: string;
  limit?: number;
}): SystemEvent[] {
  const results: SystemEvent[] = [];
  const limit = options.limit || 100;

  try {
    if (!fs.existsSync(EVENT_DIR)) return [];

    const files = fs.readdirSync(EVENT_DIR)
      .filter(f => f.startsWith("events-") && f.endsWith(".jsonl"))
      .sort()
      .reverse(); // 최신부터

    for (const file of files) {
      const filePath = path.join(EVENT_DIR, file);
      const lines = fs.readFileSync(filePath, "utf-8").split("\n").filter(Boolean);

      for (const line of lines.reverse()) {
        if (results.length >= limit) break;

        try {
          const event = JSON.parse(line) as SystemEvent;

          if (options.type && event.type !== options.type) continue;
          if (options.channelId && event.channelId !== options.channelId) continue;
          if (options.since && event.timestamp < options.since) continue;
          if (options.until && event.timestamp > options.until) continue;

          results.push(event);
        } catch { continue; }
      }

      if (results.length >= limit) break;
    }
  } catch { /* non-critical */ }

  return results;
}

// ── 이벤트 통계 ──
export function getEventStats(days = 1): {
  totalEvents: number;
  byType: Record<string, number>;
  avgLatency: number;
  errorRate: number;
  peakHour: number;
} {
  const since = new Date(Date.now() - days * 86400000).toISOString();
  const events = queryEvents({ since, limit: 10000 });

  const byType: Record<string, number> = {};
  const latencies: number[] = [];
  const hourCounts: Record<number, number> = {};
  let errorCount = 0;

  for (const event of events) {
    byType[event.type] = (byType[event.type] || 0) + 1;

    if (event.metadata?.latencyMs) latencies.push(event.metadata.latencyMs);
    if (event.type === "error.occurred") errorCount++;

    const hour = new Date(event.timestamp).getHours();
    hourCounts[hour] = (hourCounts[hour] || 0) + 1;
  }

  const avgLatency = latencies.length > 0
    ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
    : 0;

  const peakHour = Object.entries(hourCounts)
    .sort(([, a], [, b]) => b - a)[0]?.[0] || "0";

  return {
    totalEvents: events.length,
    byType,
    avgLatency,
    errorRate: events.length > 0 ? (errorCount / events.length) * 100 : 0,
    peakHour: parseInt(peakHour),
  };
}

// ── 로그 로테이션 (30일) ──
export function rotateEventLogs(maxDays = 30) {
  try {
    if (!fs.existsSync(EVENT_DIR)) return;
    const files = fs.readdirSync(EVENT_DIR).filter(f => f.startsWith("events-")).sort();
    while (files.length > maxDays) {
      fs.unlinkSync(path.join(EVENT_DIR, files.shift()!));
    }
  } catch { /* non-critical */ }
}
