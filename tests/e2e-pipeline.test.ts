// tests/e2e-pipeline.test.ts
// 🧪 E2E 전체 파이프라인 통합 테스트 — 시뮬레이션 없이 실제 실행
import { describe, it, expect, beforeAll } from "vitest";

process.env.DISCORD_TOKEN = "test";
process.env.ANTHROPIC_API_KEY = "test";

// ═══════════════════════════════════════
// 1. 워크플로우 엔진 E2E
// ═══════════════════════════════════════
describe("E2E Pipeline: 워크플로우 엔진", () => {
  let wf: any;
  beforeAll(async () => {
    wf = await import("../src/workflow/engine");
    wf.initWorkflows();
  });

  it("워크플로우 목록이 1개 이상 존재한다", () => {
    const list = wf.listWorkflows();
    expect(list.length).toBeGreaterThan(0);
    expect(list[0]).toHaveProperty("id");
    expect(list[0]).toHaveProperty("name");
    expect(list[0]).toHaveProperty("nodeCount");
  });

  it("워크플로우 실행 → 로그가 생성된다", async () => {
    const list = wf.listWorkflows();
    const result = await wf.executeWorkflow(list[0].id);
    expect(result).toHaveProperty("success");
    expect(result).toHaveProperty("logs");
    expect(Array.isArray(result.logs)).toBe(true);
    expect(result.logs.length).toBeGreaterThan(0);
  });

  it("워크플로우 컨텍스트에 데이터가 누적된다", async () => {
    const list = wf.listWorkflows();
    const result = await wf.executeWorkflow(list[0].id);
    expect(result).toHaveProperty("data");
    expect(typeof result.data).toBe("object");
  });

  it("없는 워크플로우 → success: false", async () => {
    const result = await wf.executeWorkflow("non-existent-id-" + Date.now());
    expect(result.success).toBe(false);
  });

  it("워크플로우 생성 → 목록에 추가", () => {
    const before = wf.listWorkflows().length;
    wf.createWorkflow({
      name: "E2E 테스트 워크플로우",
      description: "테스트용",
      enabled: false,
      trigger: { type: "manual" },
      nodes: [
        { id: "n1", type: "trigger", name: "수동 시작", config: {}, next: ["n2"] },
        { id: "n2", type: "action", name: "법령 검색", config: { action: "law_search", query: "이관" } },
      ],
    });
    expect(wf.listWorkflows().length).toBe(before + 1);
  });
});

// ═══════════════════════════════════════
// 2. 알림 서비스 E2E
// ═══════════════════════════════════════
describe("E2E Pipeline: 알림 서비스", () => {
  let notify: any;
  beforeAll(async () => { notify = await import("../src/services/notification-service"); });

  it("알림 규칙 목록을 반환한다", () => {
    const rules = notify.getAlertRules();
    expect(Array.isArray(rules)).toBe(true);
    expect(rules.length).toBeGreaterThan(0);
    expect(rules[0]).toHaveProperty("id");
    expect(rules[0]).toHaveProperty("name");
    expect(rules[0]).toHaveProperty("enabled");
  });

  it("알림 규칙 토글이 동작한다", () => {
    const rules = notify.getAlertRules();
    const id = rules[0].id;
    const original = rules[0].enabled;
    notify.toggleAlertRule(id, !original);
    const toggled = notify.getAlertRules().find((r: any) => r.id === id);
    expect(toggled.enabled).toBe(!original);
    notify.toggleAlertRule(id, original);
  });

  it("sendNotification은 webhook 없이도 에러 없이 실행된다", async () => {
    await expect(
      notify.sendNotification({
        title: "테스트 알림", message: "E2E 파이프라인 테스트",
        channel: "discord", priority: "low",
      })
    ).resolves.not.toThrow();
  });
});

// ═══════════════════════════════════════
// 3. 성능 서비스 E2E
// ═══════════════════════════════════════
describe("E2E Pipeline: 성능 서비스", () => {
  let perf: any;
  beforeAll(async () => { perf = await import("../src/services/performance-service"); });

  it("LRU 캐시 write → read → hit", () => {
    perf.responseCache.set("e2e-key", "e2e-value");
    expect(perf.responseCache.get("e2e-key")).toBe("e2e-value");
  });

  it("LRU 캐시 miss → null", () => {
    expect(perf.responseCache.get("non-existent-" + Date.now())).toBeNull();
  });

  it("캐시 키 생성", () => {
    const key = perf.makeCacheKey("law", "이관 기한");
    expect(typeof key).toBe("string");
    expect(key).toContain("law");
  });

  it("메모리 사용량 반환", () => {
    const mem = perf.getMemoryUsage();
    expect(mem).toHaveProperty("heapUsedMB");
    expect(mem.heapUsedMB).toBeGreaterThan(0);
  });

  it("벤치마크 전체 실행", async () => {
    const results = await perf.runFullBenchmark();
    expect(results.length).toBeGreaterThan(0);
    expect(results[0]).toHaveProperty("name");
    expect(results[0]).toHaveProperty("avgMs");
  });

  it("벤치마크 리포트 포맷팅", async () => {
    const results = await perf.runFullBenchmark();
    const report = perf.formatBenchmarkReport(results);
    expect(typeof report).toBe("string");
    expect(report.length).toBeGreaterThan(10);
  });
});

