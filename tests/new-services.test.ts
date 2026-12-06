// tests/new-services.test.ts
// v5.3 신규 서비스 통합 테스트

import { describe, it, expect, beforeAll } from "vitest";

process.env.DISCORD_TOKEN = "test";
process.env.ANTHROPIC_API_KEY = "test";

describe("보존기간 검증기", () => {
  let v: any;
  beforeAll(async () => { v = await import("../src/services/retention-validator"); });

  it("CSV 파싱 — 헤더+데이터", () => {
    const r = v.parseCSV("단위업무,보존기간\n인사관리,10년\n회의록,5년");
    expect(r).toHaveLength(2);
    expect(r[0].unitTask).toBe("인사관리");
  });

  it("빈 CSV", () => { expect(v.parseCSV("")).toHaveLength(0); });

  it("유효 보존기간 통과", () => {
    const r = v.validateRecords([{ unitTask: "인사관리", retentionPeriod: "10년" }]);
    expect(r.errorCount).toBe(0);
  });

  it("잘못된 보존기간 검출", () => {
    const r = v.validateRecords([{ unitTask: "X", retentionPeriod: "7년" }]);
    expect(r.errorCount).toBeGreaterThan(0);
  });

  it("영구보존 사유 누락 경고", () => {
    const r = v.validateRecords([{ unitTask: "핵심", retentionPeriod: "영구", reason: "" }]);
    expect(r.warningCount).toBeGreaterThan(0);
  });

  it("계약 1년 보존 경고", () => {
    const r = v.validateRecords([{ unitTask: "계약관리", retentionPeriod: "1년" }]);
    expect(r.warningCount).toBeGreaterThan(0);
  });

  it("분포 통계", () => {
    const r = v.validateRecords([
      { unitTask: "A", retentionPeriod: "5년" },
      { unitTask: "B", retentionPeriod: "5년" },
      { unitTask: "C", retentionPeriod: "10년" },
    ]);
    expect(r.distribution["5년"]).toBe(2);
  });

  it("리포트 포맷", () => {
    const r = v.validateRecords([{ unitTask: "T", retentionPeriod: "5년" }]);
    expect(v.formatValidationReport(r)).toContain("보존기간 분포");
  });
});

describe("기관 디렉토리", () => {
  let d: any;
  beforeAll(async () => { d = await import("../src/services/directory-service"); });

  it("전체 20+개", () => { expect(d.getAllInstitutions().length).toBeGreaterThanOrEqual(20); });
  it("국가기록원 검색", () => { expect(d.searchInstitutions("국가기록원").length).toBeGreaterThanOrEqual(3); });
  it("서울 지역", () => { expect(d.getByRegion("서울").length).toBeGreaterThanOrEqual(3); });
  it("영구기록물관리기관 유형", () => { expect(d.getByType("영구기록물관리기관").length).toBeGreaterThanOrEqual(4); });
  it("포맷팅", () => { expect(d.formatInstitutions(d.searchInstitutions("대전"))).toContain("대전"); });
  it("빈 결과", () => { expect(d.formatInstitutions([])).toContain("없습니다"); });
});

describe("월간 리포트", () => {
  let r: any;
  beforeAll(async () => { r = await import("../src/services/monthly-report"); });

  it("현재 월 리포트", () => { expect(r.generateMonthlyReport()).toContain("월간 리포트"); });
  it("3월 리포트", () => { expect(r.generateMonthlyReport(2025, 3)).toContain("3월"); });
  it("12월 → 다음달 1월", () => { const rep = r.generateMonthlyReport(2025, 12); expect(rep).toContain("1월"); });
  it("개선 제안 포함", () => { expect(r.generateMonthlyReport()).toContain("개선 제안"); });
  it("시스템 상태 포함", () => { expect(r.generateMonthlyReport()).toContain("시스템 상태"); });
});

describe("도구 정의 확인", () => {
  it("ALL_TOOLS export 확인", async () => {
    const { ALL_TOOLS } = await import("../src/tools/index");
    expect(ALL_TOOLS.length).toBe(22);
  });

  it("신규 5개 도구 포함", async () => {
    const { ALL_TOOLS } = await import("../src/tools/index");
    const names = ALL_TOOLS.map((t: any) => t.name);
    expect(names).toContain("transfer_calculate");
    expect(names).toContain("checklist_monthly");
    expect(names).toContain("student_status");
    expect(names).toContain("law_compare");
    expect(names).toContain("faq_search");
  });
});
