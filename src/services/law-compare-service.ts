// src/services/law-compare-service.ts
// 법령 비교 분석 — 조항 간 유사도, 키워드 차이, 적용 범위 비교

import { searchLaw, getArticle, getByCategory } from "./law-vector-db";
import { logger } from "../utils/logger";

const MOD = "LawCompare";

export interface ComparisonResult {
  article1: { article: string; source: string; content: string; keywords: string[] };
  article2: { article: string; source: string; content: string; keywords: string[] };
  similarity: number;
  sharedKeywords: string[];
  uniqueToFirst: string[];
  uniqueToSecond: string[];
  analysis: string;
}

export interface CategoryComparison {
  category1: string;
  category2: string;
  articles1: number;
  articles2: number;
  overlappingArticles: string[];
  summary: string;
}

// 두 조항 비교
export function compareArticles(article1Ref: string, article2Ref: string, source?: string): ComparisonResult | null {
  const a1 = getArticle(article1Ref, source);
  const a2 = getArticle(article2Ref, source);

  if (!a1 || !a2) {
    logger.warn(MOD, `조항 찾기 실패: ${!a1 ? article1Ref : article2Ref}`);
    return null;
  }

  const kw1 = new Set(a1.keywords || []);
  const kw2 = new Set(a2.keywords || []);

  const sharedKeywords = [...kw1].filter(k => kw2.has(k));
  const uniqueToFirst = [...kw1].filter(k => !kw2.has(k));
  const uniqueToSecond = [...kw2].filter(k => !kw1.has(k));

  // 텍스트 유사도 (자카드)
  const words1 = new Set(a1.content.split(/\s+/).filter(w => w.length > 1));
  const words2 = new Set(a2.content.split(/\s+/).filter(w => w.length > 1));
  const intersection = [...words1].filter(w => words2.has(w)).length;
  const union = new Set([...words1, ...words2]).size;
  const similarity = union > 0 ? Math.round((intersection / union) * 100) / 100 : 0;

  // 분석 생성
  const analysisPoints: string[] = [];
  if (sharedKeywords.length > 0) {
    analysisPoints.push(`공통 주제: ${sharedKeywords.join(", ")}`);
  }
  if (similarity > 0.5) {
    analysisPoints.push("두 조항은 높은 유사도를 보이며 관련 규정입니다.");
  } else if (similarity > 0.2) {
    analysisPoints.push("두 조항은 일부 관련성이 있으나 다른 측면을 규율합니다.");
  } else {
    analysisPoints.push("두 조항은 서로 다른 영역을 다루고 있습니다.");
  }
  if (uniqueToFirst.length > 0) {
    analysisPoints.push(`${a1.article} 고유 주제: ${uniqueToFirst.join(", ")}`);
  }
  if (uniqueToSecond.length > 0) {
    analysisPoints.push(`${a2.article} 고유 주제: ${uniqueToSecond.join(", ")}`);
  }

  logger.info(MOD, `비교: ${a1.article} vs ${a2.article} (유사도: ${similarity})`);

  return {
    article1: { article: a1.article, source: a1.source, content: a1.content, keywords: a1.keywords },
    article2: { article: a2.article, source: a2.source, content: a2.content, keywords: a2.keywords },
    similarity,
    sharedKeywords,
    uniqueToFirst,
    uniqueToSecond,
    analysis: analysisPoints.join("\n"),
  };
}

// 카테고리 간 비교
export function compareCategories(cat1: string, cat2: string): CategoryComparison {
  const articles1 = getByCategory(cat1);
  const articles2 = getByCategory(cat2);

  const refs1 = new Set(articles1.map(a => a.article));
  const refs2 = new Set(articles2.map(a => a.article));
  const overlapping = [...refs1].filter(r => refs2.has(r));

  const summary = overlapping.length > 0
    ? `'${cat1}'과 '${cat2}' 카테고리는 ${overlapping.length}개 조항이 겹칩니다: ${overlapping.join(", ")}. 이는 두 주제가 법적으로 연관되어 있음을 의미합니다.`
    : `'${cat1}'과 '${cat2}' 카테고리는 겹치는 조항이 없어 독립적인 규정 영역입니다.`;

  return {
    category1: cat1,
    category2: cat2,
    articles1: articles1.length,
    articles2: articles2.length,
    overlappingArticles: overlapping,
    summary,
  };
}

// 특정 주제와 가장 관련된 조항 쌍 찾기
export function findRelatedPairs(topic: string, topN = 3): Array<{ pair: [string, string]; similarity: number }> {
  const results = searchLaw(topic, 10);
  if (results.length < 2) return [];

  const pairs: Array<{ pair: [string, string]; similarity: number }> = [];

  for (let i = 0; i < results.length - 1; i++) {
    for (let j = i + 1; j < results.length; j++) {
      const comparison = compareArticles(results[i].article, results[j].article);
      if (comparison) {
        pairs.push({
          pair: [results[i].article, results[j].article],
          similarity: comparison.similarity,
        });
      }
    }
  }

  return pairs
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, topN);
}

// 포맷팅된 비교 결과 텍스트
export function formatComparison(result: ComparisonResult): string {
  return [
    `📊 법령 비교 분석`,
    `━━━━━━━━━━━━━━━━━━━━━━━━`,
    ``,
    `📌 ${result.article1.source} ${result.article1.article}`,
    `   키워드: ${result.article1.keywords.join(", ")}`,
    ``,
    `📌 ${result.article2.source} ${result.article2.article}`,
    `   키워드: ${result.article2.keywords.join(", ")}`,
    ``,
    `📈 유사도: ${(result.similarity * 100).toFixed(1)}%`,
    `🔗 공통 키워드: ${result.sharedKeywords.join(", ") || "없음"}`,
    ``,
    `💡 분석:`,
    result.analysis,
  ].join("\n");
}
