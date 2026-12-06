// tests/v120-eternal.test.ts
import { describe, it, expect } from "vitest";

describe("적응형 난이도 엔진", () => {
  it("입문 수준 감지", async () => {
    const { detectUserLevel } = await import("../src/services/adaptive-difficulty");
    expect(detectUserLevel("기록물이 뭐예요?")).toBe("입문");
  });
  it("중급 수준 감지", async () => {
    const { detectUserLevel } = await import("../src/services/adaptive-difficulty");
    expect(detectUserLevel("법 제19조에 따른 이관 근거")).toBe("중급");
  });
  it("전문가 수준 감지", async () => {
    const { detectUserLevel } = await import("../src/services/adaptive-difficulty");
    expect(detectUserLevel("ISO 15489 기반 진본성 확보 전략")).toBe("전문가");
  });
  it("적응형 설정 생성", async () => {
    const { getAdaptiveConfig } = await import("../src/services/adaptive-difficulty");
    const cfg = getAdaptiveConfig("입문");
    expect(cfg.depth).toBe("간단");
    expect(cfg.vocabularyLevel).toBe("쉬운말");
    const adv = getAdaptiveConfig("전문가");
    expect(adv.depth).toBe("상세");
    expect(adv.vocabularyLevel).toBe("전문용어");
  });
  it("사용자 프로필 + 점수 갱신", async () => {
    const { getUserProfile, updateUserScore, formatUserProfile } = await import("../src/services/adaptive-difficulty");
    updateUserScore("test-user-1", true, 50);
    updateUserScore("test-user-1", true, 60);
    const p = getUserProfile("test-user-1");
    expect(p.questionsAsked).toBe(2);
    expect(p.correctAnswers).toBe(2);
    expect(formatUserProfile("test-user-1")).toContain("프로필");
  });
});

describe("법령 크로스레퍼런스", () => {
  it("이관 관련 상호참조", async () => {
    const { findCrossRefs, formatCrossRefs } = await import("../src/services/law-crossref");
    expect(findCrossRefs("이관").length).toBeGreaterThan(0);
    expect(formatCrossRefs("이관")).toContain("크로스레퍼런스");
  });
  it("폐기 관련 참조", async () => {
    const { findCrossRefs } = await import("../src/services/law-crossref");
    expect(findCrossRefs("폐기").length).toBeGreaterThan(0);
  });
  it("통계", async () => {
    const { getCrossRefStats } = await import("../src/services/law-crossref");
    expect(getCrossRefStats().total).toBeGreaterThan(10);
  });
});

describe("의미 유사도 캐시 v2", () => {
  it("캐시 저장 + 유사 쿼리 히트", async () => {
    const { cacheSet, cacheGet, getCacheStats } = await import("../src/services/law-crossref");
    cacheSet("이관 기한 절차 알려주세요", "이관 기한은 보존기간+2년입니다.");
    const hit = cacheGet("이관 기한 절차 안내", 0.5);
    expect(hit).toBeTruthy();
    expect(getCacheStats().size).toBeGreaterThan(0);
  });
  it("비유사 쿼리 미스", async () => {
    const { cacheGet } = await import("../src/services/law-crossref");
    const miss = cacheGet("완전히 다른 질문입니다 폐기 심의회", 0.9);
    expect(miss).toBeNull();
  });
});

describe("연간 로드맵", () => {
  it("12개월 생성", async () => {
    const { generateAnnualRoadmap, formatRoadmap } = await import("../src/services/law-crossref");
    const roadmap = generateAnnualRoadmap(2025);
    expect(roadmap.length).toBe(12);
    expect(formatRoadmap(2025)).toContain("로드맵");
    expect(formatRoadmap(2025)).toContain("3월");
  });
  it("3월 생산현황 통보 포함", async () => {
    const { generateAnnualRoadmap } = await import("../src/services/law-crossref");
    const march = generateAnnualRoadmap(2025).find(m => m.month === 3);
    expect(march!.tasks.some(t => t.task.includes("생산현황"))).toBe(true);
  });
});

describe("게이미피케이션", () => {
  it("점수 추가 + 랭크", async () => {
    const { addGamePoints, formatLeaderboard } = await import("../src/services/law-crossref");
    const gs = addGamePoints("player1", 100, true);
    expect(gs.totalPoints).toBe(100);
    addGamePoints("player1", 150, true);
    expect(formatLeaderboard()).toContain("리더보드");
  });
  it("연속 뱃지 부여", async () => {
    const { addGamePoints } = await import("../src/services/law-crossref");
    for (let i = 0; i < 6; i++) addGamePoints("streaker", 10, true);
    const gs = addGamePoints("streaker", 10, true);
    expect(gs.badges).toContain("🔥5연속");
  });
});

describe("보고서 자동 작성", () => {
  it("생산현황 보고서", async () => {
    const { generateReport } = await import("../src/services/law-crossref");
    const r = generateReport("생산현황", { year: 2024, institution: "테스트기관", total: 10000 });
    expect(r).toContain("생산현황");
    expect(r).toContain("10000");
  });
  it("이관결과 보고서", async () => {
    const { generateReport } = await import("../src/services/law-crossref");
    expect(generateReport("이관결과", { target: 100, completed: 95 })).toContain("이관");
  });
  it("폐기결과 보고서", async () => {
    const { generateReport } = await import("../src/services/law-crossref");
    expect(generateReport("폐기결과", { reviewed: 200, approved: 180 })).toContain("폐기");
  });
});

describe("MCP 도구 수 v12.0", () => {
  it("90개 이상", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("mcp-server/index.ts", "utf-8");
    const count = (content.match(/\{ name: "/g) || []).length;
    expect(count).toBeGreaterThanOrEqual(90);
  });
});
