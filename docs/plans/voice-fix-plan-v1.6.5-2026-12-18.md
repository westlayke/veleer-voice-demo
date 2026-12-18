# Voice fix plan v1.6.5: None undo, handed line lost to the service's own reply (Dec 18, 2026)

Status: plan only, not built. For Kip's agreement.

## What the logs show (Kip's v1.6.4 A/B on 8903341, D1)
Same sequence in all 6 trials (OFF 1b35ba28-mxthguqs, bfdc6c5c-mxthjwtm, 8f33ab81-mxthmn0e; ON 44977304-mxthpfid, ec92f060-mxths82i, 21c68bf5-mxthv4zq):
- t0: "Undo that decline." final words -> voice command undo -> handed "Undone: ..." in the same millisecond.
- At t0 the app still sees Ara idle: the service's automatic reply to those words has not reached the phone yet (response.created comes ~0.1-0.3 s later; the reply's audio is timed 0.5 s after speech stop). So cutForAppLine finds nothing running: no mute (ON) and no response.cancel (OFF). That's why no "muted" or "Cancelled, not heard" row.
- whenIdle sees Ara idle and sends the handed response.create at once. The service is already making its own reply, and it drops our request silently: no error event (the app logs every error except conversation_already_has_active_response, which it would retry and log as "Reply request refused"; neither appears).
- The only reply is the automatic one: "Undoing it. The app will take it from here." sayCheck nudges; the nudge goes after that reply's ~1.8 s of sound and gets no reply before "Ara's taking a moment" (3 s); the officer speaks and the request is dropped.

## Correction to the v1.6.4 diagnosis
In this flow no response.cancel was sent at all, OFF or ON. The handed line is lost because it is requested before the service's own reply has started, not because of a cancel. v1.6.4's mute is sound but never ran.

## Fix (still behind window.__handedKeep, off by default; one shared place, turns.js + voice.js event loop)
1. cutForAppLine, toggle on: if a reply is running, mute it (as now). If none is running but the officer's turn is open (G.turnOpen: their words are in, the service's reply is still to come), mark that coming reply to be muted (G.muteAuto).
2. response.created with G.muteAuto: mute that reply on the phone (cancelReply(why, true, true)), clear the mark. Log "Ara's own reply to the officer's words is muted: the app's line goes after it".
3. whenIdle holds a reply request while G.muteAuto is set, so the handed "Undone" request goes after the muted reply's response.done (flushQueued), when the service takes it. If no reply starts within 2 s, the mark clears and the request goes anyway.
4. Logging (no behaviour change): a step row when a reply request gets no response.created within 3 s ("Reply request got no answer from the voice service"), so a silent drop shows in D1.

Check: new unit check sends the command words before response.created: no response.create until the automatic reply is done; that reply is muted and not nudged; then the create carrying "Undone: " goes; toggle off: as before.

## A/B
Kip: None T7, 3 OFF vs 3 ON, `__handedKeep` alone; sanity None T9 + All T7.
