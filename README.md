# 🏛️ 기록이 AI 비서 — Discord 기반 기록관리교육센터 AI 어시스턴트

> **공공기록물 법령 8종·170여 조항을 근거로 답하는 교육·실무 AI 비서**
> Discord · 웹 대시보드 · 카카오 · 슬랙 · MCP — 하나의 서비스 계층, 다섯 개의 입구

[![Tests](https://img.shields.io/badge/tests-583%20cases-3346c8?style=flat-square)](#실측)
[![MCP](https://img.shields.io/badge/MCP%20tools-91%2B-3346c8?style=flat-square)](#실측)
[![License](https://img.shields.io/badge/license-MIT-3346c8?style=flat-square)](LICENSE)

**전시 페이지** · https://discord-ai-assistant.archives.ai.kr

**KO / EN · 통합 자료 패키지** — 전시 페이지 오른쪽 위 `KO / EN` 토글(`?lang=en`·`localStorage` 유지). 아래 버튼 하나로 안내문·프로젝트 요약(.doc)·MCP 도구 102종 목록·서비스 89개 목록(.csv)을 브라우저 안에서 만들어 내려받습니다(외부 전송 0B).

---

## 왜 만들었나

기록관리교육센터에는 같은 질문이 매일 옵니다. “보존기간 몇 년이에요?”, “이관 절차가 어떻게 되죠?”, “이 문서 폐기해도 되나요?”
답은 늘 법령 조문에 있지만, 사람이 매번 찾아 인용하기에는 느립니다.

기록이는 그 질문을 **조문 근거와 신뢰도 등급**까지 붙여 돌려주고, 교육 운영(과정·퀴즈·용어·수료증)과 실무 도구(보존기간 계산·이관·평가·폐기 체크리스트)를 같은 대화 안에 붙였습니다.
v1.0의 단순 봇에서 v14.0까지, 매 회차 테스트를 남기며 쌓은 결과입니다.

## 무엇이 들어 있나

| 영역 | 내용 |
|---|---|
| 법령 RAG | 8개 법률 170+ 조항, 벡터 검색 + 키워드 폴백, 크로스레퍼런스 12건 |
| 교육 운영 | 10개 교육과정 · 94문항 퀴즈 · 200+ 용어사전(한·영·일) · 모의고사 · 플래시카드 · 수료증 |
| 기록관리 실무 | 보존기간 계산·검증, 이관·평가·폐기 체크리스트, 기관 성숙도 진단, 연간 로드맵 |
| 자동화 | 매일 아침 브리핑, 주간 리포트, 자동 인덱서, 알림 엔진 |
| 채널 | Discord 봇, 웹 대시보드(v2·v3 API), 카카오 서버, 슬랙 봇, MCP 서버 |
| 연동 | Notion, Google Drive·Gmail·Calendar, YouTube |
| 보안 | RBAC 4등급, AES-256-GCM, 레이트 리미터, 감사 로그, PII 마스킹, 입력 검증 |

## 실측

배포 패키지(`archives-ai-secretary`)를 직접 세어 기록했습니다.

| 항목 | 값 |
|---|---|
| 패키지 파일 | 280 |
| TypeScript 파일 | 170 (src 133 · tests 34 · scripts) |
| 서비스 모듈 | 89 |
| 테스트 | 34파일 · 583케이스 (vitest, v5.2~v14.0 스위트) |
| MCP 도구 | 91+ |
| 법령 데이터 | 8개 법률 · 170+ 조항 |
| 교육과정 | 10개 |

## 빠른 시작

```bash
# 1) 설치 — Node 18+
bash setup.sh          # Windows: install.bat

# 2) 환경변수
cp .env.example .env   # DISCORD_TOKEN, ANTHROPIC_API_KEY 등 입력

# 3) 실행
npm start              # 또는 server.bat / start.bat

# 4) 테스트
npm test               # 583 cases
```

대시보드는 `npm run server:start`(PM2)로 함께 올릴 수 있고, MCP 서버는 `mcp.bat`으로 등록합니다.

## 구조

```
src/
├── bot.ts, index.ts          Discord 봇 진입점
├── slash-commands.ts          슬래시 커맨드
├── services/                 89개 서비스 (법령·교육·기록·분석·연동)
├── tools/                    법령 RAG·Notion·Google·YouTube 도구
├── dashboard/                웹 대시보드 · 관리자 API · API 문서
├── cron/                     아침 브리핑 · 주간 리포트 · 인덱서
├── security/                 RBAC · 보안 미들웨어
├── workflow/, webhook/       워크플로 엔진 · 웹훅 게이트웨이
tests/                        34파일 · 583케이스
mcp-server/                   TypeScript MCP 서버
plugins/                      memo-writer · retention-checker · date-calculator
docs/                         설계 문서 · 원본 README
```

## 보안·마스킹 노트

- 공개 저장소에 **실행 로그(`logs/`)를 넣지 않았습니다.** 원본 로그에는 채널·사용자 식별자가 남아 있었습니다.
- `.env`·`config.json`은 `.gitignore`로 제외했고, `.env.example`은 전부 자리표시자입니다.
- 시드 데이터(`data/*.json`)의 사용자·수강생은 **테스트용 가명**입니다(예: `김기록`, `u1`, `test-123`).
- 법령 벡터 데이터는 공개 법령 원문에서 생성한 것으로 개인정보가 없습니다.

## 출처

- 원본: Claude 웹세션 「Discord 기반 AI 비서 만들기」 (2026-02-28), `claude.ai/chat/ddc43ec5-bf5c-47b7-92f0-4c705cac8b3a`
- 산출물: `기록관리교육센터 AI비서 v14.0 TRANSCENDENCE FIXED.tar.gz` (280파일)
- 정리: 2026-12-06, 공개 저장소로 이관하며 로그 제외·자리표시자 정리

## CI 워크플로

`.github/workflows/ci.yml`은 저장소에 그대로 두면 GitHub App의 `workflows` 권한 제한으로 푸시가 거부되어
`ci/github-workflows/ci.yml`로 원문을 보존했습니다. CI를 켜려면:

```bash
mkdir -p .github/workflows
cp ci/github-workflows/ci.yml .github/workflows/ci.yml
# workflows 권한이 있는 토큰(또는 GitHub 웹 편집기)으로 커밋·푸시
```

## 에이전틱 저장소 표준

- 원칙 문서: `docs/PRODUCT.md` · `DESIGN.md` · `docs/SECURITY.md` · `docs/WEEKLY_MAINTENANCE.md`
- 스스로 검증하기: `.claude/skills/verify/SKILL.md` + `.claude/skills/verify/verify.recipe.json` — `python3 ai-dev-toolkit/skills/agentic-repo-standard/scripts/repo_standard.py run --project .`
  (build `npm ci` → `npm run build` → 서버 `node dist/index.js` → `/health/live`·`/health/ready`·`/health`·`/metrics`·`/dashboard`·`/api/docs`·`/api/admin/*` 403 → `tsc --noEmit` → CI 매트릭스 9파일 160 테스트)
- 점검 결과: 2026-12-25 `lint` **100.0 / 100 PASS** · `run` **PASS** (13/13 checks, `ready_ms` 실측 3,023~3,638 ms / 예산 5,000 ms)
- 알려진 것: 전체 스위트는 35파일 602개 중 601 통과 · 1 실패 — `tests/v110-infinity.test.ts` «최근 변경 이력 조회» 는 시드 날짜(2024년)가 24개월 창 밖으로 밀려 실패하는 날짜 의존 기존 실패다.

## 라이선스

MIT — `LICENSE` 참조. 원저작: 국가기록원 기록관리교육센터 업무 맥락에서 작성.
