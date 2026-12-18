# Voice fix plan v1.6.4 (2026-12-18): None-mode undo never says "Undone"

Plan only. Sources:
- Kip's v1.6.3 A/B on ffeea25: None T7 OFF 9f5636d9, 4a6cc57a, 79a1881c; ON 3b9f03e1, 089b33d5, c8b51d86
- Every None undo in D1 since Dec 16 (15 sessions)

## Root cause
`__undoSay` never had a chance. In every failing trial, the reply with the handed line (and UNDO_DONE) never came at all.

**Failures: 12 of 15, all through voiceCommand ("Undo that decline.").**
- The service starts Ara's own automatic reply to the officer's turn, as it does for every turn.
- voiceCommand then calls `stopPlayback(); cutForAppLine()`, which sends `response.cancel`, and hands Ara the "Undone..." line.
- Ara's automatic reply still plays. In the failures it has a 1.4-1.7 s gap and an underrun, so the cancel landed late and only partly.
- That reply is "Undoing it. The app will take it from here." It is her answer to the bare word "undo", from the instruction "the app carries these out itself" (voice.js:248).
- The handed reply never comes. sayCheck counts her automatic reply as the answer and nudges. Nothing arrives for 5 s ("Ara's taking a moment"), then the officer speaks.

**Successes: 3 of 15, all through "Yes. Now undo that decline." (hfYesHeard, voiceforms.js:724).**
- That path sends no cancel.
- Ara's automatic reply plays ("Saving the decline first."), then the handed reply follows 2 s later: "Undone: the assignment decision for Daniel Reyes...".

**Why All passes:** the "Undone" line goes in as an app item (force_message), and the floor rule drops Ara's own reply. That's why `__undoSay` ON passed 2/2 there.

So in None, cancelling Ara's running reply to make room for a handed line leaves the handed reply unanswered. Dropping the cancel is what lets the handed line through.

## Fix: one shared place, behind `window.__handedKeep = "on"` (off by default); target None T7
In `cutForAppLine()` (turns.js), when the app's line goes to Ara as a handed reply (scripted none) rather than as an app item:
1. **No `response.cancel`.** The running reply mutes on the phone instead (`stopResp(G.respSeq)`, the same local cut used for late copies), so the officer never hears "Undoing it...".
2. **sayCheck ignores that muted reply.** It isn't the answer to the handed line, so it brings no nudge.
3. **The handed reply goes after it, as in the three good trials.** Nothing else changes. Every voice command (cancel, back, repeat, undo) gets the same rule, because they all go through cutForAppLine.

`__undoSay` stays as it is. It can be A/B'd again once the handed line actually arrives.

## How it will be checked
- **Unit check.** None mode: an automatic reply running, then "Undo that decline.":
  - no response.cancel is sent;
  - the running reply's audio isn't played;
  - sayCheck doesn't nudge;
  - the handed request goes after it is done.
- **Toggle off:** as before.
- **Kip:** None T7, 3 OFF vs 3 ON (ON = `__handedKeep`, and optionally `__undoSay` too), plus the sanity regressions.

## xAI docs to check (Kip)
- `response.cancel` on a response that is already streaming audio.
- Whether a cancel can land on the next response.
- Server VAD `create_response` (we leave it on).
