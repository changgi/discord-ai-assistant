// src/services/curriculum-service.ts
// 기록관리 교육과정 커리큘럼 DB — 학습 경로 + 추천 시스템

import { logger } from "../utils/logger";

const MOD = "Curriculum";

interface Course {
  id: string;
  name: string;
  level: "입문" | "기초" | "심화" | "전문";
  duration: string;
  target: string;
  topics: string[];
  prerequisites: string[];  // 선수 과목 ID
  objectives: string[];
  assessment: string;
}

const COURSES: Course[] = [
  // 입문 과정
  { id:"C01", name:"기록관리 개론", level:"입문", duration:"2일(16시간)", target:"신규 공무원, 기록관리 입문자",
    topics:["기록관리의 의의와 필요성","공공기록물법 체계 이해","기록물의 종류와 분류","기록물 생애주기(Lifecycle)","기록관리 전문요원의 역할"],
    prerequisites:[], objectives:["기록관리의 기본 개념 이해","공공기록물법의 구조 파악","기록물 분류 체계 이해"], assessment:"온라인 평가(20문항)" },
  { id:"C02", name:"기록관리시스템(RMS) 실습", level:"입문", duration:"1일(8시간)", target:"기록관리시스템 사용자",
    topics:["RMS 로그인 및 기본 조작","문서 등록 및 검색","기록물철 생성 및 편철","결재문서 이관 실습","기록물 현황 조회"],
    prerequisites:["C01"], objectives:["RMS 기본 조작 능력 습득","전자문서 등록 및 관리 실습"], assessment:"실습 과제" },

  // 기초 과정
  { id:"C03", name:"보존기간 책정 실무", level:"기초", duration:"2일(16시간)", target:"기록물관리 담당자",
    topics:["보존기간 책정 기준 (시행령 제26조)","기록관리기준표 작성법","단위업무별 분류 체계","보존기간 변경 절차","보존기간 책정 사례 분석"],
    prerequisites:["C01"], objectives:["보존기간 책정 기준 숙지","기록관리기준표 작성 능력"], assessment:"기록관리기준표 작성 실습" },
  { id:"C04", name:"기록물 이관 실무", level:"기초", duration:"1일(8시간)", target:"기록물관리 담당자",
    topics:["이관 대상 확인 및 목록 작성","처리과→기록관 이관 절차","기록관→영구기록물관리기관 이관","이관 기한 계산 방법","이관 시 주의사항"],
    prerequisites:["C01","C03"], objectives:["이관 절차 숙지","이관 목록 작성 능력"], assessment:"이관 목록 작성 실습" },
  { id:"C05", name:"기록물 폐기 실무", level:"기초", duration:"1일(8시간)", target:"기록물관리 담당자",
    topics:["폐기 대상 확인 절차","기록물평가심의회 운영","폐기 목록 작성 및 통보","폐기보류 처리","개인정보 포함 기록물 폐기"],
    prerequisites:["C01","C03"], objectives:["폐기 절차 숙지","평가심의회 운영 능력"], assessment:"폐기 목록 작성 실습" },
  { id:"C06", name:"정보공개 및 비공개 관리", level:"기초", duration:"1일(8시간)", target:"기록물관리 담당자, 정보공개 담당자",
    topics:["정보공개법 이해","비공개 대상 정보 (제9조)","비공개 재분류 절차","정보공개 청구 대응","부분공개 기준"],
    prerequisites:["C01"], objectives:["정보공개법 실무 이해","비공개 관리 능력"], assessment:"비공개 사유 분류 실습" },

  // 심화 과정
  { id:"C07", name:"전자기록물 장기보존", level:"심화", duration:"3일(24시간)", target:"기록물관리 전문요원",
    topics:["전자기록물 보존 전략","장기보존포맷 (PDF/A, TIFF)","마이그레이션 계획 수립","OAIS 참조 모델","디지털 보존 메타데이터 (PREMIS)","무결성 검증 (체크섬)"],
    prerequisites:["C03","C04"], objectives:["전자기록물 장기보존 전략 수립","OAIS 모델 이해"], assessment:"장기보존 계획서 작성" },
  { id:"C08", name:"비밀기록물 관리", level:"심화", duration:"2일(16시간)", target:"비밀취급인가자, 기록물관리 전문요원",
    topics:["비밀기록물 분류 체계","비밀 등급별 관리 기준","비밀기록물 생산 및 관리","비밀 해제 절차","보안 사고 대응"],
    prerequisites:["C01"], objectives:["비밀기록물 관리 체계 이해","보안 관리 능력"], assessment:"보안 관리 계획서 작성" },

  // 전문 과정
  { id:"C09", name:"기록관리 전문요원 양성과정", level:"전문", duration:"5일(40시간)", target:"기록관리 전문요원 후보자",
    topics:["기록관리 이론과 실무 종합","공공기록물법 심층 해석","기록관리기준표 고급 실습","디지털 보존 전략","기록물 평가와 선별","기관 기록관리 체계 설계","기록관리 교육 및 홍보 전략"],
    prerequisites:["C03","C04","C05","C06"], objectives:["기록관리 전문요원으로서의 종합 역량"], assessment:"종합 평가 (필기+실습+발표)" },
  { id:"C10", name:"AI 기반 기록관리 혁신", level:"전문", duration:"2일(16시간)", target:"기록물관리 전문요원, IT 담당자",
    topics:["AI와 기록관리의 접점","자연어 처리(NLP)와 법령 해석","벡터 DB 활용 문서 검색","챗봇 기반 기록관리 자동화","AI 윤리와 기록관리"],
    prerequisites:["C09"], objectives:["AI 기술의 기록관리 적용 이해","AI 도구 활용 능력"], assessment:"AI 활용 기록관리 개선 방안 발표" },
];

