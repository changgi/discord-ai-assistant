# 🔧 기록이 AI 비서 — MCP API 레퍼런스 v9.0 APEX

> 총 **65+ MCP 도구** | 8개 법률 200+ 조항 | 75+ 서비스

## 📋 도구 카탈로그

### ⚖️ 법령 검색 (8)
| 도구 | 설명 | 주요 파라미터 |
|------|------|---------------|
| `law_search` | TF-IDF 벡터 자연어 검색 (79조항) | `query: string` |
| `law_get_article` | 특정 조항 직접 조회 | `article: string` |
| `law_get_category` | 카테고리별 조회 | `category: string` |
| `law_chain` | 법령 해석 체인 (3단계 깊이) | `topic: string` |
| `law_extended_search` | 확장 법령 검색 (200+조항, 8법률) | `query: string` |
| `rag_search` | RAG 파이프라인 하이브리드 검색 | `query: string` |
| `prompt_build` | 프롬프트 템플릿 자동 빌드 | `query: string` |
| `chroma_search` | 전체 문서 통합 벡터 검색 | `query: string` |

### 🎓 교육 (12)
| 도구 | 설명 | 주요 파라미터 |
|------|------|---------------|
| `quiz` | 퀴즈 출제 (64문제, 3단계) | `difficulty, category` |
| `mock_exam` | 모의고사 (5과목 50문제) | `questionCount` |
| `education_simulator` | 실무 시뮬레이터 (5시나리오) | `scenarioId` |
| `flashcard` | 용어 플래시카드 (20장) | `category, count` |
| `curriculum` | 교육과정 조회 (10과목) | `courseId` |
| `certification_roadmap` | 자격증 로드맵 | `certId` |
| `glossary` | 용어사전 (60+) | `term` |
| `glossary_extended` | 확장 용어사전 (200+, 한/영/일) | `term` |
| `standards_search` | 국제 표준 가이드 (8개) | `query` |
| `learning_tracker` | 학습 진도 추적 | `userId` |
| `faq_match` | FAQ 자동 매칭 (24건) | `query: string` |
| `faq_list` | FAQ 목록 조회 | `category` |

### 📋 기록물 관리 (12)
| 도구 | 설명 | 주요 파라미터 |
|------|------|---------------|
| `classify_document` | 자동 분류 추천 (24단위업무) | `title, content` |
| `generate_metadata` | 메타데이터 자동 생성 | `title, content` |
| `transfer_list` | 이관 목록 자동 생성 | `records[]` |
| `disposal_agenda` | 폐기 심의 안건 생성 | `records[]` |
| `disclosure_assess` | 정보공개 청구 응답 지원 | `content` |
| `annual_report` | 연간 기록관리 보고서 | `year, stats` |
| `workflow_get` | 워크플로우 조회 (이관/폐기/재분류) | `workflowId` |
| `calendar_month` | 월별 법정의무 일정 | `month: number` |
| `calendar_annual` | 연간 캘린더 전체 | - |
| `audit_checklist` | 감사 대비 자가진단 (45항목) | - |
| `newsletter` | 뉴스레터 자동 생성 | `period` |
| `checklist` | 업무 체크리스트 | `type` |

### 🏛️ 기관 분석 (4)
| 도구 | 설명 | 주요 파라미터 |
|------|------|---------------|
| `institution_diagnose` | 기관 진단 (5영역 100점) | `staffing, rmsStatus...` |
| `institution_compare` | 기관 벤치마킹 비교 | `inst1, inst2` |
| `maturity_assess` | 성숙도 평가 (5단계) | `hasExpert, hasRMS...` |
| `quality_evaluate` | AI 응답 품질 평가 (4차원) | `question, answer` |

### ⚡ AI 엔진 (3)
| 도구 | 설명 | 주요 파라미터 |
|------|------|---------------|
| `orchestrate` | 멀티에이전트 오케스트레이터 | `query: string` |
| `performance_report` | 성능 프로파일 리포트 | `lastMinutes` |
| `benchmark_v2` | 벤치마크 테스트 | - |

### 🎥 미디어·채널 (8+)
| 도구 | 설명 |
|------|------|
| `search_youtube` | YouTube 영상 검색 |
| `search_notion` | Notion 페이지 검색 |
| `search_google` | Google 일반 검색 |
| `search_naver` | 네이버 검색 |
| `notion_recommend` | Notion 관련 페이지 추천 |
| `weekly_report` / `monthly_report` | 리포트 생성 |
| `alert_manage` | 알림 관리 |

---

## 🔢 버전별 MCP 진화

| 버전 | MCP 수 | 신규 도구 |
|------|--------|----------|
| v1.0 | 0 | - |
| v2.0 | 8 | law_search, quiz, glossary... |
| v3.0 | 18 | search_youtube, curriculum... |
| v4.0 | 36 | benchmark, smart_cache... |
| v5.5 | 41 | classify, metadata, mock_exam... |
| v6.0 | 48 | law_chain, quality, automation... |
| v7.0 | 54 | rag, prompt, standards... |
| v8.0 | 61 | orchestrate, faq, calendar... |
| **v9.0** | **65+** | law_extended, workflow, audit... |

---
*Generated: 2025-02-27 | 기록이 AI 비서 v9.0 APEX*
