// src/slash-commands.ts

// Discord Slash Commands

let discord: any;

try { discord = require("discord.js"); } catch { discord = null; }
const { REST, Routes, SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder } = discord || {};
import { config } from "./utils/config";
import { logger } from "./utils/logger";
import { processMessage } from "./ai-engine";
import * as googleService from "./services/google-service";
import { searchLaw, getArticle } from "./services/law-vector-db";
import { getAvailableServices } from "./utils/config";
import { getStats } from "./utils/stats";

const MOD = "Slash";

// ═══════════════════════════════════════
// 슬래시 명령어 정의
// ═══════════════════════════════════════

export const commands = [
  // ── /일정 ──
  new SlashCommandBuilder()
    .setName("일정")
    .setDescription("교육 일정을 조회합니다")
    .addStringOption((opt) =>
      opt
        .setName("기간")
        .setDescription("조회할 기간")
        .setRequired(false)
        .addChoices(
          { name: "오늘", value: "today" },
          { name: "이번 주", value: "this_week" },
          { name: "다음 주", value: "next_week" },
          { name: "이번 달", value: "this_month" }
        )
    )
    .addStringOption((opt) =>
      opt
        .setName("검색어")
        .setDescription("일정 검색 키워드")
        .setRequired(false)
    ),

  // ── /법령 ──
  new SlashCommandBuilder()
    .setName("법령")
    .setDescription("공공기록물관리법을 검색합니다")
    .addStringOption((opt) =>
      opt
        .setName("질문")
        .setDescription("법령 관련 질문 또는 조항번호 (예: 이관 기한, 제26조)")
        .setRequired(true)
    )
    .addStringOption((opt) =>
      opt
        .setName("법원")
        .setDescription("검색 범위")
        .setRequired(false)
        .addChoices(
          { name: "전체", value: "all" },
          { name: "법률", value: "법률" },
          { name: "시행령", value: "시행령" },
          { name: "시행규칙", value: "시행규칙" },
          { name: "지침", value: "지침" }
        )
    ),

  // ── /검색 ──
  new SlashCommandBuilder()
    .setName("검색")
    .setDescription("사내 문서를 통합 검색합니다")
    .addStringOption((opt) =>
      opt
        .setName("키워드")
        .setDescription("검색할 키워드")
        .setRequired(true)
    )
    .addStringOption((opt) =>
      opt
        .setName("범위")
        .setDescription("검색 범위")
        .setRequired(false)
        .addChoices(
          { name: "전체", value: "all" },
          { name: "Notion", value: "notion" },
          { name: "Google Drive", value: "drive" },
          { name: "메일", value: "gmail" }
        )
    ),

  // ── /상태 ──
  new SlashCommandBuilder()
    .setName("상태")
    .setDescription("봇 연동 서비스 및 시스템 상태를 확인합니다"),

  // ── /질문 ──
  new SlashCommandBuilder()
    .setName("질문")
    .setDescription("기록이에게 자유롭게 질문합니다")
    .addStringOption((opt) =>
      opt
        .setName("내용")
        .setDescription("질문 내용")
        .setRequired(true)
    ),

  // ── /브리핑 ──
  new SlashCommandBuilder()
    .setName("브리핑")
    .setDescription("오늘의 브리핑을 수동으로 요청합니다"),

  // ── /교육 ──
  new SlashCommandBuilder()
    .setName("교육")
    .setDescription("교육과정 정보를 조회합니다")
    .addStringOption((opt) =>
      opt.setName("항목").setDescription("조회할 항목").setRequired(false)
        .addChoices(
          { name: "진행 중 과정", value: "current" },
          { name: "신규 과정", value: "new" },
          { name: "수강 현황", value: "status" },
        )
    ),

  // ── /도움말 ──
  new SlashCommandBuilder()
    .setName("도움말")
    .setDescription("기록이 AI 비서 사용법을 안내합니다"),

  // v5.3 → v6.0 신규 명령어
  new SlashCommandBuilder()
    .setName("이관계산")
    .setDescription("기록물 이관 기한을 자동으로 계산합니다")
    .addIntegerOption(opt =>
      opt.setName("생산연도").setDescription("기록물 생산 연도 (예: 2018)").setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName("보존기간").setDescription("보존기간 선택").setRequired(true)
        .addChoices(
          { name: "1년", value: "1년" }, { name: "3년", value: "3년" },
          { name: "5년", value: "5년" }, { name: "10년", value: "10년" },
          { name: "30년", value: "30년" }, { name: "준영구", value: "준영구" },
          { name: "영구", value: "영구" }
        )
    ),

  new SlashCommandBuilder()
    .setName("체크리스트")
    .setDescription("기록관리 업무 체크리스트를 조회합니다")
    .addStringOption(opt =>
      opt.setName("유형").setDescription("조회 유형").setRequired(false)
        .addChoices(
          { name: "이번 달", value: "monthly" },
          { name: "이번 분기", value: "quarterly" },
          { name: "연간", value: "annual" }
        )
    ),

  new SlashCommandBuilder()
    .setName("퀴즈")
    .setDescription("기록관리 법령 퀴즈를 출제합니다")
    .addStringOption(opt =>
      opt.setName("난이도").setDescription("난이도 선택").setRequired(false)
        .addChoices(
          { name: "초급", value: "초급" }, { name: "중급", value: "중급" }, { name: "고급", value: "고급" }
        )
    )
    .addStringOption(opt =>
      opt.setName("카테고리").setDescription("카테고리 선택").setRequired(false)
        .addChoices(
          { name: "이관", value: "이관" }, { name: "보존기간", value: "보존기간" },
          { name: "폐기", value: "폐기" }, { name: "생산", value: "생산" },
          { name: "공개", value: "공개" }, { name: "관련법령", value: "관련법령" }
        )
    )
    .addIntegerOption(opt =>
      opt.setName("문제수").setDescription("출제 문제 수 (기본 5)").setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("알림")
    .setDescription("이관 기한 알림 현황을 조회합니다"),

  new SlashCommandBuilder()
    .setName("벤치마크")
    .setDescription("시스템 성능 벤치마크를 실행합니다"),

  new SlashCommandBuilder()
    .setName("주간리포트")
    .setDescription("이번 주 업무 리포트를 자동 생성합니다"),
];

// ═══════════════════════════════════════
// 슬래시 명령어 등록
// ═══════════════════════════════════════

export async function registerCommands() {
  const rest = new REST({ version: "10" }).setToken(config.discord.token);

  try {
    logger.info(MOD, `${commands.length}개 슬래시 명령어 등록 중...`);

    if (config.discord.guildId) {
      // 특정 서버에 등록 (즉시 반영)
      await rest.put(
        Routes.applicationGuildCommands(
          (await rest.get(Routes.currentApplication()) as any).id,
          config.discord.guildId
        ),
        { body: commands.map((c) => c.toJSON()) }
      );
    } else {
      // 전역 등록 (최대 1시간 소요)
      const app = await rest.get(Routes.currentApplication()) as any;
      await rest.put(Routes.applicationCommands(app.id), {
        body: commands.map((c) => c.toJSON()),
      });
    }

    logger.info(MOD, `✅ ${commands.length}개 슬래시 명령어 등록 완료`);
  } catch (error: any) {
    logger.error(MOD, "슬래시 명령어 등록 실패", error.message);
  }
}

// ═══════════════════════════════════════
// 슬래시 명령어 핸들러
// ═══════════════════════════════════════

export async function handleCommand(interaction: any) {
  const cmd = interaction.commandName;
  logger.info(MOD, `슬래시 명령어: /${cmd}`);

  try {
    switch (cmd) {
      case "일정":
        await handleSchedule(interaction);
        break;
      case "법령":
        await handleLaw(interaction);
        break;
      case "검색":
        await handleSearch(interaction);
        break;
      case "상태":
        await handleStatus(interaction);
        break;
      case "질문":
        await handleQuestion(interaction);
        break;
      case "브리핑":
        await handleBriefing(interaction);
        break;
      case "교육":
        await handleEducation(interaction);
        break;
      case "도움말":
        await handleHelp(interaction);
        break;

      // v6.0 신규 명령어 핸들러
      case "이관계산": {
        const year = interaction.options.getInteger("생산연도")!;
        const period = interaction.options.getString("보존기간")!;
        const { calculateTransfer, formatTransferResult } = await import("./services/transfer-calculator");
        const result = calculateTransfer(year, period as any);
        await interaction.reply({ embeds: [new EmbedBuilder().setTitle("📊 이관 기한 계산 결과").setDescription(formatTransferResult(result)).setColor(result.status === "보존중" ? 0x4CAF50 : result.status === "이관기한경과" ? 0xC62828 : 0xFFA726)] });
        break;
      }
      case "체크리스트": {
        const type = interaction.options.getString("유형") || "monthly";
        const { getMonthlyChecklist, getQuarterlyChecklist, getAnnualCalendar } = await import("./services/checklist-service");
        const content = type === "quarterly" ? getQuarterlyChecklist() : type === "annual" ? getAnnualCalendar() : getMonthlyChecklist();
        await interaction.reply({ embeds: [new EmbedBuilder().setTitle("📋 기록관리 업무 체크리스트").setDescription(content.slice(0, 4000)).setColor(0x2E75B6)] });
        break;
      }
      case "퀴즈": {
        await interaction.deferReply();
        const diff = interaction.options.getString("난이도") as any;
        const cat = interaction.options.getString("카테고리") as any;
        const count = interaction.options.getInteger("문제수") || 5;
        const { generateQuiz, formatQuizQuestion } = await import("./services/quiz-engine-v2");
        const questions = generateQuiz({ difficulty: diff, category: cat, count });
        let text = `🧠 **기록관리 퀴즈** (${questions.length}문제)\n\n`;
        for (let i = 0; i < questions.length; i++) {
          text += formatQuizQuestion(questions[i], i) + "\n";
        }
        text += `\n💡 정답 확인: 문제 번호와 답을 입력하세요 (예: "Q001 정답 3")`;
        await interaction.editReply({ embeds: [new EmbedBuilder().setTitle("🧠 법령 퀴즈").setDescription(text.slice(0, 4000)).setColor(0x7B1FA2)] });
        break;
      }
      case "알림": {
        const { getAlertHistory, formatAlertsForDiscord } = await import("./services/alert-engine");
        const alerts = getAlertHistory(10);
        const msg = alerts.length > 0 ? formatAlertsForDiscord(alerts) : "✅ 등록된 이관 알림이 없습니다.\n`/이관계산`으로 기록물을 등록하면 자동 알림을 받을 수 있습니다.";
        await interaction.reply({ embeds: [new EmbedBuilder().setTitle("🔔 이관 기한 알림").setDescription(msg.slice(0, 4000)).setColor(0xEF6C00)] });
        break;
      }
      case "벤치마크": {
        await interaction.deferReply();
        const { runBenchmarkSuite } = await import("./services/benchmark-v2");
        const result = await runBenchmarkSuite();
        await interaction.editReply({ embeds: [new EmbedBuilder().setTitle(`🏋️ 벤치마크 결과 (${result.score}점)`).setDescription(result.report.slice(0, 4000)).setColor(result.score >= 80 ? 0x4CAF50 : result.score >= 50 ? 0xFFA726 : 0xC62828)] });
        break;
      }
      case "주간리포트": {
        const { generateWeeklyReport } = await import("./services/weekly-report");
        const report = generateWeeklyReport();
        await interaction.reply({ embeds: [new EmbedBuilder().setTitle("📈 주간 업무 리포트").setDescription(report.slice(0, 4000)).setColor(0x1E3A5F)] });
        break;
      }

      default:
        await interaction.reply("❓ 알 수 없는 명령어입니다.");
    }
  } catch (error: any) {
    logger.error(MOD, `/${cmd} 처리 실패`, error.message);
    const reply = { content: "⚠️ 처리 중 오류가 발생했습니다.", ephemeral: true };
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(reply);
    } else {
      await interaction.reply(reply);
    }
  }
}

