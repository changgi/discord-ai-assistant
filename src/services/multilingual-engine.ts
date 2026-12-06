// src/services/multilingual-engine.ts
// 다국어 응답 엔진 — 한/영/일 자동 감지 + 번역 응답

import { logger } from "../utils/logger";

const MOD = "Multilingual";

type Language = "ko" | "en" | "ja";

interface I18nEntry {
  ko: string; en: string; ja: string;
}

// ── 언어 감지 ──
export function detectLanguage(text: string): Language {
  const jaPattern = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/;
  const koPattern = /[\uAC00-\uD7AF\u1100-\u11FF]/;
  const enPattern = /^[a-zA-Z0-9\s.,!?'"()\-:;@#$%&*]+$/;

  const koCount = (text.match(/[\uAC00-\uD7AF]/g) || []).length;
  const jaCount = (text.match(/[\u3040-\u309F\u30A0-\u30FF]/g) || []).length;
  const enCount = (text.match(/[a-zA-Z]/g) || []).length;

  if (koCount > jaCount && koCount > enCount) return "ko";
  if (jaCount > koCount && jaCount > enCount) return "ja";
  if (enCount > koCount) return "en";
  return "ko"; // 기본
}

// ── 핵심 UI 메시지 사전 ──
const MESSAGES: Record<string, I18nEntry> = {
  welcome: {
    ko: "안녕하세요! 기록관리교육센터 AI 비서 '기록이'입니다 🏛️",
    en: "Hello! I'm 'Girogi', the AI assistant for the Records Management Education Center 🏛️",
    ja: "こんにちは！記録管理教育センターAIアシスタント「記録イ」です 🏛️",
  },
  help: {
    ko: "무엇을 도와드릴까요? 법령 검색, 교육 안내, 퀴즈 등을 지원합니다.",
    en: "How can I help? I support legal search, education guidance, quizzes and more.",
    ja: "何をお手伝いしましょうか？法令検索、教育案内、クイズなどをサポートします。",
  },
  notFound: {
    ko: "검색 결과가 없습니다. 다른 키워드로 시도해주세요.",
    en: "No results found. Please try different keywords.",
    ja: "検索結果がありません。他のキーワードでお試しください。",
  },
  error: {
    ko: "오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
    en: "An error occurred. Please try again later.",
    ja: "エラーが発生しました。しばらくしてからもう一度お試しください。",
  },
  quizCorrect: {
    ko: "✅ 정답입니다!",
    en: "✅ Correct!",
    ja: "✅ 正解です！",
  },
  quizWrong: {
    ko: "❌ 오답입니다.",
    en: "❌ Incorrect.",
    ja: "❌ 不正解です。",
  },
};

// ── 기록관리 핵심 용어 번역 사전 ──
const TERMS: Record<string, I18nEntry> = {
  이관: { ko:"이관", en:"Transfer", ja:"移管" },
  폐기: { ko:"폐기", en:"Disposal/Destruction", ja:"廃棄" },
  보존기간: { ko:"보존기간", en:"Retention Period", ja:"保存期間" },
  기록물: { ko:"기록물", en:"Records", ja:"記録物" },
  기록관: { ko:"기록관", en:"Records Center", ja:"記録館" },
  전문요원: { ko:"기록물관리 전문요원", en:"Records Management Specialist", ja:"記録管理専門要員" },
  기준표: { ko:"기록관리기준표", en:"Records Schedule", ja:"記録管理基準表" },
  편철: { ko:"편철", en:"Filing", ja:"編綴" },
  비공개: { ko:"비공개", en:"Non-disclosure", ja:"非公開" },
  생산현황통보: { ko:"생산현황통보", en:"Production Status Report", ja:"生産現況通報" },
  메타데이터: { ko:"메타데이터", en:"Metadata", ja:"メタデータ" },
  진본성: { ko:"진본성", en:"Authenticity", ja:"真正性" },
  무결성: { ko:"무결성", en:"Integrity", ja:"完全性" },
};

export function getMessage(key: string, lang?: Language): string {
  const l = lang || "ko";
  return MESSAGES[key]?.[l] || MESSAGES[key]?.ko || key;
}

export function translateTerm(term: string, targetLang: Language): string {
  const entry = TERMS[term];
  if (entry) return entry[targetLang];
  // 역방향 검색
  for (const [, val] of Object.entries(TERMS)) {
    if (val.en.toLowerCase() === term.toLowerCase()) return val[targetLang];
    if (val.ja === term) return val[targetLang];
  }
  return term;
}

export function listTerms(lang: Language): string {
  let text = lang === "ko" ? "📖 **기록관리 용어 번역**\n" :
             lang === "en" ? "📖 **Records Management Terms**\n" :
             "📖 **記録管理用語**\n";
  text += "━━━━━━━━━━━━━━━━━━━━━━━━\n\n";
  for (const [key, val] of Object.entries(TERMS)) {
    text += `  ${val.ko} | ${val.en} | ${val.ja}\n`;
  }
  return text;
}

export function getMultilingualStats() {
  return { messages: Object.keys(MESSAGES).length, terms: Object.keys(TERMS).length, languages: 3 };
}

logger.info(MOD, `다국어 엔진: ${Object.keys(MESSAGES).length}메시지, ${Object.keys(TERMS).length}용어, 3언어`);
