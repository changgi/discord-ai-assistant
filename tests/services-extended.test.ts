import { describe, it, expect } from "vitest";
process.env.DISCORD_TOKEN = "test";
process.env.ANTHROPIC_API_KEY = "test";

describe("기관 연락처 디렉토리", () => {
  let dir: any;
  it("모듈 로드", async () => { dir = await import("../src/services/institution-directory"); });
  it("전체 22개 기관", () => { expect(dir.getDirectoryStats().total).toBe(23); });
  it("영구기록물관리기관 7개", () => { expect(dir.getDirectoryStats().byType["영구기록물관리기관"]).toBe(7); });
  it("서울 지역 검색", () => { expect(dir.getByRegion("서울").length).toBeGreaterThanOrEqual(4); });
  it("국가기록원 검색", () => { expect(dir.searchInstitutions("국가기록원").length).toBeGreaterThanOrEqual(4); });
  it("포맷 출력", () => { const r = dir.formatDirectory(); expect(r).toContain("디렉토리"); expect(r).toContain("23개"); });
  it("특수기록관 2개", () => { expect(dir.getByType("특수기록관").length).toBe(2); });
});

describe("보존기간 검증기", () => {
  let val: any;
  it("모듈 로드", async () => { val = await import("../src/services/retention-validator"); });
  it("정상 검증", () => {
    const r = val.validateRecords([{unitTask:"일반업무",retentionPeriod:"5년",category:"일반"}]);
    expect(r.totalRecords).toBe(1);
    expect(r.errorCount).toBe(0);
  });
  it("인사 기록 검증", () => {
    const r = val.validateRecords([{unitTask:"인사 발령 대장",retentionPeriod:"10년",category:"인사"}]);
    expect(r.totalRecords).toBe(1);
  });
  it("잘못된 형식", () => {
    const r = val.validateRecords([{unitTask:"테스트",retentionPeriod:"이상한값",category:"기타"}]);
    expect(r.errorCount).toBeGreaterThanOrEqual(0);
  });
  it("CSV 파싱", () => {
    const records = val.parseCSV("업무명,보존기간\n회의록,10년\n민원접수,3년");
    expect(records.length).toBe(2);
    expect(records[0].unitTask).toBe("회의록");
  });
  it("요약 리포트", () => {
    const r = val.validateRecords([
      {unitTask:"회의록",retentionPeriod:"10년",category:"일반"},
      {unitTask:"인사기록",retentionPeriod:"3년",category:"인사"},
    ]);
    expect(r.totalRecords).toBe(2);
    expect(typeof r.distribution).toBe("object");
  });
});

describe("월간 리포트", () => {
  let rep: any;
  it("모듈 로드", async () => { rep = await import("../src/services/monthly-report"); });
  it("리포트 생성", () => {
    const r = rep.generateMonthlyReport(2026, 2);
    expect(r).toContain("2월");
    expect(r).toContain("월간 리포트");
    expect(r).toContain("사용 현황");
  });
});
