// tests/integration.test.ts
// 🧪 통합 테스트
// 전체 모듈 의존성 검증 + E2E 시나리오 테스트

import { describe, it, expect, beforeAll } from "vitest";

// ═══════════════════════════════════════
// 1. 모듈 의존성 검증 (모든 import가 성공하는지)
// ═══════════════════════════════════════
describe("모듈 의존성 검증", () => {
  it("보안 모듈 로드", async () => {
    const mod = await import("../src/security/index");
    expect(mod.encryptApiKey).toBeDefined();
    expect(mod.checkRateLimit).toBeDefined();
    expect(mod.sanitizeInput).toBeDefined();
    expect(mod.auditLog).toBeDefined();
  });

  it("RBAC 모듈 로드", async () => {
    const mod = await import("../src/security/rbac");
    expect(mod.getOrCreateUser).toBeDefined();
    expect(mod.canUseTool).toBeDefined();
    expect(mod.canUseAgent).toBeDefined();
    expect(mod.getAllRoles).toBeDefined();
  });

  it("플러그인 매니저 로드", async () => {
    const mod = await import("../src/plugins/plugin-manager");
    expect(mod.getPluginTools).toBeDefined();
    expect(mod.listPlugins).toBeDefined();
    expect(mod.executePluginTool).toBeDefined();
  });

  it("분석 서비스 로드", async () => {
    const mod = await import("../src/services/analytics-service");
    expect(mod.generateReport).toBeDefined();
    expect(mod.logConversation).toBeDefined();
  });

  it("알림 서비스 로드", async () => {
    const mod = await import("../src/services/notification-service");
    expect(mod.sendNotification).toBeDefined();
    expect(mod.getAlertRules).toBeDefined();
  });

  it("오프라인 서비스 로드", async () => {
    const mod = await import("../src/services/offline-service");
    expect(mod.processOfflineMessage).toBeDefined();
    expect(mod.getIsOffline).toBeDefined();
  });

  it("i18n 서비스 로드", async () => {
    const mod = await import("../src/services/i18n-service");
    expect(mod.detectLanguage).toBeDefined();
    expect(mod.getLanguageInstruction).toBeDefined();
  });

  it("A/B 테스트 서비스 로드", async () => {
    const mod = await import("../src/services/ab-test-service");
    expect(mod.createExperiment).toBeDefined();
    expect(mod.analyzeExperiment).toBeDefined();
  });

  it("내보내기 서비스 로드", async () => {
    const mod = await import("../src/services/export-service");
    expect(mod.exportToCSV).toBeDefined();
    expect(mod.exportToMarkdown).toBeDefined();
  });

  it("모니터링 서비스 로드", async () => {
    const mod = await import("../src/services/monitoring-service");
    expect(mod.getPrometheusMetrics).toBeDefined();
    expect(mod.getHealthStatus).toBeDefined();
  });

  it("웹훅 게이트웨이 로드", async () => {
    const mod = await import("../src/webhook/gateway");
    expect(mod.initWebhookGateway).toBeDefined();
    expect(mod.register).toBeDefined();
  });
});

// ═══════════════════════════════════════
// 2. 보안 기능 테스트
// ═══════════════════════════════════════
describe("보안 기능", () => {
  it("API 키 암호화/복호화", async () => {
    const { encryptApiKey, decryptApiKey } = await import("../src/security/index");
    const original = "sk-ant-test-key-12345";
    const password = "test-master-password";

    const encrypted = encryptApiKey(original, password);
    expect(encrypted).not.toBe(original);
    expect(encrypted.split(":")).toHaveLength(4);

    const decrypted = decryptApiKey(encrypted, password);
    expect(decrypted).toBe(original);
  });

  it("Rate Limiting", async () => {
    const { checkRateLimit } = await import("../src/security/index");

    // 첫 요청은 허용
    const r1 = checkRateLimit("test-rate-user", "default");
    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBeGreaterThan(0);
  });

  it("입력 검증", async () => {
    const { sanitizeInput } = await import("../src/security/index");

    expect(sanitizeInput("정상 입력")).toBe("정상 입력");
    expect(sanitizeInput("제어\x00문자\x07제거")).toBe("제어문자제거");
    expect(sanitizeInput("a".repeat(5000)).length).toBe(4000);
  });
});

// ═══════════════════════════════════════
// 3. RBAC 테스트
// ═══════════════════════════════════════
describe("RBAC 권한", () => {
  it("역할 목록 조회", async () => {
    const { getAllRoles } = await import("../src/security/rbac");
    const roles = getAllRoles();
    expect(roles).toHaveLength(4);
    expect(roles.map(r => r.role)).toEqual(["admin", "instructor", "student", "guest"]);
  });

  it("사용자 생성 및 권한 확인", async () => {
    const { getOrCreateUser, canUseTool, canUseAgent } = await import("../src/security/rbac");

    const user = getOrCreateUser("test-123", "discord", "테스트");
    expect(user.role).toBe("student");

    // student는 law 도구 사용 가능
    expect(canUseTool("test-123", "law_search")).toBe(true);
    // student는 drive 도구 사용 불가
    expect(canUseTool("test-123", "drive_search")).toBe(false);
    // student는 법령 에이전트 사용 가능
    expect(canUseAgent("test-123", "legal")).toBe(true);
    // student는 영상 에이전트 사용 불가
    expect(canUseAgent("test-123", "media")).toBe(false);
  });
});

