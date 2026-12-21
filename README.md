# Placement OS — 2027

A browser-based placement preparation dashboard with a searchable question bank, company filters, progress tracking, source coverage, study logs and local backup export/import.

## Run locally

Open `index.html` in a current desktop or mobile browser. The app is static and has no runtime server or backend requirement.

## Question bank and evidence

- 220 original company-tagged questions.
- 111 questions imported from the uploaded DSA tracker comparison.
- 11 additional 2026 company-question leads sourced from PrepInsta and candidate reports.
- Source tracker retains the original 184 source records and distinguishes covered, added, related and incomplete records.
- Candidate-reported prompts, partial recollections and PrepInsta practice material are labelled separately. They are not guarantees of repetition.

### Subject order

1. **Coding & DSA** — arrays, strings, linked lists, trees, graphs, sorting, heaps, greedy, dynamic programming, bit manipulation and maths.
2. **DBMS & SQL** — queries, joins, window functions, normalization and transactions.
3. **Core CS & Technical** — operating systems, OOP, networking, system design and technical interview fundamentals.
4. **Aptitude & Puzzles** — reasoning, puzzles and mixed interview exercises.

The question bank opens with these sections in a fixed order. Use the subject chips or the subject filter to focus on one section. Within Coding & DSA, topics follow a consistent learning sequence.

### Question-first answer layout

Each card presents the full problem statement first. The **Algorithm & solution** control then reveals a consistent sequence: (1) understand the problem and constraints, (2) algorithm / approach, (3) Java or SQL code, and (4) time/space complexity and notes. Incomplete source reports remain flagged instead of receiving invented solutions.

## User data

Progress, notes and study logs are saved in this browser's local storage. Use Export backup regularly and Import backup to restore progress on another browser/device.

## Quality checks

The repeated browser smoke suite tests all seven views, search, company filters, status/notes persistence, all ten new question solution panels, source tracker navigation, study logs, backup export/import and mobile navigation.

To run locally, install Playwright and Chromium, then execute:

```bash
npm install --no-save --no-package-lock playwright@1.57.0
npx playwright install --with-deps chromium
LOOP_CYCLES=5 node qa/smoke-test.cjs
```

GitHub Actions runs the same suite on pushes and pull requests to `main`.

## Deployment

The static `index.html` is deployed on Vercel. Vercel serves the root entry point directly; no framework build is required.
