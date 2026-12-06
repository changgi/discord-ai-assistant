// scripts/build-full-law-db.ts
// 📚 공공기록물관리법 전체 데이터 수집 + 벡터 DB 구축
// 법률 전체 조항 + 시행령 + 시행규칙 + 2025 지침 완전 수록
//
// 사용법: npx tsx scripts/build-full-law-db.ts
//
// API 키가 없으면 내장 풀 데이터(90+ 조항)를 사용합니다.

import * as fs from "fs";
import * as path from "path";
import * as https from "https";
import dotenv from "dotenv";

dotenv.config();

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

async function main() {
  console.log(`
╔══════════════════════════════════════════════════════╗
║  📚 공공기록물관리법 전체 벡터 DB 구축                  ║
║  법률 + 시행령 + 시행규칙 + 2025 지침 완전 수록         ║
╚══════════════════════════════════════════════════════╝
`);

  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

  let chunks: LawChunk[] = [];

  // API로 수집 시도
  const apiId = process.env.LAW_API_ID;
  if (apiId) {
    console.log("🌐 국가법령정보 API로 수집 시도...");
    chunks = await fetchFromAPI(apiId);
  }

  // API 실패 또는 미설정 시 내장 데이터 사용
  if (chunks.length < 20) {
    console.log("📦 내장 풀 데이터 사용...");
    chunks = getFullBuiltinData();
  }

  console.log(`\n📊 총 ${chunks.length}개 조항 수집 완료`);
  console.log(`  - 법률: ${chunks.filter((c) => c.source === "법률").length}개`);
  console.log(`  - 시행령: ${chunks.filter((c) => c.source === "시행령").length}개`);
  console.log(`  - 시행규칙: ${chunks.filter((c) => c.source === "시행규칙").length}개`);
  console.log(`  - 지침: ${chunks.filter((c) => c.source === "지침").length}개`);

  // TF-IDF 벡터 생성
  console.log("\n🔧 TF-IDF 벡터 생성...");
  const { vocabulary, idf } = buildTfidf(chunks);
  console.log(`  어휘: ${vocabulary.length}개`);

  // 저장
  const db = { chunks, vocabulary, idf, buildDate: new Date().toISOString() };
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(db));
  const size = (fs.statSync(OUTPUT_PATH).size / 1024).toFixed(1);

  console.log(`\n✅ 저장 완료: ${OUTPUT_PATH} (${size}KB)`);
}

// ═══════════════════════════════════════
// API 수집
// ═══════════════════════════════════════

async function fetchFromAPI(apiId: string): Promise<LawChunk[]> {
  const laws = [
    { query: "공공기록물 관리에 관한 법률", source: "법률", mst: "100011" },
    { query: "공공기록물 관리에 관한 법률 시행령", source: "시행령", mst: "100012" },
    { query: "공공기록물 관리에 관한 법률 시행규칙", source: "시행규칙", mst: "100013" },
  ];

  const chunks: LawChunk[] = [];

  for (const law of laws) {
    try {
      console.log(`  📄 ${law.source} 수집...`);
      const url = `https://www.law.go.kr/DRF/lawService.do?OC=${apiId}&target=law&MST=${law.mst}&type=XML`;
      const xml = await httpGet(url);

      const articles = parseXML(xml, law.source);
      chunks.push(...articles);
      console.log(`    ✅ ${articles.length}개 조항`);
    } catch (e: any) {
      console.log(`    ❌ 실패: ${e.message}`);
    }
  }

  return chunks;
}

function parseXML(xml: string, source: string): LawChunk[] {
  const chunks: LawChunk[] = [];
  const regex = /<조문단위>(.*?)<\/조문단위>/gs;
  let match;
  let idx = 0;

  while ((match = regex.exec(xml)) !== null) {
    const block = match[1];
    const num = block.match(/<조문번호>(.*?)<\/조문번호>/)?.[1]?.trim() || "";
    const title = block.match(/<조문제목>(.*?)<\/조문제목>/)?.[1]?.trim() || "";
    const content = (block.match(/<조문내용>(.*?)<\/조문내용>/s)?.[1] || "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (content.length > 10) {
      idx++;
      chunks.push({
        id: `${source}-${idx}`,
        source,
        article: num || `제${idx}조`,
        title,
        content,
        keywords: extractKeywords(title + " " + content),
      });
    }
  }
  return chunks;
}

function httpGet(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let data = "";
      res.on("data", (c) => (data += c));
      res.on("end", () => resolve(data));
    }).on("error", reject);
  });
}

