// src/services/law-vector-db.ts
// 공공기록물법 + 2025 지침 로컬 벡터 검색 (TF-IDF)
import * as fs from "fs";
import * as path from "path";
import { logger } from "../utils/logger";

const MOD = "LawDB";

// ── 타입 정의 ──
interface LawChunk {
  id: string;
  source: string;     // "법률" | "시행령" | "시행규칙" | "지침"
  article: string;    // "제26조" 등
  title: string;      // 조항 제목
  content: string;    // 원문
  keywords: string[]; // 키워드
  tfidf?: number[];   // TF-IDF 벡터 (빌드 후)
}

interface LawDB {
  chunks: LawChunk[];
  vocabulary: string[];
  idf: number[];
  buildDate: string;
}

let db: LawDB | null = null;
const DB_PATH = path.join(process.cwd(), "data", "law-vectors.json");

// ── DB 로드 ──
function loadDB(): LawDB {
  if (db) return db;

  if (!fs.existsSync(DB_PATH)) {
    logger.warn(MOD, "법령 DB 없음. 내장 데이터 사용");
    db = getBuiltinDB();
    return db;
  }

  const raw = fs.readFileSync(DB_PATH, "utf-8");
  db = JSON.parse(raw);
  logger.info(MOD, `법령 DB 로드: ${db!.chunks.length}건`);
  return db!;
}

