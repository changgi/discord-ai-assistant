// src/services/standards-validator.ts
// 기록관리기준표 검증 + 법령 간 크로스레퍼런스

import { searchLaw, getArticle } from "./law-vector-db";
import { logger } from "../utils/logger";

const MOD = "StdValid";

// ── 기록관리기준표 검증 ──
export interface ValidationError {
  field: string;
  value: string;
  issue: string;
  severity: "error" | "warning" | "info";
  suggestion: string;
  legalBasis?: string;
}

interface StandardsEntry {
  unitTask: string;          // 단위업무명
  retentionPeriod: string;   // 보존기간
  classification: string;    // 분류번호
  disclosureLevel?: string;  // 공개구분
  department?: string;       // 부서
}

const VALID_PERIODS = ["1년", "3년", "5년", "10년", "30년", "준영구", "영구"];
const VALID_DISCLOSURE = ["공개", "부분공개", "비공개"];

export function validateStandards(entries: StandardsEntry[]): {
  totalEntries: number;
  errors: ValidationError[];
  warnings: ValidationError[];
  score: number;  // 0~100 품질 점수
} {
  const errors: ValidationError[] = [];
  const warnings: ValidationError[] = [];

  for (const entry of entries) {
    // 1. 보존기간 유효성
    if (!VALID_PERIODS.includes(entry.retentionPeriod)) {
      errors.push({
        field: "보존기간", value: entry.retentionPeriod,
        issue: `'${entry.retentionPeriod}'은 유효한 보존기간이 아닙니다.`,
        severity: "error",
        suggestion: `유효 값: ${VALID_PERIODS.join(", ")}`,
        legalBasis: "공공기록물법 시행령 제26조",
      });
    }

    // 2. 단위업무명 길이
    if (entry.unitTask.length < 2) {
      errors.push({
        field: "단위업무명", value: entry.unitTask,
        issue: "단위업무명이 너무 짧습니다.",
        severity: "error", suggestion: "구체적인 업무 내용을 반영한 이름으로 변경하세요.",
      });
    }
    if (entry.unitTask.length > 100) {
      warnings.push({
        field: "단위업무명", value: entry.unitTask.slice(0, 30) + "...",
        issue: "단위업무명이 과도하게 깁니다.",
        severity: "warning", suggestion: "50자 이내로 간결하게 작성하세요.",
      });
    }

    // 3. 분류번호 형식 (예: AA-BB-CC 또는 숫자)
    if (entry.classification && !/^[A-Za-z0-9가-힣\-_./]+$/.test(entry.classification)) {
      warnings.push({
        field: "분류번호", value: entry.classification,
        issue: "분류번호에 특수문자가 포함되어 있습니다.",
        severity: "warning", suggestion: "기관의 분류체계에 맞는 형식을 사용하세요.",
      });
    }

    // 4. 공개구분 유효성
    if (entry.disclosureLevel && !VALID_DISCLOSURE.includes(entry.disclosureLevel)) {
      warnings.push({
        field: "공개구분", value: entry.disclosureLevel || "",
        issue: `'${entry.disclosureLevel}'은 표준 공개구분이 아닙니다.`,
        severity: "warning",
        suggestion: `유효 값: ${VALID_DISCLOSURE.join(", ")}`,
        legalBasis: "정보공개법 제9조",
      });
    }

    // 5. 영구 보존 키워드 매칭 (법률/조례/조약이면 영구 권장)
    const permanentKeywords = ["법률", "조례", "조약", "협약", "규정제정", "기본계획"];
    if (permanentKeywords.some(kw => entry.unitTask.includes(kw)) && entry.retentionPeriod !== "영구") {
      warnings.push({
        field: "보존기간", value: entry.retentionPeriod,
        issue: `'${entry.unitTask}'은 영구보존 대상일 수 있습니다.`,
        severity: "warning",
        suggestion: "법률/조례/조약 관련 기록물은 영구보존을 검토하세요.",
        legalBasis: "공공기록물법 시행령 제26조 별표1",
      });
    }
  }

  // 품질 점수 계산
  const errorWeight = errors.length * 5;
  const warningWeight = warnings.length * 2;
  const score = Math.max(0, Math.min(100, 100 - errorWeight - warningWeight));

  logger.info(MOD, `검증 완료: ${entries.length}건, 에러 ${errors.length}, 경고 ${warnings.length}, 점수 ${score}`);

  return { totalEntries: entries.length, errors, warnings, score };
}

