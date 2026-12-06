// src/services/metadata-generator.ts
// 메타데이터 자동 생성기 — 문서 내용 → 표준 메타데이터 자동 추출

import { logger } from "../utils/logger";
import { classifyDocument } from "./classification-engine";

const MOD = "Metadata";

interface DocumentMetadata {
  title: string;
  creator?: string;
  dateCreated: string;
  keywords: string[];
  category: string;
  businessFunction: string;
  retentionPeriod: string;
  disclosure: string;
  description: string;
  format: string;
  language: string;
  rights: string;
  // NAK(국가기록원) 표준 메타데이터
  nakRecordType: string;
  nakSecurityLevel: string;
  nakAccessLevel: string;
}

// ── 키워드 추출 (TF 기반) ──
function extractKeywords(text: string, maxCount: number = 10): string[] {
  const stopWords = new Set([
    "있다", "하다", "되다", "이다", "것", "수", "등", "및", "또는", "관한",
    "위한", "대한", "따라", "경우", "때문", "통해", "함께", "의해", "바에",
    "에서", "으로", "에게", "까지", "부터", "에는", "이는", "하는", "되는",
    "한다", "된다", "있는", "없는", "같은", "다른", "모든", "각", "그",
    "이", "저", "그것", "이것", "저것", "여기", "거기", "저기",
    "the", "a", "an", "is", "are", "was", "were", "be", "been",
  ]);

  const words = text
    .replace(/[^\w\sㄱ-ㅎㅏ-ㅣ가-힣a-zA-Z]/g, " ")
    .split(/\s+/)
    .filter(w => w.length >= 2 && !stopWords.has(w));

  // TF 계산
  const tf: Record<string, number> = {};
  for (const w of words) tf[w] = (tf[w] || 0) + 1;

  return Object.entries(tf)
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxCount)
    .map(([word]) => word);
}

// ── 제목 자동 생성 ──
function generateTitle(text: string): string {
  // 첫 문장 또는 첫 50자를 제목으로
  const firstLine = text.split(/[.\n]/).find(l => l.trim().length > 5);
  if (firstLine && firstLine.trim().length <= 80) {
    return firstLine.trim();
  }
  return text.slice(0, 50).replace(/\s+/g, " ").trim() + "...";
}

// ── 언어 감지 ──
function detectLanguage(text: string): string {
  const ko = text.match(/[가-힣]/g)?.length || 0;
  const en = text.match(/[a-zA-Z]/g)?.length || 0;
  const ja = text.match(/[\u3040-\u309F\u30A0-\u30FF]/g)?.length || 0;
  const zh = text.match(/[\u4E00-\u9FFF]/g)?.length || 0;

  const max = Math.max(ko, en, ja, zh);
  if (max === 0) return "ko"; // 기본값
  if (max === ko) return "ko";
  if (max === en) return "en";
  if (max === ja) return "ja";
  return "zh";
}

// ── 문서 유형 판별 ──
function detectRecordType(text: string): string {
  if (/회의록|회의\s*결과|참석자/.test(text)) return "회의록";
  if (/기안|결재|시행문|공문/.test(text)) return "일반문서";
  if (/보고서|결과\s*보고|현황\s*보고/.test(text)) return "보고서";
  if (/계획서|추진\s*계획|사업\s*계획/.test(text)) return "계획서";
  if (/규정|지침|매뉴얼|가이드/.test(text)) return "규정/지침";
  if (/교육|연수|강의|과정/.test(text)) return "교육자료";
  if (/감사|점검|조사/.test(text)) return "감사자료";
  if (/민원|청구|신청/.test(text)) return "민원서류";
  if (/계약|협약|MOU/.test(text)) return "계약서";
  if (/사진|영상|동영상|촬영/.test(text)) return "시청각기록물";
  return "일반문서";
}

// ── 보안 등급 판별 ──
function detectSecurityLevel(text: string, disclosure: string): string {
  if (/비밀|극비|대외비/.test(text)) return "비밀";
  if (disclosure === "비공개") return "대외비";
  if (disclosure === "부분공개") return "제한공개";
  return "일반";
}

// ── 메타데이터 자동 생성 (핵심 함수) ──
export function generateMetadata(
  text: string,
  options?: { creator?: string; format?: string }
): DocumentMetadata {
  const classification = classifyDocument(text);
  const topRec = classification.recommendations[0];
  const keywords = extractKeywords(text);
  const language = detectLanguage(text);
  const recordType = detectRecordType(text);
  const disclosure = topRec?.businessFunction.disclosure || "공개";
  const securityLevel = detectSecurityLevel(text, disclosure);

  const metadata: DocumentMetadata = {
    title: generateTitle(text),
    creator: options?.creator || "미지정",
    dateCreated: new Date().toISOString().slice(0, 10),
    keywords,
    category: topRec?.businessFunction.majorFunction || "미분류",
    businessFunction: topRec
      ? `[${topRec.businessFunction.code}] ${topRec.businessFunction.name}`
      : "미분류",
    retentionPeriod: classification.suggestedRetention,
    disclosure: classification.suggestedDisclosure,
    description: text.slice(0, 200).replace(/\s+/g, " ").trim(),
    format: options?.format || "전자문서",
    language: language === "ko" ? "한국어" : language === "en" ? "영어" : language === "ja" ? "일본어" : "중국어",
    rights: "공공기관 저작물",
    nakRecordType: recordType,
    nakSecurityLevel: securityLevel,
    nakAccessLevel: disclosure === "공개" ? "공개" : disclosure === "비공개" ? "비공개" : "부분공개",
  };

  logger.info(MOD, `메타데이터 생성: ${metadata.title} [${metadata.category}/${metadata.retentionPeriod}]`);
  return metadata;
}

// ── 포맷팅 ──
export function formatMetadata(meta: DocumentMetadata): string {
  let text = `📋 **자동 생성 메타데이터**\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  text += `📌 **제목**: ${meta.title}\n`;
  text += `👤 **생산자**: ${meta.creator}\n`;
  text += `📅 **생산일**: ${meta.dateCreated}\n`;
  text += `🏷️ **키워드**: ${meta.keywords.join(", ")}\n`;
  text += `📂 **분류**: ${meta.category} > ${meta.businessFunction}\n`;
  text += `⏱️ **보존기간**: ${meta.retentionPeriod}\n`;
  text += `👁️ **공개여부**: ${meta.disclosure}\n`;
  text += `📄 **문서유형**: ${meta.nakRecordType}\n`;
  text += `🔒 **보안등급**: ${meta.nakSecurityLevel}\n`;
  text += `🌐 **언어**: ${meta.language}\n`;
  text += `📝 **포맷**: ${meta.format}\n`;
  text += `\n📖 **요약**: ${meta.description}\n`;
  text += `\n⚠️ 자동 생성 결과입니다. 기록관리기준표에 따라 최종 확인하세요.`;
  return text;
}

// ── 배치 처리 ──
export function batchGenerateMetadata(
  documents: Array<{ text: string; creator?: string; format?: string }>
): DocumentMetadata[] {
  return documents.map(doc => generateMetadata(doc.text, { creator: doc.creator, format: doc.format }));
}
