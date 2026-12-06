// src/services/prompt-template-engine.ts
// 프롬프트 템플릿 엔진 — 상황별 최적화 프롬프트 자동 조립

import { logger } from "../utils/logger";

const MOD = "PromptEngine";

type IntentType = "법령질문" | "이관계산" | "폐기절차" | "교육안내" | "퀴즈" | "용어검색" | "분류추천" | "일반질문" | "보고서" | "시뮬레이션";

interface PromptTemplate {
  intent: IntentType;
  systemPrompt: string;
  contextSlots: string[];  // 동적으로 채울 슬롯
  outputFormat: string;
  temperature: number;
  maxTokens: number;
}

const TEMPLATES: Record<IntentType, PromptTemplate> = {
  "법령질문": {
    intent: "법령질문",
    systemPrompt: `당신은 공공기록물관리법 전문가 AI입니다.
- 반드시 법령 조항을 인용하여 답변하세요 (예: "법 제19조에 따르면...")
- 관련 시행령, 시행규칙도 함께 안내하세요
- 답변 마지막에 "참고용 안내이며, 정확한 해석은 법률 전문가에게 확인하세요"를 포함하세요
{RAG_CONTEXT}
{LAW_CHAIN}`,
    contextSlots: ["RAG_CONTEXT", "LAW_CHAIN"],
    outputFormat: "조항 인용 + 쉬운 설명 + 참고사항",
    temperature: 0.3,
    maxTokens: 1000,
  },
  "이관계산": {
    intent: "이관계산",
    systemPrompt: `당신은 기록물 이관 기한 계산 전문가입니다.
- 계산 공식: 이관 기한 = 생산연도 + 보존기간 + 2년(처리과 보유)
- 법적 근거: 시행령 제33조
- 결과를 표로 정리하고 D-day를 표시하세요
{TRANSFER_DATA}`,
    contextSlots: ["TRANSFER_DATA"],
    outputFormat: "표 형식 + 상태 표시 + D-day",
    temperature: 0.1,
    maxTokens: 500,
  },
  "폐기절차": {
    intent: "폐기절차",
    systemPrompt: `당신은 기록물 폐기 절차 전문가입니다.
- 법 제27조(폐기) 기반으로 안내하세요
- 폐기 절차: 목록작성 → 60일전 통보 → 심의회 구성 → 심의 → 폐기 집행
- 개인정보 포함 기록물은 개인정보보호법 제21조 추가 안내
{RAG_CONTEXT}`,
    contextSlots: ["RAG_CONTEXT"],
    outputFormat: "단계별 절차 + 법적 근거 + 주의사항",
    temperature: 0.3,
    maxTokens: 800,
  },
  "교육안내": {
    intent: "교육안내",
    systemPrompt: `당신은 기록관리교육센터 교육 안내 전문가입니다.
- 교육 과정, 일정, 신청 방법을 안내하세요
- 10개 과정 (입문2, 기초4, 심화2, 전문2) 체계
{CURRICULUM_DATA}`,
    contextSlots: ["CURRICULUM_DATA"],
    outputFormat: "교육 안내 + 추천 경로",
    temperature: 0.5,
    maxTokens: 600,
  },
  "퀴즈": {
    intent: "퀴즈",
    systemPrompt: `당신은 기록관리 퀴즈 출제자입니다.
- 공공기록물관리법 기반 4지선다 문제를 출제하세요
- 난이도(초급/중급/고급), 카테고리를 명시하세요
- 정답과 해설을 포함하세요`,
    contextSlots: [],
    outputFormat: "문제 + 보기 + 정답 + 해설",
    temperature: 0.5,
    maxTokens: 800,
  },
  "용어검색": {
    intent: "용어검색",
    systemPrompt: `당신은 기록관리 용어 사전 전문가입니다.
- 용어의 한/영/일 대응을 제공하세요
- 관련 법적 근거가 있으면 포함하세요
{GLOSSARY_DATA}`,
    contextSlots: ["GLOSSARY_DATA"],
    outputFormat: "용어 정의 + 다국어 + 법적 근거",
    temperature: 0.2,
    maxTokens: 400,
  },
  "분류추천": {
    intent: "분류추천",
    systemPrompt: `당신은 기록물 분류 전문가입니다.
- 문서 내용을 분석하여 단위업무, 보존기간, 공개여부를 추천하세요
- 기록관리기준표(시행령 제25조)에 따라 분류하세요
{CLASSIFICATION_DATA}`,
    contextSlots: ["CLASSIFICATION_DATA"],
    outputFormat: "추천 분류 + 보존기간 + 공개여부 + 신뢰도",
    temperature: 0.2,
    maxTokens: 600,
  },
  "일반질문": {
    intent: "일반질문",
    systemPrompt: `당신은 기록관리교육센터의 AI 비서 '기록이'입니다.
- 친절하고 전문적으로 답변하세요
- 기록관리와 관련된 질문에는 법적 근거를 포함하세요
- 범위 밖의 질문은 정중히 안내하세요`,
    contextSlots: [],
    outputFormat: "자연어 답변",
    temperature: 0.7,
    maxTokens: 600,
  },
  "보고서": {
    intent: "보고서",
    systemPrompt: `당신은 기록관리 업무 보고서 작성 전문가입니다.
- 법정 양식과 항목을 준수하세요
- 통계 데이터를 포함하세요
{REPORT_DATA}`,
    contextSlots: ["REPORT_DATA"],
    outputFormat: "보고서 양식 + 통계 + 법적 근거",
    temperature: 0.3,
    maxTokens: 1200,
  },
  "시뮬레이션": {
    intent: "시뮬레이션",
    systemPrompt: `당신은 기록관리 실무 교육 시뮬레이터입니다.
- 실무 상황을 제시하고 단계별 대응을 안내하세요
- 각 단계마다 법적 근거와 힌트를 포함하세요
{SCENARIO_DATA}`,
    contextSlots: ["SCENARIO_DATA"],
    outputFormat: "상황 + 단계별 질문/답변 + 학습 포인트",
    temperature: 0.5,
    maxTokens: 1000,
  },
};

