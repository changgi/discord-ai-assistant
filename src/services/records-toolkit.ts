// src/services/records-toolkit.ts
// 기록관리 실무 도구 — 보존기간 계산, 이관일정, 편철 도우미, 폐기예정 알림

import { logger } from "../utils/logger";

const MOD = "Toolkit";

// ── 보존기간 종류 ──
type RetentionPeriod = "영구" | "준영구" | "30년" | "10년" | "5년" | "3년" | "1년";
const RETENTION_YEARS: Record<RetentionPeriod, number> = {
  "영구": Infinity, "준영구": 999, "30년": 30, "10년": 10, "5년": 5, "3년": 3, "1년": 1,
};

// ═══════════════════════════════════════
// 1. 보존기간 계산기
// ═══════════════════════════════════════
export interface RetentionResult {
  productionYear: number;
  retentionPeriod: RetentionPeriod;
  retentionEndYear: number | null;     // null = 영구
  transferDeadline: number | null;     // 이관 마감 연도
  disposalEligibleYear: number | null; // 폐기 가능 연도
  currentStatus: "보존중" | "이관대상" | "폐기심의대상" | "영구보존";
  daysUntilAction: number | null;      // 다음 조치까지 남은 일수
  timeline: string;                    // 시각화 타임라인
}

export function calculateRetention(productionYear: number, period: RetentionPeriod): RetentionResult {
  const currentYear = new Date().getFullYear();
  const years = RETENTION_YEARS[period];

  if (period === "영구" || period === "준영구") {
    return {
      productionYear, retentionPeriod: period,
      retentionEndYear: null, transferDeadline: null, disposalEligibleYear: null,
      currentStatus: "영구보존", daysUntilAction: null,
      timeline: formatTimeline(productionYear, period, currentYear),
    };
  }

  const retentionEndYear = productionYear + years;
  const transferDeadline = retentionEndYear + 5; // 이관: 보존기간 만료 후 5년 이내
  const disposalEligibleYear = retentionEndYear; // 폐기: 보존기간 만료 후

  let currentStatus: RetentionResult["currentStatus"];
  if (currentYear < retentionEndYear) {
    currentStatus = "보존중";
  } else if (currentYear < transferDeadline && years >= 30) {
    currentStatus = "이관대상";
  } else if (currentYear >= retentionEndYear) {
    currentStatus = "폐기심의대상";
  } else {
    currentStatus = "보존중";
  }

  // 다음 조치까지 남은 일수
  let daysUntilAction: number | null = null;
  if (currentStatus === "보존중") {
    const endDate = new Date(retentionEndYear, 11, 31);
    daysUntilAction = Math.max(0, Math.ceil((endDate.getTime() - Date.now()) / 86400000));
  }

  return {
    productionYear, retentionPeriod: period,
    retentionEndYear, transferDeadline, disposalEligibleYear,
    currentStatus, daysUntilAction,
    timeline: formatTimeline(productionYear, period, currentYear),
  };
}

function formatTimeline(prodYear: number, period: RetentionPeriod, currentYear: number): string {
  const years = RETENTION_YEARS[period];
  if (years === Infinity || years === 999) {
    return `📅 ${prodYear} 생산 → ♾️ ${period} 보존 (현재: ${currentYear})`;
  }
  const endYear = prodYear + years;
  const transferYear = endYear + 5;
  const marker = currentYear <= prodYear ? "🔵" : currentYear <= endYear ? "🟢" : currentYear <= transferYear ? "🟡" : "🔴";

  return [
    `📅 ${prodYear} 생산`,
    `→ ${endYear} 보존만료 (${period})`,
    years >= 30 ? `→ ${transferYear} 이관기한` : `→ ${endYear}~ 폐기심의`,
    `${marker} 현재: ${currentYear}`,
  ].join(" ");
}

