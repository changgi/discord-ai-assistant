// src/services/certification-roadmap.ts
// 기록관리 자격증 로드맵 — 자격요건/시험과목/학습계획

import { logger } from "../utils/logger";

const MOD = "CertRoadmap";

interface Certification {
  id: string;
  name: string;
  type: "국가자격" | "공인자격" | "민간자격";
  difficulty: "초급" | "중급" | "고급";
  eligibility: string[];
  examSubjects: Array<{ name: string; weight: number; topics: string[] }>;
  studyPlan: Array<{ week: string; focus: string; materials: string[] }>;
  tips: string[];
}

const CERTIFICATIONS: Certification[] = [
  {
    id: "CERT-001", name: "기록물관리 전문요원", type: "국가자격", difficulty: "고급",
    eligibility: ["기록관리학 또는 문헌정보학 석사 이상", "관련 분야 학사 + 실무경력 2년", "법 제41조에 따른 자격 요건 충족"],
    examSubjects: [
      { name: "기록관리론", weight: 25, topics: ["기록관리 원칙", "평가", "기술(Description)", "분류", "ISO 15489"] },
      { name: "기록관리법규", weight: 25, topics: ["공공기록물법", "시행령", "정보공개법", "대통령기록물법", "개인정보보호법"] },
      { name: "전자기록관리론", weight: 20, topics: ["OAIS 모델", "장기보존", "전자서명", "메타데이터", "디지털 포렌식"] },
      { name: "기록보존론", weight: 15, topics: ["보존환경", "복원기술", "매체관리", "재난대비"] },
      { name: "기록정보서비스론", weight: 15, topics: ["검색도구", "열람서비스", "전시/교육", "디지털 아카이브"] },
    ],
    studyPlan: [
      { week: "1~2주", focus: "기록관리론 기본", materials: ["ISO 15489 원문", "기록학 개론 교재"] },
      { week: "3~4주", focus: "공공기록물법", materials: ["법 전문(40조)", "시행령(80조)", "기출문제"] },
      { week: "5~6주", focus: "전자기록관리", materials: ["OAIS 모델 학습", "PREMIS 가이드"] },
      { week: "7~8주", focus: "보존론 + 서비스론", materials: ["보존환경 기준", "검색도구 사례"] },
      { week: "9~10주", focus: "모의고사 + 취약 보강", materials: ["모의고사 3회분", "오답 노트 정리"] },
    ],
    tips: ["법령 조문을 정확히 암기하세요 (특히 기한, 의무사항)", "OAIS 모델의 SIP/AIP/DIP 흐름을 완벽 이해하세요", "최근 3년 기출문제를 반복 풀어보세요"],
  },
  {
    id: "CERT-002", name: "정보관리기술사", type: "국가자격", difficulty: "고급",
    eligibility: ["기술사 시험 응시 자격 (관련 경력 4년+)", "기사 자격 취득 후 4년 이상 실무"],
    examSubjects: [
      { name: "정보관리 일반", weight: 30, topics: ["정보시스템", "DB설계", "데이터모델링", "빅데이터"] },
      { name: "소프트웨어공학", weight: 25, topics: ["개발방법론", "프로젝트관리", "품질관리", "테스트"] },
      { name: "보안/법규", weight: 25, topics: ["정보보안", "개인정보보호", "전자정부법", "기록관리법"] },
      { name: "실무면접", weight: 20, topics: ["프로젝트 경험", "기술 리더십", "문제해결"] },
    ],
    studyPlan: [
      { week: "1~4주", focus: "핵심 이론 정리", materials: ["정보관리기술사 교재", "기출 키워드 100선"] },
      { week: "5~8주", focus: "서브노트 작성", materials: ["토픽별 서브노트", "모범답안 분석"] },
      { week: "9~12주", focus: "모의시험 + 스터디", materials: ["주 1회 모의시험", "상호 첨삭"] },
    ],
    tips: ["답안 구조화가 핵심 (서론-본론-결론)", "최신 기술 트렌드(AI, 클라우드)를 법/제도와 연결하세요"],
  },
];

