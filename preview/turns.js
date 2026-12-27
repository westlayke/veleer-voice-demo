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
const PARTIAL_WORDS = "a|an|the|to|and|or|but|um|uh", PARTIAL_RE = new RegExp(`\\b(${PARTIAL_WORDS})$`); /* not "for her" or "with them": whole replies end that way */
/* a decline: "I'll leave it for now" (8:20 AM call, Dec 16: a nudge re-asked after it) */
const LEAVE_RE = /\b(leave it|leave that|not now|not right now|not today|maybe later|skip (it|that)|never ?mind|forget it|i'?ll pass|no thanks|not this time)\b/;
/* words that mean the officer wants the call over, whatever was asked */
const END_STRONG = /\b(good ?bye|bye|hang up|end the (call|conversation)|talk (to you )?later|see you|signing off|call it a day)\b/;
// a yes that carries a change ("Yes, and add three installments, quarterly": the change was dropped and one payment saved, Kip round 2, Dec 16)
// is a correction: the change is made and read back, never saved on that yes
const YES_LEAD = /^(yes|yeah|yep|yup|sure|ok|okay|correct|right|that's right|sounds good)\b ?/, YES_TAIL = "(please|save( it| that| this| the| her| his| their)?( (form|gift|pledge|contact|task|report|note|ask|one|change|changes))?|go ahead|do it|thanks|thank you|that's (it|all|right|correct)|that is (it|all|right|correct)|perfect|great|bye|now|for me)",
  YES_FILL = "((just|so|then) )*", YES_TAIL_OK = new RegExp(`^(and )?${YES_FILL}${YES_TAIL}( (and )?${YES_FILL}${YES_TAIL})*$`); /* the whole rest: "Yes, please try updating it to five installments..." is no plain yes (Kip None T4, Dec 17) */
const CHANGE_LEAD = /^(and|but|with|plus|also|except|make|change|add|set|put|move|switch)\b|\b(change|make it|add|instead|actually|switch)\b|^(please )?(try|update|updating)\b|\bupdat(e|ing) (it|that|the|her|his|their)\b/;
const yesWithChange = (text) => readTurn(text) === "correction" && YES_LEAD.test(turnText(text)); /* "Yes, and add …": not "No, change the date" */
// "Yes. Now record that the ask was made today..." over the edit-report read-back (Kip, Dec 17, T2->T3): the yes saves the open form as it is,
// and the rest asks for another form, for Ara to do next; never a change to the open form ("Yes, now add three installments" still is)
const NEXT_ASK = /^(and )?((now|then|next|after that|once that's (done|saved))\b,? )?(let's |please |can you |i want to |i'd like to )?(record|log|schedule|plan|create|set up|open|start|save|(add|make) (a|an|another|the))\b/; /* "Yes. After that, add the planned ask..." over the Cultivation read-back was taken as a no (Kip O3, Dec 17 09:56 UTC) */
const yesRest = (t) => t.replace(YES_LEAD, "").replace(YES_LEAD, ""); /* what follows "yes" (or "okay, yes") */
// "Yes, save the note for Ken Ito. For Mei Ito, just add her as Ken's household member on his opportunity." and "Yes. Save the note, and please pass to
// the project team. I tried to ... (Kip None T9, Dec 18 03:06-03:08 UTC): a plain yes, then a separate request that changes nothing in the open form.
// The yes saves the form as it is and the rest goes to Ara. Only the yes part is judged for no words: "wrong" or "fix" in the complaint after it
// closed the read-back as a no. Returns { head, tail } or null.
const SEP_JOIN = /(?<!\band (?:yes|okay|ok)),\s*(?=(?:and\s+)?(?:(?:yes|okay|ok),?\s+)?(?:please|then|also)\b)|,\s*(?=and\s+(?:yes|okay|ok),?\s+[a-z]+)|\s+(?=and\s+(?:yes|okay|ok),\s+(?:please|then|also)\b)/i; /* ", and please", ", and yes, please add..." (Kip None T9 #2, Dec 18 14:00:44 UTC) */
const SEP_SPLIT = new RegExp(`(?<=[.!?])\\s+|${SEP_JOIN.source}`, "i"), SEP_NOT = /^(and )?(actually|wait|no|nope|nah|but|sorry|change|make it|it should|instead|not|except)\b/;
const TEAM_PASS = /\b(pass (it |this |that )?(on |along )?to the (project )?team|project team|(found|report) a bug)\b/, SEP_ASK = /\b(add|log|record|create|make|set|schedule|send|call|move|put|pass|open|start|email|text)\b/;
const SEP_CHANGE = /\b(instead|rather|not|should|change|wrong)\b/;
const NAME_PAIR = /(?=\b([A-Z][a-z']+ [A-Z][a-z']+)\b)/g, NAME_STOP = /^(for|the|and|also|please|yes|then|i|it|but|so|just|now|ara)$/;
function separateAsk(raw) { const c = separateAsk.last, key = V && G.saveCheck ? V.action : ""; if (c && c.raw === raw && c.key === key && c.check === G.saveCheck) return c.out; /* one turn is read by several checks */
  const out = splitAsk(raw); separateAsk.last = { raw, key, check: G.saveCheck, out }; return out; }
function splitAsk(raw) {
  const form = V && ACTIONS[V.action]; if (!form || !G.saveCheck) return null;
  const segs = String(raw).split(SEP_SPLIT).map(x => x.trim()).filter(Boolean), ts = segs.map(turnText); if (segs.length < 2 || !YES_LEAD.test(ts[0])) return null;
  const line = turnText(typeof readbackLine === "function" ? readbackLine() : ""), have = new Set(line.split(" "));
  const yesTail = (t) => { t = t.replace(/^and /, ""); const m = t.match(/ ?\bfor ([a-z' ]+)$/); if (m && m[1].split(" ").every(w => have.has(w))) t = t.slice(0, m.index); return !t || YES_TAIL_OK.test(t); }; /* "save the note for Ken Ito": the form's own contact */
  if (!yesTail(yesRest(ts[0]))) return null;
  let j = 1; while (j < segs.length && yesTail(ts[j])) j++;
  const head = segs.slice(0, j).join(" "), tail = segs.slice(j).join(" "), first = ts[j] || ""; if (!tail || HF_NO.test(turnText(head)) || SEP_NOT.test(first)) return null;
  if (TEAM_PASS.test(first)) return { head, tail }; /* the rest is for the project team, whatever it names */
  const own = new Set(form.fields.filter(f => !f.fixed).flatMap(f => fieldWords(f))); /* a fixed field (the note's Opportunity) can't be changed */
  if (ts.slice(j).some(t => SEP_NOT.test(t) || SEP_CHANGE.test(t) || t.split(" ").some(w => own.has(w)))) return null; /* "And add a reason to the note", "... And change the due date to Friday": a change */
  const verb = first.match(SEP_ASK); if (!verb) return null; /* a request ("Also the meeting was on Tuesday" is detail) */
  const person = [...segs[j].matchAll(NAME_PAIR)].some(m => { const w = m[1].toLowerCase().split(" ")[0]; return !NAME_STOP.test(w) && !SEP_ASK.test(w) && !line.includes(turnText(m[1])); }); /* someone the read-back doesn't name */
  return asksOtherForm(first.slice(verb.index)) || person ? { head, tail } : null; }
/* the words name a form other than the open one (an edit form never counts: "fix", "wrong" and "change" are in their words) */
const formBase = (action) => action.replace(/^edit(\w)/, (m, x) => x.toLowerCase()), formKinds = (t) => Object.keys(FORM_WORDS).filter(k => !/^edit/.test(k) && FORM_WORDS[k].test(t));
const asksOtherForm = (asked) => formKinds(asked).some(k => k !== formBase(V.action));
const yesHead = (text) => { const s = separateAsk(text); return s ? s.head : text; }; /* the part of the turn a yes or no is judged on */
function nextFormAsk(text, rest = yesRest(turnText(text))) {
  const sep = separateAsk(text); if (sep) return sep.tail;
  if (!V || !NEXT_ASK.test(rest)) return ""; const asked = rest.replace(NEXT_ASK, "").trim().split(" ").slice(0, 4).join(" "); /* the form named right after the verb ("log it" names none: log and schedule are form words too); a field of the open form ("add the installments") is a change */
  if (namesField(asked)) return "";
  return asksOtherForm(asked) ? String(text).replace(/^[^.,!]*[.,!]\s*/, "").trim() : ""; }
/* the yes says the read-back's own words back ("Yes, move him to Cultivation." over "Move James to Cultivation? ..."): every word of it, but
   pronouns and small words, is in the line being answered, so it changes nothing (Kip's gate AB1, Dec 17: read as a no in All and None) */
const ECHO_SKIP = new Set(["him", "her", "them", "it", "they", "he", "she", "the", "a", "an", "to", "please", "now", "that", "this", "go", "ahead", "yes", "do", "let's", "lets"]);
const ECHO_NOT = /\b(change|instead|actually|but|not|no|except|wrong|make|switch|add|update|updating|different|other)\b/; /* a change word is never an echo */
/* the line being answered, without its save question ("or no to change something") */
const answeredLine = () => String((V && G.saveCheck && typeof readbackLine === "function" ? readbackLine() : "") || (G.forced && G.forced.text) || G.lastBot || "").replace(/\b(yes to save|save it\?|save it, or|is that (right|correct))[^]*$/i, "");
function echoesAsked(raw, rest) {
  if (/\d/.test(String(raw).replace(/^[^,.!]*[,.!]/, ""))) return false; /* a number is judged by the number check below ("Yes, the amount is 6000") */
  const line = answeredLine();
  if (/\bfrom\b.+\bto\b|\bor\b/i.test(line)) return false; /* the line names two values ("from Cultivation to Stewardship"): an echo can't tell which */
  const have = new Set(turnText(line).split(" ")), own = rest.split(" ").filter(w => w && !ECHO_SKIP.has(w));
  return own.length > 0 && !ECHO_NOT.test(rest) && own.every(w => have.has(w)); }
function yesChange(raw, t) {
  const rest = yesRest(t); if (!rest || rest.split(" ").length < 2 || YES_TAIL_OK.test(rest)) return false;
  if (namesOtherValue(raw)) return true; /* before the echo check: "Accept" is in the Decline read-back's title */
  if (nextFormAsk(raw, rest) || echoesAsked(raw, rest)) return false;
  /* a number counts as a change only when the line asked about doesn't already say it ("Yes, that's 5,000" to "the amount is $5,000" is a yes) */
  const asked = String((G.forced && G.forced.text) || G.lastBot || "").replace(/,/g, ""), nums = String(raw).replace(/^[^,.!]*[,.!]/, "").replace(/,/g, "").match(/\d+/g) || [];
  return CHANGE_LEAD.test(rest) || nums.some(n => !asked.includes(n)) || replacesAsked(rest); }
// "Yes, send the deck." over "Send the agenda" (Kip, Dec 17): a word put in the place of one the line said, after the word both share ("send"),
// is a change. Small, confirming and time words never are ("Yes, send it over.", "Yes, send the agenda, thanks.", "Yes, log that right away.").
const REPLACE_SKIP = new Set([...ECHO_SKIP, "thanks", "thank", "you", "over", "away", "right", "along", "then", "again", "me", "us", "his", "their", "its", "so", "just", "also", "and", "for", "on", "with", "of", "in", "at", "all", "today", "tomorrow", "soon", "later", "asap", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "morning", "afternoon", "evening", "week", "about", "back", "out", "off", "too", "very", "really", "okay", "sure", "yeah", "well", "there", "here", "from", "into", "will", "can", "tonight", "first", "thing", "directly", "quickly", "by", "email", "text"]);
const REPLACE_VERBS = new Set(["send", "call", "log", "move", "add", "record", "schedule", "book", "email", "invite", "mail", "text", "set", "plan", "ask", "remind", "mark", "close", "give", "tell"]);
const replaceWords = (t) => turnText(t).split(" ").filter(w => w.length > 2 && !w.includes("'") && !REPLACE_SKIP.has(w)).map(w => w.replace(/s$/, "")); /* content words, plurals folded */
function replacesAsked(rest) {
  if (!V || !G.saveCheck) return false; /* a read-back only: Ara's own questions are worded freely */
  const lineWords = replaceWords(answeredLine()), [verb, mine] = replaceWords(rest);
  if (!REPLACE_VERBS.has(verb) || !mine || lineWords.includes(mine)) return false; /* the turn starts with a verb and names a word the line doesn't have: "Yes, the report looks good" is no replacement */
  return lineWords.some((w, i) => w === verb && lineWords[i + 1]); } /* ... where the line has a word after that same verb ("Send the agenda") */
// "Yes. Accept the assignment." over the Decline read-back saved the Decline (Kip All T7 #3, Dec 18 14:18:47 UTC): a yes that names another value
// of one of the open form's lists than the draft holds (and not the draft's own) is a change. Judged on the words before a separate request
// (", and please email the team" names no meeting type).
const VALUE_SKIP = /^(other|none|done|unknown|n a)$/, ASK_LEAD = /^((and|yes|okay|ok|please|then|also|now|next) )*/;
function namesOtherValue(raw) {
  const form = V && G.saveCheck && ACTIONS[V.action]; if (!form) return false; /* the read-back's yes only */
  const said = String(raw).split(SEP_SPLIT).map(turnText).filter(x => { const v = x.replace(ASK_LEAD, "").split(" ")[0]; return !(SEP_ASK.test(v) || NEXT_ASK.test(v)); }); /* not a separate request (", and please email the team", "Now log a phone call") */
  const t = ` ${said.join(" ")} `, d = readDraft(), has = (o) => t.includes(` ${turnText(o)} `);
  return form.fields.some(f => { const cur = d[f.k], list = (typeof f.opts === "function" ? f.opts(d) : f.opts) || LISTS()[f.k];
    const opts = (Array.isArray(list) ? list : []).filter(o => typeof o === "string" && turnText(o).length > 2 && !VALUE_SKIP.test(turnText(o)) && !/\d/.test(o));
    return !f.fixed && opts.length > 1 && typeof cur === "string" && !!cur && opts.some(o => o !== cur && has(o)) && !has(cur); }); }
const CORRECT_RE = /^(actually|wait|sorry|no wait|oh wait|hold on|hang on)\b|\b(that'?s (wrong|not right)|it should (be|say)|i meant|change (the|it|that)|make (it|that) )/;
const SIDE_RE = /^(what|which|how|why|when|where|who|is|are|do|does|did|can|could|would|should|will|have|has)\b/;
// the short reply (4 words or fewer) that isn't a no, a question or a command: the yes every app question takes (Oct 29 phrase-list review); "You
// already saved it." (8:20 AM call, Dec 16) is about the past, not a yes
const CMD_LEAD = /^(record|add|log|create|schedule|plan|make|open|show|move|edit|change|mark|set|tell|give|send|call|find|look|read|start|close|book|remind)\b(?! (it|that|them)( please| now)?$)/; /* a request, never a yes ("Send it." still is) */
const FILLER_LEAD = /^(so|well|and|also|question|quick question|okay so|ok so|um|uh|er|hmm)\b/, ONE_WORD_YES = /^(great|fine|exactly|agreed|alright|indeed|affirmative|uh-huh|mhm|mm-hmm|please|good|cool|excellent|lovely|done)$/; /* a one-word reply is a yes only if it is a yes word */
function shortYes(raw, t) {
  if (/^(do it|go for it|go ahead)( please| now)?$/.test(t)) return true; /* not the question words "do"/"go" */
  if (/\?\s*$/.test(String(raw)) || /^(are|is|do|did|does|can|could|would|will|should|have|has|hello|hey|hi|ara|actually)\b/.test(t) || HEARD_WORDS.test(String(raw))) return false;
  if (hfYes(t)) return true;
  if (unsure(t)) return false; /* "I'm undecided.", "Maybe later.": short, not a no, and still no yes */
  if (namesField(t)) return false; /* "The amount": what to change, not a yes */
  if (FILLER_LEAD.test(t) || (!t.includes(" ") && !ONE_WORD_YES.test(t))) return false;
  if (CMD_LEAD.test(t)) return false; /* "Record Tom Reed's pledge." (4 words) saved the ask read-back as a yes (Kip None T9, Dec 17 10:46 UTC) */ /* "So", "Question", "Well, um" (Kip round 3, Dec 16: each taken as a yes over a read-back) */
  if (!t || t.split(" ").length > 4 || HF_NO.test(t) || /^(no|nope|nah|not|never|don't|dont|nothing|what|which|how|why|when|where|who|say|repeat|undo|cancel|wait|hold|hang|stop|skip|back|change|hmm|um|uh|huh|pardon|sorry)\b/.test(t) || /\b(no|not|don't|dont|wrong|change|undo|cancel|wait|again|driving|parked|drive|hands|free|bug|help|goodbye|bye|already)\b/.test(t)) return false; /* "I'm driving" is a switch, not a yes */
  return true;
}
// q: what the words answer: "hangup" and "end" take an ending phrase as a yes; anything else reads them as they are
function readTurn(text, q = "") { const form = V ? V.action : "", c = readTurn.last; if (c && c.text === text && c.q === q && c.form === form) return c.kind; /* the same words are read by several questions in one turn; a field name reads differently once a form is open */
  const kind = turnKind(text, q); readTurn.last = { text, q, form, kind }; return kind; }
function turnKind(text, q) {
  const raw = String(text || ""), t = noFiller(turnText(raw)); if (!t) return "partial";
  if (HOLD_RE.test(t)) return "hold";
  if (FILLER_LEAD.test(t) && t.split(" ").length <= 2 && !hfYes(t)) return "partial"; /* "So", "Question": the start of what they meant to say */
  if (!/^(no|nope|nah)\b/.test(t) && (/[-–—…]\s*$|\.\.\.\s*$/.test(raw.trim()) || PARTIAL_RE.test(t) && (!hfYes(t) || /\b(but|and|or)$/.test(t)))) return "partial"; /* "No, change the amount to" is still a no */
  if (q !== "hangup" && q !== "end" && separateAsk(raw)) return "yes"; /* a yes, then a separate request: the yes saves (judged on the yes part only); never a yes to hanging up */
  const yes = shortYes(raw, t), ended = END_WORDS.test(raw.toLowerCase().replace(/[’‘]/g, "'")) || END_STRONG.test(t);
  if (q === "hangup" || q === "end") return yes || ended || /^nothing( else)?\b/.test(t) ? "yes" : /^(no|nope|nah|not yet|don't)\b/.test(t) ? "no" : "other";
  if (END_STRONG.test(t) || (ended && !yes)) return "end";
  if (yes) return yesChange(raw, t) ? "correction" : "yes";
  if (CORRECT_RE.test(t) && t.split(" ").length > 2) return "correction";
  if (/^(no|nope|nah)\b/.test(t) || LEAVE_RE.test(t) || (t.split(" ").length <= 8 && HF_NO.test(t))) return namesField(t) ? "correction" : "no";
  if (/\?\s*$/.test(raw.trim()) || SIDE_RE.test(t)) return "side";
  return "other";
}
// yes or no to a yes-or-no question (null: not answered); "nothing else" is a no to it ("Okay, bye" is neither), and so is a correction that opens with no ("No, the amount");
// "Actually, edit that report" is a new request, not an answer
const turnYesNo = (text) => { const k = readTurn(text); return k === "yes" ? "yes" : k === "no" || (k === "end" && !hfYes(text)) || (k === "correction" && /^(no|nope|nah)\b/.test(noFiller(turnText(text)))) ? "no" : null; };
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
  notSaved: (say) => `It isn't saved yet. ${say || "What should I change?"}`, /* say: the check's sentence for the officer (drafts.js hfNotice), never its instruction to Ara */
};
// every other refusal: what Ara may say about it (toolReply adds it)
const REFUSE_RULE = "Never tell the officer the app failed, broke or isn't finishing on its end: the app held this back on purpose. Say what's needed instead.";

// ---- Rules Ara states (plan v1.1 item 2, Kip's S4) ----
// "only the Chief Gift Officer or an administrator can change a recorded ask", "a stage change has to be Move to Cultivation or Defer" (Dec 16):
// rules no tool gave her. A rule or role word in her line, with none in a tool result of the last 30 s, is logged (log only for now: a word list
// raises false alarms; it becomes a nudge once they are rare).
const RULE_WORDS = /\b(only (the |an? )?(chief gift officer|cgo|admin(istrator)?s?|managers?)|(has|have) to be|isn'?t allowed|not allowed|permission|needs? (approval|to be approved))\b/i;
// A line that names a role, a permission or who can do something (Kip round 2, Dec 16: "Only the Chief Gift Officer or an administrator can correct
// a recorded pledge", with no tool result that turn) is cut as it starts, and Ara is told to look it up; honest limits ("I can't hear you",
// "the date has to be today or earlier") aren't touched, and the wider list above is still only logged (plan v1.2 item 2a, narrowed by Kip).
const ROLE_RULE = /\b(only (the |an? |your )?([a-z]+ ){0,2}(officers?|administrators?|admins?|managers?|cgos?|supervisors?|owners?)\b|an? (system )?administrator|(isn't|is not|aren't|are not|you're not|you are not) (allowed|permitted)|you('d| would)? need [a-z ]{0,30}\b(permission|approval|access|to be an?)\b|(need|needs|requires?) (the )?(permission|approval) (of|from))/i;
function roleCheck() {
  if (G.roleCutSeq === G.respSeq || Date.now() - (G.ruleToolAt || 0) < 30000) return;
  const m = String(G.bot || "").match(ROLE_RULE); if (!m) return; G.roleCutSeq = G.respSeq;
  cutReply(`Ara's line named a role or permission no tool gave her ("${m[0]}"): cut`);
  guide(`Your last line named a role or permission ("${m[0]}") that no tool result gave you, so it wasn't played. Look it up with get_process_faq and say only what it returns; if it has nothing, say you don't know and offer to pass the question to the project team.`); }
// The officer meant to end the call (plan v1.2 item 4, v1.1 item 5): their goodbye, or a no to Ara's "anything else / what next" question
// ("No next steps for now. Thanks.", "No, that's all I needed."), read with the question it answers
const WHAT_NEXT_Q = /^(is there )?(anything else|what else|what (would you like|do you want) to do( next| now)?|what next|what's next)\b[^?]*\?\s*$/i; /* read on the question sentence alone: a no to "Do you want to do that now?" isn't a goodbye (Nov 1 12:25 PM call) */
const CLOSING = "nothing( else)?|that'?s (it|all)|no next|all set|i'?m (good|done|all set)", CLOSE_THANKS = new RegExp(`^(${CLOSING})( (right|for) now| today)?[,.!]? (thanks|thank you)\\b`);
const THATS_ALL = /\bthat'?s all (i|we) (needed|need|wanted)( for (now|today))?$/;
function endMeant() {
  const r = G.recent || [], said = r.filter(l => l.startsWith("Officer: ")).slice(-2).map(l => l.slice(9)), last = said[said.length - 1] || "";
  if (said.some(l => END_WORDS.test(l.toLowerCase().replace(/[’‘]/g, "'")))) return true;
  if (!V && THATS_ALL.test(turnText(last))) return true; /* "Thanks, that's helpful. That's all I needed for now." with no form open (Kip V1/V2, Dec 17); inside a form it may mean no more details */
  if (CLOSE_THANKS.test(turnText(last)) && !/yes or no\?\s*$/i.test(String(G.lastBot || ""))) return true; /* "Nothing right now. Thanks." to "What do you need on her?" (Kip round 3, 22:04 UTC): a closing thanks ends after any question but a yes-or-no one */
  const at = r.lastIndexOf("Officer: " + last), q = [...r.slice(0, at < 0 ? r.length : at)].reverse().find(l => !l.startsWith("Officer: ")) || ""; /* the question their last words answered */
  return WHAT_NEXT_Q.test(lastQuestionOf(q.replace(/^[^:]+: /, ""))) && new RegExp(`\\b(${CLOSING})\\b`).test(turnText(last)) && (turnYesNo(last) === "no" || /^(nothing|that's)/.test(turnText(last))); }
/* a bare "No." still gets Ara's end-the-call question (Carverhill, Nov 13 4:29 PM call): only a no that closes ("No, that's all I needed") ends */
function ruleCheck(line) {
  const m = String(line).match(RULE_WORDS); if (!m || Date.now() - (G.ruleToolAt || 0) < 30000) return;
  act("step", `Possible rule no tool gave Ara ("${m[0]}" in "${String(line).slice(0, 100)}"): log only`); }

// ---- Final words only (plan v1.1 item 1, from Kip's xAI capture of Dec 16) ----
// xAI sends ...transcription.completed again and again while the officer speaks, with status "in_progress", for the words so far; the final one
// has no status and comes with input_audio_buffer.committed for the same item. Acting on the pieces undid Elena's interaction report on a bare
// "Undo" (from "Undo declining Daniel Reyes") and took "Let's do" as a yes (Kip's runs, Dec 16). Pieces now only show as words so far; the turn
// chain (officerSaid in voice.js) runs once, on the final words. An engine that sends no commit (Gemini, OpenAI's adapter) has every one final.
const UNFINISHED_RE = new RegExp(`\\b(${PARTIAL_WORDS}|about|of|with|from|my|your|because)$`); /* PARTIAL_RE plus words a whole reply never ends on (not "on", "in", "for": "turn hands free on", "log it in") */
const UNFINISHED_MS = 2500, MORE_WORDS_MS = 8000, FOLLOW_ON_MS = 1500, EARLY_FINAL_MS = 1500;
function wordsCommitted(e) {
  if (!e.item_id) return;
  G.sawCommit = true; (G.committed = (G.committed || []).slice(-19)).push(e.item_id);
  if ((G.earlyFinals || {})[e.item_id]) releaseEarly(e.item_id); }
// "piece": the words so far; "early": final words before their commit (held for it); "final"
function transcriptKind(e) {
  if (e.status === "in_progress") return "piece";
  return G.sawCommit && e.item_id && !(G.committed || []).includes(e.item_id) ? "early" : "final"; }
function holdEarly(e) { /* one per item: two short replies can both come before their commits */
  const id = e.item_id; (G.earlyFinals = G.earlyFinals || {})[id] = { e, timer: setTimeout(() => { if (G.live && (G.earlyFinals || {})[id]) { /* a quick restart clears G.earlyFinals */ (G.committed = G.committed || []).push(id); releaseEarly(id); } }, EARLY_FINAL_MS) }; }
function releaseEarly(id) { const h = (G.earlyFinals || {})[id]; if (!h) return; delete G.earlyFinals[id]; clearTimeout(h.timer); onEvent(h.e); }
// final words that stop mid-sentence ("Please save the note. About", Kip's capture, with "And mention the scholarship program." 2 s later)
const unfinished = (text) => !/[.?!]["')]?\s*$/.test(String(text).trim()) && UNFINISHED_RE.test(turnText(text));
function holdUnfinished(text, itemId) {
  G.heldTurn = { text, itemId, at: Date.now() }; dropReply("the officer stopped mid-sentence");
  act("step", `Unfinished words ("${text.slice(-60)}"): waiting for the rest before anything is done`); heldWait(UNFINISHED_MS); }
function heldWait(ms) { clearTimeout(G.heldTimer); G.heldTimer = setTimeout(heldRelease, ms); }
// nothing more came: the words are taken as they are, and Ara asks the officer to go on unless the app took them
function heldRelease() {
  const h = G.heldTurn; G.heldTurn = null; if (!h || !G.live) return;
  act("step", "No more words came after the unfinished ones");
  if (!officerSaid(h.text, h.itemId)) guide(`The officer stopped mid-sentence ("${h.text}"). Say only: "Go on?"`); }
// the words to act on: unfinished words held before are joined to these
function joinHeld(text) {
  const h = G.heldTurn; if (!h) return text;
  G.heldTurn = null; clearTimeout(G.heldTimer); act("step", "The rest of the sentence came: both parts are read as one"); return `${h.text} ${text}`; }
function dropReply(why, started, spareApp) { if (!(started || araIs("generating", "playing")) || G.forced) return; /* an open reply ("busy" has none) */
  if (CANCEL_V2()) { if (!keepReply()) cancelReply(`Ara's reply dropped (${why})`); return; }
  const fate = replyFate(); if (spareApp && appLineAtRisk(fate)) { if (fate === "over") { G.dropIfAra = G.respSeq; G.cancelToolsSeq = G.respSeq; } /* its tools wait on its words, as a dropped reply's would */
    act("step", `Ara's reply kept (${why}): ${KEPT_WHY[fate] || "it is the app's line handed to Ara"}`); return; }
  send({ type: "response.cancel" }); markDrop(); act("step", `Ara's reply dropped (${why}; reply ${fate || "Ara's"})`); }
/* Kip All T7 (Dec 18 02:20:17 UTC): the officer's follow-on cancelled and dropped a reply over the floor before its words said whose it was, and
   the app's save line was never heard. A follow-on never cuts the app's line: a reply that is it, one whose words haven't decided yet (its sound
   is held anyway), or the line handed to Ara in None. A held reply that turns out to be Ara's is cancelled then (overDecide) */
const appLineAtRisk = (fate = replyFate()) => fate === "app" || (fate === "over" && !!G.overBuf) || (SCRIPTED() === "none" && handedFresh());
const KEPT_WHY = { app: "it is the app's line", over: "it may be the app's line (its words decide)" }, handedFresh = () => !!G.handed && Date.now() - G.handed.at < 10000;
/* Cancel hygiene, behind window.__cancelV2 = "on" (Kip's cancel audit, Dec 17; A/B on All T7 first, then the rest). One way to cut Ara's
   running reply: only when one runs, cancelAt set so the next scripted line waits, its sound muted and its words logged as not heard */
const CANCEL_V2 = () => window.__cancelV2 === "on";
function cancelReply(why, keepTools, mute) { if (!araIs("generating", "playing")) return false; /* keepTools: a tool call in it still runs (the sites that let it before); mute: only silenced on the phone, the service isn't told */
  if (!mute) { send({ type: "response.cancel" }); G.cancelAt = Date.now(); } G.cancelToolsSeq = keepTools ? 0 : G.respSeq; muteResp(why); return true; }
/* the running reply is silenced on the phone and logged as not heard ("Cancelled, not heard"); a tool call in it still runs */
function muteResp(why) { G.cancelSeq = G.respSeq; stopResp(G.respSeq); if (why) act("step", why); }
/* the officer's words decided, so the app speaks next: whatever Ara started is cut (a tool call in it still runs) */
/* __handedKeep (v1.6.4-v1.6.6; on by default since Step 3; window.__handedKeep = "off" turns it off): with the app's line handed to Ara (scripted none), her running reply is muted on the phone,
   never cancelled at the service: a response.cancel there left the handed reply unanswered (Kip None T7, Dec 18: 12 of 15 undos said "Undoing it. The app
   will take it from here." and never "Undone"; the 3 with no cancel said it). Its words are logged as not heard; no check takes it for her answer (replyCounts) */
const HANDED_KEEP = () => window.__handedKeep !== "off" && SCRIPTED() === "none";
/* v1.6.5: the officer's final words come 0.1-0.3 s before the service's own reply to them starts, and a reply request sent in that gap is dropped
   with no error (Kip None T7, Dec 18 on 8903341: 6 of 6). So the reply still to come is marked (G.muteAuto): muted when it starts, and the app's
   request waits for its end (flushQueued); none in MUTE_AUTO_MS, the request goes anyway */
const MUTE_AUTO_MS = 2000;
function cutForAppLine() {
  if (HANDED_KEEP()) { if (!cancelReply("Ara's running reply is muted on the phone, not cancelled: the app's line goes to her after it", true, true) && G.turnOpen) G.muteAuto = Date.now(); return; }
  if (CANCEL_V2()) cancelReply("", true); else if (araBusy()) { send({ type: "response.cancel" }); G.cancelAt = Date.now(); } }
/* the app's own line is coming or playing (forced, waiting, or handed to Ara in None): no cut may land on it (H1, M2) */
const appLinePending = () => !!(G.forced || G.pendingForce || handedFresh());
/* a follow-on keeps the running reply when it is the app's line, the answer to a save just made, or the answer to a short word or two ("Yes.") */
const keepReply = () => appLinePending() || Date.now() - (G.savedAt || 0) < SAVE_ECHO_MS || turnText((G.lastHeard || {}).text || "").split(" ").filter(Boolean).length <= 2;
// on speech_started: held words wait for these; Ara's unheard reply to the words just before is dropped, and she answers both parts together
function moreWords() {
  if (G.heldTurn) heldWait(MORE_WORDS_MS);
  else if (G.lastFinalAt && Date.now() - G.lastFinalAt < FOLLOW_ON_MS && !G.respTool && !G.respAsked && heardResp() !== G.respSeq) dropReply("the officer went on speaking: she answers both parts together", false, true); }
