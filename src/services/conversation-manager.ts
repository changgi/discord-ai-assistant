// src/services/conversation-manager.ts
// 멀티턴 대화 매니저 + 의사결정 트리 + 학습 경로 최적화 + 통계 + 알림 + 템플릿

import { logger } from "../utils/logger";
const MOD = "ConvMgr";

// ━━ 멀티턴 대화 ━━
interface ConvMessage { role: "user"|"assistant"; content: string; timestamp: number; intent?: string; }
interface ConvSession { id: string; messages: ConvMessage[]; summary: string; topic: string; startedAt: number; }
const sessions = new Map<string, ConvSession>();

export function addMessage(sessionId: string, role: "user"|"assistant", content: string, intent?: string): ConvSession {
  if (!sessions.has(sessionId)) sessions.set(sessionId, { id: sessionId, messages: [], summary: "", topic: "", startedAt: Date.now() });
  const s = sessions.get(sessionId)!;
  s.messages.push({ role, content, timestamp: Date.now(), intent });
  if (s.messages.length === 1) s.topic = /이관/.test(content) ? "이관" : /폐기/.test(content) ? "폐기" : /공개/.test(content) ? "정보공개" : /교육/.test(content) ? "교육" : "일반";
  if (s.messages.length % 5 === 0) s.summary = `주제:${s.topic}|턴:${s.messages.length}|최근:${s.messages.slice(-2).map(m=>m.content.slice(0,30)).join("→")}`;
  return s;
}

export function formatConversation(sessionId: string): string {
  const s = sessions.get(sessionId);
  if (!s) return "대화 세션이 없습니다.";
  let t = `💬 **대화 세션** (${sessionId.slice(0,8)})\n━━━━━━━━━━━━━━━━━━━━━━━━\n주제: ${s.topic} | 턴: ${s.messages.length}\n`;
  if (s.summary) t += `요약: ${s.summary}\n`;
  t += "\n📜 최근:\n";
  for (const m of s.messages.slice(-6)) t += `${m.role === "user" ? "👤" : "🤖"} ${m.content.slice(0, 80)}\n`;
  return t;
}

// ━━ 의사결정 트리 ━━
interface DecisionNode { id: string; question: string; options: { label: string; nextId: string|null; result?: string; legalBasis?: string }[]; }
interface DecisionTree { id: string; title: string; desc: string; nodes: DecisionNode[]; }

const DECISION_TREES: DecisionTree[] = [
  { id:"DT-TRANSFER", title:"이관 여부 판단", desc:"기록물 이관 필요 여부", nodes:[
    { id:"Q1", question:"보존기간이 만료되었습니까?", options:[
      { label:"예", nextId:"Q2" }, { label:"아니오", nextId:null, result:"보존기간 만료 시 대기", legalBasis:"시행령 제33조" }]},
    { id:"Q2", question:"업무상 계속 필요합니까?", options:[
      { label:"예→유예", nextId:null, result:"전문요원 승인 후 이관 유예", legalBasis:"시행령 제33조" },
      { label:"아니오", nextId:"Q3" }]},
    { id:"Q3", question:"전자기록물입니까?", options:[
      { label:"예→RMS 이관", nextId:null, result:"RMS 전자 이관(메타데이터+해시검증)", legalBasis:"시행령 제33조" },
      { label:"아니오→실물 이관", nextId:null, result:"인수인계서 작성 후 실물 이관", legalBasis:"시행령 제33조" }]},
  ]},
  { id:"DT-DISPOSE", title:"폐기 가부 판단", desc:"폐기 여부 결정", nodes:[
    { id:"Q1", question:"보존기간 만료?", options:[
      { label:"예", nextId:"Q2" }, { label:"아니오", nextId:null, result:"보존기간 만료 전 폐기 불가", legalBasis:"법 제27조" }]},
    { id:"Q2", question:"가치 보존?", options:[
      { label:"예→연장", nextId:null, result:"보존기간 연장/재책정", legalBasis:"시행령 제26조" },
      { label:"아니오→폐기 진행", nextId:null, result:"60일 통보→심의→집행", legalBasis:"법 제27조" }]},
  ]},
  { id:"DT-DISCLOSE", title:"공개 판정", desc:"정보공개 여부 판정", nodes:[
    { id:"Q1", question:"정보 존재?", options:[
      { label:"예", nextId:"Q2" }, { label:"아니오", nextId:null, result:"부존재 통지", legalBasis:"정보공개법 제11조" }]},
    { id:"Q2", question:"비공개 사유 해당?", options:[
      { label:"전부 해당→비공개", nextId:null, result:"비공개 결정+사유통지+이의신청 안내", legalBasis:"정보공개법 제9조" },
      { label:"일부→부분공개", nextId:null, result:"비공개 부분 분리 후 공개", legalBasis:"정보공개법 제14조" },
      { label:"아니오→공개", nextId:null, result:"공개 결정+일시/방법 통지", legalBasis:"정보공개법 제13조" }]},
  ]},
];

