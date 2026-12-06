const pptxgen = require("pptxgenjs");
const pres = new pptxgen();
pres.layout = "LAYOUT_16x9";
pres.author = "국가기록원 기록관리교육센터";
pres.title = "기록이 AI 비서 v9.0 APEX";

const C = { bg:"0F172A", accent:"3B82F6", gold:"F59E0B", green:"10B981", red:"EF4444", white:"FFFFFF", gray:"94A3B8", dark:"1E293B" };

function addHeader(slide, title, sub) {
  slide.background = { color: C.bg };
  slide.addShape(pres.ShapeType.rect, { x:0, y:0, w:10, h:0.8, fill:{color:C.dark} });
  slide.addText(title, { x:0.5, y:0.1, w:7, h:0.6, fontSize:20, bold:true, color:C.accent, fontFace:"Arial" });
  if (sub) slide.addText(sub, { x:0.5, y:0.55, w:7, h:0.25, fontSize:10, color:C.gray, fontFace:"Arial" });
}

// ── 1. 표지 ──
let s1 = pres.addSlide();
s1.background = { color: C.bg };
s1.addText("🏛️", { x:3.5, y:0.6, w:3, h:1, fontSize:60, align:"center" });
s1.addText("기록이 AI 비서", { x:1, y:1.6, w:8, h:0.8, fontSize:36, bold:true, color:C.white, align:"center", fontFace:"Arial" });
s1.addText("v9.0 APEX", { x:1, y:2.3, w:8, h:0.7, fontSize:28, color:C.gold, align:"center", fontFace:"Arial" });
s1.addText("공공기록물관리법 기반 AI 교육·업무 지원 시스템 — 궁극의 완성판", { x:1, y:3.2, w:8, h:0.4, fontSize:14, color:C.gray, align:"center" });
s1.addText("국가기록원 기록관리교육센터 | 2025", { x:1, y:4.8, w:8, h:0.3, fontSize:11, color:C.gray, align:"center" });

// ── 2. 성장 지표 ──
let s2 = pres.addSlide();
addHeader(s2, "v1.0 → v9.0 APEX 성장 지표", "1년간의 진화");
const metrics = [
  ["📁 파일","15","315+","×21"],
  ["📝 코드","800줄","26,000+줄","×33"],
  ["⚙️ 서비스","2","80+","×40"],
  ["🔧 MCP도구","0","64","신규"],
  ["🧪 테스트","0","28파일/481","100%"],
  ["⚖️ 법조항","10","200+ (8법률)","×20"],
  ["📖 용어","0","200+ (3개국어)","신규"],
];
const rows = [["항목","v1.0","v9.0 APEX","성장"]].concat(metrics);
s2.addTable(rows, { x:0.5, y:1.1, w:9, h:3.5, fontSize:11, fontFace:"Arial",
  border:{pt:0.5,color:C.gray}, color:C.white,
  colW:[2.5,1.5,3,2],
  rowH:[0.35,0.35,0.35,0.35,0.35,0.35,0.35,0.35],
  autoPage:false
});

// ── 3. 5 에이전트 + 오케스트레이터 ──
let s3 = pres.addSlide();
addHeader(s3, "멀티에이전트 아키텍처", "복합 질문 → 자동 분해 → 병렬 처리 → 통합 응답");
const agents = [
  {icon:"🎓",name:"교육",desc:"퀴즈·시험·시뮬레이터·추적",x:0.3},
  {icon:"⚖️",name:"법령",desc:"200+ 조항·해석 체인·FAQ",x:2.2},
  {icon:"📋",name:"문서",desc:"이관·폐기·분류·워크플로우",x:4.1},
  {icon:"🎥",name:"미디어",desc:"YouTube·Notion·검색",x:6.0},
  {icon:"💬",name:"일반",desc:"용어·표준·진단·캘린더",x:7.9},
];
s3.addShape(pres.ShapeType.rect, { x:0.3, y:1.2, w:9.4, h:0.7, fill:{color:C.accent}, rectRadius:0.1 });
s3.addText("🎯 멀티에이전트 오케스트레이터 (복합 질문 자동 분해·병합)", { x:0.5, y:1.25, w:9, h:0.6, fontSize:13, bold:true, color:C.white, fontFace:"Arial" });
agents.forEach(function(a) {
  s3.addShape(pres.ShapeType.rect, { x:a.x, y:2.2, w:1.7, h:2, fill:{color:C.dark}, rectRadius:0.1 });
  s3.addText(a.icon, { x:a.x, y:2.3, w:1.7, h:0.5, fontSize:24, align:"center" });
  s3.addText(a.name, { x:a.x, y:2.8, w:1.7, h:0.4, fontSize:13, bold:true, color:C.white, align:"center", fontFace:"Arial" });
  s3.addText(a.desc, { x:a.x+0.1, y:3.3, w:1.5, h:0.7, fontSize:8, color:C.gray, align:"center", fontFace:"Arial" });
});

