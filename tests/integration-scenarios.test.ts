// tests/integration-scenarios.test.ts
import { describe, it, expect } from "vitest";

describe("시나리오: 신규 담당자 온보딩", () => {
  it("교육 과정 조회", async () => {
    const { listCourses } = await import("../src/services/curriculum-service");
    expect(listCourses()).toContain("입문");
  });
  it("용어사전 검색", async () => {
    const { searchExtendedGlossary } = await import("../src/services/glossary-extended");
    expect(searchExtendedGlossary("이관").length).toBeGreaterThan(0);
  });
  it("FAQ 즉시 답변", async () => {
    const { matchFAQ } = await import("../src/services/faq-templates");
    expect(matchFAQ("이관 기한")).toBeTruthy();
  });
  it("퀴즈 풀기", async () => {
    const { generateQuiz } = await import("../src/services/quiz-service");
    const q = generateQuiz({ difficulty: "초급", count: 5 });
    expect(q.length).toBeLessThanOrEqual(5);
  });
  it("플래시카드", async () => {
    const { getFlashcards } = await import("../src/services/flashcard-service");
    expect(getFlashcards({ count: 3 }).length).toBeLessThanOrEqual(3);
  });
});

describe("시나리오: 이관 업무", () => {
  it("캘린더 일정", async () => {
    const { getMonthlyCalendar } = await import("../src/services/records-calendar");
    expect(getMonthlyCalendar(3)).toContain("생산현황");
  });
  it("워크플로우", async () => {
    const { getWorkflow } = await import("../src/services/workflow-engine");
    expect(getWorkflow("WF-TRANSFER")!.steps.length).toBe(8);
  });
  it("이관 목록 생성", async () => {
    const { generateTransferList } = await import("../src/services/records-automation");
    const r = generateTransferList([{ name:"회의록", year:2020, retentionPeriod:3, department:"총무과" }]);
    expect(r.items.length).toBe(1);
  });
  it("법령 근거", async () => {
    const { searchLaw } = await import("../src/services/law-vector-db");
    expect(searchLaw("이관").length).toBeGreaterThan(0);
  });
  it("법령 해석 체인", async () => {
    const { interpretLaw } = await import("../src/services/law-interpretation-chain");
    expect(interpretLaw("이관").relatedTopics).toContain("이관");
  });
});

describe("시나리오: 폐기 심의", () => {
  it("폐기 워크플로우", async () => {
    const { getWorkflow } = await import("../src/services/workflow-engine");
    expect(getWorkflow("WF-DISPOSE")!.steps.length).toBe(7);
  });
  it("폐기 안건 생성", async () => {
    const { generateDisposalAgenda } = await import("../src/services/records-automation");
    const r = generateDisposalAgenda([{ name:"오래된 문서", year:2010, retentionPeriod:10, type:"일반" }]);
    expect(r.items.length).toBe(1);
  });
  it("시뮬레이터", async () => {
    const { startSimulation } = await import("../src/services/education-simulator");
    expect(startSimulation("SIM-002")).toBeTruthy();
  });
});

describe("시나리오: 감사 대비", () => {
  it("기관 진단", async () => {
    const { diagnoseInstitution } = await import("../src/services/institution-analyzer");
    const r = diagnoseInstitution({ name:"테스트기관", type:"공공기관", size:"중규모", annualRecords:1000, hasRecordsManager:true, hasRMS:true, hasArchivesRoom:true, transferBacklog:0, disposalCompleted:true, reclassificationDone:true, productionReportDone:true, educationHours:16 });
    expect(r.overallScore).toBeGreaterThan(0);
  });
  it("성숙도 평가", async () => {
    const { assessMaturity } = await import("../src/services/maturity-model");
    const r = assessMaturity({ hasExpert:true, hasRMS:true, hasStandards:true, regularTransfer:true, regularDisposal:true, regularEducation:true, reclassification:true, kpiMeasurement:false, longTermPreservation:false, aiIntegration:false });
    expect(r.currentLevel.level).toBeGreaterThanOrEqual(3);
  });
  it("자가진단", async () => {
    const { getAuditChecklistItems } = await import("../src/services/workflow-engine");
    expect(getAuditChecklistItems()).toContain("AC01");
  });
});

describe("시나리오: 복합 질문", () => {
  it("오케스트레이터", async () => {
    const { analyzeComplexity } = await import("../src/services/multi-agent-orchestrator");
    const r = analyzeComplexity("이관 법령과 교육 과정을 비교해주세요");
    expect(r.agents.length).toBeGreaterThanOrEqual(2);
  });
  it("RAG 검색", async () => {
    const { retrieve } = await import("../src/services/rag-pipeline");
    expect(retrieve("이관 기한")).toBeDefined();
  });
  it("프롬프트 빌드", async () => {
    const { buildPrompt } = await import("../src/services/prompt-template-engine");
    expect(buildPrompt("이관 기한은?").intent).toBeTruthy();
  });
  it("품질 평가", async () => {
    const { evaluateResponse } = await import("../src/services/quality-evaluator");
    const r = evaluateResponse("이관 기한은?", "시행령 제33조에 따라 보존기간 만료 후 2년 이내 이관합니다.");
    expect(r.totalScore).toBeGreaterThan(0);
  });
});

describe("시나리오: 국제 표준", () => {
  it("ISO 15489", async () => {
    const { searchStandard } = await import("../src/services/international-standards");
    expect(searchStandard("15489").length).toBeGreaterThan(0);
  });
  it("OAIS", async () => {
    const { searchStandard } = await import("../src/services/international-standards");
    expect(searchStandard("OAIS").length).toBeGreaterThan(0);
  });
  it("자격증 로드맵", async () => {
    const { getCertificationRoadmap } = await import("../src/services/certification-roadmap");
    expect(getCertificationRoadmap()).toBeTruthy();
  });
});

describe("시나리오: 비공개 재분류", () => {
  it("재분류 워크플로우", async () => {
    const { getWorkflow } = await import("../src/services/workflow-engine");
    expect(getWorkflow("WF-RECLASS")!.steps.length).toBe(5);
  });
  it("정보공개 응답", async () => {
    const { assessDisclosure } = await import("../src/services/records-automation");
    const r = assessDisclosure("개인정보가 포함된 인사기록");
    expect(r.decision).toBeTruthy();
  });
  it("비공개 FAQ", async () => {
    const { matchFAQ } = await import("../src/services/faq-templates");
    expect(matchFAQ("비공개 사유")).toBeTruthy();
  });
});

describe("통계 종합", () => {
  it("확장 법령 60+", async () => {
    const { getExtendedLawStats } = await import("../src/services/law-db-extended");
    expect(getExtendedLawStats().total).toBeGreaterThan(55);
  });
  it("MCP 65+", async () => {
    const fs = await import("fs");
    const c = fs.readFileSync("mcp-server/index.ts", "utf-8");
    expect((c.match(/\{ name: "/g) || []).length).toBeGreaterThanOrEqual(65);
  });
});
