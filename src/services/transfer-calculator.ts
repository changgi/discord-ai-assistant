// src/services/transfer-calculator.ts
// 기록물 이관 기한 자동 계산기
// 공공기록물법 시행령 제33조: 보존기간 경과 후 5년 이내 이관

import { logger } from "../utils/logger";

const MOD = "Transfer";

type RetentionPeriod = "1년" | "3년" | "5년" | "10년" | "30년" | "준영구" | "영구";

interface TransferResult {
  productionYear: number;
  retentionPeriod: RetentionPeriod;
  retentionEndYear: number;
  transferDeadline: number;
  transferType: "기관이관" | "영구이관" | "자체보존";
  status: "이관완료기한내" | "이관시급" | "이관기한경과" | "보존중" | "해당없음";
  description: string;
  legalBasis: string;
}

const RETENTION_YEARS: Record<string, number> = {
  "1년": 1, "3년": 3, "5년": 5, "10년": 10, "30년": 30, "준영구": 9999, "영구": 9999,
};

export function calculateTransfer(productionYear: number, retentionPeriod: RetentionPeriod): TransferResult {
  const currentYear = new Date().getFullYear();
  const retYears = RETENTION_YEARS[retentionPeriod] || 0;

  // 준영구/영구는 이관 대상 아님 (영구이관 별도)
  if (retentionPeriod === "준영구") {
    return {
      productionYear, retentionPeriod,
      retentionEndYear: 0, transferDeadline: 0,
      transferType: "자체보존",
      status: "해당없음",
      description: `준영구 기록물은 기관 존속 중 자체 보존합니다. 기관 폐지 시 후속기관 또는 국가기록원으로 이관합니다.`,
      legalBasis: "공공기록물법 시행령 제26조",
    };
  }
  if (retentionPeriod === "영구") {
    const deadline = productionYear + 30 + 5;
    return {
      productionYear, retentionPeriod,
      retentionEndYear: productionYear + 30,
      transferDeadline: deadline,
      transferType: "영구이관",
      status: currentYear > deadline ? "이관기한경과" : currentYear >= deadline - 2 ? "이관시급" : "보존중",
      description: `영구보존 기록물은 생산 후 30년이 경과한 때 국가기록원(영구기록물관리기관)으로 이관합니다. 이관 기한: ${deadline}년까지.`,
      legalBasis: "공공기록물법 시행령 제33조 제1항",
    };
  }

  const retentionEndYear = productionYear + retYears;
  const transferDeadline = retentionEndYear + 5;

  // 이관 유형 결정
  const transferType: "기관이관" | "영구이관" | "자체보존" = retYears >= 30 ? "영구이관" : "기관이관";

  // 상태 판단
  let status: TransferResult["status"];
  if (currentYear > transferDeadline) {
    status = "이관기한경과";
  } else if (currentYear >= transferDeadline - 2) {
    status = "이관시급";
  } else if (currentYear > retentionEndYear) {
    status = "이관완료기한내";
  } else {
    status = "보존중";
  }

  const description = status === "보존중"
    ? `${productionYear}년 생산, 보존기간 ${retentionPeriod} → ${retentionEndYear}년까지 보존, ${transferDeadline}년까지 이관 완료.`
    : status === "이관완료기한내"
    ? `⚠️ 보존기간 만료! ${transferDeadline}년까지 이관을 완료해야 합니다.`
    : status === "이관시급"
    ? `🔴 이관 시급! ${transferDeadline}년 이관 기한이 2년 이내입니다. 즉시 이관 절차를 시작하세요.`
    : status === "이관기한경과"
    ? `❌ 이관 기한(${transferDeadline}년) 경과! 즉시 이관 조치가 필요합니다.`
    : "";

  logger.info(MOD, `계산: ${productionYear}년/${retentionPeriod} → ${status}`);

  return {
    productionYear, retentionPeriod, retentionEndYear, transferDeadline,
    transferType, status, description,
    legalBasis: "공공기록물법 시행령 제33조, 제26조",
  };
}

// 일괄 계산 (여러 기록물)
export function batchCalculate(records: Array<{ name: string; year: number; period: RetentionPeriod }>): string {
  const results = records.map(r => {
    const calc = calculateTransfer(r.year, r.period);
    return { ...r, ...calc };
  });

  const urgent = results.filter(r => r.status === "이관시급" || r.status === "이관기한경과");
  const upcoming = results.filter(r => r.status === "이관완료기한내");

  let report = `📋 이관 기한 일괄 분석 (${results.length}건)\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

  if (urgent.length > 0) {
    report += `🔴 긴급 이관 필요 (${urgent.length}건)\n`;
    for (const r of urgent) {
      report += `  • ${r.name}: ${r.productionYear}년/${r.retentionPeriod} → 기한 ${r.transferDeadline}년 (${r.status})\n`;
    }
    report += "\n";
  }

  if (upcoming.length > 0) {
    report += `🟡 이관 대상 (${upcoming.length}건)\n`;
    for (const r of upcoming) {
      report += `  • ${r.name}: ${r.productionYear}년/${r.retentionPeriod} → 기한 ${r.transferDeadline}년\n`;
    }
    report += "\n";
  }

  const safe = results.filter(r => r.status === "보존중");
  if (safe.length > 0) {
    report += `🟢 보존 중 (${safe.length}건)\n`;
    for (const r of safe) {
      report += `  • ${r.name}: ${r.retentionEndYear}년까지 보존\n`;
    }
  }

  return report;
}

// 포맷팅
export function formatTransferResult(result: TransferResult): string {
  const icon = result.status === "보존중" ? "🟢" : result.status === "이관완료기한내" ? "🟡" : result.status === "이관시급" ? "🔴" : result.status === "이관기한경과" ? "❌" : "⚪";
  return [
    `${icon} 이관 기한 계산 결과`,
    `━━━━━━━━━━━━━━━━━━━━━━━━`,
    `📅 생산연도: ${result.productionYear}년`,
    `⏱️ 보존기간: ${result.retentionPeriod}`,
    `📌 보존만료: ${result.retentionEndYear > 0 ? result.retentionEndYear + "년" : "해당없음"}`,
    `🎯 이관기한: ${result.transferDeadline > 0 ? result.transferDeadline + "년" : "해당없음"}`,
    `📦 이관유형: ${result.transferType}`,
    ``,
    result.description,
    ``,
    `📖 근거: ${result.legalBasis}`,
  ].join("\n");
}
