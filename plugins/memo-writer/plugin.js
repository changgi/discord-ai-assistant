// plugins/memo-writer/plugin.js
// 기록관리 업무 메모 양식 생성

const PRIORITY_EMOJI = { "일반": "📋", "긴급": "🚨", "중요": "⚠️" };

function createMemo(args) {
  const { title, content, recipient, priority } = args;
  const now = new Date();
  const date = `${now.getFullYear()}.${String(now.getMonth()+1).padStart(2,"0")}.${String(now.getDate()).padStart(2,"0")}`;
  const time = `${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;
  const emoji = PRIORITY_EMOJI[priority] || "📋";
  const pLabel = priority || "일반";

  const memo = [
    `${emoji} **업무 메모** — ${pLabel}`,
    `━━━━━━━━━━━━━━━━━━━━━━━━`,
    `📌 제목: ${title}`,
    `📅 일시: ${date} ${time}`,
    recipient ? `👤 수신: ${recipient}` : null,
    ``,
    `📝 내용:`,
    content,
    ``,
    `━━━━━━━━━━━━━━━━━━━━━━━━`,
    `🏛️ 국가기록원 기록관리교육센터`,
  ].filter(Boolean).join("\n");

  return { memo, title, date, priority: pLabel };
}

module.exports = { createMemo };
