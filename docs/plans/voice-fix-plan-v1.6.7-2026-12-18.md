# Voice fix plan v1.6.7: reply requests wait until Ara's last reply has finished playing (Dec 18, 2026)

Status: plan only, not built. For Kip's agreement after Step 3.

## Cause (Real Ara #106 ON #5 and #19; Step 1 O1; 53fbaca1)
- sayCheck's nudge (voiceforms.js:348) and ynCheck's nudge (nudgeAra, :330) call askReply directly on the response.done of the reply they judge. That reply is often a long read-back still playing on the phone for 5-20 s.
- The voice service ignores a response.create sent while its previous reply's audio is still playing (no error). The 1.5 s resend and the 10 s re-ask fired inside the same window, so all three went unanswered. Requests sent after the audio ended were answered (53fbaca1: 9.6 s reply, 10 s re-ask answered).
- xAI Voice Agent docs ("Avoid audio overlap during tool calls", checked by Kip): wait until current audio playback finishes before sending the next response.create.
- Requests that go through guide() -> whenIdle -> flushQueued already wait for playback (playingLeft); the direct askReply callers don't: the two nudges, ctxCheck's retry (voiceline.js:502), toolCheck's asks (voice.js:1332, 1344), the turn test (voiceline.js:164) and replyCheck's re-asks (voiceline.js:677, 686).

## Fix (behind window.__afterPlay = "on", off by default; one shared place: askReply in voiceline.js)
1. askReply: while the phone is still playing Ara's last reply (playingLeft() > 0), the request is queued (G.qGuide / whenIdle) instead of sent; flushQueued sends it once playback ends (its existing playingLeft wait). This covers every direct caller at once, not each nudge separately.
2. resendIfIgnored (__handedKeep): a request sent at the end of playback counts like one sent on a plain reply's done, so the 1.5 s resend clock starts when the request actually goes.
3. The officer speaking still drops a queued request as now (dropAsk / speech_started). No new spoken lines.

Not changed: the nudge wording, the one-nudge limit, the 10 s re-ask, __handedKeep.

## Check
Unit check: a plain reply with 5 s of audio still playing is judged by sayCheck -> no response.create until playback ends, then the nudge goes; toggle off: the nudge goes at once as before.

## A/B (one change, one path)
Target: the interaction report's substantive question in None (Real Ara log-interaction / next-step-yes flows, where #106 hit it). 3 OFF vs 3 ON, then None T9 + All T7 sanity. Scale out only if it beats baseline.