// ── 4. v9.0 신규 기능 ──
let s4 = pres.addSlide();
addHeader(s4, "v9.0 APEX 신규 기능", "궁극의 완성 — 5개 신규 서비스");
const v9features = [
  ["확장 법령 DB","200+ 조항, 8개 법률\n(대통령기록물법·개인정보보호법·\n정보공개법·전자정부법 등)"],
  ["워크플로우 엔진","이관/폐기/재분류 3개 프로세스\n단계별 자동 진행·추적"],
  ["감사 자가진단","45항목 체크리스트\n7개 영역 자동 점검·등급 판정"],
  ["뉴스레터 생성","주간/월간 자동 생성\n법령동향·기한·팁"],
];
v9features.forEach(function(f, i) {
  var y = 1.1 + i * 1.0;
  s4.addShape(pres.ShapeType.rect, { x:0.5, y:y, w:9, h:0.9, fill:{color:C.dark}, rectRadius:0.08 });
  s4.addText(f[0], { x:0.7, y:y+0.05, w:2.5, h:0.8, fontSize:13, bold:true, color:C.accent, fontFace:"Arial", valign:"middle" });
  s4.addText(f[1], { x:3.3, y:y+0.05, w:6, h:0.8, fontSize:10, color:C.white, fontFace:"Arial", valign:"middle" });
});

// ── 5. 실무 자동화 총괄 ──
let s5 = pres.addSlide();
addHeader(s5, "실무 자동화 총괄 (11개 도구)", "기록관리 업무 전 영역 AI 자동화");
const autoTools = [
  ["이관 목록 자동 생성","D-day 계산, 긴급순 정렬"],
  ["폐기 심의 안건","권고 자동 판단, 법적 근거"],
  ["정보공개 응답 지원","8가지 사유 매칭, 답변 초안"],
  ["연간 보고서","6개 섹션 자동 생성"],
  ["워크플로우 엔진","이관/폐기/재분류 3개 프로세스"],
  ["분류 추천 엔진","24단위업무, 자동 추천"],
  ["메타데이터 생성","NAK 표준 준수"],
  ["감사 자가진단","45항목 점검"],
  ["기관 진단","5영역 100점 평가"],
  ["기관 벤치마킹","2개 기관 비교 분석"],
  ["뉴스레터","주간/월간 자동 생성"],
];
var autoRows = [["#","도구","기능"]];
autoTools.forEach(function(t, i) { autoRows.push([(i+1)+"", t[0], t[1]]); });
s5.addTable(autoRows, { x:0.5, y:1.1, w:9, h:4, fontSize:10, fontFace:"Arial",
  border:{pt:0.3,color:C.gray}, color:C.white, colW:[0.5,3,5.5],
  autoPage:false
});

// ── 6. 교육 시스템 ──
let s6 = pres.addSlide();
addHeader(s6, "교육 시스템 총괄", "입문→전문 7개 학습 도구");
var eduItems = [
  {icon:"❓",title:"퀴즈 64문제",desc:"3단계 7카테고리"},
  {icon:"📝",title:"모의고사 30+",desc:"5과목 50문 60분"},
  {icon:"🎮",title:"시뮬레이터 5개",desc:"대화형 실무 훈련"},
  {icon:"🃏",title:"플래시카드 20장",desc:"용어 암기 카드"},
  {icon:"📈",title:"학습 추적",desc:"7개 뱃지 시스템"},
  {icon:"🎓",title:"커리큘럼 10과정",desc:"4단계 로드맵"},
  {icon:"📜",title:"자격증 로드맵",desc:"전문요원+정보관리기술사"},
];
eduItems.forEach(function(e, i) {
  var col = i % 4, row = Math.floor(i / 4);
  var x = 0.3 + col * 2.4, y = 1.2 + row * 2;
  s6.addShape(pres.ShapeType.rect, { x:x, y:y, w:2.2, h:1.7, fill:{color:C.dark}, rectRadius:0.1 });
  s6.addText(e.icon, { x:x, y:y+0.1, w:2.2, h:0.4, fontSize:20, align:"center" });
  s6.addText(e.title, { x:x, y:y+0.55, w:2.2, h:0.35, fontSize:11, bold:true, color:C.white, align:"center", fontFace:"Arial" });
  s6.addText(e.desc, { x:x, y:y+0.95, w:2.2, h:0.3, fontSize:9, color:C.gray, align:"center", fontFace:"Arial" });
});

