# MCP 도구 명세서 (33개)

## 1. 개요
Claude Desktop과 연동하는 Model Context Protocol 서버, 33개 도구 제공

## 2. 서버 설정

### claude_desktop_config.json
```json
{
  "mcpServers": {
    "archives-ai": {
      "command": "npx",
      "args": ["tsx", "/path/to/mcp-server/index.ts"],
      "env": {
        "ANTHROPIC_API_KEY": "...",
        "NOTION_TOKEN": "...",
        "GOOGLE_CLIENT_ID": "..."
      }
    }
  }
}
```

### 서버 구현 구조
```typescript
const server = new Server({ name: "archives-ai", version: "5.4.0" },
  { capabilities: { tools: {} } }
);
server.setRequestHandler(ListToolsRequestSchema, () => tools);
server.setRequestHandler(CallToolRequestSchema, handler);
const transport = new StdioServerTransport();
await server.connect(transport);
```

## 3. 도구 카탈로그

### 3.1 법령 (4개)

| 도구 | 입력 | 출력 | 비용 |
|------|------|------|------|
| `law_search` | `query: string, limit?: number` | 관련 조항 목록 (유사도 순) | $0 |
| `law_get_article` | `article: string, source?: string` | 특정 조항 전문 | $0 |
| `law_get_category` | `category: string` | 카테고리 내 전체 조항 | $0 |
| `law_compare` | `article1: string, article2: string` | 두 조항 비교표 | $0 |

### 3.2 벡터 검색 (2개)

| 도구 | 입력 | 출력 |
|------|------|------|
| `chroma_search` | `query: string, source?: string, limit?: number` | 벡터 검색 결과 |
| `chroma_stats` | - | 벡터 DB 상태 (문서 수, 소스별 분포) |

### 3.3 Notion (3개)

| 도구 | 입력 | 출력 |
|------|------|------|
| `notion_search` | `query: string, limit?: number` | 페이지 검색 결과 |
| `notion_read_page` | `page_id: string` | 페이지 내용 |
| `notion_query_db` | `database_id: string, filter_property?: string` | DB 쿼리 결과 |

### 3.4 Google (5개)

| 도구 | 입력 | 출력 |
|------|------|------|
| `drive_search` | `query: string` | Drive 파일 목록 |
| `drive_read_doc` | `file_id: string` | 문서 내용 |
| `gmail_search` | `query: string` | 메일 목록 |
| `gmail_read_message` | `message_id: string` | 메일 본문 |
| `calendar_search` | `query: string` | 일정 목록 |

### 3.5 YouTube (3개)

| 도구 | 입력 | 출력 |
|------|------|------|
| `youtube_search` | `query: string` | 영상 목록 |
| `youtube_channel_stats` | - | 채널 통계 |
| `youtube_video_details` | `video_id: string` | 영상 상세 |

### 3.6 다국어 (2개)

| 도구 | 입력 | 출력 |
|------|------|------|
| `detect_language` | `text: string` | 감지된 언어 (ko/en/ja/zh) |
| `translate_term` | `term: string, target: string` | 번역 결과 |

### 3.7 시스템 (5개)

| 도구 | 입력 | 출력 |
|------|------|------|
| `calendar_list_events` | `time_min?, time_max?` | 일정 목록 |
| `system_health` | - | CPU/메모리/디스크/가동시간 |
| `analytics_report` | `days?: number` | 사용 통계 리포트 |
| `knowledge_graph` | `type?: string` | 지식 그래프 데이터 |
| `benchmark` | - | 6개 지표 성능 측정 |

### 3.8 v5.3 신규 (9개)

| 도구 | 입력 | 출력 |
|------|------|------|
| `transfer_calculate` | `year: number, period: string` | 이관 기한 + 상태 |
| `checklist_monthly` | `month?: number` | 월별 업무 목록 |
| `checklist_quarterly` | `quarter?: number` | 분기별 업무 목록 |
| `checklist_annual` | - | 연간 업무 달력 |
| `quiz_generate` | `difficulty?, category?, count?` | 퀴즈 문제 |
| `quiz_grade` | `questionId, selected` | 채점+해설 |
| `alert_check` | - | 이관 알림 현황 |
| `alert_history` | `limit?: number` | 알림 이력 |
| `monthly_report` | `year?, month?` | 월간 리포트 |

## 4. 핸들러 구현 패턴

```typescript
case "law_search": {
  const { query, limit } = args;
  const results = lawDB.search(query, limit || 5);
  return { content: [{ type: "text", text: formatResults(results) }] };
}

case "transfer_calculate": {
  const { year, period } = args;
  const result = calculateTransfer(year, period);
  return { content: [{ type: "text", text: formatTransferResult(result) }] };
}
```

## 5. 에러 처리
- 필수 파라미터 누락 → "❌ [param] 파라미터가 필요합니다"
- 서비스 오류 → "⚠️ [tool] 처리 중 오류: [message]"
- 인증 오류 → "🔑 [service] 인증이 필요합니다 (.env 확인)"

## 6. 구현 파일
- `mcp-server/index.ts` — 33개 도구 등록 + 핸들러
