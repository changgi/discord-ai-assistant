// src/services/retention-calculator.ts
// 보존기간 기반 주요 일정 자동 계산
// 생산연도 + 보존기간 → 만료일, 이관 기한, 폐기 가능 시점 산출

import { logger } from "../utils/logger";

const MOD = "RetCalc";

export type RetentionPeriod = "1년" | "3년" | "5년" | "10년" | "30년" | "준영구" | "영구";

interface RetentionTimeline {
  recordInfo: {
    productionYear: number;
    retentionPeriod: RetentionPeriod;
    department?: string;
    title?: string;
  };
  timeline: {
    productionYear: number;
    retentionStart: string;       // 보존기간 시작일 (생산 다음해 1/1)
    retentionEnd: string;         // 보존기간 만료일
    organizingDeadline: string;   // 정리 마감 (생산 다음해 2월 말)
    reportDeadline: string;       // 생산현황 통보 마감 (생산 다음해 3월 말)
    internalTransferBy: string;   // 기관 이관 기한 (보존 시작 후 2년)
    archivesTransferBy?: string;  // 영구이관 기한 (만료 후 5년, 30년↑만)
    disposalEarliestDate?: string; // 최초 폐기 가능일 (만료 후)
    reclassificationDate?: string; // 공개재분류 검토일 (생산 후 5년)
  };
  alerts: string[];
  status: "보존 중" | "이관 대상" | "폐기 검토 가능" | "준영구/영구";
}

const PERIOD_YEARS: Record<RetentionPeriod, number> = {
  "1년": 1, "3년": 3, "5년": 5, "10년": 10, "30년": 30, "준영구": 999, "영구": 999,
};

export function calculateTimeline(
  productionYear: number,
  retention: RetentionPeriod,
  department?: string,
  title?: string
): RetentionTimeline {
  const now = new Date();
  const currentYear = now.getFullYear();
  const alerts: string[] = [];

  // 보존기간 기산: 생산 다음 해 1월 1일
  const startYear = productionYear + 1;
  const retentionStart = `${startYear}-01-01`;
  const periodYears = PERIOD_YEARS[retention];

  // 준영구/영구는 별도 처리
  if (retention === "준영구" || retention === "영구") {
    return {
      recordInfo: { productionYear, retentionPeriod: retention, department, title },
      timeline: {
        productionYear,
        retentionStart,
        retentionEnd: retention === "영구" ? "영구 보존" : "기관 존속 동안",
        organizingDeadline: `${productionYear + 1}-02-28`,
        reportDeadline: `${productionYear + 1}-03-31`,
        internalTransferBy: `${startYear + 2}-12-31`,
        archivesTransferBy: retention === "영구" ? "국가기록원 이관 대상" : undefined,
        reclassificationDate: `${productionYear + 5}-12-31`,
      },
      alerts: [`${retention} 보존 기록물입니다. 영구적으로 보존해야 합니다.`],
      status: "준영구/영구",
    };
  }

  const endYear = startYear + periodYears - 1;
  const retentionEnd = `${endYear}-12-31`;

  // 주요 일정 산출
  const organizingDeadline = `${productionYear + 1}-02-28`;
  const reportDeadline = `${productionYear + 1}-03-31`;
  const internalTransferBy = `${startYear + 2}-12-31`;
  const archivesTransferBy = periodYears >= 30 ? `${endYear + 5}-12-31` : undefined;
  const disposalEarliestDate = `${endYear + 1}-01-01`;
  const reclassificationDate = `${productionYear + 5}-12-31`;

  // 상태 판단
  let status: RetentionTimeline["status"];
  if (currentYear > endYear + 5 && periodYears >= 30) {
    status = "이관 대상";
    alerts.push(`⚠️ 영구이관 기한(${archivesTransferBy})이 지났거나 임박합니다.`);
  } else if (currentYear > endYear) {
    status = "폐기 검토 가능";
    alerts.push(`📋 보존기간이 만료되었습니다. 폐기 심의를 진행할 수 있습니다.`);
  } else {
    status = "보존 중";
    const remainingYears = endYear - currentYear;
    if (remainingYears <= 1) {
      alerts.push(`⏰ 보존기간 만료가 ${remainingYears}년 이내입니다. 재평가를 준비하세요.`);
    }
  }

  // 정리/통보 기한 알림
  if (currentYear === productionYear + 1) {
    if (now.getMonth() < 2) alerts.push(`📝 기록물 정리 마감: ${organizingDeadline}`);
    if (now.getMonth() < 3) alerts.push(`📊 생산현황 통보 마감: ${reportDeadline}`);
  }

  logger.info(MOD, `계산: ${productionYear}년 생산, ${retention} → 만료 ${retentionEnd}, 상태: ${status}`);

  return {
    recordInfo: { productionYear, retentionPeriod: retention, department, title },
    timeline: {
      productionYear,
      retentionStart,
      retentionEnd,
      organizingDeadline,
      reportDeadline,
      internalTransferBy,
      archivesTransferBy,
      disposalEarliestDate,
      reclassificationDate,
    },
    alerts,
    status,
  };
}

