const { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, AlignmentType, LevelFormat, BorderStyle } = require("docx");
const fs = require("fs");

const doc = new Document({
  styles: {
    default: { document: { run: { font: "Arial", size: 22 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 32, bold: true, font: "Arial", color: "1E3A5F" },
        paragraph: { spacing: { before: 360, after: 200 }, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 26, bold: true, font: "Arial", color: "2563EB" },
        paragraph: { spacing: { before: 240, after: 160 }, outlineLevel: 1 } },
      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 24, bold: true, font: "Arial" },
        paragraph: { spacing: { before: 200, after: 120 }, outlineLevel: 2 } },
    ]
  },
  numbering: {
    config: [
      { reference: "bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "\u2022", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: "numbers", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
    ]
  },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, right: 1200, bottom: 1440, left: 1200 } } },
    children: [
      // 표지
      new Paragraph({ spacing: { before: 2000 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: "기록이 AI 비서 v9.0 APEX", size: 44, bold: true, font: "Arial", color: "1E3A5F" })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 200 }, children: [new TextRun({ text: "운영자 플레이북", size: 36, bold: true, color: "2563EB" })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 400 }, children: [new TextRun({ text: "국가기록원 기록관리교육센터", size: 24, color: "666666" })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 100 }, children: [new TextRun({ text: "2025년 2월", size: 22, color: "666666" })] }),

      // 1장
      new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun("1. 시스템 개요")] }),
      new Paragraph({ spacing: { after: 120 }, children: [new TextRun("기록이 AI 비서 v9.0 APEX는 공공기록물관리법 기반의 AI 교육·업무 지원 시스템입니다. 80+ 서비스, 64개 MCP 도구, 481개 테스트(100%)로 구성된 엔터프라이즈급 시스템입니다.")] }),
      
      new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun("1.1 핵심 수치")] }),
      new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [new TextRun("파일: 315+개, TS 코드: 26,000+줄")] }),
      new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [new TextRun("서비스: 80+개, MCP 도구: 64개")] }),
      new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [new TextRun("테스트: 28파일 / 481케이스 / 100%")] }),
      new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [new TextRun("법령: 200+ 조항 (8개 법률)")] }),
      new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [new TextRun("TS 빌드 에러: 0")] }),

      // 2장
      new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun("2. 일상 운영")] }),
      new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun("2.1 시스템 시작/종료")] }),
      new Paragraph({ children: [new TextRun({ text: "시작: ", bold: true }), new TextRun("bash setup.sh → npm run build → npm start")] }),
      new Paragraph({ children: [new TextRun({ text: "종료: ", bold: true }), new TextRun("Ctrl+C로 프로세스 종료")] }),
      new Paragraph({ children: [new TextRun({ text: "건강 체크: ", bold: true }), new TextRun("MCP health 도구 호출 또는 /상태 슬래시 명령어")] }),

      new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun("2.2 일일 점검 사항")] }),
      new Paragraph({ numbering: { reference: "numbers", level: 0 }, children: [new TextRun("시스템 상태 확인 (health 엔드포인트)")] }),
      new Paragraph({ numbering: { reference: "numbers", level: 0 }, children: [new TextRun("에러 로그 확인 (logs/ 디렉토리)")] }),
      new Paragraph({ numbering: { reference: "numbers", level: 0 }, children: [new TextRun("토큰 사용량 확인 (비용 최적화 리포트)")] }),
      new Paragraph({ numbering: { reference: "numbers", level: 0 }, children: [new TextRun("감사 로그 정상 기록 확인")] }),

      // 3장
      new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun("3. 장애 대응")] }),
      new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun("3.1 장애 등급")] }),
      new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [new TextRun({ text: "1등급 (Critical): ", bold: true }), new TextRun("서비스 전면 중단 — 즉시 대응, 30분 내 복구")] }),
      new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [new TextRun({ text: "2등급 (Major): ", bold: true }), new TextRun("주요 기능 장애 — 4시간 내 복구")] }),
      new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [new TextRun({ text: "3등급 (Minor): ", bold: true }), new TextRun("부분 기능 저하 — 24시간 내 복구")] }),
      
      new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun("3.2 복구 절차")] }),
      new Paragraph({ numbering: { reference: "numbers", level: 0 }, children: [new TextRun("장애 발생 → 로그 확인 (logs/error.log)")] }),
      new Paragraph({ numbering: { reference: "numbers", level: 0 }, children: [new TextRun("원인 분석 → 성능 프로파일러 (performance_report) 활용")] }),
      new Paragraph({ numbering: { reference: "numbers", level: 0 }, children: [new TextRun("데이터 백업 확인 (data/ 디렉토리)")] }),
      new Paragraph({ numbering: { reference: "numbers", level: 0 }, children: [new TextRun("서비스 재시작: npm run build && npm start")] }),
      new Paragraph({ numbering: { reference: "numbers", level: 0 }, children: [new TextRun("복구 확인 → 건강 체크 → 사용자 공지")] }),

      // 4장
      new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun("4. MCP 도구 운영 가이드")] }),
      new Paragraph({ spacing: { after: 120 }, children: [new TextRun("총 64개 MCP 도구가 Claude Desktop, Cursor IDE 등에서 즉시 연동됩니다.")] }),
      
      new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun("4.1 주요 도구 카테고리")] }),
      new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [new TextRun({ text: "법령 (5): ", bold: true }), new TextRun("law_search, law_article, law_changes, law_chain, law_extended_search")] }),
      new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [new TextRun({ text: "교육 (7): ", bold: true }), new TextRun("quiz, mock_exam, education_simulator, flashcard, curriculum 등")] }),
      new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [new TextRun({ text: "업무자동화 (6): ", bold: true }), new TextRun("transfer_list, disposal_agenda, disclosure_assess, workflow_get 등")] }),
      new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [new TextRun({ text: "분석 (5): ", bold: true }), new TextRun("institution_diagnose, classify_document, maturity_assess 등")] }),
      new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [new TextRun({ text: "AI엔진 (6): ", bold: true }), new TextRun("rag_search, prompt_build, quality_evaluate, orchestrate 등")] }),
      new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [new TextRun({ text: "운영 (5+): ", bold: true }), new TextRun("calendar_month, newsletter, audit_checklist, performance_report 등")] }),

      // 5장
      new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun("5. 보안 및 감사")] }),
      new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun("5.1 보안 체계")] }),
      new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [new TextRun("암호화: AES-256-GCM (데이터 저장 시)")] }),
      new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [new TextRun("접근통제: RBAC 4등급 (관리자/전문요원/담당자/일반)")] }),
      new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [new TextRun("입력 검증: SQL Injection, XSS, Path Traversal 방어")] }),
      new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [new TextRun("감사 로그: 모든 API 호출 JSONL 기록")] }),
      new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [new TextRun("Rate Limiting: 분당 60회 제한")] }),

      // 6장
      new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun("6. 업데이트 및 배포")] }),
      new Paragraph({ numbering: { reference: "numbers", level: 0 }, children: [new TextRun("코드 변경 후: npm run build")] }),
      new Paragraph({ numbering: { reference: "numbers", level: 0 }, children: [new TextRun("테스트 실행: npm test (481 케이스 전부 통과 확인)")] }),
      new Paragraph({ numbering: { reference: "numbers", level: 0 }, children: [new TextRun("TS 타입 체크: npx tsc --noEmit (0 에러 확인)")] }),
      new Paragraph({ numbering: { reference: "numbers", level: 0 }, children: [new TextRun("서비스 재시작 후 건강 체크")] }),

      // 7장
      new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun("7. 연락처 및 지원")] }),
      new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [new TextRun("기록관리교육센터 AI 담당: 내선 XXXX")] }),
      new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [new TextRun("문서: docs/ 디렉토리 (35+ 설계문서)")] }),
      new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [new TextRun("API 레퍼런스: docs/MCP-API-REFERENCE.md")] }),
    ]
  }]
});

Packer.toBuffer(doc).then(function(buffer) {
  fs.writeFileSync("/mnt/user-data/outputs/기록이_운영자_플레이북_v9.0.docx", buffer);
  console.log("운영자 플레이북 DOCX 생성 완료");
});
