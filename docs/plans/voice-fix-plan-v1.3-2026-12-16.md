# Voice fix plan v1.3 (Dec 16 2026), from Kip's round 3

Source: Kip's round 3 findings (Dec 16, 5:49 PM ET) and the app's own call logs on device 89a3951e:
- session mxqncxu0, 21:33 to 22:05 UTC (T flows);
- sessions mxqouub2 and mxqoydio, 22:14 to 22:18 (V1, V2);
- session mxqozu4o, 22:18 to 22:44 (O1 to O4);
- session mxqpwbsr, 22:44 to 22:46 (T9 rerun).

Builds tested: 193fae7, then 39e9e80.
Rule check: items that touch an earlier Carverhill decision are marked **Carverhill's**. Kip and I can agree on everything else.

## What the logs show that changes the picture

- **Kip's harness reads Ara's words from the voice service, not from what the phone played.**
  - Several "heard" lines were dropped by the app before any sound. The log rows say "Ara's words with the refused call are dropped, not heard" and "Collision ... her sound is dropped".
  - Examples: "Updating the planned ask." (N5, 22:45:12), "Saving it." after an early yes (item 6), and "Talk soon!" (item 4, 22:04:56).
  - Proposal for Kip: count a line as heard only if the app log has no "dropped" or "not heard" row for it.
  - Also on my side (step 9 below): cancel Ara's reply at the service as soon as its words are dropped, so fewer of them are even generated.
- **The mic level in Kip's runs is 0.000 on every Audio row.** The phone's own speech detection never sees him talk, so the dead-line check that needs "officer talking" never fires (N2).
- **The page stops running for minutes at a time.**
  - Rows from 21:42:09 reached the log after the 21:48 rows.
  - The T9 run before 21:33 left almost nothing in the log.
  - The tab seems frozen or throttled (most likely hidden or in the background).
  - That fits Ara being "silent" for 2 to 9 minutes, and missing logs for T3 and T6b.

## Plan (cause, then fix, then how it is checked)

### 1. "So" and "Question" are taken as a yes (new, seen 21:52:28, 22:04:08, 22:32:23)
- **Cause:** shortYes takes any reply of 4 words or fewer as a yes.
- **Fix:**
  - A one-word reply is a yes only if it is a yes word (hfYes).
  - Filler openers (so, well, and, also, question, okay so) are partial, not an answer.
- **Check:** "So", "Question" and "Well" are not yes. "Yes", "Sure" and "Do it" still are.

### 2. Dead line not noticed for minutes (N2, also T6b in item 1)
- **What the logs show:**
  - 21:42:11 to 21:48:06: nothing came from the service for 356 s before the stall check fired.
  - 21:55:53 to 21:59:15: the same thing for 200 s.
  - T6b's "He countered..." went into a dead line. The interpreter never got the words.
- **Fix:**
  - (a) A watchdog that doesn't need the mic level. If the line is up, the app is waiting on anything (waitingOn), and nothing has come from the service for 20 s, the app runs a line test, then reconnects. This is the same reconnect path as today.
  - (b) A log row "Page didn't run for N s" when the 1-second tick comes more than 10 s late. On that tick the app runs a line test at once.
- **Check:**
  - Fake service goes quiet while a form is open: reconnect within 25 s.
  - Frozen tick: the log row appears and a line test runs.

### 3. False "(no sound)" on the opening line (still in all 3 calls)
- **Cause:** the check reads the audio count when the words end. On a line warmed on touch, the sound is counted in a reply record that has already been cleared by then. My 4:47 PM guess didn't fix it.
- **Fix:** the Audio row's count is kept for the last reply (one source). The no-sound judge reads it when it decides, 4 s later, not when the words end.
- **Check:** opening line with its sound queued before its words: no "(no sound)" row.

### 4. A tool call inside the service's dropped idle check-in still ran (item 14)
- **What happened at 21:42:09:**
  - The service's own idle timer fired.
  - Its check-in reply was dropped, but its show_ask_result_draft call still opened the form.
  - The app then put the bare "Type: In person, Phone call...?" question, with no word from the officer.
- **Fix:**
  - Tool calls in a reply the app dropped are refused and nothing is done.
  - The type question reads "What type was it: in person, phone call, video call, event, or email?". Ara asks it, so this is not a new app line.
- **Check:** an idle check-in carrying a tool call: no form opens and nothing is said.

