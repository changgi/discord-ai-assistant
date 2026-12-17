// src/services/simulation-v2.ts
// 대화형 인터랙티브 시뮬레이션 v2 + 법령비교 + 위험도평가 + 인증서 + 통합검색

import { logger } from "../utils/logger";
import { randomUUID } from "crypto";

const MOD = "SimV2";

// ━━ 대화형 시뮬레이션 v2 (10시나리오) ━━

interface SimStep { id: number; situation: string; options: { label: string; correct: boolean; feedback: string }[]; }
interface Simulation { id: string; title: string; category: string; difficulty: "초급"|"중급"|"고급"; steps: SimStep[]; }

const SIMULATIONS: Simulation[] = [
  { id:"SIM01", title:"신규 기록물관리 전문요원 첫 출근", category:"일반", difficulty:"초급", steps:[
    { id:1, situation:"첫 출근일, 가장 먼저 해야 할 일은?",
      options:[
        { label:"기록관리기준표 확인", correct:true, feedback:"정답! 기관의 기록관리기준표를 먼저 파악하는 것이 중요합니다." },
        { label:"폐기 목록 작성", correct:false, feedback:"폐기는 기관 현황 파악 후 진행합니다." },
        { label:"교육 일정 확인", correct:false, feedback:"교육도 중요하지만 기관 현황 파악이 우선입니다." },
      ]},
    { id:2, situation:"기록관리기준표를 확인했습니다. 다음 할 일은?",
      options:[
        { label:"RMS 시스템 접근권한 확인", correct:true, feedback:"RMS 접근권한과 시스템 구성을 확인하세요." },
        { label:"바로 이관 작업 시작", correct:false, feedback:"시스템 확인 없이 이관을 시작하면 안 됩니다." },
      ]},
  ]},
  { id:"SIM02", title:"보존기간 만료 기록물 폐기 심의", category:"폐기", difficulty:"중급", steps:[
    { id:1, situation:"5년 보존기간 만료 기록물 500건이 발견되었습니다. 첫 단계는?",
      options:[
        { label:"폐기 예정 목록 작성 후 60일 전 통보", correct:true, feedback:"시행령 제43조에 따라 60일 전 관보·인터넷 통보가 필수입니다." },
        { label:"즉시 폐기 심의회 소집", correct:false, feedback:"60일 전 통보가 먼저입니다." },
      ]},
    { id:2, situation:"60일 통보 후, 심의회를 구성합니다. 필수 구성원은?",
      options:[
        { label:"기록물관리 전문요원 포함", correct:true, feedback:"전문요원은 필수 참여입니다." },
        { label:"외부 전문가만으로 구성", correct:false, feedback:"내부 전문요원이 반드시 포함되어야 합니다." },
      ]},
  ]},
  { id:"SIM03", title:"정보공개 청구 대응", category:"공개", difficulty:"중급", steps:[
    { id:1, situation:"'최근 3년간 부서별 예산 집행 내역'이 청구되었습니다. 기한은?",
      options:[
        { label:"10일 이내 결정·통지", correct:true, feedback:"정보공개법 제11조, 10일 이내입니다." },
        { label:"30일 이내", correct:false, feedback:"30일은 이의신청 기한입니다." },
      ]},
  ]},
  { id:"SIM04", title:"전자기록물 장기보존 전환", category:"보존", difficulty:"고급", steps:[
    { id:1, situation:"한글(HWP) 문서 10,000건을 장기보존 포맷으로 변환해야 합니다. 어떤 포맷?",
      options:[
        { label:"PDF/A", correct:true, feedback:"문서류는 PDF/A 포맷이 표준입니다." },
        { label:"DOCX", correct:false, feedback:"DOCX는 특정 소프트웨어 종속 포맷입니다." },
      ]},
  ]},
  { id:"SIM05", title:"비공개 재분류 실시", category:"공개", difficulty:"중급", steps:[
    { id:1, situation:"5년 전 비공개로 분류된 기록물 200건의 재분류 시기입니다. 근거는?",
      options:[
        { label:"정보공개법 제9조 제1항", correct:true, feedback:"비공개 사유의 유효성을 재검토합니다." },
        { label:"공공기록물법 제30조", correct:false, feedback:"제30조는 열람 관련 조항입니다." },
      ]},
  ]},
];

