// src/utils/messages-ko.ts
// 모든 사용자 대면 메시지 한국어 통합 관리

export const MSG = {
  // 에러
  ERR_RATE_LIMIT: (sec: number) => `⚠️ 요청이 너무 많습니다. ${sec}초 후에 다시 시도해주세요.`,
  ERR_API_UNAVAILABLE: "🔧 AI 서비스가 일시적으로 불안정합니다. 잠시 후 다시 시도해주세요.",
  ERR_NO_RESULT: "😅 해당 내용을 찾지 못했습니다. 다른 키워드로 검색해보세요.",
  ERR_INVALID_INPUT: "📝 입력 내용을 확인해주세요. 제어문자나 특수문자가 포함되어 있을 수 있습니다.",
  ERR_TOO_LONG: "📏 메시지가 너무 깁니다. 4,000자 이내로 줄여주세요.",
  ERR_PERMISSION: "🔒 이 기능에 대한 접근 권한이 없습니다. 관리자에게 문의하세요.",
  ERR_PROCESSING: "❌ 처리 중 오류가 발생했습니다. 다시 시도해주세요.",
  ERR_TOOL_FAIL: (tool: string) => `🔧 '${tool}' 도구 실행에 실패했습니다. 다시 시도해주세요.`,

  // 안내
  INFO_THINKING: "🤔 생각하고 있습니다...",
  INFO_SEARCHING: "🔍 관련 법령을 검색하고 있습니다...",
  INFO_PROCESSING: "⚙️ 처리 중입니다...",
  INFO_WELCOME: "안녕하세요! 🏛️ 기록이 AI 비서입니다. 기록관리에 대해 무엇이든 물어보세요!",
  INFO_HELP: `📖 **기록이 사용법**\n\n• 법령 질문: "이관 기한이 몇 년이야?"\n• 조항 조회: "제26조 알려줘"\n• 퀴즈: "법령 퀴즈 내줘"\n• 절차 안내: "폐기 절차 알려줘"\n• 계산: "2020년 생산 5년 보존"\n• 교육: "교육 과정 목록"\n\n슬래시 명령어: /법령 /일정 /검색 /교육 /도움말`,

  // 비용 최적화
  COST_LOCAL: (reason: string) => `💡 [로컬 처리: ${reason}]`,
  COST_HAIKU: "🟢 [Haiku 모델 사용]",
  COST_SONNET: "🔵 [Sonnet 모델 사용]",

  // 피드백
  FB_THANKS: "감사합니다! 피드백이 반영되었습니다. 🙏",
  FB_LOW_RATING: "죄송합니다. 더 나은 답변을 위해 노력하겠습니다. 구체적인 개선 의견을 남겨주시면 큰 도움이 됩니다.",

  // 시스템
  SYS_STARTUP: "🏛️ 기록이 AI 비서 v5.0 시작됨",
  SYS_SHUTDOWN: "기록이 AI 비서가 안전하게 종료됩니다.",
  SYS_DB_LOADED: (count: number) => `⚖️ 법령 DB 로드 완료: ${count}개 조항`,
  SYS_CACHE_LOADED: (count: number) => `💬 FAQ 캐시 프리로드: ${count}개 항목`,
} as const;
