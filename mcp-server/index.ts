#!/usr/bin/env node
// mcp-server/index.ts
// 🏛️ 기록이 MCP 서버 v4.0 — 23개 도구
// 설치: claude mcp add 기록이 -- npx tsx mcp-server/index.ts

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import dotenv from "dotenv";
import * as path from "path";

dotenv.config({ path: path.join(process.cwd(), ".env") });

import { searchLaw, getArticle, getByCategory } from "../src/services/law-vector-db";
import * as chromaService from "../src/services/chroma-service";

const server = new Server(
  { name: "기록이-mcp", version: "4.0.0" },
  { capabilities: { tools: {} } }
);

// ═══ 23개 도구 정의 ═══
const TOOLS = [
  // 법령 DB (3)
  { name: "law_search", description: "공공기록물관리법 68조항 TF-IDF 벡터 자연어 검색", inputSchema: { type: "object" as const, properties: { query: { type: "string", description: "검색어" }, limit: { type: "number", description: "결과 수 (기본 5)" } }, required: ["query"] } },
  { name: "law_get_article", description: "특정 조항 직접 조회 (예: 제26조)", inputSchema: { type: "object" as const, properties: { article: { type: "string", description: "조항 번호" }, source: { type: "string", description: "법률/시행령/시행규칙/지침" } }, required: ["article"] } },
  { name: "law_get_category", description: "카테고리별 조회 (이관/폐기/생산/공개/비밀/전자기록/기록관/시청각)", inputSchema: { type: "object" as const, properties: { category: { type: "string", description: "카테고리명" } }, required: ["category"] } },
  // ChromaDB (2)
  { name: "chroma_search", description: "전체 문서 통합 벡터 검색", inputSchema: { type: "object" as const, properties: { query: { type: "string", description: "검색어" }, source: { type: "string", enum: ["all","notion","drive","law","guideline"], description: "검색 범위" }, limit: { type: "number", description: "결과 수" } }, required: ["query"] } },
  { name: "chroma_stats", description: "벡터 DB 상태 조회", inputSchema: { type: "object" as const, properties: {} } },
  // Notion (3)
  { name: "notion_search", description: "Notion 문서 검색", inputSchema: { type: "object" as const, properties: { query: { type: "string", description: "검색어" }, limit: { type: "number" } }, required: ["query"] } },
  { name: "notion_read_page", description: "Notion 페이지 읽기", inputSchema: { type: "object" as const, properties: { page_id: { type: "string", description: "페이지 ID" } }, required: ["page_id"] } },
  { name: "notion_query_db", description: "Notion DB 필터 조회", inputSchema: { type: "object" as const, properties: { database_id: { type: "string" }, filter_property: { type: "string" }, filter_value: { type: "string" }, limit: { type: "number" } }, required: ["database_id"] } },
  // Google Drive (2)
  { name: "drive_search", description: "Google Drive 파일 검색", inputSchema: { type: "object" as const, properties: { query: { type: "string" }, limit: { type: "number" } }, required: ["query"] } },
  { name: "drive_read_doc", description: "Drive 문서 읽기", inputSchema: { type: "object" as const, properties: { file_id: { type: "string" } }, required: ["file_id"] } },
  // Gmail (2)
  { name: "gmail_search", description: "Gmail 검색", inputSchema: { type: "object" as const, properties: { query: { type: "string" }, limit: { type: "number" } }, required: ["query"] } },
  { name: "gmail_read_message", description: "Gmail 본문 읽기", inputSchema: { type: "object" as const, properties: { message_id: { type: "string" } }, required: ["message_id"] } },
  // Calendar (2)
  { name: "calendar_list_events", description: "Google Calendar 일정 조회", inputSchema: { type: "object" as const, properties: { time_min: { type: "string" }, time_max: { type: "string" }, limit: { type: "number" } } } },
  { name: "calendar_search", description: "Calendar 일정 검색", inputSchema: { type: "object" as const, properties: { query: { type: "string" }, limit: { type: "number" } }, required: ["query"] } },
  // YouTube (3)
  { name: "youtube_search", description: "YouTube 영상 검색", inputSchema: { type: "object" as const, properties: { query: { type: "string" }, limit: { type: "number" } }, required: ["query"] } },
  { name: "youtube_channel_stats", description: "YouTube 채널 통계", inputSchema: { type: "object" as const, properties: {} } },
  { name: "youtube_video_details", description: "YouTube 영상 상세 정보", inputSchema: { type: "object" as const, properties: { video_id: { type: "string" } }, required: ["video_id"] } },
  // 유틸리티 (6)
  { name: "detect_language", description: "텍스트 언어 감지 (ko/en/ja/zh)", inputSchema: { type: "object" as const, properties: { text: { type: "string" } }, required: ["text"] } },
  { name: "translate_term", description: "기록관리 전문용어 번역", inputSchema: { type: "object" as const, properties: { term: { type: "string" }, target: { type: "string", enum: ["ko","en","ja","zh"] } }, required: ["term","target"] } },
  { name: "system_health", description: "시스템 전체 상태 조회", inputSchema: { type: "object" as const, properties: {} } },
  { name: "analytics_report", description: "사용 통계 리포트 생성", inputSchema: { type: "object" as const, properties: { days: { type: "number" } } } },
  { name: "knowledge_graph", description: "법령 지식 그래프 데이터", inputSchema: { type: "object" as const, properties: { type: { type: "string" } } } },
  { name: "benchmark", description: "시스템 성능 벤치마크", inputSchema: { type: "object" as const, properties: {} } },
  // v5.3 신규 도구
  { name: "transfer_calculate", description: "기록물 이관 기한 자동 계산 (생산연도+보존기간 → 이관시기/상태)", inputSchema: { type: "object" as const, properties: { year: { type: "number", description: "생산연도 (예: 2018)" }, period: { type: "string", description: "보존기간 (1년/3년/5년/10년/30년/준영구/영구)" } }, required: ["year", "period"] } },
  { name: "checklist_monthly", description: "기록관리 월별 업무 체크리스트 조회", inputSchema: { type: "object" as const, properties: { month: { type: "number", description: "월 (1~12, 미지정 시 이번달)" } } } },
  { name: "checklist_quarterly", description: "기록관리 분기별 업무 체크리스트 조회", inputSchema: { type: "object" as const, properties: { quarter: { type: "number", description: "분기 (1~4)" } } } },
  { name: "checklist_annual", description: "기록관리 연간 업무 달력 전체 조회", inputSchema: { type: "object" as const, properties: {} } },
  { name: "quiz_generate", description: "기록관리 법령 퀴즈 출제 (초급/중급/고급, 카테고리 선택)", inputSchema: { type: "object" as const, properties: { difficulty: { type: "string", enum: ["초급","중급","고급"], description: "난이도" }, category: { type: "string", description: "카테고리 (이관/보존기간/폐기/생산/공개/시스템/관련법령)" }, count: { type: "number", description: "문제 수 (기본 5)" } } } },
  { name: "quiz_grade", description: "퀴즈 답안 채점 (해설+법적근거 제공)", inputSchema: { type: "object" as const, properties: { questionId: { type: "string", description: "문제 ID" }, selected: { type: "number", description: "선택한 답 (0부터)" } }, required: ["questionId", "selected"] } },
  { name: "alert_check", description: "이관 기한 알림 체크 (D-30/D-7 자동 감지)", inputSchema: { type: "object" as const, properties: {} } },
  { name: "alert_history", description: "이관 알림 이력 조회", inputSchema: { type: "object" as const, properties: { limit: { type: "number", description: "조회 수 (기본 20)" } } } },
  { name: "monthly_report", description: "월간 업무 리포트 자동 생성", inputSchema: { type: "object" as const, properties: { year: { type: "number" }, month: { type: "number" } } } },
  { name: "glossary_search", description: "기록관리 전문용어 검색 (한/영/일 대응, 60+용어)", inputSchema: { type: "object" as const, properties: { query: { type: "string", description: "검색어 (한국어/영어/일본어)" } }, required: ["query"] } },
  { name: "curriculum_list", description: "기록관리 교육과정 목록 조회 (10개 과정, 4단계)", inputSchema: { type: "object" as const, properties: {} } },
  { name: "curriculum_recommend", description: "학습 경로 추천 (입문/기초/심화/전문)", inputSchema: { type: "object" as const, properties: { level: { type: "string", description: "입문/기초/심화/전문" } }, required: ["level"] } },
  { name: "classify_document", description: "기록물 자동 분류 추천 — 문서 내용 분석하여 단위업무/보존기간/공개여부 추천", inputSchema: { type: "object" as const, properties: { text: { type: "string", description: "문서 내용 텍스트" } }, required: ["text"] } },
  { name: "generate_metadata", description: "메타데이터 자동 생성 — 문서 내용에서 제목/키워드/카테고리/보존기간 추출", inputSchema: { type: "object" as const, properties: { text: { type: "string", description: "문서 내용" }, creator: { type: "string" } }, required: ["text"] } },
  { name: "mock_exam", description: "기록관리 자격시험 모의고사 생성 (50문제 5과목)", inputSchema: { type: "object" as const, properties: { subject: { type: "string", description: "과목명 (미지정시 종합)" }, count: { type: "number" } } } },
  { name: "glossary_extended", description: "확장 용어사전 검색 (200+용어, 약어/실무/최신 포함)", inputSchema: { type: "object" as const, properties: { query: { type: "string" } }, required: ["query"] } },
  { name: "institution_diagnose", description: "기관별 기록관리 현황 진단 (5개 영역 100점 만점)", inputSchema: { type: "object" as const, properties: { name: { type: "string" }, type: { type: "string" }, hasRecordsManager: { type: "boolean" }, hasRMS: { type: "boolean" }, transferBacklog: { type: "number" } }, required: ["name"] } },
  { name: "law_chain", description: "법령 해석 체인 — 관련 조항 연쇄 검색 + 교차참조 종합 해석", inputSchema: { type: "object" as const, properties: { query: { type: "string" } }, required: ["query"] } },
  { name: "quality_evaluate", description: "AI 응답 품질 자동 평가 (정확성/완전성/관련성/가독성)", inputSchema: { type: "object" as const, properties: { question: { type: "string" }, response: { type: "string" } }, required: ["question", "response"] } },
  { name: "transfer_list", description: "이관 목록 자동 생성", inputSchema: { type: "object" as const, properties: { records: { type: "string", description: "JSON array [{name,year,period,department}]" } }, required: ["records"] } },
  { name: "disposal_agenda", description: "폐기 심의 안건 자동 생성", inputSchema: { type: "object" as const, properties: { records: { type: "string", description: "JSON array [{name,period,expiredYear,hasPI,historical}]" } }, required: ["records"] } },
  { name: "disclosure_assess", description: "정보공개 청구 응답 지원 — 비공개 사유 자동 판단", inputSchema: { type: "object" as const, properties: { requestText: { type: "string" } }, required: ["requestText"] } },
  { name: "annual_report", description: "연간 기록관리 보고서 자동 생성", inputSchema: { type: "object" as const, properties: { year: { type: "number" }, totalRecords: { type: "number" }, newRecords: { type: "number" } } } },
  { name: "education_simulator", description: "실무 교육 시뮬레이션 (5개 시나리오, 대화형 훈련)", inputSchema: { type: "object" as const, properties: { level: { type: "string", description: "초급/중급/고급" } } } },
  { name: "rag_search", description: "RAG 시맨틱 검색 — 문서 임베딩 기반 관련 자료 검색", inputSchema: { type: "object" as const, properties: { query: { type: "string" }, topK: { type: "number" } }, required: ["query"] } },
  { name: "prompt_build", description: "프롬프트 자동 빌드 — 질문 의도 감지 + 최적화 프롬프트 생성", inputSchema: { type: "object" as const, properties: { query: { type: "string" } }, required: ["query"] } },
  { name: "standards_search", description: "국제 기록관리 표준 검색 (ISO/ICA/OAIS)", inputSchema: { type: "object" as const, properties: { query: { type: "string" } }, required: ["query"] } },
  { name: "certification_roadmap", description: "기록관리 자격증 로드맵 (자격요건/시험과목/학습계획)", inputSchema: { type: "object" as const, properties: { certId: { type: "string" } } } },
  { name: "institution_compare", description: "기관 간 벤치마킹 비교 (2개 기관 진단 결과 비교)", inputSchema: { type: "object" as const, properties: { nameA: { type: "string" }, nameB: { type: "string" } }, required: ["nameA","nameB"] } },
  { name: "performance_report", description: "성능 프로파일 리포트 (서비스별 응답시간/병목/권고)", inputSchema: { type: "object" as const, properties: { lastMinutes: { type: "number" } } } },
  { name: "faq_match", description: "FAQ 자동 매칭 — 50개 자주 묻는 질문 즉시 응답", inputSchema: { type: "object" as const, properties: { query: { type: "string" } }, required: ["query"] } },
  { name: "faq_list", description: "FAQ 목록 조회 (카테고리별)", inputSchema: { type: "object" as const, properties: { category: { type: "string" } } } },
  { name: "orchestrate", description: "멀티에이전트 오케스트레이터 — 복합 질문 분석 및 실행 계획", inputSchema: { type: "object" as const, properties: { query: { type: "string" } }, required: ["query"] } },
  { name: "calendar_month", description: "기록관리 월별 법정의무 일정 조회", inputSchema: { type: "object" as const, properties: { month: { type: "number" } }, required: ["month"] } },
  { name: "calendar_annual", description: "기록관리 연간 캘린더 전체 조회", inputSchema: { type: "object" as const, properties: {} } },
  { name: "flashcard", description: "기록관리 용어 플래시카드 (암기용 학습 카드)", inputSchema: { type: "object" as const, properties: { category: { type: "string" }, count: { type: "number" } } } },
  { name: "maturity_assess", description: "기관 기록관리 성숙도 평가 (5단계 모델)", inputSchema: { type: "object" as const, properties: { hasExpert: { type: "boolean" }, hasRMS: { type: "boolean" }, hasStandards: { type: "boolean" }, regularTransfer: { type: "boolean" } } } },
  { name: "law_extended_search", description: "확장 법령 검색 (200+ 조항, 8개 법률)", inputSchema: { type: "object" as const, properties: { query: { type: "string" } }, required: ["query"] } },
  { name: "workflow_get", description: "기록관리 워크플로우 조회 (이관/폐기/재분류)", inputSchema: { type: "object" as const, properties: { workflowId: { type: "string" } } } },
  { name: "audit_checklist", description: "감사 대비 자가진단 체크리스트 (45항목)", inputSchema: { type: "object" as const, properties: {} } },
  { name: "newsletter", description: "기록관리 뉴스레터 자동 생성", inputSchema: { type: "object" as const, properties: { period: { type: "string" } } } },
  { name: "context_route", description: "컨텍스트 라우터 — 의도 감지 + 후속질문 생성", inputSchema: { type: "object" as const, properties: { sessionId: { type: "string" }, query: { type: "string" } }, required: ["query"] } },
  { name: "context_status", description: "대화 컨텍스트 상태 조회", inputSchema: { type: "object" as const, properties: { sessionId: { type: "string" } }, required: ["sessionId"] } },
  { name: "knowledge_graph", description: "지식 그래프 탐색 (법령↔업무↔교육↔표준)", inputSchema: { type: "object" as const, properties: { nodeId: { type: "string" }, depth: { type: "number" } }, required: ["nodeId"] } },
  { name: "feedback_record", description: "사용자 피드백 기록", inputSchema: { type: "object" as const, properties: { query: { type: "string" }, intent: { type: "string" }, rating: { type: "number" } }, required: ["query","rating"] } },
  { name: "feedback_report", description: "피드백 분석 리포트", inputSchema: { type: "object" as const, properties: {} } },
  { name: "dashboard_kpi", description: "기록관리 대시보드 KPI (7개 지표)", inputSchema: { type: "object" as const, properties: { transferRate: { type: "number" }, disposalRate: { type: "number" } } } },
  { name: "complaint_template", description: "민원 응대 템플릿 조회/작성", inputSchema: { type: "object" as const, properties: { templateId: { type: "string" } } } },
  { name: "cooperation_doc", description: "기관간 협력 문서 생성 (이관협의/수집요청/교류협약)", inputSchema: { type: "object" as const, properties: { type: { type: "string" }, from: { type: "string" }, to: { type: "string" }, content: { type: "string" } } } },
  { name: "law_changes", description: "법령 변경 추적 — 최근 개정 이력 + 영향 분석", inputSchema: { type: "object" as const, properties: { months: { type: "number" }, changeId: { type: "string" } } } },
  { name: "chatbot_scenario", description: "챗봇 시나리오 조회 (50개 대화 시나리오)", inputSchema: { type: "object" as const, properties: { scenarioId: { type: "string" }, category: { type: "string" } } } },
  { name: "institution_config", description: "기관 맞춤형 설정 생성 (5개 기관유형)", inputSchema: { type: "object" as const, properties: { name: { type: "string" }, type: { type: "string" } }, required: ["name","type"] } },
  { name: "export_csv", description: "데이터 CSV 내보내기", inputSchema: { type: "object" as const, properties: { dataType: { type: "string" } } } },
  { name: "export_json", description: "데이터 JSON 내보내기", inputSchema: { type: "object" as const, properties: { dataType: { type: "string" } } } },
  { name: "export_report", description: "시스템 요약 리포트 내보내기", inputSchema: { type: "object" as const, properties: {} } },
  { name: "adaptive_level", description: "적응형 난이도 — 사용자 수준 감지 + 프로필 조회", inputSchema: { type: "object" as const, properties: { userId: { type: "string" }, query: { type: "string" } } } },
  { name: "crossref_search", description: "법령 크로스레퍼런스 (8개 법률 상호참조)", inputSchema: { type: "object" as const, properties: { keyword: { type: "string" } }, required: ["keyword"] } },
  { name: "cache_stats", description: "AI 응답 캐시 v2 통계", inputSchema: { type: "object" as const, properties: {} } },
  { name: "annual_roadmap", description: "연간 기록관리 로드맵 (12개월 계획)", inputSchema: { type: "object" as const, properties: { year: { type: "number" } } } },
  { name: "game_points", description: "게이미피케이션 — 점수 추가", inputSchema: { type: "object" as const, properties: { userId: { type: "string" }, points: { type: "number" }, correct: { type: "boolean" } }, required: ["userId","points"] } },
  { name: "leaderboard", description: "학습 리더보드 조회", inputSchema: { type: "object" as const, properties: {} } },
  { name: "auto_report", description: "보고서 자동 작성 (생산현황/이관결과/폐기결과)", inputSchema: { type: "object" as const, properties: { type: { type: "string" }, institution: { type: "string" }, year: { type: "number" } }, required: ["type"] } },
  { name: "query_parse", description: "자연어 질의 해석 — 복합 질문 분해 + 도구 자동 매핑", inputSchema: { type: "object" as const, properties: { query: { type: "string" } }, required: ["query"] } },
  { name: "simulation_v2", description: "대화형 인터랙티브 시뮬레이션 v2 (5시나리오)", inputSchema: { type: "object" as const, properties: { simId: { type: "string" }, step: { type: "number" }, choice: { type: "number" } } } },
  { name: "law_compare", description: "법령 개정 전/후 비교 분석 (diff)", inputSchema: { type: "object" as const, properties: { law: { type: "string" }, article: { type: "string" } }, required: ["law"] } },
  { name: "risk_assess", description: "기록관리 위험도 평가 (6개 카테고리)", inputSchema: { type: "object" as const, properties: { hasExpert: { type: "boolean" }, rmsActive: { type: "boolean" }, transferRate: { type: "number" } } } },
  { name: "certificate", description: "교육 이수 인증서 생성", inputSchema: { type: "object" as const, properties: { userName: { type: "string" }, courseName: { type: "string" }, score: { type: "number" } }, required: ["userName","courseName","score"] } },
  { name: "unified_search", description: "통합 검색 허브 (법령+용어+FAQ+시나리오+교육)", inputSchema: { type: "object" as const, properties: { query: { type: "string" } }, required: ["query"] } },
  { name: "conv_message", description: "멀티턴 대화 매니저 — 메시지 추가/조회", inputSchema: { type: "object" as const, properties: { sessionId: { type: "string" }, message: { type: "string" } } } },
  { name: "decision_tree", description: "의사결정 트리 (이관/폐기/공개 판정)", inputSchema: { type: "object" as const, properties: { treeId: { type: "string" }, nodeId: { type: "string" }, choice: { type: "number" } } } },
  { name: "learning_path", description: "학습 경로 최적화 — 약점 기반 맞춤 추천", inputSchema: { type: "object" as const, properties: { completed: { type: "string" }, weakTopics: { type: "string" } } } },
  { name: "statistics", description: "기록관리 통계 분석", inputSchema: { type: "object" as const, properties: {} } },
  { name: "alert_dday", description: "법정 의무 D-day 알림 스케줄러", inputSchema: { type: "object" as const, properties: { today: { type: "string" } } } },
  { name: "template_market", description: "공문/보고서/안내문 템플릿 마켓 (6종)", inputSchema: { type: "object" as const, properties: { templateId: { type: "string" } } } },
  { name: "template_fill", description: "템플릿 변수 채워서 문서 생성", inputSchema: { type: "object" as const, properties: { templateId: { type: "string" } }, required: ["templateId"] } },
  { name: "quiz_extended", description: "확장 퀴즈 (110+문제, 8개 카테고리)", inputSchema: { type: "object" as const, properties: { category: { type: "string" }, count: { type: "number" } } } },
  { name: "multilingual_terms", description: "다국어 용어 번역 (한/영/일)", inputSchema: { type: "object" as const, properties: { lang: { type: "string" } } } },
  { name: "api_docs", description: "MCP API 문서 자동 생성", inputSchema: { type: "object" as const, properties: {} } },
  { name: "dependency_map", description: "서비스 의존성 맵", inputSchema: { type: "object" as const, properties: {} } },
];

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