### 5. Doubled questions (item 5, T6b next-step question)
- **Cause, re-ask:**
  - The 13 s re-ask works as Carverhill decided at 3:14 PM. Kip's answers came 14 to 18 s after each question, so the re-ask fired before them.
  - But on "X is on the form. Next field: ... Fill it in, or move on?", Ara repeated the whole line.
- **Cause, C4 list:**
  - Ara asked "which C4" herself (22:22:19) without calling optional_fields.
  - The re-ask then made her call it, and the app asked the list again.
- **Fix:**
  - (a) The re-ask passes only the question sentence ("Next field: the potential amount. Fill it in, or move on?") as exact words, never the "is on the form" part.
  - (b) If Ara's own last line (under 30 s ago) already named 3 or more of the options, optional_fields returns "wait for the answer" with nothing to say.
- **Check:** re-ask words are the question only, and the C4 list is asked once.
- **Note for Kip:** the doubling from the 13 s timer itself stays, by Carverhill's 3:14 PM decision. Answers within 12 s avoid it.

### 6. "Nothing right now. Thanks." goes to the end-the-call question (item 4, 22:04:56)
- **Cause:** endMeant only takes a closing reply after "anything else / what next". Here Ara had asked "What do you need on her?".
- **Fix:** "nothing (else) (right now | for now)" or "that's all (for now)", followed by thanks, ends the call after any question that isn't yes or no.
- **What isn't changed:**
  - A bare "No." keeps the end-the-call question (Carverhill, Nov 13).
  - After the goodbye, "Oh, and-" still cancels the hang-up. Kip did go on, so Ara's later goodbye is right.
- **Check:** these three end with one goodbye: "Nothing right now. Thanks.", "Nothing for now, thanks.", "That's all for now, thanks."

### 7. Decline read-back title (N4)
- **Fix:** the title follows the decision ("Decline this opportunity for Daniel Reyes: reason, ..."), and the "? for" goes.
- **Check:** read-back text for Accept and for Decline.

### 8. "Mei Ito" heard as "Mae Ito" (item 16)
- **Cause:** the service's transcript spells it Mae. The key terms don't change its spelling.
- **Fix:** before anything reads the officer's words, a known person's name with the same last name and a first name that sounds the same is set to the known spelling (Mae, May → Mei when Mei Ito is on the record). This uses one table built from contacts and participants.
- **Check:** "Add Mae Ito as a participant" reads as Mei Ito.

### 9. Ara's dropped words still generated (harness sees them)
- **Fix:** when the app drops Ara's words (refused call, collision, unfinished words), it also cancels that reply at the service if it is still running.
- **Check:** fake service, a refused call: response.cancel is sent.

### 10. Item 1, "Yes, but the ask was actually made today, December 16th"
- **What the logs show:** this run's log rows didn't reach the activity log (see N2), so I can't see what happened.
- **Fix:** none until I see it. I'll add a check that this reply to a read-back is read as a change, re-read the form, and never get "I didn't catch a yes or no". If the check fails, I'll fix the cause in the same build.

### Not app faults, or need Kip's data
- **N6:** the transcript at 22:28:55 has no "accepted" ("Subject, ask meeting was end pledge paperwork..."). The service's speech-to-text dropped it, so Ara's question was right.
- **N3:** no "Voice service error" row reached the log in these sessions. Kip, please paste the error event text from your harness for T3 and T6b. Every error the app sees is already logged. The frozen page (N2) probably lost these too.
- **N5, "Moving it to the opportunity."** with the same draft: I'll check the note's target in the build and add a check.

## Carverhill's (earlier decisions)

- **A. N1:** the extra amount question after the yes. This is his Oct 24 hands-free rule ("a second yes on the amount" for gifts and pledges). Recommend: keep the second yes only when the amount was not said by the officer in this form. When they said it themselves and the read-back has it, one yes saves.
- **B. Item 6:** a yes said over the read-back. His item 4 choice (A, 12:23 PM) was that the app replays only the part that was cut, then asks again. It did that. But a yes 4 s into a 16 s read-back replays almost the whole thing.
  - Options: keep as is; or save on a clear yes when the cut part has only what the officer said themselves in this form; or always save on a clear yes.
  - Recommend: keep as is. The officer hasn't heard what is being saved.

## Build order

1, 2, 3, 4, then 5, 6, 7, 8, 9, then the 10 check. [kip-test] goes on the last build. A and B are built only after Carverhill decides.
