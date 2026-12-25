---
name: verify
description: "discord-ai-assistant 변경이 실제로 동작하는지 E2E로 확인한다. 빌드 → 실행 → 실제 요청 → 수치 목표 비교. 테스트·타입 검사만으로 통과라고 말하지 않는다."
---

# verify — 실제로 돌려서 확인한다

변경을 끝냈다고 말하기 전에 이 스킬을 쓴다. 절차와 수치는 같은 폴더의 `verify.recipe.json` 에 있다.

## 규칙

1. 레시피의 `build` → `launch` → `checks` 순서대로 **실제로 실행**한다. 단위 테스트 · 타입 검사만으로 대신하지 않는다.
2. 한 번에 돌리려면: `python3 <툴킷>/skills/agentic-repo-standard/scripts/repo_standard.py run --project .`
3. **건너뜀(skip)은 통과가 아니다.** 서버가 안 떴거나 확인을 못 했으면 FAIL 로 보고한다.
4. `budgets` 의 숫자 목표(예: `ready_ms`)를 넘으면 FAIL 이다. 못 잰 목표는 «못 쟀다» 고 적는다.
5. 실패하면 고치고 `checks` 를 다시 돌린다. 결과는 `verify-report.json` 에 남는다.

## 수치 목표

`budgets` 는 레시피를 고칠 때만 바꾼다. 바꾸면 이유를 한 줄 적는다.

## 이 저장소의 레시피 (discord-ai-assistant · stack `other`)

- **build**: `npm ci --no-audit --no-fund` → `npm run build` (`tsc` → `dist/`). Node 18+ 필요(Node 22.23.5 로 실측).
- **launch**: `ANTHROPIC_API_KEY=test DASHBOARD_PORT=3000 node dist/index.js`
  - Discord 토큰이 없으면 대시보드·카카오 모드로 뜬다(정상 경로). 표준입력은 `< /dev/null` 로 닫는다 — 파이프로 열린 stdin 에서 기동이 멈추는 환경이 있었다.
  - `health_url` = `http://127.0.0.1:3000/health/live` (외부 호출 없이 `OK`). 외부 API 를 두드리는 `/health` 는 별도 확인에서 `법령 DB` 를 본다.
- **checks**: `/health/live` OK · `/health/ready` READY · `/health` 의 `68 조항 로드됨` · `/metrics` 200 · `/dashboard` 200 · `/api/admin/*`·`/api/history` 403(무인증) · `/api/docs` 200 · `npx tsc --noEmit` · CI 매트릭스 9파일(`agents`·`tools`·`chroma`·`stats`·`e2e`·`e2e-pipeline`·`mcp`·`mcp-advanced`·`integration`) 160 통과.
- **tests**: `DISCORD_TOKEN=test ANTHROPIC_API_KEY=test npx vitest run --api.host 127.0.0.1 <파일들>`
  - `--api.host 127.0.0.1` 은 `/etc/hosts` 가 없는 격리 환경에서 vitest 2 가 `localhost` 를 못 찾는 문제를 피한다(일반 환경에서도 같은 명령이 통과한다).
  - 전체 스위트는 35파일 602개 중 601 통과 · 1 실패 — `tests/v110-infinity.test.ts` 의 «최근 변경 이력 조회» 는 `src/services/law-change-tracker.ts` 의 시드 날짜(2024년)가 24개월 창 밖으로 밀려 실패하는 **기존 날짜 의존 실패**다(2026-12-25 확인, 이번 변경과 무관).
- **budgets**: `ready_ms` 5000 · `ci_p90_minutes` 5(못 잰 목표 — GitHub Actions CI 비활성, N/A 로 적는다).
- **알려진 제약**: GitHub App 에 `workflows` 권한이 없어 `.github/workflows/ci.yml` 은 `ci/github-workflows/ci.yml` 원문으로만 둔다.
