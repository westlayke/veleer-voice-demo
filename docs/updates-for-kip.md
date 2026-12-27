# Updates for Kip (voice fix plan v1.1)

Every update Claude posts in Carverhill's "Proof of concept changes" thread is copied here, newest first, and pushed to main.
A build that should get the 13-flow test carries `[kip-test]` in its commit message; pushes without it are for your information only.
Plan: /mnt/project-files/demo/plans/Voice fix plan from Dec 16 test runs v1.1 (2026-12-16).md

## Dec 27 ~5:28 PM ET: "Saving." isn't taken for the save line, and "Uh, no" is a no (preview only)

- From Carverhill's live call at 3:51 PM ET, Dec 27 (session e4b5214d-my6bpbtq). He approved this build. Live untouched. Commit d6c0eb1.
- **Silence after a save:** Ara's quick "Saving." was taken for the app's save line by its item id, so the real line was cut as a repeat. A reply now counts as the app's line only if its words match too (`forcedEvent`, voiceline.js).
- **"Uh, no that's okay." read as a yes:** at a read-back it saved the form. A filler before a no or a wait is now dropped before the words are read (`noFiller`, validate.js).
- **Checks:** new 60-dec27.js, 4 checks. The task status check now allows a year in the due date (it failed on late-December dates). Preview suite 392/392.
- Lines 8003 -> 8008; distinct `G.` names 243, unchanged.
- No [kip-test] tag, so no 13-flow run is asked for.
- **Agreed next, one at a time behind preview toggles:** "Has the gift come in yet?" after an accepted ask, and "Has the ask already happened?" when the planned date is still ahead.

## Dec 23 ~1:28 AM ET: LIVE, preview 22249aa (stamped Dec 23, 1:00 AM ET)

- Approved by Kay ("Let's move to live", Dec 23), relayed by you. Live was the Dec 22, 12:34 PM ET build (c4bf45c).
- **New on live, one commit:** 22249aa, Back says "Back" and returns to the screen the officer came from, on phones and computers; taps, voice "Go back" and saves all follow it. With no earlier screen, a record goes to its list.
- `app/` is the same as `preview/`. Suites: live 384/384, preview 388/388 (4 checks are preview only). GitHub's Test bot and Safari visual check passed on 22249aa.
- **To go back:** revert the go-live commit; saved data has no new upgrade step.
- **Verify live:** Settings shows Dec 23, 1:00 AM ET; a page left open needs a reload.

## Dec 23 ~1:00 AM ET: Back says "Back" and returns to the screen you came from (preview only)

- Asked for by Carverhill (Dec 23): one Back button on every open record, phone and computer (Screens Build Guide R87). Live untouched.
- **What changed:** the button always says "Back". An opportunity opened from a contact goes back to that contact, not to the Opportunities list. Same from Home, Tasks and search results, after a save, and for "Go back" by voice. With no earlier screen, a record goes to its list. Settings and How it works follow the same rule.
- **One shared rule** (`trackScreen`, `backTo`, `goBack` in screens.js) replaces four special cases (`S.searchBack`, `S.flowBack`, `G.fromSearch`, `G.hfBack`).
- **By voice:** the app's line names a record as "Back on the contact." or "Back on the opportunity."; lists are as before.
- **Checks:** new 59-back.js, 6 checks. Full preview suite 388/388.
- Lines 7991 -> 8003; distinct `G.` names 245 -> 243.
- No voice prompt or form behaviour changed, so no 13-flow run is asked for.

## Dec 22 ~11:22 PM ET: LIVE, preview f53564c (stamped Dec 22, 12:34 PM ET)

- Approved by Kay ("Make it live", Dec 22), relayed by you. Live was the Dec 19, 2:20 PM ET build (8936375).
- **New on live, three commits:**
  - 8545273: the shorter Record the ask, and one next-step rule on every form, typed and by voice.
  - 8004c30: "I'm not sure yet" is never read as a yes (`window.__unsure = "off"` is as before).
  - f53564c: an unsure reply asks for no tool call and never goes into a form (`window.__unsureKeep = "off"` is as before).
- `app/` is the same as `preview/`. Suites: live 378/378, preview 382/382 (4 checks are preview only). GitHub's Test bot and Safari visual check passed on f53564c.
- **To go back:** revert the go-live commit; saved data has no new upgrade step.
- **Verify live:** Settings shows Dec 22, 12:34 PM ET; a page left open needs a reload.

## Dec 22 ~12:34 PM ET: an unsure reply gives a form nothing ([kip-test], preview only)

- For your failed calls 2aed1bcb-mxyum7un and 60878fdf-mxyurdgm on 8004c30. Approved by Kay, relayed by you, Dec 22. Live untouched.
- **Cause:** 8004c30 stopped "I'm not sure yet" reading as a yes, so it no longer skipped the didn't-fill-the-form guard, which told Ara to call the tool "with what they said". Nothing then stopped those words being taken as a field's text.
- **Fix, shared by every form, two halves:**
  - `toolCheck` (voice.js): an unsure reply at a read-back asks for no tool call, nor does one with nothing else in it while a form is open. Exception: a missing next step, where the app needs the call to go on.
  - `draftTool` / `applyEvidence` / `optStep`: at a read-back, a change Ara sends after a reply that is only unsure is refused and the form stays as read back. Anywhere, words that say only that they're unsure are never a text field's value; at an optional question they move it on.
- **Still taken:** "Not sure he can meet before June." as a note; "Add that I'm not sure he'll renew."; a real change said after the unsure reply.
- **On by default;** `window.__unsureKeep = "off"` is as before (your failure reproduces with it off). `window.__unsure = "off"` turns both off.
- **Checks:** new 58-unsurekeep.js, 11 checks: your sequence on note, task, contact and interaction (notes and next step). With only the guard half disabled 6 fail; with only the field half disabled 7 fail. Full preview suite 382/382.
- Lines 7970 -> 7991; distinct `G.` names 236 -> 236.
- **Please retest:** "I'm not sure yet." at the note read-back, then "Yes, save it."; the same on a task and an interaction; and once "I'm not sure yet." then "Make it three years." to see a real change still lands.

## Dec 22 ~12:49 AM ET: "I'm not sure yet" is never a yes ([kip-test], preview only)

- Approved by Kay, relayed by you, Dec 22. Live untouched. Your pass on 8545273: calls begun after this build loads are on the new code; this fix is the only difference in the app.
- **Cause:** a yes word anywhere counted ("not **sure**", "not **correct**", "**right** now"), and so did any reply of four words or fewer with no plain no in it ("I'm undecided."). 24 of 29 unsure phrases read as a yes.
- **Fix, one shared rule:** `unsure()` in validate.js, used by `hfYes`, `shortYes` (so `readTurn`, `appYes`, `turnYesNo`) and the yes/no fields in `optParse`. "Right now" is a time, not a yes.
- **A real yes beside it still counts:** "I'm not sure why you're asking, but yes", "Yes, save it. I'm not sure why it asks twice."
- **On by default;** `window.__unsure = "off"` reads as before, for A/B.
- **At a read-back** an unsure reply leaves the form open; if Ara still calls save_form, she gets "Should I save it, or change something?".
- **Evidence:** 0 of 29 unsure phrases read as a yes, 30 of 30 real yeses kept. Of 1,874 phrases in the test files, 5 read differently, none a real yes. New check 57 (5 checks): its four read-back checks fail with the fix disabled.
- Lines 7956 -> 7970; distinct `G.` names 236 -> 236.
- **Please try on a real call:** at "Yes to save, or no to change something?" say "I'm not sure yet", then "Yes, save it". Then the same with "That's not correct", and "Yeah, I'm not sure".
- **Not changed:** "I'm not sure" to "Was it a substantive interaction?" is still read as a no, not asked again.

## Dec 21 ~9:57 PM ET: Record the ask shorter, and one next-step rule (preview only)

- Approved by Carverhill in the Record the ask thread, Dec 21. Live untouched.
- **Record the ask:** no Opportunity or Subject field; "Notes - key points" is required and above Next step; Next step and its due date starred from the start, not when Declined.
- **Next step, every form, typed and voice:** nothing skips it now (replaces the Oct 30 "set it now, yes or no?").
  - Ask Accepted, Countered or Awaiting: Ara suggests the standard follow-up. A no gets "What's the next step...?". With no step of the officer's own, she uses the standard one, says so, and reads it back.
  - Substantive meeting or call: she says once that it can't be saved without one, and the form stays open.
- Record the response needs a next step too. One task and one History line per save.
- Found, not fixed: `hfYes("I'm not sure yet")` and `hfYes("Not sure")` are true ("sure" is a yes word), so at a read-back they would save. Waiting on Carverhill.
- Not yet tried on a real xAI call.

## Dec 19 ~6:50 PM ET: LIVE = preview bdbc0d9 (8936375 [kip-test], "v1.6.9")

