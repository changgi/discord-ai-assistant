// src/services/command-reference.ts
// 전체 플랫폼 명령어 레퍼런스 시스템

export interface Command {
  name: string;
  description: string;
  usage: string;
  examples: string[];
  platform: string[];
}

const COMMANDS: Command[] = [
  // Discord 슬래시 명령어
  { name: "/법령", description: "법령 조항 검색", usage: "/법령 질문:이관 기한", examples: ["이관 기한", "보존기간 종류", "폐기 절차"], platform: ["discord"] },
  { name: "/퀴즈", description: "기록관리 퀴즈 출제", usage: "/퀴즈 [난이도] [분야]", examples: ["/퀴즈", "/퀴즈 중급 이관"], platform: ["discord"] },
  { name: "/일정", description: "교육 일정 조회", usage: "/일정 [기간]", examples: ["/일정 이번주", "/일정 3월"], platform: ["discord"] },
  { name: "/검색", description: "통합 검색 (문서/법령/FAQ)", usage: "/검색 키워드", examples: ["/검색 기록관리기준표"], platform: ["discord"] },
  { name: "/교육", description: "교육 과정 정보", usage: "/교육 [과정명]", examples: ["/교육 실무과정"], platform: ["discord"] },
  { name: "/도움말", description: "전체 명령어 목록", usage: "/도움말", examples: ["/도움말"], platform: ["discord"] },
  { name: "/리포트", description: "통계 리포트 생성", usage: "/리포트 [유형]", examples: ["/리포트 주간", "/리포트 비용"], platform: ["discord"] },
  { name: "/체크리스트", description: "월별 업무 체크리스트", usage: "/체크리스트 [월]", examples: ["/체크리스트", "/체크리스트 3"], platform: ["discord"] },

  // 자연어 명령 (모든 플랫폼)
  { name: "이관 기한 계산", description: "생산연도+보존기간으로 이관 시기 자동 계산", usage: "YYYY년 N년 보존 이관", examples: ["2018년 5년 보존 이관 계산", "2015년 10년 보존 기록물 이관 기한"], platform: ["discord","kakao","mcp","web"] },
  { name: "체크리스트", description: "월별/분기별 업무 체크리스트 생성", usage: "이번 달 할 일 / 체크리스트", examples: ["이번 달 할 일", "3분기 체크리스트"], platform: ["discord","kakao","mcp","web"] },
  { name: "워크플로우 가이드", description: "이관/폐기/분류/공개 단계별 실무 가이드", usage: "이관 절차 알려줘", examples: ["이관 절차 가이드", "폐기 방법 알려줘", "편철 어떻게 해?"], platform: ["discord","kakao","mcp","web"] },
  { name: "컴플라이언스 점검", description: "법령 준수 자동 점검 리포트", usage: "법령 준수 점검", examples: ["컴플라이언스 점검", "법령 위반 확인"], platform: ["discord","kakao","mcp","web"] },
  { name: "학습 경로", description: "수준별 맞춤 학습 경로 추천", usage: "학습 경로 추천", examples: ["입문 학습 경로", "전문가 커리큘럼"], platform: ["discord","kakao","mcp","web"] },

  // MCP 전용 도구
  { name: "law_search", description: "법령 키워드 검색", usage: "query: 검색어", examples: ["law_search('이관 기한')"], platform: ["mcp"] },
  { name: "law_get_article", description: "특정 조항 조회", usage: "article: 제N조", examples: ["law_get_article('제26조')"], platform: ["mcp"] },
  { name: "law_get_category", description: "카테고리별 조항 목록", usage: "category: 카테고리명", examples: ["law_get_category('이관')"], platform: ["mcp"] },
  { name: "law_compare", description: "두 조항 비교 분석", usage: "article1, article2", examples: ["law_compare('제26조','제27조')"], platform: ["mcp"] },
  { name: "law_quiz", description: "퀴즈 생성", usage: "count: N", examples: ["law_quiz(5)"], platform: ["mcp"] },
  { name: "checklist_monthly", description: "월별 체크리스트", usage: "month: N", examples: ["checklist_monthly(3)"], platform: ["mcp"] },
  { name: "transfer_calculate", description: "이관 기한 계산", usage: "year, period", examples: ["transfer_calculate(2018, '5년')"], platform: ["mcp"] },
  { name: "compliance_check", description: "컴플라이언스 점검", usage: "(자동)", examples: ["compliance_check()"], platform: ["mcp"] },

  // 대시보드 API
  { name: "GET /api/cost", description: "API 비용 통계", usage: "GET /api/cost", examples: ["curl localhost:3000/api/cost"], platform: ["web"] },
  { name: "GET /api/scenario", description: "워크플로우 가이드", usage: "?id=transfer", examples: ["?id=disposal"], platform: ["web"] },
  { name: "GET /api/compliance", description: "컴플라이언스 리포트", usage: "GET /api/compliance", examples: ["curl localhost:3000/api/compliance"], platform: ["web"] },
  { name: "GET /api/learning", description: "학습 경로", usage: "?level=입문", examples: ["?level=실무"], platform: ["web"] },
  { name: "GET /api/commands", description: "명령어 레퍼런스", usage: "?platform=discord", examples: ["?platform=all"], platform: ["web"] },
];

export function getCommandReference(platform: string = "all") {
  const filtered = platform === "all"
    ? COMMANDS
    : COMMANDS.filter(c => c.platform.includes(platform));

  const grouped: Record<string, Command[]> = {};
  for (const cmd of filtered) {
    const key = cmd.platform.join(",");
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(cmd);
  }

  return {
    total: filtered.length,
    platform,
    commands: filtered,
    grouped,
  };
}

export function formatCommandReference(platform: string = "all"): string {
  const ref = getCommandReference(platform);
  let result = `📖 명령어 레퍼런스 (${ref.total}개)\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

  const platNames: Record<string,string> = { discord: "💬 Discord", kakao: "💛 카카오톡", mcp: "🔧 MCP (Claude Desktop)", web: "🌐 웹 대시보드" };

  for (const cmd of ref.commands) {
    result += `**${cmd.name}** — ${cmd.description}\n`;
    result += `  사용법: ${cmd.usage}\n`;
    result += `  플랫폼: ${cmd.platform.map(p => platNames[p] || p).join(", ")}\n\n`;
  }

  return result;
}
