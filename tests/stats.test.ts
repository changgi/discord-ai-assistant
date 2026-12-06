// tests/stats.test.ts
// 🧪 사용량 통계 수집 테스트
import { describe, it, expect } from "vitest";
import { recordMessage, recordToolCall, getStats } from "../src/utils/stats";

describe("사용량 통계", () => {
  it("recordMessage가 totalMessages를 증가시킨다", () => {
    const before = getStats().totalMessages;
    recordMessage("테스트 질문");
    const after = getStats().totalMessages;
    expect(after).toBe(before + 1);
  });

  it("recordToolCall이 도구별 카운트를 증가시킨다", () => {
    recordToolCall("law_search");
    recordToolCall("law_search");
    recordToolCall("notion_search");
    const stats = getStats();
    expect(stats.toolCalls["law_search"]).toBeGreaterThanOrEqual(2);
    expect(stats.toolCalls["notion_search"]).toBeGreaterThanOrEqual(1);
  });

  it("hourlyDistribution이 현재 시간대를 기록한다", () => {
    recordMessage("시간 테스트");
    const stats = getStats();
    const currentHour = new Date().getHours();
    expect(stats.hourlyDistribution[currentHour]).toBeGreaterThan(0);
  });
});
