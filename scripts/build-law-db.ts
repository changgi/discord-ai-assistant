// scripts/build-law-db.ts
// 공공기록물관리법 + 시행령 + 시행규칙 벡터 DB 구축 스크립트
// 사용법: npx tsx scripts/build-law-db.ts

import * as fs from "fs";
import * as path from "path";
import * as https from "https";

const DATA_DIR = path.join(process.cwd(), "data");
const OUTPUT_PATH = path.join(DATA_DIR, "law-vectors.json");

interface LawChunk {
  id: string;
  source: string;
  article: string;
  title: string;
  content: string;
  keywords: string[];
  tfidf?: number[];
}

// ── 법령 API에서 데이터 수집 ──
async function fetchLawData(): Promise<LawChunk[]> {
  console.log("📥 법령 데이터 수집 중...");

  const laws = [
    { name: "공공기록물 관리에 관한 법률", source: "법률" },
    { name: "공공기록물 관리에 관한 법률 시행령", source: "시행령" },
    { name: "공공기록물 관리에 관한 법률 시행규칙", source: "시행규칙" },
  ];

  const chunks: LawChunk[] = [];

  for (const law of laws) {
    console.log(`  📄 ${law.name} 수집...`);

    try {
      // 국가법령정보 API 호출
      const apiId = process.env.LAW_API_ID;
      if (!apiId) {
        console.log(`  ⚠️  LAW_API_ID 미설정. 내장 데이터를 사용합니다.`);
        return getBuiltinChunks();
      }

      const url = `https://www.law.go.kr/DRF/lawSearch.do?OC=${apiId}&target=law&type=XML&query=${encodeURIComponent(law.name)}`;
      const xml = await httpGet(url);

      // XML 파싱 (간이)
      const articles = parseArticlesFromXML(xml, law.source);
      chunks.push(...articles);

      console.log(`  ✅ ${articles.length}개 조항 수집`);
    } catch (e: any) {
      console.log(`  ❌ ${law.name} 수집 실패: ${e.message}`);
    }
  }

  return chunks.length > 0 ? chunks : getBuiltinChunks();
}

// ── TF-IDF 벡터 생성 ──
function buildVectors(chunks: LawChunk[]) {
  console.log("🔧 TF-IDF 벡터 생성 중...");

  // 토크나이즈
  const allTokens = chunks.map((c) =>
    tokenize(`${c.title} ${c.content} ${c.keywords.join(" ")}`)
  );

  // 어휘 구축
  const freqMap = new Map<string, number>();
  for (const tokens of allTokens) {
    const unique = new Set(tokens);
    for (const t of unique) {
      freqMap.set(t, (freqMap.get(t) || 0) + 1);
    }
  }

  const maxDf = Math.floor(allTokens.length * 0.9);
  const vocabulary = Array.from(freqMap.entries())
    .filter(([_, count]) => count >= 1 && count <= maxDf)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3000)
    .map(([term]) => term);

  // IDF 계산
  const N = allTokens.length;
  const idf = vocabulary.map((term) => {
    const df = allTokens.filter((tokens) => tokens.includes(term)).length;
    return Math.log((N + 1) / (df + 1)) + 1;
  });

  // 각 청크의 TF-IDF 벡터
  for (let i = 0; i < chunks.length; i++) {
    const tf = new Map<string, number>();
    for (const t of allTokens[i]) {
      tf.set(t, (tf.get(t) || 0) + 1);
    }
    const maxTf = Math.max(...Array.from(tf.values()), 1);

    chunks[i].tfidf = vocabulary.map((term, j) => {
      return ((tf.get(term) || 0) / maxTf) * idf[j];
    });
  }

  return { vocabulary, idf };
}

// ── 한국어 토크나이저 ──
function tokenize(text: string): string[] {
  const cleaned = text.replace(/[^\w가-힣\s]/g, " ").replace(/\s+/g, " ").trim();
  const words = cleaned.split(" ").filter((w) => w.length >= 2);
  const bigrams: string[] = [];
  for (let i = 0; i < words.length - 1; i++) {
    bigrams.push(`${words[i]}_${words[i + 1]}`);
  }
  return [...words, ...bigrams];
}

// ── XML 파서 (간이) ──
function parseArticlesFromXML(xml: string, source: string): LawChunk[] {
  const chunks: LawChunk[] = [];
  const articleRegex = /<조문단위>(.*?)<\/조문단위>/gs;
  let match;
  let idx = 0;

  while ((match = articleRegex.exec(xml)) !== null) {
    const block = match[1];
    const numMatch = block.match(/<조문번호>(.*?)<\/조문번호>/);
    const titleMatch = block.match(/<조문제목>(.*?)<\/조문제목>/);
    const contentMatch = block.match(/<조문내용>(.*?)<\/조문내용>/s);

    if (contentMatch) {
      idx++;
      const content = contentMatch[1]
        .replace(/<[^>]+>/g, "")
        .replace(/\s+/g, " ")
        .trim();

      const articleNum = numMatch ? numMatch[1].trim() : `제${idx}조`;
      const title = titleMatch ? titleMatch[1].trim() : "";

      // 키워드 추출 (2자 이상 명사 추정)
      const keywords = extractKeywords(content);

      chunks.push({
        id: `${source}-${idx}`,
        source,
        article: articleNum,
        title,
        content,
        keywords,
      });
    }
  }

  return chunks;
}

