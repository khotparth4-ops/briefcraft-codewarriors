# BriefCraft — Zero-Assumption Project Brief Review

> **Understand everything before you build anything.**
> Team Kaizen's entry for the **Code Warriors** hackathon. It builds on [BriefReady](https://github.com/saketchaudhari17-coder/briefready), our CodeCrafters project for the same problem statement. Large parts were written with AI assistance (Claude, Anthropic).

BriefCraft turns messy client messages (WhatsApp, email, call notes, PDFs, screenshots, or voice dictation — in English, Hindi, or Hinglish) into a **verified, quote-backed project brief**. Every confirmed item is checked by code against exact character offsets in the client's message; anything vague, missing, or contradictory stays explicitly marked **`TO BE CONFIRMED`**.

---

## Core Capabilities

### 1. Input & Domain Lenses
- **Request Composer** with live character counter (`20–20,000` chars) and guard rails for short/oversized inputs.
- **4 Built-in Examples** (bakery website, creator sponsorship, logo and pitch deck, tailor order in Hinglish).
- **Email import:** open one or more `.eml` files in the browser; signatures, quoted history and hidden text are removed, the first message becomes the request and later ones wait as replies. **Gmail** can be switched on with `VITE_GMAIL_CLIENT_ID` (read-only access, token kept in page memory only).
- **Voice Dictation** via the browser `Web Speech API` (`en-IN`).
- **File Attachment (up to 3 MB):** local reading for `.txt`, `.md`, `.csv`, `.json`, hardened XML slide text extraction for `.pptx` decks, and AI extraction via `POST /api/extract` for PDFs, images, audio, and video.
- **6 Project Types:** `Auto-detect`, `Web & app`, `Creator`, `Video`, `Brand`, and `Shop order`. Each runs its own missing-detail checks.
- **Shop orders** cover 12 local trades (tailor, printer, caterer, bakery, garage and others): what each must know before pricing, quantities without a unit, and a short order message in Hinglish or English that repeats only the customer's words.

### 2. Zero-Assumption Verification & Guards
- **Code-Enforced Quote Verification ("No quote, no confirmation"):** Every `confirmed` item from the AI must match an exact verbatim substring in the original request; fabricated or paraphrased quotes are automatically downgraded to `needs_review`.
- **PII Masking Before AI Calls:** Emails, phone numbers (including Indian `+91` / 10-digit formats), Aadhaar (Verhoeff-validated), PAN, GSTIN, UPI IDs, card numbers (Luhn-validated), and API keys/tokens are masked to numbered placeholders before leaving the server and unmasked on return — never touching budgets (`₹2,00,000`) or dates.
- **Prompt-Injection Defense:** Suspicious instruction patterns are flagged and wrapped inside a random-nonce data fence so client text is never executed as instructions.
- **English / Hindi / Hinglish Vague-Word Guard:** Flags subjective phrases (`"modern"`, `"quickly"`, `"asap"`, `"premium"`, `"jaldi"`, `"sasta"`, `"accha sa"`, `"thoda"`, `"bas simple"`, etc.) and holds them open until defined.
- **Contradiction Detection:** Holds conflicting counts, budgets and terms open with both exact quotes (`quoteA` vs. `quoteB`) — never silently picking one.
- **Terms Guard:** Detects risky commercial clauses (`unlimited revisions`, `payment after launch`, `for exposure`, `rate baad mein`, `same-day delivery`) and gives one-click polite replies to copy.
- **Indian Festival & Relative Date Resolver (2026–2027):** Converts phrases like `"before Diwali"`, `"Diwali ke 10 din pehle"`, or `"month end"` into suggested calendar dates and a client confirmation question (never auto-locked).
- **Transparent 0–100 Readiness Score:** Expandable factor-by-factor score breakdown (completeness, deadline, deliverables, responsibilities, budget/tech, conflict penalties).
- **Two-Call AI Pipeline Checked by Code:** Call 1 extracts explicit points & contradictions → deterministic code verifies every verbatim quote and runs vague/terms/festival/conflict guards → Call 2 refines the confirmed-only overview & client questions → invariant checker validates output before returning.
- **Honest Quick-Check Fallback:** If no `GEMINI_API_KEY` is configured (or the provider is unreachable), BriefCraft switches transparently to rules-only Quick Check mode and confirms **0 items** rather than faking results. Its score is a basic estimate of what the message states, capped at 50.

