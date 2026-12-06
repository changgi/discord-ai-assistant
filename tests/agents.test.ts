// tests/agents.test.ts
// 🧪 에이전트 라우팅 테스트
import { describe, it, expect } from "vitest";
import { routeToAgent, getAgentInfo, getAgentSystemPrompt, AGENTS } from "../src/agents/coordinator";

describe("에이전트 라우팅", () => {
  it("법률 관련 질문은 legal 에이전트로 라우팅", () => {
    expect(routeToAgent("공공기록물법 제26조 설명해줘")).toBe("legal");
    expect(routeToAgent("이관 기한이 어떻게 되나요?")).toBe("legal");
    expect(routeToAgent("폐기 절차 알려줘")).toBe("legal");
    expect(routeToAgent("보존기간 책정 기준")).toBe("legal");
    expect(routeToAgent("비밀기록물 관리방법")).toBe("legal");
  });

  it("교육 관련 질문은 education 에이전트로 라우팅", () => {
    expect(routeToAgent("다음 주 교육 일정 알려줘")).toBe("education");
    expect(routeToAgent("수강 신청 현황")).toBe("education");
    expect(routeToAgent("강의 자료 준비")).toBe("education");
    expect(routeToAgent("오늘 회의 일정")).toBe("education");
  });

  it("영상 관련 질문은 media 에이전트로 라우팅", () => {
    expect(routeToAgent("유튜브 채널 구독자 수")).toBe("media");
    expect(routeToAgent("교육 영상 검색")).toBe("media");
    expect(routeToAgent("댓글 확인해줘")).toBe("media");
    expect(routeToAgent("시청각기록물 관리")).toBe("media");
  });

  it("문서 관련 질문은 document 에이전트로 라우팅", () => {
    expect(routeToAgent("회의록 찾아줘")).toBe("document");
    expect(routeToAgent("드라이브에서 파일 검색")).toBe("document");
    expect(routeToAgent("메일 확인해줘")).toBe("document");
    expect(routeToAgent("Notion 문서 검색")).toBe("document");
  });

  it("일반 대화는 general 에이전트로 라우팅", () => {
    expect(routeToAgent("안녕하세요")).toBe("general");
    expect(routeToAgent("고마워")).toBe("general");
    expect(routeToAgent("날씨 어때?")).toBe("general");
  });
});

describe("에이전트 설정", () => {
  it("모든 에이전트에 필수 속성이 있다", () => {
    for (const [key, agent] of Object.entries(AGENTS)) {
      expect(agent.name).toBeTruthy();
      expect(agent.emoji).toBeTruthy();
      expect(agent.description).toBeTruthy();
      expect(agent.systemPrompt).toBeTruthy();
      expect(Array.isArray(agent.preferredTools)).toBe(true);
    }
  });

  it("getAgentInfo가 올바른 정보를 반환", () => {
    const info = getAgentInfo("legal");
    expect(info.type).toBe("legal");
    expect(info.emoji).toBe("⚖️");
    expect(info.name).toContain("법령");
  });

  it("getAgentSystemPrompt에 날짜가 포함된다", () => {
    const prompt = getAgentSystemPrompt("education");
    expect(prompt).toContain("오늘 날짜:");
    expect(prompt).toContain("교육기획");
  });
});
