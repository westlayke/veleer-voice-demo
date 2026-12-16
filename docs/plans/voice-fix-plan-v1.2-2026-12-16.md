# Voice fix plan v1.2 (Dec 16, 2026): Kip's round 2

Source: Kip's round 2 findings. He ran 13 flows on 48b2535 and 5 optional-field flows from 2:09 to 2:27 PM ET, partly on d4c30e7. Carverhill posted them at 2:32 PM ET.

Each item gives the cause, the fix and how it will be checked. "Seen in code" means I found the cause in the current preview code. "Confirm in log" means I will check the call log before building.

**Who decides.** Items marked **Carverhill** touch one of his decisions or a standing rule. Everything else is for Kip and me to agree under the agreement rule.

## CI question

All three builds (6ae9996, 48b2535, d4c30e7) failed in CI on one check only: "Grant, Dec 3". It fails on both preview and live. The check depends on today's date. The hands-free undo-line check, which fails on and off, passed on its retry in CI.

- **Fix (P0):** give that check a fixed "today" so the date stops mattering. CI then goes green, and a red run means something again.

## Order of work

1. P0 and items 1, 2, 3 (data and trust)
2. Items 4, 5, 6 (one voice)
3. Items 7, 8, 9, 10, 11, 13, 14, 15
4. Item V (voice actions) and item 12, once Carverhill has answered

Each step goes to preview as its own build. The last build of a round carries [kip-test].

## 1. A yes that carries a change saved without the change

Kip's round 2 item 1: "Yes, and add three installments, quarterly." saved one $15,000 payment.

- **Cause (seen in code):** turnKind in turns.js checks for a yes before it checks for a correction. "Yes, and add …" reads as a plain yes, so hfYesHeard saves.
- **Fix (root):** a yes followed by more words that name a field or a change counts as a correction. Examples are "and add", "but make it", "with", a number or a date. Use namesField plus the change words in CORRECT_RE. The app never saves on it. Ara gets the change, applies it with the draft tool, and the changed field is read back with the save question. The same reading also covers save_form's own yes check.
- **Check:** a test in which "Yes, and add three installments, quarterly" leads to no save, the draft gets 3 quarterly payments, and the read-back is asked again.

## 2. Invented rule, and a team question sent twice

Ara said "Only the Chief Gift Officer or an administrator can correct a recorded pledge."

- **Cause (confirm in log):** item 2's ruleCheck only logs. Ara had no tool result that covered correcting a saved pledge, so she made a rule up.
- **Fix:**
  - (a) Turn ruleCheck from log-only into a guard. When Ara's line states a rule, a limit or a permission ("only", "can't", "has to", "not allowed", "needs … to") and no tool result in this turn gave it, cut the line. She then gets "Say only what the app told you." This is the same cut as item 3's dropRefusedWords. It is the fix for invented rules at their root, rather than one phrase at a time.
  - (b) Changing a saved pledge has a real answer: Edit on the pledge, or Undo within 5 minutes. Add it to the FAQ and the refusal table so Ara has true words to say.
  - (c) pass_question_to_team refuses a second call with the same text in one call ("Already passed to the team").
- **Check:** a fake Ara line with an invented rule is cut. A second team pass is refused quietly.

## 3. "Undo" by voice did nothing (T7)

- **Cause (confirm in log):** the direct undo runs only when G.lastSave.hf is set, within 5 minutes, and with no open form. A save Ara made through save_form after the officer's yes, or one with a form already reopened, skips it. Ara then answered "The app handles that one". Her own "say undo and the app will take it from there" also came from the undo offer line.
- **Fix (root):** one undo path for every save in the call, however it was saved. undoLastSave keys on the last save, not on how it was made. After 5 minutes, Ara asks (undoAsk). If a form is open, the officer is asked whether they mean the form or the last save. Ara is never left to answer "undo" herself: voiceCommand always gives an answer.
- **Check:** "Undo" after a save_form save, and after a tap save, undoes it and says so.

## 4. Three goodbyes at the end of the call