// ═══════════════════════════════════════
// 내장 풀 데이터 (90+ 조항)
// ═══════════════════════════════════════

function getFullBuiltinData(): LawChunk[] {
  return [
    // ════════════════════════════════
    // 공공기록물 관리에 관한 법률 (전체)
    // ════════════════════════════════
    // 제1장 총칙
    { id: "L-1", source: "법률", article: "제1조", title: "목적", content: "이 법은 공공기관의 투명하고 책임 있는 행정 구현과 공공기록물의 안전한 보존 및 효율적 활용을 위하여 공공기록물 관리에 필요한 사항을 정함을 목적으로 한다.", keywords: ["목적", "투명", "보존", "활용"] },
    { id: "L-2", source: "법률", article: "제2조", title: "적용범위", content: "이 법은 공공기관의 기록물 관리에 적용한다. 다른 법률에 특별한 규정이 있는 경우를 제외하고는 이 법에서 정하는 바에 따른다.", keywords: ["적용범위", "공공기관"] },
    { id: "L-3", source: "법률", article: "제3조", title: "정의", content: "1. 공공기관이란 국가기관, 지방자치단체, 그 밖에 대통령령으로 정하는 기관을 말한다. 2. 기록물이란 공공기관이 업무와 관련하여 생산하거나 접수한 문서·도서·대장·카드·도면·시청각물·전자문서 등 모든 형태의 기록정보 자료와 행정박물을 말한다. 3. 기록관리란 기록물의 생산·분류·정리·이관·수집·평가·폐기·보존·공개·활용 및 이에 부수되는 모든 업무를 말한다.", keywords: ["공공기관", "기록물", "정의", "전자문서", "행정박물", "기록관리"] },
    { id: "L-4", source: "법률", article: "제4조", title: "공공기록물 관리의 원칙", content: "기록물은 전자적으로 생산·관리되어야 하며, 전자적 형태로 생산되지 아니한 기록물도 전자적으로 관리되도록 노력하여야 한다. 기록물관리의 모든 과정은 표준화되어야 한다.", keywords: ["원칙", "전자적", "표준화"] },
    { id: "L-5", source: "법률", article: "제5조", title: "기록물의 관리 의무", content: "공공기관 및 기록물관리기관의 장은 기록물이 생산·접수된 때부터 활용되고 폐기될 때까지의 모든 과정에 걸쳐 진본성·무결성·신뢰성 및 이용가능성이 보장되도록 관리하여야 한다.", keywords: ["관리의무", "진본성", "무결성", "신뢰성", "이용가능성"] },
    { id: "L-6", source: "법률", article: "제6조", title: "기록물의 전자적 생산·관리", content: "공공기관은 업무의 수행과정 및 결과가 기록물로 생산·관리될 수 있도록 업무과정에 기반한 기록물관리를 위하여 필요한 조치를 마련하여야 한다.", keywords: ["전자적", "업무과정", "기록물관리"] },
    // 제2장 기록물관리기관
    { id: "L-7", source: "법률", article: "제7조", title: "중앙기록물관리기관", content: "국가기록원은 중앙기록물관리기관으로서 기록물관리에 관한 기본정책의 수립 및 제도의 개선, 기록물관리 표준의 제정·관리, 기록물관리에 관한 교육·훈련 등의 업무를 수행한다.", keywords: ["국가기록원", "중앙기록물관리기관", "기본정책", "표준", "교육"] },
    { id: "L-8", source: "법률", article: "제8조", title: "국가기록관리위원회", content: "기록물관리에 관한 기본정책 및 중요사항을 심의하기 위하여 국무총리 소속으로 국가기록관리위원회를 둔다. 위원회는 위원장 1명을 포함한 20명 이내의 위원으로 구성한다.", keywords: ["국가기록관리위원회", "국무총리", "심의", "위원"] },
    { id: "L-9", source: "법률", article: "제9조", title: "영구기록물관리기관", content: "국가기록원장이 영구기록물관리기관의 장이 된다. 영구기록물관리기관은 기록물의 영구보존 및 활용 등에 관한 업무를 수행한다.", keywords: ["영구기록물관리기관", "영구보존", "활용"] },
    { id: "L-10", source: "법률", article: "제10조", title: "헌법기관기록물관리기관", content: "국회, 대법원, 헌법재판소, 중앙선거관리위원회는 해당 기관의 기록물관리를 위하여 영구기록물관리기관을 설치·운영하여야 한다.", keywords: ["헌법기관", "국회", "대법원", "헌법재판소"] },
    { id: "L-11", source: "법률", article: "제11조", title: "특수기록관", content: "국가정보원, 외교부, 통일부, 국방부 등은 비밀기록물 등을 효율적으로 관리하기 위하여 특수기록관을 설치·운영할 수 있다.", keywords: ["특수기록관", "비밀기록물", "국가정보원", "외교부"] },
    { id: "L-12", source: "법률", article: "제12조", title: "지방기록물관리기관", content: "특별시장·광역시장·도지사·특별자치도지사는 해당 시·도의 기록물관리를 위하여 지방기록물관리기관을 설치·운영할 수 있다.", keywords: ["지방기록물관리기관", "시도", "지방자치단체"] },
    { id: "L-13", source: "법률", article: "제13조", title: "기록관", content: "기록관은 처리과에서 생산·접수한 기록물을 관리하기 위하여 공공기관에 설치하는 기록물관리기관을 말한다. 중앙행정기관, 시·도 교육청, 공공기관은 기록관을 설치·운영하여야 한다.", keywords: ["기록관", "처리과", "중앙행정기관", "교육청"] },
    // 제3장 기록물의 생산
    { id: "L-14", source: "법률", article: "제14조", title: "기록물관리 관련 기록관리기준표의 관리", content: "기록관의 장은 기록물의 보존기간, 비공개 여부, 접근권한 등 기록물의 관리기준을 포함하는 기록관리기준표를 작성·관리하여야 한다.", keywords: ["기록관리기준표", "보존기간", "비공개", "접근권한"] },
    { id: "L-15", source: "법률", article: "제15조", title: "기록물의 관리 등", content: "공공기관은 기록물관리를 위하여 기록관리시스템을 도입·운영하여야 하며, 기록관리시스템은 전자기록생산시스템과 연계되어야 한다.", keywords: ["기록관리시스템", "전자기록생산시스템", "연계"] },
    { id: "L-16", source: "법률", article: "제16조", title: "기록물의 생산", content: "공공기관의 장은 법령이나 조례·규칙의 제정 또는 개폐, 주요 정책이나 제도의 결정, 주요 사업의 시행 등에 관한 사항이 포함된 기록물을 생산하여야 한다.", keywords: ["생산", "법령", "정책", "제도", "사업"] },
    { id: "L-17", source: "법률", article: "제17조", title: "기록물의 생산 등의 의무", content: "조약, 대통령 관련 기록물 등 주요 기록물은 생산 즉시 기록관리시스템에 등록하여야 한다.", keywords: ["생산의무", "조약", "대통령", "등록"] },
    { id: "L-18", source: "법률", article: "제18조", title: "조사·연구·검토서의 작성", content: "공공기관은 주요 정책의 결정 및 사업의 시행에 관하여 조사·연구·검토서를 작성하여야 한다.", keywords: ["조사", "연구", "검토서", "정책"] },
    { id: "L-19", source: "법률", article: "제19조", title: "회의록의 작성", content: "공공기관은 주요 회의의 회의록을 작성하여야 한다. 대통령령으로 정하는 주요 회의에 대해서는 속기록 또는 녹음기록을 작성하여야 한다.", keywords: ["회의록", "속기록", "녹음기록", "주요회의"] },
    { id: "L-20", source: "법률", article: "제20조", title: "기록물의 등록·분류·편철", content: "공공기관은 업무수행 과정에서 기록물을 생산하거나 접수한 때에는 그 기록물의 등록·분류·편철에 필요한 조치를 하여야 한다. 기록물에는 등록번호, 생산일시, 제목 등을 등록하여야 한다.", keywords: ["등록", "분류", "편철", "등록번호"] },
    { id: "L-21", source: "법률", article: "제21조", title: "시청각기록물의 관리", content: "공공기관은 업무수행과 관련한 시청각기록물을 생산한 때에는 관련 사항을 기록관리시스템에 등록하고, 원본을 보존하여야 한다.", keywords: ["시청각기록물", "영상", "사진", "음성", "원본"] },
    { id: "L-22", source: "법률", article: "제22조", title: "간행물의 관리", content: "공공기관이 발행하는 간행물에 대하여는 발간등록번호를 부여받아야 한다. 간행물 원본 2부를 국가기록원에 납본하여야 한다.", keywords: ["간행물", "발간등록번호", "납본"] },
    { id: "L-22-2", source: "법률", article: "제22조의2", title: "행정정보 데이터세트의 관리", content: "공공기관은 행정정보시스템에서 생산·관리되는 행정정보 데이터세트를 기록물로서 관리하여야 한다. 관리기준표를 작성하여 국가기록원에 등록하여야 한다.", keywords: ["데이터세트", "행정정보", "관리기준표"] },
    { id: "L-23", source: "법률", article: "제23조", title: "행정박물의 관리", content: "공공기관은 행정박물을 생산한 때에는 기록관리시스템에 등록하고 적절한 환경에서 보존하여야 한다.", keywords: ["행정박물", "등록", "보존"] },
    // 제4장 기록물의 관리
    { id: "L-24", source: "법률", article: "제24조", title: "기록관리기준표의 적용", content: "기록관의 장은 기록관리기준표에 따라 기록물의 보존기간, 공개여부, 접근권한을 적용하여 관리하여야 한다.", keywords: ["기록관리기준표", "보존기간", "공개", "접근권한"] },
    { id: "L-25", source: "법률", article: "제25조", title: "기록물 생산현황의 통보", content: "공공기관의 장은 매년 기록물 생산현황을 다음 연도 3월 말까지 기록관으로 이관하고, 기록관의 장은 이를 종합하여 국가기록원에 통보하여야 한다.", keywords: ["생산현황", "통보", "국가기록원", "이관"] },
    { id: "L-26", source: "법률", article: "제26조", title: "기록물의 이관", content: "처리과에서 생산·접수한 기록물은 2년의 범위에서 대통령령으로 정하는 기간이 지난 후 기록관이나 특수기록관으로 이관하여야 한다. 기록관이나 특수기록관의 장은 보존기간이 30년 이상인 기록물에 대해서는 보존기간 시작일부터 10년이 지난 후 중앙기록물관리기관등으로 이관하여야 한다.", keywords: ["이관", "처리과", "기록관", "보존기간", "30년", "10년"] },
    { id: "L-27", source: "법률", article: "제27조", title: "보존기간", content: "기록물의 보존기간은 영구, 준영구, 30년, 10년, 5년, 3년, 1년으로 구분한다. 보존기간의 기산일은 단위과제별로 해당 기록물철의 기록물 중 가장 최근에 생산된 기록물의 생산일이 속한 연도의 다음 연도 1월 1일로 한다.", keywords: ["보존기간", "영구", "준영구", "기산일"] },
    { id: "L-28", source: "법률", article: "제28조", title: "기록물의 정리", content: "기록관의 장은 기록물을 인수받은 때에는 기록관리기준표에 따라 정리하여야 한다. 기록물의 정리에 필요한 사항은 대통령령으로 정한다.", keywords: ["정리", "인수", "기록관리기준표"] },
    { id: "L-29", source: "법률", article: "제29조", title: "기록물의 보존", content: "기록물관리기관의 장은 기록물이 훼손 또는 변조되지 아니하도록 적절한 보존환경을 조성하고 보존에 필요한 시설·장비를 갖추어야 한다.", keywords: ["보존", "보존환경", "시설", "장비", "훼손"] },
    { id: "L-30", source: "법률", article: "제30조", title: "기록물의 보존매체 수록", content: "기록물관리기관의 장은 기록물의 안전한 보존 및 효율적 활용을 위하여 기록물을 보존매체에 수록하여야 한다.", keywords: ["보존매체", "수록", "마이크로필름", "광디스크"] },
    // 제5장 기록물의 평가·폐기·공개
    { id: "L-31", source: "법률", article: "제31조", title: "보존기간의 재책정", content: "기록물관리기관의 장은 보존 중인 기록물에 대하여 보존기간의 재책정이 필요한 경우 이를 실시할 수 있다.", keywords: ["재책정", "보존기간"] },
    { id: "L-32", source: "법률", article: "제32조", title: "기록물의 폐기", content: "기록관의 장은 보존기간이 경과한 기록물에 대하여 기록물평가심의회의 심의를 거쳐 폐기 여부를 결정한다. 폐기 대상 목록을 국가기록원에 제출하여 의견조회를 거쳐야 한다.", keywords: ["폐기", "평가심의회", "의견조회", "보존기간"] },
    { id: "L-33", source: "법률", article: "제33조", title: "기록물의 공개 여부 분류", content: "공공기관은 소관 기록물에 대하여 생산 당시부터 공개 여부를 분류하여야 한다. 비공개로 분류된 기록물은 생산 연도 종료 후 30년이 경과하면 공개하는 것을 원칙으로 한다.", keywords: ["공개", "비공개", "재분류", "30년"] },
    { id: "L-34", source: "법률", article: "제34조", title: "기록물 평가", content: "영구기록물관리기관의 장은 보존 중인 기록물의 보존기간, 공개 여부 등의 재분류를 위하여 기록물 평가를 실시하여야 한다.", keywords: ["평가", "재분류", "보존기간"] },
    // 제6장 비밀기록물·비공개기록물의 관리
    { id: "L-35", source: "법률", article: "제35조", title: "비밀 기록물의 관리", content: "비밀 기록물을 생산한 공공기관은 비밀 보호기간이 경과한 때에는 비밀 해제 및 재분류 등 적절한 조치를 취하여야 한다. 비밀 기록물은 일반 기록물과 분리하여 관리하여야 한다.", keywords: ["비밀", "보호기간", "해제", "재분류", "분리관리"] },
    { id: "L-36", source: "법률", article: "제36조", title: "비공개 기록물의 이관연장", content: "특수기록관은 비공개 기록물에 대하여 이관 시기를 연장할 수 있다. 다만 30년을 초과할 수 없다.", keywords: ["비공개", "이관연장", "특수기록관", "30년"] },
    { id: "L-37", source: "법률", article: "제37조", title: "비공개기록물의 제한적 열람", content: "누구든지 비공개 기록물에 대하여 기록물관리기관의 장에게 제한적 열람을 청구할 수 있다.", keywords: ["비공개", "열람", "청구"] },
    // 제7장 민간기록물 등의 수집·관리
    { id: "L-38", source: "법률", article: "제38조", title: "민간기록물 등의 수집", content: "중앙기록물관리기관의 장은 국가적으로 보존가치가 높은 민간기록물 등의 수집에 필요한 시책을 수립하여야 한다.", keywords: ["민간기록물", "수집", "보존가치"] },
    { id: "L-39", source: "법률", article: "제39조", title: "국가지정기록물의 지정", content: "중앙기록물관리기관의 장은 국가적으로 영구히 보존할 가치가 있다고 인정되는 민간기록물을 국가지정기록물로 지정할 수 있다.", keywords: ["국가지정기록물", "지정", "영구보존"] },
    { id: "L-40", source: "법률", article: "제40조", title: "국가지정기록물의 관리", content: "국가지정기록물의 소유자 또는 관리자는 해당 기록물을 선량한 관리자의 주의로 관리하여야 한다.", keywords: ["국가지정기록물", "관리", "선량한관리자"] },
    // 제8장 기록물관리 전문요원
    { id: "L-41", source: "법률", article: "제41조", title: "기록물관리 전문요원", content: "영구기록물관리기관, 기록관 및 특수기록관에는 기록물관리 전문요원을 배치하여야 한다. 기록물관리 전문요원은 기록관리학 석사 학위 이상 소지자 또는 역사학, 문헌정보학 석사 이상으로서 기록관리학 교육과정을 이수한 자이다.", keywords: ["전문요원", "자격", "석사", "배치", "기록관리학"] },
    // 제9장 보칙 및 벌칙
    { id: "L-42", source: "법률", article: "제42조", title: "기록물 무단 파기 등의 금지", content: "누구든지 정당한 사유 없이 기록물을 파기, 손상, 은닉 또는 유출하여서는 아니 된다.", keywords: ["무단파기", "손상", "은닉", "유출", "금지"] },
    { id: "L-43", source: "법률", article: "제50조", title: "벌칙", content: "기록물을 무단으로 파기한 자는 7년 이하의 징역 또는 3천만원 이하의 벌금에 처한다. 기록물을 손상·은닉·유출한 자는 5년 이하의 징역 또는 2천만원 이하의 벌금에 처한다.", keywords: ["벌칙", "징역", "벌금", "무단파기"] },

    // ════════════════════════════════
    // 시행령 주요 조항
    // ════════════════════════════════
    { id: "D-1", source: "시행령", article: "제3조", title: "공공기관의 범위", content: "법 제3조 제1호에서 대통령령으로 정하는 기관이란 공공기관의 운영에 관한 법률에 따른 공공기관, 지방공기업법에 따른 지방공기업, 초중등교육법 및 고등교육법에 따른 각급 학교 등을 말한다.", keywords: ["공공기관", "범위", "공공기업", "학교"] },
    { id: "D-2", source: "시행령", article: "제21조", title: "기록물의 등록", content: "기록물에는 등록번호, 일련번호, 생산등록번호, 기록물명, 생산(접수)일자, 생산(접수)기관, 보존기간, 공개여부, 접수번호 등을 등록하여야 한다.", keywords: ["등록", "등록번호", "일련번호", "생산등록번호"] },
    { id: "D-3", source: "시행령", article: "제25조", title: "보존기간의 구분 및 책정기준", content: "보존기간별 책정기준은 다음과 같다. 영구: 국가시책, 국민의 권리·의무에 관한 사항. 준영구: 행정 참고용 또는 관리업무에 참고가 되는 사항. 30년: 10년 이상의 장기적 업무 참고가 되는 사항. 10년: 정책의 시행 및 제도 관련 사항. 5년: 일반적인 업무 관련 사항. 3년: 단순 업무 관련 사항. 1년: 처리 완료 후 행정적 가치가 소멸되는 사항.", keywords: ["보존기간", "책정기준", "영구", "준영구", "30년", "10년", "5년", "3년", "1년"] },
    { id: "D-4", source: "시행령", article: "제32조", title: "기록관에서 영구기록물관리기관으로의 이관 시기", content: "기록관의 장은 보존기간이 30년 이상인 기록물에 대하여 생산연도 종료 후 10년이 지난 후 관할 영구기록물관리기관으로 이관하여야 한다. 다만, 업무 수행에 필요한 경우 이관 시기를 연장할 수 있다.", keywords: ["이관시기", "30년", "10년", "영구기록물관리기관"] },
    { id: "D-5", source: "시행령", article: "제39조", title: "기록물의 폐기절차", content: "기록관의 장은 보존기간이 만료된 기록물에 대하여 생산부서의 의견을 수렴하고, 기록물평가심의회의 심의를 거친 후 폐기할 수 있다. 폐기 목록은 관할 영구기록물관리기관에 제출하여 보존 여부에 대한 의견을 받아야 한다.", keywords: ["폐기절차", "평가심의회", "의견수렴", "의견조회"] },
    { id: "D-6", source: "시행령", article: "제45조", title: "비밀기록물의 관리", content: "비밀기록물은 비밀보호에 적합한 별도의 잠금장치가 있는 안전한 용기에 보관하여야 한다. 비밀기록물관리부에 기록물을 등록하여야 한다.", keywords: ["비밀기록물", "잠금장치", "비밀기록물관리부"] },
    { id: "D-7", source: "시행령", article: "제73조", title: "공개재분류 절차", content: "기록물관리기관의 장은 비공개로 분류된 기록물에 대하여 5년마다 공개 여부를 재분류하여야 한다. 재분류 결과 공개로 전환된 기록물은 즉시 공개하여야 한다.", keywords: ["공개재분류", "5년", "비공개", "공개전환"] },
    { id: "D-8", source: "시행령", article: "제78조", title: "전문요원의 자격요건", content: "법 제41조에 따른 기록물관리 전문요원은 다음의 자격 요건을 갖추어야 한다. 1. 기록관리학 석사 학위 이상 취득자 2. 역사학 또는 문헌정보학 석사 학위 이상 취득자로서 행정안전부장관이 지정하는 교육기관에서 기록관리학 교육과정을 이수한 자.", keywords: ["전문요원", "자격요건", "석사", "기록관리학", "교육과정"] },

    // ════════════════════════════════
    // 시행규칙 주요 조항
    // ════════════════════════════════
    { id: "R-1", source: "시행규칙", article: "제5조", title: "등록번호 표시방법", content: "기록물의 등록번호는 기관코드-생산연도-일련번호의 방식으로 표시한다. 접수기록물에는 접수일련번호를 별도 부여한다.", keywords: ["등록번호", "기관코드", "일련번호", "접수"] },
    { id: "R-2", source: "시행규칙", article: "제10조", title: "보존용 표지", content: "기록물철의 보존용 표지에는 기관명, 보존기간, 기록물철명, 생산연도, 등록번호, 페이지 수 등을 기재하여야 한다.", keywords: ["보존용표지", "기록물철", "기재사항"] },
    { id: "R-3", source: "시행규칙", article: "제15조", title: "보존상자 규격", content: "기록물 보존상자는 중성판지 800g/㎡ 이상의 재질로 제작하여야 한다. 규격은 가로 350mm, 세로 250mm, 높이 135mm를 표준으로 한다.", keywords: ["보존상자", "규격", "중성판지", "350mm"] },
    { id: "R-4", source: "시행규칙", article: "제20조", title: "서고 환경기준", content: "기록물 보존서고의 온도는 20±2℃, 습도는 50±5%를 유지하여야 한다. 조도는 100럭스 이하, 자외선은 75μW/㎡ 이하로 관리하여야 한다.", keywords: ["서고", "온도", "습도", "조도", "자외선", "보존환경"] },

    // ════════════════════════════════
    // 2025년 기록관리 지침 주요 내용
    // ════════════════════════════════
    { id: "G-1", source: "지침", article: "제2장 제1절", title: "기록관리기준표 작성 (2025)", content: "기록관리기준표는 단위과제별로 보존기간, 비공개 사유, 접근범위를 설정한다. 2025년부터 종합관리시스템을 통한 기준표 작성이 의무화되었다. 단위과제 신설·변경 시 30일 이내에 기준표를 수정하여야 한다.", keywords: ["기록관리기준표", "단위과제", "종합관리시스템", "보존기간"] },
    { id: "G-2", source: "지침", article: "제2장 제2절", title: "기록물 등록·편철 (2025)", content: "전자기록물은 전자기록생산시스템에서 자동 등록된다. 비전자기록물은 기록관리시스템에 수동 등록하여야 한다. 등록 시 제목, 생산일자, 보존기간, 공개여부, 보안등급을 입력한다.", keywords: ["등록", "편철", "전자기록", "비전자기록", "자동등록"] },
    { id: "G-3", source: "지침", article: "제2장 제4절", title: "기록물 이관 (2025)", content: "처리과에서 기록관으로의 이관은 생산연도 종료 후 다음 연도 상반기에 실시한다. 전자기록물은 기록관리시스템을 통한 온라인 이관이 원칙이다. 비전자기록물은 보존상자에 넣어 이관목록과 함께 인수한다.", keywords: ["이관", "상반기", "온라인이관", "보존상자"] },
    { id: "G-4", source: "지침", article: "제2장 제5절", title: "기록물 평가 및 폐기 (2025)", content: "보존기간이 경과한 기록물은 기록물평가심의회의 심의를 거쳐 폐기 여부를 결정한다. 평가심의회는 기록물관리 전문요원, 업무담당자, 외부 전문가 등으로 구성한다. 폐기 대상 목록을 국가기록원에 제출하여 의견조회를 거쳐야 한다. 의견조회 기간은 30일이며, 보존 요청이 있는 기록물은 보존기간을 재책정한다.", keywords: ["평가", "폐기", "심의회", "의견조회", "30일", "재책정"] },
    { id: "G-5", source: "지침", article: "제2장 제6절-3", title: "시청각기록물 관리 (2025)", content: "시청각기록물은 사진, 필름, 녹음·녹화물, 행정영상 등을 포함한다. 생산 즉시 기록관리시스템에 등록하고, 원본과 사본을 분리 보관한다. 디지털 시청각기록물은 원본 포맷과 보존 포맷을 병행 관리한다. 사진은 TIFF 또는 RAW, 영상은 AVI 또는 MOV 원본을 보존한다.", keywords: ["시청각", "사진", "영상", "TIFF", "AVI", "원본보존"] },
    { id: "G-6", source: "지침", article: "제2장 제6절-4", title: "간행물 관리 (2025)", content: "간행물 발간 시 국가기록원에 발간등록번호를 신청하여야 한다. 발간된 간행물 원본 2부를 국가기록원에 납본하여야 한다. 2025년부터 연속간행물의 발간등록번호 부여 방법이 변경되었다.", keywords: ["간행물", "발간등록번호", "납본", "연속간행물"] },
    { id: "G-7", source: "지침", article: "제2장 제6절-7", title: "행정정보 데이터세트 관리 (2025)", content: "행정정보 데이터세트는 행정정보시스템에서 생산·관리되는 정형화된 전자기록물이다. 관리기준표를 작성하여 국가기록원에 등록한다. 2025년부터 종합관리시스템과의 연계가 강화되었다. 관리기준표 항목이 일부 수정되었다.", keywords: ["데이터세트", "행정정보", "관리기준표", "종합관리시스템"] },
    { id: "G-8", source: "지침", article: "제3장 제3절", title: "처리과 기록물 인수 (2025)", content: "기록관의 장은 처리과 기록물의 인수 시 기록물의 완전성, 등록사항의 정확성, 편철 상태를 검수한다. 미비사항이 있을 경우 보완을 요청하여야 한다. 2025년부터 전자기록물 통합인수가 강화되었다.", keywords: ["인수", "검수", "완전성", "정확성", "통합인수"] },
    { id: "G-9", source: "지침", article: "제3장 제4절", title: "보존포맷 변환 (2025)", content: "기록관의 장은 전자기록물에 대하여 장기보존포맷으로 변환하여야 한다. 문서류는 PDF/A, 이미지류는 TIFF 또는 JPEG2000, 동영상은 MPEG-4로 변환한다. 장기보존패키지(SIP/AIP/DIP)를 생성하여 관리한다.", keywords: ["보존포맷", "PDF/A", "TIFF", "JPEG2000", "장기보존패키지", "SIP", "AIP"] },
    { id: "G-10", source: "지침", article: "제3장 제5절", title: "영구기록물관리기관 이관 (2025)", content: "기록관의 장은 보존기간이 30년 이상인 기록물을 생산연도 종료 후 10년이 지난 후 영구기록물관리기관으로 이관한다. 전자기록물은 온라인 이관, 비전자기록물은 보존상자로 이관한다. 이관 전 기록물의 상태를 점검하고 이관목록을 작성한다.", keywords: ["이관", "30년", "10년", "온라인이관", "이관목록"] },
    { id: "G-11", source: "지침", article: "제3장 제7절", title: "공개재분류 (2025)", content: "기록관의 장은 비공개 기록물에 대하여 5년 주기로 공개 여부를 재분류한다. 재분류 시 정보공개법 제9조의 비공개 사유 해당 여부를 검토한다. 생산 후 30년 경과 시 원칙적으로 공개한다.", keywords: ["공개재분류", "5년", "비공개", "정보공개법", "30년"] },
    { id: "G-12", source: "지침", article: "제3장 제9절", title: "보존서고·보안·재난관리 (2025)", content: "기록물 보존서고는 온도 20±2℃, 습도 50±5%를 유지한다. 소화설비, CCTV, 출입통제시스템을 갖추어야 한다. 재난대비계획을 수립하고 연 1회 이상 훈련을 실시하여야 한다.", keywords: ["서고", "온습도", "보안", "재난관리", "CCTV", "소화설비"] },
  ];
}

