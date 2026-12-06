// src/services/law-crossref.ts
// 법령 크로스레퍼런스 — 8개 법률 간 상호참조 자동 매핑

import { logger } from "../utils/logger";

const MOD = "CrossRef";

interface CrossReference {
  fromLaw: string; fromArticle: string;
  toLaw: string; toArticle: string;
  relationship: "위임" | "준용" | "참조" | "병행적용" | "특례";
  description: string;
}

const CROSS_REFS: CrossReference[] = [
  { fromLaw:"공공기록물법 제30조", fromArticle:"공개", toLaw:"정보공개법 제9조", toArticle:"비공개사유", relationship:"준용", description:"기록물 공개 시 정보공개법 비공개 사유 준용" },
  { fromLaw:"공공기록물법 제27조", fromArticle:"폐기심의", toLaw:"개인정보보호법 제21조", toArticle:"파기", relationship:"병행적용", description:"개인정보 포함 기록물 폐기 시 양법 동시 적용" },
  { fromLaw:"공공기록물법 제19조", fromArticle:"이관", toLaw:"시행령 제33조", toArticle:"이관기한", relationship:"위임", description:"이관 구체 기한을 시행령에 위임" },
  { fromLaw:"공공기록물법 제26조", fromArticle:"보존기간", toLaw:"시행령 제25조", toArticle:"기준표", relationship:"위임", description:"보존기간 책정 기준을 시행령에 위임" },
  { fromLaw:"공공기록물법 제32조", fromArticle:"비밀기록물", toLaw:"보안업무규정 제4조", toArticle:"비밀구분", relationship:"참조", description:"비밀기록물 관리 시 보안업무규정 참조" },
  { fromLaw:"시행령 제33조", fromArticle:"이관", toLaw:"시행규칙 제4조", toArticle:"전자기록", relationship:"위임", description:"전자기록물 이관 세부사항을 시행규칙에 위임" },
  { fromLaw:"정보공개법 제11조", fromArticle:"결정기한", toLaw:"정보공개법 제18조", toArticle:"이의신청", relationship:"참조", description:"비공개 결정 시 이의신청 안내 의무" },
  { fromLaw:"전자정부법 제24조", fromArticle:"전자문서", toLaw:"공공기록물법 제20조", toArticle:"보존", relationship:"병행적용", description:"전자문서 관리와 기록물 보존 동시 적용" },
  { fromLaw:"대통령기록물법 제7조", fromArticle:"이관", toLaw:"공공기록물법 제19조", toArticle:"이관", relationship:"특례", description:"대통령기록물 이관은 공공기록물법의 특례" },
  { fromLaw:"개인정보보호법 제29조", fromArticle:"안전조치", toLaw:"전자정부법 제56조", toArticle:"정보보안", relationship:"병행적용", description:"기록시스템 보안에 양법 동시 적용" },
  { fromLaw:"공공기록물법 제41조", fromArticle:"전문요원", toLaw:"시행령 제77조", toArticle:"자격요건", relationship:"위임", description:"전문요원 자격요건을 시행령에 위임" },
  { fromLaw:"정보공개법 제9조", fromArticle:"비공개", toLaw:"개인정보보호법 제18조", toArticle:"목적외이용", relationship:"참조", description:"제6호 개인정보 비공개 시 개인정보보호법 참조" },
];

export function findCrossRefs(lawKeyword: string): CrossReference[] {
  const q = lawKeyword.toLowerCase();
  return CROSS_REFS.filter(r =>
    r.fromLaw.toLowerCase().includes(q) || r.toLaw.toLowerCase().includes(q) ||
    r.fromArticle.includes(lawKeyword) || r.toArticle.includes(lawKeyword) ||
    r.description.includes(lawKeyword)
  );
}

