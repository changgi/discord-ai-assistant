# 주간 유지보수 (WEEKLY_MAINTENANCE.md)

> 매주 한 번, 사람이 아니라 **에이전트가 돌려도 되는** 점검 목록. 결과는 숫자로 적는다(예: "95 → 88 KB").
> 규칙: 읽고 재는 것만 자동으로 한다. **커밋 · 푸시 · 배포 · 삭제는 사람의 승인 뒤에** 한다.
> 최종 갱신: 2026-12-25

## 체크리스트

- [ ] **죽은 코드(dead code)** — 아무도 부르지 않는 함수 · 파일 · 내보내기 목록과 줄 수. `src/services/` 89모듈 중 `src/index.ts`·`bot.ts` 에서 닿지 않는 것
- [ ] **안 쓰는 의존성** — `package.json` 의 dependencies/optionalDependencies 가 `src/`·`mcp-server/`·`scripts/` 에서 한 번도 import 되지 않는 패키지
- [ ] **불안정 테스트(flaky)** — `npx vitest run --api.host 127.0.0.1` 를 3번 돌려 결과가 바뀌는 파일과 원인 한 줄. (2026-12-25 기준 전체 602 중 1건 실패 — `tests/v110-infinity.test.ts` 는 날짜 의존으로 늘 실패)
- [ ] **CI 시간** — `npm ci` · `npm run build` · `npx tsc --noEmit` · `npx vitest run` 의 초와 지난주 대비 증감. GitHub Actions CI 는 `ci/github-workflows/ci.yml` 원문만 있고 비활성 → 활성화 여부를 사람이 정한다
- [ ] **번들 · 저장소 용량** — `dist/` 합계 KB, `data/` 합계 KB, 큰 파일 TOP 5(2026-12-25: `data/law-vectors.json` 471,756 B · `data/feedback.json` 310,023 B · `docs/index.html` 130,168 B · `package-lock.json` 206,817 B)
- [ ] **문서 최신화** — `README.md` · `docs/PRODUCT.md` · `DESIGN.md` · `docs/SECURITY.md` 의 숫자(테스트 수 · 서비스 모듈 수 · MCP 도구 수)와 명령이 코드와 맞나
- [ ] **의존성 · 보안** — `npm audit` 의 high/critical, 메이저 1개 이상 뒤진 패키지, `lint` RS-10 비밀 패턴 0 확인
- [ ] **남겨 둔 표시** — `src/` · `tests/` · `scripts/` 의 TODO · FIXME · 임시 주석 개수와 늘어난 것
- [ ] **크래시 · 오류 로그** — `logs/` 와 `data/audit-log-*.jsonl` 에서 지난주 반복된 오류 상위 3개
- [ ] **레시피 다시 돌리기** — `python3 <툴킷>/skills/agentic-repo-standard/scripts/repo_standard.py run --project .` 로 `checks` · `ready_ms` 재측정(예산 5000 ms)

## 보고 형식

| 항목 | 지난주 | 이번 주 | 조치(했나 / 사람이 정할 것) |
|---|---|---|---|
| 전체 테스트 | — | 602 중 601 통과 · 1 실패(날짜 의존) | 사람이 정할 것: `law-change-tracker` 시드 날짜 또는 테스트 창 |
| CI 매트릭스 테스트 | — | 9파일 160 통과 | 통과 |
| `tsc --noEmit` | — | 오류 0 | 통과 |
| `ready_ms` | — | 실측값(아래 감사 기록) | 예산 5000 ms 이내 |
| MCP 도구 | 103 | 103 | 변동 없음 |
| 서비스 모듈 | 89 | 89 | 변동 없음 |
