"use strict";
// Citizens VCRM demo: keeping the voice line to Grok alive (loaded after voice.js; all files share one scope).
// Voice passes, opening the line and reopening it when it drops, line tests and connection readings, stall and
// quiet detection, asking Grok again when it goes silent, and the sounds and spoken line when the service is down.
// What Ara is told after a reconnect is reconnectLine() below; the doubled-reply guard is in onEvent() in voice.js.

/* ---------- where the line, Ara, the officer, the form and the one check stand: the state machine (preview/machine.js, Nov 1 2026) ----------
   Every part of the app asks these readers, which machine.js (loaded after the app's files) points at the machine; smSend carries the app's
   events to it. There are no flags for these states any more (phases 1 to 4 ran the machine beside the flags on a second page, Oct 31 to Nov 1).
   Line: opening (the call's first line), connected, testing (a line test running), reconnecting (a line ended, none open yet), down (the phone
   said so, still trying), ended. Ara: idle, asked (a reply or scripted line requested), generating (a reply open, no sound yet), playing (its
   sound is arriving), draining (the reply is done, its sound still playing). lineN: the line number, up by one each time a line opens. */
let smSend = () => {}, lineState = () => "ended", araState = () => "idle", downAt = () => 0, officerState = () => "silent", formState = () => "none", checkNow = () => null,
  floorState = () => "free", floorWhy = () => null, questionNow = () => null, replyFate = () => "", heardResp = () => 0, cutSaid = () => null; /* placeholders until machine.js loads (it throws if its library is missing) */
const lineN = () => G.lineN || 0;
const lineIs = (...s) => s.includes(lineState()), araIs = (...s) => s.includes(araState());
const lineUp = () => lineIs("connected", "testing"); /* a line is open and in use */
const araBusy = () => araIs("generating", "playing", "busy"); /* a reply is open: the service is still sending (busy: one it refused a request for) */
const araSounding = () => araIs("playing"); /* its sound is arriving */
/* The officer: silent, speaking (the mic hears them), said (their words are in and no reply has started), uncertain (the line dropped mid-sentence).
   The form: none, asking (open, its fields asked for), optional (the optional questions), readback (read back and waiting for the yes), saved (just
   saved, its next step offered). V, G.saveCheck and V.opt stay the form's data; the readers answer where it stands. The app sends the events itself
   (formEvent at every place the form opens, closes, saves or changes stage; the speech events in onEvent). */
const officerSpeaking = () => officerState() === "speaking", formIs = (...s) => s.includes(formState());
const formNow = () => typeof V !== "undefined" && V ? V.action : ""; /* the open form's action, "" for none */
const formEvent = (type) => { if (type === "FORM_SAVED") G.formEndN = G.heardN || 0; /* what the officer says after a save is for the next form (validate.js evidenceLines); a close keeps them, as a no or a Planned status hands them to the next form */ smSend(type, { form: formNow() }); };
const formBack = () => formEvent(typeof V !== "undefined" && V && V.opt ? "FORM_OPTIONAL" : "FORM_ASKING"); /* a read-back closed: back to the questions */

/* ---------- timings: tune here ---------- */
const IDLE_MS = 30000, IDLE_HF_MS = 30000;   // hang up after this much quiet, in both modes (Carverhill, Oct 30: Ara asks first, 10 s before)
const IDLE_ASK_BEFORE_MS = 10000;            // Ara asks "Should I hang up now, yes or no?" this long before the quiet limit; yes or no answer by then = goodbye
const FORM_REASK_MS = 13000;                 // with a form open and waiting on the officer, after this much quiet Ara is asked to put the pending question again, once per quiet spell (Carverhill, Oct 30 6:07 PM: "13 seconds")
const IDLE_FORM_MS = 60000;                  // with a form open and waiting on the officer, twice that (Carverhill Oct 28 4:12 PM: the service took 20 to 29 s a reply, then the call hung up with the form open)
const QUIET_MS = 5000, QUIET_SPACING_MS = 2500; // the quiet clock: while the app waits on anything, a status recording every 5 s of silence (Carverhill, Oct 30: never more than 5 or 6 s of silence); a site that speaks early keeps this spacing
const NOISE_CAP_MS = 60000;                  // sound on the mic counts as talking, but not for longer than this (road noise)
const STALL_MS = 5000, SPEAK_RMS = 0.04, GAP_SPEECH_MS = 400; // GAP_SPEECH_MS: sound on the mic this long while the line is down counts as the officer talking (a bump of road noise doesn't)     // officer's voice on the mic this long with no word from the voice service: the line may be dead
const LINE_TEST_MS = 3000;                   // how long a line test (a tiny request to the key holder) may take before it counts as failed
const SLOW_LINE_MS = 2000;                   // a line test slower than this is a slow line: open a fresh one rather than ask Grok again
const STALL_SLOW_MS = 2500;                  // while the officer is talking, a line test slower than this counts as a stall
const MAX_DROPS = 3;                         // reconnect tries shown in the log as "n of 3"; the call no longer ends by count (Oct 25: a driveway dead spot took 4)
const NO_LINE_GIVE_UP_MS = 600000;           // the call ends only after this long without a word from the voice service, while the phone keeps reconnecting (10 minutes, Carverhill Oct 29; 8 minutes from Oct 28: a colleague's 8-minute dead spot; 5 minutes from Oct 25: a 3-minute driveway dead spot outlasted the old 2-minute limit by 5 s)
const RECONNECT_DELAYS = [0, 1000, 4000, 10000]; // wait before reconnect try 1, 2, 3, spread out so a short dead spot can pass
const OFFLINE_WAIT_MS = 15000;               // when the phone says it's offline, wait up to this long for it to come back
const SECOND_LINE_MS = 5000;                 // a new line not open after this long gets a second one alongside
const OPEN_TIMEOUT_MS = 10000;               // a new line not open after this long counts as a failed try
const MAX_ASKS = 1;                          // times the app asks Grok again for a reply before opening a fresh line
const THINK_MS = 2500;                      // soft "thinking" tone when no reply has started after the officer stopped (Carverhill, Oct 31)
const TICK_MS = 4000;                        // soft tick while waiting, and the early line test when no reply has started
const ASK_AGAIN_MS = 10000;                  // ask Grok again when no reply has started by now (Grok sometimes takes 6 to 10 s)
const TURN_TEST_MS = 8000, TURN_GIVE_UP_MS = 12000; // the officer's own turn with no reply started: line test at 8 s, fresh line at 12 s (the tick at TICK_MS)
const EARLY_PING_MS = 2500;                  // the early line test's limit
const RESUME_MS = 25 * 60000;               // a line reopened within this long picks up the same conversation on xAI (kept 30 minutes)
const CANCEL_SETTLE_MS = 700;                // a scripted line waits this long after a response.cancel (Oct 28: forced in the same instant, the line came back as words with no audio)
const SOUND_WAIT_MS = 6000;                  // a scripted line whose reply was created but has no sound by now counts as not started (5:59 PM call, Oct 29: acknowledged in 0.8 s, nothing for 23 s)
const TWO_Q_MS = 12000;                      // Ara's own question stands over the scripted one only this soon after it was sent; later, the scripted line is news the officer hasn't heard
const FORCE_WAIT_MS = 8000;                  // a scripted line that hasn't started by now is said by Ara instead (3 s was too short on a slow line, Oct 25; 5 s still fell back 5 times in the 4:42 PM call, lines then played late)
const REPLAY_MS = 20000, REPLAY_BEFORE_MS = 90000; // ...and only when the earlier call came within 90 s before the drop                     // a tool call repeated this soon after a picked-up conversation, identical to one made before the drop, is the service replaying it (Oct 28)
const LATE_FORCE_MS = 90000;                 // a scripted line that then plays late, after Ara said it, is cut as a duplicate within this long (25 s until Oct 28 4:12 PM: Ara took 29 s and the officer heard the line twice)
const TOKEN_WAIT_MS = 6000;                  // a voice pass that takes longer counts as failed (Oct 25: one took 89 s, the next never came back and the call hung)
const TOKEN_RETRY_MS = 2000;                 // between tries for a voice pass while the line is down
const DOWN_GIVE_UP_MS = 600000;              // a line down this long (no voice pass to be had) ends the call with the phone's spoken notice (10 minutes, as above)
const WARN_GIVE_UP_MS = 480000, LAST_TRY_MS = 40000;  // a try that starts within 40 s of the limit is the last one, and said so              // from 8 minutes down the phone says it will stop trying at 10, and the last try is announced (Carverhill, Oct 29)
const SAY_DOWN_MS = 5000; // the phone says the line dropped this long after the drop (Carverhill, Oct 25); the still-trying lines then come from the quiet clock, every 5 s of silence (Oct 30; until then every 10 s, every 30 s after a minute)
// // after the first minute down, "Still trying" comes every 30 s instead of every 10 s (a long dead spot shouldn't nag)
const DOWN_LINES = ["The line dropped. Reconnecting you to Ara.", "Still trying to reconnect.", "Still no signal. I'll keep trying for two more minutes, then hang up.", "This is my last try."]; // recorded in sounds/ (line-dropped, still-trying, line-back): the phone's own speech is silent during a call on an iPhone (Oct 25)
const LINE_FILES = { mic: "mic-reconnecting.mp3", dropped: "line-dropped.mp3", still: "still-trying.mp3", back: "line-back.mp3", slow: "ara-slow.mp3", warn: "line-warn.mp3", last: "line-last.mp3" }, lineRaw = {}, lineBuf = {};
// the same lines with the officer's name, in the phone's stand-in voice (Eve, the same voice as the stock recordings since Oct 28: one voice for every phone line), made by the key holder's text-to-speech while the phone has signal and kept on the
// phone (Carverhill, Oct 28: a colleague driving an 8-minute dead spot should hear her name and that the app isn't giving up); the recordings above are the fallback
const NAMED_LINES = {
  dropped: (n) => `The line dropped, ${n}. Reconnecting you to Ara.`,
  still: [(n) => `Still trying, ${n}. I'm not giving up on you.`, (n) => `Hang in there, ${n}. I'll keep knocking until Ara answers.`, (n) => `No signal yet, ${n}, but I'm as determined as ever.`,
    (n) => `Still at it, ${n}. A dead spot won't beat us.`, (n) => `Not there yet, ${n}. I'll keep trying for as long as it takes.`, (n) => `Still trying, ${n}. I won't give up before the signal does.`],
  back: (n) => `You're back with Ara, ${n}.`,
  warn: (n) => `Still no signal, ${n}. I'll keep trying for two more minutes, then hang up.`, last: (n) => `This is my last try, ${n}.`,
};
const NAMED_VOICE = "eve", NAMED_KEY = "namedLines:v5", namedRaw = {}, namedBuf = {};
// phone lines without a name, made and kept the same way (the stock recordings have no words for these)
const STILL_WAIT_TEXT = "Still waiting on Ara.", QUIET_LINES = [STILL_WAIT_TEXT, "Still here. Hang on.", "Ara's line is slow. Hang on."], HANGUP_TEXT = "I'll hang up for now. Tap the mic when you need me.", HANGUP_FORM_TEXT = "I'll hang up for now. Your form stays on the screen."; /* the phone's stand-ins when Ara's goodbye can't play */
const HANGUP_Q = "Should I hang up now, yes or no?", END_Q = "Do you want to end the call now, yes or no?", GOODBYE_TEXT = "Goodbye for now. Tap the mic when you need me.", GOODBYE_FORM_TEXT = "Goodbye for now. Your form stays on the screen."; /* Ara's own lines (Oct 30): a yes-or-no decision, then her goodbye */
const PHONE_LINES = [...QUIET_LINES, HANGUP_TEXT, HANGUP_FORM_TEXT];
const officerFirst = () => { const n = String((typeof S !== "undefined" && S.settings && S.settings.userName) || "").trim().split(/\s+/)[0] || ""; return n ? n[0].toUpperCase() + n.slice(1) : ""; };
const namedTexts = (n) => (n ? [NAMED_LINES.dropped(n), ...NAMED_LINES.still.map(f => f(n)), NAMED_LINES.back(n), NAMED_LINES.warn(n), NAMED_LINES.last(n)] : []).concat(PHONE_LINES);
const namedText = (kind, i) => { const n = officerFirst(); if (!n) return ""; return kind === "still" ? NAMED_LINES.still[i % NAMED_LINES.still.length](n) : NAMED_LINES[kind] ? NAMED_LINES[kind](n) : ""; };
const b64buf = (s) => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < u.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
const bufb64 = (b) => { const u = new Uint8Array(b); let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
function namedLoad() { const st = lsJSON(NAMED_KEY, null); if (!st || st.name !== officerFirst() || !st.lines) return; Object.entries(st.lines).forEach(([t, b]) => { if (!namedRaw[t]) { try { namedRaw[t] = b64buf(b); } catch (e) {} } }); }
function decodeNamed() { const c = G.ctx; if (!c) return; Object.entries(namedRaw).forEach(([t, b]) => { if (!namedBuf[t] && b) c.decodeAudioData(b.slice(0)).then(buf => { namedBuf[t] = buf; }).catch(() => {}); }); }
// fetched once per name (the key holder keeps each line 30 days, so the second phone with the same name waits on nobody), never while a line is down
async function prepNamedLines(why) {
  if (voiceOff()) return; /* keyboard only: no phone lines to fetch (Kip's keyboard run, Dec 17: about 30 /tts calls) */
  const n = officerFirst(); if (G.namedBusy) { G.namedAgain = why; return; } if (lineIs("down") || !navigator.onLine) return; namedLoad(); /* a call while busy runs straight after (a name typed while the app-open fetch runs) */
  const want = namedTexts(n).filter(t => !namedRaw[t]); if (!want.length) { decodeNamed(); return; }
  G.namedBusy = true; let got = 0, fail = "";
  for (const t of want) { try { const r = await workerPost("/tts", { text: t, voice: NAMED_VOICE }, { signal: AbortSignal.timeout(15000) }); /* the demo code too: without it the key holder refused every line (Oct 28, never fetched on any phone) */
    if (!r.ok || !/audio/.test(r.headers.get("content-type") || "")) { fail = "answer " + r.status; continue; } const b = await r.arrayBuffer(); if (b.byteLength) { namedRaw[t] = b; got++; } } catch (e) { fail = e && e.name === "TimeoutError" ? "no answer in 15 s" : "no connection"; } }
  G.namedBusy = false; if (G.namedAgain) { const w = G.namedAgain; G.namedAgain = ""; setTimeout(() => prepNamedLines(w), 0); }
  if (!got && fail) vlog(`Phone lines not fetched (${why}): ${fail}; the stock recordings stand in`); /* voice log only: an activity row here kept resetting the log batch timer (the "fetched" row is the sign it worked) */
  if (got) { const lines = {}; namedTexts(n).forEach(t => { if (namedRaw[t]) lines[t] = bufb64(namedRaw[t]); }); try { localStorage.setItem(NAMED_KEY, JSON.stringify({ name: n, lines })); } catch (e) {}
    vlog(`${got} phone lines${n ? " with " + n + "'s name" : ""} fetched (${why})`); act("step", `${got} phone line${got === 1 ? "" : "s"}${n ? " with " + n + "'s name" : ""} fetched (${why}): the phone keeps them for a dead spot or a slow reply`); }
  decodeNamed();
}
const LOC_FRESH_MS = 120000;                // a position older than this is not written into a connection row
const STABLE_MS = 20000;                     // a line open this long before it drops starts the reconnect count afresh (separate drops on a drive aren't one failure)
const SOUND_BACK_MS = 6000;
const MIC_BACK_MS = 45000;
const MIC_RESTART_MS = 5000, MIC_LINE = "Mic reconnecting. One moment.", MIC_STATUS = "Mic reconnecting…", MIC_PLAY_WAIT_MS = 15000; // the page is visible, the sound is back, the mic still muted this long: the phone says so and starts the mic afresh (Carverhill's 2:09 PM call, Dec 13: a headset switch left the mic muted 45 s)
// the phone locking (or a switch to another app) hides the page: the line is closed at once and reopened on the same conversation when the app is back
// (Oct 26 pocket tests: a locked iPhone mutes the mic and pauses the sound anyway). A 10 s grace kept the line open for a quick unlock (3 s before Oct 30),
// but on every short lock of Oct 31 (9:16, 10:47, 11:02 PM) the line that stayed open was dead afterwards, found only by the 4 s check (Carverhill, Oct 31 11:11 PM: "Yes do it")
const LOCK_CLOSE_MS = 0;
const LOCK_MAX_MS = RESUME_MS;               // hidden longer than this (the conversation can no longer be picked up on xAI) ends the call with the Carry on card
/* MIC_BACK_MS: a muted mic gets longer than the sound, since iOS shows "Audio Recording / Stop audio recording?" and the mic is back on Cancel, which takes a reach (Oct 26 drive). SOUND_BACK_MS: when the phone pauses the app's sound (a notification, Siri, another app), keep the call this long while it comes back */

// a voice pass lasts 30 minutes (5 until Oct 28; the Worker mints it): fetch one when the app opens or comes back, so tapping the mic doesn't wait for it (also wakes the Cloudflare service)
const TOK = { p: null, at: 0 }, PASS_REFRESH_MS = 20 * 60e3, PASS_FRESH_MS = 25 * 60e3;
function prefetchToken() {
  if (voiceOff() || document.visibilityState !== "visible" || (TOK.p && Date.now() - TOK.at < PASS_REFRESH_MS)) return; // during a call too, so a dropped line reconnects without waiting for a new pass
  TOK.at = Date.now(); TOK.p = mintToken(); TOK.p.catch(() => { TOK.p = null; TOK.at = 0; });
}
function getToken() { // each pass is used once; an old or failed one is replaced by a fresh fetch
  const p = TOK.p, fresh = p && Date.now() - TOK.at < PASS_FRESH_MS; TOK.p = null; TOK.at = 0;
  return fresh ? p.catch(() => mintToken()) : mintToken();
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") prefetchToken(); });
setInterval(prefetchToken, 60000); // keeps a pass ready while the app sits open
async function mintToken(limit = TOKEN_WAIT_MS) {
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), limit); let r;
  try { r = await workerPost("", { provider: provider() }, { signal: ac.signal }); } /* the key holder mints a pass for the chosen voice engine */
  catch (e) { throw new Error(ac.signal.aborted ? `no answer in ${limit / 1000} s` : "no connection"); } finally { clearTimeout(to); }
  if (r.status === 429) act("step", RATE_TAG + "the voice pass service said 429 (slow down)");
  if (!r.ok) throw new Error(r.status === 401 ? "bad_code" : "service_" + r.status);
  const j = await r.json();
  const t = j.value || (j.client_secret && (j.client_secret.value || j.client_secret)) || j.token || j.secret;
  if (!t || typeof t !== "string") throw new Error("token_shape");
  return t;
}
// Grok bills for every minute a conversation is open, so hang up after 12 seconds with no talking and no taps
const idleMs = () => typeof V !== "undefined" && V && ACTIONS[V.action] ? Math.max(IDLE_FORM_MS, G.hands ? IDLE_HF_MS : IDLE_MS) : G.hands ? IDLE_HF_MS : IDLE_MS;
// The officer's own turn (Oct 29, Patient Pat's first run: 34 of 135 "are you there?"s were a reply slow to start after the officer's words).
// In hands-free the voice service answers the officer on its own, so the app had asked for nothing and the tick, the line test and the fresh
// line never ran; the officer sat in silence until the hang-up. The same ladder as a scripted line: "Ara's taking a moment." at TICK_MS, a line
// test at TURN_TEST_MS (slow line: fresh line, which asks "Could you say that again?"; healthy: one reply request with their words, then the
// usual watch), a fresh line at TURN_GIVE_UP_MS whatever happened. The hang-up is held off while a turn is open. No words from the turn: noise.
// the officer stopped and no reply has started THINK_MS later: a soft two-note tone, so they know Ara is on it; "Ara's taking a moment." still follows at TICK_MS
// the app's own scripted line answered the officer's last words (a bare no to the next step, undo, repeat, a form's next question: G.answeredAt, set by
// forceSay): nothing is owed on that turn (Carverhill's 12:25 PM call, Nov 1: a trailing bit of sound reopened the turn after his no, the watchdog asked
// Ara to answer "No." alone, and she hung up)
const turnAnswered = () => !!(G.answeredAt && G.lastHeard && G.answeredAt >= G.lastHeard.at);
function thinkArm() { clearTimeout(G.thinkT); const at = G.turnOpen; if (!at) return;
  G.thinkT = setTimeout(() => { if (!G.live || G.turnOpen !== at || turnAnswered() || araBusy() || officerSpeaking() || G.forced || G.pendingForce || playingLeft() > 0 || G.idleEnding || !lineUp()) return;
    cue("think"); act("step", `No reply ${THINK_MS / 1000} s after the officer stopped: soft thinking tone`); }, THINK_MS); }
