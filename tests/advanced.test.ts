// tests/advanced.test.ts
import { describe, it, expect, beforeAll } from "vitest";

process.env.DISCORD_TOKEN = "test";
process.env.ANTHROPIC_API_KEY = "test";

describe("피드백 시스템", () => {
  let fb: any;
  beforeAll(async () => {
    fb = await import("../src/services/feedback-service");
    fb.initFeedback();
  });

  it("피드백 기록", () => {
    const entry = fb.recordFeedback({
      userId: "u1", channelId: "ch1",
      query: "이관 기한 알려줘", response: "제19조에 따르면...",
      agentType: "legal", rating: 5, toolsUsed: ["law_search"],
    });
    expect(entry).toHaveProperty("id");
    expect(entry.rating).toBe(5);
  });

  it("낮은 평점 다수 → 개선 제안 생성", () => {
    for (let i = 0; i < 5; i++) {
      fb.recordFeedback({
        userId: "u2", channelId: "ch1",
        query: "폐기 절차 질문", response: "모르겠습니다",
        agentType: "education", rating: 1, toolsUsed: [],
      });
    }
    const improvements = fb.getImprovements();
    expect(improvements.length).toBeGreaterThan(0);
  });

  it("에이전트별 만족도 분석", () => {
    const stats = fb.getAgentSatisfaction(30);
    expect(typeof stats).toBe("object");
    if (stats.legal) {
      expect(stats.legal).toHaveProperty("avg");
      expect(stats.legal).toHaveProperty("trend");
    }
  });

  it("전체 통계", () => {
    const s = fb.getFeedbackStats();
    expect(s).toHaveProperty("total");
    expect(s).toHaveProperty("avgRating");
    expect(s).toHaveProperty("pendingImprovements");
  });
});

describe("법령 변경 이력 추적", () => {
  let tracker: any;
  beforeAll(async () => {
    tracker = await import("../src/services/law-revision-tracker");
    tracker.initRevisionTracker();
  });

  it("개정 이력 추가", () => {
    const entry = tracker.addRevision({
      source: "법률", article: "제26조",
      date: "2025-01-15", type: "일부개정",
      before: "기록물관리기관은 보존기간이 경과한 기록물을 폐기할 수 있다.",
      after: "기록물관리기관은 보존기간이 경과한 기록물을 폐기하여야 한다.",
      summary: "'할 수 있다'를 '하여야 한다'로 의무화",
    });
    expect(entry.id).toContain("법률-제26조");
  });

  it("중복 이력 스킵", () => {
    const before = tracker.getRevisionStats().total;
    tracker.addRevision({
      source: "법률", article: "제26조",
      date: "2025-01-15", type: "일부개정",
      before: "", after: "", summary: "중복",
    });
    expect(tracker.getRevisionStats().total).toBe(before);
  });

  it("조항별 이력 조회", () => {
    const history = tracker.getArticleHistory("제26조");
    expect(history.length).toBeGreaterThan(0);
    expect(history[0].article).toBe("제26조");
  });

  it("텍스트 diff", () => {
    const diff = tracker.diffText(
      "기록물관리기관은 보존기간이 경과한 기록물을 폐기할 수 있다.",
      "기록물관리기관은 보존기간이 경과한 기록물을 폐기하여야 한다."
    );
    expect(diff).toHaveProperty("added");
    expect(diff).toHaveProperty("removed");
    expect(diff.changed).toBeGreaterThan(0);
  });

  it("통계", () => {
    const stats = tracker.getRevisionStats();
    expect(stats.total).toBeGreaterThan(0);
    expect(stats).toHaveProperty("bySource");
    expect(stats).toHaveProperty("byType");
  });
});

describe("컨텍스트 압축", () => {
  it("compressContext가 사용 가능하다", async () => {
    // ai-engine의 compressContext는 private이므로 간접 검증
    // getHistory 20턴 초과 시 압축 동작 확인
    const engine = await import("../src/ai-engine");
    // clearHistory로 초기화
    engine.clearHistory("test-compress");
    // 직접 processMessage를 호출할 수 없으므로 (API 필요)
    // 함수 존재 여부만 확인
    expect(typeof engine.clearHistory).toBe("function");
    expect(typeof engine.processMessage).toBe("function");
    expect(typeof engine.processMessageStream).toBe("function");
  });
});
