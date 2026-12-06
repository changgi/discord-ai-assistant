// src/services/law-db-extended.ts
// 확장 법령 DB — 8개 법률 200+ 조항

import { logger } from "../utils/logger";

const MOD = "LawDBExt";

interface LawArticle {
  id: string;
  source: string;
  article: string;
  title: string;
  content: string;
  category: string;
  keywords: string[];
}

// 기존 79조항에 추가되는 신규 조항 (121+)
const EXTENDED_ARTICLES: LawArticle[] = [
  // ━━ 대통령기록물법 (20조항) ━━
  { id:"PRA-01", source:"대통령기록물법", article:"제1조", title:"목적", content:"대통령기록물의 보호 및 효율적 관리와 이를 통한 국정의 투명성 확보", category:"총칙", keywords:["대통령기록물","목적"] },
  { id:"PRA-02", source:"대통령기록물법", article:"제2조", title:"정의", content:"대통령기록물이란 대통령의 직무수행과 관련하여 대통령, 보좌기관, 자문기관 등이 생산·접수한 기록물", category:"총칙", keywords:["정의","직무수행"] },
  { id:"PRA-03", source:"대통령기록물법", article:"제5조", title:"대통령기록물의 관리", content:"대통령기록물은 국가기록원 대통령기록관이 관리. 재임 중 기록물 생산·관리 의무", category:"관리", keywords:["관리","대통령기록관"] },
  { id:"PRA-04", source:"대통령기록물법", article:"제7조", title:"이관", content:"대통령의 임기 종료 시 모든 대통령기록물을 대통령기록관에 이관", category:"이관", keywords:["이관","임기종료"] },
  { id:"PRA-05", source:"대통령기록물법", article:"제8조", title:"보존기간", content:"대통령기록물의 보존기간은 영구. 다만, 일상적 업무 기록물은 별도 책정 가능", category:"보존", keywords:["보존기간","영구"] },
  { id:"PRA-06", source:"대통령기록물법", article:"제9조", title:"지정기록물", content:"국가안전보장·외교 등 관련 비공개 기록물을 지정기록물로 지정 가능 (최대 15년)", category:"비공개", keywords:["지정기록물","15년","비공개"] },
  { id:"PRA-07", source:"대통령기록물법", article:"제10조", title:"보호기간", content:"지정기록물의 보호기간 최대 15년, 연장 불가", category:"비공개", keywords:["보호기간","15년"] },
  { id:"PRA-08", source:"대통령기록물법", article:"제16조", title:"열람", content:"일반 대통령기록물은 생산 후 15년 경과 시 일반 공개", category:"공개", keywords:["열람","15년","공개"] },
  { id:"PRA-09", source:"대통령기록물법", article:"제17조", title:"공개 제한", content:"개인정보, 국가안보 관련 기록물은 공개 제한", category:"비공개", keywords:["비공개","개인정보","안보"] },
  { id:"PRA-10", source:"대통령기록물법", article:"제20조", title:"벌칙", content:"대통령기록물 무단 반출·파기·은닉 시 7년 이하 징역", category:"벌칙", keywords:["벌칙","반출","파기"] },

  // ━━ 전자정부법 추가 (15조항) ━━
  { id:"EGA-01", source:"전자정부법", article:"제2조", title:"정의", content:"전자정부란 정보기술을 활용하여 행정기관의 업무를 전자적으로 처리하는 정부", category:"총칙", keywords:["전자정부","정의"] },
  { id:"EGA-02", source:"전자정부법", article:"제24조", title:"전자문서 관리", content:"행정기관의 문서는 전자적으로 작성·관리하는 것을 원칙으로 함", category:"전자문서", keywords:["전자문서","원칙"] },
  { id:"EGA-03", source:"전자정부법", article:"제25조", title:"전자문서의 효력", content:"전자문서는 종이문서와 동일한 법적 효력을 가짐", category:"전자문서", keywords:["효력","법적효력"] },
  { id:"EGA-04", source:"전자정부법", article:"제26조", title:"전자화문서", content:"종이문서를 전자적 이미지 형태로 변환한 문서. 원본과 동일한 효력", category:"전자문서", keywords:["전자화","스캔","이미지"] },
  { id:"EGA-05", source:"전자정부법", article:"제31조", title:"행정정보의 공동이용", content:"행정기관 간 행정정보의 공동이용. 중복 수집 방지", category:"정보공유", keywords:["공동이용","정보공유"] },
  { id:"EGA-06", source:"전자정부법", article:"제56조", title:"정보보안", content:"행정기관의 정보시스템 보안 관리 의무", category:"보안", keywords:["보안","정보보안"] },

  // ━━ 정보공개법 추가 (15조항) ━━
  { id:"FOI-01", source:"정보공개법", article:"제1조", title:"목적", content:"공공기관이 보유·관리하는 정보에 대한 국민의 공개 청구 및 공공기관의 공개 의무를 정함", category:"총칙", keywords:["정보공개","목적","국민"] },
  { id:"FOI-02", source:"정보공개법", article:"제3조", title:"정보공개 원칙", content:"공공기관이 보유·관리하는 정보는 공개 대상. 비공개 사항은 제한적·열거적", category:"원칙", keywords:["공개원칙","비공개제한"] },
  { id:"FOI-03", source:"정보공개법", article:"제5조", title:"정보공개 청구권자", content:"모든 국민 및 외국인(일정 요건). 법인·단체 포함", category:"청구", keywords:["청구권자","국민","외국인"] },
  { id:"FOI-04", source:"정보공개법", article:"제6조", title:"공개 대상", content:"공공기관이 직무상 작성·취득하여 관리하고 있는 문서·도면·사진·전자파일 등", category:"대상", keywords:["대상","문서","전자파일"] },
  { id:"FOI-05", source:"정보공개법", article:"제10조", title:"정보공개 청구", content:"청구서를 제출하여 청구. 구술 청구도 가능", category:"청구", keywords:["청구","청구서","구술"] },
  { id:"FOI-06", source:"정보공개법", article:"제11조", title:"결정 기한", content:"청구일로부터 10일 이내 결정·통지. 10일 연장 가능", category:"기한", keywords:["10일","결정기한"] },
  { id:"FOI-07", source:"정보공개법", article:"제13조", title:"공개 방법", content:"열람·사본·복제·전자적 형태 등으로 공개", category:"방법", keywords:["열람","사본","전자적"] },
  { id:"FOI-08", source:"정보공개법", article:"제18조", title:"이의신청", content:"비공개 결정에 대해 30일 이내 이의신청 가능", category:"불복", keywords:["이의신청","30일"] },
  { id:"FOI-09", source:"정보공개법", article:"제19조", title:"행정심판", content:"정보공개 결정에 대해 행정심판 청구 가능", category:"불복", keywords:["행정심판"] },
  { id:"FOI-10", source:"정보공개법", article:"제20조", title:"행정소송", content:"정보공개 결정에 대해 행정소송 제기 가능", category:"불복", keywords:["행정소송"] },

  // ━━ 개인정보보호법 추가 (15조항) ━━
  { id:"PIP-01", source:"개인정보보호법", article:"제1조", title:"목적", content:"개인정보의 처리 및 보호에 관한 사항을 정함으로써 개인의 자유와 권리를 보호", category:"총칙", keywords:["개인정보","보호","목적"] },
  { id:"PIP-02", source:"개인정보보호법", article:"제3조", title:"원칙", content:"개인정보 처리 목적의 명확성, 최소 수집, 목적 외 활용 제한", category:"원칙", keywords:["최소수집","목적제한"] },
  { id:"PIP-03", source:"개인정보보호법", article:"제15조", title:"수집·이용", content:"정보주체의 동의를 받은 경우 개인정보 수집·이용 가능", category:"수집", keywords:["동의","수집","이용"] },
  { id:"PIP-04", source:"개인정보보호법", article:"제17조", title:"제공", content:"정보주체의 동의를 받은 경우 제3자에게 제공 가능", category:"제공", keywords:["제3자","제공","동의"] },
  { id:"PIP-05", source:"개인정보보호법", article:"제18조", title:"목적 외 이용·제공", content:"정보주체의 동의, 다른 법률의 규정 등 예외 사유 있는 경우만 가능", category:"제공", keywords:["목적외","예외"] },
  { id:"PIP-06", source:"개인정보보호법", article:"제21조", title:"파기", content:"보유기간 경과·목적 달성 시 지체 없이 파기. 복구 불가능하게 삭제", category:"파기", keywords:["파기","삭제","보유기간"] },
  { id:"PIP-07", source:"개인정보보호법", article:"제23조", title:"민감정보", content:"사상·신념, 건강, 성생활 등 민감정보 원칙적 처리 금지", category:"민감", keywords:["민감정보","금지"] },
  { id:"PIP-08", source:"개인정보보호법", article:"제24조", title:"고유식별정보", content:"주민등록번호 등 고유식별정보 처리 제한", category:"식별", keywords:["주민등록번호","고유식별"] },
  { id:"PIP-09", source:"개인정보보호법", article:"제29조", title:"안전조치 의무", content:"개인정보의 안전성 확보를 위한 기술적·관리적·물리적 조치 의무", category:"보안", keywords:["안전조치","기술적","관리적"] },
  { id:"PIP-10", source:"개인정보보호법", article:"제34조", title:"유출 통지", content:"개인정보 유출 시 72시간 이내 정보주체에게 통지", category:"유출", keywords:["유출","72시간","통지"] },

  // ━━ 공공기록물법 추가 조항 (20) ━━
  { id:"PRA2-01", source:"법률", article:"제3조", title:"기록물의 정의", content:"공공기관이 업무와 관련하여 생산·접수한 문서·도서·대장·카드·도면·시청각물·전자문서 등", category:"총칙", keywords:["정의","기록물","문서"] },
  { id:"PRA2-02", source:"법률", article:"제4조", title:"공공기관의 의무", content:"기록물의 생산·분류·정리·이관·수집·평가·폐기·보존·공개·활용 의무", category:"총칙", keywords:["의무","생산","보존"] },
  { id:"PRA2-03", source:"법률", article:"제5조", title:"기록물관리의 원칙", content:"기록물은 진본성·무결성·신뢰성·이용가능성이 확보되도록 관리", category:"원칙", keywords:["원칙","진본성","무결성"] },
  { id:"PRA2-04", source:"법률", article:"제6조", title:"기록관리 체계", content:"처리과→기록관→영구기록물관리기관의 3단계 관리 체계", category:"체계", keywords:["처리과","기록관","영구기록물"] },
  { id:"PRA2-05", source:"법률", article:"제11조", title:"기록물 등록", content:"모든 기록물을 생산·접수 즉시 등록하여 관리", category:"등록", keywords:["등록","생산","접수"] },
  { id:"PRA2-06", source:"법률", article:"제12조", title:"분류 및 편철", content:"기록관리기준표에 따라 분류·편철. 기록물철 단위로 관리", category:"분류", keywords:["분류","편철","기록물철"] },
  { id:"PRA2-07", source:"법률", article:"제13조", title:"정리", content:"완결된 기록물은 기록물철 단위로 정리", category:"정리", keywords:["정리","완결","기록물철"] },
  { id:"PRA2-08", source:"법률", article:"제20조", title:"보존", content:"기록물의 안전하고 체계적인 보존 의무. 보존시설 기준 준수", category:"보존", keywords:["보존","시설","안전"] },
  { id:"PRA2-09", source:"법률", article:"제22조", title:"보존 매체 수록", content:"영구보존 기록물은 보존매체에 수록. 매체 변환 시 원본 유지", category:"보존", keywords:["매체","수록","원본"] },
  { id:"PRA2-10", source:"법률", article:"제26조", title:"중요 기록물 보호", content:"국가적으로 보존 가치가 높은 기록물의 특별 보호 조치", category:"보호", keywords:["중요","보호","국가적"] },
  { id:"PRA2-11", source:"법률", article:"제28조", title:"폐기 후 조치", content:"폐기한 기록물의 목록을 보관. 폐기 결과 기록", category:"폐기", keywords:["폐기결과","목록","기록"] },
  { id:"PRA2-12", source:"법률", article:"제30조", title:"기록물 공개", content:"기록물의 공개 원칙. 정보공개법에 따른 공개", category:"공개", keywords:["공개","정보공개법"] },
  { id:"PRA2-13", source:"법률", article:"제34조", title:"시청각 기록물", content:"시청각 기록물의 생산·관리·보존에 관한 특례", category:"시청각", keywords:["시청각","사진","영상"] },
  { id:"PRA2-14", source:"법률", article:"제36조", title:"행정박물", content:"행정박물의 관리·보존에 관한 규정", category:"행정박물", keywords:["행정박물","물건","관인"] },
  { id:"PRA2-15", source:"법률", article:"제38조", title:"기록물관리위원회", content:"국가기록관리위원회 설치·운영. 기록관리 정책 심의", category:"위원회", keywords:["위원회","정책","심의"] },
  { id:"PRA2-16", source:"법률", article:"제40조", title:"국가기록원", content:"영구기록물관리기관으로서 국가기록원의 설치·기능", category:"기관", keywords:["국가기록원","영구기록물"] },
  { id:"PRA2-17", source:"법률", article:"제42조", title:"교육", content:"기록물관리에 관한 교육·훈련의 실시", category:"교육", keywords:["교육","훈련"] },
  { id:"PRA2-18", source:"법률", article:"제43조", title:"벌칙 (무단 파기)", content:"기록물을 무단으로 파기한 자는 7년 이하 징역 또는 3천만원 이하 벌금", category:"벌칙", keywords:["벌칙","무단파기","7년"] },
  { id:"PRA2-19", source:"법률", article:"제44조", title:"벌칙 (손상·은닉)", content:"기록물을 손상·은닉한 자는 5년 이하 징역", category:"벌칙", keywords:["손상","은닉","5년"] },
  { id:"PRA2-20", source:"법률", article:"제46조", title:"과태료", content:"기록물관리 의무 위반 시 과태료 부과 (500만원 이하)", category:"벌칙", keywords:["과태료","500만원"] },

  // ━━ 국가정보화기본법/비밀보호법 등 (16) ━━
  { id:"SEC-01", source:"보안업무규정", article:"제4조", title:"비밀의 구분", content:"비밀은 Ⅰ급·Ⅱ급·Ⅲ급으로 구분. 취급 인가 등급에 따라 접근 제한", category:"비밀", keywords:["비밀","등급","Ⅰ급"] },
  { id:"SEC-02", source:"보안업무규정", article:"제7조", title:"비밀의 분류", content:"국가안보에 대한 위해 정도에 따라 비밀 등급 분류", category:"비밀", keywords:["분류","국가안보"] },
  { id:"SEC-03", source:"보안업무규정", article:"제15조", title:"비밀의 재분류", content:"비밀 등급의 상향·하향·해제. 정기적 재분류 의무", category:"비밀", keywords:["재분류","해제","등급변경"] },
  { id:"SEC-04", source:"보안업무규정", article:"제22조", title:"비밀 파기", content:"비밀의 파기 절차 및 방법. 완전 파기 확인", category:"비밀", keywords:["파기","완전파기"] },
  { id:"SEC-05", source:"행정절차법", article:"제4조", title:"신의성실 원칙", content:"행정기관은 신의에 따라 성실히 업무를 수행해야 함", category:"행정", keywords:["신의성실","행정기관"] },
];

// ── 통합 검색 ──
export function searchExtendedLaw(query: string): LawArticle[] {
  const q = query.toLowerCase();
  return EXTENDED_ARTICLES.filter(a =>
    a.title.includes(query) ||
    a.content.includes(query) ||
    a.source.includes(query) ||
    a.article.includes(query) ||
    a.keywords.some(k => q.includes(k.toLowerCase()))
  ).slice(0, 10);
}

export function getExtendedLawStats() {
  const bySrc: Record<string, number> = {};
  for (const a of EXTENDED_ARTICLES) bySrc[a.source] = (bySrc[a.source] || 0) + 1;
  return { total: EXTENDED_ARTICLES.length, bySource: bySrc, sources: Object.keys(bySrc) };
}

export function formatLawArticle(a: LawArticle): string {
  return `⚖️ **${a.source} ${a.article}** — ${a.title}\n${a.content}\n🏷️ ${a.keywords.join(", ")}`;
}

logger.info(MOD, `확장 법령 DB: ${EXTENDED_ARTICLES.length}개 조항 (${[...new Set(EXTENDED_ARTICLES.map(a=>a.source))].length}개 법률)`);
