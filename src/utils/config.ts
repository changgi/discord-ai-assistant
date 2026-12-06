// src/utils/config.ts
import dotenv from "dotenv";
dotenv.config();

export const config = {
  // Discord
  discord: {
    token: process.env.DISCORD_TOKEN || "",
    guildId: process.env.DISCORD_GUILD_ID || "",
  },

  // Anthropic
  anthropic: {
    apiKey: process.env.ANTHROPIC_API_KEY || "",
    model: "claude-sonnet-4-20250514",
  },

  // Notion
  notion: {
    apiKey: process.env.NOTION_API_KEY || "",
    databaseId: process.env.NOTION_DATABASE_ID || "",
  },

  // Google APIs
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    refreshToken: process.env.GOOGLE_REFRESH_TOKEN || "",
  },

  // YouTube
  youtube: {
    apiKey: process.env.YOUTUBE_API_KEY || "",
    channelId: process.env.YOUTUBE_CHANNEL_ID || "",
  },

  // 법령 API
  law: {
    apiId: process.env.LAW_API_ID || "",
  },

  // Slack
  slack: {
    botToken: process.env.SLACK_BOT_TOKEN || "",
    appToken: process.env.SLACK_APP_TOKEN || "",
    signingSecret: process.env.SLACK_SIGNING_SECRET || "",
  },

  // 카카오톡
  kakao: {
    enable: process.env.KAKAO_ENABLE === "true",
    port: parseInt(process.env.KAKAO_PORT || "5000"),
    restApiKey: process.env.KAKAO_REST_API_KEY || "",
  },

  // 대시보드
  dashboard: {
    port: parseInt(process.env.DASHBOARD_PORT || "3000"),
  },

  // 브리핑
  briefing: {
    channelId: process.env.BRIEFING_CHANNEL_ID || "",
  },

  // 봇 설정
  bot: {
    name: process.env.BOT_NAME || "기록이",
    prefix: process.env.BOT_PREFIX || "!",
    logLevel: process.env.LOG_LEVEL || "info",
  },
};

// 필수 키 검증
export function validateConfig(): string[] {
  const missing: string[] = [];
  // DISCORD_TOKEN은 선택 (없으면 대시보드/카카오 모드)
  if (!config.anthropic.apiKey) missing.push("ANTHROPIC_API_KEY");

  return missing;
}

// 연결 가능한 서비스 확인
export function getAvailableServices(): Record<string, boolean> {
  return {
    notion: !!config.notion.apiKey,
    googleDrive: !!config.google.refreshToken,
    gmail: !!config.google.refreshToken,
    googleCalendar: !!config.google.refreshToken,
    youtube: !!config.youtube.apiKey,
    lawRag: true, // 로컬 DB이므로 항상 사용 가능
    slack: !!config.slack.botToken,
    kakao: config.kakao.enable,
  };
}
