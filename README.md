# AffiliatePilot AI — Product-to-Content Agent

AI-powered GTM agent that turns product names or URLs into researched, SEO-ready affiliate articles and real vertical MP4 videos for **Recommendationwala.com** — with human review before any export.

> Status: **Milestone 2** — product input form + Tavily/Groq product research.

## Stack

Next.js 16 (App Router, Cache Components) · React 19 · TypeScript · Tailwind CSS 4 · Zod · Groq · Tavily · Creatomate · Vercel

## Getting started

```bash
npm install
cp .env.example .env.local   # then fill in your keys
npm run dev                  # http://localhost:3000
```

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Serve production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generate route types + `tsc --noEmit` |
| `npm test` | Unit tests (Vitest; external APIs mocked) |

## API routes

| Route | Auth | Purpose |
| --- | --- | --- |
| `GET /api/health` | none | Which integrations are configured (booleans only) |
| `POST /api/access/verify` | `x-access-code` header | Check the demo access code (10 tries / 10 min / IP) |
| `POST /api/research` | `x-access-code` header | Research **one** product: `{ product, options }` → `{ research }` |

Generation endpoints fail closed (503) when `DEMO_ACCESS_CODE` is unset. Limits: 8 research calls / 10 min / IP and `DAILY_GENERATION_LIMIT` per day (in-memory, per server instance — a soft limit on serverless).

## Research pipeline (`src/lib/research`)

1. **Input** — product name or URL. Amazon URLs are never fetched; the name is read from the URL slug. Other URLs are read with Tavily Extract.
2. **Retrieval** — two Tavily searches (specs/features + official site), Amazon excluded, merged and deduplicated (max 10 sources).
3. **Extraction** — Groq (`openai/gpt-oss-120b`, strict JSON schema) pulls facts **only** from the numbered sources, treated as untrusted data. Output is Zod-validated with one repair attempt.
4. **Post-processing** — citations bounds-checked, marketplaces never marked official, ambiguous products return clarification candidates, thin research is flagged `insufficient`. Images found online are "reference only"; only a user-supplied image URL is `authorized` for video.

## Environment variables

See [.env.example](.env.example). All variables are **server-only** (no `NEXT_PUBLIC_` secrets). `src/lib/env.ts` validates them with Zod and is guarded by `server-only`, so importing it from client code fails the build.

| Variable | Required | Purpose |
| --- | --- | --- |
| `GROQ_API_KEY` | yes | Content generation |
| `GROQ_MODEL` | no | Defaults to `openai/gpt-oss-120b` |
| `TAVILY_API_KEY` | yes | Product research |
| `CREATOMATE_API_KEY` | yes | MP4 rendering |
| `DEMO_ACCESS_CODE` | yes | Protects public generation endpoints (≥ 6 chars) |
| `DAILY_GENERATION_LIMIT` | no | Default 20 |
| `DAILY_RENDER_LIMIT` | no | Default 10 |

`GET /api/health` reports which integrations are configured (booleans only).

## Project structure

```
src/
  app/                 # routes: / (Overview), /create, /content, /settings, /about, /api/health
  components/layout/   # app shell (sidebar navigation)
  components/ui/       # UI primitives
  components/settings/ # integration status (server component)
  lib/config.ts        # shared non-secret constants & defaults
  lib/env.ts           # server-only, Zod-validated env access
```

Research, generation, rendering and export logic will live in separate `src/lib/*` modules so they can later feed Sanity CMS drafts and social publishing.
