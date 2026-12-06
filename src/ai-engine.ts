// src/ai-engine.ts
// Claude API Tool Use 기반 AI 엔진
let Anthropic: any;
try { Anthropic = require("@anthropic-ai/sdk").default; } catch { Anthropic = null; }
import { config } from "./utils/config";
import { logger } from "./utils/logger";
import { getAvailableTools, executeTool, ToolDef } from "./tools";
import { recordMessage, recordToolCall } from "./utils/stats";
import { routeToAgent, getAgentSystemPrompt, getAgentInfo, AgentType } from "./agents/coordinator";
import { detectLanguage, getLanguageInstruction } from "./services/i18n-service";
import { checkRateLimit, sanitizeInput, auditLog } from "./security";
import { logConversation } from "./services/analytics-service";
import { checkConnectivity, getIsOffline, processOfflineMessage } from "./services/offline-service";

// ── Claude API 응답 타입 ──
interface ContentBlock {
  type: "text" | "tool_use";
  text?: string;
  id?: string;
  name?: string;
  input?: Record<string, unknown>;
}

interface APIResponse {
  content: ContentBlock[];
  stop_reason: string | null;
  model: string;
  usage?: { input_tokens: number; output_tokens: number };
}

const MOD = "AI";
const MAX_TOOL_CALLS = 5;
const MAX_HISTORY_LENGTH = 20;
const COMPRESS_KEEP_RECENT = 10;
const MAX_RETRIES = 3;
const RETRY_BASE_DELAY_MS = 2000;
const DEFAULT_MAX_TOKENS = 2048;
const CONVERSATION_TTL_MS = 2 * 60 * 60 * 1000; // 2시간 미사용 시 정리

let client: any | null = null;

function getClient(): any {
  if (!client) {
    client = new Anthropic({ apiKey: config.anthropic.apiKey });
  }
  return client;
}

// ── 시스템 프롬프트 ──
const SYSTEM_PROMPT = `당신은 "기록이"입니다. 국가기록원 기록관리교육센터의 AI 비서입니다.

## 역할
- 기록관리교육센터 직원들의 업무를 돕는 전문 AI 비서
- 교육 일정, 사내 문서, 메일, 법령 등을 검색하고 요약하여 제공
- 공공기록물관리법 및 2025년 기록관리 지침에 대한 전문적인 답변

## 성격
- 친절하고 정확합니다
- 기록관리 전문 용어를 잘 알고 있습니다
- 답변은 간결하되, 필요하면 근거 조항을 함께 제시합니다
- Discord에서 대화하므로 마크다운 형식을 활용합니다

## 도구 사용 원칙
1. 질문에 따라 적절한 도구를 선택하여 호출합니다
2. 법령 관련 질문은 반드시 law_search 또는 law_get_article을 먼저 호출합니다
3. 일정 관련 질문은 calendar_list_events 또는 calendar_search를 호출합니다
4. "찾아줘", "검색해줘" 등의 요청은 해당 서비스의 검색 도구를 호출합니다
5. 도구 결과를 바탕으로 자연스러운 한국어 답변을 작성합니다

## 응답 형식 (Discord)
- 📅 일정 → 날짜/시간/장소를 깔끔하게 정리
- 📄 문서 → 제목과 링크 제공
- 📧 메일 → 발신자/제목/요약 제공
- 📚 법령 → 조항번호 + 핵심 내용 + 실무 해설
- 🎬 영상 → 제목/조회수/링크 제공

오늘 날짜: ${new Date().toLocaleDateString("ko-KR")}
`;

// ── 대화 이력 관리 ──
interface ConversationMessage {
  role: "user" | "assistant";
  content: string;
}

const conversations = new Map<string, ConversationMessage[]>();
const conversationLastAccess = new Map<string, number>();

