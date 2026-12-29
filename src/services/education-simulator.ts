// nextsast:ignore-file ULTRA-CRYPTO-006 — 퀴즈 출제·선택지 섞기·시험 캐시 키 — 보안 난수 아님
// src/services/education-simulator.ts
// 교육 시뮬레이터 — 실무 상황 대화형 시뮬레이션 훈련

import { logger } from "../utils/logger";

const MOD = "EduSim";

interface Scenario {
  id: string;
  title: string;
  level: "초급" | "중급" | "고급";
  category: string;
  situation: string;
  steps: Array<{
    prompt: string;       // 시스템이 제시하는 상황
    correctAction: string; // 올바른 대응
    hints: string[];
    legalBasis?: string;
  }>;
  learningPoints: string[];
}

const SCENARIOS: Scenario[] = [
  {
    id: "SIM-001", title: "신규 담당자 첫 업무: 이관 기한 확인", level: "초급", category: "이관",
    situation: "당신은 기록관리 업무를 처음 맡게 되었습니다. 상급자가 '올해 이관 대상 기록물을 확인하라'고 지시했습니다.",
    steps: [
      { prompt: "먼저 무엇을 확인해야 합니까?", correctAction: "기록관리시스템(RMS)에서 보존기간 만료 기록물 목록을 조회합니다. 처리과에서 기록관으로의 이관 기한은 보존기간 기산일로부터 2년 이내입니다.", hints: ["RMS 시스템", "보존기간 만료 여부"], legalBasis: "시행령 제33조" },
      { prompt: "이관 대상이 50건으로 확인되었습니다. 다음 절차는?", correctAction: "이관 목록을 작성하고, 기록물의 정리 상태(편철, 메타데이터)를 점검합니다. 누락된 기록물건이 없는지 확인합니다.", hints: ["이관 목록 작성", "편철 상태 확인"] },
      { prompt: "5건의 기록물에 개인정보가 포함되어 있습니다. 어떻게 처리합니까?", correctAction: "개인정보 포함 기록물은 비공개로 분류하여 이관합니다. 정보공개법 제9조 제1항 제6호(개인정보)에 따라 비공개 표시를 합니다.", hints: ["비공개 분류", "정보공개법 제9조"], legalBasis: "정보공개법 제9조 제1항 제6호" },
    ],
    learningPoints: ["이관 기한 계산법", "이관 목록 작성 절차", "개인정보 포함 기록물 처리"]
  },
  {
    id: "SIM-002", title: "폐기 심의 준비 및 진행", level: "중급", category: "폐기",
    situation: "올해 폐기 대상 기록물 30건이 확인되었습니다. 기록물평가심의회를 준비해야 합니다.",
    steps: [
      { prompt: "심의회 구성은 어떻게 해야 합니까?", correctAction: "기록물평가심의회는 기록물관리 전문요원을 포함하여 5~7인으로 구성합니다. 외부 전문가를 포함할 수 있습니다.", hints: ["전문요원 필수 포함", "5~7인 구성"], legalBasis: "법 제27조" },
      { prompt: "심의 전 영구기록물관리기관에 통보해야 합니까?", correctAction: "네, 폐기 예정 목록을 영구기록물관리기관(국가기록원)에 폐기 60일 전에 통보해야 합니다.", hints: ["60일 전 통보", "국가기록원"], legalBasis: "시행령 제43조" },
      { prompt: "심의 결과 3건이 '보류'로 판정되었습니다. 어떻게 처리합니까?", correctAction: "보류 판정 기록물은 5년 후 재심의하거나, 보존기간을 연장합니다. 폐기보류 사유를 기록물관리시스템에 입력합니다.", hints: ["재심의", "보존기간 연장"] },
    ],
    learningPoints: ["심의회 구성 요건", "통보 기한 60일", "보류 기록물 처리"]
  },
  {
    id: "SIM-003", title: "비공개 기록물 재분류", level: "중급", category: "공개",
    situation: "5년 전 비공개로 분류된 기록물 200건에 대해 재분류를 실시해야 합니다.",
    steps: [
      { prompt: "재분류의 법적 근거는 무엇입니까?", correctAction: "공공기록물법 시행령에 따라 비공개 기록물은 생산 후 5년마다 재분류하여 공개 여부를 재검토해야 합니다.", hints: ["5년 주기", "재분류 의무"], legalBasis: "공공기록물법 시행령" },
      { prompt: "200건 중 어떤 기준으로 공개 전환을 판단합니까?", correctAction: "정보공개법 제9조의 비공개 사유 8가지를 기준으로 판단합니다. 비공개 사유가 소멸된 경우 공개로 전환합니다. 개인정보는 정보주체 사망 등으로 사유 소멸 여부를 확인합니다.", hints: ["8가지 비공개 사유", "사유 소멸 여부"], legalBasis: "정보공개법 제9조" },
    ],
    learningPoints: ["5년 주기 재분류 의무", "비공개 사유 판단 기준"]
  },
  {
    id: "SIM-004", title: "전자기록물 장기보존 계획 수립", level: "고급", category: "전자기록",
    situation: "기관의 전자기록물 장기보존 계획을 수립해야 합니다. 현재 HWP, DOC, PDF 등 다양한 포맷의 기록물이 혼재되어 있습니다.",
    steps: [
      { prompt: "장기보존 포맷 변환 대상은 어떻게 선정합니까?", correctAction: "영구보존 및 준영구 기록물을 우선 대상으로 합니다. HWP, DOC 등 특정 소프트웨어 종속 포맷을 PDF/A로 변환합니다.", hints: ["영구/준영구 우선", "PDF/A 변환"], legalBasis: "시행규칙 제4조" },
      { prompt: "변환 후 무결성 검증은 어떻게 합니까?", correctAction: "원본과 변환본의 해시값(SHA-256)을 비교하여 무결성을 검증합니다. 변환 이력을 메타데이터에 기록합니다.", hints: ["해시값 비교", "변환 이력 기록"] },
      { prompt: "OAIS 모델에 따른 보존 전략을 설명하세요.", correctAction: "SIP(제출 패키지) → AIP(보존 패키지) → DIP(배포 패키지) 흐름으로 관리합니다. 보존계획(Preservation Planning)을 수립하여 포맷 진부화에 대응합니다.", hints: ["SIP→AIP→DIP", "보존계획"], legalBasis: "ISO 14721" },
    ],
    learningPoints: ["장기보존 포맷 전략", "무결성 검증", "OAIS 참조 모델"]
  },
  {
    id: "SIM-005", title: "기관 감사 대비 준비", level: "고급", category: "감사",
    situation: "국가기록원 기록관리 점검이 다음 달로 예정되어 있습니다. 점검 항목별 준비를 해야 합니다.",
    steps: [
      { prompt: "우선적으로 점검해야 할 항목은?", correctAction: "1) 기록관리기준표 최신 여부, 2) 이관 지연 건수, 3) 폐기 심의 실시 여부, 4) 비공개 재분류 이행 여부, 5) 전문요원 배치 현황을 우선 점검합니다.", hints: ["기준표", "이관 지연", "전문요원"] },
      { prompt: "이관 지연 5건이 발견되었습니다. 점검 전 어떻게 대응합니까?", correctAction: "즉시 이관 절차를 진행합니다. 지연 사유서를 작성하고, 향후 이관 계획을 수립하여 제출합니다.", hints: ["즉시 이관", "지연 사유서"] },
    ],
    learningPoints: ["점검 항목 체크리스트", "이관 지연 대응"]
  },
];

