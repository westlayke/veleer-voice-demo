# Voice fix plan v1.6.2 (2026-12-18): Carverhill's 11:29 AM and 11:38 AM calls

Plan only, nothing built. Sources: D1 sessions e4b5214d-mxt7dvde (live 3e3e01b, scripted all, thinking careful) and e4b5214d-mxt7prxz (scripted none). Base for the build: preview 13b022e. Every fix goes in a shared module.

## Commit 1: ending the call (Kip item 1). Agree, and one more cause
What happened (mxt7dvde):
- 16:36:19 "Actually, let's actually stop for today. Thank you for your help." END_WORDS missed it, because "stop for today" and "let's actually stop" aren't in the list. The stop_conversation guard refused, and Ara was handed END_Q.
- 16:36:25 "Hello?" endAnswer took it as "other words" and cleared G.endAsked.
- 16:36:25 Ara repeated END_Q herself. Nothing re-armed G.endAsked.
- 16:36:29 "Yes." stop_conversation was refused again. The call only ended on the second "Yes." (16:36:35).

Fix:
- **voice.js END_WORDS:** add "stop for (today|the day)", and allow up to 2 fillers in "let's (just|actually|go ahead and) stop".
- **voiceline.js endAnswer:** a check-in ("Hello?", "Are you there?", "Still there?") is not an answer. G.endAsked stays open.
- **New, my addition:** when Ara's own transcript repeats END_Q (lineStart match), G.endAsked is re-armed (at, n). A plain yes then ends the call through the existing endAnswer path.
- **Kept:** "No." and other words still carry the call on (Nov 13 rule).

This is a guard bug fix, so there is no toggle. It narrows the Nov 13 guard only in the yes direction. I'd log it with Kip's agreement unless Kip thinks it is Carverhill's call.

Checks: the 16:36 sequence replayed. Also "let's actually stop for today" ends via END_WORDS; "Hello?" keeps endAsked; "No, keep going" carries on.

## Commit 2: "next step" read as a date (Kip item 2). Agree
- **Cause:** 16:34:47 "Okay, let's take the next step then." went to show_ask_plan_draft, then aratools.js:571 "The officer has just said the planned ask date", so the date was never asked. validate.js:79 DATE_WORDS has bare this/next/last/coming/early/late/mid. It also has "may", "first" to "fifth", "sat", "sun", "mar".
- **Fix (validate.js, shared by every date field):**
  - this/next/last/coming/early/late/mid count only before a time word (weekday, month, week, weekend, month, year, quarter).
  - "may" counts only with a day number or ordinal next to it.
  - The ordinals count only as "the first", "on the first" or "first of".
- **Checks:**
  - Should not be dates: "next step", "this one", "first", "may I", "last time".
  - Should be dates: "next Friday", "this week", "early January", "May 5", "the first".
  - Plus check 12-evidence (634 cases) stays green.

## Commit 3: capacity said as a bare letter (Kip item 3). Agree
- **Cause:** aratools.js:185 get_contact_details sends capacity_rating: "C". Every other rating reply already uses capSaid() ("C, $25,000 to $100,000"). Ara said "He's rated C". The officer then asked twice for the range, through two slow FAQ calls.
- **Fix:** capSaid() at :185. I'll grep every other place a rating reaches Ara (lists, opportunity details, Right now) and use capSaid there too.
- No toggle: this is a data fix, not a prompt change.

## Commit 4: "How much is the amount?" played twice (Kip item 4). Agree it's a bug; the cause is different
- **There was no app scripted line.** There are no "Scripted line played" rows. Both copies (16:35:02.5 and 16:35:04.8) were Ara's own replies.
- They came after two identical show_ask_plan_draft calls (55.7 s and 59.9 s, the same plannedDate) and the officer's question at 01.97.
- overDecide (voice.js:522) decides whether a reply that came over a collision is "the app's own line". It compares the reply with G.lastLine.line, which is the open question. Both repeats matched it, so both were played as the app's line.
- **Fix (voice.js overDecide):**
  - A reply that matches only G.lastLine.line (not G.lastForcedText or G.pendingForce) is played only if those same words haven't been heard in the last 8 s. Otherwise it's dropped as a doubled line.
  - A real forced line is unaffected.
- **Optional, not proposed now:** an identical repeat draft call (same args within 10 s) gets a reply saying "no change; don't ask again".
- No toggle: it's a floor bug. Its checks replay the two-reply sequence and the normal over-then-app-line case.

## Item 5: slow replies on careful. Agree: watch only
- 16:31:50-16:34:11:
  - The scripted line took 3.0 s to be added and 4.7 s for the response.
  - Two state updates got no receipt ("not confirmed after the resend").
  - The app's test request took 1.0-1.7 s (normally 40-130 ms).
  - The first get_process_faq (16:33:39) got no reply at all, even after the retry at 16:33:52.
- That points to the network or service at that spot, not reasoning effort alone. The phone's fillers ("Ara's taking a moment", "Still waiting on Ara") worked as designed.
- No change. If Carverhill wants, a careful vs quick A/B on one flow later (xAI's guidance: set the effort explicitly and record it with each result, which the Settings row already does).

## Item 6 (minor). Agree on all three; 6c has a different cause
**6a. show_list note read out verbatim (16:31:20).**
- aratools.js:239 note: `"ready" only applies to Qualification...` Ara said "the ready flag only applies coming out of Qualification".
- The FAQ fallback (aratools.js:123-124) has the same problem: on mxt7prxz 16:43:32 Ara said "It isn't covered in this proof of concept and offer to pass it to the project team."
- **Fix:** rewrite both as plain spoken guidance, e.g. "Say these are all N in Cultivation; to move one on, its next step is a planned ask" and "Say it isn't covered here, then ask whether to pass the question to the project team."
- This is tool-reply wording, so it goes behind window.__toolSay="on". Target flow: the Cultivation-ready list and an off-FAQ question.

**6b. get_my_tasks ignored "the first three" (mxt7prxz 16:38:44).**
- The tool has no count, and with more than 8 tasks its say asks "oldest five, one person, or this week?".
- **Fix (aratools.js get_my_tasks, app-side):** if the officer's last words name a number ("first/oldest/next three", "top 5"), the say reads that many, oldest first, and skips the menu. No tool-schema change.
- It changes Ara's guidance, so it goes behind window.__taskCount="on". Target flow: "tell me the first three tasks".

**6c. False "Ara talked but didn't open the form" (mxt7prxz 16:42:11).** Real cause:
- PROMISE_RE (voice.js:1309) has no word boundaries, so "fifty-six still open." matched "i'?ll open".
- The fix is \b in front of let's / I'll / opening..., with a check that "still open", "will open", "fill out" don't count and "I'll open the form" does.
- Bug fix, no toggle. The same regex text is in live app/voice.js; it goes live with the next go-live only.

**Also seen, no change proposed:**
- mxt7dvde 16:34:32: "Great, Christmas lights are glowing." to "Yes. Let's do". An odd Ara line; I'll watch for it.
- mxt7prxz: the Jen Ryt and Boris Karloff tasks sit on Closed Won opportunities, so "record the gift" offered "create a new opportunity". This is demo data, not code. Carverhill's team question (auto-close the task when the step is done) is logged in the team questions.

## Order and checks
- Commits 1-4 are separate bug-fix commits. They don't share behaviour.
- 6a and 6b are each a separate toggle commit, off by default.
- 6c ships with commit 4 or on its own.
- Each publish: /simplify, /code-review, line/flag counts, affected checks only. [kip-test] on the last commit.
