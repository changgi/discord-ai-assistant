# 🏛️ Archives AI Secretary v4.8

> **National Archives of Korea — Records Management Education Center** AI Assistant  
> Multi-agent system powered by Anthropic Claude API Tool Use

[![Build](https://img.shields.io/badge/build-passing-brightgreen)]() [![Tests](https://img.shields.io/badge/tests-195%20passed-brightgreen)]() [![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)]() [![Node](https://img.shields.io/badge/Node.js-20-green)]() [![License](https://img.shields.io/badge/license-MIT-green)]()

[📖 한국어 문서](./README.md)

## Overview

Archives AI Secretary ("기록이") is an AI-powered assistant designed for records management professionals at the National Archives of Korea. It provides intelligent support across four platforms simultaneously: Discord, Slack, KakaoTalk, and a web dashboard.

## Key Metrics

| Metric | Value |
|--------|-------|
| Source files | 184 |
| TypeScript code | 12,405 lines |
| Test cases | 13 files / 195 cases / 100% passing |
| Law database | 68 articles (TF-IDF vectorized) |
| AI tools | 17 (Claude Tool Use) |
| MCP tools | 23 |
| Platforms | Discord · Slack · KakaoTalk · Web |

## Architecture

```
User → Discord / Slack / KakaoTalk / Web Dashboard
         ↓
    Coordinator (keyword routing)
         ↓
  ┌──────────────────────────────┐
  │ 🎓 Education  ⚖️ Legal       │
  │ 📄 Document   🎬 Media       │
  │ 🏛️ General                   │
  └──────────────────────────────┘
         ↓
    Claude API (Sonnet 4) + Tool Use
         ↓
  ┌──────────────────────────────┐
  │ Law RAG · Notion · Drive     │
  │ Gmail · Calendar · YouTube   │
  │ ChromaDB · Knowledge Graph   │
  └──────────────────────────────┘
```

## Features

- **5 Specialized Agents** — Education Planning, Legal Interpretation, Document Management, Media Management, General Conversation
- **17 AI Tools** — Law search, Google Workspace, Notion, YouTube, ChromaDB vector search
- **23 MCP Tools** — Compatible with Claude Desktop via stdio transport
- **Law RAG** — 68 articles from Korean Public Records Act, TF-IDF with sparse cosine similarity
- **Quiz Generator** — Auto-generates multiple choice and true/false quizzes from law database
- **Voice Pipeline** — Whisper STT → Claude → OpenAI TTS
- **Plugin System** — Hot-reload plugins (3 built-in: memo writer, deadline calculator, retention checker)
- **Web Dashboard** — D3.js knowledge graph, Swagger UI, SSE streaming, admin panel (7 tabs)
- **Security** — AES-256-GCM encryption, RBAC (4 roles), rate limiting, audit logging

## Quick Start

```bash
tar xzf archives-ai-secretary-v4.8.tar.gz
cd archives-ai-secretary
npm install
cp .env.example .env   # Set API keys
npx tsx scripts/build-full-law-db.ts
npm run dev
```

## Docker

```bash
docker-compose up -d
docker-compose logs -f
```

## Testing

```bash
npm test                    # All 195 tests
npx vitest run --coverage   # With coverage report
```

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/status` | System status |
| POST | `/api/chat/stream` | SSE streaming chat |
| GET | `/api/graph` | Knowledge graph data |
| GET | `/api/docs` | Swagger UI |
| GET | `/health` | Health check |
| GET | `/metrics` | Prometheus metrics |

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DISCORD_TOKEN` | Yes | Discord bot token |
| `ANTHROPIC_API_KEY` | Yes | Claude API key |
| `GOOGLE_CLIENT_ID` | No | Google OAuth |
| `NOTION_API_KEY` | No | Notion integration |
| `OPENAI_API_KEY` | No | Whisper STT/TTS |

## License

MIT License — National Archives of Korea, Records Management Education Center