// ── 시뮬레이션 시작 ──
export function startSimulation(scenarioId?: string, level?: string): Scenario | undefined {
  let pool = [...SCENARIOS];
  if (level) pool = pool.filter(s => s.level === level);
  if (scenarioId) return pool.find(s => s.id === scenarioId);

  // 랜덤 선택
  return pool[Math.floor(Math.random() * pool.length)];  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001,ULTRA-CRYPTO-006 — 퀴즈 출제·선택지 섞기·시험 캐시 키 — 보안 난수 아님
}

// ── 시나리오 목록 ──
export function listScenarios(): string {
  let text = `🎓 **교육 시뮬레이션 시나리오** (${SCENARIOS.length}개)\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  for (const s of SCENARIOS) {
    const icon = s.level === "초급" ? "🟢" : s.level === "중급" ? "🟡" : "🔴";
    text += `${icon} [${s.id}] ${s.title} (${s.level}/${s.category})\n`;
    text += `   ${s.situation.slice(0, 60)}...\n\n`;
  }
  return text;
}

// ── 시나리오 포맷 ──
export function formatScenario(scenario: Scenario): string {
  const icon = scenario.level === "초급" ? "🟢" : scenario.level === "중급" ? "🟡" : "🔴";
  let text = `${icon} **${scenario.title}** [${scenario.level}/${scenario.category}]\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  text += `📋 **상황**\n${scenario.situation}\n\n`;

  for (let i = 0; i < scenario.steps.length; i++) {
    const step = scenario.steps[i];
    text += `━━━ 단계 ${i+1} ━━━\n`;
    text += `❓ ${step.prompt}\n\n`;
    text += `✅ **정답**: ${step.correctAction}\n`;
    if (step.legalBasis) text += `⚖️ 법적 근거: ${step.legalBasis}\n`;
    text += `💡 힌트: ${step.hints.join(", ")}\n\n`;
  }

  text += `🎯 **학습 포인트**\n`;
  for (const lp of scenario.learningPoints) text += `  • ${lp}\n`;

  return text;
}

export function getSimulatorStats() {
  return {
    totalScenarios: SCENARIOS.length,
    byLevel: { 초급: SCENARIOS.filter(s=>s.level==="초급").length, 중급: SCENARIOS.filter(s=>s.level==="중급").length, 고급: SCENARIOS.filter(s=>s.level==="고급").length },
  };
}

logger.info(MOD, `교육 시뮬레이터 로드: ${SCENARIOS.length}개 시나리오`);
