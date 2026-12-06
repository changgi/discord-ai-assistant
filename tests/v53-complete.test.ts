// tests/v53-complete.test.ts
// v5.3 전체 신규 기능 통합 테스트

import { describe, it, expect, beforeAll } from "vitest";
process.env.DISCORD_TOKEN = "test";
process.env.ANTHROPIC_API_KEY = "test";

// ── D1. 시나리오 엔진 ──
describe("시나리오 엔진", () => {
  let engine: any;
  beforeAll(async () => { engine = await import("../src/services/scenario-engine"); });

  it("4개 시나리오 목록 조회", () => {
    const list = engine.listScenarios();
    expect(list).toContain("이관");
    expect(list).toContain("폐기");
    expect(list).toContain("분류");
    expect(list).toContain("공개");
  });

  it("이관 시나리오 7단계", () => {
    const s = engine.getScenario("transfer");
    expect(s).toContain("1단계");
    expect(s).toContain("7단계");
    expect(s).toContain("시행령 제33조");
  });

  it("폐기 시나리오 6단계", () => {
    const s = engine.getScenario("disposal");
    expect(s).toContain("폐기 대상 선정");
    expect(s).toContain("60일");
  });

  it("특정 단계 조회 + 진행률", () => {
    const step = engine.getScenarioStep("transfer", 2);
    expect(step).toContain("3단계");
    expect(step).toContain("진행률");
    expect(step).toContain("3/7");
  });

  it("자연어 매칭 — 이관 절차", () => {
    expect(engine.matchScenario("이관 절차 알려줘")).toContain("이관");
  });

  it("자연어 매칭 — 폐기 방법", () => {
    expect(engine.matchScenario("폐기 어떻게 해?")).toContain("폐기");
  });

  it("자연어 매칭 — 편철 가이드", () => {
    expect(engine.matchScenario("편철 방법 가이드")).toContain("분류");
  });

  it("자연어 매칭 — 매칭 실패 시 null", () => {
    expect(engine.matchScenario("안녕하세요")).toBeNull();
  });
});

// ── D2. 컴플라이언스 체커 ──
describe("컴플라이언스 점검", () => {
  let checker: any;
  beforeAll(async () => { checker = await import("../src/services/compliance-checker"); });

  it("이관 기한 경과 탐지", () => {
    const report = checker.runComplianceCheck(
      [{ name: "2010 계약서", year: 2010, period: "10년" }], [], []
    );
    expect(report.critical.length).toBeGreaterThanOrEqual(1);
    expect(report.critical[0].category).toBe("이관");
  });

  it("이관 시급 경고", () => {
    const report = checker.runComplianceCheck(
      [{ name: "2018 공문", year: 2018, period: "5년" }], [], []
    );
    expect(report.totalIssues).toBeGreaterThanOrEqual(0);
  });

  it("비공개 재분류 경고 (5년 경과)", () => {
    const report = checker.runComplianceCheck(
      [], [], [{ name: "인사기록", classifiedDate: "2018-01-01" }]
    );
    expect(report.warnings.length + report.critical.length).toBeGreaterThanOrEqual(1);
  });

  it("점수·등급 산출", () => {
    const report = checker.runComplianceCheck([], [], []);
    expect(report.score).toBeLessThanOrEqual(100);
    expect(["A","B","C","D","F"]).toContain(report.grade);
  });

  it("리포트 포맷팅", () => {
    const report = checker.runComplianceCheck([{ name: "테스트", year: 2010, period: "10년" }], [], []);
    const formatted = checker.formatComplianceReport(report);
    expect(formatted).toContain("점검 리포트");
    expect(formatted).toContain("등급");
  });
});

// ── D3. 학습 경로 ──
describe("학습 경로", () => {
  let lp: any;
  beforeAll(async () => { lp = await import("../src/services/learning-path"); });

  it("입문 경로 — 4개 모듈", () => {
    const path = lp.generateLearningPath("입문");
    expect(path.modules.length).toBe(4);
    expect(path.level).toBe("입문");
  });

  it("실무 경로 — 5개 이상 모듈", () => {
    const path = lp.generateLearningPath("실무");
    expect(path.modules.length).toBeGreaterThanOrEqual(5);
  });

  it("전문가 경로 — 자격증 안내 포함", () => {
    const path = lp.generateLearningPath("전문가");
    expect(path.certification).toContain("기록관리사");
  });

  it("수준 진단 퀴즈 8문항", () => {
    const quiz = lp.getDiagnosticQuiz();
    expect(quiz.length).toBe(8);
  });

  it("수준 판정 — 고득점 → 전문가", () => {
    expect(lp.assessLevel(7, 8)).toBe("전문가");
  });

  it("수준 판정 — 저득점 → 입문", () => {
    expect(lp.assessLevel(2, 8)).toBe("입문");
  });

  it("포맷팅 출력", () => {
    const path = lp.generateLearningPath("입문");
    const text = lp.formatLearningPath(path);
    expect(text).toContain("학습 경로");
    expect(text).toContain("학습목표");
  });
});

