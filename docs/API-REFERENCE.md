# 📡 기록이 API 레퍼런스

## MCP 도구 (33개)

### 법령 검색 (4)

| 도구 | 파라미터 | 설명 |
|------|---------|------|
| `law_search` | `query: string, limit?: number` | 자연어 법령 검색 (TF-IDF) |
| `law_get_article` | `article: string, source?: string` | 특정 조항 조회 (예: 제26조) |
| `law_get_category` | `category: string` | 카테고리별 조회 (이관/폐기/생산/공개/비밀/전자기록) |
| `law_compare` | `article1: string, article2: string` | 두 조항 비교 분석 |

### 벡터 검색 (2)

| 도구 | 파라미터 | 설명 |
|------|---------|------|
| `chroma_search` | `query: string, source?: string, limit?: number` | 전체 문서 통합 벡터 검색 |
| `chroma_stats` | - | 벡터 DB 상태 조회 |

### Notion (3)

| 도구 | 파라미터 | 설명 |
|------|---------|------|
| `notion_search` | `query: string, limit?: number` | Notion 문서 검색 |
| `notion_read_page` | `page_id: string` | Notion 페이지 읽기 |
| `notion_query_db` | `database_id: string, filter_property?: string` | Notion DB 쿼리 |

### Google (5)

| 도구 | 파라미터 | 설명 |
|------|---------|------|
| `drive_search` | `query: string` | Google Drive 파일 검색 |
| `drive_read_doc` | `file_id: string` | Drive 문서 읽기 |
| `gmail_search` | `query: string` | Gmail 검색 |
| `gmail_read_message` | `message_id: string` | Gmail 본문 읽기 |
| `calendar_search` | `query: string` | Calendar 일정 검색 |

### YouTube (3)

| 도구 | 파라미터 | 설명 |
|------|---------|------|
| `youtube_search` | `query: string` | YouTube 영상 검색 |
| `youtube_channel_stats` | - | 채널 통계 |
| `youtube_video_details` | `video_id: string` | 영상 상세 정보 |

### v5.3 신규 (9)

| 도구 | 파라미터 | 설명 |
|------|---------|------|
| `transfer_calculate` | `year: number, period: string` | 이관 기한 자동 계산 |
| `checklist_monthly` | `month?: number` | 월별 업무 체크리스트 |
| `checklist_quarterly` | `quarter?: number` | 분기별 업무 체크리스트 |
| `checklist_annual` | - | 연간 업무 달력 |
| `quiz_generate` | `difficulty?, category?, count?` | 퀴즈 출제 |
| `quiz_grade` | `questionId: string, selected: number` | 퀴즈 채점 + 해설 |
| `alert_check` | - | 이관 알림 체크 |
| `alert_history` | `limit?: number` | 알림 이력 조회 |
| `monthly_report` | `year?, month?` | 월간 리포트 생성 |

### 시스템 (7)

| 도구 | 파라미터 | 설명 |
|------|---------|------|
| `calendar_list_events` | `time_min?, time_max?` | 일정 목록 |
| `detect_language` | `text: string` | 언어 감지 |
| `translate_term` | `term: string, target: string` | 용어 번역 |
| `system_health` | - | 시스템 상태 |
| `analytics_report` | `days?: number` | 사용 통계 |
| `knowledge_graph` | `type?: string` | 지식 그래프 |
| `benchmark` | - | 성능 벤치마크 |

---

## REST API (9)

| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | `/health` | 헬스체크 |
| GET | `/metrics` | Prometheus 메트릭 |
| GET | `/api/cost` | 비용 통계 |
| GET | `/api/v3/overview` | 통합 대시보드 |
| GET | `/api/v3/transfer/calculate?year=2018&period=5년` | 이관 계산 |
| GET | `/api/v3/checklist/monthly?month=3` | 체크리스트 |
| GET | `/api/v3/quiz/generate?difficulty=중급&count=5` | 퀴즈 출제 |
| POST | `/api/v3/quiz/grade` | 퀴즈 채점 `{questionId, selected}` |
| GET | `/api/v3/alerts` | 알림 이력 |
