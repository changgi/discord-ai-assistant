// src/services/learning-path.ts
// 맞춤형 학습 경로 추천 시스템
// 교육생 수준을 진단하고 최적의 학습 경로를 제안

import { logger } from "../utils/logger";

const MOD = "Learning";

type Level = "입문" | "실무" | "전문가";
type Domain = "법령" | "이관" | "폐기" | "분류" | "보존" | "전자기록" | "공개" | "시스템";

interface LearningModule {
  id: string;
  title: string;
  domain: Domain;
  level: Level;
  duration: string; // "2시간"
  description: string;
  prerequisites: string[];
  objectives: string[];
  practiceTopics: string[];
}

interface LearningPath {
  level: Level;
  estimatedWeeks: number;
  modules: LearningModule[];
  certification?: string;
}

// 학습 모듈 정의
const MODULES: LearningModule[] = [
  // ──── 입문 과정 ────
  { id: "B01", title: "기록관리 개론", domain: "법령", level: "입문", duration: "3시간",
    description: "기록관리의 의미, 필요성, 기본 원칙을 이해합니다.",
    prerequisites: [], objectives: ["기록관리의 정의와 목적 이해", "공공기록물법의 구조 파악", "기록의 생애주기(Lifecycle) 개념"],
    practiceTopics: ["기록이에게 '기록관리란?' 질문하기", "공공기록물법 구조 검색하기"] },
  { id: "B02", title: "공공기록물법 기초", domain: "법령", level: "입문", duration: "4시간",
    description: "공공기록물관리법의 핵심 조항과 시행령을 학습합니다.",
    prerequisites: ["B01"], objectives: ["법 구조 (법률→시행령→시행규칙) 이해", "핵심 30개 조항 숙지", "보존기간 7종 이해"],
    practiceTopics: ["기록이 /법령 명령어로 조항 검색", "퀴즈 모드로 법령 지식 테스트"] },
  { id: "B03", title: "기록물 분류·편철 기초", domain: "분류", level: "입문", duration: "3시간",
    description: "기록물 분류체계와 편철 원칙을 학습합니다.",
    prerequisites: ["B01"], objectives: ["분류체계(대-중-소-단위업무) 이해", "편철 원칙 숙지", "기록관리기준표 구조 파악"],
    practiceTopics: ["기록이 '분류·편철 가이드' 워크플로우 실습"] },
  { id: "B04", title: "기록관리시스템 입문", domain: "시스템", level: "입문", duration: "2시간",
    description: "RMS(기록관리시스템)의 기본 기능을 학습합니다.",
    prerequisites: ["B01"], objectives: ["RMS 화면 구성 이해", "기본 검색·조회 기능", "기록물 등록 절차"],
    practiceTopics: ["기록이 대시보드 탐색하기"] },

  // ──── 실무 과정 ────
  { id: "P01", title: "이관 실무", domain: "이관", level: "실무", duration: "4시간",
    description: "처리과→기록관 이관의 전체 과정을 실습합니다.",
    prerequisites: ["B02","B03"], objectives: ["이관 대상 확인 방법", "이관 목록 작성", "이관 후 검수 절차"],
    practiceTopics: ["기록이 이관 기한 계산기로 실습", "이관 워크플로우 가이드 따라하기"] },
  { id: "P02", title: "폐기 실무", domain: "폐기", level: "실무", duration: "4시간",
    description: "기록물 폐기의 법적 절차와 실무를 학습합니다.",
    prerequisites: ["B02"], objectives: ["폐기 심의 절차", "국가기록원 통보 의무", "보류 기간 60일 준수"],
    practiceTopics: ["기록이 '폐기 절차 가이드' 워크플로우 실습", "컴플라이언스 점검 실습"] },
  { id: "P03", title: "공개·비공개 실무", domain: "공개", level: "실무", duration: "3시간",
    description: "정보공개법에 따른 공개 구분과 재분류 실무를 학습합니다.",
    prerequisites: ["B02"], objectives: ["비공개 사유 8가지 숙지", "부분공개 처리", "5년 주기 재분류"],
    practiceTopics: ["기록이 '공개·비공개 가이드' 워크플로우 실습"] },
  { id: "P04", title: "전자기록 관리", domain: "전자기록", level: "실무", duration: "4시간",
    description: "전자문서의 보관·무결성·마이그레이션을 학습합니다.",
    prerequisites: ["B04"], objectives: ["전자문서 원본 성립 요건", "장기보존포맷(PDF/A)", "무결성 검증 방법"],
    practiceTopics: ["기록이에게 전자정부법 관련 조항 검색"] },
  { id: "P05", title: "보존 관리", domain: "보존", level: "실무", duration: "3시간",
    description: "보존서고 관리, 매체 보존, 재난 대비를 학습합니다.",
    prerequisites: ["B01"], objectives: ["보존서고 환경 기준(온습도)", "매체별 보존 방법", "재난복구 계획 수립"],
    practiceTopics: ["기록이 체크리스트로 월별 보존 업무 확인"] },

  // ──── 전문가 과정 ────
  { id: "A01", title: "기록관리기준표 설계", domain: "분류", level: "전문가", duration: "6시간",
    description: "기관의 기록관리기준표를 설계하고 운영합니다.",
    prerequisites: ["P01","P02"], objectives: ["업무분석을 통한 분류체계 설계", "보존기간 책정 기준 수립", "기준표 개정 절차"],
    practiceTopics: ["기록이 법령 비교 도구로 보존기간 기준 분석"] },
  { id: "A02", title: "기록물평가심의회 운영", domain: "폐기", level: "전문가", duration: "4시간",
    description: "기록물평가심의회의 구성과 운영 실무를 학습합니다.",
    prerequisites: ["P02"], objectives: ["심의회 구성 요건", "심의 절차·의결 방법", "심의록 작성"],
    practiceTopics: ["기록이 컴플라이언스 리포트로 심의 사전 점검"] },
  { id: "A03", title: "기록관리 감사 대응", domain: "법령", level: "전문가", duration: "4시간",
    description: "기록관리 감사 대비와 지적 사항 대응을 학습합니다.",
    prerequisites: ["P01","P02","P03"], objectives: ["주요 감사 지적 사항 유형", "자체 점검 체크리스트", "개선 계획 수립"],
    practiceTopics: ["기록이 컴플라이언스 점검 전체 실행", "연간 업무 달력으로 법정 의무 확인"] },
  { id: "A04", title: "디지털 아카이브 전략", domain: "전자기록", level: "전문가", duration: "6시간",
    description: "장기보존 전략과 디지털 아카이브 구축을 학습합니다.",
    prerequisites: ["P04","P05"], objectives: ["장기보존포맷 변환 전략", "메타데이터 표준(OAIS/Dublin Core)", "디지털 보존 정책 수립"],
    practiceTopics: ["기록이 지식그래프로 법령 간 관계 탐색"] },
];

