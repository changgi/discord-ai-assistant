// src/services/scenario-guide.ts
// 기록관리 실무 시나리오 체인 — 상황별 단계별 가이드 제공
// "이 기록물 어떻게 처리해야 해?" → 상황 파악 → 관련 법령 매칭 → 단계별 절차 안내

import { searchLaw, getArticle, getByCategory } from "./law-vector-db";
import { logger } from "../utils/logger";

const MOD = "Scenario";

// ── 실무 시나리오 정의 ──
export interface ScenarioStep {
  step: number;
  title: string;
  description: string;
  legalBasis?: string;     // 근거 법령
  tip?: string;            // 실무 팁
  warning?: string;        // 주의사항
  deadline?: string;       // 기한
}

export interface Scenario {
  id: string;
  name: string;
  category: string;
  description: string;
  keywords: string[];
  prerequisites: string[];
  steps: ScenarioStep[];
  relatedScenarios: string[];
  estimatedDuration: string;
}

const SCENARIOS: Scenario[] = [
  {
    id: "transfer-to-archives",
    name: "기록물 영구이관 절차",
    category: "이관",
    description: "처리과 → 기록관 → 영구기록물관리기관(국가기록원)으로의 이관 전체 절차",
    keywords: ["이관", "영구이관", "국가기록원", "이관대장"],
    prerequisites: ["보존기간 30년 이상 기록물 보유", "기록관리시스템(RMS) 운영"],
    steps: [
      { step: 1, title: "이관 대상 선별", description: "보존기간이 30년 이상인 기록물 중 기준 연도에 해당하는 기록물을 선별합니다. 기록관리기준표를 기준으로 이관 대상 목록을 생성합니다.", legalBasis: "공공기록물법 시행령 제33조", tip: "RMS에서 보존기간 만료 예정 기록물 목록을 자동 추출할 수 있습니다.", deadline: "매년 상반기" },
      { step: 2, title: "이관 대상 목록 작성", description: "기록물철 단위로 이관대장을 작성합니다. 건명, 생산일자, 보존기간, 분류번호, 공개구분을 포함합니다.", legalBasis: "공공기록물법 시행령 제33조 제2항", tip: "RMS의 이관 모듈을 활용하면 자동으로 목록이 생성됩니다." },
      { step: 3, title: "기록물 상태 점검", description: "이관 대상 기록물의 물리적 상태를 점검합니다. 훼손된 기록물은 복원 후 이관합니다. 전자기록물은 파일 무결성을 검증합니다.", warning: "훼손된 기록물을 그대로 이관하면 반려될 수 있습니다." },
      { step: 4, title: "메타데이터 정비", description: "이관 기록물의 메타데이터를 점검하고 누락/오류를 수정합니다. 특히 분류번호, 보존기간, 공개구분이 정확한지 확인합니다.", tip: "국가기록원 이관 검증 도구를 활용하면 메타데이터 오류를 사전에 탐지할 수 있습니다." },
      { step: 5, title: "이관 실행", description: "국가기록원 중앙영구기록관리시스템(CAMS)과 연계하여 전자 이관을 실행합니다. 비전자 기록물은 지정된 방법으로 물리적 이관합니다.", legalBasis: "공공기록물법 시행령 제33조 제3항", deadline: "보존기간 만료 후 5년 이내" },
      { step: 6, title: "이관 확인 및 완료 처리", description: "국가기록원의 이관 수령 확인을 받고, RMS에서 이관 완료 처리합니다. 이관대장에 완료일을 기록합니다.", tip: "이관 완료 후에도 기관 내 목록은 보관하여 향후 참조에 활용합니다." }
    ],
    relatedScenarios: ["internal-transfer", "disposal-process"],
    estimatedDuration: "2~4주"
  },
  {
    id: "internal-transfer",
    name: "처리과 → 기록관 이관",
    category: "이관",
    description: "처리과에서 기록관으로의 기관 내 이관 절차",
    keywords: ["기관이관", "처리과", "기록관", "내부이관"],
    prerequisites: ["기록관 운영 기관"],
    steps: [
      { step: 1, title: "이관 시기 확인", description: "처리과에서 생산된 기록물은 보존기간 시작일부터 2년 이내에 기록관으로 이관합니다.", legalBasis: "공공기록물법 시행령 제31조", deadline: "생산 후 2년 이내" },
      { step: 2, title: "기록물 정리", description: "이관 전 기록물을 편철하고, 건별 메타데이터를 확인합니다. 불필요한 중복문서는 정리합니다.", tip: "매년 2월 말까지 전년도 기록물 정리를 완료하면 이관이 수월합니다." },
      { step: 3, title: "이관 목록 제출", description: "RMS를 통해 이관 목록을 생성하고 기록관 담당자에게 제출합니다." },
      { step: 4, title: "기록관 인수", description: "기록관 담당자가 이관 목록과 실물을 대조 확인하고 인수합니다.", warning: "목록과 실물이 불일치하면 이관이 보류됩니다." }
    ],
    relatedScenarios: ["transfer-to-archives", "records-organizing"],
    estimatedDuration: "3~5일"
  },
  {
    id: "disposal-process",
    name: "기록물 폐기 절차",
    category: "폐기",
    description: "보존기간이 경과한 기록물의 폐기 절차 (평가심의 포함)",
    keywords: ["폐기", "폐기심의", "평가심의회", "보존기간만료"],
    prerequisites: ["보존기간 경과 기록물 보유", "기록물평가심의회 구성"],
    steps: [
      { step: 1, title: "폐기 대상 선별", description: "보존기간이 경과한 기록물 목록을 RMS에서 추출합니다. 보존기간별, 유형별로 정리합니다.", legalBasis: "공공기록물법 제27조 제1항", deadline: "매년 상반기" },
      { step: 2, title: "폐기 목록 작성", description: "폐기 예정 목록을 작성합니다. 기록물건 단위로 건명, 보존기간, 생산부서, 공개구분을 포함합니다." },
      { step: 3, title: "기록물평가심의회 개최", description: "폐기 대상 기록물에 대해 심의회를 개최합니다. 위원장(기관의 장 또는 위임자) 포함 5인 이상으로 구성합니다.", legalBasis: "공공기록물법 시행령 제42조", tip: "심의회 의사록은 반드시 작성하여 보관합니다.", warning: "심의 없이 폐기하면 법적 문제가 발생합니다." },
      { step: 4, title: "국가기록원 통보", description: "폐기 심의 결과를 국가기록원에 통보합니다. 영구기록물관리기관의 장은 60일 이내에 보존 필요 여부를 결정합니다.", legalBasis: "공공기록물법 제27조 제3항", deadline: "심의 후 즉시" },
      { step: 5, title: "60일 보류 기간", description: "국가기록원의 보류 기간(60일) 동안 보존 필요 기록물이 있는지 확인합니다. 보존 통보를 받은 기록물은 폐기 대상에서 제외합니다.", warning: "60일 보류 기간을 무시하고 폐기하면 위법입니다.", deadline: "통보 후 60일" },
      { step: 6, title: "최종 폐기 실행", description: "보류 기간 경과 후 최종 폐기를 실행합니다. 전자기록물은 복구 불가능한 방법으로 삭제하고, 종이기록물은 파쇄합니다.", tip: "폐기 실행 일시와 방법을 기록으로 남깁니다." },
      { step: 7, title: "폐기 완료 처리", description: "RMS에서 폐기 완료 처리하고, 폐기 대장에 완료일과 방법을 기록합니다." }
    ],
    relatedScenarios: ["transfer-to-archives", "retention-extension"],
    estimatedDuration: "3~4개월 (보류 기간 포함)"
  },
  {
    id: "retention-extension",
    name: "보존기간 재책정 (연장)",
    category: "보존기간",
    description: "보존기간 만료 기록물의 보존가치 재평가 및 기간 연장 절차",
    keywords: ["보존기간", "재책정", "연장", "재평가"],
    prerequisites: ["보존기간 만료 예정 기록물"],
    steps: [
      { step: 1, title: "재평가 대상 선별", description: "보존기간 만료 예정 기록물 중 보존가치 재검토가 필요한 기록물을 선별합니다." },
      { step: 2, title: "보존가치 평가", description: "기록물의 행정적·법적·역사적·학술적 가치를 종합 평가합니다. 평가 기준에 따라 보존기간 연장 여부를 판단합니다.", legalBasis: "공공기록물법 시행령 제26조 별표1" },
      { step: 3, title: "평가심의회 심의", description: "기록물평가심의회에서 보존기간 재책정을 심의합니다. 연장 또는 단축 결정을 내립니다." },
      { step: 4, title: "보존기간 변경 처리", description: "RMS에서 보존기간을 변경하고, 기록관리기준표를 갱신합니다." }
    ],
    relatedScenarios: ["disposal-process"],
    estimatedDuration: "1~2주"
  },
  {
    id: "records-organizing",
    name: "기록물 정리 (연말 정리)",
    category: "생산",
    description: "매년 실시하는 기록물 편철·분류·정리 절차",
    keywords: ["정리", "편철", "분류", "연말정리", "색인"],
    prerequisites: ["전년도 생산 기록물"],
    steps: [
      { step: 1, title: "편철 확인", description: "전년도 생산 기록물이 단위업무별로 올바르게 편철되었는지 확인합니다. 미편철 건이 있으면 해당 철에 편입합니다.", deadline: "매년 2월 말" },
      { step: 2, title: "분류 검증", description: "기록관리기준표에 따라 분류가 정확한지 검증합니다. 잘못 분류된 기록물은 재분류합니다.", legalBasis: "공공기록물법 시행령 제25조" },
      { step: 3, title: "메타데이터 입력", description: "건별 메타데이터(제목, 생산일, 보존기간, 공개구분 등)를 확인하고 누락분을 보완합니다.", tip: "RMS 자동 입력 기능을 최대한 활용하세요." },
      { step: 4, title: "생산현황 통보", description: "전년도 기록물 생산현황을 정리하여 국가기록원에 통보합니다.", legalBasis: "공공기록물법 시행령 제34조", deadline: "매년 3월 말" }
    ],
    relatedScenarios: ["internal-transfer"],
    estimatedDuration: "2~4주"
  },
  {
    id: "info-disclosure",
    name: "정보공개 청구 처리",
    category: "공개",
    description: "국민 또는 외국인의 정보공개 청구 접수부터 결정·통보까지",
    keywords: ["정보공개", "청구", "공개결정", "비공개", "부분공개"],
    prerequisites: ["정보공개 청구 접수"],
    steps: [
      { step: 1, title: "청구서 접수", description: "정보공개 청구서를 접수합니다. 청구인, 대상 정보, 공개 방법을 확인합니다.", legalBasis: "정보공개법 제10조" },
      { step: 2, title: "대상 정보 확인", description: "청구된 정보가 기관에서 보유·관리하고 있는지 확인합니다. 해당 부서에 의견을 조회합니다." },
      { step: 3, title: "비공개 사유 검토", description: "정보공개법 제9조 각 호의 비공개 사유에 해당하는지 검토합니다. 부분공개가 가능한지도 함께 검토합니다.", legalBasis: "정보공개법 제9조", warning: "비공개 결정 시 반드시 구체적 사유를 기재해야 합니다." },
      { step: 4, title: "공개 여부 결정", description: "접수일로부터 10일 이내에 공개 여부를 결정합니다. 부득이한 경우 10일 연장 가능합니다.", legalBasis: "정보공개법 제11조", deadline: "접수일로부터 10일 (연장 시 20일)" },
      { step: 5, title: "결정 통보", description: "청구인에게 공개 결정 통지서를 발송합니다. 비공개 결정 시 사유와 불복 방법을 함께 안내합니다." },
      { step: 6, title: "정보 공개 실시", description: "공개 결정된 정보를 청구인이 신청한 방법(열람, 사본, 전자파일 등)으로 제공합니다." }
    ],
    relatedScenarios: ["reclassification"],
    estimatedDuration: "10~20일"
  },
  {
    id: "reclassification",
    name: "공개재분류 (비공개 → 공개 전환)",
    category: "공개",
    description: "비공개 기록물의 주기적 재검토 및 공개 전환 절차",
    keywords: ["재분류", "공개전환", "비공개해제", "5년재검토"],
    prerequisites: ["비공개 분류 기록물 보유"],
    steps: [
      { step: 1, title: "재분류 대상 추출", description: "비공개로 분류된 기록물 중 생산일로부터 5년이 경과한 기록물을 추출합니다.", legalBasis: "공공기록물법 시행령 제73조", deadline: "매년 정기적 실시" },
      { step: 2, title: "비공개 사유 재검토", description: "당초 비공개 사유가 여전히 유효한지 검토합니다. 사유 소멸 시 공개로 전환합니다." },
      { step: 3, title: "공개재분류 심의", description: "정보공개심의회에서 공개 전환 여부를 심의합니다." },
      { step: 4, title: "공개구분 변경", description: "RMS에서 공개구분을 변경하고, 변경 이력을 기록합니다." }
    ],
    relatedScenarios: ["info-disclosure"],
    estimatedDuration: "2~4주"
  }
];

