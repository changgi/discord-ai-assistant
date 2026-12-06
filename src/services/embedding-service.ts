// src/services/embedding-service.ts
// 🧠 OpenAI Embedding 기반 고도화 RAG
// TF-IDF + text-embedding-3-small 하이브리드 검색
//
// OPENAI_API_KEY 설정 시 자동 활성화
// 미설정 시 기존 TF-IDF만 사용 (성능 저하 없음)

import * as fs from "fs";
import * as path from "path";
import * as https from "https";
import { logger } from "../utils/logger";

const MOD = "Embed";
const CACHE_PATH = path.join(process.cwd(), "data", "embeddings-cache.json");
const MODEL = "text-embedding-3-small";
const DIMENSIONS = 512;

interface EmbeddingCache {
  model: string;
  embeddings: Record<string, number[]>;
  lastUpdated: string;
}

let cache: EmbeddingCache | null = null;

// ── API 활성화 여부 ──
export function isAvailable(): boolean {
  return !!process.env.OPENAI_API_KEY;
}

// ── 텍스트 → 임베딩 ──
export async function embed(text: string): Promise<number[]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY 미설정");

  // 캐시 확인
  const cacheKey = hashText(text);
  const c = loadCache();
  if (c.embeddings[cacheKey]) return c.embeddings[cacheKey];

  // API 호출
  const response = await callOpenAI(apiKey, text);
  const embedding = response.data[0].embedding;

  // 캐시 저장
  c.embeddings[cacheKey] = embedding;
  saveCache(c);

  return embedding;
}

// ── 다수 텍스트 배치 임베딩 ──
export async function embedBatch(texts: string[]): Promise<number[][]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY 미설정");

  const c = loadCache();
  const results: (number[] | null)[] = texts.map((t) => {
    const key = hashText(t);
    return c.embeddings[key] || null;
  });

  // 캐시 미스만 API 호출
  const misses = texts.filter((_, i) => !results[i]);
  if (misses.length > 0) {
    logger.info(MOD, `임베딩 API: ${misses.length}건 (캐시: ${texts.length - misses.length}건)`);

    // 배치 크기 제한 (API 한도: 2048개)
    for (let i = 0; i < misses.length; i += 100) {
      const batch = misses.slice(i, i + 100);
      const response = await callOpenAIBatch(apiKey, batch);

      let missIdx = 0;
      for (let j = 0; j < texts.length; j++) {
        if (!results[j]) {
          results[j] = response.data[missIdx].embedding;
          c.embeddings[hashText(texts[j])] = results[j]!;
          missIdx++;
          if (missIdx >= batch.length) break;
        }
      }
    }

    saveCache(c);
  }

  return results as number[][];
}

// ── 코사인 유사도 ──
export function cosineSimilarity(a: number[], b: number[]): number {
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

// ── 하이브리드 스코어 (TF-IDF 70% + Embedding 30%) ──
export function hybridScore(tfidfScore: number, embeddingScore: number): number {
  if (!isAvailable()) return tfidfScore;
  return tfidfScore * 0.4 + embeddingScore * 0.6;
}

// ── 내부 ──
function loadCache(): EmbeddingCache {
  if (cache) return cache;
  try {
    if (fs.existsSync(CACHE_PATH)) {
      cache = JSON.parse(fs.readFileSync(CACHE_PATH, "utf-8"));
      return cache!;
    }
  } catch {}
  cache = { model: MODEL, embeddings: {}, lastUpdated: new Date().toISOString() };
  return cache;
}

function saveCache(c: EmbeddingCache) {
  const dir = path.dirname(CACHE_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  c.lastUpdated = new Date().toISOString();
  fs.writeFileSync(CACHE_PATH, JSON.stringify(c));
  cache = c;
}

function hashText(text: string): string {
  let hash = 0;
  const str = text.slice(0, 500);
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return `h${Math.abs(hash).toString(36)}`;
}

function callOpenAI(apiKey: string, text: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      model: MODEL,
      input: text.slice(0, 8000),
      dimensions: DIMENSIONS,
    });

    const options = {
      hostname: "api.openai.com",
      path: "/v1/embeddings",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "Content-Length": Buffer.byteLength(body),
      },
    };

    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { reject(new Error("JSON 파싱 실패")); }
      });
    });
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

function callOpenAIBatch(apiKey: string, texts: string[]): Promise<any> {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      model: MODEL,
      input: texts.map((t) => t.slice(0, 8000)),
      dimensions: DIMENSIONS,
    });

    const options = {
      hostname: "api.openai.com",
      path: "/v1/embeddings",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "Content-Length": Buffer.byteLength(body),
      },
    };

    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { reject(new Error("JSON 파싱 실패")); }
      });
    });
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}