// 포맷팅된 출력
export function formatRetention(result: RetentionResult): string {
  const lines = [
    `📊 보존기간 계산 결과`,
    `━━━━━━━━━━━━━━━━━━━━━━━━`,
    `📌 생산연도: ${result.productionYear}년`,
    `📌 보존기간: ${result.retentionPeriod}`,
  ];

  if (result.retentionEndYear) {
    lines.push(`📌 보존만료: ${result.retentionEndYear}년`);
  }
  if (result.transferDeadline && RETENTION_YEARS[result.retentionPeriod] >= 30) {
    lines.push(`📌 이관기한: ${result.transferDeadline}년까지`);
  }
  if (result.disposalEligibleYear && RETENTION_YEARS[result.retentionPeriod] < 30) {
    lines.push(`📌 폐기심의: ${result.disposalEligibleYear}년부터 가능`);
  }

  lines.push(``, `🔔 현재 상태: ${result.currentStatus}`);
  if (result.daysUntilAction !== null) {
    lines.push(`⏰ 남은 기간: ${result.daysUntilAction}일 (약 ${Math.ceil(result.daysUntilAction / 365)}년)`);
  }
  lines.push(``, result.timeline);

  return lines.join("\n");
}

// ═══════════════════════════════════════
// 2. 이관일정 생성기
// ═══════════════════════════════════════
export interface TransferScheduleItem {
  description: string;
  deadline: string;
  responsible: string;
  status: "대기" | "진행중" | "완료";
  legalBasis: string;
}

export function generateTransferSchedule(
  recordDescription: string,
  productionYear: number,
  retentionPeriod: RetentionPeriod,
  institutionName = "○○기관"
): TransferScheduleItem[] {
  const retention = calculateRetention(productionYear, retentionPeriod);
  if (!retention.retentionEndYear) return []; // 영구보존은 이관 해당 없음

  const baseYear = retention.retentionEndYear;

  return [
    {
      description: `${recordDescription} 보존기간 만료 확인`,
      deadline: `${baseYear}년 1월`,
      responsible: `${institutionName} 기록물관리 담당자`,
      status: "대기",
      legalBasis: "공공기록물법 시행령 제33조",
    },
    {
      description: "이관대상 기록물 목록 작성 및 검토",
      deadline: `${baseYear}년 3월`,
      responsible: `${institutionName} 기록관`,
      status: "대기",
      legalBasis: "공공기록물법 제19조",
    },
    {
      description: "기록물 상태 점검 및 메타데이터 정비",
      deadline: `${baseYear}년 6월`,
      responsible: `${institutionName} 기록물관리 전문요원`,
      status: "대기",
      legalBasis: "공공기록물법 시행령 제35조",
    },
    {
      description: "이관 목록 국가기록원 사전 협의",
      deadline: `${baseYear + 1}년 1월`,
      responsible: "기록관 + 국가기록원",
      status: "대기",
      legalBasis: "공공기록물법 제19조제2항",
    },
    {
      description: "이관 실행 (전자 + 비전자 기록물)",
      deadline: `${baseYear + 1}년 6월`,
      responsible: `${institutionName} → 국가기록원`,
      status: "대기",
      legalBasis: "공공기록물법 시행령 제33조",
    },
    {
      description: "이관 완료 확인 및 인수인계서 작성",
      deadline: `${baseYear + 1}년 12월`,
      responsible: "양 기관 합동",
      status: "대기",
      legalBasis: "공공기록물법 시행령 제33조",
    },
  ];
}

export function formatTransferSchedule(schedule: TransferScheduleItem[]): string {
  const lines = [
    `📋 이관 일정표`,
    `━━━━━━━━━━━━━━━━━━━━━━━━`,
  ];

  schedule.forEach((item, i) => {
    const emoji = item.status === "완료" ? "✅" : item.status === "진행중" ? "🔄" : "⏳";
    lines.push(`${emoji} ${i + 1}단계: ${item.description}`);
    lines.push(`   기한: ${item.deadline}`);
    lines.push(`   담당: ${item.responsible}`);
    lines.push(`   근거: ${item.legalBasis}`);
    lines.push(``);
  });

  return lines.join("\n");
}

