// src/services/scenario-engine.ts
// 대화형 실무 워크플로우 가이드 엔진
// 이관/폐기/보존/편철/공개 등 기록관리 핵심 업무를 단계별 대화로 안내

import { logger } from "../utils/logger";

const MOD = "Scenario";

interface ScenarioStep {
  id: string;
  title: string;
  description: string;
  legalBasis?: string;
  checklist: string[];
  tips?: string[];
  nextStep?: string;
  warningIf?: string; // 이 조건이면 경고 표시
}

interface Scenario {
  id: string;
  name: string;
  icon: string;
  description: string;
  totalSteps: number;
  steps: ScenarioStep[];
}

const SCENARIOS: Record<string, Scenario> = {
  transfer: {
    id: "transfer", name: "기록물 이관", icon: "📦",
    description: "처리과에서 기록관(기록관리부서)으로의 기록물 이관 전체 절차",
    totalSteps: 7,
    steps: [
      {
        id: "T1", title: "1단계: 이관 대상 확인",
        description: "보존기간이 경과한 기록물을 확인합니다. 처리과에서 생산·접수한 기록물 중 보존기간이 2년 이상이고, 생산연도 종료 후 2년이 경과한 기록물이 이관 대상입니다.",
        legalBasis: "시행령 제33조 제1항",
        checklist: [
          "기록관리시스템에서 이관 대상 기록물 목록 추출",
          "보존기간 만료일 확인 (생산연도 + 보존기간 + 2년)",
          "비밀기록물·비공개기록물 별도 확인",
          "전자기록물과 비전자기록물(종이) 구분",
        ],
        tips: ["이관 대상은 매년 초(1~3월)에 전년도분을 확인하는 것이 효율적입니다"],
        nextStep: "T2",
      },
      {
        id: "T2", title: "2단계: 이관 목록 작성",
        description: "이관할 기록물의 목록을 작성합니다. 단위업무별로 정리하고, 건별 메타데이터를 확인합니다.",
        legalBasis: "시행령 제33조 제2항",
        checklist: [
          "이관 목록에 분류번호·건명·생산일·보존기간·공개여부 포함",
          "첨부물·관련 기록물 확인",
          "기록물 수량 집계 (건수, 쪽수, 용량)",
          "이관 목록을 기록관 담당자에게 사전 통보",
        ],
        tips: ["기록관리시스템(RMS)에서 자동 추출이 가능합니다. 수동 작성 시 양식을 활용하세요"],
        nextStep: "T3",
      },
      {
        id: "T3", title: "3단계: 기록물 정리·검수",
        description: "이관 전 기록물의 편철 상태와 메타데이터를 최종 점검합니다.",
        legalBasis: "시행령 제22조",
        checklist: [
          "편철 상태 확인 (누락 기록물 없는지)",
          "메타데이터 오류 수정 (건명·날짜·보존기간)",
          "전자기록물: 파일 형식·무결성 확인",
          "종이기록물: 훼손·변색 여부 확인",
          "비밀기록물: 비밀등급 표시 확인",
        ],
        warningIf: "메타데이터 오류가 있으면 이관 후 검색이 불가능해질 수 있습니다!",
        nextStep: "T4",
      },
      {
        id: "T4", title: "4단계: 이관 실시",
        description: "정리가 완료된 기록물을 기록관으로 이관합니다.",
        legalBasis: "시행령 제33조 제3항",
        checklist: [
          "전자기록물: 기록관리시스템 간 온라인 이관",
          "종이기록물: 기록물 보존상자에 담아 물리적 이관",
          "이관 과정에서 기록물 훼손 방지 조치",
          "이관 일시·담당자 기록",
        ],
        nextStep: "T5",
      },
      {
        id: "T5", title: "5단계: 인수·확인",
        description: "기록관에서 이관된 기록물을 인수하고 확인합니다.",
        checklist: [
          "이관 목록과 실물 대조 확인",
          "전자기록물: 파일 열림 여부·무결성 검증",
          "종이기록물: 수량·상태 확인",
          "이상 있으면 처리과에 보완 요청",
        ],
        nextStep: "T6",
      },
      {
        id: "T6", title: "6단계: 이관 완료 처리",
        description: "시스템에 이관 완료를 등록하고, 기록물의 관리 주체를 변경합니다.",
        checklist: [
          "기록관리시스템에 이관 완료 등록",
          "처리과 기록물 목록에서 이관 완료 표시",
          "보존 장소(서고) 배정",
          "이관 결과 통계 기록",
        ],
        nextStep: "T7",
      },
      {
        id: "T7", title: "7단계: 이관 결과 보고",
        description: "이관 실적을 정리하여 보고합니다.",
        legalBasis: "시행령 제34조",
        checklist: [
          "이관 실적 보고서 작성 (건수·보존기간별·처리과별)",
          "미이관 기록물 사유 정리",
          "다음 연도 이관 계획 수립",
        ],
        tips: ["생산현황 통보(3월 말)와 연계하여 처리하면 효율적입니다"],
      },
    ],
  },

  disposal: {
    id: "disposal", name: "기록물 폐기", icon: "🗑️",
    description: "보존기간이 만료된 기록물의 폐기 절차",
    totalSteps: 6,
    steps: [
      {
        id: "D1", title: "1단계: 폐기 대상 선정",
        description: "보존기간이 만료된 기록물 중 폐기 대상을 선별합니다.",
        legalBasis: "법 제27조 제1항",
        checklist: [
          "보존기간 만료 기록물 목록 추출",
          "영구·준영구 기록물 제외 확인",
          "재보존(보존기간 연장) 필요 여부 검토",
          "비밀 해제 여부 확인",
        ],
        warningIf: "보존기간이 만료되었더라도 업무상 필요하면 보존기간을 연장할 수 있습니다",
        nextStep: "D2",
      },
      {
        id: "D2", title: "2단계: 폐기 심의",
        description: "기록물평가심의회를 개최하여 폐기 여부를 심의합니다.",
        legalBasis: "법 제27조 제2항, 시행령 제42조",
        checklist: [
          "기록물평가심의회 구성 (위원장 + 내부위원 + 외부위원)",
          "폐기 대상 목록·사유 제출",
          "심의 결과 기록 (폐기/보류/보존기간 재책정)",
          "심의록 작성·보관",
        ],
        tips: ["외부위원 1인 이상 반드시 포함해야 합니다"],
        nextStep: "D3",
      },
      {
        id: "D3", title: "3단계: 국가기록원 통보",
        description: "폐기 예정 목록을 국가기록원에 통보하고, 보류 기간을 둡니다.",
        legalBasis: "법 제27조 제3항",
        checklist: [
          "폐기 예정 목록을 국가기록원에 온라인 통보",
          "60일 이상 보류 기간 준수",
          "보류 기간 중 국가기록원 이관 요청 확인",
          "국가기록원에서 이관 요청 시 해당 기록물 이관",
        ],
        warningIf: "보류 기간 60일을 반드시 준수해야 합니다. 조기 폐기는 법 위반입니다!",
        nextStep: "D4",
      },
      {
        id: "D4", title: "4단계: 폐기 실시",
        description: "보류 기간이 경과한 후 최종 폐기를 실시합니다.",
        legalBasis: "시행령 제43조",
        checklist: [
          "보류 기간 경과 확인 (60일 이상)",
          "전자기록물: 복구 불가능한 방법으로 삭제",
          "종이기록물: 파쇄 또는 소각",
          "폐기 일시·방법·담당자 기록",
          "개인정보 포함 기록물: 개인정보보호법 제21조 준수",
        ],
        nextStep: "D5",
      },
      {
        id: "D5", title: "5단계: 폐기 관리대장 작성",
        description: "폐기 결과를 관리대장에 기록합니다.",
        checklist: [
          "폐기 관리대장에 폐기 일시·건수·방법 기록",
          "심의 결과와 대조 확인",
          "기록관리시스템에 폐기 완료 등록",
        ],
        nextStep: "D6",
      },
      {
        id: "D6", title: "6단계: 폐기 결과 보고",
        description: "폐기 실적을 정리하여 보고합니다.",
        checklist: [
          "연간 폐기 실적 보고서 작성",
          "폐기 보류된 기록물 재검토 계획",
          "다음 연도 폐기 심의 일정 계획",
        ],
      },
    ],
  },

  classification: {
    id: "classification", name: "기록물 분류·편철", icon: "📂",
    description: "기록물 분류체계 수립과 편철·정리 절차",
    totalSteps: 5,
    steps: [
      {
        id: "C1", title: "1단계: 분류체계 확인",
        description: "기록관리기준표의 분류체계(대기능-중기능-소기능-단위업무)를 확인합니다.",
        legalBasis: "시행령 제25조",
        checklist: [
          "기록관리기준표의 유효기간 확인",
          "신규 업무·변경 업무 반영 여부 확인",
          "단위업무별 보존기간 확인",
        ],
        nextStep: "C2",
      },
      {
        id: "C2", title: "2단계: 기록물 생산·접수",
        description: "기록물을 생산하거나 접수할 때 올바른 분류번호를 부여합니다.",
        checklist: [
          "해당 단위업무의 분류번호 확인",
          "기록물 건명 작성 (구체적·명확하게)",
          "보존기간 확인 (단위업무별 기준에 따라)",
          "공개 여부 구분 (공개/부분공개/비공개)",
        ],
        nextStep: "C3",
      },
      {
        id: "C3", title: "3단계: 편철",
        description: "같은 단위업무의 기록물을 하나의 철(기록물철)로 묶습니다.",
        legalBasis: "시행령 제22조",
        checklist: [
          "단위업무별로 기록물철 구성",
          "1개 철의 적정 분량 유지 (전자: 200건 이내, 종이: 500쪽 이내 권장)",
          "연도별 분리 편철 (연도가 다르면 별도 철)",
          "철 제목 작성 (단위업무명 + 연도)",
        ],
        nextStep: "C4",
      },
      {
        id: "C4", title: "4단계: 연말 정리",
        description: "매년 초(1~2월)에 전년도 기록물을 최종 정리합니다.",
        legalBasis: "시행령 제22조 제2항",
        checklist: [
          "전년도 기록물철 마감 처리",
          "누락 기록물 확인·보충",
          "메타데이터 최종 점검 (건명·일자·보존기간)",
          "편철 오류 수정 (잘못된 철에 넣은 기록물 이동)",
        ],
        nextStep: "C5",
      },
      {
        id: "C5", title: "5단계: 생산현황 통보",
        description: "전년도 기록물 생산현황을 기록관에 통보합니다.",
        legalBasis: "시행령 제34조",
        checklist: [
          "처리과별 생산·접수 현황 집계",
          "보존기간별 분류 현황",
          "3월 말까지 기록관에 통보",
          "통보 후 기록관의 확인·수정 요청에 대응",
        ],
      },
    ],
  },

  disclosure: {
    id: "disclosure", name: "기록물 공개·비공개", icon: "🔓",
    description: "기록물 공개 여부 결정 및 비공개 기록물 재분류 절차",
    totalSteps: 4,
    steps: [
      {
        id: "O1", title: "1단계: 공개 구분 기준",
        description: "기록물의 공개 여부를 결정합니다. 공공기록물은 원칙적으로 공개이며, 비공개는 예외적 사유가 있을 때만 가능합니다.",
        legalBasis: "정보공개법 제9조",
        checklist: [
          "비공개 사유 8가지 중 해당 여부 확인",
          "비공개 시 구체적 사유 기재 (단순 '업무 불편' 불인정)",
          "부분공개 가능 여부 검토 (비공개 부분만 분리)",
          "공개 구분: 공개 / 부분공개 / 비공개",
        ],
        tips: ["비공개 사유: ①법률 규정 ②국방·통일 ③국민 생명·안전 ④재판·수사 ⑤의사결정 과정 ⑥개인정보 ⑦법인 경영·영업 ⑧특정인 이익·불이익"],
        nextStep: "O2",
      },
      {
        id: "O2", title: "2단계: 비공개 기록물 관리",
        description: "비공개로 결정된 기록물을 체계적으로 관리합니다.",
        checklist: [
          "비공개 사유·기간 기록",
          "비공개 기록물 목록 관리",
          "열람 제한 설정 (시스템 접근 권한)",
          "비공개 해제 조건 확인",
        ],
        nextStep: "O3",
      },
      {
        id: "O3", title: "3단계: 비공개 재분류 (5년 주기)",
        description: "비공개 기록물은 5년마다 재분류하여 공개 전환 가능 여부를 검토합니다.",
        legalBasis: "정보공개법 제9조 제2항",
        checklist: [
          "비공개 결정 후 5년 경과 기록물 추출",
          "비공개 사유 존속 여부 재검토",
          "공개 전환 가능 기록물 공개로 변경",
          "재분류 결과 기록·보고",
        ],
        warningIf: "5년 주기 재분류는 법적 의무입니다. 누락 시 감사 지적 대상!",
        nextStep: "O4",
      },
      {
        id: "O4", title: "4단계: 정보공개 청구 대응",
        description: "국민의 정보공개 청구에 대응합니다.",
        legalBasis: "정보공개법 제11조",
        checklist: [
          "청구 접수 후 10일 이내 결정·통지",
          "10일 연장 가능 (부득이한 사유 시)",
          "부분공개 시 비공개 부분 분리·처리",
          "비공개 결정 시 이의신청 안내 포함",
        ],
      },
    ],
  },
};