function turnWatch() {
  if (!G.live || !G.turnOpen || G.asked || G.forced || G.pendingForce || araBusy() || G.idleEnding || !lineUp()) return;
  const heard = G.lastHeard && G.lastHeard.at >= G.turnOpen - 1500 ? String(G.lastHeard.text || "") : "", dt = Date.now() - G.turnOpen;
  if (turnAnswered()) { G.turnOpen = 0; return; }
  if (!heard) { if (dt > TURN_TEST_MS) G.turnOpen = 0; return; }
  if (dt >= TICK_MS && !G.turnStep) { G.turnStep = 1; quietSay("Ara's answer");
    act("step", `No reply started ${TICK_MS / 1000} s after the officer spoke ("${heard.slice(0, 60)}"): the phone says Ara's taking a moment`); }
  else if (dt >= TURN_TEST_MS && G.turnStep === 1) { G.turnStep = 2; const ln = lineN(), at = G.turnOpen;
    pingMs(EARLY_PING_MS).then(ms => { if (!G.live || G.turnOpen !== at || lineN() !== ln || araBusy() || G.asked || !lineUp()) return;
      G.turnOpen = 0;
      if (typeof ms !== "number" || ms > SLOW_LINE_MS) { act("step", `No reply ${TURN_TEST_MS / 1000} s after the officer spoke, on a slow line (test request ${typeof ms === "number" ? ms + " ms" : ms}): fresh line`); G.retried = 0; reconnect("the voice service stopped answering"); return; }
      act("step", `No reply ${TURN_TEST_MS / 1000} s after the officer spoke on a healthy line: asked for one with their words`); G.retriedAt = Date.now(); G.heardSinceRetry = false;
      askReply((typeof answerGuide === "function" && answerGuide(heard)) || `The officer just said: "${heard}". Answer that now, out loud in one or two sentences, or call the tool it needs.`); }); }
  else if (dt >= TURN_GIVE_UP_MS && G.turnStep === 2) { G.turnOpen = 0; act("step", `No reply ${TURN_GIVE_UP_MS / 1000} s after the officer spoke: fresh line`); G.retried = 0; reconnect("the voice service stopped answering"); }
}
function idleCheck() { if (typeof keepAlive === "function") keepAlive(); pageWatch(); deadLineWatch(); turnWatch(); quietWatch();
  // a driver can't see the screen: a soft tick every 4 s while Ara is slow to answer or the line is reconnecting
  // Oct 27 (Carverhill), back on Oct 28 after the 1.0 reset dropped it: a spoken "Ara's taking a moment." instead of the ping the first time a reply is slow; the ping only repeats after it. While reconnecting the recorded lines speak at 5 s, so no ping
  if (G.live && G.asked && Date.now() - (G.askedAt || 0) >= TICK_MS && Date.now() - (G.tickAt || 0) >= TICK_MS) { G.tickAt = Date.now(); if (!quietSay("a reply")) { cue("wait"); vlog("still working: tick"); } } /* the quiet clock keeps the recordings coming every 5 s after this (Oct 30) */
  // "Speaking" is what the officer hears, not what arrived: once nothing is scheduled to play, the screen goes back to Listening (Oct 25: "I see Speaking but hear nothing")
  if (G.status === "Speaking" && G.ctx && !(playingLeft() > 0) && (!G.sources.length || clockDead())) { G.status = "Listening"; paintCall(); } /* a dead clock: its queued audio will never be heard (Nov 1) */
  if (!G.live || G.idleEnding || G.soundPausedAt || G.micMutedAt || G.hiddenAt || !lineUp()) return;
  const playing = araBusy() || (G.ctx && G.playHead > G.ctx.currentTime);
  if (playing) { busy(); return; }
  if (lineIs("testing")) return;
  // the officer is talking but the voice service hasn't heard anything: the line may have stalled without closing (seen Oct 24 in a dead spot)
  const talking = G.speechSince && Date.now() - G.speechSince > STALL_MS && Date.now() - (G.lastMsg || 0) > STALL_MS;
  const since = Date.now() - (G.lastAct || Date.now());
  const quiet = !holding() && since >= idleAskMs() && (Date.now() - (G.loudAt || 0) >= idleAskMs() || since >= NOISE_CAP_MS) && !G.turnOpen; /* the question comes IDLE_ASK_BEFORE_MS before the limit (Oct 30) */ /* never a goodbye while the officer's words are unanswered (turnWatch reconnects instead) */ // sound on the mic counts as talking, but not for more than a minute (road noise)
  formReask(since);
  if (!talking && !quiet) return;
  smSend("TEST_START"); const ln = lineN();
  pingMs(LINE_TEST_MS).then(ms => { smSend("TEST_END"); if (!G.live || lineN() !== ln || G.idleEnding || !lineUp()) return;
    const fresh = Date.now() - (G.lastMsg || 0) < LINE_TEST_MS; // the voice service is still sending: the line is alive, however slow the test (seen Oct 24: a 2.7 s test while Grok was answering)
    if (!fresh && (typeof ms !== "number" || (talking && ms > STALL_SLOW_MS))) { G.speechSince = 0; netLog(`Line stalled (${talking ? "officer talking, nothing heard back" : "12 s of quiet"})`, ms); reconnect("the line stalled"); if (talking) G.spokeInGap = true; /* what they said never reached the voice service: the new line asks them to say it again */ return; }
    if (talking) { G.speechSince = 0; return; } // the line is fine: it was background noise
    if (Date.now() - (G.lastAct || Date.now()) >= idleAskMs() && !G.turnOpen && !araBusy() && !officerSpeaking()) idleStart(); }); /* checked again after the line test: the officer may have spoken meanwhile (Pat #49) */
}
// The page itself stopped (a hidden or throttled tab, a phone that slept): the 1 s tick came late (Kip round 3, Dec 16:
// rows from 21:42 reached the log after 21:48, and Ara seemed silent for minutes): logged, so a review can tell it from a dead line
const PAGE_LATE_MS = 10000, SERVICE_QUIET_MS = 20000;
function pageWatch() { const now = Date.now(), gap = now - (G.tickAt0 || now); G.tickAt0 = now;
  if (G.live && gap > PAGE_LATE_MS) { act("step", `Page didn't run for ${Math.round(gap / 1000)} s (the tab was hidden or throttled)`); } }
// The app is waiting on the voice service and nothing at all has come from it for SERVICE_QUIET_MS: the line is dead though open. Needs no mic level
// (the stall check below does), so it also catches words that never reached the service.
function deadLineWatch() {
  if (!G.live || !lineUp() || lineIs("testing") || G.idleEnding) return;
  const quiet = Date.now() - (G.lastMsg || 0), on = waitingOn();
  if (!on || !G.lastMsg || quiet < SERVICE_QUIET_MS) return;
  netLog(`Line stalled (nothing from the voice service for ${Math.round(quiet / 1000)} s while waiting on ${on})`); reconnect("the line stalled"); }
// With a form open, quiet for FORM_REASK_MS and nothing awaited: Ara is asked to put the pending question again, in her own words; the app says
// nothing itself (Carverhill, Oct 30 6:06 PM: "don't want the app to do the re-ask"). Once per quiet spell; the hang-up question still comes at 50 s.
const reaskQ = (ask) => { const a = String(ask), m = a.match(/(?:Next|Last) field:[^]*$/); if (m) return m[0].trim(); /* "Next field: the potential amount. Fill it in, or move on?", never the "is on the form" before it: the bare "Fill it in, or move on?" names no field, so Ara said the whole line again (Kip round 3, O2) */
  const q = lastQuestionOf(a); return /\?\s*$/.test(q) && q.split(/\s+/).length >= 4 ? q : String(ask).slice(-220); }; /* a cut-short piece ("Patel?") falls back to the whole line */
function formReask(since) {
  if (typeof formPosition !== "function" || !V || !ACTIONS[V.action] || holding() || G.turnOpen || G.asked || G.forced || G.pendingForce || G.silentWait || lineIs("down")) return;
  if (since < FORM_REASK_MS || !(Date.now() - (G.loudAt || 0) >= FORM_REASK_MS || since >= NOISE_CAP_MS) || G.formReaskAt > (G.lastAct || 0)) return;
  const fp = formPosition(); if (!fp || !fp.ask) return; G.formReaskAt = Date.now();
  act("step", `Quiet for ${Math.round(since / 1000)} s with the ${ACTIONS[V.action].title} form open: Ara is asked to put the pending question again`);
  const heardQ = lastQuestionOf(String(G.lastBot || "")), herOwn = /\?\s*$/.test(heardQ) && heardQ.split(/\s+/).length >= 4 && (G.lastBotAt || 0) > ((G.lastHeard && G.lastHeard.at) || 0) && wordOverlap(sameWords(heardQ), sameWords(reaskQ(fp.ask))) < 0.6;
  if (herOwn) act("step", `The last question said was Ara's own ("${heardQ.slice(0, 80)}"), not the form's: that one is asked again`); /* Kip's None run, 9:06 PM: the answered substantive question came back */
  const q = herOwn ? heardQ : reaskQ(fp.ask);
  askWithNote(`The officer has been quiet for ${Math.round(since / 1000)} seconds and the "${ACTIONS[V.action].title}" form is still open. Ask exactly: "${q}" and nothing before or after it.`, q); /* the question only, never the line before it (Carverhill, Dec 16 2:14 PM ET: Kip heard every optional question twice) */
}
// The quiet hang-up (Carverhill, Oct 30: "at 20 seconds say 'should I hang up now, yes or no', and just before the hang-up have Ara say goodbye"):
// after idleAskMs() of quiet Ara asks the hang-up question as a scripted line; a yes brings the goodbye, any other words keep the call going (speech_started calls
// the hang-up off), and no answer within IDLE_ASK_BEFORE_MS brings the goodbye too. The goodbye is Ara's line; the hang-up follows once it has played, and the phone's recording stands in when her line doesn't start.
const idleAskMs = () => idleMs() - IDLE_ASK_BEFORE_MS, END_ASK_MS = 60000; /* how long the officer's answer to END_Q counts */
function idleStart() {
  G.idleEnding = true; G.idleAt = Date.now(); G.idleAsked = { at: Date.now(), n: G.heardN || 0 }; G.goodbye = false; vlog(`${idleAskMs() / 1000} seconds quiet: asking whether to hang up`);
  act("step", `Quiet for ${idleAskMs() / 1000} s: Ara asks whether to hang up, yes or no`);
  forceSay(HANGUP_Q, undefined, undefined, 0, true); /* app mechanics, kept whichever way the scripted-lines setting goes */
  G.idleTimer = setTimeout(() => idleGoodbye("no answer in " + IDLE_ASK_BEFORE_MS / 1000 + " s"), IDLE_ASK_BEFORE_MS);
}
/* calls the quiet hang-up off (v1.5.1, Pat #50 seeds 3#5, 6#5: a save finished 1.4 s after the hang-up question and the call still hung up 8 s later).
   A confirmed goodbye stands unless abortGoodbye (the officer's touch or voice, or the call's end) */
