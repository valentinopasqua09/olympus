# Decisions
Format: choice / reason / rejected alternative.

**D01 Requirements file is reworded.** `REQUIREMENTS.md` uses the same IDs but neutral wording, because the repository is public and the specification is private. Rejected: copying the annex word for word.

**D02 Neutral git identity.** Commits use a local "Olympus" identity. Reason: the Mac's normal git email would be public. Rejected: the global identity.

**D03 Commit guard.** A hook refuses private files even if force-added, and CI repeats the check. Rejected: relying on .gitignore alone.

**D04 No email account for sync.** A device joins with a short space code + the passphrase. The server stores a hash of a derived token. Reason: no personal data on the server. Rejected: email login.

**D05 PBKDF2-SHA-256, 600,000 iterations.** Built into every browser. Rejected: Argon2id, which needs extra WebAssembly code and a looser security policy.

**D06 Tables closed, functions open.** Row Level Security with no policy; the app only calls checked functions. The number of spaces is capped, so strangers cannot fill the database. Rejected: per-table policies.

**D07 Notifications are unreadable by the server.** The service worker decrypts them on the device. Rejected: Declarative Web Push, which needs readable text on the server.

**D08 Push signing key is created by the backend itself** and never leaves it. Rejected: a key generated on the Mac and copied by hand.

**D09 Same web origin as another app.** GitHub Pages gives one origin per account, so browser storage is shared. All storage names start with `olympus-`, the service worker is limited to its own folder, and Olympus never clears storage it did not create. Rejected: a second GitHub account.

**D10 iPhone simulator runs on GitHub's macOS runner.** Full Xcode is not installed on the Mac. Rejected: a very large local install.

**D11 The push sender has no library** and accepts both of Supabase's server key formats, because the old one is retired in early 2027. Rejected: supabase-js in the function.

**D12 Real-server tests are separate** (`npm run test:real`), create one temporary space and delete it. Browser tests never reach the real server. Reason: spaces are capped at 5.

**D13 Notifications have their own key, stored as raw bytes.** A real iPhone showed the fallback text while locked. WebKit wraps every stored CryptoKey with a Keychain master key that sets no accessibility, and Apple's default is "only when unlocked". So the notification key is separate (it cannot open synced data), kept in its own record, with a second copy in Cache Storage. Cost: code running on this web origin could read notification texts. Rejected: readable text on the server; always showing a vague text. CONFIRMED on a real locked iPhone (22 December 2026): both copies were readable, and the record with the CryptoKey came back empty, without any error. Source: https://github.com/WebKit/WebKit/blob/main/Source/WebCore/crypto/cocoa/SerializedCryptoKeyWrapCocoa.mm

**D14 One clock per edit: hybrid logical clock.** Time + counter + device, sorted as text. A device clock set in the past can never hide a new edit. Rejected: plain timestamps (lose edits), vector clocks (heavier, still need a winner).

**D15 Old events are upgraded when read, never rewritten.** Events from a newer app version are kept and synced but not shown. Rejected: rewriting storage at each update.

**D16 One generic event shape:** kind, key, changed fields. Deleting is a field. Reason: one merge rule to prove instead of one per screen. Rejected: a special event for every action.

## Data model and SimLab (22 December 2026)
- **D17 Two different minds.** The virtual human forgets with a sum of power-law traces. The app's agents must use another model. Rejected: one shared formula (it would prove nothing).
- **D18 One schema, two uses.** `src/core/model/kinds.ts` gives both the types and the runtime check. A broken field falls back to a safe value; a thing without its essential part is hidden and reported, never deleted.
- **D19 Fair luck.** Every random draw depends only on seed + label. Two lives with the same seed meet the same exams, parties and ideas, so rivals can be compared.
- **D20 Trust.** First version: nobody listened to any app after a few weeks, even with 90 minutes a day. That made every app useless by construction. Now trust follows how possible, short and right the plan was. Strength comes from a meta-analysis (d = 0.65). Decided before any agent exists, so it can't favour ours.
- **D21 Test replaced, not weakened.** "More study before a test, better grade" compared tests between them, but people study more when they are behind. Replaced by an intervention: same life, with and without 1 hour of physics a day. The new test asks for more (90% instead of 60%).
- **D22 Generator words are private.** `simlab/speech/phrases.ts` must never be read to write the parser's vocabulary. A test blocks the import; the rest is discipline.
- **D23 Weights in `simlab/life.ts`** are assumptions, tuned only so that lives look believable.

## Platform facts checked (22 December 2026)
- iPhone push: Home Screen app + permission after a tap. https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
- Actions is free on public repositories with standard runners. https://docs.github.com/en/actions/reference/usage-limits-billing-and-administration
- Scheduled jobs stop after 60 days without activity. https://docs.github.com/en/actions/using-workflows/disabling-and-enabling-a-workflow
- Pages is available for public repositories on the free plan. https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages
- Supabase Free: 2 active projects, paused after 1 week of inactivity. https://supabase.com/pricing
- Supabase can call a function every minute. https://supabase.com/docs/guides/functions/schedule-functions
- A locked iPhone returns "empty" for a record that holds a CryptoKey: "no key" never means "no account".
- Free Apple signing: a native app stops working after 7 days (developer forum reports, https://developer.apple.com/forums/thread/746470).
- The night job uses the real server every night, so the Supabase project should not pause. To confirm after 29 December 2026.
- Supabase Free includes 500,000 function calls a month; we need about 43,200. https://supabase.com/docs/guides/platform/manage-your-usage/edge-function-invocations
