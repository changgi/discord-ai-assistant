// eslint.config.js
// 기록이 AI 비서 — ESLint Flat Config (v9+)

import tseslint from "@typescript-eslint/eslint-plugin";
import tsparser from "@typescript-eslint/parser";

export default [
  {
    files: ["src/**/*.ts", "tests/**/*.ts", "mcp-server/**/*.ts", "scripts/**/*.ts"],
    languageOptions: {
      parser: tsparser,
      parserOptions: {
        ecmaVersion: 2022,
        sourceType: "module",
      },
    },
    plugins: { "@typescript-eslint": tseslint },
    rules: {
      // 타입 안전성
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],

      // 코드 품질
      "no-console": ["warn", { allow: ["log", "error", "warn"] }],
      "no-debugger": "error",
      "no-eval": "error",
      "prefer-const": "error",
      "no-var": "error",
      "eqeqeq": ["error", "always"],

      // 비동기 안전
      "no-async-promise-executor": "error",
      "no-return-await": "warn",

      // 복잡도
      "max-depth": ["warn", 4],
      "max-lines-per-function": ["warn", { max: 100, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    files: ["tests/**/*.ts"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "max-lines-per-function": "off",
    },
  },
  { ignores: ["node_modules/", "dist/", "plugins/", "*.js"] },
];
