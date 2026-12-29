// src/index.ts
// 🏛️ 기록관리교육센터 AI 비서 - 엔트리포인트
import { config, validateConfig, getAvailableServices } from "./utils/config";
import { logger } from "./utils/logger";
import { createBot } from "./bot";
import { startDashboard, pushLog } from "./dashboard/server";
import { startSlackBot } from "./slack-bot";
import { startKakaoServer } from "./kakao-server";
import { initSecurity } from "./security";
import { initRBAC } from "./security/rbac";
import { initErrorBoundary, onShutdown } from "./error-boundary";
import { initAnalytics } from "./services/analytics-service";
import { initPlugins } from "./plugins/plugin-manager";
import { initABTests } from "./services/ab-test-service";
import { initWebhookGateway } from "./webhook/gateway";
import { initWorkflows } from "./workflow/engine";
import { initKnowledgeGraph } from "./services/knowledge-graph";
import { initPerformance } from "./services/performance-service";

const MOD = "Main";

async function main() {
  initErrorBoundary();
  console.log(`
╔══════════════════════════════════════════════════════╗
║  🏛️  기록관리교육센터 AI 비서 v5.1                    ║
║  국가기록원 Records Management Education Center      ║
║  Discord Bot + Claude API + 6 Services               ║
╚══════════════════════════════════════════════════════╝
  `);

  // 1. 설정 검증
  const missing = validateConfig();
  if (missing.length > 0) {
    logger.error(MOD, `필수 환경변수 누락: ${missing.join(", ")}`);
    logger.error(MOD, ".env.example을 참고하여 .env 파일을 설정해주세요.");
    process.exit(1);
  }

  // 2. 서비스 상태 출력
  const services = getAvailableServices();
  const total = Object.values(services).filter(Boolean).length;
  logger.info(MOD, `연동 서비스: ${total}/6개 활성`);

  for (const [name, ok] of Object.entries(services)) {
    logger.info(MOD, `  ${ok ? "✅" : "⬜"} ${name}`);
  }

  // 2. 보안 & 분석 초기화
  initSecurity();
  initRBAC();
  initAnalytics();
  initPlugins();
  initABTests();
  initWebhookGateway();
  initWorkflows();
  initKnowledgeGraph();
  initPerformance();

  // 3. Discord 봇 시작 (토큰이 유효한 경우에만)
  const discordToken = config.discord.token;
  if (discordToken && discordToken !== "your_discord_bot_token" && discordToken.length > 20) {
    try {
      const bot = createBot();
      await bot.login(discordToken);
      logger.info("Main", "✅ Discord 봇 연결 성공");
    } catch (err: any) {
      logger.warn("Main", `⚠️ Discord 봇 연결 실패: ${err.message}`);
      logger.info("Main", "→ Discord 없이 대시보드/카카오톡/Slack 모드로 운영합니다");
      logger.info("Main", "→ Discord 사용을 원하면 .env의 DISCORD_TOKEN을 올바른 값으로 설정해주세요");  // nextsast:ignore KR-GOV-KISA-LOG-PII-001 — 안내·확인 로그 문구/설정 여부만 출력 — 자격 증명 값 없음
    }
  } else {
    logger.info("Main", "ℹ️ Discord 토큰 미설정 → 대시보드/카카오톡/Slack 모드로 운영");
  }

  // 4. 웹 대시보드 시작
  startDashboard();

  // 로거 → 대시보드 연동
  const { setDashboardPush } = await import("./utils/logger");
  setDashboardPush(pushLog);

  // 6. Slack 봇 시작 (토큰 있으면)
  await startSlackBot();

  // 7. 카카오톡 스킬서버 시작
  startKakaoServer();

  // 8. 시작 완료 로그
  const activeServices: string[] = ["대시보드"];
  if (discordToken && discordToken.length > 20) activeServices.push("Discord");
  activeServices.push("카카오톡");

  logger.info(MOD, `🚀 기록이 AI 비서 v5.1 시작 완료`);
  logger.info(MOD, `   활성 서비스: ${activeServices.join(", ")}`);
  logger.info(MOD, `   대시보드: http://localhost:${process.env.DASHBOARD_PORT || 3000}/dashboard`);

  process.on("SIGTERM", () => {
    logger.info(MOD, "시스템을 종료합니다...");
    process.exit(0);
  });
}

main().catch((err) => {
  logger.error(MOD, "시작 실패", err);
  process.exit(1);
});
