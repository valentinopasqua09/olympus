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

## Waiting for the owner
- Supabase form is filled (name olympus, Europe, no automatic table access): the owner types the database password and creates it

## Exact next action
1. Work ONLY in the Supabase project named `olympus`; never open the other one
2. SQL editor: run `supabase/migrations/0001_olympus.sql`; deploy `send-push` (JWT check off: it has its own secret)
3. Set settings `function_url` and `app_url`; set repository variables BACKEND_URL and BACKEND_KEY; re-run the robot
4. Prove direct table access is refused; real sync test; then the 2-minute iPhone test
5. Add the iPhone simulator lane (macOS runner); measure the Supabase pause risk -> gate 1

## Known bugs / risks
- Supabase Free pauses after 1 week of inactivity: measure whether the scheduled job prevents it
- Mac browser storage is shared with the owner's other app: see D09

## How to run
`. .tools/env.sh` first, then: `npm test` | `npm run check` | `npm run build` | `npm run e2e` | `scripts/guard.sh`

## Last simulation scores
None (SimLab is step 2).
