// tests/v100-genesis.test.ts
import { describe, it, expect } from "vitest";

describe("컨텍스트 라우터", () => {
  it("법령 의도 감지", async () => {
    const { detectIntent } = await import("../src/services/context-router");
    expect(detectIntent("법 제19조에 대해 알려주세요")).toBe("법령");
  });
  it("이관 의도 감지", async () => {
    const { detectIntent } = await import("../src/services/context-router");
    expect(detectIntent("이관 기한 알려주세요")).toBe("이관");
  });
  it("엔티티 추출", async () => {
    const { extractEntities } = await import("../src/services/context-router");
    const e = extractEntities("법 제19조에 따라 2024년 10년 보존기간 기록물");
    expect(e.get("법조항")).toBe("19");
    expect(e.get("보존기간")).toBe("10년");
    expect(e.get("연도")).toBe("2024");
  });
  it("대화 턴 처리 + 후속질문", async () => {
    const { processUserTurn } = await import("../src/services/context-router");
    const r = processUserTurn("test-session", "이관 절차를 알려주세요");
    expect(r.intent).toBe("이관");
    expect(r.followUps.length).toBeGreaterThan(0);
  });
  it("의도 전환 감지", async () => {
    const { processUserTurn } = await import("../src/services/context-router");
    processUserTurn("switch-test", "이관 기한 알려주세요");
    const r2 = processUserTurn("switch-test", "퀴즈 풀고 싶어요");
    expect(r2.isIntentSwitch).toBe(true);
  });
  it("컨텍스트 상태 포맷", async () => {
    const { formatContextStatus, processUserTurn } = await import("../src/services/context-router");
    processUserTurn("fmt-test", "이관 절차");
    expect(formatContextStatus("fmt-test")).toContain("대화 컨텍스트");
  });
});

describe("지식 그래프 v2", () => {
  it("노드 검색", async () => {
    const { findNode } = await import("../src/services/knowledge-graph");
    expect(findNode("공공기록물법")).toBeTruthy();
    expect(findNode("이관")).toBeTruthy();
  });
  it("관련 노드 탐색", async () => {
    const { findRelated } = await import("../src/services/knowledge-graph");
    const r = findRelated("L01", 1);
    expect(r.nodes.length).toBeGreaterThan(3);
    expect(r.edges.length).toBeGreaterThan(3);
  });
  it("그래프 포맷", async () => {
    const { formatGraph } = await import("../src/services/knowledge-graph");
    expect(formatGraph("L01")).toContain("지식 그래프");
  });
  it("그래프 통계", async () => {
    const { getGraphStats } = await import("../src/services/knowledge-graph");
    const s = getGraphStats();
    expect(s.nodes).toBeGreaterThan(30);
    expect(s.edges).toBeGreaterThan(25);
  });
});

describe("피드백 루프", () => {
  it("피드백 기록 + 분석", async () => {
    const { recordFeedback, analyzeFeedback } = await import("../src/services/knowledge-graph");
    recordFeedback({ query:"이관 기한", intent:"이관", rating:5, timestamp:Date.now() });
    recordFeedback({ query:"폐기 절차", intent:"폐기", rating:3, timestamp:Date.now() });
    const a = analyzeFeedback();
    expect(a.total).toBeGreaterThanOrEqual(2);
    expect(a.avg).toBeGreaterThan(0);
  });
  it("리포트 포맷", async () => {
    const { formatFeedbackReport } = await import("../src/services/knowledge-graph");
    expect(formatFeedbackReport()).toContain("피드백");
  });
});

describe("대시보드 KPI", () => {
  it("대시보드 생성 — A등급", async () => {
    const { generateDashboard } = await import("../src/services/dashboard-kpi");
    const r = generateDashboard({ transferRate:100, disposalRate:100, reclassRate:100, productionReport:true, expertAssigned:true, trainingHours:10, rmsUptime:99.9 });
    expect(r).toContain("A");
    expect(r).toContain("대시보드");
  });
  it("대시보드 생성 — 경고 포함", async () => {
    const { generateDashboard } = await import("../src/services/dashboard-kpi");
    const r = generateDashboard({ transferRate:50, disposalRate:30, reclassRate:40, productionReport:false, expertAssigned:false, trainingHours:2, rmsUptime:90 });
    expect(r).toContain("경고");
  });
});

describe("민원 응대", () => {
  it("템플릿 목록", async () => {
    const { listComplaintTemplates } = await import("../src/services/dashboard-kpi");
    expect(listComplaintTemplates()).toContain("민원");
  });
  it("템플릿 채우기", async () => {
    const { fillComplaintTemplate } = await import("../src/services/dashboard-kpi");
    const r = fillComplaintTemplate("CT01", { content:"예산 집행 내역", date:"2025-03-01", method:"전자파일", fee:"없음" });
    expect(r).toContain("정보공개");
  });
});

describe("기관간 협력", () => {
  it("이관 협의서", async () => {
    const { generateCooperationDoc } = await import("../src/services/dashboard-kpi");
    const r = generateCooperationDoc({ type:"이관협의서", fromInstitution:"A청", toInstitution:"국가기록원", content:"2020년 기록물", date:"2025-03-01" });
    expect(r).toContain("이관 협의서");
  });
  it("수집 요청서", async () => {
    const { generateCooperationDoc } = await import("../src/services/dashboard-kpi");
    const r = generateCooperationDoc({ type:"수집요청서", fromInstitution:"국가기록원", toInstitution:"B기관", content:"역사 기록물", date:"2025-03-01" });
    expect(r).toContain("수집");
  });
});

describe("MCP 도구 수 v10.0", () => {
  it("74개 이상", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("mcp-server/index.ts", "utf-8");
    const count = (content.match(/\{ name: "/g) || []).length;
    expect(count).toBeGreaterThanOrEqual(74);
  });
});
