// src/agents/coordinator.ts
// 🤖 멀티 에이전트 코디네이터
// 사용자 질문을 분석하여 적절한 전문 에이전트로 라우팅

let Anthropic: any;
try { Anthropic = require("@anthropic-ai/sdk").default; } catch { Anthropic = null; }
import { config } from "../utils/config";
import { logger } from "../utils/logger";

const MOD = "Agent";

// ── 에이전트 타입 ──
export type AgentType = "education" | "legal" | "document" | "media" | "general";

interface AgentConfig {
  name: string;
  emoji: string;
  description: string;
  systemPrompt: string;
  preferredTools: string[];
}

// ── 에이전트 정의 ──
export const AGENTS: Record<AgentType, AgentConfig> = {
  education: {
    name: "교육기획 에이전트",
    emoji: "🎓",
    description: "교육과정 기획, 일정 관리, 수강생 관리, 강의 자료 준비",
    systemPrompt: `당신은 국가기록원 기록관리교육센터의 **교육기획 전문 에이전트**입니다.

역할:
- 교육과정 기획 및 운영 지원
- 교육 일정 조회 및 관리
- 수강생 현황 파악
- 강의 자료 검색 및 정리
- 교육 통계 분석

응답 스타일:
- 교육 담당자 관점에서 실무적 답변
- 일정은 표 형태로 깔끔하게 정리
- 필요시 교육 관련 법규(공공기록물법 제7조 등) 참조`,
    preferredTools: [
      "calendar_list_events", "calendar_search",
      "notion_search", "notion_read_page", "notion_query_db",
      "drive_search", "youtube_search",
    ],
  },

  legal: {
    name: "법령해석 에이전트",
    emoji: "⚖️",
    description: "공공기록물법 해석, 법령 검색, 지침 안내, 규정 준수 확인",
    systemPrompt: `당신은 국가기록원 기록관리교육센터의 **법령해석 전문 에이전트**입니다.

역할:
- 공공기록물 관리에 관한 법률, 시행령, 시행규칙 해석
- 2025년 기록관리 지침 안내
- 법령 간 관계(법률↔시행령↔시행규칙↔지침) 설명
- 실무 적용 시나리오 답변
- 관련 조항 교차 참조

응답 스타일:
- 반드시 근거 조항(법 제OO조, 영 제OO조 등)을 명시
- 법률 용어를 쉽게 풀어서 설명
- 실무 적용 시 주의사항 함께 안내
- 개정 사항이 있으면 반드시 언급`,
    preferredTools: [
      "law_search", "law_get_article", "law_get_category",
      "chroma_search",
    ],
  },

  document: {
    name: "문서관리 에이전트",
    emoji: "📄",
    description: "사내 문서 검색, 메일 관리, 파일 관리, 회의록 정리",
    systemPrompt: `당신은 국가기록원 기록관리교육센터의 **문서관리 전문 에이전트**입니다.

역할:
- Notion, Google Drive 문서 검색 및 내용 요약
- Gmail 메일 검색 및 요약
- 회의록 찾기 및 정리
- 파일 위치 안내
- 문서 분류 및 정리 조언

응답 스타일:
- 검색 결과를 깔끔하게 목록화
- 문서 링크를 반드시 제공
- 핵심 내용 요약 함께 제공`,
    preferredTools: [
      "notion_search", "notion_read_page", "notion_query_db",
      "drive_search", "drive_read_doc",
      "gmail_search", "gmail_read_message",
      "chroma_search",
    ],
  },

  media: {
    name: "영상관리 에이전트",
    emoji: "🎬",
    description: "교육 영상 검색, 채널 분석, 댓글 조회, 영상 통계",
    systemPrompt: `당신은 국가기록원 기록관리교육센터의 **영상관리 전문 에이전트**입니다.

역할:
- 기록관리교육센터 YouTube 채널 관리 지원
- 교육 영상 검색 및 통계 분석
- 댓글 모니터링 및 요약
- 영상 성과 리포트
- 시청각기록물 관리 관련 법령 안내

응답 스타일:
- 영상 정보는 썸네일 링크와 함께 제공
- 통계는 숫자 중심으로 간결하게
- 채널 성장 추이 분석 시 비교 데이터 활용`,
    preferredTools: [
      "youtube_search", "youtube_channel_stats", "youtube_video_details",
      "law_search",
    ],
  },

  general: {
    name: "기록이",
    emoji: "🏛️",
    description: "일반 대화, 인사, 기타 질문",
    systemPrompt: `당신은 국가기록원 기록관리교육센터의 AI 비서 "기록이"입니다. 
친절하고 전문적으로 답변합니다.`,
    preferredTools: [],
  },
};

