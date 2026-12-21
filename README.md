# Placement OS — 2027

A browser-based placement preparation dashboard with a searchable question bank, company filters, progress tracking, source coverage, study logs and local backup export/import.

## Run locally

Open `index.html` in a current desktop or mobile browser. The app is static and has no runtime server or backend requirement.

## Question bank and evidence

- 220 original company-tagged questions.
- 111 questions imported from the uploaded DSA tracker comparison.
- 8 additional 2026 company-question leads sourced from PrepInsta and candidate reports.
- Source tracker retains the original 184 source records and distinguishes covered, added, related and incomplete records.
- Candidate-reported prompts, partial recollections and PrepInsta practice material are labelled separately. They are not guarantees of repetition.

## User data

Progress, notes and study logs are saved in this browser's local storage. Use Export backup regularly and Import backup to restore progress on another browser/device.

## Quality checks

The repeated browser smoke suite tests all seven views, search, company filters, status/notes persistence, all eight new question solution panels, source tracker navigation, study logs, backup export/import and mobile navigation.

To run locally, install Playwright and Chromium, then execute:

```bash
npm install --no-save --no-package-lock playwright@1.57.0
npx playwright install --with-deps chromium
LOOP_CYCLES=5 node qa/smoke-test.cjs
```

GitHub Actions runs the same suite on pushes and pull requests to `main`.

## Deployment

The static `index.html` is deployed on Vercel. Vercel serves the root entry point directly; no framework build is required.
