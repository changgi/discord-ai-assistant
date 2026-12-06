// src/services/api-docs-generator.ts
// MCP API 문서 자동 생성 + 서비스 의존성 맵

import { logger } from "../utils/logger";
import * as fs from "fs";

const MOD = "APIDocs";

interface ToolDoc {
  name: string;
  description: string;
  parameters: Record<string, { type: string; required?: boolean; description?: string }>;
  returns: string;
  example?: string;
  category: string;
}

// MCP 도구 카탈로그 (전체)
const TOOL_CATALOG: ToolDoc[] = [
  // 법령 (8)
  { name:"law_search", description:"법령 TF-IDF 검색 (79조항)", parameters:{query:{type:"string",required:true,description:"검색어"}}, returns:"관련 법조항 목록", category:"법령" },
  { name:"law_article", description:"특정 법조항 조회", parameters:{source:{type:"string",required:true},article:{type:"string",required:true}}, returns:"해당 조항 전문", category:"법령" },
  { name:"law_chain", description:"법령 해석 체인 (주제별 연관 조항)", parameters:{topic:{type:"string",required:true}}, returns:"직접근거→위임→참조 체인", category:"법령" },
  { name:"law_extended_search", description:"확장 법령 검색 (200+ 조항)", parameters:{query:{type:"string",required:true}}, returns:"8개 법률 검색 결과", category:"법령" },
  { name:"law_changelog", description:"법령 변경 이력 조회", parameters:{}, returns:"최근 변경사항", category:"법령" },
  { name:"disclosure_assess", description:"정보공개 청구 응답 지원", parameters:{content:{type:"string",required:true}}, returns:"공개/비공개/부분공개 판정", category:"법령" },
  { name:"faq_match", description:"FAQ 자동 매칭 (즉시 응답)", parameters:{query:{type:"string",required:true}}, returns:"매칭된 FAQ 답변", category:"법령" },
  { name:"faq_list", description:"FAQ 목록 조회", parameters:{category:{type:"string"}}, returns:"카테고리별 FAQ 목록", category:"법령" },
  // 교육 (10)
  { name:"quiz", description:"퀴즈 출제 (64문제)", parameters:{difficulty:{type:"string"},category:{type:"string"},count:{type:"number"}}, returns:"퀴즈 문제+선택지", category:"교육" },
  { name:"quiz_check", description:"퀴즈 채점", parameters:{questionId:{type:"string",required:true},answer:{type:"number",required:true}}, returns:"정답여부+해설", category:"교육" },
  { name:"mock_exam", description:"모의고사 (5과목 30+문제)", parameters:{subject:{type:"string"}}, returns:"시험 문제+채점", category:"교육" },
  { name:"education_simulator", description:"교육 시뮬레이터 (5개 시나리오)", parameters:{scenarioId:{type:"string"}}, returns:"대화형 시나리오", category:"교육" },
  { name:"curriculum", description:"교육과정 안내 (10과목)", parameters:{courseId:{type:"string"}}, returns:"과정 상세 정보", category:"교육" },
  { name:"flashcard", description:"플래시카드 (20장)", parameters:{category:{type:"string"},count:{type:"number"}}, returns:"암기용 카드", category:"교육" },
  { name:"certification_roadmap", description:"자격증 로드맵 (2개)", parameters:{certId:{type:"string"}}, returns:"학습계획+합격팁", category:"교육" },
  { name:"learning_progress", description:"학습 진도 추적", parameters:{userId:{type:"string"}}, returns:"진도+뱃지+약점", category:"교육" },
  { name:"quiz_extended", description:"확장 퀴즈 (110+ 추가)", parameters:{category:{type:"string"},count:{type:"number"}}, returns:"확장 문제 풀", category:"교육" },
  { name:"multilingual_terms", description:"다국어 용어 번역 (한/영/일)", parameters:{lang:{type:"string"}}, returns:"번역 목록", category:"교육" },
  // 문서·업무 (10)
  { name:"transfer_list", description:"이관 목록 자동 생성", parameters:{records:{type:"array",required:true}}, returns:"이관 목록+D-day", category:"업무" },
  { name:"disposal_agenda", description:"폐기 심의 안건 생성", parameters:{records:{type:"array",required:true}}, returns:"심의 안건", category:"업무" },
  { name:"annual_report", description:"연간 기록관리 보고서", parameters:{year:{type:"number"}}, returns:"6개 섹션 보고서", category:"업무" },
  { name:"classify_document", description:"기록물 분류 자동 추천 (24단위업무)", parameters:{content:{type:"string",required:true}}, returns:"분류 추천 Top 3", category:"업무" },
  { name:"generate_metadata", description:"메타데이터 자동 생성", parameters:{content:{type:"string",required:true}}, returns:"NAK 표준 메타데이터", category:"업무" },
  { name:"workflow_get", description:"워크플로우 조회 (이관/폐기/재분류)", parameters:{workflowId:{type:"string"}}, returns:"단계별 프로세스", category:"업무" },
  { name:"audit_checklist", description:"감사 자가진단 (45항목)", parameters:{}, returns:"체크리스트", category:"업무" },
  { name:"newsletter", description:"뉴스레터 자동 생성", parameters:{period:{type:"string"}}, returns:"주간/월간 뉴스레터", category:"업무" },
  { name:"calendar_month", description:"월별 법정의무 일정", parameters:{month:{type:"number",required:true}}, returns:"해당 월 일정", category:"업무" },
  { name:"calendar_annual", description:"연간 캘린더 전체", parameters:{}, returns:"12개월 일정", category:"업무" },
  // 분석·진단 (8)
  { name:"institution_diagnose", description:"기관 현황 진단 (5영역 100점)", parameters:{}, returns:"진단 결과+등급", category:"분석" },
  { name:"institution_compare", description:"기관 벤치마킹 비교", parameters:{}, returns:"2개 기관 비교", category:"분석" },
  { name:"maturity_assess", description:"성숙도 평가 (5단계)", parameters:{}, returns:"레벨+로드맵", category:"분석" },
  { name:"quality_evaluate", description:"응답 품질 평가 (4차원)", parameters:{question:{type:"string",required:true},response:{type:"string",required:true}}, returns:"100점 평가", category:"분석" },
  { name:"performance_report", description:"성능 프로파일 리포트", parameters:{lastMinutes:{type:"number"}}, returns:"병목+권고", category:"분석" },
  { name:"orchestrate", description:"멀티에이전트 오케스트레이터", parameters:{query:{type:"string",required:true}}, returns:"실행 계획", category:"분석" },
  // 지식·검색 (6)
  { name:"glossary", description:"용어사전 (60+ 기본)", parameters:{term:{type:"string",required:true}}, returns:"용어 정의", category:"지식" },
  { name:"glossary_extended", description:"확장 용어사전 (200+)", parameters:{term:{type:"string",required:true}}, returns:"상세 정의+한/영/일", category:"지식" },
  { name:"standards_search", description:"국제 표준 가이드 (8개)", parameters:{query:{type:"string"}}, returns:"표준 정보", category:"지식" },
  { name:"rag_search", description:"RAG 파이프라인 검색", parameters:{query:{type:"string",required:true}}, returns:"관련 문맥", category:"지식" },
  { name:"prompt_build", description:"프롬프트 템플릿 빌드", parameters:{query:{type:"string",required:true}}, returns:"최적 프롬프트", category:"지식" },
  // 리포트·알림 (4)
  { name:"daily_report", description:"일일 리포트", parameters:{}, returns:"오늘의 요약", category:"리포트" },
  { name:"weekly_report", description:"주간 리포트", parameters:{}, returns:"주간 요약+추천", category:"리포트" },
  { name:"benchmark", description:"벤치마크 v2", parameters:{}, returns:"성능 측정 결과", category:"리포트" },
];