export function formatCrossRefs(keyword: string): string {
  const refs = findCrossRefs(keyword);
  if (refs.length === 0) return `"${keyword}" 관련 상호참조를 찾을 수 없습니다.`;

  let text = `🔗 **법령 크로스레퍼런스** — "${keyword}"\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  const icons: Record<string, string> = { "위임":"📤", "준용":"📋", "참조":"🔍", "병행적용":"⚡", "특례":"⭐" };

  for (const r of refs) {
    text += `${icons[r.relationship] || "🔗"} **[${r.relationship}]**\n`;
    text += `  ${r.fromLaw} → ${r.toLaw}\n`;
    text += `  ${r.description}\n\n`;
  }
  return text;
}

export function getCrossRefStats() {
  const byType: Record<string, number> = {};
  for (const r of CROSS_REFS) byType[r.relationship] = (byType[r.relationship] || 0) + 1;
  return { total: CROSS_REFS.length, byType };
}

// ━━ AI 응답 캐시 v2 — 의미 유사도 기반 ━━

interface CacheEntry { key: string; query: string; response: string; tokens: string[]; hitCount: number; createdAt: number; }

const semanticCache: CacheEntry[] = [];

function tokenize(text: string): string[] {
  return text.replace(/[^가-힣a-zA-Z0-9\s]/g, "").split(/\s+/).filter(t => t.length > 1);
}

function cosineSimilarity(a: string[], b: string[]): number {
  const setA = new Set(a), setB = new Set(b);
  const intersection = [...setA].filter(x => setB.has(x)).length;
  const magnitude = Math.sqrt(setA.size) * Math.sqrt(setB.size);
  return magnitude === 0 ? 0 : intersection / magnitude;
}

export function cacheGet(query: string, threshold: number = 0.7): CacheEntry | null {
  const tokens = tokenize(query);
  let bestMatch: CacheEntry | null = null, bestScore = 0;

  for (const entry of semanticCache) {
    const score = cosineSimilarity(tokens, entry.tokens);
    if (score > bestScore && score >= threshold) { bestMatch = entry; bestScore = score; }
  }

  if (bestMatch) bestMatch.hitCount++;
  return bestMatch;
}

export function cacheSet(query: string, response: string): void {
  const tokens = tokenize(query);
  semanticCache.push({ key: query.slice(0, 50), query, response, tokens, hitCount: 0, createdAt: Date.now() });
  if (semanticCache.length > 500) semanticCache.shift(); // LRU
}

export function getCacheStats() {
  return { size: semanticCache.length, totalHits: semanticCache.reduce((s, e) => s + e.hitCount, 0) };
}

// ━━ 연간 기록관리 로드맵 생성기 ━━

interface MonthlyPlan { month: number; tasks: { task: string; priority: "필수"|"권장"|"참고"; deadline?: string; legalBasis?: string }[]; }

export function generateAnnualRoadmap(year: number): MonthlyPlan[] {
  return [
    { month:1, tasks:[
      { task:"연간 기록관리 계획 수립", priority:"필수" },
      { task:"기록관리기준표 정비 시작", priority:"필수", legalBasis:"시행령 제25조" },
      { task:"전년도 기록물 정리·완결", priority:"필수" },
    ]},
    { month:2, tasks:[
      { task:"기록관리기준표 정비 완료", priority:"필수" },
      { task:"이관 대상 기록물 목록 확정", priority:"권장" },
      { task:"기록관리 담당자 교육", priority:"권장" },
    ]},
    { month:3, tasks:[
      { task:"생산현황 통보 (3월 31일)", priority:"필수", deadline:`${year}-03-31`, legalBasis:"시행령 제34조" },
      { task:"정보목록 갱신", priority:"필수", legalBasis:"정보공개법 제8조" },
    ]},
    { month:4, tasks:[
      { task:"상반기 이관 실시", priority:"필수", legalBasis:"시행령 제33조" },
      { task:"폐기 대상 목록 작성", priority:"권장" },
    ]},
    { month:5, tasks:[
      { task:"폐기 예정 통보 (60일 전)", priority:"필수", legalBasis:"시행령 제43조" },
      { task:"비공개 재분류 대상 추출", priority:"권장" },
    ]},
    { month:6, tasks:[
      { task:"상반기 이관 완료", priority:"필수", deadline:`${year}-06-30` },
      { task:"폐기 심의회 구성·실시", priority:"필수", legalBasis:"법 제27조" },
    ]},
    { month:7, tasks:[
      { task:"폐기 집행", priority:"필수" },
      { task:"비공개 재분류 실시", priority:"필수", legalBasis:"정보공개법 제9조" },
    ]},
    { month:8, tasks:[
      { task:"하반기 이관 준비", priority:"권장" },
      { task:"기록관리 시스템 점검", priority:"참고" },
    ]},
    { month:9, tasks:[
      { task:"하반기 이관 실시", priority:"권장" },
      { task:"기록관리 교육 (하반기)", priority:"권장" },
    ]},
    { month:10, tasks:[
      { task:"연간 기록관리 실적 점검", priority:"권장" },
      { task:"기록관리 자체 감사", priority:"참고" },
    ]},
    { month:11, tasks:[
      { task:"차년도 기록관리 계획 초안", priority:"권장" },
      { task:"미이관 기록물 현황 파악", priority:"필수" },
    ]},
    { month:12, tasks:[
      { task:"연간 기록관리 보고서 작성", priority:"필수" },
      { task:"기록관리 성과 평가", priority:"권장" },
      { task:"시스템 백업 및 연말 정리", priority:"필수" },
    ]},
  ];
}

export function formatRoadmap(year: number): string {
  const roadmap = generateAnnualRoadmap(year);
  let text = `📅 **${year}년 기록관리 연간 로드맵**\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  for (const mp of roadmap) {
    text += `📆 **${mp.month}월**\n`;
    for (const t of mp.tasks) {
      const icon = t.priority === "필수" ? "🔴" : t.priority === "권장" ? "🟡" : "🔵";
      text += `  ${icon} ${t.task}`;
      if (t.deadline) text += ` (기한: ${t.deadline})`;
      if (t.legalBasis) text += ` [${t.legalBasis}]`;
      text += "\n";
    }
    text += "\n";
  }
  return text;
}