// ═══ 도구 실행 ═══
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args = {} } = request.params;
  try {
    switch (name) {
      case "law_search": return ok(searchLaw(args.query as string, (args.limit as number) || 5));
      case "law_get_article": {
        const a = getArticle(args.article as string, args.source as string);
        return a ? ok(a) : ok({ error: `"${args.article}" 조항을 찾을 수 없습니다.` });
      }
      case "law_get_category": return ok(getByCategory(args.category as string));
      case "chroma_search": return ok(chromaService.search(args.query as string, { source: (args.source as any) || "all", limit: (args.limit as number) || 5 }));
      case "chroma_stats": return ok(chromaService.getStats());

      case "notion_search": { const s = await si("../src/services/notion-service"); return ok(await s.searchPages(args.query as string, (args.limit as number) || 10)); }
      case "notion_read_page": { const s = await si("../src/services/notion-service"); return ok(await s.readPage(args.page_id as string)); }
      case "notion_query_db": { const s = await si("../src/services/notion-service"); return ok(await s.queryDatabase(args.database_id as string, args.filter_property as string, args.filter_value as string, (args.limit as number) || 20)); }

      case "drive_search": { const g = await si("../src/services/google-service"); return ok(await g.driveSearch(args.query as string, (args.limit as number) || 10)); }
      case "drive_read_doc": { const g = await si("../src/services/google-service"); return ok(await g.driveReadDoc(args.file_id as string)); }
      case "gmail_search": { const g = await si("../src/services/google-service"); return ok(await g.gmailSearch(args.query as string, (args.limit as number) || 10)); }
      case "gmail_read_message": { const g = await si("../src/services/google-service"); return ok(await g.gmailReadMessage(args.message_id as string)); }

      case "calendar_list_events": { const g = await si("../src/services/google-service"); return ok(await g.calendarListEvents((args.time_min as string) || new Date().toISOString(), (args.time_max as string) || new Date(Date.now()+604800000).toISOString(), (args.limit as number) || 20)); }
      case "calendar_search": { const g = await si("../src/services/google-service"); return ok(await g.calendarSearch(args.query as string, (args.limit as number) || 10)); }

      case "youtube_search": { const y = await si("../src/services/youtube-service"); return ok(await y.search(args.query as string, (args.limit as number) || 5)); }
      case "youtube_channel_stats": { const y = await si("../src/services/youtube-service"); return ok(await y.channelStats()); }
      case "youtube_video_details": { const y = await si("../src/services/youtube-service"); return ok(await y.videoDetails(args.video_id as string)); }

      case "detect_language": { const i = await import("../src/services/i18n-service"); const l = i.detectLanguage(args.text as string); return ok({ language: l, name: i.getLanguageName(l) }); }
      case "translate_term": { const i = await import("../src/services/i18n-service"); return ok({ original: args.term, translated: i.translateTerm(args.term as string, args.target as any), target: args.target }); }
      case "system_health": { const m = await import("../src/services/monitoring-service"); return ok(await m.getHealthStatus()); }
      case "analytics_report": { const a = await import("../src/services/analytics-service"); a.initAnalytics(); return ok(a.generateReport((args.days as number) || 7)); }
      case "knowledge_graph": { const k = await import("../src/services/knowledge-graph"); k.initKnowledgeGraph(); return ok(k.getVisualizationData(args.type ? { type: args.type as string } : undefined)); }
      case "benchmark": { const p = await import("../src/services/performance-service"); return ok(await p.runFullBenchmark()); }

      // v5.3 신규 핸들러
      case "transfer_calculate": { const tc = await import("../src/services/transfer-calculator"); const r = tc.calculateTransfer(args.year as number, args.period as any); return ok({ ...r, formatted: tc.formatTransferResult(r) }); }
      case "checklist_monthly": { const cl = await import("../src/services/checklist-service"); return ok({ content: cl.getMonthlyChecklist(args.month as number) }); }
      case "checklist_quarterly": { const cl = await import("../src/services/checklist-service"); return ok({ content: cl.getQuarterlyChecklist(args.quarter as number) }); }
      case "checklist_annual": { const cl = await import("../src/services/checklist-service"); return ok({ content: cl.getAnnualCalendar() }); }
      case "quiz_generate": { const qz = await import("../src/services/quiz-engine-v2"); const qs = qz.generateQuiz({ difficulty: args.difficulty as any, category: args.category as any, count: args.count as number }); return ok({ count: qs.length, questions: qs.map((q: any, i: number) => ({ ...q, formatted: qz.formatQuizQuestion(q, i) })) }); }
      case "quiz_grade": { const qz = await import("../src/services/quiz-engine-v2"); return ok(qz.gradeAnswer(args.questionId as string, args.selected as number)); }
      case "alert_check": { const ae = await import("../src/services/alert-engine"); return ok({ alerts: ae.checkDeadlines(), formatted: ae.formatAlertsForDiscord(ae.checkDeadlines()) }); }
      case "alert_history": { const ae = await import("../src/services/alert-engine"); return ok(ae.getAlertHistory(args.limit as number || 20)); }
      case "monthly_report": { const mr = await import("../src/services/monthly-report"); return ok({ content: mr.generateMonthlyReport(args.year as number, args.month as number) }); }
      case "glossary_search": { const gl = await import("../src/services/glossary-service"); const results = gl.searchGlossary(args.query as string); return ok({ content: results.length > 0 ? results.map(t => gl.formatTerm(t)).join("\n\n") : `"${args.query}" 관련 용어를 찾을 수 없습니다.` }); }
      case "curriculum_list": { const cu = await import("../src/services/curriculum-service"); return ok({ content: cu.listCourses() }); }
      case "curriculum_recommend": { const cu = await import("../src/services/curriculum-service"); return ok({ content: cu.recommendPath(args.level as string) }); }
      case "classify_document": { const cl = await import("../src/services/classification-engine"); const r = cl.classifyDocument(args.text as string); return ok({ content: cl.formatClassification(r) }); }
      case "generate_metadata": { const mg = await import("../src/services/metadata-generator"); const m = mg.generateMetadata(args.text as string, { creator: args.creator as string }); return ok({ content: mg.formatMetadata(m) }); }
      case "mock_exam": { const me = await import("../src/services/mock-exam"); const exam = me.generateMockExam({ subject: args.subject as string, count: args.count as number }); let t = `📝 ${exam.title} (${exam.questions.length}문제, ${exam.timeLimit}분)\n\n`; for (let i=0;i<exam.questions.length;i++){const q=exam.questions[i];t+=`${i+1}. [${q.subject}] ${q.question}\n`;for(let j=0;j<q.options.length;j++)t+=`  ${j+1}) ${q.options[j]}\n`;t+="\n";}return ok({ content: t }); }
      case "glossary_extended": { const ge = await import("../src/services/glossary-extended"); const r = ge.searchExtendedGlossary(args.query as string); return ok({ content: r.length > 0 ? r.map(t => ge.formatExtendedTerm(t)).join("\n\n") : `"${args.query}" 관련 확장 용어를 찾을 수 없습니다.` }); }
      case "institution_diagnose": { const ia = await import("../src/services/institution-analyzer"); const d = ia.diagnoseInstitution({ name: args.name as string, type: (args.type as any) || "공공기관", size: "중규모", annualRecords: 1000, hasRecordsManager: !!args.hasRecordsManager, hasRMS: !!args.hasRMS, hasArchivesRoom: true, transferBacklog: (args.transferBacklog as number) || 0, disposalCompleted: true, reclassificationDone: true, productionReportDone: true, educationHours: 8 }); return ok({ content: ia.formatDiagnosis(d) }); }
      case "law_chain": { const lc = await import("../src/services/law-interpretation-chain"); const r = lc.interpretLaw(args.query as string); return ok({ content: lc.formatInterpretation(r) }); }
      case "quality_evaluate": { const qe = await import("../src/services/quality-evaluator"); const r = qe.evaluateResponse(args.question as string, args.response as string); return ok({ content: qe.formatEvalResult(r) }); }
      case "transfer_list": { const ra = await import("../src/services/records-automation"); try { const recs = JSON.parse(args.records as string); const r = ra.generateTransferList(recs); return ok({ content: r.summary }); } catch { return ok({ content: "JSON 파싱 오류. [{name,year,period,department}] 형식으로 입력하세요." }); } }
      case "disposal_agenda": { const ra = await import("../src/services/records-automation"); try { const recs = JSON.parse(args.records as string); const r = ra.generateDisposalAgenda(recs); return ok({ content: r.agenda }); } catch { return ok({ content: "JSON 파싱 오류." }); } }
      case "disclosure_assess": { const ra = await import("../src/services/records-automation"); const r = ra.assessDisclosure(args.requestText as string); return ok({ content: `📋 판정: ${r.decision}\n사유: ${r.reason}\n근거: ${r.legalBasis}\n\n${r.responseTemplate}` }); }
      case "annual_report": { const ra = await import("../src/services/records-automation"); return ok({ content: ra.generateAnnualReport({ year: (args.year as number)||2024, totalRecords: (args.totalRecords as number)||10000, newRecords: (args.newRecords as number)||1500, transferredRecords: 200, disposedRecords: 150, pendingTransfer: 10, reclassifiedRecords: 50, educationHours: 16, disclosureRequests: 30 }) }); }
      case "education_simulator": { const es = await import("../src/services/education-simulator"); if (args.level) { const s = es.startSimulation(undefined, args.level as string); return ok({ content: s ? es.formatScenario(s) : "해당 레벨의 시나리오가 없습니다." }); } return ok({ content: es.listScenarios() }); }
      case "rag_search": { const rp = await import("../src/services/rag-pipeline"); return ok({ content: rp.buildRAGContext(args.query as string, (args.topK as number) || 3) || "관련 문서를 찾을 수 없습니다." }); }
      case "prompt_build": { const pe = await import("../src/services/prompt-template-engine"); const r = pe.buildPrompt(args.query as string); return ok({ content: `의도: ${r.intent}\n온도: ${r.temperature}\n최대토큰: ${r.maxTokens}\n\n${r.systemPrompt}` }); }
      case "standards_search": { const is2 = await import("../src/services/international-standards"); const r = is2.searchStandard(args.query as string); return ok({ content: r.length > 0 ? r.map(s => is2.formatStandard(s)).join("\n\n") : is2.listStandards() }); }
      case "certification_roadmap": { const cr = await import("../src/services/certification-roadmap"); return ok({ content: cr.getCertificationRoadmap(args.certId as string) }); }
      case "institution_compare": { const cr = await import("../src/services/certification-roadmap"); return ok({ content: cr.compareInstitutions({ name: args.nameA as string, type: "공공기관", size: "중규모", annualRecords: 1000, hasRecordsManager: true, hasRMS: true, hasArchivesRoom: true, transferBacklog: 0, disposalCompleted: true, reclassificationDone: true, productionReportDone: true, educationHours: 8 },{ name: args.nameB as string, type: "공공기관", size: "소규모", annualRecords: 500, hasRecordsManager: false, hasRMS: false, hasArchivesRoom: true, transferBacklog: 10, disposalCompleted: true, reclassificationDone: false, productionReportDone: true, educationHours: 4 }) }); }
      case "performance_report": { const pp = await import("../src/services/performance-profiler"); const r = pp.generateReport((args.lastMinutes as number) || 60); return ok({ content: pp.formatReport(r) }); }
      case "faq_match": { const fq = await import("../src/services/faq-templates"); const m = fq.matchFAQ(args.query as string); return ok({ content: m ? fq.formatFAQ(m) : `FAQ에서 "${(args.query as string).slice(0,30)}"에 대한 답변을 찾을 수 없습니다.` }); }
      case "faq_list": { const fq = await import("../src/services/faq-templates"); return ok({ content: fq.listFAQs(args.category as string) }); }
      case "orchestrate": { const orch = await import("../src/services/multi-agent-orchestrator"); const plan = orch.createPlan(args.query as string); return ok({ content: orch.formatPlan(plan) }); }
      case "calendar_month": { const cal = await import("../src/services/records-calendar"); return ok({ content: cal.getMonthlyCalendar(args.month as number) }); }
      case "calendar_annual": { const cal = await import("../src/services/records-calendar"); return ok({ content: cal.getAnnualCalendar() }); }
      case "flashcard": { const fc = await import("../src/services/flashcard-service"); const cards = fc.getFlashcards({ category: args.category as string, count: (args.count as number) || 5 }); return ok({ content: cards.map(c => fc.formatFlashcard(c, true)).join("\n\n━━━\n\n") }); }
      case "maturity_assess": { const mm = await import("../src/services/maturity-model"); const r = mm.assessMaturity({ hasExpert: !!args.hasExpert, hasRMS: !!args.hasRMS, hasStandards: !!args.hasStandards, regularTransfer: !!args.regularTransfer, regularDisposal: true, regularEducation: true, reclassification: true, kpiMeasurement: false, longTermPreservation: false, aiIntegration: false }); return ok({ content: mm.formatMaturity(r) }); }
      case "law_extended_search": { const le = await import("../src/services/law-db-extended"); const r = le.searchExtendedLaw(args.query as string); return ok({ content: r.length > 0 ? r.map(a => le.formatLawArticle(a)).join("\n\n") : `"${args.query}" 관련 조항을 찾을 수 없습니다. (확장 DB ${le.getExtendedLawStats().total}조항)` }); }
      case "workflow_get": { const wf = await import("../src/services/workflow-engine"); if (args.workflowId) { const w = wf.getWorkflow(args.workflowId as string); return ok({ content: w ? wf.formatWorkflow(w) : "워크플로우를 찾을 수 없습니다." }); } return ok({ content: wf.listWorkflows() }); }
      case "audit_checklist": { const wf = await import("../src/services/workflow-engine"); return ok({ content: wf.getAuditChecklistItems() }); }
      case "newsletter": { const wf = await import("../src/services/workflow-engine"); return ok({ content: wf.generateNewsletter({ period: (args.period as string) || "2025년 2월", highlights: ["v10.0 GENESIS 기록이 AI 비서 출시"], lawChanges: [], upcomingDeadlines: ["3월 31일: 생산현황 통보"], tips: ["기록관리기준표 정비는 연초에"] }) }); }
      case "context_route": { const cr = await import("../src/services/context-router"); const r = cr.processUserTurn((args.sessionId as string) || "default", args.query as string); return ok({ content: `의도: ${r.intent} | 맥락: ${r.contextSummary}\n\n💡 후속질문:\n${r.followUps.map(f=>"  • "+f).join("\n")}` }); }
      case "context_status": { const cr = await import("../src/services/context-router"); return ok({ content: cr.formatContextStatus(args.sessionId as string) }); }
      case "knowledge_graph": { const kg = await import("../src/services/knowledge-graph"); return ok({ content: kg.formatGraph(args.nodeId as string, (args.depth as number) || 1) }); }
      case "feedback_record": { const kg = await import("../src/services/knowledge-graph"); kg.recordFeedback({ query: args.query as string, intent: (args.intent as string) || "일반", rating: args.rating as number, timestamp: Date.now() }); return ok({ content: `✅ 피드백 기록 완료 (★${args.rating})` }); }
      case "feedback_report": { const kg = await import("../src/services/knowledge-graph"); return ok({ content: kg.formatFeedbackReport() }); }
      case "dashboard_kpi": { const db = await import("../src/services/dashboard-kpi"); return ok({ content: db.generateDashboard({ transferRate: (args.transferRate as number)||85, disposalRate: (args.disposalRate as number)||70, reclassRate: 80, productionReport: true, expertAssigned: true, trainingHours: 8, rmsUptime: 99.5 }) }); }
      case "complaint_template": { const db = await import("../src/services/dashboard-kpi"); if (args.templateId) return ok({ content: db.fillComplaintTemplate(args.templateId as string, {}) }); return ok({ content: db.listComplaintTemplates() }); }
      case "cooperation_doc": { const db = await import("../src/services/dashboard-kpi"); return ok({ content: db.generateCooperationDoc({ type: (args.type as any) || "이관협의서", fromInstitution: (args.from as string) || "A기관", toInstitution: (args.to as string) || "B기관", content: (args.content as string) || "기록물 이관", date: new Date().toISOString().slice(0,10) }) }); }
      case "law_changes": { const lt = await import("../src/services/law-change-tracker"); if (args.changeId) return ok({ content: lt.analyzeImpact(args.changeId as string) }); return ok({ content: lt.formatChangeTimeline() }); }
      case "chatbot_scenario": { const cs = await import("../src/services/chatbot-scenarios"); if (args.scenarioId) { const sc = cs.getScenario(args.scenarioId as string); return ok({ content: sc ? cs.formatScenario(sc) : "시나리오 없음" }); } if (args.category) { const list = cs.getScenariosByCategory(args.category as string); return ok({ content: list.map(s => cs.formatScenario(s)).join("\n━━━\n") }); } return ok({ content: cs.listScenarios() }); }
      case "institution_config": { const ic = await import("../src/services/institution-config"); const cfg = ic.createInstitutionConfig({ name: args.name as string, type: (args.type as any), hasExpert: true, rmsType: "온나라", annualProduction: 10000, staffCount: 5 }); return ok({ content: ic.formatInstitutionConfig(cfg) }); }
      case "export_csv": { const ic = await import("../src/services/institution-config"); return ok({ content: ic.exportToCSV([{id:"1",name:"이관",status:"완료"},{id:"2",name:"폐기",status:"진행중"}], ["id","name","status"]) }); }
      case "export_json": { const ic = await import("../src/services/institution-config"); return ok({ content: ic.exportToJSON({ system: "기록이 v11.0", tools: 82 }) }); }
      case "export_report": { const ic = await import("../src/services/institution-config"); return ok({ content: ic.exportSummaryReport() }); }
      case "adaptive_level": { const ad = await import("../src/services/adaptive-difficulty"); if (args.query) { const level = ad.detectUserLevel(args.query as string, args.userId as string); const cfg = ad.getAdaptiveConfig(level); return ok({ content: `수준: ${level}\n깊이: ${cfg.depth} | 용어: ${cfg.vocabularyLevel} | 예시: ${cfg.includeExamples}` }); } return ok({ content: ad.formatUserProfile(args.userId as string || "default") }); }
      case "crossref_search": { const cr = await import("../src/services/law-crossref"); return ok({ content: cr.formatCrossRefs(args.keyword as string) }); }
      case "cache_stats": { const cr = await import("../src/services/law-crossref"); return ok({ content: JSON.stringify(cr.getCacheStats(), null, 2) }); }
      case "annual_roadmap": { const cr = await import("../src/services/law-crossref"); return ok({ content: cr.formatRoadmap((args.year as number) || 2025) }); }
      case "game_points": { const cr = await import("../src/services/law-crossref"); const gs = cr.addGamePoints(args.userId as string, args.points as number, args.correct !== false); return ok({ content: `🎮 ${gs.rank} | ${gs.totalPoints}점 | 연속: ${gs.streak} | 뱃지: ${gs.badges.join(" ") || "없음"}` }); }
      case "leaderboard": { const cr = await import("../src/services/law-crossref"); return ok({ content: cr.formatLeaderboard() }); }
      case "auto_report": { const cr = await import("../src/services/law-crossref"); return ok({ content: cr.generateReport((args.type as any) || "생산현황", { year: args.year || 2024, institution: args.institution || "(기관명)", total: 15000, electronic: 14000, paper: 1000 }) }); }
      case "query_parse": { const qp = await import("../src/services/query-parser"); const pq = qp.parseQuery(args.query as string); return ok({ content: qp.formatParsedQuery(pq) }); }
      case "simulation_v2": { const sv = await import("../src/services/simulation-v2"); if (args.simId && args.step !== undefined && args.choice !== undefined) return ok({ content: sv.runSimStep(args.simId as string, args.step as number, args.choice as number) }); if (args.simId) { const sim = sv.getSimulation(args.simId as string); if (!sim) return ok({ content:"시뮬레이션 없음" }); const s = sim.steps[0]; let t = `🎮 **${sim.title}** (${sim.difficulty})\n\n📍 ${s.situation}\n`; s.options.forEach((o,i) => { t += `  ${i+1}) ${o.label}\n`; }); return ok({ content: t }); } return ok({ content: sv.listSimulations() }); }
      case "law_compare": { const sv = await import("../src/services/simulation-v2"); if (args.article) return ok({ content: sv.compareLawVersions(args.law as string, args.article as string) }); return ok({ content: sv.listComparisons() }); }
      case "risk_assess": { const sv = await import("../src/services/simulation-v2"); return ok({ content: sv.formatRiskReport({ hasExpert: args.hasExpert !== false, rmsActive: args.rmsActive !== false, transferRate: (args.transferRate as number) || 80, backupExists: true }) }); }
      case "certificate": { const sv = await import("../src/services/simulation-v2"); const cert = sv.generateCertificate(args.userName as string, args.courseName as string, args.score as number); return ok({ content: sv.formatCertificate(cert) }); }
      case "unified_search": { const sv = await import("../src/services/simulation-v2"); return ok({ content: sv.formatSearchResults(args.query as string) }); }
      case "conv_message": { const cm = await import("../src/services/conversation-manager"); if (args.message) { cm.addMessage(args.sessionId as string || "default", "user", args.message as string); return ok({ content: cm.formatConversation(args.sessionId as string || "default") }); } return ok({ content: cm.formatConversation(args.sessionId as string || "default") }); }
      case "decision_tree": { const cm = await import("../src/services/conversation-manager"); if (args.treeId && args.nodeId !== undefined && args.choice !== undefined) return ok({ content: cm.traverseDecision(args.treeId as string, args.nodeId as string, args.choice as number) }); return ok({ content: cm.listDecisionTrees() }); }
      case "learning_path": { const cm = await import("../src/services/conversation-manager"); const completed = args.completed ? (args.completed as string).split(",") : []; const weak = args.weakTopics ? (args.weakTopics as string).split(",") : []; return ok({ content: cm.recommendLearningPath(completed, weak) }); }
      case "statistics": { const cm = await import("../src/services/conversation-manager"); return ok({ content: cm.generateStatistics([{name:"A청",production:20000,transfer:18000},{name:"B부",production:15000,transfer:12000},{name:"C원",production:8000,transfer:7500}]) }); }
      case "alert_dday": { const cm = await import("../src/services/conversation-manager"); return ok({ content: cm.formatAlerts(args.today as string) }); }
      case "template_market": { const cm = await import("../src/services/conversation-manager"); return ok({ content: cm.listTemplates() }); }
      case "template_fill": { const cm = await import("../src/services/conversation-manager"); return ok({ content: cm.fillTemplate(args.templateId as string, {}) }); }
      case "quiz_extended": { const qe = await import("../src/services/quiz-bank-extended"); const qs = qe.getExtendedQuizzes({ category: args.category as string, count: (args.count as number) || 5 }); return ok({ content: qs.map((q,i) => `**${i+1}. ${q.question}**\n${q.options.map((o,j)=>`  ${j+1}) ${o}`).join("\n")}`).join("\n\n") }); }
      case "multilingual_terms": { const ml = await import("../src/services/multilingual-engine"); return ok({ content: ml.listTerms((args.lang as "ko"|"en"|"ja") || "ko") }); }
      case "api_docs": { const ad = await import("../src/services/api-docs-generator"); return ok({ content: ad.generateAPIDocs().slice(0, 5000) + "\n\n... (총 " + ad.getAPIDocStats().totalTools + "개 도구)" }); }
      case "dependency_map": { const ad = await import("../src/services/api-docs-generator"); return ok({ content: ad.generateDependencyMap() }); }

      default: return ok({ error: `알 수 없는 도구: ${name}` });
    }
  } catch (e: any) {
    return { content: [{ type: "text" as const, text: `오류: ${e.message}` }] };
  }
});

function ok(data: any) { return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] }; }
async function si(p: string) { try { return await import(p); } catch (e: any) { throw new Error(`서비스 미설정: .env 확인 필요 (${e.message})`); } }

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`🏛️ 기록이 MCP 서버 v4.0 (${TOOLS.length}개 도구)`);
}
main().catch(console.error);