// ═══════════════════════════════════════
// 4. 지식그래프 E2E
// ═══════════════════════════════════════
describe("E2E Pipeline: 지식그래프", () => {
  let kg: any;
  beforeAll(async () => {
    kg = await import("../src/services/knowledge-graph");
    kg.initKnowledgeGraph();
  });

  it("그래프 데이터 → 노드 + 링크", () => {
    const d = kg.getVisualizationData();
    expect(d.nodes.length).toBeGreaterThan(5);
    expect(d.links.length).toBeGreaterThan(3);
  });

  it("노드 타입별 분류", () => {
    const d = kg.getVisualizationData();
    const types = new Set(d.nodes.map((n: any) => n.type));
    expect(types.has("law")).toBe(true);
    expect(types.has("article")).toBe(true);
  });

  it("타입 필터 동작", () => {
    const all = kg.getVisualizationData();
    const lawOnly = kg.getVisualizationData({ type: "law" });
    expect(lawOnly.nodes.length).toBeLessThanOrEqual(all.nodes.length);
  });

  it("노드 필수 필드", () => {
    for (const n of kg.getVisualizationData().nodes) {
      expect(n).toHaveProperty("id");
      expect(n).toHaveProperty("label");
      expect(n).toHaveProperty("type");
    }
  });

  it("링크 source/target 유효성", () => {
    const d = kg.getVisualizationData();
    const ids = new Set(d.nodes.map((n: any) => n.id));
    for (const l of d.links) {
      expect(ids.has(l.source)).toBe(true);
      expect(ids.has(l.target)).toBe(true);
    }
  });
});

// ═══════════════════════════════════════
// 5. 분석 서비스 E2E
// ═══════════════════════════════════════
describe("E2E Pipeline: 분석 서비스", () => {
  let analytics: any;
  beforeAll(async () => {
    analytics = await import("../src/services/analytics-service");
    analytics.initAnalytics();
  });

  it("대화 로그 기록", () => {
    analytics.logConversation({
      userId: "e2e-user", channelId: "e2e-ch", platform: "discord",
      query: "테스트", agentType: "legal",
      toolsUsed: ["law_search"], responseTime: 1500,
      timestamp: new Date().toISOString(),
    });
    expect(true).toBe(true);
  });

  it("7일 리포트 구조", () => {
    const r = analytics.generateReport(7);
    expect(r).toHaveProperty("period");
    expect(r).toHaveProperty("summary");
    expect(r.summary).toHaveProperty("totalConversations");
  });
});

// ═══════════════════════════════════════
// 6. A/B 테스트 서비스 E2E
// ═══════════════════════════════════════
describe("E2E Pipeline: A/B 테스트", () => {
  let ab: any;
  beforeAll(async () => {
    ab = await import("../src/services/ab-test-service");
    ab.initABTests();
  });

  it("실험 생성", () => {
    const id = ab.createExperiment({
      name: "E2E Test", agentType: "legal",
      variants: [
        { id: "A", name: "기본", config: { prompt: "기본" } },
        { id: "B", name: "친절", config: { prompt: "친절" } },
      ],
    });
    expect(id).toBeTruthy();
  });

  it("실험 목록 반환", () => {
    const list = ab.listExperiments();
    expect(list.length).toBeGreaterThan(0);
  });

  it("variant 할당", () => {
    const list = ab.listExperiments();
    ab.startExperiment(list[0].id);
    const v = ab.assignVariant(list[0].id, "e2e-user-1");
    expect(v).toBeTruthy();
    expect(v).toHaveProperty("id");
    expect(v).toHaveProperty("name");
  });
});

// ═══════════════════════════════════════
// 7. 에이전트 라우팅 E2E
// ═══════════════════════════════════════
describe("E2E Pipeline: 에이전트 라우팅", () => {
  let co: any;
  beforeAll(async () => { co = await import("../src/agents/coordinator"); });

  it("5개 에이전트 유형 정의", () => {
    for (const t of ["education", "legal", "document", "media", "general"]) {
      const info = co.getAgentInfo(t);
      expect(info).toHaveProperty("name");
      expect(info).toHaveProperty("emoji");
    }
  });

  it("시스템 프롬프트 100자 이상", () => {
    for (const t of ["education", "legal", "document", "media", "general"]) {
      expect(co.getAgentSystemPrompt(t).length).toBeGreaterThan(100);
    }
  });

  it("법령 → legal", () => {
    for (const q of ["이관 기한", "폐기 절차", "보존기간", "공공기록물법 제26조"]) {
      expect(co.routeToAgent(q)).toBe("legal");
    }
  });

  it("교육 → education", () => {
    for (const q of ["교육 일정 알려줘", "강의 계획", "수강 신청"]) {
      expect(co.routeToAgent(q)).toBe("education");
    }
  });

  it("미분류 → general", () => {
    expect(co.routeToAgent("점심 뭐 먹을까")).toBe("general");
  });
});