// ── 검색 ──
export function searchLaw(query: string, limit = 5): LawChunk[] {
  const database = loadDB();

  // TF-IDF 코사인 유사도 검색
  const queryTokens = tokenize(query);
  const queryVec = toTfidfVector(queryTokens, database.vocabulary, database.idf);

  // ── 최적화: 역 인덱스 사전 필터링 ──
  // 쿼리 토큰과 겹치는 조항만 후보로 선정 (0이 아닌 차원만 비교)
  const queryNonZero = new Set<number>();
  for (let i = 0; i < queryVec.length; i++) {
    if (queryVec[i] > 0) queryNonZero.add(i);
  }

  // 후보 조항: 쿼리와 TF-IDF 벡터 겹침이 있는 것만
  let candidates = database.chunks;
  if (queryNonZero.size > 0 && candidates.length > 20) {
    candidates = candidates.filter((chunk) => {
      if (!chunk.tfidf) return false;
      for (const idx of queryNonZero) {
        if (chunk.tfidf[idx] > 0) return true;
      }
      // 키워드 매치도 후보에 포함
      return chunk.keywords.some((kw) => query.includes(kw) || kw.includes(query));
    });
    // 필터링 후 후보가 너무 적으면 전체 검색으로 폴백
    if (candidates.length < limit) candidates = database.chunks;
  }

  // ── 스파스 코사인 유사도 (0이 아닌 차원만 계산) ──
  const scored = candidates.map((chunk) => ({
    chunk,
    score: sparseCosineSimilarity(queryVec, chunk.tfidf || [], queryNonZero),
  }));

  // 키워드 부스트
  for (const item of scored) {
    const matchedKeywords = item.chunk.keywords.filter((kw) =>
      query.includes(kw) || kw.includes(query)
    );
    item.score += matchedKeywords.length * 0.3;

    // 조항번호 정확 매치 부스트
    const articleMatch = query.match(/제(\d+)조/);
    if (articleMatch && item.chunk.article.includes(`제${articleMatch[1]}조`)) {
      item.score += 2.0;
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored
    .slice(0, limit)
    .filter((s) => s.score > 0.05)
    .map((s) => ({ ...s.chunk, score: Math.round(s.score * 1000) / 1000 }));
}

// ── 조항 직접 조회 ──
export function getArticle(articleNum: string, source?: string): LawChunk | null {
  const database = loadDB();

  return (
    database.chunks.find(
      (c) =>
        c.article === articleNum &&
        (!source || c.source === source)
    ) || null
  );
}

// ── 카테고리별 조회 ──
export function getByCategory(category: string): LawChunk[] {
  const database = loadDB();

  const categoryKeywords: Record<string, string[]> = {
    이관: ["이관", "인수", "인계"],
    폐기: ["폐기", "평가", "보존기간"],
    생산: ["생산", "등록", "편철", "분류"],
    공개: ["공개", "비공개", "재분류", "열람"],
    비밀: ["비밀", "보안"],
    전자기록: ["전자기록", "데이터세트", "보존포맷"],
    기록관: ["기록관", "기록물관리기관"],
    시청각: ["시청각", "영상", "사진", "음성"],
  };

  const keywords = categoryKeywords[category] || [category];

  return database.chunks.filter((c) =>
    keywords.some(
      (kw) => c.content.includes(kw) || c.title.includes(kw) || c.keywords.includes(kw)
    )
  );
}

// ════════════════════════════════════════
// TF-IDF 엔진
// ════════════════════════════════════════

function tokenize(text: string): string[] {
  // 한국어 기본 토크나이저 (형태소 분석 없이 n-gram + 띄어쓰기)
  const cleaned = text
    .replace(/[^\w가-힣\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const words = cleaned.split(" ").filter((w) => w.length >= 2);

  // 2-gram 추가
  const bigrams: string[] = [];
  for (let i = 0; i < words.length - 1; i++) {
    bigrams.push(`${words[i]}_${words[i + 1]}`);
  }

  return [...words, ...bigrams];
}

function toTfidfVector(tokens: string[], vocab: string[], idf: number[]): number[] {
  const tf = new Map<string, number>();
  for (const t of tokens) {
    tf.set(t, (tf.get(t) || 0) + 1);
  }

  const maxTf = Math.max(...Array.from(tf.values()), 1);
  const vec = vocab.map((term, i) => {
    const termTf = (tf.get(term) || 0) / maxTf;
    return termTf * (idf[i] || 0);
  });

  return vec;
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0) return 0;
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

// 스파스 최적화: 쿼리 벡터의 0이 아닌 차원만 계산
function sparseCosineSimilarity(a: number[], b: number[], nonZeroIndices: Set<number>): number {
  if (a.length === 0 || b.length === 0 || nonZeroIndices.size === 0) return 0;
  let dot = 0, magA = 0, magB = 0;
  for (const i of nonZeroIndices) {
    if (i < a.length && i < b.length) {
      dot += a[i] * b[i];
      magA += a[i] * a[i];
    }
  }
  for (let i = 0; i < b.length; i++) magB += b[i] * b[i];
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

// ════════════════════════════════════════
// 내장 기본 데이터 (DB 파일 없을 때 사용)
// ════════════════════════════════════════

function getBuiltinDB(): LawDB {
  const chunks: LawChunk[] = [
    {
      id: "law-01",
      source: "법률",
      article: "제1조",
      title: "목적",
      content: "이 법은 공공기관의 투명하고 책임 있는 행정 구현과 공공기록물의 안전한 보존 및 효율적 활용을 위하여 공공기록물 관리에 필요한 사항을 정함을 목적으로 한다.",
      keywords: ["목적", "투명", "보존", "활용"],
    },
    {
      id: "law-03",
      source: "법률",
      article: "제3조",
      title: "정의",
      content: "1. '공공기관'이란 국가기관, 지방자치단체, 그 밖에 대통령령으로 정하는 기관을 말한다. 2. '기록물'이란 공공기관이 업무와 관련하여 생산하거나 접수한 문서·도서·대장·카드·도면·시청각물·전자문서 등 모든 형태의 기록정보 자료와 행정박물을 말한다.",
      keywords: ["공공기관", "기록물", "정의", "전자문서", "행정박물"],
    },
    {
      id: "law-05",
      source: "법률",
      article: "제5조",
      title: "기록물의 관리 의무",
      content: "공공기관 및 기록물관리기관의 장은 기록물이 생산·접수된 때부터 활용되고 폐기될 때까지의 모든 과정에 걸쳐 진본성·무결성·신뢰성 및 이용가능성이 보장되도록 관리하여야 한다.",
      keywords: ["관리의무", "진본성", "무결성", "신뢰성", "이용가능성"],
    },
    {
      id: "law-19",
      source: "법률",
      article: "제19조",
      title: "기록물의 생산의무",
      content: "공공기관은 주요 정책 또는 사업 등의 조사·연구·검토서, 회의록, 시청각기록물 등을 생산하여야 한다. 대통령령으로 정하는 바에 따라 주요한 회의에 대해서는 회의록을 작성하여야 한다.",
      keywords: ["생산의무", "회의록", "시청각기록물", "조사연구"],
    },
    {
      id: "law-20",
      source: "법률",
      article: "제20조",
      title: "기록물의 등록·분류·편철 등",
      content: "공공기관은 업무수행 과정에서 기록물을 생산하거나 접수한 때에는 그 기록물의 등록·분류·편철에 필요한 조치를 하여야 한다.",
      keywords: ["등록", "분류", "편철"],
    },
    {
      id: "law-26",
      source: "법률",
      article: "제26조",
      title: "기록물의 이관",
      content: "처리과에서 생산·접수한 기록물은 2년의 범위에서 대통령령으로 정하는 기간이 지난 후 기록관이나 특수기록관으로 이관하여야 한다. 기록관이나 특수기록관의 장은 보존기간이 30년 이상인 기록물에 대해서는 전문관리기관으로 이관하여야 한다.",
      keywords: ["이관", "처리과", "기록관", "보존기간", "전문관리기관"],
    },
    {
      id: "law-27",
      source: "법률",
      article: "제27조",
      title: "보존기간",
      content: "기록물의 보존기간은 영구, 준영구, 30년, 10년, 5년, 3년, 1년으로 구분한다. 보존기간의 기산일은 단위과제별로 해당 기록물철의 기록물 중 가장 최근에 생산된 기록물의 생산일이 속한 연도의 다음 연도 1월 1일로 한다.",
      keywords: ["보존기간", "영구", "준영구", "기산일"],
    },
    {
      id: "law-33",
      source: "법률",
      article: "제33조",
      title: "기록물의 공개 여부 분류",
      content: "공공기관은 소관 기록물에 대하여 생산 당시부터 공개 여부를 분류하여야 한다. 비공개로 분류된 기록물은 생산 연도 종료 후 30년이 경과하면 공개하는 것을 원칙으로 한다.",
      keywords: ["공개", "비공개", "재분류", "30년"],
    },
    {
      id: "law-34",
      source: "법률",
      article: "제34조",
      title: "기록물 평가",
      content: "영구기록물관리기관의 장은 보존 중인 기록물의 보존기간, 공개 여부 등의 재분류를 위하여 기록물 평가를 실시하여야 한다.",
      keywords: ["평가", "재분류", "보존기간", "폐기"],
    },
    {
      id: "law-35",
      source: "법률",
      article: "제35조",
      title: "비밀 기록물의 관리",
      content: "비밀 기록물을 생산한 공공기관은 비밀 보호기간이 경과한 때에는 비밀 해제 및 재분류 등 적절한 조치를 취하여야 한다.",
      keywords: ["비밀", "보호기간", "해제", "재분류"],
    },
    {
      id: "law-41",
      source: "법률",
      article: "제41조",
      title: "기록물관리 전문요원",
      content: "영구기록물관리기관에는 기록물관리 전문요원을 배치하여야 한다. 기록물관리 전문요원은 기록관리학 석사 학위 이상 소지자로서 행정안전부장관이 정하는 자격 요건을 갖춘 자로 한다.",
      keywords: ["전문요원", "자격", "석사", "배치"],
    },
    {
      id: "guideline-transfer",
      source: "지침",
      article: "제3장 제5절",
      title: "영구기록물관리기관으로의 기록물 이관 (2025 지침)",
      content: "기록관의 장은 보존기간이 30년 이상인 기록물에 대해서는 생산연도 종료 후 10년이 지난 후 전문관리기관으로 이관하여야 한다. 전자기록물은 기록관리시스템을 통한 온라인 이관을 원칙으로 한다. 비전자기록물은 보존상자에 넣어 이관목록과 함께 제출한다.",
      keywords: ["이관", "30년", "전자기록", "온라인이관", "보존상자"],
    },
    {
      id: "guideline-dataset",
      source: "지침",
      article: "제2장 제6절-7",
      title: "행정정보 데이터세트 관리 (2025 지침)",
      content: "행정정보 데이터세트는 행정정보시스템에서 생산·관리되는 정형화된 전자기록물로서, 관리기준표를 작성하여 국가기록원에 등록하여야 한다. 2025년부터 종합관리시스템과의 연계가 강화되었다.",
      keywords: ["데이터세트", "행정정보", "관리기준표", "종합관리시스템"],
    },
    {
      id: "guideline-appraisal",
      source: "지침",
      article: "제3장 제8절",
      title: "기록물의 평가 및 폐기 (2025 지침)",
      content: "기록관의 장은 보존기간이 경과한 기록물에 대하여 평가심의회의 심의를 거쳐 폐기 여부를 결정한다. 평가심의회는 해당 기관의 기록물관리 전문요원, 업무담당자, 외부 전문가 등으로 구성한다. 폐기 대상 기록물은 국가기록원의 의견조회를 거쳐야 한다.",
      keywords: ["평가", "폐기", "심의회", "의견조회", "보존기간"],
    },
    {
      id: "guideline-audiovisual",
      source: "지침",
      article: "제2장 제6절-3",
      title: "시청각기록물 관리 (2025 지침)",
      content: "시청각기록물은 사진, 필름, 녹음·녹화물, 행정영상 등을 말한다. 생산 즉시 기록관리시스템에 등록하고, 원본과 사본을 분리 보관하여야 한다. 디지털 시청각기록물은 원본 포맷과 보존 포맷을 병행 관리한다.",
      keywords: ["시청각", "사진", "필름", "녹음", "녹화", "영상"],
    },
  ];

  // TF-IDF 빌드
  const allTokens = chunks.map((c) => tokenize(`${c.title} ${c.content} ${c.keywords.join(" ")}`));
  const vocab = buildVocabulary(allTokens);
  const idf = buildIDF(allTokens, vocab);

  for (let i = 0; i < chunks.length; i++) {
    chunks[i].tfidf = toTfidfVector(allTokens[i], vocab, idf);
  }

  return {
    chunks,
    vocabulary: vocab,
    idf,
    buildDate: new Date().toISOString(),
  };
}

function buildVocabulary(allTokens: string[][]): string[] {
  const freqMap = new Map<string, number>();
  for (const tokens of allTokens) {
    const unique = new Set(tokens);
    for (const t of unique) {
      freqMap.set(t, (freqMap.get(t) || 0) + 1);
    }
  }

  // 최소 1문서 이상, 최대 90% 이하 문서에 등장
  const maxDf = Math.floor(allTokens.length * 0.9);
  return Array.from(freqMap.entries())
    .filter(([_, count]) => count >= 1 && count <= maxDf)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2000) // 상위 2000개
    .map(([term]) => term);
}

function buildIDF(allTokens: string[][], vocab: string[]): number[] {
  const N = allTokens.length;
  return vocab.map((term) => {
    const df = allTokens.filter((tokens) => tokens.includes(term)).length;
    return Math.log((N + 1) / (df + 1)) + 1;
  });
}
