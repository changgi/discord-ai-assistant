// src/bot.ts

// Discord 봇 초기화 및 메시지 핸들러

let discord: any;

try { discord = require("discord.js"); } catch { discord = null; }
const { Client, GatewayIntentBits, Events, ActivityType, Interaction, Message, EmbedBuilder } = discord || {};
import { config } from "./utils/config";
import { logger } from "./utils/logger";
import { processMessage, clearHistory } from "./ai-engine";
import { getAvailableServices } from "./utils/config";
import { registerCommands, handleCommand } from "./slash-commands";

const MOD = "Bot";

export function createBot(): any {
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.DirectMessages,
    ],
  });

  // ── 봇 준비 완료 ──
  client.once(Events.ClientReady, async (c: any) => {
    logger.info(MOD, `✅ ${c.user.tag} 로그인 완료!`);

    // 슬래시 명령어 등록
    await registerCommands();

    // 활동 상태 설정
    c.user.setActivity("기록관리 업무 지원 중 📚 | /도움", {
      type: ActivityType.Custom,
    });

    // 연동 서비스 상태 출력
    const services = getAvailableServices();
    const status = Object.entries(services)
      .map(([name, ok]) => `  ${ok ? "✅" : "❌"} ${name}`)
      .join("\n");
    logger.info(MOD, `연동 서비스 상태:\n${status}`);
  });

  // ── 슬래시 명령어 처리 ──
  client.on(Events.InteractionCreate, async ( interaction: any) => {
    if (!interaction.isChatInputCommand()) return;
    await handleCommand(interaction);
  });

  // ── 메시지 처리 ──
  client.on(Events.MessageCreate, async ( message: any) => {
    // 봇 자신의 메시지 무시
    if (message.author.bot) return;

    // 봇 멘션 또는 DM인 경우에만 응답
    const isMentioned = message.mentions.has(client.user!);
    const isDM = !message.guild;

    if (!isMentioned && !isDM) return;

    // 메시지에서 봇 멘션 제거
    let userMessage = message.content
      .replace(/<@!?\d+>/g, "")
      .trim();

    if (!userMessage) {
      await message.reply("안녕하세요! 🏛️ 기록관리교육센터 AI 비서 **기록이**입니다. 무엇을 도와드릴까요?");
      return;
    }

    // ── 특수 명령어 ──
    if (userMessage === "!초기화" || userMessage === "!reset") {
      clearHistory(message.channelId);
      await message.reply("🔄 대화가 초기화되었습니다.");
      return;
    }

    if (userMessage === "!상태" || userMessage === "!status") {
      const services = getAvailableServices();
      const embed = new EmbedBuilder()
        .setTitle("🏛️ 기록이 - 시스템 상태")
        .setColor(0x1e40af)
        .addFields(
          ...Object.entries(services).map(([name, ok]) => ({
            name: serviceNameKr(name),
            value: ok ? "✅ 연결됨" : "❌ 미연결",
            inline: true,
          }))
        )
        .setFooter({ text: `AI: Claude (${config.anthropic.model})` })
        .setTimestamp();

      await message.reply({ embeds: [embed] });
      return;
    }

    if (userMessage === "!도움" || userMessage === "!help") {
      const embed = new EmbedBuilder()
        .setTitle("🏛️ 기록이 사용 가이드")
        .setColor(0x059669)
        .setDescription("저를 멘션(@기록이)하고 질문해 주세요!")
        .addFields(
          {
            name: "📅 일정",
            value: "`이번 주 교육 일정`, `다음 주 회의`",
            inline: false,
          },
          {
            name: "📄 문서 검색",
            value: "`주간회의록 찾아줘`, `교육과정 기획서`",
            inline: false,
          },
          {
            name: "📧 메일",
            value: "`교육신청 메일 찾아줘`, `이번 달 협조 공문`",
            inline: false,
          },
          {
            name: "📚 법령",
            value: "`기록물 이관 기한`, `제26조 설명해줘`, `폐기 절차`",
            inline: false,
          },
          {
            name: "🎬 영상",
            value: "`기록관리 교육 영상 검색`, `채널 통계`",
            inline: false,
          },
          {
            name: "⚙️ 관리",
            value: "`!초기화` 대화 리셋 | `!상태` 연동 현황 | `!도움` 이 가이드",
            inline: false,
          }
        )
        .setFooter({ text: "국가기록원 기록관리교육센터 AI 비서" });

      await message.reply({ embeds: [embed] });
      return;
    }

    // ── AI 응답 생성 ──
    try {
      // 타이핑 표시
      const channel = message.channel as any;
      await channel.sendTyping();

      // 타이핑 유지 (긴 처리 대비)
      const typingInterval = setInterval(() => {
        channel.sendTyping().catch(() => {});  // nextsast:ignore KR-GOV-KISA-4-03-EXCEPT-001 — 의도적으로 무시하는 정리 경로 catch
      }, 5000);

      const response = await processMessage(message.channelId, userMessage);

      clearInterval(typingInterval);

      // Discord 메시지 길이 제한 (2000자) 처리
      if (response.length <= 2000) {
        await message.reply(response);
      } else {
        // 청크 분할
        const chunks = splitMessage(response, 1900);
        for (let i = 0; i < chunks.length; i++) {
          if (i === 0) {
            await message.reply(chunks[i]);
          } else {
            await channel.send(chunks[i]);
          }
        }
      }
    } catch (error: any) {
      logger.error(MOD, "메시지 처리 실패", error.message);

      await message.reply(
        "⚠️ 죄송합니다, 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요."
      );
    }
  });

  return client;
}

// ── 헬퍼 ──
function serviceNameKr(name: string): string {
  const map: Record<string, string> = {
    notion: "📝 Notion",
    googleDrive: "📁 Google Drive",
    gmail: "📧 Gmail",
    googleCalendar: "📅 Google Calendar",
    youtube: "🎬 YouTube",
    lawRag: "📚 법령 DB",
  };
  return map[name] || name;
}

function splitMessage(text: string, maxLen: number): string[] {
  const chunks: string[] = [];
  let current = "";

  for (const line of text.split("\n")) {
    if ((current + "\n" + line).length > maxLen) {
      if (current) chunks.push(current);
      current = line;
    } else {
      current = current ? current + "\n" + line : line;
    }
  }
  if (current) chunks.push(current);

  return chunks;
}
