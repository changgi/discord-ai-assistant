# discord-ai-assistant — 디자인 규칙 (DESIGN.md)

> 화면의 색 · 글꼴 · 간격 · 컴포넌트를 이 문서의 토큰만으로 정한다. 상세 점검은 `design-md` 스킬을 쓴다.
> 기준 화면: 웹 대시보드 `src/dashboard/dashboard-v2.ts`(v2, `:root` 토큰) · 전시 페이지 `docs/index.html`.
> 최종 갱신: 2026-12-25

## 색 (Color)

대시보드 `:root` 토큰 (`src/dashboard/dashboard-v2.ts` 22행) — 값을 바꾸면 이 표를 함께 고친다.

| 토큰 | 값 | 쓰는 곳 |
|---|---|---|
| `--bg` | `#0a0d14` | 페이지 바탕 · 입력 바탕 |
| `--s` | `#121620` | 카드 · 탭 바탕 |
| `--s2` | `#1a1f2e` | 카드 안 카드 · 진행 막대 바탕 |
| `--b` | `#252b3d` | 테두리 · 구분선 |
| `--t` | `#e4e6f0` | 본문 글자 |
| `--t2` | `#7b8099` | 보조 글자 · 라벨 · 탭 비활성 |
| `--a` | `#4f7cff` | 강조 · 활성 탭 · 주요 버튼 |
| `--g` | `#34d399` | 정상 · 활성 배지 · 성공 지표 |
| `--r` | `#f87171` | 오류 · 비활성 배지 |
| `--y` | `#fbbf24` | 경고 · 주의 지표 |
| `--p` | `#a78bfa` | 에이전트 지표 |

- 상태 배지: `.badge-on` = `rgba(52,211,153,0.15)` 바탕 + `--g` 글자, `.badge-off` = `rgba(248,113,113,0.15)` 바탕 + `--r` 글자.
- 머리글 띠: `linear-gradient(135deg,#1a2744,#0f1a30)`.
- 전시 페이지(`docs/index.html`)는 따로 자체 토큰을 쓴다 — `--bg #0a0b0e` · `--fg #eef1f6` · `--muted #9aa6b8` · `--accent #e3b672` · `--accent2 #8fd3c7`. 두 화면의 토큰을 섞지 않는다.

## 글꼴 (Font)

- 본문: `'Noto Sans KR', sans-serif` (대시보드) / `-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Pretendard", "Noto Sans KR", sans-serif` (전시 페이지 `--sans`).
- 숫자 지표 · 로그: `'JetBrains Mono', monospace` (`.metric .val`, `#logs`).
- 장식 제목: 전시 페이지 `--serif` = `"Nanum Myeongjo", "AppleMyungjo", "Noto Serif KR", Georgia, serif`.
- 크기: 본문 13px, 라벨 11px, 머리글 16px, 지표 숫자 32px/700, 로그 11px/1.6.
- 전시 페이지 코드·수치: `--mono` = `ui-monospace, "SFMono-Regular", Menlo, "JetBrains Mono", "Cascadia Mono", monospace`.

## 간격 (Spacing)

- 4px 배수 체계: 4 · 8 · 12 · 16 · 20 · 24px.
- 레이아웃: `.content` 최대 폭 1200px · padding 20px · 그리드 `gap:16px`; 머리글 padding `14px 24px`; 카드 padding 16px, 안쪽 카드(`.wf-card`) padding 12px.
- 모서리: 카드 12px · 안쪽 카드 8px · 버튼/입력 6px · 배지 4px · 진행 막대 3px.
- 중단점: 800px 이하 그리드 1열로 접고, 480px 이하 카드 padding 10px · 그래프 높이 300px.

## 컴포넌트 (Component)

- `.card` — `--s` 바탕 · 1px `--b` 테두리 · 12px 모서리 · 16px padding. 지표 카드는 `.metric` (값 32px, 라벨 11px `--t2`).
- `.tabs` / `.tab` — 탭 바는 `--s` 바탕, 활성 탭은 `--a` 글자 + 2px 아래 보더, 비활성은 `--t2`.
- `.btn` — padding `6px 14px` · 12px/600 · 모서리 6px; `.btn-sm` 은 `4px 10px`/11px; 색 변형 `.btn-a`(`--a`) · `.btn-g`(`--g`) · `.btn-r`(`--r`).
- 입력: `input` · `textarea` · `select` 은 `--bg` 바탕 · 1px `--b` 테두리 · 6px 모서리 · padding 8px.
- `.badge` — `2px 8px` · 11px/600 · 활성/비활성 두 상태만 둔다.
- 마우스 올림(hover): 탭은 글자를 `--t`/`--a` 로, 링크는 `--a` 로 바꾼다.
- 초점 표시(`:focus-visible` `--a` 윤곽선)는 아직 없다 — 새로 만드는 컴포넌트에는 넣고, 기존 것도 다음 손볼 때 채운다.

## 접근성 (Accessibility)

실측 대비(WCAG 2.1, 2026-12-25 계산):

| 짝 | 대비 | 판정 |
|---|---:|---|
| `--t` / `--bg` | 15.62 : 1 | AAA |
| `--t` / `--s` | 14.53 : 1 | AAA |
| `--t2` / `--bg` | 4.99 : 1 | AA |
| `--t2` / `--s` | 4.64 : 1 | AA |
| `--t2` / `--s2` | 4.21 : 1 | **AA 미달** — `--s2` 위 작은 글자에 `--t2` 를 쓰지 않는다 |
| `--a` / `--s` | 4.87 : 1 | AA |
| `--g` · `--y` · `--p` / `--s` | 9.41 · 10.83 · 6.64 : 1 | AA 이상 |
| 흰 글자 / `--a` 버튼 | 3.71 : 1 | 큰 글자(18px+)만 |

- 본문 글자 대비 4.5:1 이상을 지킨다. 색만으로 상태를 말하지 않고 배지 글자(«활성»·«비활성»)를 함께 적는다.
- 지금 대시보드에는 `aria-*` · `alt` · `:focus-visible` · `prefers-reduced-motion` 처리가 없다 — 새로 만드는 화면부터 붙이고, 기존 화면은 주간 유지보수에서 하나씩 채운다.
- 차트(`#graphSvg`)는 값 라벨(`.node-label`, 10px)을 그림 안에 두고, 색만으로 구분하지 않는다.
