// src/services/external-api.ts
// 외부 시스템 연동 — 법제처, RISS, 국가기록원, 교육과정 관리

import { logger } from "../utils/logger";

const MOD = "ExtAPI";

// ═══════════════════════════════════════
// W1. 법제처 Open API — 법령 실시간 조회
// ═══════════════════════════════════════

interface LawApiResult {
  lawName: string;
  lawId: string;
  promulgateDate: string;
  articles: Array<{ articleNo: string; articleContent: string }>;
}

export async function searchLawApi(query: string): Promise<LawApiResult[]> {
  const apiKey = process.env.LAW_API_KEY;
  if (!apiKey) {
    logger.warn(MOD, "법제처 API 키 미설정 — LAW_API_KEY 환경변수를 설정하세요");
    return [];
  }

  try {
    const url = `https://www.law.go.kr/DRF/lawSearch.do?OC=${apiKey}&target=law&type=JSON&query=${encodeURIComponent(query)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: any = await res.json();

    const laws = (data.LawSearch?.law || []).slice(0, 5).map((l: any) => ({
      lawName: l.법령명한글 || l.법령명,
      lawId: l.법령일련번호 || "",
      promulgateDate: l.공포일자 || "",
      articles: [],
    }));

    logger.info(MOD, `법제처 API: "${query}" → ${laws.length}건`);
    return laws;
  } catch (e: any) {
    logger.error(MOD, `법제처 API 오류: ${e.message}`);
    return [];
  }
}

// 법령 상세 조회
export async function getLawDetail(lawId: string): Promise<LawApiResult | null> {
  const apiKey = process.env.LAW_API_KEY;
  if (!apiKey) return null;

  try {
    const url = `https://www.law.go.kr/DRF/lawService.do?OC=${apiKey}&target=law&MST=${lawId}&type=JSON`;
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) return null;
    const data: any = await res.json();
    const law = data.법령;

    return {
      lawName: law?.기본정보?.법령명한글 || "",
      lawId,
      promulgateDate: law?.기본정보?.공포일자 || "",
      articles: (law?.조문?.조문단위 || []).map((a: any) => ({
        articleNo: a.조문번호 || "",
        articleContent: a.조문내용 || "",
      })),
    };
  } catch (e: any) {
    logger.error(MOD, `법령 상세 조회 오류: ${e.message}`);
    return null;
  }
}

// ═══════════════════════════════════════
// W2. RISS 학술논문 검색
// ═══════════════════════════════════════

interface RissResult {
  title: string;
  author: string;
  journal: string;
  year: string;
  abstract: string;
  url: string;
}

export async function searchRiss(query: string, limit = 5): Promise<RissResult[]> {
  const apiKey = process.env.RISS_API_KEY;
  if (!apiKey) {
    logger.warn(MOD, "RISS API 키 미설정 — RISS_API_KEY 환경변수를 설정하세요");
    // 시뮬레이션 데이터 반환
    return getSimulatedRissResults(query, limit);
  }

  try {
    const url = `http://www.riss.kr/api/search/Search.do?apiKey=${apiKey}&query=${encodeURIComponent(query)}&searchType=article&startCount=0&displayCount=${limit}&output=json`;  // nextsast:ignore ULTRA-TLS-002 — RISS 공공 API 고정 엔드포인트(http) — 제공 기관 주소
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: any = await res.json();

    return (data.result?.items || []).map((item: any) => ({
      title: item.title || "",
      author: item.author || "",
      journal: item.journal || "",
      year: item.pubYear || "",
      abstract: (item.abstract || "").slice(0, 200),
      url: item.url || "",
    }));
  } catch (e: any) {
    logger.warn(MOD, `RISS 검색 실패, 시뮬레이션 데이터 사용: ${e.message}`);
    return getSimulatedRissResults(query, limit);
  }
}

function getSimulatedRissResults(query: string, limit: number): RissResult[] {
  const simData: RissResult[] = [
    { title: "공공기록물 관리체계 개선방안 연구", author: "김기록", journal: "한국기록관리학회지", year: "2024", abstract: "공공기록물 관리체계의 현황을 분석하고 AI 기술을 활용한 개선 방안을 제시한다.", url: "https://www.riss.kr" },
    { title: "전자기록물의 장기보존 전략에 관한 연구", author: "이보존", journal: "기록학연구", year: "2024", abstract: "디지털 전환 시대의 전자기록물 장기보존 전략과 기술적 방안을 분석한다.", url: "https://www.riss.kr" },
    { title: "기록관리 전문요원의 역량 개발에 관한 연구", author: "박역량", journal: "한국기록관리학회지", year: "2023", abstract: "기록관리 전문요원에게 필요한 핵심 역량을 분석하고 교육 프로그램을 제안한다.", url: "https://www.riss.kr" },
    { title: "인공지능 기반 기록물 분류체계 자동화 연구", author: "최인공", journal: "정보관리학회지", year: "2024", abstract: "AI 기반 자동 분류 시스템의 기록관리 분야 적용 가능성을 실험적으로 검증한다.", url: "https://www.riss.kr" },
    { title: "공공기관의 정보공개 실태와 개선 방향", author: "정공개", journal: "행정법연구", year: "2023", abstract: "정보공개법 시행 20년의 실태를 분석하고 기록물 공개 확대 방안을 제안한다.", url: "https://www.riss.kr" },
  ];
  return simData.filter(d => {
    const q = query.toLowerCase();
    return d.title.includes(q) || d.abstract.includes(q) || q.split(/\s+/).some(w => d.title.includes(w));
  }).slice(0, limit);
}

