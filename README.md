# Rivalfolio

**Describe your idea. Know before you build.**

Rivalfolio is an AI research assistant for new founders. It turns a startup idea into a sourced research report. You describe the idea in a few sentences; AI agents search the web and return one report in three parts: the **decision** (feasibility, SWOT, risks), the **evidence** (competitors, market, patents, sources) and the **next step** (to-do list, interview questions, grants). Findings link to the web pages they come from.

- **Live:** [www.rivalfolio.com](https://www.rivalfolio.com) (Turkish and English)
- **Course:** ENGR 4451, Dr. Orkun Karabaşoğlu
- **Status:** beta. Real research needs an approved account; the sample report is open to everyone.

![Rivalfolio home page](docs/images/home.png)

**Contents:** [What it does](#what-it-does) · [How it works](#how-it-works) · [Architecture](#architecture) · [What one report costs](#what-one-report-costs) · [Run it locally](#run-it-locally) · [Checks](#checks) · [Project log](#project-log) · [Limits and next steps](#limits-and-next-steps) · [Team](#team)

## The problem

New founders spend money and time on an idea before they know who already does it and whether people need it. Checking this by hand takes many searches, and a chatbot can give figures and links that do not exist. Rivalfolio does the first check in one step and shows the source of its findings.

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

| The decision | The evidence |
|---|---|
| ![Report overview with the verdict](docs/images/report.png) | ![Competitors side by side](docs/images/competitors.png) |

*From a real Deep report: we asked Rivalfolio about Rivalfolio.*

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

## Architecture

| Layer | Built with | What it does |
|---|---|---|
| Interface | Next.js 16 (App Router), React 19, Tailwind CSS 4 | Idea form, report, history; Turkish and English |
| Server | Next.js route handlers, TypeScript | Checks the login, credits and limits; runs the agents; keeps the keys secret |
| Research | Tavily (search), Google Gemini (reads and writes) | Four agents, then SWOT, interview questions and feasibility |
| Our checks | TypeScript | Links, figures and quotes are compared with the sources |
| Data | Supabase (PostgreSQL) | Accounts, credits, history and notes; row level security, so users open only their own reports |
| Hosting | Vercel | Serves [rivalfolio.com](https://www.rivalfolio.com) |

## What one report costs

One Deep report costs about **$0.09** at official prices: $0.06 for web search and $0.03 for the AI (average of 3 real reports, 24 December 2026). The beta runs on free plans, so we do not pay this today. Payments are not open; the prices on the site are drafts.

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

The checks run offline and use no credits: about 280 checks in 16 files. GitHub runs them, the linter and the build on every pull request.

```bash
npm run check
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
| `docs/` | Android guide and the weekly working notes ([index](docs/README.md)) |

## Project log

| Week | What we built |
|---|---|
| 1 (10–13 Nov) | First interface; competitor agent with Gemini and Tavily; links only from real search results |
| 2 (17–20 Nov) | New design and the Rivalfolio name; market agent; Turkish and English; retry for a failed agent |
| 3 (24–26 Nov) | Accounts and research history with Supabase; English search terms for Turkish ideas |
| 4 (1–3 Dec) | Grant agent; competitor revenue; research limit per user; privacy choice; PDF |
| 5 (10–11 Dec) | SWOT and risk matrix; shop research; source quotes and interview questions; Android app; notes |
| 6 (12–17 Dec) | Simpler, guided dashboard after instructor feedback; draft prices; waitlist; real sample report |
| 7 (23–25 Dec) | Feasibility report; patent agent; Decision, Evidence and Next step menu; new PDF; stronger number checks |

The details are in the [pull requests](https://github.com/hhaticekavcakar/startup-research-agent/pulls?q=is%3Apr).

## Limits and next steps

**Limits today**

- A source can be old or wrong. The report shows it, but the reader must check it.
- A price is shown only when a source states it, but a source can be out of date or list several products.
- The patent search is a first look, not legal advice.
- The free AI plan handles about one Deep report at a time.
- No structured test with real founders has been done yet.

**Next**

1. **Watch:** five new founders use it while we watch.
2. **Fix:** the places where they stop, and closer patents.
3. **Launch:** open payments and get the first paying founder.

## Team

- **Hatice Kavçakar:** product, design, frontend
- **Mustafa Emir Kavçakar:** backend, database, architecture, deployment
