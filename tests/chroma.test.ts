// tests/chroma.test.ts
// 🧪 ChromaDB 통합 벡터 검색 테스트
import { describe, it, expect, beforeAll } from "vitest";
import * as chromaService from "../src/services/chroma-service";

describe("ChromaDB 서비스", () => {
  beforeAll(() => {
    // 테스트 문서 추가
    chromaService.upsertDocument({
      id: "test-1",
      source: "notion",
      title: "2025년 상반기 교육과정 기획안",
      content: "기록관리 전문교육 과정을 기획합니다. 교육 대상은 기록관리 전문요원이며, 이관 및 폐기 실무를 다룹니다.",
      metadata: { tags: ["교육", "기획"] },
    });

    chromaService.upsertDocument({
      id: "test-2",
      source: "drive",
      title: "제3차 주간회의 회의록",
      content: "금주 교육 현황 보고. 수강생 현황 30명. 다음 주 법령 개정 교육 준비 필요.",
      metadata: { fileType: "Google Docs" },
    });

    chromaService.upsertDocument({
      id: "test-3",
      source: "law",
      title: "[법률] 제26조 기록물의 이관",
      content: "처리과에서 기록관으로 2년 내에 이관하여야 한다. 보존기간 30년 이상 기록물은 10년 후 영구기록물관리기관으로 이관한다.",
      metadata: {},
    });

    chromaService.rebuildIndex();
  });

  it("교육 관련 검색이 결과를 반환한다", () => {
    const results = chromaService.search("교육과정 기획");
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].title).toContain("교육");
  });

  it("회의록 검색이 결과를 반환한다", () => {
    const results = chromaService.search("주간 회의");
    expect(results.length).toBeGreaterThan(0);
  });

  it("source 필터가 동작한다", () => {
    const notionOnly = chromaService.search("교육", { source: "notion" });
    for (const r of notionOnly) {
      expect(r.source).toBe("notion");
    }
  });

  it("getStats가 통계를 반환한다", () => {
    const stats = chromaService.getStats();
    expect(stats.totalDocuments).toBeGreaterThanOrEqual(3);
    expect(stats.vocabularySize).toBeGreaterThan(0);
  });

  it("upsertDocument가 중복을 방지한다", () => {
    const before = chromaService.getStats().totalDocuments;
    chromaService.upsertDocument({
      id: "test-1",
      source: "notion",
      title: "2025년 상반기 교육과정 기획안 (수정)",
      content: "수정된 내용입니다.",
      metadata: {},
    });
    const after = chromaService.getStats().totalDocuments;
    expect(after).toBe(before); // 동일 ID는 교체
  });
});
