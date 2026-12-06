// src/services/institution-directory.ts
// 전국 기록관리기관 연락처 디렉토리 + 검색

import { logger } from "../utils/logger";

const MOD = "Directory";

interface Institution {
  name: string;
  type: "영구기록물관리기관" | "기록관" | "특수기록관";
  region: string;
  address: string;
  phone: string;
  email?: string;
  website?: string;
  specialNote?: string;
}

const INSTITUTIONS: Institution[] = [
  // 영구기록물관리기관
  { name: "국가기록원 본원", type: "영구기록물관리기관", region: "대전", address: "대전광역시 서구 청사로 189", phone: "042-481-6100", website: "https://www.archives.go.kr", specialNote: "중앙영구기록물관리기관" },
  { name: "국가기록원 서울기록관", type: "영구기록물관리기관", region: "서울", address: "서울특별시 서초구 반포대로 201", phone: "02-3474-1400", specialNote: "정부서울청사 소재 기록물 관리" },
  { name: "국가기록원 부산기록관", type: "영구기록물관리기관", region: "부산", address: "부산광역시 연제구 중앙대로 1001", phone: "051-505-3100", specialNote: "영남권 기록물 관리" },
  { name: "국가기록원 대통령기록관", type: "영구기록물관리기관", region: "세종", address: "세종특별자치시 다솜로 250", phone: "044-211-2700", specialNote: "대통령 기록물 전문 관리" },
  { name: "국가기록원 기록관리교육센터", type: "영구기록물관리기관", region: "대전", address: "대전광역시 서구 청사로 189", phone: "042-481-6340", specialNote: "기록관리 교육 전문" },
  { name: "국회기록보존소", type: "영구기록물관리기관", region: "서울", address: "서울특별시 영등포구 의사당대로 1", phone: "02-6788-3114", specialNote: "국회 기록물 관리" },
  { name: "법원기록보존소", type: "영구기록물관리기관", region: "서울", address: "서울특별시 서초구 서초대로 219", phone: "02-3480-1100", specialNote: "사법부 기록물 관리" },

  // 중앙행정기관 기록관 (주요)
  { name: "행정안전부 기록관", type: "기록관", region: "세종", address: "세종특별자치시 한누리대로 411", phone: "044-205-2114" },
  { name: "기획재정부 기록관", type: "기록관", region: "세종", address: "세종특별자치시 한누리대로 477", phone: "044-215-2114" },
  { name: "교육부 기록관", type: "기록관", region: "세종", address: "세종특별자치시 한누리대로 444", phone: "044-203-6114" },
  { name: "국방부 기록관", type: "기록관", region: "서울", address: "서울특별시 용산구 이태원로 22", phone: "02-748-1111" },
  { name: "법무부 기록관", type: "기록관", region: "과천", address: "경기도 과천시 관문로 47", phone: "02-2110-3000" },

  // 광역자치단체 기록관
  { name: "서울특별시 기록관", type: "기록관", region: "서울", address: "서울특별시 중구 세종대로 110", phone: "02-120" },
  { name: "부산광역시 기록관", type: "기록관", region: "부산", address: "부산광역시 연제구 중앙대로 1001", phone: "051-120" },
  { name: "대구광역시 기록관", type: "기록관", region: "대구", address: "대구광역시 중구 공평로 88", phone: "053-120" },
  { name: "인천광역시 기록관", type: "기록관", region: "인천", address: "인천광역시 남동구 정각로 29", phone: "032-120" },
  { name: "광주광역시 기록관", type: "기록관", region: "광주", address: "광주광역시 서구 내방로 111", phone: "062-120" },
  { name: "대전광역시 기록관", type: "기록관", region: "대전", address: "대전광역시 서구 둔산로 100", phone: "042-120" },
  { name: "울산광역시 기록관", type: "기록관", region: "울산", address: "울산광역시 남구 중앙로 201", phone: "052-120" },
  { name: "세종특별자치시 기록관", type: "기록관", region: "세종", address: "세종특별자치시 한누리대로 2130", phone: "044-120" },
  { name: "경기도 기록관", type: "기록관", region: "수원", address: "경기도 수원시 영통구 도청로 30", phone: "031-120" },

  // 특수기록관
  { name: "국가정보원 특수기록관", type: "특수기록관", region: "서울", address: "비공개", phone: "비공개", specialNote: "정보 및 보안업무 기록물" },
  { name: "외교부 특수기록관", type: "특수기록관", region: "서울", address: "서울특별시 종로구 사직로8길 60", phone: "02-2100-2114", specialNote: "외교 문서 전문 관리" },
];

// 검색
export function searchInstitutions(query: string): Institution[] {
  const q = query.toLowerCase();
  return INSTITUTIONS.filter(inst =>
    inst.name.toLowerCase().includes(q) ||
    inst.region.toLowerCase().includes(q) ||
    inst.type.includes(q) ||
    (inst.specialNote && inst.specialNote.toLowerCase().includes(q))
  );
}

// 유형별 조회
export function getByType(type: Institution["type"]): Institution[] {
  return INSTITUTIONS.filter(inst => inst.type === type);
}

// 지역별 조회
export function getByRegion(region: string): Institution[] {
  return INSTITUTIONS.filter(inst => inst.region.includes(region));
}

// 전체 목록 포맷
export function formatDirectory(institutions?: Institution[]): string {
  const list = institutions || INSTITUTIONS;
  let result = `📒 기록관리기관 디렉토리 (${list.length}개 기관)\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

  const grouped = new Map<string, Institution[]>();
  for (const inst of list) {
    const key = inst.type;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(inst);
  }

  for (const [type, insts] of grouped) {
    result += `🏛️ ${type} (${insts.length}개)\n`;
    for (const inst of insts) {
      result += `  📌 ${inst.name} [${inst.region}]\n`;
      result += `     📞 ${inst.phone}`;
      if (inst.website) result += ` | 🌐 ${inst.website}`;
      result += "\n";
      if (inst.specialNote) result += `     💡 ${inst.specialNote}\n`;
    }
    result += "\n";
  }

  return result;
}

// 통계
export function getDirectoryStats() {
  return {
    total: INSTITUTIONS.length,
    byType: {
      "영구기록물관리기관": getByType("영구기록물관리기관").length,
      "기록관": getByType("기록관").length,
      "특수기록관": getByType("특수기록관").length,
    },
    regions: [...new Set(INSTITUTIONS.map(i => i.region))],
  };
}
