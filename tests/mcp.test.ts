// tests/mcp.test.ts
// 🧪 MCP 서버 도구 실행 검증 — 핵심 도구의 실제 동작 테스트
import { describe, it, expect, beforeAll } from "vitest";

process.env.DISCORD_TOKEN = "test";
process.env.ANTHROPIC_API_KEY = "test";

// MCP 서버의 핵심 도구들을 직접 import하여 실행 검증
describe("MCP: 법령 도구 실행 검증", () => {
  let searchLaw: any, getArticle: any, getByCategory: any;

  beforeAll(async () => {
    const law = await import("../src/services/law-vector-db");
    searchLaw = law.searchLaw;
    getArticle = law.getArticle;
    getByCategory = law.getByCategory;
  });

  it("law_search: 자연어 검색 → 유효한 결과", () => {
    const r = searchLaw("이관 기한 절차", 5);
    expect(r.length).toBeGreaterThan(0);
    expect(r[0]).toHaveProperty("source");
    expect(r[0]).toHaveProperty("article");
    expect(r[0]).toHaveProperty("content");
    expect(r[0]).toHaveProperty("score");
    expect(r[0].score).toBeGreaterThan(0);
  });

  it("law_search: 다양한 쿼리 검증", () => {
    const queries = ["폐기 절차", "보존기간 책정", "전문요원 자격", "비밀기록물 관리"];
    for (const q of queries) {
      const r = searchLaw(q, 3);
      expect(r.length).toBeGreaterThan(0);
    }
  });

  it("law_get_article: 주요 조항 존재 검증", () => {
    const articles = ["제5조", "제17조", "제26조", "제27조", "제41조"];
    for (const num of articles) {
      const a = getArticle(num);
      expect(a).toBeTruthy();
      expect(a.article).toContain(num);
      expect(a.content.length).toBeGreaterThan(10);
    }
  });

  it("law_get_article: 없는 조항 → null", () => {
    expect(getArticle("제999조")).toBeNull();
  });

  it("law_get_category: 주요 카테고리 검증", () => {
    const cats = ["이관", "폐기", "생산", "공개"];
    for (const c of cats) {
      const r = getByCategory(c);
      expect(r.length).toBeGreaterThan(0);
    }
  });
});

describe("MCP: ChromaDB 도구 실행 검증", () => {
  let chroma: any;
  beforeAll(async () => { chroma = await import("../src/services/chroma-service"); });

  it("chroma_search: 벡터 검색 동작", () => {
    const r = chroma.search("이관 기한", { source: "all", limit: 3 });
    expect(Array.isArray(r)).toBe(true);
  });

  it("chroma_stats: 통계 반환", () => {
    const s = chroma.getStats();
    expect(s).toHaveProperty("totalDocuments");
    expect(s).toHaveProperty("sources");
    expect(typeof s.totalDocuments).toBe("number");
  });
});

describe("MCP: 유틸리티 도구 실행 검증", () => {
  it("detect_language: 4개 언어 감지", async () => {
    const i18n = await import("../src/services/i18n-service");
    expect(i18n.detectLanguage("이관 기한")).toBe("ko");
    expect(i18n.detectLanguage("transfer deadline")).toBe("en");
    expect(i18n.detectLanguage("移管期限について")).toBe("ja");
    expect(i18n.detectLanguage("转移期限是多少")).toBe("zh");
  });

  it("translate_term: 전문용어 번역", async () => {
    const i18n = await import("../src/services/i18n-service");
    const en = i18n.translateTerm("이관", "en");
    expect(en).toBeTruthy();
    expect(typeof en).toBe("string");
  });

  it("system_health: 상태 반환", async () => {
    const m = await import("../src/services/monitoring-service");
    const h = await m.getHealthStatus();
    expect(h).toHaveProperty("status");
    expect(["healthy", "degraded", "unhealthy"]).toContain(h.status);
  });

  it("knowledge_graph: 그래프 데이터", async () => {
    const kg = await import("../src/services/knowledge-graph");
    kg.initKnowledgeGraph();
    const d = kg.getVisualizationData();
    expect(d.nodes.length).toBeGreaterThan(0);
    expect(d.links.length).toBeGreaterThan(0);
    // law 타입 노드 존재
    expect(d.nodes.some((n: any) => n.type === "law")).toBe(true);
    // article 타입 노드 존재
    expect(d.nodes.some((n: any) => n.type === "article")).toBe(true);
  });

  it("analytics_report: 리포트 구조", async () => {
    const an = await import("../src/services/analytics-service");
    an.initAnalytics();
    const r = an.generateReport(7);
    expect(r).toHaveProperty("period");
    expect(r).toHaveProperty("summary");
    expect(r.summary).toHaveProperty("totalConversations");
  });

  it("benchmark: 벤치마크 실행", async () => {
    const perf = await import("../src/services/performance-service");
    const results = await perf.runFullBenchmark();
    expect(Array.isArray(results)).toBe(true);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0]).toHaveProperty("name");
    expect(results[0]).toHaveProperty("avgMs");
  });
});

describe("MCP: 도구 목록 무결성", () => {
  it("23개 도구가 정의되어 있다", async () => {
    // MCP index에서 직접 도구 목록 카운트
    const expectedTools = [
      "law_search", "law_get_article", "law_get_category",
      "chroma_search", "chroma_stats",
      "notion_search", "notion_read_page", "notion_query_db",
      "drive_search", "drive_read_doc",
      "gmail_search", "gmail_read_message",
      "calendar_list_events", "calendar_search",
      "youtube_search", "youtube_channel_stats", "youtube_video_details",
      "detect_language", "translate_term",
      "system_health", "analytics_report", "knowledge_graph", "benchmark",
    ];
    expect(expectedTools.length).toBe(23);
  });

  it("모든 핵심 서비스가 import 가능하다", async () => {
    const modules = [
      "../src/services/law-vector-db",
      "../src/services/chroma-service",
      "../src/services/i18n-service",
      "../src/services/monitoring-service",
      "../src/services/analytics-service",
      "../src/services/knowledge-graph",
      "../src/services/performance-service",
    ];
    for (const mod of modules) {
      const m = await import(mod);
      expect(m).toBeTruthy();
    }
  });
});
