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

## Zeus reads the text (step 3, 22 December 2026)
- **D24 Words and rules, no statistics.** A dictionary (EN + FR), rules for "not", "almost", "my friend", and a search that gives each time to the right activity. Every answer can be explained and repeated. Rejected: a trained model (too heavy, impossible to explain, needs data I must not collect).
- **D25 A bad habit needs proof. A word is not a proof.** First version: the word counted unless something contradicted it. It passed SimLab (0 false in 200,000 texts) but failed on sentences written by hand ("hammered a nail", "answered customers on Instagram"). Two repairs were not enough, so the rule was rewritten: it needs a verb of mine ("drank", "spent 1 h on") or the word alone as an item of my day. Anything else is a one-tap question. Cost: a few more questions.
- **D26 Zeus learns, but not everything.** A new word is learned at once. A well-known word needs the same correction twice. A well-known harmless word, or the name of one of my projects or concepts, can never become a bad habit. Why: in SimLab, one mistaken tap had taught Zeus that "guitar" meant scrolling (43 false bad habits for one person). If I really want such a word, I add it as my own habit.
- **D27 The exams of the parser.** Each was written after freezing the code, scored once, then its bugs were fixed. So today's 100% on these files only proves that nothing got worse.
  - Ordinary days (commit 9c1fd92): 81 of 90 completely right, 0.937 line by line, 0 false bad habit.
  - Tricky words, second exam (commit 5ca0e44): 4 false of 60. Real habits: 26 seen, 11 asked, 3 missed of 40.
  - Tricky words, third exam (commit a8f6606): 2 false of 45. Real habits: 18 seen, 2 asked, 2 missed of 22.
- **D28 Limit of the SimLab reading score.** The same author wrote the generator and the parser. Protections: no shared words (tested), 500 hand-written sentences in other styles, 585 traps, and the exams above. Expect real life to be closer to the exams than to SimLab.
- **D29 Virtual people correct 80% of wrong lines** when exactly one line is wrong. An assumption: in the app it is one tap.
- **D30 A bedtime told together with the next wake-up** ("bed at 23:00, up at 7:00") belongs to the night before.
- **D31 YouTube, "on my phone" for a call, and other double meanings** are asked, not guessed.
- **D32 Other school subjects** (English, history...) count as study time, without one of the four subjects.
- **D33 SimLab bug fixed:** a business born during the year was never typed into the app.

- **D34 A bad habit is always shown before it counts.** Reading will never be perfect on tricky sentences. So "Here is what I understood" must put the bad habits first, each with a one-tap "not me", before the grade. To build in step 5, to test in step 6.
- **D35 New locked seeds (version 2).** The first locked run showed one number (1 false bad habit outside the traps). The parser was then improved with training texts only, but a real exam needs unseen seeds. The old ones are thrown away.
- **D36 No sentence of the private specification in the repository.** `scripts/private-check.ts` compares 9 words in a row with every public file, even across lines, on the owner's Mac, before each commit. On 22 December 2026 the owner asked to erase older copies: the whole history was rewritten once, with the same content, dates and messages. Two sentences used as tests were replaced and removed from commits that were not online yet. The owner's own example is still tested, read from the local file.
- **D37 fast-check 5 answers with a promise.** Five property tests did not wait for it. Fixed, and a test now checks that all of them wait.

