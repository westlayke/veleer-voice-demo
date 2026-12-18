# Voice fix plan v1.6, revised after Kip's Round 1 review (2026-12-18)

Preview only. Three separate commits, each with its own checks. Nothing is built until Kip signs off.

## Commit 1: a yes with a save tail, then a separate request (None T9, both turns)

**Cause**
- 03:06:13 UTC: "Yes, save the note for Ken Ito. For Mei Ito, just add her as Ken's household member on his opportunity."
  - CHANGE_LEAD matched "add", so the whole turn read as a change.
  - save_form was refused, and "Saving the note." was dropped.
- 03:06:55 and 03:08:07 UTC: "Yes. Save the note, and please pass to the project team. I tried to add ... I expected ..."
  - HF_NO matched "wrong" / "fix" / "change" inside the quoted complaint, so hfYes was false.
  - The turn read as "other", which closed the read-back as a no.

**Fix: one shared helper in turns.js, `separateAsk(raw)`**
- It is the first branch of nextFormAsk(), before the namesField and other-form exits. readTurn calls it before HF_NO is judged.
- **Split.** Cut the turn at the first sentence boundary after the yes. That is ". ", "! ", "? ", or ", and (please|then|also)" followed by a verb.
- **Head.** It must be a plain yes:
  - YES_LEAD, then nothing or a save tail ("save it", "save the note", YES_TAIL_OK);
  - optionally "for <the open form's contact name>".
  - HF_NO and the change words are judged on the head only.
- **Tail.** It is a separate request only when all of these hold:
  - it does not start with a correction lead (actually / wait / no / but / sorry / change / make it / it should);
  - it names no field of the open form (namesField on the tail's first clause);
  - it does at least one of these:
    - names a team pass (pass to the project team / found a bug);
    - names a person who is not the open form's contact (contact names, participants, keyTerms);
    - names another form (FORM_WORDS, minus the open form's own).
- **Result.** It reads as "yes". The open form saves as it is. The tail goes to Ara through the existing next path in hfYesHeard (forceSay rest), with no new app-spoken line.

**Checks (38-v16-separate.js)**
- Read-backs over Note, Task, Contact and Interaction, each with:
  - both T9 turns, word for word;
  - "Yes, save it. Also log a call with Ruth Park.";
  - "Yes. Please pass to the project team: the date was wrong."
- Each of these must save the open form and hand the tail to Ara.
- These must stay a change or a no:
  - "Yes, and add a reason to the note."
  - "Yes. Change the due date to Friday."
  - "Yes. Actually, it's wrong."
  - "Yes, but the amount is 6000."
  - "Yes, save it for Mei Ito instead." (the contact is changed)
- Keep 28-v14, 29-v142, 35-v151 and 36-v152 green.

## Commit 2: "Yes, send the deck." over "Send the agenda"

**Cause.** echoesAsked and YES_TAIL_OK treat the rest as a plain yes, because no change word appears.

**Fix (turns.js, `replacesAsked(raw, rest)`)**
- It runs last in yesChange, after YES_TAIL_OK, separateAsk/nextFormAsk, echoesAsked and the number check.
- **Content words.** Leave out ECHO_SKIP plus thanks, thank, you, over, away, right, along, then, again, me, us, his, their, and "right away".
- **Anchor.** Take the rest's first content word that is also in the read-back line. That is usually the verb ("send", "log", "move").
- **Compare.** Take the next content word after the anchor in the rest, and the next content word after the anchor in the read-back line.
- **Change.** Only when all three hold:
  - the two words differ;
  - the rest's word is nowhere in the read-back line;
  - the rest's word is a noun-like word, meaning not a pronoun, not a confirmation word and not a time word.
- No anchor means no change, so the old reading stands.

**Checks (in the same new check file, as a second check)**
- Change: "Yes, send the deck." over "Send the agenda".
- Yes, each over its own read-back line:
  - "Yes, send it over."
  - "Yes, send that over to her."
  - "Yes, send the agenda, thanks."
  - "Yes, log that right away."
  - "Yes, log the call." over a Log interaction read-back
  - AB1 "Yes, move him to Cultivation."
- Re-run 36-v152.

## Commit 3: the app's save line was cut in All (All T7)

**Cause (trace c044c125-mxscva51, 02:20:16-17 UTC)**
- At 02:20:17.485, a collision ("Ara started a reply of her own while the app's line held the floor") and "Ara's reply dropped (the officer went on speaking)" happened in the same millisecond.
- That was before overDecide's "Not a collision after all". So the reply's fate was "over", not "app".
- dropReply sent response.cancel and set G.dropNext. Together these removed the reply that carried the app's "Decision recorded" line.
- After 8 s of silence, Ara said "It's already saved."

**Fix (turns.js dropReply, with a predicate in voice.js)**
1. **Replay first.** Replay the trace in a check, logging replyFate, G.overBuf and G.dropNext at each event, to confirm the exact order before any code change.
2. **Protect the app's line.** Add `appLineAtRisk()`, true in any of three states:
   - (a) replyFate() === "app";
   - (b) replyFate() === "over" with G.overBuf undecided while G.forced, G.pendingForce or an unheard save line is pending;
   - (c) appLinePending(): a handed line in None.
3. **When it holds, dropReply:**
   - skips both response.cancel and G.dropNext;
   - sets G.dropIfAra, so overDecide drops the reply if it turns out to be Ara's own words;
   - logs the fate.
4. **Every drop row** now shows the reply fate and dropNext, so the next trace answers this directly.

**stopPlayback on speech_started.** This stays as it is in this commit. Barge-in is the Dec 13 floor rule: the app's line holds the floor only while it plays, which is Carverhill's decision. The xAI docs say server VAD handles barge-in and response.cancel is for manual cancels.
- If the replay shows the line was cut by playback rather than by the cancel, I'll bring it to Carverhill as a separate question. The option would be to spare an app save line for its first ~1 s. I won't change it in v1.6.

**Check (also in the new check file)**
- Replay T7 with the collision reply in flight: response.created over the floor, then speech_started 0.8 s after the yes, then the "Save" transcript.
- Assert:
  - no response.cancel and no dropNext;
  - the app's line plays and is judged heard;
  - no "already saved" from Ara.
- A second case: a real Ara reply over the floor is still dropped.
- Re-run 31-cancel-v2 (cancelV2 is off) and 20-one-voice.

## Order and process
- Commits 1, 2, 3, each published to preview on its own. Before each publish: /simplify and /code-review, line and flag counts, affected checks only.
- Commit 3 changes reply-drop behaviour, so it should get its own Kip A/B on All T7 before anything goes live.
- No paid runs unless asked.