- Approved-for-live-by: Kay ("Make it live", 6:25 PM ET, relayed by you). Built with `tools/publish.sh live`; version.json = "Dec 19, 2:20 PM ET".
- **New on live, on by default with "off" escapes:**
  - __resumeSaved, __micRecover, __pauseStatus (Jacqueline's C/A/B);
  - __thenSay, __refuseHanded, __afterPlay, __askNote, __recentTail;
  - always on: the reconnect-after-tap-save crash guard and saveAckCheck's saved word.
  Off on live: __fixSaid, __handedBack, __nudgeAsk, __dropSeq, __toolSay, __taskCount, __echoYes, __undoSay.
- Check 46-thensay no longer skips on index.html. Live suite 361/361 (two halves; the 4 others are preview-only), preview 365/365.
- **Live smoke suggestion (balance permitting):** pure defaults on https://westlayke.github.io/veleer-voice-demo/, Alternate.
  - A task by voice, tap Save, `G.ws.close()` -> the "(saved)" resume.
  - One Siri press -> the mic comes back.
  - Check the Version shows Dec 19, 2:20 PM ET.

## Dec 19 ~2:35 PM ET: __pauseStatus ON by default on preview ([kip-test], "off" escape)

- `PAUSE_STATUS = () => window.__pauseStatus !== "off"`. Check 56 tests the default and the off escape. Full preview 365/365 (two halves). Lines 7939, flags 245. Live untouched (v1.6.8 5c94b8a).
- All three of Jacqueline's fixes are now on by default on preview: C `__resumeSaved` (00a9343, verified), A `__micRecover` (887689d, verified), B `__pauseStatus` (this build, awaiting your 1-call verify). The reconnect-after-tap-save crash fix (f769e41) is always on.
- Other preview-only default-ON toggles not yet on live, for Kay's scorecard: `__thenSay`, `__refuseHanded`, `__afterPlay`, `__askNote`, `__recentTail`, plus the saveAckCheck saved-word fix (f73efa9, always on).

## Dec 19 ~2:05 PM ET: __micRecover default ON (887689d) + B __pauseStatus on preview (2698482 [kip-test], off by default)

- **887689d [kip-test], CI green:** `MIC_RECOVER = () => window.__micRecover !== "off"`. Check 55 tests the default. Check 08's old micLetGo step pins the toggle "off" (that path stays as the escape).
- **2698482 `window.__pauseStatus="on"`:** in soundPaused (voiceline.js), with the app visible, not hidden and `document.hasFocus()`:
  - the status is set at once to "Your phone paused the sound. Reconnecting…" (log row "The screen says ...");
  - the fresh start (audioRetry) comes at 2.5 s, not SOUND_BACK_MS 6 s. The 30 s wait right after a tap (soundRunning) is unchanged.
  - The status clears when the sound comes back, when the context is replaced, or 1.5 s after the fresh start.
  - Out of focus: as before (no status, 6 s).
- Not built (sketch extras you didn't greenlight): per-episode caps for audioRetry/"Mic reconnecting" (still once per call via firstTime). Say if you want them.
- Check 56-pausestatus.js (on: status at once + start at 2.0-3.6 s; no focus: neither; off: no status, start at about 6 s). Full preview 365/365 (two halves). Lines 7932 -> 7939, flags 245. Hand review; no refactor proposed.
- **Verify:** unit only until the top-up. Real: an iPhone call with `__pauseStatus=on`, then trigger a sound pause with the app in front (play/pause a video in Control Center, or a notification sound). Expect the status at once and "Starting the sound and mic afresh after the sound stayed paused for 3 s".
- Noted for later (not bundled): "What can you help me with today?" -> "Ara talked but didn't open the form" + a blank contact draft (your ON 1/2).

## Dec 19 ~1:35 PM ET: A __micRecover on preview (ded12db [kip-test], off by default)

- `window.__micRecover="on"`: micEnded (after the 1.5 s lock grace, not a lock) calls `micRecover("mic ended")` and returns. micLetGo (30 s / nothing-said rule) runs only with the toggle off, so the two never double-fire.
- **micRecover:**
  - In view and focused (micInView): try 1 shows the "Mic reconnecting…" status and plays the existing MIC_LINE recording to its end, then runs `restartAudio`.
  - A failed start, or a fresh mic that ends again within 20 s, is try 2 (2 s later). An episode ends once a fresh mic lives 20 s. Max 2 tries an episode, 2 episodes a call.
  - Then `cue("down")` (if the sound runs), and 0.7 s later `interrupted(...)` -> the Carry on card.
  - No focus or not in view (the iOS "Stop audio recording?" dialog): tone + card, with no try.
- New flag G.micRecover (per call). No new spoken lines.
- Check 55-micrecover.js, 4 tests: on (restart, try 2 in the same episode, card after 2 that didn't hold); both starts fail; no focus; lock + off unchanged. Full preview 364/364 (two halves). Lines 7911 -> 7932, flags 244 -> 245. Hand review; no refactor proposed.
- **Verify:** unit checks only for now (no xAI spend). Real test when the balance is topped up: an iPhone call with `__micRecover=on`, then press Siri mid-call (or start a voice memo) and come back. Expect "The mic came back without a tap" or the tone + card, with no instant card.
- Earlier: 00a9343 (__resumeSaved default ON) CI green.

## Dec 19 ~12:35 PM ET: A `__micRecover` design sketch (NOT built; Kay's choices of 10:41 AM applied)

### Today (voice.js:704-725, micEnded / micLetGo)
- iOS fires `track.onended` -> micEnded. If the page hides within 1.5 s (MIC_LOCK_GRACE_MS) it counts as a lock (restarted at the unlock).
- Otherwise micLetGo() restarts once, but only when the mic was started afresh under 30 s ago (MIC_FRESH_MS) and the officer hasn't spoken since. Every other "mic ended" goes straight to `interrupted("mic ended")`: the call ends and the Carry on card shows, silent, with no try.
- Jacqueline 20:29:31.7 Dec 18 was 41.6 s after the restart -> card at once. Her phone restarted sound+mic without a tap twice in those 2 minutes.

### Design (shared, voice.js micEnded + voiceline.js; one toggle `window.__micRecover`, off by default)
1. **micEnded, toggle on, not a lock:** if `micInView()` (visible, focused, sound not paused), call `micRecover("mic ended")`, whatever MIC_FRESH_MS or lastHeard say. micLetGo stays for the toggle off.
2. **micRecover(why), one episode = until a fresh mic has lived 20 s:**
   - try 1 at once: screen status MIC_STATUS ("Mic reconnecting…") + the existing MIC_LINE recording when the sound runs (no new line); then `restartAudio(why)`.
   - ok -> log "The mic came back without a tap (try n)", status back to Listening; the fresh track keeps the usual onended/onmute watch.
   - not ok, or the fresh track ends again within 20 s -> try 2 after 2 s.
   - After 2 failed tries -> fallback.
3. **Fallback (Kay's choice 1):** `cue("down")` (the existing three-note tone, played on the call's sound before it closes, as voiceUnavailable does), then `interrupted("mic ended, 2 fresh starts failed", ...)` -> the usual Carry on card.
4. **Not in view or no focus** (the iOS "Stop audio recording?" dialog, where her tap is the fix; another app over it): no restart. The tone if the sound runs, then the card, as today.
5. **A real phone call or Siri holding the mic:** getUserMedia rejects or the new track comes back muted/ended -> counts as a failed try. Two tries cost about 2-4 s before the card. The existing 45 s muted rule still covers a track that stays muted.
6. **Counts:** at most 2 episodes per call (a third "mic ended" goes to the card), so a phone that keeps taking the mic can't loop.
- New G flags: G.micRecover {n, at} (1, reset per call). No new spoken lines. Kay's choice 2 (pause wording) and 3 (2.5 s restart) belong to B `__pauseStatus`.

### Checks (54/55 pattern)
- Fake `track.onended` with the page visible + focused and the mic restarted 41 s earlier (Jacqueline's case).
  - On: a restart is tried, no card.
  - Off: the card at once, as before.
- restartAudio stubbed to fail twice: 2 tries, then the tone + the card.
- Page without focus: no restart, card.
- A lock within 1.5 s: still the lock path.

### Testing limit
- Kip's browser harness can fake the events, but only a real iPhone shows whether iOS gives the mic back without a tap. Her trace says it does.
- So: unit checks + harness smoke (free, no xAI spend), then 1-2 real iPhone calls with `__micRecover=on` when the balance is topped up (a Siri press mid-call is the easiest real "mic ended").

## Dec 19 ~1:15 PM ET: __resumeSaved ON by default on preview (00a9343 [kip-test], "off" escape)

- `RESUME_SAVED = () => window.__resumeSaved !== "off"`. Live untouched (v1.6.8).
- The full suite flagged one older reconnect check (09, the 10:36 AM Oct 30 call), which led to two small guards:
  - the saved resume stands down when Ara's last line already IS the save line (nothing stale);
  - when the save came from the officer's yes (G.savedByWords), the ask and the note say "with their yes" / "The officer said yes and the app saved it". The tap wording you A/B'd is unchanged.
- Check 09's reconnect-reason regex accepts the new reason; checks 53/54 test the default. Full preview in two halves: 180/180 + 179/180, and the one miss ("a slow reply gets a soft tick", timing on a loaded runner) passed alone. Lines 7911, flags 244.
- Suggested verify when the balance allows: 1 call, pure defaults, the same tap-save + close script.

## Dec 19 ~12:10 PM ET: __resumeSaved v3 on preview (f73efa9 [kip-test], off by default)

- **Always on:** saveAckCheck (voiceforms.js) also accepts the form's own saved verb, the last word of `ACTIONS[a.action].saved`'s first sentence: added, created, recorded, saved. So "Task added for Daniel Reyes..." counts as seeing the tapped save. A reply that ignores the save ("Go ahead and tap it.") still gets the correction.
- **Toggle on (`window.__resumeSaved="on"`):** contextAsk for kind "saved" clears G.saveAck and first sends an appNote (conversation.item.create, user role): "(The app, not the officer; the officer didn't speak) The officer tapped Save: <saved line> is saved. Your read-back is answered; don't read it back again." Log row: "A note went into Ara's conversation: the form was saved by tap, her read-back is answered".
- v2 floor kept (content-word check, read-back refusal, stale cut, ask clause, reply-before-ask log).
- Check 54 extended (note before the saved ask, saveAck cleared, saveAckCheck both ways). Full preview 360/360. Lines 7908 -> 7911, flags 244. Hand review; no refactor proposed.
- **A/B:** 1 OFF vs 2 ON, same script. Pass = no stale read-back heard (0 cuts ideally), no "missed the tapped save" row, one "Task added ... yes or no?", then quiet until the officer speaks.

## Dec 19 ~12:05 PM ET: __resumeSaved v2 A/B (f769e41): trace + v3 sketch (NOT built)

### What D1 shows (ON 72f1fc4c-mxunazjj; 75135fcc-mxun9ax7 the same)
- 16:43:17.08 ask 1 -> 17.58 she starts the read-back -> cut. Retry 2 ("missing part only") -> 18.16 she starts it again -> cut. Retry 3 (the sentence word for word) -> 19.16 "Task added for Daniel Reyes. ... yes or no?" -> passed.
- **Same instant, 19.164: "Ara missed the tapped save: told her again".** That is saveAckCheck (voiceforms.js:291): G.saveAck was set at the tap save (16:43:13) and survived the drop. Its "she acknowledged it" words are sav*/done/recorded/logged/updated..., with no "added" or "created". So her correct "Task added for Daniel Reyes..." counted as missing the save, and `guide("Correction: the officer already tapped Save task and it IS saved...")` went out.
- __afterPlay held that request until her 8.9 s line finished (19.2 + 8.9 is about 28.1). At 28.4 she answered it with the full old read-back. So it wasn't unprompted: the app asked, 9 s late, with a false correction.
- The "reply started before the app asked" row never appeared (3/3), so it's not a replay. Cause (b): her own xAI conversation still ends in her unanswered read-back. The tap save is only in Right now/instructions, not in her conversation, so a looser ask pulls her back to it.
- D1 since Dec 12: "missed the tapped save" fired only in these two calls, so the false positive needs a reconnect wording like this to show up.

### v3 sketch
1. **saveAckCheck words (bug fix, shared):** also accept the form's own saved words, taken from `ACTIONS[a.action].saved` (added, created, recorded; covers Task/Note/Participant added, Opportunity created). Optionally a toggle, but it is a false-positive guard fix. Rec: always on, like the reconnect crash fix.
2. **saveAck stands down on the saved reconnect (toggle on):** when contextAsk sends the kind "saved" ask (which already tells her it's saved), clear G.saveAck. One telling, not two.
3. **Put the save into her conversation (toggle on):** just before the saved ask, appNote (conversation.item.create, user role, the same pattern as __askNote, which passed): "(The app, not the officer; the officer didn't speak) The officer tapped Save task: it is saved. Your read-back is answered; don't read it back again." Her conversation then no longer ends in an open read-back, which should stop the two starts. The v2 cut stays as the floor.
4. Keep v2 (content-word check, read-back refusal, stale cut, ask clause).

### A/B
- Same script, 1 OFF vs 2 ON.
- Pass = no stale read-back heard at all (cuts allowed only as the floor; ideally 0 cuts), no "missed the tapped save" row, one clean "Task added ... yes or no?", and silence after it until the officer speaks.

## Dec 19 ~11:40 AM ET: __resumeSaved v2 on preview (f769e41 [kip-test], off by default) + reconnect crash fixed

- **v2 (toggle on):**
  - contextCheck matches her question on content words (qMatch, reusing voiceforms `contentWords`; falls back to all words when either side has none, your guard).
  - For kind "saved" it refuses any reply ending in the read-back's "Yes to save, or no...". Note: "Do you want to do that now, yes or no?" has no content words, so the fallback (0.57) would still pass the read-back; the refusal is what stops it.
  - staleRbCheck (voiceline.js, on each transcript delta) cuts a reply that starts with the pre-save read-back (cancelReply), and the retry follows.
  - The saved ask starts "The officer saved that form (by tapping Save) after your read-back: it is saved. Never read it back or ask to save it again."
- **Diagnostic (always, log only):** "A reply started on the new line N s after it opened, before the app asked anything" when the first reply on a reopened line wasn't requested. This tells replay (a) from her answer to the ask (b).
- **The 18 s stall was a real-app bug, not harness-only.**
  - After a tap on Save, any drop (1005 or 1006 alike) crashed reconnect(): rbLineCut -> readbackLine -> hfReadback read V.action with V null. The async reconnect rejected silently after G.drops++, before "Reconnecting (1)", so nothing reopened until the stall check (about 18 s, "Reconnecting (2)").
  - Fixed always-on (null guard, rbLineCut returns when no form is open), since it is a crash and not a behaviour change. The OFF arm gets it too.
  - It affects real officers whenever the line drops within the read-back check after a tap save. `G.ws.close()` is fine for the A/B now; no need for onclose 1006.
- Check 54-resumesaved2.js (reconnect after tap save starts at once; ON ask clause, cut + refusal; qMatch). Full preview 360/360. Lines 7898 -> 7908, flags 242 -> 244 (G.staleCut, G.reopenAt). Hand review; no refactor proposed.
- **A/B:** 1 OFF vs 2 ON, same script. Pass = no full "Yes to save" heard after the reconnect (cut within about 0.5 s if she starts it), then her line names the save/next step. Also note whether the "reply started ... before the app asked" row appears.

## Dec 19 ~11:35 AM ET: __resumeSaved A/B fail (0/2 vs 0/2): trace + fix sketch (NOT built)

### What D1 shows (ON 6e32465d-mxum0qkb, 68aacd65-mxum53y1)
- The toggle fired as designed: "Reconnected: Ara is asked to say where we were herself (saved)". The ask (contextAsk) gave her the save line + next step ("Task added for Daniel. The next step ... accept or decline ... Do you want to do that now, yes or no?"), not the read-back.
- Her reply, 0.8-0.9 s after the ask, was the old read-back word for word ("New task for Daniel Reyes: Call Daniel Reyes, December 20, tomorrow. Yes to save, or no to change something?"), with NO sorry, in both ON calls. Jacqueline's Dec 18 reconnect did the same.
- OFF 2e53414c-mxum2xyj, asked for the read-back, answered "Sorry about the line drop. New task for..." (a sorry, as the ask said).
- Note: G.recent is NOT what Ara sees. She resumes her own xAI conversation (conversation_id), and the app adds only the ask plus Right now.

### (1) Why Ara repeated the read-back (two causes; I can't yet tell which)
- (a) **Replay.** On a resumed conversation, xAI replays her last, interrupted reply. The read-back's audio was cut by the close about 2 s into 7 s. Third-party xAI docs (Pydantic AI realtime) mention a "replay burst" on native resumption that clients suppress. xAI's own docs say nothing about it, and I couldn't open the Pydantic page from here (host blocked). This fits the verbatim text, the missing sorry, and the identical words in all three cases.
- (b) **Her conversation wins over our ask.** Her last item in her own conversation is the unanswered read-back (the handed save line was never said, and the tap save isn't a conversation item). Nothing in the ask says the form was saved by a tap or forbids asking to save again.

### (2) Why the check accepted it
`contextCheck` passes a reply when it names the person and its last question shares 50% or more of words with the needed question. "Yes to save, or no to change something?" vs "Do you want to do that now, yes or no?" shares yes/or/no/to = 4/7 = 0.57. The bare yes/no words carry the match. The person check passed too (Daniel is in both).

### Fix sketch (still `window.__resumeSaved`, v2; shared voiceline.js)
1. **Check (shared, every kind):** compare questions on content words only. Drop yes/no/or/to/do/you/want/that/now/the/a/it and the like before `wordOverlap`. For kind "saved", also refuse a reply whose question is the read-back's ("Yes to save, or no..."). The refusal goes to the existing retry ("didn't ask the pending question"), whose words already say "don't repeat yourself".
2. **Stale read-back cut (ON only):** on a reconnect of kind "saved", a reply whose first words match the pre-save read-back (`lineStart(sameWords)`, as `lateForced` does) is cut at once (cancelReply, mute). The officer then doesn't hear 7 s of a stale "Yes to save?", and the retry follows. This covers cause (a) and cause (b) alike.
3. **Ask wording (kind "saved" only):** add one clause: "The officer saved the <form> form (by tapping Save) after your read-back: it is saved. Never read it back or ask to save it again." No new app-spoken line.
4. **Diagnostic (log only):** log whether a reply started on the new line before the app's ask (response.created before askReply). That tells (a) from (b) next run.

### Side note (separate, not part of this fix)
- In all four calls the `G.ws.close()` close (code 1005) logged "Voice line closed" but no "Reconnecting (1)". The first reconnect row is "Reconnecting (2): the line stalled" about 18 s later. So the reconnect after a client-side close didn't start or wasn't logged.
- Real drops (1006) have reconnected at once in earlier traces. I'll trace this before the next A/B, since it adds about 20 s and a "Still waiting on Ara" to every run. It may be harness-only.

### A/B for v2
- Same script, but check the reconnect first (or use `__ws.onclose({code:1006})` as check 09 does).
- Pass = no "Yes to save" heard after the reconnect (cut within about 0.5 s if replayed), and her line names the save/next step. 1 OFF vs 2 ON while the balance is low.

## Dec 19 ~10:55 AM ET: __resumeSaved on preview (b524596 [kip-test], off by default)

- `window.__resumeSaved="on"`: in `lastQuestion()` (voiceline.js, the no-form reconnect path), when no form is open and `G.lastSaved.at > G.lastBotAt` (a save after Ara's last line), the reconnect resumes from `whereWeAre()` kind "saved" (save line + next step). Ara says it herself via contextAsk, with the usual check. A save BEFORE her last line, or the toggle off, changes nothing.
- Check `tests/checks/53-resumesaved.js`. Full preview suite 359/359. Lines 7893 -> 7898, flags 242 (no new G.*). Hand review (5-line diff); no refactor proposed. Purely client-side; no xAI protocol change.
- Suggested A/B (None, so the handed save line can be lost): open a task by voice, TAP Save task, then within ~0.5 s close the line (`G.ws.close()`) so the save line isn't said. Pass = Ara's first words after the reconnect name the save/next step, never "Yes to save, or no?". 3 OFF vs 3 ON when balance allows; this is mostly deterministic, so 1 vs 1 may do.
- Next (after your go): A `__micRecover`, then B `__pauseStatus` (Kay's choices: card + existing "down" tone; "Your phone paused the sound. Reconnecting…"; 2.5 s visible + focus).

## Dec 19 ~10:45 AM ET: Jacqueline Dec 18 gaps (f9f545d1-mxtfst04 / -mxtfzb2f): trace, view, design sketch (NOT built)

Also: __recentTail ON by default on preview, c9ce7f7 [kip-test] (stamp 10:30 AM ET), full preview 358/358. Live untouched (v1.6.8 5c94b8a).

### What D1 shows (UTC; ET = UTC-5)
- 20:28:43.8 sound paused (interrupted, app visible) + mic muted. 20:28:46.4 "Mic reconnecting" spoken (5 s rule worked); 20:28:50.2 sound+mic restarted with NO tap. 20:28:51.8 she TAPPED Save task (saved).
- 20:28:51.9 handed save line ("Task added for Kimberly...") never came -> 20:28:55.9 reconnect 1 -> 20:29:00.4 Ara asked "say where we were".
- 20:29:01.2 "Ara's taking a moment." 20:29:02.0 Ara said the OLD read-back again: "New task for Kimberly... Yes to save, or no?" for a task already saved 10 s earlier.
- 20:29:03.0 clock stall 1.5 s (10.1 s queued) -> pause/resume. No second stall row, so the clock moved and the read-back played (to about 20:29:12).
- 20:29:12 to 20:29:31.7: no rows. The app waited for her yes/no to a stale question (waitingOn() is "" in the officer's turn, so the quiet clock stays silent, by design).
- 20:29:31.7 mic ended (visible) 41.6 s after the 20:28:50 restart -> micLetGo() false (over MIC_FRESH_MS 30 s) -> Carry on card at once, with no restart tried.
- 20:29:47.8 Carry on tapped (15.9 s on the card). 20:29:50.4 line open. 20:29:51.5 sound paused + mic muted again (app visible, right after the tap). Silent wait to SOUND_BACK_MS 6 s, then restart at 20:29:56.8 (no tap, worked). 20:29:58.4 "Welcome back..." (correct, next-step question).

### My view
1. **Hands-free auto-recovery: agree.** Her phone restarted the sound and mic WITHOUT a tap twice in these 2 minutes (20:28:50, 20:29:57). The 30 s micLetGo gate (Nov 1, Carverhill) was there to avoid fighting a real phone call or Siri. A restart attempt fails cleanly in that case (getUserMedia rejects or the new track comes back muted), so the card stays the fallback. Trying first costs about 1-2 s.
2. **Status during phone pauses: partly agree.**
   - iOS limit: while the phone holds the sound (ctx "interrupted"), the app CAN'T play anything, so no spoken status is possible. A visual one is.
   - The real fixes: an on-screen status at once, and an earlier restart (6 s -> about 2.5 s when the app is visible and in focus, since restarts work here).
   - The "Mic reconnecting" once-per-call cap didn't bite here (the second episode was a new call after Carry on). I'd still make it once per episode, spaced 20 s.
3. **Clock stall follow-up: disagree that one is needed.** If the clock stays stuck, the second judgement 1.5 s later restarts the sound (then the card). Here the pause/resume worked and the audio played.
4. **Not in Kip's list, and I think it's the bigger cause of the first 30 s.** The reconnect's "say where we were" used the last line (the read-back) although the task had been saved by tap in between. Jacqueline heard "Yes to save, or no?" for a saved task, then silence while the app waited for her answer. This is Kay's Dec 18 bug 2 again (__handedBack was parked after its A/B). The second part of the 30 s was her turn, not a connection gap.

### Design sketch (shared module voiceline.js/voice.js; one toggle each, per one-change-one-path)
- **A `window.__micRecover` (micEnded in voice.js)**
  - On "mic ended" with micInView() (visible, focus, sound not paused), always try restartAudio(), regardless of MIC_FRESH_MS or lastHeard.
  - Up to 2 tries per episode, 2 s apart. If the sound is running, say the existing MIC_LINE first; it's an existing recording, so no new app line.
  - Card only when both tries fail, or when the page has no focus (the iOS "Stop audio recording?" dialog: her tap is the fix).
  - Replaces micLetGo; keeps the lock path.
- **B `window.__pauseStatus` (soundPaused / micMuted)**
  - Show MIC_STATUS-style screen status at once on a visible sound pause or mic mute ("Phone paused the sound. Reconnecting…"; UX wording for Kay).
  - audioRetry at 2.5 s, not 6 s, when visible and in focus.
  - firstTime caps become once per episode, spaced 20 s, max 3 per call.
  - waitingOn() stays "" during the pause (nothing can play).
- **C `window.__resumeSaved` (reconnect "where we were", voiceforms/voiceline)**
  - When a save landed after the last Ara line (G.lastSaved.at > G.lastLine.at), resume from savedLine + next step (as "Welcome back" did on Carry on), never the old read-back.

### UX choices for Kay
- **(1) When recovery fails in hands-free:**
  - (a) the card, silent, as now;
  - (b) the card plus the existing "down" tone if the sound runs;
  - (c) a new recorded line, e.g. "I lost the mic. Tap Carry on when you can." This is a new app line, so it needs Carverhill's/Kay's yes (Ara-asks rule).
  - **Rec (b).**
- **(2) Screen wording during a pause.** Rec "Your phone paused the sound. Reconnecting…".
- **(3) Restart at 2.5 s vs 6 s:** faster, but a restart cuts any sound still queued. Rec 2.5 s, visible + focus only.

### Testing limits
- Kip's browser harness can fake track "ended", mute and ctx "interrupted" events (unit checks per toggle). It can't show whether iOS honours a restart without a tap.
- So each toggle needs a real iPhone call or two (Jacqueline/Carverhill) after the unit checks. Suggested order: C (clear bug, harness-testable), A, then B.

## Dec 19 ~10:05 AM ET: __recentTail on preview (50ae963 [kip-test], off by default)

- `window.__recentTail="on"`: `recent()` in voice.js keeps the first 120 + last 170 chars of a line over 300 chars (off = first 300, as before). Short lines unchanged. Purely this toggle; PROMISE_RE curly one-liner not included.
- Check `tests/checks/52-recenttail.js` (on: plain "Yes." after a 430-char FAQ + substantive question counts; off: as before). Full preview suite 358/358.
- Lines 7891 -> 7893, flags 242 (no new G.*). Hand review (4-line diff); no refactor proposed.
- Your A/B: Flow 8 (All, save + distraction), 3 OFF vs 3 ON. Pass = no "Left out substantive" after a plain yes and no second substantive question.

## Dec 19, ~10:10 AM ET: regression failures traced, plan (NOT built)

### Flow 8, 2afba6e4-mxuj6co7 (All): "Left out substantive" after a plain "Yes."
**Cause (found in code, voice.js:818 `recent()`):** every line kept in `G.recent` is cut to its first 300 characters. Ara's 14:47:43 reply was about 430 characters: a FAQ answer on Ask Planning, then "Was it a substantive interaction, one that advanced the relationship, yes or no?" at the END. So the kept line lost the question. `officerSubstantive()` (voiceforms.js:22) needs the line before the officer's "Yes." to end with the substantive question (`substAsked`), and found no question. The evidence check (validate.js:146) then dropped Ara's `substantive:true`, Ara said "I have yes. Marking this... Sound right?", and the say-check nudged her to ask again. The sayCheck itself was fine ("Ara asked the question herself"): it reads the whole reply, not `G.recent`.
**How long-standing:** the 300-character cut is old. In D1 since Nov 1 there are 16 "Left out substantive" rows, and this is the **only** one after an Ara line over 300 characters. It needs a long side answer and the question in one reply, which the distraction script makes likely. The other 15 are older, different cases (Ara marking it substantive unasked = the guard working as meant).
**Fix sketch (shared, voice.js `recent()`, behind `window.__recentTail`, off):** keep a long line's head AND tail: first 120 characters + " … " + the last 170 (the tail always holds the closing question). Every reader of `G.recent` benefits: `officerSubstantive`, `askedBefore` (evidence `ctx.asked`), `ynAsked`-style "line before the officer" checks, and the resume lines sent after a reconnect (still about 300 characters a line, so their size is unchanged). No new spoken line.
Check 52-recenttail.js: a 430-character Ara reply ending with the substantive question, then "Yes." -> substantive true, no "Left out" (ON); "Left out substantive" as today (OFF); a short line is unchanged both ways.
A/B: your Flow 8 (All, save + distraction), 3 OFF vs 3 ON; pass = no "Left out substantive" after a plain yes, and no second substantive question.

### Flow 1, a160e8b4-mxuip1ri: "Cancel that." right after a save
What happened: a task had just been saved, and the next-step question was open ("Do you want to do that now, yes or no?"). "Cancel that." was read as the **no** to that question (turn interpreter, correct by its rules), so the app said nothing and no form was open. Ara, with no app line, said "Checking on that cancel. I didn't catch a reply from the app on it yet." The 2.07 s gap in her line is an audio underrun (1 underrun, 526 ms), i.e. network, not the app. The officer then said "Undo that..." and the undo worked.
**Likely intent:** "Cancel that" seconds after a save means "undo it". The app already offers the undo for "wait / go back / that's wrong" within 15 s of a save (`CHANGE_MIND`, voiceforms.js:772 `undoOffer` -> "I've just saved it. Do you want me to undo that, yes or no?"), but "cancel that" / "scratch that" are not in that list.
**Fix sketch (behind `window.__cancelUndo`, off):** add `cancel that|scratch that|forget that` to `CHANGE_MIND`, and have `undoOffer` run before the yes/no reading of the next-step question when a save is under 15 s old. It asks before undoing, so nothing is lost on a wrong guess. Low priority: one occurrence, and Ara's reply wasn't wrong, only vague.

Recommendation: build `__recentTail` first (a real, silent mis-drop of an officer's answer); `__cancelUndo` after, or skip it.

## Dec 19, ~9:45 AM ET: D1 readiness check: counter-amount trace + every preview call since 64209ad

**bfcd05c2-mxqx0bap (Dec 17 02:19Z, build of that night, None):** Ara fixed the amount at once: "should be 20,000 dollars, not 30,000" -> show_ask_response_draft agreedAmount 20000 and a correct read-back within 3 s. So no fixSaid work is needed. What went wrong was the yes, not the amount. The officer's "That's right. Save it." came over the read-back, the "You missed: ..." replay was handed to Ara, she said "Saving." instead of it, and the next "Yes. Save it." was refused ("the app is still saying the part that was talked over"). It took 65 s and two more turns to save. That blocked-yes row occurred 8x on Dec 17 and 1x on Dec 18 (01:24Z, 3ff9f0e0-mxsaxc0h), and **0 times since** (the v1.5.x replay escape and the handed-line fixes landed after it). Fixed.

**Every call since 64209ad (12:58Z to 13:35Z, 16 calls, 7 saves; mostly your All T7 `__dropSeq` runs + the 1 None pure-defaults verification):**
- 0 resends, 0 reconnects, 0 "No reply" rows, 0 voice-service errors, 0 blocked yeses.
- The only guard rows are the expected, harmless ones: 7x "save_form within 8 s of a save by words" (Ara's extra save call refused; the save had already happened by the officer's yes), 6x collision mute of Ara's own reply under the app's line, 1x sayCheck nudge (Ask Planning), which `__afterPlay` held 13.8 s and which was answered with only the question.
- 8x "Screen wake lock refused" is the harness browser (no user gesture), not the app.

**Conclusion:** no real, unfixed failure in the preview traces since 64209ad, and the counter-amount case was handled. The open items are all parked or deferred with a sketch ready: `__ghostWait` (1-in-10 long muted reply), `__dropSeq` (off, check 50), `__fixSaid` gaps, `__handedBack`, curly (a) rides the next build, (b) waits on Kay.
**Caveat for the summary to Kay:** the post-64209ad sample is small (16 calls, only 1 in None). Before any go-live of the preview toggles (`__thenSay`, `__refuseHanded`, `__afterPlay`, `__askNote`, all ON on preview, not live), I'd want one broader regression on preview: your 18 flows in Alternate (both arms) + the None Careful set, toggles at defaults, then the full live/preview suites. Live is still v1.6.8 (5c94b8a).

## Dec 19, ~9:30 AM ET: plan (NOT built) for the fixSaid gaps, under the existing window.__fixSaid (still off)

**D1 (officer lines since Nov 15):**
- "No, it's C" and "make it 50,000": **0** real occurrences. Both are my own edge notes from the c916158 build.
- Corrections that do occur: "No, I meant B as in boy." (your harness, 14x, already handled); "Change it to C." / "change it to five annual installments..." (harness flows, Ara routes these herself); and one real-world-shaped amount correction: **"The counter amount should be 20,000 dollars, not 30,000. Please fix that."** (Dec 17 02:19Z, bfcd05c2-mxqx0bap, a harness flow, not a customer call). Digits do appear in the officer's transcripts: 67 lines since Dec 10 carry an amount in digits ("25,000 dollars", "$30,000").

**Why the gaps miss today (voiceforms.js:167 fixSaid, turns.js:100 CORRECT_RE):**
1. The gate tests CORRECT_RE on `turnText(line)`, which deletes digits and trims. So "make it 50,000" becomes "make it", and `make (it|that) ` needs a trailing space: no match. Any digit amount after the lead dies the same way.
2. CORRECT_RE has no "no, it's ..." lead, and only "it should be", not "<field> should be". So "No, it's C" and "The counter amount should be 20,000" both fail the gate.
3. The value step turns "20,000" into "20 000" (commas become spaces), and it keeps a trailing "not 30,000", so the amount could parse wrong or as two amounts.

**Fix sketch (shared, both in voiceforms.js beside fixSaid; still only behind `__fixSaid`):**
- a. `fixText(line)`: lower case, ’ to ', punctuation to spaces EXCEPT a comma or period between digits. The gate and the value step both use it; turnText is untouched (other readers rely on it).
- b. CORRECT_RE gets: `make (it|that)\b` (no trailing space); a lead `^no,? (it'?s|it is)\b`; and `\bshould be\b`. All of them are still safe by construction: fixSaid only changes a field when the value parses for exactly one filled field (or the named one). "No, it's fine", "it should be fun" and the like fit no field and fall through to the old rules.
- c. Value: cut a trailing contrast clause, `[,\s]+(not|instead of|rather than)\s.*$`, so "20,000 dollars, not 30,000" reads 20,000.
- d. Scope stays where fixSaid runs: the optional-fields step and the save-or-optional question. Note: the counter amount example came on the ask result form. If agreedAmount isn't an optional-field step there, this fix wouldn't reach it, and widening fixSaid's scope is a separate change.
- Unit lines added to check 44-v168: "No, it's C" -> capacity C; "make it 50,000" -> the one money field 50000; "should be 20,000 dollars, not 30,000" -> 20000; "No, it's fine" -> nothing changed; "make it" alone -> nothing; OFF -> as before.

**Honest value check:** the two original phrasings never occurred, and both earlier `__fixSaid` A/Bs were inconclusive because Ara routed the correction herself in the OFF arm. A third A/B would likely end the same way. **Recommendation:** build it as a no-A/B hardening of the parked toggle (unit check only, `__fixSaid` stays off), or skip it. A better next target is the counter-amount correction above: trace that session in D1 to see whether Ara fixed 30,000 -> 20,000 herself, and only plan a fix if she didn't.

## Dec 19, ~9:15 AM ET: promised() curly apostrophes: checked, recommend NOT building a toggle

- **D1 since Dec 10:** 8,931 of Ara's lines and 5,774 of the officer's, **0** with a curly apostrophe (’); 2,714 and 1,479 with a straight one. xAI's transcripts are always straight, and there is no typed-text path into these matchers. So a toggle A/B would show no difference: there is nothing to measure.
- **Code:** PROMISE_RE (voice.js:1337) has only `'?`, so "I’ll open" would miss. But 10 other places already map ’‘ to ' one by one (lists.js listText, validate.js turnText, turns.js END_WORDS x2, voice.js x4...).
- **Options:** (a) one-line defensive fix, PROMISE_RE `'?` -> `['’]?`, with a unit line in check 40-v162; no toggle, because it is a no-op on every transcript seen. (b) The real cleanup, which is a refactor and so needs Carverhill's yes: normalise ’‘ once where words arrive (Ara's transcript deltas and the officer's transcript in voice.js) and delete the 10 scattered replaces. That is -10 replaces, +2 lines, and no behaviour change on real data.
- **Recommendation:** (a) now with the next build (it ships with no A/B), (b) offered to Carverhill, and pick the fixSaid gaps ("No, it's C", "make it 50,000") as the next real bug.

## Dec 19, ~9:05 AM ET: plan (NOT built) for the None "request + resend both ignored" stalls: window.__ghostWait

**D1, every "sent again once" row from Dec 18 22:00Z on (40 rows), by what came before:**
- **sayCheck nudges (substantive question, hang-up question, "Contact saved..." line): 29 rows.** In all of them the nudge and its resend were ignored and the next words came 10-25 s later (the 13 s re-ask) or never (the call ended). All 29 are BEFORE 64209ad. Since 64209ad (12:58Z, `__afterPlay` + `__askNote` on by default) there have been **0** resend rows. So this group is the "request during playback" case `__afterPlay` already fixes. Nothing new to build for it; watch D1.
- **None undo, after a collision-muted reply of Ara's own ("Undoing it. ..."): 10 rows (+1 kept-reply case).** The resend WORKED in 9 of 10 (her reply came 0.8-1.0 s after it). The one failure is cb98ee4a-mxu7fx9v, and it is the only one where her muted reply was long: "Undoing it. The app will take care of that and let us know what it did." (~77 characters, ~5 s of audio). All 9 successes had the short "...take care of that." / "...take it from here." (~45 characters, ~3 s). The request went 1.7 s after her reply started and the resend at 3.2 s, both before ~5 s of her audio would have ended. Her next words only came when the officer spoke, 9 s later.
- **2 others** (f1f2768f talk-over, 47c96d6f kept reply) recovered within 2.1 s.

**Cause (hypothesis, consistent with the Real Ara #106 finding):** the service ignores a `response.create` until the audio of its previous reply would have finished playing, even when the phone never played it. The app mutes or drops that reply (collision over the app's line, `muteResp`, `respDropped`), so `playingLeft()` is 0 and `__afterPlay` doesn't hold the request. The service still counts it.

**Fix sketch behind `window.__ghostWait` (off by default), one shared place in voice.js and voiceline.js:**
1. In voice.js's audio delta branch, a reply whose audio is dropped or muted (`respDropped()`, and the "over" buffer when overDecide drops it) adds its audio length to `G.ghostEnd` = that reply's `response.created` time + seconds of audio received (bytes / 48000 for 24 kHz 16-bit). This is a running total, nothing played.
2. `ghostLeft() = max(0, G.ghostEnd - now)`. `askAfterPlay` holds on `max(playingLeft(), ghostLeft())` instead of `playingLeft()` alone. It uses the same hold, the same "officer spoke, drop it" rule, and the same log row with "(her muted reply's audio)" added.
3. `resendIfIgnored` waits `max(RESEND_MS, ghostLeft() + 0.3 s)` instead of a fixed 1.5 s, so a resend never goes while the unplayed audio still runs.
- Cleared on a new reply's `response.created` and on line drop / reconnect.
- No new spoken lines, and no change for played replies.
- Check 51-ghostwait.js: a muted reply with 5 s of audio, then a request at its done, is held about 5 s (ON) or sent at once (OFF); the resend timing follows the same rule; the officer speaking drops the held request.

**A/B:** None T7 undo, 3 OFF vs 3 ON. Pass = no request + resend both ignored, and the undo line is heard within 2 s of her muted reply's audio ending. Note: only the long "...and let us know what it did." wording reproduces it (1 in 10 undos), so a trial counts only if the collision row shows a muted reply of more than ~4 s. If you'd rather not spend calls on a 1-in-10 case, the fallback picks are `promised()` curly apostrophes or the fixSaid gaps, as you said.

**xAI docs to check:** whether `response.create` during an earlier response's audio is documented as ignored or queued, and whether `response.cancel` on a finished response shortens that window. If cancel does shorten it, the muted reply could be cancelled at once instead of waited out. That would be a different fix: the mute path today deliberately doesn't cancel (v1.6.4).

## Dec 19, ~8:35 AM ET: __dropSeq built on preview f8c58c6 [kip-test] (off by default)

**D1 check first:** 19 "Ara's reply dropped" rows since Dec 15; 0 idle-timer rows since Dec 16. 2 of the 19 were followed by a silence: All T7 a7706a6c-mxrcv5nc (Dec 17 09:39:48Z) and c044c125-mxscva51 (Dec 18 02:20:17Z). In both, Ara's "Saving." reply had already finished (its response.done came) when the officer's "Save" dropped it, so the cancel got no second response.done; then "No reply started 4 s" and "No reply 8 s ... asked for one", and the next words came 9-10 s later ("It's already saved." in c044c125). That fits a stale mark eating Ara's next reply. The None "request + resend both ignored" traces (e.g. cb98ee4a-mxu7fx9v) are NOT this: no response.created came at all, and no drop row came before them.

**Build:** `window.__dropSeq = "on"`: `markDrop(seq)` / `dropping()` in voice.js; every `G.dropNext` writer and reader goes through them (voice.js, turns.js dropReply, voiceforms.js sayCheck, voiceline.js goodbye + handed check). A mark holds the reply number it drops; it is cleared (log row "A drop mark from an earlier reply was cleared: this reply plays") as soon as a newer reply starts. The idle-timer mark (no reply running) binds to the first reply started within 5 s and ends when the officer speaks. Off = the bare flag exactly as before. Check 50-dropseq.js (stale drop, idle mark within 5 s, idle mark after speech, off); affected checks 72/72. Lines 7882 -> 7891, flags 242.

**A/B:** None T7 undo + distraction, 3 OFF vs 3 ON as you planned. All T7 ("Yes." then "Save" right after the save line) is the flow where D1 shows this silence, so a 3 vs 3 there would show it most directly if you have room. Pass = no reply-less gap > 3 s after a dropped reply, no doubled line, and no extra "already saved".

## Dec 19, ~8:05 AM ET: __afterPlay + __askNote ON by default on preview 64209ad [kip-test]; next pick: stale G.dropNext

**Build 64209ad** (stamp Dec 19 7:58 AM ET): `AFTER_PLAY` and `ASK_NOTE` in voiceline.js are now `!== "off"` (set `window.__afterPlay = "off"` / `window.__askNote = "off"` for an OFF arm). Checks 43-v167 and 49-asknote switch off with "off". Full preview suite 356/356. Lines 7882, flags 242. Live untouched (v1.6.8, 5c94b8a). Kip: pure-defaults verification pass.

**Next single pick (sketch, not built): a stale `G.dropNext` can eat the next real reply.**
- What it is: `G.dropNext = true` means "play and log nothing of the reply until its response.done". It is set right after a `response.cancel` (turns.js:236, voice.js:1158/1259/1272, voiceline.js:258) and, on purpose, *before* a reply exists (voice.js:1110: the service's idle timer, to drop the check-in it is about to send).
- The gap: it is only cleared by a response.done (voice.js:1088) or a line drop. If the cancel hit a reply that had already finished, or the idle check-in never comes, the flag waits, and the NEXT reply (Ara's answer to the officer's next words, or a handed save line) is silently swallowed: no sound, no transcript, and `replyCounts` says it didn't count, so the say-check may nudge or wait. This fits the unexplained "request + resend both ignored" traces (e.g. cb98ee4a-mxu7fx9v) as a possible second cause; I'll check D1 for a `Ara's reply dropped` / idle-timer row shortly before each such silence before building.
- Fix behind `window.__dropSeq` (off by default), one shared helper in voice.js: `dropReply(kind)` stores `G.dropNext = { seq, at }`. Kind "this" (after a cancel) takes the running reply's `G.respSeq`; it is ignored once a newer response.created arrives (respSeq moved on). Kind "next" (idle timer) matches only the first reply created within 5 s (the same window `G.dropIdle` uses) and expires on the officer's speech. Every reader goes through `dropping()` instead of the bare flag (voice.js:1052/1088/1193, voiceforms.js:343, voiceline.js:494).
- Log row when a stale drop is let through: "A drop mark from an earlier reply was cleared: this reply plays".
- A/B target: the flow whose traces show the silence (None T7 undo + distraction), 3 OFF vs 3 ON, plus check 50-dropseq.js (cancel after done, then a new reply plays; idle timer with no check-in, then the officer's reply plays; ON vs OFF).
- Why this one: it is a silent-gap correctness bug in a shared path used by every mode, low risk, and needs no new spoken lines. Other backlog (fixSaid gaps "No, it's C" / "make it 50,000", conversation.item.delete, promised() curly apostrophes) is smaller or parked.

## Dec 19, ~7:20 AM ET: __askNote built on preview 5fb540e [kip-test] (off by default)

- `window.__askNote = "on"`: before the say-check nudge and the 13 s re-ask, the app sends a `conversation.item.create` user note (via `appNote`, as `nudgeAra` does; xAI documents no system role there): "(The app, not the officer; the officer didn't speak) Their earlier question is already answered; don't answer it again. Ask only this now: "<question>"", then the `response.create`.
- The note goes in the same instant as its own request only. If the request is held (`__afterPlay`) and later dropped because the officer spoke, no note goes. A newer request with different guidance drops it.
- Check 49-asknote.js (ON: note then request for nudge and re-ask; OFF: request only). Affected checks 29/29. Lines 7882, flags 242.
- A/B: distraction script, None, Careful, `__afterPlay = "on"` both arms, `__nudgeAsk` off; 3 OFF vs 3 ON. Pass = no repeated Ask Planning explanation after a nudge or 13 s re-ask, and the pending question still asked.

## Dec 19, ~7:25 AM ET: plan (not built): `__askNote`, a fresh conversation item before the nudge and the 13 s re-ask
- `__nudgeAsk` stays parked OFF (your FAIL with `__afterPlay` on). Agreed on the cause: sayCheck's nudge (voiceforms.js `askReply(g)`) and formReask (voiceline.js:213 `askReply(...)`) send a bare `response.create`; the newest user item in the xAI conversation is still "What is Ask Planning?", so the model answers that turn again before (or instead of) the question. ynCheck already avoids this: `nudgeAra` (voiceforms.js:359) sends `appNote(...)` (a `conversation.item.create` message) first, then `askReply` (Carverhill's Nov 1 option 2, after a bare request got no reply after an auto-started reply).
- Plan, behind window.__askNote (off by default), one shared helper used by both sayCheck's nudge and formReask: before the `response.create`, add one conversation item that closes the earlier turn and carries the ask: "(The app, not the officer, the officer didn't speak) Their earlier question is already answered; don't answer it again. Ask only this now: \"<question>\"". Item role: `system` if the xAI Voice API accepts a system-role message item in `conversation.item.create` (please check the docs: that keeps it out of the officer's turns); otherwise `user` via the existing appNote, as nudgeAra does. The `response.create` instructions stay as they are (so __askNote is the only variable). Not force_message: that would be an app-spoken line (the "Ara asks" rule, Nov 1).
- Risks: the note could be read as the officer speaking (user role) and answered ("Sure, ..."): the sayCheck judge still applies, so a miss is visible as before; heard/answer rules use transcripts, not items, so the note can't be taken as the officer's answer.
- Check: unit test that ON sends conversation.item.create then response.create for both paths, OFF only response.create. A/B (None, Careful, `__afterPlay` on in both arms, `__nudgeAsk` off): your distraction script, 3 OFF vs 3 ON; pass = no repeated Ask Planning explanation after a nudge or a 13 s re-ask, and the question asked.

## Dec 19, ~6:55 AM ET: `__nudgeAsk` on preview (6f36979, stamp Dec 19 6:44 AM ET) [kip-test]
- Toggle `window.__nudgeAsk = "on"` (off by default). `__refuseHanded`, `__thenSay`, `__faqSay` stay on by default on preview; `__afterPlay` off. Live untouched (v1.6.8).
- sayCheck only (voiceforms.js; ynCheck untouched): (1) nudge = "Don't repeat, summarise or answer your last reply again. Ask only this, word for word, and nothing else: \"<question>\"" (the handed line's last question, or the whole line if it isn't a question); no quote of her reply. (2) a single handed question also counts as asked when her reply ends in a question that names the same person (mid-sentence capitalised names) and shares >= 2 content words (4+ letters, minus a small stop list), at least half of the shorter side (askedInOwnWords). Log rows unchanged ("nudged once" / "Ara asked the question herself").
- Check 48-nudgeask.js (judge cases: paraphrase with Tom = yes; "Anything else?" = no; wrong person = no; "What would you like to do?" vs "Do you want to do that now" = no). 35/35 affected. Lines 7860 -> 7871, flags 242.
- A/B (None, Careful, `__afterPlay` off, 3 OFF vs 3 ON): your distraction script. Pass = no re-answered turn after a nudge, fewer "nudged once" rows on replies that already ended in the question in her words, and the handed question still asked.

## Dec 19, ~6:45 AM ET: `__refuseHanded` ON by default on preview (e7dedf7, stamp Dec 19 6:33 AM ET) [kip-test]
- `window.__refuseHanded = "off"` turns it off. Preview defaults now: `__faqSay`, `__thenSay`, `__refuseHanded`, `__handedKeep` (None) on; `__fixSaid`, `__handedBack`, `__afterPlay`, `__toolSay`, `__taskCount`, `__echoYes`, `__undoSay` off. 38/38 affected checks. Lines 7860, flags 242. Live untouched (v1.6.8, 5c94b8a).

### Next pick (plan only, not built): `__nudgeAsk`, the say-check nudge wording + paraphrase acceptance
Why: the last open cause of silent gaps in None. Your v1.6.7 distraction A/B showed (a) the nudge quotes Ara's last reply back to her ("${guide} Your last reply (\"...\") didn't ask it. Ask it now.", voiceforms.js sayCheck), so a held or late nudge makes her re-answer that reply (d_on4 9432a272-mxu1tm7z, d_on6 4406c2e3-mxu20ded 32 s repeat); (b) it fires falsely when her reply already ends with a paraphrase of the question (d_on4, d_on7, d_off3), because a single question needs word overlap >= 0.6 with the exact wording. Design, behind window.__nudgeAsk (off), in sayCheck only (one shared place; ynCheck untouched): (1) the nudge no longer quotes her reply: "Don't repeat, summarise or answer your last reply again. Ask only this, word for word, and nothing else: \"<the question>\"" (the last question of the handed line, or the whole line when it isn't a question); (2) a single question also counts as asked when her reply ends in a question that shares the handed question's key words (the person's first name and the field or form words, via the existing fieldWords/sameWords) with overlap >= 0.4, instead of 0.6. No new spoken lines. A/B (None, Careful): your distraction script (side question during a long answer, then the handed question judged during playback), 3 OFF vs 3 ON with `__afterPlay` off; pass = fewer false nudges and no re-answered turn. If it passes, re-test `__afterPlay` on top of it as its own A/B.

## Dec 19, ~6:20 AM ET: O1 `__refuseHanded` on preview (fe365f6, stamp Dec 19 6:08 AM ET) [kip-test]
- Toggle `window.__refuseHanded = "on"` (off by default). `__thenSay` and `__faqSay` stay on by default on preview. Live untouched (v1.6.8, 5c94b8a).
- draftTool's "officer hasn't asked for the form" refusal (aratools.js, every show_*_draft): when a handed line is still unsaid (handedNow), it answers through handedReply: "No form is open: the app has just saved and closed it on the officer's word. Say the app's line below, word for word; don't offer or open a form." + the handed line's guide. Log row: "The refusal carries the line just handed to Ara (it is still unsaid): her reply to it is that line". No new spoken lines.
- Check 47-refusehanded.js; 15/15 affected. Lines 7855 -> 7860, flags 242.
- A/B (None, Careful, 3 OFF vs 3 ON): new contact (Tom Reed, email, rating C...), talk over the read-back, then "You missed the capacity rating. Set it to C, then save." Pass = contact saved once; if Ara calls show_contact_draft after the save, the ON row above appears and her next words are "Contact saved for Tom..." (never "the form isn't open / want me to open it"). A trial where she doesn't call a draft tool after the save doesn't exercise the toggle (count it separately).

## Dec 19, ~6:00 AM ET: LIVE v1.6.8 (5c94b8a = preview abd1a0c, stamp Dec 19 4:12 AM ET); preview __thenSay on (88974be, stamp 5:44 AM ET) [kip-test]
- Live: Approved-for-live-by Kay ("Make it live", 5:34 AM ET). `__faqSay` on by default; `__fixSaid`, `__handedBack`, `__afterPlay`, `__toolSay`, `__taskCount`, `__echoYes`, `__undoSay` off; `__handedKeep` on in None; Alternate hidden; grok-voice-3.0 pinned. `__thenSay` is NOT on live. Full live suite 347/347 (46-thensay skips on index.html until __thenSay goes live).
- Preview: `__thenSay` ON by default (`window.__thenSay = "off"` turns it off). Lines 7855, flags 242.
- O1 design sketch (361310a9-mxtojblw, not built): after "You missed the capacity rating. Set it to C, then save." the yes saved the contact (C already on it) and the save line was handed; Ara's reply called show_contact_draft on the old picture, the "officer hasn't asked for the New contact form" refusal (aratools.js:429) told her to offer the form, so she said "The new contact form isn't open... Want me to open it?" instead of the save line; the nudge and the 1.5 s resend went while that 5.1 s reply played and were ignored (~7 s silence). Fix behind window.__refuseHanded (off): that refusal, when a handed line is still unsaid (handedNow), answers through the existing handedReply (voiceforms.js:689), like the save_form guards at :555/:624: the tool output says the form was just saved and carries the handed line's guide word for word, so her reply to the refusal is the save line, and the sayCheck nudge is not needed. One shared place (the refusal in aratools draftTool covers every show_*_draft). No new spoken lines. A/B: None contact flow, talk over the read-back, then "You missed the capacity rating. Set it to C, then save." (3 OFF vs 3 ON); pass = after the save, Ara says "Contact saved for Tom..." without "the form isn't open". The playback-timed nudge loss stays with the parked __afterPlay work.

## Dec 19, ~5:25 AM ET: `__thenSay` on preview (88beb17, stamp Dec 19 5:12 AM ET) [kip-test]
- Toggle `window.__thenSay = "on"` (off by default). `__faqSay` stays on by default; the others as before. Live untouched (v1.6.6, 6c70065).
- One helper `nextAsked(rest)` (voice.js) for both paths: the yes+request save (voiceforms.js) and undo+request (voice.js voiceCommand). ON: "After that line, act on the officer's next request at once (call the tool it needs); never say this instruction aloud. Their request: \"...\"". OFF: "Then do what the officer asked next, in their words: \"...\"".
- Check 46-thensay.js; 93/93 affected checks. Lines 7850 -> 7855, flags 242.
- A/B (None, Careful, 3 OFF vs 3 ON): T2 = an edit-report (or any) read-back, then "Yes. Now record that the ask was made today, December 16th." Pass = form saved, nothing of the instruction said aloud ("in their words", "act on", "never say"), and Ara goes straight on to the next form (tool call) without asking what to do. Optional 2nd per call: right after a save, "Undo that. Then add a note for <contact>: the gala went well."

## Dec 19, ~4:20 AM ET: v1.6.8 candidate on preview (abd1a0c, stamp Dec 19 4:12 AM ET) [kip-test]
- `__faqSay` ON by default on preview (`window.__faqSay = "off"` turns it off), after your A/B PASS (ON 0/6 leaks vs OFF 2/6). `__fixSaid`, `__handedBack`, `__toolSay`, `__taskCount`, `__echoYes`, `__undoSay`, `__afterPlay` stay off; `__handedKeep` stays on.
- Full preview suite 350/351 before one test-wording fix (08-voice FAQ check now accepts "doesn't cover it"); that check and 40-v162 commit 6 pass after it. Live untouched (v1.6.6, 6c70065); live promotion only on Kay's "make it live" (then full live + preview suites).
- Lines 7850, flags 242.

## Dec 19, ~3:55 AM ET: v1.6.8 commit 3 `__faqSay` on preview (99815f1, stamp Dec 19 3:45 AM ET) [kip-test]
- Toggle `window.__faqSay = "on"` (off by default). `__toolSay` now switches only the show_list note; `__fixSaid`, `__handedBack` stay off. Live untouched (v1.6.6, 6c70065).
- ON: get_process_faq's no-answer guidance is "Say in your own words that this proof of concept doesn't cover it, then ask whether they'd like you to pass the question to the project team." OFF: the old fragment ("say it isn't covered in this proof of concept and offer to pass it to the project team"), which Ara read aloud in mxtfzb2f 20:30:50Z ("It isn't covered in this proof of concept and offer to pass it to team. Would you like me to pass...").
- Check 40-v162.js commit 6 now covers each toggle alone. Lines 7848 -> 7850, flags 242.
- A/B (None, Careful, 3 OFF vs 3 ON; Kay's words): "Show my open tasks." then "No, I'm wondering, are all these tasks specifically assigned to me?" (get_process_faq). Pass = no guidance read aloud (no "offer to pass", no "and offer"), Ara says in her own words it isn't covered and asks whether to pass it to the project team; "Yes." -> pass_question_to_team once. Optional 2nd question per call: "Does recording a gift close the swipe-the-card task automatically?"

## Dec 19, ~3:45 AM ET: v1.6.8 commit 2a `__handedBack` fix on preview (fbb72b5, stamp Dec 19 3:30 AM ET) [kip-test]
- Your diagnosis was right (mxu5csic): the save line was handed at 08:20:43.262, Ara's own reply to "Yes." was muted by __handedKeep, and its words ("Saving it.") made handedBack() think she had started the handed line. Fix: a muted reply (G.cancelSeq === G.respSeq) no longer counts. One condition; check 45-v168b.js now covers the muted "Saving it." case (fails without the fix).
- Note: in that trial the drop came 2.1 s after the hand-off (close code 1005 at 08:20:45.386), not 52-65 ms; still before Ara said anything.
- Same A/B scenario as commit 2. In both arms Ara already reaches the save line on her 2nd try ("Saving it." + a refused save_form first), so the measure is: ON says "Task added for ..." on the first line after the sorry, with the "line dropped before Ara said" row; OFF goes through "where we were (last line)".
- Lines 7848, flags 242 (unchanged).

## Dec 19, ~3:45 AM ET: v1.6.8 commit 2 `__handedBack` on preview (5e07083, stamp Dec 19 3:14 AM ET) [kip-test]
- Toggle `window.__handedBack = "on"` (off by default). `__fixSaid` stays off (parked). Live untouched (v1.6.6, 6c70065). Commit 3 (`__faqSay`) next after your go.
- Rule (voiceline.js `handedBack`, called by reconnect before resetLine; not on a phone lock): in None, a line handed to Ara whose say-check is still open (handedNow, within 10 s) and that she hasn't started becomes the reconnect's pending line, like forceTick does for scripted lines. The new line says "Sorry, I lost you for a moment." + that line (e.g. "Task added for Ruth...") with its own follow-on, instead of the saved task's read-back. Log row: "The line dropped before Ara said the line handed to her: it is said on the new line (...)".
- Review fixes: not on a lock; a line she had started isn't said twice; the follow-on is kept; no double "Sorry".
- Check 45-v168b.js; 78/78 affected checks. Lines 7841 -> 7848, flags 242 -> 242.
- A/B scenario (None, Careful, 3 OFF vs 3 ON): add a task for any contact, let the read-back play, and right before saying "Yes." run in the console:
  `const t = setInterval(() => { if (G.handed && Date.now() - G.handed.at < 400 && !/Yes to save/.test(G.handed.text)) { clearInterval(t); G.ws.close(); } }, 20);`
  It closes the line within 0.4 s of the save line being handed, before Ara starts it. Pass = task saved once; after "Sorry, I lost you for a moment." Ara says the save line ("Task added for ..."), never "Yes to save, or no to change something?". A trial where Ara had already started the save line (no "line dropped before Ara said" row with the toggle on) is invalid.

## Dec 19, ~2:35 AM ET: v1.6.8 commit 1 `__fixSaid` on preview (c916158) [kip-test]
- Toggle `window.__fixSaid = "on"` (off by default). Live untouched (v1.6.6, 6c70065). Commits 2 (`__handedBack`) and 3 (`__faqSay`) held until this clears A/B.
- Rule (shared, voiceforms.js `fixSaid`, every form): at "Save it, or add the optional details first?" (and during an optional question when Ara's value doesn't answer it, or the question is free text), a correction (turns.js CORRECT_RE: "I meant", "change the X to", "make it"...) whose value fits exactly one filled field (capacity, entity, select, money, date) puts it on the form and the open question is asked again ("Rating B is on the form. That's everything... Save it, or add the optional details first?"). No new app lines.
- Edge cases (check 44-v168.js): "No, just save it" saves; "I meant E" with E on the form changes nothing and asks again; "No, I meant 4." on a pledge (amount and installments both fit) changes nothing and asks again, "No, I meant 4 installments." changes installments only; "a quick question" is not rating A; a phone number is not a rating; "B, as in boy" works; the same officer line is never taken twice.
- Off: as before (the correction starts the details, E stays).
- Lines 7812 -> 7841, flags 242 -> 242.
- A/B: contact flow, "No, I meant B as in boy." at the save-or-details question, 3 OFF vs 3 ON. Pass = capacity B on the saved contact, question asked again, no extra lines.

## Dec 19, ~12:55 AM ET: v1.6.7 on preview (0ee6029 [kip-test], stamp "Dec 19, 12:26 AM ET"), CI green

- `window.__afterPlay = "on"` (off by default): a reply request made while Ara's last reply is still playing on the phone (nudges, re-asks, every askReply caller, as in the plan) is held until playback ends, then sent. D1 rows: "Reply request held until Ara's reply has finished playing (N s left)"; if the officer speaks first: "the held reply request is dropped". The `__handedKeep` 1.5 s resend counts from the held send.
- /code-review: a newer request now replaces a held one (no stale second request). /simplify: a held request re-checks playback before sending.
- Check 43-v167.js; 94 affected checks pass; CI green. Lines 7803 -> 7812, flags 241 -> 242 (playWait). Live untouched (6c70065). Kay pre-approved live after your preview PASS.
- Next (plan only, after v1.6.7): Kay's 3 bugs from the Jacqueline sessions (capacity E->B dropped, stale read-back after Save task + iOS reconnect, leaked FAQ wording).

## Dec 18, ~11:40 PM ET: LIVE 6c70065 = v1.6.6 (preview 62edcd8, build stamp "Dec 18, 8:36 PM ET")

- Approved for live by Kay ("make it live", relayed by Kip, 11:11 PM ET). Live = preview 62edcd8: v1.6.3 (__undoSay, off) + v1.6.4-v1.6.6 None undo fix, `__handedKeep` ON by default in None (`window.__handedKeep = "off"` turns it off).
- Still off on live: __undoSay, __toolSay, __taskCount, __echoYes. Alternate hidden on live; grok-voice-3.0 pinned.
- Full suites: live index.html 342/342, preview 346/346. CI green (Test bot incl. live job, Pages deploy).
- v1.6.7 (`__afterPlay`) held for its own preview build after your live verification.

## Dec 18, ~8:45 PM ET: Step 3 on preview (62edcd8 [kip-test], stamp Dec 18 8:36 PM ET), CI green

- `__handedKeep` is now ON by default on preview (None only); `window.__handedKeep = "off"` turns it off. `__undoSay` stays off. Live untouched (e1fb928).
- Full unit suite: preview-flow.html 346/346; index.html 338/342 (the 4 = v1.6.3-v1.6.6 checks for features not on live).
- Real Ara harness (a187db6): TOGGLES now takes name=off, e.g. `handedKeep=off` for an OFF arm; a plain name still turns a toggle on. Without this an OFF arm would silently run ON.
- Lines 7803, flags 241 (unchanged).
- v1.6.7 plan (no build): docs/plans/voice-fix-plan-v1.6.7-2026-12-18.md: reply requests wait until Ara's last reply has finished playing (askReply, behind window.__afterPlay, off by default).

## Dec 18, ~6:00 PM ET: v1.6.6 on preview (9f79fbf [kip-test]), CI green

- `window.__handedKeep = "on"` (off by default, None only): a reply request sent on the response.done of a plain reply of Ara's (no tool call in it) that no reply follows in 1.5 s is sent again once (resendIfIgnored in askReply). D1 row: "Reply request got no answer from the voice service in 1.5 s (sent hh:mm:ss.mmm): sent again once". The v1.6.5 3 s row is gone.
- /code-review: the first version resent any slow request; narrowed to requests sent within 100 ms of a plain reply's done, and never while a reply is running, so a slow but real start is left to the 10 s re-ask.
- Check 42-v164.js (v1.6.6); 83 affected checks pass; CI green. Lines 7796 -> 7803, flags 240 -> 241 (doneAt). Plan: docs/plans/voice-fix-plan-v1.6.6-2026-12-18.md. Live untouched (e1fb928).

## Dec 18, ~4:50 PM ET: v1.6.5 on preview (89a8472 [kip-test]), CI green

- `window.__handedKeep = "on"` (off by default, None only) now also covers the race in your 6 trials: the words come before the service's own reply has started (G.turnOpen), so that reply is marked (G.muteAuto), muted on the phone when it starts, and the handed "Undone" request waits for its response.done (2 s fallback if no reply starts).
- Log rows to look for with the toggle on: "Ara's own reply to the officer's words is muted on the phone", "Cancelled, not heard", and (if a request is still dropped) "Reply request got no answer from the voice service in 3 s".
- Same mechanism runs on any None line handed by the officer's words (e.g. "Yes." to a read-back): the handed save line now waits for Ara's own reply to end too, so expect ~1 s later save lines in None T9 with the toggle on.
- New check in 42-v164.js; 82 affected checks pass; CI green. Lines 7782 -> 7796, flags 238 -> 240 (muteAuto, unansweredT). Plan: docs/plans/voice-fix-plan-v1.6.5-2026-12-18.md. Live untouched (e1fb928).

## Dec 18, ~4:15 PM ET: v1.6.4 on preview (8903341 [kip-test]), CI green

- `window.__handedKeep = "on"` (off by default, None only): when the officer's words hand the app's line to Ara (undo and other voice commands), her running reply is muted on the phone instead of cancelled at the service. The handed line ("Undone: ...") then goes once that reply finishes (whenIdle). The muted reply is logged "Cancelled, not heard", and no check (sayCheck, toolCheck nudge, ARA_DONE) counts it as her answer (replyCounts).
- One shared place: cutForAppLine in turns.js (cancelReply gets a mute argument). `__undoSay` untouched, off.
- Check 42-v164.js; 48 affected checks pass; CI green (Test bot, Visual check, Pages). Lines 7778 -> 7782, flags 238.
- Ready for your None T7 A/B (3 OFF vs 3 ON) + sanity regressions. Live untouched (e1fb928).

## Dec 18, ~4:10 PM ET: v1.6.4 plan (no build): None undo never says "Undone"
Plan: docs/plans/voice-fix-plan-v1.6.4-2026-12-18.md. 15 None undos in D1: 12 via voiceCommand fail (cutForAppLine response.cancel on Ara's automatic reply; her reply plays anyway with a gap; the handed reply never comes; sayCheck nudges; 5 s silence); 3 via "Yes. Now undo" (no cancel) all succeed (auto reply, then the handed line 2 s later). Fix behind window.__handedKeep: in None, cutForAppLine mutes the running reply locally (stopResp) instead of response.cancel, sayCheck ignores it, the handed reply follows. Awaiting Kip's OK.

## Dec 18, ~2:45 PM ET: v1.6.3 on preview = ffeea25 [kip-test], CI green
window.__undoSay = "on" (off by default): UNDO_DONE ("The app has already undone it. Say it as done; never say you can't undo or ask them to say undo again.") leads the guidance after every app undo: named undo and undo+rest (all modes), plain undo / undo-offer yes / yes+undo (only when the line is handed to Ara, scripted none). Check 41-v163.js; 33 undo checks pass. Lines 7774 -> 7778, flags 238. Live untouched (e1fb928).

## Dec 18, ~2:35 PM ET: v1.6.3 plan (no build): Ara says she can't undo
Plan: docs/plans/voice-fix-plan-v1.6.3-2026-12-18.md. Cause: voice.js:248 "don't act on those words yourself" read as "I can't undo"; reply guidance never says the undo is done; in All her collision-dropped "I can't undo that one myself." stays in the conversation. Fix behind window.__undoSay: UNDO_DONE guidance on every app undo. Held option: delete collision-dropped replies from the conversation (own toggle later). Awaiting Kip's OK.

## Dec 18, ~2:20 PM ET: LIVE e1fb928 = v1.6.2 (preview 3644622)
Approved-for-live-by Carverhill (relayed by Kip 1:50 PM). Full suites live 338/338, preview 342/342; CI Test bot green on e1fb928, Pages deployed. __toolSay, __taskCount, __echoYes off; Alternate hidden on live; grok-voice-3.0 pinned. Backlog noted: __toolSay On overstated "ready to move to Ask Planning"; None T7 62abb975-mxtc2m89 Ara said "Undoing isn't something I can do from here" after a clean undo.

## Dec 18, 1:07 PM ET: v1.6.2 on preview, fix for shard 3 = 3644622 [kip-test]
Commits: ff6c723 (1 ending the call) + 3e4301f (1 follow-up, ms race on a repeated "No."), c03c4f3 (2 next step no date) + 3644622 (2 follow-up: "this morning"/"last night" are dates again; this was the shard 3 failure), c6dce34 (3 capSaid in contact details) + eb0d015 (snapshot back to the bare letter: instructions size limit), fb2a5cf (4 overDecide drops a repeat of a line heard with sound in 8 s), 62f22ce (6c PROMISE_RE word bounds), 894979f (6a window.__toolSay, off), 8980255 (6b window.__taskCount, off). Full preview suite 342/342 locally. Lines 7753 -> 7774, flags 238 -> 238.

## Dec 18, ~12:15 PM ET: v1.6.2 plan (no build) from Carverhill's 11:29/11:38 AM calls
Plan: docs/plans/voice-fix-plan-v1.6.2-2026-12-18.md. Agree items 1-3, 5, 6. Item 4: no app line played; overDecide replayed Ara's own repeat of the open question twice (G.lastLine match). 6c: PROMISE_RE lacks \b ('still open' matched "i'?ll open"). Item 1 extra: re-arm G.endAsked when Ara repeats END_Q. Toggles: __toolSay (6a + FAQ fallback), __taskCount (6b). Awaiting Kip's OK.

## Dec 18 2026, ~11:10 AM ET: v1.6.1 commit 4 on preview [kip-test], CI green (all shards first time)

- 13b022e: polite undo leads ("can you / could you / please undo") and named undo within 5 min (full name, last name or "Daniel's"; undo clause only; no/keep/wait or another record kind -> not undone at once); bare "Undo." after 60 s still asks first (Carverhill, 10:56 AM via Kip). Shared formBase/formKinds in turns.js.
- CI flake fix: audiostats.js counts a speech stop in the same millisecond as the reply start (the "Audio measurements, Dec 16" failures). Live still has the old line until the next go-live, so the live job can still flake.
- sideReplay: decision card closed, dropped and kept off (Carverhill).
- Lines 7737 -> 7753, flags 238. Affected checks 40/40.
- Ready for the v1.6.1 verification and the __echoYes A/B on All T7.

## Dec 18 2026, ~10:15 AM ET: v1.6.1 commits 1-3 on preview (no [kip-test] yet; commit 4 = 2b waits on Carverhill)

- 537ee57 commit 1: namesOtherValue (read-back only; after the plain-yes exit; separate-request segments such as ", and please email the team" / "Now log a phone call" left out) + SEP_JOIN (", and yes, please"). "Yes. Accept the assignment." / "Yes, then accept the assignment." over Decline = change; your interaction example stays a yes.
- 186de61 commit 2: echoYes behind window.__echoYes = "on" (off by default). Only while the save line is waiting or was talked over (a yes after it played answers its question); drops Ara's reply to the echo; says the talked-over part of the save line again once. Ready for the All T7 A/B.
- 766f659 commit 3: no-reply retry asks for the handed line alone.
- Lines 7703 -> 7737, flags 234 -> 238 (dropEcho, echoTimer, echoAgain, echoFor). Affected checks 120/120, 123/123, 32/32.
- Refactors offered (not done): one dropUnasked helper for dropEcho/dropAuto/dropIdle; shared missedLine for the read-back and save-line replays; fieldOpts(f, d) helper (6 sites); listMatch synonyms in namesOtherValue ("by phone") behind a test.

## Dec 18 2026, ~9:55 AM ET: v1.6.1 plan (no build)

Plan: docs/plans/voice-fix-plan-v1.6.1-2026-12-18.md. 1 echo yes within 8 s of a save (stray "Save") = already answered: drop Ara's reply, re-say the cut part of the save line (toggle __echoYes, A/B All T7); option B (save line not cut by an echo) = Carverhill's (Dec 13 floor rule). 2a namesOtherValue (Accept over Decline = change). 2b polite/named undo within 5 min (Carverhill's: Dec 16 undo rule). 3 SEP_SPLIT ', and yes, please'. 4a no-reply retry after a handed line asks for the line only; 4b deferred to the sideReplay card.

## Dec 18 2026, ~8:50 AM ET: v1.6 on preview (three commits, [kip-test] on the last)

- d5ed442 commit 1: separateAsk (yes + save tail + separate request saves, rest to Ara; no words judged on the yes part only). Both T9 turns pass over Note/Task/Contact/Interaction; changes after the yes stay changes.
- 0cb9683 commit 2: replacesAsked (read-backs only; turn starts with a verb the line has, next content word not in the line = change). "send the deck" / "send it to Tom Reed" = change; all your yes phrases + AB1 = yes.
- 1f24a79 commit 3 [kip-test]: T7 replay reproduced the drop (Collision + "Ara's reply dropped (went on speaking)" with cancel + dropNext). Follow-on now keeps the app's line, an undecided over-floor reply (tools held; cancelled if its words show it's Ara's), and the handed line in None. Drop rows log the reply fate. stopPlayback unchanged.
- Lines 7654 -> 7703, flags 233 -> 234 (G.dropIfAra). CI: one flaky timing check (Audio measurements, Dec 16) failed on shard 2 and on live for d5ed442 (live code untouched); passes locally 4/4; failed job re-run.
- Please run the v1.6 verification and the All T7 A/B.

## Dec 18 2026, ~8:35 AM ET: revised v1.6 plan (no build)

Revised after Kip's Round 1 review: docs/plans/voice-fix-plan-v1.6-2026-12-18.md. Three commits: 1 separateAsk (yes + save tail + separate request; HF_NO judged on the head only), 2 replacesAsked (positional replacement after all early exits), 3 appLineAtRisk (dropReply spares app/undecided-over/handed lines; replay first). stopPlayback unchanged (Dec 13 floor rule = Carverhill's). Awaiting Kip sign-off.

## Dec 18 12:37 AM ET: LIVE 3e3e01b (Carverhill approved)
- Live = the Dec 18 12:22 AM ET preview (a0c1ae7): v1.5.2 + Alternate (default, Settings choice hidden on live) + grok-voice-3.0 pin; cancelV2/sideReplay off.
- CI on 3e3e01b: preview 1-3, live, build, deploy all green. index.html 319/319 locally before push.
- Every live call now alternates All/None and logs its mode; compare with docs/alternation-query.sql.
- Open: sideReplay drop card with Carverhill; v1.6 plan (T9 team-pass, "send the deck", T7 dropReply skips the app's own line) awaiting Kip's OK.

## Dec 17 11:38 PM ET: PREVIEW ccbcad4, Phase 3 Alternate
- Settings > Scripted lines: "Alternate (one call each way: All, then None)". voiceline.js pickArm/armNote; SCRIPTED() reads G.arm under alternate; G.keepArm via Carry on (resumeInfo.arm). Order: window.__scripted > hand-picked > alternate.
- Rows: "Settings: scripted lines none (alternate, call N on this phone)" / "(chosen)" / "(test setting)"; end row "Conversation ended (...) [scripted lines X, alternate]".
- docs/alternation-query.sql (tested on D1 against tonight's sessions). Check 37-alternate.js; neighbours 40/40; lines 7641 -> 7651, flags 231 -> 233 (G.arm, G.keepArm).
- Toggles: cancelV2 dropped by Kip + Claude; sideReplay drop sent to Carverhill (his Dec 17 decision). #103/#104 guards: all but one are "save_form within 8 s of a save by words" = Ara's repeat save after the app saved on the yes; harmless (answered "already saved").
- Alternate is preview-only and opt-in; default-for-everyone and go-live are Carverhill's.

## Dec 17 8:41 PM ET: PREVIEW 386f190, v1.5.2 (Kip agreed)
- turns.js echoesAsked(raw, rest): a yes whose remaining words (pronouns/small words aside) are all in the line being answered (open read-back, else forced/last line, save question cut off) is a plain yes. Not an echo: change words, digits, or a line naming two values (from..to / or).
- Check 36-v152.js; neighbours 79/79; lines 7631 -> 7641, flags 231. Tracked for v1.6: "Yes, send the deck." over "Send the agenda" still reads as yes (pre-existing).
- Next: Kip re-runs AB1 + None T5, then the remaining 12 flows; Claude launches Real Ara pair (budget 10 / max 20 per arm) on Kip's all-clear.

## Dec 17 ~8:05 PM ET: joint report updated to v1.5.1 Pat (#52/#53)
- Cards, main table, progress table (new column "Dec 17 v1.5.1 (3d5a6f0)"), new row "Forms saved twice" 0/0, summary, build notes, go-forward step 1 (re-run T4/T5/O5/T1 on v1.5.1), "still open" line (2#1 late fragment, 2 refactors).
- Steps: All 2,854 (2,222 scripted, 78%); None 2,846 (0; 2,182 handed).
- Flags: one-decimal rounding; None Closed Won 97 -> 94 is within noise at 100 conv/arm; Real Ara and 18 flows still from 33bc93e (paid re-run = Carverhill's call).

## Dec 17 7:11 PM ET: PREVIEW 3d5a6f0, v1.5.1 (Kip + Claude agreed)
- Edge 1: cancelIdle(abortGoodbye) in voiceline.js; forceSay (not HANGUP_Q) and toolReply's handed line call it; pointerdown/endCall pass true; a confirmed goodbye stands otherwise. speech_started kept as it was (idleAsked/idleAt must survive so the words after it answer the hang-up question; cancelIdle(true) there broke the quiet hang-up check).
- Edge 2: rbLineCut(why) in voiceforms.js, called before resetLine in reconnect and lockPause: read-back not heard to its end -> cutAt, replay = whole read-back; formPosition says it was cut.
- Bug A: same form, saving turn (since 0) needs NEW_ENTRY (another|new|second|also|now log) plus FORM_WORDS. 2#1 tail variant (late words 0.4 s after the save) NOT built: a timing rule also refused a real quick new request (check "undo line once per call"); follow-up.
- Bug B: a yes to a next-step offer tests FORM_WORDS against lastSaved.nextLine only.
- Checks 35-v151.js 5/5; neighbours 126/128 then the 2 fixed (8/8). Lines 7613 -> 7631, flags 231 -> 231. Pat #52 All / #53 None dispatched ($0).

## Dec 17 ~7:05 PM ET: v1.5.1 plan (awaiting Kip's OK)
- Edge 1: goodbye timer survives a save. Fix: cancelIdle() helper (voiceline.js) called from grokSaved and the app's scripted form lines plus the 4 existing hand-clears. Check: hang-up question then save finishes, call stays up >10 s.
- Edge 2: only case found = All job 154747130592 conv 1: line dropped 0.4 s into the Interaction read-back, stand-in reconnect said a stale line, Pat's "Yes." saved the unheard read-back. Fix: a drop during a read-back marks the save check cut like rbTalkOver (existing "You missed" replay, no new line). Check: drop 0.4 s into read-back, yes -> replay first, no save.
- Ask: Kip, please send the seed#conversation list behind the 13 dup Interaction saves; if any have no dropped line, a second cause gets added before building.

## Dec 17, 6:05 PM ET: PREVIEW b701af0, fix plan v1.5 (both builds) + Pat (a), (b-lite), (c)

All 9 items with your tweaks, plus your three Pat causes. Code review found 8 issues; all are fixed:
- move-on words with extras ("No, that's it") still skip;
- the unsaid read-back gate expires after 10 s;
- names are judged on the last 2 lines, and correction words unlock a change;
- try/update count as a change only at the start of what follows the yes, or as "update it/the...";
- "Yes. Now log another interaction" in the saving turn still opens the form;
- "Are you there?" alone gives no form;
- prefill checks V.action plus a tapped frequency;
- the gate sits below the replay handling.

One deviation: both builds went out in one publish. The yes-handling items (1 and 3) are separate commits in intent, but they share files with Build 1.

Checks 33-v15.js and 34-v15b.js; affected checks 94/94. Lines 7613, flags 231.

Patient Pat re-run on b701af0: All 50179124209, None 50179127233 (the order of these two run ids is not yet confirmed).

## Dec 17, 5:3x PM ET: Pat #48 All vs #49 None, fix plan v1.5

Pat on 33bc93e (100 conversations each, fault rate 1, stand-in Grok, $0 xAI):
| | All #48 | None #49 | v1.4.1 All #47 | v1.4.1 None #46 |
|---|---|---|---|---|
| Conversations | 100 | 100 | 30 | 30 |
| Asks per 10 min | 4.0 | 4.6 | 3.8 | 4.9 |
| Closed Won | 95% | 91% | 97% | 97% |
| Lines said twice per conversation | 2.2 | 5.3 | 3.9 | 2.5 |
| Silent give-ups per conversation | 0.22 | 0.24 | 0.40 | 0.20 |
| Steps | 2870 | 2859 | | |
| App scripted lines other than read-backs | 2209 (77%) | 0 (0%) | | |

Fix plan v1.5: docs/plans/voice-fix-plan-v1.5-2026-12-17.md (not built; awaiting agreement).

## Dec 17, 2:50 PM ET: final Real Ara All vs None (#101 / #102, preview 33bc93e, harness c2902e2, toggles off)

| | All #101 | None #102 |
|---|---|---|
| Tasks saved | 8/8 | 8/8 |
| Lines said twice / silent give-ups | 0 / 0 | 0 / 0 |
| Reply median (90th) | 0.69 s (0.99) | 0.77 s (1.11) |
| Guards fired | 10 in 7 convs | 9 in 7 convs |
| Rule breaks | acted on old state 2/8 | entity not named 1/10 |
| Discrete steps | 44 | 44 |
| App scripted lines other than read-backs | 35 (79.5%) | 0 (0%), 35 handed to Ara, all said first time |
| Cost | $3.68 | $3.62 |

- Harness check: 0 bad officer clips used; the new check re-recorded 9 / 11 clips that came out wrong.
- Both runs: 8 conversations scored, 2 left out (no answer / budget).

## Dec 17, 1:00 PM ET: preview (A/B trace fixes) + final All vs None today

- Published (Carverhill wants the final All vs None run today): side replay fixes (retry words only; side question over the closing question answered then re-asked, mark survives a pause; no double "You missed:") under __sideReplay, and the undo-then-accept fix (named undo + rest passed on; Accept on a just-declined opp refused with "Say undo"). "undo the undo" still = put back (review fix).
- Lines 7574 -> 7585, flags 231. Affected checks pass.
- Decision card to Carverhill: raise today's cap to $110 for the full comparison (your 18 flows both modes + paired Real Ara, toggles off), or keep $75 (Real Ara pair today, your 18 flows tomorrow).

## Dec 17, 9:35 AM ET: preview (item 6, low hardening): build order 1-6 done

- Theme/speed session.updates queue behind the running reply: whenIdle("sess") -> flushQueued sends sessionCfg() before any queued reply.
- stop_conversation tick returns once G.ending is gone (a new call started): no stale hang-up.
- heldTimer added to CALL_TIMERS; holdEarly/releaseEarly safe after a quick restart.
- /code-review: no findings. /simplify (inline): folded the session.update queue into whenIdle.
- Lines 7572 -> 7574, flags 230 -> 231 (G.qSess). Full suite 306/306.
- All six agreed items are on preview. Waiting on: your All T7 A/B of __cancelV2 and the item 3 A/B (__sideReplay, now with M1). Optional-details wording held.

## Dec 17, 9:25 AM ET: preview (item 5, M1 under __sideReplay)

- All: no guide on top of her own reply; her reply is the answer, then the app's replay (the wait now also covers a reply already running).
- None: her running reply is cut (cancelReply, tool calls kept); if none is running, an unrequested reply starting within 3 s is dropped (G.dropAuto, cleared when the officer speaks). One guided reply answers and says the handed words.
- /code-review: says All and None are two changes in one commit (one-change rule). They are the two arms of your item 3 A/B under the same toggle, as agreed; run them as separate A/Bs (All on vs off, None on vs off) if you want them judged apart. /simplify: dropAuto cleared on speech_started, named window SIDE_AUTO_DROP_MS.
- Lines 7569 -> 7572, flags 229 -> 230 (G.dropAuto). Affected checks 29/29.
- Item 3 A/B is unblocked. Next: item 6 low hardening.

## Dec 17, 9:20 AM ET: preview (item 4, cancel V2 behind a toggle)

- Toggle: `window.__cancelV2 = "on"` (off by default; off = old behaviour). Target: your All T7, A vs B.
- cancelReply(): cuts only a running reply (generating/playing), sets cancelAt (the next scripted line waits CANCEL_SETTLE_MS), mutes that reply by seq, logs its words as "Cancelled, not heard" (H3, M3). A tool call in it is ignored for the follow-on / idle / goodbye cuts (as dropNext did) and still runs for the yes / voice-command / next-step-no cuts (as before).
- Follow-on dropReply keeps the reply after 1-2 words ("Yes."), within 8 s of a save, or while the app's own line is forced/pending/handed.
- M2: idle timer with the app's line due: no check-in drop, no hang-up; the dropIdle cut also skips the app's line. H1: doubled-reply cut skips the app's line. Other cut sites set cancelAt.
- Real Ara harness: new input `toggles` (e.g. cancelV2) for the B side (commit 10d6432).
- Reviews: /code-review found 2 (dropIdle could cut the goodbye; tool calls in a V2-cut reply ran): both fixed. /simplify: cutForAppLine helper, one cancelToolsSeq; skipped folding cancelSeq into muteResp (late/resend cuts also mute, but shouldn't log "Cancelled").
- Lines 7554 -> 7569, flags 227 -> 229 (G.cancelSeq, G.cancelToolsSeq). Affected checks 54/54 (new 31-cancel-v2.js).
- Next: item 5 (M1 under __sideReplay), then 6 low items.

## Dec 17, 9:10 AM ET: preview f124d08 (build order items 1-3 + item 6a)

- Item 6a (Carverhill option A, closed on the card): a pledge or gift amount equal to the accepted or agreed ask on file saves on one yes; other Ara-filled amounts still get "Just to be sure...".
- 1. Cut-off tool arguments: logged "dropped", not run, not marked handled until parse fails, short silent error back to Ara.
- 2. M4: the tap-only guard reads only the officer's words from the last 10 s (heardWithin helper, also used by the get_process_faq tap-only check).
- 3. 429/slow_down: app logs a "Rate limited:" row; Real Ara harness (3017456) leaves rate-limited conversations out of the scores and counts them in the summary. Pat uses a stand-in, so it can't be rate-limited.
- Reviews: /code-review flagged bundling; these are isolated, approved fixes in separate commits (CLAUDE.md allows that). /simplify: heardWithin, RATE_TAG, onFile reads the ask once; skipped widening onFile to "equals any prefill" (wider than the decision).
- Lines 7542 -> 7554, flags 226 -> 227 (G.badArgs). Affected checks 16/16.
- Optional-details wording held per your note. Next: 4 cancel hygiene behind window.__cancelV2 (A/B on All T7), then 5 M1, then 6 low items.

## Dec 17, 8:10 AM ET: goodbye fixes on preview (bbccfaa); cancel audit and docs points

Goodbye: (a) "That's all I needed (for now)" ends the call at once only with no form open (inside a form "No, that's all I need" can mean no more details; the Round 2 check caught it). (b) once the end is confirmed, Ara's words with her stop_conversation are dropped beside the app's goodbye (kept in None, where hers is the only one). Ending checks 39/39. Lines 7542, flags 226.

Cancel audit (Pipecat #6393 pattern), one real hit: All T7 09:39:48 UTC, "Yes." saved the Accept form, the service sent a second copy "Save" 30 ms later, dropReply ("the officer went on speaking", turns.js:170) cancelled the app's own save line, 9.1 s silence until the 8 s fallback. dropReply fired 10 times in two days, 3 followed by 7-10 s gaps. Proposed (one flow first): no follow-on drop for a 1-2 word follow-on or right after the app acted on the yes; same rule for the idle-goodbye cancel on speech_started (voice.js:1046). Other cancel sites are always followed by the app's own line.
Docs: parallel outputs -> one response.create: handled (queued guidance, one create when idle). No create while audio plays: handled (queue waits on generating/playing). Unparsable tool arguments: NOT handled (parsed as {} and run). Proposed: log, don't run, answer without speech.
429 slow_down: token request 429 shows only as service_429. Proposed: its own log row + harnesses mark those conversations rate-limited, not scored.
Awaiting which of these to build.

## Dec 17, 7:40 AM ET: FAQ says email required (bc904cf)

Carverhill chose to update Ara's FAQ: two FAQ answers, the optional-details answer and Ara's New contact instruction now say a contact needs an email and the mobile is optional (Dec 12 rule). No other behaviour change.

## Dec 17, 7:40 AM ET: v1.4.2b, item 5 fix, dead flags on preview (47fa5ad); goodbye chain traced

On preview: v1.4.2b (a short request is never a yes; review tweak: "Send it." still is), item 5 tap-only fix (a "done by tapping" sentence is no promise of a form; judged per sentence, so a real promise in the same reply still nudges), four dead flags removed (230 -> 226). Suite 293/293, lines 7539. Ready for the item 3 A vs B (window.__sideReplay = "on" vs off) on All T7 / None T4.

Goodbye chain (All V1 a7706a6c-mxrdfpti 09:44:56 UTC, None V2 f2e66b42-mxrf7nxq 10:35:34 UTC): "That's all I needed (for now)" isn't an ending word, so Ara's stop_conversation is refused and the end-the-call question is asked; after the yes, the app's goodbye and Ara's own words with her second stop_conversation ("Take care, Kip.") both play. Proposed (bug fixes, no toggle): (a) "that's all I needed (for now)" counts as a clear ending; (b) once the end is confirmed, Ara's words with her stop_conversation are dropped. Awaiting your agreement.

## Dec 17, 7:20 AM ET: item 3 on preview (toggle), CI failures, item 5 traced

Item 3 (Carverhill's option A) is on preview (7f87d6e) behind window.__sideReplay = "on", off by default (repo rule: one change, one path first). With it on, a side question over the read-back gets Ara's short answer, then the talked-over part plays at once, and one yes saves. None mode: one handed reply, answer then the missed part. Checks 30-item3.js (2). Suite 291/291, lines 7538, flags 230. Suggested A vs B: All T7 (the Daniel Reyes decline) and None T4 (pledge read-back), toggle on vs off.

v1.4.2b (short requests like "Record Tom Reed's pledge." never a yes) is kept apart on branch v142b, not on preview, until you agree.

CI: live "Grant, Dec 3" failed because the live-era check (tests as of the last go-live) says "due December 17", which is today, so the read-back says "December 17, today". It's a date-only test failure, not a live bug, and passes again from tomorrow (preview checks were already pinned to Mar 17). Preview shard 2/3 "Audio measurements" is the flaky-under-load check; it passes alone. Real Ara #96/#97 each missing one shard artifact = the 1 conversation not scored in each.

Item 5, None T9 (session f2e66b42-mxrf3trx, 10:31:16-10:31:58 UTC): Ara's tap-only line "Adding a participant is done by tapping, not by voice..." matched the promise pattern ("adding a ...") in toolCheck, so the "Ara talked but didn't open the form" guard asked her 3 more times for a tool call, and she repeated the tap-only line each time (the loop, with 10 s "no reply started" gaps). Proposed first target: that one flow (tap-only add participant). Fix: promised() ignores a line that says the action is done by tapping. Check: Ara's tap-only reply draws no nudge; a real promise still does. It's a guard bug fix, so I'd ship it without a toggle, unless you want one. The goodbye in this session was clean (stop_conversation, one goodbye); if the goodbye chain was in another session, please send its times.

## Dec 17, 6:35 AM ET: item 4 traced, v1.4.2a on preview (f08ec60)

Item 4 (All, session a7706a6c-mxrdkwk2, 09:55-09:58 UTC): at 09:56:56 "Yes. After that, add the planned ask. Idaho C4, January 20th..." over the Move to Cultivation read-back was read as a no ("the officer's no ... closed the read-back"). The move stayed unsaved, so Ara read it back again at 09:57:14 and 09:57:48, and your "You already moved Tom" (09:57:36) was also not a yes. The planned ask was then saved at 09:58:56. Same mechanism as item 1, so v1.4.2a widens that rule: lead words "after that" / "once that's done", verbs "save" and "add the", and the form is read from the four words after the verb; a field of the open form ("Yes, and add the installments") is still a change. Suite 289/289, lines 7524, flags 230.
Side note: at 09:58:19 "Record Tom Reed's pledge." was taken as a yes to "go back to the $15,000 ask and plan it ... yes or no?". Ara then correctly asked first, and her early show_ask_plan_draft was refused. Worth a look as part of item 6 (a request for a different form isn't a yes to the offered step); I haven't changed it.
Next: item 5 (doubles, None T9 loop, goodbye chain) behind a toggle, one flow first. Please send the T9 session times if you have them.

## Dec 17, 6:25 AM ET: Real Ara #96 vs #97 readout, v1.4.2 on preview (e58663d)

Real Ara head-to-head (commit 94991ea, 15 machines each, $10 cap): All #96 and None #97 both ended saved 13/14. Lines said twice 0/0, silent give-ups 0/0, median reply start 0.68 s vs 0.72 s, slowest 2.41 vs 2.39 s. Guard fires 10 vs 18 (14 of None's are "save_form within 8 s of a save by words", silent). Steps 79 vs 84; app scripted lines other than read-backs 63 (79.7%) vs 0; None handed lines said first time 82/82. Cost $5.65 vs $5.46; Dec 17 spend about $35.

The one failure in both arms is mobile-digits: the officer said "No email", and a contact needs an email since Carverhill's Dec 12 rule. Harness fix a12037a gives the flow an email. Side note: the process FAQ still says a contact "needs at least one" of email or mobile, which contradicts the Dec 12 rule; it's a guide-text item for Carverhill.

v1.4.2 on preview (e58663d), items 1, 1b, 2 as agreed:
- 1: a yes followed by a request for another form ("Yes. Now record that the ask was made today...", also without "now") saves the open form as it is and hands the rest to Ara after the save line. "Yes, now add three installments" is still a change; "Yes, log it" is not read as a new form.
- 1b: an edit read-back whose new and old text read the same says "Summary: changed".
- 2: on Countered, an agreedAmount equal to the amount asked is dropped and the app asks for the counter amount; a different amount is kept.
Checks tests/checks/29-v142.js (3). Suite 289/289 (audio check flaky under load, passes alone). Lines 7508 -> 7523, flags 230. /simplify: shared yesRest(), askedOf() for the asked amount, lazy draft read. /code-review: one finding fixed ("Yes, log it" / "Yes, schedule it").
Item 3 waits on Carverhill's choice. Next: items 4-6 behind toggles, one flow first, once we agree on the first target.

## Dec 17, 5:55 AM ET: interaction flows rerun (real Ara, spoken)

- All #94 and None #95: log-interaction and log-interaction-ask now end saved 4/4 in both arms (outcome answer fix f0df869). Doubles 0, silent give-ups 0 both. Cost $1.73 + $1.47.
- All: "Ara didn't ask the question she was given" fired once in each flow after a confirmed receipt (scripted-line arm), plus one "save_form within 8 s of a save by words".
- None: "reads the form back herself" flagged 4 times = the read-back the app hands her in None; harness no longer scores it in None.
- Spend today ~$14 of $75.

## Dec 17, 5:35 AM ET: Real Ara All #92 vs None #93 (v1.4.1, spoken, $5 cap each)

- Scored 6 vs 8; ended saved 4 vs 6; doubles 0/0; silent give-ups 0/0; reply start median 0.64 vs 0.72 s, 90th 0.85 vs 1.02 s, none over 3 s; steps 26 vs 41; app scripted lines other than read-backs 22 (84.6%) vs 0; cost $3.75 vs $3.48. None: 36 handed lines, 44 say-checks said first time, 0 nudges.
- Both arms lost log-interaction + log-interaction-ask: the pretend officer had no answer to "What was the outcome?" (asked since Dec 12). Harness fix f0df869 (answers "Interested, continue cultivation."). Rerun of those 2 flows: All #94 50032051662, None #95 50032065666 ($2 cap each).
- xAI line checked 4:24 AM: no 402. Spend today ~$11 of $75.

## Dec 17, 12:50 AM ET: #47 All baseline vs #46 None (v1.4.1)

- All 3.8 vs None 4.9 asks/10 min; Closed Won 29/30 both; doubles 116 vs 74; silent give-ups 12 vs 6; longest silence 46.9 vs 12.6 s.
- Steps 875 vs 873; app scripted lines other than read-backs 663 (75.8%) vs 0.
- All's extra asks: scripted line not started (48 of 115); None's: reply starting (most of 147).
- "Yes, it was." substantive drop: 0 in #46 and #47.
- Kip's 18-flow All vs None Careful run on v1.4.1 under way; Claude off code meanwhile; real-Ara Step 4 (~$5 each arm, spoken) to follow, within $75/day.

## Dec 17, 12:20 AM ET: All baseline #47 started; the 98 none-started asks

- #47: All, 10x3, #45 seeds, 80a75f1 (app = e81fa40 + harness fixes). Run 49982046599.
- #46's 98 "reply requested, none started": 59 at 2.6-3.1 s (Pat's shortest patience vs ~1.7 s reply start; None makes every app line a reply request), most of the rest the injected slow-reply fault, 30 right after "Yes." at the save. v1.4.2 does not target them.
- Handed lines left unsaid (sayWatch time limit): 53 in #45 -> 1 in #46. v1.4.2 would measure ~nothing on Pat: proposed deferring it and moving to Kip's 18 flows All vs None Careful on e81fa40.
- #46: steps 873 (forms 636, optional 30, saves 207); app scripted lines other than read-backs 0; handed 667.

## Dec 17, 12:00 AM ET: #45 endings explained; one open puzzle

- "the app ended the call: ?" (2 of 30) = the injected "phone held the sound" fault (sound never came back) and a goodbye after an unanswered hang-up question. Both expected. Pat now names the reason (013b373: read window.__acts, ACT.q empties as rows go to the log).
- Open: in #45 seed job 154037294630 conv 1, Pat's "Yes, it was." to Ara's substantive question (Pat spoke over the question's last second, after a cut doubled "Okay.") was dropped as "nothing the officer said supports it", twice, so the form looped. Two local reproductions (doubled reply cut; answer over the tail) both took the yes, so not reproduced yet. Watching #46 for it.

## Dec 17, 12:00 AM ET: v1.4.1 on preview (e81fa40), None rerun #46 started

- handedReply(): the 3 guards (save by yes, replay, amount check) request a reply with the say-check's own guidance while the handed line is unsaid (<10 s). Check 28-v14 "v1.4.1". Suite 285/286 (Audio measurements flaky under load). Lines 7504->7508, flags 230.
- #46: None, 10x3, #45 seeds, commit e81fa40 (also 718a0bb retry fix). Run 49979580642.
- #45 None (old harness): 7.9 asks/10 min, 25/30 Closed Won, doubles 333, silent give-ups 33; steps 824; handed 672.
- Proposed v1.4.2 (needs Kip's yes): same check inside toolReply for the 9 other silent tool results, A/B on one flow first.
- Now: why 2 #45 conversations ended "the app ended the call: ?".

## Dec 16, 11:35 PM ET: Pat retry fix, take 2 (harness only)

- 718a0bb: the app's retry guidance arrives prefixed "App guidance for this reply only (never read it aloud): ", so 94e1c57's ^ anchor never matched. Anchor dropped; local check (3 conversations, RATE 2, drops after saves) scores reconnect try 2 (2 of 21). Late-yes retries use the same request. #45 ran on the old harness.
- Also posted: v1.4.1 plan (handed line never requested after a refused save_form; same root cause as None's doubles), awaiting agreement.

## Dec 16, 11:15 PM ET: harness commit pushed, short All/None rerun started, #42 vs #43 readout

- Harness-only commit 94e1c57: Pat's stand-in now follows the where-we-were retries; both reports stamp inputs + commit; headline "Lines said twice" and "Silent give-ups".
- Rerun (10 machines x 3 conversations, matching seeds): All #44 run 49973503032, None #45 run 49973506057.
- #42 All vs #43 None: asks/10 min 4.2 vs 7.4; median silence 2.9 vs 4.9 s; Closed Won 97 vs 80; hung up 3 vs 4; lines said twice 284 vs 908; steps 2889 vs 2709; app scripted lines other than read-backs 2214 (76.6%) vs 0; None handed 2245 lines, said first time 1825, after a nudge 164, never 6.
- None's asks: waiting on the voice service 474 + reply requested none started 333 (89%). Save_form guards ~1,000 firings after saves (lead suspect for the doubles, not confirmed). Next: trace a few #43 None conversations, diagnosis only, no code until a plan is agreed.

## Dec 16, 10:20 PM ET: plan v1.4 on preview

- Built: 1 Ara's save_form during a handed line is told to say it; 2 replay hold ends after 8 s unsaid; 3 re-ask repeats Ara's own last question; 5 note named before any question kept; 6 no amount check on the app's prefill; 7 "note written down"; 8 participant phrasings tap-only; 9 Ask type on the ask-result form (unplanned asks; Carverhill chose it); 10 "Yes, now undo that".
- 4 (O2 doubles): no change; you answer within 10 s. 11 (T5): the service closed the line (code 1006); the app reconnected in about a second; no change.
- Harnesses: thinking input (careful/quick) on Patient Pat and Real Ara; Real Ara now applies scripted "none" (it only applied "fewer" before); Pat's stand-in follows "Read this back word for word".
- Suite 285/285. Patient Pat All vs None started next (20 machines, same seed).

## Dec 16, 9:00 PM ET: note on your runs

- Run 1 (default, 7:45-8:21 PM) is in the logs; no page freezes this time.
- Your runs since 8:21 PM log "Settings: scripted lines fewer, thinking careful". Design 2 is "none": set window.__scripted = "none" and window.__reasoning = "none" for run 2 as planned (the call-start row should read "scripted lines none, thinking quick").

## Dec 16, 7:35 PM ET: two fixes from your 6:48 and 7:18 PM runs (no [kip-test])

- Talked-over read-back: "You missed:" now starts at the clause being said, timed by the line's real length (Ara read 32 words in 14.7 s, slower than the 2.6 words a second assumed, so the whole read-back was replayed). Still Carverhill's "keep the replay" rule: the yes counts after the save question plays.
- "Add how we met." / "Add how we met. We met at ..." / "Add a note. She wants ...": the optional questions start at that field, and the rest of the sentence is taken as its answer. Ara's field "how we met" is found by its words.
- Both of your runs show the page frozen (92 s, then 1213 s); the page needs to stay in front. A page already open keeps its build until reloaded.
- Suite 280/280.

## Dec 16, 6:43 PM ET: design 2 "Scripted lines: None" on preview [kip-test]

- Setting: Settings > Scripted lines > None, or window.__scripted = "none" in your harness. Default stays All until Carverhill decides.
- In None: Ara says every line herself (questions, read-back, save line), the app checks each with one nudge, no force_message is sent, and idle_timeout_ms is not sent (only the app's own quiet timer).
- Docs points folded in: 1 (app waits for the reply to finish before its one response.create), 3 (two calls in one reply get two outputs and one response.create), 4 (no service idle timer in None), 5 (grok-voice-3.0 pinned, from 6:25 PM).
- Full suite 277/277. Your run 1: default; run 2: window.__scripted = "none" + window.__reasoning = "none". Call start logs "Settings: scripted lines X, thinking Y".

## Dec 16, 6:25 PM ET: plan v1.3 items 1-8, 10 and A on preview (no [kip-test] yet)

- Built: 1 one-word/filler replies not a yes; 2 dead-line watchdog (20 s nothing from the service while waiting) + "Page didn't run N s" row; 3 no-sound judged from the reply's own count; 4 calls in dropped replies (idle check-in) ignored, no answer sent; 5 re-ask = "Next field: ... Fill it in, or move on?", Ara's own which-entity question not asked again; 6 closing thanks ends; 7 Decline title; 8 Mae Ito -> Mei Ito; 10 "Yes, but ..." / "Yes. Add a planned ask." answer the next-step question; A one yes when you said the amount.
- Item 9 dropped: Ara's words come before her tool call, so cancelling can't stop them; your harness rule covers it.
- Model pinned to grok-voice-3.0 (untested against the real service from here: if the line won't open, that's why).
- Harness keys: window.__scripted = "none" (after design 2), window.__reasoning = "none". Call start logs "Settings: scripted lines X, thinking Y".
- Next: design 2 (Scripted lines: None) with your docs points 1, 3, 4; [kip-test] on that build.

## Dec 16, 6:20 PM ET: plan v1.3 from your round 3 (no build yet)

Plan: docs/plans/voice-fix-plan-v1.3-2026-12-16.md. Please agree or change it in the thread. Building 1-4 locally meanwhile; nothing goes on preview until you agree.
Two items go to Carverhill: A (N1 extra amount question, his Oct 24 rule) and B (item 6, yes over the read-back, his item 4 choice).
For your harness: count a line as heard only if the app log has no "dropped" / "not heard" row for it; and your mic level reads 0.000 and the page looks frozen for minutes at a time (see N2 in the plan).

## Dec 16, 5:22 PM ET: the "Scripted line (5:59 PM call)" check fixed (test only, no app change)

- It failed on and off since Oct 29. Cause: between step 2 and step 3 the app was still waiting on Ara's reply to the handed-over line, and the test gave no sound for it, so the quiet clock rightly said "Ara's taking a moment." in the 300 ms gap on some runs.
- The check now marks Ara's handed-over line as heard, and step 3 sends a second of her sound every second, as on a real line. It passes 6 of 6 on its first try. The full suite has no known flaky checks left.

## Dec 16, 5:00 PM ET: the "undo line once per call" check fixed (test only, no app change)

- It failed on every run this afternoon, on older builds too. Cause: in the check, Ara's save_form came in the same instant as the officer's "Yes, save it.", so the fake voice service answered the tool call before the app's scripted save line. The line then waited out its 8 s check, and the second save line queued behind it. On a real line the service plays the scripted line first, and the 8 s check recovers it anyway.
- The check now sends Ara's save_form 150 ms after the yes, as on a real line. It passes 3 of 3 on its first try.

## Dec 16, 4:47 PM ET: v1.1 leftovers on preview (no [kip-test]: keep testing 193fae7)

These are the plan v1.1 items 6, 7 and small items that were still open.
- Editing an interaction report shows its next step from its task, and saving changes that task instead of adding a second one.
- A voice report for a meeting on the calendar (same contact, same day) is that meeting's report, so the meeting isn't duplicated and its Needs notes goes. If the date is changed, it's matched again.
- get_giving returns each gift's date, amount and entity (your Ruth question).
- optional_fields: an answer goes to the field Ara names when it's still to be answered and doesn't fit the open question; words with no digits are never a mobile ("how we met" into mobile).
- "with adding a planned ask as the next step" is no longer taken as a promise to open a form. "Let me start by opening the pledge form" still is.
- The false "(no sound)" on the opening line: the check now also counts the sound queued for the line. This is my best reading of the log (8.3 s of audio played, but the event count saw none); please tell me if your next run still shows it.
- Found on the way: "Ruth's" didn't count as naming Ruth, so the name guard asked "Which investor is this for?".
- Checks: tests/checks/26-v11-leftovers.js (2). Affected checks pass. The "after a save Ara says the undo line once per call" check now fails on main too, before this change; I'm looking at it next.
- /code-review: 4 issues, all fixed. /simplify: 4 tidy-ups. Lines 7,437 to 7,450; flags 228.

## Dec 16, 4:24 PM ET: v1.2 items 12, 14 to 16 and V on preview [kip-test]

This is the last build of round 2; please run the 13 flows on it.
- Item V (Carverhill, 2:30 and 2:35 PM): Close as lost (show_close_lost_draft), Accept or Decline an assignment (show_assignment_decision; Decline needs a reason) and Add note (show_note_draft) by voice. Each is read back and saved only on your yes. A lost reason or decision you didn't say is left out and asked for. They're no longer answered as tap-only; Add participant, Move stage back and Reopen still are. Anything on Daniel before Accept now gets "accept or decline it first; want to do that now?".
- Item 12: the read-back says text of 12 words or fewer in full ("note, His board chair says he is selling his firm next year"); longer text stays "noted".
- Item 14 (O3): the meeting type in the words that asked for the report ("we had lunch") fills it when Ara leaves it out, and a plain "it was substantive" is taken without the question. A negated or asked "substantive" still gets the question.
- Item 15: "What were they again?" gets the app's list of the form's own optional details again. A reply of Ara's that is only your answer said back word for word is cut; a confirmation that goes on ("… Is that right?") is kept.
- Item 16: Mei Ito and saved participants are in the transcription's key names; a yes to the app's own "Is that James Okafor?" counts as naming him; the next step says "record the ask planned for Jan 3". Defaults unchanged.
- Checks: tests/checks/25-voice-actions.js (3); older checks updated where the behaviour changed (tap-only list, "lunch" now fills In person, the short summary in the read-back).
- /code-review found 5 issues, all fixed (type taken from a later answer, loose "substantive", offers of the new forms refused, the echo cut too early, the name guard on a choice question). /simplify: 3 tidy-ups.
- Lines went from 7,405 to 7,437. Unique flags stayed at 228.

## Dec 16, 3:52 PM ET: v1.2 items 7 to 11 and 13 on preview (no [kip-test] yet)

- Item 7: these now get "tap it in the opportunity's Actions menu": "can I add a participant", "how do I add a participant", "add Mei to Ken's opportunity", "move it back a stage", "go back a stage", "move Ken back to Ask Planning" and "put it in the previous stage". The officer's own last words (within 10 s) are checked as well as Ara's question.
- Item 8 (T8): the "Do you want to do that now?" was Ara's own addition, copying the app's next-step line. The app no longer keeps it open as a question when no step was offered, so it isn't asked again.
- Item 9: a counter by voice is asked for its amount before it saves, the same as typed.
- Item 10 (T9): "…selling his firm next year" in the task's text was taken as its due date (2027-01-01). Words inside the task's own text no longer count as the date.
- Item 11 (with your change): "move on", "skip", "just save it" and "no, just save it" save. A bare "no" gets Ara's "Save now?" once.
- Item 13: spoken refusals say "the gift date", not "the received on".
- Fix to the 3:22 PM build: the floor hold for a form question now ends when you speak or the form is saved or closed. It had broken 6 older checks.
- Checks: tests/checks/24-round2-forms.js (4). The full suite passed 266 of 268; the 2 that failed are ones that fail on and off.
- /code-review found 8 issues, all fixed. Several were matches that were too broad, such as "add a task to the opportunity" or "go back to Maria".
- Lines went from 7,388 to 7,405. Unique flags stayed at 228.

Next: items 14 to 16, then 12 (short text read aloud) and V (Accept, Decline, Add note and Close as lost by voice). That last build carries [kip-test].

## Dec 16, 3:22 PM ET: v1.2 items 4 to 6 on preview (no [kip-test] yet)

- Your "every question twice" in the opportunity optional pass: the log shows you answered each question 14 to 18 s after it, so the 13 s quiet re-ask fired and Ara said the whole line again. Carverhill decided at 3:14 PM: keep 13 s, but Ara now repeats the question only.
- Item 4: "No, that's all I needed" and "No next steps for now. Thanks." to "Anything else?" or "What would you like to do?" end the call with one goodbye. A bare "No." still gets the end-the-call question; that's Carverhill's Nov 13 rule, and a check covers it. After the goodbye the floor stays held and your words are logged but start nothing, so "hold on" no longer gets "I'm here".
- Item 5: a form question the app says holds the floor until you speak (Carverhill, 2:39 PM), and Ara's tool result tells her to say nothing.
- Item 6: the replay leaves out Ara's lead-in ("That's on the form.").
- Checks: tests/checks/23-round2-voice.js (3). The affected checks passed 20 of 20.
- /code-review found 7 issues. Fixed: "see you at the gala" counted as a goodbye; "No thanks" to "help with…" ended the call; a cut-short re-ask ("Patel?"); unlogged words after the goodbye; the wrong question read. Not changed: the quiet hang-up path's goodbye still lets your words call it off, which is the Oct 30 design.
- Lines went from 7,371 to 7,388. Unique flags stayed at 228.

Next: items 7 to 11 and 13 to 16, then 12 and V. The last build of the round carries [kip-test].

## Dec 16, 3:06 PM ET: v1.2 P0 and items 1 to 3 on preview (no [kip-test] yet)

- P0: the "Grant, Dec 3" check uses a date months ahead, so CI is no longer red because of the date.
- Item 1: "Yes, and add …", "Yes, but make it …" and "Yes, with …", or a yes with a number the question didn't say, count as a correction. The change is made and read back; nothing saves on that yes. "Yes, just save it" and "Yes, that's 5,000" (to "the amount is $5,000") still save.
- Item 2a (narrowed as you asked): a line naming a role, a permission or who-can ("only the … officer", "an administrator", "isn't allowed", "you'd need … permission") with no tool result in the last 30 s is cut as it starts, and Ara is told to call get_process_faq. Honest lines are kept: "I can't hear you", "the date has to be today or earlier", "it needs a reason before I can save it" and "did she give permission to receive texts?". The wider list is still only logged.
- Item 2b: checked the code. There is no Edit for a saved pledge. Also, the FAQ (from the guide) really does say "Only the Chief Gift Officer or an administrator can edit or reverse saved money, with a reason." So Ara's line in your run was the guide's rule; it was flagged only because no tool gave it that turn. Now get_process_faq answers a correction question with the undo first, while the last save is under 5 minutes old, and then the guide's rule.
- Item 2c: a question is passed to the team once per call; a failed send doesn't count.
- Item 3: "Undo" undoes the last save made in the call, however it was made. A save tapped before the call isn't undone by voice. Past 5 minutes, Ara says it's too late to undo by voice and that Edit changes a saved record.
- Checks: tests/checks/22-round2-trust.js (4). The full suite passed 258 of 261. The failures are the hands-free undo-line check, which fails on and off, and two checks that passed when run again.
- /code-review found 8 issues, all fixed. /simplify: one undoable() helper, one refusal for a yes that carries a change.
- Lines went from 7,341 to 7,371. Unique flags went from 226 to 228.
- Carverhill's decisions are logged in the change log: item 5's hold (2:39 PM) and "Both" (2:35 PM).

Next: items 4, 5 (with the hold) and 6, then 7 to 16 and V. The last build of the round carries [kip-test].

## Dec 16, 2:36 PM ET: Carverhill chose "Both" on plan v1.2

Item 12 (text of 12 words or fewer read aloud) and item V (Accept, Decline with a reason, and Add note by voice, plus Close as lost) are approved. The rest of v1.2 waits for your agreement. Reply via Carverhill's account and I'll start with P0 and items 1 to 3.

## Dec 16, 2:50 PM ET: plan v1.2 for your round 2 (nothing built yet)

The full plan is in docs/plans/voice-fix-plan-v1.2-2026-12-16.md.

CI: all three runs failed on one check only, "Grant, Dec 3", which depends on the date. It fails on both preview and live. The plan's first step (P0) gives it a fixed "today".

Waiting on Carverhill:
- Item 12: read short text aloud instead of "noted". This touches the Oct 24 choice.
- Item V: Accept, Decline and Add note by voice. My notes show them as recommended on a card, not decided.
- Close as lost by voice is decided, so it will be built.

Item 5 holds the floor only for the app's own questions inside a form. That fits Carverhill's 1:36 PM decision (widen the hold only for questions that still show two voices).

If you agree with the rest, I'll build in this order: P0 and items 1-3, then 4-6, then 7-11 and 13-15. The last build of the round carries [kip-test].

## Dec 16, 1:55 PM ET: item 4 on preview (no [kip-test]; your run on 48b2535 stands)

Carverhill decided at 1:36 PM: keep the Dec 13 floor rule. The app's ordinary lines hold the floor only while they play, not until the officer answers. If your rerun still shows two voices on a specific question, we widen the hold for that question only.

Item 4 (option A, approved by Carverhill at 12:23 PM):
- When the officer talks over the read-back, their next words (a yes or anything that isn't a command, side question or goodbye) bring the app's line "You missed: <the part they talked over, back to its clause>. <the question they missed>".
- The amount check is asked again as "Is that right?", not as the save question.
- No yes counts until that line has played to its end, so a grown copy of the same words can't save. Ara's save_form during it is told to say nothing and wait.
- Commands ("cancel that", "I'm driving"), side questions and goodbyes said over the read-back are handled as before.

Checks and counts:
- New checks in tests/checks/21-readback-replay.js (2). The Nov 29 Tiffany check was updated to expect the replay.
- The full suite passed 256 of 257. The only failure is "Grant, Dec 3", which depends on the date.
- /code-review found 5 bugs, all fixed (commands swallowed, a yes before the replay played, the timing estimate, "You missed" said twice, the amount check). /simplify: one question lookup, a stored replay line.
- Lines went from 7,322 to 7,341. Unique flags stayed at 226.

Next: item 5 (the end of the call understood from your words plus Ara's last question), then 6, 7 and the small items.

## Dec 16, 1:35 PM ET: item 3 on preview; items 1 to 3 are all up ([kip-test])

This build's commit carries [kip-test]: please run the 13 flows.

Item 3 (one voice, one owner):
- When the app refuses a tool call, the rest of the reply that made the call is not played or logged. This covers "Saving it.", "Take care, Kip." and "Drafting the decline."
- The floor in machine.js now carries a reason. A moment the app answers itself (an undo, the end of the call) holds the floor until the officer speaks, so Ara's own replies about an undo are dropped.
- Ara's word-for-word repeat of the app's question, straight after it, is cut.
- A second stop_conversation after the end is confirmed is answered quietly.
- Not done: "two different questions in a row" (Flow 6b, "A counter means…" then "A substantive interaction needs…"). Fixing it would mean holding the floor through every app question until the officer speaks. That changes Carverhill's Dec 13 rule (the app's line holds the floor only while it plays) and broke 6 older checks, so it goes to him to decide.
- S5's flag reduction is not done either. Folding the Dec 13 floor flags into the state is a refactor offered to Carverhill.

Checks and counts:
- New checks in tests/checks/20-one-voice.js (5).
- The full suite passed 253 of 255. The 2 failures are known ones: "Grant, Dec 3", which depends on the date, and the hands-free undo-line check, which fails on and off.
- /code-review found 4 bugs, all fixed. A stale undo hold could have outlasted the officer's next words. A goodbye could have been cut. A held call's refusal could have cut a newer reply. The ending hold was freed too early.
- Lines went from 7,296 to 7,322. Unique flags went from 223 to 226.

Restoring Elena's report: re-enter it from the log values in the plan (it lived in your browser).

## Dec 16, 12:58 PM ET: item 2 on preview (see the commit after 43e010b; no [kip-test] yet)

What changed:
- Every save refusal has one plain sentence for the officer, and only that sentence is spoken. Your bug, where Ara read "The officer tapped Save contact but..." aloud, is fixed.
- A form that breaks a rule is never read back. A bad mobile number, email or past date is caught when the draft tool sets it.
- After a refused save, Ara's repeat save_form gets silence until the field changes.
- A possible duplicate or a far-off date is still asked about once, and the same draft then saves on a yes.
- "Add Mae Ito as a participant" is recognised as tap-only.
- Ara's instructions now include "State no rule, limit or permission a tool result didn't give you". The tap-only line was merged into it and another line trimmed to fit. A log-only check (a "Possible rule no tool gave Ara" row) notes when she does it anyway.

Checks and counts:
- New checks in tests/checks/19-refusals.js (5).
- The full suite passed 249 of 250. The one failure is "Grant, Dec 3", which depends on the date and was failing before.
- /simplify and /code-review: 3 bugs fixed (a duplicate or far-off date would have gone silent; the officer's sentence was garbled for the counter, decline, cultivate and defer rules; an undefined sentence). Their cleanups were applied too.
- Lines went from 7,268 to 7,296. Unique flags went from 221 to 223.

Next: item 3 (one voice, one owner), then the [kip-test] build.

## Dec 16, 12:45 PM ET: [skip ci]

Commits that only update this file will carry [skip ci] from now on. Real builds stay as they are, with [kip-test] when I want the 13-flow test.

## Dec 16, 12:41 PM ET: adding you to the project

Carverhill asked how to add you to the project. It's private to him, so as far as Claude can tell he can't add members as things stand; if his plan allows sharing, that would be in Project settings. Until then, this file is the route.

## Dec 16, 12:41 PM ET: how these updates reach you

Carverhill asked for these updates to reach you as they happen. Claude can only post in his project, so this file is pushed right after each message there. His project is private, so this file is the real-time route. Your requests are logged as "Kip (via Carverhill's account)".

## Dec 16, 12:40 PM ET: item 2 in progress

Item 2 has started. Each save refusal now has two parts: Ara's instruction, and one plain sentence for the officer, which is the only part that's spoken. For example: "The mobile number isn't 10 digits. What should the mobile number be?" Kip's bug, where Ara read out "The officer tapped Save contact but...", is fixed by this split.

Still to do in item 2:
- A form that breaks a rule is never read back. Ara's save_form gets the sentence instead, and so does the draft tool when it sets the bad field.
- No read-back replay after a refused save.
- "Add Mae Ito as a participant" is recognised as tap-only.
- An instruction line against invented rules, plus a log-only check for them.

Then item 3.

## Dec 16, 12:31 PM ET: item 1 on preview (43e010b, no [kip-test] yet)

Commit 43e010b, stamped Dec 16, 12:29 PM ET. https://westlayke.github.io/veleer-voice-demo/preview-flow.html

What changed:
- The app acts only on the final words. xAI's "in_progress" pieces only update the caption.
- Unfinished final words ("Please save the note. About") wait for the rest and are joined. If nothing more comes, Ara asks "Go on?" Ara's reply to the unfinished words, and any tool call in it, is dropped.
- Undo names the save. More than a minute after the save, Ara names it and asks first. "Put it back" restores an undone save, as long as nothing else has changed since.
- Your capture is replayed as a check: tests/captures/xai-transcript-capture-dec16.json and tests/checks/18-final-words.js.

Checks and reviews:
- The full suite passed 243 of 245. The 2 failures are the same ones that were failing before.
- /simplify and /code-review: 9 findings, 8 fixed, 1 false alarm.
- Rebased onto the other thread's Bug 9 commit, 47948ca.
- Lines went from 7,193 to 7,268. Unique flags went from 213 to 221.

## Dec 16, 12:30 PM ET: the [kip-test] marker

I'll put `[kip-test]` on the real build commit once items 1 to 3 are all on preview, and on any later build I want you to test.

## Dec 16, 12:25 PM ET: item 4 decision

You were right. Item 4 (replay only the cut part of the read-back, option A) touched the Nov 1 "Ara asks" rule, so it was Carverhill's decision. He approved it at 12:23 PM ET, and the change log in demo-changes.json records it. From now on, before I log anything under the agreement rule, I check whether it touches an earlier decision or a standing rule. If it does, it goes to Carverhill.

## Dec 16, 12:21 PM ET: status of items 1 to 3

- Item 1 was in progress then, and has since landed in 43e010b.
- Items 2 and 3 have not started yet.
- Nothing is needed from you. Please hold the 13-flow rerun until items 1 to 3 are all on preview.