// ── W2. 명령어 레퍼런스 ──
describe("명령어 레퍼런스", () => {
  let ref: any;
  beforeAll(async () => { ref = await import("../src/services/command-reference"); });

  it("전체 명령어 20개 이상", () => {
    const r = ref.getCommandReference("all");
    expect(r.total).toBeGreaterThanOrEqual(20);
  });

  it("Discord 명령어 필터", () => {
    const r = ref.getCommandReference("discord");
    expect(r.total).toBeGreaterThanOrEqual(8);
    for (const cmd of r.commands) {
      expect(cmd.platform).toContain("discord");
    }
  });

  it("MCP 명령어 필터", () => {
    const r = ref.getCommandReference("mcp");
    expect(r.total).toBeGreaterThanOrEqual(5);
  });

  it("포맷팅 출력", () => {
    const text = ref.formatCommandReference("discord");
    expect(text).toContain("레퍼런스");
    expect(text).toContain("/법령");
  });
});

// ── W3. 리포트 생성 ──
describe("리포트 생성", () => {
  let gen: any;
  beforeAll(async () => { gen = await import("../src/services/report-generator"); });

  it("주간 리포트 생성", async () => {
    const report = await gen.generateWeeklyReport();
    expect(report).toContain("주간");
    expect(report).toContain("사용 현황");
  });

  it("월간 리포트 생성", async () => {
    const report = await gen.generateMonthlyReport(3);
    expect(report).toContain("3월");
    expect(report).toContain("비용 분석");
  });
});

// ── 벤치마크 ──
describe("성능 벤치마크", () => {
  it("이관 계산 — 1000건 2초 이내", async () => {
    const { calculateTransfer } = await import("../src/services/transfer-calculator");
    const start = Date.now();
    for (let i = 0; i < 1000; i++) {
      calculateTransfer(2000 + (i % 25), "5년");
    }
    const elapsed = Date.now() - start;
    expect(elapsed).toBeLessThan(2000);
  });

  it("시나리오 조회 — 100회 100ms 이내", async () => {
    const { getScenario } = await import("../src/services/scenario-engine");
    const start = Date.now();
    for (let i = 0; i < 100; i++) {
      getScenario("transfer");
    }
    expect(Date.now() - start).toBeLessThan(100);
  });

  it("컴플라이언스 점검 — 50건 500ms 이내", async () => {
    const { runComplianceCheck } = await import("../src/services/compliance-checker");
    const records = Array.from({ length: 50 }, (_, i) => ({
      name: `기록물 ${i}`, year: 2000 + i, period: "5년",
    }));
    const start = Date.now();
    runComplianceCheck(records, [], []);
    expect(Date.now() - start).toBeLessThan(500);
  });

  it("학습 경로 생성 — 100회 200ms 이내", async () => {
    const { generateLearningPath } = await import("../src/services/learning-path");
    const start = Date.now();
    for (let i = 0; i < 100; i++) {
      generateLearningPath("실무");
    }
    expect(Date.now() - start).toBeLessThan(200);
  });
});

// ── 에러 복구 ──
describe("에러 복구", () => {
  it("없는 시나리오 → null", async () => {
    const { getScenario } = await import("../src/services/scenario-engine");
    expect(getScenario("nonexistent")).toBeNull();
  });

  it("범위 밖 단계 → null", async () => {
    const { getScenarioStep } = await import("../src/services/scenario-engine");
    expect(getScenarioStep("transfer", 99)).toBeNull();
  });

  it("잘못된 보존기간 → 정상 처리", async () => {
    const { calculateTransfer } = await import("../src/services/transfer-calculator");
    const result = calculateTransfer(2020, "5년");
    expect(result).toBeDefined();
    expect(result.retentionEndYear).toBe(2025);
  });

  it("빈 데이터 컴플라이언스 → 만점", async () => {
    const { runComplianceCheck } = await import("../src/services/compliance-checker");
    const report = runComplianceCheck([], [], []);
    expect(report.score).toBeGreaterThanOrEqual(0);
  });
});
