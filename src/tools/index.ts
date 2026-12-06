// src/tools/index.ts
// Claude API Tool Use 형식의 도구 정의 + 실행 라우터

import * as notion from "./notion";
import * as googleDrive from "./google-drive";
import * as gmail from "./gmail";
import * as googleCalendar from "./google-calendar";
import * as youtube from "./youtube";
import * as lawRag from "./law-rag";
import * as chroma from "./chroma";
import { getAvailableServices } from "../utils/config";
import { logger } from "../utils/logger";

const MOD = "Tools";

// ── 도구 정의 타입 ──
export interface ToolDef {
  name: string;
  description: string;
  input_schema: {
    type: "object";
    properties: Record<string, any>;
    required?: string[];
  };
}

// ── 전체 도구 목록 ──
export const ALL_TOOLS: ToolDef[] = [
  // ━━━ Notion (3) ━━━
  {
    name: "notion_search",
    description: "Notion에서 사내 문서, 회의록, 교육자료를 검색합니다. 키워드로 페이지를 찾습니다.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "검색 키워드 (예: '주간회의', '교육과정 기획')" },
        limit: { type: "number", description: "결과 수 (기본 10)" },
      },
      required: ["query"],
    },
  },
  {
    name: "notion_read_page",
    description: "Notion 페이지의 전체 내용을 읽어옵니다. 페이지 ID가 필요합니다.",
    input_schema: {
      type: "object",
      properties: {
        page_id: { type: "string", description: "Notion 페이지 ID" },
      },
      required: ["page_id"],
    },
  },
  {
    name: "notion_query_db",
    description: "Notion 데이터베이스를 쿼리합니다. 교육과정 목록, 수강생 현황 등 구조화된 데이터를 조회합니다.",
    input_schema: {
      type: "object",
      properties: {
        database_id: { type: "string", description: "데이터베이스 ID" },
        filter_property: { type: "string", description: "필터할 속성명" },
        filter_value: { type: "string", description: "필터 값" },
        limit: { type: "number", description: "결과 수 (기본 20)" },
      },
      required: ["database_id"],
    },
  },

  // ━━━ Google Drive (2) ━━━
  {
    name: "drive_search",
    description: "Google Drive에서 파일을 검색합니다. 문서, 스프레드시트, PDF 등 모든 파일을 검색할 수 있습니다.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "검색어 (예: '교육 계획서', '수강생 명단')" },
        limit: { type: "number", description: "결과 수 (기본 10)" },
      },
      required: ["query"],
    },
  },
  {
    name: "drive_read_doc",
    description: "Google Drive의 문서(Google Docs) 내용을 읽어옵니다. 파일 ID가 필요합니다.",
    input_schema: {
      type: "object",
      properties: {
        file_id: { type: "string", description: "Google Drive 파일 ID" },
      },
      required: ["file_id"],
    },
  },

  // ━━━ Gmail (2) ━━━
  {
    name: "gmail_search",
    description: "Gmail에서 메일을 검색합니다. Gmail 검색 문법을 지원합니다 (from:, to:, subject:, after:, before: 등).",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Gmail 검색어 (예: 'subject:교육신청', 'from:naver.com 기록관리')" },
        limit: { type: "number", description: "결과 수 (기본 10)" },
      },
      required: ["query"],
    },
  },
  {
    name: "gmail_read_message",
    description: "특정 Gmail 메시지의 전체 내용을 읽어옵니다. 메시지 ID가 필요합니다.",
    input_schema: {
      type: "object",
      properties: {
        message_id: { type: "string", description: "Gmail 메시지 ID" },
      },
      required: ["message_id"],
    },
  },

  // ━━━ Google Calendar (2) ━━━
  {
    name: "calendar_list_events",
    description: "Google Calendar에서 일정을 조회합니다. 오늘, 이번 주, 다음 주 등의 교육 일정을 확인할 수 있습니다.",
    input_schema: {
      type: "object",
      properties: {
        time_min: { type: "string", description: "시작 일시 (ISO 8601, 예: '2025-02-17T00:00:00+09:00')" },
        time_max: { type: "string", description: "종료 일시 (ISO 8601)" },
        limit: { type: "number", description: "결과 수 (기본 20)" },
      },
    },
  },
  {
    name: "calendar_search",
    description: "Google Calendar에서 키워드로 일정을 검색합니다. 과거 및 미래 일정 모두 검색 가능합니다.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "검색어 (예: '기록관리 교육', '회의')" },
        limit: { type: "number", description: "결과 수 (기본 10)" },
      },
      required: ["query"],
    },
  },

  // ━━━ YouTube (3) ━━━
  {
    name: "youtube_search",
    description: "YouTube에서 교육 영상을 검색합니다. 기록관리교육센터 채널 영상을 우선 검색합니다.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "검색어 (예: '기록관리 기초', 'AI 기록분류')" },
        limit: { type: "number", description: "결과 수 (기본 10)" },
      },
      required: ["query"],
    },
  },
  {
    name: "youtube_channel_stats",
    description: "기록관리교육센터 YouTube 채널의 구독자 수, 총 조회수, 영상 수 등 통계를 조회합니다.",
    input_schema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "youtube_video_details",
    description: "특정 YouTube 영상의 상세 정보(조회수, 좋아요, 댓글)를 조회합니다. 영상 ID가 필요합니다.",
    input_schema: {
      type: "object",
      properties: {
        video_id: { type: "string", description: "YouTube 영상 ID" },
      },
      required: ["video_id"],
    },
  },

  // ━━━ ChromaDB 통합 검색 (2) ━━━
  {
    name: "chroma_search",
    description: "Notion, Google Drive, 법령 등 모든 문서를 통합 벡터 검색합니다. 의미 기반 검색이라 정확한 키워드가 없어도 관련 문서를 찾습니다.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "검색어 또는 질문 (예: '교육과정 기획 관련 문서', '기록물 이관 절차')" },
        source: {
          type: "string",
          description: "검색 범위: 'all'(전체), 'notion', 'drive', 'law', 'guideline'",
          enum: ["all", "notion", "drive", "law", "guideline"],
        },
        limit: { type: "number", description: "결과 수 (기본 5)" },
      },
      required: ["query"],
    },
  },
  {
    name: "chroma_stats",
    description: "ChromaDB 통합 벡터 DB의 현재 상태(문서 수, 소스별 분포 등)를 조회합니다.",
    input_schema: {
      type: "object",
      properties: {},
    },
  },

  // ━━━ 법령 DB / RAG (3) ━━━
  {
    name: "law_search",
    description: "공공기록물관리법, 시행령, 시행규칙, 2025년 기록관리 지침에서 관련 내용을 검색합니다. 자연어 질문을 지원합니다.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "검색어 또는 질문 (예: '이관 기한', '폐기 절차', '전문요원 자격')" },
        limit: { type: "number", description: "결과 수 (기본 5)" },
      },
      required: ["query"],
    },
  },
  {
    name: "law_get_article",
    description: "공공기록물관리법의 특정 조항을 직접 조회합니다. 정확한 조항 번호가 필요합니다.",
    input_schema: {
      type: "object",
      properties: {
        article: { type: "string", description: "조항 번호 (예: '제26조', '제41조')" },
        source: { type: "string", description: "법원: '법률', '시행령', '시행규칙', '지침' (선택사항)" },
      },
      required: ["article"],
    },
  },
  {
    name: "law_get_category",
    description: "공공기록물관리법의 특정 주제/카테고리에 해당하는 모든 조항을 조회합니다.",
    input_schema: {
      type: "object",
      properties: {
        category: {
          type: "string",
          description: "카테고리명: '이관', '폐기', '생산', '공개', '비밀', '전자기록', '기록관', '시청각'",
          enum: ["이관", "폐기", "생산", "공개", "비밀", "전자기록", "기록관", "시청각"],
        },
      },
      required: ["category"],
    },
  },
  // ── 신규 도구 (v5.2) ──
  {
    name: "transfer_calculate",
    description: "기록물 이관 기한을 자동 계산합니다. 생산연도와 보존기간을 입력하면 이관시기, 유형, 상태를 반환합니다.",
    input_schema: {
      type: "object",
      properties: {
        productionYear: { type: "number", description: "기록물 생산연도 (예: 2018)" },
        retentionPeriod: { type: "string", description: "보존기간 (1년/3년/5년/10년/30년/준영구/영구)" },
      },
      required: ["productionYear", "retentionPeriod"],
    },
  },
  {
    name: "checklist_monthly",
    description: "기록관리 월별 업무 체크리스트를 생성합니다. 법적 근거와 기한이 포함됩니다.",
    input_schema: {
      type: "object",
      properties: {
        month: { type: "number", description: "월 (1-12). 생략 시 현재 월" },
        type: { type: "string", description: "monthly(월별), quarterly(분기별), annual(연간)" },
      },
    },
  },
  {
    name: "student_status",
    description: "교육과정 수강생 현황을 조회합니다. 과정별 수강생 목록, 출석률, 성적을 확인합니다.",
    input_schema: {
      type: "object",
      properties: {
        courseId: { type: "string", description: "과정 ID" },
        action: { type: "string", description: "status(현황조회), stats(전체통계)" },
      },
    },
  },
  {
    name: "law_compare",
    description: "두 법령 조항을 비교 분석합니다. 유사도, 공통 키워드, 차이점을 반환합니다.",
    input_schema: {
      type: "object",
      properties: {
        article1: { type: "string", description: "첫 번째 조항 (예: 제26조)" },
        article2: { type: "string", description: "두 번째 조항 (예: 제27조)" },
      },
      required: ["article1", "article2"],
    },
  },
  {
    name: "faq_search",
    description: "기록관리 FAQ 데이터베이스를 검색합니다. 자주 묻는 질문에 대한 사전 답변을 제공합니다.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "검색할 질문 키워드" },
      },
      required: ["query"],
    },
  },
];