function extractKeywords(text: string): string[] {
  const stopwords = new Set([
    "것을", "하는", "하여", "대한", "있는", "없는", "같은", "따른",
    "의한", "한다", "있다", "없다", "된다", "한다", "이상", "이하",
    "경우", "때에", "또는", "및", "등의", "등을",
  ]);

  const words = text
    .replace(/[^\w가-힣]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stopwords.has(w));

  // 빈도 기반 상위 키워드
  const freq = new Map<string, number>();
  for (const w of words) freq.set(w, (freq.get(w) || 0) + 1);

  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([w]) => w);
}

// ── HTTP GET ──
function httpGet(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => resolve(data));
      })
      .on("error", reject);
  });
}

// ── 내장 데이터 ──
function getBuiltinChunks(): LawChunk[] {
  // law-vector-db.ts의 내장 데이터와 동일
  return [
    { id: "law-01", source: "법률", article: "제1조", title: "목적", content: "이 법은 공공기관의 투명하고 책임 있는 행정 구현과 공공기록물의 안전한 보존 및 효율적 활용을 위하여 공공기록물 관리에 필요한 사항을 정함을 목적으로 한다.", keywords: ["목적", "투명", "보존", "활용"] },
    { id: "law-03", source: "법률", article: "제3조", title: "정의", content: "공공기관이란 국가기관, 지방자치단체, 그 밖에 대통령령으로 정하는 기관을 말한다. 기록물이란 공공기관이 업무와 관련하여 생산하거나 접수한 문서 도서 대장 카드 도면 시청각물 전자문서 등 모든 형태의 기록정보 자료와 행정박물을 말한다.", keywords: ["공공기관", "기록물", "정의", "전자문서"] },
    { id: "law-05", source: "법률", article: "제5조", title: "기록물의 관리 의무", content: "공공기관 및 기록물관리기관의 장은 기록물이 생산 접수된 때부터 활용되고 폐기될 때까지의 모든 과정에 걸쳐 진본성 무결성 신뢰성 및 이용가능성이 보장되도록 관리하여야 한다.", keywords: ["관리의무", "진본성", "무결성", "신뢰성"] },
    { id: "law-19", source: "법률", article: "제19조", title: "기록물의 생산의무", content: "공공기관은 주요 정책 또는 사업 등의 조사 연구 검토서 회의록 시청각기록물 등을 생산하여야 한다.", keywords: ["생산의무", "회의록", "시청각기록물"] },
    { id: "law-20", source: "법률", article: "제20조", title: "기록물의 등록 분류 편철", content: "공공기관은 업무수행 과정에서 기록물을 생산하거나 접수한 때에는 그 기록물의 등록 분류 편철에 필요한 조치를 하여야 한다.", keywords: ["등록", "분류", "편철"] },
    { id: "law-26", source: "법률", article: "제26조", title: "기록물의 이관", content: "처리과에서 생산 접수한 기록물은 2년의 범위에서 대통령령으로 정하는 기간이 지난 후 기록관이나 특수기록관으로 이관하여야 한다. 기록관이나 특수기록관의 장은 보존기간이 30년 이상인 기록물에 대해서는 전문관리기관으로 이관하여야 한다.", keywords: ["이관", "처리과", "기록관", "보존기간"] },
    { id: "law-27", source: "법률", article: "제27조", title: "보존기간", content: "기록물의 보존기간은 영구 준영구 30년 10년 5년 3년 1년으로 구분한다.", keywords: ["보존기간", "영구", "준영구"] },
    { id: "law-33", source: "법률", article: "제33조", title: "기록물의 공개 여부 분류", content: "공공기관은 소관 기록물에 대하여 생산 당시부터 공개 여부를 분류하여야 한다. 비공개로 분류된 기록물은 생산 연도 종료 후 30년이 경과하면 공개하는 것을 원칙으로 한다.", keywords: ["공개", "비공개", "재분류", "30년"] },
    { id: "law-34", source: "법률", article: "제34조", title: "기록물 평가", content: "영구기록물관리기관의 장은 보존 중인 기록물의 보존기간 공개 여부 등의 재분류를 위하여 기록물 평가를 실시하여야 한다.", keywords: ["평가", "재분류", "보존기간"] },
    { id: "law-35", source: "법률", article: "제35조", title: "비밀 기록물의 관리", content: "비밀 기록물을 생산한 공공기관은 비밀 보호기간이 경과한 때에는 비밀 해제 및 재분류 등 적절한 조치를 취하여야 한다.", keywords: ["비밀", "보호기간", "해제"] },
    { id: "law-41", source: "법률", article: "제41조", title: "기록물관리 전문요원", content: "영구기록물관리기관에는 기록물관리 전문요원을 배치하여야 한다. 기록물관리 전문요원은 기록관리학 석사 학위 이상 소지자로서 행정안전부장관이 정하는 자격 요건을 갖춘 자로 한다.", keywords: ["전문요원", "자격", "석사", "배치"] },
  ];
}

// ── 메인 ──
async function main() {
  console.log("🏛️ 공공기록물관리법 벡터 DB 구축 스크립트\n");

  // 디렉토리 생성
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

  // 데이터 수집
  const chunks = await fetchLawData();
  console.log(`\n📊 총 ${chunks.length}개 청크 수집 완료`);

  // TF-IDF 벡터 생성
  const { vocabulary, idf } = buildVectors(chunks);
  console.log(`📊 어휘: ${vocabulary.length}개`);

  // 저장
  const db = {
    chunks,
    vocabulary,
    idf,
    buildDate: new Date().toISOString(),
  };

  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(db, null, 2));
  const size = (fs.statSync(OUTPUT_PATH).size / 1024).toFixed(1);
  console.log(`\n✅ 벡터 DB 저장: ${OUTPUT_PATH} (${size}KB)`);
}

main().catch(console.error);
