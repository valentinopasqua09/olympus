# Progress

**Current step: 1 of 9** (riskiest things first). Gate 1: closed.

## Done
- Specification and notes read in full (7 pages); private files guarded and tested
- All 6 approvals given by the owner on 22 December 2026
- Tools in `.tools/` (Node 24.24.0, gh 2.108.0), test browsers in `.cache/`
- Encryption and web push: 7 unit tests pass, including the official RFC 8291 example
- Installable test page: offline and security policy pass in Chromium; WebKit passes except offline reload (not testable there)
- Robot files written: `.github/workflows/ci.yml`, `nightly.yml` (never run yet)
- Database and sender written, NEVER RUN: `supabase/`

## Waiting for the owner
- Sign in to GitHub (terminal tab) and Supabase (Browser pane)

## Exact next action
1. `gh auth status`, then create the public repository `olympus`, push, turn on Pages (source: GitHub Actions)
2. Supabase: create project `olympus`; the owner types the database password
3. Run `supabase/migrations/0001_olympus.sql`, deploy `send-push` (JWT check off: it has its own secret)
4. Set settings `function_url` and `app_url`; set repository variables BACKEND_URL and BACKEND_KEY
5. Real sync test, then the 2-minute iPhone test, then add the iPhone simulator lane
6. Prove table access is refused and measure the Supabase pause risk -> gate 1

## Known bugs / risks
- Supabase Free pauses after 1 week of inactivity: measure whether the scheduled job prevents it
- Mac browser storage is shared with the owner's other app: see D09

## How to run
`. .tools/env.sh` first, then: `npm test` | `npm run check` | `npm run build` | `npm run e2e` | `scripts/guard.sh`

## Last simulation scores
None (SimLab is step 2).
