// src/services/rag-pipeline.ts
// RAG (Retrieval-Augmented Generation) 파이프라인
// 문서 청킹 → 임베딩 → 시맨틱 검색 → 컨텍스트 증강 응답

import { logger } from "../utils/logger";

const MOD = "RAG";

// ── 문서 청크 ──
interface DocumentChunk {
  id: string;
  source: string;       // "법률", "시행령", "가이드" 등
  title: string;
  content: string;
  metadata: {
    article?: string;
    category?: string;
    tags: string[];
  };
  embedding?: number[]; // TF-IDF 벡터 (실서비스에서는 Ada-002)
}

// ── 검색 결과 ──
interface RetrievalResult {
  chunk: DocumentChunk;
  score: number;
  method: "tfidf" | "keyword" | "semantic";
}

// ── 내장 문서 저장소 ──
const documentStore: DocumentChunk[] = [];

// ── 태그 추출 ──
function extractTags(text: string): string[] {
  const tagPatterns = [
    { pattern: /이관/, tag: "이관" }, { pattern: /폐기/, tag: "폐기" },
    { pattern: /보존/, tag: "보존" }, { pattern: /공개/, tag: "공개" },
    { pattern: /교육/, tag: "교육" }, { pattern: /법|조항/, tag: "법령" },
    { pattern: /전자|디지털/, tag: "전자기록" }, { pattern: /보안|비밀/, tag: "보안" },
  ];
  return tagPatterns.filter(tp => tp.pattern.test(text)).map(tp => tp.tag);
}

// ── 문서 청킹 (긴 텍스트 → 검색 가능 단위) ──
export function chunkDocument(
  source: string,
  title: string,
  text: string,
  options?: { chunkSize?: number; overlap?: number; category?: string }
): DocumentChunk[] {
  const chunkSize = options?.chunkSize || 300;
  const overlap = options?.overlap || 50;
  const chunks: DocumentChunk[] = [];

  // 단락 기반 청킹 (우선), 없으면 고정 크기
  const paragraphs = text.split(/\n\n+/).filter(p => p.trim().length > 20);

  if (paragraphs.length > 1) {
    for (let i = 0; i < paragraphs.length; i++) {
      const chunk: DocumentChunk = {
        id: `${source}-${title}-P${i}`,
        source, title,
        content: paragraphs[i].trim(),
        metadata: {
          category: options?.category,
          tags: extractTags(paragraphs[i]),
        },
      };
      chunk.embedding = computeTFIDF(chunk.content);
      chunks.push(chunk);
    }
  } else {
    // 고정 크기 청킹
    for (let start = 0; start < text.length; start += chunkSize - overlap) {
      const content = text.slice(start, start + chunkSize).trim();
      if (content.length < 20) continue;
      const chunk: DocumentChunk = {
        id: `${source}-${title}-C${Math.floor(start / chunkSize)}`,
        source, title, content,
        metadata: { category: options?.category, tags: extractTags(content) },
      };
      chunk.embedding = computeTFIDF(content);
      chunks.push(chunk);
    }
  }

  return chunks;
}

// ── 문서 인덱싱 ──
export function indexDocuments(chunks: DocumentChunk[]): number {
  for (const chunk of chunks) {
    if (!chunk.embedding) chunk.embedding = computeTFIDF(chunk.content);
    documentStore.push(chunk);
  }
  logger.info(MOD, `인덱싱 완료: ${chunks.length}개 청크 (총 ${documentStore.length}개)`);
  return documentStore.length;
}

// ── 하이브리드 검색 (키워드 + TF-IDF) ──
export function retrieve(query: string, topK: number = 5): RetrievalResult[] {
  if (documentStore.length === 0) return [];

  const queryVec = computeTFIDF(query);
  const queryWords = new Set(tokenize(query));

  const results: RetrievalResult[] = documentStore.map(chunk => {
    // TF-IDF 코사인 유사도
    const tfidfScore = cosineSimilarity(queryVec, chunk.embedding || []);

    // 키워드 매칭 점수
    const chunkWords = new Set(tokenize(chunk.content));
    const intersection = [...queryWords].filter(w => chunkWords.has(w)).length;
    const keywordScore = queryWords.size > 0 ? intersection / queryWords.size : 0;

    // 하이브리드 점수 (가중 평균)
    const score = tfidfScore * 0.6 + keywordScore * 0.4;
    const method = tfidfScore > keywordScore ? "tfidf" as const : "keyword" as const;

    return { chunk, score, method };
  })
  .filter(r => r.score > 0.05)
  .sort((a, b) => b.score - a.score)
  .slice(0, topK);

  logger.debug(MOD, `검색: "${query.slice(0, 30)}" → ${results.length}건 (top: ${results[0]?.score.toFixed(3)})`);
  return results;
}

