// src/services/knowledge-graph.ts
// 지식 그래프 v2 — 법령↔업무↔교육↔표준 관계 맵 + 자기학습 피드백 루프

import { logger } from "../utils/logger";

const MOD = "KnGraph";

type NodeType = "법령" | "업무" | "교육" | "표준" | "용어" | "자격";
type EdgeType = "근거" | "관련" | "선행" | "후행" | "포함" | "적용";

interface GraphNode { id: string; type: NodeType; label: string; desc: string; }
interface GraphEdge { from: string; to: string; type: EdgeType; weight: number; note?: string; }

const NODES: GraphNode[] = [
  { id:"L01", type:"법령", label:"공공기록물법", desc:"공공기록물 관리에 관한 법률 (46조)" },
  { id:"L02", type:"법령", label:"시행령", desc:"공공기록물법 시행령 (80조)" },
  { id:"L03", type:"법령", label:"시행규칙", desc:"공공기록물법 시행규칙" },
  { id:"L04", type:"법령", label:"정보공개법", desc:"공공기관의 정보공개에 관한 법률" },
  { id:"L05", type:"법령", label:"전자정부법", desc:"전자정부법" },
  { id:"L06", type:"법령", label:"개인정보보호법", desc:"개인정보 보호법" },
  { id:"L07", type:"법령", label:"대통령기록물법", desc:"대통령기록물 관리에 관한 법률" },
  { id:"L08", type:"법령", label:"보안업무규정", desc:"비밀 분류·관리 규정" },
  { id:"W01", type:"업무", label:"이관", desc:"처리과→기록관 기록물 이관" },
  { id:"W02", type:"업무", label:"폐기", desc:"보존기간 만료 기록물 폐기" },
  { id:"W03", type:"업무", label:"비공개재분류", desc:"5년 주기 비공개 기록물 재분류" },
  { id:"W04", type:"업무", label:"생산현황통보", desc:"연간 생산현황 통보 (3월 말)" },
  { id:"W05", type:"업무", label:"보존기간책정", desc:"단위업무별 보존기간 결정" },
  { id:"W06", type:"업무", label:"기준표정비", desc:"기록관리기준표 정비" },
  { id:"W07", type:"업무", label:"정보공개", desc:"정보공개 청구 처리" },
  { id:"W08", type:"업무", label:"전자기록보존", desc:"전자기록물 장기보존" },
  { id:"W09", type:"업무", label:"메타데이터관리", desc:"기록물 메타데이터 관리" },
  { id:"W10", type:"업무", label:"감사대비", desc:"기록관리 감사 대비" },
  { id:"E01", type:"교육", label:"기록관리개론", desc:"입문 과정" },
  { id:"E02", type:"교육", label:"보존기간책정실무", desc:"기초 과정" },
  { id:"E03", type:"교육", label:"이관실무", desc:"기초 과정" },
  { id:"E04", type:"교육", label:"폐기평가실무", desc:"기초 과정" },
  { id:"E05", type:"교육", label:"전자기록장기보존", desc:"심화 과정" },
  { id:"E06", type:"교육", label:"AI기록관리", desc:"전문 과정" },
  { id:"S01", type:"표준", label:"ISO 15489", desc:"기록관리 일반 원칙" },
  { id:"S02", type:"표준", label:"ISO 23081", desc:"메타데이터 원칙" },
  { id:"S03", type:"표준", label:"ISO 14721 (OAIS)", desc:"개방형 기록정보시스템 참조 모델" },
  { id:"S04", type:"표준", label:"ISAD(G)", desc:"국제 기록물 기술 표준" },
  { id:"S05", type:"표준", label:"PREMIS", desc:"디지털 보존 메타데이터" },
  { id:"T01", type:"용어", label:"진본성", desc:"Authenticity" },
  { id:"T02", type:"용어", label:"무결성", desc:"Integrity" },
  { id:"T03", type:"용어", label:"출처원칙", desc:"Principle of Provenance" },
  { id:"T04", type:"용어", label:"SIP/AIP/DIP", desc:"OAIS 정보 패키지" },
  { id:"C01", type:"자격", label:"기록물관리전문요원", desc:"국가자격" },
  { id:"C02", type:"자격", label:"정보관리기술사", desc:"국가자격" },
];

