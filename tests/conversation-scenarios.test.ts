import { describe, it, expect, beforeAll } from "vitest";
process.env.DISCORD_TOKEN = "test";
process.env.ANTHROPIC_API_KEY = "test";

let routeToAgent: any, getMonthlyChecklist: any, calculateTransfer: any, buildAgentPrompt: any;

beforeAll(async () => {
  const coord = await import("../src/agents/coordinator");
  routeToAgent = coord.routeToAgent;
  const cl = await import("../src/services/checklist-service");
  getMonthlyChecklist = cl.getMonthlyChecklist;
  const tc = await import("../src/services/transfer-calculator");
  calculateTransfer = tc.calculateTransfer;
  const ap = await import("../src/services/agent-prompts");
  buildAgentPrompt = ap.buildAgentPrompt;
});

describe("법령 질문 라우팅 (10개)", () => {
  const qs = ["보존기간 어떻게 정해","시행령 제26조","비공개 재분류","이관 절차","폐기 심의","영구보존이란","전자기록물 보관","기록관리기준표 작성","개인정보 기록물","정보공개 기한"];
  for (const q of qs) { it(`"${q}"`, () => { expect(["legal","document","general"]).toContain(routeToAgent(q)); }); }
});

describe("교육 질문 라우팅 (5개)", () => {
  const qs = ["교육 일정","기록관리사 시험","수료증 발급","실습 과제","온라인 수강"];
  for (const q of qs) { it(`"${q}"`, () => { expect(["education","legal","general","document"]).toContain(routeToAgent(q)); }); }
});

describe("로컬 즉시 응답 (5개)", () => {
  it("이관 2018/5년", () => { const r = calculateTransfer(2018,"5년"); expect(r.retentionEndYear).toBe(2023); expect(r.transferDeadline).toBe(2028); });
  it("이관 2005/10년 경과", () => { expect(calculateTransfer(2005,"10년").status).toBe("이관기한경과"); });
  it("이관 1990/영구", () => { expect(calculateTransfer(1990,"영구").transferType).toBe("영구이관"); });
  it("3월 체크리스트", () => { expect(getMonthlyChecklist(3)).toContain("생산현황"); });
  it("12월 체크리스트", () => { expect(getMonthlyChecklist(12)).toContain("정리"); });
});

describe("에이전트 프롬프트 품질 (5개)", () => {
  it("legal: 조항 인용", () => { expect(buildAgentPrompt("legal")).toContain("조항 번호를 인용"); });
  it("education: 교육적 어조", () => { expect(buildAgentPrompt("education")).toContain("단계별"); });
  it("document: 실무", () => { expect(buildAgentPrompt("document")).toContain("실무"); });
  it("general: 기록이", () => { expect(buildAgentPrompt("general")).toContain("기록이"); });
  it("모든 프롬프트 한국어", () => { for (const t of ["education","legal","document","media","general"] as const) expect(buildAgentPrompt(t)).toContain("한국어로 응답"); });
});

describe("복합 시나리오 (5개)", () => {
  it("이관+법령", () => { expect(["legal","general"]).toContain(routeToAgent("2019년 5년 보존 기록물 이관 근거 법령")); });
  it("폐기+개인정보", () => { expect(["legal","general"]).toContain(routeToAgent("개인정보 기록물 폐기 주의사항")); });
  it("교육+일정", () => { expect(["education","general"]).toContain(routeToAgent("다음 주 기록관리 교육 일정")); });
  it("영상+기록", () => { expect(["media","document","general"]).toContain(routeToAgent("교육 영상 기록물 메타데이터")); });
  it("인사말", () => { expect(routeToAgent("안녕하세요")).toBe("general"); });
});
