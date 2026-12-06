// tests/e2e.test.ts
// 🧪 E2E 통합 테스트 — 전체 파이프라인 검증 (77 테스트)
import { describe, it, expect, beforeAll } from "vitest";

process.env.DISCORD_TOKEN = "test";
process.env.ANTHROPIC_API_KEY = "test";

// ═══ 1. 라우팅 → 도구 선택 ═══
describe("E2E: 라우팅 → 도구 선택", () => {
  let routeToAgent: any, getAvailableTools: any, AGENTS: any;
  beforeAll(async () => {
    const c = await import("../src/agents/coordinator");
    routeToAgent = c.routeToAgent; AGENTS = c.AGENTS;
    const t = await import("../src/tools/index");
    getAvailableTools = t.getAvailableTools;
  });

  it("법률 → legal → law_search", () => {
    const t = routeToAgent("공공기록물법 제26조 이관 기한");
    expect(t).toBe("legal");
    expect(AGENTS[t].preferredTools).toContain("law_search");
  });
  it("교육 → education", () => { expect(routeToAgent("다음 주 교육 일정")).toBe("education"); });
  it("영상 → media", () => { expect(routeToAgent("유튜브 채널 구독자 수")).toBe("media"); });
  it("문서 → document", () => { expect(routeToAgent("Notion 문서 검색")).toBe("document"); });
  it("도구 스키마 유효성", () => {
    for (const t of getAvailableTools()) {
      expect(t.name).toBeTruthy();
      expect(t.input_schema.type).toBe("object");
    }
  });
});

// ═══ 2. 법령 RAG ═══
describe("E2E: 법령 RAG", () => {
  let lawDb: any, lawRag: any;
  beforeAll(async () => {
    lawDb = await import("../src/services/law-vector-db");
    lawRag = await import("../src/tools/law-rag");
  });

  it("검색 → 조항 → 카테고리 전체 흐름", () => {
    const r = lawDb.searchLaw("이관 기한", 3);
    expect(r.length).toBeGreaterThan(0);
    expect(lawDb.getArticle(r[0].article)).toBeTruthy();
    expect(lawDb.getByCategory("이관").length).toBeGreaterThan(0);
  });
  it("law_rag.search 포맷", async () => {
    const r = await lawRag.search("보존기간", 3);
    expect(r.length).toBeGreaterThan(0);
    expect(r[0]).toHaveProperty("source");
    expect(r[0]).toHaveProperty("article");
  });
  it("law_rag.getArticle", async () => {
    const r = await lawRag.getArticle("제26조");
    expect(r.article).toContain("제26조");
  });
  it("law_rag.getCategory", async () => {
    const r = await lawRag.getCategory("폐기");
    expect(r.length).toBeGreaterThan(0);
  });
});

// ═══ 3. 도구 실행 ═══
describe("E2E: 도구 실행", () => {
  let exec: any;
  beforeAll(async () => { exec = (await import("../src/tools/index")).executeTool; });

  it("law_search → JSON 배열", async () => {
    const r = JSON.parse(await exec("law_search", { query: "이관", limit: 3 }));
    expect(Array.isArray(r)).toBe(true);
    expect(r.length).toBeGreaterThan(0);
  });
  it("law_get_article → 제26조", async () => {
    const r = JSON.parse(await exec("law_get_article", { article: "제26조" }));
    expect(r.article).toContain("제26조");
  });
  it("chroma_stats → totalDocuments", async () => {
    const r = JSON.parse(await exec("chroma_stats", {}));
    expect(r).toHaveProperty("totalDocuments");
  });
  it("없는 도구 → error", async () => {
    const r = JSON.parse(await exec("nope", {}));
    expect(r.error).toBeTruthy();
  });
});

// ═══ 4. 보안 ═══
describe("E2E: 보안", () => {
  let rbac: any, sec: any;
  beforeAll(async () => {
    rbac = await import("../src/security/rbac");
    sec = await import("../src/security/index");
    rbac.initRBAC();
  });

  it("RBAC 권한", () => {
    // getOrCreateUser가 실제 API
    rbac.getOrCreateUser("e2e-admin", "discord", "관리자");
    rbac.setUserRole("e2e-admin", "admin");
    rbac.getOrCreateUser("e2e-guest", "discord", "게스트");
    // guest는 기본 role

    expect(rbac.canUseTool("e2e-admin", "notion_search")).toBe(true);
    expect(rbac.canUseTool("e2e-guest", "law_search")).toBe(true);
    expect(rbac.canUseTool("e2e-guest", "notion_search")).toBe(false);
  });

  it("입력 검증", () => {
    expect(sec.sanitizeInput("공공기록물법")).toBe("공공기록물법");
    expect(sec.sanitizeInput("a\x00b")).not.toContain("\x00");
    expect(sec.sanitizeInput("가".repeat(5000)).length).toBeLessThanOrEqual(4096);
  });

  it("Rate Limiting (default 30/min)", () => {
    expect(sec.checkRateLimit("e2e-ok-" + Date.now(), "default").allowed).toBe(true);
    const id = "e2e-flood-" + Date.now();
    let last: any;
    for (let i = 0; i < 35; i++) last = sec.checkRateLimit(id, "default");
    expect(last.allowed).toBe(false);
  });
});

