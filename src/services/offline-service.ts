// src/services/offline-service.ts
// 📴 오프라인 모드
// 인터넷 연결 없이 법령 검색 + 규칙 기반 응답
// Claude API 불가 시 자동 전환

import { searchLaw, getArticle, getByCategory } from "./law-vector-db";
import { logger } from "../utils/logger";

const MOD = "Offline";

let isOffline = false;
let lastOnlineCheck = 0;
const CHECK_INTERVAL = 30_000; // 30초마다 연결 확인

// ── 오프라인 상태 체크 ──
export async function checkConnectivity(): Promise<boolean> {
  const now = Date.now();
  if (now - lastOnlineCheck < CHECK_INTERVAL) return !isOffline;

  lastOnlineCheck = now;

  try {
    const https = await import("https");
    await new Promise<void>((resolve, reject) => {
      const req = https.request("https://api.anthropic.com", { method: "HEAD", timeout: 5000 }, (res) => {
        res.on("data", () => {});
        res.on("end", resolve);
      });
      req.on("error", reject);
      req.on("timeout", () => { req.destroy(); reject(new Error("timeout")); });
      req.end();
    });

    if (isOffline) {
      isOffline = false;
      logger.info(MOD, "🟢 온라인 모드 복귀");
    }
    return true;
  } catch {
    if (!isOffline) {
      isOffline = true;
      logger.warn(MOD, "🔴 오프라인 모드 전환");
    }
    return false;
  }
}

export function getIsOffline(): boolean { return isOffline; }
export function forceOffline(offline: boolean) { isOffline = offline; }

// ── 오프라인 응답 생성 ──
export function processOfflineMessage(message: string): string {
  const msg = message.toLowerCase();

  // 1. 법령 조항 직접 조회
  const articleMatch = message.match(/제(\d+)조/);
  if (articleMatch) {
    const article = getArticle(`제${articleMatch[1]}조`);
    if (article) {
      return `📴 **오프라인 모드**\n\n**${article.source} ${article.article} ${article.title}**\n\n${article.content}\n\n_키워드: ${article.keywords.join(", ")}_`;
    }
  }

  // 2. 법령 검색
  const lawKeywords = ["법", "이관", "폐기", "보존", "기록", "전문요원", "공개", "비밀", "평가", "등록"];
  if (lawKeywords.some((kw) => msg.includes(kw))) {
    const results = searchLaw(message, 3);
    if (results.length > 0) {
      let response = "📴 **오프라인 모드** (법령 검색 결과)\n\n";
      results.forEach((r: any, i: number) => {
        response += `**${i + 1}. ${r.source} ${r.article} ${r.title}**\n`;
        response += `${r.content.slice(0, 200)}...\n\n`;
      });
      return response;
    }
  }

  // 3. 카테고리 검색
  const categories = ["이관", "폐기", "생산", "공개", "비밀", "전자기록", "시청각"];
  for (const cat of categories) {
    if (msg.includes(cat)) {
      const results = getByCategory(cat);
      if (results.length > 0) {
        let response = `📴 **오프라인 모드** (${cat} 관련 법령)\n\n`;
        results.slice(0, 5).forEach((r: any, i: number) => {
          response += `${i + 1}. ${r.source} ${r.article} ${r.title}\n`;
        });
        return response;
      }
    }
  }

  // 4. 자주 묻는 질문 규칙 기반 응답
  const faqResponses: [string[], string][] = [
    [["이관 기한", "이관 기간", "이관 언제"],
      "📴 **오프라인 응답**\n\n처리과→기록관: 생산연도 종료 후 **2년 이내** (법 제26조)\n기록관→영구기록물관리기관: 보존기간 30년 이상은 **10년 후** (시행령 제32조)"],
    [["폐기 절차", "폐기 방법", "폐기 어떻게"],
      "📴 **오프라인 응답**\n\n1. 보존기간 만료 확인\n2. 폐기 심의 (기록물평가심의회)\n3. 30일 의견조회 (법 제32조)\n4. 국가기록원 최종 승인 후 폐기"],
    [["보존기간 종류", "보존기간 구분"],
      "📴 **오프라인 응답**\n\n보존기간 구분: 영구, 준영구, 30년, 10년, 5년, 3년, 1년 (시행령 제25조)"],
    [["전문요원 자격", "전문요원 되려면"],
      "📴 **오프라인 응답**\n\n기록관리 전문요원 자격 (법 제41조):\n- 기록관리학 석사 이상\n- 또는 관련 분야 학위 + 기록관리학 교육 이수"],
  ];

  for (const [keywords, response] of faqResponses) {
    if (keywords.some((kw) => msg.includes(kw))) return response;
  }

  // 5. 기본 응답
  return `📴 **오프라인 모드**\n\n현재 인터넷 연결이 불안정하여 오프라인 모드로 작동 중입니다.\n\n**사용 가능한 기능:**\n• 법령 검색 (예: "공공기록물법 제26조")\n• 이관/폐기/보존기간 관련 FAQ\n• 카테고리별 법령 조회\n\n**제한되는 기능:**\n• Notion/Drive/Gmail 검색\n• Google Calendar 일정 조회\n• YouTube 채널 분석\n\n인터넷이 복구되면 자동으로 전체 기능이 활성화됩니다.`;
}
