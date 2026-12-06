// plugins/date-calculator/plugin.js
// 기록물 이관/폐기/재분류 기한 계산

function calcTransferDeadline(args) {
  const { production_year, retention_period, type } = args;
  const actionType = type || "이관";
  const currentYear = new Date().getFullYear();

  // 보존기간 만료 시점: 생산년도 다음해 1.1부터 기산
  const expiryYear = production_year + 1 + retention_period;

  // 이관은 보존기간 만료 후 5년 이내 (공공기록물법 시행령 제33조)
  const transferDeadline = actionType === "이관" ? expiryYear + 5 : expiryYear;
  const deadlineDate = `${transferDeadline}-06-30`;

  const daysLeft = Math.ceil((new Date(deadlineDate) - new Date()) / (1000*60*60*24));
  const status = daysLeft < 0 ? "⏰ 기한 초과" :
                 daysLeft < 365 ? "⚠️ 1년 이내" :
                 daysLeft < 730 ? "📌 2년 이내" : "✅ 여유";

  return {
    production_year,
    retention_period: `${retention_period}년`,
    retention_expiry: `${expiryYear}년`,
    action_type: actionType,
    deadline: deadlineDate,
    days_left: daysLeft,
    status,
    legal_basis: actionType === "이관" 
      ? "공공기록물법 시행령 제33조 (보존기간 경과 후 5년 이내)" 
      : "공공기록물법 제27조 (보존기간 경과 후 평가)",
  };
}

function calcBulkDeadlines(args) {
  const results = (args.records || []).map(r => ({
    name: r.name || "미정",
    ...calcTransferDeadline(r),
  }));

  const overdue = results.filter(r => r.days_left < 0).length;
  const urgent = results.filter(r => r.days_left >= 0 && r.days_left < 365).length;

  return {
    total: results.length,
    overdue,
    urgent,
    safe: results.length - overdue - urgent,
    records: results,
  };
}

module.exports = { calcTransferDeadline, calcBulkDeadlines };