export function listDecisionTrees(): string {
  let t = `🌳 **의사결정 트리** (${DECISION_TREES.length}종)\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  for (const dt of DECISION_TREES) t += `[${dt.id}] **${dt.title}** — ${dt.desc} (${dt.nodes.length}단계)\n`;
  return t;
}

export function traverseDecision(treeId: string, nodeId: string, choiceIdx: number): string {
  const tree = DECISION_TREES.find(d => d.id === treeId);
  if (!tree) return "트리 없음";
  const node = tree.nodes.find(n => n.id === nodeId);
  if (!node) return "노드 없음";
  const choice = node.options[choiceIdx];
  if (!choice) return "선택지 없음";
  if (choice.result) return `✅ **판정 결과**\n${choice.label}\n📋 ${choice.result}\n⚖️ ${choice.legalBasis||"-"}`;
  const next = tree.nodes.find(n => n.id === choice.nextId);
  if (!next) return "다음 단계 없음";
  let t = `📍 **${next.question}**\n\n`;
  next.options.forEach((o,i) => { t += `  ${i+1}) ${o.label}\n`; });
  return t;
}

// ━━ 학습 경로 ━━
const COURSE_PREREQS: Record<string,string[]> = { "기록관리개론":[], "보존기간책정실무":["기록관리개론"], "이관실무":["기록관리개론"], "폐기평가실무":["보존기간책정실무","이관실무"], "전자기록장기보존":["이관실무"], "AI기록관리":["전자기록장기보존"] };
const TOPIC_TO_COURSE: Record<string,string[]> = { "이관":["이관실무"], "폐기":["폐기평가실무"], "보존":["전자기록장기보존"], "AI":["AI기록관리"] };

export function recommendLearningPath(completed: string[], weakTopics: string[]): string {
  const rec: string[] = [];
  for (const t of weakTopics) for (const c of (TOPIC_TO_COURSE[t]||[])) {
    if (!completed.includes(c) && !rec.includes(c)) {
      for (const p of (COURSE_PREREQS[c]||[])) if (!completed.includes(p) && !rec.includes(p)) rec.push(p);
      rec.push(c);
    }
  }
  for (const [c, prs] of Object.entries(COURSE_PREREQS)) if (!completed.includes(c) && !rec.includes(c) && prs.every(p => completed.includes(p) || rec.includes(p))) rec.push(c);
  let t = `🎓 **맞춤 학습 경로** (${rec.length}과정)\n━━━━━━━━━━━━━━━━━━━━━━━━\n이수: ${completed.length}/${Object.keys(COURSE_PREREQS).length}\n`;
  if (weakTopics.length) t += `약점: ${weakTopics.join(", ")}\n`;
  rec.forEach((c,i) => { t += `  ${i+1}. **${c}**${(COURSE_PREREQS[c]||[]).length ? ` (선수: ${COURSE_PREREQS[c].join(",")})` : ""}\n`; });
  return t;
}

// ━━ 통계 ━━
export function generateStatistics(institutions: { name: string; production: number; transfer: number }[]): string {
  const totalP = institutions.reduce((s,i) => s+i.production, 0);
  const totalT = institutions.reduce((s,i) => s+i.transfer, 0);
  let t = `📊 **기록관리 통계** (${institutions.length}기관)\n총생산: ${totalP.toLocaleString()} | 이관율: ${Math.round(totalT/totalP*100)}%\n\n`;
  for (const inst of institutions.sort((a,b)=>b.production-a.production)) t += `  ${inst.name}: ${inst.production.toLocaleString()} (이관 ${inst.transfer.toLocaleString()})\n`;
  return t;
}

// ━━ 알림 ━━
export function getUpcomingAlerts(today?: string): { title: string; due: string; daysLeft: number; priority: string }[] {
  const now = today ? new Date(today) : new Date();
  const y = now.getFullYear();
  return [
    { title:"생산현황 통보", due:`${y}-03-31`, daysLeft:0, priority:"긴급" },
    { title:"상반기 이관 완료", due:`${y}-06-30`, daysLeft:0, priority:"긴급" },
    { title:"비공개 재분류", due:`${y}-07-31`, daysLeft:0, priority:"높음" },
    { title:"연간 보고서", due:`${y}-12-31`, daysLeft:0, priority:"높음" },
  ].map(a => ({ ...a, daysLeft: Math.ceil((new Date(a.due).getTime()-now.getTime())/86400000) })).filter(a => a.daysLeft >= 0);
}

export function formatAlerts(today?: string): string {
  const alerts = getUpcomingAlerts(today);
  let t = `🔔 **D-day 알림**\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  for (const a of alerts) t += `${a.daysLeft <= 7 ? "🔴" : a.daysLeft <= 30 ? "🟡" : "🟢"} **D-${a.daysLeft}** ${a.title} (${a.due})\n`;
  return t;
}

