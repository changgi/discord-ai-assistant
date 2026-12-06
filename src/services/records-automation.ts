// src/services/records-automation.ts
// 실무 자동화 — 이관목록/폐기심의/정보공개/연간보고서 자동 생성

import { logger } from "../utils/logger";

const MOD = "RecordsAuto";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 1. 이관 목록 자동 생성
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface TransferItem {
  recordName: string;
  productionYear: number;
  retentionPeriod: string;
  department: string;
  transferDeadline: string;
  status: "정상" | "지연" | "긴급";
  daysRemaining: number;
}

export function generateTransferList(
  records: Array<{ name: string; year: number; period: string; department: string }>
): { items: TransferItem[]; summary: string } {
  const currentYear = new Date().getFullYear();
  const items: TransferItem[] = records.map(r => {
    const retYears = parseRetention(r.period);
    const deadline = r.year + retYears + 2; // 생산+보존+처리과2년
    const daysRemaining = Math.ceil((new Date(deadline, 0, 1).getTime() - Date.now()) / 86400000);
    return {
      recordName: r.name,
      productionYear: r.year,
      retentionPeriod: r.period,
      department: r.department,
      transferDeadline: `${deadline}년`,
      status: (daysRemaining <= 0 ? "긴급" : daysRemaining <= 90 ? "지연" : "정상") as "정상" | "지연" | "긴급",
      daysRemaining,
    };
  }).sort((a, b) => a.daysRemaining - b.daysRemaining);

  const urgent = items.filter(i => i.status === "긴급").length;
  const delayed = items.filter(i => i.status === "지연").length;

  let summary = `📋 **이관 대상 목록** (${items.length}건)\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  summary += `🔴 긴급: ${urgent}건 | 🟡 지연: ${delayed}건 | 🟢 정상: ${items.length - urgent - delayed}건\n\n`;

  for (const item of items) {
    const icon = item.status === "긴급" ? "🔴" : item.status === "지연" ? "🟡" : "🟢";
    summary += `${icon} ${item.recordName}\n`;
    summary += `   ${item.department} | ${item.productionYear}년 | ${item.retentionPeriod} | 기한: ${item.transferDeadline}`;
    if (item.daysRemaining <= 0) summary += ` (${Math.abs(item.daysRemaining)}일 경과)`;
    else summary += ` (D-${item.daysRemaining})`;
    summary += "\n\n";
  }

  return { items, summary };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 2. 폐기 심의 지원
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface DisposalItem {
  recordName: string;
  retentionPeriod: string;
  expiredDate: string;
  recommendation: "폐기" | "보류" | "연장";
  reason: string;
  hasPersonalInfo: boolean;
  hasHistoricalValue: boolean;
}

export function generateDisposalAgenda(
  records: Array<{ name: string; period: string; expiredYear: number; hasPI?: boolean; historical?: boolean }>
): { items: DisposalItem[]; agenda: string } {
  const items: DisposalItem[] = records.map(r => {
    let recommendation: "폐기" | "보류" | "연장" = "폐기";
    let reason = "보존기간 만료";

    if (r.historical) {
      recommendation = "연장";
      reason = "역사적 가치 판단 필요 — 보존기간 연장 권고";
    } else if (r.hasPI) {
      recommendation = "폐기";
      reason = "보존기간 만료 + 개인정보 포함 — 완전삭제 방법 적용 (개인정보보호법 제21조)";
    }

    return {
      recordName: r.name,
      retentionPeriod: r.period,
      expiredDate: `${r.expiredYear}년`,
      recommendation,
      reason,
      hasPersonalInfo: !!r.hasPI,
      hasHistoricalValue: !!r.historical,
    };
  });

  const forDisposal = items.filter(i => i.recommendation === "폐기").length;
  const forHold = items.filter(i => i.recommendation === "보류").length;
  const forExtend = items.filter(i => i.recommendation === "연장").length;

  let agenda = `📋 **기록물평가심의회 안건**\n━━━━━━━━━━━━━━━━━━━━━━━━\n`;
  agenda += `법적 근거: 공공기록물법 제27조\n`;
  agenda += `심의 일시: ${new Date().toISOString().slice(0, 10)}\n\n`;
  agenda += `📊 심의 대상: 총 ${items.length}건\n`;
  agenda += `  폐기 권고: ${forDisposal}건 | 보류: ${forHold}건 | 연장: ${forExtend}건\n\n`;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const recIcon = item.recommendation === "폐기" ? "🗑️" : item.recommendation === "연장" ? "📌" : "⏸️";
    agenda += `${i+1}. ${recIcon} **${item.recordName}**\n`;
    agenda += `   보존: ${item.retentionPeriod} | 만료: ${item.expiredDate} | 권고: ${item.recommendation}\n`;
    agenda += `   사유: ${item.reason}\n`;
    if (item.hasPersonalInfo) agenda += `   ⚠️ 개인정보 포함 — 완전삭제 필요\n`;
    agenda += "\n";
  }

  agenda += `⚠️ 폐기 예정 목록은 영구기록물관리기관에 60일 전 통보 필요 (시행령 제43조)`;

  return { items, agenda };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 3. 정보공개 청구 응답 지원
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface DisclosureResponse {
  requestSummary: string;
  decision: "공개" | "비공개" | "부분공개";
  reason: string;
  legalBasis: string;
  responseTemplate: string;
}

const NONDISCLOSURE_REASONS: Array<{ code: number; title: string; pattern: RegExp }> = [
  { code: 1, title: "국가안보 관련 정보", pattern: /국가안보|안보|군사|방위/ },
  { code: 2, title: "국방·통일·외교 관련 정보", pattern: /국방|통일|외교|군사기밀/ },
  { code: 3, title: "국민의 생명·신체 안전 관련", pattern: /생명|신체|안전|위험/ },
  { code: 4, title: "수사·재판 관련 정보", pattern: /수사|재판|범죄|소송/ },
  { code: 5, title: "감사·감독 관련 정보", pattern: /감사|감독|점검|조사/ },
  { code: 6, title: "개인정보", pattern: /개인정보|주민등록|성명|주소|전화|이메일/ },
  { code: 7, title: "영업비밀·경영정보", pattern: /영업비밀|경영|특허|기술정보/ },
  { code: 8, title: "의사결정 과정 정보", pattern: /의사결정|회의|논의|검토|심의중/ },
];

export function assessDisclosure(requestText: string): DisclosureResponse {
  // 비공개 사유 매칭
  const matchedReasons = NONDISCLOSURE_REASONS.filter(r => r.pattern.test(requestText));

  let decision: "공개" | "비공개" | "부분공개";
  let reason: string;
  let legalBasis: string;

  if (matchedReasons.length === 0) {
    decision = "공개";
    reason = "비공개 사유에 해당하지 않음";
    legalBasis = "정보공개법 제9조 — 해당 없음";
  } else if (matchedReasons.length === 1) {
    decision = "비공개";
    reason = matchedReasons[0].title;
    legalBasis = `정보공개법 제9조 제1항 제${matchedReasons[0].code}호`;
  } else {
    decision = "부분공개";
    reason = `${matchedReasons.map(r => r.title).join(", ")} — 해당 부분 비공개 후 나머지 공개`;
    legalBasis = matchedReasons.map(r => `제9조 제1항 제${r.code}호`).join(", ");
  }

  const responseTemplate = decision === "공개"
    ? `귀하께서 청구하신 정보는 공개 대상에 해당하여 전부 공개 결정합니다.\n\n` +
      `근거: 정보공개법 제9조에 따른 비공개 사유에 해당하지 않음`
    : decision === "비공개"
    ? `귀하께서 청구하신 정보는 다음의 사유에 해당하여 비공개 결정합니다.\n\n` +
      `비공개 사유: ${reason}\n법적 근거: ${legalBasis}\n\n` +
      `이 결정에 이의가 있으시면 처분이 있음을 안 날부터 90일 이내에 이의신청을 하실 수 있습니다.`
    : `귀하께서 청구하신 정보 중 일부는 공개 결정하며, 다음의 사유에 해당하는 부분은 비공개 결정합니다.\n\n` +
      `비공개 부분 사유: ${reason}\n법적 근거: ${legalBasis}\n\n` +
      `비공개 부분을 제외한 나머지 정보를 공개합니다.`;

  return { requestSummary: requestText.slice(0, 200), decision, reason, legalBasis, responseTemplate };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 4. 연간 기록관리 보고서 자동 생성
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface AnnualReportData {
  year: number;
  totalRecords: number;
  newRecords: number;
  transferredRecords: number;
  disposedRecords: number;
  pendingTransfer: number;
  reclassifiedRecords: number;
  educationHours: number;
  disclosureRequests: number;
}

export function generateAnnualReport(data: AnnualReportData): string {
  const transferRate = data.totalRecords > 0 ? Math.round(data.transferredRecords / (data.transferredRecords + data.pendingTransfer) * 100) : 0;

  let report = `📊 **${data.year}년 기록관리 연간 보고서**\n`;
  report += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

  report += `📈 **1. 기록물 현황**\n`;
  report += `  총 보유 기록물: ${data.totalRecords.toLocaleString()}건\n`;
  report += `  신규 생산: ${data.newRecords.toLocaleString()}건\n\n`;

  report += `📦 **2. 이관 실적**\n`;
  report += `  이관 완료: ${data.transferredRecords.toLocaleString()}건\n`;
  report += `  이관 미완료: ${data.pendingTransfer.toLocaleString()}건\n`;
  report += `  이관 이행률: ${transferRate}% ${transferRate >= 90 ? "✅" : transferRate >= 70 ? "🟡" : "🔴"}\n\n`;

  report += `🗑️ **3. 폐기 실적**\n`;
  report += `  폐기 처리: ${data.disposedRecords.toLocaleString()}건\n\n`;

  report += `👁️ **4. 공개/비공개 관리**\n`;
  report += `  비공개 재분류: ${data.reclassifiedRecords.toLocaleString()}건\n`;
  report += `  정보공개 청구: ${data.disclosureRequests.toLocaleString()}건\n\n`;

  report += `🎓 **5. 교육 실적**\n`;
  report += `  교육 시간: ${data.educationHours}시간 ${data.educationHours >= 8 ? "✅" : "🔴"}\n\n`;

  report += `📋 **6. 법정 의무 이행**\n`;
  report += `  ☑ 생산현황 통보 (3월 말) — 시행령 제34조\n`;
  report += `  ${data.pendingTransfer === 0 ? "☑" : "☐"} 이관 완료 — 시행령 제33조\n`;
  report += `  ${data.disposedRecords > 0 ? "☑" : "☐"} 폐기 심의 — 법 제27조\n`;
  report += `  ${data.reclassifiedRecords > 0 ? "☑" : "☐"} 비공개 재분류 — 정보공개법 제9조\n\n`;

  report += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
  report += `작성일: ${new Date().toISOString().slice(0, 10)} | 국가기록원 기록관리교육센터\n`;

  return report;
}

// ── 유틸 ──
function parseRetention(period: string): number {
  const map: Record<string, number> = { "1년": 1, "3년": 3, "5년": 5, "10년": 10, "30년": 30, "준영구": 50, "영구": 100 };
  return map[period] || 5;
}

logger.info(MOD, "실무 자동화 서비스 로드 (이관/폐기/정보공개/연간보고서)");
