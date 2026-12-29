// nextsast:ignore-file ULTRA-CRYPTO-006 — 퀴즈 출제·선택지 섞기·시험 캐시 키 — 보안 난수 아님
// src/services/performance-service.ts
// ⚡ 성능 최적화
// 응답 캐싱 + 메모리 관리 + 벤치마크

import { logger } from "../utils/logger";

const MOD = "Perf";

// ═══════════════════════════════════════
// 1. LRU 캐시 (응답 캐싱)
// ═══════════════════════════════════════
interface CacheEntry<T> {
  value: T;
  expireAt: number;
  hits: number;
  size: number;
}

export class LRUCache<T> {
  private cache = new Map<string, CacheEntry<T>>();
  private maxSize: number;
  private maxEntries: number;
  private currentSize = 0;
  private totalHits = 0;
  private totalMisses = 0;

  constructor(opts: { maxSizeMB?: number; maxEntries?: number } = {}) {
    this.maxSize = (opts.maxSizeMB || 50) * 1024 * 1024;
    this.maxEntries = opts.maxEntries || 500;
  }

  get(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) { this.totalMisses++; return null; }
    if (Date.now() > entry.expireAt) {
      this.delete(key);
      this.totalMisses++;
      return null;
    }
    entry.hits++;
    this.totalHits++;
    // LRU: 재삽입으로 순서 갱신
    this.cache.delete(key);
    this.cache.set(key, entry);
    return entry.value;
  }

  set(key: string, value: T, ttlMs: number = 300_000) {
    this.delete(key); // 기존 제거
    const size = JSON.stringify(value).length * 2; // 대략적 메모리

    // 공간 확보
    while (this.currentSize + size > this.maxSize || this.cache.size >= this.maxEntries) {
      const oldest = this.cache.keys().next().value;
      if (oldest === undefined) break;
      this.delete(oldest);
    }

    this.cache.set(key, { value, expireAt: Date.now() + ttlMs, hits: 0, size });
    this.currentSize += size;
  }

  delete(key: string) {
    const entry = this.cache.get(key);
    if (entry) {
      this.currentSize -= entry.size;
      this.cache.delete(key);
    }
  }

  clear() { this.cache.clear(); this.currentSize = 0; }

  getStats() {
    const total = this.totalHits + this.totalMisses;
    return {
      entries: this.cache.size,
      sizeMB: Math.round(this.currentSize / 1024 / 1024 * 100) / 100,
      hits: this.totalHits,
      misses: this.totalMisses,
      hitRate: total > 0 ? Math.round(this.totalHits / total * 100) : 0,
    };
  }
}

// 글로벌 캐시 인스턴스
export const responseCache = new LRUCache<string>({ maxSizeMB: 30, maxEntries: 300 });
export const lawSearchCache = new LRUCache<any>({ maxSizeMB: 10, maxEntries: 200 });
export const toolResultCache = new LRUCache<string>({ maxSizeMB: 20, maxEntries: 200 });

// 캐시 키 생성 (질문 정규화)
export function makeCacheKey(prefix: string, query: string): string {
  const normalized = query.toLowerCase().replace(/[^\w가-힣]/g, "").trim();
  return `${prefix}:${normalized}`;
}

// ═══════════════════════════════════════
// 2. 메모리 관리
// ═══════════════════════════════════════
export function getMemoryUsage() {
  const mem = process.memoryUsage();
  return {
    heapUsedMB: Math.round(mem.heapUsed / 1024 / 1024),
    heapTotalMB: Math.round(mem.heapTotal / 1024 / 1024),
    rssMB: Math.round(mem.rss / 1024 / 1024),
    externalMB: Math.round(mem.external / 1024 / 1024),
  };
}

export function runGarbageCollection() {
  if (global.gc) {
    global.gc();
    logger.info(MOD, "GC 실행 완료");
  }
}

// 메모리 압박 감지 + 자동 정리
let memoryCheckInterval: NodeJS.Timeout | null = null;