// ── 법령 간 크로스레퍼런스 맵 ──
export interface CrossReference {
  sourceArticle: string;
  sourceLaw: string;
  targetArticle: string;
  targetLaw: string;
  relationship: "근거" | "참조" | "위임" | "관련" | "상충";
  description: string;
}

// 법령 간 참조 관계 데이터
const CROSS_REFS: CrossReference[] = [
  // 공공기록물법 ↔ 정보공개법
  { sourceArticle: "제19조", sourceLaw: "공공기록물법", targetArticle: "제9조", targetLaw: "정보공개법", relationship: "관련", description: "비공개 기록물의 비공개 사유는 정보공개법 제9조에 따름" },
  { sourceArticle: "제43조", sourceLaw: "공공기록물법 시행령", targetArticle: "제9조", targetLaw: "정보공개법", relationship: "근거", description: "기록물 공개 여부 결정 시 정보공개법의 비공개 기준 적용" },
  // 공공기록물법 ↔ 전자정부법
  { sourceArticle: "제20조", sourceLaw: "공공기록물법", targetArticle: "제29조", targetLaw: "전자정부법", relationship: "관련", description: "전자기록물 관리는 전자정부법의 전자문서 보관 규정과 연계" },
  { sourceArticle: "제20조", sourceLaw: "공공기록물법", targetArticle: "제32조", targetLaw: "전자정부법", relationship: "참조", description: "전자화문서의 효력은 전자정부법에 따름" },
  // 공공기록물법 ↔ 개인정보보호법
  { sourceArticle: "제19조", sourceLaw: "공공기록물법", targetArticle: "제21조", targetLaw: "개인정보보호법", relationship: "상충", description: "기록물 보존의무와 개인정보 파기의무가 충돌 가능 — 법적 보존의무가 우선" },
  { sourceArticle: "제32조", sourceLaw: "공공기록물법", targetArticle: "제29조", targetLaw: "개인정보보호법", relationship: "관련", description: "비밀기록물의 안전조치는 개인정보보호법의 안전성 확보 조치와 병행" },
  // 내부 참조
  { sourceArticle: "제27조", sourceLaw: "공공기록물법", targetArticle: "제42조", targetLaw: "공공기록물법 시행령", relationship: "위임", description: "폐기 절차의 세부사항은 시행령 제42조에 위임" },
  { sourceArticle: "제26조", sourceLaw: "공공기록물법", targetArticle: "제25조", targetLaw: "공공기록물법 시행령", relationship: "위임", description: "보존기간 기준 세부사항은 시행령 제25조·제26조에 위임" },
  { sourceArticle: "제33조", sourceLaw: "공공기록물법 시행령", targetArticle: "제31조", targetLaw: "공공기록물법 시행령", relationship: "관련", description: "영구이관(제33조)은 기관이관(제31조) 이후 단계" },
];

export function getCrossReferences(articleRef?: string, law?: string): CrossReference[] {
  if (!articleRef && !law) return CROSS_REFS;
  return CROSS_REFS.filter(ref => {
    if (articleRef && law) {
      return (ref.sourceArticle === articleRef && ref.sourceLaw.includes(law)) ||
             (ref.targetArticle === articleRef && ref.targetLaw.includes(law));
    }
    if (articleRef) {
      return ref.sourceArticle === articleRef || ref.targetArticle === articleRef;
    }
    return ref.sourceLaw.includes(law!) || ref.targetLaw.includes(law!);
  });
}

export function formatCrossReferences(refs: CrossReference[]): string {
  if (refs.length === 0) return "참조 관계가 없습니다.";
  const lines = [`🔗 **법령 간 참조 관계** (${refs.length}건)`, `━━━━━━━━━━━━━━━━━━━━━━━━`, ``];
  const icons = { "근거": "📖", "참조": "🔍", "위임": "📋", "관련": "🔗", "상충": "⚠️" };

  for (const ref of refs) {
    lines.push(`${icons[ref.relationship]} **${ref.sourceLaw} ${ref.sourceArticle}** → **${ref.targetLaw} ${ref.targetArticle}** [${ref.relationship}]`);
    lines.push(`   ${ref.description}`);
    lines.push(``);
  }
  return lines.join("\n");
}