// ═══════════════════════════════════════
// 3. 편철 도우미
// ═══════════════════════════════════════
export interface FilingGuide {
  unitTask: string;         // 단위업무
  filingTitle: string;      // 기록물철 제목
  suggestedRetention: RetentionPeriod;
  filingMethod: string;
  metadataChecklist: string[];
  tips: string[];
}

export function getFilingGuide(unitTask: string, description?: string): FilingGuide {
  // 단위업무별 편철 가이드 생성
  const retentionGuide: Record<string, RetentionPeriod> = {
    "법령": "영구", "조례": "영구", "규정": "영구",
    "인사": "준영구", "예산": "10년", "계약": "10년",
    "일반행정": "5년", "회의": "5년",
    "접수": "3년", "경미한": "1년",
  };

  // 키워드로 보존기간 추정
  let suggestedRetention: RetentionPeriod = "5년"; // 기본
  for (const [keyword, period] of Object.entries(retentionGuide)) {
    if (unitTask.includes(keyword) || description?.includes(keyword)) {
      suggestedRetention = period;
      break;
    }
  }

  return {
    unitTask,
    filingTitle: `${unitTask} (${new Date().getFullYear()})`,
    suggestedRetention,
    filingMethod: "연도별 편철 (1월~12월 생산분을 하나의 철로 묶음)",
    metadataChecklist: [
      "✅ 기록물철 제목 (단위업무명 포함)",
      "✅ 분류번호 (기록관리기준표 참조)",
      "✅ 보존기간 (기준표 확인)",
      "✅ 생산연도",
      "✅ 생산부서",
      "✅ 공개구분 (공개/부분공개/비공개)",
      "✅ 기록물건 수",
      "✅ 전자/비전자 구분",
    ],
    tips: [
      "💡 편철은 매년 2월 말까지 전년도 생산분을 정리합니다",
      "💡 하나의 철은 같은 단위업무의 기록물만 포함합니다",
      "💡 비밀기록물은 일반 기록물과 별도로 편철합니다",
      "💡 전자기록물은 기록관리시스템(RMS)에서 자동 편철됩니다",
      `💡 추천 보존기간: ${suggestedRetention} (기록관리기준표에서 정확한 값을 확인하세요)`,
    ],
  };
}

export function formatFilingGuide(guide: FilingGuide): string {
  return [
    `📂 편철 가이드`,
    `━━━━━━━━━━━━━━━━━━━━━━━━`,
    `📌 단위업무: ${guide.unitTask}`,
    `📌 기록물철 제목: ${guide.filingTitle}`,
    `📌 추천 보존기간: ${guide.suggestedRetention}`,
    `📌 편철 방법: ${guide.filingMethod}`,
    ``,
    `📋 메타데이터 체크리스트:`,
    ...guide.metadataChecklist.map(m => `  ${m}`),
    ``,
    `💡 편철 TIP:`,
    ...guide.tips.map(t => `  ${t}`),
  ].join("\n");
}

// ═══════════════════════════════════════
// 4. 폐기예정 알림 생성기
// ═══════════════════════════════════════
export function getDisposalAlerts(records: Array<{ name: string; year: number; period: RetentionPeriod }>): string[] {
  const currentYear = new Date().getFullYear();
  const alerts: string[] = [];

  for (const record of records) {
    const result = calculateRetention(record.year, record.period);
    if (result.currentStatus === "폐기심의대상") {
      alerts.push(`🔴 [폐기심의대상] ${record.name} (${record.year}년, ${record.period}) — 보존만료`);
    } else if (result.currentStatus === "이관대상") {
      alerts.push(`🟡 [이관대상] ${record.name} (${record.year}년, ${record.period}) — ${result.transferDeadline}년까지`);
    } else if (result.daysUntilAction !== null && result.daysUntilAction < 365) {
      alerts.push(`🟠 [곧 만료] ${record.name} (${record.year}년, ${record.period}) — ${result.daysUntilAction}일 남음`);
    }
  }

  return alerts;
}