// ── /일정 핸들러 ──
async function handleSchedule(interaction: any) {
  await interaction.deferReply();

  const period = interaction.options.getString("기간") || "this_week";
  const keyword = interaction.options.getString("검색어");

  const services = getAvailableServices();
  if (!services.googleCalendar) {
    await interaction.editReply("❌ Google Calendar가 연동되지 않았습니다. `google-auth.bat`을 실행해주세요.");
    return;
  }

  // 기간 계산
  const now = new Date();
  let timeMin: Date, timeMax: Date, periodLabel: string;

  switch (period) {
    case "today":
      timeMin = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      timeMax = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
      periodLabel = "오늘";
      break;
    case "next_week":
      const nextMon = new Date(now);
      nextMon.setDate(now.getDate() + (8 - now.getDay()) % 7);
      nextMon.setHours(0, 0, 0, 0);
      const nextFri = new Date(nextMon);
      nextFri.setDate(nextMon.getDate() + 4);
      nextFri.setHours(23, 59, 59);
      timeMin = nextMon;
      timeMax = nextFri;
      periodLabel = "다음 주";
      break;
    case "this_month":
      timeMin = new Date(now.getFullYear(), now.getMonth(), 1);
      timeMax = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
      periodLabel = "이번 달";
      break;
    default: // this_week
      const mon = new Date(now);
      mon.setDate(now.getDate() - ((now.getDay() + 6) % 7));
      mon.setHours(0, 0, 0, 0);
      const fri = new Date(mon);
      fri.setDate(mon.getDate() + 4);
      fri.setHours(23, 59, 59);
      timeMin = mon;
      timeMax = fri;
      periodLabel = "이번 주";
  }

  let events;
  if (keyword) {
    events = await googleService.calendarSearch(keyword, 20);
    periodLabel = `"${keyword}" 검색 결과`;
  } else {
    events = await googleService.calendarListEvents(timeMin.toISOString(), timeMax.toISOString(), 20);
  }

  if (events.length === 0) {
    await interaction.editReply(`📅 ${periodLabel} 일정이 없습니다.`);
    return;
  }

  const embed = new EmbedBuilder()
    .setTitle(`📅 ${periodLabel} 일정 (${events.length}건)`)
    .setColor(0x1e40af)
    .setDescription(
      events
        .map((e: any) => {
          const date = new Date(e.start).toLocaleDateString("ko-KR", {
            month: "short",
            day: "numeric",
            weekday: "short",
          });
          const time = new Date(e.start).toLocaleTimeString("ko-KR", {
            hour: "2-digit",
            minute: "2-digit",
          });
          const loc = e.location ? ` 📍 ${e.location}` : "";
          return `**${date} ${time}** — ${e.title}${loc}`;
        })
        .join("\n")
    )
    .setTimestamp();

  await interaction.editReply({ embeds: [embed] });
}