// ── 사용 가능한 도구만 필터링 ──
export function getAvailableTools(): ToolDef[] {
  const services = getAvailableServices();

  const serviceMap: Record<string, string> = {
    notion_search: "notion",
    notion_read_page: "notion",
    notion_query_db: "notion",
    drive_search: "googleDrive",
    drive_read_doc: "googleDrive",
    gmail_search: "gmail",
    gmail_read_message: "gmail",
    calendar_list_events: "googleCalendar",
    calendar_search: "googleCalendar",
    youtube_search: "youtube",
    youtube_channel_stats: "youtube",
    youtube_video_details: "youtube",
    law_search: "lawRag",
    law_get_article: "lawRag",
    law_get_category: "lawRag",
    chroma_search: "lawRag",
    chroma_stats: "lawRag",
    transfer_calculate: "lawRag",
    checklist_monthly: "lawRag",
    student_status: "lawRag",
    law_compare: "lawRag",
    faq_search: "lawRag",
  };

  const available = ALL_TOOLS.filter((tool) => {
    const service = serviceMap[tool.name];
    if (service === "__local__") return true; // 로컬 도구는 항상 사용 가능
    return service ? services[service] : true;
  });

  logger.info(MOD, `사용 가능 도구: ${available.length}/${ALL_TOOLS.length}개`);
  return available;
}