export function getCertificationRoadmap(certId?: string): string {
  if (certId) {
    const cert = CERTIFICATIONS.find(c => c.id === certId);
    if (!cert) return "해당 자격증을 찾을 수 없습니다.";
    return formatCertification(cert);
  }

  let text = `🎓 **기록관리 자격증 로드맵** (${CERTIFICATIONS.length}개)\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  for (const c of CERTIFICATIONS) {
    const icon = c.difficulty === "초급" ? "🟢" : c.difficulty === "중급" ? "🟡" : "🔴";
    text += `${icon} **${c.name}** [${c.type}/${c.difficulty}]\n`;
    text += `   자격: ${c.eligibility[0]}\n`;
    text += `   과목: ${c.examSubjects.map(s => s.name).join(", ")}\n\n`;
  }
  return text;
}

function formatCertification(cert: Certification): string {
  let text = `🎓 **${cert.name}** [${cert.type}/${cert.difficulty}]\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  text += `📋 **응시 자격**\n`;
  for (const e of cert.eligibility) text += `  • ${e}\n`;
  text += `\n📝 **시험 과목**\n`;
  for (const s of cert.examSubjects) {
    text += `  📘 ${s.name} (${s.weight}%): ${s.topics.join(", ")}\n`;
  }
  text += `\n📅 **학습 계획 (${cert.studyPlan.length}단계)**\n`;
  for (const p of cert.studyPlan) {
    text += `  📌 ${p.week}: ${p.focus}\n     자료: ${p.materials.join(", ")}\n`;
  }
  text += `\n💡 **합격 팁**\n`;
  for (const t of cert.tips) text += `  • ${t}\n`;
  return text;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 기관 간 벤치마킹 비교기
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { diagnoseInstitution } from "./institution-analyzer";
import type { } from "./institution-analyzer";

export function compareInstitutions(
  profileA: Parameters<typeof diagnoseInstitution>[0],
  profileB: Parameters<typeof diagnoseInstitution>[0]
): string {
  const diagA = diagnoseInstitution(profileA);
  const diagB = diagnoseInstitution(profileB);

  let text = `📊 **기관 벤치마킹 비교**\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  text += `| 항목 | ${diagA.institution} | ${diagB.institution} |\n`;
  text += `|------|------|------|\n`;
  text += `| 종합 등급 | **${diagA.grade}** (${diagA.overallScore}점) | **${diagB.grade}** (${diagB.overallScore}점) |\n`;

  for (let i = 0; i < diagA.categories.length; i++) {
    const cA = diagA.categories[i];
    const cB = diagB.categories[i];
    const winner = cA.score > cB.score ? "←" : cA.score < cB.score ? "→" : "=";
    text += `| ${cA.name} | ${cA.score}/${cA.maxScore} ${cA.status} | ${cB.score}/${cB.maxScore} ${cB.status} ${winner} |\n`;
  }

  text += `\n📈 **차이 분석**\n`;
  const diff = diagA.overallScore - diagB.overallScore;
  if (Math.abs(diff) < 5) {
    text += `두 기관의 기록관리 수준이 유사합니다.\n`;
  } else {
    const better = diff > 0 ? diagA.institution : diagB.institution;
    const worse = diff > 0 ? diagB.institution : diagA.institution;
    text += `${better}이(가) ${Math.abs(diff)}점 우위입니다.\n`;
    text += `${worse}의 개선 필요 영역:\n`;
    const worseD = diff > 0 ? diagB : diagA;
    for (const cat of worseD.categories.filter(c => c.status === "심각" || c.status === "미흡")) {
      text += `  🔴 ${cat.name}: ${cat.issues.join(", ")}\n`;
    }
  }

  return text;
}

logger.info(MOD, `자격증 로드맵: ${CERTIFICATIONS.length}개`);
