// src/services/context-router.ts
// 컨텍스트 어웨어 라우터 — 대화 맥락 추적·후속질문 생성·의도 전환 감지

import { logger } from "../utils/logger";

const MOD = "CtxRouter";

type Intent = "법령" | "이관" | "폐기" | "교육" | "퀴즈" | "용어" | "공개" | "분류" | "진단" | "일반";

interface ConversationTurn {
  role: "user" | "assistant";
  message: string;
  intent: Intent;
  timestamp: number;
  entities: string[];
}

interface ConversationContext {
  sessionId: string;
  turns: ConversationTurn[];
  currentIntent: Intent;
  intentHistory: Intent[];
  entities: Map<string, string>; // key→value 추출된 엔티티
  followUpSuggestions: string[];
  intentSwitchCount: number;
}

// ── 의도 감지 패턴 ──
const INTENT_PATTERNS: { intent: Intent; patterns: RegExp[]; priority: number }[] = [
  { intent: "법령", patterns: [/법\s*제?\d+조/, /시행령/, /시행규칙/, /법률/, /법적\s*근거/], priority: 10 },
  { intent: "이관", patterns: [/이관/, /이관\s*기한/, /이관\s*절차/, /이관\s*목록/], priority: 9 },
  { intent: "폐기", patterns: [/폐기/, /폐기\s*심의/, /폐기\s*절차/, /보존기간\s*만료/], priority: 9 },
  { intent: "교육", patterns: [/교육/, /과정/, /커리큘럼/, /수강/, /연수/], priority: 8 },
  { intent: "퀴즈", patterns: [/퀴즈/, /문제/, /모의고사/, /시험/, /정답/], priority: 8 },
  { intent: "용어", patterns: [/용어/, /뜻/, /의미/, /정의/, /약어/], priority: 7 },
  { intent: "공개", patterns: [/비공개/, /정보공개/, /재분류/, /공개\s*여부/], priority: 8 },
  { intent: "분류", patterns: [/분류/, /단위업무/, /기준표/, /편철/], priority: 7 },
  { intent: "진단", patterns: [/진단/, /성숙도/, /감사/, /점검/, /체크리스트/], priority: 7 },
  { intent: "일반", patterns: [/안녕/, /도움/, /기능/, /소개/], priority: 1 },
];

// ── 엔티티 추출 패턴 ──
const ENTITY_PATTERNS: { name: string; pattern: RegExp }[] = [
  { name: "법조항", pattern: /(?:법|시행령|시행규칙)\s*제(\d+)조/ },
  { name: "보존기간", pattern: /(1년|3년|5년|10년|30년|준영구|영구)/ },
  { name: "기관유형", pattern: /(중앙행정기관|지방자치단체|공공기관|교육기관|대학)/ },
  { name: "연도", pattern: /(20\d{2})년/ },
  { name: "비공개사유", pattern: /제9조\s*제1항\s*제?(\d)호/ },
];

// ── 후속질문 생성 규칙 ──
const FOLLOWUP_MAP: Record<Intent, string[]> = {
  "법령": ["관련 시행령 조항도 확인하시겠어요?", "법령 해석 체인으로 연관 조항을 추적할까요?", "이 조항과 관련된 실무 사례를 알려드릴까요?"],
  "이관": ["이관 목록을 자동 생성해드릴까요?", "이관 기한 계산이 필요하신가요?", "이관 워크플로우를 단계별로 안내할까요?"],
  "폐기": ["폐기 심의 안건을 생성해드릴까요?", "개인정보 포함 기록물 처리 방법도 알려드릴까요?", "폐기 워크플로우를 확인하시겠어요?"],
  "교육": ["퀴즈로 학습 내용을 확인해볼까요?", "추천 교육 과정을 안내해드릴까요?", "자격증 로드맵도 확인하시겠어요?"],
  "퀴즈": ["더 어려운 난이도로 도전해볼까요?", "오답 해설을 더 자세히 볼까요?", "모의고사를 풀어보시겠어요?"],
  "용어": ["플래시카드로 암기 학습을 해볼까요?", "관련 국제 표준도 확인하시겠어요?", "영어/일본어 대응 용어도 알려드릴까요?"],
  "공개": ["비공개 재분류 절차를 안내할까요?", "정보공개 청구 응답을 작성해드릴까요?", "비공개 사유 8가지를 정리해드릴까요?"],
  "분류": ["자동 분류 추천을 실행할까요?", "메타데이터 자동 생성도 해드릴까요?", "기록관리기준표 정비 방법을 안내할까요?"],
  "진단": ["성숙도 평가를 실행해볼까요?", "감사 대비 체크리스트를 확인하시겠어요?", "기관 벤치마킹 비교를 해드릴까요?"],
  "일반": ["어떤 도움이 필요하신가요?", "기록관리 FAQ를 확인하시겠어요?", "기능 목록을 보여드릴까요?"],
};

