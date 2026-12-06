import { describe, it, expect, beforeAll } from "vitest";
process.env.DISCORD_TOKEN = "test";
process.env.ANTHROPIC_API_KEY = "test";

describe("시나리오: 이관 기한 계산", () => {
  let calc: any;
  beforeAll(async () => { calc = await import("../src/services/transfer-calculator"); });
  it("2018년 5년 보존 → 2028년 이관", () => { const r = calc.calculateTransfer(2018, "5년"); expect(r.retentionEndYear).toBe(2023); expect(r.transferDeadline).toBe(2028); });
  it("2010년 10년 보존 → 이관기한 경과", () => { const r = calc.calculateTransfer(2010, "10년"); expect(r.status).toBe("이관기한경과"); });
  it("2023년 5년 보존 → 보존중", () => { const r = calc.calculateTransfer(2023, "5년"); expect(r.status).toBe("보존중"); });
  it("영구 보존 → 영구이관", () => { const r = calc.calculateTransfer(1990, "영구"); expect(r.transferType).toBe("영구이관"); });
  it("준영구 → 자체보존", () => { const r = calc.calculateTransfer(2000, "준영구"); expect(r.transferType).toBe("자체보존"); });
  it("일괄 계산 리포트", () => { const r = calc.batchCalculate([{name:"회의록",year:2018,period:"5년"},{name:"계약서",year:2010,period:"10년"}]); expect(r).toContain("일괄 분석"); });
  it("포맷팅 결과에 법적 근거", () => { const t = calc.formatTransferResult(calc.calculateTransfer(2019,"5년")); expect(t).toContain("공공기록물법"); });
});

describe("시나리오: 기록관리 체크리스트", () => {
  let cl: any;
  beforeAll(async () => { cl = await import("../src/services/checklist-service"); });
  it("1월 체크리스트", () => { expect(cl.getMonthlyChecklist(1)).toContain("기록관리기준표"); });
  it("3월 생산현황 통보", () => { const r = cl.getMonthlyChecklist(3); expect(r).toContain("생산현황"); });
  it("분기별 (1분기)", () => { expect(cl.getQuarterlyChecklist(1)).toContain("1분기"); });
  it("연간 달력", () => { expect(cl.getAnnualCalendar()).toContain("12월"); });
});

describe("시나리오: 교육생 관리", () => {
  let svc: any;
  beforeAll(async () => { svc = await import("../src/services/student-service"); svc.initStudentService(); });
  it("과정 생성", () => { const c = svc.createCourse({id:"T01",name:"실무과정",startDate:"2025-03-01",endDate:"2025-04-30",totalSessions:20,minAttendance:80,minScore:60}); expect(c.id).toBe("T01"); });
  it("수강생 등록", () => { const s = svc.enrollStudent("김기록","서울시청","T01"); expect(s.status).toBe("수강중"); });
  it("과정 현황", () => { expect(svc.getCourseStatus("T01")).toContain("실무과정"); });
  it("통계", () => { expect(svc.getStudentStats().totalStudents).toBeGreaterThanOrEqual(1); });
});

describe("시나리오: 에이전트 프롬프트", () => {
  it("5개 에이전트 프롬프트 모두 생성", async () => {
    const { buildAgentPrompt } = await import("../src/services/agent-prompts");
    for (const t of ["education","legal","document","media","general"] as const) {
      const p = buildAgentPrompt(t);
      expect(p.length).toBeGreaterThan(200);
      expect(p).toContain("역할");
    }
  });
  it("법령 에이전트에 법적 주의사항", async () => { const { buildAgentPrompt } = await import("../src/services/agent-prompts"); expect(buildAgentPrompt("legal")).toContain("법률 의견"); });
});
