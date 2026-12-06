// src/services/retention-validator.ts
// 기록관리기준표 보존기간 검증기
// CSV/JSON 형태의 기록물 목록을 분석하여 법적 기준에 맞는지 점검

import { logger } from "../utils/logger";

const MOD = "RetentionValidator";

// 보존기간 종류별 코드 매핑
const VALID_PERIODS = ["1년", "3년", "5년", "10년", "30년", "준영구", "영구"];

interface RecordEntry {
  unitTask: string;       // 단위업무
  retentionPeriod: string;
  reason?: string;        // 책정사유
  category?: string;
}

interface ValidationResult {
  totalRecords: number;
  validCount: number;
  warningCount: number;
  errorCount: number;
  errors: Array<{ row: number; field: string; message: string; severity: "error" | "warning" }>;
  distribution: Record<string, number>;
  suggestions: string[];
}

// 보존기간 검증 규칙
const RULES = [
  {
    check: (r: RecordEntry) => !VALID_PERIODS.includes(r.retentionPeriod),
    message: (r: RecordEntry) => `보존기간 "${r.retentionPeriod}"는 유효하지 않습니다. 허용값: ${VALID_PERIODS.join(", ")}`,
    field: "retentionPeriod",
    severity: "error" as const,
  },
  {
    check: (r: RecordEntry) => !r.unitTask || r.unitTask.trim().length < 2,
    message: () => "단위업무명이 비어있거나 너무 짧습니다 (2자 이상 필요)",
    field: "unitTask",
    severity: "error" as const,
  },
  {
    check: (r: RecordEntry) => r.retentionPeriod === "영구" && (!r.reason || r.reason.length < 5),
    message: () => "영구보존 기록물은 책정사유가 필수입니다 (시행령 제26조 별표1)",
    field: "reason",
    severity: "warning" as const,
  },
  {
    check: (r: RecordEntry) => r.retentionPeriod === "1년" && r.unitTask.includes("계약"),
    message: () => "계약 관련 기록물의 보존기간이 1년은 과소할 수 있습니다 (통상 5~10년 권장)",
    field: "retentionPeriod",
    severity: "warning" as const,
  },
  {
    check: (r: RecordEntry) => r.retentionPeriod === "1년" && (r.unitTask.includes("감사") || r.unitTask.includes("조사")),
    message: () => "감사·조사 관련 기록물은 최소 5년 이상 보존이 권장됩니다",
    field: "retentionPeriod",
    severity: "warning" as const,
  },
  {
    check: (r: RecordEntry) => r.retentionPeriod === "준영구" && r.unitTask.includes("일반"),
    message: () => "일반 업무 기록물의 보존기간이 '준영구'는 과대할 수 있습니다. 재검토를 권장합니다.",
    field: "retentionPeriod",
    severity: "warning" as const,
  },
];

// CSV 파싱 (간단한 구현)
export function parseCSV(csv: string): RecordEntry[] {
  const lines = csv.trim().split("\n");
  if (lines.length < 2) return [];

  const headers = lines[0].split(",").map(h => h.trim().toLowerCase());
  const unitIdx = headers.findIndex(h => h.includes("단위업무") || h.includes("업무") || h.includes("task"));
  const retIdx = headers.findIndex(h => h.includes("보존기간") || h.includes("보존") || h.includes("retention"));
  const reasonIdx = headers.findIndex(h => h.includes("사유") || h.includes("이유") || h.includes("reason"));
  const catIdx = headers.findIndex(h => h.includes("분류") || h.includes("카테고리") || h.includes("category"));

  if (unitIdx === -1 || retIdx === -1) {
    logger.warn(MOD, "CSV에서 '단위업무'와 '보존기간' 열을 찾을 수 없습니다");
    return [];
  }

  return lines.slice(1).filter(l => l.trim()).map(line => {
    const cols = line.split(",").map(c => c.trim());
    return {
      unitTask: cols[unitIdx] || "",
      retentionPeriod: cols[retIdx] || "",
      reason: reasonIdx >= 0 ? cols[reasonIdx] : undefined,
      category: catIdx >= 0 ? cols[catIdx] : undefined,
    };
  });
}

