# 🔌 MCP 서버 — Claude Desktop 연동 가이드

## 개요

기록이 AI 비서의 MCP 서버는 **23개 도구**를 Claude Desktop에 제공합니다.
Claude Desktop에서 "이관 기한 알려줘"라고 하면 자동으로 `law_search` 도구가 호출됩니다.

## 도구 목록 (23개)

| 카테고리 | 도구 | 설명 |
|----------|------|------|
| **법령 RAG** | `law_search` | 68조항 TF-IDF 자연어 검색 |
| | `law_get_article` | 특정 조항 직접 조회 (예: 제26조) |
| | `law_get_category` | 카테고리별 조회 (이관/폐기/생산/공개) |
| **벡터 검색** | `chroma_search` | 전체 문서 통합 벡터 검색 |
| | `chroma_stats` | 벡터 DB 상태 조회 |
| **Notion** | `notion_search` | Notion 문서 검색 |
| | `notion_read_page` | 페이지 읽기 |
| | `notion_query_db` | DB 필터 조회 |
| **Google** | `drive_search` | Drive 파일 검색 |
| | `drive_read_doc` | 문서 읽기 |
| | `gmail_search` | Gmail 검색 |
| | `gmail_read_message` | 메일 본문 읽기 |
| | `calendar_list_events` | 일정 조회 |
| | `calendar_search` | 일정 검색 |
| **YouTube** | `youtube_search` | 영상 검색 |
| | `youtube_channel_stats` | 채널 통계 |
| | `youtube_video_details` | 영상 상세 |
| **유틸리티** | `detect_language` | 텍스트 언어 감지 (ko/en/ja/zh) |
| | `translate_term` | 기록관리 전문용어 번역 |
| | `system_health` | 시스템 헬스체크 |
| | `analytics_report` | 사용 통계 리포트 |
| | `knowledge_graph` | 법령 지식그래프 데이터 |
| | `benchmark` | 시스템 성능 벤치마크 |

## 설치

### 1. Claude Desktop 설정

`claude_desktop_config.json` (macOS: `~/Library/Application Support/Claude/`, Windows: `%APPDATA%\Claude\`)에 추가:

```json
{
  "mcpServers": {
    "기록이-ai-비서": {
      "command": "npx",
      "args": ["tsx", "mcp-server/index.ts"],
      "cwd": "/absolute/path/to/archives-ai-secretary"
    }
  }
}
```

### 2. 사전 요구사항

```bash
cd archives-ai-secretary
npm install          # 의존성 설치
cp .env.example .env # 환경변수 설정
npx tsx scripts/build-full-law-db.ts  # 법령 DB 구축
```

### 3. 동작 확인

Claude Desktop 재시작 후 MCP 도구 아이콘(🔧)이 표시되면 성공.
"공공기록물법 이관 절차 알려줘" 라고 질문하면 `law_search` 도구가 자동 호출됩니다.

## 테스트

```bash
# MCP 도구 단위 테스트 (15개)
npx vitest run tests/mcp.test.ts

# MCP 도구 심층 검증 (26개)  
npx vitest run tests/mcp-advanced.test.ts

# 전체 테스트 (160개)
npm test
```

## 트러블슈팅

| 증상 | 해결 |
|------|------|
| 도구 아이콘 안 보임 | `cwd` 경로가 절대경로인지 확인 |
| law_search 결과 없음 | `npx tsx scripts/build-full-law-db.ts` 재실행 |
| Notion/Drive 오류 | `.env`에 해당 API 키 설정 필요 (없으면 해당 도구만 비활성화) |
| 타임아웃 | `npm install`로 의존성 재설치 |