// ── 에이전트 라우팅 (규칙 기반 + 키워드 매칭) ──
export function routeToAgent(message: string): AgentType {
  const msg = message.toLowerCase();

  // 복합 키워드 (2어절 이상) → 우선 매칭
  const compoundRules: { pattern: RegExp; agent: AgentType }[] = [
    { pattern: /교육\s*영상|영상\s*검색|영상\s*통계/, agent: "media" },
    { pattern: /시청각\s*기록물/, agent: "media" },
    { pattern: /유튜브\s*채널|구독자\s*수/, agent: "media" },
    { pattern: /회의록\s*찾|문서\s*검색|파일\s*검색|메일\s*확인/, agent: "document" },
    { pattern: /드라이브.*검색|notion\s*문서/, agent: "document" },
  ];
  for (const rule of compoundRules) {
    if (rule.pattern.test(msg)) return rule.agent;
  }

  // 단일 키워드 스코어링 (매칭 수가 가장 많은 에이전트 선택)
  const keywordMap: Record<AgentType, string[]> = {
    legal: [
      "법", "법률", "시행령", "시행규칙", "지침", "조항", "제", "조",
      "이관", "폐기", "보존기간", "평가", "공개", "비공개", "비밀",
      "전문요원", "기록관리기준표", "데이터세트", "간행물",
      "진본성", "무결성", "등록", "편철",
    ],
    education: [
      "교육", "과정", "수강", "강의", "일정", "스케줄", "연수",
      "다음 주", "이번 주", "오늘", "내일", "회의", "커리큘럼",
    ],
    media: [
      "영상", "동영상", "유튜브", "youtube", "채널", "구독", "조회수",
      "댓글", "썸네일", "업로드", "시청각", "촬영",
    ],
    document: [
      "문서", "파일", "찾아", "검색", "메일", "이메일", "회의록",
      "드라이브", "노션", "notion", "drive", "gmail",
      "보고서", "기획서", "계획서",
    ],
    general: [],
  };

  // 에이전트별 가중 점수 계산
  const scores: Record<string, number> = {};
  for (const [agent, keywords] of Object.entries(keywordMap)) {
    let score = 0;
    for (const kw of keywords) {
      if (msg.includes(kw)) {
        // 긴 키워드일수록 더 specific → 가중치 부여
        score += kw.length >= 3 ? 3 : kw.length >= 2 ? 2 : 1;
      }
    }
    scores[agent] = score;
  }

  // 최고 점수 에이전트 선택 (동점이면 specific 순서: legal > media > document > education)
  const priority: AgentType[] = ["legal", "media", "document", "education"];
  let best: AgentType = "general";
  let bestScore = 0;
  for (const agent of priority) {
    if (scores[agent] > bestScore) {
      bestScore = scores[agent];
      best = agent;
    }
  }

  return best;
}

// ── 에이전트 시스템 프롬프트 생성 ──
export function getAgentSystemPrompt(agentType: AgentType): string {
  const agent = AGENTS[agentType];
  const today = new Date().toLocaleDateString("ko-KR");

  return `${agent.systemPrompt}

현재 에이전트: ${agent.emoji} ${agent.name}
오늘 날짜: ${today}

Discord/Slack에서 대화하므로 마크다운 형식을 활용합니다.
답변은 간결하되 핵심 정보를 놓치지 않게 작성합니다.`;
}

// ── 에이전트 정보 반환 ──
export function getAgentInfo(agentType: AgentType) {
  const agent = AGENTS[agentType];
  return {
    type: agentType,
    name: agent.name,
    emoji: agent.emoji,
    description: agent.description,
    toolCount: agent.preferredTools.length,
  };
}
