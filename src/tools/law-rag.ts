// src/tools/law-rag.ts
import * as lawDB from "../services/law-vector-db";

export async function search(query: string, limit?: number) {
  const results = lawDB.searchLaw(query, limit || 5);
  return results.map((r) => ({
    source: r.source,
    article: r.article,
    title: r.title,
    content: r.content,
  }));
}

export async function getArticle(article: string, source?: string) {
  const result = lawDB.getArticle(article, source);
  if (!result) {
    return { error: `${article}을(를) 찾을 수 없습니다.` };
  }
  return {
    source: result.source,
    article: result.article,
    title: result.title,
    content: result.content,
  };
}

export async function getCategory(category: string) {
  const results = lawDB.getByCategory(category);
  return results.map((r) => ({
    source: r.source,
    article: r.article,
    title: r.title,
    content: r.content.slice(0, 300),
  }));
}