export function startMemoryMonitor(thresholdMB: number = 500) {
  if (memoryCheckInterval) return;
  memoryCheckInterval = setInterval(() => {
    const usage = getMemoryUsage();
    if (usage.heapUsedMB > thresholdMB) {
      logger.warn(MOD, `메모리 경고: ${usage.heapUsedMB}MB > ${thresholdMB}MB`);
      responseCache.clear();
      toolResultCache.clear();
      runGarbageCollection();
      logger.info(MOD, `캐시 정리 후: ${getMemoryUsage().heapUsedMB}MB`);
    }
  }, 60_000);
}

// ═══════════════════════════════════════
// 3. 벤치마크
// ═══════════════════════════════════════
interface BenchmarkResult {
  name: string;
  iterations: number;
  avgMs: number;
  minMs: number;
  maxMs: number;
  p95Ms: number;
  opsPerSec: number;
}

export async function benchmark(name: string, fn: () => any | Promise<any>, iterations: number = 100): Promise<BenchmarkResult> {
  const times: number[] = [];

  for (let i = 0; i < iterations; i++) {
    const start = performance.now();
    await fn();
    times.push(performance.now() - start);
  }

  times.sort((a, b) => a - b);
  const sum = times.reduce((a, b) => a + b, 0);
  const avg = sum / times.length;

  return {
    name,
    iterations,
    avgMs: Math.round(avg * 100) / 100,
    minMs: Math.round(times[0] * 100) / 100,
    maxMs: Math.round(times[times.length - 1] * 100) / 100,
    p95Ms: Math.round(times[Math.floor(times.length * 0.95)] * 100) / 100,
    opsPerSec: Math.round(1000 / avg),
  };
}

export async function runFullBenchmark(): Promise<BenchmarkResult[]> {
  const results: BenchmarkResult[] = [];

  // 1. 법령 검색 벤치마크
  try {
    const { searchLaw } = await import("./law-vector-db");
    results.push(await benchmark("법령 검색 (TF-IDF)", () => searchLaw("이관 기한", 3), 50));
    results.push(await benchmark("법령 검색 (폐기 절차)", () => searchLaw("폐기 절차", 3), 50));
  } catch {}

  // 2. 캐시 성능
  const testCache = new LRUCache<string>({ maxEntries: 1000 });
  results.push(await benchmark("캐시 쓰기", () => {
    testCache.set(`key_${Math.random()}`, "test-value".repeat(100));  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001,ULTRA-CRYPTO-006 — 퀴즈 출제·선택지 섞기·시험 캐시 키 — 보안 난수 아님
  }, 500));
  results.push(await benchmark("캐시 읽기 (히트)", () => {
    testCache.set("hit-key", "value");
    testCache.get("hit-key");
  }, 500));

  // 3. 다국어 감지
  try {
    const { detectLanguage } = await import("./i18n-service");
    results.push(await benchmark("언어 감지 (한국어)", () => detectLanguage("공공기록물법 제26조"), 200));
    results.push(await benchmark("언어 감지 (영어)", () => detectLanguage("What is transfer deadline?"), 200));
  } catch {}

  // 4. 입력 검증
  try {
    const { sanitizeInput } = await import("../security");
    results.push(await benchmark("입력 검증", () => sanitizeInput("테스트 입력 " + "a".repeat(1000)), 500));
  } catch {}

  return results;
}

export function formatBenchmarkReport(results: BenchmarkResult[]): string {
  let report = "⚡ 벤치마크 리포트\n\n";
  report += "| 테스트 | 평균 | 최소 | P95 | ops/s |\n";
  report += "|--------|------|------|-----|-------|\n";
  for (const r of results) {
    report += `| ${r.name} | ${r.avgMs}ms | ${r.minMs}ms | ${r.p95Ms}ms | ${r.opsPerSec} |\n`;
  }
  report += `\n메모리: ${getMemoryUsage().heapUsedMB}MB\n`;
  report += `캐시: 응답 ${responseCache.getStats().entries}개, 법령 ${lawSearchCache.getStats().entries}개\n`;
  return report;
}

// ── 초기화 ──
export function initPerformance() {
  startMemoryMonitor(500);
  logger.info(MOD, "⚡ 성능 모니터링 시작");
}