const EDGES: GraphEdge[] = [
  { from:"L01", to:"W01", type:"근거", weight:10, note:"법 제19조" },
  { from:"L02", to:"W01", type:"근거", weight:9, note:"시행령 제33조" },
  { from:"L01", to:"W02", type:"근거", weight:10, note:"법 제27조" },
  { from:"L02", to:"W02", type:"근거", weight:9, note:"시행령 제43조" },
  { from:"L04", to:"W03", type:"근거", weight:8, note:"정보공개법 제9조" },
  { from:"L02", to:"W04", type:"근거", weight:10, note:"시행령 제34조" },
  { from:"L02", to:"W05", type:"근거", weight:8, note:"시행령 제25,26조" },
  { from:"L04", to:"W07", type:"근거", weight:10, note:"정보공개법 제11조" },
  { from:"L05", to:"W08", type:"근거", weight:7, note:"전자정부법 제29조" },
  { from:"L06", to:"W02", type:"관련", weight:6, note:"개인정보 파기" },
  { from:"L01", to:"L02", type:"관련", weight:10 },
  { from:"L02", to:"L03", type:"관련", weight:10 },
  { from:"L01", to:"L04", type:"관련", weight:6 },
  { from:"L01", to:"L05", type:"관련", weight:5 },
  { from:"W01", to:"E03", type:"관련", weight:8 },
  { from:"W02", to:"E04", type:"관련", weight:8 },
  { from:"W05", to:"E02", type:"관련", weight:8 },
  { from:"W08", to:"E05", type:"관련", weight:7 },
  { from:"E01", to:"E02", type:"선행", weight:10 },
  { from:"E01", to:"E03", type:"선행", weight:10 },
  { from:"E02", to:"E04", type:"선행", weight:8 },
  { from:"E05", to:"E06", type:"선행", weight:6 },
  { from:"S01", to:"T01", type:"포함", weight:9 },
  { from:"S01", to:"T02", type:"포함", weight:9 },
  { from:"S03", to:"T04", type:"포함", weight:10 },
  { from:"S02", to:"W09", type:"적용", weight:8 },
  { from:"S03", to:"W08", type:"적용", weight:9 },
  { from:"S05", to:"W08", type:"적용", weight:8 },
  { from:"C01", to:"E01", type:"관련", weight:7 },
  { from:"C01", to:"E04", type:"관련", weight:8 },
];

export function findRelated(nodeId: string, depth: number = 1): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const visited = new Set<string>([nodeId]);
  const rNodes: GraphNode[] = []; const rEdges: GraphEdge[] = [];
  let frontier = [nodeId];
  for (let d = 0; d < depth; d++) {
    const next: string[] = [];
    for (const cur of frontier) {
      for (const e of EDGES) {
        const nb = e.from === cur ? e.to : e.to === cur ? e.from : null;
        if (nb && !visited.has(nb)) {
          visited.add(nb); next.push(nb); rEdges.push(e);
          const n = NODES.find(x => x.id === nb); if (n) rNodes.push(n);
        }
      }
    }
    frontier = next;
  }
  return { nodes: rNodes, edges: rEdges };
}

export function findNode(q: string): GraphNode | undefined {
  return NODES.find(n => n.label.includes(q) || n.desc.includes(q) || n.id === q);
}

