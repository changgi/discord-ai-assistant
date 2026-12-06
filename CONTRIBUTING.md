# 기여 가이드 (Contributing Guide)

기록이 AI 비서 프로젝트에 기여해 주셔서 감사합니다!

## 개발 환경 설정

```bash
git clone https://github.com/your-org/archives-ai-secretary.git
cd archives-ai-secretary
npm install
cp .env.example .env    # API 키 설정
npm run build           # TypeScript 빌드
npm test                # 테스트 실행
```

## 브랜치 전략

- `main` — 안정 릴리스 브랜치
- `develop` — 개발 통합 브랜치
- `feature/*` — 기능 개발 (예: `feature/voice-recognition`)
- `fix/*` — 버그 수정 (예: `fix/rate-limit-bug`)

## 새 도구 추가 방법

1. `src/tools/`에 도구 파일 생성
2. `getAvailableTools()`에 스키마 등록
3. `executeTool()`에 실행 로직 추가
4. 테스트 작성 (`tests/`)
5. `npm run build && npm test` 검증

## 플러그인 개발

1. `plugins/my-plugin/` 디렉토리 생성
2. `manifest.json` 작성 (도구 스키마)
3. `plugin.js` 작성 (핸들러 구현)
4. 자동으로 핫 리로드됨

## 커밋 컨벤션

```
feat: 새 기능 추가
fix: 버그 수정
docs: 문서 수정
refactor: 리팩토링
test: 테스트 추가/수정
chore: 빌드/설정 변경
```

## Pull Request

1. `develop` 브랜치에서 feature 브랜치 생성
2. 변경사항 커밋
3. `npm run build && npm test` 통과 확인
4. PR 생성 (develop ← feature)
5. 코드 리뷰 후 머지

## 코드 스타일

- TypeScript strict 모드
- 함수/변수: camelCase
- 클래스/타입: PascalCase
- 상수: UPPER_SNAKE_CASE
- 한글 주석 권장

## 테스트

```bash
npm test              # 전체 테스트
npm run test:unit     # 단위 테스트
npm run test:e2e      # 통합 테스트
```

## 문의

- GitHub Issues
- 기록관리교육센터 내부 Slack