// 시나리오 목록 조회
export function listScenarios(): string {
  let result = "📋 기록관리 실무 워크플로우 가이드\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n";
  for (const [key, s] of Object.entries(SCENARIOS)) {
    result += `${s.icon} **${s.name}** (${s.totalSteps}단계)\n  ${s.description}\n  → "${s.name} 가이드" 로 시작하세요\n\n`;
  }
  return result;
}

// 시나리오 전체 조회
export function getScenario(scenarioId: string): string | null {
  const s = SCENARIOS[scenarioId];
  if (!s) return null;

  let result = `${s.icon} ${s.name} 워크플로우 가이드\n━━━━━━━━━━━━━━━━━━━━━━━━\n${s.description}\n\n`;

  for (const step of s.steps) {
    result += `📌 ${step.title}\n`;
    result += `${step.description}\n`;
    if (step.legalBasis) result += `📖 근거: ${step.legalBasis}\n`;
    if (step.warningIf) result += `⚠️ 주의: ${step.warningIf}\n`;
    result += `\n✅ 체크리스트:\n`;
    for (const item of step.checklist) {
      result += `  ☐ ${item}\n`;
    }
    if (step.tips) {
      result += `💡 팁:\n`;
      for (const tip of step.tips) result += `  • ${tip}\n`;
    }
    result += "\n";
  }

  return result;
}

