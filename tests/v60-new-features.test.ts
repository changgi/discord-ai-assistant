// tests/v60-new-features.test.ts
import { describe, it, expect } from "vitest";

describe("응답 품질 평가기", () => {
  it("법령 인용 포함 응답 고점", async () => {
    const { evaluateResponse } = await import("../src/services/quality-evaluator");
    const r = evaluateResponse("이관 기한은?", "시행령 제33조에 따르면 보존기간 기산일로부터 2년 이내에 이관해야 합니다. 자세한 사항은 전문가에게 확인하세요.");
    expect(r.totalScore).toBeGreaterThan(50);
    expect(r.scores.accuracy).toBeGreaterThan(15);
  });
  it("배치 평가", async () => {
    const { batchEvaluate } = await import("../src/services/quality-evaluator");
    const r = batchEvaluate([
      { question: "이관?", response: "제19조에 따라 이관합니다." },
      { question: "폐기?", response: "네." },
    ]);
    expect(r.results.length).toBe(2);
    expect(r.averageScore).toBeGreaterThan(0);
  });
});

describe("법령 해석 체인", () => {
  it("이관 체인", async () => {
    const { interpretLaw } = await import("../src/services/law-interpretation-chain");
    const r = interpretLaw("이관 절차를 알려주세요");
    expect(r.chain.length).toBeGreaterThan(2);
    expect(r.relatedTopics).toContain("이관");
  });
  it("폐기 체인", async () => {
    const { interpretLaw } = await import("../src/services/law-interpretation-chain");
    const r = interpretLaw("폐기 심의 절차");
    expect(r.chain.some(c => c.article.includes("27"))).toBe(true);
  });
  it("포맷팅", async () => {
    const { interpretLaw, formatInterpretation } = await import("../src/services/law-interpretation-chain");
    const r = interpretLaw("비공개 재분류");
    expect(formatInterpretation(r)).toContain("법령 해석 체인");
  });
});

describe("실무 자동화 — 이관 목록", () => {
  it("이관 목록 생성", async () => {
    const { generateTransferList } = await import("../src/services/records-automation");
    const r = generateTransferList([
      { name: "2018년 총무과 문서", year: 2018, period: "5년", department: "총무과" },
      { name: "2020년 인사과 문서", year: 2020, period: "3년", department: "인사과" },
    ]);
    expect(r.items.length).toBe(2);
    expect(r.summary).toContain("이관 대상 목록");
  });
});

describe("실무 자동화 — 폐기 심의", () => {
  it("폐기 안건 생성", async () => {
    const { generateDisposalAgenda } = await import("../src/services/records-automation");
    const r = generateDisposalAgenda([
      { name: "만료 문서A", period: "5년", expiredYear: 2024 },
      { name: "역사적 문서B", period: "10년", expiredYear: 2024, historical: true },
    ]);
    expect(r.items.length).toBe(2);
    expect(r.items[1].recommendation).toBe("연장");
    expect(r.agenda).toContain("심의회 안건");
  });
});

describe("실무 자동화 — 정보공개", () => {
  it("공개 판정", async () => {
    const { assessDisclosure } = await import("../src/services/records-automation");
    const r = assessDisclosure("기관 예산 집행 내역을 공개해주세요");
    expect(r.decision).toBe("공개");
  });
  it("비공개 판정 (개인정보)", async () => {
    const { assessDisclosure } = await import("../src/services/records-automation");
    const r = assessDisclosure("직원 주민등록번호와 전화번호가 포함된 인사기록");
    expect(["비공개", "부분공개"]).toContain(r.decision);
  });
});

describe("실무 자동화 — 연간 보고서", () => {
  it("보고서 생성", async () => {
    const { generateAnnualReport } = await import("../src/services/records-automation");
    const r = generateAnnualReport({ year: 2024, totalRecords: 10000, newRecords: 1500, transferredRecords: 200, disposedRecords: 150, pendingTransfer: 10, reclassifiedRecords: 50, educationHours: 16, disclosureRequests: 30 });
    expect(r).toContain("연간 보고서");
    expect(r).toContain("이관 이행률");
  });
});

describe("교육 시뮬레이터", () => {
  it("시나리오 목록", async () => {
    const { listScenarios } = await import("../src/services/education-simulator");
    expect(listScenarios()).toContain("시뮬레이션");
  });
  it("시나리오 시작", async () => {
    const { startSimulation, formatScenario } = await import("../src/services/education-simulator");
    const s = startSimulation(undefined, "초급");
    expect(s).toBeTruthy();
    if (s) expect(formatScenario(s)).toContain("정답");
  });
  it("통계", async () => {
    const { getSimulatorStats } = await import("../src/services/education-simulator");
    expect(getSimulatorStats().totalScenarios).toBeGreaterThanOrEqual(5);
  });
});

describe("MCP 도구 수 v6.0", () => {
  it("48개 이상", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("mcp-server/index.ts", "utf-8");
    const count = (content.match(/\{ name: "/g) || []).length;
    expect(count).toBeGreaterThanOrEqual(48);
  });
});
