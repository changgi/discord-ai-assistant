// src/services/checklist-service.ts
// 기록관리 업무 체크리스트 자동 생성 — 월별/분기별/연간

import { logger } from "../utils/logger";

const MOD = "Checklist";

interface CheckItem {
  task: string;
  deadline: string;
  legalBasis: string;
  priority: "필수" | "권장" | "선택";
  category: string;
}

// 연간 기록관리 업무 달력
const ANNUAL_TASKS: Record<number, CheckItem[]> = {
  1: [
    { task: "기록관리기준표 갱신 및 확정", deadline: "1월 말", legalBasis: "시행령 제25조", priority: "필수", category: "기준관리" },
    { task: "전년도 기록물 편철·정리 시작", deadline: "1월~2월", legalBasis: "시행령 제22조", priority: "필수", category: "정리" },
    { task: "기록관리 교육 연간 계획 수립", deadline: "1월", legalBasis: "", priority: "권장", category: "교육" },
  ],
  2: [
    { task: "전년도 기록물 편철·정리 완료", deadline: "2월 말", legalBasis: "시행령 제22조", priority: "필수", category: "정리" },
    { task: "보존기간 만료 기록물 목록 확인", deadline: "2월", legalBasis: "시행령 제42조", priority: "필수", category: "폐기" },
    { task: "기록물 생산현황 통보 준비", deadline: "2월", legalBasis: "시행령 제34조", priority: "필수", category: "통보" },
  ],
  3: [
    { task: "전년도 기록물 생산현황 통보", deadline: "3월 말", legalBasis: "시행령 제34조", priority: "필수", category: "통보" },
    { task: "기록물 이관 대상 확인 및 목록 작성", deadline: "3월", legalBasis: "시행령 제33조", priority: "필수", category: "이관" },
    { task: "비공개 기록물 재분류 검토", deadline: "3월", legalBasis: "정보공개법 제9조", priority: "권장", category: "공개" },
  ],
  4: [
    { task: "상반기 기록물 이관 실시", deadline: "4~5월", legalBasis: "시행령 제33조", priority: "필수", category: "이관" },
    { task: "기록물평가심의회 개최 (폐기 심의)", deadline: "4~6월", legalBasis: "법 제27조", priority: "필수", category: "폐기" },
  ],
  5: [
    { task: "기록관리 교육 상반기 과정 운영", deadline: "5월", legalBasis: "", priority: "권장", category: "교육" },
    { task: "보존서고 환경 점검 (온습도 확인)", deadline: "5월", legalBasis: "시행령 제36조", priority: "필수", category: "보존" },
  ],
  6: [
    { task: "상반기 기록관리 실적 중간 점검", deadline: "6월", legalBasis: "", priority: "권장", category: "점검" },
    { task: "폐기 대상 기록물 국가기록원 통보", deadline: "6월", legalBasis: "법 제27조", priority: "필수", category: "폐기" },
    { task: "디지털화 사업 중간 점검", deadline: "6월", legalBasis: "", priority: "선택", category: "디지털화" },
  ],
  7: [
    { task: "폐기 보류 기간 종료 → 최종 폐기", deadline: "7월", legalBasis: "법 제27조", priority: "필수", category: "폐기" },
    { task: "하반기 이관 계획 수립", deadline: "7월", legalBasis: "시행령 제33조", priority: "권장", category: "이관" },
  ],
  8: [
    { task: "기록관리시스템 백업 및 점검", deadline: "8월", legalBasis: "", priority: "필수", category: "시스템" },
    { task: "기록물 상태 검사 (영구보존 기록물)", deadline: "8월", legalBasis: "시행령 제36조", priority: "권장", category: "보존" },
  ],
  9: [
    { task: "하반기 기록물 이관 실시", deadline: "9~10월", legalBasis: "시행령 제33조", priority: "필수", category: "이관" },
    { task: "기록관리 교육 하반기 과정 운영", deadline: "9월", legalBasis: "", priority: "권장", category: "교육" },
  ],
  10: [
    { task: "다음 연도 기록관리기준표 초안 작성", deadline: "10월", legalBasis: "시행령 제25조", priority: "권장", category: "기준관리" },
    { task: "재난대비 기록물 보관 계획 점검", deadline: "10월", legalBasis: "", priority: "선택", category: "보존" },
  ],
  11: [
    { task: "연간 기록관리 실적 종합 정리", deadline: "11월", legalBasis: "", priority: "필수", category: "점검" },
    { task: "기록관리기준표 심의 (심의회 개최)", deadline: "11~12월", legalBasis: "시행령 제25조", priority: "필수", category: "기준관리" },
  ],
  12: [
    { task: "당해연도 기록물 최종 정리 착수", deadline: "12월", legalBasis: "시행령 제22조", priority: "필수", category: "정리" },
    { task: "다음 연도 기록관리 업무 계획 수립", deadline: "12월", legalBasis: "", priority: "필수", category: "계획" },
    { task: "기록관리시스템 연말 백업", deadline: "12월 말", legalBasis: "", priority: "필수", category: "시스템" },
  ],
};