// ── 세션 관리 ──
const sessions = new Map<string, ConversationContext>();

export function getOrCreateSession(sessionId: string): ConversationContext {
  if (!sessions.has(sessionId)) {
    sessions.set(sessionId, {
      sessionId,
      turns: [],
      currentIntent: "일반",
      intentHistory: [],
      entities: new Map(),
      followUpSuggestions: [],
      intentSwitchCount: 0,
    });
  }
  return sessions.get(sessionId)!;
}

// ── 의도 감지 ──
export function detectIntent(query: string): Intent {
  let best: Intent = "일반";
  let bestPriority = 0;

  for (const { intent, patterns, priority } of INTENT_PATTERNS) {
    for (const p of patterns) {
      if (p.test(query) && priority > bestPriority) {
        best = intent;
        bestPriority = priority;
      }
    }
  }
  return best;
}

// ── 엔티티 추출 ──
export function extractEntities(query: string): Map<string, string> {
  const entities = new Map<string, string>();
  for (const { name, pattern } of ENTITY_PATTERNS) {
    const match = query.match(pattern);
    if (match) entities.set(name, match[1] || match[0]);
  }
  return entities;
}

// ── 대화 턴 처리 ──
export function processUserTurn(sessionId: string, message: string): {
  intent: Intent;
  isIntentSwitch: boolean;
  entities: Map<string, string>;
  followUps: string[];
  contextSummary: string;
} {
  const ctx = getOrCreateSession(sessionId);
  const intent = detectIntent(message);
  const entities = extractEntities(message);
  const isIntentSwitch = ctx.currentIntent !== "일반" && ctx.currentIntent !== intent && ctx.turns.length > 0;

  // 턴 기록
  ctx.turns.push({ role: "user", message, intent, timestamp: Date.now(), entities: [...entities.keys()] });

  // 엔티티 병합
  for (const [k, v] of entities) ctx.entities.set(k, v);

  // 의도 전환
  if (isIntentSwitch) ctx.intentSwitchCount++;
  ctx.intentHistory.push(intent);
  ctx.currentIntent = intent;

  // 후속질문 생성
  const followUps = FOLLOWUP_MAP[intent] || [];
  ctx.followUpSuggestions = followUps;

  // 맥락 요약
  const recentEntities = [...ctx.entities.entries()].map(([k, v]) => `${k}=${v}`).join(", ");
  const contextSummary = ctx.turns.length <= 1
    ? `새 대화 시작 (의도: ${intent})`
    : `${ctx.turns.length}번째 턴 | 의도: ${intent}${isIntentSwitch ? " (전환!)" : ""} | 엔티티: ${recentEntities || "없음"}`;

  return { intent, isIntentSwitch, entities, followUps, contextSummary };
}

// ── 포맷팅 ──
export function formatContextStatus(sessionId: string): string {
  const ctx = getOrCreateSession(sessionId);
  let text = `🧭 **대화 컨텍스트**\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  text += `세션: ${sessionId.slice(0, 8)}...\n`;
  text += `턴 수: ${ctx.turns.length}\n`;
  text += `현재 의도: **${ctx.currentIntent}**\n`;
  text += `의도 전환: ${ctx.intentSwitchCount}회\n`;

  if (ctx.entities.size > 0) {
    text += `\n📋 **추출된 엔티티**\n`;
    for (const [k, v] of ctx.entities) text += `  • ${k}: ${v}\n`;
  }

  if (ctx.followUpSuggestions.length > 0) {
    text += `\n💡 **추천 후속질문**\n`;
    for (const f of ctx.followUpSuggestions) text += `  • ${f}\n`;
  }

  return text;
}

export function getRouterStats() {
  return {
    activeSessions: sessions.size,
    intentTypes: INTENT_PATTERNS.length,
    entityPatterns: ENTITY_PATTERNS.length,
    followUpRules: Object.keys(FOLLOWUP_MAP).length,
  };
}

logger.info(MOD, `컨텍스트 라우터: ${INTENT_PATTERNS.length}의도, ${ENTITY_PATTERNS.length}엔티티`);
