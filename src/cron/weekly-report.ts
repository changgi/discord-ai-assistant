// src/cron/weekly-report.ts
// 📊 주간 리포트 (매주 월요일 09:00)
// 지난 주 교육 현황, 봇 사용 통계, YouTube 성과 등을 요약

let discordJs: any;
try { discordJs = require("discord.js"); } catch { discordJs = null; }
const { Client, GatewayIntentBits, EmbedBuilder, TextChannel } = discordJs || {};
let Anthropic: any;
try { Anthropic = require("@anthropic-ai/sdk").default; } catch { Anthropic = null; }
import * as fs from "fs";
import * as path from "path";
import { config } from "../utils/config";
import { logger } from "../utils/logger";
import { getAvailableServices } from "../utils/config";
import * as googleService from "../services/google-service";
import * as youtubeService from "../services/youtube-service";

const MOD = "Weekly";
const BRIEFING_CHANNEL_ID = process.env.BRIEFING_CHANNEL_ID || "";
const STATS_PATH = path.join(process.cwd(), "data", "usage-stats.json");

interface WeeklyData {
  periodStart: string;
  periodEnd: string;
  events: any[];
  emailCount: number;
  youtubeStats: any;
  botUsage: BotUsageStats;
}

interface BotUsageStats {
  totalMessages: number;
  toolCalls: Record<string, number>;
  peakHour: number;
  topQueries: string[];
}

// ── 봇 사용 통계 로드 ──
function loadBotStats(): BotUsageStats {
  const defaults: BotUsageStats = {
    totalMessages: 0,
    toolCalls: {},
    peakHour: 10,
    topQueries: [],
  };

  try {
    if (fs.existsSync(STATS_PATH)) {
      const raw = JSON.parse(fs.readFileSync(STATS_PATH, "utf-8"));
      return { ...defaults, ...raw };
    }
  } catch (e: any) { logger.debug?.("Cron", e?.message || "silent error"); }

  return defaults;
}

// ── 지난 주 데이터 수집 ──
async function collectWeeklyData(): Promise<WeeklyData> {
  const now = new Date();
  const lastMonday = new Date(now);
  lastMonday.setDate(now.getDate() - 7 - ((now.getDay() + 6) % 7));
  lastMonday.setHours(0, 0, 0, 0);

  const lastFriday = new Date(lastMonday);
  lastFriday.setDate(lastMonday.getDate() + 4);
  lastFriday.setHours(23, 59, 59, 999);

  const services = getAvailableServices();

  const data: WeeklyData = {
    periodStart: lastMonday.toLocaleDateString("ko-KR"),
    periodEnd: lastFriday.toLocaleDateString("ko-KR"),
    events: [],
    emailCount: 0,
    youtubeStats: null,
    botUsage: loadBotStats(),
  };

  // 지난 주 일정
  if (services.googleCalendar) {
    try {
      data.events = await googleService.calendarListEvents(
        lastMonday.toISOString(),
        lastFriday.toISOString(),
        50
      );
    } catch (e: any) {
      logger.error(MOD, "일정 수집 실패", e.message);
    }
  }

  // 지난 주 메일 수
  if (services.gmail) {
    try {
      const emails = await googleService.gmailSearch(
        `after:${formatDate(lastMonday)} before:${formatDate(lastFriday)}`,
        100
      );
      data.emailCount = emails.length;
    } catch (e: any) {
      logger.error(MOD, "메일 수집 실패", e.message);
    }
  }

  // YouTube 통계
  if (services.youtube) {
    try {
      data.youtubeStats = await youtubeService.getChannelStats();
    } catch (e: any) {
      logger.error(MOD, "YouTube 수집 실패", e.message);
    }
  }

  return data;
}

// ── AI 주간 리포트 생성 ──
async function generateWeeklyReport(data: WeeklyData): Promise<string> {
  const anthropic = new Anthropic({ apiKey: config.anthropic.apiKey });

  const prompt = `당신은 국가기록원 기록관리교육센터의 AI 비서 "기록이"입니다.
아래 데이터를 기반으로 주간 리포트를 작성해주세요.

## 기간
${data.periodStart} ~ ${data.periodEnd}

## 데이터
- 교육/회의 일정: ${data.events.length}건
${data.events.length > 0 ? `  주요 일정: ${JSON.stringify(data.events.slice(0, 10))}` : ""}
- 수신 메일: ${data.emailCount}건
- 봇 사용: ${data.botUsage.totalMessages}회 대화
- 도구 호출: ${JSON.stringify(data.botUsage.toolCalls)}
${data.youtubeStats ? `- YouTube: ${JSON.stringify(data.youtubeStats)}` : ""}

## 작성 규칙
1. Discord 마크다운 형식
2. 핵심 성과와 수치 중심
3. 다음 주 예정된 주요 일정 언급
4. 개선 제안 1~2가지
5. 1500자 이내`;

  const response = await anthropic.messages.create({
    model: config.anthropic.model,
    max_tokens: 1500,
    messages: [{ role: "user", content: prompt }],
  });

  return response.content
    .filter((b: any) => b.type === "text")
    .map((b: any) => b.text)
    .join("\n") || "주간 리포트 생성에 실패했습니다.";
}

// ── 메인 실행 ──
async function main() {
  logger.info(MOD, "📊 주간 리포트 생성 시작");

  if (!BRIEFING_CHANNEL_ID) {
    logger.error(MOD, "BRIEFING_CHANNEL_ID가 설정되지 않았습니다.");
    process.exit(1);
  }

  const client = new Client({
    intents: [GatewayIntentBits.Guilds],
  });

  try {
    await client.login(config.discord.token);

    const channel = await client.channels.fetch(BRIEFING_CHANNEL_ID);
    if (!channel || !("send" in channel)) {
      logger.error(MOD, "채널을 찾을 수 없습니다.");
      process.exit(1);
    }

    const textChannel = channel as any;

    // 데이터 수집
    const data = await collectWeeklyData();

    // AI 리포트 생성
    const report = await generateWeeklyReport(data);

    // 임베드 전송
    const embed = new EmbedBuilder()
      .setTitle(`📊 주간 리포트 (${data.periodStart} ~ ${data.periodEnd})`)
      .setDescription(report.slice(0, 4096))
      .setColor(0x9333ea)
      .addFields(
        { name: "📅 교육/회의", value: `${data.events.length}건`, inline: true },
        { name: "📧 수신 메일", value: `${data.emailCount}건`, inline: true },
        { name: "🤖 봇 대화", value: `${data.botUsage.totalMessages}회`, inline: true }
      )
      .setFooter({ text: "🏛️ 기록관리교육센터 AI 비서 기록이" })
      .setTimestamp();

    await textChannel.send({ embeds: [embed] });

    // 통계 리셋
    resetStats();

    logger.info(MOD, "✅ 주간 리포트 전송 완료");
  } catch (error: any) {
    logger.error(MOD, "주간 리포트 실패", error.message);
  } finally {
    client.destroy();
    process.exit(0);
  }
}

// ── 헬퍼 ──
function formatDate(d: Date): string {
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}`;
}

function resetStats() {
  try {
    const empty: BotUsageStats = {
      totalMessages: 0,
      toolCalls: {},
      peakHour: 0,
      topQueries: [],
    };
    fs.writeFileSync(STATS_PATH, JSON.stringify(empty, null, 2));
  } catch (e: any) { logger.debug?.("Cron", e?.message || "silent error"); }
}

main();
