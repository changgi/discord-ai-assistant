// tests/v110-infinity.test.ts
import { describe, it, expect } from "vitest";

describe("법령 변경 추적기", () => {
  it("최근 변경 이력 조회", async () => {
    const { getRecentChanges } = await import("../src/services/law-change-tracker");
    const changes = getRecentChanges(24);
    expect(changes.length).toBeGreaterThan(5);
  });
  it("영향 분석", async () => {
    const { analyzeImpact } = await import("../src/services/law-change-tracker");
    const r = analyzeImpact("CH01");
    expect(r).toContain("영향");
    expect(r).toContain("보존기간");
  });
  it("타임라인 포맷", async () => {
    const { formatChangeTimeline } = await import("../src/services/law-change-tracker");
    expect(formatChangeTimeline()).toContain("타임라인");
  });
  it("통계", async () => {
    const { getLawChangeStats } = await import("../src/services/law-change-tracker");
    expect(getLawChangeStats().total).toBeGreaterThan(5);
    expect(getLawChangeStats().high).toBeGreaterThan(0);
  });
});

describe("챗봇 시나리오", () => {
  it("시나리오 조회", async () => {
    const { getScenario, formatScenario } = await import("../src/services/chatbot-scenarios");
    const sc = getScenario("SC01");
    expect(sc).toBeTruthy();
    expect(formatScenario(sc!)).toContain("시나리오");
  });
  it("카테고리별 조회", async () => {
    const { getScenariosByCategory } = await import("../src/services/chatbot-scenarios");
    expect(getScenariosByCategory("이관").length).toBeGreaterThan(0);
    expect(getScenariosByCategory("폐기").length).toBeGreaterThan(0);
  });
  it("전체 목록", async () => {
    const { listScenarios, getScenarioStats } = await import("../src/services/chatbot-scenarios");
    expect(listScenarios()).toContain("시나리오");
    expect(getScenarioStats().total).toBeGreaterThan(10);
  });
});

describe("기관 맞춤 설정", () => {
  it("중앙행정기관 설정", async () => {
    const { createInstitutionConfig, formatInstitutionConfig } = await import("../src/services/institution-config");
    const cfg = createInstitutionConfig({ name:"행정안전부", type:"중앙행정기관", hasExpert:true, rmsType:"온나라", annualProduction:50000, staffCount:10 });
    expect(cfg.customGreeting).toContain("행정안전부");
    expect(formatInstitutionConfig(cfg)).toContain("맞춤 설정");
  });
  it("교육기관 설정", async () => {
    const { createInstitutionConfig } = await import("../src/services/institution-config");
    const cfg = createInstitutionConfig({ name:"서울대학교", type:"교육기관", hasExpert:false, rmsType:"자체", annualProduction:10000, staffCount:3 });
    expect(cfg.transferDeadline).toContain("방학");
  });
  it("5개 기관유형 지원", async () => {
    const { getConfigStats } = await import("../src/services/institution-config");
    expect(getConfigStats().institutionTypes).toBe(5);
  });
});

describe("데이터 익스포터", () => {
  it("CSV 내보내기", async () => {
    const { exportToCSV } = await import("../src/services/institution-config");
    const csv = exportToCSV([{name:"이관",count:10},{name:"폐기",count:5}], ["name","count"]);
    expect(csv).toContain("name,count");
    expect(csv).toContain("이관,10");
  });
  it("JSON 내보내기", async () => {
    const { exportToJSON } = await import("../src/services/institution-config");
    const json = exportToJSON({ test: 123 });
    expect(JSON.parse(json).test).toBe(123);
  });
  it("시스템 요약 리포트", async () => {
    const { exportSummaryReport } = await import("../src/services/institution-config");
    const report = JSON.parse(exportSummaryReport());
    expect(report.system).toContain("기록이");
    expect(report.stats).toBeTruthy();
  });
});

describe("MCP 도구 수 v11.0", () => {
  it("82개 이상", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("mcp-server/index.ts", "utf-8");
    const count = (content.match(/\{ name: "/g) || []).length;
    expect(count).toBeGreaterThanOrEqual(82);
  });
});
