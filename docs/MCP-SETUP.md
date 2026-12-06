# 🔌 MCP 서버 설정 가이드

기록이를 Claude Desktop / Claude Code에서 직접 사용할 수 있습니다.

## Claude Code에서 사용

```bash
cd mcp-server
npm install && npm run build

# MCP 서버 등록
claude mcp add 기록이 -- node /path/to/mcp-server/dist/index.js
```

## Claude Desktop에서 사용

`~/Library/Application Support/Claude/claude_desktop_config.json` (Mac)
또는 `%APPDATA%\Claude\claude_desktop_config.json` (Windows):

```json
{
  "mcpServers": {
    "기록이": {
      "command": "node",
      "args": ["/path/to/archives-ai-secretary/mcp-server/dist/index.js"],
      "env": {
        "NOTION_API_KEY": "ntn_...",
        "GOOGLE_REFRESH_TOKEN": "..."
      }
    }
  }
}
```

## 사용 가능 도구
- `law_search` — 공공기록물법 자연어 검색
- `law_get_article` — 특정 조항 조회
- `law_get_category` — 카테고리별 조회
- `chroma_search` — 통합 벡터 검색
- `calendar_list_events` — 일정 조회
- `notion_search` — Notion 검색
- `drive_search` — Drive 검색
