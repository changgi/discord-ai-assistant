// tests/optimization.test.ts
import { describe, it, expect, beforeAll } from "vitest";

process.env.DISCORD_TOKEN = "test";
process.env.ANTHROPIC_API_KEY = "test";

describe("스마트 캐시", () => {
  let cache: any;
  beforeAll(async () => {
    cache = await import("../src/services/smart-cache");
    cache.initSmartCache();
  });

  it("캐시 저장 + 히트", () => {
    cache.cacheResponse("이관 기한 알려줘", "보존기간 경과 후 5년 이내입니다.", "legal");
    const result = cache.lookupCache("이관 기한");
    expect(result.hit).toBe(true);
    expect(result.response).toContain("5년");
  });

  it("유사 질문 캐시 히트", () => {
    cache.cacheResponse("폐기 절차가 어떻게 되나요?", "폐기심의 → 목록작성 → 통보 → 보류 → 폐기", "legal");
    const result = cache.lookupCache("폐기 절차 알려줘");
    expect(result.hit).toBe(true);
  });

  it("관련 없는 질문은 미스", () => {
    const result = cache.lookupCache("오늘 날씨 어때?");
    expect(result.hit).toBe(false);
  });

  it("통계 조회", () => {
    const stats = cache.getCacheStats();
    expect(stats).toHaveProperty("entries");
    expect(stats).toHaveProperty("hitRate");
    expect(stats).toHaveProperty("tokensSaved");
    expect(stats.entries).toBeGreaterThan(0);
  });
});

describe("비용 최적화 라우터", () => {
  let opt: any;
  beforeAll(async () => {
    opt = await import("../src/services/cost-optimizer");
    opt.initCostOptimizer();
  });

  it("조항 직접 조회 → Level 0 (로컬)", () => {
    const r = opt.routeQuery("제26조");
    expect(r.level).toBe(0);
    expect(r.model).toBe("local");
    expect(r.localResponse).toContain("제26조");
  });

  it("카테고리 질문 → Level 0 (로컬)", () => {
    const r = opt.routeQuery("이관 관련 조항");
    expect(r.level).toBe(0);
    expect(r.localResponse).toContain("이관");
  });

  it("퀴즈 요청 → Level 0 (로컬)", () => {
    const r = opt.routeQuery("법령 퀴즈 내줘");
    expect(r.level).toBe(0);
    expect(r.localResponse).toContain("퀴즈");
  });

  it("인사말 → Level 1 (Haiku)", () => {
    const r = opt.routeQuery("안녕하세요");
    expect(r.level).toBe(1);
    expect(r.model).toContain("haiku");
  });

  it("복잡한 분석 질문 → Level 2 (Sonnet)", () => {
    const r = opt.routeQuery("공공기록물관리법과 정보공개법의 기록물 공개 기준 차이를 비교 분석하고 각각의 적용 사례를 설명해주세요");
    expect(r.level).toBe(2);
    expect(r.model).toContain("sonnet");
  });

  it("비용 통계", () => {
    const stats = opt.getCostStats();
    expect(stats).toHaveProperty("totalCost");
    expect(stats).toHaveProperty("totalSaved");
    expect(stats).toHaveProperty("efficiency");
    expect(stats.local.calls).toBeGreaterThan(0);
  });
});

describe("FAQ 시드 데이터", () => {
  it("faq-seed.json 50개 이상", () => {
    const fs = require("fs");
    const path = require("path");
    const faqPath = path.join(process.cwd(), "data", "faq-seed.json");
    expect(fs.existsSync(faqPath)).toBe(true);
    const data = JSON.parse(fs.readFileSync(faqPath, "utf-8"));
    expect(data.faqs.length).toBeGreaterThanOrEqual(50);
  });

  it("관련 법령 데이터 존재", () => {
    const fs = require("fs");
    const path = require("path");
    const lawPath = path.join(process.cwd(), "data", "related-laws.json");
    expect(fs.existsSync(lawPath)).toBe(true);
    const data = JSON.parse(fs.readFileSync(lawPath, "utf-8"));
    expect(data.laws.length).toBe(3); // 전자정부법, 정보공개법, 개인정보보호법
  });
});
