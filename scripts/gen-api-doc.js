const fs = require('fs');
const content = fs.readFileSync('mcp-server/index.ts', 'utf-8');
const toolRegex = /\{ name: "([^"]+)", description: "([^"]+)"/g;
let tools = [], m;
while ((m = toolRegex.exec(content)) !== null) tools.push({ name: m[1], desc: m[2] });

let md = '# 기록이 AI 비서 v9.0 APEX — MCP API 레퍼런스\n\n';
md += '> 전체 ' + tools.length + '개 MCP 도구 카탈로그\n\n';
md += '| # | 도구명 | 설명 |\n|---|--------|------|\n';
tools.forEach(function(t, i) { md += '| ' + (i+1) + ' | `' + t.name + '` | ' + t.desc + ' |\n'; });

md += '\n---\n\n## 카테고리별 분류\n\n';

var cats = {
  '법령': ['law_search','law_article','law_changes','law_chain','law_extended_search'],
  '교육': ['quiz','quiz_category','mock_exam','curriculum','curriculum_detail','education_simulator','flashcard'],
  '학습추적': ['learning_status','learning_quiz_record','learning_badges'],
  '업무자동화': ['transfer_list','disposal_agenda','disclosure_assess','annual_report','workflow_get','audit_checklist'],
  '분석': ['institution_diagnose','institution_compare','maturity_assess','classify_document','generate_metadata'],
  'AI엔진': ['rag_search','prompt_build','quality_evaluate','orchestrate','faq_match','faq_list'],
  '지식베이스': ['glossary','glossary_extended','standards_search','certification_roadmap'],
  '운영': ['performance_report','calendar_month','calendar_annual','newsletter','health','benchmark']
};

for (var cat in cats) {
  md += '### ' + cat + '\n';
  cats[cat].forEach(function(name) {
    var t = tools.find(function(x) { return x.name === name; });
    if (t) md += '- `' + t.name + '` — ' + t.desc + '\n';
  });
  md += '\n';
}

fs.writeFileSync('docs/MCP-API-REFERENCE.md', md);
console.log('MCP API 문서: ' + tools.length + '개 도구');