## The four agents and Zeus (step 4, December 2026)
- **D38 The judge was written before any result.** `simlab/judge.ts` fixes what counts in a life (exams 40%, body 25%, money 20%, mood 15%) and one unit per area: the usual difference between two people without an app, measured once on training lives. Rejected: choosing the weights after seeing who wins.
- **D39 Fair rivals.** "Equal time" and "nearest deadline" receive the same total time and the same hours as Zeus's plan, and my own bedtime. They only choose differently. "No app" is the same life without advice. All four meet the same luck.
- **D40 The grade.** Credit = minutes done / minutes planned, never above 1. Another subject or sport than planned gives only a small bonus. "I studied" without a subject fills the planned lines. Planned rest I do not mention is ignored. A sick day, a day of distress or a day without a plan has no grade.
- **D41 The planner searches, it does not guess.** Left to right through the day, keeping the best partial days, then small improvements. Checked against every possible day on 120 small cases (at least 97%, spec). The first version (greedy) missed the bar 17 times out of 120: rewritten, the bar did not move.
- **D42 The word of the evening is kept.** Tomorrow's plan is made when I tell my day. In the morning it changes only if something it rests on changed (an exam, homework, a night, pain, a class). Reason: "tomorrow, 14:00: maths" must still be true at breakfast. Rejected: a new plan every morning (the critic counted 107 broken promises in 90 days).
- **D43 The eve of an exam belongs to that exam.** Other subjects get 30 minutes at most. Hard limits added after the critic: 7 things a day, 2 hours of work without a pause, 30 minutes over my usual capacity.
- **D44 Lengths I do not say are guessed** from the plan or my usual, and marked. A guess never teaches Zeus what my usual is. Reason: guesses fed the average and sessions shrank week after week.
- **D45 Questions are ranked by what they change.** At most 3 in the evening: the ones whose answer would move the grade most.
- **D46 The critic** (`simlab/absurd.ts`): 56 written rules, checked morning and evening on every virtual life. It may not import the agents (tested). First run: 249 faults in 90 days. Each was fixed in the app, except two errors of the critic itself, written here: "7 days of hard training" now counts training done, not planned; the evening report is read after my quick answers, as on the screen.
- **D47 Nothing is lost in silence.** The log hides a value outside its limits (D18). A task worth more than 100 made a whole day's plan disappear. The limit was raised, and SimLab now stops as soon as the app writes something the log would refuse.
- **D48 Assumptions of SimLab added in step 4:** advised topics are followed 75% of the time; the hours another AI gives for a concept are wrong by a factor of about 1.4; habits are tapped in the quick log 65% of evenings, and optimists leave some out; health 65%; a quick question gets its tap 85% of the time.
- **D49 "How many times?" instead of "did it happen?":** the evening question about a bad habit offers numbers (0, 1, 2, 3 or more), because the grade counts each time. Rejected: yes or no, which hid half of the slips.
- **D50 Width of the exam range:** multiplied by 0.78, measured on training lives only, so that the range holds the real grade about 8 times out of 10. Rejected: a wider range, always right and useless.
- **D51 A changed plan says why:** the morning plan keeps the evening's promise unless something named happened (body, appointment, exam, homework, business). The reason is written with the plan.
- **D52 What I can do in a day:** a first guess, corrected by my own days, never above 1.6 times my good days. Rejected: a fixed number of hours.
- **D53 "Near" the right subject:** less than a quarter of a point (out of 20) lost by the choice. Both numbers are shown, the strict one decides the target.
- **D54 Harm:** a person is "harmed" below -0.1 h of sleep or -0.1 of mood (out of 5) against the same life without the app. Smaller gaps are the noise of a few lives.
- **D55 Virtual people follow the advised sport and session** 75% of the time once they follow the advice to train, like the advised topic (D48). Before, they trained a sport picked by chance, so no training plan could be better than another. An assumption.
- **D56 Hercules must beat dice:** a random plan with the same total time, same people, same luck. The first version lost. Causes: too little work for the heart, sessions cut too short. Now it aims at the middle of the WHO range (225 minutes), with sessions close to my usual length.
- **D57 "After 20 logs in a subject"** (work time) means 20 times I told study in that subject. Rejected: 20 finished homeworks, which few people reach in a year.
- **D58 A shorter list for who does not follow it:** 3 things a day when nothing is done, 7 when all is done. Measured on training lives: gain 0.27 to 0.29. The minutes already followed what I do (D52).
- **D59 The month's verdict** may say "change nothing" only with an average of 10 or more that does not fall. With low grades it names the one habit that costs the most.
- **D60 The last night I told counts:** in the evening, the coming night is not known yet. Zeus used to stop there, so his orders after short nights never came. Found by listing the orders that never appear in twelve whole lives (12 x 240 days).
- **D61 An order weighs more than any proposal** in the planner, so a short list (D58) never pushes out the free time that Zeus ordered.
- **D62 Tired muscles are not an injury:** "courbatures" gives no order. A place that hurts forbids its muscles for 7 days and names a doctor. The injured virtual people now say it, 40% of the days. An assumption.
- **D63 No business that pays:** one new idea a day at most, next to "change one thing, or stop".
- **D64 A rule of the critic corrected (53, late work after a short night):** it now reads the night I told, not the hidden one. It judged Zeus on a night nobody had told him about. The corrected rule caught at once a gym session at 22:00 after 5.5 h of sleep: the order now covers sport too.
- **D65 A lower ceiling for the day:** 1.45 times what I usually manage (was 1.6), and 180 minutes while fewer than 5 days are told (was 540). The usual is read on the last 28 told days within 90 days, so people who write rarely are covered too. Rejected: keeping 1.6, the critic found days at twice the usual.
- **D66 A gentle restart after being ill:** 1 easy day per ill day told, 3 at most, and up to 4 days when nothing was told since (probably still ill). Work about 2 h, easy sport 30 min. Found on validation lives: 2 days asked twice what the person had managed lately, just after a fever. Rejected: teaching the critic to ignore ill days, which would have made the fault disappear without helping anybody. New critic rule 58 watches it.
- **D67 The "true best subject" is calculated exactly.** Definition unchanged: the subject where one more hour tonight adds the most points to the coming exams. The old calculation took the best 20 minutes three times in a row, and counted one hour on one topic as three separate sessions. Now every split of the hour is tried, and the time on one topic is one session. Old and new agree on 96% of the choices. Zeus did not gain from it: 59.1% before, 60.0% after, same choices. When two subjects are equal, the order is neutral. Rejected: keeping a judge known to be a little wrong.
- **D68 The memory of the app comes from public flash-card research.** The curve of the specification is the one of FSRS, so its rule for the stability is used too: it grows more when I had almost forgotten, less when the memory is already old. A first draft of the new engine (never saved; its memory rule was measured once inside the old engine, 62.2%, a score that does not count) had copied parts of the virtual human: how it picks a topic, how its card score is made, its curve from knowledge to grade, and memory strengths fitted on its hidden memory. That breaks D17: it would score well in the simulation and prove nothing about a real person. All of it was removed and rewritten from the app's own reasoning. Rejected: keeping it because the score is better.
- **D69 Many possible versions of me.** What I know cannot be seen, and about a quarter of my study time is never told. So Job lives the past again in 80 versions, each with its own doubts (length, topic, forgotten work, speed). My grades and card scores decide which versions stay. The best subject is the best one on average over the versions. Its settings were first fitted on grades and card scores only: it foresaw them better but chose no better (59%). So they are tuned on the choice itself, on training seeds 20-23, and checked on 24-26 (as before, D17 forbids copying formulas, not tuning numbers on training lives). Rejected: one single estimate, that hides its doubts.
- **D70 Topics of an exam not seen in class yet count in its weight.** Before, they were forgotten, so one hour seemed to bring more to a distant exam than it really does. This was a bug, and the cause of 13% of the wrong choices. The memory engine had no tests of its own: it has some now.
- **D71 Which quick question helps to choose the subject.** Measured on training lives, with people who forget, make mistakes and boast (their answers were fixed before any measure). "Could you solve an exercise on this now?": nothing, even 3 times a day, both for the perfect agent and for Zeus (65.3% without, 65.4% with 1 a day, 65.1% with 3). "On which topic?": nothing (63.9%). "Did you study anything else today?": about +1 point. So only the last one is written. Reason: Job already knows my level quite well; what it misses is the work I forget to tell. It stays inside the 3 questions a day and must earn its place like the others.
- **D72 A surprising card score changes how fast I forget.** A test found that with 40% of right cards, Job still expected 97% after 20 days. Now a score clearly different from what a version expected makes it forget faster (or slower); a small difference is only luck. With 40%, three times, it expects about 84%. Tried and rejected: moving the memory of every chapter to the score, and restarting missed cards from zero as in the public rule. Both made the choice of the subject much worse (66% to 53-55%), because one score speaks of the whole deck, not of each chapter.
- **D73 One impossible hour never blocks a day.** On a training life, "studied chem like 3:30 for an hour chem homework noon-12:30pm" was read as one session of 33 hours, and the app refused to save the whole day. Three corrections: the ":" of 3:30 was read as a comma; the same subject said twice, with a time each, is two sessions; an hour that is still impossible is brought back to a possible one. Reading score on training lives: same or slightly better, 0 false bad habits. Rejected: only the safety net, it would hide the wrong reading.

- **D74 The hours just before an exam.** Predictions were 0.4 point too low: I work more in the last days, and Job did not know it. It now learns how much more from my own past exams. Error 1.25 points (middle) on training lives, 79-80% of grades inside the range. Rejected: raising every prediction by 0.4.
- **D75 One more hour tonight.** With my level, my memory and the weight of the chapters perfectly known, Zeus still stopped at 77%: what was wrong was how much one more hour adds to memory. The public rule has a small effect of working again the same day; it is now included. Its numbers were tuned on training lives. What remains is the difference between the public rule and the hidden memory of the virtual people. It stays on purpose (D17): nobody knows the exact rule of my own brain either.
- **D76 New groups of luck.** The old validation group helped to find the fever mistake, so a new one replaces it (version 2). Two new locked groups, `locked` (version 3) and `locked-b` (version 4): a target counts only when both reach it.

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