// 수준 진단 퀴즈
export function getDiagnosticQuiz(): Array<{question:string;options:string[];correctIndex:number;domain:Domain}> {
  return [
    { question: "기록물의 보존기간은 몇 종류입니까?", options: ["3종","5종","7종","10종"], correctIndex: 2, domain: "법령" },
    { question: "처리과에서 기록관으로의 이관은 생산연도 종료 후 몇 년 후부터입니까?", options: ["1년","2년","3년","5년"], correctIndex: 1, domain: "이관" },
    { question: "폐기 시 국가기록원 통보 후 보류 기간은?", options: ["30일","60일","90일","180일"], correctIndex: 1, domain: "폐기" },
    { question: "비공개 기록물의 재분류 주기는?", options: ["1년","3년","5년","10년"], correctIndex: 2, domain: "공개" },
    { question: "기록물 생산현황 통보 기한은?", options: ["1월 말","2월 말","3월 말","6월 말"], correctIndex: 2, domain: "법령" },
    { question: "영구보존 기록물의 국가기록원 이관 기준 경과 연수는?", options: ["10년","20년","30년","50년"], correctIndex: 2, domain: "이관" },
    { question: "전자문서의 장기보존포맷으로 가장 적합한 것은?", options: ["DOCX","PDF/A","HWP","TXT"], correctIndex: 1, domain: "전자기록" },
    { question: "기록물평가심의회에 반드시 포함해야 하는 위원은?", options: ["기관장","외부위원 1인 이상","법률 전문가","IT 전문가"], correctIndex: 1, domain: "폐기" },
  ];
}

// 수준 판정
export function assessLevel(correctCount: number, totalQuestions: number): Level {
  const rate = correctCount / totalQuestions;
  if (rate >= 0.8) return "전문가";
  if (rate >= 0.5) return "실무";
  return "입문";
}

// 학습 경로 생성
export function generateLearningPath(level: Level, weakDomains?: Domain[]): LearningPath {
  let modules: LearningModule[];

  if (level === "입문") {
    modules = MODULES.filter(m => m.level === "입문");
  } else if (level === "실무") {
    // 약점 도메인이 있으면 해당 입문과정 포함
    const weakBasics = weakDomains
      ? MODULES.filter(m => m.level === "입문" && weakDomains.includes(m.domain))
      : [];
    modules = [...weakBasics, ...MODULES.filter(m => m.level === "실무")];
  } else {
    const weakPractice = weakDomains
      ? MODULES.filter(m => m.level === "실무" && weakDomains.includes(m.domain))
      : [];
    modules = [...weakPractice, ...MODULES.filter(m => m.level === "전문가")];
  }

  const totalHours = modules.reduce((sum, m) => sum + parseInt(m.duration), 0);
  const estimatedWeeks = Math.ceil(totalHours / 8); // 주 8시간 학습 가정

  logger.info(MOD, `학습 경로 생성: ${level} / ${modules.length}개 모듈 / ${estimatedWeeks}주`);

  return {
    level,
    estimatedWeeks,
    modules,
    certification: level === "전문가" ? "기록관리사(KAM) 시험 대비 과정 포함" : undefined,
  };
}

// 학습 경로 포맷
export function formatLearningPath(path: LearningPath): string {
  const icon = path.level === "입문" ? "🌱" : path.level === "실무" ? "💼" : "🎓";

  let result = `${icon} ${path.level} 맞춤형 학습 경로\n━━━━━━━━━━━━━━━━━━━━━━━━\n`;
  result += `📊 ${path.modules.length}개 모듈 | 예상 ${path.estimatedWeeks}주 (주 8시간)\n`;
  if (path.certification) result += `🏅 ${path.certification}\n`;
  result += "\n";

  let week = 1;
  for (let i = 0; i < path.modules.length; i++) {
    const m = path.modules[i];
    result += `📌 ${m.id}. ${m.title} (${m.duration})\n`;
    result += `   ${m.description}\n`;
    result += `   🎯 학습목표:\n`;
    for (const obj of m.objectives) result += `      • ${obj}\n`;
    result += `   🔧 기록이 실습:\n`;
    for (const p of m.practiceTopics) result += `      → ${p}\n`;
    result += "\n";
  }

  return result;
}