export function generateAPIDocs(): string {
  let doc = `# 🔧 기록이 AI 비서 — MCP API 문서\n\n`;
  doc += `> 총 **${TOOL_CATALOG.length}개** 도구 | 생성: ${new Date().toISOString().slice(0, 10)}\n\n`;
  doc += `---\n\n`;

  const categories = [...new Set(TOOL_CATALOG.map(t => t.category))];
  for (const cat of categories) {
    const tools = TOOL_CATALOG.filter(t => t.category === cat);
    doc += `## 📂 ${cat} (${tools.length}개)\n\n`;
    for (const tool of tools) {
      doc += `### \`${tool.name}\`\n`;
      doc += `${tool.description}\n\n`;
      doc += `**Parameters:**\n`;
      const params = Object.entries(tool.parameters);
      if (params.length === 0) doc += `  없음\n`;
      for (const [name, info] of params) {
        const req = info.required ? " *(필수)*" : "";
        doc += `  - \`${name}\`: ${info.type}${req}${info.description ? ` — ${info.description}` : ""}\n`;
      }
      doc += `\n**Returns:** ${tool.returns}\n\n---\n\n`;
    }
  }

  return doc;
}

// ── 서비스 의존성 맵 ──
export function generateDependencyMap(): string {
  let map = `# 🗺️ 서비스 의존성 맵\n\n`;
  map += `\`\`\`\n`;
  map += `┌─────────────────────────────────────────────────────────┐\n`;
  map += `│                  MCP Server (index.ts)                  │\n`;
  map += `│           61+ 도구 → 핸들러 라우팅                      │\n`;
  map += `├─────────────────────────────────────────────────────────┤\n`;
  map += `│                                                         │\n`;
  map += `│  ┌── 코어 ──────────────────────────────────────┐      │\n`;
  map += `│  │ orchestrator → [education, legal, document,   │      │\n`;
  map += `│  │                  media, general] 에이전트     │      │\n`;
  map += `│  │ rag-pipeline → law-db (TF-IDF 인덱싱)        │      │\n`;
  map += `│  │ prompt-engine → rag-pipeline (컨텍스트 삽입)   │      │\n`;
  map += `│  │ faq-templates → (독립, Level 0 즉시 응답)     │      │\n`;
  map += `│  └──────────────────────────────────────────────┘      │\n`;
  map += `│                                                         │\n`;
  map += `│  ┌── 법령 ──────────────────────────────────────┐      │\n`;
  map += `│  │ law-db (79조항) ← law-search (TF-IDF)        │      │\n`;
  map += `│  │ law-db-extended (121조항) ← law-extended      │      │\n`;
  map += `│  │ law-interpretation-chain → law-db             │      │\n`;
  map += `│  │ law-changelog (독립)                          │      │\n`;
  map += `│  └──────────────────────────────────────────────┘      │\n`;
  map += `│                                                         │\n`;
  map += `│  ┌── 교육 ──────────────────────────────────────┐      │\n`;
  map += `│  │ quiz-engine (64문제) ← quiz-bank              │      │\n`;
  map += `│  │ quiz-bank-extended (110문제, 독립)             │      │\n`;
  map += `│  │ mock-exam → quiz-bank                         │      │\n`;
  map += `│  │ education-simulator (독립 시나리오)             │      │\n`;
  map += `│  │ flashcard-service (독립)                       │      │\n`;
  map += `│  │ learning-tracker → quiz-engine                 │      │\n`;
  map += `│  │ curriculum (독립 데이터)                        │      │\n`;
  map += `│  │ multilingual-engine (독립)                      │      │\n`;
  map += `│  └──────────────────────────────────────────────┘      │\n`;
  map += `│                                                         │\n`;
  map += `│  ┌── 업무 ──────────────────────────────────────┐      │\n`;
  map += `│  │ records-automation (이관/폐기/공개/보고서)      │      │\n`;
  map += `│  │ classification-engine → unit-tasks (24)        │      │\n`;
  map += `│  │ metadata-generator (독립)                      │      │\n`;
  map += `│  │ workflow-engine (3 워크플로우+45 감사항목)       │      │\n`;
  map += `│  │ records-calendar (17건 법정의무)                │      │\n`;
  map += `│  └──────────────────────────────────────────────┘      │\n`;
  map += `│                                                         │\n`;
  map += `│  ┌── 분석 ──────────────────────────────────────┐      │\n`;
  map += `│  │ institution-analyzer (5영역 100점)             │      │\n`;
  map += `│  │ maturity-model (5단계)                         │      │\n`;
  map += `│  │ quality-evaluator (4차원)                      │      │\n`;
  map += `│  │ performance-profiler (독립)                    │      │\n`;
  map += `│  └──────────────────────────────────────────────┘      │\n`;
  map += `│                                                         │\n`;
  map += `│  ┌── 공통 ──────────────────────────────────────┐      │\n`;
  map += `│  │ logger → (전체)                               │      │\n`;
  map += `│  │ security (AES-256, RBAC) → (전체)             │      │\n`;
  map += `│  │ token-optimizer (Level 0/1/2) → (AI 호출)     │      │\n`;
  map += `│  │ smart-cache (자카드 유사도) → (AI 호출)        │      │\n`;
  map += `│  └──────────────────────────────────────────────┘      │\n`;
  map += `└─────────────────────────────────────────────────────────┘\n`;
  map += `\`\`\`\n`;
  return map;
}

export function getAPIDocStats() {
  return { totalTools: TOOL_CATALOG.length, categories: [...new Set(TOOL_CATALOG.map(t => t.category))] };
}

logger.info(MOD, `API 문서: ${TOOL_CATALOG.length}개 도구 카탈로그`);