// ── /법령 핸들러 ──
async function handleLaw(interaction: any) {
  await interaction.deferReply();

  const query = interaction.options.getString("질문", true);
  const source = interaction.options.getString("법원");

  // 조항번호 직접 조회 시도
  const articleMatch = query.match(/제(\d+)조/);
  if (articleMatch) {
    const article = getArticle(`제${articleMatch[1]}조`, source || undefined);
    if (article) {
      const embed = new EmbedBuilder()
        .setTitle(`📚 [${article.source}] ${article.article} ${article.title}`)
        .setDescription(article.content)
        .setColor(0x059669)
        .setFooter({ text: "공공기록물 관리에 관한 법률" });

      await interaction.editReply({ embeds: [embed] });
      return;
    }
  }

  // 의미 검색
  const results = searchLaw(query, 3);

  if (results.length === 0) {
    await interaction.editReply(`❌ "${query}" 관련 법령을 찾을 수 없습니다.`);
    return;
  }

  const embed = new EmbedBuilder()
    .setTitle(`📚 "${query}" 법령 검색 결과`)
    .setColor(0x059669)
    .setDescription(
      results
        .map(
          (r) =>
            `**[${r.source}] ${r.article} ${r.title}**\n${r.content.slice(0, 200)}...`
        )
        .join("\n\n")
    )
    .setFooter({ text: "공공기록물법 + 시행령 + 시행규칙 + 2025 지침" });

  await interaction.editReply({ embeds: [embed] });
}

