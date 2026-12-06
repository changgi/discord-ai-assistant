// src/services/chroma-service.ts
// 🔍 ChromaDB 통합 벡터 검색 (Notion + Drive + 법령 통합 RAG)
// 로컬 파일 기반 벡터 DB (외부 서버 불필요)

import * as fs from "fs";
import * as path from "path";
import { logger } from "../utils/logger";

const MOD = "Chroma";
const DB_PATH = path.join(process.cwd(), "data", "chroma-vectors.json");

// ── 타입 정의 ──
interface Document {
  id: string;
  source: "notion" | "drive" | "law" | "guideline";
  title: string;
  content: string;
  metadata: {
    url?: string;
    lastModified?: string;
    fileType?: string;
    tags?: string[];
  };
  embedding?: number[];
}

interface ChromaDB {
  documents: Document[];
  vocabulary: string[];
  idf: number[];
  buildDate: string;
  stats: {
    notionDocs: number;
    driveDocs: number;
    lawDocs: number;
    totalTokens: number;
  };
}

let db: ChromaDB | null = null;

// ═══════════════════════════════════════
// 공개 API
// ═══════════════════════════════════════

// ── 통합 검색 ──
export function search(
  query: string,
  options?: {
    source?: "notion" | "drive" | "law" | "guideline" | "all";
    limit?: number;
  }
): SearchResult[] {
  const database = loadDB();
  const limit = options?.limit || 5;
  const sourceFilter = options?.source || "all";

  const queryTokens = tokenize(query);
  const queryVec = toTfidfVector(queryTokens, database.vocabulary, database.idf);

  let candidates = database.documents;
  if (sourceFilter !== "all") {
    candidates = candidates.filter((d) => d.source === sourceFilter);
  }

  const scored = candidates.map((doc) => {
    let score = cosineSimilarity(queryVec, doc.embedding || []);

    // 제목 매치 부스트
    if (doc.title.toLowerCase().includes(query.toLowerCase())) {
      score += 0.5;
    }

    // 키워드 부스트
    const queryWords = query.split(/\s+/).filter((w) => w.length >= 2);
    for (const word of queryWords) {
      if (doc.content.includes(word)) score += 0.1;
      if (doc.title.includes(word)) score += 0.2;
    }

    return { doc, score };
  });

  scored.sort((a, b) => b.score - a.score);

  return scored
    .slice(0, limit)
    .filter((s) => s.score > 0.03)
    .map((s) => ({
      id: s.doc.id,
      source: s.doc.source,
      title: s.doc.title,
      content: s.doc.content.slice(0, 500),
      score: Math.round(s.score * 100) / 100,
      url: s.doc.metadata.url,
    }));
}

export interface SearchResult {
  id: string;
  source: string;
  title: string;
  content: string;
  score: number;
  url?: string;
}

// ── 문서 추가/업데이트 ──
export function upsertDocument(doc: Omit<Document, "embedding">) {
  const database = loadDB();

  // 기존 문서 제거
  database.documents = database.documents.filter((d) => d.id !== doc.id);

  // 임베딩 생성
  const tokens = tokenize(`${doc.title} ${doc.content}`);
  const embedding = toTfidfVector(tokens, database.vocabulary, database.idf);

  database.documents.push({ ...doc, embedding });

  // 어휘가 빈약하면 재빌드
  if (database.vocabulary.length < 100) {
    rebuildIndex(database);
  }

  saveDB(database);
  logger.info(MOD, `문서 업서트: ${doc.id} (${doc.source})`);
}

