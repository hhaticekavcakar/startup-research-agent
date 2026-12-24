# Rivalfolio

Rivalfolio turns a startup idea into a sourced research report. You describe the idea in a few sentences; AI agents search the web and return competitors, the market, grants and support programs, a SWOT and an opportunity and risk matrix. Findings link to the web pages they come from.

- **Live:** [www.rivalfolio.com](https://www.rivalfolio.com) (Turkish and English)
- **Course:** ENGR 4451, Dr. Orkun Karabaşoğlu
- **Status:** beta. Real research needs an approved account; the sample report is open to everyone.

## What it does

| | Quick | Deep |
|---|---|---|
| Competitors: features, pricing, revenue when a source states it | up to 5 | up to 8 |
| Market: segments, needs, trends, barriers, sourced market size | ✓ | ✓ |
| Grants, accelerators and competitions | ✓ | ✓ |
| SWOT and opportunity and risk matrix | ✓ | ✓ |
| The exact source sentence behind a finding, when one matches | | ✓ |
| Customer interview questions | | ✓ |
| Feasibility report: viable, conditional or weak | | ✓ |
| Similar patents and applications (a pre-search, not legal advice) | | ✓ |

Also: shop research for a neighbourhood (`/dukkan-arastirmasi`), PDF report, saved history with notes, translation between Turkish and English, and an Android app that opens the site.

## How it works

```mermaid
flowchart TD
    U[Idea + market] --> API["POST /api/research"]
    API --> C[Competitor agent]
    API --> M[Market agent]
    API --> G[Grant agent]
    API --> P["Patent agent (Deep)"]
    C --> R[One combined report]
    M --> R
    G --> R
    P --> R
    R --> S[SWOT + matrix]
    R --> I["Interview questions (Deep)"]
    R --> F["Feasibility report (Deep)"]
    S --> O[Report page and PDF]
    I --> O
    F --> O
```

1. The three agents (four in Deep) run in parallel. Each one searches the web with Tavily and lets Gemini structure what was found.
2. The later steps make one Gemini call each on the finished report. They never search the web.
3. If one agent fails, the rest of the report is still delivered, and the failed part can be retried without a new search.

### How we limit made-up information

Model output is treated as untrusted. Code, not the prompt, enforces these rules:

- The model never writes links. It cites source ids, and the server adds the real addresses. Unknown ids are dropped.
- SWOT, interview and feasibility items must rest on a sourced finding of the same report.
- A number in one of those items must appear in the finding it cites; otherwise the item is dropped.
- Source quotes are copied word for word from the search result, never written by the model.
- An item that rests on a patent is dropped when it states a legal conclusion, such as "infringes" or "free to use".
- A patent is never a scored threat, the reason for the verdict or a condition, because one search cannot tell whether it is still in force.
- Missing information is listed as missing.

A source can still be wrong or out of date, so the report asks readers to check the sources before deciding.

## Tech stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Google Gemini, Tavily search, Supabase (accounts, history, credits; protected with row level security), Vercel.

## Run it locally

You need Node.js 20.9 or newer. No API key is needed: by default the app serves the sample report.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Real research

Set these in `.env.local`. Never commit that file.

| Variable | Purpose |
|---|---|
| `RESEARCH_PROVIDER=gemini` | Use real research instead of the sample |
| `GEMINI_API_KEY`, `TAVILY_API_KEY` | AI and web search |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Accounts and history (optional locally) |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret, server only: gives a credit back when a research fails |
| `DEVELOPER_EMAILS` | Accounts without a research limit |
| `RETRY_SIGNING_SECRET` | Signs the "try again" button; required for it in production |

Most settings are explained in [.env.example](.env.example). One Quick research uses at most 7 Tavily credits, one Deep research at most 8.

For accounts, run the files in `supabase/migrations/` in order in the Supabase SQL editor.

## Checks

The check scripts run offline and use no credits.

```bash
for f in scripts/check-*.mjs; do node "$f" || break; done
npx tsc --noEmit
npm run lint
npm run build
```

`scripts/debug-research.mjs` and `scripts/test-research.mjs --live` call the real services and **do use credits**.

## Project structure

| Path | Contents |
|---|---|
| `app/` | Pages and API routes |
| `components/` | User interface |
| `lib/research/agents/` | One folder per agent or step: prompt, schema, run, normalize |
| `lib/research/orchestrator.ts` | Runs the agents and combines their results |
| `lib/research/print-report.ts` | PDF report |
| `lib/ai/` | Gemini and Tavily clients |
| `supabase/migrations/` | Database tables, security rules and credit functions |
| `scripts/` | Offline checks |
| `android/` | Android app ([docs/ANDROID_APK.md](docs/ANDROID_APK.md)) |
| `docs/` | Technical notes, in Turkish |

## Team

- **Hatice Kavçakar:** product, design, frontend
- **Mustafa Emir Kavçakar:** backend, database, architecture, deployment