// 특정 단계 조회
export function getScenarioStep(scenarioId: string, stepIndex: number): string | null {
  const s = SCENARIOS[scenarioId];
  if (!s || stepIndex < 0 || stepIndex >= s.steps.length) return null;

  const step = s.steps[stepIndex];
  let result = `${s.icon} ${s.name} — ${step.title}\n`;
  result += `━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  result += `${step.description}\n\n`;
  if (step.legalBasis) result += `📖 법적 근거: ${step.legalBasis}\n\n`;
  if (step.warningIf) result += `⚠️ 경고: ${step.warningIf}\n\n`;
  result += `✅ 체크리스트:\n`;
  for (const item of step.checklist) result += `  ☐ ${item}\n`;
  if (step.tips) {
    result += `\n💡 실무 팁:\n`;
    for (const tip of step.tips) result += `  • ${tip}\n`;
  }
  result += `\n📊 진행률: ${stepIndex + 1}/${s.totalSteps} (${Math.round(((stepIndex + 1) / s.totalSteps) * 100)}%)`;
  if (step.nextStep) result += `\n➡️ 다음: "${s.steps[stepIndex + 1]?.title}"`;

  logger.info(MOD, `시나리오 ${s.name} ${step.id} 조회`);
  return result;
}

// 시나리오 키워드 매칭
export function matchScenario(query: string): string | null {
  const q = query.toLowerCase();
  if (q.includes("이관") && (q.includes("절차") || q.includes("가이드") || q.includes("방법") || q.includes("어떻게")))
    return getScenario("transfer");
  if (q.includes("폐기") && (q.includes("절차") || q.includes("가이드") || q.includes("방법") || q.includes("어떻게")))
    return getScenario("disposal");
  if ((q.includes("분류") || q.includes("편철") || q.includes("정리")) && (q.includes("절차") || q.includes("가이드") || q.includes("방법")))
    return getScenario("classification");
  if ((q.includes("공개") || q.includes("비공개")) && (q.includes("절차") || q.includes("가이드") || q.includes("방법") || q.includes("기준")))
    return getScenario("disclosure");
  if (q.includes("워크플로우") || q.includes("실무 가이드") || q.includes("업무 가이드"))
    return listScenarios();
  return null;
}