// ── /검색 핸들러 ──
async function handleSearch(interaction: any) {
  await interaction.deferReply();

  const keyword = interaction.options.getString("키워드", true);
  const scope = interaction.options.getString("범위") || "all";

  // AI 엔진에 위임 (도구 자동 선택)
  let prompt = `"${keyword}" 검색해줘.`;
  if (scope === "notion") prompt = `Notion에서 "${keyword}" 검색해줘.`;
  else if (scope === "drive") prompt = `Google Drive에서 "${keyword}" 검색해줘.`;
  else if (scope === "gmail") prompt = `Gmail에서 "${keyword}" 관련 메일 검색해줘.`;

  const response = await processMessage(interaction.channelId, prompt);

  if (response.length > 2000) {
    await interaction.editReply(response.slice(0, 1990) + "...");
  } else {
    await interaction.editReply(response);
  }
}

// ── /상태 핸들러 ──
async function handleStatus(interaction: any) {
  const services = getAvailableServices();
  const usage = getStats();

  const embed = new EmbedBuilder()
    .setTitle("🏛️ 기록이 시스템 상태")
    .setColor(0x1e40af)
    .addFields(
      ...Object.entries(services).map(([name, ok]) => ({
        name: serviceLabel(name),
        value: ok ? "✅ 연결됨" : "❌ 미연결",
        inline: true,
      })),
      { name: "─", value: "─", inline: false },
      { name: "🤖 총 대화", value: `${usage.totalMessages}회`, inline: true },
      { name: "🔧 도구 호출", value: `${Object.values(usage.toolCalls).reduce((s: number, v: any) => s + (v as number), 0)}회`, inline: true },
      { name: "⏰ 피크 시간", value: `${usage.peakHour}시`, inline: true }
    )
    .setFooter({ text: `AI: Claude ${config.anthropic.model}` })
    .setTimestamp();

  await interaction.reply({ embeds: [embed] });
}

