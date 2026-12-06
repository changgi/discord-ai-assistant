# 💬 카카오톡 오픈빌더 연동 가이드

## 1. 카카오 비즈니스 등록
1. https://business.kakao.com → 카카오톡 채널 생성
2. 채널 이름: `기록관리교육센터 AI비서`

## 2. 오픈빌더 설정
1. https://chatbot.kakao.com → 새 봇 생성
2. 시나리오 → 폴백 블록 → 스킬 연결

## 3. 스킬 서버 등록
1. 스킬 → 새 스킬 생성
2. URL: `http://서버주소:5000/kakao/chat`
3. 요청 방법: POST

## 4. 환경변수
```env
KAKAO_ENABLE=true
KAKAO_PORT=5000
```

## 5. ngrok으로 로컬 테스트 (선택)
```bash
npx ngrok http 5000
# 생성된 URL을 오픈빌더 스킬 URL에 입력
```

## 6. 퀵리플라이 (자동 제공)
- 📅 이번 주 일정
- 📚 법령 검색
- 📄 문서 검색
