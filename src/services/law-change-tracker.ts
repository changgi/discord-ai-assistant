// src/services/law-change-tracker.ts
// 법령 변경 추적기 — 개정 감지 + 영향 분석 + 알림 생성

import { logger } from "../utils/logger";

const MOD = "LawTrack";

interface LawChange {
  id: string; law: string; article: string; changeType: "신설" | "개정" | "삭제";
  date: string; summary: string; impactAreas: string[]; impactLevel: "높음" | "보통" | "낮음";
}

const CHANGE_HISTORY: LawChange[] = [
  { id:"CH01", law:"공공기록물법", article:"제19조의2", changeType:"신설", date:"2024-01-01",
    summary:"보존기간 책정 기준 세분화 — 7단계 보존기간 명시", impactAreas:["보존기간 책정","기준표 정비"], impactLevel:"높음" },
  { id:"CH02", law:"시행령", article:"제33조", changeType:"개정", date:"2024-06-15",
    summary:"이관 기한을 보존기간 기산일로부터 2년 이내로 명확화", impactAreas:["이관","이관 목록 작성"], impactLevel:"높음" },
  { id:"CH03", law:"정보공개법", article:"제9조", changeType:"개정", date:"2024-03-01",
    summary:"비공개 사유 제6호(개인정보) 해석 기준 구체화", impactAreas:["비공개 분류","재분류"], impactLevel:"보통" },
  { id:"CH04", law:"전자정부법", article:"제29조", changeType:"개정", date:"2024-09-01",
    summary:"전자기록물 장기보존 포맷 기준 업데이트 (PDF/A-3 추가)", impactAreas:["전자기록 보존","포맷 변환"], impactLevel:"보통" },
  { id:"CH05", law:"개인정보보호법", article:"제21조", changeType:"개정", date:"2024-07-01",
    summary:"파기 기한 '지체 없이'를 '5일 이내'로 구체화", impactAreas:["폐기","개인정보 파기"], impactLevel:"높음" },
  { id:"CH06", law:"시행규칙", article:"제4조", changeType:"개정", date:"2024-04-01",
    summary:"전자기록물 메타데이터 필수 항목 3개 추가", impactAreas:["메타데이터 관리","RMS 설정"], impactLevel:"보통" },
  { id:"CH07", law:"공공기록물법", article:"제41조", changeType:"개정", date:"2024-12-01",
    summary:"전문요원 배치 의무 기관 범위 확대", impactAreas:["인력 배치","조직"], impactLevel:"높음" },
  { id:"CH08", law:"대통령기록물법", article:"제9조", changeType:"개정", date:"2024-08-01",
    summary:"지정기록물 보호기간 관련 절차 세분화", impactAreas:["비공개 관리"], impactLevel:"낮음" },
];

export function getRecentChanges(months: number = 12): LawChange[] {
  const cutoff = new Date(); cutoff.setMonth(cutoff.getMonth() - months);
  return CHANGE_HISTORY.filter(c => new Date(c.date) >= cutoff).sort((a,b) => b.date.localeCompare(a.date));
}

export function analyzeImpact(changeId: string): string {
  const change = CHANGE_HISTORY.find(c => c.id === changeId);
  if (!change) return "변경 이력을 찾을 수 없습니다.";

  const icon = change.impactLevel === "높음" ? "🔴" : change.impactLevel === "보통" ? "🟡" : "🟢";
  let text = `📋 **법령 변경 영향 분석**\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  text += `${icon} **[${change.changeType}] ${change.law} ${change.article}**\n`;
  text += `시행일: ${change.date} | 영향도: ${change.impactLevel}\n\n`;
  text += `📝 ${change.summary}\n\n`;
  text += `⚡ **영향 영역** (${change.impactAreas.length}개)\n`;
  for (const area of change.impactAreas) text += `  • ${area}\n`;

  text += `\n🔧 **필요 조치**\n`;
  if (change.impactLevel === "높음") {
    text += `  🔴 즉시 조치 필요\n  • 관련 업무 절차 재검토\n  • 담당자 교육 실시\n  • 시스템 설정 확인\n`;
  } else if (change.impactLevel === "보통") {
    text += `  🟡 30일 이내 조치\n  • 관련 지침 업데이트\n  • 담당자 안내\n`;
  } else {
    text += `  🟢 참고 사항\n  • 정기 점검 시 반영\n`;
  }

  return text;
}

export function formatChangeTimeline(): string {
  let text = `📅 **법령 변경 타임라인**\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  for (const c of CHANGE_HISTORY.sort((a,b) => b.date.localeCompare(a.date))) {
    const icon = c.changeType === "신설" ? "🆕" : c.changeType === "개정" ? "📝" : "❌";
    const level = c.impactLevel === "높음" ? "🔴" : c.impactLevel === "보통" ? "🟡" : "🟢";
    text += `${c.date} ${icon}${level} **${c.law} ${c.article}** [${c.changeType}]\n  ${c.summary}\n\n`;
  }
  return text;
}

export function getLawChangeStats() {
  return { total: CHANGE_HISTORY.length, high: CHANGE_HISTORY.filter(c=>c.impactLevel==="높음").length };
}

logger.info(MOD, `법령 변경: ${CHANGE_HISTORY.length}건`);
