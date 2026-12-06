// tests/v53-features.test.ts
import { describe, it, expect } from "vitest";
process.env.DISCORD_TOKEN = "test";
process.env.ANTHROPIC_API_KEY = "test";

describe("알림 엔진", () => {
  it("모니터링 기록 추가/조회", async () => {
    const ae = await import("../src/services/alert-engine");
    ae.addMonitoredRecord({ name: "2018 회의록", productionYear: 2018, retentionPeriod: "5년" });
    const list = ae.listMonitoredRecords();
    expect(list.length).toBeGreaterThanOrEqual(1);
  });
  it("알림 포맷팅", async () => {
    const ae = await import("../src/services/alert-engine");
    const msg = ae.formatAlertsForDiscord([]);
    expect(msg).toContain("새로운 이관 알림이 없습니다");
  });
});

describe("퀴즈 엔진 v2", () => {
  it("문제 출제 (5문제)", async () => {
    const qz = await import("../src/services/quiz-engine-v2");
    const questions = qz.generateQuiz({ count: 5 });
    expect(questions.length).toBe(5);
  });
  it("난이도별 출제", async () => {
    const qz = await import("../src/services/quiz-engine-v2");
    const easy = qz.generateQuiz({ difficulty: "초급", count: 3 });
    expect(easy.every((q: any) => q.difficulty === "초급")).toBe(true);
  });
  it("채점 + 해설", async () => {
    const qz = await import("../src/services/quiz-engine-v2");
    const result = qz.gradeAnswer("Q001", 2);
    expect(result.correct).toBe(true);
    expect(result.explanation).toContain("20년");
  });
  it("오답 노트", async () => {
    const qz = await import("../src/services/quiz-engine-v2");
    const note = qz.generateWrongNotes(["Q001", "Q002"]);
    expect(note).toContain("오답 노트");
  });
  it("통계", async () => {
    const qz = await import("../src/services/quiz-engine-v2");
    const stats = qz.getQuizStats();
    expect(stats.total).toBeGreaterThan(20);
    expect(Object.keys(stats.byDifficulty).length).toBe(3);
  });
  it("카테고리별 출제", async () => {
    const qz = await import("../src/services/quiz-engine-v2");
    const qs = qz.generateQuiz({ category: "이관", count: 3 });
    expect(qs.every((q: any) => q.category === "이관")).toBe(true);
  });
});

describe("대시보드 v3", () => {
  it("통합 데이터 수집", async () => {
    const d = await import("../src/dashboard/dashboard-v3-api");
    const data = d.collectDashboardData();
    expect(data.system.status).toBe("running");
    expect(data.system.version).toBe("5.3");
  });
});

describe("주간 리포트", () => {
  it("리포트 생성", async () => {
    const w = await import("../src/services/weekly-report");
    const r = w.generateWeeklyReport();
    expect(r).toContain("주간 리포트");
    expect(r).toContain("핵심 지표");
  });
});

describe("법령 변경 감지", () => {
  it("모니터링 현황 조회", async () => {
    const lcd = await import("../src/services/law-change-detector");
    const status = lcd.getLawMonitoringStatus();
    expect(status).toContain("공공기록물");
    expect(status).toContain("전자정부법");
  });
  it("변경 알림 포맷 (변경 없을 때)", async () => {
    const lcd = await import("../src/services/law-change-detector");
    const msg = lcd.formatLawChangeAlert([]);
    expect(msg).toContain("변경사항이 없습니다");
  });
});

describe("벤치마크 v2", () => {
  it("벤치마크 실행 + 점수", async () => {
    const b = await import("../src/services/benchmark-v2");
    const result = await b.runBenchmarkSuite();
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.results.length).toBe(6);
    expect(result.report).toContain("벤치마크");
  });
});

describe("MCP 도구 수", () => {
  it("33개 이상 도구 등록", async () => {
    // MCP tools 배열 크기 확인
    const fs = await import("fs");
    const content = fs.readFileSync("mcp-server/index.ts", "utf-8");
    const toolMatches = content.match(/{ name: "/g);
    expect(toolMatches!.length).toBeGreaterThanOrEqual(33);
  });
});

describe("용어사전", () => {
  it("검색", async () => {
    const g = await import("../src/services/glossary-service");
    const r = g.searchGlossary("이관");
    expect(r.length).toBeGreaterThan(0);
    expect(r[0].en).toBeDefined();
  });
  it("카테고리 조회", async () => {
    const g = await import("../src/services/glossary-service");
    const cats = g.getCategories();
    expect(cats.length).toBeGreaterThan(5);
  });
  it("영문 검색", async () => {
    const g = await import("../src/services/glossary-service");
    const r = g.searchGlossary("transfer");
    expect(r.length).toBeGreaterThan(0);
  });
  it("통계", async () => {
    const g = await import("../src/services/glossary-service");
    expect(g.getGlossaryStats().total).toBeGreaterThan(50);
  });
});

describe("커리큘럼", () => {
  it("과목 목록", async () => {
    const c = await import("../src/services/curriculum-service");
    expect(c.listCourses()).toContain("기록관리 개론");
  });
  it("학습 경로 추천", async () => {
    const c = await import("../src/services/curriculum-service");
    const path = c.recommendPath("입문");
    expect(path).toContain("Step 1");
  });
  it("과목 상세", async () => {
    const c = await import("../src/services/curriculum-service");
    expect(c.getCourseDetail("C01")).toContain("기록관리 개론");
  });
  it("통계", async () => {
    const c = await import("../src/services/curriculum-service");
    expect(c.getCurriculumStats().total).toBe(10);
  });
});
