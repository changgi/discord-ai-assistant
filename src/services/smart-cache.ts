// src/services/smart-cache.ts
// 반복 질문을 Claude API 호출 없이 캐시에서 직접 응답
// 유사도 기반 매칭으로 "이관 기한"과 "이관 기간이 얼마야?"를 같은 질문으로 처리

import * as fs from "fs";
import * as path from "path";
import { logger } from "../utils/logger";

const MOD = "SmartCache";

interface CacheEntry {
  query: string;           // 원본 질문
  normalizedQuery: string; // 정규화된 질문
  response: string;        // 캐시된 응답
  agentType: string;
  hitCount: number;
  createdAt: string;
  lastHitAt: string;
  rating?: number;         // 사용자 평점 (있으면)
}

interface CacheDB {
  entries: CacheEntry[];
  stats: { totalHits: number; totalMisses: number; tokensSaved: number };
}

const CACHE_PATH = path.join(process.cwd(), "data", "response-cache.json");
const MAX_ENTRIES = 500;
const SIMILARITY_THRESHOLD = 0.75; // 75% 이상 유사하면 캐시 히트

let db: CacheDB = { entries: [], stats: { totalHits: 0, totalMisses: 0, tokensSaved: 0 } };

export function initSmartCache() {
  try {
    if (fs.existsSync(CACHE_PATH)) {
      db = JSON.parse(fs.readFileSync(CACHE_PATH, "utf-8"));
      logger.info(MOD, `스마트 캐시 로드: ${db.entries.length}개 항목, 절약 토큰: ${db.stats.tokensSaved}`);  // nextsast:ignore KR-GOV-KISA-LOG-PII-001 — 안내·확인 로그 문구/설정 여부만 출력 — 자격 증명 값 없음
    }
  } catch { /* 초기화 */ }
}

function save() {
  const dir = path.dirname(CACHE_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(CACHE_PATH, JSON.stringify(db, null, 2));
}

// ── 질문 정규화 ──
// "이관 기한이 언제야?", "이관 기한 알려줘", "이관기한" → 같은 정규화 결과
function normalizeQuery(query: string): string {
  return query
    .replace(/[?？!！~.。,，\s]+/g, " ")     // 구두점 제거
    .replace(/(알려줘|알려주세요|뭐야|뭐에요|이야|인가요|인가|할까요?|해줘|해주세요|좀|요|입니까)/g, "")  // 종결어미 제거
    .replace(/(언제|어떻게|무엇|어디|왜|몇|얼마)/g, "")  // 의문사 제거
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

// ── 유사도 계산 (자카드 + 포함 관계) ──
function similarity(a: string, b: string): number {
  if (a === b) return 1.0;

  // 포함 관계 체크 (짧은 쪽이 긴 쪽에 포함되면 높은 유사도)
  if (a.includes(b) || b.includes(a)) return 0.9;

  // 자카드 유사도 (단어 단위)
  const wordsA = new Set(a.split(/\s+/));
  const wordsB = new Set(b.split(/\s+/));
  const intersection = [...wordsA].filter(w => wordsB.has(w)).length;
  const union = new Set([...wordsA, ...wordsB]).size;

  return union > 0 ? intersection / union : 0;
}

// ── 캐시 조회 ──
export function lookupCache(query: string): { hit: boolean; response?: string; entry?: CacheEntry } {
  const normalized = normalizeQuery(query);
  if (normalized.length < 2) return { hit: false };

  let bestMatch: CacheEntry | null = null;
  let bestScore = 0;

  for (const entry of db.entries) {
    const score = similarity(normalized, entry.normalizedQuery);
    if (score > bestScore && score >= SIMILARITY_THRESHOLD) {
      bestScore = score;
      bestMatch = entry;
    }
  }

  if (bestMatch) {
    bestMatch.hitCount++;
    bestMatch.lastHitAt = new Date().toISOString();
    db.stats.totalHits++;
    // 평균 응답 토큰 = 글자수 * 0.5 (한국어 근사)
    db.stats.tokensSaved += Math.round(bestMatch.response.length * 0.5);
    save();
    logger.info(MOD, `캐시 히트 (${(bestScore * 100).toFixed(0)}%): "${query.slice(0, 30)}" → 저장된 응답`);
    return { hit: true, response: bestMatch.response, entry: bestMatch };
  }

  db.stats.totalMisses++;
  return { hit: false };
}

// ── 캐시 저장 ──
export function cacheResponse(query: string, response: string, agentType: string) {
  const normalized = normalizeQuery(query);
  if (normalized.length < 2 || response.length < 20) return;

  // 이미 유사한 항목이 있으면 응답만 갱신
  for (const entry of db.entries) {
    if (similarity(normalized, entry.normalizedQuery) >= 0.9) {
      entry.response = response; // 최신 응답으로 갱신
      save();
      return;
    }
  }

  db.entries.push({
    query,
    normalizedQuery: normalized,
    response,
    agentType,
    hitCount: 0,
    createdAt: new Date().toISOString(),
    lastHitAt: new Date().toISOString(),
  });

  // 용량 관리: hitCount가 낮은 것부터 제거
  if (db.entries.length > MAX_ENTRIES) {
    db.entries.sort((a, b) => b.hitCount - a.hitCount);
    db.entries = db.entries.slice(0, MAX_ENTRIES);
  }

  save();
}

// ── 통계 ──
export function getCacheStats() {
  const estimatedCostSaved = db.stats.tokensSaved * 0.000003; // Sonnet 입력 $3/1M tokens 기준
  return {
    entries: db.entries.length,
    totalHits: db.stats.totalHits,
    totalMisses: db.stats.totalMisses,
    hitRate: db.stats.totalHits + db.stats.totalMisses > 0
      ? ((db.stats.totalHits / (db.stats.totalHits + db.stats.totalMisses)) * 100).toFixed(1) + "%"
      : "0%",
    tokensSaved: db.stats.tokensSaved,
    estimatedCostSaved: `$${estimatedCostSaved.toFixed(4)}`,
    topQueries: db.entries
      .sort((a, b) => b.hitCount - a.hitCount)
      .slice(0, 10)
      .map(e => ({ query: e.query.slice(0, 50), hits: e.hitCount, agent: e.agentType })),
  };
}

// 캐시 초기화
export function clearCache() {
  db = { entries: [], stats: { totalHits: 0, totalMisses: 0, tokensSaved: 0 } };
  save();
  logger.info(MOD, "캐시 초기화 완료");
}