- **Cause (seen in code plus log):** after stop_conversation the app still asks END_Q ("Do you want to end the call now, yes or no?") when the goodbye didn't come from the officer's own words. Then a second goodbye follows. In V2 the line stayed open, so "hold on" started a new turn.
- **Fix:**
  - When Ara calls stop_conversation after the officer said no to "what next" or said goodbye, the app ends the call: one goodbye, and the line closed.
  - END_Q is asked only when the officer's words were unclear.
  - After the goodbye, every reply is dropped and the line closes within 3 s.
  - This is item 5 of v1.1 (end of call from readTurn plus Ara's last question), built here.
- **Check:** each of "No, that's all I needed", "No next steps for now. Thanks." and "Bye" ends with exactly one goodbye and a closed line.

## 5. Questions said twice (worst on the opportunity optional pass)

- **Cause (confirm in log):**
  - In the optional pass, the app says each question itself (optAsk). The tool result Ara gets then lets her ask it again.
  - copyQuestionCheck cuts her copy only when it starts within 8 s and overlaps the app's question by at least 0.6. Her paraphrase ("Which entity should this go to?") gets past it.
  - T6b and T6c have the same pattern on the next-step question.
- **Fix (root):** one owner per question. When the app says the question, the tool result tells Ara "The app asked it; say nothing", and the floor is owned (floorOwn "question") until the officer speaks. This is the hold that already exists for undo and the end of the call, used only for the app's own questions inside a form. Your Dec 13 rule stays as it is for every other line. Every guide that asks Ara to ask goes through one helper, which drops the request if the app has already asked that question.
- **Check:** the opportunity optional pass with all 4 questions, and each is heard once. T6b's next step is heard once.

## 6. The item 4 replay said the whole read-back

Kip's example: "You missed: That's on the form. New opportunity for Tom Reed: …"

- **Cause (seen in code):** missedPart counts the time left on what is still playing, and that includes Ara's lead-in sentence. When the cut lands in the first clause, the whole body is kept, lead-in included.
- **Fix:**
  - Work out the missed part from the read-back line alone. Ara's lead-in is not part of it.
  - If the cut came in the first clause, say only from the next clause on that was not yet heard. If nothing useful is left, ask only the question.
  - On 48b2535, "Saving" was followed by another request for the yes. That came from the pre-item-4 talk-over path, which d4c30e7 replaces. I'll check it again in the replay test.
- **Check:** O2's line, cut at 3 points, replays only the unheard clauses.

## 7. Tap-only actions explained as "not covered"

This applies to add participant and move stage back.

- **Cause (seen in code):** get_process_faq says "isn't covered in this proof of concept" when no FAQ entry matches. The tap-only check before it misses phrasings like "can I add a participant" and "move it back a stage".
- **Fix (root):** get_process_faq and the no-match answer both run tapOnlyAsked on the question first, with the words of every tap-only action widened. A no-match answer never says "not covered" when a tap-only action matches.
- **Check:** 4 phrasings for each action get "tap it in the opportunity's Actions menu".

## 8. A stray "Do you want to do that now, yes or no?" (T8)

- **Cause (confirm in log):** after "Find Priya", then "No, that's all", a next-step offer was still pending from an earlier save, and it was asked.
- **Fix:** a pending next-step offer is dropped when the officer starts something else or says no to "anything else". It is asked only straight after its save.
- **Check:** this test.

## 9. The counter amount was never asked

This is v1.1 item 6c.

- **Cause (seen in code):** the counter amount is required only on the typed form.
- **Fix:** one rule for typed and voice. The counter outcome needs an amount. formGaps asks for it: "What amount did they counter with?"
- **Check:** a voice counter without an amount gets asked for one.

## 10. A task due date was filled in without asking (T9)

- **Cause (confirm in log):** either Ara sent the due date, or a default filled it. Due dates should come only from the officer.
- **Fix:** the evidence check covers the due field. A date the officer didn't say is dropped and asked for. The due date is always read back.
- **Check:** a task with no date said gets the question, not 2027-01-01.

## 11. "Move on" started the optional details (O5)

- **Fix:** at "Save it, or add the optional details first?", "move on", "skip", "no" and "just save" count as save. The choice is read with readTurn and a small table of words, not by Ara.
- **Check:** each of those words saves.

## 12. The read-back says "noted" for text — **Carverhill**

This touches the Oct 24 choice that made long text "noted" because the read-back ran to 13 s.

- **Recommendation:** read text of 12 words or fewer aloud ("how you met: board dinner at the gala"). Say "noted" only for longer text. Also fix the double period ("gala..").

## 13. Refusal wording (T4)

The current wording is "The received on is after today …", followed by a second refusal sentence.

- **Fix:**
  - Each field rule gets a spoken name ("the gift date"), not its label.
  - Only one refusal sentence is spoken per turn. The rest go to Ara as guidance.
- **Check:** the T4 case says one plain sentence.

## 14. Interaction form: the type missed, and the substantive question asked twice (O3)

- **Cause (confirm in log):** "in person" was missed in a long sentence, or Ara left it out of the draft. After the save, the substantive question was asked from a stale draft.
- **Fix:**
  - The fill side reads the meeting type from the officer's words (officerSummary-style) when Ara leaves it out.
  - The substantive question is skipped when substantive is already set or was said.
- **Check:** O3's sentence fills all 4 fields and saves on the first yes.

## 15. List replay named a field that doesn't exist ("any interest"), and Ara spoke the officer's answer as her own line

- **Fix:**
  - The list replay is built from the form's own optional fields only.
  - A reply of Ara's that is a word-for-word copy of the officer's last words is cut. This is the same check as copyQuestionCheck, applied to the officer's words.
- **Check:** the O5 replay and an echo test.

## 16. Smaller items

- "Mei" is heard as "Mae": participant and household names go into keyTerms (S7).
- "Which investor is this for?" right after James was confirmed: the target stays set once confirmed.
- "Record the ask, January 3, 2027": the wording becomes "the ask planned for January 3".
- Defaults (a planned ask is Outright; a pledge is one payment): keep them, and say them in the read-back as now. Asking about them would add a question to every ask. I recommend no change unless Carverhill wants it.

## V. Close as lost, Accept or Decline, and Add note by voice — **Carverhill**

- **Close as lost by voice (decided 2:30 PM).** Remove typedOnly from closeLost and give it a voice draft: the lost reason is required, and the read-back plus a yes saves it.
- **Accept, Decline with a reason, and Add note.** Kip says these were part of option A. My notes show them as recommended on a card that is still open, not decided. Since they change the tap-only decision, I need Carverhill's yes before I build them.
- **Check:** for each action, a voice flow with a read-back and a yes, and a refused save without the yes.

## Restoring Elena's report

This is unchanged from v1.1. Kip re-enters it from the log values.
