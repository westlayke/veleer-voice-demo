# Voice fix plan v1.6.3 (2026-12-18): Ara says she can't undo after the app undid it

Plan only. Sources:
- Kip's v1.6.2 test, None T7 `62abb975-mxtc2m89`
- His v1.6.1 named-undo trial `4308980f-mxt9mh7y`

Base: live/preview e1fb928.

## What happened
**None T7, 18:42:25.**
- The officer said "Undo that decline."
- The app undid it and handed Ara "Undone: the assignment decision for Daniel Reyes. It's not saved. What would you like to do?"
- Ara said instead: "Undoing isn't something I can do from here. Try saying undo again so the app catches it."
- sayWatch nudged her, but the officer spoke first.

**All, named undo, 17:34:41.**
- The app undid it at once.
- Ara's own reply, "I can't undo that one myself.", started under the app's line. It was dropped as a collision (not heard), but it stays in her conversation history.
- Her next reply, after the app's "Undone..." line, carried on from it: "I can't undo that one, Kip. The decline's been reversed..."

## Cause
Ara's instructions say "the app carries these out itself... don't act on those words yourself" (voice.js:248). Ara reads that as "I can't undo", and nothing in the reply request tells her the undo is already done. In All mode, her dropped words also stay in the conversation, so she builds on a line the officer never heard.

## Fix (one change, one path: behind `window.__undoSay = "on"`, off by default; target flow None T7 + All T7 named undo)
1. **voice.js voiceCommand.** For every undo that the app carried out (named, undo+rest, plain), the reply guidance starts with: "The app has already undone it. Say it as done; never say you can't undo or ask them to say undo again."
   - This applies to the handed line in None and to the forced line's follow-up in All. It is one shared string (UNDO_DONE), not per form.
2. **Option, I recommend holding it.** Delete Ara's collision-dropped reply from the conversation (conversation.item.delete, the same call the walkthrough already uses at aratools.js:292), so she never carries on from words nobody heard.
   - This touches every collision, not just undo, so it needs its own toggle and its own A/B later.

## Checks
- New check: undo by command and named undo with the toggle on. The guidance carries UNDO_DONE.
- With the toggle off, everything is as before.
- Affected undo checks (27-round3, 39-v161, 08 undo) stay green.
