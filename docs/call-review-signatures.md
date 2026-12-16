# Call review: symptom → log signature → fix

Read this first in every call review (Carverhill, Dec 16 2026; the idea comes from the Grok "debug-voice" skill). Pull the call from the activity
database (`SELECT at, role, text FROM events WHERE session='<id>' ORDER BY id`), then match the officer's report and the log against the rows
below before reading anything else. A matched row says where to look and what fixed it last time. A problem with no row:
1. Find its signature in the log. If nothing in the log shows it, add logging first and ask for another call.
2. Fix it at the root, under the root-cause rule.
3. Add a row once a fresh call confirms the signature is gone.

Signatures are the activity log's own words (rows of role `step` unless noted), so a `LIKE '%…%'` query finds them.
Audio rows (`Audio: …`, from preview/audiostats.js since Dec 16) give timings per line Ara says:
- time to first sound, after her reply started and after the officer stopped speaking
- seconds of audio and the time they played over
- the largest gap between chunks
- underruns
- the officer's mic levels before the line (loudest and average)

## Table

| # | Symptom (what the officer notices) | Signature (in the log) | Cause | Fix | Confirmed from session |
|---|---|---|---|---|---|
| 1 | "Yes" to "Do you want to end the call now?" does nothing, and the question comes again and again | `Ara is handed the end-the-call question` repeats after each `Yes.`, with no `Hanging up (the officer said yes to ending the call` | A goodbye setting left over from the previous call blocked the answer | One fresh state per call: `freshCall()` and `CALL_KEEP` (voice.js) | 2026-12-16, a0bea38a-mxq5rk8j (fixed on preview 6cefb3e) |
| 2 | Ara says something can't be done and gives a made-up rule ("needs a substantive interaction", "only the CGO") | A form tool refused right after the officer asked to accept or decline an assignment, add a note, add a participant, move a stage back or close as lost | No voice tool for tap-only actions, so Ara improvised | Tap-only table in core.js (`TAP_ONLY`, `tapOnlyReply`); `Guard: … for an action done by tapping only` | 2026-12-16, a0bea38a-mxq5rk8j (fixed on preview 6cefb3e) |
| 3 | A form is saved with a value the officer said for an earlier form (a date, an amount) | `Left out date …` on the draft, yet the saved `form` row still has the value | Evidence counted words said for the previous form | Evidence window since the last save: `G.formEndN`, `evidenceLines()` (validate.js) | 2026-12-16, a0bea38a-mxq58gj1 (fixed on preview 6cefb3e) |
| 4 | Ara puts in a value the officer never said | `Left out <field> the voice model filled in without the officer saying it` | Grok guessing | Working as intended: the app drops the guess and asks (`applyEvidence`) | Oct 25 2026 consistency runs; seen again 2026-12-16 |
| 5 | Transcript shows Ara's words but nothing is heard | `(no sound) Ara's line may not have been heard: no voice audio came` or `Ara's voice arrived but the phone played no sound`; Audio row missing for that line | The service sent words without audio, or the phone's sound engine was suspended | Wait up to 15 s, then ask for the line again (heard.js); sound engine restart (`Starting the sound and mic afresh`) | Oct 31 / Nov 1 2026 calls |
| 6 | iOS shows "Audio Recording / Stop audio recording?" and the call ends | `App hidden` or `Mic muted by the phone` just before the end | The phone locked, not the app's own speech | Never use speechSynthesis; lock grace and Carry on card | Oct 26 2026 (first thought to be speechSynthesis on Oct 25) |
| 7 | "Ara's taking a moment" and silence after a drop | `Reconnecting (` then `No voice pass yet` or the give-up after `NO_LINE_GIVE_UP_MS` | Line down; the voice pass fetch hung | Voice pass fetch limited to 6 s with retries; give up after 5 min of dead spot | Oct 25 2026 calls |
| 8 | Two voices at once, or the app's question cut off | `Collision: Ara started a reply of her own while the app's line held the floor` / `Collision: the voice service cut the app's line off after 0.0 s` | Ara answered over the app's scripted line | One voice at a time (heard.js floor), the app's line said again once | Dec 13 2026 1:17 PM call; still seen 2026-12-16 (handled) |
| 9 | A "Yes." counts twice, or counts as an answer to the next question | `The voice service sent the officer's last words again ("Yes.") after Ara spoke (the same words item)` | The service resends a finished transcript 2 or 3 times | `copyHeard()` drops copies of the same words item | Grant, Dec 3 2026 |
| 10 | A form is saved twice, or Ara says "Saving now" after the app already saved | `save_form` then `Guard: save_form within 8 s of a save by words` | Ara calls save_form after the app saved on the officer's yes | Guard refuses the second save; Ara's line is dropped while the app's holds the floor | 2026-12-16, both calls (handled) |
| 11 | The officer's "yes" during the read-back doesn't save | `The officer talked over the read-back (… s still to play): nothing counts as a yes until the save question is heard again` | Talking over the read-back | Working as intended: the save question is asked again | 2026-12-16, a0bea38a-mxq58gj1 |
| 12 | Ara ends the call on a bare "No." or on words that weren't a goodbye | `Guard: stop_conversation with no word from the officer about ending` | Grok calling stop_conversation too eagerly | The end-the-call question (`END_Q`), which the officer's answer decides | Nov 1 and Nov 13 2026 calls |
| 13 | A half sentence counts as yes ("Give me an" ends the call; "You already saved it." = yes to "hear what's next") | `Hanging up (the officer said yes ("Give me an"))`; `The officer said yes to hearing what's next on the list` after a non-yes | `appYes()` takes any short phrase without a no-word | Planned in B: one yes/no module, with a clear yes for questions that can't be undone | 2026-12-16, a0bea38a-mxq5rk8j (open) |
| 14 | Ara repeats a question or acts on something the officer already settled | `Guard: Ara talked but didn't open the form`, then `asked again for the tool call (1 of 3)` after the officer said "leave it" | The nudge check doesn't know the officer closed the matter | Planned in B (the question module closes answered questions) | 2026-12-16, a0bea38a-mxq5rk8j (open) |
| 15 | Ara's speech is choppy or stutters | Audio row: `underrun` count above 0, large `largest gap` | Audio chunks arriving late, or the sound clock stalled | Look at Connection readings at the same time; sound clock watch (`clockWatch`) | Watch for it: rows since Dec 16 |
| 16 | Ara is slow to answer | Audio row: `first sound` more than about 1.5 s after the officer stopped speaking | Slow network, long instructions, or a tool call first | Compare with the `Connection:` reading and whether a tool call came before the reply | Watch for it: rows since Dec 16 |
| 17 | The mic doesn't hear the officer | Audio rows show mic `loudest` near 0.000; `Heard only noise` | Wrong mic, phone permission, or the high-pass filter | Settings > mic; check `mic high-pass` in the phone log | Watch for it: rows since Dec 16 |

## Adding a row

Add the row once a fresh call confirms the fix. Give the date and session id in the last column. If a row's fix changes how the voice
should be built, also update docs/voice-line.md or the Mobile and Voice Spec.
