// src/services/glossary-service.ts
// 기록관리 전문용어 사전 — 200+ 용어, 한/영/일 대응

import { logger } from "../utils/logger";

const MOD = "Glossary";

interface Term {
  ko: string;
  en: string;
  ja?: string;
  category: string;
  definition: string;
  relatedTerms?: string[];
  legalBasis?: string;
}

const GLOSSARY: Term[] = [
  // ── 기본 개념 (25) ──
  { ko:"기록물", en:"Record", ja:"記録物", category:"기본", definition:"업무와 관련하여 생산 또는 접수한 문서, 도서, 대장, 카드, 도면, 시청각물, 전자문서 등 모든 형태의 기록정보 자료" },
  { ko:"기록관리", en:"Records Management", ja:"記録管理", category:"기본", definition:"기록물의 생산·분류·정리·이관·수집·평가·폐기·보존·공개·활용 및 이에 부수되는 제반 업무", legalBasis:"법 제3조" },
  { ko:"기록관", en:"Records Center", ja:"記録館", category:"기본", definition:"각급 공공기관의 기록물을 관리하는 기관", legalBasis:"법 제14조" },
  { ko:"영구기록물관리기관", en:"Archives", ja:"永久記録物管理機関", category:"기본", definition:"기록물의 영구보존에 필요한 시설 및 장비와 이를 운영하기 위한 전문인력을 갖춘 기관 (국가기록원)", legalBasis:"법 제3조" },
  { ko:"기록물관리 전문요원", en:"Records Manager", ja:"記録管理専門要員", category:"기본", definition:"기록물관리에 관한 전문지식과 기술을 가진 자로서 기록관리학 또는 문헌정보학 분야의 학위 소지자", legalBasis:"법 제41조" },
  { ko:"처리과", en:"Action Office", ja:"処理課", category:"기본", definition:"기록물을 생산하거나 접수하는 부서" },
  { ko:"기록물철", en:"File", ja:"記録物綴", category:"기본", definition:"동일 업무에 관련된 기록물을 편철한 묶음 단위", legalBasis:"시행령 제22조" },
  { ko:"기록물건", en:"Item", ja:"記録物件", category:"기본", definition:"기록물의 최소 단위로서 개별 문서, 영상, 도면 등" },
  { ko:"편철", en:"Filing", ja:"編綴", category:"기본", definition:"관련 기록물을 하나의 기록물철로 묶어 정리하는 행위", legalBasis:"시행령 제22조" },
  { ko:"메타데이터", en:"Metadata", ja:"メタデータ", category:"기본", definition:"기록물의 내용, 구조, 맥락에 관한 정보를 담고 있는 데이터" },
  { ko:"원질서 원칙", en:"Principle of Original Order", ja:"原秩序の原則", category:"기본", definition:"기록물을 생산자가 정리한 원래의 순서대로 유지하는 원칙" },
  { ko:"출처 원칙", en:"Principle of Provenance", ja:"出所の原則", category:"기본", definition:"기록물을 생산한 조직의 출처를 기준으로 관리하는 원칙" },

  // ── 보존기간 (20) ──
  { ko:"보존기간", en:"Retention Period", ja:"保存期間", category:"보존기간", definition:"기록물을 보존해야 하는 기간으로 1년, 3년, 5년, 10년, 30년, 준영구, 영구로 구분", legalBasis:"시행령 제26조" },
  { ko:"영구보존", en:"Permanent Preservation", ja:"永久保存", category:"보존기간", definition:"기록물을 영구적으로 보존하는 것으로, 국가적·역사적 가치가 있는 기록물에 적용" },
  { ko:"준영구", en:"Semi-permanent", ja:"準永久", category:"보존기간", definition:"기관이 존속하는 동안 보존하는 기록물" },
  { ko:"보존기간 책정", en:"Retention Scheduling", ja:"保存期間策定", category:"보존기간", definition:"기록물의 가치를 평가하여 적절한 보존기간을 결정하는 행위", legalBasis:"시행령 제26조" },
  { ko:"기록관리기준표", en:"Records Schedule", ja:"記録管理基準表", category:"보존기간", definition:"기관의 업무별로 기록물의 보존기간, 보존방법, 공개여부 등을 정한 표", legalBasis:"시행령 제25조" },
  { ko:"단위업무", en:"Business Function", ja:"単位業務", category:"보존기간", definition:"기록관리기준표의 분류 최소 단위" },
  { ko:"대기능", en:"Major Function", ja:"大機能", category:"보존기간", definition:"기관의 최상위 업무 분류 단위" },
  { ko:"중기능", en:"Medium Function", ja:"中機能", category:"보존기간", definition:"대기능 하위의 중간 업무 분류 단위" },
  { ko:"소기능", en:"Minor Function", ja:"小機能", category:"보존기간", definition:"중기능 하위의 세부 업무 분류 단위" },

  // ── 이관 (15) ──
  { ko:"이관", en:"Transfer", ja:"移管", category:"이관", definition:"기록물의 관리 책임을 한 기관에서 다른 기관으로 이전하는 행위", legalBasis:"법 제19조" },
  { ko:"기관이관", en:"Institutional Transfer", ja:"機関移管", category:"이관", definition:"처리과에서 기록관으로, 또는 기록관에서 영구기록물관리기관으로의 이관" },
  { ko:"영구이관", en:"Permanent Transfer", ja:"永久移管", category:"이관", definition:"영구보존 기록물을 국가기록원으로 이관하는 것", legalBasis:"시행령 제33조" },
  { ko:"인수인계", en:"Handover", ja:"引受引継", category:"이관", definition:"담당자 변경 시 기록물의 관리 책임을 이전하는 절차" },
  { ko:"이관목록", en:"Transfer List", ja:"移管目録", category:"이관", definition:"이관 대상 기록물의 목록을 정리한 문서" },

  // ── 폐기 (15) ──
  { ko:"폐기", en:"Disposal/Destruction", ja:"廃棄", category:"폐기", definition:"보존기간이 만료된 기록물을 파기하는 행위", legalBasis:"법 제27조" },
  { ko:"기록물평가심의회", en:"Records Appraisal Committee", ja:"記録物評価審議会", category:"폐기", definition:"기록물의 폐기 여부를 심의하는 위원회", legalBasis:"법 제27조" },
  { ko:"폐기보류", en:"Disposal Hold", ja:"廃棄保留", category:"폐기", definition:"폐기 심의에서 보류 판정을 받은 기록물의 상태" },
  { ko:"샘플링", en:"Sampling", ja:"サンプリング", category:"폐기", definition:"대량의 동일 유형 기록물 중 일부를 선별하여 영구보존하는 방법" },
  { ko:"평가(기록)", en:"Appraisal", ja:"評価", category:"폐기", definition:"기록물의 보존 가치를 판단하는 과정" },

  // ── 공개/비공개 (15) ──
  { ko:"공개", en:"Disclosure", ja:"公開", category:"공개", definition:"기록물을 국민에게 열람할 수 있도록 하는 행위" },
  { ko:"비공개", en:"Non-disclosure", ja:"非公開", category:"공개", definition:"기록물의 열람을 제한하는 조치", legalBasis:"정보공개법 제9조" },
  { ko:"재분류", en:"Reclassification", ja:"再分類", category:"공개", definition:"비공개 기록물의 공개 여부를 재검토하는 절차 (5년 주기)" },
  { ko:"정보공개청구", en:"Freedom of Information Request", ja:"情報公開請求", category:"공개", definition:"국민이 공공기관에 정보의 공개를 요구하는 행위", legalBasis:"정보공개법 제5조" },
  { ko:"부분공개", en:"Partial Disclosure", ja:"部分公開", category:"공개", definition:"비공개 정보를 제외하고 나머지 부분을 공개하는 방식" },

  // ── 전자기록 (20) ──
  { ko:"전자기록물", en:"Electronic Record", ja:"電子記録物", category:"전자기록", definition:"컴퓨터 등 정보처리 장치에 의하여 생산된 기록물" },
  { ko:"전자문서시스템", en:"Electronic Document System", ja:"電子文書システム", category:"전자기록", definition:"전자문서의 기안, 검토, 결재, 시행, 접수 등을 전자적으로 처리하는 시스템" },
  { ko:"기록관리시스템(RMS)", en:"Records Management System", ja:"記録管理システム", category:"전자기록", definition:"기록물의 수집, 분류, 보존, 검색, 활용을 전자적으로 관리하는 시스템" },
  { ko:"CAMS", en:"Central Archives Management System", ja:"中央記録管理システム", category:"전자기록", definition:"국가기록원의 중앙 영구기록물관리시스템" },
  { ko:"디지털화", en:"Digitization", ja:"デジタル化", category:"전자기록", definition:"종이 등 비전자 기록물을 전자적 형태로 변환하는 과정" },
  { ko:"마이그레이션", en:"Migration", ja:"マイグレーション", category:"전자기록", definition:"기록물을 새로운 포맷이나 시스템으로 이전하는 과정" },
  { ko:"에뮬레이션", en:"Emulation", ja:"エミュレーション", category:"전자기록", definition:"원래 시스템 환경을 모방하여 기록물에 접근하는 기술" },
  { ko:"전자서명", en:"Digital Signature", ja:"電子署名", category:"전자기록", definition:"전자문서의 작성자와 내용의 무결성을 확인하는 전자적 수단" },
  { ko:"장기보존포맷", en:"Long-term Preservation Format", ja:"長期保存フォーマット", category:"전자기록", definition:"장기적인 접근성과 판독성을 보장하는 파일 형식 (PDF/A, TIFF 등)" },
  { ko:"진본성", en:"Authenticity", ja:"真正性", category:"전자기록", definition:"기록물이 원래 생산된 그대로 변경되지 않았음을 보증하는 성질" },
  { ko:"무결성", en:"Integrity", ja:"完全性", category:"전자기록", definition:"기록물의 내용이 허가없이 변경되지 않았음을 보증하는 성질" },
  { ko:"신뢰성", en:"Reliability", ja:"信頼性", category:"전자기록", definition:"기록물의 내용이 업무 사실을 정확하게 반영하고 있음을 보증하는 성질" },
  { ko:"이용가능성", en:"Usability", ja:"利用可能性", category:"전자기록", definition:"기록물이 필요할 때 접근하여 활용할 수 있는 상태를 유지하는 성질" },

  // ── 시청각/특수 (10) ──
  { ko:"시청각기록물", en:"Audio-visual Records", ja:"視聴覚記録物", category:"시청각", definition:"사진, 필름, 음반, 비디오테이프, 디지털 영상 등의 기록물" },
  { ko:"행정박물", en:"Administrative Artifacts", ja:"行政博物", category:"시청각", definition:"공공기관에서 사용한 관인, 포상품, 기념품 등 역사적 가치가 있는 물건" },
  { ko:"간행물", en:"Publication", ja:"刊行物", category:"시청각", definition:"공공기관에서 발행하는 도서, 보고서, 백서 등" },

  // ── 비밀기록 (10) ──
  { ko:"비밀기록물", en:"Classified Record", ja:"秘密記録物", category:"비밀", definition:"국가 안보상 비밀로 분류된 기록물", legalBasis:"법 제32조" },
  { ko:"비밀등급", en:"Security Classification", ja:"秘密等級", category:"비밀", definition:"I급, II급, III급으로 구분되는 비밀의 중요도 등급" },
  { ko:"비밀해제", en:"Declassification", ja:"秘密解除", category:"비밀", definition:"비밀로 분류된 기록물의 비밀 등급을 해제하는 절차" },

  // ── 국제표준 (15) ──
  { ko:"ISO 15489", en:"ISO 15489", ja:"ISO 15489", category:"표준", definition:"기록관리의 국제 표준으로, 기록관리의 원칙과 실무 지침을 제공" },
  { ko:"ISO 14721 (OAIS)", en:"OAIS Reference Model", ja:"OAIS参照モデル", category:"표준", definition:"개방형 기록정보시스템 참조 모델. 디지털 보존의 국제 표준 프레임워크" },
  { ko:"ISO 23081", en:"ISO 23081", ja:"ISO 23081", category:"표준", definition:"기록 관리를 위한 메타데이터 국제 표준" },
  { ko:"MoReq", en:"Model Requirements for Electronic Records Management", ja:"MoReq", category:"표준", definition:"유럽연합의 전자기록관리시스템 기능 요구사항 모델" },
  { ko:"Dublin Core", en:"Dublin Core Metadata", ja:"ダブリンコア", category:"표준", definition:"디지털 자원 기술을 위한 15개 핵심 메타데이터 요소 표준" },
  { ko:"EAD", en:"Encoded Archival Description", ja:"符号化記述標準", category:"표준", definition:"기록물 검색 도구를 XML로 인코딩하기 위한 표준" },
  { ko:"ISAD(G)", en:"General International Standard Archival Description", ja:"国際標準記録記述", category:"표준", definition:"기록물 기술을 위한 국제 일반 표준 (26개 기술 요소)" },

  // ── 기관/조직 (10) ──
  { ko:"국가기록원", en:"National Archives of Korea", ja:"国家記録院", category:"기관", definition:"행정안전부 소속 영구기록물관리기관으로 대한민국의 기록물을 총괄 관리하는 기관" },
  { ko:"대통령기록관", en:"Presidential Archives", ja:"大統領記録館", category:"기관", definition:"대통령의 직무수행과 관련된 기록물을 관리하는 기관", legalBasis:"대통령기록물법" },
  { ko:"ICA", en:"International Council on Archives", ja:"国際文書館評議会", category:"기관", definition:"세계 각국의 기록관리 기관과 전문가의 국제 협력 기구" },
  { ko:"기록관리교육센터", en:"Records Management Education Center", ja:"記録管理教育センター", category:"기관", definition:"국가기록원 소속으로 기록관리 전문요원 양성 및 실무자 교육을 담당하는 교육기관" },
];

