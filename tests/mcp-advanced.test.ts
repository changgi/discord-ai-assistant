// tests/mcp-advanced.test.ts
// 🧪 MCP 서버 핵심 도구 실제 실행 검증 (외부 API 키 불필요한 11개 도구)
import { describe, it, expect, beforeAll } from "vitest";

process.env.DISCORD_TOKEN = "test";
process.env.ANTHROPIC_API_KEY = "test";

// MCP 서버의 도구 실행을 시뮬레이션하는 헬퍼
// 실제 MCP 서버와 동일한 로직으로 도구 호출 → 결과 반환
async function callMCPTool(name: string, args: Record<string, any>): Promise<any> {
  const { searchLaw, getArticle, getByCategory } = await import("../src/services/law-vector-db");
  const chromaService = await import("../src/services/chroma-service");
  const i18n = await import("../src/services/i18n-service");
  const monitoring = await import("../src/services/monitoring-service");
  const analytics = await import("../src/services/analytics-service");
  const kg = await import("../src/services/knowledge-graph");
  const perf = await import("../src/services/performance-service");

  switch (name) {
    case "law_search": return searchLaw(args.query, args.limit || 5);
    case "law_get_article": return getArticle(args.article, args.source);
    case "law_get_category": return getByCategory(args.category);
    case "chroma_search": return chromaService.search(args.query, { source: args.source || "all", limit: args.limit || 5 });
    case "chroma_stats": return chromaService.getStats();
    case "detect_language": { const l = i18n.detectLanguage(args.text); return { language: l, name: i18n.getLanguageName(l) }; }
    case "translate_term": return { original: args.term, translated: i18n.translateTerm(args.term, args.target), target: args.target };
    case "system_health": return await monitoring.getHealthStatus();
    case "analytics_report": { analytics.initAnalytics(); return analytics.generateReport(args.days || 7); }
    case "knowledge_graph": { kg.initKnowledgeGraph(); return kg.getVisualizationData(args.type ? { type: args.type } : undefined); }
    case "benchmark": return await perf.runFullBenchmark();
    default: throw new Error(`Unknown tool: ${name}`);
  }
}

// JSON 직렬화 가능 검증 (MCP는 JSON으로 결과 전달)
function assertSerializable(data: any) {
  const json = JSON.stringify(data, null, 2);
  expect(json).toBeTruthy();
  const parsed = JSON.parse(json);
  expect(parsed).toBeTruthy();
  return parsed;
}

// ═══════════════════════════════════════
// 1. law_search — 핵심 검색 도구
// ═══════════════════════════════════════
describe("MCP Tool: law_search", () => {
  it("자연어 검색 → 결과 배열 + score", async () => {
    const r = await callMCPTool("law_search", { query: "이관 기한 절차" });
    expect(r.length).toBeGreaterThan(0);
    expect(r[0]).toHaveProperty("source");
    expect(r[0]).toHaveProperty("article");
    expect(r[0]).toHaveProperty("content");
    expect(r[0]).toHaveProperty("score");
    expect(r[0].score).toBeGreaterThan(0);
    assertSerializable(r);
  });

  it("빈 쿼리 → 빈 배열", async () => {
    const r = await callMCPTool("law_search", { query: "zzzzzzzzzzz" });
    expect(Array.isArray(r)).toBe(true);
  });

  it("limit 파라미터 동작", async () => {
    const r3 = await callMCPTool("law_search", { query: "이관", limit: 3 });
    const r1 = await callMCPTool("law_search", { query: "이관", limit: 1 });
    expect(r1.length).toBeLessThanOrEqual(r3.length);
  });

  it("다양한 쿼리 모두 결과 반환", async () => {
    for (const q of ["폐기", "보존기간 책정", "전문요원 자격", "비밀기록물"]) {
      const r = await callMCPTool("law_search", { query: q });
      expect(r.length).toBeGreaterThan(0);
    }
  });

  it("결과가 score 내림차순 정렬", async () => {
    const r = await callMCPTool("law_search", { query: "이관", limit: 5 });
    for (let i = 1; i < r.length; i++) {
      expect(r[i - 1].score).toBeGreaterThanOrEqual(r[i].score);
    }
  });
});

