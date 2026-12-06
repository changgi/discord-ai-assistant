// plugins/retention-checker/plugin.js
// 보존기간 적정성 검증 + 추천

// 기록관리기준표 기반 보존기간 참조 데이터
const RETENTION_GUIDE = {
  "기획": { recommended: 10, min: 5, max: 30, basis: "기록관리기준표 기획 분류" },
  "교육": { recommended: 5, min: 3, max: 10, basis: "기록관리기준표 교육 분류" },
  "인사": { recommended: 30, min: 10, max: 0, basis: "공무원인사법 관련 (영구보존 가능)" },
  "예산": { recommended: 5, min: 5, max: 10, basis: "국가재정법 관련" },
  "감사": { recommended: 10, min: 5, max: 30, basis: "감사원법 관련" },
  "법령": { recommended: 30, min: 10, max: 0, basis: "법령 제정/개정 기록 (영구보존 가능)" },
  "시설": { recommended: 10, min: 5, max: 30, basis: "시설관리 분류" },
  "민원": { recommended: 5, min: 3, max: 10, basis: "민원사무처리법 관련" },
  "대외협력": { recommended: 10, min: 5, max: 30, basis: "대외협력 분류" },
};

const TYPE_MULTIPLIER = {
  "일반": 1.0,
  "비밀": 1.5,
  "시청각": 1.2,
  "전자기록": 1.0,
  "간행물": 0.8,
};

function findGuide(taskName) {
  const name = taskName.toLowerCase();
  for (const [key, value] of Object.entries(RETENTION_GUIDE)) {
    if (name.includes(key)) return { category: key, ...value };
  }
  return { category: "일반", recommended: 5, min: 3, max: 10, basis: "일반 단위업무 기본값" };
}

function checkRetention(args) {
  const { task_name, current_period, record_type } = args;
  const guide = findGuide(task_name);
  const mult = TYPE_MULTIPLIER[record_type] || 1.0;
  const adjusted = Math.round(guide.recommended * mult);

  let verdict, detail;
  if (current_period < guide.min) {
    verdict = "⚠️ 부족";
    detail = `최소 ${guide.min}년 이상 필요합니다. 현재 ${current_period}년은 법적 기준 미달 가능성이 있습니다.`;
  } else if (current_period > (guide.max || 999)) {
    verdict = "📌 과다";
    detail = `권장 범위(${guide.min}~${guide.max}년)를 초과합니다. 기록량 증가에 유의하세요.`;
  } else if (Math.abs(current_period - adjusted) <= 2) {
    verdict = "✅ 적정";
    detail = `권장 보존기간(${adjusted}년)과 일치합니다.`;
  } else if (current_period < adjusted) {
    verdict = "📋 검토 필요";
    detail = `권장(${adjusted}년)보다 짧습니다. 업무 중요도를 고려하여 재검토를 권합니다.`;
  } else {
    verdict = "✅ 적정";
    detail = `권장 범위 내입니다.`;
  }

  return {
    task_name,
    record_type: record_type || "일반",
    current_period: `${current_period}년`,
    recommended_period: `${adjusted}년`,
    verdict,
    detail,
    category: guide.category,
    legal_basis: guide.basis,
    range: guide.max ? `${guide.min}~${guide.max}년` : `${guide.min}년 이상 (영구보존 가능)`,
  };
}

function suggestRetention(args) {
  const { task_name, record_type } = args;
  const guide = findGuide(task_name);
  const mult = TYPE_MULTIPLIER[record_type] || 1.0;
  
  return {
    task_name,
    record_type: record_type || "일반",
    suggested_period: `${Math.round(guide.recommended * mult)}년`,
    category: guide.category,
    legal_basis: guide.basis,
    options: [
      { period: `${guide.min}년`, label: "최소" },
      { period: `${Math.round(guide.recommended * mult)}년`, label: "권장" },
      { period: guide.max ? `${guide.max}년` : "영구", label: "최대" },
    ],
  };
}

module.exports = { checkRetention, suggestRetention };
