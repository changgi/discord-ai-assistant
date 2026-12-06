// src/services/i18n-service.ts
// 🌐 다국어 지원 서비스
// 한국어/영어/일본어/중국어 자동 감지 + 응답 번역

import { logger } from "../utils/logger";

const MOD = "i18n";

export type Language = "ko" | "en" | "ja" | "zh";

interface LanguageInfo {
  code: Language;
  name: string;
  nativeName: string;
  greeting: string;
}

export const LANGUAGES: Record<Language, LanguageInfo> = {
  ko: { code: "ko", name: "Korean", nativeName: "한국어", greeting: "안녕하세요! 기록관리교육센터 AI 비서 기록이입니다." },
  en: { code: "en", name: "English", nativeName: "English", greeting: "Hello! I'm Girogie, the AI assistant for the Records Management Education Center." },
  ja: { code: "ja", name: "Japanese", nativeName: "日本語", greeting: "こんにちは！記録管理教育センターのAIアシスタント「ギロギ」です。" },
  zh: { code: "zh", name: "Chinese", nativeName: "中文", greeting: "您好！我是国家档案馆记录管理教育中心的AI助手「记录仪」。" },
};

// ── 언어 자동 감지 (유니코드 범위 기반) ──
export function detectLanguage(text: string): Language {
  const cleaned = text.replace(/[\s\d\p{P}]/gu, "");
  if (!cleaned) return "ko";

  let ko = 0, en = 0, ja = 0, zh = 0;

  for (const char of cleaned) {
    const code = char.codePointAt(0) || 0;

    // 한글
    if ((code >= 0xAC00 && code <= 0xD7AF) || (code >= 0x3130 && code <= 0x318F)) {
      ko++;
    }
    // 히라가나 + 가타카나
    else if ((code >= 0x3040 && code <= 0x309F) || (code >= 0x30A0 && code <= 0x30FF)) {
      ja++;
    }
    // CJK (한자) - 일본어/중국어 공용이므로 맥락으로 판단
    else if (code >= 0x4E00 && code <= 0x9FFF) {
      zh++;
    }
    // 라틴 문자
    else if ((code >= 0x41 && code <= 0x5A) || (code >= 0x61 && code <= 0x7A)) {
      en++;
    }
  }

  const total = ko + en + ja + zh;
  if (total === 0) return "ko";

  // 히라가나/가타카나가 있으면 일본어
  if (ja > 0) return "ja";
  // 한자만 있으면 중국어
  if (zh > 0 && ko === 0 && ja === 0 && en === 0) return "zh";
  // 한자 + 한글 → 한국어
  if (ko > 0) return "ko";
  // 영어
  if (en > total * 0.5) return "en";

  return "ko";
}

// ── 법령 용어 번역 사전 ──
const LAW_TERMS: Record<string, Record<Language, string>> = {
  이관: { ko: "이관", en: "transfer", ja: "移管", zh: "移交" },
  폐기: { ko: "폐기", en: "disposal/destruction", ja: "廃棄", zh: "销毁" },
  보존기간: { ko: "보존기간", en: "retention period", ja: "保存期間", zh: "保存期限" },
  기록물: { ko: "기록물", en: "records", ja: "記録物", zh: "档案" },
  기록관: { ko: "기록관", en: "records center", ja: "記録館", zh: "档案馆" },
  전문요원: { ko: "전문요원", en: "records management specialist", ja: "専門要員", zh: "专业人员" },
  처리과: { ko: "처리과", en: "creating office", ja: "処理課", zh: "处理科" },
  공공기록물: { ko: "공공기록물", en: "public records", ja: "公共記録物", zh: "公共档案" },
  기록관리기준표: { ko: "기록관리기준표", en: "records management schedule", ja: "記録管理基準表", zh: "档案管理标准表" },
  비밀기록물: { ko: "비밀기록물", en: "classified records", ja: "秘密記録物", zh: "机密档案" },
  영구기록물: { ko: "영구기록물", en: "permanent records", ja: "永久記録物", zh: "永久档案" },
};

// ── 시스템 프롬프트에 언어 지시 추가 ──
export function getLanguageInstruction(lang: Language): string {
  if (lang === "ko") return "";

  const instructions: Record<Language, string> = {
    ko: "",
    en: "\n\nIMPORTANT: The user is asking in English. Respond in English. When citing Korean law articles, provide both the Korean article number and an English translation of the key content.",
    ja: "\n\n重要：ユーザーは日本語で質問しています。日本語で回答してください。韓国法の条項を引用する場合、韓国語の条番号と日本語訳を両方提供してください。",
    zh: "\n\n重要：用户使用中文提问。请用中文回答。引用韩国法律条款时，请提供韩文条款编号和中文翻译。",
  };

  return instructions[lang] || "";
}

// ── 용어 번역 헬퍼 ──
export function translateTerm(term: string, targetLang: Language): string {
  return LAW_TERMS[term]?.[targetLang] || term;
}

// ── 언어 이름 반환 ──
export function getLanguageName(lang: Language): string {
  return LANGUAGES[lang]?.nativeName || "한국어";
}
