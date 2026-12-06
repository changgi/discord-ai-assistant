// src/services/directory-service.ts
// 전국 기록관리기관 연락처 디렉토리 + 검색

import { logger } from "../utils/logger";

const MOD = "Directory";

interface Institution {
  name: string;
  type: "영구기록물관리기관" | "기록관" | "특수기록관" | "교육기관";
  region: string;
  address: string;
  phone: string;
  website?: string;
  specialNote?: string;
}

const INSTITUTIONS: Institution[] = [
  // 영구기록물관리기관
  { name: "국가기록원 본원", type: "영구기록물관리기관", region: "대전", address: "대전광역시 서구 청사로 189", phone: "042-481-6100", website: "https://www.archives.go.kr", specialNote: "중앙기록물관리기관" },
  { name: "국가기록원 서울기록관", type: "영구기록물관리기관", region: "서울", address: "서울특별시 서초구 반포대로 216", phone: "02-3474-6600" },
  { name: "국가기록원 부산기록관", type: "영구기록물관리기관", region: "부산", address: "부산광역시 연제구 법원로 55", phone: "051-500-0600" },
  { name: "대통령기록관", type: "영구기록물관리기관", region: "세종", address: "세종특별자치시 다솜3로 48", phone: "044-211-2600", website: "https://www.pa.go.kr", specialNote: "대통령 기록물 전문" },
  { name: "국회기록보존소", type: "영구기록물관리기관", region: "서울", address: "서울특별시 영등포구 의사당대로 1", phone: "02-788-3656" },
  { name: "법원기록보존소", type: "영구기록물관리기관", region: "서울", address: "서울특별시 서초구 법원로 1", phone: "02-530-1114" },

  // 특수기록관
  { name: "외교사료관", type: "특수기록관", region: "서울", address: "서울특별시 서초구 남부순환로 2572", phone: "02-2100-7800", specialNote: "외교부 소속" },
  { name: "교육사료관", type: "특수기록관", region: "세종", address: "세종특별자치시 갈매로 408", phone: "044-203-6135", specialNote: "교육부 소속" },
  { name: "조달기록관", type: "특수기록관", region: "대전", address: "대전광역시 서구 청사로 189", phone: "042-724-7114", specialNote: "조달청 소속" },

  // 교육기관
  { name: "국가기록원 기록관리교육센터", type: "교육기관", region: "대전", address: "대전광역시 서구 청사로 189", phone: "042-481-6300", website: "https://www.archives.go.kr/education", specialNote: "기록관리 교육 전문" },
  { name: "한국기록관리학회", type: "교육기관", region: "서울", address: "서울특별시", phone: "", website: "https://www.karms.or.kr", specialNote: "학술 연구·교육" },
  { name: "한국기록전문가협회", type: "교육기관", region: "서울", address: "서울특별시", phone: "", website: "https://www.archivists.or.kr", specialNote: "전문요원 네트워크" },

  // 광역시도 기록관 (주요)
  { name: "서울특별시 기록관", type: "기록관", region: "서울", address: "서울특별시 중구 세종대로 110", phone: "02-2133-5921" },
  { name: "경기도 기록관", type: "기록관", region: "경기", address: "경기도 수원시 영통구 도청로 30", phone: "031-8008-3114" },
  { name: "부산광역시 기록관", type: "기록관", region: "부산", address: "부산광역시 연제구 중앙대로 1001", phone: "051-888-1114" },
  { name: "인천광역시 기록관", type: "기록관", region: "인천", address: "인천광역시 남동구 정각로 29", phone: "032-440-1114" },
  { name: "대전광역시 기록관", type: "기록관", region: "대전", address: "대전광역시 서구 둔산로 100", phone: "042-270-1114" },
  { name: "대구광역시 기록관", type: "기록관", region: "대구", address: "대구광역시 중구 공평로 88", phone: "053-803-1114" },
  { name: "광주광역시 기록관", type: "기록관", region: "광주", address: "광주광역시 서구 내방로 111", phone: "062-613-1114" },
  { name: "세종특별자치시 기록관", type: "기록관", region: "세종", address: "세종특별자치시 한누리대로 2130", phone: "044-300-1114" },
  { name: "제주특별자치도 기록관", type: "기록관", region: "제주", address: "제주특별자치도 제주시 문연로 6", phone: "064-710-2114" },
];

// 검색
export function searchInstitutions(query: string): Institution[] {
  const q = query.toLowerCase();
  return INSTITUTIONS.filter(i =>
    i.name.toLowerCase().includes(q) ||
    i.region.includes(q) ||
    i.type.includes(q) ||
    (i.specialNote || "").includes(q)
  );
}

// 유형별 조회
export function getByType(type: Institution["type"]): Institution[] {
  return INSTITUTIONS.filter(i => i.type === type);
}

// 지역별 조회
export function getByRegion(region: string): Institution[] {
  return INSTITUTIONS.filter(i => i.region.includes(region));
}

// 전체 목록
export function getAllInstitutions(): Institution[] {
  return INSTITUTIONS;
}

// 포맷팅
export function formatInstitutions(institutions: Institution[]): string {
  if (institutions.length === 0) return "🔍 검색 결과가 없습니다.";

  let result = `🏛️ 기록관리기관 검색 결과 (${institutions.length}건)\n━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

  const grouped = new Map<string, Institution[]>();
  for (const i of institutions) {
    const arr = grouped.get(i.type) || [];
    arr.push(i);
    grouped.set(i.type, arr);
  }

  for (const [type, insts] of grouped) {
    result += `📌 ${type}\n`;
    for (const i of insts) {
      result += `  🏢 ${i.name} (${i.region})\n`;
      result += `     📍 ${i.address}\n`;
      if (i.phone) result += `     📞 ${i.phone}\n`;
      if (i.website) result += `     🌐 ${i.website}\n`;
      if (i.specialNote) result += `     💡 ${i.specialNote}\n`;
      result += "\n";
    }
  }

  return result;
}

logger.info(MOD, `기관 디렉토리 로드: ${INSTITUTIONS.length}개 기관`);