// ═══ 5. 다국어 ═══
describe("E2E: 다국어", () => {
  let detect: any, getInst: any;
  beforeAll(async () => {
    const i = await import("../src/services/i18n-service");
    detect = i.detectLanguage; getInst = i.getLanguageInstruction;
  });

  it("ko → 빈 지시 (기본 언어)", () => {
    expect(detect("공공기록물법 설명")).toBe("ko");
    expect(getInst("ko")).toBe("");
  });
  it("en → English", () => {
    expect(detect("What is the deadline?")).toBe("en");
    expect(getInst("en")).toContain("English");
  });
  it("ja → 日本語", () => {
    expect(detect("記録管理について")).toBe("ja");
    expect(getInst("ja")).toContain("日本語");
  });
});

// ═══ 6. 모니터링 ═══
describe("E2E: 모니터링", () => {
  let mon: any;
  beforeAll(async () => { mon = await import("../src/services/monitoring-service"); });

  it("Prometheus 메트릭", () => {
    mon.incCounter("e2e_c", 1);
    mon.setGauge("e2e_g", 42);
    const m = mon.getPrometheusMetrics();
    expect(m).toContain("e2e_c");
    expect(m).toContain("e2e_g 42");
  });
  it("헬스체크", async () => {
    const h = await mon.getHealthStatus();
    expect(h.status).toBeTruthy();
    expect(h.checks.length).toBeGreaterThan(0);
  });
});

// ═══ 7. 워크플로우 ═══
describe("E2E: 워크플로우", () => {
  let wf: any, id: string;
  beforeAll(async () => { wf = await import("../src/workflow/engine"); });

  it("생성 + 목록", () => {
    const c = wf.createWorkflow({
      name: "E2E", description: "test", trigger: "manual", enabled: true,
      nodes: [{ id: "n1", type: "action", name: "set", config: { action: "set_variable", key: "r", value: "ok" } }],
    });
    id = c.id;
    expect(id).toBeTruthy();
    expect(wf.listWorkflows().length).toBeGreaterThan(0);
  });
  it("실행", async () => {
    const r = await wf.executeWorkflow(id, {});
    expect(r.success).toBe(true);
    expect(r.data.r).toBe("ok");
  });
});

// ═══ 8. 지식 그래프 ═══
describe("E2E: 지식 그래프", () => {
  let kg: any;
  beforeAll(async () => {
    kg = await import("../src/services/knowledge-graph");
    kg.initKnowledgeGraph(); // 법령 그래프 빌드
  });

  it("노드+링크 존재", () => {
    const d = kg.getVisualizationData();
    expect(d.nodes.length).toBeGreaterThan(0);
    expect(d.links.length).toBeGreaterThan(0);
  });
});

// ═══ 9. 분석 ═══
describe("E2E: 분석", () => {
  let an: any;
  beforeAll(async () => {
    an = await import("../src/services/analytics-service");
    an.initAnalytics();
  });

  it("로그 기록 + 리포트", () => {
    an.logConversation({
      timestamp: new Date().toISOString(),
      userId: "e2e",
      platform: "discord",
      query: "이관 기한?",
      agentType: "legal",
      toolsUsed: ["law_search"],
      responseTime: 1500,
    });
    const rpt = an.generateReport(7);
    // report.summary.totalConversations
    expect(rpt.summary.totalConversations).toBeGreaterThan(0);
  });
});

// ═══ 10. 캐시 ═══
describe("E2E: 캐시", () => {
  let perf: any;
  beforeAll(async () => { perf = await import("../src/services/performance-service"); });

  it("LRU set/get", () => {
    perf.responseCache.set("k", "v");
    expect(perf.responseCache.get("k")).toBe("v");
    expect(perf.responseCache.get("miss")).toBeNull();
  });
});