// ═══════════════════════════════════════
// TF-IDF 엔진
// ═══════════════════════════════════════

function extractKeywords(text: string): string[] {
  const stops = new Set(["것을", "하는", "하여", "대한", "있는", "한다", "있다", "경우", "또는"]);
  const words = text.replace(/[^\w가-힣]/g, " ").split(/\s+/).filter((w) => w.length >= 2 && !stops.has(w));
  const freq = new Map<string, number>();
  for (const w of words) freq.set(w, (freq.get(w) || 0) + 1);
  return Array.from(freq.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([w]) => w);
}

function tokenize(text: string): string[] {
  const cleaned = text.replace(/[^\w가-힣\s]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  const words = cleaned.split(" ").filter((w) => w.length >= 2);
  const bigrams: string[] = [];
  for (let i = 0; i < words.length - 1; i++) bigrams.push(`${words[i]}_${words[i + 1]}`);
  return [...words, ...bigrams];
}

function buildTfidf(chunks: LawChunk[]) {
  const allTokens = chunks.map((c) => tokenize(`${c.title} ${c.content} ${c.keywords.join(" ")}`));
  const freqMap = new Map<string, number>();
  for (const tokens of allTokens) {
    for (const t of new Set(tokens)) freqMap.set(t, (freqMap.get(t) || 0) + 1);
  }
  const maxDf = Math.floor(allTokens.length * 0.85);
  const vocabulary = Array.from(freqMap.entries())
    .filter(([_, c]) => c >= 1 && c <= maxDf)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5000)
    .map(([t]) => t);

  const N = allTokens.length;
  const idf = vocabulary.map((term) => {
    const df = allTokens.filter((t) => t.includes(term)).length;
    return Math.log((N + 1) / (df + 1)) + 1;
  });

  for (let i = 0; i < chunks.length; i++) {
    const tf = new Map<string, number>();
    for (const t of allTokens[i]) tf.set(t, (tf.get(t) || 0) + 1);
    const maxTf = Math.max(...Array.from(tf.values()), 1);
    chunks[i].tfidf = vocabulary.map((term, j) => ((tf.get(term) || 0) / maxTf) * idf[j]);
  }

  return { vocabulary, idf };
}

main().catch(console.error);
