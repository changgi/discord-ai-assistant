// src/slack-bot.ts
// 💬 Slack 봇 어댑터 (Socket Mode)
// Discord와 동일한 AI 엔진을 Slack에서도 사용
//
// 필요 패키지: npm install @slack/bolt
// 환경변수: SLACK_BOT_TOKEN, SLACK_APP_TOKEN, SLACK_SIGNING_SECRET

import { logger } from "./utils/logger";
import { processMessage, clearHistory } from "./ai-engine";

const MOD = "Slack";

let slackApp: any = null;

export async function startSlackBot() {
  const token = process.env.SLACK_BOT_TOKEN;
  const appToken = process.env.SLACK_APP_TOKEN;
  const signingSecret = process.env.SLACK_SIGNING_SECRET;

  if (!token || !appToken) {
    logger.info(MOD, "Slack 토큰 미설정 - Slack 봇 비활성화");
    return null;
  }

  try {
    // 동적 import (선택적 의존성)
    const { App } = await import("@slack/bolt");

    slackApp = new App({
      token,
      appToken,
      signingSecret: signingSecret || undefined,
      socketMode: true,
    });

    // ── 앱 멘션 ──
    slackApp.event("app_mention", async ({ event, say }: any) => {
      const text = event.text.replace(/<@[A-Z0-9]+>/g, "").trim();

      if (!text) {
        await say("안녕하세요! 🏛️ 기록관리교육센터 AI 비서 *기록이*입니다. 무엇을 도와드릴까요?");
        return;
      }

      try {
        logger.info(MOD, `메시지: "${text.slice(0, 80)}"`);
        const response = await processMessage(`slack-${event.channel}`, text);

        // Slack 메시지 길이 제한 (4000자)
        if (response.length <= 3900) {
          await say({ text: response, thread_ts: event.thread_ts || event.ts });
        } else {
          const chunks = splitText(response, 3800);
          for (const chunk of chunks) {
            await say({ text: chunk, thread_ts: event.thread_ts || event.ts });
          }
        }
      } catch (error: any) {
        logger.error(MOD, "처리 실패", error.message);
        await say({ text: "⚠️ 처리 중 오류가 발생했습니다.", thread_ts: event.ts });
      }
    });

    // ── DM ──
    slackApp.event("message", async ({ event, say }: any) => {
      // DM만 처리 (채널 메시지는 멘션으로)
      if (event.channel_type !== "im" || event.bot_id) return;

      const text = event.text?.trim();
      if (!text) return;

      if (text === "초기화" || text === "reset") {
        clearHistory(`slack-${event.channel}`);
        await say("🔄 대화가 초기화되었습니다.");
        return;
      }

      try {
        const response = await processMessage(`slack-${event.channel}`, text);
        await say(response.slice(0, 3900));
      } catch (error: any) {
        logger.error(MOD, "DM 처리 실패", error.message);
        await say("⚠️ 처리 중 오류가 발생했습니다.");
      }
    });

    // ── 슬래시 명령어 ──
    slackApp.command("/법령", async ({ command, ack, respond }: any) => {
      await ack();
      const query = command.text?.trim();
      if (!query) {
        await respond("사용법: `/법령 이관 기한` 또는 `/법령 제26조`");
        return;
      }
      const response = await processMessage(`slack-${command.channel_id}`, `법령 검색: ${query}`);
      await respond(response.slice(0, 3900));
    });

    slackApp.command("/일정", async ({ command, ack, respond }: any) => {
      await ack();
      const query = command.text?.trim() || "이번 주 일정";
      const response = await processMessage(`slack-${command.channel_id}`, `${query} 알려줘`);
      await respond(response.slice(0, 3900));
    });

    slackApp.command("/검색", async ({ command, ack, respond }: any) => {
      await ack();
      const query = command.text?.trim();
      if (!query) {
        await respond("사용법: `/검색 주간회의록`");
        return;
      }
      const response = await processMessage(`slack-${command.channel_id}`, `검색: ${query}`);
      await respond(response.slice(0, 3900));
    });

    await slackApp.start();
    logger.info(MOD, "✅ Slack 봇 시작 완료 (Socket Mode)");
    return slackApp;

  } catch (error: any) {
    logger.error(MOD, `Slack 봇 시작 실패: ${error.message}`);
    logger.info(MOD, "npm install @slack/bolt 실행 필요할 수 있습니다.");
    return null;
  }
}

function splitText(text: string, maxLen: number): string[] {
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
