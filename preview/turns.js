"use strict";
// The turn interpreter (B, Dec 16; Carverhill chose "Merge into B as turn interpreter", 9:54 AM ET, from Kip's interruption-handling proposal):
// what the officer's words mean, given what was open when they spoke. One reading for every question the app or Ara asks (the read-back, the
// hang-up and end-the-call questions, the next step, the follow-up suggestion, the undo offer, the substantive question, the open question) and for
// words said over Ara's line. Every yes-or-no reader asks readTurn instead of keeping its own word list (appYes, followAnswer, idleAnswer,
// endAnswer, hfYesHeard, toolCheck). Loaded after validate.js (hfYes, HF_NO, namesField).
// The kinds: yes, no, end (end the call), hold ("hold on": not an answer; the question stays open), correction (a change to the form),
// side (a question of their own), partial (cut off mid-sentence: "Give me an"), other.
const HOLD_RE = /^(ara )?(hold on|hang on|wait|hold that thought|bear with me|one (sec|second|moment|minute)|just a (sec|second|moment|minute)|give me (a|one) (sec|second|moment|minute)|let me (think|check|look)( about it| on that)?)( (a|one|just a) (sec|second|moment|minute))?( please)?( ara)?$/;
/* "Give me an" (8:20 AM call, Dec 16): cut off before its last word, never an answer; a clear yes word still counts unless "but" follows it */
const PARTIAL_RE = /\b(a|an|the|to|and|or|but|um|uh)$/; /* not "for her" or "with them": whole replies end that way */
/* a decline: "I'll leave it for now" (8:20 AM call, Dec 16: a nudge re-asked after it) */
const LEAVE_RE = /\b(leave it|leave that|not now|not right now|not today|maybe later|skip (it|that)|never ?mind|forget it|i'?ll pass|no thanks|not this time)\b/;
/* words that mean the officer wants the call over, whatever was asked */
const END_STRONG = /\b(good ?bye|bye|hang up|end the (call|conversation)|talk (to you )?later|see you|signing off|call it a day)\b/;
const CORRECT_RE = /^(actually|wait|sorry|no wait|oh wait|hold on|hang on)\b|\b(that'?s (wrong|not right)|it should (be|say)|i meant|change (the|it|that)|make (it|that) )/;
const SIDE_RE = /^(what|which|how|why|when|where|who|is|are|do|does|did|can|could|would|should|will|have|has)\b/;
// the short reply (4 words or fewer) that isn't a no, a question or a command: the yes every app question takes (Oct 29 phrase-list review); "You
// already saved it." (8:20 AM call, Dec 16) is about the past, not a yes
function shortYes(raw, t) {
  if (/\?\s*$/.test(String(raw)) || /^(are|is|do|did|does|can|could|would|will|should|have|has|hello|hey|hi|ara|actually)\b/.test(t) || HEARD_WORDS.test(String(raw))) return false;
  if (hfYes(t)) return true;
  if (namesField(t)) return false; /* "The amount": what to change, not a yes */
  if (!t || t.split(" ").length > 4 || HF_NO.test(t) || /^(no|nope|nah|not|never|don't|dont|nothing|what|which|how|why|when|where|who|say|repeat|undo|cancel|wait|hold|hang|stop|skip|back|change|hmm|um|uh|huh|pardon|sorry)\b/.test(t) || /\b(no|not|don't|dont|wrong|change|undo|cancel|wait|again|driving|parked|drive|hands|free|bug|help|goodbye|bye|already)\b/.test(t)) return false; /* "I'm driving" is a switch, not a yes */
  return true;
}
// q: what the words answer: "hangup" and "end" take an ending phrase as a yes; anything else reads them as they are
function readTurn(text, q = "") { const form = V ? V.action : "", c = readTurn.last; if (c && c.text === text && c.q === q && c.form === form) return c.kind; /* the same words are read by several questions in one turn; a field name reads differently once a form is open */
  const kind = turnKind(text, q); readTurn.last = { text, q, form, kind }; return kind; }
function turnKind(text, q) {
  const raw = String(text || ""), t = turnText(raw); if (!t) return "partial";
  if (HOLD_RE.test(t)) return "hold";
  if (!/^(no|nope|nah)\b/.test(t) && (/[-–—…]\s*$|\.\.\.\s*$/.test(raw.trim()) || PARTIAL_RE.test(t) && (!hfYes(t) || /\b(but|and|or)$/.test(t)))) return "partial"; /* "No, change the amount to" is still a no */
  const yes = shortYes(raw, t), ended = END_WORDS.test(raw.toLowerCase().replace(/[’‘]/g, "'")) || END_STRONG.test(t);
  if (q === "hangup" || q === "end") return yes || ended || /^nothing( else)?\b/.test(t) ? "yes" : /^(no|nope|nah|not yet|don't)\b/.test(t) ? "no" : "other";
  if (END_STRONG.test(t) || (ended && !yes)) return "end";
  if (yes) return "yes";
  if (CORRECT_RE.test(t) && t.split(" ").length > 2) return "correction";
  if (/^(no|nope|nah)\b/.test(t) || LEAVE_RE.test(t) || (t.split(" ").length <= 8 && HF_NO.test(t))) return namesField(t) ? "correction" : "no";
  if (/\?\s*$/.test(raw.trim()) || SIDE_RE.test(t)) return "side";
  return "other";
}
// yes or no to a yes-or-no question (null: not answered); "nothing else" is a no to it ("Okay, bye" is neither), and so is a correction that opens with no ("No, the amount");
// "Actually, edit that report" is a new request, not an answer
const turnYesNo = (text) => { const k = readTurn(text); return k === "yes" ? "yes" : k === "no" || (k === "end" && !hfYes(text)) || (k === "correction" && /^(no|nope|nah)\b/.test(turnText(text))) ? "no" : null; };
// ---- words said over Ara's line (Kip's interruption record) ----
// set as the officer starts speaking over a line with more than a quarter second still to play, before the speaker stops; read with their words
const INTERRUPT_MS = 8000;
function interruptStart() {
  const left = playingLeft(); if (!(left > 0.25)) return;
  G.interrupt = { at: Date.now(), left, line: String(playingText(G.bot || "")).trim() };
}
const HOLD_MS = 60000;
const holding = () => (G.holdUntil || 0) > Date.now();
const TURN_PASSED = { hold: "the hang-up question and the form's re-ask wait a minute", side: "Ara answers it; the open question comes back after", partial: "not taken as an answer", yes: "read as a yes", no: "read as a no", end: "read as wanting to end the call", other: "passed to Ara as they said it" }; /* what the app does with each kind, for the log */
// the officer's words, as heard: reads them and logs an interruption
function turnHeard(text) {
  const it = G.interrupt && Date.now() - G.interrupt.at < INTERRUPT_MS ? G.interrupt : null; G.interrupt = null;
  if (G.lastHeard && G.lastHeard.repeat) return "";
  const kind = readTurn(text); G.holdUntil = 0;
  const passed = TURN_PASSED[kind] || (V ? "passed to Ara as a change to the form" : "passed to Ara as they said it");
  if (it) act("step", `Interruption: ${kind} ("${String(text).trim().slice(0, 50)}") over "${it.line.slice(0, 60)}" with ${it.left.toFixed(1)} s left; ${passed}`);
  if (kind === "hold") { G.holdUntil = Date.now() + HOLD_MS; if (!it) act("step", `The officer asked Ara to wait ("${String(text).trim().slice(0, 40)}"): ${passed}`); }
  return kind;
}
/* No extra reply request for a hold, a side question or a correction (code review, Dec 16): the voice service already answers the officer's words, and a
   second request made Ara speak twice. Her own answer stands; a correction she doesn't act on is nudged by toolCheck, and the form's question comes
   back through formReask or the open question (heard.js). */
// ---- the lines a refusal gives the officer (Kip's rule 3.3): one table, never error text for Ara to put in her own words ----
const REFUSE = {
  unclear: "Should I save it, or change something?",
  notSaved: (err) => `It isn't saved yet. ${String(err).trim()}`,
};
// every other refusal: what Ara may say about it (toolReply adds it)
const REFUSE_RULE = "Never tell the officer the app failed, broke or isn't finishing on its end: the app held this back on purpose. Say what's needed instead.";
