# 전체 기능 인덱스 (v6.0)

> 기록이 AI 비서의 모든 기능을 한눈에 볼 수 있는 마스터 인덱스

## 서비스 모듈 (67개)

### 🤖 AI 엔진 (5)
| # | 서비스 | 파일 | 역할 |
|---|--------|------|------|
| 1 | AI 엔진 | `ai-engine.ts` | 메인 처리 파이프라인 |
| 2 | 에이전트 라우터 | `agents/coordinator.ts` | 5개 에이전트 분류 |
| 3 | 에이전트 프롬프트 | `agent-prompts.ts` | 에이전트별 시스템프롬프트 |
| 4 | 대화 컨텍스트 | `conversation-manager.ts` | 멀티턴 세션 관리 |
| 5 | 응답 품질 평가 | `quality-evaluator.ts` | 4차원 자동 평가 |

### ⚖️ 법령 (5)
| # | 서비스 | 파일 | 역할 |
|---|--------|------|------|
| 6 | 법령 DB | `law-vector-db.ts` | TF-IDF 벡터 검색 (79조항) |
| 7 | 법령 변경 감지 | `law-change-detector.ts` | 5개 법률 모니터링 |
| 8 | 법령 해석 체인 | `law-interpretation-chain.ts` | 교차참조 연쇄 해석 |
| 9 | 법령 비교 | `law-compare-service.ts` | 두 조항 비교 분석 |
| 10 | 법령 추적 | `law-tracking-service.ts` | 개정 이력 추적 |

### 💰 비용 최적화 (3)
| # | 서비스 | 파일 | 역할 |
|---|--------|------|------|
| 11 | 비용 라우터 | `cost-optimizer.ts` | 3단계 라우팅 (로컬/Haiku/Sonnet) |
| 12 | 스마트 캐시 | `smart-cache.ts` | 자카드 유사도 75% 캐시 |
| 13 | 토큰 추적 | `token-usage.ts` | 모델별 사용량 기록 |

### 📊 업무 도구 (9)
| # | 서비스 | 파일 | 역할 |
|---|--------|------|------|
| 14 | 이관 계산기 | `transfer-calculator.ts` | 이관 기한 자동 계산 |
| 15 | 체크리스트 | `checklist-service.ts` | 월/분기/연간 업무 |
| 16 | 알림 엔진 | `alert-engine.ts` | D-30/D-7/D-day 알림 |
| 17 | 이관 목록 생성 | `records-automation.ts` | 이관 대상 자동 추출 |
| 18 | 폐기 심의 지원 | `records-automation.ts` | 심의 안건 자동 생성 |
| 19 | 정보공개 지원 | `records-automation.ts` | 비공개 사유 자동 판단 |
| 20 | 연간 보고서 | `records-automation.ts` | 연간 보고서 자동 생성 |
| 21 | 분류 추천 | `classification-engine.ts` | 문서→단위업무 자동 추천 |
| 22 | 메타데이터 생성 | `metadata-generator.ts` | NAK 표준 메타데이터 |

### 🎓 교육 (7)
| # | 서비스 | 파일 | 역할 |
|---|--------|------|------|
| 23 | 퀴즈 v2 | `quiz-engine-v2.ts` | 64문제 3단계 |
| 24 | 모의고사 | `mock-exam.ts` | 5과목 30+문제 |
| 25 | 교육생 관리 | `student-service.ts` | 수강/출석/성적/수료 |
| 26 | 학습 추적 | `learning-tracker.ts` | 진도/뱃지/약점분석 |
| 27 | 교육 시뮬레이터 | `education-simulator.ts` | 5개 실무 시나리오 |
| 28 | 커리큘럼 | `curriculum-service.ts` | 10과목 학습경로 |
| 29 | 기관 분석 | `institution-analyzer.ts` | 5영역 100점 진단 |

### 📖 지식 (3)
| # | 서비스 | 파일 | 역할 |
|---|--------|------|------|
| 30 | 용어사전 | `glossary-service.ts` | 60+ 기본용어 |
| 31 | 확장 용어사전 | `glossary-extended.ts` | +140 실무/약어/최신 |
| 32 | 지식 그래프 | `knowledge-graph.ts` | 개념 관계 시각화 |

### 📈 리포트 (4)
| # | 서비스 | 파일 | 역할 |
|---|--------|------|------|
| 33 | 주간 리포트 | `weekly-report.ts` | 주간 자동 리포트 |
| 34 | 월간 리포트 | `monthly-report.ts` | 월간 종합 리포트 |
| 35 | 벤치마크 v2 | `benchmark-v2.ts` | 6개 지표 성능 측정 |
| 36 | 분석 | `analytics-service.ts` | 사용 통계 |

### 🔒 보안 (5)
| # | 서비스 | 파일 | 역할 |
|---|--------|------|------|
| 37 | 암호화 | `security/encryption.ts` | AES-256-GCM |
| 38 | RBAC | `security/rbac.ts` | 4등급 접근제어 |
| 39 | Rate Limit | `security/rate-limiter.ts` | 역할별 요청 제한 |
| 40 | 입력 검증 | `security/input-validator.ts` | XSS/인젝션 방지 |
| 41 | 감사 로그 | `security/audit-logger.ts` | JSONL 로깅 |

### 🌐 채널 연동 (5)
| # | 서비스 | 파일 | 역할 |
|---|--------|------|------|
| 42 | Discord 봇 | `bot.ts` | discord.js v14 |
| 43 | 슬래시 명령어 | `slash-commands.ts` | 13+ 명령어 |
| 44 | 카카오톡 | `kakao-server.ts` | 스킬서버 |
| 45 | 대시보드 | `dashboard/server.ts` | 웹 UI + API |
| 46 | MCP 서버 | `mcp-server/index.ts` | 48+ 도구 |

## MCP 도구 (48개)

법령 4 + 벡터 2 + Notion 3 + Google 5 + YouTube 3 + 다국어 2 + 시스템 5 + v5.3 신규 9 + v5.5 신규 6 + v6.0 신규 8 = **48개 이상** (일부 중복 가능)

## 테스트 (25파일 / 436케이스)

| 분류 | 파일 수 | 케이스 |
|------|---------|--------|
| 핵심 서비스 | 8 | ~120 |
| 법령/퀴즈 | 4 | ~80 |
| v5.3 기능 | 1 | 14 |
| v5.5 기능 | 1 | 21 |
| v6.0 기능 | 1 | 15 |
| 시나리오 | 3 | ~60 |
| 기타 | 7 | ~126 |

## 설계 문서 (29개)

| 분류 | 문서 |
|------|------|
| 아키텍처 (4) | SYSTEM, DATA-MODEL, AI-ENGINE, SECURITY |
| 명세 (9) | AGENT, COST, LAW-DB, QUIZ, ALERT, MCP, DASHBOARD, V55, V60 |
| 가이드 (4) | DEPLOY, DEV, SCENARIOS(20개), TEST |
| 로드맵 (1) | ROADMAP-2025 |
| 기타 (11) | API-REF, QUICKSTART, 채널별 설정 등 |
