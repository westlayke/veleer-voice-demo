# Voice fix plan v1.6.6: a reply request the service ignores is sent again once (Dec 18, 2026)

Status: plan only, not built. For Kip's agreement.

## What D1 shows (Kip's v1.6.5 A/B on 89a8472)
Six "Reply request got no answer from the voice service in 3 s" rows since 4:40 PM ET: cf771cff-mxtjupa1, cad093f4-mxtjxdix, 76f8b888-mxtjzyp5, efcd356f-mxtk3qbi, 45a6b563-mxtk6pzw, 53fbaca1-mxtkaqms.
- In every one, the request went out in the same millisecond as the response.done of a reply of Ara's that had no tool call in it (the muted "Undoing it..." in the undos; "Add note for Ken Ito... Just say yes again" before the None T9 nudge).
- The Collision row is not the cause: cf771cff (undo, toggle on) took the "Cancelled, not heard" path with no Collision, and its request went unanswered the same way.
- Why the 6 saves worked: the muted reply there carried a save_form tool call. The guard answered that call with a function_call_output and the reply request came after it: a new conversation item before the request. The undo has none.
- The same request asked again later is answered: in 53fbaca1 the 10 s re-ask ("Grok gave no reply started, asked again") brought the read-back 1.1 s later.
- So the service ignores (no error, no response.created) a response.create that arrives right on the response.done of a plain reply. This also explains the "nudged once" -> "Ara's taking a moment" pattern in the OFF trials.

## Fix (behind window.__handedKeep, off by default; one shared place: askReply in voiceline.js)
1. The no-answer watch (today a log row at 3 s) becomes the recovery: if no reply has started RESEND_MS (1.5 s) after a reply request, and the officer hasn't spoken, the same request (same guidance, G.askGuide) is sent once more. Logged "Reply request got no answer in 1.5 s: sent again".
2. If the second also gets nothing, the existing 10 s re-ask stands as now, and the log row says so.
3. No new spoken lines; the guidance is the one already handed.

Guards: once per request; only while G.asked and respSeq unchanged; not if a reply started or the officer spoke. A slow-but-coming first answer would start well inside 1.5 s (requested replies start in 0.1-0.6 s in today's logs).

Check: unit check where the fake service ignores the first response.create after a plain reply's done: the request goes again at 1.5 s; the handed "Undone" request is in the second create; off: no resend.

## A/B
Kip: None T7, 3 OFF vs 3 ON, `__handedKeep` alone; sanity None T9 + All T7.
