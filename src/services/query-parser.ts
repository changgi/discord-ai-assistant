// src/services/query-parser.ts
// 자연어 질의 해석기 — 복합 질문 분해 + 다중 도구 자동 호출

import { logger } from "../utils/logger";

const MOD = "QueryParser";

type ToolName = "law_search" | "law_extended_search" | "crossref_search" | "quiz" | "glossary" |
  "workflow_get" | "calendar_month" | "audit_checklist" | "annual_roadmap" | "auto_report" |
  "institution_diagnose" | "faq_match" | "adaptive_level" | "dashboard_kpi";

interface ParsedQuery {
  original: string;
  subQueries: SubQuery[];
  complexity: "단순" | "복합" | "고급";
  estimatedTools: number;
}

interface SubQuery {
  text: string;
  intent: string;
  suggestedTool: ToolName;
  params: Record<string, string>;
  priority: number;
}

// ── 질의 패턴 → 도구 매핑 ──
const QUERY_PATTERNS: { pattern: RegExp; tool: ToolName; intent: string; extractParams?: (m: RegExpMatchArray) => Record<string, string> }[] = [
  { pattern: /법\s*제?(\d+)조/, tool: "law_search", intent: "법령조회",
    extractParams: m => ({ article: `제${m[1]}조` }) },
  { pattern: /(이관|폐기|재분류)\s*(절차|워크플로우|단계)/, tool: "workflow_get", intent: "워크플로우",
    extractParams: m => ({ workflowId: m[1] === "이관" ? "WF-TRANSFER" : m[1] === "폐기" ? "WF-DISPOSE" : "WF-RECLASS" }) },
  { pattern: /(\d+)월\s*(일정|캘린더|의무)/, tool: "calendar_month", intent: "캘린더",
    extractParams: m => ({ month: m[1] }) },
  { pattern: /(감사|진단|체크리스트|점검)/, tool: "audit_checklist", intent: "감사진단" },
  { pattern: /(로드맵|연간\s*계획|업무\s*계획)/, tool: "annual_roadmap", intent: "로드맵" },
  { pattern: /(보고서|생산현황|이관\s*결과|폐기\s*결과)/, tool: "auto_report", intent: "보고서" },
  { pattern: /(퀴즈|문제|시험|모의고사)/, tool: "quiz", intent: "퀴즈" },
  { pattern: /(용어|뜻|정의|의미)/, tool: "glossary", intent: "용어" },
  { pattern: /(FAQ|자주\s*묻는|질문)/, tool: "faq_match", intent: "FAQ" },
  { pattern: /(기관\s*진단|벤치마킹|성숙도)/, tool: "institution_diagnose", intent: "기관분석" },
  { pattern: /(대시보드|KPI|지표)/, tool: "dashboard_kpi", intent: "대시보드" },
  { pattern: /(크로스|상호참조|참조\s*관계)/, tool: "crossref_search", intent: "크로스레퍼런스" },
  { pattern: /(수준|난이도|레벨)/, tool: "adaptive_level", intent: "적응형" },
];

// ── 복합 질문 분리 패턴 ──
const SPLIT_PATTERNS = [/그리고|또한|추가로|아울러/, /첫째.*둘째|1\).*2\)/, /\?.*\?/];

export function parseQuery(query: string): ParsedQuery {
  // 1) 복합 질문 분리
  let parts = [query];
  for (const sp of SPLIT_PATTERNS) {
    if (sp.test(query)) {
      parts = query.split(sp).map(p => p.trim()).filter(p => p.length > 3);
      break;
    }
  }

  // 2) 각 부분에 도구 매핑
  const subQueries: SubQuery[] = [];
  for (const part of parts) {
    let matched = false;
    for (const { pattern, tool, intent, extractParams } of QUERY_PATTERNS) {
      const m = part.match(pattern);
      if (m) {
        subQueries.push({
          text: part, intent, suggestedTool: tool,
          params: extractParams ? extractParams(m) : {},
          priority: subQueries.length === 0 ? 1 : 2,
        });
        matched = true;
        break;
      }
    }
    if (!matched) {
      subQueries.push({ text: part, intent: "일반", suggestedTool: "faq_match", params: { query: part }, priority: 3 });
    }
  }

  const complexity = subQueries.length <= 1 ? "단순" : subQueries.length <= 3 ? "복합" : "고급";

  return { original: query, subQueries, complexity, estimatedTools: subQueries.length };
}

export function formatParsedQuery(pq: ParsedQuery): string {
  let text = `🔍 **질의 해석 결과**\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  text += `원문: "${pq.original}"\n`;
  text += `복잡도: **${pq.complexity}** (${pq.estimatedTools}개 도구)\n\n`;

  for (let i = 0; i < pq.subQueries.length; i++) {
    const sq = pq.subQueries[i];
    text += `📌 **서브 질의 #${i + 1}** [우선순위: ${sq.priority}]\n`;
    text += `  의도: ${sq.intent} → 도구: \`${sq.suggestedTool}\`\n`;
    if (Object.keys(sq.params).length > 0) {
      text += `  파라미터: ${JSON.stringify(sq.params)}\n`;
    }
    text += "\n";
  }
  return text;
}

export function getParserStats() {
  return { patterns: QUERY_PATTERNS.length, tools: new Set(QUERY_PATTERNS.map(p => p.tool)).size };
}

logger.info(MOD, `질의 해석기: ${QUERY_PATTERNS.length}패턴, ${new Set(QUERY_PATTERNS.map(p => p.tool)).size}도구`);