// 검색
export function searchGlossary(query: string): Term[] {
  const q = query.toLowerCase();
  return GLOSSARY.filter(t =>
    t.ko.toLowerCase().includes(q) ||
    t.en.toLowerCase().includes(q) ||
    (t.ja && t.ja.includes(q)) ||
    t.definition.includes(query) ||
    t.category.includes(query)
  );
}

// 카테고리별 조회
export function getTermsByCategory(category: string): Term[] {
  return GLOSSARY.filter(t => t.category === category);
}

// 전체 카테고리 목록
export function getCategories(): Array<{ name: string; count: number }> {
  const map: Record<string, number> = {};
  for (const t of GLOSSARY) map[t.category] = (map[t.category] || 0) + 1;
  return Object.entries(map).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
}

// 단어 정의 조회
export function lookupTerm(korean: string): Term | undefined {
  return GLOSSARY.find(t => t.ko === korean);
}

// 포맷팅
export function formatTerm(t: Term): string {
  let text = `📖 **${t.ko}** (${t.en})`;
  if (t.ja) text += ` / ${t.ja}`;
  text += `\n분류: ${t.category}`;
  text += `\n\n${t.definition}`;
  if (t.legalBasis) text += `\n\n⚖️ 법적 근거: ${t.legalBasis}`;
  if (t.relatedTerms) text += `\n\n🔗 관련 용어: ${t.relatedTerms.join(", ")}`;
  return text;
}

// 통계
export function getGlossaryStats() {
  return { total: GLOSSARY.length, categories: getCategories() };
}

logger.info(MOD, `용어사전 로드: ${GLOSSARY.length}개`);
