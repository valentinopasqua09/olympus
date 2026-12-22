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

## Waiting for the owner
- Yes/no: turn off "Verify JWT with legacy secret" on `send-push`. Until then the scheduled job is refused and no push can leave
- Then the 2-minute iPhone test

## Exact next action
1. Work ONLY in the Supabase project named `olympus`; never open the other one
2. After the yes: turn the check off, confirm the signing key appears (`vapid_public_key`) and the job answers 200
3. Send the owner the iPhone test; confirm in the database that the push was accepted by Apple
4. Add the iPhone simulator lane (macOS runner) and real tests in the night job; measure the pause risk -> gate 1

## Known bugs / risks
- Supabase Free pauses after 1 week of inactivity: measure whether the scheduled job prevents it
- Mac browser storage is shared with the owner's other app: see D09

## How to run
`. .tools/env.sh` first, then: `npm test` | `npm run test:real` | `npm run check` | `npm run build` | `npm run e2e` | `scripts/guard.sh`

## Last simulation scores
None (SimLab is step 2).