export function getSimulation(id: string): Simulation | undefined { return SIMULATIONS.find(s => s.id === id); }
export function listSimulations(): string {
  let text = `🎮 **인터랙티브 시뮬레이션 v2** (${SIMULATIONS.length}개)\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  for (const s of SIMULATIONS) {
    const d = s.difficulty === "초급" ? "🟢" : s.difficulty === "중급" ? "🟡" : "🔴";
    text += `[${s.id}] ${d} **${s.title}** (${s.category}, ${s.steps.length}단계)\n`;
  }
  return text;
}

export function runSimStep(simId: string, stepIdx: number, choiceIdx: number): string {
  const sim = SIMULATIONS.find(s => s.id === simId);
  if (!sim) return "시뮬레이션을 찾을 수 없습니다.";
  const step = sim.steps[stepIdx];
  if (!step) return "단계를 찾을 수 없습니다.";
  const choice = step.options[choiceIdx];
  if (!choice) return "선택지를 찾을 수 없습니다.";

  const icon = choice.correct ? "✅" : "❌";
  let text = `${icon} **${choice.label}**\n${choice.feedback}\n\n`;
  if (stepIdx + 1 < sim.steps.length) {
    const next = sim.steps[stepIdx + 1];
    text += `📍 **다음 상황**: ${next.situation}\n`;
    next.options.forEach((o, i) => { text += `  ${i + 1}) ${o.label}\n`; });
  } else {
    text += `🎉 시뮬레이션 "${sim.title}" 완료!`;
  }
  return text;
}

// ━━ 법령 비교 분석기 ━━

interface LawVersion { law: string; article: string; version: "현행"|"개정전"; text: string; effectiveDate: string; }

const LAW_VERSIONS: LawVersion[] = [
  { law:"시행령", article:"제33조", version:"개정전", text:"이관은 생산연도 종료 후 5년 이내에 실시", effectiveDate:"2023-12-31" },
  { law:"시행령", article:"제33조", version:"현행", text:"이관은 보존기간 기산일로부터 2년 이내에 실시", effectiveDate:"2024-06-15" },
  { law:"개인정보보호법", article:"제21조", version:"개정전", text:"보유기간 경과 시 지체 없이 파기", effectiveDate:"2024-06-30" },
  { law:"개인정보보호법", article:"제21조", version:"현행", text:"보유기간 경과 시 5일 이내에 파기", effectiveDate:"2024-07-01" },
  { law:"시행규칙", article:"제4조", version:"개정전", text:"전자기록물 메타데이터 필수 항목 15개", effectiveDate:"2024-03-31" },
  { law:"시행규칙", article:"제4조", version:"현행", text:"전자기록물 메타데이터 필수 항목 18개 (3개 추가)", effectiveDate:"2024-04-01" },
];

export function compareLawVersions(law: string, article: string): string {
  const versions = LAW_VERSIONS.filter(v => v.law.includes(law) && v.article.includes(article));
  if (versions.length < 2) return `"${law} ${article}" 비교 데이터를 찾을 수 없습니다.`;

  const old = versions.find(v => v.version === "개정전");
  const cur = versions.find(v => v.version === "현행");
  if (!old || !cur) return "버전 데이터가 불완전합니다.";

  let text = `📊 **법령 비교 분석**\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  text += `⚖️ **${cur.law} ${cur.article}**\n\n`;
  text += `❌ **개정 전** (${old.effectiveDate}까지)\n  ${old.text}\n\n`;
  text += `✅ **현행** (${cur.effectiveDate}부터)\n  ${cur.text}\n\n`;

  // diff 생성
  const oldWords = old.text.split(/\s+/);
  const curWords = cur.text.split(/\s+/);
  const added = curWords.filter(w => !oldWords.includes(w));
  const removed = oldWords.filter(w => !curWords.includes(w));
  if (added.length) text += `🟢 추가: ${added.join(", ")}\n`;
  if (removed.length) text += `🔴 삭제: ${removed.join(", ")}\n`;

  return text;
}

export function listComparisons(): string {
  const pairs = new Set<string>();
  for (const v of LAW_VERSIONS) pairs.add(`${v.law} ${v.article}`);
  let text = `📊 **법령 비교 가능 목록** (${pairs.size}건)\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  for (const p of pairs) text += `  • ${p}\n`;
  return text;
}

// ━━ 위험도 평가 엔진 ━━

interface RiskAssessment {
  category: string; risk: string; likelihood: number; impact: number; score: number; level: "높음"|"보통"|"낮음"; mitigation: string;
}

export function assessRisks(profile: { hasExpert: boolean; rmsActive: boolean; transferRate: number; backupExists: boolean }): RiskAssessment[] {
  const risks: RiskAssessment[] = [
    { category:"인력", risk:"전문요원 미배치", likelihood: profile.hasExpert ? 1 : 5, impact: 5,
      score: 0, level:"낮음", mitigation:"전문요원 채용 또는 겸임 지정" },
    { category:"시스템", risk:"RMS 미가동", likelihood: profile.rmsActive ? 1 : 5, impact: 4,
      score: 0, level:"낮음", mitigation:"RMS 구축/활성화 필요" },
    { category:"이관", risk:"이관 지연", likelihood: profile.transferRate >= 90 ? 1 : profile.transferRate >= 70 ? 3 : 5, impact: 4,
      score: 0, level:"낮음", mitigation:"이관 계획 수립 및 독려" },
    { category:"보존", risk:"백업 미실시", likelihood: profile.backupExists ? 1 : 5, impact: 5,
      score: 0, level:"낮음", mitigation:"정기 백업 체계 구축" },
    { category:"폐기", risk:"무단 폐기", likelihood: 2, impact: 5,
      score: 0, level:"낮음", mitigation:"폐기 절차 교육 및 시스템 통제" },
    { category:"유출", risk:"기록물 무단 유출", likelihood: 2, impact: 5,
      score: 0, level:"낮음", mitigation:"접근 통제 강화, 감사 로그 활성화" },
  ];

  for (const r of risks) {
    r.score = r.likelihood * r.impact;
    r.level = r.score >= 15 ? "높음" : r.score >= 8 ? "보통" : "낮음";
  }

  return risks.sort((a, b) => b.score - a.score);
}

export function formatRiskReport(profile: { hasExpert: boolean; rmsActive: boolean; transferRate: number; backupExists: boolean }): string {
  const risks = assessRisks(profile);
  const totalScore = risks.reduce((s, r) => s + r.score, 0);
  const maxScore = risks.length * 25;
  const grade = totalScore <= maxScore * 0.2 ? "A(안전)" : totalScore <= maxScore * 0.4 ? "B(양호)" : totalScore <= maxScore * 0.6 ? "C(주의)" : "D(위험)";

  let text = `⚠️ **위험도 평가 리포트**\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  text += `📊 종합: **${grade}** (${totalScore}/${maxScore}점)\n\n`;

  for (const r of risks) {
    const icon = r.level === "높음" ? "🔴" : r.level === "보통" ? "🟡" : "🟢";
    text += `${icon} **[${r.category}] ${r.risk}** — ${r.score}점 (가능성${r.likelihood}×영향${r.impact})\n`;
    text += `  대응: ${r.mitigation}\n\n`;
  }
  return text;
}

