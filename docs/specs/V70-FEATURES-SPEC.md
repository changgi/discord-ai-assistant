# v7.0 TITAN 설계서

## 1. RAG 파이프라인 (`rag-pipeline.ts`)
- 문서 청킹: 단락 기반(우선) + 고정 크기(300자/50자 오버랩) 폴백
- TF-IDF 임베딩: 100개 도메인 어휘 사전 기반 벡터 생성
- 하이브리드 검색: TF-IDF 코사인 유사도(60%) + 키워드 매칭(40%)
- 컨텍스트 빌드: 상위 3건 검색 → AI 프롬프트 삽입용 포맷
- 초기화: 법령 DB 79조항 자동 인덱싱
- MCP: `rag_search`

## 2. 프롬프트 템플릿 엔진 (`prompt-template-engine.ts`)
- 10개 의도: 법령질문/이관계산/폐기절차/교육안내/퀴즈/용어검색/분류추천/일반질문/보고서/시뮬레이션
- 의도별: 시스템 프롬프트 + 동적 슬롯({RAG_CONTEXT} 등) + 온도 + 토큰
- 의도 감지: 정규식 패턴 10개, 우선순위 매칭
- MCP: `prompt_build`

## 3. 국제 기록관리 표준 (`international-standards.ts`)
- 8개 표준: ISO 15489, ISO 23081, ISO 14721(OAIS), ISO 16175, ISAD(G), ISAAR(CPF), PREMIS, ISO 27001
- 각 표준: 코드/명칭/기관/년도/카테고리/요약/핵심요소/한국적용/관련표준
- MCP: `standards_search`

## 4. 자격증 로드맵 (`certification-roadmap.ts`)
- 2개 자격: 기록물관리 전문요원(국가), 정보관리기술사(국가)
- 각 자격: 응시자격/시험과목/과목별 비중/학습계획(주차별)/합격팁
- MCP: `certification_roadmap`

## 5. 기관 벤치마킹 비교기
- 2개 기관 동시 진단 → 5영역 비교 테이블 + 차이 분석
- 우위/열위 기관 식별 + 열위 기관 개선 영역 자동 도출
- MCP: `institution_compare`

## 6. 성능 프로파일러 (`performance-profiler.ts`)
- 프로파일링: startProfile/endProfile + withProfile 래퍼
- 리포트: 총호출/에러율/평균/P50/P95/P99/최대/메모리피크
- 서비스별 분석: 느린 순 정렬 + 바 그래프
- 병목 자동 감지: >5초 심각, >1초 주의, 에러율 10%+ 경고
- MCP: `performance_report`
