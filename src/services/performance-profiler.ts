// src/services/performance-profiler.ts
// 성능 프로파일러 — 서비스별 응답 시간, 메모리, 병목 분석

import { logger } from "../utils/logger";

const MOD = "Profiler";

interface ProfileEntry {
  service: string;
  operation: string;
  startTime: number;
  endTime?: number;
  duration?: number;
  memoryUsed?: number;
  success: boolean;
  error?: string;
}

interface ProfileReport {
  period: string;
  totalCalls: number;
  avgResponseTime: number;
  p50: number;
  p95: number;
  p99: number;
  maxResponseTime: number;
  errorRate: number;
  memoryPeak: number;
  byService: Array<{
    service: string;
    calls: number;
    avgTime: number;
    maxTime: number;
    errorCount: number;
  }>;
  bottlenecks: string[];
  recommendations: string[];
}

const entries: ProfileEntry[] = [];
const MAX_ENTRIES = 10000;

// ── 프로파일링 시작 ──
export function startProfile(service: string, operation: string): string {
  const id = `${service}:${operation}:${Date.now()}`;
  entries.push({
    service, operation,
    startTime: Date.now(),
    success: true,
  });
  if (entries.length > MAX_ENTRIES) entries.splice(0, entries.length - MAX_ENTRIES);
  return id;
}

// ── 프로파일링 종료 ──
export function endProfile(service: string, operation: string, success: boolean = true, error?: string): void {
  const entry = [...entries].reverse().find((e: ProfileEntry) => e.service === service && e.operation === operation && !e.endTime);
  if (entry) {
    entry.endTime = Date.now();
    entry.duration = entry.endTime - entry.startTime;
    entry.success = success;
    entry.error = error;
    entry.memoryUsed = process.memoryUsage?.()?.heapUsed || 0;
  }
}

// ── 래퍼 함수 (자동 프로파일링) ──
export async function withProfile<T>(
  service: string,
  operation: string,
  fn: () => T | Promise<T>
): Promise<T> {
  startProfile(service, operation);
  try {
    const result = await fn();
    endProfile(service, operation, true);
    return result;
  } catch (e: any) {
    endProfile(service, operation, false, e.message);
    throw e;
  }
}

// ── 리포트 생성 ──
export function generateReport(lastMinutes: number = 60): ProfileReport {
  const cutoff = Date.now() - lastMinutes * 60 * 1000;
  const recent = entries.filter(e => e.startTime >= cutoff && e.duration !== undefined);

  if (recent.length === 0) {
    return {
      period: `최근 ${lastMinutes}분`,
      totalCalls: 0, avgResponseTime: 0, p50: 0, p95: 0, p99: 0,
      maxResponseTime: 0, errorRate: 0, memoryPeak: 0,
      byService: [], bottlenecks: [], recommendations: [],
    };
  }

  const durations = recent.map(e => e.duration!).sort((a, b) => a - b);
  const total = recent.length;
  const avgTime = durations.reduce((s, d) => s + d, 0) / total;
  const errors = recent.filter(e => !e.success).length;
  const memPeak = Math.max(...recent.map(e => e.memoryUsed || 0));

  // 서비스별 집계
  const serviceMap: Record<string, { calls: number; times: number[]; errors: number }> = {};
  for (const e of recent) {
    if (!serviceMap[e.service]) serviceMap[e.service] = { calls: 0, times: [], errors: 0 };
    serviceMap[e.service].calls++;
    serviceMap[e.service].times.push(e.duration!);
    if (!e.success) serviceMap[e.service].errors++;
  }

  const byService = Object.entries(serviceMap).map(([service, data]) => ({
    service,
    calls: data.calls,
    avgTime: Math.round(data.times.reduce((s, t) => s + t, 0) / data.calls),
    maxTime: Math.max(...data.times),
    errorCount: data.errors,
  })).sort((a, b) => b.avgTime - a.avgTime);

  // 병목 분석
  const bottlenecks: string[] = [];
  const recommendations: string[] = [];

  for (const svc of byService) {
    if (svc.avgTime > 5000) {
      bottlenecks.push(`${svc.service}: 평균 ${svc.avgTime}ms (> 5초 — 심각)`);
      recommendations.push(`${svc.service}: 캐시 적용 또는 비동기 처리 검토`);
    } else if (svc.avgTime > 1000) {
      bottlenecks.push(`${svc.service}: 평균 ${svc.avgTime}ms (> 1초 — 주의)`);
    }
    if (svc.errorCount > svc.calls * 0.1) {
      bottlenecks.push(`${svc.service}: 에러율 ${Math.round(svc.errorCount/svc.calls*100)}%`);
      recommendations.push(`${svc.service}: 에러 핸들링 개선 필요`);
    }
  }

  if (memPeak > 512 * 1024 * 1024) {
    bottlenecks.push(`메모리 피크: ${(memPeak/1024/1024).toFixed(0)}MB (> 512MB)`);
    recommendations.push("메모리 최적화: 캐시 크기 축소, GC 설정 조정");
  }

  if (avgTime > 2000) {
    recommendations.push("전체 평균 응답 2초 초과 — Level 0 로컬 처리 비율 높이기");
  }

  return {
    period: `최근 ${lastMinutes}분`,
    totalCalls: total,
    avgResponseTime: Math.round(avgTime),
    p50: durations[Math.floor(total * 0.5)],
    p95: durations[Math.floor(total * 0.95)],
    p99: durations[Math.floor(total * 0.99)],
    maxResponseTime: durations[total - 1],
    errorRate: Math.round(errors / total * 100),
    memoryPeak: memPeak,
    byService,
    bottlenecks,
    recommendations,
  };
}

// ── 포맷팅 ──
export function formatReport(report: ProfileReport): string {
  let text = `⚡ **성능 프로파일 리포트** (${report.period})\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

  if (report.totalCalls === 0) return text + "프로파일링 데이터가 없습니다.\n";

  text += `📊 **요약**\n`;
  text += `  총 호출: ${report.totalCalls}건 | 에러율: ${report.errorRate}%\n`;
  text += `  평균: ${report.avgResponseTime}ms | P50: ${report.p50}ms | P95: ${report.p95}ms | P99: ${report.p99}ms\n`;
  text += `  최대: ${report.maxResponseTime}ms | 메모리 피크: ${(report.memoryPeak/1024/1024).toFixed(1)}MB\n\n`;

  if (report.byService.length > 0) {
    text += `📋 **서비스별** (느린 순)\n`;
    for (const svc of report.byService.slice(0, 10)) {
      const bar = "█".repeat(Math.min(10, Math.round(svc.avgTime / 500))) + "░".repeat(Math.max(0, 10 - Math.round(svc.avgTime / 500)));
      text += `  ${svc.service}: ${svc.avgTime}ms avg / ${svc.maxTime}ms max (${svc.calls}건) ${bar}\n`;
    }
  }

  if (report.bottlenecks.length > 0) {
    text += `\n🔴 **병목 지점**\n`;
    for (const b of report.bottlenecks) text += `  ⚠️ ${b}\n`;
  }

  if (report.recommendations.length > 0) {
    text += `\n💡 **개선 권고**\n`;
    for (const r of report.recommendations) text += `  • ${r}\n`;
  }

  return text;
}

logger.info(MOD, "성능 프로파일러 초기화");