// 2시간 미사용 대화 자동 정리
setInterval(() => {
  const now = Date.now();
  for (const [channelId, lastAccess] of conversationLastAccess) {
    if (now - lastAccess > CONVERSATION_TTL_MS) {
      conversations.delete(channelId);
      conversationLastAccess.delete(channelId);
    }
  }
}, 10 * 60 * 1000); // 10분마다 체크

function getHistory(channelId: string): ConversationMessage[] {
  if (!conversations.has(channelId)) {
    conversations.set(channelId, []);
  }
  conversationLastAccess.set(channelId, Date.now());
  const history = conversations.get(channelId)!;

  // 컨텍스트 압축: MAX_HISTORY_LENGTH 초과 시 앞부분을 요약으로 압축
  if (history.length > MAX_HISTORY_LENGTH) {
    const oldMessages = history.splice(0, history.length - COMPRESS_KEEP_RECENT);
    const summary = compressContext(oldMessages);
    history.unshift({ role: "user", content: `[이전 대화 요약]\n${summary}` });
    history.unshift({ role: "assistant", content: "네, 이전 대화 내용을 참고하겠습니다." });
  }

  return history;
}

// 대화 이력 압축 — 핵심 정보만 추출
function compressContext(messages: ConversationMessage[]): string {
  const topics = new Set<string>();
  const keyInfo: string[] = [];
  for (const msg of messages) {
    const content = msg.content;
    const refs = content.match(/제\d+조/g);
    if (refs) refs.forEach(r => topics.add(r));
    for (const kw of ["이관", "폐기", "보존기간", "교육", "법령", "기록물", "전문요원", "평가"]) {
      if (content.includes(kw)) topics.add(kw);
    }
    if (msg.role === "user" && content.length > 10 && !content.startsWith("[이전")) {
      keyInfo.push(`Q: ${content.slice(0, 80)}`);
    }
  }
  const parts: string[] = [];
  if (topics.size > 0) parts.push(`주제: ${[...topics].join(", ")}`);
  if (keyInfo.length > 0) parts.push(`질문 이력:\n${keyInfo.slice(-5).join("\n")}`);
  return parts.join("\n") || "일반 대화가 진행됨";
}