// ── 컨텍스트 빌드 (AI 프롬프트에 삽입할 참고 자료) ──
export function buildRAGContext(query: string, topK: number = 3): string {
  const results = retrieve(query, topK);
  if (results.length === 0) return "";

  let context = "📚 [참고 자료]\n\n";
  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    context += `[${i + 1}] ${r.chunk.source} — ${r.chunk.title}`;
    if (r.chunk.metadata.article) context += ` (${r.chunk.metadata.article})`;
    context += `\n${r.chunk.content.slice(0, 400)}\n`;
    context += `(관련도: ${(r.score * 100).toFixed(1)}%)\n\n`;
  }

  return context;
}

// ── TF-IDF 벡터 생성 ──
function computeTFIDF(text: string): number[] {
  const tokens = tokenize(text);
  if (tokens.length === 0) return [];

  // 간이 TF 벡터 (고정 사전 기반)
  const vocab = getVocabulary();
  const vec = new Array(vocab.length).fill(0);

  const tf: Record<string, number> = {};
  for (const t of tokens) tf[t] = (tf[t] || 0) + 1;

  for (let i = 0; i < vocab.length; i++) {
    if (tf[vocab[i]]) {
      vec[i] = tf[vocab[i]] / tokens.length; // TF (정규화)
    }
  }

  return vec;
}

// ── 코사인 유사도 ──
function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const len = Math.min(a.length, b.length);
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

// ── 토크나이저 ──
function tokenize(text: string): string[] {
  return text.toLowerCase()
    .replace(/[^\w\sㄱ-ㅎㅏ-ㅣ가-힣]/g, " ")
    .split(/\s+/)
    .filter(w => w.length >= 2);
}

// ── 도메인 어휘 ──
const VOCAB_CACHE: string[] = [];
function getVocabulary(): string[] {
  if (VOCAB_CACHE.length > 0) return VOCAB_CACHE;
  const words = [
    "기록물","이관","폐기","보존","보존기간","영구","준영구","공개","비공개","재분류",
    "법률","시행령","시행규칙","조항","규정","조","항","호","법제","개정",
    "전자","문서","전자문서","메타데이터","기록관리","기록관","처리과","생산","등록",
    "교육","과정","퀴즈","시험","수료","평가","학습","훈련","연수","강의",
    "체크리스트","일정","알림","기한","계산","통보","보고","현황","목록","대장",
    "시스템","서버","데이터","디지털","보안","암호","인증","접근","권한","감사",
    "정보공개","청구","비밀","대외비","민원","답변","사유","판단","심의","위원회",
    "편철","분류","기준표","단위업무","업무","기관","부서","담당자","전문요원",
    "해시","무결성","진본성","oais","pdf","xml","tiff","장기보존","마이그레이션",
    "iso","표준","국제","ica","nara","국가기록원","nak","rms","cams","brm",
  ];
  VOCAB_CACHE.push(...words);
  return VOCAB_CACHE;
}

// ── 통계 ──
export function getRAGStats() {
  return {
    totalChunks: documentStore.length,
    sources: [...new Set(documentStore.map(d => d.source))],
    vocabSize: getVocabulary().length,
  };
}

// ── 초기 인덱싱 (법령 DB 자동 로드) ──
export function initializeRAG(): void {
  try {
    const fs = require("fs");
    const path = require("path");
    const lawPath = path.join(process.cwd(), "data", "law-db.json");
    if (fs.existsSync(lawPath)) {
      const laws = JSON.parse(fs.readFileSync(lawPath, "utf-8"));
      const chunks: DocumentChunk[] = [];
      for (const law of laws) {
        chunks.push({
          id: `law-${law.source}-${law.article}`,
          source: law.source || "법률",
          title: `${law.source} ${law.article}`,
          content: law.content || law.summary || "",
          metadata: {
            article: law.article,
            category: law.category,
            tags: law.keywords || [],
          },
        });
      }
      indexDocuments(chunks);
      logger.info(MOD, `법령 DB RAG 초기화: ${chunks.length}개 조항`);
    }
  } catch (e) {
    logger.warn(MOD, "법령 DB RAG 초기화 스킵 (파일 없음)");
  }
}

logger.info(MOD, `RAG 파이프라인 초기화 (어휘: ${getVocabulary().length}개)`);