// 검증 실행
export function validateRecords(records: RecordEntry[]): ValidationResult {
  const errors: ValidationResult["errors"] = [];
  const distribution: Record<string, number> = {};

  for (let i = 0; i < records.length; i++) {
    const r = records[i];

    // 보존기간 분포
    if (r.retentionPeriod) {
      distribution[r.retentionPeriod] = (distribution[r.retentionPeriod] || 0) + 1;
    }

    // 규칙 적용
    for (const rule of RULES) {
      if (rule.check(r)) {
        errors.push({
          row: i + 2, // 헤더 + 0-indexed
          field: rule.field,
          message: rule.message(r),
          severity: rule.severity,
        });
      }
    }
  }

  // 제안 생성
  const suggestions: string[] = [];
  const totalValid = Object.values(distribution).reduce((s, v) => s + v, 0);
  const permanentRate = ((distribution["영구"] || 0) / totalValid) * 100;
  if (permanentRate > 30) {
    suggestions.push(`⚠️ 영구보존 비율이 ${permanentRate.toFixed(1)}%로 높습니다. 과도한 영구보존은 관리 비용을 증가시킵니다.`);
  }
  if ((distribution["1년"] || 0) > totalValid * 0.5) {
    suggestions.push(`⚠️ 1년 보존 비율이 50% 이상입니다. 중요 기록물이 누락되지 않았는지 확인하세요.`);
  }
  if (!distribution["준영구"] && !distribution["영구"]) {
    suggestions.push(`ℹ️ 준영구·영구 보존 기록물이 없습니다. 기관 핵심 업무 기록물 재검토를 권장합니다.`);
  }

  const errorCount = errors.filter(e => e.severity === "error").length;
  const warningCount = errors.filter(e => e.severity === "warning").length;

  logger.info(MOD, `검증완료: ${records.length}건, 에러 ${errorCount}, 경고 ${warningCount}`);

  return {
    totalRecords: records.length,
    validCount: records.length - errorCount,
    warningCount, errorCount, errors,
    distribution, suggestions,
  };
}

// 리포트 포맷팅
export function formatValidationReport(result: ValidationResult): string {
  let report = `📋 기록관리기준표 보존기간 검증 결과\n━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  report += `📊 총 ${result.totalRecords}건 검증\n`;
  report += `  ✅ 정상: ${result.validCount}건\n`;
  report += `  ⚠️ 경고: ${result.warningCount}건\n`;
  report += `  ❌ 오류: ${result.errorCount}건\n\n`;

  report += `📈 보존기간 분포\n`;
  for (const [period, count] of Object.entries(result.distribution).sort()) {
    const bar = "█".repeat(Math.ceil((count / result.totalRecords) * 20));
    report += `  ${period}: ${bar} ${count}건 (${((count / result.totalRecords) * 100).toFixed(1)}%)\n`;
  }

  if (result.errors.length > 0) {
    report += `\n🔍 상세 검증 결과\n`;
    for (const e of result.errors.slice(0, 20)) {
      const icon = e.severity === "error" ? "❌" : "⚠️";
      report += `  ${icon} ${e.row}행: ${e.message}\n`;
    }
    if (result.errors.length > 20) {
      report += `  ... 외 ${result.errors.length - 20}건\n`;
    }
  }

  if (result.suggestions.length > 0) {
    report += `\n💡 개선 제안\n`;
    for (const s of result.suggestions) {
      report += `  ${s}\n`;
    }
  }

  report += `\n📖 근거: 공공기록물법 시행령 제26조, 별표1 (보존기간별 책정 기준)`;
  return report;
}
