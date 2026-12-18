# Voice fix plan v1.6.1, from Kip's v1.6 preview test on 1f24a79 (2026-12-18)

This is a plan only. Nothing is built yet. Each item is its own commit with its own checks, on preview only.

## 1. All T7: "It's already saved" after a stray "Save" (eeeb6178-mxt2gy9y, e9243359-mxt2k9ay)

**What the log shows**

Both trials follow the same pattern:

1. "Yes." saves the Decline.
2. The app's "Decision recorded..." line starts.
3. A second short turn, "Save", comes 1.2 to 1.4 s after the yes.
4. Barge-in stops the save line, because speech_started calls stopPlayback under the Dec 13 floor rule.
5. Ara answers the "Save" with "It's already saved, Kip...".

How much of the save line was lost differed between the two trials:

| Trial | Time left on the save line when "Save" started | What was lost |
|---|---|---|
| #2 | 5.2 s | Nearly the whole line ("talking over Ara dropped 5.2 s") |
| #1 | 0.3 s | Only the last words. Most of the line was heard. |

The commit 3 keep/drop worked as built. In #1, the reply it kept was decided as Ara's 3 ms later and dropped. So the new problem is the echo turn, not the follow-on drop.

**Fix A (recommended): a repeated yes is already answered.** This goes behind toggle `window.__echoYes`, under the one-change rule, with an A/B on All T7.

- **When it applies:** all of these hold.
  - The officer's turn is a plain yes or save word (readTurn says "yes", 3 words or fewer).
  - It comes within SAVE_ECHO_MS (8 s) of a save made by their words.
  - No form is open.
- **What the app does:**
  1. Logs it.
  2. Drops Ara's own unrequested reply to it, one time only. It uses the dropAuto pattern and never drops the app's own line (appLineAtRisk).
  3. If the echo's talk-over cut the save line before its question ended, the app says the cut part again, once. It uses missedPart, so these are the app's own existing words, not a new line. In None, the cut part is handed to Ara.
- **Checks:**
  - Replay #2 with the save line cut 5.2 s from its end: Ara's reply is cancelled, and the cut part is said again.
  - Replay #1 with the line cut 0.3 s from its end: Ara's reply is cancelled, and nothing is replayed after the question.
  - A real new request right after a save ("Yes. Now log a call") is not treated as an echo.

**Option B (Carverhill's call, Dec 13 floor rule).** A yes echo in the first 1.5 s after a save doesn't stop the save line. I'd hold B unless A loses the A/B.

## 2. All T7 #3: "Yes. Accept the assignment." saved the Decline (f576f2a5-mxt2nzjx)

**2a. Cause.** echoesAsked took the turn as a plain echo:

- The read-back line contains "accept" (in "Accept this opportunity?") and "assignment".
- So every word of "accept the assignment" was in the line.
- But the turn names the other option of the open form's Decision list.

**2a. Fix (turns.js, `namesOtherValue(rest)`).** It runs first in yesChange, before the early exits.

- A yes that names a value from one of the open form's list fields counts as a change when:
  - the draft holds a different value in that field, and
  - the draft's own value isn't also said.
- Examples:
  - Accept over Decline is a change.
  - A different meeting type or stage is a change.
- It covers every form's lists, in one shared place.

**2a. Checks:**

- These are changes:
  - "Yes. Accept the assignment." over a Decline read-back
  - "Yes, by phone." over an In person interaction
- These stay yeses:
  - "Yes, decline it." over Decline
  - AB1
  - Kip's v1.6 phrases

**2b. Cause.** At 14:20:12, "Can you please undo the last action on Daniel Reyes's assignment..." was read as a side question, so no undo ran. At 14:20:20, a bare "Undo." 2 minutes after the save took the ask-first path. Ara skipped the question she was given ("Undoing. I'll wait..."), the nudge didn't land, and nothing was undone.

**2b. Fix (voice.js cmdOf).**

- The undo command also takes polite leads ("can you / could you / please undo...") and "undo the last action / save / decision".
- Within the 5-minute undo limit, an undo that names the last save's contact counts as confirmed. The app undoes it at once and names what it undid.
- A bare "Undo." after 60 s still goes ask-first.

This changes the Dec 16 undo timing rule (direct within 60 s, then ask first), so **it is Carverhill's call**. Recommended: yes.

**2b. Check:** the 14:20:12 turn undoes the Decline and names it. A bare "Undo." after 2 minutes still asks.

## 3. None T9 #2: ", and yes, please" missed separateAsk (752694b5-mxt21ony, 14:00:44)

**Cause.** "Yes, save the note, and yes, please add Mei Ito as a new contact." did not split. SEP_SPLIT only allows ", and please/then/also", so the whole turn was one segment. "add" made it a change, the read-back closed, and save_form was guarded.

**Fix (turns.js SEP_SPLIT).** Allow an optional "yes" or "okay" after "and": `, (and )?(yes|okay)?,? (please|then|also)`. Also allow ", and yes, <verb>".

**Checks:**

- The exact turn saves the note and hands "add Mei Ito as a new contact" to Ara.
- The v1.6 checks still pass.

## 4. None T9 #3: Ken's history said twice (a88b1e31-mxt26td1, 14:04:28-42), low

**What happened**

1. The officer asked a side question over the read-back.
2. Ara asked her own question back: "Did you mean Ken Ito?"
3. The officer's "Yes." answered Ara, but the app also took it as the cue to say the cut read-back again. That replay was handed to Ara.
4. Ara gave Ken's history and skipped the handed replay, so the app nudged her.
5. 10 s later the no-reply retry ("asked again") sent the guidance again. Ara repeated the whole history and then the replay.

**Fix 4a.** When the no-reply retry follows a handed line, it asks only for that line: "say only this; don't repeat what you already said".

**4b (deferred).** A yes that answers Ara's own question should not count as the replay cue. This sits in the side-question replay area, and Carverhill's open card on dropping sideReplay covers it, so I'd wait for that answer.

**Check:** replay the sequence. The retry guide carries the line alone.

## Order

| Commit | Contents | Behind a toggle? |
|---|---|---|
| 1 | Items 3 + 2a: reading of turns, isolated bug fixes in turns.js | No |
| 2 | Item 1A | Yes, `__echoYes` (behaviour change, one path first) |
| 3 | Item 4a | No |
| 4 | Item 2b | Only if Carverhill says yes |

[kip-test] goes on the last commit. Each commit gets /simplify, /code-review, line and flag counts, and affected checks. No paid runs unless asked.