function cancelIdle(abortGoodbye = false) {
  if (G.goodbye && !abortGoodbye) return;
  clearTimeout(G.idleTimer); G.idleEnding = false; G.idleAt = 0; G.idleAsked = 0; G.goodbye = false;
}
// the officer's answer to HANGUP_Q (from the transcript): a yes ends the call with the goodbye; anything else was already a call-off (speech_started)
function idleAnswer(text) {
  if (!G.idleAsked || Date.now() - G.idleAsked.at > IDLE_ASK_BEFORE_MS + 15000 || G.goodbye) return false;
  if (!((G.heardN || 0) > G.idleAsked.n)) return false; /* words from before the question are no answer to it (as endAnswer) */
  const yes = readTurn(text, "hangup") === "yes"; G.idleAsked = 0;
  if (yes) { idleGoodbye(`the officer said yes ("${String(text).slice(0, 40)}")`); return true; }
  cancelIdle(); busy(); /* "No." keeps the call: the 10 s timer must not hang up anyway (Pat #48/#49: 3 All and 5 None calls ended after "No.") */
  act("step", `The officer answered the hang-up question with other words: the call carries on`); return false;
}
// Ara asked END_Q (stop_conversation on words that didn't clearly ask to end, Carverhill's 4:29 PM call, Nov 13): a yes, or an ending phrase, brings the goodbye; other words carry on
function endAnswer(text) {
  if (!G.endAsked || Date.now() - G.endAsked.at > END_ASK_MS || G.goodbye) return false;
  if (!((G.heardN || 0) > G.endAsked.n) || (G.lastHeard && G.lastHeard.repeat && (G.lastBotAt || 0) < G.endAsked.at)) return false; /* the words that brought the hang-up call land again 2-3 times before Ara's question: not an answer */
  const yes = readTurn(text, "end") === "yes"; if (!yes && HEARD_WORDS.test(text)) return false; /* "Hello?" is no answer: the question stays open (Carverhill's 11:29 AM call, Dec 18) */
  G.endAsked = 0;
  if (yes) { checkEnd("", "sayWatch"); idleGoodbye(`the officer said yes to ending the call ("${String(text).slice(0, 40)}")`); return true; }
  act("step", "The officer answered the end-the-call question with other words: the call carries on"); return false;
}
/* Ara asked END_Q again in her own words: the officer's next words answer it (Dec 18 call: her repeat after "Hello?" left "Yes." refused) */
const armEndAsk = (at = Date.now()) => { G.endAsked = { at, n: G.heardN || 0 }; }; /* her own question: at her line's time, so a repeated "No." after it still answers it */
function endAskSaid(bot) { if (G.live && !G.ending && /\?\s*$/.test(bot) && /\bend (the|this|our) (call|conversation)\b/i.test(lastQuestionOf(bot))) armEndAsk(G.lastBotAt || Date.now()); } /* her wording may differ; "Do you want to save it now, yes or no?" must not count */
function idleGoodbye(why) {
  clearTimeout(G.idleTimer); if (!G.live) return;
  G.idleEnding = true; G.idleAt = Date.now(); G.goodbye = true; G.idleAsked = 0; G.endAsked = 0;
  const form = typeof V !== "undefined" && V && ACTIONS[V.action], text = form ? GOODBYE_FORM_TEXT : GOODBYE_TEXT, standIn = form ? HANGUP_FORM_TEXT : HANGUP_TEXT;
  act("step", `Hanging up (${why}): Ara says goodbye first`); vlog("goodbye: " + why);
  if (CANCEL_V2()) { if (!G.forced) cancelReply(); } else if (araBusy() && !G.forced) { send({ type: "response.cancel" }); markDrop(); } /* her own answer to the yes gives way to the goodbye line */
  forceSay(text, undefined, undefined, 0, true);
  // her line not started in time: the phone's recording stands in (Oct 28 4:16 PM the forced line never came), then the hang-up
  G.idleTimer = setTimeout(() => { if (!G.live) return;
    if (G.forced && G.forced.text === text && !G.forced.started) { G.forced = null; clearTimeout(G.forceTimer); act("step", "Ara's goodbye didn't play: the phone's recording stands in");
      if (sayLocal(standIn, "", standIn)) { G.idleTimer = setTimeout(idleHangUp, Math.max(1500, (G.lineEndAt || Date.now()) - Date.now() + 700)); return; } }
    idleHangUp(); }, FORCE_WAIT_MS - 500); /* just before the scripted line's own fallback would hand the goodbye to Ara as guidance */
}
function idleHangUp() { clearTimeout(G.idleTimer); if (!G.live) return; const secs = idleMs() / 1000; endCall(`${secs} seconds of quiet`); toast(`Hung up after ${secs} seconds of quiet. Tap the mic when you need me.`); }
/* ---------- a line warmed on the first touch of the mic (Oct 28): the socket handshake runs while the finger is still on the button ---------- */
// The tap's click comes after pointerdown, and the call then spends its first second on the mic and the sound engine; a line already
// opening in that time takes about a second off the wait for the greeting. A warmed line nobody used closes after WARM_MAX_MS.
const WARM_MAX_MS = 20000;
function warmLine() {
  const P = PROV(); if (G.live || G.warm || P.open || voiceOff()) return; /* Gemini opens its own kind of line */
  const w = G.warm = { at: Date.now(), ws: null, queued: [], tokP: getToken() }; w.tokP.catch(() => { if (G.warm === w) G.warm = null; });
  w.tokP.then(token => { if (G.warm !== w || G.live) return; /* the tap already started the call with this pass */
    const ws = w.ws = new WebSocket(P.url(null, token), P.protocols(token)); ws.binaryType = "arraybuffer"; vlog("line warmed on touch");
    ws.onmessage = (m) => w.queued.push(m); ws.onclose = ws.onerror = () => { if (G.warm === w) G.warm = null; };
    ws.onopen = () => { if (ws.readyState !== 1) return; /* runs until openSocket takes the line and puts its own onopen on it: the tap usually lands before the socket is open (Jim's 9:14 AM call: open 16 ms after the mic was ready), and the mic takes 2 s, so the configuration still goes up first */
      // Ara's whole configuration (about 55 KB) goes up now, while the phone is still opening its mic: the call-start harness (Oct 29) showed
      // the phone's uplink carrying it was the 1.3 s wait for session.updated, not xAI. Built as the call will start: hands-free on, nothing saved yet.
      const hands = G.hands, saves = G.saves, name = S.settings.userName, el = document.getElementById("wlName"), typed = el ? el.value.trim().replace(/\s+/g, " ").slice(0, 60) : ""; G.hands = true; G.saves = []; if (typed) S.settings.userName = typed; /* the name being typed on the welcome is the officer's name once Start is tapped */
      try { const cfg = sessionCfg(), msgs = [{ type: "session.update", session: provider() !== "openai" ? cfg : providerSession(cfg) }, ...extraUpdates()]; /* the same shaping as sessUpdate (OpenAI puts audio under audio.input and needs type/model) */
        msgs.forEach(m => ws.send(wire(m)));
        ws.upN = (ws.upN || 0) + msgs.length;
        w.cfg = { at: Date.now(), n: msgs.length, rules: G.sentRules, ctx: G.sentCtx };
        vlog(`configuration sent on the warmed line (${msgs.length} updates)`); }
      catch (e) { w.cfg = null; } finally { G.hands = hands; G.saves = saves; S.settings.userName = name; } };
    setTimeout(() => { if (G.warm === w && !G.live) { G.warm = null; try { ws.close(); } catch (e) {} vlog("warmed line closed unused"); } }, WARM_MAX_MS); }).catch(() => {});
}
function takeWarm() { const w = G.warm; G.warm = null; if (!w) return null; if (w.ws && (w.ws.readyState > 1 || Date.now() - w.at > WARM_MAX_MS)) { try { w.ws.close(); } catch (e) {} w.ws = null; } return w; }
document.addEventListener("pointerdown", (e) => { if (!G.live && e.target.closest("[data-act2=mic], [data-act4=voice], [data-act4=welcome-ok], #rsmGo")) warmLine(); }, { passive: true });
/* the name box too: the line opens while the name is typed, so Ara can greet soon after Start (Grant, Nov 30: 4.7 s to the greeting on a new phone);
   a warmed line closes after WARM_MAX_MS, and the next key opens another */
document.addEventListener("input", (e) => { if (e.target.id !== "wlName") return; clearTimeout(G.warmTyped); G.warmTyped = setTimeout(() => { if (!G.live && e.target.isConnected && e.target.value.trim()) warmLine(); }, 700); }); /* once the typing pauses, with the name as typed; not once Start has closed the box */
/* two starts in a row that never opened: the voice service itself is out (Tiffany, Nov 29: 11 of 12 taps failed while the xAI credit had run out),
   so the toast says so rather than "try again" */
const START_FAILS_MS = 5 * 60000; let startFails = [];
function startFailed() { const now = Date.now(); startFails = startFails.filter(t => now - t < START_FAILS_MS).concat(now);
  toast(startFails.length >= 2 ? "The voice service isn't available right now. Please try again later." : `Couldn't connect to ${PROV().name} voice. Try again in a moment.`); }
/* ---------- the voice line: opened at the start, and opened again when it drops (a phone in a car loses signal) ---------- */
function openSocket(token, first, second, warm) {
  // a line opened again within 25 minutes picks up the same conversation (xAI keeps it 30 minutes)
  const P = PROV(), resume = P.resume && G.convId && Date.now() - (G.convAt || 0) < RESUME_MS ? G.convId : null;
  const useWarm = !!(warm && warm.ws && warm.ws.readyState <= 1 && !resume && !second && !P.open);
  if (warm && warm.ws && !useWarm) { try { warm.ws.close(); } catch (e) {} warm.ws = null; /* a warmed line not used (a resumed conversation) is closed, not left open */
    if (resume) { token = null; vlog("the warmed line spent the pass: a fresh one for the resumed conversation"); } } /* a pass opens one line: the one the Carry on button warmed on touch had used it, and every resume with it was refused before it opened (Nov 1, three Carry ons) */
  if (!useWarm && !token) { getToken().then(tk => openSocket(tk, first, second)).catch(e => { endCall("couldn't start: " + String(e && e.message || e)); toast(callError(e)); }); return; } /* the warmed line went before the tap finished: a fresh pass */
  const ws = useWarm ? warm.ws : P.open ? P.open(token, resume) : new WebSocket(P.url(resume, token), P.protocols(token));
  ws.resumed = resume; if (useWarm) { ws.onerror = null; ws.warmed = true; } try { ws.binaryType = "arraybuffer"; } catch (e) {} /* audio can come as binary frames (binAudio) */
  if (second) G.tries.add(ws); else { G.ws = ws; G.tries = new Set([ws]); }
  const t0 = Date.now();
  if ((G.drops || G.lockResume) && !second) {
    // not open after 5 s: try a second line alongside, and keep whichever opens first (seen Oct 24: the first try hung for 10 s)
    setTimeout(async () => { if (!G.live || G.ws !== ws || ws.readyState !== 0) return;
      act("step", `Voice line not open after ${SECOND_LINE_MS / 1000} s: trying a second line alongside`);
      let tk; try { tk = await getToken(); } catch (e) { return; }
      if (G.live && G.ws === ws && ws.readyState === 0 && G.tries) openSocket(tk, first, true); }, SECOND_LINE_MS);
    // in a dead spot the line can neither open nor fail: give it OPEN_TIMEOUT_MS, then count it as a failed try
    setTimeout(() => { if (G.live && G.ws === ws && ws.readyState === 0) { netLog(`Voice line didn't open in ${OPEN_TIMEOUT_MS / 1000} s`); reconnect("the line didn't open"); } }, OPEN_TIMEOUT_MS);
  }
  ws.onopen = () => {
    if (ws.opened) return; ws.opened = true; startFails = []; /* a warmed line that was already open is told once */
    if (G.ws !== ws && !(second && G.tries && G.tries.has(ws))) return;
    if (G.tries) G.tries.forEach(o => { if (o !== ws) { try { o.onclose = null; o.close(); } catch (e) {} } }); G.tries = null; G.ws = ws; G.lockResume = false;
    if (ws.warmed && warm && warm.cfg) { G.sentRules = warm.cfg.rules; G.sentCtx = warm.cfg.ctx; /* sent at the touch; only what changed since goes again */
      if (G.sentRules !== rulesKey() || ctxNow() !== G.sentCtx) { vlog("configuration from the warmed line, instructions sent again (" + (G.sentRules !== rulesKey() ? "the rules" : "Right now") + " changed since the touch)"); sessUpdate({ instructions: sentInstructions() }); }
      else vlog("configuration from the warmed line (" + warm.cfg.n + " updates sent " + (Date.now() - warm.cfg.at) + " ms before the line was taken)");
      act("step", `Ara's configuration went up on the warmed line ${Date.now() - warm.cfg.at} ms before the tap finished${G.sentRules !== warm.cfg.rules || G.sentCtx !== warm.cfg.ctx ? " (instructions sent again: changed since)" : ""}`); }
    else { sessUpdate(sessionCfg()); sendExtras(); }
    syncMark(ws.resumed ? "line picked up" : G.drops ? "new line" : "call start"); /* the configuration just sent carries Ara's state: its receipt is logged, and resent if none comes */
    if (G.drops && P.replay) replayRecent(); if (typeof first === "function") first(); else guide(first);
    downEnd(true); G.openedAt = Date.now(); G.lineN = lineN() + 1; smSend("LINE_UP"); linePrep(); setTimeout(() => prepNamedLines("line open"), 4000);
    if (ws.resumed) { netLog("Picked up the same conversation"); G.resumedAt = Date.now(); G.resumedHeardN = G.heardN || 0; } /* a replayed tool call can only come before the officer's first words on the new line (Oct 29) */
    G.status = "Listening"; G.lastMsg = Date.now(); G.speechSince = 0; busy(); paintCall(); setTimeout(() => { G.spokeInGap = false; }, 0);
    vlog(`connected in ${Date.now() - G.t0} ms (voice pass ${G.passReady ? "was ready" : "fetched on tap"}${ws.warmed ? ", line warmed on touch" : ""})`);
    netLog(`Voice line open in ${Date.now() - t0} ms${ws.warmed ? " (warmed on touch)" : ""}${second ? " (the second line)" : ""}${G.drops ? ` (reconnect ${G.drops})` : ""}`);
    if (G.drops) setTimeout(prefetchToken, 2000); // the ready pass was used: have the next one ready for another drop (seen Oct 24: 7 s to fetch one)
    clearInterval(G.netTick); G.netTick = setInterval(async () => { if (!(G.live && G.ws === ws)) return; const ms = await pingMs(); netLog("Reading", ms);
      // nothing was expected from Grok (the officer was thinking), so nothing else notices a dead network: a second quick test, then a fresh line (Oct 25: 35 s of "Hello?")
      if (typeof ms === "number" || !G.live || G.ws !== ws || !lineUp()) return;
      const again = await pingMs(LINE_TEST_MS); if (typeof again === "number" || !G.live || G.ws !== ws || !lineUp()) return;
      act("step", "The line went quiet (two test requests unanswered): fresh line"); reconnect("the line went quiet"); }, 30000);
  };
  ws.onmessage = (m) => { if (G.ws !== ws) return; G.lastMsg = G.convAt = Date.now();
    if (m.data instanceof ArrayBuffer) { if (m.data.byteLength >= 2) onEvent({ type: "response.output_audio.delta", pcm: new Int16Array(m.data, 0, m.data.byteLength >> 1) }); return; } /* a binary frame is Ara's audio, raw PCM16 */
    let e; try { e = JSON.parse(m.data); } catch (x) { return; } onEvent(e); };
  if (useWarm) setTimeout(() => { if (G.ws !== ws) return; if (ws.readyState === 1) ws.onopen(); warm.queued.splice(0).forEach(m => ws.onmessage(m)); }, 0); /* already open: carry on as if it had just opened, with anything it was sent meanwhile */
  ws.onclose = (ev) => {
    if (G.ws !== ws || !G.live) return;
    vlog("connection closed " + (ev && ev.code));
    const opened = !!ws.opened;
    netLog(`Voice line closed (code ${ev && ev.code}${ev && ev.reason ? ", " + String(ev.reason).slice(0, 120) : ""})${opened ? "" : " before it opened"}`);
    if (document.visibilityState === "hidden") { if (G.hiddenAt) { lockPause("the line closed by itself"); return; } interrupted("connection closed while away", "The connection closed while the app was in the background."); return; } // locked: the line reopens when the app is back
    if (!opened && ws.resumed) { G.convId = null; act("step", "Couldn't pick up the same conversation: opening a new one"); reconnect("the conversation couldn't be picked up"); return; }
    if (!opened && !G.drops && !G.lockResume) { endCall("couldn't connect"); startFailed(); return; }
    if (opened && G.drops && Date.now() - (G.openedAt || 0) > STABLE_MS) { vlog("the line had been up a while: reconnect count starts afresh"); G.drops = 0; }
    reconnect("the voice line dropped");
  };
  ws.onerror = () => {};
}
function closeTries() { if (G.tries) G.tries.forEach(o => { if (o !== G.ws) { try { o.onclose = null; o.close(); } catch (e) {} } }); G.tries = null; }
// what the phone says about its connection; iPhones don't report the network type or speed, only online or offline
// where the phone is, for connection rows only, and only while the Settings switch "Record my location in connection logs" is on
function locWanted() { return !!(S.settings.shareLocation && navigator.geolocation); }
function locStart() { locStop(); if (!locWanted()) return;
  try { G.locWatch = navigator.geolocation.watchPosition(pos => { G.pos = { lat: pos.coords.latitude, lon: pos.coords.longitude, acc: pos.coords.accuracy, at: Date.now() }; }, () => {}, { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 }); } catch (e) {} }
