// src/services/maturity-model.ts
// 기관 기록관리 성숙도 모델 — 5단계 평가 + 다음 단계 가이드

import { logger } from "../utils/logger";

const MOD = "Maturity";

interface MaturityLevel {
  level: 1 | 2 | 3 | 4 | 5;
  name: string;
  description: string;
  criteria: string[];
  capabilities: string[];
}

const LEVELS: MaturityLevel[] = [
  {
    level: 1, name: "초기 (Initial)",
    description: "기록관리가 체계적이지 않고 개인 의존적. 법정 의무 이행이 불완전",
    criteria: ["기록관리 전담 인력 없음", "RMS 미구축 또는 미활용", "기록관리기준표 미정비", "이관/폐기 부정기적"],
    capabilities: ["기본적인 문서 생산·접수", "수기 또는 엑셀 기반 관리"],
  },
  {
    level: 2, name: "관리 (Managed)",
    description: "기본적인 기록관리 체계 수립. 법정 의무 이행 시작",
    criteria: ["기록관리 담당자 지정", "RMS 기본 기능 활용", "기록관리기준표 수립", "연 1회 이상 이관/폐기 실시"],
    capabilities: ["전자문서 등록·관리", "보존기간 책정", "이관/폐기 절차 수행", "생산현황 통보"],
  },
  {
    level: 3, name: "정의 (Defined)",
    description: "표준화된 프로세스와 정책 수립. 전문요원 배치",
    criteria: ["기록물관리 전문요원 배치", "표준 운영 절차(SOP) 수립", "정기적 교육 실시 (연 8시간+)", "비공개 재분류 정기 실시"],
    capabilities: ["체계적 분류·평가", "비공개 재분류", "기록관리 교육", "기관 내 정책 수립·시행"],
  },
  {
    level: 4, name: "측정 (Quantitatively Managed)",
    description: "성과 측정과 데이터 기반 개선. 전자기록 장기보존 체계 구축",
    criteria: ["KPI 기반 성과 측정", "전자기록물 장기보존 전략 수립", "포맷 변환·마이그레이션 실시", "이용자 만족도 조사"],
    capabilities: ["정량적 성과 측정", "장기보존 포맷 변환", "기록정보서비스 운영", "타 기관 벤치마킹"],
  },
  {
    level: 5, name: "최적화 (Optimizing)",
    description: "지속적 혁신과 AI/디지털 기술 적용. 선도적 기록관리 모델",
    criteria: ["AI 기반 자동 분류·검색 적용", "디지털 아카이빙 고도화", "국제 표준 완전 준수 (ISO 15489 등)", "기록관리 혁신 사례 대외 공유"],
    capabilities: ["AI 자동 분류/추천", "시맨틱 검색/RAG", "실시간 모니터링·대시보드", "국제 교류·협력"],
  },
];

interface MaturityAssessment {
  currentLevel: MaturityLevel;
  score: number;
  strengths: string[];
  gaps: string[];
  nextLevel?: MaturityLevel;
  roadmap: string[];
}

export function assessMaturity(answers: {
  hasExpert: boolean;
  hasRMS: boolean;
  hasStandards: boolean;
  regularTransfer: boolean;
  regularDisposal: boolean;
  regularEducation: boolean;
  reclassification: boolean;
  kpiMeasurement: boolean;
  longTermPreservation: boolean;
  aiIntegration: boolean;
}): MaturityAssessment {
  let score = 0;
  const strengths: string[] = [];
  const gaps: string[] = [];

  // 점수 계산
  if (answers.hasRMS) { score += 10; strengths.push("RMS 구축"); } else gaps.push("RMS 미구축");
  if (answers.hasExpert) { score += 15; strengths.push("전문요원 배치"); } else gaps.push("전문요원 미배치");
  if (answers.hasStandards) { score += 10; strengths.push("기준표 정비"); } else gaps.push("기준표 미정비");
  if (answers.regularTransfer) { score += 10; strengths.push("정기 이관"); } else gaps.push("이관 부정기");
  if (answers.regularDisposal) { score += 10; strengths.push("정기 폐기심의"); } else gaps.push("폐기 미실시");
  if (answers.regularEducation) { score += 10; strengths.push("정기 교육"); } else gaps.push("교육 미실시");
  if (answers.reclassification) { score += 10; strengths.push("재분류 실시"); } else gaps.push("재분류 미실시");
  if (answers.kpiMeasurement) { score += 10; strengths.push("KPI 측정"); } else gaps.push("성과 미측정");
  if (answers.longTermPreservation) { score += 10; strengths.push("장기보존 체계"); } else gaps.push("장기보존 미구축");
  if (answers.aiIntegration) { score += 5; strengths.push("AI 적용"); } else gaps.push("AI 미적용");

  // 레벨 결정
  let levelNum: 1|2|3|4|5;
  if (score >= 85) levelNum = 5;
  else if (score >= 65) levelNum = 4;
  else if (score >= 45) levelNum = 3;
  else if (score >= 25) levelNum = 2;
  else levelNum = 1;

  const currentLevel = LEVELS[levelNum - 1];
  const nextLevel = levelNum < 5 ? LEVELS[levelNum] : undefined;

  // 로드맵
  const roadmap: string[] = [];
  if (nextLevel) {
    roadmap.push(`현재: ${currentLevel.name} (Level ${currentLevel.level}) → 목표: ${nextLevel.name} (Level ${nextLevel.level})`);
    for (const criteria of nextLevel.criteria) {
      if (!strengths.some(s => criteria.includes(s.slice(0, 4)))) {
        roadmap.push(`📌 ${criteria}`);
      }
    }
  } else {
    roadmap.push("🏆 최고 수준 도달! 지속적 혁신과 대외 공유를 추진하세요.");
  }

  return { currentLevel, score, strengths, gaps, nextLevel, roadmap };
}

export function formatMaturity(result: MaturityAssessment): string {
  const stars = "⭐".repeat(result.currentLevel.level) + "☆".repeat(5 - result.currentLevel.level);
  let text = `🏛️ **기록관리 성숙도 평가 결과**\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  text += `${stars} **Level ${result.currentLevel.level}: ${result.currentLevel.name}**\n`;
  text += `점수: ${result.score}/100\n\n`;
  text += `📋 ${result.currentLevel.description}\n\n`;

  text += `✅ **강점** (${result.strengths.length}개): ${result.strengths.join(", ")}\n`;
  text += `⚠️ **개선필요** (${result.gaps.length}개): ${result.gaps.join(", ")}\n\n`;

  text += `🗺️ **다음 단계 로드맵**\n`;
  for (const r of result.roadmap) text += `  ${r}\n`;

  text += `\n📊 **전체 성숙도 모델**\n`;
  for (const l of LEVELS) {
    const cur = l.level === result.currentLevel.level ? " ◀ 현재" : "";
    const bar = l.level <= result.currentLevel.level ? "█" : "░";
    text += `  ${bar.repeat(l.level)}${" ".repeat(5 - l.level)} Level ${l.level}: ${l.name}${cur}\n`;
  }

  return text;
}

export function getMaturityStats() {
  return { levels: LEVELS.length, criteria: LEVELS.reduce((s, l) => s + l.criteria.length, 0) };
}

logger.info(MOD, `성숙도 모델: ${LEVELS.length}단계`);