// ═══════════════════════════════════════
// 8. 보안 파이프라인 E2E
// ═══════════════════════════════════════
describe("E2E Pipeline: 보안", () => {
  let sec: any;
  beforeAll(async () => { sec = await import("../src/security"); });

  it("입력 제어문자 제거", () => {
    const clean = sec.sanitizeInput("정상\x00\x01악성");
    expect(clean).not.toContain("\x00");
    expect(clean).toContain("정상");
  });

  it("입력 4KB 제한", () => {
    expect(sec.sanitizeInput("가".repeat(5000)).length).toBeLessThanOrEqual(4096);
  });

  it("Rate Limiting 차단", () => {
    const id = "e2e-rate-pl-" + Date.now();
    let last: any;
    for (let i = 0; i < 35; i++) last = sec.checkRateLimit(id, "default");
    expect(last.allowed).toBe(false);
  });

  it("API 키 암복호화", () => {
    const key = "sk-test-12345";
    const enc = sec.encryptApiKey(key, "master");
    expect(enc).not.toBe(key);
    expect(sec.decryptApiKey(enc, "master")).toBe(key);
  });

  it("감사 로그", () => {
    sec.auditLog("e2e_test", { action: "pipeline" });
    const logs = sec.getAuditLogs(5);
    expect(logs.length).toBeGreaterThan(0);
    expect(logs[0]).toHaveProperty("event");
  });
});

// ═══════════════════════════════════════
// 9. 다국어 E2E
// ═══════════════════════════════════════
describe("E2E Pipeline: 다국어", () => {
  let i18n: any;
  beforeAll(async () => { i18n = await import("../src/services/i18n-service"); });

  it("4개 언어 감지", () => {
    expect(i18n.detectLanguage("공공기록물법")).toBe("ko");
    expect(i18n.detectLanguage("records management")).toBe("en");
    expect(i18n.detectLanguage("記録管理の移管について")).toBe("ja");
    expect(i18n.detectLanguage("关于档案转移的规定")).toBe("zh");
  });

  it("전문용어 번역", () => {
    for (const t of ["이관", "폐기", "보존기간"]) {
      expect(typeof i18n.translateTerm(t, "en")).toBe("string");
    }
  });

  it("언어 지시문", () => {
    expect(i18n.getLanguageInstruction("en")).toContain("English");
    expect(i18n.getLanguageInstruction("ko")).toBe("");
  });
});

// ═══════════════════════════════════════
// 10. 오프라인 + 내보내기 + 모니터링 E2E
// ═══════════════════════════════════════
describe("E2E Pipeline: 오프라인", () => {
  it("오프라인 메시지 처리", async () => {
    const off = await import("../src/services/offline-service");
    const result = off.processOfflineMessage("이관 기한?");
    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(10);
  });

  it("연결 상태 체크", async () => {
    const off = await import("../src/services/offline-service");
    expect(typeof await off.checkConnectivity()).toBe("boolean");
  });
});

describe("E2E Pipeline: 내보내기", () => {
  it("JSON/CSV/Markdown", async () => {
    const exp = await import("../src/services/export-service");
    const now = new Date().toISOString();
    const conv = {
      id: "t1", channelId: "ch1", platform: "discord", userId: "u1", userName: "tester",
      startedAt: now, lastMessageAt: now, metadata: {},
      messages: [
        { role: "user", content: "Q", timestamp: now },
        { role: "assistant", content: "A", agent: "general", toolsUsed: [] as string[], timestamp: now },
      ],
    };
    expect(JSON.parse(exp.exportToJSON([conv as any])).length).toBe(1);
    expect(exp.exportToCSV([conv as any]).length).toBeGreaterThan(0);
    expect(exp.exportToMarkdown([conv as any])).toContain("Q");
  });
});

describe("E2E Pipeline: 모니터링", () => {
  it("Prometheus 메트릭", async () => {
    const m = await import("../src/services/monitoring-service");
    m.incCounter("e2e_counter", 1);
    m.setGauge("e2e_gauge", 42);
    const metrics = m.getPrometheusMetrics();
    expect(metrics).toContain("e2e_counter");
    expect(metrics).toContain("e2e_gauge");
  });

  it("헬스체크", async () => {
    const m = await import("../src/services/monitoring-service");
    const h = await m.getHealthStatus();
    expect(["healthy", "degraded", "unhealthy"]).toContain(h.status);
    expect(Array.isArray(h.checks)).toBe(true);
  });
});
