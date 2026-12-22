# Placement OS — 2027

A simple, question-first placement preparation site for coding rounds and technical interviews. The default landing page is the question bank, with direct subject navigation, a source checklist, company filters and anonymous guest progress.

## Question bank and source coverage

- **342 questions:** 220 original company-tagged questions, 111 questions imported from the uploaded DSA tracker comparison, and 11 additional 2026 company-question leads.
- **184 source records:** preserved in the Source Checklist with their company, topic, hiring track, round, date, evidence and coverage notes.
- Candidate-reported prompts, partial recollections, editorial practice leads and foundational exercises remain distinguishable. A similar LeetCode/GFG problem is labelled as a practice match, not represented as the exact interview prompt.
- An incomplete source statement stays incomplete. The UI does not invent judge-ready constraints or code.

### Subject sections

1. **Coding & DSA** — arrays, strings, linked lists, trees, graphs, greedy, game theory, sorting, heaps, sliding window, dynamic programming, bit manipulation and maths.
2. **SQL** — query writing, joins, grouping, subqueries, salary queries and window functions.
3. **DBMS** — keys, normalization, indexing, ACID and transaction concepts.
4. **Core CS** — operating systems, OOP, networking, projects and technical interview fundamentals.
5. **Aptitude** — a dedicated section is present, but the imported source set currently contains no aptitude question records. It is intentionally empty rather than populated with invented questions.
6. **Puzzles & Game Logic** — logic puzzles and game-theory questions.

Questions are grouped by topic inside each section. The problem title is visible in the list; opening **Show answer** reveals the full saved statement, approach, available Java/SQL implementation and complexity. Where an exact source statement is unavailable, the answer panel says so.

## Practice and source checklist

- **Start attempt** increments the attempt count, records the last-practised date and moves an unstarted/review item to In Progress.
- Opening a linked LeetCode/GFG/InterviewBit practice page also records an attempt.
- The completion tick and status selector update the question's status.
- The Source Checklist contains one independent review checkbox for each of the 184 source records. Its checked count is separate from question completion.
- The Study Log and Manage Data screens were removed; practice activity is summarized from question attempts.

## Anonymous guest progress

The app creates a random guest UUID in the browser. The UUID is used as a private, pseudonymous profile key; the app does not ask for an email address or password.

- Progress, notes, attempt counts, last-practised dates and source checklist ticks are saved locally first and synchronized to a **private Vercel Blob store** through `/api/progress`.
- Each browser profile gets a separate guest record. Progress is not shared between unrelated guests.
- The guest key is stored in that browser's local storage. Clearing site data or using another browser creates a new guest profile. This is not an authenticated account and does not automatically provide cross-device recovery.
- If the cloud API is unavailable, the UI reports that it is offline and keeps using local browser storage. It does not claim cloud sync succeeded.
- The Blob store is private; the server API validates guest IDs and limits the fields and payload size it accepts.

The Vercel project is connected to the private Blob store in the Mumbai region. The storage token is configured as a Vercel environment variable and is not committed to the repository.

## Run locally

For the full guest-cloud flow, use the linked Vercel project so the private Blob environment variables are available:

```bash
npm install
vercel link
vercel env pull
vercel dev
```

Opening `index.html` directly still renders the static question bank, but the private guest API is only available through the Vercel function runtime.

## Quality checks

GitHub Actions runs a repeated Playwright smoke suite covering:

- All 342 question records and the separate subject sections.
- Search, company filters and direct subject navigation.
- Practice attempt tracking, completion, notes and reload persistence.
- Per-guest isolation and the client/server progress API contract.
- The 184-record source checklist and its independent persistence.
- Keyed solution panels for the recent question additions and explicit handling of an incomplete prompt.
- Mobile navigation and the absence of Study Log / Manage Data screens.

The smoke suite uses a small in-memory API mock for deterministic browser checks. It verifies the client sync contract; the deployed Vercel endpoint must also be checked against the connected private Blob store after deployment.

Run the browser checks locally after installing Playwright and Chromium:

```bash
npm install --no-save --no-package-lock playwright@1.57.0
npx playwright install --with-deps chromium
LOOP_CYCLES=3 node qa/smoke-test.cjs
```

## Deployment

The root `index.html` is served by Vercel. The `api/progress.js` serverless function stores guest state in the connected private Blob store.
