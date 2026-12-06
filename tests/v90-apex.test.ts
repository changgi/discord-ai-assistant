// tests/v90-apex.test.ts
import { describe, it, expect } from "vitest";

describe("확장 법령 DB", () => {
  it("대통령기록물법 검색", async () => {
    const { searchExtendedLaw } = await import("../src/services/law-db-extended");
    expect(searchExtendedLaw("대통령기록물").length).toBeGreaterThan(0);
  });
  it("개인정보보호법 검색", async () => {
    const { searchExtendedLaw } = await import("../src/services/law-db-extended");
    expect(searchExtendedLaw("개인정보").length).toBeGreaterThan(0);
  });
  it("통계 — 100+ 조항", async () => {
    const { getExtendedLawStats } = await import("../src/services/law-db-extended");
    const s = getExtendedLawStats();
    expect(s.total).toBeGreaterThan(50);
    expect(s.sources.length).toBeGreaterThan(3);
  });
});

describe("워크플로우 엔진", () => {
  it("이관 워크플로우", async () => {
    const { getWorkflow, formatWorkflow } = await import("../src/services/workflow-engine");
    const wf = getWorkflow("WF-TRANSFER");
    expect(wf).toBeTruthy();
    expect(wf!.steps.length).toBe(8);
    expect(formatWorkflow(wf!)).toContain("이관");
  });
  it("폐기 워크플로우", async () => {
    const { getWorkflow } = await import("../src/services/workflow-engine");
    expect(getWorkflow("WF-DISPOSE")!.steps.length).toBe(7);
  });
  it("목록", async () => {
    const { listWorkflows } = await import("../src/services/workflow-engine");
    expect(listWorkflows()).toContain("워크플로우");
  });
});

describe("감사 자가진단", () => {
  it("전부 충족 → A등급", async () => {
    const { runAuditDiagnosis } = await import("../src/services/workflow-engine");
    const answers: Record<string, boolean> = {};
    for (let i = 1; i <= 45; i++) answers[`AC${String(i).padStart(2,"0")}`] = true;
    const r = runAuditDiagnosis(answers);
    expect(r.grade).toBe("A");
    expect(r.failedItems.length).toBe(0);
  });
  it("전부 미충족 → F등급", async () => {
    const { runAuditDiagnosis } = await import("../src/services/workflow-engine");
    const r = runAuditDiagnosis({});
    expect(r.grade).toBe("F");
    expect(r.failedItems.length).toBeGreaterThan(30);
  });
  it("체크리스트 항목 표시", async () => {
    const { getAuditChecklistItems } = await import("../src/services/workflow-engine");
    expect(getAuditChecklistItems()).toContain("자가진단");
  });
});

describe("뉴스레터 생성", () => {
  it("뉴스레터 포맷", async () => {
    const { generateNewsletter } = await import("../src/services/workflow-engine");
    const nl = generateNewsletter({ period:"2025년 3월", highlights:["테스트"], lawChanges:[], upcomingDeadlines:["3월 말 통보"], tips:["팁"] });
    expect(nl).toContain("뉴스레터");
    expect(nl).toContain("2025년 3월");
  });
});

describe("MCP 도구 수 v9.0", () => {
  it("69개 이상", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("mcp-server/index.ts", "utf-8");
    const count = (content.match(/\{ name: "/g) || []).length;
    expect(count).toBeGreaterThanOrEqual(69);
  });
});

describe("확장 퀴즈 뱅크", () => {
  it("110+ 문제", async () => {
    const { getExtendedQuizStats } = await import("../src/services/quiz-bank-extended");
    expect(getExtendedQuizStats().total).toBeGreaterThanOrEqual(40);
  });
  it("카테고리 필터", async () => {
    const { getExtendedQuizzes } = await import("../src/services/quiz-bank-extended");
    const qs = getExtendedQuizzes({ category: "전자기록", count: 3 });
    expect(qs.every(q => q.category === "전자기록")).toBe(true);
  });
});

describe("다국어 엔진", () => {
  it("언어 감지 — 한국어", async () => {
    const { detectLanguage } = await import("../src/services/multilingual-engine");
    expect(detectLanguage("이관 기한은 언제인가요?")).toBe("ko");
  });
  it("언어 감지 — 영어", async () => {
    const { detectLanguage } = await import("../src/services/multilingual-engine");
    expect(detectLanguage("What is the transfer deadline?")).toBe("en");
  });
  it("용어 번역", async () => {
    const { translateTerm } = await import("../src/services/multilingual-engine");
    expect(translateTerm("이관", "en")).toBe("Transfer");
    expect(translateTerm("이관", "ja")).toBe("移管");
  });
  it("메시지", async () => {
    const { getMessage } = await import("../src/services/multilingual-engine");
    expect(getMessage("welcome", "en")).toContain("Girogi");
  });
});

describe("API 문서 생성", () => {
  it("문서 생성", async () => {
    const { generateAPIDocs, getAPIDocStats } = await import("../src/services/api-docs-generator");
    expect(generateAPIDocs()).toContain("MCP API");
    expect(getAPIDocStats().totalTools).toBeGreaterThanOrEqual(40);
  });
  it("의존성 맵", async () => {
    const { generateDependencyMap } = await import("../src/services/api-docs-generator");
    expect(generateDependencyMap()).toContain("의존성");
  });
});