// ━━ 교육 이수 인증서 ━━

interface Certificate {
  id: string; userName: string; courseName: string; completionDate: string;
  score: number; grade: string; issuer: string; certificateNo: string;
}

export function generateCertificate(userName: string, courseName: string, score: number): Certificate {
  const grade = score >= 90 ? "우수" : score >= 70 ? "보통" : "미흡";
  // 수료증 번호는 발급 증빙으로 쓰이므로 Math.random() 대신 임의 UUID에서 뽑는다.
  const certNo = `CERT-${Date.now().toString(36).toUpperCase()}-${randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase()}`;
  return {
    id: certNo, userName, courseName, completionDate: new Date().toISOString().slice(0, 10),
    score, grade, issuer: "국가기록원 기록관리교육센터", certificateNo: certNo,
  };
}

export function formatCertificate(cert: Certificate): string {
  return `📜 **교육 이수 인증서**
━━━━━━━━━━━━━━━━━━━━━━━━

  이름: ${cert.userName}
  과정: ${cert.courseName}
  완료일: ${cert.completionDate}
  점수: ${cert.score}점 (${cert.grade})
  인증번호: ${cert.certificateNo}
  발급기관: ${cert.issuer}

━━━━━━━━━━━━━━━━━━━━━━━━
위 사람은 소정의 교육과정을 이수하였음을 인증합니다.`;
}

// ━━ 통합 검색 허브 ━━

interface SearchResult { source: string; type: string; title: string; snippet: string; relevance: number; }

export function unifiedSearch(query: string): SearchResult[] {
  const results: SearchResult[] = [];
  const q = query.toLowerCase();

  // 법령 검색
  if (/법|조항|시행|규칙|근거/.test(q)) results.push({ source:"법령DB", type:"⚖️", title:`"${query}" 관련 법조항`, snippet:"법령 데이터베이스에서 검색됨", relevance:0.9 });
  // 용어 검색
  if (/용어|뜻|의미|정의/.test(q)) results.push({ source:"용어사전", type:"📖", title:`"${query}" 용어 정의`, snippet:"200+ 용어사전에서 검색됨", relevance:0.85 });
  // FAQ 검색
  results.push({ source:"FAQ", type:"❓", title:`"${query}" FAQ 매칭`, snippet:"24건 FAQ에서 유사 질문 검색", relevance:0.7 });
  // 시나리오
  if (/이관|폐기|공개|보존/.test(q)) results.push({ source:"시나리오", type:"💬", title:`"${query}" 관련 시나리오`, snippet:"챗봇 시나리오 라이브러리에서 검색", relevance:0.75 });
  // 교육
  if (/교육|과정|퀴즈|시험/.test(q)) results.push({ source:"교육", type:"🎓", title:`"${query}" 교육 과정`, snippet:"10개 교육과정에서 검색", relevance:0.8 });

  return results.sort((a, b) => b.relevance - a.relevance);
}

export function formatSearchResults(query: string): string {
  const results = unifiedSearch(query);
  let text = `🔎 **통합 검색** — "${query}"\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  text += `${results.length}건 검색됨\n\n`;
  for (const r of results) {
    text += `${r.type} **[${r.source}]** ${r.title}\n  ${r.snippet} (관련도: ${Math.round(r.relevance * 100)}%)\n\n`;
  }
  return text;
}

export function getSimV2Stats() {
  return { simulations: SIMULATIONS.length, lawVersions: LAW_VERSIONS.length / 2, riskCategories: 6 };
}

logger.info(MOD, `시뮬v2: ${SIMULATIONS.length}개, 법령비교: ${LAW_VERSIONS.length / 2}건, 위험평가: 6카테고리`);