// 학습 경로 추천
export function recommendPath(level: string): string {
  let path: Course[] = [];
  if (level === "입문" || level === "신규") {
    path = COURSES.filter(c => ["C01","C02"].includes(c.id));
  } else if (level === "기초" || level === "담당자") {
    path = COURSES.filter(c => ["C01","C03","C04","C05","C06"].includes(c.id));
  } else if (level === "심화" || level === "전문요원") {
    path = COURSES.filter(c => ["C03","C04","C07","C08","C09"].includes(c.id));
  } else {
    path = COURSES;
  }

  let text = `📚 학습 경로 추천 (${level})\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  for (let i = 0; i < path.length; i++) {
    const c = path[i];
    const icon = c.level === "입문" ? "🟢" : c.level === "기초" ? "🟡" : c.level === "심화" ? "🟠" : "🔴";
    text += `${icon} Step ${i+1}. ${c.name} [${c.level}]\n`;
    text += `   기간: ${c.duration} | 대상: ${c.target}\n`;
    if (c.prerequisites.length > 0) {
      const prereqs = c.prerequisites.map(p => COURSES.find(cc => cc.id === p)?.name || p).join(", ");
      text += `   선수: ${prereqs}\n`;
    }
    text += "\n";
  }
  return text;
}

// 과목 상세 조회
export function getCourseDetail(courseId: string): string {
  const c = COURSES.find(cc => cc.id === courseId);
  if (!c) return "과목을 찾을 수 없습니다.";

  let text = `📚 ${c.name} [${c.level}]\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  text += `⏱️ 기간: ${c.duration}\n👥 대상: ${c.target}\n🎯 평가: ${c.assessment}\n\n`;
  text += `📋 학습 목표\n`;
  for (const obj of c.objectives) text += `  • ${obj}\n`;
  text += `\n📖 교육 내용\n`;
  for (let i = 0; i < c.topics.length; i++) text += `  ${i+1}. ${c.topics[i]}\n`;
  return text;
}

// 전체 과목 목록
export function listCourses(): string {
  let text = `📚 기록관리 교육과정 목록 (${COURSES.length}개)\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  for (const level of ["입문","기초","심화","전문"]) {
    const courses = COURSES.filter(c => c.level === level);
    const icon = level === "입문" ? "🟢" : level === "기초" ? "🟡" : level === "심화" ? "🟠" : "🔴";
    text += `${icon} ${level} (${courses.length}개)\n`;
    for (const c of courses) text += `  • [${c.id}] ${c.name} (${c.duration})\n`;
    text += "\n";
  }
  return text;
}

export function getCurriculumStats() {
  return { total: COURSES.length, byLevel: { 입문: 2, 기초: 4, 심화: 2, 전문: 2 } };
}
