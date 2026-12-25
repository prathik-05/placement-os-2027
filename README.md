# Placement OS — 2027

A simple, question-first placement preparation site for coding rounds and technical interviews. The default landing page is the question bank, organized by placement round and subject, with actual problem titles and a separate concept filter (DP, Linked List, Arrays, Graphs and more). It also includes a source checklist, company filters and anonymous guest progress.

## Question bank and source coverage

- **342 questions:** 220 original company-tagged questions, 111 questions added from the 184-entry DSA preparation tracker, and 11 additional 2026 company-question leads.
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

### Round-first organization

The question bank is ordered by the stage where the question was reported or is intended for practice:

1. **Online Assessment** — online coding tests and supervised online assessments.
2. **Paper-Based Coding Round** — offline paper-and-pen DSA questions and pseudocode exercises.
3. **Technical / Coding Assessment** — in-person, debugging, supervised and AI-assisted coding assessments.
4. **Technical Interview · DSA / Coding** — DSA questions reported in technical panels, interviews or live-coding discussions.
5. **Technical Interview · Core CS / SQL / DBMS** — SQL, DBMS, OOP, operating systems, networking and other technical discussion questions.
6. **Practice Bank · Not a confirmed interview round** — curated company preparation and practice-only material, clearly separated from candidate-reported questions.
7. **Round Not Specified · Verify Source** — records whose available source does not identify the round clearly.

The same round categories appear as quick filters. The question title describes the task; concept labels such as DP, Linked List, Sliding Window and Binary Search are separate filters. A round label is a classification of the available source wording, not a guarantee that every company uses the same process.

### LeetCode-style question view

Each question opens into a structured problem view with the saved problem statement, company/round/subject context, examples and constraints only when those fields exist in the source data, followed by the approach, available Java/SQL solution and time/space complexity. Missing examples or constraints are not invented.

External practice links distinguish direct problem links from similar-practice matches. A similar LeetCode or GeeksforGeeks problem is not labelled as the exact company interview question. Original company reports remain separately linked.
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
