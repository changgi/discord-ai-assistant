// scripts/build-extended-law-db.ts
// 확장 법령 DB 구축 — 공공기록물법 + 전자정부법 + 정보공개법 + 개인정보보호법
// 조항 간 교차참조 관계까지 자동 매핑
// 사용법: npx tsx scripts/build-extended-law-db.ts

import * as fs from "fs";
import * as path from "path";

interface LawArticle {
  source: string;
  article: string;
  title?: string;
  content: string;
  category: string;
  keywords: string[];
  relatedArticles?: string[]; // "전자정부법 제29조" 형태
}

interface LawRelation {
  from: string;   // "공공기록물법 제26조"
  to: string;     // "정보공개법 제9조"
  type: "참조" | "상위규정" | "보충규정" | "대체규정" | "관련";
  description: string;
}

async function main() {
  console.log("⚖️ 확장 법령 DB 구축 시작...");

  // 1. 기존 법령 DB 로드
  const lawDbPath = path.join(process.cwd(), "data", "law-db.json");
  let existingArticles: LawArticle[] = [];
  if (fs.existsSync(lawDbPath)) {
    const raw = JSON.parse(fs.readFileSync(lawDbPath, "utf-8"));
    existingArticles = raw.articles || raw;
    console.log(`  기존 DB: ${existingArticles.length}개 조항`);
  }

  // 2. 관련 법령 로드
  const relatedPath = path.join(process.cwd(), "data", "related-laws.json");
  let relatedArticles: LawArticle[] = [];
  if (fs.existsSync(relatedPath)) {
    const raw = JSON.parse(fs.readFileSync(relatedPath, "utf-8"));
    for (const law of raw.laws || []) {
      for (const art of law.articles || []) {
        relatedArticles.push({
          source: law.source,
          article: art.article,
          title: art.title,
          content: art.content,
          category: art.category,
          keywords: art.keywords,
        });
      }
    }
    console.log(`  관련 법령: ${relatedArticles.length}개 조항`);
  }

  // 3. 교차참조 관계 정의
  const relations: LawRelation[] = [
    // 전자정부법 ↔ 공공기록물법
    { from: "공공기록물법 제20조", to: "전자정부법 제29조", type: "참조", description: "전자기록물의 원본 보관 기준" },
    { from: "공공기록물법 제20조", to: "전자정부법 제32조", type: "관련", description: "전자화문서의 효력 인정 기준" },
    { from: "공공기록물법 제32조", to: "전자정부법 제30조", type: "보충규정", description: "비밀기록물의 전자적 보안 기준" },

    // 정보공개법 ↔ 공공기록물법
    { from: "공공기록물법 제33조", to: "정보공개법 제9조", type: "참조", description: "기록물 비공개 기준" },
    { from: "공공기록물법 제33조", to: "정보공개법 제11조", type: "관련", description: "공개 여부 결정 기한" },
    { from: "공공기록물법 제33조", to: "정보공개법 제5조", type: "상위규정", description: "국민의 정보공개 청구권" },

    // 개인정보보호법 ↔ 공공기록물법
    { from: "공공기록물법 제33조", to: "개인정보보호법 제3조", type: "참조", description: "기록물 내 개인정보 처리 원칙" },
    { from: "공공기록물법 제27조", to: "개인정보보호법 제21조", type: "관련", description: "폐기 시 개인정보 파기 의무" },
    { from: "공공기록물법 제32조", to: "개인정보보호법 제29조", type: "보충규정", description: "기록물 보안의 안전조치 의무" },
    { from: "공공기록물법 제26조", to: "개인정보보호법 제15조", type: "관련", description: "보존기간 중 개인정보 수집·이용 근거" },

    // 정보공개법 ↔ 개인정보보호법
    { from: "정보공개법 제9조", to: "개인정보보호법 제3조", type: "관련", description: "비공개 사유 중 개인정보 보호" },
  ];

  // 4. 관계를 각 조항에 매핑
  const allArticles = [...existingArticles, ...relatedArticles];
  for (const rel of relations) {
    const fromArt = allArticles.find(a => `${a.source} ${a.article}` === rel.from);
    const toArt = allArticles.find(a => `${a.source} ${a.article}` === rel.to);
    if (fromArt) {
      if (!fromArt.relatedArticles) fromArt.relatedArticles = [];
      if (!fromArt.relatedArticles.includes(rel.to)) fromArt.relatedArticles.push(rel.to);
    }
    if (toArt) {
      if (!toArt.relatedArticles) toArt.relatedArticles = [];
      if (!toArt.relatedArticles.includes(rel.from)) toArt.relatedArticles.push(rel.from);
    }
  }

  // 5. 통합 DB 저장
  const outputPath = path.join(process.cwd(), "data", "law-db-extended.json");
  const output = {
    version: "2.0",
    buildDate: new Date().toISOString(),
    totalArticles: allArticles.length,
    sources: [...new Set(allArticles.map(a => a.source))],
    relations,
    articles: allArticles,
  };

  fs.writeFileSync(outputPath, JSON.stringify(output, null, 2));

  console.log(`\n✅ 확장 법령 DB 구축 완료`);
  console.log(`  총 조항: ${allArticles.length}개`);
  console.log(`  법령 수: ${output.sources.length}개 (${output.sources.join(", ")})`);
  console.log(`  교차참조: ${relations.length}개`);
  console.log(`  저장: ${outputPath}`);
}

main().catch(console.error);
