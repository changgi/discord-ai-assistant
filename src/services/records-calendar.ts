// src/services/records-calendar.ts
// 기록관리 캘린더 — 월별/분기별 법정의무 일정 자동 생성

import { logger } from "../utils/logger";

const MOD = "Calendar";

interface CalendarEvent {
  month: number;
  title: string;
  deadline: string;
  legalBasis: string;
  priority: "필수" | "권장" | "참고";
  description: string;
}

const ANNUAL_EVENTS: CalendarEvent[] = [
  // 1월
  { month:1, title:"기록물 정리 시작", deadline:"1월 중", legalBasis:"시행령 제22조", priority:"필수", description:"전년도 생산 기록물 정리·편철 시작. 기록물철 완결 처리" },
  { month:1, title:"연간 기록관리 계획 수립", deadline:"1월 말", legalBasis:"-", priority:"권장", description:"올해 기록관리 주요 업무 계획 수립 (이관/폐기/교육 일정)" },
  // 2월
  { month:2, title:"이관 대상 기록물 확인", deadline:"2월 말", legalBasis:"시행령 제33조", priority:"필수", description:"보존기간 만료 기록물 목록 확인 및 이관 준비" },
  { month:2, title:"폐기 대상 목록 작성", deadline:"2월 말", legalBasis:"시행령 제43조", priority:"권장", description:"보존기간 만료 기록물 중 폐기 대상 목록 작성" },
  // 3월
  { month:3, title:"★ 생산현황 통보", deadline:"3월 31일", legalBasis:"시행령 제34조", priority:"필수", description:"전년도 기록물 생산현황을 영구기록물관리기관에 통보 (법정 기한)" },
  { month:3, title:"기록관리기준표 정비", deadline:"3월 말", legalBasis:"시행령 제25조", priority:"필수", description:"조직 개편/업무 변경 반영, 기준표 최신화" },
  // 4~5월
  { month:4, title:"이관 실시 (상반기)", deadline:"6월 말", legalBasis:"시행령 제33조", priority:"필수", description:"처리과 → 기록관 기록물 이관 실시" },
  { month:4, title:"폐기 60일 전 통보", deadline:"4월 중", legalBasis:"시행령 제43조", priority:"필수", description:"폐기 예정 목록을 영구기록물관리기관에 60일 전 통보" },
  // 6월
  { month:6, title:"상반기 이관 완료", deadline:"6월 말", legalBasis:"시행령 제33조", priority:"필수", description:"상반기 이관 대상 기록물 이관 완료" },
  { month:6, title:"폐기 심의 실시", deadline:"6월 중", legalBasis:"법 제27조", priority:"필수", description:"기록물평가심의회 구성 및 폐기 심의 실시" },
  // 7~8월
  { month:7, title:"비공개 재분류", deadline:"8월 말", legalBasis:"정보공개법 제9조", priority:"필수", description:"5년 경과 비공개 기록물 재분류 (공개 전환 검토)" },
  { month:7, title:"기록관리 교육 실시", deadline:"연중", legalBasis:"-", priority:"권장", description:"기록관리 담당자 대상 연간 교육 실시 (8시간 이상)" },
  // 9~10월
  { month:9, title:"하반기 이관 준비", deadline:"10월 말", legalBasis:"시행령 제33조", priority:"필수", description:"하반기 이관 대상 확인 및 준비" },
  { month:10, title:"국가기록원 점검 대비", deadline:"수시", legalBasis:"-", priority:"참고", description:"기록관리 점검 대비 자체 진단 실시" },
  // 11~12월
  { month:11, title:"차년도 계획 수립", deadline:"12월 말", legalBasis:"-", priority:"권장", description:"차년도 기록관리 계획 및 예산 수립" },
  { month:12, title:"연간 기록관리 결산", deadline:"12월 말", legalBasis:"-", priority:"권장", description:"올해 기록관리 실적 정리 및 보고서 작성" },
  { month:12, title:"기록물 정리 마감", deadline:"12월 31일", legalBasis:"시행령 제22조", priority:"필수", description:"연내 생산 기록물 정리·편철 완료" },
];

export function getMonthlyCalendar(month: number): string {
  const events = ANNUAL_EVENTS.filter(e => e.month === month);
  const monthName = `${month}월`;
  let text = `📅 **${monthName} 기록관리 일정**\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  if (events.length === 0) { text += "이번 달 특별 일정이 없습니다.\n"; return text; }
  for (const e of events) {
    const icon = e.priority === "필수" ? "🔴" : e.priority === "권장" ? "🟡" : "🔵";
    text += `${icon} **${e.title}** [${e.priority}]\n`;
    text += `   기한: ${e.deadline} | 근거: ${e.legalBasis}\n`;
    text += `   ${e.description}\n\n`;
  }
  return text;
}

export function getAnnualCalendar(): string {
  let text = `📅 **연간 기록관리 캘린더** (${ANNUAL_EVENTS.length}건)\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  for (let m = 1; m <= 12; m++) {
    const events = ANNUAL_EVENTS.filter(e => e.month === m);
    if (events.length === 0) continue;
    text += `**${m}월**\n`;
    for (const e of events) {
      const icon = e.priority === "필수" ? "🔴" : e.priority === "권장" ? "🟡" : "🔵";
      text += `  ${icon} ${e.title} — ${e.deadline}\n`;
    }
    text += "\n";
  }
  return text;
}

export function getCalendarStats() {
  return { total: ANNUAL_EVENTS.length, mandatory: ANNUAL_EVENTS.filter(e => e.priority === "필수").length };
}

logger.info(MOD, `기록관리 캘린더: ${ANNUAL_EVENTS.length}건`);
