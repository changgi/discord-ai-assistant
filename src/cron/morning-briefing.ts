// src/cron/morning-briefing.ts
// 🌅 매일 아침 자동 브리핑 (평일 08:00)
// Discord 채널에 오늘의 교육 일정, 미확인 메일, 최근 문서 변경사항을 요약 전송

let discordJs: any;
try { discordJs = require("discord.js"); } catch { discordJs = null; }
const { Client, GatewayIntentBits, EmbedBuilder, TextChannel } = discordJs || {};
let Anthropic: any;
try { Anthropic = require("@anthropic-ai/sdk").default; } catch { Anthropic = null; }
import { config } from "../utils/config";
import { logger } from "../utils/logger";
import { getAvailableServices } from "../utils/config";
import * as googleService from "../services/google-service";
import * as notionService from "../services/notion-service";
import * as youtubeService from "../services/youtube-service";

const MOD = "Briefing";

// 브리핑 전송 대상 채널 ID (.env에서 설정)
const BRIEFING_CHANNEL_ID = process.env.BRIEFING_CHANNEL_ID || "";

interface BriefingData {
  date: string;
  dayOfWeek: string;
  todayEvents: any[];
  weekEvents: any[];
  recentEmails: any[];
  recentDocs: any[];
  channelStats: any;
}

// ── 데이터 수집 ──
async function collectBriefingData(): Promise<BriefingData> {
  const now = new Date();
  const koDate = now.toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const koDow = now.toLocaleDateString("ko-KR", { weekday: "long" });

  const services = getAvailableServices();
  const data: BriefingData = {
    date: koDate,
    dayOfWeek: koDow,
    todayEvents: [],
    weekEvents: [],
    recentEmails: [],
    recentDocs: [],
    channelStats: null,
  };

  // ── 오늘 일정 ──
  if (services.googleCalendar) {
    try {
      const todayStart = new Date(now);
      todayStart.setHours(0, 0, 0, 0);
      const todayEnd = new Date(now);
      todayEnd.setHours(23, 59, 59, 999);

      data.todayEvents = await googleService.calendarListEvents(
        todayStart.toISOString(),
        todayEnd.toISOString(),
        20
      );

      // 이번 주 남은 일정
      const weekEnd = new Date(now);
      weekEnd.setDate(weekEnd.getDate() + (5 - weekEnd.getDay())); // 금요일까지
      weekEnd.setHours(23, 59, 59, 999);

      if (weekEnd > todayEnd) {
        const tomorrowStart = new Date(todayEnd);
        tomorrowStart.setDate(tomorrowStart.getDate() + 1);
        tomorrowStart.setHours(0, 0, 0, 0);

        data.weekEvents = await googleService.calendarListEvents(
          tomorrowStart.toISOString(),
          weekEnd.toISOString(),
          20
        );
      }

      logger.info(MOD, `일정 수집: 오늘 ${data.todayEvents.length}건, 이번 주 ${data.weekEvents.length}건`);
    } catch (e: any) {
      logger.error(MOD, "일정 수집 실패", e.message);
    }
  }

  // ── 최근 메일 (오늘 수신) ──
  if (services.gmail) {
    try {
      const todayStr = now.toISOString().slice(0, 10).replace(/-/g, "/");
      data.recentEmails = await googleService.gmailSearch(
        `after:${todayStr} is:unread`,
        10
      );
      logger.info(MOD, `미확인 메일: ${data.recentEmails.length}건`);
    } catch (e: any) {
      logger.error(MOD, "메일 수집 실패", e.message);
    }
  }

  // ── 최근 변경 문서 (Notion) ──
  if (services.notion) {
    try {
      data.recentDocs = await notionService.searchPages("", 5);
      logger.info(MOD, `최근 변경 문서: ${data.recentDocs.length}건`);
    } catch (e: any) {
      logger.error(MOD, "문서 수집 실패", e.message);
    }
  }

  // ── YouTube 채널 통계 ──
  if (services.youtube) {
    try {
      data.channelStats = await youtubeService.getChannelStats();
    } catch (e: any) {
      logger.error(MOD, "YouTube 통계 수집 실패", e.message);
    }
  }

  return data;
}

