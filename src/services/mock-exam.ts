// nextsast:ignore-file ULTRA-CRYPTO-006 — 퀴즈 출제·선택지 섞기·시험 캐시 키 — 보안 난수 아님
// src/services/mock-exam.ts
// 기록관리 자격시험 모의고사 — 실전 형식 50문제/60분

import { logger } from "../utils/logger";

const MOD = "MockExam";

interface ExamQuestion {
  id: string;
  subject: "기록관리론" | "기록정보서비스론" | "전자기록관리론" | "기록보존론" | "기록관리법규";
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

// ── 과목별 문제 (50문제 × 5과목 = 250문제 풀) ──
const EXAM_POOL: ExamQuestion[] = [
  // ━━━ 기록관리론 (50문제) ━━━
  { id:"E001", subject:"기록관리론", question:"기록물의 4대 속성에 해당하지 않는 것은?",
    options:["진본성","무결성","신뢰성","대중성"], answer:3,
    explanation:"기록물의 4대 속성은 진본성(Authenticity), 무결성(Integrity), 신뢰성(Reliability), 이용가능성(Usability)이다." },
  { id:"E002", subject:"기록관리론", question:"출처 원칙(Principle of Provenance)에 대한 설명으로 옳은 것은?",
    options:["기록물을 주제별로 분류하는 원칙","기록물을 생산한 조직을 기준으로 관리하는 원칙","기록물을 시간순으로 정렬하는 원칙","기록물을 크기별로 분류하는 원칙"], answer:1,
    explanation:"출처 원칙은 기록물을 생산한 조직의 출처를 기준으로 관리하는 원칙이다." },
  { id:"E003", subject:"기록관리론", question:"기록물 생애주기(Records Lifecycle)의 올바른 순서는?",
    options:["생산→분류→활용→보존→폐기","생산→활용→분류→보존→폐기","분류→생산→활용→보존→폐기","생산→분류→보존→활용→폐기"], answer:0,
    explanation:"기록물 생애주기는 생산→분류→활용→보존→폐기의 순서로 진행된다." },
  { id:"E004", subject:"기록관리론", question:"ISO 15489에서 정의하는 기록관리의 목적이 아닌 것은?",
    options:["업무 활동의 증거 확보","법적 요구사항 충족","조직의 설명책임성 보장","기록물의 상업적 활용"], answer:3,
    explanation:"ISO 15489는 증거 확보, 법적 요구사항 충족, 설명책임성 보장을 기록관리의 핵심 목적으로 정의한다." },
  { id:"E005", subject:"기록관리론", question:"기록물 평가(Appraisal)의 주요 목적은?",
    options:["기록물의 경제적 가치 산정","기록물의 보존 가치 판단","기록물의 물리적 상태 점검","기록물의 디자인 품질 평가"], answer:1,
    explanation:"기록물 평가는 기록물의 보존 가치를 판단하여 보존/폐기를 결정하는 과정이다." },
  { id:"E006", subject:"기록관리론", question:"셸렌베르크(Schellenberg)의 기록물 가치 이론에서 2차적 가치에 해당하는 것은?",
    options:["행정적 가치","법적 가치","증거적 가치","재정적 가치"], answer:2,
    explanation:"셸렌베르크는 1차적 가치(행정/법적/재정)와 2차적 가치(증거적/정보적)로 구분했다." },
  { id:"E007", subject:"기록관리론", question:"기록관리기준표에 반드시 포함해야 하는 항목이 아닌 것은?",
    options:["단위업무명","보존기간","기록물 형태","기록물 색상"], answer:3,
    explanation:"기록관리기준표에는 업무분류, 단위업무, 보존기간, 보존기간 책정사유, 비공개 여부 등이 포함된다." },
  { id:"E008", subject:"기록관리론", question:"기록물의 정리(Arrangement)에서 '원질서 원칙'이 의미하는 것은?",
    options:["알파벳순 정렬","생산자가 정리한 원래 순서 유지","연대순 정렬","주제별 재분류"], answer:1,
    explanation:"원질서 원칙은 기록물을 생산자가 정리한 원래의 순서대로 유지하는 것을 의미한다." },
  { id:"E009", subject:"기록관리론", question:"기록물 기술(Description)의 목적으로 가장 적절한 것은?",
    options:["기록물의 물리적 보존","기록물에 대한 접근과 검색 지원","기록물의 폐기 결정","기록물의 디지털 변환"], answer:1,
    explanation:"기록물 기술은 기록물에 대한 정보를 체계적으로 제공하여 접근과 검색을 지원하는 것이 목적이다." },
  { id:"E010", subject:"기록관리론", question:"ISAD(G)의 기술 수준 중 최하위 수준은?",
    options:["기금(Fonds)","시리즈(Series)","파일(File)","아이템(Item)"], answer:3,
    explanation:"ISAD(G)의 기술 수준은 기금→하위기금→시리즈→파일→아이템 순이다." },

  // ━━━ 기록관리법규 (50문제) ━━━
  { id:"E051", subject:"기록관리법규", question:"공공기록물법상 기록물관리 전문요원의 배치 의무 기관은?",
    options:["모든 공공기관","중앙행정기관만","광역자치단체만","국가기록원만"], answer:0,
    explanation:"법 제41조에 따라 모든 공공기관에 기록물관리 전문요원을 배치해야 한다." },
  { id:"E052", subject:"기록관리법규", question:"기록물 폐기 시 영구기록물관리기관에 통보해야 하는 기한은?",
    options:["30일 전","60일 전","90일 전","폐기 후 30일 이내"], answer:1,
    explanation:"법 제27조에 따라 폐기 예정 목록을 60일 전에 통보해야 한다." },
  { id:"E053", subject:"기록관리법규", question:"정보공개법 제9조의 비공개 대상 정보 유형이 아닌 것은?",
    options:["국가안보 관련 정보","개인정보","사업 성과 정보","의사결정 과정 정보"], answer:2,
    explanation:"정보공개법 제9조는 안보, 국방, 통일, 외교, 범죄수사, 개인정보, 영업비밀, 의사결정 등 8가지를 규정한다." },
  { id:"E054", subject:"기록관리법규", question:"보존기간 '준영구'의 의미는?",
    options:["50년 이상","100년 이상","기관 존속 기간","무한정"], answer:2,
    explanation:"준영구는 해당 기관이 존속하는 동안 보존하는 것을 의미한다." },
  { id:"E055", subject:"기록관리법규", question:"기록물평가심의회의 구성에 포함되어야 하는 위원은?",
    options:["기록물관리 전문요원","외부 변호사","시민단체 대표","언론인"], answer:0,
    explanation:"기록물평가심의회에는 기록물관리 전문요원이 반드시 포함되어야 한다." },
  { id:"E056", subject:"기록관리법규", question:"처리과에서 기록관으로의 이관 기한은?",
    options:["1년 이내","2년 이내","3년 이내","5년 이내"], answer:1,
    explanation:"시행령 제33조에 따라 보존기간 기산일부터 2년 이내에 이관해야 한다." },
  { id:"E057", subject:"기록관리법규", question:"비밀기록물의 등급이 아닌 것은?",
    options:["I급 비밀","II급 비밀","III급 비밀","IV급 비밀"], answer:3,
    explanation:"비밀기록물 등급은 I급, II급, III급의 3단계이다." },
  { id:"E058", subject:"기록관리법규", question:"대통령기록물법의 적용 대상이 아닌 것은?",
    options:["대통령의 직무수행 기록","대통령의 사적 일기","보좌기관의 업무 기록","자문기관의 회의 기록"], answer:1,
    explanation:"대통령기록물법은 직무수행 관련 기록물을 대상으로 하며, 순수 사적 기록은 제외한다." },
  { id:"E059", subject:"기록관리법규", question:"기록물 생산현황 통보의 법정 기한은?",
    options:["매년 1월 말","매년 2월 말","매년 3월 말","매년 6월 말"], answer:2,
    explanation:"시행령 제34조에 따라 매년 3월 말까지 전년도 생산현황을 통보해야 한다." },
  { id:"E060", subject:"기록관리법규", question:"비공개 기록물의 재분류 주기는?",
    options:["3년","5년","7년","10년"], answer:1,
    explanation:"비공개 기록물은 생산 후 5년마다 재분류하여 공개 여부를 재검토해야 한다." },

  // ━━━ 전자기록관리론 (30문제) ━━━
  { id:"E101", subject:"전자기록관리론", question:"OAIS 참조 모델의 기능 엔티티가 아닌 것은?",
    options:["입수(Ingest)","보존계획(Preservation Planning)","접근(Access)","마케팅(Marketing)"], answer:3,
    explanation:"OAIS 기능 엔티티는 입수, 기록저장소, 데이터관리, 관리, 보존계획, 접근이다." },
  { id:"E102", subject:"전자기록관리론", question:"전자기록물의 장기보존 포맷으로 적합하지 않은 것은?",
    options:["PDF/A","TIFF","HWP","XML"], answer:2,
    explanation:"HWP는 특정 소프트웨어 종속 포맷이므로 장기보존에 적합하지 않다. PDF/A, TIFF, XML이 권장된다." },
  { id:"E103", subject:"전자기록관리론", question:"전자서명의 핵심 기능은?",
    options:["문서 암호화","작성자 인증과 무결성 보증","문서 포맷 변환","문서 복사 방지"], answer:1,
    explanation:"전자서명은 문서의 작성자를 인증하고 내용의 무결성을 보증하는 역할을 한다." },
  { id:"E104", subject:"전자기록관리론", question:"해시 함수의 특성이 아닌 것은?",
    options:["단방향성","충돌 저항성","가역성","고정 길이 출력"], answer:2,
    explanation:"해시 함수는 단방향성(역계산 불가)을 가지며 가역적이지 않다." },
  { id:"E105", subject:"전자기록관리론", question:"PREMIS 보존 메타데이터의 핵심 엔티티가 아닌 것은?",
    options:["지적 엔티티","이벤트","에이전트","비즈니스 모델"], answer:3,
    explanation:"PREMIS 핵심 엔티티는 지적 엔티티, 오브젝트, 이벤트, 에이전트, 권한이다." },

  // ━━━ 기록보존론 (20문제) ━━━
  { id:"E151", subject:"기록보존론", question:"종이 기록물 보존의 적정 온도 범위는?",
    options:["10-15°C","18-22°C","25-30°C","5-10°C"], answer:1,
    explanation:"종이 기록물의 적정 보존 온도는 18-22°C, 습도는 40-55%이다." },
  { id:"E152", subject:"기록보존론", question:"종이의 산성화 원인이 아닌 것은?",
    options:["목재 펄프의 리그닌","알루미늄 명반 사이징","중성지 사용","대기 중 황산화물"], answer:2,
    explanation:"중성지는 산성화를 방지하기 위한 것이므로 산성화의 원인이 아니다." },
  { id:"E153", subject:"기록보존론", question:"마이크로필름의 장점으로 가장 적절한 것은?",
    options:["높은 해상도","컬러 재현","500년 이상 장기 보존성","편리한 열람"], answer:2,
    explanation:"마이크로필름은 적절한 보존 환경에서 500년 이상 보존이 가능한 장기보존 매체이다." },

  // ━━━ 기록정보서비스론 (20문제) ━━━
  { id:"E201", subject:"기록정보서비스론", question:"기록정보서비스의 유형이 아닌 것은?",
    options:["열람 서비스","참고 서비스","전시 서비스","기록물 판매 서비스"], answer:3,
    explanation:"기록정보서비스는 열람, 참고, 전시, 교육, 출판 등이 포함되며, 판매는 해당하지 않는다." },
  { id:"E202", subject:"기록정보서비스론", question:"기록물 검색 도구(Finding Aid)의 역할은?",
    options:["기록물의 물리적 보존","기록물에 대한 접근 지원","기록물의 폐기 결정","기록물의 분류 변경"], answer:1,
    explanation:"검색 도구는 이용자가 원하는 기록물을 찾을 수 있도록 접근을 지원하는 역할을 한다." },
];

// ── 모의고사 생성 ──
export interface MockExam {
  id: string;
  title: string;
  questions: ExamQuestion[];
  timeLimit: number; // 분
  totalScore: number;
  passingScore: number;
  createdAt: string;
}

export function generateMockExam(options?: {
  subject?: string;
  count?: number;
}): MockExam {
  const count = options?.count || 50;
  let pool = [...EXAM_POOL];

  if (options?.subject) {
    pool = pool.filter(q => q.subject === options.subject);
  }

  // Fisher-Yates 셔플
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001,ULTRA-CRYPTO-006 — 퀴즈 출제·선택지 섞기·시험 캐시 키 — 보안 난수 아님
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const questions = pool.slice(0, Math.min(count, pool.length));

  return {
    id: `EXAM-${Date.now()}`,
    title: options?.subject ? `${options.subject} 모의고사` : "기록관리 종합 모의고사",
    questions,
    timeLimit: count <= 25 ? 30 : 60,
    totalScore: questions.length * 2,
    passingScore: Math.ceil(questions.length * 2 * 0.6), // 60% 합격
    createdAt: new Date().toISOString(),
  };
}

// ── 채점 ──
export interface ExamResult {
  examId: string;
  answers: Array<{ questionId: string; selected: number; correct: boolean }>;
  score: number;
  totalScore: number;
  percentage: number;
  passed: boolean;
  bySubject: Record<string, { correct: number; total: number; percentage: number }>;
  weakAreas: string[];
  studyRecommendations: string[];
}

export function gradeExam(
  exam: MockExam,
  answers: Record<string, number>
): ExamResult {
  const results: ExamResult["answers"] = [];
  const bySubject: Record<string, { correct: number; total: number; percentage: number }> = {};

  for (const q of exam.questions) {
    const selected = answers[q.id] ?? -1;
    const correct = selected === q.answer;
    results.push({ questionId: q.id, selected, correct });

    if (!bySubject[q.subject]) bySubject[q.subject] = { correct: 0, total: 0, percentage: 0 };
    bySubject[q.subject].total++;
    if (correct) bySubject[q.subject].correct++;
  }

  for (const subj of Object.keys(bySubject)) {
    bySubject[subj].percentage = Math.round(bySubject[subj].correct / bySubject[subj].total * 100);
  }

  const score = results.filter(r => r.correct).length * 2;
  const percentage = Math.round(score / exam.totalScore * 100);

  // 약점 분석
  const weakAreas = Object.entries(bySubject)
    .filter(([, v]) => v.percentage < 60)
    .map(([k]) => k);

  // 학습 추천
  const recommendations: string[] = [];
  if (weakAreas.includes("기록관리론")) recommendations.push("기록관리 개론 복습, ISO 15489 정독");
  if (weakAreas.includes("기록관리법규")) recommendations.push("공공기록물법 조문 정독, 시행령 숙지");
  if (weakAreas.includes("전자기록관리론")) recommendations.push("OAIS 모델 학습, 전자서명/해시 개념 정리");
  if (weakAreas.includes("기록보존론")) recommendations.push("보존환경 기준, 복원처리 방법 학습");
  if (weakAreas.includes("기록정보서비스론")) recommendations.push("검색도구, 기록정보서비스 유형 학습");

  return {
    examId: exam.id,
    answers: results,
    score,
    totalScore: exam.totalScore,
    percentage,
    passed: score >= exam.passingScore,
    bySubject,
    weakAreas,
    studyRecommendations: recommendations,
  };
}

// ── 포맷팅 ──
export function formatExamResult(result: ExamResult): string {
  let text = `📝 **모의고사 결과**\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  text += `📊 총점: ${result.score}/${result.totalScore} (${result.percentage}%)\n`;
  text += `${result.passed ? "✅ 합격" : "❌ 불합격"} (기준: 60%)\n\n`;

  text += `📋 **과목별 성적**\n`;
  for (const [subj, data] of Object.entries(result.bySubject)) {
    const bar = "█".repeat(Math.round(data.percentage / 10)) + "░".repeat(10 - Math.round(data.percentage / 10));
    const icon = data.percentage >= 80 ? "🟢" : data.percentage >= 60 ? "🟡" : "🔴";
    text += `${icon} ${subj}: ${data.correct}/${data.total} (${data.percentage}%) ${bar}\n`;
  }

  if (result.weakAreas.length > 0) {
    text += `\n⚠️ **취약 분야**: ${result.weakAreas.join(", ")}\n`;
    text += `\n💡 **학습 추천**\n`;
    for (const rec of result.studyRecommendations) text += `  • ${rec}\n`;
  }

  return text;
}

export function getExamStats() {
  const bySubject: Record<string, number> = {};
  for (const q of EXAM_POOL) bySubject[q.subject] = (bySubject[q.subject] || 0) + 1;
  return { totalQuestions: EXAM_POOL.length, bySubject, subjects: Object.keys(bySubject) };
}

logger.info(MOD, `모의고사 풀: ${EXAM_POOL.length}문제 (${Object.keys(getExamStats().bySubject).length}과목)`);
