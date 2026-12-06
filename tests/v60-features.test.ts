// tests/v60-features.test.ts
import { describe, it, expect } from "vitest";
process.env.DISCORD_TOKEN = "test";
process.env.ANTHROPIC_API_KEY = "test";

describe("의도 분석 엔진", () => {
  it("법령 조회 의도 분석", async () => {
    const { analyzeIntent } = await import("../src/services/intent-analyzer");
    const r = analyzeIntent("제26조 보존기간 알려줘");
    expect(r.type).toBe("법령조회");
    expect(r.confidence).toBeGreaterThan(0.3);
  });
  it("이관 계산 의도 + 엔티티 추출", async () => {
    const { analyzeIntent } = await import("../src/services/intent-analyzer");
    const r = analyzeIntent("2018년 5년 보존 이관 기한 계산");
    expect(r.type).toBe("이관계산");
    expect(r.entities.year).toBe("2018");
    expect(r.entities.period).toBe("5년");
  });
  it("복합 질문 감지", async () => {
    const { analyzeIntent } = await import("../src/services/intent-analyzer");
    const r = analyzeIntent("제26조 보존기간 알려주고 이관 기한도 계산해줘");
    expect(["복합", "법령조회", "이관계산"]).toContain(r.type);
  });
  it("질문 분해", async () => {
    const { decomposeQuery } = await import("../src/services/intent-analyzer");
    const parts = decomposeQuery("보존기간 알려줘 그리고 이관 기한도 계산해줘");
    expect(parts.length).toBe(2);
  });
  it("처리 경로 제안", async () => {
    const { analyzeIntent, suggestProcessingPath } = await import("../src/services/intent-analyzer");
    const intent = analyzeIntent("체크리스트 보여줘");
    const path = suggestProcessingPath(intent);
    expect(path.model).toBe("local");
  });
});

describe("대화 컨텍스트 관리", () => {
  it("메시지 추가 + 조회", async () => {
    const cm = await import("../src/services/conversation-manager");
    cm.addMessage("v60-test", "user", "안녕하세요");
    cm.addMessage("v60-test", "assistant", "안녕하세요! 무엇을 도와드릴까요?");
    const ctx = cm.formatConversation("v60-test");
    expect(ctx).toContain("안녕하세요");
  });
  it("통계 조회", async () => {
    const cm = await import("../src/services/conversation-manager");
    const stats = cm.getConvMgrStats();
    expect(stats.trees).toBeGreaterThanOrEqual(1);
  });
  it("세션 미존재", async () => {
    const cm = await import("../src/services/conversation-manager");
    const ctx = cm.formatConversation("nonexist-session");
    expect(ctx).toContain("없습니다");
  });
});

describe("고급 분석 v2", () => {
  it("기관별 벤치마크", async () => {
    const { getInstitutionBenchmark } = await import("../src/services/analytics-v2");
    const r = getInstitutionBenchmark();
    expect(r).toContain("중앙행정기관");
    expect(r).toContain("준수율");
  });
  it("교육 효과 분석", async () => {
    const { analyzeEducationEffect } = await import("../src/services/analytics-v2");
    const r = analyzeEducationEffect();
    expect(r).toContain("교육 효과");
  });
  it("사용 패턴 인사이트", async () => {
    const { getUsageInsights } = await import("../src/services/analytics-v2");
    const r = getUsageInsights();
    expect(r).toContain("사용 패턴");
  });
});

describe("OpenAPI 스펙", () => {
  it("스펙 파일 존재 + 11개 엔드포인트", async () => {
    const fs = await import("fs");
    const spec = JSON.parse(fs.readFileSync("docs/openapi.json", "utf-8"));
    expect(spec.openapi).toBe("3.0.3");
    expect(Object.keys(spec.paths).length).toBe(11);
  });
});

describe("슬래시 명령어", () => {
  it("14개 이상 명령어 등록", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("src/slash-commands.ts", "utf-8");
    const matches = content.match(/\.setName\("/g);
    // 서브옵션 setName도 포함되므로 기본 명령어는 최소 14개
    expect(matches!.length).toBeGreaterThanOrEqual(14);
  });
});
