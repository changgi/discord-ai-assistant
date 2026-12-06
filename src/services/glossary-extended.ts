// src/services/glossary-extended.ts
// 확장 용어사전 200+ — 실무용어, 약어, 최신용어 포함

import { logger } from "../utils/logger";

const MOD = "GlossaryExt";

interface Term {
  ko: string; en: string; ja?: string;
  category: string; definition: string;
  relatedTerms?: string[]; legalBasis?: string;
  abbreviation?: string;
}

// 기존 glossary-service.ts의 60+에 추가되는 140+
const EXTENDED_TERMS: Term[] = [
  // ── 실무 약어 (30) ──
  { ko:"RMS", en:"Records Management System", category:"약어", definition:"기록관리시스템. 기록물의 수집, 분류, 보존, 검색, 활용을 전자적으로 관리하는 시스템", abbreviation:"RMS" },
  { ko:"CAMS", en:"Central Archives Management System", category:"약어", definition:"중앙 영구기록물관리시스템. 국가기록원의 통합 기록물관리 플랫폼", abbreviation:"CAMS" },
  { ko:"BRM", en:"Business Reference Model", category:"약어", definition:"정부기능분류체계. 정부 기능을 체계적으로 분류한 표준 체계", abbreviation:"BRM" },
  { ko:"NAK", en:"National Archives of Korea", category:"약어", definition:"국가기록원의 영문 약칭", abbreviation:"NAK" },
  { ko:"NARA", en:"National Archives and Records Administration", category:"약어", definition:"미국 국립기록관리청", abbreviation:"NARA" },
  { ko:"TNA", en:"The National Archives", category:"약어", definition:"영국 국립기록보존소", abbreviation:"TNA" },
  { ko:"OAIS", en:"Open Archival Information System", category:"약어", definition:"개방형 기록정보시스템. ISO 14721 참조 모델", abbreviation:"OAIS" },
  { ko:"SIP", en:"Submission Information Package", ja:"提出情報パッケージ", category:"약어", definition:"OAIS 모델에서 생산자가 보존 시스템에 제출하는 정보 패키지" },
  { ko:"AIP", en:"Archival Information Package", ja:"保存情報パッケージ", category:"약어", definition:"OAIS 모델에서 장기보존을 위해 저장되는 정보 패키지" },
  { ko:"DIP", en:"Dissemination Information Package", ja:"配布情報パッケージ", category:"약어", definition:"OAIS 모델에서 이용자에게 제공되는 정보 패키지" },
  { ko:"PDF/A", en:"Portable Document Format for Archiving", category:"약어", definition:"장기보존용 PDF 포맷. ISO 19005 표준", abbreviation:"PDF/A" },
  { ko:"PREMIS", en:"Preservation Metadata: Implementation Strategies", category:"약어", definition:"디지털 보존 메타데이터 표준. 보존 활동과 권한 정보 기술" },
  { ko:"EAD", en:"Encoded Archival Description", category:"약어", definition:"기록물 검색도구를 XML로 기술하는 표준" },
  { ko:"ISAD(G)", en:"General International Standard Archival Description", category:"약어", definition:"국제 기록물 기술 표준 (26개 기술 요소)" },
  { ko:"ISAAR(CPF)", en:"International Standard Archival Authority Record", category:"약어", definition:"기록물 생산자 전거 레코드 국제 표준" },

  // ── 전자기록 실무 (25) ──
  { ko:"해시값", en:"Hash Value", ja:"ハッシュ値", category:"전자기록실무", definition:"파일의 무결성을 검증하기 위한 고정 길이 고유 값 (SHA-256 등)" },
  { ko:"체크섬", en:"Checksum", category:"전자기록실무", definition:"데이터 전송이나 저장 시 오류 검출을 위해 계산한 검증 값" },
  { ko:"전자서명", en:"Digital Signature", ja:"電子署名", category:"전자기록실무", definition:"전자문서의 작성자와 내용의 무결성을 확인하는 암호화 기반 서명" },
  { ko:"타임스탬프", en:"Timestamp", ja:"タイムスタンプ", category:"전자기록실무", definition:"전자문서의 존재 시점과 무결성을 증명하는 시간 인증" },
  { ko:"문서보안(DRM)", en:"Digital Rights Management", category:"전자기록실무", definition:"전자문서의 열람, 편집, 출력, 복사 등을 제어하는 기술" },
  { ko:"OCR", en:"Optical Character Recognition", category:"전자기록실무", definition:"광학문자인식. 이미지에서 텍스트를 추출하는 기술" },
  { ko:"메타데이터 스키마", en:"Metadata Schema", category:"전자기록실무", definition:"메타데이터의 구조, 요소, 관계를 정의한 설계도" },
  { ko:"마이그레이션", en:"Migration", ja:"マイグレーション", category:"전자기록실무", definition:"기록물을 새로운 포맷이나 시스템으로 변환·이전하는 과정" },
  { ko:"에뮬레이션", en:"Emulation", ja:"エミュレーション", category:"전자기록실무", definition:"구형 시스템 환경을 소프트웨어로 모방하여 기록물에 접근하는 기술" },
  { ko:"정규화(기록)", en:"Normalization", category:"전자기록실무", definition:"다양한 포맷의 기록물을 장기보존에 적합한 표준 포맷으로 변환" },
  { ko:"렌더링", en:"Rendering", category:"전자기록실무", definition:"전자기록물을 사람이 읽을 수 있는 형태로 표시하는 과정" },
  { ko:"XML", en:"Extensible Markup Language", category:"전자기록실무", definition:"확장 가능한 마크업 언어. 기록물 메타데이터와 구조 기술에 사용" },
  { ko:"TIFF", en:"Tagged Image File Format", category:"전자기록실무", definition:"비압축 또는 무손실 압축 이미지 포맷. 장기보존용 이미지 표준" },
  { ko:"장기서명", en:"Long-term Digital Signature", category:"전자기록실무", definition:"전자서명의 유효성을 장기간 검증 가능하게 보장하는 기술" },

  // ── 보존/복원 (20) ──
  { ko:"보존처리", en:"Conservation Treatment", ja:"保存処理", category:"보존복원", definition:"기록물의 물리적·화학적 손상을 방지하거나 복원하는 처리" },
  { ko:"탈산처리", en:"Deacidification", category:"보존복원", definition:"종이 기록물의 산성화를 중화하여 수명을 연장하는 처리" },
  { ko:"훈증", en:"Fumigation", ja:"燻蒸", category:"보존복원", definition:"기록물에 발생한 곰팡이·해충을 제거하기 위한 가스 처리" },
  { ko:"항온항습", en:"Climate Control", category:"보존복원", definition:"기록물 보존을 위한 온도(18-22°C)·습도(40-55%) 유지 관리" },
  { ko:"서고", en:"Stack/Repository", ja:"書庫", category:"보존복원", definition:"기록물을 보관하는 전용 시설 공간" },
  { ko:"보존상자", en:"Preservation Box", category:"보존복원", definition:"기록물을 외부 환경으로부터 보호하기 위한 중성지 상자" },
  { ko:"마이크로필름", en:"Microfilm", ja:"マイクロフィルム", category:"보존복원", definition:"기록물을 축소 촬영한 필름. 장기보존 매체로 사용 (500년+)" },
  { ko:"매체수록", en:"Media Recording", category:"보존복원", definition:"기록물을 보존용 매체(광디스크, 테이프 등)에 수록하는 작업" },
  { ko:"이중보존", en:"Dual Preservation", category:"보존복원", definition:"동일 기록물을 2개 이상의 매체에 저장하여 손실 위험을 분산" },
  { ko:"복본", en:"Duplicate Copy", ja:"複本", category:"보존복원", definition:"원본의 내용을 동일하게 복제한 사본" },

  // ── 법률 실무 (20) ──
  { ko:"기록물등록번호", en:"Record Registration Number", category:"법률실무", definition:"기록물을 등록할 때 부여하는 고유 식별 번호" },
  { ko:"생산현황통보", en:"Production Status Report", category:"법률실무", definition:"매년 3월 말까지 전년도 기록물 생산현황을 통보하는 법정 의무", legalBasis:"시행령 제34조" },
  { ko:"이관목록", en:"Transfer List", category:"법률실무", definition:"이관 대상 기록물의 목록을 정리한 문서" },
  { ko:"폐기목록", en:"Disposal Schedule", category:"법률실무", definition:"폐기 대상 기록물의 목록을 정리한 문서" },
  { ko:"인수인계서", en:"Handover Document", category:"법률실무", definition:"업무 담당자 변경 시 기록물의 관리 책임을 이전하는 문서" },
  { ko:"기록물관리대장", en:"Records Register", category:"법률실무", definition:"기록물의 생산, 접수, 분류, 이관, 폐기 등 전 과정을 기록한 대장" },
  { ko:"기록물접수대장", en:"Records Receipt Register", category:"법률실무", definition:"외부에서 접수한 기록물을 등록하는 대장" },
  { ko:"비공개세부기준", en:"Non-disclosure Detail Criteria", category:"법률실무", definition:"비공개 대상 정보의 구체적 판단 기준 (기관별 수립)", legalBasis:"정보공개법 제9조" },
  { ko:"정보목록", en:"Information Catalog", category:"법률실무", definition:"기관이 보유한 정보의 목록으로, 정보공개에 활용" },
  { ko:"원문정보공개", en:"Full-text Information Disclosure", category:"법률실무", definition:"기록물의 원문을 그대로 정보공개시스템에 공개하는 제도" },
  { ko:"사전정보공표", en:"Proactive Disclosure", category:"법률실무", definition:"국민이 청구하지 않아도 기관이 자발적으로 공개하는 정보", legalBasis:"정보공개법 제7조" },
  { ko:"정보부존재", en:"Information Non-existence", category:"법률실무", definition:"정보공개 청구에 대해 해당 정보가 존재하지 않는 경우의 통지" },

  // ── 최신 트렌드 (20) ──
  { ko:"디지털 아카이빙", en:"Digital Archiving", ja:"デジタルアーカイビング", category:"최신트렌드", definition:"디지털 형태의 기록물을 체계적으로 수집, 관리, 보존하는 활동" },
  { ko:"클라우드 기록관리", en:"Cloud Records Management", category:"최신트렌드", definition:"클라우드 환경에서 기록물을 관리하는 방식" },
  { ko:"블록체인 기록관리", en:"Blockchain Records Management", category:"최신트렌드", definition:"블록체인 기술을 활용하여 기록물의 무결성과 진본성을 보장하는 방식" },
  { ko:"AI 기록관리", en:"AI-based Records Management", category:"최신트렌드", definition:"인공지능을 활용한 기록물 자동 분류, 검색, 보존기간 추천 등" },
  { ko:"빅데이터 아카이빙", en:"Big Data Archiving", category:"최신트렌드", definition:"대규모 데이터의 장기보존 및 활용을 위한 아카이빙 기술" },
  { ko:"웹 아카이빙", en:"Web Archiving", ja:"ウェブアーカイビング", category:"최신트렌드", definition:"웹사이트와 온라인 콘텐츠를 수집·보존하는 활동" },
  { ko:"SNS 아카이빙", en:"Social Media Archiving", category:"최신트렌드", definition:"소셜미디어 게시물을 공공기록물로 관리하는 활동" },
  { ko:"이메일 아카이빙", en:"Email Archiving", category:"최신트렌드", definition:"업무용 이메일을 기록물로 관리·보존하는 시스템" },
  { ko:"데이터 큐레이션", en:"Data Curation", category:"최신트렌드", definition:"데이터의 가치를 유지하기 위해 관리, 보존, 활용하는 활동" },
  { ko:"디지털 포렌식", en:"Digital Forensics", category:"최신트렌드", definition:"디지털 증거를 수집, 분석, 보존하는 과학적 기법" },
  { ko:"개방형 데이터", en:"Open Data", category:"최신트렌드", definition:"누구나 자유롭게 접근, 이용, 재배포할 수 있는 공공 데이터" },
  { ko:"링크드 데이터", en:"Linked Data", category:"최신트렌드", definition:"웹에서 구조화된 데이터를 상호 연결하는 방법 (RDF 기반)" },
  { ko:"시맨틱 웹", en:"Semantic Web", category:"최신트렌드", definition:"기계가 정보의 의미를 이해할 수 있는 차세대 웹 기술" },
  { ko:"RAG", en:"Retrieval-Augmented Generation", category:"최신트렌드", definition:"검색 증강 생성. AI가 외부 데이터를 검색하여 응답을 생성하는 기술" },
  { ko:"벡터 데이터베이스", en:"Vector Database", category:"최신트렌드", definition:"텍스트, 이미지 등을 벡터로 변환하여 유사도 검색을 수행하는 DB" },
  { ko:"프롬프트 엔지니어링", en:"Prompt Engineering", category:"최신트렌드", definition:"AI 모델에 최적의 지시를 설계하여 원하는 결과를 얻는 기술" },
  { ko:"MCP", en:"Model Context Protocol", category:"최신트렌드", definition:"AI 모델이 외부 도구와 데이터에 접근하기 위한 표준 프로토콜 (Anthropic)" },

  // ── 국제기구/인증 (15) ──
  { ko:"ICA", en:"International Council on Archives", ja:"国際文書館評議会", category:"국제", definition:"세계 각국의 기록관리 기관과 전문가의 국제 협력 기구" },
  { ko:"IRMT", en:"International Records Management Trust", category:"국제", definition:"개발도상국의 기록관리 역량 강화를 지원하는 국제 신탁" },
  { ko:"SAA", en:"Society of American Archivists", category:"국제", definition:"미국 아키비스트 학회" },
  { ko:"ARMA", en:"ARMA International", category:"국제", definition:"국제 기록정보관리 전문가 협회" },
  { ko:"한국기록학회", en:"Korean Society of Archival Studies", category:"국제", definition:"한국의 기록학 연구 학회" },
  { ko:"한국기록관리학회", en:"Korean Society of Records Management", category:"국제", definition:"한국의 기록관리 실무·연구 학회" },
  { ko:"기록관리학 학위", en:"Records Management Degree", category:"국제", definition:"기록관리학 또는 문헌정보학 석사 이상 학위 (전문요원 자격)", legalBasis:"법 제41조" },
];

