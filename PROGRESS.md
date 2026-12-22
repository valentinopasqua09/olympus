# Progress

**Current step: 1 of 9** (riskiest things first). Gate 1: closed.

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

## Waiting for the owner
- iPhone test 2. The notification ends with a report: `box`, `cache`, `key`

## Exact next action
1. Read the report. Expected on a locked iPhone: `box ok`, `key` = an error or Timeout. If box AND cache fail, no storage is readable while locked: write the limit, use a short generic text
2. `iphone.yml` (real Safari on a simulator): never green yet. First run got no Mac from GitHub; check the latest run and fix
3. Delete the iPhone's test space in the project `olympus` (never open the other project)
4. Remove the report line and `skipWaiting` from `src/sw.ts`; add `test:real` to the night job; note the date for the Supabase pause risk
5. Gate 1, then step 2: REQUIREMENTS.md, data model, event log, SimLab

## Known bugs / risks
- Supabase Free pauses after 1 week of inactivity: measure whether the scheduled job prevents it
- Mac browser storage is shared with the owner's other app: see D09

## How to run
`. .tools/env.sh` first, then: `npm test` | `npm run test:real` | `npm run check` | `npm run build` | `npm run e2e` | `gh workflow run iphone.yml` | `scripts/guard.sh`

## Last simulation scores
None (SimLab is step 2).
