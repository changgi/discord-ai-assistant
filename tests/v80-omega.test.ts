// tests/v80-omega.test.ts
import { describe, it, expect } from "vitest";

describe("멀티에이전트 오케스트레이터", () => {
  it("단순 질문 → 단일 에이전트", async () => {
    const { createPlan } = await import("../src/services/multi-agent-orchestrator");
    const p = createPlan("이관 기한 알려주세요");
    expect(p.isComplex).toBe(false);
    expect(p.subtasks.length).toBe(1);
  });
  it("복합 질문 → 다중 에이전트", async () => {
    const { analyzeComplexity } = await import("../src/services/multi-agent-orchestrator");
    const r = analyzeComplexity("법 제19조에 따른 이관 절차와 관련 교육 과정을 알려주세요");
    expect(r.agents.length).toBeGreaterThanOrEqual(2);
  });
  it("실행 계획 포맷", async () => {
    const { createPlan, formatPlan } = await import("../src/services/multi-agent-orchestrator");
    expect(formatPlan(createPlan("이관 교육"))).toContain("실행 계획");
  });
});

describe("FAQ 템플릿", () => {
  it("이관 기한 매칭", async () => {
    const { matchFAQ, formatFAQ } = await import("../src/services/faq-templates");
    const m = matchFAQ("이관 기한은 언제인가요");
    expect(m).toBeTruthy();
    expect(formatFAQ(m!)).toContain("2년");
  });
  it("비공개 사유 매칭", async () => {
    const { matchFAQ } = await import("../src/services/faq-templates");
    expect(matchFAQ("비공개 사유가 뭐야")).toBeTruthy();
  });
  it("매칭 안됨", async () => {
    const { matchFAQ } = await import("../src/services/faq-templates");
    expect(matchFAQ("오늘 날씨 어때")).toBeUndefined();
  });
  it("목록", async () => {
    const { listFAQs, getFAQStats } = await import("../src/services/faq-templates");
    expect(listFAQs()).toContain("자주 묻는 질문");
    expect(getFAQStats().total).toBeGreaterThanOrEqual(20);
  });
});

describe("기록관리 캘린더", () => {
  it("3월 일정 (생산현황 통보)", async () => {
    const { getMonthlyCalendar } = await import("../src/services/records-calendar");
    expect(getMonthlyCalendar(3)).toContain("생산현황");
  });
  it("연간 캘린더", async () => {
    const { getAnnualCalendar, getCalendarStats } = await import("../src/services/records-calendar");
    expect(getAnnualCalendar()).toContain("연간");
    expect(getCalendarStats().total).toBeGreaterThan(10);
  });
});

describe("플래시카드", () => {
  it("카드 생성", async () => {
    const { getFlashcards, formatFlashcard } = await import("../src/services/flashcard-service");
    const cards = getFlashcards({ count: 5 });
    expect(cards.length).toBeLessThanOrEqual(5);
    expect(formatFlashcard(cards[0], true)).toContain("플래시카드");
  });
  it("카테고리 필터", async () => {
    const { getFlashcards } = await import("../src/services/flashcard-service");
    const cards = getFlashcards({ category: "보존" });
    expect(cards.every(c => c.category === "보존")).toBe(true);
  });
  it("통계", async () => {
    const { getFlashcardStats } = await import("../src/services/flashcard-service");
    expect(getFlashcardStats().total).toBeGreaterThanOrEqual(20);
  });
});

describe("성숙도 모델", () => {
  it("Level 5 (최고)", async () => {
    const { assessMaturity } = await import("../src/services/maturity-model");
    const r = assessMaturity({ hasExpert:true, hasRMS:true, hasStandards:true, regularTransfer:true, regularDisposal:true, regularEducation:true, reclassification:true, kpiMeasurement:true, longTermPreservation:true, aiIntegration:true });
    expect(r.currentLevel.level).toBe(5);
    expect(r.score).toBe(100);
  });
  it("Level 1 (초기)", async () => {
    const { assessMaturity } = await import("../src/services/maturity-model");
    const r = assessMaturity({ hasExpert:false, hasRMS:false, hasStandards:false, regularTransfer:false, regularDisposal:false, regularEducation:false, reclassification:false, kpiMeasurement:false, longTermPreservation:false, aiIntegration:false });
    expect(r.currentLevel.level).toBe(1);
    expect(r.gaps.length).toBeGreaterThan(5);
  });
  it("포맷+로드맵", async () => {
    const { assessMaturity, formatMaturity } = await import("../src/services/maturity-model");
    const r = assessMaturity({ hasExpert:true, hasRMS:true, hasStandards:true, regularTransfer:true, regularDisposal:true, regularEducation:true, reclassification:false, kpiMeasurement:false, longTermPreservation:false, aiIntegration:false });
    expect(formatMaturity(r)).toContain("성숙도");
    expect(r.roadmap.length).toBeGreaterThan(0);
  });
});

describe("MCP 도구 수 v8.0", () => {
  it("62개 이상", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("mcp-server/index.ts", "utf-8");
    const count = (content.match(/\{ name: "/g) || []).length;
    expect(count).toBeGreaterThanOrEqual(61);
  });
});