// ═══════════════════════════════════════
// W3. 국가기록원 검색 (시뮬레이션)
// ═══════════════════════════════════════

interface ArchivesRecord {
  title: string;
  productionDate: string;
  producingOrg: string;
  retentionPeriod: string;
  classification: string;
  accessLevel: string;
}

export async function searchArchives(query: string, limit = 5): Promise<ArchivesRecord[]> {
  logger.info(MOD, `국가기록원 검색: "${query}"`);
  // 국가기록원 검색 API 연동 준비 (실제 연동 시 교체)
  return [
    { title: `${query} 관련 기록물 1`, productionDate: "2020-03-15", producingOrg: "국가기록원", retentionPeriod: "영구", classification: "AA-01", accessLevel: "공개" },
    { title: `${query} 관련 기록물 2`, productionDate: "2019-11-20", producingOrg: "행정안전부", retentionPeriod: "30년", classification: "BB-02", accessLevel: "부분공개" },
  ].slice(0, limit);
}

// ═══════════════════════════════════════
// W4. 교육과정 관리
// ═══════════════════════════════════════

export interface Course {
  id: string;
  name: string;
  instructor: string;
  period: string;
  capacity: number;
  enrolled: number;
  status: "모집중" | "진행중" | "종료" | "예정";
  category: "전문" | "실무" | "특별" | "온라인";
  description: string;
}

// 시뮬레이션 교육과정 데이터
const COURSES: Course[] = [
  { id: "EDU-2025-001", name: "기록관리 전문과정 (상반기)", instructor: "김기록 교수", period: "2025.03.10 ~ 2025.04.18", capacity: 30, enrolled: 25, status: "모집중", category: "전문", description: "기록관리 전문요원 양성 6주 집중과정. 법령해석, 시스템 운영, 실무 실습 포함." },
  { id: "EDU-2025-002", name: "AI 활용 기록관리 워크숍", instructor: "이인공 연구원", period: "2025.05.12 ~ 2025.05.16", capacity: 20, enrolled: 18, status: "예정", category: "특별", description: "기록이 AI 비서 활용법, MCP 도구 실습, 법령 RAG 체험." },
  { id: "EDU-2025-003", name: "전자기록물 관리 실무", instructor: "박전자 전문관", period: "2025.04.07 ~ 2025.04.11", capacity: 25, enrolled: 12, status: "모집중", category: "실무", description: "RMS 운영, 전자화, 장기보존포맷 변환 실무." },
  { id: "EDU-2025-004", name: "정보공개 실무과정", instructor: "정공개 사무관", period: "2025.06.02 ~ 2025.06.06", capacity: 25, enrolled: 0, status: "예정", category: "실무", description: "정보공개 청구 처리, 비공개 심의, 공개재분류 실무." },
  { id: "EDU-2025-005", name: "기록관리 기초 (온라인)", instructor: "최기초 강사", period: "상시", capacity: 100, enrolled: 67, status: "진행중", category: "온라인", description: "기록관리 입문자를 위한 온라인 자율학습 과정. 12차시." },
];

export function getCourses(filter?: { status?: string; category?: string }): Course[] {
  let result = [...COURSES];
  if (filter?.status) result = result.filter(c => c.status === filter.status);
  if (filter?.category) result = result.filter(c => c.category === filter.category);
  return result;
}

export function getCourseById(id: string): Course | null {
  return COURSES.find(c => c.id === id) || null;
}

export function formatCourses(courses: Course[]): string {
  if (courses.length === 0) return "등록된 교육과정이 없습니다.";
  const statusIcon: Record<string, string> = { "모집중": "🟢", "진행중": "🔵", "예정": "🟡", "종료": "⚪" };
  const lines = [`📚 **교육과정 목록** (${courses.length}건)`, `━━━━━━━━━━━━━━━━━━━━━━━━`, ``];

  for (const c of courses) {
    lines.push(`${statusIcon[c.status]} **${c.name}** [${c.status}]`);
    lines.push(`   📅 ${c.period} | 👨‍🏫 ${c.instructor}`);
    lines.push(`   👥 ${c.enrolled}/${c.capacity}명 | 🏷️ ${c.category}`);
    lines.push(`   📝 ${c.description}`);
    lines.push(``);
  }
  return lines.join("\n");
}
