// src/services/multi-agent-orchestrator.ts
// 멀티에이전트 오케스트레이터 — 복합 질문 분해 → 다중 에이전트 협업 → 통합 응답

import { logger } from "../utils/logger";

const MOD = "Orchestrator";

type AgentType = "education" | "legal" | "document" | "media" | "general";

interface SubTask {
  id: string;
  agent: AgentType;
  query: string;
  priority: number;
  dependencies: string[];
}

interface OrchestrationPlan {
  originalQuery: string;
  isComplex: boolean;
  subtasks: SubTask[];
  executionOrder: string[][];  // 병렬 실행 그룹
  estimatedAgents: number;
}

interface AgentResult {
  taskId: string;
  agent: AgentType;
  response: string;
  confidence: number;
  tokensUsed: number;
  durationMs: number;
}

interface OrchestratedResponse {
  plan: OrchestrationPlan;
  results: AgentResult[];
  mergedResponse: string;
  totalTokens: number;
  totalDuration: number;
}

// ── 복합 질문 감지 패턴 ──
const COMPLEXITY_PATTERNS = [
  { pattern: /그리고|또한|동시에|함께|더불어/, weight: 2 },
  { pattern: /비교|차이|vs|대비/, weight: 3 },
  { pattern: /먼저.*그다음|1단계.*2단계|절차.*다음/, weight: 2 },
  { pattern: /법.*교육|이관.*폐기|교육.*퀴즈/, weight: 2 },
  { pattern: /전체.*요약|종합.*분석|전반적/, weight: 3 },
];

// ── 에이전트 키워드 매핑 ──
const AGENT_KEYWORDS: Record<AgentType, RegExp> = {
  education: /교육|과정|수강|퀴즈|시험|모의고사|커리큘럼|학습|연수|수료/,
  legal: /법|조항|시행령|규정|제\d+조|법률|규칙|정보공개|비공개|판례/,
  document: /이관|폐기|보존기간|체크리스트|분류|메타데이터|기록물|편철|목록|보고서|알림/,
  media: /YouTube|유튜브|영상|사진|Notion|Google|검색|링크/,
  general: /안녕|도움|소개|기능|사용법|감사/,
};

// ── 복합성 분석 ──
export function analyzeComplexity(query: string): { isComplex: boolean; score: number; agents: AgentType[] } {
  let score = 0;
  for (const p of COMPLEXITY_PATTERNS) {
    if (p.pattern.test(query)) score += p.weight;
  }

  // 관련 에이전트 감지
  const agents: AgentType[] = [];
  for (const [agent, pattern] of Object.entries(AGENT_KEYWORDS) as [AgentType, RegExp][]) {
    if (pattern.test(query)) agents.push(agent);
  }

  // 2개 이상 에이전트 또는 복합 패턴 → 복합 질문
  const isComplex = agents.length >= 2 || score >= 3;

  return { isComplex, score, agents: agents.length > 0 ? agents : ["general"] };
}

// ── 실행 계획 수립 ──
export function createPlan(query: string): OrchestrationPlan {
  const { isComplex, agents } = analyzeComplexity(query);

  if (!isComplex) {
    // 단순 질문 → 단일 에이전트
    return {
      originalQuery: query,
      isComplex: false,
      subtasks: [{
        id: "T1", agent: agents[0], query, priority: 1, dependencies: [],
      }],
      executionOrder: [["T1"]],
      estimatedAgents: 1,
    };
  }

  // 복합 질문 → 서브태스크 분해
  const subtasks: SubTask[] = [];
  const taskIds: string[] = [];

  for (let i = 0; i < agents.length; i++) {
    const taskId = `T${i + 1}`;
    taskIds.push(taskId);

    // 에이전트별 서브 질문 생성
    const subQuery = extractSubQuery(query, agents[i]);
    subtasks.push({
      id: taskId,
      agent: agents[i],
      query: subQuery,
      priority: i + 1,
      dependencies: [], // 기본적으로 병렬 실행
    });
  }

  // 비교 질문인 경우 마지막에 통합 태스크 추가
  if (/비교|차이|종합/.test(query)) {
    const mergeId = `T${agents.length + 1}`;
    subtasks.push({
      id: mergeId, agent: "general",
      query: `위 결과들을 종합하여 비교 분석해주세요: ${query}`,
      priority: agents.length + 1,
      dependencies: taskIds,
    });
    return {
      originalQuery: query, isComplex: true, subtasks,
      executionOrder: [taskIds, [mergeId]],
      estimatedAgents: agents.length + 1,
    };
  }

  return {
    originalQuery: query, isComplex: true, subtasks,
    executionOrder: [taskIds],
    estimatedAgents: agents.length,
  };
}

// ── 서브 질문 추출 ──
function extractSubQuery(query: string, agent: AgentType): string {
  const focusMap: Record<AgentType, string> = {
    education: "교육 관련 부분에 대해 답변해주세요",
    legal: "법령/규정 관련 부분에 대해 답변해주세요",
    document: "기록물 관리/업무 관련 부분에 대해 답변해주세요",
    media: "미디어/외부 자료 관련 부분에 대해 답변해주세요",
    general: "일반적인 안내를 해주세요",
  };
  return `${query}\n\n[초점: ${focusMap[agent]}]`;
}

// ── 결과 병합 ──
export function mergeResults(plan: OrchestrationPlan, results: AgentResult[]): OrchestratedResponse {
  const totalTokens = results.reduce((s, r) => s + r.tokensUsed, 0);
  const totalDuration = results.reduce((s, r) => s + r.durationMs, 0);

  let merged = "";
  if (plan.subtasks.length === 1) {
    merged = results[0]?.response || "응답을 생성할 수 없습니다.";
  } else {
    merged = `📋 **종합 답변** (${results.length}개 에이전트 협업)\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
    const agentIcons: Record<AgentType, string> = {
      education: "🎓", legal: "⚖️", document: "📋", media: "🎥", general: "💬"
    };

    for (const result of results) {
      merged += `${agentIcons[result.agent]} **${agentLabel(result.agent)}**\n`;
      merged += `${result.response}\n\n`;
    }

    merged += `━━━━━━━━━━━━━━━━━━━━━━━━\n`;
    merged += `💡 ${results.length}개 에이전트 | ${totalTokens} 토큰 | ${totalDuration}ms`;
  }

  return { plan, results, mergedResponse: merged, totalTokens, totalDuration };
}

function agentLabel(agent: AgentType): string {
  const labels: Record<AgentType, string> = {
    education: "교육 에이전트", legal: "법령 에이전트",
    document: "문서 에이전트", media: "미디어 에이전트", general: "일반 에이전트",
  };
  return labels[agent];
}

// ── 포맷팅 ──
export function formatPlan(plan: OrchestrationPlan): string {
  let text = `🎯 **실행 계획** (${plan.isComplex ? "복합" : "단순"})\n`;
  text += `질문: ${plan.originalQuery.slice(0, 80)}...\n`;
  text += `에이전트: ${plan.estimatedAgents}개\n\n`;

  for (const group of plan.executionOrder) {
    const tasks = group.map(id => plan.subtasks.find(t => t.id === id)!);
    const isParallel = tasks.length > 1;
    text += `${isParallel ? "⚡ 병렬" : "➡️ 순차"}: `;
    text += tasks.map(t => `[${t.id}] ${agentLabel(t.agent)}`).join(" + ");
    text += "\n";
  }

  return text;
}

export function getOrchestratorStats() {
  return { agentTypes: 5, complexityPatterns: COMPLEXITY_PATTERNS.length };
}

logger.info(MOD, "멀티에이전트 오케스트레이터 초기화");
