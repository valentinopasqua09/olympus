# Progress

**Current step: 2 of 9** (data model, event log, SimLab). Gate 1: OPEN since 22 December 2026.

## Done
- Specification and notes read in full (7 pages); private files guarded and tested
- All 6 approvals given by the owner on 22 December 2026
- Tools in `.tools/` (Node 24.24.0, gh 2.108.0), test browsers in `.cache/`
- Encryption and web push: 7 unit tests pass, including the official RFC 8291 example
- Installable test page: offline and security policy pass in Chromium; WebKit passes except offline reload (not testable there)
- Public repository + Pages online; robot passes (guard, build, Mac + iPhone browser tests, publish). `nightly.yml` never run yet
- Database and sender written, NEVER RUN: `supabase/`

- Backend installed in the Supabase project `olympus` (Free): database, 2 scheduled jobs, `send-push` deployed
- 6 real-server tests pass: two devices at once, wrong passphrase, closed tables, sender closed to strangers

- Legacy JWT check turned off with the owner's yes; strangers get 403 from the sender's own secret (4 tries)
- REAL PUSH received in Chrome on the Mac, decrypted on the device (`scripts/real-push.ts`). Up to 1 minute late: the job runs every minute
- Night job ran once: green

- Real iPhone, test 1: installed, push received while locked, opens in airplane mode, sync green. The text was the fallback (cause and fix: D13)
- Test 2 online: separate notification key; proven in Chrome with the protected key destroyed before the push

- REAL locked iPhone: message decrypted and shown (test 2). Cause proven, report line removed
- Night job green with the real-server tests
- Step 2 started: REQUIREMENTS.md, event log + merge (`src/core/log/`), my-day logic (`src/core/day.ts`), 8 planted bugs caught
- Storage + backup (`store.ts`, `backup.ts`): browser killed 3 times mid-save, disk full, damaged backup, 10,000 events. 31 unit + 10 browser tests pass

## Waiting for the owner
- Nothing

## Exact next action
1. `iphone.yml` (real Safari on a simulator): needed for gate 2, never green yet. GitHub is short of Macs; check the latest run
2. Data model: typed kinds (task, exam, session, business, money entry, body, life item, habit, day text...) on top of the log
3. SimLab: virtual life, 12 people, text generator, hidden-truth wall; every parameter with a source or "assumption"
4. Gate 2: a simulated year must look like a real one

## Known bugs / risks
- Supabase pause: should be prevented by the night job; confirm after 29 December 2026
- The owner's iPhone keeps 1 test space on the server (cap 5): the real app must delete it and reuse the place
- `skipWaiting` in `src/sw.ts` is for the test page only: replace by an asked update in step 7
- Mac browser storage is shared with the owner's other app: see D09

## How to run
`. .tools/env.sh` first, then: `npm test` | `npm run test:real` | `npm run check` | `npm run build` | `npm run e2e` | `gh workflow run iphone.yml` | `scripts/guard.sh`

## Last simulation scores
None (SimLab is step 2).
