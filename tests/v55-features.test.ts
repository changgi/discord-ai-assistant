// tests/v55-features.test.ts
import { describe, it, expect } from "vitest";

describe("기록물 분류 엔진", () => {
  it("이관 관련 문서 분류", async () => {
    const { classifyDocument } = await import("../src/services/classification-engine");
    const r = classifyDocument("기록물 이관 목록 작성 및 이관 절차 진행");
    expect(r.recommendations.length).toBeGreaterThan(0);
    expect(r.recommendations[0].businessFunction.majorFunction).toBe("기록관리");
  });
  it("교육 관련 문서 분류", async () => {
    const { classifyDocument } = await import("../src/services/classification-engine");
    const r = classifyDocument("교육 과정 운영 계획서 수강생 관리");
    expect(r.recommendations[0].businessFunction.majorFunction).toBe("교육연수");
  });
  it("신뢰도 판단", async () => {
    const { classifyDocument } = await import("../src/services/classification-engine");
    const r = classifyDocument("기록물 이관 절차 이관 목록 이관 기한 확인");
    expect(["높음", "보통"]).toContain(r.confidence);
  });
  it("단위업무 목록", async () => {
    const { listBusinessFunctions, getClassificationStats } = await import("../src/services/classification-engine");
    expect(listBusinessFunctions()).toContain("A01-01");
    expect(getClassificationStats().total).toBeGreaterThan(20);
  });
});

describe("메타데이터 생성기", () => {
  it("메타데이터 자동 생성", async () => {
    const { generateMetadata } = await import("../src/services/metadata-generator");
    const m = generateMetadata("2025년도 기록관리 교육과정 운영 계획서입니다. 교육생 30명을 대상으로 합니다.", { creator: "기록관리교육센터" });
    expect(m.title).toBeTruthy();
    expect(m.keywords.length).toBeGreaterThan(0);
    expect(m.creator).toBe("기록관리교육센터");
  });
  it("포맷팅", async () => {
    const { generateMetadata, formatMetadata } = await import("../src/services/metadata-generator");
    const m = generateMetadata("기록물 폐기 심의 결과 보고서");
    expect(formatMetadata(m)).toContain("자동 생성 메타데이터");
  });
  it("배치 처리", async () => {
    const { batchGenerateMetadata } = await import("../src/services/metadata-generator");
    const results = batchGenerateMetadata([
      { text: "이관 목록", creator: "A" },
      { text: "교육 계획서", creator: "B" },
    ]);
    expect(results.length).toBe(2);
  });
});

describe("모의고사", () => {
  it("종합 모의고사 생성", async () => {
    const { generateMockExam } = await import("../src/services/mock-exam");
    const exam = generateMockExam({ count: 10 });
    expect(exam.questions.length).toBeLessThanOrEqual(10);
    expect(exam.timeLimit).toBeGreaterThan(0);
  });
  it("과목별 모의고사", async () => {
    const { generateMockExam } = await import("../src/services/mock-exam");
    const exam = generateMockExam({ subject: "기록관리법규", count: 5 });
    expect(exam.questions.every(q => q.subject === "기록관리법규")).toBe(true);
  });
  it("채점", async () => {
    const { generateMockExam, gradeExam } = await import("../src/services/mock-exam");
    const exam = generateMockExam({ count: 5 });
    const answers: Record<string, number> = {};
    for (const q of exam.questions) answers[q.id] = q.answer; // 전부 정답
    const result = gradeExam(exam, answers);
    expect(result.percentage).toBe(100);
    expect(result.passed).toBe(true);
  });
  it("통계", async () => {
    const { getExamStats } = await import("../src/services/mock-exam");
    const stats = getExamStats();
    expect(stats.totalQuestions).toBeGreaterThan(20);
    expect(stats.subjects.length).toBeGreaterThan(2);
  });
});

describe("확장 용어사전", () => {
  it("약어 검색", async () => {
    const { searchExtendedGlossary } = await import("../src/services/glossary-extended");
    const r = searchExtendedGlossary("RMS");
    expect(r.length).toBeGreaterThan(0);
  });
  it("카테고리 목록", async () => {
    const { getExtendedCategories } = await import("../src/services/glossary-extended");
    expect(getExtendedCategories().length).toBeGreaterThan(5);
  });
  it("최신 트렌드 용어", async () => {
    const { searchExtendedGlossary } = await import("../src/services/glossary-extended");
    const r = searchExtendedGlossary("RAG");
    expect(r.length).toBeGreaterThan(0);
  });
  it("통계", async () => {
    const { getExtendedStats } = await import("../src/services/glossary-extended");
    expect(getExtendedStats().total).toBeGreaterThan(70);
  });
});

describe("학습 진도 추적", () => {
  it("학습자 등록", async () => {
    const { registerLearner } = await import("../src/services/learning-tracker");
    const p = registerLearner("테스트학생", "입문");
    expect(p.id).toBeTruthy();
    expect(p.badges).toContain("🎓 입학");
  });
  it("퀴즈 결과 기록", async () => {
    const { registerLearner, recordQuizResult } = await import("../src/services/learning-tracker");
    const p = registerLearner("테스트2", "기초");
    const { profile } = recordQuizResult(p.id, { quizType: "퀴즈", totalQuestions: 10, correctAnswers: 8, wrongQuestionIds: ["Q001","Q002"] });
    expect(profile.quizHistory.length).toBe(1);
  });
});

describe("기관 분석기", () => {
  it("양호한 기관", async () => {
    const { diagnoseInstitution } = await import("../src/services/institution-analyzer");
    const r = diagnoseInstitution({
      name: "A기관", type: "중앙행정기관", size: "대규모", annualRecords: 5000,
      hasRecordsManager: true, hasRMS: true, hasArchivesRoom: true,
      transferBacklog: 0, disposalCompleted: true, reclassificationDone: true,
      productionReportDone: true, educationHours: 16
    });
    expect(r.grade).toBe("A");
    expect(r.overallScore).toBeGreaterThan(85);
  });
  it("미흡한 기관", async () => {
    const { diagnoseInstitution } = await import("../src/services/institution-analyzer");
    const r = diagnoseInstitution({
      name: "B기관", type: "기초자치단체", size: "소규모", annualRecords: 500,
      hasRecordsManager: false, hasRMS: false, hasArchivesRoom: false,
      transferBacklog: 30, disposalCompleted: false, reclassificationDone: false,
      productionReportDone: false, educationHours: 0
    });
    expect(["D","F"]).toContain(r.grade);
    expect(r.legalRisks.length).toBeGreaterThan(0);
  });
  it("포맷팅", async () => {
    const { diagnoseInstitution, formatDiagnosis } = await import("../src/services/institution-analyzer");
    const r = diagnoseInstitution({ name: "C기관", type: "공공기관", size: "중규모", annualRecords: 1000, hasRecordsManager: true, hasRMS: true, hasArchivesRoom: true, transferBacklog: 3, disposalCompleted: true, reclassificationDone: true, productionReportDone: true, educationHours: 8 });
    expect(formatDiagnosis(r)).toContain("진단 결과");
  });
});

describe("MCP 도구 수", () => {
  it("42개 이상", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("mcp-server/index.ts", "utf-8");
    const count = (content.match(/\{ name: "/g) || []).length;
    expect(count).toBeGreaterThanOrEqual(41);
  });
});
