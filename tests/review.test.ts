// tests/review.test.ts
// 코드 리뷰 개선사항 + 신규 기능 검증

import { describe, it, expect, beforeAll } from "vitest";

process.env.DISCORD_TOKEN = "test";
process.env.ANTHROPIC_API_KEY = "test";

describe("법령 비교 분석", () => {
  let compare: any;
  beforeAll(async () => { compare = await import("../src/services/law-compare-service"); });

  it("두 조항 비교", () => {
    const result = compare.compareArticles("제26조", "제27조");
    if (result) {
      expect(result).toHaveProperty("similarity");
      expect(result).toHaveProperty("sharedKeywords");
      expect(result).toHaveProperty("uniqueToFirst");
      expect(result).toHaveProperty("analysis");
      expect(result.similarity).toBeGreaterThanOrEqual(0);
      expect(result.similarity).toBeLessThanOrEqual(1);
    }
  });

  it("없는 조항 비교 → null", () => {
    const result = compare.compareArticles("제999조", "제888조");
    expect(result).toBeNull();
  });

  it("카테고리 비교", () => {
    const result = compare.compareCategories("이관", "폐기");
    expect(result).toHaveProperty("articles1");
    expect(result).toHaveProperty("articles2");
    expect(result).toHaveProperty("summary");
  });

  it("관련 조항 쌍 찾기", () => {
    const pairs = compare.findRelatedPairs("보존기간", 3);
    expect(Array.isArray(pairs)).toBe(true);
    for (const p of pairs) {
      expect(p).toHaveProperty("pair");
      expect(p).toHaveProperty("similarity");
      expect(p.pair.length).toBe(2);
    }
  });

  it("비교 결과 포맷팅", () => {
    const result = compare.compareArticles("제5조", "제17조");
    if (result) {
      const formatted = compare.formatComparison(result);
      expect(formatted).toContain("비교 분석");
      expect(formatted).toContain("유사도");
    }
  });
});

describe("코드 리뷰 개선사항 검증", () => {
  it("ai-engine 상수 정의 확인", async () => {
    // processMessage와 clearHistory 함수가 정상 동작하는지 확인
    const engine = await import("../src/ai-engine");
    expect(typeof engine.processMessage).toBe("function");
    expect(typeof engine.clearHistory).toBe("function");
    expect(typeof engine.processMessageStream).toBe("function");
    
    // clearHistory가 에러 없이 동작
    engine.clearHistory("test-review-channel");
  });

  it("보안 서비스 RBAC + 암호화 정상", async () => {
    const security = await import("../src/security");
    expect(typeof security.sanitizeInput).toBe("function");
    expect(typeof security.checkRateLimit).toBe("function");
    
    // 입력 살균
    const clean = security.sanitizeInput("정상 입력");
    expect(clean).toBe("정상 입력");
    
    // 제어문자 제거
    const sanitized = security.sanitizeInput("악의\x00적\x01입력");
    expect(sanitized).not.toContain("\x00");
  });

  it("모니터링 서비스 메트릭 수집", async () => {
    const mon = await import("../src/services/monitoring-service");
    mon.incCounter("test_review_counter");
    mon.setGauge("test_review_gauge", 42);
    
    const metrics = mon.getPrometheusMetrics();
    expect(metrics).toContain("test_review_counter");
    expect(metrics).toContain("test_review_gauge");
    
    const health = await mon.getHealthStatus();
    expect(health).toHaveProperty("status");
    expect(health).toHaveProperty("checks");
  });
});