// ═══════════════════════════════════════
// 4. 다국어 감지 테스트
// ═══════════════════════════════════════
describe("다국어 감지", () => {
  it("한국어 감지", async () => {
    const { detectLanguage } = await import("../src/services/i18n-service");
    expect(detectLanguage("공공기록물법 제26조 설명해줘")).toBe("ko");
  });

  it("영어 감지", async () => {
    const { detectLanguage } = await import("../src/services/i18n-service");
    expect(detectLanguage("What is the transfer deadline?")).toBe("en");
  });

  it("일본어 감지", async () => {
    const { detectLanguage } = await import("../src/services/i18n-service");
    expect(detectLanguage("移管の期限はいつですか")).toBe("ja");
  });
});

// ═══════════════════════════════════════
// 5. 오프라인 모드 테스트
// ═══════════════════════════════════════
describe("오프라인 모드", () => {
  it("법령 조항 조회 (오프라인)", async () => {
    const { processOfflineMessage } = await import("../src/services/offline-service");
    const result = processOfflineMessage("공공기록물법 제26조");
    expect(result).toContain("오프라인");
  });

  it("이관 기한 FAQ (오프라인)", async () => {
    const { processOfflineMessage } = await import("../src/services/offline-service");
    const result = processOfflineMessage("이관 기한이 어떻게 되나요?");
    expect(result).toContain("2년");
  });

  it("알 수 없는 질문 (오프라인)", async () => {
    const { processOfflineMessage } = await import("../src/services/offline-service");
    const result = processOfflineMessage("오늘 점심 뭐 먹을까?");
    expect(result).toContain("오프라인 모드");
  });
});

// ═══════════════════════════════════════
// 6. 내보내기 테스트
// ═══════════════════════════════════════
describe("대화 내보내기", () => {
  it("CSV 내보내기", async () => {
    const { exportToCSV } = await import("../src/services/export-service");
    const csv = exportToCSV([{
      id: "test-1", channelId: "ch1", platform: "discord",
      userId: "u1", userName: "테스트", startedAt: "2025-02-13T10:00:00",
      lastMessageAt: "2025-02-13T10:05:00", metadata: {},
      messages: [
        { role: "user", content: "이관 기한?", timestamp: "2025-02-13T10:00:00" },
        { role: "assistant", content: "2년 이내", timestamp: "2025-02-13T10:00:05", agent: "법령해석", toolsUsed: ["law_search"] },
      ],
    }]);
    expect(csv).toContain("이관 기한?");
    expect(csv).toContain("law_search");
  });

  it("마크다운 내보내기", async () => {
    const { exportToMarkdown } = await import("../src/services/export-service");
    const md = exportToMarkdown([{
      id: "test-1", channelId: "ch1", platform: "discord",
      userId: "u1", userName: "테스트", startedAt: "2025-02-13",
      lastMessageAt: "2025-02-13", metadata: {},
      messages: [{ role: "user", content: "테스트", timestamp: "2025-02-13" }],
    }]);
    expect(md).toContain("기록이 대화 이력");
    expect(md).toContain("테스트");
  });
});

// ═══════════════════════════════════════
// 7. 모니터링 테스트
// ═══════════════════════════════════════
describe("모니터링", () => {
  it("Prometheus 메트릭 형식", async () => {
    const { getPrometheusMetrics, incCounter } = await import("../src/services/monitoring-service");
    incCounter("messages_total", 5);
    const metrics = getPrometheusMetrics();
    expect(metrics).toContain("girogie_messages_total");
    expect(metrics).toContain("girogie_uptime_seconds");
    expect(metrics).toContain("girogie_memory_used_mb");
  });
});

// ═══════════════════════════════════════
// 8. A/B 테스트 프레임워크
// ═══════════════════════════════════════
describe("A/B 테스트", () => {
  it("실험 생성 및 분석", async () => {
    const { createExperiment, startExperiment, recordResult, analyzeExperiment } = await import("../src/services/ab-test-service");

    const exp = createExperiment({
      name: "프롬프트 비교 테스트",
      description: "간결 vs 상세 프롬프트",
      variants: [
        { name: "간결", type: "prompt", value: "짧게 답변", description: "간결한 프롬프트" },
        { name: "상세", type: "prompt", value: "상세히 답변", description: "상세한 프롬프트" },
      ],
      minSamples: 5,
    });

    expect(exp.id).toBeTruthy();
    expect(exp.variants).toHaveLength(2);

    startExperiment(exp.id);

    // 결과 기록
    for (let i = 0; i < 6; i++) {
      recordResult(exp.id, "v0", {
        userId: `user-${i}`, query: "테스트", responseTime: 1000 + i * 100,
        tokenUsage: 200, satisfaction: 4, toolsCalled: ["law_search"], error: false,
      });
      recordResult(exp.id, "v1", {
        userId: `user-${i}`, query: "테스트", responseTime: 1500 + i * 100,
        tokenUsage: 400, satisfaction: 3, toolsCalled: [], error: false,
      });
    }

    const analysis = analyzeExperiment(exp.id);
    expect(analysis).toBeTruthy();
    expect(analysis!.comparison).toHaveLength(2);
    expect(analysis!.comparison[0].samples).toBe(6);
  });
});