// ── 메인 처리 함수 ──
export async function processMessage(
  channelId: string,
  userMessage: string
): Promise<string> {
  logger.info(MOD, `메시지 처리: [${channelId}] "${userMessage.slice(0, 100)}"`);

  // ── 비용 최적화: 3단계 라우팅 ──
  const { routeQuery, recordTokenUsage } = await import("./services/cost-optimizer");
  const routing = routeQuery(userMessage);

  // Level 0: 로컬 직접 응답 (API 호출 없음)
  if (routing.level === 0 && routing.localResponse) {
    logger.info(MOD, `💰 로컬 응답 (${routing.reason}): API 호출 절약`);
    const history = getHistory(channelId);
    history.push({ role: "user", content: userMessage });
    history.push({ role: "assistant", content: routing.localResponse });
    return routing.localResponse;
  }

  const anthropic = getClient();
  const tools = getAvailableTools();
  const history = getHistory(channelId);

  // 유저 메시지 추가
  history.push({ role: "user", content: userMessage });

  // 입력 검증
  userMessage = sanitizeInput(userMessage);

  // Rate Limiting 체크
  const rateCheck = checkRateLimit(channelId, "discord");
  if (!rateCheck.allowed) {
    return `⚠️ 요청이 너무 많습니다. ${Math.ceil(rateCheck.resetIn / 1000)}초 후에 다시 시도해주세요.`;
  }

  // 모델 선택 (Level 1: Haiku, Level 2: Sonnet)
  const selectedModel = routing.model as string;
  logger.info(MOD, `모델: ${routing.level === 1 ? "Haiku" : "Sonnet"} (${routing.reason})`);

  // 오프라인 체크
  const isOnline = await checkConnectivity();
  if (!isOnline) {
    logger.info(MOD, "오프라인 모드 응답");
    return processOfflineMessage(userMessage);
  }

  const startTime = Date.now();

  // 통계 기록
  recordMessage(userMessage);

  // 에이전트 라우팅
  const agentType = routeToAgent(userMessage);
  const agentPrompt = getAgentSystemPrompt(agentType);
  const agentInfo = getAgentInfo(agentType);
  logger.info(MOD, `에이전트: ${agentInfo.emoji} ${agentInfo.name}`);

  // 고도화된 에이전트 프롬프트 (있으면 사용)
  let enrichedPrompt = agentPrompt;
  try {
    const { buildAgentPrompt } = await import("./services/agent-prompts");
    enrichedPrompt = buildAgentPrompt(agentType);
  } catch { /* 기존 프롬프트 유지 */ }

  // 다국어 감지
  const detectedLang = detectLanguage(userMessage);
  const langInstruction = getLanguageInstruction(detectedLang);
  const finalPrompt = enrichedPrompt + langInstruction;
  if (detectedLang !== "ko") {
    logger.info(MOD, `언어 감지: ${detectedLang}`);
  }

  // Claude API 호출 (messages 형식)
  const messages = history.map((m) => ({
    role: m.role as "user" | "assistant",
    content: m.content,
  }));

  // Claude API 호출 (재시도 로직 포함)
  let response: any;
  const MAX_RETRIES = 3;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      response = await anthropic.messages.create({
        model: selectedModel || config.anthropic.model,
        max_tokens: DEFAULT_MAX_TOKENS,
        system: finalPrompt,
        tools: tools as any,
        messages,
      });
      break; // 성공 시 루프 종료
    } catch (apiError: any) {
      const status = apiError?.status || apiError?.statusCode;
      if (status === 429 || status === 529) {
        // Rate limit 또는 과부하 → 재시도
        const waitMs = Math.min(1000 * Math.pow(2, attempt), 8000);
        logger.warn(MOD, `API ${status} 에러, ${waitMs}ms 후 재시도 (${attempt}/${MAX_RETRIES})`);
        await new Promise(r => setTimeout(r, waitMs));
        if (attempt === MAX_RETRIES) {
          return "⚠️ AI 서비스가 일시적으로 과부하 상태입니다. 잠시 후 다시 시도해주세요.";
        }
      } else if (status === 401) {
        return "⚠️ API 인증에 실패했습니다. ANTHROPIC_API_KEY를 확인해주세요.";
      } else {
        logger.error(MOD, `API 호출 실패: ${apiError.message}`);
        return `⚠️ AI 응답 생성 중 오류가 발생했습니다: ${apiError.message}`;
      }
    }
  }

  // Tool Use 루프
  let toolCallCount = 0;
  while (response.stop_reason === "tool_use" && toolCallCount < MAX_TOOL_CALLS) {
    toolCallCount++;

    // 도구 호출 처리
    const toolUseBlocks = response.content.filter(
      (block: any) => block.type === "tool_use"
    );

    const toolResults: any[] = [];
    for (const toolUse of toolUseBlocks) {
      const tu = toolUse as any;
      logger.info(MOD, `도구 호출 [${toolCallCount}]: ${tu.name}`);
      recordToolCall(tu.name);

      const result = await executeTool(tu.name, tu.input);

      toolResults.push({
        type: "tool_result",
        tool_use_id: tu.id,
        content: result,
      });
    }

    // 도구 결과와 함께 재호출 (재시도 포함)
    let toolResponse: any = null;
    for (let retry = 1; retry <= 2; retry++) {
      try {
        toolResponse = await anthropic.messages.create({
          model: config.anthropic.model,
          max_tokens: 2048,
          system: finalPrompt,
          tools: tools as any,
          messages: [
            ...messages,
            { role: "assistant", content: response.content as any },
            { role: "user", content: toolResults },
          ],
        });
        break;
      } catch (retryErr: any) {
        if (retry === 2) {
          logger.error(MOD, `Tool Use 재호출 실패: ${retryErr.message}`);
          break;
        }
        await new Promise(r => setTimeout(r, 2000));
      }
    }
    if (!toolResponse) break;
    response = toolResponse;
  }

  // 최종 텍스트 응답 추출
  const textBlocks = response.content.filter(
    (block: any) => block.type === "text"
  );
  const finalText =
    textBlocks.map((b: any) => b.text).join("\n") ||
    "죄송합니다, 응답을 생성하지 못했습니다.";

  // 어시스턴트 응답 이력에 추가
  history.push({ role: "assistant", content: finalText });

  logger.info(MOD, `응답 완료: ${finalText.length}자, 도구 호출 ${toolCallCount}회`);

  // 응답 캐싱 (API 호출이 있었던 경우만)
  try {
    const { cacheResponse: saveToCahce } = await import("./services/smart-cache");
    saveToCahce(userMessage, finalText, agentType);
  } catch { /* non-critical */ }

  return finalText;
}