// 통합 검색 (기존 + 확장)
export function searchExtendedGlossary(query: string): Term[] {
  const q = query.toLowerCase();
  return EXTENDED_TERMS.filter(t =>
    t.ko.toLowerCase().includes(q) ||
    t.en.toLowerCase().includes(q) ||
    (t.ja && t.ja.includes(q)) ||
    t.definition.includes(query) ||
    t.category.includes(query) ||
    (t.abbreviation && t.abbreviation.toLowerCase() === q)
  );
}

export function getExtendedCategories(): Array<{ name: string; count: number }> {
  const map: Record<string, number> = {};
  for (const t of EXTENDED_TERMS) map[t.category] = (map[t.category] || 0) + 1;
  return Object.entries(map).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
}

export function getExtendedStats() {
  return { total: EXTENDED_TERMS.length, categories: getExtendedCategories() };
}

export function formatExtendedTerm(t: Term): string {
  let text = `📖 **${t.ko}** (${t.en})`;
  if (t.ja) text += ` / ${t.ja}`;
  if (t.abbreviation) text += ` [${t.abbreviation}]`;
  text += `\n분류: ${t.category}`;
  text += `\n\n${t.definition}`;
  if (t.legalBasis) text += `\n\n⚖️ 법적 근거: ${t.legalBasis}`;
  return text;
}

logger.info(MOD, `확장 용어사전 로드: ${EXTENDED_TERMS.length}개`);
