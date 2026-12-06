// src/services/hybrid-search.ts
// BM25 + TF-IDF 하이브리드 검색 + Cross-Encoder 스타일 재순위화
// 기존 law-vector-db의 TF-IDF 검색을 보완하여 검색 정밀도 대폭 향상

import { searchLaw, getArticle, getByCategory } from "./law-vector-db";
import { logger } from "../utils/logger";

const MOD = "HybridSearch";

interface SearchResult {
  article: string;
  source: string;
  content: string;
  keywords: string[];
  score: number;
  matchType: "exact" | "semantic" | "keyword" | "hybrid";
}

// ── BM25 파라미터 ──
const BM25_K1 = 1.2;   // 단어 빈도 포화 파라미터
const BM25_B = 0.75;    // 문서 길이 정규화 파라미터

// ── BM25 스코어링 ──
function bm25Score(query: string, document: string, avgDocLength: number): number {
  const queryTerms = tokenize(query);
  const docTerms = tokenize(document);
  const docLength = docTerms.length;

  // 단어 빈도 계산
  const termFreq = new Map<string, number>();
  for (const t of docTerms) {
    termFreq.set(t, (termFreq.get(t) || 0) + 1);
  }

  let score = 0;
  for (const term of queryTerms) {
    const tf = termFreq.get(term) || 0;
    if (tf === 0) continue;

    // BM25 공식: (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (dl / avgdl)))
    const numerator = tf * (BM25_K1 + 1);
    const denominator = tf + BM25_K1 * (1 - BM25_B + BM25_B * (docLength / avgDocLength));
    score += numerator / denominator;
  }

  return score;
}

// 한국어 토크나이저 (형태소 분석 근사)
function tokenize(text: string): string[] {
  return text
    .replace(/[^\w가-힣]/g, " ")
    .split(/\s+/)
    .filter(t => t.length > 1)
    .map(t => t.toLowerCase());
}

// ── 재순위화 (Cross-Encoder 근사) ──
// 실제 Cross-Encoder 대신 다중 신호 기반 재순위화
function rerankScore(query: string, result: SearchResult): number {
  let bonus = 0;

  // 1. 정확한 구문 매칭 (+3.0)
  if (result.content.includes(query)) bonus += 3.0;

  // 2. 키워드 커버리지 (질문 단어 중 몇 %가 문서에 포함되는가)
  const queryWords = tokenize(query);
  const contentLower = result.content.toLowerCase();
  const covered = queryWords.filter(w => contentLower.includes(w)).length;
  const coverage = queryWords.length > 0 ? covered / queryWords.length : 0;
  bonus += coverage * 2.0;

  // 3. 조항번호 매칭 (+2.0)
  const articleMatch = query.match(/제(\d+)조/);
  if (articleMatch && result.article.includes(`제${articleMatch[1]}조`)) {
    bonus += 2.0;
  }

  // 4. 카테고리 키워드 매칭 (+1.0)
  const catKeywords = ["이관", "폐기", "생산", "공개", "보존", "보안", "교육", "전자"];
  for (const kw of catKeywords) {
    if (query.includes(kw) && result.keywords.some(k => k.includes(kw))) {
      bonus += 1.0;
      break;
    }
  }

  // 5. 문서 길이 페널티 (너무 짧은 문서는 정보량 부족)
  if (result.content.length < 50) bonus -= 0.5;

  return result.score + bonus;
}

// ── 하이브리드 검색 (BM25 + TF-IDF + 재순위화) ──
export function hybridSearch(query: string, topK = 5): SearchResult[] {
  const startTime = Date.now();

  // 1단계: TF-IDF 후보 수집 (기존 엔진, 넓게)
  const tfidfResults = searchLaw(query, topK * 3); // 3배수 후보 확보

  // 2단계: BM25 스코어 계산
  const allContents = tfidfResults.map(r => r.content);
  const avgDocLength = allContents.reduce((sum, c) => sum + tokenize(c).length, 0) / Math.max(allContents.length, 1);

  const hybridResults: SearchResult[] = tfidfResults.map((r: any) => {
    const bm25 = bm25Score(query, r.content, avgDocLength);
    const tfidfScore = r.score || 0;

    // 하이브리드 스코어: TF-IDF 60% + BM25 40%
    const hybridScore = tfidfScore * 0.6 + bm25 * 0.4;

    return {
      article: r.article,
      source: r.source,
      content: r.content,
      keywords: r.keywords,
      score: hybridScore,
      matchType: "hybrid" as const,
    };
  });

  // 3단계: 재순위화
  const reranked = hybridResults
    .map(r => ({ ...r, score: rerankScore(query, r) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  const elapsed = Date.now() - startTime;
  logger.info(MOD, `하이브리드 검색: "${query.slice(0, 30)}" → ${reranked.length}건 (${elapsed}ms)`);

  return reranked;
}

// ── 다중 질의 확장 (Query Expansion) ──
export function expandQuery(query: string): string[] {
  const expansions = [query];

  // 동의어 확장
  const synonyms: Record<string, string[]> = {
    "이관": ["인계", "이송", "이첩"],
    "폐기": ["파기", "삭제", "제거"],
    "보존": ["보관", "저장", "관리"],
    "공개": ["열람", "제공", "공표"],
    "기록물": ["기록", "문서", "서류"],
    "보존기간": ["보유기간", "관리기간", "존치기간"],
    "전문요원": ["기록관리사", "아키비스트", "기록사"],
    "기준표": ["기록관리기준표", "분류기준표", "처분지침서"],
  };

  for (const [key, syns] of Object.entries(synonyms)) {
    if (query.includes(key)) {
      for (const syn of syns) {
        expansions.push(query.replace(key, syn));
      }
    }
  }

  return [...new Set(expansions)];
}

// ── 확장 검색 (Query Expansion + Hybrid) ──
export function expandedHybridSearch(query: string, topK = 5): SearchResult[] {
  const queries = expandQuery(query);
  const allResults = new Map<string, SearchResult>();

  for (const q of queries) {
    const results = hybridSearch(q, topK);
    for (const r of results) {
      const key = `${r.source}:${r.article}`;
      const existing = allResults.get(key);
      if (!existing || r.score > existing.score) {
        allResults.set(key, r);
      }
    }
  }

  return [...allResults.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

// ── 검색 품질 메트릭 ──
export function getSearchMetrics(query: string, results: SearchResult[]): {
  relevanceEstimate: number;
  diversityScore: number;
  coverageScore: number;
} {
  // 관련성 추정 (상위 결과 스코어 평균)
  const avgScore = results.reduce((s, r) => s + r.score, 0) / Math.max(results.length, 1);
  const relevanceEstimate = Math.min(avgScore / 5, 1);

  // 다양성 (유니크 소스 수 / 전체 결과 수)
  const uniqueSources = new Set(results.map(r => r.source)).size;
  const diversityScore = results.length > 0 ? uniqueSources / results.length : 0;

  // 커버리지 (질문 키워드 중 결과에 등장하는 비율)
  const queryWords = tokenize(query);
  const allContent = results.map(r => r.content).join(" ").toLowerCase();
  const covered = queryWords.filter(w => allContent.includes(w)).length;
  const coverageScore = queryWords.length > 0 ? covered / queryWords.length : 0;

  return { relevanceEstimate, diversityScore, coverageScore };
}
