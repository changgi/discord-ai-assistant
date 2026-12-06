// tests/deep-features.test.ts
import { describe, it, expect, beforeAll } from "vitest";

process.env.DISCORD_TOKEN = "test";
process.env.ANTHROPIC_API_KEY = "test";

describe("실무 시나리오 가이드", () => {
  let guide: any;
  beforeAll(async () => { guide = await import("../src/services/scenario-guide"); });

  it("이관 시나리오 검색", () => {
    const s = guide.findScenario("이관 절차 알려줘");
    expect(s).not.toBeNull();
    expect(s!.category).toBe("이관");
    expect(s!.steps.length).toBeGreaterThan(3);
  });

  it("폐기 시나리오 검색", () => {
    const s = guide.findScenario("폐기 프로세스");
    expect(s).not.toBeNull();
    expect(s!.name).toContain("폐기");
  });

  it("정보공개 시나리오", () => {
    const s = guide.findScenario("정보공개 청구 처리");
    expect(s).not.toBeNull();
    expect(s!.steps.some((st: any) => st.deadline)).toBe(true);
  });

  it("모든 시나리오 목록", () => {
    const list = guide.listScenarios();
    expect(list.length).toBeGreaterThanOrEqual(7);
  });

  it("시나리오 포맷팅", () => {
    const s = guide.getScenario("disposal-process");
    expect(s).not.toBeNull();
    const formatted = guide.formatScenario(s);
    expect(formatted).toContain("단계");
    expect(formatted).toContain("근거");
  });
});

describe("보존기간 계산기", () => {
  let calc: any;
  beforeAll(async () => { calc = await import("../src/services/retention-calculator"); });

  it("5년 보존기간 계산", () => {
    const t = calc.calculateTimeline(2018, "5년");
    expect(t.timeline.retentionEnd).toBe("2023-12-31");
    expect(t.timeline.disposalEarliestDate).toBe("2024-01-01");
    expect(t.status).toBe("폐기 검토 가능");
  });

  it("30년 보존기간 → 영구이관 기한", () => {
    const t = calc.calculateTimeline(1990, "30년");
    expect(t.timeline.archivesTransferBy).toBe("2025-12-31");
    expect(t.timeline.retentionEnd).toBe("2020-12-31");
  });

  it("영구 보존", () => {
    const t = calc.calculateTimeline(2020, "영구");
    expect(t.status).toBe("준영구/영구");
    expect(t.timeline.retentionEnd).toBe("영구 보존");
  });

  it("일괄 계산", () => {
    const result = calc.batchCalculate([
      { year: 2015, retention: "5년", title: "회의록" },
      { year: 2020, retention: "영구", title: "규정집" },
      { year: 2023, retention: "3년", title: "출장보고" },
    ]);
    expect(result).toContain("3건");
    expect(result).toContain("폐기 검토 가능");
  });

  it("타임라인 포맷팅", () => {
    const t = calc.calculateTimeline(2022, "10년");
    const f = calc.formatTimeline(t);
    expect(f).toContain("보존기간 계산 결과");
    expect(f).toContain("2032");
  });
});

describe("기록관리기준표 검증기", () => {
  let validator: any;
  beforeAll(async () => { validator = await import("../src/services/standards-validator"); });

  it("정상 데이터 검증", () => {
    const result = validator.validateStandards([
      { unitTask: "정책회의록 관리", retentionPeriod: "30년", classification: "AA-01", disclosureLevel: "부분공개" },
    ]);
    expect(result.errors.length).toBe(0);
    expect(result.score).toBeGreaterThanOrEqual(90);
  });

  it("잘못된 보존기간 검출", () => {
    const result = validator.validateStandards([
      { unitTask: "업무보고", retentionPeriod: "2년", classification: "BB-01" },
    ]);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0].field).toBe("보존기간");
  });

  it("영구보존 권장 경고", () => {
    const result = validator.validateStandards([
      { unitTask: "법률 제정 관련 기록", retentionPeriod: "10년", classification: "CC-01" },
    ]);
    expect(result.warnings.some((w: any) => w.issue.includes("영구보존"))).toBe(true);
  });
});

describe("법령 크로스레퍼런스", () => {
  let xref: any;
  beforeAll(async () => { xref = await import("../src/services/standards-validator"); });

  it("전체 참조 관계 조회", () => {
    const refs = xref.getCrossReferences();
    expect(refs.length).toBeGreaterThanOrEqual(8);
  });

  it("특정 조항 관계 필터", () => {
    const refs = xref.getCrossReferences("제27조");
    expect(refs.length).toBeGreaterThan(0);
    expect(refs.some((r: any) => r.relationship === "위임")).toBe(true);
  });

  it("포맷팅", () => {
    const refs = xref.getCrossReferences();
    const f = xref.formatCrossReferences(refs);
    expect(f).toContain("참조 관계");
  });
});

describe("교육과정 관리", () => {
  let ext: any;
  beforeAll(async () => { ext = await import("../src/services/external-api"); });

  it("전체 과정 조회", () => {
    const courses = ext.getCourses();
    expect(courses.length).toBeGreaterThanOrEqual(5);
  });

  it("상태별 필터", () => {
    const recruiting = ext.getCourses({ status: "모집중" });
    expect(recruiting.every((c: any) => c.status === "모집중")).toBe(true);
  });

  it("ID로 조회", () => {
    const course = ext.getCourseById("EDU-2025-002");
    expect(course).not.toBeNull();
    expect(course!.name).toContain("AI");
  });

  it("포맷팅", () => {
    const courses = ext.getCourses();
    const f = ext.formatCourses(courses);
    expect(f).toContain("교육과정 목록");
  });
});

describe("비용 최적화 확장", () => {
  let opt: any;
  beforeAll(async () => { opt = await import("../src/services/cost-optimizer"); });

  it("시나리오 질문 → Level 1 (Haiku)", () => {
    const r = opt.routeQuery("이관 절차 단계별로 알려줘");
    expect(r.level).toBeLessThanOrEqual(1);
  });

  it("보존기간 계산 → Level 1 (Haiku)", () => {
    const r = opt.routeQuery("2020년 생산 5년 보존기간 기록물");
    expect(r.level).toBeLessThanOrEqual(1);
  });

  it("교육과정 질문 → Level 1 (Haiku)", () => {
    const r = opt.routeQuery("교육 과정 목록 보여줘");
    expect(r.level).toBeLessThanOrEqual(1);
  });
});