// ━━ 게이미피케이션 ━━

interface GameScore { userId: string; totalPoints: number; streak: number; badges: string[]; rank: string; }

const gameScores = new Map<string, GameScore>();

export function addGamePoints(userId: string, points: number, correct: boolean): GameScore {
  if (!gameScores.has(userId)) {
    gameScores.set(userId, { userId, totalPoints: 0, streak: 0, badges: [], rank: "🥉 브론즈" });
  }
  const gs = gameScores.get(userId)!;
  gs.totalPoints += points;
  gs.streak = correct ? gs.streak + 1 : 0;

  // 뱃지 부여
  if (gs.streak >= 5 && !gs.badges.includes("🔥5연속")) gs.badges.push("🔥5연속");
  if (gs.streak >= 10 && !gs.badges.includes("⚡10연속")) gs.badges.push("⚡10연속");
  if (gs.totalPoints >= 100 && !gs.badges.includes("💯100점")) gs.badges.push("💯100점");
  if (gs.totalPoints >= 500 && !gs.badges.includes("🏆500점")) gs.badges.push("🏆500점");

  // 랭크 갱신
  if (gs.totalPoints >= 1000) gs.rank = "💎 다이아";
  else if (gs.totalPoints >= 500) gs.rank = "🥇 골드";
  else if (gs.totalPoints >= 200) gs.rank = "🥈 실버";

  return gs;
}

export function formatLeaderboard(): string {
  const sorted = [...gameScores.values()].sort((a, b) => b.totalPoints - a.totalPoints);
  let text = `🏆 **리더보드**\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  for (let i = 0; i < Math.min(sorted.length, 10); i++) {
    const g = sorted[i];
    const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i+1}.`;
    text += `${medal} ${g.userId.slice(0,8)} — ${g.totalPoints}점 ${g.rank} (연속: ${g.streak}) ${g.badges.join("")}\n`;
  }
  if (sorted.length === 0) text += "  아직 참여자가 없습니다.\n";
  return text;
}

// ━━ 보고서 자동 작성기 ━━

type ReportType = "생산현황" | "이관결과" | "폐기결과";

export function generateReport(type: ReportType, data: Record<string, any>): string {
  const templates: Record<ReportType, (d: Record<string, any>) => string> = {
    "생산현황": (d) => `📋 **${d.year || 2024}년 기록물 생산현황 보고서**
━━━━━━━━━━━━━━━━━━━━━━━━
■ 기관명: ${d.institution || "(기관명)"}
■ 보고일: ${d.date || new Date().toISOString().slice(0,10)}

1. 총 생산량: ${d.total || 0}건
   - 전자문서: ${d.electronic || 0}건
   - 종이문서: ${d.paper || 0}건
2. 부서별 생산량: ${d.departments || "(부서별 내역)"}
3. 보존기간별 분류:
   - 영구: ${d.permanent || 0}건 | 준영구: ${d.semiPermanent || 0}건
   - 30년: ${d.y30 || 0}건 | 10년: ${d.y10 || 0}건
   - 5년: ${d.y5 || 0}건 | 3년: ${d.y3 || 0}건 | 1년: ${d.y1 || 0}건

⚖️ 근거: 시행령 제34조`,

    "이관결과": (d) => `📋 **${d.year || 2024}년 기록물 이관 결과 보고서**
━━━━━━━━━━━━━━━━━━━━━━━━
■ 기관명: ${d.institution || "(기관명)"}

1. 이관 대상: ${d.target || 0}건
2. 이관 완료: ${d.completed || 0}건 (이행률: ${d.target ? Math.round((d.completed||0)/(d.target)*100) : 0}%)
3. 이관 미완료: ${d.pending || 0}건
4. 무결성 검증: ${d.verified ? "완료" : "미실시"}

⚖️ 근거: 시행령 제33조`,

    "폐기결과": (d) => `📋 **${d.year || 2024}년 기록물 폐기 결과 보고서**
━━━━━━━━━━━━━━━━━━━━━━━━
■ 기관명: ${d.institution || "(기관명)"}

1. 심의 대상: ${d.reviewed || 0}건
2. 폐기 결정: ${d.approved || 0}건
3. 보류/연장: ${d.deferred || 0}건
4. 폐기 완료: ${d.destroyed || 0}건
5. 폐기 방법: 전자(완전삭제) / 종이(파쇄)

⚖️ 근거: 법 제27조, 시행령 제43조`,
  };

  return templates[type]?.(data) || "지원하지 않는 보고서 유형입니다.";
}

logger.info(MOD, `크로스레퍼런스 ${CROSS_REFS.length}건, 로드맵 12개월, 게이미피케이션+보고서 엔진`);