// ━━ 템플릿 마켓 ━━
const TEMPLATES = [
  { id:"TM01", cat:"공문", title:"이관 요청 공문", body:"수신:{receiver}\n{department} 소관 기록물 {count}건 이관 요청" },
  { id:"TM02", cat:"공문", title:"폐기 심의 요청", body:"폐기 대상 {count}건 심의 요청 (일시: {date})" },
  { id:"TM03", cat:"보고서", title:"월간 현황 보고", body:"{month}월 생산:{prod}건 이관:{trans}건 폐기:{disp}건" },
  { id:"TM04", cat:"안내문", title:"교육 안내", body:"일시:{date} 장소:{loc} 대상:{target}" },
  { id:"TM05", cat:"안내문", title:"기록물 정리 안내", body:"{year}년 기록물 정리 기간: {period}" },
  { id:"TM06", cat:"서식", title:"인수인계서", body:"이관일:{date} 이관기관:{from} 인수기관:{to} 건수:{count}" },
];

export function listTemplates(): string {
  let t = `📄 **템플릿 마켓** (${TEMPLATES.length}종)\n━━━━━━━━━━━━━━━━━━━━━━━━\n`;
  for (const tm of TEMPLATES) t += `  [${tm.id}] ${tm.cat} | **${tm.title}**\n`;
  return t;
}

export function fillTemplate(id: string, vars: Record<string,string>): string {
  const tm = TEMPLATES.find(t => t.id === id);
  if (!tm) return "템플릿 없음";
  let body = tm.body;
  for (const [k,v] of Object.entries(vars)) body = body.replace(new RegExp(`\\{${k}\\}`,"g"), v);
  return `📄 **${tm.title}**\n\n${body}`;
}

export function getConvMgrStats() { return { sessions: sessions.size, trees: DECISION_TREES.length, templates: TEMPLATES.length, courses: Object.keys(COURSE_PREREQS).length }; }

logger.info(MOD, `대화매니저+의사결정${DECISION_TREES.length}+경로+통계+알림+템플릿${TEMPLATES.length}`);
