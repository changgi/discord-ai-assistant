// tests/v140-transcendence.test.ts
import { describe, it, expect } from "vitest";

describe("멀티턴 대화 매니저", () => {
  it("메시지 추가 + 토픽 감지", async () => {
    const { addMessage, formatConversation } = await import("../src/services/conversation-manager");
    addMessage("test-conv-1", "user", "이관 절차를 알려주세요");
    addMessage("test-conv-1", "assistant", "이관은 보존기간 만료 후 진행합니다.");
    const fmt = formatConversation("test-conv-1");
    expect(fmt).toContain("대화 세션");
    expect(fmt).toContain("이관");
  });
  it("세션 없는 경우", async () => {
    const { formatConversation } = await import("../src/services/conversation-manager");
    expect(formatConversation("nonexistent")).toContain("없습니다");
  });
});

describe("의사결정 트리", () => {
  it("트리 목록", async () => {
    const { listDecisionTrees } = await import("../src/services/conversation-manager");
    const r = listDecisionTrees();
    expect(r).toContain("의사결정");
    expect(r).toContain("이관");
    expect(r).toContain("폐기");
    expect(r).toContain("공개");
  });
  it("이관 판단 트리 진행", async () => {
    const { traverseDecision } = await import("../src/services/conversation-manager");
    const r1 = traverseDecision("DT-TRANSFER", "Q1", 0);
    expect(r1).toContain("필요");
    const r2 = traverseDecision("DT-TRANSFER", "Q1", 1);
    expect(r2).toContain("판정 결과");
  });
  it("폐기 판단", async () => {
    const { traverseDecision } = await import("../src/services/conversation-manager");
    expect(traverseDecision("DT-DISPOSE", "Q1", 1)).toContain("불가");
  });
  it("공개 판정", async () => {
    const { traverseDecision } = await import("../src/services/conversation-manager");
    expect(traverseDecision("DT-DISCLOSE", "Q2", 2)).toContain("공개");
  });
});

describe("학습 경로 최적화", () => {
  it("빈 이력 → 기록관리개론부터", async () => {
    const { recommendLearningPath } = await import("../src/services/conversation-manager");
    const r = recommendLearningPath([], ["이관"]);
    expect(r).toContain("기록관리개론");
    expect(r).toContain("이관실무");
  });
  it("이미 이수한 과정 제외", async () => {
    const { recommendLearningPath } = await import("../src/services/conversation-manager");
    const r = recommendLearningPath(["기록관리개론", "이관실무"], ["폐기"]);
    expect(r).toContain("폐기평가실무");
    expect(r).toContain("학습 경로");
  });
});

describe("통계 분석", () => {
  it("기관별 통계", async () => {
    const { generateStatistics } = await import("../src/services/conversation-manager");
    const r = generateStatistics([{ name: "A", production: 1000, transfer: 800 }, { name: "B", production: 500, transfer: 300 }]);
    expect(r).toContain("통계");
    expect(r).toContain("이관율");
  });
});

describe("D-day 알림", () => {
  it("알림 목록", async () => {
    const { formatAlerts, getUpcomingAlerts } = await import("../src/services/conversation-manager");
    const alerts = getUpcomingAlerts("2025-01-15");
    expect(alerts.length).toBeGreaterThan(0);
    expect(formatAlerts("2025-01-15")).toContain("D-day");
  });
});

describe("템플릿 마켓", () => {
  it("목록 조회", async () => {
    const { listTemplates } = await import("../src/services/conversation-manager");
    expect(listTemplates()).toContain("템플릿");
  });
  it("템플릿 채우기", async () => {
    const { fillTemplate } = await import("../src/services/conversation-manager");
    expect(fillTemplate("TM01", { receiver: "기록관", department: "총무과", count: "100" })).toContain("총무과");
  });
  it("없는 템플릿", async () => {
    const { fillTemplate } = await import("../src/services/conversation-manager");
    expect(fillTemplate("TM99", {})).toContain("없음");
  });
});

describe("MCP 도구 수 v14.0", () => {
  it("103개 이상", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("mcp-server/index.ts", "utf-8");
    const count = (content.match(/\{ name: "/g) || []).length;
    expect(count).toBeGreaterThanOrEqual(103);
  });
});
