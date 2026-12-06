// scripts/seed-faq-cache.ts
// FAQ 시드 데이터를 스마트 캐시에 프리로드
// 사용법: npx tsx scripts/seed-faq-cache.ts

import * as fs from "fs";
import * as path from "path";

const FAQ_PATH = path.join(process.cwd(), "data", "faq-seed.json");
const CACHE_PATH = path.join(process.cwd(), "data", "response-cache.json");

function normalizeQuery(query: string): string {
  return query
    .replace(/[?？!！~.。,，\s]+/g, " ")
    .replace(/(알려줘|알려주세요|뭐야|뭐에요|이야|인가요|인가|할까요?|해줘|해주세요|좀|요|입니까)/g, "")
    .replace(/(언제|어떻게|무엇|어디|왜|몇|얼마)/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

async function main() {
  console.log("📚 FAQ 시드 데이터 로드 중...");

  if (!fs.existsSync(FAQ_PATH)) {
    console.error("❌ FAQ 파일 없음:", FAQ_PATH);
    process.exit(1);
  }

  const faqData = JSON.parse(fs.readFileSync(FAQ_PATH, "utf-8"));
  const faqs = faqData.faqs || [];
  console.log(`  ${faqs.length}개 FAQ 발견`);

  // 기존 캐시 로드 또는 초기화
  let cache: any = { entries: [], stats: { totalHits: 0, totalMisses: 0, tokensSaved: 0 } };
  if (fs.existsSync(CACHE_PATH)) {
    cache = JSON.parse(fs.readFileSync(CACHE_PATH, "utf-8"));
    console.log(`  기존 캐시: ${cache.entries.length}개`);
  }

  const existingNormalized = new Set(cache.entries.map((e: any) => e.normalizedQuery));
  let added = 0;
  let skipped = 0;

  for (const faq of faqs) {
    const normalized = normalizeQuery(faq.q);
    if (existingNormalized.has(normalized)) {
      skipped++;
      continue;
    }

    cache.entries.push({
      query: faq.q,
      normalizedQuery: normalized,
      response: `💡 **${faq.q}**\n\n${faq.a}`,
      agentType: faq.category === "이관" || faq.category === "폐기" || faq.category === "보존기간" || faq.category === "공개" ? "legal" : "education",
      hitCount: 0,
      createdAt: new Date().toISOString(),
      lastHitAt: new Date().toISOString(),
    });
    existingNormalized.add(normalized);
    added++;
  }

  // 관련 법령 데이터도 추가
  const RELATED_PATH = path.join(process.cwd(), "data", "related-laws.json");
  if (fs.existsSync(RELATED_PATH)) {
    const relatedData = JSON.parse(fs.readFileSync(RELATED_PATH, "utf-8"));
    for (const law of relatedData.laws || []) {
      for (const art of law.articles || []) {
        const q = `${law.source} ${art.article}`;
        const normalized = normalizeQuery(q);
        if (existingNormalized.has(normalized)) continue;

        cache.entries.push({
          query: q,
          normalizedQuery: normalized,
          response: `📖 **${law.source} ${art.article} (${art.title})**\n\n${art.content}\n\n🏷️ 키워드: ${art.keywords.join(", ")}`,
          agentType: "legal",
          hitCount: 0,
          createdAt: new Date().toISOString(),
          lastHitAt: new Date().toISOString(),
        });
        existingNormalized.add(normalized);
        added++;
      }
    }
  }

  // 저장
  const dir = path.dirname(CACHE_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2));

  console.log(`\n✅ FAQ 시드 완료`);
  console.log(`  추가: ${added}개`);
  console.log(`  중복 스킵: ${skipped}개`);
  console.log(`  총 캐시: ${cache.entries.length}개`);
}

main().catch(console.error);