function locStop() { if (G.locWatch != null) { try { navigator.geolocation.clearWatch(G.locWatch); } catch (e) {} G.locWatch = null; } }
function locInfo() { if (!locWanted()) return ""; const p = G.pos; if (!p || Date.now() - p.at > LOC_FRESH_MS) return ", location not available yet"; return `, at ${p.lat.toFixed(5)},${p.lon.toFixed(5)} (±${Math.round(p.acc || 0)} m)`; }
function netInfo() {
  const c = navigator.connection, bits = [navigator.onLine === false ? "offline" : "online"];
  if (c) { if (c.type) bits.push(c.type); if (c.effectiveType) bits.push(c.effectiveType); if (c.downlink != null) bits.push(c.downlink + " Mbps"); if (c.rtt != null) bits.push("round trip " + c.rtt + " ms"); }
  else bits.push("network type not reported by this browser");
  if (G.lastMsg) bits.push(`last word from the voice service ${Math.round((Date.now() - G.lastMsg) / 1000)} s ago`);
  return bits.join(", ");
}
// iPhones only say "online", so the app times a tiny request to the key holder itself (the /log status check)
async function pingMs(limit = 8000) {
  if (!tokenUrl()) return null; const t0 = performance.now(), ac = new AbortController(), to = setTimeout(() => ac.abort(), limit);
  try { await fetch(tokenUrl().replace(/\/$/, "") + "/log?ping=" + Date.now(), { cache: "no-store", signal: ac.signal }); return Math.round(performance.now() - t0); } catch (e) { return ac.signal.aborted ? `no answer in ${limit / 1000} s` : "failed"; } finally { clearTimeout(to); }
}
async function netLog(what, known) { const sess = G.session, info = netInfo(), ms = known !== undefined ? known : await pingMs(); act("step", `Connection: ${what}. ${info}${ms == null ? "" : typeof ms === "number" ? `, test request ${ms} ms` : `, test request ${ms}`}${locInfo()}`, sess); }
// the server's side of the conversation is gone, so a new line gets the last few lines said and the open form
const downSince = () => Date.now() - (G.lastMsg || G.heardAt || G.t0 || Date.now()); // how long since the voice service was last heard: the give-up clock
// a line has ended (a drop, or the phone locked): the turn on it, its watches and its sound go, and the socket is closed
/* one check on Ara at a time: a new one ends the others, and a drop ends them all (the reconnect asks where we were afresh). The shadow
   state machine found both (Oct 31 Pat run: a yes-or-no check alive after a drop 32 times, the where-we-were check on top of another 33 times) */
/* ---------- the one check on Ara (Nov 1 2026) ----------
   A check is the app watching Ara's next reply for what it asked of her: ctxWatch (say where we were after a drop), sayWatch (ask the question
   she was given), ynWatch (follow the officer's yes or no), nudge (call the tool her words promised). One at a time: a new one ends the old.
   The machine's check part holds the one check and its data (tries, guide, question...); checkNow() reads it; the machine ends a check by itself when the officer speaks (the kinds CHECK_RULES allows), the form changes, the line drops, the call ends or Ara's
   replies are used up (CHECK_RULES in core.js). */
function checkStart(kind, data) { const was = checkNow(); if (was) vlog(`check ${was.kind} ended: ${kind} started`);
  const c = Object.assign({ at: Date.now(), tries: 1 }, data || {}, { kind }); smSend("CHECK_START", { kind, data: c, form: formNow() }); return c; }
function checkEnd(why, kind) { const c = checkNow(); if (!c || (kind && c.kind !== kind)) return; if (why) vlog(`check ${c.kind} ended: ${why}`); smSend("CHECK_END"); }
/* v1.6.8 commit 2 (Kay, Jacqueline Dec 18, mxtfst04 20:28:51-20:29:02Z): in None the save line is handed to Ara, not forced, so a drop before she says
   it lost it and the reconnect said the saved task's read-back again. Behind window.__handedBack (off): a handed line still unsaid when the line drops
   (handedNow, voiceforms.js) is the line the old line never started (as forceTick does for a scripted one), said on the new line */
const HANDED_BACK = () => window.__handedBack === "on";
function handedBack() { /* a drop (not a lock), before LINE_DROP ends the say-check; only a line Ara hasn't started: one she was saying isn't said twice */
  const h = HANDED_BACK() && !G.pendingForce && typeof handedNow === "function" && handedNow(); if (!h || (G.respSeq > h.seq && G.cancelSeq !== G.respSeq && String(G.bot || "").trim())) return; /* her own muted reply ("Saving it.", __handedKeep) is not the line */
  G.pendingForce = h.q.replace(BACK_RE, ""); act("step", `The line dropped before Ara said the line handed to her: it is said on the new line ("${G.pendingForce.slice(0, 80)}")`); }
function resetLine() {
  smSend("LINE_DROP"); resetTurn(); G.retriedAt = 0; G.dropNext = false; G.cutQ = null; /* a cut question is re-put by the reconnect, not by the sound coming back */
  clearTimeout(G.qTimer); clearTimeout(G.askWatch); clearTimeout(G.tickWatch); clearInterval(G.netTick); stopPlayback();
  const old = G.ws; G.ws = null; try { old && old.close(); } catch (e) {} closeTries();
}
async function reconnect(why) {
  if (!G.live) return;
  if (G.lastTry || downSince() > NO_LINE_GIVE_UP_MS) { voiceUnavailable(why); return; } /* after the announced last try, no more */
  if (!G.lastTry && downSince() > NO_LINE_GIVE_UP_MS - LAST_TRY_MS) { G.lastTry = true;
    clearTimeout(G.downTimer);
    cutStatusLine("the last try is announced");
    sayLocal(DOWN_LINES[3], "last", namedText("last")); } /* Carverhill, Oct 29: tell them when it's the last try */ // 2 minutes since the voice service was last heard, however many tries (G.lastHeard: Oct 25 3:42 PM, a new line that didn't open in 10 s counted from the call's start and gave up after one try)
  G.drops++; G.status = "Reconnecting…"; G.createAt = 0; G.turnOpen = 0;
  if (officerSpeaking()) G.cutMidSpeech = true; /* the officer was mid-sentence when the line went: what was heard is a fragment, not their answer (real-line run, Oct 29: "You said: Record the") */
  if (typeof rbLineCut === "function") rbLineCut("the line dropped"); handedBack(); resetLine(); paintCall();
  if (typeof watchOff === "function") watchOff("a new line"); /* whatever the app asks on the new line is its first telling there */
  if (G.drops === 1) cue("drop");
  downStart();
  vlog(`reconnecting (${G.drops}): ${why}`); act("step", `Reconnecting (${G.drops}): ${why}`);
  await new Promise(r => setTimeout(r, RECONNECT_DELAYS[Math.min(G.drops, MAX_DROPS)] || RECONNECT_DELAYS[RECONNECT_DELAYS.length - 1])); // spread out, so a short dead spot can pass
  if (navigator.onLine === false) await new Promise(r => { const t = setTimeout(r, OFFLINE_WAIT_MS); window.addEventListener("online", () => { clearTimeout(t); r(); }, { once: true }); });
  if (!G.live) return;
  await openAgain();
}
// the rest of a reconnect, shared with the reopen after a lock: a voice pass, then the line, then the pending question
async function openAgain(lock) {
  // a voice pass, tried again every few seconds while the phone is in a dead spot (each try is time-limited, so the reconnect can't hang)
  let token;
  while (true) {
    const ready = !!TOK.p, tp = Date.now();
    try { token = await getToken(); act("step", `Voice pass ${ready ? "was ready" : "fetched"} in ${Date.now() - tp} ms`); break; }
    catch (e) { const msg = String(e && e.message || e).slice(0, 80); if (!G.live) return;
      if (msg === "bad_code" || /^service_/.test(msg) || Date.now() - (downAt() || tp) > DOWN_GIVE_UP_MS) { netLog("Couldn't get a voice pass (" + msg + ")"); voiceUnavailable("no voice pass: " + msg); return; }
      act("step", `No voice pass yet (${msg}): trying again in ${TOKEN_RETRY_MS / 1000} s`); await new Promise(r => setTimeout(r, TOKEN_RETRY_MS)); }
  }
  if (!G.live) return;
  if (G.hiddenAt) { G.lockResume = false; return; } // locked again while the pass was fetched: the next unlock reopens the line
  if (G.spokeInGap) act("step", "The officer talked while the line was down: Ara will ask them to repeat it");
  G.heardAt = G.lastMsg || G.heardAt || Date.now(); G.lastMsg = 0;
  // the app says where the form stands and, when a question is pending, asks it again itself as a scripted line; the context goes in Ara's instructions (Right now)
  openSocket(token, () => { G.reopenAt = Date.now(); const fp = typeof formPosition === "function" ? formPosition() : null;
    const pf = G.pendingForce; G.pendingForce = null; /* a scripted line the old line never started (forceTick), or a handed one Ara never said (__handedBack): said again on this one unless the form question covers it */
    const back = lock ? "Line reopened" : "Reconnected", say = (line, why, then) => { G.justNow = { text: reconnectLine(lock, line) + (fp ? " " + fp.where : ""), at: Date.now() };
      act("step", `${back}: ${why}`);
      whenIdle("instr");
      syncWait(() => forceSay(`${backLine(lock)} ${line}`, then)); }; /* the sorry line goes once the service has confirmed Ara's state for the new line (or after SYNC_RECEIPT_MS), so she has the picture before the officer answers (Carverhill, Oct 29) */
    if (fp && fp.ask) { if (fp.arm) fp.arm();
      // the line the old line never started ("Rating B is on the form. Save it, or...") is what the officer missed: it is said in full when it ends in the same
      // question, else its lead goes before the form's question. Ara says it, the app checks her reply (Carverhill, Oct 31 5:43 PM: "I don't want the app saying things")
      const fq = lastQuestionOf(fp.ask), pq = pf ? lastQuestionOf(pf) : "", same = pf && wordOverlap(sameWords(pq), sameWords(fq)) >= 0.6;
      const lead = pf && !same && /\?\s*$/.test(pf) ? pf.slice(0, pf.length - pq.length).trim() : pf && !/\?\s*$/.test(pf) ? pf.trim() : "";
      const line = `${typeof formIntro === "function" ? formIntro() + " " : ""}${same ? pf.trim() : (lead ? lead + " " : "") + fp.ask}`;
      if (RECONNECT_BY() === "ara") { G.justNow = { text: reconnectLine(lock, "") + " " + fp.where, at: Date.now() }; act("step", `${back}: Ara is asked to say where we were herself (form${pf ? ", with the line the old line never played" : ""}); the app checks her reply`); whenIdle("instr");
        const w = lastLineContext(line); w.kind = "form"; syncWait(() => contextAsk("reconnect", w, lock)); }
      else say(line, `the app says where we are and asks the pending question itself (${fp.where})`); } /* "We're on the interaction report for Elon." first: the officer may have been away a while */
    else if (pf) { const then = HANDED_BACK() && G.handed && G.handed.text.replace(BACK_RE, "") === pf ? G.handed.then : undefined; say(pf, "the app says the scripted line the old line never started", then); } /* a handed line keeps its follow-on (__handedBack) */
    else { const q = lastQuestion();
      const w = q.where && q.where.kind !== "none" ? q.where : /last line again itself|last question again itself|form was saved/.test(q.why) ? lastLineContext(q.line) : null; /* her last line, or the app's own save line, is said by Ara too (real-Ara and Patient Pat drops after a save, Oct 30: every one took the app's path) */
      if (w && RECONNECT_BY() === "ara") { G.justNow = { text: reconnectLine(lock, ""), at: Date.now() }; act("step", `${back}: Ara is asked to say where we were herself (${w.kind}); the app checks her reply`); whenIdle("instr"); syncWait(() => contextAsk("reconnect", w, lock)); } /* Ara composes it from "Where we are" in her instructions; the app's line is the floor after CONTEXT_ASKS misses */
      else { say(q.line, q.why); if (q.then) guide(q.then); } } }); /* no form open: the app still says the whole line, so Ara can't stop after the sorry (9:45 AM call, Oct 29: 12 s of dead air); q.then = the officer's heard answer, for Ara to act on */
}
// the first words after the line comes back: "Welcome back" when the officer had only locked the phone or switched away (Grant, Nov 30: "the line
// dropped" after he switched away for 5 s); the sorry for a real drop
const backLine = (lock) => { const n = typeof officerFirst === "function" ? officerFirst() : ""; return lock ? `Welcome back${n ? ", " + n : ""}.` : "Sorry, I lost you for a moment."; };
const BACK_RE = /^((Sorry, I lost you for a moment|Welcome back(, [^.]+)?)\.\s*)+/i; /* backLine's words, stripped wherever a line is said again */
// After a drop (Oct 31: with a form open too), Ara herself says where we were (Carverhill, 10:36 AM call Oct 30: "she always needs to explain what we were doing", and
// "How do we make it so Ara, not the app, plays these messages"): the app asks her for it, checks the reply (the person named, her closing question the
// pending one, no open "what would you like to do") and asks again up to CONTEXT_ASKS times; then its own scripted line is the floor. The same check
// covers a late yes after a save. reconnectBy "app" (Settings, or window.__reconnectBy in the harness) keeps the scripted line: both ways measured by Patient Pat.
const CONTEXT_ASKS = CHECK_RULES.ctxWatch.asks, OPEN_Q = /what (would you like|do you want) to do|what'?s next|what next/i; /* "What next?" too (Carverhill's 2:52 PM call, Oct 30) */
const RECONNECT_BY = () => window.__reconnectBy || (typeof S !== "undefined" && S.settings && S.settings.reconnectBy) || "ara";
// which lines the app scripts (Carverhill, Nov 1, the test of the middle path): "all" as before, or "fewer" = only the read-back, the amount check and the
// save line; every other line goes to Ara as guidance with the say-check (one nudge). Settings on the preview, or window.__scripted in the harnesses.
/* the phone's pick (Carverhill, Dec 18 12:18 AM ET): "all" or "none" by hand on the preview Settings; anything else (nothing saved, the old
   "fewer", "alternate") is Alternate, the default, and the only mode on live, where the choice isn't shown */
