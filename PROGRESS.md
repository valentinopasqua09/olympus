# Progress

**Current step: 1 of 9** (riskiest things first). Gate 1: closed.

## Done
- Specification and notes read in full (7 pages)
- Private files ignored by git + commit guard, tested
- Platform facts checked (see DECISIONS.md)
- Written, NEVER RUN: `src/core/crypto.ts`, `supabase/migrations/0001_olympus.sql`, `supabase/functions/send-push/`

## Waiting for the owner
- Approvals message sent 22 December 2026: tools download, GitHub, Supabase, iPhone test

## Exact next action
1. Tools approved -> install Node 24 and GitHub CLI in `.tools/` (check SHA-256)
2. Create the Vite + Preact + strict TypeScript project, Vitest, Playwright
3. Test crypto (round trip, wrong passphrase, swapped message) and webpush (official RFC 8291 example)
4. Build the test page: manifest, icons, service worker, push button, sync check, Content Security Policy
5. CI: tests, secret scan, private-file check, deploy to Pages, nightly job
6. With accounts: publish, run the SQL, deploy the function, send one real push, do one real encrypted sync

## Known bugs / risks
- Supabase Free pauses after 1 week of inactivity: measure whether the scheduled job prevents it
- Mac browser storage is shared with the owner's other app: see D09

## How to run
Nothing to run yet: Node is not installed.

## Last simulation scores
None (SimLab is step 2).
