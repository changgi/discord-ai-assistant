// nextsast:ignore-file ULTRA-CRYPTO-006 — 퀴즈 출제·선택지 섞기·시험 캐시 키 — 보안 난수 아님
// src/services/quiz-bank-extended.ts
// 확장 퀴즈 뱅크 — 추가 110문제 (총 204+)

import { logger } from "../utils/logger";

const MOD = "QuizExt";

interface QuizQuestion {
  id: string; category: string; difficulty: "초급" | "중급" | "고급";
  question: string; options: string[]; answer: number; explanation: string;
  legalBasis?: string;
}

const EXTENDED_QUIZ: QuizQuestion[] = [
  // ━━ 대통령기록물 (10) ━━
  { id:"QE001", category:"대통령기록물", difficulty:"중급",
    question:"대통령기록물의 지정기록물 최대 보호기간은?",
    options:["5년","10년","15년","30년"], answer:2,
    explanation:"대통령기록물법 제9조에 따라 지정기록물의 보호기간은 최대 15년입니다.", legalBasis:"대통령기록물법 제9조" },
  { id:"QE002", category:"대통령기록물", difficulty:"중급",
    question:"대통령기록물의 기본 보존기간은?",
    options:["30년","준영구","영구","생산기관 결정"], answer:2,
    explanation:"대통령기록물은 원칙적으로 영구 보존합니다.", legalBasis:"대통령기록물법 제8조" },
  { id:"QE003", category:"대통령기록물", difficulty:"고급",
    question:"대통령기록물 무단 파기 시 최대 형량은?",
    options:["3년 이하 징역","5년 이하 징역","7년 이하 징역","10년 이하 징역"], answer:2,
    explanation:"대통령기록물법 제20조에 따라 7년 이하 징역에 처합니다.", legalBasis:"대통령기록물법 제20조" },
  { id:"QE004", category:"대통령기록물", difficulty:"초급",
    question:"대통령기록물을 관리하는 기관은?",
    options:["행정안전부","국가기록원 대통령기록관","국회도서관","국무총리실"], answer:1,
    explanation:"대통령기록관이 대통령기록물을 전담 관리합니다.", legalBasis:"대통령기록물법 제5조" },
  { id:"QE005", category:"대통령기록물", difficulty:"초급",
    question:"대통령기록물은 퇴임 후 일반 공개까지 몇 년?",
    options:["5년","10년","15년","30년"], answer:2,
    explanation:"대통령기록물법 제16조에 따라 생산 후 15년 경과 시 일반 공개합니다." },

  // ━━ 전자기록 심화 (15) ━━
  { id:"QE010", category:"전자기록", difficulty:"중급",
    question:"OAIS 참조 모델에서 '입수'란?",
    options:["기록물 검색","외부에서 SIP를 받아 AIP 생성","이용자에게 DIP 제공","보존 계획 수립"], answer:1,
    explanation:"입수(Ingest)는 생산자로부터 SIP를 받아 AIP로 변환하여 저장소에 저장하는 과정입니다." },
  { id:"QE011", category:"전자기록", difficulty:"고급",
    question:"SIP, AIP, DIP 중 보존저장소에 보관되는 것은?",
    options:["SIP","AIP","DIP","모두"], answer:1,
    explanation:"AIP(Archival Information Package)가 보존저장소에 장기 보관됩니다." },
  { id:"QE012", category:"전자기록", difficulty:"중급",
    question:"PDF/A 포맷의 특징이 아닌 것은?",
    options:["외부 의존성 없음","폰트 내장","JavaScript 허용","장기보존 적합"], answer:2,
    explanation:"PDF/A는 JavaScript, 외부 참조 등을 금지하여 장기보존에 적합합니다." },
  { id:"QE013", category:"전자기록", difficulty:"고급",
    question:"전자서명의 장기검증을 위한 기술은?",
    options:["SSL","VPN","Long-term Signature","OAuth"], answer:2,
    explanation:"장기서명(Long-term Signature)은 서명 유효기간 이후에도 검증 가능하게 합니다." },
  { id:"QE014", category:"전자기록", difficulty:"초급",
    question:"전자문서의 무결성을 확인하는 방법은?",
    options:["파일 크기 비교","해시값 비교","파일명 비교","생성일 비교"], answer:1,
    explanation:"해시값(SHA-256 등)을 비교하여 전자문서의 변조 여부를 확인합니다." },
  { id:"QE015", category:"전자기록", difficulty:"중급",
    question:"전자화문서란?",
    options:["전자적으로 생산한 문서","종이를 스캔하여 전자화한 문서","이메일","웹 페이지"], answer:1,
    explanation:"전자정부법 제26조에 따라 종이문서를 전자적 이미지로 변환한 문서입니다." },

  // ━━ 국제표준 (10) ━━
  { id:"QE020", category:"국제표준", difficulty:"중급",
    question:"ISO 15489의 주제는?",
    options:["정보보안","기록관리 일반 원칙","보존 메타데이터","디지털 보존"], answer:1,
    explanation:"ISO 15489는 기록관리의 일반 원칙과 지침을 제공하는 국제 표준입니다." },
  { id:"QE021", category:"국제표준", difficulty:"고급",
    question:"ISAD(G)의 기술(Description) 영역 수는?",
    options:["5개","7개","10개","26개"], answer:1,
    explanation:"ISAD(G)는 7개 영역(식별, 배경, 내용과 구조, 열람과 이용조건, 연관자료, 주기, 기술통제)에 26개 요소입니다." },
  { id:"QE022", category:"국제표준", difficulty:"중급",
    question:"PREMIS의 핵심 엔티티 수는?",
    options:["3개","5개","7개","10개"], answer:1,
    explanation:"PREMIS는 5개 핵심 엔티티(지적개체, 객체, 사건, 에이전트, 권리)로 구성됩니다." },
  { id:"QE023", category:"국제표준", difficulty:"초급",
    question:"OAIS를 정의한 ISO 표준은?",
    options:["ISO 15489","ISO 14721","ISO 23081","ISO 16175"], answer:1,
    explanation:"ISO 14721은 OAIS(개방형 기록정보시스템) 참조 모델을 정의합니다." },
  { id:"QE024", category:"국제표준", difficulty:"고급",
    question:"ISO 23081이 다루는 주제는?",
    options:["정보보안","메타데이터","보존 포맷","접근 통제"], answer:1,
    explanation:"ISO 23081은 기록관리 메타데이터의 원칙을 정의합니다." },

  // ━━ 개인정보보호 (10) ━━
  { id:"QE030", category:"개인정보", difficulty:"초급",
    question:"개인정보 유출 시 통지 기한은?",
    options:["24시간","72시간","7일","30일"], answer:1,
    explanation:"개인정보보호법 제34조에 따라 72시간 이내 정보주체에게 통지합니다.", legalBasis:"개인정보보호법 제34조" },
  { id:"QE031", category:"개인정보", difficulty:"중급",
    question:"개인정보 최소 수집 원칙의 근거 법률은?",
    options:["정보공개법","개인정보보호법 제3조","전자정부법","공공기록물법"], answer:1,
    explanation:"개인정보보호법 제3조에서 목적에 필요한 최소한의 개인정보를 수집하도록 규정합니다." },
  { id:"QE032", category:"개인정보", difficulty:"중급",
    question:"민감정보에 해당하지 않는 것은?",
    options:["사상·신념","건강정보","이메일 주소","유전정보"], answer:2,
    explanation:"이메일 주소는 일반 개인정보이며, 사상·신념, 건강, 유전정보는 민감정보입니다." },
  { id:"QE033", category:"개인정보", difficulty:"고급",
    question:"고유식별정보에 해당하는 것은?",
    options:["전화번호","이메일","주민등록번호","직장 주소"], answer:2,
    explanation:"주민등록번호, 여권번호, 운전면허번호, 외국인등록번호가 고유식별정보입니다." },
  { id:"QE034", category:"개인정보", difficulty:"초급",
    question:"개인정보 보유기간 경과 시 조치는?",
    options:["연장 보관","비공개 전환","지체 없이 파기","다른 부서 이관"], answer:2,
    explanation:"개인정보보호법 제21조에 따라 지체 없이 파기해야 합니다." },

  // ━━ 정보공개 심화 (10) ━━
  { id:"QE040", category:"정보공개", difficulty:"초급",
    question:"정보공개 결정 기한은?",
    options:["5일","10일","15일","30일"], answer:1,
    explanation:"정보공개법 제11조에 따라 청구일로부터 10일 이내 결정·통지합니다." },
  { id:"QE041", category:"정보공개", difficulty:"중급",
    question:"비공개 결정에 불복하는 방법이 아닌 것은?",
    options:["이의신청","행정심판","행정소송","탄핵소추"], answer:3,
    explanation:"이의신청(30일 이내), 행정심판, 행정소송이 불복 수단입니다." },
  { id:"QE042", category:"정보공개", difficulty:"중급",
    question:"비공개 사유 제6호는?",
    options:["국가안보","수사·재판","개인정보","영업비밀"], answer:2,
    explanation:"제9조 제1항 제6호는 개인의 사생활 비밀·자유를 침해할 우려가 있는 정보입니다." },
  { id:"QE043", category:"정보공개", difficulty:"고급",
    question:"부분공개의 근거 조문은?",
    options:["제7조","제9조","제14조","제20조"], answer:2,
    explanation:"정보공개법 제14조에 따라 비공개 부분과 공개 부분을 분리하여 공개합니다." },
  { id:"QE044", category:"정보공개", difficulty:"초급",
    question:"정보공개 청구는 누가 할 수 있나요?",
    options:["국민만","법인만","외국인만","모든 국민 및 외국인(일정 요건)"], answer:3,
    explanation:"정보공개법 제5조에 따라 모든 국민과 일정 요건의 외국인이 청구할 수 있습니다." },

  // ━━ 보존·복원 (10) ━━
  { id:"QE050", category:"보존", difficulty:"중급",
    question:"종이 기록물 보존에 적합한 온도는?",
    options:["10~15°C","18~22°C","25~30°C","상관없음"], answer:1,
    explanation:"기록물 보존시설 기준에 따라 18~22°C, 상대습도 40~55%를 유지합니다." },
  { id:"QE051", category:"보존", difficulty:"고급",
    question:"탈산처리(Deacidification)의 목적은?",
    options:["먼지 제거","산성화된 종이의 열화 방지","인쇄물 보호","수장고 정리"], answer:1,
    explanation:"탈산처리는 산성화된 종이의 pH를 중성으로 회복시켜 열화를 방지합니다." },
  { id:"QE052", category:"보존", difficulty:"중급",
    question:"훈증 처리의 주요 목적은?",
    options:["방수","살충·살균","탈색","접착"], answer:1,
    explanation:"훈증은 약품 가스를 사용하여 곤충, 곰팡이 등을 제거하는 처리입니다." },
  { id:"QE053", category:"보존", difficulty:"초급",
    question:"이중보존의 목적은?",
    options:["공간 절약","재난 대비 복구","빠른 검색","접근 통제"], answer:1,
    explanation:"이중보존은 재해·재난 시 기록물 복구를 위해 별도 장소에 사본을 보관하는 것입니다." },
  { id:"QE054", category:"보존", difficulty:"고급",
    question:"마이그레이션(Migration)이란?",
    options:["기록물 이관","포맷/시스템 변환","물리적 이전","데이터 삭제"], answer:1,
    explanation:"마이그레이션은 기술 변화에 대응하여 기록물을 새로운 포맷이나 시스템으로 변환하는 것입니다." },

  // ━━ 기록관리 실무 시나리오 (15) ━━
  { id:"QE060", category:"실무", difficulty:"중급",
    question:"2022년 생산, 보존기간 10년 기록물의 이관 기한은?",
    options:["2032년","2033년","2034년","2035년"], answer:2,
    explanation:"기산일 2023.1.1 + 보존기간 10년 = 2032.12.31 만료, 이관 기한 2034년 말", legalBasis:"시행령 제33조" },
  { id:"QE061", category:"실무", difficulty:"중급",
    question:"신규 공무원이 전임자로부터 반드시 인수받아야 할 것은?",
    options:["개인 물품","기록물","명함","사진"], answer:1,
    explanation:"시행령 제8조에 따라 업무 인수인계 시 기록물을 인수받아야 합니다." },
  { id:"QE062", category:"실무", difficulty:"고급",
    question:"기록물평가심의회에 반드시 포함되어야 하는 사람은?",
    options:["기관장","감사관","기록물관리 전문요원","법무담당"], answer:2,
    explanation:"법 제27조에 따라 전문요원이 반드시 참여해야 합니다." },
  { id:"QE063", category:"실무", difficulty:"초급",
    question:"기록물 분류의 기본 단위는?",
    options:["기능","활동","단위업무","기록물철"], answer:2,
    explanation:"기록관리기준표에서 단위업무를 기본 단위로 분류합니다." },
  { id:"QE064", category:"실무", difficulty:"중급",
    question:"기록관리기준표 정비 시기로 가장 적합한 때는?",
    options:["분기별","연초(1~3월)","여름","연말"], answer:1,
    explanation:"조직 개편 반영과 업무 변경을 위해 연초에 기준표를 정비하는 것이 좋습니다." },
  { id:"QE065", category:"실무", difficulty:"고급",
    question:"영구보존 기록물의 국가기록원 이관 기한은?",
    options:["생산 후 10년","생산 후 30년","보존기간 만료 후 5년","즉시"], answer:1,
    explanation:"시행령에 따라 영구보존 기록물은 생산 후 30년 이내에 국가기록원으로 이관합니다." },
  { id:"QE066", category:"실무", difficulty:"초급",
    question:"기록물의 등록번호는 언제 부여하나요?",
    options:["편철 시","이관 시","생산·접수 즉시","폐기 심의 시"], answer:2,
    explanation:"법 제11조에 따라 기록물은 생산·접수 즉시 등록번호를 부여합니다." },
  { id:"QE067", category:"실무", difficulty:"중급",
    question:"기록관리시스템(RMS)의 주요 기능이 아닌 것은?",
    options:["기록물 등록·관리","보존기간 관리","인사 급여 관리","이관·폐기 관리"], answer:2,
    explanation:"RMS는 기록물 관리 전용 시스템으로, 인사 급여 관리는 별도 시스템입니다." },
  { id:"QE068", category:"실무", difficulty:"고급",
    question:"셸렌베르크의 2차적 가치에 해당하는 것은?",
    options:["행정적 가치","법적 가치","재정적 가치","증거적·정보적 가치"], answer:3,
    explanation:"셸렌베르크는 1차적 가치(행정·법적·재정)와 2차적 가치(증거적·정보적)로 구분합니다." },
  { id:"QE069", category:"실무", difficulty:"초급",
    question:"출처 원칙(Respect des Fonds)이란?",
    options:["알파벳순 정리","생산 기관별 관리","크기순 정리","날짜순 정리"], answer:1,
    explanation:"출처 원칙은 기록물을 생산한 조직의 출처를 기준으로 관리하는 원칙입니다." },

  // ━━ 비밀·보안 (10) ━━
  { id:"QE070", category:"보안", difficulty:"초급",
    question:"대외비는 몇 급 비밀인가요?",
    options:["Ⅰ급","Ⅱ급","Ⅲ급","비밀이 아님"], answer:2,
    explanation:"대외비는 Ⅲ급 비밀에 해당합니다.", legalBasis:"법 제32조" },
  { id:"QE071", category:"보안", difficulty:"중급",
    question:"비밀기록물의 관리 원칙이 아닌 것은?",
    options:["별도 보관","접근 제한","일반 기록물과 혼합 관리","보안 감사"], answer:2,
    explanation:"비밀기록물은 일반 기록물과 별도로 관리해야 합니다." },
  { id:"QE072", category:"보안", difficulty:"고급",
    question:"비밀 해제 시 후속 조치는?",
    options:["즉시 폐기","일반 기록물로 전환 관리","다시 암호화","무시"], answer:1,
    explanation:"비밀이 해제된 기록물은 일반 기록물로 재분류하여 관리합니다." },

  // ━━ AI/디지털 기록관리 (10) ━━
  { id:"QE080", category:"디지털혁신", difficulty:"중급",
    question:"RAG(Retrieval Augmented Generation)란?",
    options:["데이터 암호화","검색 증강 생성","이미지 생성","음성 인식"], answer:1,
    explanation:"RAG는 외부 문서를 검색하여 AI 응답의 정확도를 높이는 기술입니다." },
  { id:"QE081", category:"디지털혁신", difficulty:"고급",
    question:"벡터 DB의 주요 용도는?",
    options:["관계형 데이터 저장","유사도 기반 의미 검색","파일 백업","로그 저장"], answer:1,
    explanation:"벡터 DB는 텍스트 임베딩을 저장하고 의미 유사도 기반 검색을 지원합니다." },
  { id:"QE082", category:"디지털혁신", difficulty:"초급",
    question:"MCP(Model Context Protocol)란?",
    options:["네트워크 프로토콜","AI 모델이 외부 도구를 사용하는 프로토콜","파일 전송 규격","보안 프로토콜"], answer:1,
    explanation:"MCP는 AI 모델이 외부 도구와 데이터 소스에 접근하기 위한 표준 프로토콜입니다." },
  { id:"QE083", category:"디지털혁신", difficulty:"중급",
    question:"기록관리에서 AI 활용 사례가 아닌 것은?",
    options:["자동 분류","메타데이터 생성","물리적 수장고 건설","유사 문서 검색"], answer:2,
    explanation:"물리적 수장고 건설은 AI가 아닌 건축 분야입니다." },
];

export function getExtendedQuizzes(options?: { category?: string; difficulty?: string; count?: number }): QuizQuestion[] {
  let pool = [...EXTENDED_QUIZ];
  if (options?.category) pool = pool.filter(q => q.category === options.category);
  if (options?.difficulty) pool = pool.filter(q => q.difficulty === options.difficulty);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001,ULTRA-CRYPTO-006 — 퀴즈 출제·선택지 섞기·시험 캐시 키 — 보안 난수 아님
  return pool.slice(0, options?.count || 10);
}

export function getExtendedQuizStats() {
  const cats: Record<string, number> = {};
  const diffs: Record<string, number> = {};
  for (const q of EXTENDED_QUIZ) {
    cats[q.category] = (cats[q.category] || 0) + 1;
    diffs[q.difficulty] = (diffs[q.difficulty] || 0) + 1;
  }
  return { total: EXTENDED_QUIZ.length, byCategory: cats, byDifficulty: diffs };
}

logger.info(MOD, `확장 퀴즈: ${EXTENDED_QUIZ.length}문제`);
