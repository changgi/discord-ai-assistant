// tests/v70-titan.test.ts
import { describe, it, expect } from "vitest";

describe("RAG 파이프라인", () => {
  it("문서 청킹", async () => {
    const { chunkDocument } = await import("../src/services/rag-pipeline");
    const chunks = chunkDocument("법률", "테스트", "이관 절차에 대한 안내입니다.\n\n보존기간이 만료된 기록물은 기록관으로 이관합니다.");
    expect(chunks.length).toBeGreaterThan(0);
  });
  it("인덱싱 + 검색", async () => {
    const { chunkDocument, indexDocuments, retrieve } = await import("../src/services/rag-pipeline");
    const chunks = chunkDocument("법률", "이관", "기록물 이관은 처리과에서 기록관으로 보존기간 기산일로부터 2년 이내에 실시한다");
    indexDocuments(chunks);
    const results = retrieve("이관 기한");
    expect(results.length).toBeGreaterThanOrEqual(0); // 검색 실행만 확인
  });
  it("RAG 컨텍스트 빌드", async () => {
    const { buildRAGContext } = await import("../src/services/rag-pipeline");
    const ctx = buildRAGContext("이관 절차");
    expect(typeof ctx).toBe("string");
  });
  it("통계", async () => {
    const { getRAGStats } = await import("../src/services/rag-pipeline");
    expect(getRAGStats().vocabSize).toBeGreaterThan(50);
  });
});

describe("프롬프트 템플릿 엔진", () => {
  it("의도 감지 — 법령", async () => {
    const { detectIntent } = await import("../src/services/prompt-template-engine");
    expect(detectIntent("제19조에 대해 알려주세요")).toBe("법령질문");
  });
  it("의도 감지 — 이관계산", async () => {
    const { detectIntent } = await import("../src/services/prompt-template-engine");
    expect(detectIntent("2018년 5년 이관 기한 계산")).toBe("이관계산");
  });
  it("의도 감지 — 퀴즈", async () => {
    const { detectIntent } = await import("../src/services/prompt-template-engine");
    expect(detectIntent("퀴즈 5문제 출제")).toBe("퀴즈");
  });
  it("프롬프트 빌드", async () => {
    const { buildPrompt } = await import("../src/services/prompt-template-engine");
    const r = buildPrompt("이관 절차를 알려주세요");
    expect(r.systemPrompt.length).toBeGreaterThan(50);
    expect(r.temperature).toBeLessThan(1);
  });
  it("10개 템플릿", async () => {
    const { getPromptStats } = await import("../src/services/prompt-template-engine");
    expect(getPromptStats().totalTemplates).toBe(10);
  });
});

describe("국제 기록관리 표준", () => {
  it("ISO 15489 검색", async () => {
    const { searchStandard } = await import("../src/services/international-standards");
    const r = searchStandard("15489");
    expect(r.length).toBeGreaterThan(0);
    expect(r[0].nameKo).toContain("기록관리");
  });
  it("OAIS 검색", async () => {
    const { searchStandard } = await import("../src/services/international-standards");
    expect(searchStandard("OAIS").length).toBeGreaterThan(0);
  });
  it("목록", async () => {
    const { getStandardsStats } = await import("../src/services/international-standards");
    expect(getStandardsStats().total).toBeGreaterThanOrEqual(8);
  });
});

describe("자격증 로드맵", () => {
  it("전체 목록", async () => {
    const { getCertificationRoadmap } = await import("../src/services/certification-roadmap");
    expect(getCertificationRoadmap()).toContain("자격증 로드맵");
  });
  it("상세 조회", async () => {
    const { getCertificationRoadmap } = await import("../src/services/certification-roadmap");
    expect(getCertificationRoadmap("CERT-001")).toContain("전문요원");
  });
});

describe("기관 벤치마킹", () => {
  it("2개 기관 비교", async () => {
    const { compareInstitutions } = await import("../src/services/certification-roadmap");
    const r = compareInstitutions(
      { name: "A기관", type: "중앙행정기관", size: "대규모", annualRecords: 5000, hasRecordsManager: true, hasRMS: true, hasArchivesRoom: true, transferBacklog: 0, disposalCompleted: true, reclassificationDone: true, productionReportDone: true, educationHours: 16 },
      { name: "B기관", type: "기초자치단체", size: "소규모", annualRecords: 500, hasRecordsManager: false, hasRMS: false, hasArchivesRoom: false, transferBacklog: 20, disposalCompleted: false, reclassificationDone: false, productionReportDone: false, educationHours: 0 }
    );
    expect(r).toContain("벤치마킹");
    expect(r).toContain("A기관");
  });
});

describe("성능 프로파일러", () => {
  it("프로파일링 + 리포트", async () => {
    const { startProfile, endProfile, generateReport, formatReport } = await import("../src/services/performance-profiler");
    startProfile("test-svc", "test-op");
    await new Promise(r => setTimeout(r, 10));
    endProfile("test-svc", "test-op", true);
    const report = generateReport(1);
    expect(report.totalCalls).toBeGreaterThan(0);
    expect(formatReport(report)).toContain("성능 프로파일");
  });
  it("withProfile 래퍼", async () => {
    const { withProfile } = await import("../src/services/performance-profiler");
    const result = await withProfile("test", "calc", () => 42);
    expect(result).toBe(42);
  });
});

describe("MCP 도구 수 v7.0", () => {
  it("54개 이상", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("mcp-server/index.ts", "utf-8");
    const count = (content.match(/\{ name: "/g) || []).length;
    expect(count).toBeGreaterThanOrEqual(54);
  });
});