// 포맷팅
export function formatTimeline(t: RetentionTimeline): string {
  const lines: string[] = [
    `📅 **보존기간 계산 결과**`,
    `━━━━━━━━━━━━━━━━━━━━━━━━`,
    `🗓️ 생산연도: ${t.recordInfo.productionYear}년`,
    `⏳ 보존기간: ${t.recordInfo.retentionPeriod}`,
    `📌 현재 상태: **${t.status}**`,
    ``,
    `📋 **주요 일정**`,
  ];

  const tl = t.timeline;
  lines.push(`   보존 시작: ${tl.retentionStart}`);
  lines.push(`   보존 만료: ${tl.retentionEnd}`);
  lines.push(`   정리 마감: ${tl.organizingDeadline}`);
  lines.push(`   생산현황 통보: ${tl.reportDeadline}`);
  lines.push(`   기관 이관: ${tl.internalTransferBy}까지`);
  if (tl.archivesTransferBy) lines.push(`   영구이관: ${tl.archivesTransferBy}까지`);
  if (tl.disposalEarliestDate) lines.push(`   폐기 가능: ${tl.disposalEarliestDate}부터`);
  lines.push(`   공개재분류: ${tl.reclassificationDate}`);

  if (t.alerts.length > 0) {
    lines.push(``);
    lines.push(`🔔 **알림**`);
    t.alerts.forEach(a => lines.push(`   ${a}`));
  }

  return lines.join("\n");
}

// 일괄 계산 (여러 기록물)
export function batchCalculate(records: Array<{ year: number; retention: RetentionPeriod; title?: string }>): string {
  const results = records.map(r => calculateTimeline(r.year, r.retention, undefined, r.title));

  const summary = {
    total: results.length,
    preserving: results.filter(r => r.status === "보존 중").length,
    transferable: results.filter(r => r.status === "이관 대상").length,
    disposable: results.filter(r => r.status === "폐기 검토 가능").length,
    permanent: results.filter(r => r.status === "준영구/영구").length,
  };

  const lines = [
    `📊 **일괄 보존기간 계산 결과** (${summary.total}건)`,
    `━━━━━━━━━━━━━━━━━━━━━━━━`,
    `   보존 중: ${summary.preserving}건`,
    `   이관 대상: ${summary.transferable}건`,
    `   폐기 검토 가능: ${summary.disposable}건`,
    `   준영구/영구: ${summary.permanent}건`,
  ];

  // 긴급 항목 표시
  const urgent = results.filter(r => r.alerts.length > 0);
  if (urgent.length > 0) {
    lines.push(``);
    lines.push(`🔔 **주의 필요 항목**`);
    for (const r of urgent.slice(0, 5)) {
      lines.push(`   • ${r.recordInfo.title || r.recordInfo.productionYear + "년"} (${r.recordInfo.retentionPeriod}): ${r.alerts[0]}`);
    }
  }

  return lines.join("\n");
}