// ── 7. MCP 64개 카탈로그 ──
let s7 = pres.addSlide();
addHeader(s7, "MCP 도구 64개 카탈로그", "Claude Desktop / Cursor IDE 즉시 연동");
var mcpCats = [
  {cat:"법령 (5)",tools:"law_search, law_article, law_changes, law_chain, law_extended_search"},
  {cat:"교육 (7)",tools:"quiz, quiz_category, mock_exam, curriculum, education_simulator, flashcard, ..."},
  {cat:"업무자동화 (6)",tools:"transfer_list, disposal_agenda, disclosure_assess, annual_report, workflow_get, audit_checklist"},
  {cat:"분석 (5)",tools:"classify_document, generate_metadata, institution_diagnose, institution_compare, maturity_assess"},
  {cat:"AI엔진 (6)",tools:"rag_search, prompt_build, quality_evaluate, orchestrate, faq_match, faq_list"},
  {cat:"지식 (5)",tools:"glossary, glossary_extended, standards_search, certification_roadmap, ..."},
  {cat:"운영 (5)",tools:"performance_report, calendar_month, calendar_annual, newsletter, health, benchmark"},
];
mcpCats.forEach(function(c, i) {
  var y = 1.1 + i * 0.6;
  s7.addShape(pres.ShapeType.rect, { x:0.5, y:y, w:9, h:0.5, fill:{color:i%2===0?C.dark:"1A2744"}, rectRadius:0.05 });
  s7.addText(c.cat, { x:0.7, y:y, w:2.3, h:0.5, fontSize:10, bold:true, color:C.accent, fontFace:"Arial", valign:"middle" });
  s7.addText(c.tools, { x:3.2, y:y, w:6, h:0.5, fontSize:8, color:C.gray, fontFace:"Arial", valign:"middle" });
});

// ── 8. 품질 보증 ──
let s8 = pres.addSlide();
addHeader(s8, "품질 보증", "테스트 481 / 100% / TS 0에러");
var qaItems = [
  {metric:"테스트 파일",value:"28",icon:"📂"},
  {metric:"테스트 케이스",value:"481",icon:"🧪"},
  {metric:"통과율",value:"100%",icon:"✅"},
  {metric:"TS 에러",value:"0",icon:"🔨"},
  {metric:"설계 문서",value:"35+",icon:"📖"},
  {metric:"MCP 도구",value:"64",icon:"🔧"},
];
qaItems.forEach(function(q, i) {
  var col = i % 3, row = Math.floor(i / 3);
  var x = 0.5 + col * 3.1, y = 1.3 + row * 1.8;
  s8.addShape(pres.ShapeType.rect, { x:x, y:y, w:2.8, h:1.5, fill:{color:C.dark}, rectRadius:0.1 });
  s8.addText(q.icon, { x:x, y:y+0.1, w:2.8, h:0.4, fontSize:22, align:"center" });
  s8.addText(q.value, { x:x, y:y+0.5, w:2.8, h:0.5, fontSize:24, bold:true, color:C.gold, align:"center", fontFace:"Arial" });
  s8.addText(q.metric, { x:x, y:y+1.0, w:2.8, h:0.3, fontSize:10, color:C.gray, align:"center", fontFace:"Arial" });
});

// ── 9. 버전 진화표 ──
let s9 = pres.addSlide();
addHeader(s9, "버전 진화 타임라인", "v1.0 → v9.0 APEX 전체 여정");
var evRows = [
  ["버전","핵심","서비스","MCP","테스트"],
  ["v1.0","기본 봇","2","0","0"],
  ["v3.0","법령DB·퀴즈","15","5","80"],
  ["v5.0","5에이전트·비용최적화","42","28","330"],
  ["v5.4","설계문서28·용어60","55","36","401"],
  ["v6.0","품질평가·법령체인·자동화","65","48","436"],
  ["v7.0","RAG·프롬프트·국제표준","70","54","454"],
  ["v8.0","오케스트레이터·FAQ·성숙도","75","61","470"],
  ["v9.0","200+법령·워크플로우·감사","80+","64","481"],
];
s9.addTable(evRows, { x:0.3, y:1.1, w:9.4, h:3.8, fontSize:9, fontFace:"Arial",
  border:{pt:0.3,color:C.gray}, color:C.white, colW:[1,3.4,1.2,1,1],
  autoPage:false
});

// ── 10. 마무리 ──
let s10 = pres.addSlide();
s10.background = { color: C.bg };
s10.addText("🏛️", { x:3.5, y:0.8, w:3, h:0.8, fontSize:50, align:"center" });
s10.addText("기록이 AI 비서 v9.0 APEX", { x:1, y:1.7, w:8, h:0.6, fontSize:28, bold:true, color:C.white, align:"center", fontFace:"Arial" });
s10.addText("궁극의 완성 — The Ultimate Records AI", { x:1, y:2.4, w:8, h:0.4, fontSize:16, color:C.gold, align:"center", fontFace:"Arial" });
s10.addText([
  { text: "80+ 서비스 | 64 MCP 도구 | 481 테스트 100%", options: { breakLine: true } },
  { text: "200+ 법조항 | 200+ 용어 | 8 국제표준", options: { breakLine: true } },
  { text: "45 감사진단 | 5단계 성숙도 | 3 워크플로우", options: {} },
], { x:1, y:3.2, w:8, h:1.2, fontSize:13, color:C.gray, align:"center", fontFace:"Arial" });
s10.addText("감사합니다", { x:1, y:4.6, w:8, h:0.5, fontSize:18, color:C.accent, align:"center", fontFace:"Arial" });

pres.writeFile({ fileName: "/mnt/user-data/outputs/기록이_AI비서_v9.0_APEX_발표자료.pptx" })
  .then(function() { console.log("PPTX 생성 완료: 10슬라이드"); });
