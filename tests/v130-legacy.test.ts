// tests/v130-legacy.test.ts
import { describe, it, expect } from "vitest";

describe("자연어 질의 해석기", () => {
  it("단순 법령 질의", async () => {
    const { parseQuery } = await import("../src/services/query-parser");
    const pq = parseQuery("법 제19조에 대해 알려주세요");
    expect(pq.complexity).toBe("단순");
    expect(pq.subQueries[0].suggestedTool).toBe("law_search");
  });
  it("복합 질의 분해", async () => {
    const { parseQuery } = await import("../src/services/query-parser");
    const pq = parseQuery("이관 절차 알려주세요 그리고 3월 일정도 확인");
    expect(pq.complexity).toBe("복합");
    expect(pq.subQueries.length).toBeGreaterThanOrEqual(2);
  });
  it("포맷 출력", async () => {
    const { parseQuery, formatParsedQuery } = await import("../src/services/query-parser");
    expect(formatParsedQuery(parseQuery("퀴즈 풀고 싶어요"))).toContain("질의 해석");
  });
  it("통계", async () => {
    const { getParserStats } = await import("../src/services/query-parser");
    expect(getParserStats().patterns).toBeGreaterThan(10);
  });
});

describe("시뮬레이션 v2", () => {
  it("시뮬레이션 목록", async () => {
    const { listSimulations } = await import("../src/services/simulation-v2");
    expect(listSimulations()).toContain("시뮬레이션");
  });
  it("시뮬레이션 실행", async () => {
    const { getSimulation, runSimStep } = await import("../src/services/simulation-v2");
    const sim = getSimulation("SIM01");
    expect(sim).toBeTruthy();
    const r = runSimStep("SIM01", 0, 0);
    expect(r).toContain("정답");
  });
  it("오답 처리", async () => {
    const { runSimStep } = await import("../src/services/simulation-v2");
    const r = runSimStep("SIM01", 0, 1);
    expect(r).toContain("❌");
  });
});

describe("법령 비교 분석기", () => {
  it("시행령 제33조 비교", async () => {
    const { compareLawVersions } = await import("../src/services/simulation-v2");
    const r = compareLawVersions("시행령", "제33조");
    expect(r).toContain("개정 전");
    expect(r).toContain("현행");
  });
  it("비교 목록", async () => {
    const { listComparisons } = await import("../src/services/simulation-v2");
    expect(listComparisons()).toContain("비교");
  });
});

describe("위험도 평가", () => {
  it("안전 기관 평가", async () => {
    const { assessRisks, formatRiskReport } = await import("../src/services/simulation-v2");
    const risks = assessRisks({ hasExpert: true, rmsActive: true, transferRate: 95, backupExists: true });
    expect(risks.length).toBe(6);
    expect(formatRiskReport({ hasExpert: true, rmsActive: true, transferRate: 95, backupExists: true })).toContain("위험도");
  });
  it("위험 기관 평가", async () => {
    const { formatRiskReport } = await import("../src/services/simulation-v2");
    const r = formatRiskReport({ hasExpert: false, rmsActive: false, transferRate: 30, backupExists: false });
    expect(r).toContain("🔴");
  });
});

describe("교육 인증서", () => {
  it("인증서 생성", async () => {
    const { generateCertificate, formatCertificate } = await import("../src/services/simulation-v2");
    const cert = generateCertificate("홍길동", "기록관리개론", 85);
    expect(cert.grade).toBe("보통");
    expect(cert.certificateNo).toContain("CERT-");
    expect(formatCertificate(cert)).toContain("인증서");
  });
  it("우수 등급", async () => {
    const { generateCertificate } = await import("../src/services/simulation-v2");
    expect(generateCertificate("김철수", "폐기평가실무", 95).grade).toBe("우수");
  });
});

describe("통합 검색 허브", () => {
  it("법령 키워드 검색", async () => {
    const { unifiedSearch, formatSearchResults } = await import("../src/services/simulation-v2");
    const results = unifiedSearch("법 조항 근거");
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].source).toBe("법령DB");
    expect(formatSearchResults("이관 절차")).toContain("통합 검색");
  });
  it("용어 검색", async () => {
    const { unifiedSearch } = await import("../src/services/simulation-v2");
    expect(unifiedSearch("용어 뜻").some(r => r.source === "용어사전")).toBe(true);
  });
});

describe("MCP 도구 수 v13.0", () => {
  it("96개 이상", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("mcp-server/index.ts", "utf-8");
    const count = (content.match(/\{ name: "/g) || []).length;
    expect(count).toBeGreaterThanOrEqual(96);
  });
});