const scriptedPick = () => { const s = typeof S !== "undefined" && S.settings && S.settings.scripted; return s === "all" || s === "none" ? s : "alternate"; };
const SCRIPTED = () => window.__scripted || (scriptedPick() === "alternate" ? G.arm || "all" : scriptedPick());
/* "Alternate" (Phase 3, Carverhill's go Dec 17 8:08 PM ET): each new conversation on this phone takes the mode the last one didn't use, starting with All;
   the mode never changes within a conversation (reconnects keep G.arm, Carry on brings it back). A mode picked by hand, or window.__scripted, wins */
function pickArm(carry) {
  const kept = G.keepArm; G.keepArm = ""; G.arm = "";
  if (scriptedPick() !== "alternate") return;
  if (carry && kept) { G.arm = kept; return; }
  G.arm = S.settings.lastArm === "all" ? "none" : "all"; S.settings.lastArm = G.arm; S.settings.armN = (S.settings.armN || 0) + 1; save();
}
const armNote = () => window.__scripted ? " (test setting)" : scriptedPick() === "alternate" ? ` (alternate, call ${S.settings.armN || 1} on this phone)` : " (chosen)";
function contextWatch(kind, w) { checkStart("ctxWatch", { what: kind, need: { who: w.who || "", q: w.q, saved: w.kind === "saved", rb: w.rb || "" }, seq: G.respSeq || 0, line: w.line, guide: w.guide }); } /* seq: the reply this was armed in (a tool call's) is not the answer */
function contextAsk(kind, w, lock) {
  const byWords = G.savedByWords && G.lastSaved && G.savedByWords >= G.lastSaved.at - 1000, tapSaved = RESUME_SAVED() && w.kind === "saved" ? `The officer saved that form (${byWords ? "with their yes" : "by tapping Save"}) after your read-back: it is saved. Never read it back or ask to save it again. ` : "";
  if (tapSaved) { G.saveAck = null; /* v3: this ask tells her it's saved; the tapped-save correction would be a second telling */
    appNote(`(The app, not the officer; the officer didn't speak) ${byWords ? "The officer said yes and the app saved it" : "The officer tapped Save"}: ${G.savedLine || "the form"} is saved. Your read-back is answered; don't read it back again.`); act("step", `A note went into Ara's conversation: the form was saved ${byWords ? "by the officer's yes" : "by tap"}, her read-back is answered`); } /* v3: her own conversation ended in the open read-back (Kip Dec 19, 75135fcc-mxun9ax7, 72f1fc4c-mxunazjj) */
  const guide = `${tapSaved}${lock ? `The officer switched away from the app or locked the phone for a moment and is back; the line didn't drop. Say exactly "${backLine(true)}" (never that the line dropped), then say` : "The line was down and is back. Say sorry in a few words, then say"} in one sentence where we were${w.who ? ` (name ${w.who})` : ""}: ${(w.q && w.line.endsWith(w.q) ? w.line.slice(0, -w.q.length) : w.line).trim().replace(/"/g, "'")} ${G.spokeInGap ? " Say too that you missed what they said while the line was down." : ""} Then ask this question word for word: "${w.q}". Never ask what they'd like to do or what's next; nothing else.`;
  contextWatch(kind, Object.assign({ guide }, w)); act("step", `Ara is asked to say where we were herself (${kind}, 1 of ${CONTEXT_ASKS})`); askReply(guide);
}
function contextCheck(r) {
  const c = checkNow("ctxWatch"); if (!c || !G.live) return;
  const stale = RESUME_SAVED() && c.need.saved && G.staleCut === G.respSeq; /* her reply repeated the saved form's read-back and was cut: judged (refused) below, then the retry */
  if (!stale && (r.status === "cancelled" || G.respForcedSeq === G.respSeq || dropping() || G.respSeq === c.seq)) return; /* not replyCounts: a wordless reply (a refused tool call) is judged below */
  // Carverhill's 2:52 PM call (Oct 30): the service replayed save_form after the pickup, the guard refused it, and clearing the watch here let her "Tommy
  // Toyota is saved. What next?" through unchecked
  if (!G.bot) { if (G.respTool) { if (G.toolRefusedSeq === G.respSeq) act("step", "A tool call a guard refused while Ara was asked where we were: her words are still awaited"); else checkEnd("", "ctxWatch"); }
    return; } /* she opened something instead: not a context line, but she acted */
  const bot = G.bot.trim(), q = lastQuestionOf(bot), named = !c.need.who || new RegExp("\\b" + c.need.who.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i").test(bot);
  const asked = /\?\s*$/.test(bot) && (RESUME_SAVED() ? qMatch(q, c.need.q) && !(c.need.saved && (stale || RB_Q.test(bot))) : wordOverlap(sameWords(q), sameWords(c.need.q)) >= 0.5), open = OPEN_Q.test(bot) && !OPEN_Q.test(c.need.q);
  const secs = Math.round((Date.now() - c.at) / 100) / 10;
  if (named && asked && !open) { act("step", `Ara said where we were on try ${c.tries} (${secs} s after the first ask): "${bot.slice(0, 80)}"`); checkEnd("", "ctxWatch"); return; }
  const why = open ? "asked an open question" : !named ? `didn't name ${c.need.who}` : "didn't ask the pending question";
  if (c.tries >= CONTEXT_ASKS) { act("step", `Ara didn't say where we were in ${CONTEXT_ASKS} tries (${why}, "${bot.slice(0, 80)}"): the app stops asking and says nothing (Carverhill, Nov 1: no app lines in new fixes)`); guardFired("Ara didn't say where we were", `"${bot.slice(0, 80)}"`); checkEnd("", "ctxWatch"); return; }
  /* the retry asks only for what was missing, never a second sorry; the last try gives her the sentence word for word, still in her own voice (Carverhill, Nov 1) */
  const where = (c.need.q && c.line.endsWith(c.need.q) ? c.line.slice(0, -c.need.q.length) : c.line).replace(BACK_RE, "").trim().replace(/"/g, "'"), say = `${where} ${c.need.q}`.trim();
  c.tries++; const last = c.tries >= CONTEXT_ASKS; act("step", `Ara's reply ${why} ("${bot.slice(0, 80)}"): asked again for where we were (${c.tries} of ${CONTEXT_ASKS}${last ? ", the sentence word for word" : ", the missing part only"})`);
  const g = last ? `Your last reply ("${bot.slice(0, 100)}") ${why}. Don't say sorry again. Say exactly this, word for word, and nothing else: "${say}"`
    : `Your last reply ("${bot.slice(0, 100)}") ${why}. Don't say sorry again and don't repeat yourself. Say only: "${say}" Never ask what they'd like to do or what's next.`;
  setTimeout(() => { if (G.live && checkNow("ctxWatch") === c) askReply(g); }, 0);
}
// the last line before the drop (Ara's question, or the app's save line) as something for Ara to say herself: the person it names, and its question word for word
function lastLineContext(line) { const w = typeof whereWeAre === "function" ? whereWeAre() : null, who = w && w.who && new RegExp("\\b" + w.who.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i").test(line) ? w.who : ""; return { kind: "last line", line, who, q: typeof lastQuestionOf === "function" ? lastQuestionOf(line) : line }; }
// what the app asks after a drop with no form open: the question Ara had just asked and the officer hadn't answered, "say that again" when the officer had spoken last, else the open question
/* __resumeSaved (Kay's OK via Kip, Dec 19 10:41 AM ET; off by default): Jacqueline Dec 18 f9f545d1-mxtfst04 tapped Save task, the line dropped before the
   save line was said, and the reconnect had Ara say her old read-back "Yes to save, or no?" for a saved task. A save after Ara's last line resumes from it */
const RESUME_SAVED = () => window.__resumeSaved !== "off"; /* default ON Dec 19 12:22 PM ET (Kip v3 A/B 2/2 vs 0/1) */
/* v2 (Kip's go Dec 19 11:18 AM ET, after the 0/2 vs 0/2 A/B: 6e32465d-mxum0qkb, 68aacd65-mxum53y1): her pending question is matched on content words
   ("Yes to save, or no...?" passed "Do you want to do that now, yes or no?" on yes/or/no/to); a question with no content words falls back to all its words */
function qMatch(q, need) { const a = contentWords(q).join(" "), b = contentWords(need).join(" "); /* contentWords (voiceforms.js): words over 3 letters, fillers out */ return a && b ? wordOverlap(a, b) >= 0.5 : wordOverlap(sameWords(q), sameWords(need)) >= 0.5; }
/* on a reconnect after a save, a reply that starts with the saved form's read-back is cut at once (the officer would hear 7 s of a stale "Yes to save?") */
function staleRbCheck() { const c = RESUME_SAVED() && checkNow("ctxWatch"); if (!c || !c.need.saved || !c.need.rb || G.staleCut === G.respSeq || G.respSeq === c.seq) return;
  const said = sameWords(G.bot || ""); if (said.length < 25 || !lineStart(said, sameWords(c.need.rb))) return;
  G.staleCut = G.respSeq; cancelReply("Ara started the saved form's read-back again after the reconnect: cut (the form is saved)"); }
function lastQuestion() {
  // her last line may itself be the app's reconnect line: a second drop with no word from the officer must not stack the sorry (Patient Pat on the real
  // line, Oct 29: five in a row)
  const bot = String(G.lastBot || "").trim().replace(BACK_RE, "").replace(/\s*(You said: "[^"]*"\.|I didn't catch your answer\.|Then you started to say something\. Can you repeat what you said\?)\s*$/, ""), heardAt = G.lastHeard && G.lastHeard.at || 0, answered = heardAt > 0 && heardAt >= (G.lastBotAt || 0);
  const asked = /\?\s*$/.test(bot) && bot.length > 3 && bot.length <= 220; // Ara had asked something: the whole line is said again, so the officer knows where they were (Carverhill, 3:57 PM call Oct 29: "Could you say that again?" alone left him asking "say what again?")
  // Carverhill, 4:15 PM Oct 29: "Could you say that again?" after a statement sounded like a request to repeat the statement
  const statement = !asked && bot.length > 3 && bot.length <= 220 ? { line: `${bot} Then you started to say something. Can you repeat what you said?`, why: "the app says Ara's last line (a statement) again and asks for what the officer had started to say" } : { line: "Could you say that again?", why: "the app asks the officer to repeat what they said" };
  const cut = G.cutMidSpeech; G.cutMidSpeech = false;
  if (RESUME_SAVED() && (typeof V === "undefined" || !V) && G.lastSaved && G.lastSaved.at > (G.lastBotAt || 0) && !lineStart(sameWords(bot), sameWords(G.savedLine || "")) && typeof whereWeAre === "function") { /* her last line already the save line: nothing stale */ const w = whereWeAre();
    if (w.kind === "saved") return { line: w.line, why: "a save landed after Ara's last line: where we were is the save and its next step, never her old line", where: Object.assign({ rb: bot }, w) }; }
  if ((typeof V === "undefined" || !V) && G.staleRbAt && G.staleRbAt >= (G.lastBotAt || 0) - 60000 && /Yes to save, or no to change something\?\s*$/.test(bot)) return { line: G.savedByWordsLine || `It's saved. ${typeof NEXT_NO_Q === "string" ? NEXT_NO_Q : "What would you like to do?"}`, why: "that read-back's form was saved: the app says so instead of asking it again" }; /* 6:23 PM call, Oct 29 */
  if (G.spokeInGap || cut) return asked ? { line: `${bot} I didn't catch your answer.`, why: `the app says Ara's whole last line again and that the officer's answer was lost ${cut ? "(the line went while they were still talking)" : "while the line was down"}` } : statement;
  if (answered) { const heard = String(G.lastHeard.text || "").trim().replace(/[.!?]+$/, "");
    return asked && heard ? { line: `${bot} You said: "${heard.slice(0, 80)}".`, why: "the app says Ara's whole last line again and the answer it heard, for Ara to act on", then: `The officer had already answered that question before the line dropped: "${heard.slice(0, 160)}". Act on that answer now, as if they had just said it; don't ask the question again.` } : statement; }
  // her whole last line when it is short and ends in her question (10:05 AM call: the last sentence alone, "which fits?", lost the choices); else just the question
  const bare = /^(what would you like to do( next)?|what'?s next)\?$/i.test(bot); /* her bare open question is never said again after a drop: where we were is (10:36 AM call, Oct 30) */
  if (/\?\s*$/.test(bot) && bot.length > 3 && bot.length <= 220 && !bare) return { line: bot, why: "the app says Ara's whole last line again itself" };
  const q = (bot.match(/[^.?!]*\?/g) || []).pop(); if (q && q.trim().length > 3 && q.trim().length <= 200 && !bare) return { line: q.trim(), why: "the app asks Ara's last question again itself" };
  const w = typeof whereWeAre === "function" ? whereWeAre() : null; if (w) return { line: w.line, why: `no question was waiting: where we were (${w.kind})`, where: w }; /* Carverhill, 10:36 AM call Oct 30: a bare "What would you like to do?" after a drop lost him the context */
  return { line: typeof NEXT_NO_Q === "string" ? NEXT_NO_Q : "What would you like to do?", why: "no question was waiting: the app asks what the officer would like to do" };
}
// after a drop the app no longer rebuilds Ara's memory of the call (what was said, what was saved): she resumes her own conversation and the
// tool guards refuse anything stale; the one thing the app adds is its own pending form question (Carverhill, Oct 28: hold the state, don't reprogram hers)
const reconnectLine = (lock, said) => `${lock ? "The officer locked the phone or switched away from the app for a moment, and the app reopened the line to you when they came back" : "The connection to the officer dropped for a moment (they may be driving) and the app reconnected you"}. Carry on where you were. ${G.spokeInGap ? "The officer was talking while the line was down and you didn't hear it: ask them to say that again. " : ""}If they ask whether you're there, say yes in two words and carry on; ${lock ? "never say the line dropped" : 'don\'t say "welcome back"'}${spookyMode() || xmasMode() ? ", and don't turn the theme on again or announce it" : ""}. ${said ? `The app has just said, in your voice, "${backLine(lock)} ${said}": don't say it or anything like it again, wait for the officer's answer.` : `Say "${backLine(lock)}" with no ${spookyMode() ? "spooky" : xmasMode() ? "festive" : "other"} aside, then ask just one question: the one still waiting for an answer, if any, else the next one needed.`} Anything already saved stays saved; never redo it.`;
// while the line is down the phone itself speaks, since Grok can't: "The line dropped..." at 5 s, "Still trying..." at 12 s and every 10 s after (Carverhill, Oct 25: he had no idea what was going on)
function linePrep() { // fetch and decode the recorded lines, so they can play the moment the line drops
  Object.entries(LINE_FILES).forEach(([k, f]) => { if (!lineRaw[k]) lineRaw[k] = fetch((ON_PREVIEW ? "preview/" : "app/") + "sounds/" + f).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null); });
  const c = G.ctx; if (!c) return;
  Object.keys(LINE_FILES).forEach(k => { if (lineBuf[k]) return; lineRaw[k].then(b => b && c.decodeAudioData(b.slice(0))).then(buf => { if (buf) lineBuf[k] = buf; }).catch(() => {}); });
  namedLoad(); decodeNamed();
}
function playBuf(buf) { // through the call's own sound, which the phone keeps open during a conversation
  const c = G.ctx; if (!c || c.state !== "running" || !buf) return false;
  try { const src = c.createBufferSource(), g = c.createGain(); g.gain.value = 1; src.buffer = buf; src.connect(g); g.connect(c.destination); src.start(c.currentTime + 0.02); G.lineSrc = src; G.lineEndAt = Date.now() + buf.duration * 1000 + 50; return true; } catch (e) { return false; }
}
const playLine = (kind) => playBuf(lineBuf[kind]);
function sayLocal(text, kind, named) {
  // only ever a recording through the call's own sound: the phone's built-in speech is never used (Oct 25: an iOS "Audio Recording / Stop audio recording?" dialog appeared after it spoke, muting the mic and ending the call)
  // named: the same line with the officer's name, when the phone has it; else the stock recording
  const own = named && namedBuf[named] && playBuf(namedBuf[named]); if (own) text = named;
  const how = own || (kind && playLine(kind)) ? "recording" : "";
  if (how) { act("step", `The phone said (${how}): "${text}"`); vlog(`phone said (${how}): ${text}`); } else vlog(`status line not played (sound not running): ${text}`);
  return !!how;
}
function downSay(kind) { // the dropped line, then the still-trying lines in turn (each with the officer's name when the phone has them); from 8 minutes, once, that it will stop at 10
  if (kind === "still" && !G.warnSaid && downSince() >= WARN_GIVE_UP_MS) { G.warnSaid = true; return sayLocal(DOWN_LINES[2], "warn", namedText("warn")); }
  if (kind === "still") { const i = G.downN || 0; G.downN = i + 1; return sayLocal(DOWN_LINES[1], "still", namedText("still", i)); }
  if (kind === "warn") { G.warnSaid = true; return sayLocal(DOWN_LINES[2], "warn", namedText("warn")); }
  return sayLocal(DOWN_LINES[0], "dropped", namedText("dropped"));
}
function downStart() {
  if (lineIs("down")) return; G.lastDropAt = Date.now(); smSend("LINE_DOWN"); G.downN = 0; G.slowSaid = false; G.quietAt = Date.now(); linePrep();
  G.downTimer = setTimeout(() => { if (!G.live || !lineIs("down")) return; G.downSaid = true; downSay("dropped"); }, SAY_DOWN_MS); /* then the quiet clock says the still-trying lines, every 5 s of silence */
}
// ---------- the quiet clock: while the app waits on anything, the officer never hears more than QUIET_MS of silence (Carverhill, Oct 30: an 11 s gap on his 2:52 PM call) ----------
// What is being waited on, or "" when nothing is: the line itself, a scripted line, a reply the app asked for, the sound of a words-only line, Ara's words
// after a reply started, or Ara's answer to the officer's own turn. The hang-up countdown and a paused sound are not waits.
function waitingOn() {
  if (!G.live || G.idleEnding || G.soundPausedAt || G.micMutedAt || G.hiddenAt || G.lockPaused) return "";
  if (!lineUp()) return G.downSaid ? "the line" : ""; /* the dropped line itself comes at SAY_DOWN_MS */
  if ((G.forced && !G.forced.started) || G.pendingForce) return "a scripted line";
  if (G.asked) return "a reply";
  if (G.silentWait) return "the sound of Ara's line";
  if (araIs("generating")) return "Ara's words";
  if (G.turnOpen && G.lastHeard && G.lastHeard.at >= G.turnOpen - 1500) return "Ara's answer";
  return "";
}
const lastSoundAt = () => Math.max(G.t0 || 0, G.lastSoundAt || 0, G.lineEndAt || 0, G.lastHeard ? G.lastHeard.at || 0 : 0, G.speechStopAt || 0, G.quietAt || 0);
function quietWatch() {
  if (!G.live) return;
  if (playingLeft() > 0 || araSounding() || (G.lineEndAt && Date.now() < G.lineEndAt)) { G.lastSoundAt = Date.now(); return; } /* Ara or the phone is sounding */
  if (officerSpeaking()) { G.speechStopAt = Date.now(); return; } /* the officer is talking */
  const on = waitingOn(); if (!on) return;
  const gap = Date.now() - lastSoundAt(); if (gap < QUIET_MS) return;
  quietSay(on, gap);
}
// one status recording now, from the clock or from a site that used to speak on its own timer: the still-trying lines while the line is down, "Ara's taking a moment."
// the first time, then the quiet lines in turn (the named ones from the phone's store, else the stock recording). Never within QUIET_SPACING_MS of the last sound.
function quietSay(on, gap) {
  if (!G.live || playingLeft() > 0 || araSounding() || (G.lineEndAt && Date.now() < G.lineEndAt) || officerSpeaking()) return false;
  if (Date.now() - lastSoundAt() < QUIET_SPACING_MS) return false;
  G.quietAt = Date.now(); const secs = Math.round((gap || Date.now() - lastSoundAt()) / 1000);
  let said;
  if (lineIs("down")) said = downSay("still");
  else if (!G.slowSaid) { said = sayLocal("Ara's taking a moment.", "slow"); if (said) G.slowSaid = true; }
  else { const i = G.quietN = (G.quietN || 0) + 1, t = QUIET_LINES[(i - 1) % QUIET_LINES.length]; said = sayLocal(t, "", t) || sayLocal("Ara's taking a moment.", "slow"); }
  if (said) act("step", `Quiet for ${secs} s while waiting on ${on}: the phone filled it`); else vlog(`quiet clock: nothing to play (sound not running) while waiting on ${on}`);
  return said;
}
// a status recording still playing is stopped when the line comes back, so it can't overlap Ara (Oct 25 call)
function cutStatusLine(why) {
  const cut = G.lineEndAt && Date.now() < G.lineEndAt;
  if (cut) { try { G.lineSrc && G.lineSrc.stop(); } catch (e) {} act("step", `The phone's status line was cut short: ${why}`); } G.lineSrc = null; G.lineEndAt = 0;
  return cut;
}
function downEnd(back) { clearTimeout(G.downTimer); G.downTimer = null;
  const cut = cutStatusLine("the line came back");
  if (downAt()) { vlog(`line back after ${Math.round((Date.now() - downAt()) / 1000)} s`); if (back && !cut && Date.now() - downAt() >= SAY_DOWN_MS) sayLocal("You're back with Ara.", "back", namedText("back")); }
  G.downSaid = false; G.warnSaid = false; G.lastTry = false; }
// after the retries: a sound and a spoken line from the phone itself, since Grok can't speak
function voiceUnavailable(why) {
  downEnd();
  netLog(`Voice service unavailable after ${Math.round(NO_LINE_GIVE_UP_MS / 60000)} minutes without a working line, ${G.drops} tries (${why})`);
  G.resume = { at: Date.now(), lines: (G.recent || []).slice(), draft: draftSummary(), what: V && ACTIONS[V.action] ? ACTIONS[V.action].title : "", arm: G.arm || "" };
  cue("down");
  endCall("voice service unavailable");
  toast("The voice service isn't answering. Your form is still here. Tap the mic to try again.");
}
// short tones (and a spoken line when the phone allows it) so a driver knows without looking
function cue(kind) {
  const notes = kind === "down" ? [660, 520, 390] : kind === "wait" ? [880] : kind === "think" ? [440, 554] : [520, 660];
  try { const ctx = G.ctx && G.ctx.state === "running" ? G.ctx : (typeof spkCtx !== "undefined" && spkCtx) || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== "running") ctx.resume();
    notes.forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * 0.22;
      o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(kind === "wait" ? 0.08 : kind === "think" ? 0.05 : 0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.22); }); } catch (e) {}
  if (kind !== "down") return;
  // no spoken line here any more: the screen says the voice service isn't answering (see voiceUnavailable), and the phone's built-in speech is never used
}
// Now and then Grok takes a tool answer or notice and never speaks (no response, or an empty or failed one),
// which left the officer in silence until the 12-second hang-up. The app asks once more, then logs it.
const CREATE_WAIT_MS = 2500; // serial engines: a second reply request waits for the first to report started (or this long)
// a reply is running, or was asked for and hasn't reported started yet: on a serial engine nothing else may ask for one (OpenAI refuses it)
const replyBusy = () => araBusy() || (PROV().serial && !!G.createAt && Date.now() - G.createAt < CREATE_WAIT_MS);
const PAUSE_FRESH_MS = 30000, PAUSE_ASK_MS = 4000; /* a reply request within 30 s of a lock or sound pause gets 4 s to start */
/* a reply request the app no longer needs (the officer spoke, or Ara already asked what the nudge was for): stop waiting on it, so no
   "Ara's taking a moment" and no second ask follow */
function dropAsk(line) {
  if (!G.asked) return; clearTimeout(G.askWatch); G.askWatch = null; clearTimeout(G.tickWatch); G.asked = false; act("step", line); }
/* v1.6.6 (__handedKeep): the service ignores, with no error, a reply request that lands on the response.done of a plain reply of Ara's (Kip's v1.6.5
   A/B, Dec 18: 6 of 6; the same request asked again later was answered): no reply started RESEND_MS after it, the same request goes once more */
const RESEND_MS = 1500, ON_DONE_MS = 100;
function resendIfIgnored(req, held) { const at = G.askedAt; clearTimeout(G.unansweredT); /* a reply starting or a new ask ends the wait (voice.js response.created, askReply) */
  if ((!held && at - (G.doneAt || 0) > ON_DONE_MS) || G.respTool) return; /* only a request sent on the done of a plain reply (no tool call), or at the end of its playback (held): a slow start elsewhere is the 10 s re-ask's */
  G.unansweredT = setTimeout(() => { if (!G.live || !G.asked || araBusy()) return; send(req);
    act("step", `Reply request got no answer from the voice service in ${RESEND_MS / 1000} s (sent ${new Date(at).toISOString().slice(11, 23)}): sent again once`); }, RESEND_MS); }
/* v1.6.7, window.__afterPlay = "on" (preview A/B, off by default): the service ignores a reply request while its last reply is still playing (Real Ara #106,
   Dec 18: a nudge sent on a read-back's done, its 1.5 s resend and the 10 s re-ask all unanswered; xAI docs: wait for playback to finish before the next
   response.create). A request made while Ara's reply still plays on the phone waits for its end; the officer speaking in that time drops it */
const AFTER_PLAY = () => window.__afterPlay !== "off"; /* on by default (Kip pair A/B with __askNote, Dec 19 7:48 AM ET: 3/3 vs 0/3); "off" escape */
function askAfterPlay(guidance) { const left = playingLeft(); if (!AFTER_PLAY() || !G.live || left <= 0) return false;
  const n = G.heardN || 0, t0 = Date.now(); clearTimeout(G.playWait); act("step", `Reply request held until Ara's reply has finished playing (${left.toFixed(1)} s left)`);
  G.playWait = setTimeout(() => { if (!G.live) return; if ((G.heardN || 0) !== n || speechAt() > t0) { act("step", "The officer spoke before Ara's reply finished playing: the held reply request is dropped"); return; }
    if (playingLeft() > 0) { askAfterPlay(guidance); return; } askReply(guidance, true); }, left * 1000 + 60); return true; } /* still playing (more sound came): wait again */
/* window.__askNote = "on" (off by default; Kip's __nudgeAsk A/B with __afterPlay, Dec 19 7:13 AM ET: a bare response.create left "What is Ask Planning?" as
   the newest user item, so Ara answered it again): the say-check nudge and the 13 s re-ask first add a note to the conversation (appNote, user role: the
   only message role xAI documents) that closes the earlier turn. The note goes in the same instant as its own request, never with another (a held request
   the officer's words dropped leaves none) */
const ASK_NOTE = () => window.__askNote !== "off"; /* on by default (same pair A/B); "off" escape */
let askNote = null; /* { note, guide }: sent just before the request whose guidance it came with */
function askWithNote(guidance, q) {
  if (ASK_NOTE()) askNote = { note: `(The app, not the officer; the officer didn't speak) Their earlier question is already answered; don't answer it again. Ask only this now: "${q}"`, guide: guidance };
  askReply(guidance); }
function askReply(guidance, held) {
  if (guidance !== undefined) G.askGuide = guidance; // the same guidance goes again if the app has to ask twice
  if (!held) { clearTimeout(G.playWait); if (askAfterPlay(guidance)) return; } /* a newer request replaces a held one */
  if (PROV().serial && replyBusy()) { // one at a time: held until the running reply is done
    G.qCreate = true; if (!G.qGuide && G.askGuide) G.qGuide = G.askGuide; clearTimeout(G.qTimer);
    const again = () => { if (!G.live || !G.qCreate) return; if (replyBusy()) { G.qTimer = setTimeout(again, 200); return; } flushQueued(); }; G.qTimer = setTimeout(again, 200); /* waits for the first request to report started (or CREATE_WAIT_MS); zeroing G.createAt after 500 ms sent the second too soon and OpenAI refused it (Oct 27, 7:03 PM run) */
    vlog("reply request held: one at a time on " + PROV().name); return; }
  G.createAt = Date.now(); smSend("ARA_ASKED"); /* before the request goes: a test line answers it in the same instant */
  const req = G.askGuide ? { type: "response.create", response: { instructions: "App guidance for this reply only (never read it aloud): " + G.askGuide } } : { type: "response.create" };
  if (askNote) { if (askNote.guide === G.askGuide) appNote(askNote.note); askNote = null; }
  send(req); G.asked = true; G.askedAt = Date.now(); /* G.slowSaid is cleared when a reply starts, not on a re-ask: "Ara's taking a moment" once per wait, then "Still waiting on Ara" (Oct 28 4:41 PM call: it repeated every 9 s) */
  if (HANDED_KEEP()) resendIfIgnored(req, held);
  clearTimeout(G.askWatch); clearTimeout(G.tickWatch);
  G.askWatch = setTimeout(() => { G.askWatch = null; if (!G.live || !G.asked) return; G.asked = false; replyCheck({ status: "never started" }); }, ASK_AGAIN_MS);
  /* right after the phone locked or paused the sound, the voice service's line can be dead while it still looks open (Carverhill's 9:18 PM
     call, Oct 31: no reply to the cut-question ask, 20 s of fillers before the reconnect): no reply started in 4 s means a fresh line, once per pause */
  if (Date.now() - (G.pauseBackAt || 0) < PAUSE_FRESH_MS) { G.pauseBackAt = 0; const pln = lineN(); clearTimeout(G.pauseWatch);
    G.pauseWatch = setTimeout(() => { if (!G.live || !G.asked || lineN() !== pln || !lineUp()) return;
      clearTimeout(G.askWatch); G.askWatch = null; clearTimeout(G.tickWatch); G.asked = false; G.retried = 0;
      act("step", `No reply started ${PAUSE_ASK_MS / 1000} s after the phone paused the sound: fresh line`); reconnect("the line went quiet after the phone paused"); }, PAUSE_ASK_MS); }
  // no reply at the first tick: test the line then, so a bad line gets a fresh one about 9 s sooner (seen Oct 24: 13 s to notice)
  const ln = lineN(); G.tickWatch = setTimeout(() => { if (!G.live || !G.asked || lineN() !== ln || !lineUp()) return;
    pingMs(EARLY_PING_MS).then(ms => { if (!G.live || !G.asked || lineN() !== ln || !lineUp()) return;
      if (typeof ms === "number" && ms <= SLOW_LINE_MS) return; // a healthy line: Grok is just slow, keep waiting
      clearTimeout(G.askWatch); G.askWatch = null; G.asked = false;
      act("step", `No reply started after ${TICK_MS / 1000} s on a slow line (test request ${typeof ms === "number" ? ms + " ms" : ms}): fresh line`); G.retried = 0; reconnect("the line is too slow"); }); }, TICK_MS);
}
function replyCheck(r) {
  if (!G.live || G.idleEnding) return;
  const asked = r.status === "never started" || G.respAsked; G.respAsked = false;
  const empty = !G.bot && !G.respTool && !G.audioSamples, failed = r.status === "failed" || r.status === "never started";
  if (!asked || r.status === "cancelled" || (!empty && !failed)) { G.retried = 0; if (!empty && G.drops) G.drops = 0; return; }
  const why = r.status === "never started" ? "no reply started" : r.status === "failed" ? "reply failed" + (r.status_details && r.status_details.error ? ": " + (r.status_details.error.message || r.status_details.error.type || "") : "") : "empty reply";
  G.retried = (G.retried || 0) + 1;
  vlog(`Grok gave ${why} (${G.retried} of ${MAX_ASKS})`);
  if (PROV().silentEmpty && why === "empty reply") { // the line answered (a finished reply), it just had no words: ask once more with the officer's words, never a fresh line for it
    if (G.retried > MAX_ASKS) { vlog("empty reply: had no words twice, waiting for the officer"); act("step", "Ara's reply had no words twice; waiting for the officer"); G.retried = 0; return; }
    const heard = G.lastHeard && G.lastHeard.text; act("step", "Ara's reply had no words (the line is up): asked again with the officer's words");
    G.retriedAt = Date.now(); G.heardSinceRetry = false; askReply((heard && typeof answerGuide === "function" && answerGuide(heard)) || (heard ? `The officer just said: "${heard}". ` : "") + "Answer that now, out loud in one or two sentences, or call the tool it needs." + (G.askGuide ? " " + G.askGuide : "")); return; }
  if (G.retried > MAX_ASKS) { act("step", `Grok gave ${why} after asking again`); G.retried = 0; reconnect("the voice service stopped answering"); return; }
  // asking again on a slow line only piles up late answers (seen Oct 24: six "I'm here"s at once): test the line first, and on a slow one start a fresh line
  const ln = lineN(); busy();
  pingMs(LINE_TEST_MS).then(ms => { if (!G.live || lineN() !== ln || !lineUp()) return;
    const slow = typeof ms !== "number" || ms > SLOW_LINE_MS;
    if (slow) { act("step", `Grok gave ${why} on a slow line (test request ${typeof ms === "number" ? ms + " ms" : ms}): fresh line`); G.retried = 0; reconnect("the line is too slow"); return; }
    const w = typeof checkNow === "function" && checkNow("sayWatch"); /* a line handed to Ara is still unsaid: ask for it alone (Kip None T9 #3, Dec 18 14:04:42 UTC: the whole guidance again, and she repeated Ken's history before it) */
    act("step", `Grok gave ${why}, asked again${w && w.q ? " for the handed line only" : ""}`);
    G.retriedAt = Date.now(); G.heardSinceRetry = false; if (!araBusy()) askReply(w && w.q ? `Say only this now, word for word, with nothing before or after it, and don't repeat anything you already said: "${w.q}"` : undefined); });
}

/* ---------- the phone pauses the app's sound ---------- */
// An iPhone pauses a web page's sound when something else takes the speaker for a moment: a notification sound, Siri, another
// app's audio, a headset or Bluetooth change. Seen twice on Oct 24 with the line still healthy. Ending the call at once cut the
// officer off mid-sentence, so keep the line open and try to restart the sound; end only if it doesn't come back.
// The page went hidden: on an iPhone that is usually the phone locking, which mutes the mic and pauses the sound anyway (Oct 26 pocket
// tests), so an open line would only cost money. Lock = pause: the line is closed LOCK_CLOSE_MS after the page hides and reopened on the
// same conversation the moment the app is back, with the pending question asked again (like a reconnect after a dead spot, no Carry on tap).
// Hidden longer than LOCK_MAX_MS, the call ends and the Carry on card shows. The call used to end the moment the phone locked.
function appHidden() {
  if (G.hiddenAt || !G.live) return; G.hiddenAt = Date.now(); G.lockPaused = 0; vlog("app hidden"); netLog("App hidden (phone locked or switched away): the line closes now and reopens on the same conversation when the app is back");
  lockPause();
  const tick = setInterval(() => {
    if (!G.live) { clearInterval(tick); G.hiddenAt = 0; G.lockPaused = 0; return; }
    if (document.visibilityState === "visible") {
      clearInterval(tick); const s = ((Date.now() - G.hiddenAt) / 1000).toFixed(1), paused = G.lockPaused; G.hiddenAt = 0; G.lockPaused = 0; vlog("app visible again after " + s + " s");
      if (G.soundPausedAt) G.soundPausedAt = Date.now(); if (G.micMutedAt) G.micMutedAt = Date.now(); // their waits start again now: the phone brings both back on unlock, in its own time
      if (G.ctx && G.ctx.state !== "running") G.ctx.resume().catch(() => {});
      const micGone = G.micEndedAtLock; G.micEndedAtLock = false;
      if (paused) { act("step", `App hidden for ${s} s: reopening the line on the same conversation`); lockResume(); }
      else { G.pauseBackAt = Date.now(); act("step", "App hidden for " + s + " s, then back (line still open)"); /* the mic the phone took at the lock comes back fresh; if it can't, the call ends as before */
        if (micGone && typeof restartAudio === "function") restartAudio("after the phone took the mic at the lock").then(ok => { if (!ok && G.live) interrupted("mic ended", "Your phone took the microphone away (a call, Siri or the recording dialog)."); }); }
      return; }
    if (!G.lockPaused && Date.now() - G.hiddenAt > LOCK_CLOSE_MS) lockPause(); /* a line opened again while hidden (a reconnect in flight at the lock) */
    if (Date.now() - G.hiddenAt > LOCK_MAX_MS) { clearInterval(tick); G.hiddenAt = 0; G.lockPaused = 0; G.endedByLock = true; interrupted("app hidden for " + Math.round(LOCK_MAX_MS / 60000) + " minutes", `The app was in the background for ${Math.round(LOCK_MAX_MS / 60000)} minutes, longer than a paused conversation is kept.`); }
  }, 500);
}
function lockPause(why) { // close the line while the phone is locked; the conversation is kept on xAI for RESUME_MS
  if (G.lockPaused) return; G.lockPaused = Date.now(); G.status = "Paused (phone locked)";
  if (typeof rbLineCut === "function") rbLineCut("the phone locked");
  clearTimeout(G.forceTimer); clearTimeout(G.forceTick); G.forced = null; G.pendingForce = null; resetLine(); paintCall();
  if (typeof keepResume === "function") keepResume("Your phone closed the app while it was locked."); /* Oct 28: the page was discarded during a lock and the card came up on a fresh page with no explanation */
  netLog(why ? `Voice line closed while the phone was locked (${why}): it reopens when the app is back` : `Phone locked: voice line closed after ${((Date.now() - G.hiddenAt) / 1000).toFixed(1)} s (nothing is charged while the phone is locked); the conversation is kept for ${RESUME_MS / 60000} minutes`);
}
// the quiet clocks (the hang-up question, the quiet line) start again from now: the question came 15 s after the app was back, counted from before the lock (10:10 AM call, Nov 1)
function clocksFresh(why) { G.lastAct = G.quietAt = Date.now(); vlog(`quiet clocks started again: ${why}`); }
async function lockResume() { // the app is back: reopen the line on the same conversation, no tone, no "line dropped" recording
  if (!G.live || G.ws) return;
  G.status = "Reconnecting…"; G.lockResume = true; G.lastMsg = Date.now(); G.spokeInGap = false; if (G.freshStarts) G.freshStarts.delete("audio"); G.micLetGoN = 0; paintCall();
  if (typeof restartAudio === "function") await restartAudio(); // iOS brings the sound back on the earpiece after a lock: a fresh start puts it on the speaker again (Carverhill, Oct 26)
  clocksFresh("the app is back after the lock");
  if (G.live && typeof keepAwake === "function") keepAwake(); // the wake lock was released at the lock: ask for it again
  if (!G.live || G.ws || !G.lockResume) return;
  await openAgain(true);
}
const hiddenLimit = (ms) => document.visibilityState === "hidden" || G.hiddenAt ? Math.max(ms, LOCK_MAX_MS) : ms; // while the page is hidden, the hidden wait decides (the sound and mic are the phone's doing)
/* __pauseStatus (Kay's choices Dec 19 10:41 AM ET, Kip's go 1:45 PM ET; off by default): while the phone holds the sound nothing can be played, so the
   screen says so at once, and with the app in view and in focus the fresh start comes at 2.5 s, not SOUND_BACK_MS (Jacqueline Dec 18 f9f545d1-mxtfzb2f:
   5.3 s of silent wait right after Carry on, then a fresh start that worked without a tap). The longer wait right after a tap (soundRunning) is kept */
const PAUSE_STATUS = () => window.__pauseStatus !== "off", /* default ON Dec 19 2:09 PM ET (Kip live A/B 2/2 vs 1 OFF) */ PAUSE_TEXT = "Your phone paused the sound. Reconnecting…", PAUSE_RESTART_MS = 2500;
const pauseInView = () => document.visibilityState === "visible" && !G.hiddenAt && document.hasFocus();
const pauseStatusBack = () => { if (G.status === PAUSE_TEXT) { G.status = "Listening"; paintCall(); } };
function soundPaused(ctx, limit = SOUND_BACK_MS) { // limit: how long to wait for the phone (longer right after a tap, see soundRunning)
  if (G.soundPausedAt) return; G.soundPausedAt = Date.now(); if (typeof cutLineAt === "function") cutLineAt();
  if (PAUSE_STATUS() && pauseInView()) { G.status = PAUSE_TEXT; paintCall(); act("step", `The screen says "${PAUSE_TEXT}"`); if (limit === SOUND_BACK_MS) limit = PAUSE_RESTART_MS; }
  const why = `Sound paused by the phone (${ctx.state}; app ${document.visibilityState}${document.hasFocus && !document.hasFocus() ? ", not in focus" : ""})`;
  vlog(why); netLog(why);
  const tick = setInterval(() => {
    if (!G.live || G.ctx !== ctx) { clearInterval(tick); G.soundPausedAt = 0; pauseStatusBack(); return; }
    if (!G.soundPausedAt) { clearInterval(tick); return; }
    if (ctx.state === "running") { clearInterval(tick); pauseStatusBack(); const s = ((Date.now() - G.soundPausedAt) / 1000).toFixed(1); G.soundPausedAt = 0; G.pauseBackAt = Date.now(); vlog("sound back after " + s + " s"); act("step", "Sound paused by the phone for " + s + " s, then came back"); if (typeof soundBack === "function") soundBack(); return; }
    if (document.visibilityState === "visible") ctx.resume().catch(() => {});
    if (Date.now() - G.soundPausedAt > hiddenLimit(limit)) { clearInterval(tick); const s = ((Date.now() - G.soundPausedAt) / 1000).toFixed(0); G.soundPausedAt = 0;
      if (audioRetry(`after the sound stayed paused for ${s} s`)) { setTimeout(pauseStatusBack, 1500); return; } /* one fresh start before giving up (Oct 28: the card came up after the unlock wait) */
      interrupted("audio " + ctx.state + ", sound didn't come back", "Your phone kept the sound paused after it came back."); }
  }, 500);
}
// the same for the mic: an iPhone mutes it for a moment (seen Oct 24, 4 s into a call); end only if it stays muted
// one fresh start of the sound and mic when the phone keeps either held after it is visible again; a second time in the same call the call ends
// firstTime(kind): true the first time this call (G.freshStarts holds the kinds used: "audio" the hard start, "mic" the early "Mic reconnecting"
// start); a reconnect after a lock gives the hard one back
const firstTime = kind => { const done = G.freshStarts || (G.freshStarts = new Set()); if (done.has(kind)) return false; done.add(kind); return true; };
function audioRetry(why) {
  if (document.visibilityState !== "visible" || typeof restartAudio !== "function" || !firstTime("audio")) return false;
  act("step", `Starting the sound and mic afresh ${why}`);
  restartAudio(why).then(ok => { if (!ok && G.live) interrupted("sound and mic couldn't be started afresh " + why, "Your phone kept the sound and microphone after it came back."); });
  return true;
}
function micMuted(tr) {
  if (G.micMutedAt) return; const at = G.micMutedAt = Date.now(); vlog("mic muted by the phone"); netLog("Mic muted by the phone");
  const tick = setInterval(() => {
    const stop = () => { clearInterval(tick); G.micMutedAt = 0; G.micWait = 0; micStatusBack(); };
    if (!G.live || !G.stream || !G.stream.getAudioTracks().includes(tr)) { if (G.micMutedAt === at) stop(); else clearInterval(tick); return; } /* a fresh mic's own watch keeps its clock */
    if (!G.micMutedAt) { stop(); return; }
    if (!tr.muted) { const s = ((Date.now() - G.micMutedAt) / 1000).toFixed(1); stop(); act("step", "Mic muted by the phone for " + s + " s, then came back"); return; }
    if (G.micWait) { if ((playingLeft() > 0 || (G.lineEndAt && Date.now() < G.lineEndAt)) && Date.now() - G.micWait < MIC_PLAY_WAIT_MS) return; G.micWait = 0; micAfresh(); return; } /* "Mic reconnecting" said: once nothing is left to play, the mic starts afresh */
    if (Date.now() - G.micMutedAt > MIC_RESTART_MS && typeof restartAudio === "function" && micInView() && firstTime("mic")) { micRestart(); return; } /* once per call; the 45 s rule below still stands */
    if (Date.now() - G.micMutedAt > hiddenLimit(MIC_BACK_MS)) { clearInterval(tick); G.micMutedAt = 0;
      if (audioRetry(`after the mic stayed muted for ${Math.round(MIC_BACK_MS / 1000)} s`)) return;
      interrupted("mic muted, didn't come back in " + Math.round(MIC_BACK_MS / 1000) + " s", "Your phone kept the microphone muted."); }
  }, 500);
}

// the app is in view, has the focus (not under an iOS system alert such as "Stop audio recording?", where the officer's tap brings the mic back) and its sound is back
const micInView = () => document.visibilityState === "visible" && !G.hiddenAt && !G.soundPausedAt && document.hasFocus();
const micStatusBack = () => { if (G.status === MIC_STATUS) { G.status = "Listening"; paintCall(); } };
// the officer is told on screen and out loud; once nothing is left to play (the line, or Ara's words: a restart cuts any sound still playing), the mic is started afresh
function micRestart() {
  act("step", `Mic muted by the phone for ${MIC_RESTART_MS / 1000} s with the app in view and its sound back: the phone says "${MIC_LINE}" and starts the mic afresh`);
  G.status = MIC_STATUS; paintCall(); toast("Mic reconnecting");
  sayLocal(MIC_LINE, "mic"); G.micWait = Date.now(); /* micMuted's tick waits for the line to play, then calls micAfresh */
}
function micAfresh() {
  if (!micInView()) { micStatusBack(); return; } /* locked or under an alert meanwhile: the lock and 45 s rules take over */
  restartAudio(`after the mic stayed muted for ${MIC_RESTART_MS / 1000} s`).then(ok => { if (!G.live) return; micStatusBack();
    if (!ok) { act("step", "The mic couldn't be started afresh: the phone keeps waiting for it"); return; }
    const tr = G.stream && G.stream.getAudioTracks()[0]; G.micMutedAt = 0; if (tr && tr.muted) micMuted(tr); }); /* a fresh mic that starts muted is watched again (the 45 s rule) */
}

/* ---------- scripted lines: xAI speaks the exact words (force_message), then Ara carries on ---------- */
// Used where the words matter and Ara used to stop or change them (Oct 24: "Say only ..." left her silent mid-form).
// If xAI doesn't play it, Ara is asked to say it instead (fallback), so the officer always hears it.
function forceSay(text, then, fallback, waited = 0, keep = false) {
  if (!G.live) { G.pendingForce = null; return; }
  if (text !== HANGUP_Q) cancelIdle(); /* the app's own line: the call is busy again */
  if (!waited && (SCRIPTED() === "none" || (!keep && SCRIPTED() === "fewer"))) { /* the middle path, or design 2 ("none": every line, the read-back and save line too): Ara says it, the app checks she did */
    const g = `Say this now, word for word, with nothing before or after it: "${text}"${then ? " " + then : ""}`;
    act("step", `Handed to Ara to say herself (scripted lines: ${SCRIPTED() === "none" ? "none" : "read-back and save only"}): "${text.slice(0, 100)}"`); G.handed = { text, at: Date.now(), then }; sayWatch(text, g); guide(g); return; }
  if (!waited) { G.pendingForce = text; G.answeredAt = Date.now(); /* answeredAt: the officer's words up to now are answered by this line (turnAnswered) */
    /* a new scripted line stands the late-copy watch down: the watch goes by words, and the app can ask the same question again on purpose ($18 real-Ara
       run, Nov 1: "When is the planned ask date, and for how much?" asked after the entity answer was cut as a late copy of the resent line; 50 s of silence) */
    if (G.resend) { if (G.resend.viaForce && !G.resend.sent) G.resend.sent = true; else { G.resend = null; vlog("a new scripted line: the late-copy watch stands down"); } } }
  if ((replyBusy() || playingLeft() > 0 || G.forced || Date.now() - (G.cancelAt || 0) < CANCEL_SETTLE_MS) && waited < 8000) { setTimeout(() => forceSay(text, then, fallback, waited + 200, keep), 200); return; }
  // the reply just finished already said it (the engine answered the tool result with the question itself): no second copy (OpenAI, Oct 27: "What's the first name?" three times)
  if (!PROV().forceItem && G.lastBot && Date.now() - G.lastBotAt < 4000 && saidLine(sameWords(G.lastBot), sameWords(text), text)) { if (G.pendingForce === text) G.pendingForce = null; G.lastForcedText = text; vlog("scripted line already said: " + text); act("step", `${PROV().name} had just said the scripted line in its own words: not sent again`); if (then) setTimeout(() => guide(then), 0); return; }
  G.forced = { at: Date.now(), events: [], text, then, keep, fallback: fallback || `The app's own line didn't play. Say this now, word for word, with nothing before or after it: "${text}"`, started: false, itemId: null, byId: false, ids: {} };
  if (G.pendingForce === text) G.pendingForce = null; /* itemId: the id xAI gives the line when it accepts it; the reply carrying that id on its item and audio is the line (real-Ara run, Oct 30: 30 of 30; an id of our own is not kept) */
  smSend("ARA_ASKED");
  if (PROV().forceItem) send({ type: "conversation.item.create", item: { type: "force_message", role: "assistant", content: [{ type: "output_text", text }], interruptible: true } });
  else { G.forced.viaReply = true; G.createAt = Date.now(); forceByReply(text); } /* an engine without force_message is asked to say it in a reply of its own: a reply request like any other, so the next one waits for it */
  vlog("scripted line: " + text);
  clearTimeout(G.forceTimer); G.forceTimer = setTimeout(() => { const f = G.forced; if (f && !f.started) { G.forced = null; G.lateForced = { text: f.text, said: 0, at: Date.now() }; act("step", `Scripted line didn't play in ${FORCE_WAIT_MS / 1000} s: Ara says it instead (${forcedTrace(f)})`); guide(f.fallback); } }, FORCE_WAIT_MS);
  forceTick();
}
// a scripted line is not a reply request, so the 4 s tick and the early line test above didn't cover it: 12.7 s of silence before "Ara's taking a moment" after a save line (Carverhill's 7:39 AM call, Oct 29)
// Nothing started 4 s after the line went out: the phone says "Ara's taking a moment." and tests the line; a slow line gets a fresh one (which re-asks the pending question), a healthy one keeps waiting for the 8 s fallback
function forceTick(now) {
  clearTimeout(G.forceTick); const f = G.forced, ln = lineN(); if (!f || f.viaReply) return; /* a line said through a reply request is covered by askReply's own watch */
  G.forceTick = setTimeout(() => { if (!G.live || G.forced !== f || f.started || lineN() !== ln || !lineUp()) return;
    if (!quietSay("a scripted line")) cue("wait");
    act("step", `Nothing back ${TICK_MS / 1000} s after a scripted line: the phone says Ara's taking a moment and tests the line (${forcedTrace(f)})`);
    pingMs(EARLY_PING_MS).then(ms => { if (!G.live || G.forced !== f || f.started || lineN() !== ln || !lineUp()) return;
      if (typeof ms === "number" && ms <= SLOW_LINE_MS) return; // a healthy line: the voice service is just slow, the 8 s fallback still applies
      /* the voice line has carried messages since the scripted line went (the service was answering a tool call first): it is up, however slow the web test;
         the 8 s fallback stands (9:30 PM call, Nov 1: two 8 s reconnects right after saves, each with the line's reply to save_form half a second old) */
      if (G.lastMsg > f.at) { act("step", `The voice line answered ${Math.round((Date.now() - G.lastMsg) / 1000)} s ago, after the scripted line went (test request ${typeof ms === "number" ? ms + " ms" : ms}): the line is kept, the fallback stands`); return; }
      clearTimeout(G.forceTimer); G.forced = null; G.pendingForce = f.text; /* the fresh line asks the pending question itself (formPosition), so the scripted line isn't lost */
      act("step", `Scripted line not started after ${TICK_MS / 1000} s on a slow line (test request ${typeof ms === "number" ? ms + " ms" : ms}): fresh line`); G.retried = 0; reconnect("the line is too slow"); }); }, now ? 0 : TICK_MS);
}
// the flattened event stream around a scripted line (Carverhill, Oct 28: does the service acknowledge a force message before the reply starts?)
function forcedTrace(f) { const ev = f.events || [], out = []; ev.forEach(x => { const l = out[out.length - 1]; if (l && l.t === x.t) { l.n++; l.last = x.dt; } else out.push({ t: x.t, n: 1, dt: x.dt, last: x.dt }); });
  return `sent 0 ms` + out.map(x => `; ${x.t.replace(/^conversation\./, "conv.").replace(/^response\./, "resp.")}${x.n > 1 ? ` x${x.n}` : ""} +${x.dt} ms${x.n > 1 ? `..${x.last}` : ""}`).join("") + (ev.length ? "" : "; nothing received"); }
// the line is ours by id when the service gave it one (conversation.item.added right after it was sent) and the reply's item or audio carries that id;
// without ids (another engine, or no acceptance seen yet) the reply that starts next is taken for it and its words are checked at the end, as before
const ownForcedItem = (f, item) => { const c = item.content && item.content.find(x => x && typeof x.text === "string"); return c ? sameWords(c.text) === sameWords(f.text) : item.role !== "user" && /message/.test(String(item.type || "")); };
function forcedStart(f) { f.started = true; if (f.ids) f.ids.resp = f.ids.lastResp; G.forceStartAt = Date.now(); G.respForcedSeq = G.respSeq; clearTimeout(G.forceTimer); clearTimeout(G.forceTick); /* forceStartAt: a yes after this is an answer to the line, whatever the clock since the save says (Patient Pat, Oct 29: 6 next-step yeses inside the 8 s same-yes window were lost) */
  clearTimeout(f.soundTimer); f.soundTimer = setTimeout(() => { if (G.forced !== f || f.sound || !G.live) return; f.started = false; act("step", `Scripted line's reply started but no sound in ${SOUND_WAIT_MS / 1000} s: treated as not started`); /* 5:59 PM call, Oct 29: acknowledged at once, silent for 23 s, the watchdogs stood down */
    G.forceTimer = setTimeout(() => { const g = G.forced; if (g && !g.started) { G.forced = null; G.lateForced = { text: g.text, said: 0, at: Date.now() }; act("step", `Scripted line didn't play in ${FORCE_WAIT_MS / 1000} s: Ara says it instead (${forcedTrace(g)})`); guide(g.fallback); } }, FORCE_WAIT_MS / 2); forceTick(true); }, SOUND_WAIT_MS); }
function forcedEvent(t, e) {
  const f = G.forced;
  if (f.events && f.events.length < 60) f.events.push({ t, dt: Date.now() - f.at });
  if (f.ids && e) { if (t === "response.created" && e.response && e.response.id) f.ids.lastResp = e.response.id;
    if (t === "response.output_item.added" && e.item && e.item.id) { f.ids.seen = e.item.id;
      if (!f.ids.item && (f.itemId ? e.item.id === f.itemId : f.started)) f.ids.item = e.item.id; }
    if (/audio\.delta$/.test(t) && e.item_id && !f.ids.audio && (f.itemId ? e.item_id === f.itemId : f.started)) f.ids.audio = e.item_id; } /* which ids the line comes back with (another reply's items, a tool call's, don't count once ours is known) */
  if (t === "conversation.item.added" && e && e.item && e.item.id && !f.itemId && !f.byId && ownForcedItem(f, e.item)) { f.itemId = e.item.id; if (f.started && [f.ids.item, f.ids.audio].includes(f.itemId)) f.byId = true; return; } /* the acceptance can land after the reply started by order: the id still confirms it */
  const idOf = t === "response.output_item.added" ? e && e.item && e.item.id : /audio\.delta$/.test(t) ? e && e.item_id : null;
  if (f.itemId && idOf && idOf === f.itemId && !f.byId) { f.byId = true; if (!f.started) forcedStart(f); } /* this reply carries our line's id: it is the line, whatever else is on the way */
  if (t === "response.created") { if (!f.itemId) forcedStart(f); } /* no id to go by: the next reply is taken for the line and its words are checked at the end */
  else if (/audio\.delta$/.test(t) && f.started) { f.sound = true; clearTimeout(f.soundTimer); }
  else if (t === "response.done" && !f.started && f.itemId) { const said = sameWords(G.bot || ""); if (said.length >= 12 && saidLine(said, sameWords(f.text), f.text)) { act("step", `Scripted line played with another id (ours ${f.itemId}, the reply's ${f.ids.seen || "none"}): taken by its words`); f.byWords = true; forcedStart(f); forcedEvent(t, e); } } /* the id pairing was wrong: the words still count */
  else if (/function_call_arguments\.done$/.test(t) && f.started && !f.sound && !f.byId) { f.started = false; clearTimeout(f.soundTimer); act("step", `A tool call's reply came while the scripted line was still to come: not taken for it (${forcedTrace(f)})`); /* 12:45 PM call, Oct 30: save_form's reply was taken for the save line, judged soundless, and the line was sent again: heard twice */
    clearTimeout(G.forceTimer); G.forceTimer = setTimeout(() => { const g = G.forced; if (g && !g.started) { G.forced = null; G.lateForced = { text: g.text, said: 0, at: Date.now() }; act("step", `Scripted line didn't play in ${FORCE_WAIT_MS / 1000} s: Ara says it instead (${forcedTrace(g)})`); guide(g.fallback); } }, FORCE_WAIT_MS); forceTick(true); }
  else if (t === "response.done" && f.started) {
    const said = sameWords(G.bot || ""), want = sameWords(f.text);
    /* her item comes without its words, so the id alone can be Ara's own quick "Saving." (Carverhill's 3:51 PM call, Dec 27: it was taken for the save
       line, the real line was then cut as a copy of itself, and 25 s of silence followed): the words must be the line's too */
    if (f.byId && said && !lineStart(said, want) && !saidLine(said, want, f.text)) { clearTimeout(f.soundTimer); Object.assign(f, { byId: false, itemId: null, ids: {}, sound: false }); }
    if (!f.byId && (said.length >= 12 || (said && want.length >= 24)) && !lineStart(said, want)) { /* a short reply of Ara's ("Confirmed.", 1:46 PM call, Dec 13) taken by order is hers too: the line is still to come */
      // Ara answered on her own (to the tool result) and the app took that for the scripted line starting (Oct 25 6:04 PM: a read-back heard twice, 8 s apart)
      if (f.viaReply && saidLine(said, want, f.text)) { G.forced = null; G.lastForcedText = f.text; act("step", `${PROV().name} said the scripted line in its own words`); if (f.then) setTimeout(() => guide(f.then), 0); return; } /* no late copy is coming on this engine */
      if (saidLine(said, want, f.text)) { G.forced = null; G.lateForced = { text: f.text, said: 0, at: Date.now(), resp: G.respSeq, firstAudio: G.audioSamples || 0 }; act("step", "Ara said the scripted line in her own words before it played: its late copy will be cut"); if (f.then) setTimeout(() => guide(f.then), 0); }
      else if (/\?\s*$/.test(G.bot || "") && /\?\s*$/.test(f.text) && Date.now() - f.at <= TWO_Q_MS) { G.forced = null;
        G.lateForced = { text: f.text, said: 0, at: Date.now(), resp: G.respSeq, firstAudio: G.audioSamples || 0 };
        act("step", `Ara asked her own question while the app's scripted question was still to come: hers stands, the scripted copy will be cut (${forcedTrace(f)})`);
        if (f.then) setTimeout(() => guide(f.then), 0); } /* 10:05 AM call: two questions in a row */
      else { f.started = false;
        act("step", `Ara answered on her own while the scripted line was still to come (${forcedTrace(f)})`);
        clearTimeout(G.forceTimer);
        G.forceTimer = setTimeout(() => { const g = G.forced;
          if (g && !g.started) { G.forced = null;
            G.lateForced = { text: g.text, said: 0, at: Date.now() };
            act("step", `Scripted line didn't play in ${FORCE_WAIT_MS / 1000} s: Ara says it instead (${forcedTrace(g)})`);
            guide(g.fallback); } }, FORCE_WAIT_MS); }
      return; }
    G.forced = null; G.lastForcedText = f.text; appLine(); /* the app's own line: it holds the floor (heard.js floorHeld) */ if (!G.bot) G.bot = f.text; { const st = (f.events || []).find(x => x.t === "response.created"); G.traceN = (G.traceN || 0) + 1; if (G.traceN <= 2 || !st || st.dt > 2500) act("step", `Scripted line played (${forcedTrace(f)})`); }
    if (G.traceN <= 3) { const i = f.ids || {};
      act("step", `Scripted line ids: the service gave the line item ${f.itemId || "none"}; reply ${i.resp || "none"}, item ${i.item || "none"}, audio item ${i.audio || "none"}; matched by id: ${f.byId ? "yes" : f.byWords ? "no (by its words)" : "no (no id, by order)"}`); } /* the first three per call: enough to see the pairing without flooding the log */
    if (f.then) setTimeout(() => guide(f.then), 0); }
}
// did Ara say the scripted line in her own words? Most of the shorter line's words shared, and enough of them: a three-word echo
// ("For the date.") shares "the" and "date" with an 18 s read-back and is not that read-back (Oct 28: the real read-back was then cut as a late copy)
/* the line's opening (what comes before its closing question: "Capacity C, $25,000 to $100,000. That's everything the contact needs.") must be in what was said:
   Oct 31 11:04 AM call, Ara's own "I didn't catch that. Save Penny's contact, or ...?" matched the question alone and was taken for the line, so the confirmation was never said */
function openingSaid(said, raw) {
  const m = String(raw || "").match(/^([^]*[.!])\s+[^.!?]*\?\s*$/); if (!m) return true;
  const op = sameWords(m[1]).split(" ").filter(Boolean); if (op.length < 3) return true;
  const S = new Set(said.split(" ")); return op.filter(w => S.has(w)).length / op.length >= 0.6;
}
function saidLine(said, want, raw) { const n = said.split(" ").filter(Boolean).length, w = want.split(" ").filter(Boolean).length; return openingSaid(said, raw) && wordOverlap(said, want) >= 0.6 && n >= Math.min(8, Math.ceil(w / 2)); }
// how much two lines share, as a fraction of the shorter one's words
function wordOverlap(a, b) { const A = new Set(a.split(" ").filter(Boolean)), B = new Set(b.split(" ").filter(Boolean)); if (!A.size || !B.size) return 0; let n = 0; A.forEach(w => { if (B.has(w)) n++; }); return n / Math.min(A.size, B.size); }