// ── Claude로 브리핑 요약 생성 ──
async function generateBriefingSummary(data: BriefingData): Promise<string> {
  const anthropic = new Anthropic({ apiKey: config.anthropic.apiKey });

  const prompt = `당신은 국가기록원 기록관리교육센터의 AI 비서 "기록이"입니다.
아래 데이터를 기반으로 오늘의 아침 브리핑을 작성해주세요.

## 데이터
- 날짜: ${data.date} (${data.dayOfWeek})
- 오늘 일정 (${data.todayEvents.length}건): ${JSON.stringify(data.todayEvents.slice(0, 10))}
- 이번 주 남은 일정 (${data.weekEvents.length}건): ${JSON.stringify(data.weekEvents.slice(0, 10))}
- 미확인 메일 (${data.recentEmails.length}건): ${JSON.stringify(data.recentEmails.slice(0, 5))}
- 최근 변경 문서 (${data.recentDocs.length}건): ${JSON.stringify(data.recentDocs.slice(0, 5))}
${data.channelStats ? `- YouTube 채널: ${JSON.stringify(data.channelStats)}` : ""}

## 작성 규칙
1. Discord 마크다운 형식으로 작성
2. 간결하되 핵심 정보를 놓치지 않게
3. 일정은 시간순으로 정리
4. 중요도가 높은 항목에 🔴 표시
5. 격려나 응원의 한마디로 마무리
6. 전체 1500자 이내`;

  const response = await anthropic.messages.create({
    model: config.anthropic.model,
    max_tokens: 1500,
    messages: [{ role: "user", content: prompt }],
  });

  const text = response.content
    .filter((b: any) => b.type === "text")
    .map((b: any) => b.text)
    .join("\n");

  return text || "브리핑 생성에 실패했습니다.";
}

// ── 브리핑 임베드 생성 ──
function createBriefingEmbed(data: BriefingData, summary: string): any[] {
  const embeds: any[] = [];

  // 메인 브리핑
  const mainEmbed = new EmbedBuilder()
    .setTitle(`🌅 ${data.date} (${data.dayOfWeek}) 아침 브리핑`)
    .setDescription(summary.slice(0, 4096))
    .setColor(0x1e40af)
    .setFooter({ text: "🏛️ 기록관리교육센터 AI 비서 기록이" })
    .setTimestamp();

  embeds.push(mainEmbed);

  // 통계 요약 임베드
  const statsEmbed = new EmbedBuilder()
    .setTitle("📊 오늘의 숫자")
    .setColor(0x059669)
    .addFields(
      {
        name: "📅 오늘 일정",
        value: `${data.todayEvents.length}건`,
        inline: true,
      },
      {
        name: "📅 이번 주 남은 일정",
        value: `${data.weekEvents.length}건`,
        inline: true,
      },
      {
        name: "📧 미확인 메일",
        value: `${data.recentEmails.length}건`,
        inline: true,
      },
      {
        name: "📄 최근 변경 문서",
        value: `${data.recentDocs.length}건`,
        inline: true,
      }
    );

  if (data.channelStats && !data.channelStats.error) {
    statsEmbed.addFields(
      {
        name: "🎬 YouTube 구독자",
        value: `${data.channelStats.subscribers?.toLocaleString() || "N/A"}명`,
        inline: true,
      },
      {
        name: "🎬 총 조회수",
        value: `${data.channelStats.totalViews?.toLocaleString() || "N/A"}회`,
        inline: true,
      }
    );
  }

  embeds.push(statsEmbed);

  return embeds;
}

// ── 메인 실행 ──
async function main() {
  logger.info(MOD, "🌅 아침 브리핑 시작");

  if (!BRIEFING_CHANNEL_ID) {
    logger.error(MOD, "BRIEFING_CHANNEL_ID가 설정되지 않았습니다.");
    process.exit(1);
  }

  // Discord 클라이언트 초기화
  const client = new Client({
    intents: [GatewayIntentBits.Guilds],
  });

  try {
    await client.login(config.discord.token);
    logger.info(MOD, "Discord 로그인 완료");

    // 채널 가져오기
    const channel = await client.channels.fetch(BRIEFING_CHANNEL_ID);
    if (!channel || !("send" in channel)) {
      logger.error(MOD, "채널을 찾을 수 없거나 메시지를 보낼 수 없습니다.");
      process.exit(1);
    }

    const textChannel = channel as any;

    // 데이터 수집
    const data = await collectBriefingData();

    // AI 브리핑 생성
    const summary = await generateBriefingSummary(data);

    // 임베드 생성 & 전송
    const embeds = createBriefingEmbed(data, summary);
    await textChannel.send({ embeds });

    logger.info(MOD, "✅ 아침 브리핑 전송 완료");
  } catch (error: any) {
    logger.error(MOD, "브리핑 실패", error.message);
  } finally {
    client.destroy();
    process.exit(0);
  }
}

main();
