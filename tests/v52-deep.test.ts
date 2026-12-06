// tests/v52-deep.test.ts
import { describe, it, expect, beforeAll } from "vitest";

process.env.DISCORD_TOKEN = "test";
process.env.ANTHROPIC_API_KEY = "test";

describe("프롬프트 엔지니어링", () => {
  let pe: any;
  beforeAll(async () => { pe = await import("../src/services/prompt-engineering"); });

  it("5개 에이전트별 프롬프트 반환", () => {
    for (const t of ["education", "legal", "document", "media", "general"]) {
      const p = pe.getSystemPrompt(t);
      expect(p).toContain("기록이");
      expect(p.length).toBeGreaterThan(500);
    }
  });

  it("법령해석 프롬프트에 IRAC 포함", () => {
    const p = pe.getSystemPrompt("legal");
    expect(p).toContain("IRAC");
    expect(p).toContain("Issue");
    expect(p).toContain("Rule");
  });

  it("프롬프트 컨텍스트 주입", () => {
    const base = pe.getSystemPrompt("general");
    const enriched = pe.enrichPrompt(base, { userName: "카일", userRole: "admin", turnCount: 10 });
    expect(enriched).toContain("카일");
    expect(enriched).toContain("admin");
    expect(enriched).toContain("간결하게");
  });
});

describe("하이브리드 검색", () => {
  let hs: any;
  beforeAll(async () => { hs = await import("../src/services/hybrid-search"); });

  it("하이브리드 검색 결과", () => {
    const results = hs.hybridSearch("이관 기한", 5);
    expect(Array.isArray(results)).toBe(true);
    for (const r of results) {
      expect(r).toHaveProperty("score");
      expect(r).toHaveProperty("matchType");
    }
  });

  it("질의 확장", () => {
    const expanded = hs.expandQuery("이관 기한");
    expect(expanded.length).toBeGreaterThan(1);
    expect(expanded).toContain("이관 기한");
  });

  it("검색 품질 메트릭", () => {
    const results = hs.hybridSearch("폐기 절차", 3);
    const metrics = hs.getSearchMetrics("폐기 절차", results);
    expect(metrics).toHaveProperty("relevanceEstimate");
    expect(metrics).toHaveProperty("diversityScore");
    expect(metrics).toHaveProperty("coverageScore");
  });
});

describe("품질 스코어러", () => {
  let qs: any;
  beforeAll(async () => { qs = await import("../src/services/quality-scorer"); });

  it("응답 품질 평가", () => {
    const score = qs.evaluateResponse(
      "이관 기한은?",
      "공공기록물법 시행령 제33조에 따르면 보존기간 경과 후 5년 이내에 이관하여야 합니다. 예를 들어 2018년 생산, 보존기간 5년인 기록물은 2024년에 보존이 만료되어 2029년까지 이관해야 합니다.",
      "legal"
    );
    expect(score.overall).toBeGreaterThan(60);
    expect(score.dimensions.accuracy).toBeGreaterThan(70);
  });

  it("법령 인용 없는 법률 응답 → 경고", () => {
    const score = qs.evaluateResponse(
      "폐기 절차는?",
      "기록물을 폐기하려면 심의를 받아야 합니다.",
      "legal"
    );
    expect(score.flags).toContain("legal_no_citation");
  });

  it("품질 리포트 생성", () => {
    const report = qs.getQualityReport(7);
    expect(report).toHaveProperty("avgOverall");
    expect(report).toHaveProperty("avgByAgent");
    expect(report).toHaveProperty("trend");
  });
});

describe("기록관리 실무 도구", () => {
  let tk: any;
  beforeAll(async () => { tk = await import("../src/services/records-toolkit"); });

  it("보존기간 계산 — 5년", () => {
    const r = tk.calculateRetention(2018, "5년");
    expect(r.retentionEndYear).toBe(2023);
    expect(r.currentStatus).not.toBe("보존중");
    expect(r.timeline).toContain("2018");
  });

  it("보존기간 계산 — 영구", () => {
    const r = tk.calculateRetention(2020, "영구");
    expect(r.retentionEndYear).toBeNull();
    expect(r.currentStatus).toBe("영구보존");
  });

  it("이관일정 생성", () => {
    const schedule = tk.generateTransferSchedule("인사기록", 2010, "30년");
    expect(schedule.length).toBe(6);
    expect(schedule[0].legalBasis).toContain("공공기록물법");
  });

  it("편철 가이드", () => {
    const guide = tk.getFilingGuide("예산 집행");
    expect(guide.suggestedRetention).toBe("10년");
    expect(guide.metadataChecklist.length).toBeGreaterThan(5);
  });

  it("폐기 알림", () => {
    const alerts = tk.getDisposalAlerts([
      { name: "2015년 회의록", year: 2015, period: "5년" },
      { name: "2020년 일반문서", year: 2020, period: "3년" },
      { name: "법령 자료", year: 2000, period: "영구" },
    ]);
    expect(alerts.length).toBeGreaterThan(0);
    expect(alerts.some((a: string) => a.includes("폐기심의"))).toBe(true);
  });
});

describe("교육 콘텐츠 생성기", () => {
  let cg: any;
  beforeAll(async () => { cg = await import("../src/services/content-generator"); });

  it("요약 카드 생성", () => {
    const cards = cg.generateSummaryCards("이관", 3);
    expect(cards.length).toBeGreaterThan(0);
    expect(cards[0]).toHaveProperty("title");
    expect(cards[0]).toHaveProperty("keyPoints");
    expect(cards[0]).toHaveProperty("difficulty");
  });

  it("플래시카드 생성", () => {
    const cards = cg.generateFlashCards("폐기", 5);
    expect(cards.length).toBeGreaterThan(0);
    expect(cards[0]).toHaveProperty("front");
    expect(cards[0]).toHaveProperty("back");
  });

  it("시나리오 생성", () => {
    const scenario = cg.generateScenario("보존기간");
    expect(scenario).toHaveProperty("situation");
    expect(scenario).toHaveProperty("question");
    expect(scenario).toHaveProperty("hints");
    expect(scenario.relatedArticles.length).toBeGreaterThan(0);
  });
});

describe("이벤트 스토어", () => {
  let es: any;
  beforeAll(async () => { es = await import("../src/services/event-store"); });

  it("이벤트 발행", () => {
    const event = es.emitEvent("message.received", { text: "테스트 메시지" }, { channelId: "test" });
    expect(event).toHaveProperty("id");
    expect(event.type).toBe("message.received");
    expect(event.id).toMatch(/^evt_/);
  });

  it("이벤트 통계", () => {
    es.emitEvent("tool.called", { tool: "law_search" });
    es.emitEvent("response.generated", { length: 500 });
    const stats = es.getEventStats(1);
    expect(stats).toHaveProperty("totalEvents");
    expect(stats).toHaveProperty("byType");
  });
});
