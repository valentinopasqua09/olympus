# Olympus: read this first, every session

## Before doing anything
1. Read `Life_tracker_build_prompt_v2.md` in full. It is the specification. It exists only on the owner's Mac.
2. Read `PROGRESS.md`. It holds what is done, the exact next action, and how to run things.
3. Only if a requirement is unclear: `Life_tracker_notes.pdf` (local only) and `DECISIONS.md`.

If the specification file is missing, stop and ask the owner for it. Do not guess its content.

## Session loop
open PROGRESS.md; tests; next action; gate; commit and push; bring PROGRESS.md up to date; tell the owner in 3 lines.
"go" from the owner means: continue from PROGRESS.md. No restart, no re-explaining.

## Never
- Never commit, push, upload or quote the two private files above. This repository is public.
- Never put personal data, real logs, emails, keys or passphrases in code, tests, docs or commit messages.
- Never touch the owner's other app (its repository, database or files). This app has its own.
- Never ask for a password in the chat.
- Never call an AI service from the app. The agents are plain algorithms.
- Never open the next step before the current gate passes.
- Never lower a target, or weaken or delete a test, to make something pass.
- Never tune anything on the locked simulation seeds.

## Always
- Engines are pure: `now` and `seed` are inputs. No hidden clock, no hidden randomness.
- Doubts: decide, write it in `DECISIONS.md` (choice, reason, rejected alternative), continue.
- Ask the owner only if something is irreversible, costs money, or needs their account.
- Talk to the owner in short lines, one idea per line. No code in the chat.
- `PROGRESS.md` stays under 60 lines.