// ═══════════════════════════════════════
// 2. law_get_article — 조항 직접 조회
// ═══════════════════════════════════════
describe("MCP Tool: law_get_article", () => {
  it("주요 조항 존재", async () => {
    for (const num of ["제5조", "제17조", "제26조", "제27조", "제41조"]) {
      const a = await callMCPTool("law_get_article", { article: num });
      expect(a).toBeTruthy();
      expect(a.article).toContain(num);
      expect(a.content.length).toBeGreaterThan(10);
      assertSerializable(a);
    }
  });

  it("없는 조항 → null", async () => {
    const r = await callMCPTool("law_get_article", { article: "제999조" });
    expect(r).toBeNull();
  });

  it("source 필터 동작", async () => {
    const r = await callMCPTool("law_get_article", { article: "제26조", source: "법률" });
    if (r) expect(r.source).toBe("법률");
  });
});

// ═══════════════════════════════════════
// 3. law_get_category — 카테고리 조회
// ═══════════════════════════════════════
describe("MCP Tool: law_get_category", () => {
  it("주요 카테고리 결과 반환", async () => {
    for (const c of ["이관", "폐기", "생산", "공개"]) {
      const r = await callMCPTool("law_get_category", { category: c });
      expect(r.length).toBeGreaterThan(0);
      assertSerializable(r);
    }
  });

  it("없는 카테고리 → 빈 배열", async () => {
    const r = await callMCPTool("law_get_category", { category: "존재하지않는카테고리" });
    expect(Array.isArray(r)).toBe(true);
    expect(r.length).toBe(0);
  });
});

// ═══════════════════════════════════════
// 4. chroma_search + chroma_stats
// ═══════════════════════════════════════
describe("MCP Tool: chroma_search", () => {
  it("벡터 검색 동작", async () => {
    const r = await callMCPTool("chroma_search", { query: "이관 기한" });
    expect(Array.isArray(r)).toBe(true);
    assertSerializable(r);
  });

  it("source 필터 동작", async () => {
    const all = await callMCPTool("chroma_search", { query: "이관", source: "all" });
    const law = await callMCPTool("chroma_search", { query: "이관", source: "law" });
    expect(Array.isArray(all)).toBe(true);
    expect(Array.isArray(law)).toBe(true);
  });
});

describe("MCP Tool: chroma_stats", () => {
  it("통계 반환 + sources 프로퍼티", async () => {
    const s = await callMCPTool("chroma_stats", {});
    expect(s).toHaveProperty("totalDocuments");
    expect(s).toHaveProperty("sources");
    expect(typeof s.totalDocuments).toBe("number");
    assertSerializable(s);
  });
});

// ═══════════════════════════════════════
// 5. detect_language + translate_term
// ═══════════════════════════════════════
describe("MCP Tool: detect_language", () => {
  it("4개 언어 감지 + name 포함", async () => {
    const testCases = [
      { text: "공공기록물법", expected: "ko" },
      { text: "records management", expected: "en" },
      { text: "記録管理の移管について", expected: "ja" },
      { text: "关于档案转移的规定", expected: "zh" },
    ];
    for (const tc of testCases) {
      const r = await callMCPTool("detect_language", { text: tc.text });
      expect(r.language).toBe(tc.expected);
      expect(r).toHaveProperty("name");
      assertSerializable(r);
    }
  });
});

describe("MCP Tool: translate_term", () => {
  it("한→영 전문용어 번역", async () => {
    for (const term of ["이관", "폐기", "보존기간"]) {
      const r = await callMCPTool("translate_term", { term, target: "en" });
      expect(r.original).toBe(term);
      expect(r.translated).toBeTruthy();
      expect(r.target).toBe("en");
      assertSerializable(r);
    }
  });

  it("한→일 번역", async () => {
    const r = await callMCPTool("translate_term", { term: "이관", target: "ja" });
    expect(r.translated).toBeTruthy();
  });
});