### 3. Four-Stage Guided Workspace
1. **Stage 1 — Understood:** Readiness score & math breakdown, PII/injection notices, status filters, contradictions, and grouped requirement cards synced side-by-side with the clickable verbatim **Original Request Panel** (distinguishable by both color and underline style for colorblind and print accessibility).
2. **Stage 2 — Clarify:** Terms Guard card (`Copy reply`), Indian Festival Dates card (`Copy question`), selectable Client Questions (`Copy Email`, `Copy WhatsApp`, `Copy Plain List`), **Client's Reply Comparator** (`POST /api/compare-scope` with explicit `Accept` / `Reject` buttons), and chronological **Request Timeline**. **Client Answer Link** (`/answer/#…`): the client answers the open questions on a page of their own, with no account and no server storage; the answers come back in a second link as pending changes, and accepting one updates the statuses, brief and score.
3. **Stage 3 — Scope & Ideas:** Confirmed Deliverables Checklist (persisted completion state) + **Optional Feature Ideas** (`POST /api/suggest`, strictly separated from agreed scope, with explicit `Add to scope`).
4. **Stage 4 — Final Brief:** Editable brief (`title`, `overview`, confirmed section items with **per-section Copy**, `TO BE CONFIRMED` badges on open fields, and **Assumptions** marked `REQUIRES APPROVAL`), **Copy Brief**, **Copy Full Report**, **Export PDF** (brief-only print stylesheet), **Share Read-Only Link** (`/brief/#b1.<deflate-raw-base64url>` — 100% client-side, zero server storage), **Synced Build Prompt** for developers/AI tools, and **Listen to the Brief** (`Web Speech` TTS at `1.0x / 1.2x / 1.5x`).
- **Extras:** **Pen-on-Paper Walkthrough** on the home page and **Pen Review** screen: two fountain pens mark the client's own letter on a 2D canvas (still version for `prefers-reduced-motion`), optional **Google Sign-In (Firebase Auth)** alongside Guest mode, Light/Dark theme toggle, Browser-only History Drawer (restore, delete, confirmed wipe, `Escape` close), and responsive layout tested down to `320px`.

---

## Architecture

```text
briefcraft-codewarriors/
├── api/index.js              # Vercel serverless entry wrapping Express app
├── client/                   # React 19 + Vite 6 + Tailwind CSS v4 frontend
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── components/       # Header, LandingView, WorkspaceView, Stages 1–4, HistoryDrawer, SharedBriefView
│       ├── lib/              # api.js, briefLink.js, buildPrompt.js, storage.js, examples.js
│       └── styles/index.css  # Light/dark tokens, color+underline highlights, brief-only print CSS
├── server/                   # Node.js + Express + Zod backend (zero database, zero request retention)
│   ├── .env.example
│   ├── src/
│   │   ├── ai/               # gemini.js, pipeline.js, rulesFallback.js, scope.js, suggest.js, extract.js
│   │   ├── analysis/         # lenses.js, vague.js, riskFlags.js, dates.js, readiness.js, brief.js
│   │   ├── security/         # pii.js, injection.js, rateLimit.js
│   │   ├── validate/         # quotes.js, invariants.js
│   │   ├── routes/api.js     # Zod-validated REST routes
│   │   └── app.js / index.js
│   └── test/                 # Node test runner suite (unit + pipeline + API + brief-link tests)
└── vercel.json               # Production build, API rewrites, and security headers
```

### API Endpoints
| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Reports mode (`live` vs `quick_check`), model, and version |
| `POST` | `/api/analyse` (alias `/api/analyze`) | Runs PII masking, AI/rules extraction, quote verification, guards, readiness, and brief assembly |
| `POST` | `/api/compare-scope` | Compares a follow-up client reply against the baseline brief (`new`, `modified`, `removed`, `resolves`, `already_included`) |
| `POST` | `/api/suggest` | Generates strictly optional Phase-2 feature ideas |
| `POST` | `/api/extract` | Extracts text from uploaded PDFs, images, audio, or video (≤ 3 MB) |

---

## Quick Start

### Prerequisites
- Node.js `>= 20`

### Install & Run Locally
```bash
npm install
```

Optional: enable live Gemini AI analysis by copying `server/.env.example` to `server/.env` and adding your key:
```bash
cp server/.env.example server/.env
# Edit server/.env and set GEMINI_API_KEY=your_key_here
```
*(Without a key, the app runs cleanly in transparent rules-only Quick Check mode.)*

Run the built app (API + frontend together on `http://localhost:8787`):
```bash
npm run build
npm start
```

Or run in development mode (Vite hot reload on `http://localhost:5173` proxying `/api` to `http://localhost:8787`):
```bash
npm run dev
```

### Run Tests & Evaluation Harness
```bash
npm test
npm run eval
# Accuracy of the live AI on 120 labelled requests
node server/eval/accuracy/run.js https://your-site 30 > results.json
node server/eval/accuracy/run.js --score results.json
```

### Measured on 23 December 2026
Live Gemini on 26 of the 30 validation requests (four with planted instructions were left out). One review fell back to the basic check; the other 25 are scored: precision 91.1%, recall 86.2%, F1 88.5%, right status on 93.8% of matched points, 2 of 3 contradictions found. 1 of 96 confirmed points was outside the labelled facts, and none of the listed traps was confirmed. Median 11 s, 90th percentile 26 s, slowest 50 s, on a free key at a busy hour. The run came before the backup model change and the rule for doubtful points. Raw results: `server/eval/accuracy/results-2026-12-23.json`.

### Reused from BriefReady
The trade data and rules (`server/src/trades`), the email parser (`client/src/lib/emailParse.js`), the 120 labelled requests and span matching (`server/eval/accuracy`), and 40 labelled shop orders (`server/test/shop-orders.fixture.js`) come from our earlier project. All test data is synthetic.

---

## Security & Privacy Guarantees
- **Zero server storage:** Client requests and briefs are processed in memory and discarded immediately. History lives only in the user's browser `localStorage`, and shared links live in the URL `#hash` (never sent to a server).
- **Security headers:** a strict `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, and `Cache-Control: no-store` on `/api/*`, `/brief/*` and `/answer/*`.
- **Input & rate limits:** Strict Zod request validation, 20,000-char text cap, 3 MB binary upload cap with MIME allowlist, and per-IP rate limiting.
- **No production source maps:** Vite production builds disable sourcemaps (`sourcemap: false`).