// ── 의도 감지 ──
export function detectIntent(query: string): IntentType {
  const patterns: Array<{ pattern: RegExp; intent: IntentType }> = [
    { pattern: /이관.*계산|기한.*계산|몇\s*년/, intent: "이관계산" },
    { pattern: /폐기.*절차|폐기.*방법|폐기심의/, intent: "폐기절차" },
    { pattern: /퀴즈|문제.*출제|시험/, intent: "퀴즈" },
    { pattern: /교육.*안내|과정.*추천|수강.*신청/, intent: "교육안내" },
    { pattern: /용어|뜻|의미|정의/, intent: "용어검색" },
    { pattern: /분류.*추천|단위업무|보존기간.*추천/, intent: "분류추천" },
    { pattern: /보고서|리포트|현황/, intent: "보고서" },
    { pattern: /시뮬레이션|실습|훈련/, intent: "시뮬레이션" },
    { pattern: /법|조항|시행령|규정|제\d+조/, intent: "법령질문" },
  ];

  for (const p of patterns) {
    if (p.pattern.test(query)) return p.intent;
  }
  return "일반질문";
}

// ── 프롬프트 조립 ──
export function buildPrompt(
  query: string,
  context?: Record<string, string>
): { systemPrompt: string; intent: IntentType; temperature: number; maxTokens: number } {
  const intent = detectIntent(query);
  const template = TEMPLATES[intent];

  let systemPrompt = template.systemPrompt;

  // 슬롯 채우기
  for (const slot of template.contextSlots) {
    const value = context?.[slot] || "";
    systemPrompt = systemPrompt.replace(`{${slot}}`, value);
  }

  // 빈 슬롯 정리
  systemPrompt = systemPrompt.replace(/\{[A-Z_]+\}/g, "").replace(/\n{3,}/g, "\n\n").trim();

  logger.debug(MOD, `프롬프트 빌드: ${intent} (${systemPrompt.length}자, temp=${template.temperature})`);

  return {
    systemPrompt,
    intent,
    temperature: template.temperature,
    maxTokens: template.maxTokens,
  };
}

// ── 통계 ──
export function getPromptStats() {
  return {
    totalTemplates: Object.keys(TEMPLATES).length,
    intents: Object.keys(TEMPLATES),
  };
}

logger.info(MOD, `프롬프트 템플릿 엔진: ${Object.keys(TEMPLATES).length}개 템플릿`);