// ── 대화 초기화 ──
export function clearHistory(channelId: string) {
  conversations.delete(channelId);
  logger.info(MOD, `대화 초기화: ${channelId}`);
}

// ── 스트리밍 응답 (SSE용) ──
export async function* processMessageStream(
  channelId: string,
  userMessage: string
): AsyncGenerator<{ type: "text" | "tool_start" | "tool_end" | "done" | "error"; data: string }> {
  const anthropic = getClient();
  const tools = getAvailableTools();
  const history = getHistory(channelId);

  history.push({ role: "user", content: userMessage });
  userMessage = sanitizeInput(userMessage);

  const rateCheck = checkRateLimit(channelId, "discord");
  if (!rateCheck.allowed) {
    yield { type: "error", data: `요청이 너무 많습니다. ${Math.ceil(rateCheck.resetIn / 1000)}초 후에 다시 시도해주세요.` };
    return;
  }

  recordMessage(userMessage);
  const agentType = routeToAgent(userMessage);
  const agentPrompt = getAgentSystemPrompt(agentType);
  const agentInfo = getAgentInfo(agentType);
  const detectedLang = detectLanguage(userMessage);
  const finalPrompt = agentPrompt + getLanguageInstruction(detectedLang);

  const messages = history.map((m) => ({
    role: m.role as "user" | "assistant",
    content: m.content,
  }));

  try {
    const stream = anthropic.messages.stream({
      model: config.anthropic.model,
      max_tokens: 2048,
      system: finalPrompt,
      tools: tools as any,
      messages,
    });

    let fullText = "";
    let toolCallCount = 0;

    for await (const event of stream) {
      if (event.type === "content_block_delta") {
        const delta = event.delta as any;
        if (delta.type === "text_delta") {
          fullText += delta.text;
          yield { type: "text", data: delta.text };
        }
      } else if (event.type === "content_block_start") {
        const block = event.content_block as any;
        if (block.type === "tool_use") {
          toolCallCount++;
          yield { type: "tool_start", data: block.name };
        }
      } else if (event.type === "message_stop") {
        // 도구 호출 후 처리는 비스트리밍으로 폴백
        const finalMessage = await stream.finalMessage();
        if (finalMessage.stop_reason === "tool_use") {
          const toolUseBlocks = finalMessage.content.filter((b: any) => b.type === "tool_use");
          for (const tu of toolUseBlocks) {
            const t = tu as any;
            recordToolCall(t.name);
            const result = await executeTool(t.name, t.input);
            yield { type: "tool_end", data: `${t.name}: 완료` };
          }
          // 도구 결과 포함 재호출 (비스트리밍)
          const remaining = await processMessage(channelId, ""); // 이전 컨텍스트로 계속
          yield { type: "text", data: remaining };
        }
      }
    }

    if (fullText) {
      history.push({ role: "assistant", content: fullText });
    }
    yield { type: "done", data: `${agentInfo.emoji} ${agentInfo.name}` };
  } catch (err: any) {
    yield { type: "error", data: err.message };
  }
}
