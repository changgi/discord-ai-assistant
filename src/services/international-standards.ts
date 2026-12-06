// src/services/international-standards.ts
// 국제 기록관리 표준 가이드 — ISO/ICA/OAIS 체계

import { logger } from "../utils/logger";

const MOD = "IntlStandards";

interface Standard {
  code: string;
  name: string;
  nameKo: string;
  organization: string;
  year: number;
  category: "기록관리" | "기술(Description)" | "보존" | "메타데이터" | "보안" | "시스템";
  summary: string;
  keyElements: string[];
  koreanAdoption: string;
  relatedStandards: string[];
}

const STANDARDS: Standard[] = [
  // ━━ ISO 기록관리 ━━
  {
    code: "ISO 15489-1:2016", name: "Information and documentation — Records management",
    nameKo: "기록관리 일반 원칙", organization: "ISO", year: 2016, category: "기록관리",
    summary: "기록관리의 기본 원칙과 핵심 개념을 정의하는 국제 표준. 기록의 생성, 획득, 관리에 관한 프레임워크 제공",
    keyElements: ["기록의 4대 속성 (진본성, 무결성, 신뢰성, 이용가능성)", "기록관리 정책과 책임", "기록관리 프로세스 (생성, 획득, 분류, 보존, 접근, 처분)", "메타데이터 요구사항", "모니터링과 감사"],
    koreanAdoption: "KS X ISO 15489-1으로 국가표준 채택. 공공기록물법의 기본 프레임워크",
    relatedStandards: ["ISO 15489-2", "ISO 30300", "ISO 30301"],
  },
  {
    code: "ISO 23081-1:2017", name: "Metadata for records — Part 1: Principles",
    nameKo: "기록 메타데이터 원칙", organization: "ISO", year: 2017, category: "메타데이터",
    summary: "기록물의 메타데이터를 관리하기 위한 원칙과 프레임워크. 메타데이터의 유형, 역할, 관리 방법 정의",
    keyElements: ["메타데이터 유형 (기술, 관리, 보존, 기술적)", "메타데이터 모델", "메타데이터 스키마 설계 원칙", "메타데이터 상호운용성"],
    koreanAdoption: "국가기록원 기록물 메타데이터 표준의 기초",
    relatedStandards: ["ISO 23081-2", "ISO 15489-1"],
  },
  {
    code: "ISO 14721:2012", name: "Space data — OAIS Reference Model",
    nameKo: "OAIS 참조 모델", organization: "ISO/CCSDS", year: 2012, category: "보존",
    summary: "장기 디지털 보존을 위한 참조 모델. 정보 패키지(SIP/AIP/DIP)와 6개 기능 엔티티 정의",
    keyElements: ["SIP (제출 정보 패키지)", "AIP (보존 정보 패키지)", "DIP (배포 정보 패키지)", "6개 기능 엔티티 (입수, 기록저장소, 데이터관리, 관리, 보존계획, 접근)", "정보 모델 (내용정보, 보존기술정보)"],
    koreanAdoption: "전자기록물 장기보존 전략의 이론적 토대. 국가기록원 CAMS 아키텍처에 적용",
    relatedStandards: ["ISO 20652", "PREMIS"],
  },
  {
    code: "ISO 16175-1:2020", name: "Processes and functional requirements for software",
    nameKo: "기록관리 소프트웨어 기능요건", organization: "ISO", year: 2020, category: "시스템",
    summary: "기록관리시스템(RMS)의 기능적 요구사항. 디지털 환경에서의 기록관리 소프트웨어 설계 원칙",
    keyElements: ["기록 생성/획득 기능", "분류/메타데이터 관리", "처분(보존/폐기) 관리", "검색/접근 기능", "보안/감사 기능"],
    koreanAdoption: "국가기록원 RMS(기록관리시스템) 기능 요건 기준",
    relatedStandards: ["ISO 15489-1", "MoReq2010"],
  },

  // ━━ ICA 기록기술 표준 ━━
  {
    code: "ISAD(G):2000", name: "General International Standard Archival Description",
    nameKo: "국제 기록물 기술 표준", organization: "ICA", year: 2000, category: "기술(Description)",
    summary: "기록물을 기술(description)하기 위한 국제 표준. 26개 기술 요소를 7개 영역으로 구분",
    keyElements: ["7개 기술 영역 (식별, 맥락, 내용/구조, 접근/이용 조건, 관련 자료, 주기, 기술 통제)", "다층위 기술 (기금→시리즈→파일→아이템)", "26개 기술 요소", "필수 요소 6개 (참조코드, 제목, 생산자명, 일자, 기술 수준, 분량)"],
    koreanAdoption: "국가기록원 기록물 기술 규칙의 기초",
    relatedStandards: ["ISAAR(CPF)", "ISDF", "ISDIAH", "EAD"],
  },
  {
    code: "ISAAR(CPF):2004", name: "International Standard Archival Authority Record",
    nameKo: "기록물 생산자 전거 레코드 표준", organization: "ICA", year: 2004, category: "기술(Description)",
    summary: "기록물 생산자(개인, 단체, 가문)에 대한 전거 레코드를 작성하기 위한 국제 표준",
    keyElements: ["식별 영역", "기술 영역 (생산자의 역사, 기능, 활동)", "관계 영역 (다른 생산자와의 관계)", "통제 영역"],
    koreanAdoption: "국가기록원 기록물 생산기관 정보 관리에 활용",
    relatedStandards: ["ISAD(G)", "EAC-CPF"],
  },

  // ━━ 보존 메타데이터 ━━
  {
    code: "PREMIS 3.0", name: "Preservation Metadata: Implementation Strategies",
    nameKo: "보존 메타데이터 표준", organization: "Library of Congress", year: 2015, category: "메타데이터",
    summary: "디지털 객체의 장기보존을 위한 메타데이터 표준. 5개 핵심 엔티티 정의",
    keyElements: ["지적 엔티티 (Intellectual Entity)", "오브젝트 (Object)", "이벤트 (Event)", "에이전트 (Agent)", "권한 (Rights)"],
    koreanAdoption: "국가기록원 전자기록물 보존 메타데이터 설계에 참조",
    relatedStandards: ["ISO 14721 (OAIS)", "METS"],
  },

  // ━━ 보안 ━━
  {
    code: "ISO 27001:2022", name: "Information security management systems",
    nameKo: "정보보안 경영시스템", organization: "ISO", year: 2022, category: "보안",
    summary: "정보보안 경영시스템(ISMS)의 요구사항. 기록물 보안 관리의 프레임워크",
    keyElements: ["위험 평가/처리", "보안 통제 항목 93개", "접근 제어", "암호화", "사고 관리", "비즈니스 연속성"],
    koreanAdoption: "KISA ISMS-P 인증의 기초. 공공기관 정보보안 관리에 필수",
    relatedStandards: ["ISO 27002", "ISO 27005"],
  },
];