// ── /질문 핸들러 ──
async function handleQuestion(interaction: any) {
  await interaction.deferReply();

  const question = interaction.options.getString("내용", true);
  const response = await processMessage(interaction.channelId, question);

  if (response.length > 2000) {
    await interaction.editReply(response.slice(0, 1990) + "...");
  } else {
    await interaction.editReply(response);
  }
}

// ── /브리핑 핸들러 ──
async function handleBriefing(interaction: any) {
  await interaction.deferReply();

  const response = await processMessage(
    interaction.channelId,
    "오늘 아침 브리핑을 해줘. 오늘 일정, 미확인 메일, 주요 업무사항을 정리해줘."
  );

  await interaction.editReply(response);
}

// ── 헬퍼 ──
function serviceLabel(name: string): string {
  const map: Record<string, string> = {
    notion: "📝 Notion",
    googleDrive: "📁 Drive",
    gmail: "📧 Gmail",
    googleCalendar: "📅 Calendar",
    youtube: "🎬 YouTube",
    lawRag: "📚 법령DB",
    slack: "💬 Slack",
    kakao: "💬 카카오톡",
  };
  return map[name] || name;
}

// ── /교육 핸들러 ──
async function handleEducation(interaction: any) {
  await interaction.deferReply();
  const item = interaction.options.getString("항목") || "current";

  const response = await processMessage(
    interaction.channelId,
    item === "current" ? "현재 진행 중인 교육과정 알려줘" :
    item === "new" ? "신규 교육과정 안내해줘" :
    "수강 현황 알려줘"
  );

  const embed = new EmbedBuilder()
    .setTitle("🎓 교육과정 정보")
    .setDescription(response.slice(0, 4000))
    .setColor(0x2E75B6)
    .setTimestamp();

  await interaction.editReply({ embeds: [embed] });
}

// ── /도움말 핸들러 ──
async function handleHelp(interaction: any) {
  const embed = new EmbedBuilder()
    .setTitle("🏛️ 기록이 AI 비서 — 도움말")
    .setDescription("국가기록원 기록관리교육센터 AI 비서입니다.")
    .addFields(
      { name: "💬 대화", value: "채널에서 기록이를 멘션하거나 DM으로 질문하세요.", inline: false },
      { name: "/법령 <질문>", value: "공공기록물법 68조항 검색 (예: /법령 이관 기한)", inline: true },
      { name: "/일정", value: "교육 일정 조회", inline: true },
      { name: "/검색 <키워드>", value: "문서 통합 검색 (Notion+Drive)", inline: true },
      { name: "/교육", value: "교육과정 정보 조회", inline: true },
      { name: "/상태", value: "시스템 상태 확인", inline: true },
      { name: "/브리핑", value: "오늘의 브리핑", inline: true },
      { name: "/질문 <내용>", value: "AI에게 자유 질문", inline: true },
    )
    .setColor(0x1E3A5F)
    .setFooter({ text: "기록이 v4.7 | 도구 23개 | 법령 68조항" })
    .setTimestamp();

  await interaction.reply({ embeds: [embed] });
}