// ── 시나리오 매칭 ──
export function findScenario(query: string): Scenario | null {
  const q = query.toLowerCase();
  let bestMatch: Scenario | null = null;
  let bestScore = 0;

  for (const s of SCENARIOS) {
    let score = 0;
    for (const kw of s.keywords) {
      if (q.includes(kw)) score += 2;
    }
    if (q.includes(s.category)) score += 1;
    if (q.includes(s.id.replace(/-/g, ""))) score += 3;
    if (score > bestScore) { bestScore = score; bestMatch = s; }
  }

  return bestScore >= 2 ? bestMatch : null;
}

// ── 모든 시나리오 목록 ──
export function listScenarios(): Array<{ id: string; name: string; category: string; steps: number }> {
  return SCENARIOS.map(s => ({ id: s.id, name: s.name, category: s.category, steps: s.steps.length }));
}

// ── 시나리오 ID로 조회 ──
export function getScenario(id: string): Scenario | null {
  return SCENARIOS.find(s => s.id === id) || null;
}

// ── 포맷팅 ──
export function formatScenario(s: Scenario): string {
  const lines: string[] = [
    `📋 **${s.name}**`,
    `━━━━━━━━━━━━━━━━━━━━━━━━`,
    `📝 ${s.description}`,
    `⏱️ 예상 소요: ${s.estimatedDuration}`,
    ``,
  ];

  if (s.prerequisites.length > 0) {
    lines.push(`✅ 전제조건: ${s.prerequisites.join(", ")}`);
    lines.push(``);
  }

  for (const step of s.steps) {
    lines.push(`**${step.step}단계: ${step.title}**`);
    lines.push(`   ${step.description}`);
    if (step.legalBasis) lines.push(`   📖 근거: ${step.legalBasis}`);
    if (step.deadline) lines.push(`   ⏰ 기한: ${step.deadline}`);
    if (step.tip) lines.push(`   💡 팁: ${step.tip}`);
    if (step.warning) lines.push(`   ⚠️ 주의: ${step.warning}`);
    lines.push(``);
  }

  if (s.relatedScenarios.length > 0) {
    const related = s.relatedScenarios.map(id => {
      const rs = SCENARIOS.find(x => x.id === id);
      return rs ? rs.name : id;
    });
    lines.push(`🔗 관련 절차: ${related.join(", ")}`);
  }

  return lines.join("\n");
}