// ── 전체 재인덱싱 ──
export function rebuildIndex(database?: ChromaDB) {
  const db = database || loadDB();

  const allTokens = db.documents.map((d) =>
    tokenize(`${d.title} ${d.content}`)
  );

  db.vocabulary = buildVocabulary(allTokens);
  db.idf = buildIDF(allTokens, db.vocabulary);

  // 모든 문서 재임베딩
  for (let i = 0; i < db.documents.length; i++) {
    db.documents[i].embedding = toTfidfVector(
      allTokens[i],
      db.vocabulary,
      db.idf
    );
  }

  db.stats = {
    notionDocs: db.documents.filter((d) => d.source === "notion").length,
    driveDocs: db.documents.filter((d) => d.source === "drive").length,
    lawDocs: db.documents.filter((d) => d.source === "law" || d.source === "guideline").length,
    totalTokens: allTokens.reduce((sum, t) => sum + t.length, 0),
  };

  db.buildDate = new Date().toISOString();

  if (!database) saveDB(db);
  logger.info(MOD, `재인덱싱 완료: ${db.documents.length}문서, ${db.vocabulary.length}어휘`);
}

// ── 통계 조회 ──
export function getStats() {
  const database = loadDB();
  const sourceCounts: Record<string, number> = {};
  for (const doc of database.documents) {
    sourceCounts[doc.source] = (sourceCounts[doc.source] || 0) + 1;
  }
  return {
    totalDocuments: database.documents.length,
    sources: sourceCounts,
    ...database.stats,
    vocabularySize: database.vocabulary.length,
    buildDate: database.buildDate,
  };
}

// ═══════════════════════════════════════
// 내부 함수
// ═══════════════════════════════════════

function loadDB(): ChromaDB {
  if (db) return db;

  try {
    if (fs.existsSync(DB_PATH)) {
      db = JSON.parse(fs.readFileSync(DB_PATH, "utf-8"));
      logger.info(MOD, `ChromaDB 로드: ${db!.documents.length}문서`);
      return db!;
    }
  } catch {}

  db = {
    documents: [],
    vocabulary: [],
    idf: [],
    buildDate: new Date().toISOString(),
    stats: { notionDocs: 0, driveDocs: 0, lawDocs: 0, totalTokens: 0 },
  };
  return db;
}

function saveDB(database: ChromaDB) {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  fs.writeFileSync(DB_PATH, JSON.stringify(database));
  db = database;
}

// ── 한국어 토크나이저 ──
function tokenize(text: string): string[] {
  const cleaned = text
    .replace(/[^\w가-힣\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

  const words = cleaned.split(" ").filter((w) => w.length >= 2);

  // 바이그램
  const bigrams: string[] = [];
  for (let i = 0; i < words.length - 1; i++) {
    bigrams.push(`${words[i]}_${words[i + 1]}`);
  }

  // 한국어 자소 n-gram (핵심 키워드 추출용)
  const charGrams: string[] = [];
  for (const word of words) {
    if (word.length >= 3) {
      for (let i = 0; i <= word.length - 3; i++) {
        charGrams.push(word.slice(i, i + 3));
      }
    }
  }

  return [...words, ...bigrams, ...charGrams];
}

function toTfidfVector(tokens: string[], vocab: string[], idf: number[]): number[] {
  const tf = new Map<string, number>();
  for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
  const maxTf = Math.max(...Array.from(tf.values()), 1);

  return vocab.map((term, i) => ((tf.get(term) || 0) / maxTf) * (idf[i] || 0));
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length) return 0;
  const len = Math.min(a.length, b.length);
  let dot = 0, magA = 0, magB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

function buildVocabulary(allTokens: string[][]): string[] {
  const freqMap = new Map<string, number>();
  for (const tokens of allTokens) {
    const unique = new Set(tokens);
    for (const t of unique) freqMap.set(t, (freqMap.get(t) || 0) + 1);
  }
  const maxDf = Math.max(Math.floor(allTokens.length * 0.85), 2);
  return Array.from(freqMap.entries())
    .filter(([_, c]) => c >= 1 && c <= maxDf)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5000)
    .map(([t]) => t);
}

function buildIDF(allTokens: string[][], vocab: string[]): number[] {
  const N = allTokens.length;
  return vocab.map((term) => {
    const df = allTokens.filter((t) => t.includes(term)).length;
    return Math.log((N + 1) / (df + 1)) + 1;
  });
}
