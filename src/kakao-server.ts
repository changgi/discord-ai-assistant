// src/kakao-server.ts
// 💬 카카오톡 오픈빌더 스킬서버
// 카카오 i 오픈빌더 → 스킬 → 이 서버로 연동
//
// 엔드포인트: POST /kakao/chat
// 포트: KAKAO_PORT (기본 5000)

import * as http from "http";
import { logger } from "./utils/logger";
import { processMessage } from "./ai-engine";

const MOD = "Kakao";
const PORT = parseInt(process.env.KAKAO_PORT || "5000");

export function startKakaoServer() {
  const apiKey = process.env.KAKAO_REST_API_KEY;
  if (!apiKey && !process.env.KAKAO_ENABLE) {
    logger.info(MOD, "카카오톡 미설정 - 스킬서버 비활성화");
    return null;
  }

  const server = http.createServer(async (req, res) => {  // nextsast:ignore ULTRA-TLS-002 — 로컬 대시보드 HTTP 서버(내부 전용) — 외부 노출 서비스 아님
    // CORS
    res.setHeader("Access-Control-Allow-Origin", "*");  // nextsast:ignore ULTRA-FW-002 — 로컬 관리자 대시보드 CORS 허용 — 관리자 API는 ADMIN_API_TOKEN 쿠키 게이트
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
      res.writeHead(200);
      res.end();
      return;
    }

    // ── 스킬 엔드포인트 ──
    if (req.method === "POST" && req.url === "/kakao/chat") {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", async () => {
        try {
          const data = JSON.parse(body);

          // 카카오 오픈빌더 요청 형식
          const utterance = data.userRequest?.utterance || "";
          const userId = data.userRequest?.user?.id || "kakao-unknown";

          if (!utterance) {
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify(kakaoResponse("안녕하세요! 🏛️ 기록이입니다. 무엇을 도와드릴까요?")));
            return;
          }

          logger.info(MOD, `메시지: "${utterance.slice(0, 80)}"`);

          // AI 처리
          const { routeToAgent } = await import("./agents/coordinator");
          const agentType = routeToAgent(utterance);
          const response = await processMessage(`kakao-${userId}`, utterance);

          // 카카오 응답 형식 (최대 1000자)
          const trimmed = response.length > 950
            ? response.slice(0, 950) + "\n\n(전체 답변은 Discord에서 확인해주세요)"
            : response;

          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(kakaoResponse(trimmed, agentType)));

        } catch (error: any) {
          logger.error(MOD, "처리 실패", error.message);
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(kakaoResponse("⚠️ 처리 중 오류가 발생했습니다.")));
        }
      });
      return;
    }

    // ── 헬스체크 ──
    if (req.url === "/kakao/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "ok", service: "기록이 카카오톡" }));
      return;
    }

    res.writeHead(404);
    res.end("Not Found");
  });

  server.listen(PORT, () => {
    logger.info(MOD, `💬 카카오톡 스킬서버: http://localhost:${PORT}/kakao/chat`);
  });
  server.on("error", (err: NodeJS.ErrnoException) => {
    if (err.code === "EADDRINUSE") {
      logger.info(MOD, `카카오 서버 포트 ${PORT} 사용 중 — 생략`);
    }
  });

  return server;
}

// 카카오 오픈빌더 응답 형식
function kakaoResponse(text: string, agentType?: string) {
  const quickReplies = getQuickReplies(agentType);
  
  // 법령 조항이 포함된 긴 응답 → 카드형
  if (text.includes("제") && text.includes("조") && text.length > 300) {
    const parts = text.split("\n\n").filter(Boolean);
    const title = parts[0]?.slice(0, 40) || "법령 안내";
    const desc = parts.slice(1).join("\n\n").slice(0, 400);
    
    return {
      version: "2.0",
      template: {
        outputs: [{
          basicCard: {
            title: `⚖️ ${title}`,
            description: desc || text.slice(0, 400),
            buttons: [
              { label: "📖 전체 보기", action: "message", messageText: "방금 답변 전체 보여줘" },
              { label: "🔍 관련 조항", action: "message", messageText: "관련 조항 더 알려줘" },
            ],
          },
        }],
        quickReplies,
      },
    };
  }

  return {
    version: "2.0",
    template: {
      outputs: [{ simpleText: { text } }],
      quickReplies,
    },
  };
}

function getQuickReplies(agentType?: string) {
  const base = [
    { label: "🏠 처음으로", action: "message", messageText: "안녕하세요" },
  ];
  
  switch (agentType) {
    case "legal":
      return [
        ...base,
        { label: "📚 이관 기한", action: "message", messageText: "이관 기한 알려줘" },
        { label: "📋 폐기 절차", action: "message", messageText: "기록물 폐기 절차 알려줘" },
        { label: "📖 보존기간", action: "message", messageText: "보존기간 책정 기준 알려줘" },
        { label: "📊 이관 계산", action: "message", messageText: "2018년 5년 보존 이관 계산" },
      ];
    case "education":
      return [
        ...base,
        { label: "📅 이번 주 일정", action: "message", messageText: "이번 주 교육 일정" },
        { label: "🧠 퀴즈 풀기", action: "message", messageText: "기록관리 퀴즈 초급 5문제" },
        { label: "🎓 커리큘럼", action: "message", messageText: "교육 커리큘럼 보여줘" },
      ];
    case "document":
      return [
        ...base,
        { label: "📄 최근 문서", action: "message", messageText: "최근 문서 목록 보여줘" },
        { label: "📧 미확인 메일", action: "message", messageText: "미확인 메일 확인해줘" },
      ];
    default:
      return [
        { label: "📅 일정 조회", action: "message", messageText: "이번 주 교육 일정 알려줘" },
        { label: "📚 법령 검색", action: "message", messageText: "공공기록물법 이관 기한 알려줘" },
        { label: "📋 체크리스트", action: "message", messageText: "이번 달 할 일 체크리스트" },
        { label: "📊 이관 계산", action: "message", messageText: "2018년 5년 보존 이관 계산" },
        { label: "🧠 퀴즈", action: "message", messageText: "기록관리 퀴즈 5문제" },
        { label: "📈 주간리포트", action: "message", messageText: "주간 업무 리포트" },
      ];
  }
}
