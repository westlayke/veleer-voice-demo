# Voice fix plan from the final All vs None runs, v1.5 (2026-12-17)

Source: Kip's 18-flow All vs None scorecard on preview 33bc93e (toggles off), sessions traced in the activity log; Kip's None T4 sideReplay re-test (mxrvkgmw); Kip's keyboard regression notes. Every fix goes in the shared module (standing rule, Dec 17 1:00 PM).

## Fixes (cause -> fix -> check)

1. **"Yes, please <anything>" counts as a plain yes** (None T4, 19:35:07Z, mxryjez8; affects both modes). Kip said "Yes, please try updating it to five installments..." to Ara's own question; the app saved the pledge as one payment. turns.js YES_TAIL_OK matches "please" at the start of the rest with no end anchor, so any "yes, please ..." is a plain yes. Fix: the tail counts only when it is the whole rest (end anchored, trailing thanks allowed); add update/updating/try to CHANGE_LEAD. Check: unit test with Kip's sentence (correction), "Yes please save it" and "Yes, please" (yes).
2. **Installments ignored after the first read-back** (None T4, 19:34:33Z; both modes). The first draft defaults frequency to "One payment", which turns the Installments field off (core.js), so Ara's later installments 5 / first $5,000 were dropped silently. Fix in the shared fill (drafts.js): when voice sets installments above 1 and the officer never said a frequency, frequency becomes Annual (the default a new draft already uses); if they did say "one payment", the app asks which they meant. Check: pledge draft, then installments 5 -> read-back says 5 annual installments.
3. **Yes taken before the handed read-back was said** (None O5, 20:13:05-07Z, mxrzfs71). The read-back was handed to Ara; she said only "Finishing up."; Kip's "Save" 2 s later saved the contact. Fix in hfYesHeard: while a handed read-back is still unsaid (handedNow() with the save question), a yes is not taken (logged); Ara then says the read-back and the yes is asked for. Only reachable in None. Check: test with a handed read-back and a yes before Ara's line.
4. **Optional note "no reply since the summer" skipped** (None T5, 19:37:47Z). voiceforms.js:207 treats any answer starting with "no" as move on. Fix: for text fields the move-on words count only when they are the whole answer. Check: "No reply since the summer" fills Notes; "No", "No thanks", "Move on" still skip.
5. **Last name drifted to "Fitz"** (All T1, 18:45:28Z). The transcript of "B fits Maria" was "B. Fitz, Maria."; Ara sent last: Fitz and the evidence check passed (the word was said). Fix in draftTool: a first or last name already on the draft changes by voice only when the officer's words name a name (name, last name, first name, surname, spelled, "it's") or the open question asked for it; otherwise the change is refused quietly and logged. Check: Kip's line leaves Chen; "Her last name is Chen, not Fitz" still changes it.
6. **"Summary: ..., was summary noted"** (All T2 edit read-back, 18:51:40Z). The new summary was 12 words (said in full), the old 13 (said as "noted"). Fix: when either side is the long form, say "Summary: <new>, changed" (voiceforms.js:424). Check: unit test.
7. **False "promised a form" nudge** (None V1, 19:49:53Z). Ara's "Her Pennsylvania update task is still open if you want to tackle it" drew the tool-call nudge. Fix in promised(): a sentence that offers ("if you want", "want me to", "would you like") is not a promise. Check: unit test.
8. **sideReplay B2 escape** (mxrvkgmw, toggle only). The 8 s escape counts any later line from Ara (her side answer) as the replay said, so "Yes, save the gift" was refused. Fix: the escape waits for the save question itself after replayAt. Stays behind __sideReplay (off); A/B on Dec 18 with cancelV2.
9. **Keyboard notes.** a) Installments "-2" saved as 2: the field rule requires a whole number 1-120 typed as given (no sign stripping). b) prepNamedLines fetches about 30 /tts lines with voice off: skip until voice is on.

## Not bugs (no change)

- All T2->T3 and T4->T5 stale drafts: the app keeps one unsaved form open until the officer saves, changes or drops it, and asks "finish it first?" (T5 did; at T3 Ara said "waiting on your yes. Save it, change something, or drop it?"). The flow script moved on without saving. Suggest run_flows ends each flow with a save or "drop it".
- All T4 future gift date: refused by design (a gift records money already received); the pledge schedule holds future installments.
- None T4 "Only the Chief Gift Officer" line was cut by the role guard as designed; follow-on: offer undo when the last save is still undoable (folds into item 2's check).

## Build order

Build 1 (independent fixes): 2, 4, 5, 6, 7, 9. Build 2 (yes handling): 1 and 3 together, checked on Kip's T4 and O5 flows in both modes. Item 8 behind its toggle. Affected checks only during builds; the full suite before any go-live.