// ── 표준 검색 ──
export function searchStandard(query: string): Standard[] {
  const q = query.toLowerCase();
  return STANDARDS.filter(s =>
    s.code.toLowerCase().includes(q) ||
    s.nameKo.includes(query) ||
    s.name.toLowerCase().includes(q) ||
    s.summary.includes(query) ||
    s.category.includes(query)
  );
}

// ── 포맷팅 ──
export function formatStandard(s: Standard): string {
  let text = `📘 **${s.code}** — ${s.nameKo}\n`;
  text += `   ${s.name}\n`;
  text += `   기관: ${s.organization} | ${s.year}년 | ${s.category}\n\n`;
  text += `📋 ${s.summary}\n\n`;
  text += `🔑 **핵심 요소**\n`;
  for (const e of s.keyElements) text += `  • ${e}\n`;
  text += `\n🇰🇷 **한국 적용**: ${s.koreanAdoption}\n`;
  text += `🔗 관련: ${s.relatedStandards.join(", ")}`;
  return text;
}

export function listStandards(): string {
  let text = `📚 **국제 기록관리 표준 가이드** (${STANDARDS.length}개)\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  let curCat = "";
  for (const s of STANDARDS) {
    if (s.category !== curCat) { curCat = s.category; text += `\n**📂 ${curCat}**\n`; }
    text += `  📘 ${s.code} — ${s.nameKo}\n`;
  }
  return text;
}

export function getStandardsStats() {
  return { total: STANDARDS.length, categories: [...new Set(STANDARDS.map(s => s.category))] };
}

logger.info(MOD, `국제 표준 가이드: ${STANDARDS.length}개`);