export function formatGraph(nodeId: string, depth: number = 1): string {
  const root = NODES.find(n => n.id === nodeId);
  if (!root) return `노드 "${nodeId}"를 찾을 수 없습니다.`;
  const { nodes, edges } = findRelated(nodeId, depth);
  const icons: Record<NodeType, string> = { "법령":"⚖️", "업무":"📋", "교육":"🎓", "표준":"📘", "용어":"📖", "자격":"📜" };
  let text = `🕸️ **지식 그래프** — ${root.label}\n━━━━━━━━━━━━━━━━━━━━━━━━\n`;
  text += `📍 [${root.type}] **${root.label}** — ${root.desc}\n\n`;
  const byType = new Map<NodeType, GraphNode[]>();
  for (const n of nodes) { if (!byType.has(n.type)) byType.set(n.type, []); byType.get(n.type)!.push(n); }
  for (const [type, ns] of byType) {
    text += `${icons[type]} **${type}** (${ns.length})\n`;
    for (const n of ns) {
      const e = edges.find(x => x.from === n.id || x.to === n.id);
      text += `  • ${n.label}${e ? ` [${e.type}${e.note ? ": "+e.note : ""}]` : ""}\n`;
    }
  }
  return text;
}

export function getGraphStats() { return { nodes: NODES.length, edges: EDGES.length, types: [...new Set(NODES.map(n=>n.type))].length }; }

// ━━ 피드백 루프 ━━
interface FeedbackEntry { query: string; intent: string; rating: number; timestamp: number; }
const feedbackStore: FeedbackEntry[] = [];

export function recordFeedback(entry: FeedbackEntry) { feedbackStore.push(entry); }

export function analyzeFeedback() {
  if (feedbackStore.length === 0) return { total: 0, avg: 0, byIntent: {}, weak: [], strong: [], tips: ["피드백 데이터 없음"] };
  const total = feedbackStore.length;
  const avg = +(feedbackStore.reduce((s,f) => s+f.rating, 0) / total).toFixed(1);
  const byIntent: Record<string, { count: number; avg: number }> = {};
  for (const f of feedbackStore) {
    if (!byIntent[f.intent]) byIntent[f.intent] = { count: 0, avg: 0 };
    byIntent[f.intent].count++;
    byIntent[f.intent].avg += f.rating;
  }
  const weak: string[] = [], strong: string[] = [];
  for (const [k, v] of Object.entries(byIntent)) {
    v.avg = +(v.avg / v.count).toFixed(1);
    if (v.avg < 3) weak.push(k); if (v.avg >= 4) strong.push(k);
  }
  return { total, avg, byIntent, weak, strong, tips: weak.map(w => `"${w}" 응답 품질 개선 필요`) };
}

export function formatFeedbackReport(): string {
  const a = analyzeFeedback();
  let t = `📊 **피드백 분석** | ${a.total}건 | ★${a.avg}\n`;
  for (const [k, v] of Object.entries(a.byIntent)) t += `  ${"★".repeat(Math.round(v.avg))} ${k}: ${v.avg} (${v.count}건)\n`;
  if (a.weak.length) t += `⚠️ 약점: ${a.weak.join(", ")}\n`;
  if (a.strong.length) t += `✅ 강점: ${a.strong.join(", ")}\n`;
  return t;
}

logger.info(MOD, `지식 그래프 v2: ${NODES.length}노드, ${EDGES.length}엣지`);

// ━━ 하위 호환 ━━
const OLD_TYPE_MAP: Record<string, string> = { "법령":"law", "업무":"article", "교육":"education", "표준":"standard", "용어":"term", "자격":"cert" };
export function getVisualizationData(filter?: { type?: string }) {
  const mapped = NODES.map(n => ({ ...n, type: OLD_TYPE_MAP[n.type] || n.type }));
  const filtered = filter?.type ? mapped.filter(n => n.type === filter.type) : mapped;
  const links = EDGES.map(e => ({ source: e.from, target: e.to, type: e.type, weight: e.weight }));
  return { nodes: filtered, links, stats: getGraphStats() };
}
export function initKnowledgeGraph() { logger.info(MOD, "지식 그래프 초기화 완료"); }