// ── 도구 실행 라우터 ──
export async function executeTool(name: string, input: any): Promise<string> {
  logger.info(MOD, `도구 실행: ${name}`, input);

  try {
    switch (name) {
      // Notion
      case "notion_search":
        return JSON.stringify(await notion.search(input.query, input.limit));
      case "notion_read_page":
        return await notion.readPage(input.page_id);
      case "notion_query_db":
        return JSON.stringify(await notion.queryDB(input.database_id, input.filter_property, input.filter_value, input.limit));

      // Google Drive
      case "drive_search":
        return JSON.stringify(await googleDrive.search(input.query, input.limit));
      case "drive_read_doc":
        return await googleDrive.readDoc(input.file_id);

      // Gmail
      case "gmail_search":
        return JSON.stringify(await gmail.search(input.query, input.limit));
      case "gmail_read_message":
        return await gmail.readMessage(input.message_id);

      // Calendar
      case "calendar_list_events":
        return JSON.stringify(await googleCalendar.listEvents(input.time_min, input.time_max, input.limit));
      case "calendar_search":
        return JSON.stringify(await googleCalendar.search(input.query, input.limit));

      // YouTube
      case "youtube_search":
        return JSON.stringify(await youtube.search(input.query, input.limit));
      case "youtube_channel_stats":
        return JSON.stringify(await youtube.channelStats());
      case "youtube_video_details":
        return JSON.stringify(await youtube.videoDetails(input.video_id));

      // 법령 RAG
      case "law_search":
        return JSON.stringify(await lawRag.search(input.query, input.limit));
      case "law_get_article":
        return JSON.stringify(await lawRag.getArticle(input.article, input.source));
      case "law_get_category":
        return JSON.stringify(await lawRag.getCategory(input.category));

      // ChromaDB 통합 검색
      case "chroma_search":
        return JSON.stringify(await chroma.search(input.query, input.source, input.limit));
      case "chroma_stats":
        return JSON.stringify(await chroma.getStats());

      // ── v5.2 신규 도구 ──
      case "transfer_calculate": {
        const { calculateTransfer, formatTransferResult } = await import("../services/transfer-calculator");
        const result = calculateTransfer(input.productionYear, input.retentionPeriod);
        return formatTransferResult(result);
      }
      case "checklist_monthly": {
        const cl = await import("../services/checklist-service");
        if (input.type === "quarterly") return cl.getQuarterlyChecklist(input.month ? Math.ceil(input.month / 3) : undefined);
        if (input.type === "annual") return cl.getAnnualCalendar();
        return cl.getMonthlyChecklist(input.month);
      }
      case "student_status": {
        const svc = await import("../services/student-service");
        svc.initStudentService();
        if (input.action === "stats") return JSON.stringify(svc.getStudentStats());
        if (input.courseId) return svc.getCourseStatus(input.courseId);
        return JSON.stringify(svc.getStudentStats());
      }
      case "law_compare": {
        const a1 = await lawRag.getArticle(input.article1);
        const a2 = await lawRag.getArticle(input.article2);
        return JSON.stringify({ article1: a1, article2: a2, comparison: "두 조항 비교 결과를 분석해주세요." });
      }
      case "faq_search": {
        const { lookupCache } = await import("../services/smart-cache");
        const cached = lookupCache(input.query);
        if (cached && typeof cached === "object" && cached.hit && cached.response) return cached.response;
        if (cached && typeof cached === "string") return cached;
        const results = await lawRag.search(input.query);
        return JSON.stringify(results);
      }

      default:
        return JSON.stringify({ error: `알 수 없는 도구: ${name}` });
    }
  } catch (error: any) {
    logger.error(MOD, `도구 실행 실패: ${name}`, error.message);
    return JSON.stringify({ error: `${name} 실행 중 오류: ${error.message}` });
  }
}