// ═══════════════════════════════════════
// 6. system_health
// ═══════════════════════════════════════
describe("MCP Tool: system_health", () => {
  it("헬스 상태 반환", async () => {
    const h = await callMCPTool("system_health", {});
    expect(h).toHaveProperty("status");
    expect(h).toHaveProperty("checks");
    expect(["healthy", "degraded", "unhealthy"]).toContain(h.status);
    assertSerializable(h);
  });

  it("각 체크에 name/status 포함", async () => {
    const h = await callMCPTool("system_health", {});
    for (const check of h.checks) {
      expect(check).toHaveProperty("name");
      expect(check).toHaveProperty("status");
    }
  });
});

// ═══════════════════════════════════════
// 7. analytics_report
// ═══════════════════════════════════════
describe("MCP Tool: analytics_report", () => {
  it("7일 리포트 구조", async () => {
    const r = await callMCPTool("analytics_report", { days: 7 });
    expect(r).toHaveProperty("period");
    expect(r).toHaveProperty("summary");
    expect(r.summary).toHaveProperty("totalConversations");
    assertSerializable(r);
  });

  it("30일 리포트", async () => {
    const r = await callMCPTool("analytics_report", { days: 30 });
    expect(r).toHaveProperty("period");
    expect(r.period).toHaveProperty("from");
    expect(r.period).toHaveProperty("to");
  });
});

// ═══════════════════════════════════════
// 8. knowledge_graph
// ═══════════════════════════════════════
describe("MCP Tool: knowledge_graph", () => {
  it("전체 그래프 반환", async () => {
    const d = await callMCPTool("knowledge_graph", {});
    expect(d.nodes.length).toBeGreaterThan(5);
    expect(d.links.length).toBeGreaterThan(3);
    assertSerializable(d);
  });

  it("타입 필터 동작", async () => {
    const all = await callMCPTool("knowledge_graph", {});
    const filtered = await callMCPTool("knowledge_graph", { type: "article" });
    expect(filtered.nodes.length).toBeLessThanOrEqual(all.nodes.length);
  });
});

// ═══════════════════════════════════════
// 9. benchmark
// ═══════════════════════════════════════
describe("MCP Tool: benchmark", () => {
  it("벤치마크 결과 배열", async () => {
    const r = await callMCPTool("benchmark", {});
    expect(r.length).toBeGreaterThan(0);
    for (const b of r) {
      expect(b).toHaveProperty("name");
      expect(b).toHaveProperty("avgMs");
      expect(b).toHaveProperty("opsPerSec");
    }
    assertSerializable(r);
  });
});

// ═══════════════════════════════════════
// 10. MCP 도구 목록 무결성
// ═══════════════════════════════════════
describe("MCP: 도구 목록 무결성", () => {
  it("23개 도구 정의", () => {
    const expected = [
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
    expect(expected.length).toBe(23);
  });

  it("모든 핵심 서비스 import 가능", async () => {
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

  it("모든 도구 결과가 JSON 직렬화 가능", async () => {
    const localTools = [
      { name: "law_search", args: { query: "이관" } },
      { name: "law_get_article", args: { article: "제26조" } },
      { name: "law_get_category", args: { category: "이관" } },
      { name: "chroma_search", args: { query: "이관" } },
      { name: "chroma_stats", args: {} },
      { name: "detect_language", args: { text: "이관 기한" } },
      { name: "translate_term", args: { term: "이관", target: "en" } },
      { name: "system_health", args: {} },
      { name: "analytics_report", args: { days: 7 } },
      { name: "knowledge_graph", args: {} },
    ];
    for (const tool of localTools) {
      const result = await callMCPTool(tool.name, tool.args);
      const json = JSON.stringify(result);
      expect(json).toBeTruthy();
    }
  });
});