// 월별 체크리스트 생성
export function getMonthlyChecklist(month?: number): string {
  const m = month || new Date().getMonth() + 1;
  const tasks = ANNUAL_TASKS[m] || [];

  logger.info(MOD, `${m}월 체크리스트 생성: ${tasks.length}건`);

  let result = `📋 ${m}월 기록관리 업무 체크리스트\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

  const required = tasks.filter(t => t.priority === "필수");
  const recommended = tasks.filter(t => t.priority === "권장");
  const optional = tasks.filter(t => t.priority === "선택");

  if (required.length > 0) {
    result += `🔴 필수 업무\n`;
    for (const t of required) {
      result += `  ☐ ${t.task}\n    기한: ${t.deadline}${t.legalBasis ? ` | 근거: ${t.legalBasis}` : ""}\n`;
    }
    result += "\n";
  }
  if (recommended.length > 0) {
    result += `🟡 권장 업무\n`;
    for (const t of recommended) {
      result += `  ☐ ${t.task}\n    기한: ${t.deadline}${t.legalBasis ? ` | 근거: ${t.legalBasis}` : ""}\n`;
    }
    result += "\n";
  }
  if (optional.length > 0) {
    result += `🟢 선택 업무\n`;
    for (const t of optional) {
      result += `  ☐ ${t.task}\n    기한: ${t.deadline}\n`;
    }
  }

  return result;
}

// 분기별 체크리스트
export function getQuarterlyChecklist(quarter?: number): string {
  const q = quarter || Math.ceil((new Date().getMonth() + 1) / 3);
  const months = [q * 3 - 2, q * 3 - 1, q * 3];
  const tasks = months.flatMap(m => (ANNUAL_TASKS[m] || []).map(t => ({ ...t, month: m })));

  let result = `📋 ${q}분기 (${months.join("·")}월) 기록관리 업무 체크리스트\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

  for (const m of months) {
    const monthTasks = tasks.filter((t: any) => t.month === m);
    if (monthTasks.length > 0) {
      result += `📅 ${m}월\n`;
      for (const t of monthTasks) {
        const icon = t.priority === "필수" ? "🔴" : t.priority === "권장" ? "🟡" : "🟢";
        result += `  ${icon} ☐ ${t.task} (${t.deadline})\n`;
      }
      result += "\n";
    }
  }

  return result;
}

// 연간 전체 조회
export function getAnnualCalendar(): string {
  let result = `📋 연간 기록관리 업무 달력\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  for (let m = 1; m <= 12; m++) {
    const tasks = ANNUAL_TASKS[m] || [];
    if (tasks.length > 0) {
      result += `📅 ${m}월 (${tasks.length}건)\n`;
      for (const t of tasks) {
        const icon = t.priority === "필수" ? "🔴" : t.priority === "권장" ? "🟡" : "🟢";
        result += `  ${icon} ${t.task}\n`;
      }
      result += "\n";
    }
  }
  return result;
}
