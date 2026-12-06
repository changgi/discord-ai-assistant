// tests/tools.test.ts
// 🧪 도구 레지스트리 및 법령DB 테스트
import { describe, it, expect, beforeAll } from "vitest";

// 환경변수 모킹 (API 키 없이 테스트)
process.env.DISCORD_TOKEN = "test";
process.env.ANTHROPIC_API_KEY = "test";

describe("도구 레지스트리", () => {
  let tools: any;

  beforeAll(async () => {
    tools = await import("../src/tools/index");
  });

  it("getAvailableTools에서 법령 도구 3개가 항상 포함된다", () => {
    const available = tools.getAvailableTools();
    const names = available.map((t: any) => t.name);
    expect(names).toContain("law_search");
    expect(names).toContain("law_get_article");
    expect(names).toContain("law_get_category");
  });

  it("ChromaDB 도구 2개가 항상 포함된다", () => {
    const available = tools.getAvailableTools();
    const names = available.map((t: any) => t.name);
    expect(names).toContain("chroma_search");
    expect(names).toContain("chroma_stats");
  });

  it("모든 도구에 name, description, input_schema가 있다", () => {
    const available = tools.getAvailableTools();
    for (const tool of available) {
      expect(tool.name).toBeTruthy();
      expect(tool.description).toBeTruthy();
      expect(tool.input_schema).toBeTruthy();
      expect(tool.input_schema.type).toBe("object");
    }
  });

  it("executeTool이 알 수 없는 도구에 대해 에러 반환", async () => {
    const result = await tools.executeTool("nonexistent_tool", {});
    expect(result).toContain("알 수 없는 도구");
  });
});

describe("법령 벡터 DB", () => {
  let lawDb: any;

  beforeAll(async () => {
    lawDb = await import("../src/services/law-vector-db");
  });

  it("searchLaw가 이관 관련 결과를 반환한다", () => {
    const results = lawDb.searchLaw("이관 기한", 3);
    expect(results.length).toBeGreaterThan(0);
    const hasTransfer = results.some(
      (r: any) => r.content.includes("이관") || r.keywords.includes("이관")
    );
    expect(hasTransfer).toBe(true);
  });

  it("searchLaw가 폐기 관련 결과를 반환한다", () => {
    const results = lawDb.searchLaw("폐기 절차", 3);
    expect(results.length).toBeGreaterThan(0);
    const hasDisposal = results.some(
      (r: any) => r.content.includes("폐기") || r.keywords.includes("폐기")
    );
    expect(hasDisposal).toBe(true);
  });

  it("getArticle이 제26조를 찾는다", () => {
    const article = lawDb.getArticle("제26조");
    expect(article).toBeTruthy();
    expect(article.article).toContain("제26조");
  });

  it("getArticle이 존재하지 않는 조항에 null을 반환한다", () => {
    const article = lawDb.getArticle("제999조");
    expect(article).toBeNull();
  });

  it("getByCategory가 이관 카테고리를 반환한다", () => {
    const results = lawDb.getByCategory("이관");
    expect(results.length).toBeGreaterThan(0);
  });
});
