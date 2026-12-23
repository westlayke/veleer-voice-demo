"use strict";
// Filling and saving forms by voice: optional fields one at a time, hands-free saves, and the check of hands-free saves (loaded after aratools.js)
// Optional fields, one at a time (Oct 24, after testers found the one long list hard to follow): the app asks each question and fills in each answer itself
// the officer's answer to the suggested follow-up task: "yes" when a short answer that isn't a no (the rule every yes-or-no question uses), "no" on a no, else null (not answered yet)
/* "Save it" after a save is still about that form, never a yes to the step offered after it (5:34 PM call, Oct 31; 3:47 PM call, Dec 13) */
const stepAnswer = (t) => /\bsave\b/i.test(String(t)) ? null : followAnswer(t);
const followAnswer = (last) => last ? turnYesNo(last) : null; /* the turn interpreter (turns.js) */
const wantsNextStep = (action, d, t) => !!(d && voiceRule(action).nextStepWhen && voiceRule(action).nextStepWhen(d, t)); // declared per form (VOICE_RULES)
const SUBST_Q = "Was it a substantive interaction, one that advanced the relationship, yes or no?"; /* the app's own yes/no questions ask for a yes or no (Carverhill, Oct 29: train the officer out of "yeah, do that") */
// ---- the next step, asked one way on every form that needs one (Carverhill, Dec 21) ----
// An ask's answer has a standard follow-up (standardNext, drafts.js): Ara suggests it, a no gets the officer's own step, and without one the standard
// follow-up is used. A meeting or call has none: the officer is asked for the step, and the form stays unsaved until there is one. Nothing skips it.
const NEXT_OWN_Q = `What's the next step: ${NEXT_KINDS_SAID}? And when is it due?`, NEXT_DUE_Q = "When is it due?";
const NEXT_HELD = "I can't save this without a next step and a due date. I'll leave the form open on your screen so you can finish it later.";
/* the whole reply says there is no step to give; "No, call her Tuesday" is a step */
const NO_STEP = /^(um |uh |well |honestly |sorry |i |i'm |i am )*(no|nope|nah|none|nothing|no idea|have no idea|don't know|do not know|not sure|unsure|don't have (one|any)|no next step|skip (it|that)|not (right )?now|can't think of (one|any|anything))( (thanks|thank you|yet|really|sorry|for now|right now|now|at the moment|i don't|i don't know|i'm not sure|not (right )?now))*$/;
const nextMissing = (d, t) => wantsNextStep(V.action, d, t) && !outcomeDue(V.action, d) && (optEmpty(d.nextStep) || optEmpty(d.nextDue)); /* the outcome decides it */
/* the suggestion with the officer's own date when they gave one ("a follow-up in seven days", Oct 28) */
const nextOffer = (d, t) => { const s = standardNext(V.action, d, t); return s && !optEmpty(d.nextDue) ? Object.assign(s, { due: d.nextDue, own: true }) : s; };
/* the question the form is waiting on: V.nextQ.at is "offer" (the suggestion), "own" (their own step) or "left" (told it can't be saved) */
function nextQuestion(d, t) {
  if (!optEmpty(d.nextStep)) return NEXT_DUE_Q;
  const s = nextOffer(d, t), q = V.nextQ; if (q && q.at !== "offer" && (s || q.told || nextHeard())) return NEXT_OWN_Q; /* why it's needed is said until the officer has answered once */
  const lead = `${s ? s.why : "A substantive interaction"} needs a next step, which becomes a Task for you.`;
  return s ? `${lead} I suggest "${s.text}", ${s.own ? `due on ${fmtDate(s.due)} as you said` : `due in ${s.days} days, on ${fmtDate(s.due)}`}. Shall I use that, yes or no?` : `${lead} ${NEXT_OWN_Q}`;
}
const setNextQ = (at) => { V.nextQ = { at, n: G.heardN || 0, told: !!V.nextQ && (V.nextQ.told || !!nextHeard()) }; }; /* n: only words heard after the question answer it */
const nextHeard = () => V && V.nextQ && (G.heardN || 0) > V.nextQ.n ? officerLines(1)[0] || "" : "";
const UNSURE = /^(um |uh |well |honestly |sorry |i |i'm |i am )*(not|don't|do not|no)\b/; /* "I'm not sure yet" is read as a yes by turnYesNo (a short answer that isn't a no) */
const nextOfferYes = () => { const heard = V && V.nextQ && V.nextQ.at === "offer" ? nextHeard() : ""; return !!heard && !UNSURE.test(turnText(heard)) && followAnswer(heard) === "yes"; };
/* one turn of it, for the draft tool and save_form alike: null when no next step is missing, { filled, say } once the standard follow-up is on the form,
   else { ask }, { held } (the line that it can't be saved, once) or { quiet } (already told, nothing new said) */
function nextStepTurn() {
  const d = readDraft(), t = V.target; if (!nextMissing(d, t)) return null;
  const s = nextOffer(d, t), at = V.nextQ && V.nextQ.at, heard = nextHeard(), none = !!heard && (NO_STEP.test(turnText(heard)) || (at === "offer" && followAnswer(heard) === "no"));
  const text = s && (d.nextStep || s.text), use = (say, why) => { Object.assign(V.data, d, { nextStep: text, nextDue: s.due }); V.std = s; ["nextStep", "nextDue"].forEach(k => V.fromVoice.add(k)); renderOverlay(); act("step", `next step "${text}" by ${fmtDate(s.due)}: ${why}`); return { filled: true, say }; };
  if (nextOfferYes()) return use("", "the officer said yes to the suggestion");
  if (at === "own" && none && s) return use(`I'll use "${text}", due ${fmtDate(s.due)}, for now. You can change it later.`, "the officer had no step of their own, so the standard follow-up is used");
  if (at === "own" && none) { setNextQ("left"); act("step", "The officer has no next step: the form stays open, not saved"); return { held: true }; }
  if (at === "left" && (!heard || none)) return { quiet: true };
  const offer = s && !d.nextStep && (!at || (at === "offer" && !none)) ? s : null; /* the officer gave a step with no date: only the date is asked */
  if (at === "offer" && !offer) setNextQ("own");
  const ask = nextQuestion(d, t); setNextQ(offer ? "offer" : "own"); return { ask, offer };
}
const NEXT_AFTER = (nx) => nx.offer ? `If the officer says yes, call the draft tool with nextStep "${nx.offer.text}" and nextDue ${nx.offer.due}; if they give their own words or date, use those; on a no, call it again with nothing new and the app takes it from there.`
  : "After the answer, call the draft tool with nextStep and nextDue in the officer's words. Never suggest or pick a step or a date for them. If they have none, call it again with nothing new and the app takes it from there.";
/* the reply when the form can't go on: the line that it stays open, or nothing new to say */
const nextStopped = (callId, nx) => toolReply(callId, nx.held ? { ok: true, saved: false, status: `NOT saved. Say exactly: "${NEXT_HELD}" Then wait for the officer.` }
  : { ok: true, saved: false, status: "Still NOT saved: it needs a next step and its due date, and the officer was told. Don't say it again; answer their last words, or wait." });
// the officer's yes or no to the substantive question, from their last line (Grok sometimes doesn't pass it on): only a line said after the question
// was heard, the line before theirs in the transcript (Carverhill's 12:53 PM call, Nov 1: "We had a good meeting", said to "What happened?", was taken as
// a no to a question a slow line never played)
const substAsked = (line) => { const q = lastQuestionOf(line); return /\bsubstantive\b/i.test(q) && /\?$/.test(q); }; /* a transcript line whose last question is the substantive one */
function officerSubstantive() { const r = G.recent || []; let j = r.length - 1; while (j >= 0 && !r[j].startsWith("Officer: ")) { if (substAsked(r[j])) return null; j--; } /* Ara's words after the answer are fine unless she asked again */
  let i = j; while (i >= 0 && r[i].startsWith("Officer: ")) i--; if (j < 0 || i < 0 || !substAsked(r[i])) return null; /* the line before the officer's block must be the question */
  const t = r.slice(i + 1, j + 1).map(l => l.slice(9)).join(" ").trim(); /* the whole block: "Yes." then "She's keen." */
  if (/\b(not|no|wasn't|isn't)\b/i.test(t) && !/\bbut yes\b/i.test(t)) return false; return hfYes(t) || /\bsubstantive\b/i.test(t) || appYes(t) ? true : null; } /* "It was." / "Very much so" to the question */
/* said unasked since the last form, plainly ("a really substantive lunch"): taken, not asked again (Kip's round 2, O3). A question or any
   negation near it ("nothing substantive", "not particularly substantive") is left to the question: null */
function substSaid() { const t = evidenceLines().slice(-3).join(". ").split(/(?<=[.!?])\s+/).filter(x => /\bsubstantive\b/.test(x));
  return t.length && !t.some(x => /\?|\b(not|no|nothing|wasn't|isn't|non|hardly|barely|never|if|whether)\b|n't\b/.test(x)) ? true : null; }
function takeSubstantive(v) { const cur = readDraft(); cur.substantive = v; V.fromVoice.add("substantive"); V.data = prefill(V.action, cur, V.target); renderOverlay(); act("step", `substantive ${v}, from the officer's words`); }
/* Ara asks the substantive question herself, with the say-check (Carverhill, Nov 1: the app always makes Ara ask); the app says nothing */
const OUTCOME_Q = `What was the outcome: ${OUTCOMES.map(o => o.toLowerCase()).join("; ").replace(/; ([^;]*)$/, "; or $1")}?`; /* Ara asks it after the substantive question (Carverhill, Dec 12) */
function askSubstantive(lead) { V.askedSubst = true; act("step", "Ara is asked whether the interaction was substantive herself"); sayWatch(SUBST_Q, `Ask exactly: "${SUBST_Q}"`); return `${lead ? `First say: "${lead.replace(/"/g, "'")}" ` : ""}Ask exactly: "${SUBST_Q}"`; }
const OPT_OFFER = `The required details are in. Before anything else, ask exactly this: "Would you like to add more details? I can take you through them one at a time." If yes, call optional_fields with step start. If no, ask them to check the draft and tap the button.`;
// the A to E ranges are read out once per call; after that the question is short, so it can be cut in on (Oct 28: the long line was said twice and couldn't be interrupted)
const CAP_RANGES = "A is $250,000 and up, B is $100,000 to $250,000, C is $25,000 to $100,000, D is $5,000 to $25,000, and E is under $5,000.";
const RANGES_HEARD_MS = 120000; /* a list is read in full every time it is asked afresh; the short form only when the same question comes again within two minutes, after a drop or a miss (Carverhill, Oct 30) */
const rangesHeard = () => !!(G.rangesSaidAt && Date.now() - G.rangesSaidAt < RANGES_HEARD_MS); /* set by lineSaid() in heard.js, only when the ranges were heard with sound */
const entityListHeard = () => !!(G.entityListAt && Date.now() - G.entityListAt < RANGES_HEARD_MS); /* same rule for the entity list */
const capRanges = (who) => rangesHeard() ? ` A to E: which fits ${who}, or move on?` : ` ${CAP_RANGES} Which fits ${who}, or move on?`;
// ---- Voice form policy (Carverhill, Oct 28): one engine for every form. The optional fields of a form are its declared fields that are not
// required, fixed or prefilled; each is asked with the question below (a field with none gets the generic one for its type), one at a time,
// and the officer can move on or save at any question. What differs between forms is in VOICE_RULES (core.js), never in a branch here.
const OPT_Q = {
  capacity: (who, next) => `${next ? `Next, ${who}'s capacity rating, which an opportunity needs.` : `First, ${who}'s capacity rating.`}${capRanges(who)}`,
  howMet: (who) => `Next field: how you met ${who}. Fill it in, or move on?`,
  permText: (who) => `Next field: is it OK to text ${who} on their mobile? Yes, no, or move on?`,
  permSource: (who) => `Next field: how ${who} agreed to texts. Fill it in, or move on?`,
  flags: (who) => `Last field: should ${who} be marked Ally - Do Not Solicit, or Do Not Contact? Most people are neither; say neither to move on.`,
  fund: () => `Next field: the entity they're most likely to give to, for example National C3, or one of the C4s or PACs. Fill it in, or move on?`,
  campaign: () => campaignQ(readDraft()),
  potential: () => `Next field: the potential amount. Fill it in, or move on?`,
  notes: () => `Last field: any notes. Fill them in, or move on?`
};
// when an optional field applies at all (declared with the field as `when`, or here for the ones that depend on another answer)
const OPT_WHEN = { permText: (d) => !!String(d.mobile || "").trim(), permSource: (d) => !!d.permText, campaign: (d) => !!d.fund && campaignsFor(d.fund).length > 1 };
// words that name each question, for going back to it
const OPT_WORDS = { capacity: /capacity|rating|rated/, howMet: /how (we|you|i) met|met|meet/, permText: /text/, permSource: /agree|source/, flags: /flag|ally|do not|dnc|solicit/, fund: /entit|fund|c3|c4|pac/, campaign: /campaign/, potential: /amount|potential|how much|dollar/, notes: /note/ };
const optEmpty = (v) => v === null || v === undefined || String(v).trim() === "";
const optWho = () => { const d = readDraft(), c = V.target && V.target.contact; return V.action === "contact" ? (d.first || "them") : c ? c.first : "them"; };
const optLabel = (f) => f.label.replace(/ \(.*\)$/, "").toLowerCase();
function optQuestion(st, who, next) { // the field's own question, else the generic one for its type
  if (OPT_Q[st.k]) return OPT_Q[st.k](who, next); const f = st.f || {}, label = optLabel(f);
  if (f.type === "bool") return `Next field: ${label}? Yes, no, or move on?`;
  if (f.type === "select") { const o = (typeof f.opts === "function" ? f.opts(readDraft()) : f.opts || []).filter(Boolean); return `Next field: ${label}. ${o.length && o.length <= 6 ? o.join(", ") + ". Pick one" : "Fill it in"}, or move on?`; }
  return `Next field: ${label}. Fill it in, or move on?`;
}
// the optional steps of the open form: one per optional field, a declared group (ally and do-not-contact) as one step, in the form's order
// the optional question a word or two names ("how we met", "entity", or the key itself)
const optWords = (st) => OPT_WORDS[st.k] || new RegExp(optLabel(st.f || {}).split(/\W+/).filter(w => w.length > 3).join("|") || "$^");
const optNamed = (f) => { const t = String(f || "").toLowerCase(); return t ? optSteps().find(st => st.k.toLowerCase() === t || optWords(st).test(t)) : null; };
function optSteps(action = V && V.action) {
  const A = ACTIONS[action], R = voiceRule(action); if (!A) return [];
  const grouped = new Set(Object.values(R.groups || {}).flat()), pre = new Set(R.prefilled || []), out = [], seen = new Set();
  A.fields.forEach(f => {
    if (f.req || f.fixed || pre.has(f.k) || (R.defaultOn || []).includes(f.k) || f.k === R.alwaysAsk || f.k === "nextStep" || f.k === "nextDue") return;
    if (grouped.has(f.k)) { const g = Object.keys(R.groups).find(k => R.groups[k].includes(f.k)); if (!seen.has(g)) { seen.add(g); out.push({ k: g, group: R.groups[g], f }); } return; }
    out.push({ k: f.k, f, when: OPT_WHEN[f.k] || (f.when ? (d) => shownWhen(f, d) : null) }); });
  if (R.optional) { const order = R.optional; return order.map(k => out.find(st => st.k === k)).filter(Boolean); } /* the declared list, in its order */
  const first = R.askFirst; if (first) out.sort((a, b) => (a.k === first ? 0 : 1) - (b.k === first ? 0 : 1));
  return out;
}
function optNext() { // the next question still to ask: skips anything already answered or already on the form
  const d = readDraft();
  return optSteps().find(st => !V.opt.done.includes(st.k) && (!st.when || st.when(d)) && (st.group || st.f.type === "bool" ? true : optEmpty(d[st.k])));
}
// The campaign question names the entity when the officer didn't just say it (Carverhill's 6:49 PM call, Nov 1: the planned ask came with the
// opportunity's entity already set, "Which campaign: National, or North Dakota?" left him asking twice which entity that was)
function campaignQ(d) { const f = d && d.fund, q = `Which campaign: National, or ${ENTITY_STATE[f] || "the state"}?`;
  return f && V && V.fromVoice && !V.fromVoice.has("fund") ? `The entity is ${f}. ${q}` : q; }
function optSet(k, v) { const cur = readDraft(); (V.history = V.history || []).push(Object.assign({}, cur)); cur[k] = v; V.fromVoice.add(k); V.data = prefill(V.action, cur, V.target); renderOverlay(); }
function optParse(k, raw, st) { // the officer's answer in their words -> the field's value, or null if it can't be read
  const t = String(raw || "").trim(), l = t.toLowerCase().replace(/[’‘]/g, "'"), f = (st && st.f) || (ACTIONS[V.action].fields.find(x => x.k === k) || {});
  if (k === "capacity") return capFromWords(t); /* lists.js */
  if (k === "flags") { const none = /\b(neither|none|no|nope|nah|not)\b/.test(l) && !/\b(ally|do not contact|dnc)\b.*\b(yes)\b/.test(l);
    if (/\b(neither|nor|none)\b/.test(l) || (/^(no|nope|nah)\b/.test(l) && !/\bally\b|contact|solicit/.test(l))) return { ally: false, dnc: false }; // "neither Ally - Do Not Solicit nor Do Not Contact" named both but meant neither (Oct 24)
    const ally = /\bally\b|do not solicit|don't ask|do not ask/.test(l) && !/\bnot (an )?ally\b/.test(l), dnc = /do not contact|don't contact|\bdnc\b/.test(l) && !/\bnot do not contact\b/.test(l);
    if (ally || dnc) return { ally, dnc }; return none ? { ally: false, dnc: false } : null; }
  if (k === "fund") return listTake("fund", t);
  if (f.type === "bool") return NO_WORDS.test(l) ? false : YES_WORDS.test(l) && !unsure(turnText(l)) ? true : null;
  if (f.type === "money") return spokenAmount(t);
  if (f.type === "date") return normDate(t) || null;
  if (f.type === "select") { const o = (typeof f.opts === "function" ? f.opts(readDraft()) : f.opts || []).filter(Boolean); return listTake(k, t, o.length ? o : null); } /* lists.js: one matcher for every list */
  if (k === "mobile" && !/\d/.test(t)) return null; /* a number has digits: "we met at the gala" is no mobile (Kip, Dec 16) */
  return t || null; // how we met, texting source, notes, participants: their words
}
const optHeardLine = (st, v) => { const k = st.k, f = st.f || {};
  if (k === "capacity") return `Rating ${v} is on the form.`; if (k === "permText") return v ? "Texting is now permitted on the form." : "Texting stays off.";
  if (k === "flags") return v.ally || v.dnc ? `${[v.ally && "Ally - Do Not Solicit", v.dnc && "Do Not Contact"].filter(Boolean).join(" and ")} is now on the form.` : "Neither flag is set.";
  if (k === "fund") return campaignsFor(v).length === 1 ? `${v} is on the form, with the National campaign, its only campaign.` : `${v} is on the form.`;
  if (k === "campaign") return `The ${v} campaign is on the form.`;
  if (f.type === "money") return `${money(v)} is on the form.`; if (f.type === "bool") return v ? `${f.label} is on the form.` : `${f.label} stays off.`;
  return "That's on the form."; };
// the optional details: the policy's one question after the required fields ("save it, or add the optional details first?") when the form has
// two or more; a single optional field is asked straight away; none means straight to the read-back (or the Save button)
function offerMore(callId, said) {
  V.askedOptional = true; V.opt = { done: V.opt ? V.opt.done : [] }; formEvent("FORM_OPTIONAL");
  const d = readDraft(), left = optSteps().filter(st => !V.opt.done.includes(st.k) && (!st.when || st.when(d)) && (st.group || st.f.type === "bool" ? true : optEmpty(d[st.k])));
  if (!left.length) { V.opt = null; formEvent("FORM_ASKING"); optAsk(callId, said); return; }
  if (left.length === 1) { optAsk(callId, said); return; }
  const who = optWho(), A = ACTIONS[V.action];
  V.choice = "saveOrOpt"; V.opt.cur = null;
  toolReply(callId, { ok: true, choice: "saveOrOpt", ask_exactly: `${said ? said + " " : ""}That's everything the ${formName(A)} form needs for ${who}. Save it, or add the optional details first?`,
    next: `If the officer wants the details, call optional_fields with step start. If they say save, ${G.hands && !voiceRule(V.action).noVoiceSave ? "call save_form (the app reads the form back first)" : `ask them to check the draft and tap "${A.saveLabel}"`}.` });
}
function optAsk(callId, said) { // the app itself says what it heard and the next question, word for word (Oct 24: Ara read its guidance aloud); or wrap up
  const A = ACTIONS[V.action];
  if (V.opt && V.opt.only && (V.opt.done.includes(V.opt.only) || !optEmpty(readDraft()[V.opt.only]))) { V.opt.only = null; offerMore(callId, said); return; } // just the one field that the next step needs, then the rest
  const st = V.opt ? optNext() : null;
  if (st) { V.opt.cur = st.k; toolReply(callId, { ok: true, field: st.k, ask_exactly: `${said ? said + " " : ""}${optQuestion(st, optWho(), V.opt.only === st.k)}`, next: "After the officer answers, call optional_fields with step answer and their words as value (or step skip, back or stop)." }); return; }
  V.opt = null; V.choice = null; formEvent("FORM_ASKING");
  if (G.hands && !voiceRule(V.action).noVoiceSave) { hfSave(callId, { confirmed: false }, said); return; } // the app reads the finished draft back itself
  toolReply(callId, { ok: true, done: true, button: A.saveLabel, status: `${said ? `Start with "${said}" ` : ""}${V.askedOptional ? "That was the last optional field. " : ""}In one short sentence say the details are in, then ask them to check the draft and tap "${A.saveLabel}".` });
}
// "What are the optional details?" (Tiffany, Nov 29: Ara said "That's something the optional details flow can show you" and went straight to the first
// question): Ara names the ones still to go, then asks whether to go through them. Once per form.
const OPT_NAMES = { capacity: "a capacity rating", howMet: "how you met", permText: "whether texting is permitted", permSource: "where that permission came from", flags: "the Ally or Do Not Contact flags",
  fund: "the entity they're most likely to give to", campaign: "its campaign", potential: "the potential amount", notes: "notes", askType: "the ask type", installments: "the number of payments", frequency: "how often they pay", firstAmount: "the first payment" };
/* asked again ("What were they again?"), the app lists them again: Ara's own list named a field the form hasn't ("any interest", Kip's round 2) */
function optListAsked() { const t = officerLines(1)[0] || ""; return !!V && V.optListed !== (G.heardN || 0) && !hfYes(t) && /\?|\b(what|which|tell me|explain|remind me|again|repeat|list)\b/.test(t) && /\b(optional|details|fields|those|them|they|options)\b/.test(t); }
function optList(callId) {
  V.optListed = G.heardN || 0; const d = readDraft(), done = V.opt ? V.opt.done : [];
  const names = optSteps().filter(st => !done.includes(st.k) && (!st.when || st.when(d)) && (st.group || st.f.type === "bool" || optEmpty(d[st.k]))).map(st => OPT_NAMES[st.k] || optLabel(st.f));
  const list = names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names.at(-1) : names[0] || "";
  if (!list) { optAsk(callId); return; }
  const q = `The optional details are ${list}. Do you want to go through them, yes or no?`;
  V.choice = "saveOrOpt"; act("step", "The officer asked what the optional details are: Ara names them and asks whether to go through them"); sayWatch(q, `Say exactly: "${q}"`);
  toolReply(callId, { ok: true, listed: true, status: `Say exactly: "${q}" If they say yes, call optional_fields with step start. If they say no, ${G.hands && !voiceRule(V.action).noVoiceSave ? "call save_form (the app reads the form back first)" : `ask them to check the draft and tap "${ACTIONS[V.action].saveLabel}"`}.` });
}
// "Save it, or add the optional details first?" is read from the officer's own words, not Ara's (Kip round 2, O5: "move on" started the details):
// "move on", "skip", "just save" save; a bare "no" is unclear, so Ara asks once "Save now?" (plan v1.2 item 11, Kip's change)
const SAVE_NOW_Q = "Save now?", OPT_SAVE_WORDS = /^(ok(ay)? )?(move on|skip( (it|them|those|the details))?|(just )?save( it| now| that)?|not now|no thanks|that's fine|that's enough|leave (it|them))( (please|thanks|thank you))?$/;
function saveOrOptAnswer(callId) {
  const t = turnText(officerLines(1)[0] || ""), A = ACTIONS[V.action];
  const toSave = () => { V.choice = null; if (G.hands && !voiceRule(V.action).noVoiceSave) hfSave(callId, { confirmed: false }); else toolReply(callId, { ok: true, status: `They want to save it now. Ask them to check the draft and tap "${A.saveLabel}".` }); };
  if (OPT_SAVE_WORDS.test(t.replace(/^(no|nope|nah) /, ""))) { /* "No, just save it" too */ act("step", `"${t}" to the save-or-details question: save, not the optional details`); toSave(); return true; }
  if (/^(no|nope|nah)$/.test(t) && !V.saveNowAsked) { V.saveNowAsked = true; act("step", "A bare no to the save-or-details question: Ara asks once whether to save now"); sayWatch(SAVE_NOW_Q, `Ask exactly: "${SAVE_NOW_Q}"`);
    toolReply(callId, { ok: false, error: `The officer's "no" doesn't say which. Ask exactly: "${SAVE_NOW_Q}" On yes call save_form; on no call optional_fields with step start.` }); return true; }
  return false; }
/* v1.6.8 (Kay, Jacqueline Dec 18, mxtfst04): "No, I meant B as in boy." at the save-or-details question started the details and E was saved. Behind
   window.__fixSaid (off): a correction (CORRECT_RE, turns.js) whose value one filled field of the open form takes (its own matcher) puts that value on the form,
   and the open question is asked again; the same value changes nothing; a value two filled fields take changes nothing unless the officer names the field.
   Read at the save-or-details question, and during an optional question when Ara's value doesn't answer it */
const FIX_SAID = () => window.__fixSaid === "on",
  FIX_VALUE = /\b(i meant|i mean|it should be|should be|it's|it is|make (it|that)|(change|set) (it|that|the [a-z ]{3,24}?) to)\b[\s,:]*(?<val>[^\s].*)$/;
const FIX_CAP = (t) => /^(an? )?([a-e]|bee|be|see|sea|cee|dee|ee)$/.test(t) || (/\d/.test(t) && /\$|\d ?k\b|thousand|million/.test(t)) ? capFromWords(t.replace(/^an? /, "")) : null; /* "a gala" and a phone number are no rating */
function fixSaid(callId, step, data) {
  if (!FIX_SAID() || !(V.choice === "saveOrOpt" || (step === "answer" && V.opt && V.opt.cur)) || V.fixedN === (G.heardN || 0)) return false; /* each officer line once */
  const line = officerLines(1)[0] || "", m = CORRECT_RE.test(turnText(line)) && line.match(FIX_VALUE); if (!m) return false;
  const cur = V.choice !== "saveOrOpt" && optSteps().find(st => st.k === V.opt.cur), textQ = cur && cur.f && (!cur.f.type || ["area", "text"].includes(cur.f.type));
  if (cur && !textQ && optParse(cur.k, data.value, cur) !== null) return false; /* an answer to the open question stays one */
  const rest = spellPrep(m.groups.val.replace(/[,.!?;:]+/g, " ").replace(/\s+/g, " ").trim()).replace(/^(rating|capacity) /, ""), d = readDraft(), said = new Set(turnText(line).split(" "));
  const fields = ACTIONS[V.action].fields.filter(f => !f.fixed), nameIt = (f) => fieldWords(f).some(w => said.has(w));
  const fits = fields.filter(f => (f.k === "capacity" || f.k === "fund" || ["select", "money", "date"].includes(f.type)) && !optEmpty(d[f.k]))
    .map(f => ({ k: f.k, f })).map(st => Object.assign(st, { v: st.k === "capacity" ? FIX_CAP(rest) : optParse(st.k, rest, st) })).filter(x => !optEmpty(x.v));
  const named = fits.filter(x => nameIt(x.f)), otherNamed = fields.some(f => nameIt(f) && !named.some(x => x.k === f.k));
  const pick = named.length === 1 ? named[0] : !otherNamed && fits.length === 1 ? fits[0] : null;
  V.fixedN = G.heardN || 0;
  if (!pick) { if (fits.length < 2) return false; /* nothing to correct here: the old rules read it */
    act("step", `"${line}" could correct ${fits.map(x => x.k).join(" or ")}: no field changed, the open question asked again`); }
  else { const same = String(d[pick.k]) === String(pick.v); if (!same) optSet(pick.k, pick.v);
    const now = readDraft()[pick.k]; pick.v = now; /* prefill may set it back (a one-payment pledge's installments) */
    act("step", same ? `"${line}": ${pick.k} is already ${now} on the form; nothing changed, the open question asked again` : `"${line}" corrects ${pick.k}: ${JSON.stringify(now)} on the form; the open question asked again`); }
  const heard = !pick ? "" : pick.f.num ? "That's on the form." : optHeardLine(pick, pick.v);
  if (cur) toolReply(callId, { ok: true, field: cur.k, ask_exactly: `${heard ? heard + " " : ""}${optQuestion(cur, optWho())}`, next: "After the officer answers, call optional_fields with step answer." });
  else offerMore(callId, heard);
  return true; }
const OPT_MOVE_ON = "no|nope|nah|next|skip|pass|move on|moving on|nothing|none|no notes|leave it|not now|don't know|do not know|dunno|not sure|no idea|nothing to add|leave that|that's it|that is it|i'm not sure|not that i know",
  MOVE_ON_LEAD = new RegExp(`^(${OPT_MOVE_ON})\\b`, "i"), MOVE_ON_ALL = new RegExp(`^(${OPT_MOVE_ON})\\b([\\s,.!]+(${OPT_MOVE_ON}|thanks|thank you|that one|question|for now|please)\\b)*[\\s,.!]*$`, "i"); /* a text answer: move-on words only */
function optStep(callId, data) {
  if (!V || !optSteps().length) { toolReply(callId, { ok: false, error: "No form with optional details is open. Open the form the officer asked for first, or ask what they'd like to do." }); return; }
  const step = data.step || "answer";
  const norm = (x) => String(x || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  if (fixSaid(callId, step, data)) return;
  if (step === "start" && V.choice === "saveOrOpt" && saveOrOptAnswer(callId)) return;
  // the answer-taker's rules (Oct 31, the 2:50 PM call: a repeated "B" was saved as how we met). 1: a question that hasn't played yet has no answer.
  if ((step === "answer" || step === "skip") && ((G.forced && !G.forced.started) || G.pendingForce)) {
    act("step", `optional fields: "${data.value || step}" came before the app's question had played; not taken`); toolReply(callId, { ok: true, waiting: "The app is asking its question now. Wait for the officer's answer." }, false); return; }
  // 2: the same answer again within half a minute is a repeat (the officer not sure it was heard, or the voice model re-sending it), never the next answer:
  // the app confirms it once with the question still open; a second repeat gets the confirmation only
  const la = V.lastAns, nv = norm(data.value);
  if (step === "answer" && la && nv && !/^(yes|yeah|yep|no|nope|nah|sure|ok|okay|skip|next|none|neither|move on)( (thanks|thank you|please))?$/.test(nv) && (nv === la.val || (la.val.length > 3 && nv.includes(la.val))) && Date.now() - la.at < 30000) {
    la.reps = (la.reps || 0) + 1; la.at = Date.now(); const pos = la.reps === 1 && typeof formPosition === "function" ? formPosition() : null;
    act("step", `optional fields: "${data.value}" repeats the answer to ${la.k}; confirmed${pos ? " and the open question asked again" : ""}`);
    /* Ara says it, not the app (Carverhill, 4:17 PM: "have Ara ask not the app ... maybe it becomes the test of your middle path"); sayCheck nudges her once if her reply misses the question */
    const q = pos && pos.ask ? lastQuestionOf(pos.ask) : "";
    toolReply(callId, { ok: true, repeat: la.k, status: `The officer repeated an answer that is already on the form. In one short sentence tell them: "${la.line}"${q ? ` Then ask exactly: "${q}"` : " Don't ask that question again, and don't ask anything else."}` });
    if (q) sayWatch(q, `The officer repeated an answer that is already on the form ("${la.line}"). Ask exactly: "${q}"`); return; }
  V.choice = null;
  if ((!V.opt || !V.opt.cur) && step === "answer" && data.value) { V.opt = { done: V.opt ? V.opt.done : [] }; formEvent("FORM_OPTIONAL"); const named = data.field && optNamed(data.field), st = named && optParse(named.k, data.value, named) !== null ? named : optNext(); /* "Add a note. She wants ..." came as an answer for "notes" before any question (Kip, Dec 16 7:48 PM): the field Ara names */
    if (st && optParse(st.k, data.value, st) !== null) { V.opt.cur = st.k; act("step", "optional fields: the officer's answer came before the questions; taken for " + st.k); } else { optAsk(callId); return; } }
  if (step === "start" && optListAsked()) { optList(callId); return; }
  /* "Add how we met. We met at the Idaho donor breakfast." (Kip, Dec 16 6:49 and 7:19 PM): start at the field their first sentence names, and take the rest as its answer */
  const heard = step === "start" && G.lastHeard && Date.now() - G.lastHeard.at < 10000 ? String(G.lastHeard.text || "") : "", lead = heard.match(/^[^.!?]*[.!?]?/)[0], rest = heard.slice(lead.length).trim();
  const first = lead && turnText(lead).split(" ").length <= 6 ? optNamed(turnText(lead)) : null;
  if (step === "start" || !V.opt) { V.opt = { done: V.opt ? V.opt.done : [] }; formEvent("FORM_OPTIONAL");
    if (first) { V.opt.cur = first.k; act("step", "optional fields: starting at the field the officer named, " + first.k);
      if (rest && optParse(first.k, rest, first) !== null) data = { step: "answer", value: rest };
      else { toolReply(callId, { ok: true, field: first.k, ask_exactly: optQuestion(first, optWho()), next: "After the officer answers, call optional_fields with step answer." }); return; } }
    else if (step === "start" || !V.opt.cur) { optAsk(callId); return; } } // start: all the questions, not just the one
  if (step === "stop") { V.opt.done = optSteps().map(s => s.k); optAsk(callId, "No more questions, then."); return; }
  if (step === "back") { // "let's go back and set the entity": that question again, or its answer if they gave one
    const steps = optSteps(), want = optNamed(data.field || data.value) || (V.opt.cur && steps[Math.max(0, steps.findIndex(st => st.k === V.opt.cur) - 1)]);
    if (!want) { toolReply(callId, { ok: false, error: "Which question? Ask the officer, then call again with field.", fields: steps.map(st => st.k) }); return; }
    V.opt.done = V.opt.done.filter(k => k !== want.k && !(want.k === "fund" && k === "campaign")); V.opt.cur = want.k; act("step", "optional fields: back to " + want.k);
    if (data.value && !optWords(want).test(String(data.value).toLowerCase().trim()) || (data.value && want.k === "fund" && matchEntity(data.value).hits.length)) { data = { step: "answer", value: data.value }; }
    else { toolReply(callId, { ok: true, field: want.k, ask_exactly: `Sure, back to that. ${optQuestion(want, optWho())}`, next: "After the officer answers, call optional_fields with step answer." }); return; }
  }
  let k = V.opt.cur; if (!k) { optAsk(callId); return; }
  let st = optSteps().find(s => s.k === k) || { k, f: {} };
  // the field Ara named, when it is still to be answered, the answer fits it and not the open question (plan v1.1 item 6; Kip, Dec 16: "how we met" went into the mobile)
  if (step === "answer" && data.field && String(data.field) !== k) { const named = optNamed(data.field);
    if (named && !V.opt.done.includes(named.k) && optParse(named.k, data.value, named) !== null && optParse(k, data.value, st) === null) { act("step", `optional fields: the answer is for ${named.k} (the field Ara named), not ${k}`); V.opt.cur = k = named.k; st = named; } }
  // an answer that fits an earlier question better ("it's one of the New Hampshire entities" while the amount was asked, Oct 24): take it for that one
  if (k !== "fund" && V.opt.done.includes("fund") && optSteps().some(s => s.k === "fund") && optEmpty(readDraft().fund) && optParse(k, data.value, st) === null && matchEntity(data.value || "").hits.length) {
    act("step", "optional fields: answer taken for the entity"); V.opt.done = V.opt.done.filter(x => x !== "fund" && x !== "campaign"); V.opt.cur = k = "fund"; st = optSteps().find(s => s.k === "fund"); }
  const boolQ = st.group || (st.f && st.f.type === "bool"), textQ = st.f && (!st.f.type || ["area", "text"].includes(st.f.type));
  /* a text answer is moved on only when move-on words are the whole answer ("No, that's it" still is): "No reply since the summer" is a note (Kip None T5, Dec 17) */
  if (step !== "skip" && !boolQ && (textQ ? MOVE_ON_ALL : MOVE_ON_LEAD).test(String(data.value || "").trim())) { act("step", `optional field ${k}: "${data.value}" taken as move on`); data = { step: "skip" }; }
  if (UNSURE_KEEP() && textQ && bareUnsure(data.value)) { act("step", `optional field ${k}: "${data.value}" isn't an answer: moved on`); data = { step: "skip" }; }
  if (data.step === "skip") { V.opt.done.push(k); act("step", "optional field skipped: " + k); optAsk(callId, "No problem."); return; }
  const v = optParse(k, data.value, st);
  if (v === null) {
    const hits = k === "fund" ? listMatch("fund", data.value).hits : [];
    if (hits.length > 1) { act("step", `optional field fund: "${data.value}" fits ${hits.length} entities; asking which`); /* "C4" is five of them: the app asks which, the question stays open (Oct 31, 3:02 PM call) */
      const asked = Date.now() - (G.lastBotAt || 0) < 30000 && listMatch("fund", G.lastBot || "").hits.length >= 3 && Date.now() - (G.formReaskAt || 0) > 8000; /* after the quiet re-ask the list is the re-ask itself */
      if (asked) { act("step", "Ara already asked which entity herself: the app waits for the answer"); toolReply(callId, { ok: true, field: k, status: "You already asked which one. Say nothing; wait for the officer's answer." }, false); return; } /* asked once (Kip round 3, O2: the C4 list twice, "Taking the C4." between) */
      const q = `Which one: ${hits.join(", or ")}?`; toolReply(callId, { ok: true, field: k, status: `That fits ${hits.length} entities. Ask exactly: "${q}"` }); sayWatch(q, `"${data.value}" fits ${hits.length} entities. Ask exactly: "${q}"`); return; } /* Ara asks, the app checks (Carverhill, 4:17 PM) */
    toolReply(callId, { ok: false, field: k, error: `The app couldn't read "${data.value || ""}" as an answer to this question.`, say: k === "fund" ? `Say you didn't catch which entity. Give the short version: ${ENTITY_LIST_SPOKEN()} Ask which.` : `Say in a few words that you didn't catch that, then ask again: "${optQuestion(st, optWho())}"` });
    return; }
  if (st.group) st.group.forEach(gk => optSet(gk, v[gk])); else optSet(k, v);
  V.opt.done.push(k); V.lastAns = { k, val: norm(data.value), at: Date.now(), line: optHeardLine(st, v) }; act("step", "optional field " + k + ": " + JSON.stringify(v));
  optAsk(callId, optHeardLine(st, v));
}
// a few words of human reaction to what was just saved (good news, a setback), at the start of the save line
function moodLine(action, d) {
  if (action === "pledge") return "Congrats!";
  if (action === "payment" || action === "gift") return "Woohoo, money in the door!";
  if (action === "ask") return d.response === "Accepted" ? "Yes! That's fantastic news." : d.response === "Countered" ? "A counter is still a yes in the making." : d.response === "Declined" ? "Ah, that's a shame." : "";
  if (action === "interaction" && d.substantive && !NO_NEXT_STEP.includes(d.outcome)) return "Sounds like a good meeting!";
  return "";
}
// After a save the app says the line itself, word for word: the save, the undo reminder (once per conversation), any note, then the next
// step in the process (Carverhill, Oct 28: never an open "what do you want to do?", and Ara's own wording dropped things)
function grokSaved(action, r, d = {}) {
  if (!G.live) return;
  const c = r && r.contact, who = c ? nameOf(c) : "";
  const o = r && r.opp, closed = o && o.stage === "Closed" ? ` The opportunity is now Closed ${o.closed}.` : "";
  const line = `${ACTIONS[action].saved}${who ? " for " + who : ""}${closed ? " (Closed " + o.closed + ")" : ""}`;
  (G.saves = G.saves || []).push(line); G.savedAt = Date.now(); G.savedLine = line; recent("App", "Saved: " + line); // a reconnect after this must not save it again
  const next = nextStepLine(c, !!closed), undo = G.hfTry && !G.undoSaid;
  G.lastSaved = { who: who || "the same record", contactId: c ? c.id : null, next: `say exactly: "${next}"`, nextLine: next, at: Date.now(), action, n: G.heardN || 0 }; // a drop with no form open comes back to this person (Carverhill, Oct 25)
  const spoken = [moodLine(action, d), savedShort(action, who, d) + closed, undo ? "Say undo if that's wrong." : "", r && r.note ? r.note : "", next].filter(Boolean).join(" ");
  G.justNow = { at: Date.now(), text: `the app saved and closed the ${ACTIONS[action].title} form (${line}) and is saying so itself, ending with: "${next}" A yes from the officer means that next step: open it with its tool. Never call save_form for it; the form is gone.` };
  syncState("form saved"); /* at the instant of the save, not after the line plays (Carverhill, Oct 29: Ara called save_form 16 s after a save by words, and the app said the save line twice) */
  if (G.hfTry) { /* the undo reminder once per conversation (every save repeating it got tiresome, Oct 24): the flag is set in heard.js once the line was heard with sound */
    G.hfTry.force = spoken; G.hfTry.say = `The app saved it: ${ACTIONS[action].saved.toLowerCase()}${who ? " for " + who : ""}.${closed} Say in a few words that it's saved (for example "${savedShort(action, who, d)}")${r && r.note ? `, then state (don't ask) "${r.note}"` : ""}, then carry on.`; return; }
  G.saveAck = { at: Date.now(), action, who, next: `say exactly: "${next}"` };
  act("step", "The app says the save and the next step itself"); forceSay(spoken, undefined, undefined, 0, true);
}
// a late yes after the save with no question on record: Ara says it was already saved and asks the next step herself (checked, retried), or the app does
function lateYesNote() {
  const next = G.lastSaved.nextLine, q = lastQuestionOf(next);
  if (RECONNECT_BY() === "ara") { const guide = `That form was already saved (${G.savedLine}) and closed; nothing to save. Say in a few words that it was already saved, then ask this question word for word: "${q}". Never ask what's next or what they'd like to do; nothing else.`;
    contextWatch("late-yes", { who: "", q, line: `That was already saved. ${next}`, guide }); return guide; }
  act("step", "The app says it was already saved and the next step itself"); forceSay(`That was already saved. ${next}`, undefined, undefined, 0, true);
  return `That form was already saved (${G.savedLine}) and closed; the app is saying so itself now, with the next step. Say nothing; wait for the officer.`;
}
// "Planned ask saved for Jen." (the item's name once, not "Saved: Planned ask saved")
// a tapped save Ara talked past (Oct 24: the officer said "uh, yes" right after tapping, and Ara answered "go ahead and tap it"):
// if her first reply after the save doesn't mention it, tell her again, once
function saveAckCheck(text) {
  const a = G.saveAck; if (!a || Date.now() - a.at < 300) return; if (text === G.lastForcedText) return; /* the app's own scripted line, not Ara's reply */ G.saveAck = null;
  const own = sameWords(ACTIONS[a.action].saved.split(".")[0]).split(" ").pop(); /* the form's own saved words ("Task added", "Opportunity created"): Kip Dec 19 72f1fc4c-mxunazjj, her "Task added for Daniel Reyes" counted as missing the save */
  if ((/\b(sav\w*|see|saw|got it|done|recorded|logged|on record|updated|changed|nice|great|congrat\w*|well done)\b/i.test(text) || sameWords(text).split(" ").includes(own)) && !/\b(tap|press)\b.*\bsave\b/i.test(text)) return;
  act("step", "Ara missed the tapped save: told her again"); vlog("Ara missed the tapped save: told her again");
  guide(`Correction: the officer already tapped ${ACTIONS[a.action].saveLabel} and it IS saved (${ACTIONS[a.action].saved.toLowerCase()}${a.who ? " for " + a.who : ""}). Don't ask them to tap it. Say in a few words that you see it's saved, then ${a.next}`);
}
const savedShort = (action, who, d = {}) => {
  const first = who ? who.split(" ")[0] : "";
  if (action === "cultivate" && first) return d.decision === "Defer" ? `${first}'s move to Cultivation is deferred${d.reconsiderOn ? " until " + fmtDate(d.reconsiderOn) : ""}.` : `${first} is now in Cultivation.`; /* Carverhill, Oct 28: "Decision recorded for Y" said nothing */
  return `${ACTIONS[action].saved}${who ? " for " + first : ""}.`; };
// the next step in the process for a contact, word for word: said after every save and whenever the officer asks what's next
const NEXT_Q = " Do you want to do that now, yes or no?", NEXT_NO_Q = "What would you like to do?"; /* yes opens the step; a bare no gets NEXT_NO_Q from the app; "no, <step>" goes to that step (Carverhill, Oct 28) */
// the officer's bare no to the next-step question: the app asks what they'd like to do, in its own scripted words
function nextStepNo(text) {
  const t = String(text || "").toLowerCase().replace(/[^a-z' ]/g, " ").replace(/\s+/g, " ").trim().replace(/^((no|nope) )?(thanks|thank you)$/, "no");
  if (!/^(no|nope|not now|not right now|no not now|not yet|no not yet)$/.test(t)) return false;
  const last = ((G.recent || []).filter(l => !l.startsWith("Officer: ")).slice(-1)[0] || "").trim(); if (!last.endsWith(NEXT_Q.trim())) return false;
  if (G.noAt && Date.now() - G.noAt < 3000) return true; G.noAt = Date.now(); /* the transcript lands two or three times */
  if (G.lastSaved) G.lastSaved.declined = true; /* Carverhill's 11:00 AM call (Nov 1): after his no, two drops re-offered the step; where we were now ends with the open question */
  act("step", "a no to the next step: the app asks what they'd like to do"); stopPlayback(); cutForAppLine();
  forceSay(NEXT_NO_Q); return true;
}
// Ara's own yes-or-no question that the officer's words answer, with what each answer means (Carverhill, Oct 31: Ara, not the app, follows the
// answer, so the guidance names the question and both branches; Patient Pat's 20-machine run: "The officer just said: Yes. Answer that now"
// gave no hint what the yes was for, and 31% of the "are you there?"s came after such a reply)
function yesNoPending(given) { /* given: a line to judge; else the question the officer talked over (heard.js talkedOver), else the last line said */
  let line = given || "";
  if (!line) { const r = G.recent || []; let i = r.length - 1; while (i >= 0 && r[i].startsWith("Officer: ")) i--; line = i < 0 ? "" : r[i].replace(/^[^:]+: /, "");
    const o = typeof openQ === "function" && openQ(); if (o && !/\?\s*$/.test(line.trim())) line = o.line; /* a newer question wins; a line without one (Ara's "Saving Kyle now.") doesn't */ }
  line = String(line).trim(); if (!line) return null; const q = lastQuestionOf(line); if (!/\?$/.test(q)) return null;
  if (/do that now(, yes or no)?\?$/i.test(q)) { /* the step offer after a save; an "already saved" re-ask doesn't name the step, the saved line does */
    const offer = /next step|next on your list/i.test(line) ? line : (G.lastSaved && G.lastSaved.nextLine) || line, step = offer.replace(/\s*Do you want to do that now(, yes or no)?\?\s*$/i, "").replace(/^That was already saved\.\s*/i, "").trim();
    return { kind: "step", q, step, yes: `That is a yes to this step: "${step}". Open that step now by calling its tool (never save_form), with no question first; the app asks the first question.`, no: `That is a no to that step: don't open it. If they named something else, do that; otherwise ask what they'd like to do.` }; }
  if (q === LIST_Q) { const say = listNextLine(); return say ? { kind: "list", q, say, yes: `That is a yes. Say exactly: "${say}"`, no: "That is a no: don't read the list. Ask what they'd like to do." } : null; }
  if (NEXT_ASKED_RE.test(q)) return { kind: "next", q,
    yes: `That is a yes to setting the next step now. Ask exactly "${NEXT_OWN_Q}" and nothing else.`, no: `That is a no, but the form can't be saved without a next step. Call the draft tool again (the fields already in stay), and the app takes it from there.` };
  if (/hang up|end the call now/i.test(q)) return null; /* the app's own hang-up questions: idleAnswer and endAnswer take them */
  if (/yes or no\?$/i.test(q)) return { kind: "other", q, yes: "Act on that yes.", no: "Act on that no." };
  return null;
}
// the guidance for a reply to the officer's yes or no, and the watch that checks the reply follows it (one firmer nudge, never an app re-ask)
function answerGuide(heard) {
  const p = yesNoPending(), a = p ? (p.kind === "step" ? stepAnswer(heard) : followAnswer(heard)) : null; if (!p || !a) return "";
  const g = `The officer just said "${String(heard).trim()}", answering your question "${p.q}". ${a === "yes" ? p.yes : p.no}`;
  if (p.kind === "list") { act("step", `The officer said ${a} to hearing what's next on the list`); if (a === "yes") sayWatch(p.say, g); guide(g); return g; } /* Ara doesn't know the list: the app hands it to her */
  if (p.kind !== "other") checkStart("ynWatch", { what: p.kind, ans: a, step: p.step || "", guide: g, heardN: G.heardN || 0 });
  return g; }
// the officer answered: arm the check for Ara's own reply (the voice service answers on its own; the app only steps in when that reply misses)
function yesNoHeard(text) { checkEnd("", "ynWatch"); if (V || (G.lastSaved && Date.now() - G.lastSaved.at < 10 * 60e3) || (G.nextCtx && Date.now() - G.nextCtx.at < 10 * 60e3)) answerGuide(text); }
function ynCheck(r) {
  const w = checkNow("ynWatch"); if (!w || !G.live) return;
  if ((G.heardN || 0) > w.heardN) { checkEnd("", "ynWatch"); return; } /* the officer has spoken again (a stale check the machine ends by itself, CHECK_RULES maxMs) */
  if (r.status === "cancelled" || dropping()) return;
  if (G.respForcedSeq === G.respSeq) { checkEnd("the app's own line", "ynWatch"); return; } /* the app's own line (another check can't be waiting: one at a time) */
  const bot = String(G.bot || "").trim(); if (!bot && !G.respTool) return;
  let why = ""; const asksNext = /next step/i.test(bot) && /\?\s*$/.test(bot);
  if (w.what === "step" && w.ans === "yes" && !G.respTool) why = "didn't open the step";
  else if (w.what === "next" && w.ans === "yes" && !G.respTool && !(asksNext && !OPEN_Q.test(bot))) why = "didn't ask what the next step is";
  else if (w.what === "next" && w.ans === "no" && !G.respTool && !asksNext && V) why = "didn't call the draft tool again"; /* Nov 1 next-step-no run: "No problem." with no tool call left the report unsaved 3 times in 5; with the form already closed there is no tool to call */
  else if (w.what === "step" && w.ans === "no" && /do that now/i.test(bot)) why = "offered the same step again";
  if (!why) { if (w.tries > 1) act("step", `Ara followed the officer's ${w.ans} after one nudge`); checkEnd("", "ynWatch"); return; }
  if (w.tries >= CHECK_RULES.ynWatch.asks) { act("step", `Ara's reply still ${why} after one nudge ("${bot.slice(0, 80)}"): waiting for the officer`); guardFired("Ara didn't follow a yes-or-no answer after a nudge", `"${bot.slice(0, 80)}"`); checkEnd("", "ynWatch"); return; }
  w.tries++; smSend("CHECK_NUDGED"); act("step", `Ara's reply ${why} after the officer's ${w.ans} ("${bot.slice(0, 80)}"): nudged once`); guardFired("Ara didn't follow a yes-or-no answer", `${why}: "${bot.slice(0, 80)}"`);
  const g = `${w.guide} Your last reply ("${bot.slice(0, 100)}") ${why}. Do it now.`; setTimeout(() => { if (G.live && checkNow("ynWatch") === w) nudgeAra(g, why); }, 0);
}
/* Nov 1 diag run (next-step-no, 4 of 4 misses): after a reply the voice service started itself from the officer's words, a bare reply request got no
   reply at all, while the same request after a tool result answers in under a second. The experiment (Carverhill, option 2): the nudge goes as a
   conversation item first, so there is something new in the conversation, then the reply request with the guidance as before. */
function nudgeAra(g, why) {
  appNote(`(The app noticed this; the officer didn't speak) Your last reply ${why}. Do it now, without repeating this.`);
  askReply(g); }
// guidance with a check (Oct 31, the test of the middle path): the app tells Ara what to ask; if her reply doesn't ask it, one nudge, then the app waits
// for the officer (formReask's 13 s backstop still stands). Cleared when the officer speaks again, or by the machine after its time limit (CHECK_RULES).
/* window.__nudgeAsk = "on" (off by default; Kip's v1.6.7 distraction A/B, Dec 19: d_on4 9432a272-mxu1tm7z, d_on6 4406c2e3-mxu20ded, d_on7, d_off3): the nudge
   asks only the question, never quoting her last reply; and a single question also counts as asked when her reply ends in a question in her own words
   that names the same person and shares most of its content words */
const NUDGE_ASK = () => window.__nudgeAsk === "on", NUDGE_STOP = /^(what|which|would|could|should|there|their|that|this|them|they|with|want|like|your|have|just|then|first|next)$/;
const contentWords = (s) => sameWords(s).split(" ").filter(x => x.length > 3 && !NUDGE_STOP.test(x));
function askedInOwnWords(bot, q) {
  const b = new Set(contentWords(lastQuestionOf(bot))), k = contentWords(q), names = (String(q).match(/(?<=[a-z0-9,'’] )[A-Z][a-z]{2,}\b/g) || []).map(n => n.toLowerCase()); /* mid-sentence capitals: the person's name */
  const shared = k.filter(x => b.has(x)).length;
  const said = new Set(sameWords(lastQuestionOf(bot)).split(" "));
  return names.every(n => said.has(n)) && shared >= 2 && shared / Math.min(k.length, b.size || 1) >= 0.5; }
function sayWatch(q, guideText) { checkStart("sayWatch", { q, guide: guideText, heardN: G.heardN || 0, seq: G.respSeq || 0 }); }
function sayCheck(r) {
  const w = checkNow("sayWatch"); if (!w || !G.live) return;
  if ((G.heardN || 0) > w.heardN) { checkEnd("", "sayWatch"); return; }
  if (!replyCounts(r)) return; const bot = G.bot.trim();
  /* a reply that started before Ara was handed the question, or that carried a tool call, can't hold it: her question comes in the reply after
     the tool's answer (Grant, Dec 3: "Capturing his excitement." with the draft call was nudged, the question came 2 s later and the
     unanswered nudge brought "Ara's taking a moment" and a second ask) */
  const asksQ = /\?\s*$/.test(w.q), single = asksQ && lastQuestionOf(w.q) === w.q.trim(); /* a single question is judged on the reply's last sentence; a line handed to Ara (the middle path: a statement, or sentences ending in a question) on the whole reply, as a scripted line said in her own words is (saidLine) */
  if (single ? (wordOverlap(sameWords(lastQuestionOf(bot)), sameWords(w.q)) >= 0.6 || (NUDGE_ASK() && askedInOwnWords(bot, w.q))) && /\?\s*$/.test(bot) : saidLine(sameWords(bot), sameWords(w.q), w.q) && (!asksQ || /\?\s*$/.test(bot))) { act("step", `Ara asked the question herself${w.tries > 1 ? " after one nudge" : ""}: "${w.q}"`); if (w.tries > 1) dropAsk("Ara asked the question before the nudge's reply came: that request is dropped (no second ask)"); checkEnd("", "sayWatch"); return; }
  if ((G.respSeq || 0) <= w.seq || G.respTool) return;
  if (w.tries >= CHECK_RULES.sayWatch.asks) { act("step", `Ara's reply still didn't ask "${w.q}" after one nudge ("${bot.slice(0, 80)}"): waiting for the officer`); guardFired("Ara didn't ask the question after a nudge", `"${bot.slice(0, 80)}"`); checkEnd("", "sayWatch"); return; }
  w.tries++; smSend("CHECK_NUDGED"); G.retriedAt = Date.now(); G.heardSinceRetry = false; /* if Ara asks before the nudge's reply starts, that reply is cut as a doubled answer */ act("step", `Ara's reply didn't ask "${w.q}" ("${bot.slice(0, 80)}"): nudged once`); guardFired("Ara didn't ask the question she was given", `"${bot.slice(0, 80)}"`);
  const g = NUDGE_ASK() ? `Don't repeat, summarise or answer your last reply again. Ask only this, word for word, and nothing else: "${asksQ ? lastQuestionOf(w.q) : w.q}"` /* her reply quoted back made her answer it again (Kip, v1.6.7 A/B: d_on6 32 s repeat) */
    : `${w.guide} Your last reply ("${bot.slice(0, 100)}") didn't ask it. Ask it now.`; setTimeout(() => { if (G.live && checkNow("sayWatch") === w) askWithNote(g, asksQ ? lastQuestionOf(w.q) : w.q); }, 0);
}
// the officer asks what's next with no form open (Carverhill's 4:29 PM call, Nov 13: "What can we do next?" got Ara's menu of things she can do): the app hands Ara the next step for the contact in context
const NEXT_ASK_BY_OFFICER = /^(so |and )?(what('s| is)( the)? next( step)?|what (can|do|should) (we|i) do (next|now)|what('s| is) (next|now))( for (him|her|them|[a-z]+( [a-z]+)?))?$/; /* the whole line, 8 words at most: dictation that happens to carry "what's next" is not an ask */
const nextCtxContact = () => G.nextCtx && Date.now() - G.nextCtx.at < 10 * 60e3 ? contactById(G.nextCtx.contactId) : null;
function nextAskedByOfficer(text) {
  const t = String(text || "").toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z' ]/g, " ").replace(/\s+/g, " ").trim().replace(/^((please|okay|ok|um|uh|hey|ara|so) )+/, "");
  if (V || (G.lastHeard && G.lastHeard.repeat) || t.split(" ").length > 8 || !NEXT_ASK_BY_OFFICER.test(t)) return false; /* a form has its own next; a repeated copy of the words is not a second ask */
  const o = S.screen === "opp" ? oppById(S.sel.opp) : null;
  const c = (S.screen === "contact" && contactById(S.sel.contact)) || (o && contactById(o.contactId)) || nextCtxContact() || (G.lastSaved && G.lastSaved.contactId && Date.now() - G.lastSaved.at < 10 * 60e3 && contactById(G.lastSaved.contactId)) || null;
  if (!c) return false;
  G.nextCtx = { contactId: c.id, at: Date.now() }; /* their yes or no to the handed line is guided (yesNoHeard) */
  const line = nextStepLine(c), g = `The officer asked what's next for ${c.first}. Ask exactly: "${line}"`;
  act("step", `The officer asked what's next: Ara is handed ${c.first}'s next step ("${line.slice(0, 80)}")`); sayWatch(line, g); guide(g); return true;
}
const LIST_Q = "Would you like to hear what's next on your list, yes or no?";
const listNextLine = () => { const it = typeof attentionItems === "function" ? attentionItems()[0] : null; return it ? `Next on your list: ${it.say}${NEXT_Q}` : ""; };
function nextStepLine(c, closed) {
  if (!c) return "What would you like to do next?";
  if (closed) { const it = typeof attentionItems === "function" ? attentionItems()[0] : null;
    return it ? `That completes the process for ${c.first}. ${LIST_Q}` : `That completes the process for ${c.first}. What would you like to do next?`; } /* the top of the list only on a yes (Tiffany, Nov 29: it was read out straight after the gift; Carverhill agreed Nov 30) */ /* Carverhill, 10:36 AM call Oct 30: Closed Won ended in "what would you like to do next?"; the top Needs attention item is recommended instead */
  const o = openOpp(c.id), n = o ? nextStep(o) : null;
  if (o) { const h = typeof heldFor === "function" ? heldFor(c) : null;
    if (h) return `The next step is to go back to the ${h.data.amount ? money(h.data.amount) + " " : ""}ask you started for ${c.first} and ${h.action === "plan" ? "plan" : "record"} it with what you already told me.${NEXT_Q}`; /* heldAsk (aratools.js) */
    if (!n) return `What would you like to do next for ${c.first}?`;
    if (/^deferred/.test(n.line)) return `${c.first}'s move to Cultivation is ${n.line}. What would you like to do next?`;
    if (/^confirm the move/.test(n.line)) return `The next step in the process is to confirm ${c.first}'s move to Cultivation.${NEXT_Q}`;
    return `The next step in the process to move ${c.first} to ${n.to} is to ${n.line.replace(/ \((.*?)\)/g, ", $1")}.${NEXT_Q}`; }
  if (c.dnc) return `${c.first} is marked Do Not Contact, so there's no next step. What would you like to do next?`;
  if (c.ally) return `${c.first} is an Ally - Do Not Solicit, so there's no next step. What would you like to do next?`;
  if (!c.capacity) return `The next step in the process to move ${c.first} to Qualification is to set a capacity rating.${NEXT_Q}`;
  return `The next step in the process to move ${c.first} to Qualification is to create an opportunity.${NEXT_Q}`;
}
document.addEventListener("click", (e) => { const a = e.target.closest("[data-act3]"); if (!a) return;
  if (a.dataset.act3 === "end") endCall("officer tapped End");
  else if (a.dataset.act3 === "hands") { setHandsFree(!G.hands);
    hfAnnounce(); } });
// Hands-free (driving) mode: Ara saves a finished form after reading it back and hearing the officer's own yes. It lasts until the call ends.
const CAR = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 17h14v-5l-2-5H7l-2 5z"/><path d="M5 12h14"/><circle cx="8" cy="17" r="1.6"/><circle cx="16" cy="17" r="1.6"/></svg>';
/* the pledge or gift amount equals the opportunity's accepted or agreed ask: it came from the record, not from a guess (Carverhill, Dec 17 8:48 AM ET, item 6 option A) */
const onFile = (k, d) => { const a = ["pledge", "gift"].includes(V.action) && k === "amount" && V.target && latestAsk(V.target.opp); return agreed(a) && toNum(d[k]) === toNum(a.amount); };
// a declared field the form confirms once more before the save (money forms); on an edit only when that field itself changed (10:10 AM call, Nov 1: a date change got the amount check)
const secondYes = () => { const k = voiceRule(V.action).secondYes || ""; if (!k || (EDITS.includes(V.action) && !editChanged().some(x => x.f.k === k))) return "";
  const f = (ACTIONS[V.action].fields || []).find(x => x.k === k), d = readDraft();
  return !window.__amountCheckAlways && (!(V.fromVoice && V.fromVoice.has(k)) /* the app's own prefill (the agreed ask's amount, Kip N1, Dec 16 7:54 PM): Ara didn't fill it */ || onFile(k, d) || fieldEvidence(V.action, f, d[k], d, evidenceLines()) === true) ? "" : k; }; /* __amountCheckAlways: checks of the amount check itself */ /* the officer said the amount in this form and the read-back had it: one yes saves; a second yes only for an amount Ara filled (Carverhill, Dec 16 5:58 PM ET, Kip round 3 N1) */
// what Ara says when hands-free goes on or off, then she carries on: "Say only" left her silent mid-form (Oct 24: the officer waited 30 s for the first-name question)
function hfSwitchLine(on) {
  const q = [...(G.recent || [])].reverse().find(l => !l.startsWith("Officer: ") && !l.startsWith("App: ") && /\?$/.test(l.trim()));
  const go = V && ACTIONS[V.action] ? ` Then, without waiting, carry on with the ${ACTIONS[V.action].title} form: ask the question it still needs${q ? ` (you last asked: "${q.replace(/^[^:]+: /, "")}")` : ""}.` : " Then ask what they'd like to do.";
  return (on ? `Say "Hands-free is on. I'll read back all the information on the form and save it when you say yes."` : `Say "Hands-free is off. You'll tap Save yourself again."`) + go;
}
// the hands-free line, word for word, then Ara goes on with the form
function hfAnnounce() {
  const on = G.hands, line = on ? "Hands-free is on. I'll read back all the information on the form and save it when you say yes." : "Hands-free is off. You'll tap Save yourself again.";
  const q = [...(G.recent || [])].reverse().find(l => !l.startsWith("Officer: ") && !l.startsWith("App: ") && /\?$/.test(l.trim()));
  // the follow-up is in the same scripted line: the form's last question, or what they'd like to do (Oct 25: a second turn after the line never came)
  const askedFor = /\b(contact|opportunity|interaction|meeting|task|ask|pledge|gift|payment|report|log|record|create|add|plan|new)\b/i.test(officerLines(1)[0] || ""); // "hands-free, then a new contact": no "what would you like to do?" (Oct 25)
  const text = `${line} ${V && ACTIONS[V.action] ? (q ? (q.replace(/^[^:]+: /, "").trim().match(/[^.!?]*\?$/) || [""])[0].trim() : "") : askedFor ? "" : "What would you like to do?"}`.trim();
  const go = hfSwitchLine(on).replace(/^Say "[^"]*"\.?\s*Then,?\s*/, "");
  const said = SCRIPTED() === "fewer" ? "Then" : `The app just said "${text}" in your voice; don't say it again.`; /* the middle path: Ara says the line herself, then carries on */
  forceSay(text, V && !q ? `${said} ${SCRIPTED() === "fewer" ? "" : "Now "}${go.charAt(0).toLowerCase() + go.slice(1)}` : !V && askedFor ? `${said} ${SCRIPTED() === "fewer" ? "don't" : "And don't"} ask what they'd like to do: the officer already said. Carry on with it now (open its form and ask for the first missing field).` : null, hfSwitchLine(on));
}
function setHandsFree(on) {
  G.hands = !!on && G.live; G.saveCheck = null; formBack(); act("step", "hands-free " + (G.hands ? "on" : "off")); vlog("hands-free " + (G.hands ? "on" : "off"));
  if (V && document.getElementById("draftForm")) { V.data = readDraft(); renderOverlay(); } // the form's save note changes
  if (G.live && PROV().extras && G.ws && G.ws.readyState === 1) sessUpdate({ turn_detection: sessionCfg().turn_detection }); /* the service's idle timer follows the hands-free wait */
  paintCall(); whenIdle("instr"); toast(G.hands ? "Hands-free on: Ara saves when you say yes" : "Hands-free off: tap Save yourself");
}
// what Ara reads back before saving: the form, who it's for, and each filled-in field (long text cut short)
function hfReadback() {
  const A = ACTIONS[V.action], R = voiceRule(V.action), d = readDraft(), who = V.target && V.target.contact ? nameOf(V.target.contact) : "";
  if (R.ownWords && who) return ownWordsReadback(V.action, d, who);
  const head = `${(A.spoken ? A.spoken(d) : A.title).replace(/ · /, ", ")}${who ? " for " + who : ""}: `; /* A.spoken: a title that follows the form ("Decline this opportunity", Kip round 3 N4) */
  // an edit reads back only what changed, each field as the full read-back would say it, with the saved value after it (10:10 AM call, Nov 1: a date change was read back as the whole form)
  const ch = editChanged(d), part = (x, v) => (readbackParts(A, R, { [x.f.k]: v }, [x.f.k])[0] || "blank").replace(new RegExp(`^${optLabel(x.f)}, `), "");
  /* long text reads as "noted" both ways: "Summary: summary noted, was summary noted" (Kip, Dec 17 T2) says "Summary: changed"; a long old text is "changed" too, never "was summary noted" (Kip All T2, Dec 17 final run) */
  if (ch.length) return `${head}${ch.map(x => { const now = part(x, x.now), was = part(x, x.was); const cut = (t) => / noted$|^note written down$/.test(t); return `${x.f.label.replace(/ \(.*\)$/, "")}: ${cut(now) ? "changed" : now === was || cut(was) ? `${now}, changed` : `${now}, was ${was}`}`; }).join("; ")}.`;
  return `${head}${readbackParts(A, R, d).join(", ") || "nothing filled in yet"}.`;
}
// an edit form: the fields that differ from the saved record, each with its new and old value
function editChanged(d = readDraft()) { if (!V || !EDITS.includes(V.action)) return []; const A = ACTIONS[V.action], base = prefill(V.action, {}, V.target);
  return A.fields.filter(f => !f.fixed && fieldChanged(f.type, d[f.k], base[f.k])).map(f => ({ f, now: d[f.k], was: base[f.k] })); }
// the Cultivation decision is read back as the decision itself, with its meaning (Carverhill, Oct 25 and Oct 28: not "Decision: Move to Cultivation")
function ownWordsReadback(action, d, who) { const first = who.split(" ")[0];
  if (d.decision === "Defer") return `Defer ${first}'s move to Cultivation${String(d.reason || "").trim() ? ", reason: " + String(d.reason).trim().replace(/[.\s]+$/, "") : ""}${d.reconsiderOn ? ", reconsider on " + dateSpoken(d.reconsiderOn) : ""}.`;
  return `Move ${first} to Cultivation? That means you, as the gift officer, believe they're ready to be pursued for a gift.`; }
// the policy's shape: only fields with a value; money, dates and choices bare, text as "label, value", long text as "noted", flags by name
// a pledge's payment plan, said as one phrase: "one payment of $50,000, due Dec 2" (Tiffany, Nov 29: the count of payments was read out as "$1",
// and "1, One payment, $50,000, Dec 2" gave no names to its parts)
const PLAN_KEYS = ["installments", "frequency", "firstAmount", "firstDue"], SHORT_TEXT_WORDS = 12;
function planSpoken(d) {
  const n = Math.max(1, Math.round(toNum(d.installments) || 1)), total = toNum(d.amount), fa = toNum(d.firstAmount), due = d.firstDue ? dateSpoken(d.firstDue) : "";
  const rows = scheduleOf(d), first = rows.length ? rows[0].amount : fa || total; /* the first installment as the schedule preview lays it out (guide item 6.7) */
  if (n === 1) return `one payment${first ? " of " + money(first) : ""}${due ? ", due " + due : ""}`;
  const fq = d.frequency && d.frequency !== "One payment" ? String(d.frequency).toLowerCase() + " " : "";
  return `${n} ${fq}payments${first ? " of " + money(first) : ""}${due ? `, the first due ${due}` : ""}`;
}
function readbackParts(A, R, d, only) {
  const dflt = R.defaultOn || [], out = [], plan = A.fields.some(f => f.k === "installments");
  A.fields.filter(f => !f.fixed && shownWhen(f, d) && (!only || only.includes(f.k))).forEach(f => { const v = d[f.k], t = String(v ?? "").trim().replace(/[.!?\s]+$/, ""); /* text without its end stop: no "gala.." (Kip round 2) */
    if (v === null || v === undefined || v === "" || (plan && PLAN_KEYS.includes(f.k)) || (f.k === "status" && v === "Held")) return; /* Held is the report's default: not said */
    if (f.k === R.alwaysAsk) { out.push(v ? "substantive" : "not substantive"); return; } // always said: it decides whether the opportunity can move on
    if (f.type === "bool") { if (v && !dflt.includes(f.k)) out.push(f.label); return; }
    if (f.type === "area") { out.push(t.split(/\s+/).length <= SHORT_TEXT_WORDS ? `${optLabel(f)}, ${t}` : (/^notes?$/i.test(optLabel(f)) ? "note written down" : `${optLabel(f)} noted`)); return; } /* never "note noted" (Kip T6c, Dec 16) */ // short text is read out so it can be checked by ear (Carverhill, Dec 16 2:35 PM ET); long text stays "noted" (a 13 s read-back, Oct 24)
    if (f.type === "money") { out.push(money(v)); return; }
    if (f.type === "date") { out.push(`${/^Next step due/.test(f.label) ? "due " : /^(Received|Confirmed) on/.test(f.label) ? f.label.replace(/ on$/, "").toLowerCase() + " on " : ""}${dateSpoken(v)}`); return; }
    if (f.type === "select") { out.push(f.k === "capacity" ? `rated ${v}` : f.k === "method" ? `by ${String(v).toLowerCase()}` : String(v)); return; }
    let x = t; const w = x.split(/\s+/); if (w.length > 14) x = w.slice(0, 14).join(" ") + "…";
    out.push(/^(first|last|text|title)$/.test(f.k) ? x : `${optLabel(f)}, ${x}`); });
  // a declared pair of plain-text fields (first and last name) is one item
  (A.pairs || []).forEach(([a, b]) => { const fa = A.fields.find(f => f.k === a), fb = A.fields.find(f => f.k === b); if (!fa || !fb || fa.type || fb.type || !d[a] || !d[b]) return;
    const i = out.indexOf(String(d[a])), j = out.indexOf(String(d[b])); if (i >= 0 && j === i + 1) out.splice(i, 2, `${d[a]} ${d[b]}`); });
  if (plan && PLAN_KEYS.some(k => (!only || only.includes(k)) && d[k] != null && d[k] !== "")) out.push(planSpoken(d));
  return out;
}
const SAVE_Q = "Yes to save, or no to change something?";
// one rule for every form: the read-back ends with the save question unless it already ends with a question of its own (10:05 AM call: the Cultivation read-back ended in a statement and the officer waited)
const saveQ = (rb) => /\?\s*$/.test(rb) ? "" : " " + SAVE_Q;
const readbackLine = () => { const rb = hfReadback(); return rb + saveQ(rb); }; /* the read-back with its save question */
const formName = (A) => A.title.toLowerCase().replace(/ · /, ", ").replace(/\?$/, "");
// the scripted question for the first missing required field (the policy: asked one at a time, a declared pair as one question);
// a field's own wording by form and key, else by key, else the generic one for its type
const REQ_Q = {
  "contact.first": (w) => "What's their first and last name?", "contact.last": (w) => "And their last name?",
  "interaction.date": () => "When was it, and was it in person, a phone call, a video call, an email, or an event?", "ask.date": () => "When was the ask made, and was it in person, a phone call, a video call, an email, or an event?",
  "interaction.summary": () => "What happened? A sentence or two.", "interaction.outcome": () => OUTCOME_Q, "ask.summary": () => "How did it go? A sentence or two.",
  "plan.fund": () => entityListHeard() ? "Which entity?" : `The entities: ${ENTITY_LIST_SPOKEN()} Which entity?`, /* the list is read every time the question is asked afresh (Oct 30), the campaign follows on its own */ "plan.plannedDate": () => "When is the planned ask date, and for how much?",
  "ask.amount": (w, d) => d.fund ? "How much was the ask?" : "How much was the ask, and for which entity?", "ask.response": () => "What was the response: accepted, countered, declined, or still waiting?",
  "response.response": () => "What was the answer: accepted, countered, or declined?", "response.date": () => "When did you hear?",
  "pledge.amount": (w, d) => d.fund ? "How much is the pledge?" : "How much is the pledge, and for which entity?", "pledge.confirmedBy": () => "How was it confirmed, by email, phone or in person, and when?", "pledge.firstDue": () => "When is the first payment due?",
  "gift.amount": (w, d) => d.fund ? "How much is the gift?" : "How much is the gift, and for which entity?", "gift.date": () => "When was it received, and how was it paid?", "payment.date": () => "When was it received, and how was it paid?",
  "task.text": () => "What's the task?", "task.due": () => "When is it due?",
  "meeting.title": () => "What's the meeting about?", "meeting.date": () => "When is it, date and time?",
  "cultivate.decision": (w) => `Move ${w} to Cultivation, or defer?`, "cultivate.reason": () => "What's the reason to defer, and when should it come up again?",
  lostReason: () => "What was the reason?", reason: () => "What's the reason?", campaign: (w, d) => campaignQ(d), fund: () => { const hits = typeof matchEntity === "function" ? matchEntity(officerLines(1)[0] || "").hits : [];
    return hits.length > 1 && hits.length <= 6 ? `Which one: ${hits.join(", ")}?` : "Which entity?"; }, email: (w) => `What's ${w}'s email address?`, mobile: (w) => `What's ${w}'s mobile number?`
};
/* the amount alone, once the entity of its pair is on the form: Ara asks it, the app checks (Pat's Pennsylvania C4 loop, Oct 31: the pair question went out
   again and again after only the entity was given; Carverhill, Nov 1: no new app lines) */
const HALF_PAIR_Q = /^How much (was the ask|is the pledge|is the gift)\?$/;
function reqQuestion(action, fields, d) {
  const f = fields[0]; if (!f) return ""; const who = V && V.target && V.target.contact ? V.target.contact.first : (d && d.first) || "them";
  const q = REQ_Q[action + "." + f.k] || REQ_Q[f.k]; if (q) return q(who, d || {});
  const label = optLabel(f);
  if (f.type === "money") return `How much is the ${label}?`; if (f.type === "date") return `When is the ${label}?`;
  if (f.type === "select") { const o = (typeof f.opts === "function" ? f.opts(d || {}) : f.opts || []).filter(Boolean); return `${label.charAt(0).toUpperCase() + label.slice(1)}: ${o.length && o.length <= 6 ? o.join(", ") + "?" : "which?"}`; }
  return `What's the ${label}?`;
} // the one question that ends every read-back (the policy)
// the officer's next words after Ara's question (the transcript can land a moment after her tool call)
function hfHeardAfter(n, ms = 2500) { return new Promise(res => { const t0 = Date.now(); (function poll() { if ((G.heardN || 0) > n) return res(G.lastHeard); if (Date.now() - t0 > ms) return res(null); setTimeout(poll, 100); })(); }); }
/* the app's own amount check is answered only by words after it was said (Carverhill's 9:36 PM call, Oct 31: a second transcript of the read-back's
   "Yes." arrived 1.2 s later, before the check had played, and Ara's save_form saved on it; the check then played after the save, out of date) */
function amountAnswered(c) {
  const said = Math.max(G.forceStartAt > c.askedAt ? G.forceStartAt : 0, G.lastBotAt > c.askedAt && /the amount is .*Is that right\?\s*$/.test(G.lastBot || "") ? G.lastBotAt : 0);
  return !!said && !!G.lastHeard && G.lastHeard.at > said + 800;
}
async function hfSave(callId, data, lead, short) { /* short: only the changed field was re-read (lead), then the save question */
  if (!V) { const recentSave = G.savedAt && Date.now() - G.savedAt < 3 * 60e3;
    // or after Ara finished the save line herself (the scripted line fell back to her: no forceStartAt)
    // the officer has said something since the save: they heard the save line, so it is never said again (7:41 PM call, Oct 29: a late save_form 16 s after
    // the save re-said the next step)
    const spokeSince = recentSave && G.lastHeard && (G.lastHeard.at > G.savedAt + HF_YES_AGAIN_MS || (G.forceStartAt > G.savedAt && G.lastHeard.at > G.forceStartAt + LINE_HEARD_MS) || (G.lastBotAt > G.savedAt && G.lastHeard.at > G.lastBotAt && new RegExp(NEXT_Q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$").test(String(G.lastBot || "").trim()))) ? G.lastHeard : null; /* said after the save line began playing: an answer to it, not the saving yes heard again */
    if (spokeSince) { const bot = String(G.lastBot || G.savedByWordsLine || "").trim(), nextQ = new RegExp(NEXT_Q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$").test(bot), saveWords = /\bsave\b/i.test(spokeSince.text), yes = stepAnswer(spokeSince.text) === "yes"; /* "Save it" after a save is still about that form, never a yes to the next step (5:34 PM call, Oct 31: it opened the interaction report) */
      guardFired("late save_form after the save, officer had spoken", `"${spokeSince.text}" ${nextQ ? "to the next-step question" : "since the save line"}`);
      /* the words that came with the refused save presume it ("Saving Kyle now." on the 3:47 PM call, Dec 13, over the open question): never heard */
      const o = openQ(), deferred = saveWords && o && Date.now() - o.askedAt < 2 * OPEN_Q_GAP_MS, reask = saveWords && !deferred && (o || nextQ);
      const about = `That form was already saved (${G.savedLine}) and closed. The officer's "${spokeSince.text}" was about that form, not an answer to`;
      if (saveWords && G.bot) cutReply(`Ara's words with the refused save are dropped, not heard ("${String(G.bot).slice(0, 60)}")`);
      toolReply(callId, { ok: true, saved: true, already: true, note: nextQ && yes ? `That form was already saved (${G.savedLine}) and closed; nothing to save. The officer's "${spokeSince.text}" answers the app's question "${bot.replace(/^.*?(The next step in the process)/, "$1")}": a yes to the next step. Open that step now with its tool. Don't say the save line again.`
        : yes && G.lastSaved && G.lastSaved.nextLine ? lateYesNote() /* a yes with her last line gone (10:36 AM call, Oct 30: Ara answered "What's next?"): it was already saved, the next step is said again */
        : deferred ? `${about} "${o.q}", which they talked over. The app has asked you separately to ask it again: do only that, once.`
        : reask ? `${about} this question, which is still open: "${o ? o.line : lastQuestionOf(bot)}". Say in a few words that it's already saved, then ask that question again in your own words, ending with "yes or no?". Open nothing.`
        : saveWords ? `${about} the next step. Say nothing and open nothing; wait for the officer.`
        : `That form was already saved (${G.savedLine}) and closed; the officer heard it. Don't say it again. Answer their last words instead: "${spokeSince.text}"` }, !saveWords || !!reask); return; }
    if (G.savedByWords && Date.now() - G.savedByWords < SAVE_ECHO_MS) { guardFired("save_form within 8 s of a save by words");
      handedReply(callId, { ok: true, saved: true, already: true, said: G.savedByWordsLine }, `The app already saved it on the officer's yes (${G.savedLine}) and said so itself. Say nothing; wait for the officer.`);
      return; } /* the yes was taken from the officer's words (hfYesHeard) */
    if (recentSave) guardFired(Date.now() - G.savedAt < SAVE_ECHO_MS ? "save_form within 8 s of a save" : "save_form after a save, officer silent since");
    toolReply(callId, recentSave && Date.now() - G.savedAt < SAVE_ECHO_MS ? { ok: true, saved: true, already: true, status: `The officer repeated their yes; the form was already saved a moment ago (${G.savedLine}) and your confirmation of it is what they are waiting for. Confirm it once, in your words, with the undo offer and what's next; never say "checking on that save".` }
      : recentSave ? (() => { const line = G.savedByWordsLine || `It's saved. ${NEXT_NO_Q}`;
        forceSay(line, undefined, undefined, 0, true);
        // 10:05 AM call: Ara's own "it's saved, what's next" came on top of the app's; kept only while the officer hasn't spoken since the save (they may not
        // have heard it)
        return { ok: true, saved: true, already: true, said: line, note: `That form was already saved (${G.savedLine}); it closed when it saved. The app is saying so itself now, with what's next. Say nothing; wait for the officer. Don't open it again.` }; })() : { ok: false, saved: false, error: "No form is open, so there's nothing to save." }, false);
      return; }
  const A = ACTIONS[V.action];
  // the optional questions are still going (Oct 24: Ara jumped to the read-back before the amount and notes)
  const lastSaid = (officerLines(1)[0] || "");
  if (V.opt && V.opt.cur && optNext() && !(lastSaid && (hfYes(lastSaid) || /\bsave\b/i.test(lastSaid)))) { const st = optNext(); /* the officer can save at any optional question (the policy); Ara jumping ahead on her own still waits */
    V.opt.cur = st.k;
    toolReply(callId, { ok: false, saved: false, field: st.k, ask_exactly: `Not yet, a couple of questions first. ${optQuestion(st, optWho())}`, error: "The optional questions aren't finished; the app asked the next one. After the answer, call optional_fields with step answer (or skip or stop)." });
    return; }
  if (!G.hands) { toolReply(callId, { ok: false, saved: false, error: `Hands-free mode is off, so you can't save. Ask the officer to check the draft and tap "${A.saveLabel}". If they're driving, they can say "hands-free mode".` }); return; }
  if (oppNeedsCampaign(V.action, readDraft())) { const f = readDraft().fund; toolReply(callId, { ok: false, saved: false, error: `Not ready: ask which campaign first, ${campaignsFor(f).join(" or ")} (${f} has both). Fill it in with the draft tool, then read back.` }); return; }
  if (voiceRule(V.action).noVoiceSave) { toolReply(callId, { ok: false, saved: false, error: "Scheduling a meeting finishes in Google Calendar, which needs the screen. Say it's kept as a draft for when they've parked." }); return; }
  // an interaction report is never read back without the substantive answer (Oct 25: saved as not substantive, never asked)
  if (voiceRule(V.action).alwaysAsk === "substantive" && !V.fromVoice.has("substantive")) {
    const v = V.askedSubst ? officerSubstantive() : substSaid();
    if (v === null) { toolReply(callId, { ok: false, saved: false, field: "substantive", error: "Not read back yet: whether it was substantive is still unanswered.", status: `Not read back yet. ${askSubstantive(lead)}`, next: "After the answer, call show_interaction_draft with substantive true or false." }); return; }
    takeSubstantive(v);
  }
  if (outcomeDue(V.action, readDraft())) { const lines = officerLines(1), hit = OUTCOMES.find(o => optionAnswered(o, lines.map(l => wordsForList("outcome", l)), askedBefore(1))); /* Ara answered the outcome question with save_form (like the next step, Dec 11) */
    if (hit) { const cur = readDraft(); cur.outcome = hit; V.fromVoice.add("outcome"); V.data = prefill(V.action, cur, V.target); renderOverlay(); act("step", `outcome ${hit}, from the officer's words`); } }
  if (outcomeDue(V.action, readDraft())) { act("step", "Not read back yet: the outcome is still unanswered; Ara asks it"); sayWatch(OUTCOME_Q, `Ask exactly: "${OUTCOME_Q}"`);
    toolReply(callId, { ok: false, saved: false, field: "outcome", error: "Not read back yet: the outcome is still unanswered.", status: `Not read back yet. ${lead ? `First say: "${lead.replace(/"/g, "'")}" ` : ""}Ask exactly: "${OUTCOME_Q}"`, next: "After the answer, call show_interaction_draft with the outcome." }); return; }
  // a yes to "Is the next step X?" counts when Ara answers it with save_form instead of the draft tool (Brad, Dec 11: the step was dropped and asked for again)
  const nc = takeNextConfirm(V.action);
  if (nc) { const cur = readDraft(); cur.nextStep = nc.nextStep; if (normDate(nc.nextDue)) cur.nextDue = normDate(nc.nextDue);
    ["nextStep", "nextDue"].forEach(k => V.fromVoice.add(k)); V.data = prefill(V.action, cur, V.target); renderOverlay(); act("step", `next step "${nc.nextStep}": the officer said yes to it`); }
  const nx = nextStepTurn();
  if (nx && nx.ask) { toolReply(callId, { ok: false, saved: false, field: "nextStep", ask_exactly: `${lead ? lead + " " : ""}${nx.ask}`, error: `Not read back yet: it needs a next step and its due date, and the app asked for it. ${NEXT_AFTER(nx)}` }); return; }
  if (nx && !nx.filled) { nextStopped(callId, nx); return; }
  if (nx && nx.say) lead = `${lead ? lead + " " : ""}${nx.say}`;
  const key = V.action + JSON.stringify(readDraft()); let c = G.saveCheck;
  /* a form that can't be saved is never read back, and a refused one isn't read again until it changes (plan v1.1 item 2: an ask dated after
     today was read back about eight times, Dec 16) */
  const d0 = readDraft(), rule = formGaps(d0, A).ruleMsg || fieldRule(d0, A); /* fieldRule too: formGaps skips the rules while a field is missing */
  const refused = G.refused && G.refused.key === key ? G.refused : null;
  if (!refused && rule) G.refused = { key, say: ruleSay(rule, A) };
  if (refused) { guardFired("save_form on a draft already refused, unchanged"); toolReply(callId, { ok: false, saved: false, error: `Not saved, and not read back: the officer was told "${refused.say}" Say nothing; wait for their answer, then call the draft tool with the changed field.` }, false); return; }
  if (rule) { toolReply(callId, { ok: false, saved: false, field: rule[0], ask_exactly: REFUSE.notSaved(G.refused.say), error: `Not read back: ${rule[2]}. After their answer, call the draft tool with just that field.` }); return; }
  const refuseChange = (said) => { G.saveCheck = null; guardFired("save_form on a yes that carries a change"); toolReply(callId, { ok: false, saved: false, error: `Not saved: the officer's answer carries a change ("${said}"). Make that change with the draft tool (just the changed fields); the app reads it back and asks again.` }); };
  const heardNow = (G.lastHeard && G.lastHeard.text) || "";
  if (data.confirmed === true && yesWithChange(heardNow) && (!c || c.key !== key || (G.heardN || 0) > c.n)) { refuseChange(heardNow); return; }
  if (data.confirmed === true && !(c && c.key === key) && araReadBack()) { c = G.saveCheck = { key, step: "read", n: (G.heardN || 1) - 1 }; formEvent("FORM_READBACK"); act("step", "Ara read the form back herself, in full, and the officer said yes: taken as the read-back"); }
  if (data.confirmed !== true || !c || c.key !== key) {
    G.saveCheck = { key, step: "read", n: G.heardN || 0, lead: lead || "" }; formEvent("FORM_READBACK"); paintCall();
    toolReply(callId, { ok: true, saved: false, read_back: short ? `${lead} ${SAVE_Q}` : `${lead ? lead + " " : ""}${readbackLine()}`, next: "The app said read_back aloud. After the officer's yes, call save_form again with confirmed true; if they want a change, call the draft tool with just the changed field (the app re-reads that field and asks again)." }); return;
  }
  if (c.cutAt && c.replayAt) { guardFired("save_form while the app says the talked-over part again"); handedReply(callId, { ok: true, saved: false, already: true }, "The app is saying the part of the read-back the officer talked over, then the question again. Say nothing; wait for their answer."); return; }
  else if (c.cutAt) { guardFired("save_form after the officer talked over the read-back"); toolReply(callId, { ok: false, saved: false, error: `Not saved: the officer talked over the read-back, so they haven't confirmed it. Answer what they said; if they still want it as it is, ask exactly: "${SAVE_Q}"` }); return; }
  if (c.askedByApp && c.step === "amount" && !amountAnswered(c)) { guardFired("save_form while the app asks its own amount check"); handedReply(callId, { ok: true, saved: false, already: true }, "The app took the officer's yes and asked its own amount check; after their next yes it saves. Say nothing; wait for the officer."); return; } /* hfYesHeard is ahead of this call */
  const unsaid = unsaidReadBack(); if (unsaid) { guardFired("save_form before Ara said the read-back"); toolReply(callId, { ok: false, saved: false, error: `Not saved: you haven't said the read-back yet, so no yes counts. Say it now, word for word: "${unsaid.q}"` }); return; } /* Kip None O5, Dec 17 */
  const heard = await hfHeardAfter(c.n);
  if (!V || G.saveCheck !== c) { toolReply(callId, { ok: false, saved: false, error: "The form changed while waiting. Nothing was saved. Read it back again and ask for a yes." }); return; }
  if (!heard) { toolReply(callId, { ok: false, saved: false, error: "Not saved: the officer hasn't answered yet. Say nothing; after their yes, call save_form with confirmed true." }, false); return; } /* say nothing (the refusal table's rule for a save before the answer) */
  if (["hold", "partial"].includes(readTurn(heard.text))) { toolReply(callId, { ok: false, saved: false, error: "Not saved: the officer hasn't answered yet (they asked you to wait, or were cut off). Say nothing; after their yes, call save_form with confirmed true." }, false); return; }
  if (yesWithChange(heard.text)) { refuseChange(heard.text); return; }
  if (!hfYes(heard.text)) { c.n = G.heardN; toolReply(callId, { ok: false, saved: false, ask_exactly: REFUSE.unclear, error: `Not saved: the officer said "${heard.text}", which isn't a clear yes; the app asked whether to save it or change something. If they then say yes, call save_form with confirmed true again (no new read-back needed).` }); return; }
  const k2 = c.step === "read" && secondYes(); if (k2) { c.step = "amount"; c.n = G.heardN; paintCall();
    toolReply(callId, { ok: true, saved: false, read_back: `Just to be sure, the amount is ${money(readDraft()[k2])}. Is that right?`, next: "Money gets a second check; the app said read_back aloud. After the officer's yes, call save_form again with confirmed true." }); return; }
  const r = hfCommit();
  if (!r.ok) { toolReply(callId, { ok: false, saved: false, ask_exactly: REFUSE.notSaved(r.say), error: `Not saved: ${r.err} The app asked the officer; after their answer, update the draft, then read it back again.` }); return; }
  if (r.force) toolReply(callId, { ok: true, saved: true, said: "The app said the save and the next step itself; wait for the officer's answer.", ask_exactly: r.force, keep: true });
  else toolReply(callId, { ok: true, saved: true, say: r.say || `Say in a few words that it's saved, then ask "What's next?"` });
}
// Ara read the form back herself (against her rules) and the officer said yes to it: it counts when every filled-in field is in her words
function araReadBack() {
  const l = G.recent || [], yi = l.length - 1; if (yi < 1 || !l[yi].startsWith("Officer: ") || !hfYes(l[yi].slice(9))) return false; // the last thing said is the officer's yes
  let ai = yi - 1; while (ai >= 0 && l[ai].startsWith("Officer: ")) ai--; // a half-finished first answer before it doesn't matter
  if (ai < 0 || l[ai].startsWith("App: ")) return false; const ara = l[ai]; // and right before that, Ara's own read-back ending in a save question
  if (!/shall i save|save it\?|is that (right|correct)|ready to save|ok to save/i.test(ara)) return false;
  const words = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").split(" ").filter(w => w.length > 1), said = new Set(words(ara));
  const d = readDraft(), A = ACTIONS[V.action];
  return A.fields.filter(f => !f.fixed && (!f.type || f.type === "select") && !optEmpty(d[f.k]) && f.k !== "permSource").every(f => words(d[f.k]).every(w => said.has(w)));
}
// the hands-free save itself: the form on screen, marked as saved hands-free
// The officer's yes to the app's own read-back saves the form straight away, from their words, with no tool call in the way
// (Oct 29: a real yes was refused as a replay after a pickup and Ara said "That save didn't go through"). Money forms get the
// app's own amount check first. Ara's save_form, when it comes, finds the form saved (hfSave) and says nothing more.
const LINE_HEARD_MS = 1500; // a word said this long after the save line started playing answers the line (its question is what they heard)
const HF_YES_AGAIN_MS = 2500; // the service sends a transcript several times as it grows: one yes, not three
// the officer talked over the read-back (Tiffany, Nov 29: "Actually, Ara" 1 s into a 5 s read-back saved the opportunity): their words are an
// interruption, not an answer. Called as they start talking, before Ara's sound is cut. Over the body of the read-back nothing counts as a yes until
// the save question has played to its end again; over the closing question itself only a clear yes word counts.
const RB_Q = new RegExp(`(${listEsc(SAVE_Q)}|Is that right\\?)\\s*$`);
function rbTalkOver() {
  const c = G.saveCheck; if (!c || !G.hands) return;
  const left = playingLeft(), line = String(G.forced && RB_Q.test(G.forced.text || "") ? G.forced.text : playingText(G.bot || G.lastBot || "")).trim().replace(/^You missed:\s*/, ""); /* the app's read-back can play before any of its words come back */ /* a replay talked over: its own lead-in is not part of what was missed (Kip None B2: "You missed: You missed:") */
  if (left <= 0.25 || !RB_Q.test(line)) { if (c.overQ && G.lastLine && G.lastLine.at > c.overQ && RB_Q.test(G.lastLine.text || "")) c.overQ = 0; /* the save question was heard again */
    if (c.cutAt && !(left > 0.25) && G.lastLine && G.lastLine.at > c.cutAt && RB_Q.test(G.lastLine.text)) { c.cutAt = 0; act("step", "The save question played to its end after the talk-over: a yes counts again"); } return; }
  const q = lastQuestionOf(line), qS = q.split(/\s+/).length / 2.6 + 0.3; /* how long the closing question takes to say */
  c.overQ = 0; /* a pause before their words (nothing playing) keeps the mark (Kip None B3) */
  if (left <= qS) { c.overQ = Date.now(); c.overQText = q; act("step", `The officer started talking over the save question (${left.toFixed(1)} s still to play): only a clear yes counts`); return; }
  c.cutAt = Date.now(); c.replayAt = 0; c.sideAt = 0; const r = G.lastLine, total = r && r.stat && RB_Q.test(r.line || r.text || "") ? r.stat.samples / 24000 : 0, missed = missedPart(line, q, left, c.lead, total); c.replay = missed ? `You missed: ${missed}. ${q}` : q; act("step", `The officer talked over the read-back (${left.toFixed(1)} s still to play): nothing counts as a yes until the save question is heard again`);
}
/* the line dropped or the phone locked before the read-back played to its end (v1.5.1, Pat #50 1#1, 2#1: "Yes." saved an Interaction report whose
   read-back was cut 0.4 s in): as a talk-over, no yes counts until it is heard again; the whole read-back is said again, as how much was heard is unknown */
function rbLineCut(why) {
  const c = G.saveCheck; if (!c || !G.hands || c.cutAt || !V) return; /* the form was saved (a tap on Save) or closed: no read-back left to cut (Kip Dec 19 6e32465d-mxum0qkb: hfReadback threw on V null and the reconnect stopped before it began; the stall check reopened the line 18 s later) */
  const r = G.lastLine; if (r && RB_Q.test(r.line || r.text || "") && (r.heardN || 0) >= (c.n || 0) && !(playingLeft() > 0.25)) return; /* heard to its end */
  c.cutAt = Date.now(); c.replayAt = 0; c.sideAt = 0; c.overQ = 0; c.replay = readbackLine();
  act("step", `The read-back was cut off (${why}): nothing counts as a yes until it is heard again`);
}
// the part of the read-back the officer talked over (plan v1.1 item 4, option A, Carverhill Dec 16 12:23 PM ET): the words still to play, back to the
// start of their clause, without the closing save question. The time left is shared out by words, as the line plays at an even pace.
// Ara's lead-in before the read-back ("That's on the form.", Kip round 2, O2) takes time to say but is never part of what is said again.
// a guard's answer to Ara's own save_form while the app's line is with her to say (scripted lines none/fewer): "say nothing" there left her silent after
// every save (Kip's None run, Dec 16 9:05 PM); she is told to say that line instead
const REPLAY_WAIT_MS = 8000;
/* a line handed to Ara that she hasn't said yet (its say-check still open, under 10 s): a guard that refuses her tool call asks for a reply carrying the
   same words, since a tool result alone never makes her speak (v1.4.1, Pat #43: 511 silent refusals after a save by words) */
const unsaidReadBack = () => { const w = checkNow("sayWatch"); return w && Date.now() - (w.at || 0) < 10000 && RB_Q.test(String(w.q || "")) ? w : null; }; /* a read-back Ara was given (handed or in a tool reply) and hasn't said yet */
const handedNow = () => { const h = G.handed; if (!h || Date.now() - h.at > 10000) return null; const w = checkNow("sayWatch"); return w && w.q === h.text ? w : null; };
function handedReply(callId, out, dflt) { const w = handedNow(); /* the same words forceSay handed her (the say-check keeps them) */
  toolReply(callId, Object.assign(out, w ? { note: w.guide, instructions: w.guide } : { note: dflt }), !!w); }
function missedPart(line, q, left, lead = "", total = 0) {
  let body = (line.endsWith(q) ? line.slice(0, -q.length) : line).replace(BACK_RE, "").replace(/^You missed:\s*/, "").trim();
  const leadW = lead && body.startsWith(lead) ? lead.split(/\s+/).length : 0; if (leadW) body = body.slice(lead.length).trim();
  const words = body.split(/\s+/), all = leadW + words.length + q.split(/\s+/).length, said = all - left * (total > left ? all / total : 2.6); /* words already said, at the line's own pace when its length is known (Ara read 32 words in 14.7 s, Kip Dec 16 6:52 PM), else 2.6 a second; left counts the question too */
  const from = Math.max(0, Math.min(words.length, Math.floor(said - leadW))), head = words.slice(0, from).join(" ") + (from < words.length ? " " : "");
  const cut = Math.max(head.lastIndexOf(", "), head.lastIndexOf(". "), head.lastIndexOf(": ")); /* back to the clause it was in (a clause ending on the last word said counts) */
  return (cut < 0 ? body : body.slice(cut + 2)).trim().replace(/[,.:;]\s*$/, ""); }
// option A: the app says the missed part again, then the save question; a yes after it counts
// (the question that was talked over: the save question, or the amount check's). The read-back stays talked over until that line has played to its end
// (rbTalkOver), so no yes, nor a grown copy of the words that brought it, saves before it.
function replayMissed(c) {
  const line = c.replay || SAVE_Q; c.replayAt = Date.now(); c.n = G.heardN || 0;
  act("step", "The app says the part of the read-back that was talked over, then the save question"); forceSay(line, undefined, undefined, 0, true); }
// item 3 (Carverhill, Dec 17 6:53 AM ET, option A): a question over the read-back is answered, then the talked-over part is said again at once,
// so the next yes saves. Before, Ara re-asked in her own words, the yes brought the replay, and a second yes was needed.
// Behind a toggle (one change, one path first): set window.__sideReplay to "on" for A vs B runs on one flow before it goes wider.
const SIDE_REPLAY = () => window.__sideReplay === "on", SIDE_ANSWER_WAIT_MS = 6000, SIDE_AUTO_DROP_MS = 3000; /* M1: an unrequested reply starting this soon after the side question is hers, not the guided one */
function sideThenReplay(c, text) {
  c.sideAt = Date.now(); const ans = `The officer talked over your read-back with a question ("${String(text).trim()}"). Answer it in one or two short sentences, and say nothing about the form`;
  act("step", `A question over the read-back ("${String(text).slice(0, 40)}"): Ara answers it, then the talked-over part is said again`);
  /* M1 (Kip, Dec 17): one answer, not two. None: her own reply to the question is cut (or dropped when it starts) and one guided reply
     answers it and says the handed words. All: her own reply is the answer (no guide on top), then the app's replay */
  if (SCRIPTED() === "none") { const g = `${ans}. Then say this, word for word: "${c.replay}"`; c.replayAt = Date.now(); c.n = G.heardN || 0; G.handed = { text: c.replay, at: Date.now() };
    if (!cancelReply("Ara's own reply to the side question: cut, one guided reply answers it", true)) G.dropAuto = Date.now(); sayWatch(c.replay, `Say this now, word for word: "${c.replay}"`); guide(g); return; } /* the retry asks for the handed words only: with the answer part again she answered twice (Kip None B2, Dec 17 15:35) */
  /* once her answer has started, the replay queues behind it (forceSay waits for her reply and its sound) */
  const seq = G.respSeq || 0, t0 = Date.now(), after = () => { if (G.saveCheck !== c || !c.cutAt || c.replayAt) return;
    if ((G.respSeq || 0) === seq && !araBusy() && Date.now() - t0 < SIDE_ANSWER_WAIT_MS) { setTimeout(after, 200); return; } replayMissed(c); };
  setTimeout(after, 200); }
function hfYesHeard(text) {
  const c = G.saveCheck; if (!V || !c || !G.hands) return false;
  // a no closes the read-back: nothing counts as a yes to it until the form is read back again (5:08 PM call, Oct 31: "No, to change something",
  // then "The amount" saved the $3 ask)
  const head = yesHead(text), k = readTurn(text), t = turnText(head); /* "Yes. Save the note, and please pass to the project team. ... it was wrong": the no words after the yes don't count */
  if (k === "no" || k === "correction" || /^(no|nope|nah)\b/.test(t) || (k !== "hold" && HF_NO.test(t))) { G.saveCheck = null; formBack(); paintCall(); act("step", `the officer's no ("${String(text).slice(0, 60)}") closed the read-back: the form is read back again before any yes saves it`); return false; }
  if (c.cutAt && (k === "hold" || k === "partial")) return false; /* "Hold on" waits for their next words */
  if (c.cutAt && c.replayAt && Date.now() - c.replayAt > REPLAY_WAIT_MS && !(G.lastLine && G.lastLine.at > c.replayAt && (!SIDE_REPLAY() || RB_Q.test(String(G.lastLine.text || ""))))) { /* with __sideReplay, Ara's side answer is no replay: only the save question is (Kip None T4 B2, mxrvkgmw) */ c.cutAt = 0; act("step", "The talked-over part was never said (nothing from Ara in 8 s): a yes counts again"); } /* Kip's None run, 9:07 PM: the yes was refused for good */
  if (c.cutAt && c.replayAt) { if (k !== "yes" && k !== "end") return false; act("step", `"${String(text).slice(0, 40)}" not taken as a yes: the app is still saying the part that was talked over`); return true; }
  if (c.cutAt && (k === "yes" || k === "other") && !cmdOf(text)) { replayMissed(c); return true; } /* their own question, a goodbye or a command is answered first */
  if (c.overQ && !c.cutAt && k === "side" && !c.sideAt && SIDE_REPLAY() && c.overQText) { c.cutAt = Date.now(); c.replay = c.overQText; } /* a side question over the closing question: answered, then the question again (Kip None B1/B3) */
  if (c.cutAt && k === "side" && !c.sideAt && SIDE_REPLAY()) { sideThenReplay(c, text); return false; }
  if (c.cutAt || (c.overQ && !hfYes(head))) { if (c.cutTold !== (c.cutAt || c.overQ)) { c.cutTold = c.cutAt || c.overQ;
      act("step", `"${String(text).slice(0, 40)}" not taken as a yes: the officer talked over the read-back`);
      guide(`The officer talked over your read-back, so it isn't confirmed and nothing is saved. Answer what they said ("${String(text).trim()}"). If they still want the form as it is, ask exactly: "${SAVE_Q}"`); }
    return false; }
  if (k === "hold" || k === "partial") { act("step", `"${String(text).slice(0, 40)}" isn't an answer (${k}): the read-back stays open`); return false; }
  /* a read-back handed to Ara that she hasn't said yet: no yes counts before it is heard (Kip None O5, Dec 17: "Save" 2 s after the hand-off, she had said only "Finishing up.") */
  if (unsaidReadBack() && (k === "yes" || k === "end")) { act("step", `"${String(text).slice(0, 40)}" not taken as a yes: Ara hasn't said the read-back yet`); return false; }
  if (k !== "yes" && !(k === "end" && hfYes(text))) return false; /* "Yes, save it. Bye." saves */
  // a short reply that isn't a yes word counts only straight after the app's own question, with nothing from Ara in between
  if (!hfYes(head)) { const last = [...(G.recent || [])].reverse().find(l => !l.startsWith("Officer: ")) || "";
    if (!RB_Q.test(last)) { act("step", `"${String(text).slice(0, 40)}" not taken as a yes: the read-back is no longer the last question`); return false; } }
  if (c.key !== V.action + JSON.stringify(readDraft()) || Date.now() - (G.hfYesAt || 0) < HF_YES_AGAIN_MS) return false;
  if (c.step === "amount" && c.askedByApp && !amountAnswered(c)) { act("step", `"${String(text).slice(0, 40)}" not taken as the amount yes: it came before the amount check was said`); return false; }
  G.hfYesAt = Date.now(); const title = ACTIONS[V.action].title, next = nextFormAsk(text); /* before the save closes the form */
  stopPlayback(); cutForAppLine(); /* whatever Ara started to say about the yes; her save_form still gets its answer (hfSave: already saved) */
  const k2 = c.step === "read" && secondYes(); if (k2) { c.step = "amount"; c.n = G.heardN; c.askedByApp = true; c.askedAt = Date.now(); paintCall(); act("step", `the officer's yes to the ${title} read-back: the app checks the amount itself`);
    forceSay(`Just to be sure, the amount is ${money(readDraft()[k2])}. Is that right?`, undefined, undefined, 0, true); return true; }
  const r = hfCommit();
  if (!r.ok) { act("step", `the officer's yes to the ${title} read-back, but it can't be saved: ${r.err}`); guide(`Not saved. Say exactly: "${REFUSE.notSaved(r.say)}" After their answer, update the draft, then read it back again.`); return true; } /* the same guidance save_form gets; never spoken as is */
  G.savedByWords = Date.now(); G.savedByWordsLine = r.force || ""; /* the spoken line only; r.say is guidance for Ara */ act("step", `the officer's yes to the read-back saved the ${title} form itself, from their words`);
  staleReadback(); /* 6:23 PM call, Oct 29: the read-back played 12 s after the save, and a fresh line repeated it */
  /* "Yes, now undo that decline." (Kip, Dec 16 8:42 PM): the yes saves, then the undo in the same breath takes it back, named */
  if (/\b(now|then|and)? ?undo (that|it|the)\b/i.test(String(head)) && voiceSave(G.lastSave)) { act("step", "The officer asked to undo it in the same breath as the yes"); G.lastSave.confirmed = true; const u = undoLastSave(G.lastSave); forceSay(u.force, u.then, undefined, 0, true); return true; }
  let then; if (next) { then = nextAsked(next); act("step", `The rest of the officer's yes asks for another form: passed to Ara ("${next.slice(0, 60)}")`); }
  if (r.force) forceSay(r.force, then, undefined, 0, true); else guide(then ? `Say in a few words that it's saved. ${then}` : r.say || `Say in a few words that it's saved, then ask "What's next?"`);
  return true;
}
// a change of mind just after a hands-free save ("Actually, Ara, I want to go back", Tiffany, Nov 29, 1 s after the save): Ara offers the undo,
// and the officer's yes to it undoes the save (the "undo" command). Once per save, within UNDO_OFFER_MS of it.
const UNDO_OFFER_MS = 15000, UNDO_Q = "I've just saved it. Do you want me to undo that, yes or no?";
const CHANGE_MIND = /\b(go back|undo|wait|hold on|hang on|that'?s (wrong|not right)|that was wrong|i didn'?t (mean|want)|not what i (meant|wanted))\b/i;
function undoOffer(text) {
  const s = G.lastSave; if (V || !G.live || !s || !s.hf || s.offered || Date.now() - s.at > UNDO_OFFER_MS || !CHANGE_MIND.test(String(text))) return false;
  s.offered = { heardN: G.heardN || 0 }; act("step", `A change of mind right after the save ("${String(text).slice(0, 50)}"): Ara offers the undo`);
  const g = `The form was saved a moment ago, and the officer's words ("${String(text).trim()}") sound like a change of mind. Ask exactly: "${UNDO_Q}"`; sayWatch(UNDO_Q, g); guide(g); return true;
}
// "undo" more than UNDO_DIRECT_MS after the save: Ara names the save and asks first (Kip's runs, Dec 16)
const UNDO_DIRECT_MS = 60000, UNDO_MS = 5 * 60e3;
const voiceSave = (s) => !!s && (s.hf || s.inCall); /* a save made in a call, not one tapped before it */
const undoable = (s) => voiceSave(s) && Date.now() - s.at < UNDO_MS;
const SAVED_NAMES = { contact: "the new contact", interaction: "the interaction report", meeting: "the meeting", task: "the task", opportunity: "the new opportunity", plan: "the planned ask",
  ask: "the ask", response: "the response", pledge: "the pledge", cultivate: "the Cultivation decision", note: "the note", participant: "the participant", stageBack: "the stage-back request",
  closeLost: "the close as lost", assign: "the assignment decision", gift: "the gift", payment: "the gift" };
function savedName(s) { const c = s.ids && s.ids.contactId != null && contactById(s.ids.contactId); return (SAVED_NAMES[s.action] || "the last save") + (c ? ` for ${nameOf(c)}` : ""); }
function undoAsk(s) {
  const mins = Math.max(1, Math.round((Date.now() - s.at) / 60000)), q = `The last save was ${savedName(s)}, ${mins === 1 ? "a minute" : mins + " minutes"} ago. Do you want me to undo that, yes or no?`;
  s.offered = { heardN: G.heardN || 0, confirm: true }; act("step", `Undo asked for ${mins} min after the save: Ara names it and asks first`);
  const g = `The officer said "undo". Ask exactly: "${q}"`; sayWatch(q, g); return g; }
// the "undo" command on a hands-free save: at once within UNDO_DIRECT_MS, naming it; later Ara names it and asks first (the "Undo" of Dec 16 took
// Elena's report from 2.5 min before, unnamed). The state before the undo is kept for "put it back" until anything else is saved.
function undoLastSave(s, more) { /* more: the officer asked for something after the undo, so Ara answers next (no floor kept) */
  if (Date.now() - s.at > UNDO_DIRECT_MS && !s.confirmed) return undoAsk(s);
  G.lastUndo = { snap: JSON.stringify(S), save: s, line: G.saves && G.saves.pop() }; undoSave(s.undo, s.said, s.ids); G.lastSave = null; whenIdle("instr"); if (!more) floorOwn("undo"); /* the app's "Undone" is the answer: no reply of Ara's after it (Kip, Dec 16: three) */
  G.lastUndo.after = S.history[0]; G.lastUndo.at = Date.now(); /* put back only while the undo is the last change (putBack) */
  return { force: `Undone: ${savedName(s)}. It's not saved. What would you like to do?`, then: SCRIPTED() === "none" ? undoThen() : undefined }; } /* only with a line handed to Ara: a scripted line's then would bring a reply of hers after the app's "Undone" */
function putBack(text) {
  const u = G.lastUndo, stale = u && (S.history[0] !== u.after || Date.now() - u.at > UNDO_MS); /* anything recorded since would be lost with the snapshot */
  if (!u || V || stale) return `The officer said "${text}", but there is no undone save to put back${V ? " while a form is open" : stale ? " (something else changed since the undo)" : ""}. Say so in one short sentence.`;
  G.lastUndo = null; S = JSON.parse(u.snap); log(`Put back after the undo: ${u.save.said}`, u.save.ids); save(); render(); if (u.line) (G.saves = G.saves || []).push(u.line);
  G.lastSave = { ...u.save, at: Date.now(), offered: null, confirmed: false };
  return `The officer asked to put back the save they undid. The app put back ${savedName(u.save)}; it is saved again. Say so in one short sentence, then ask what they'd like to do.`; }
// the officer's answer to the undo offer: yes undoes the save, no keeps it
function undoAnswer(text) {
  const s = G.lastSave, o = s && s.offered; if (!o || o.done || (G.heardN || 0) <= o.heardN || (G.lastHeard && G.lastHeard.repeat)) return false;
  if (!/do you want me to undo that, yes or no\?\s*$/i.test(String(G.lastBot || "").trim())) return false; /* only an answer after Ara asked it */
  const a = followAnswer(text); if (!a) return false; o.done = true;
  if (a === "yes") { act("step", "The officer said yes to the undo offer"); s.confirmed = true; stopPlayback(); const say = undoLastSave(s); forceSay(say.force, say.then); return true; }
  act("step", "The officer said no to the undo offer: the save stands"); guide(`The officer said "${String(text).trim()}": the save stands. Say so in a few words, then ask what they'd like to do.`); return true;
}
// after a save, the read-back that was still waiting to play (a slow line) is dropped, and Ara's late telling of it is cut when it comes
function staleReadback() {
  const rb = G.saveCheck && G.saveCheck.key ? "" : ""; const f = G.forced, t = f && f.text || "";
  if (f && /\?\s*$/.test(t) && new RegExp(SAVE_Q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$").test(t)) { clearTimeout(G.forceTimer); clearTimeout(G.forceTick); G.forced = null; guardFired("stale read-back dropped after the save"); }
  const last = (G.lastBot || "").trim(); const want = /Yes to save, or no to change something\?\s*$/.test(last) ? last : t;
  if (want && /Yes to save, or no to change something\?\s*$/.test(want)) { G.lateForced = { text: want.replace(BACK_RE, ""), said: 0, at: Date.now(), resp: G.respSeq, firstAudio: 99999, keep: true }; } /* lateForcedCheck cuts a later reply that starts with these words */
  G.staleRbAt = Date.now(); void rb;
}
function hfCommit() {
  const A = ACTIONS[V.action], before = S.history.length, action = V.action; G.hfTry = {};
  try { saveDraft(); } catch (e) { G.hfTry.msg = String(e); }
  const r = G.hfTry; G.hfTry = null; G.saveCheck = null; if (V) formBack();
  if (V && V.action === action) { paintCall(); const el = document.getElementById("draftErr"); if (r.say && !r.again) G.refused = { key: action + JSON.stringify(readDraft()), say: r.say }; return { ok: false, err: r.msg || (el && el.textContent) || "The form isn't complete.", say: r.say }; }
  S.history.slice(0, S.history.length - before).forEach(x => { x.hf = true; }); save(); render(); paintCall();
  act("step", "hands-free save: " + A.saved); return { ok: true, say: r.say, force: r.force, saved: A.saved };
}
// a form read back and waiting for the officer's yes, when Ara moves on to another form instead of calling save_form
// (Oct 25: "Yes, let's go ahead" to an interaction report's read-back became show_cultivation_decision, and the report was lost)
// Where the form process stands, in the app's own words, for a reconnect or Carry on (Carverhill, Oct 25: "always be tracking
// on our side where we are in a form process, and then when we have to reconnect, we pass Ara that context"). `where` goes into
// Ara's instructions; `ask` is the pending question, which the app asks again itself as a scripted line.
function formPosition() {
  if (!V || !ACTIONS[V.action]) return null;
  const A = ACTIONS[V.action], d = readDraft(), key = V.action + JSON.stringify(d), label = (k) => ((A.fields || []).find(f => f.k === k) || {}).label || k;
  if (G.hands && G.saveCheck && G.saveCheck.key === key) return { where: G.saveCheck.cutAt && !G.saveCheck.replayAt ? `The "${A.title}" form's read-back was cut off before the officer heard it all; the app reads it back again itself and waits for the officer's yes.` : `The "${A.title}" form has been read back in full and is waiting for the officer's yes to save it; the app asks "${SAVE_Q}" again itself.`, ask: readbackLine() };
  if (V.opt && V.opt.cur) { const st = optSteps().find(x => x.k === V.opt.cur); if (st) return { where: `The optional questions for the "${A.title}" form are at "${label(st.k)}" (the earlier ones are done); the app asks it again itself.`, ask: optQuestion(st, optWho(), V.opt.only === st.k) }; }
  if (V.choice === "saveOrOpt") return { where: `Every required field of the "${A.title}" form is in; the app asked whether to save it or add the optional details first, and asks again itself.`, ask: `That's everything the ${formName(A)} form needs. Save it, or add the optional details first?` };
  if (voiceRule(V.action).alwaysAsk === "substantive" && V.askedSubst && !V.fromVoice.has("substantive")) return { where: "Whether the interaction was substantive is still unanswered.", ask: SUBST_Q };
  const needF = (A.fields || []).filter(f => ((f.req && shownWhen(f, d)) || (voiceRule(V.action).requiredWhen || (() => []))(d).includes(f.k)) && !f.fixed && optEmpty(d[f.k])), need = needF.map(f => f.label);
  if (need.length) return { where: `The "${A.title}" form still needs: ${need.join(", ")}; the app asks for the first of those itself.`, ask: reqQuestion(V.action, needF, d) };
  // every required field is in: the form still has a question, the same one the form flow would ask next (1:14 PM call, Oct 29: an empty question here
  // made the reconnect say "Could you say that again?", and Ara guessed "that" from two forms earlier). One rule for every form.
  // (arm() puts the form in the state that question implies; only the caller that actually asks it calls arm, the status readers don't)
  if (voiceRule(V.action).alwaysAsk === "substantive" && !V.fromVoice.has("substantive")) return { where: "The interaction report still needs to know whether it was substantive; that question is pending.", ask: SUBST_Q, arm: () => { V.askedSubst = true; } };
  if (nextMissing(d, V.target)) return { where: `The "${A.title}" form needs its next step; the app asks its own next-step question itself. After the answer, call the draft tool with nextStep and nextDue in the officer's words.`, ask: nextQuestion(d, V.target), arm: () => { if (!V.nextQ) setNextQ(nextOffer(d, V.target) ? "offer" : "own"); } };
  if (!V.askedOptional && !formIs("optional") && optSteps().length > 1) return { where: `Every required field of the "${A.title}" form is in; the app asks whether to save it or add the optional details first, itself.`, ask: `That's everything the ${formName(A)} form needs for ${optWho()}. Save it, or add the optional details first?`, arm: () => { V.askedOptional = true;
      V.opt = { done: [] }; formEvent("FORM_OPTIONAL");
      V.choice = "saveOrOpt"; } };
  if (G.hands && !voiceRule(V.action).noVoiceSave) return { where: `Every required field of the "${A.title}" form is in; the app reads it back itself and waits for the officer's yes to save it.`, ask: readbackLine(), arm: () => { G.saveCheck = { key, step: "read", n: G.heardN || 0 }; formEvent("FORM_READBACK"); paintCall(); } };
  return { where: `Every required field of the "${A.title}" form is in; the app says so itself and asks the officer to check the draft and tap "${A.saveLabel}".`, ask: `Everything required is in on the ${formName(A)} form. Check the draft and tap "${A.saveLabel}", or tell me what to change.` };
}
// where we are, said before a pending question when the line comes back (Carverhill, 1:14 PM call Oct 29: "she needs to repeat what we were working on")
// where we are, for the line after a drop with no question pending (Carverhill's 10:36 AM call, Oct 30: "after a long pause or connectivity drop she always needs
// to explain what we were doing, not just say what do you want to do"): the open form and its question; else the last save (10 minutes) and its next step;
// else the contact on screen and their next step; else nothing started yet. Said by Ara herself (reconnectBy "ara", checked and retried) or by the app ("app").
function whereWeAre() {
  const fp = typeof formPosition === "function" ? formPosition() : null;
  if (fp && fp.ask) return { kind: "form", line: `${formIntro()} ${fp.ask}`.trim(), who: V.target && V.target.contact ? V.target.contact.first : (readDraft().first || ""), q: lastQuestionOf(fp.ask) };
  const ls = G.lastSaved, declined = !!(ls && ls.declined), stepOnly = (line) => line.endsWith(NEXT_Q) ? line.slice(0, -NEXT_Q.length) + " " + NEXT_NO_Q : line; /* the officer said no to that next step: it is still named, the yes-or-no question isn't asked again (Carverhill, Nov 1: "repeat what was just done and recommend the next step") */
  if (ls && ls.nextLine && Date.now() - ls.at < 600000) { const n = declined ? stepOnly(ls.nextLine) : ls.nextLine; return { kind: "saved", line: `${G.savedLine}. ${n}`, who: ls.contactId ? (ls.who || "").split(" ")[0] : "", q: lastQuestionOf(n) }; }
  const f = typeof focusContact === "function" ? focusContact() : null;
  if (f) { const n = declined && ls.contactId === f.id ? stepOnly(nextStepLine(f)) : nextStepLine(f); return { kind: "focus", line: `We were on ${f.first}. ${n}`, who: f.first, q: lastQuestionOf(n) }; }
  return { kind: "none", line: `We hadn't started anything yet. ${NEXT_NO_Q}`, who: "", q: NEXT_NO_Q };
}
// A plain yes or "save" again within SAVE_ECHO_MS of a save by the officer's words, with no form open (Kip All T7, Dec 18 14:13 and 14:16 UTC: a
// stray "Save" 1.4 s after the yes cut the app's "Decision recorded..." line and Ara answered it, "It's already saved"): the save answered it.
// Ara's reply to it is dropped, and the part of the app's save line it talked over is said again, once, in the line's own words.
// Behind the __echoYes window toggle, "on" (one change, one path first: A/B on All T7).
const ECHO_YES = () => window.__echoYes === "on", ECHO_DROP_MS = 1500; /* Ara's reply to the officer's words starts within about a second */
function echoYes(text, cut) {
  if (!ECHO_YES() || V || !G.savedByWords || Date.now() - G.savedByWords > SAVE_ECHO_MS || turnText(text).split(" ").length > 3 || readTurn(text) !== "yes") return false;
  const line = G.savedByWordsLine || "", cutLine = !!cut && cut.at > G.savedByWords && lineStart(sameWords(cut.line), sameWords(line)), waiting = !!line && (G.pendingForce === line || (G.forced && G.forced.text === line));
  if (!line || !(cutLine || waiting)) return false; /* the save line played to its end: a yes now answers its question */
  if (G.lastHeard && G.lastHeard.repeat) return true;
  act("step", `"${String(text).slice(0, 30)}" right after the save: the same yes, already answered`);
  const q = /\?\s*$/.test(line) ? lastQuestionOf(line) : "", again = cutLine && cut.left > 1 && G.echoFor !== G.savedByWords ? [missedPart(line, q, cut.left), q].filter(Boolean).join(". ").replace(/\.\s*\./g, ".") : "";
  if (again) { G.echoFor = G.savedByWords; act("step", `The repeated yes talked over the save line (${cut.left.toFixed(1)} s left): the app says that part again`); }
  clearTimeout(G.echoTimer); G.echoAgain = again;
  if (araIs("generating", "playing") && !G.asked && !appLineAtRisk()) { cancelReply("Ara's reply to the repeated yes: dropped (the save already answered it)"); echoReplay(); }
  else { G.dropEcho = Date.now(); G.echoTimer = setTimeout(() => { G.dropEcho = 0; echoReplay(); }, ECHO_DROP_MS); } /* her reply to it, if one comes, is dropped first */
  return true; }
function echoReplay() { clearTimeout(G.echoTimer); const t = G.echoAgain; G.echoAgain = ""; if (t && G.live) forceSay(t, undefined, undefined, 0, true); }
const lastQuestionOf = (s) => { const q = (String(s || "").match(/[^.?!]*\?/g) || []).pop(); return (q || String(s || "")).trim(); };
function formIntro() { if (!V || !ACTIONS[V.action]) return ""; const A = ACTIONS[V.action], who = V.target && V.target.contact ? V.target.contact.first : V.action === "contact" ? (readDraft().first || "") : ""; return `We're on the ${formName(A)}${who ? " for " + who : ""}.`; }
// "What fields are left?": the app answers with the list itself, in one scripted line (Jacqueline's call, Oct 27: Ara's answer was vague)
function fieldsLeft() {
  const A = ACTIONS[V.action], d = readDraft(), fields = (A.fields || []).filter(f => !f.fixed && f.type !== "bool" && shownWhen(f, d));
  const req = fields.filter(f => f.req && fieldBlank(f, d[f.k])).map(f => f.label.toLowerCase()), opt = fields.filter(f => !f.req && fieldBlank(f, d[f.k])).map(f => f.label.toLowerCase());
  if (oppNeedsCampaign(V.action, d)) req.push("the campaign");
  if (voiceRule(V.action).alwaysAsk === "substantive" && !V.fromVoice.has("substantive")) req.push("whether it was substantive");
  const list = (xs) => xs.join(", ").replace(/, ([^,]*)$/, " and $1"), title = formName(A);
  if (req.length) return { force: `Still needed on the ${title} form: ${list(req)}.${opt.length ? ` Optional, if you want them: ${list(opt)}.` : ""}`, then: `The app just listed what the form still needs. Now ask for the first one, ${req[0]}, in one short question.` };
  const pending = formPosition(); // the optional questions or a read-back may be waiting on an answer
  return { force: `Everything required is in on the ${title} form.${opt.length ? ` You could still add ${list(opt)}.` : ""} ${pending && pending.ask ? pending.ask : G.hands ? "Say save when you're ready, or tell me what to change." : `Check the draft and tap "${A.saveLabel}", or tell me what to change.`}` };
}
function hfSettlePending() {
  const c = G.saveCheck; if (!V || !c || !G.hands || c.key !== V.action + JSON.stringify(readDraft())) return null;
  const title = ACTIONS[V.action].title, heard = (G.heardN || 0) > c.n ? G.lastHeard : null;
  if (!heard || !hfYes(heard.text) || (c.step === "read" && secondYes())) return { saved: false, title };
  act("step", `The officer's yes to the read-back saved the ${title} form before the next one opened`);
  const r = hfCommit(); return { saved: r.ok, title, err: r.err, say: r.say, line: r.saved };
}
// hands-free saves wait in Needs attention until the officer has looked at them
const hfUnchecked = () => S.history.filter(x => x.hf && !x.hfChecked);
// the save in words that start with whose it was, e.g. "George Bertie's capacity rated B ($100k to $250k)"
function hfLine(x) {
  const c = contactById(x.contactId), t = x.text || ""; if (!c) return t;
  const who = `${c.first} ${c.last}`, lc = t.charAt(0).toLowerCase() + t.slice(1);
  if (/^Contact added/.test(t)) return `${who} added as a contact${t.slice(13)}`;
  if (/^(Capacity|Ally|Do Not Contact|Task|Interaction report|Planned ask|Meeting)\b/.test(t) || / changed from /.test(t)) return `${who}'s ${lc}`;
  return `${who}: ${t}`;
}
// where to correct a hands-free save: the edit form when there is one, otherwise the record it belongs to
function hfFix(x) {
  const c = contactById(x.contactId), o = x.oppId ? oppById(x.oppId) : null, t = x.text || "";
  if (!c) return null;
  const base = { contact: c.id, screen: "contact" }, who = `${c.first} ${c.last}`;
  if (/^Interaction report/.test(t)) { const i = S.interactions.find(i => i.contactId === c.id && i.kind !== "ask" && t.startsWith(`Interaction report: ${i.type}, ${fmtDate(i.date)}`))
    || S.interactions.find(i => i.contactId === c.id && i.kind !== "ask");
    if (i) return { ...base, form: "editInteraction", item: i.id, label: `Edit ${who}'s interaction report` }; }
  if (/^Task (added|edited)/.test(t)) { const k = S.tasks.find(k => k.contactId === c.id && !k.done && t.includes(k.text)) || S.tasks.find(k => k.contactId === c.id && !k.done);
    if (k) return { ...base, form: "editTask", item: k.id, label: `Edit ${who}'s task` }; }
  if (/^(Ask planned|Planned ask edited)/.test(t) && o && o.asks.some(a => a.status === "Planned")) return { ...base, opp: o.id, screen: "opp", form: "editPlan", label: `Edit the planned ask: ${o.name}` };
  if (o) return { ...base, opp: o.id, screen: "opp", label: `Open the opportunity: ${o.name}` };
  if (/^Meeting scheduled/.test(t)) return { ...base, label: `Open ${who}` };
  return { ...base, form: "editContact", label: `Edit ${who}'s contact` };
}
function hfCheckModal() {
  const xs = hfUnchecked(), h = document.getElementById("modal"); if (!xs.length) return;
  h.innerHTML = `<div class="scrim center"><div class="wmodal" role="dialog" aria-modal="true" aria-labelledby="hfTitle">
    <h2 id="hfTitle">Check your hands-free saves</h2>
    <p>${esc(botName())} saved these while you were hands-free. If one is wrong, tap the link under it to fix it. A gift or pledge is corrected by the Chief Gift Officer.</p>
    <div class="hf-list">${xs.map((x, n) => { const f = hfFix(x);
      return `<div class="row"><div class="t" style="font-size:14px">${esc(hfLine(x))}<div class="s">${new Date(x.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</div>${f ? `<button type="button" class="hf-fix" data-hf="${n}">${esc(f.label)} <span aria-hidden="true">›</span></button>` : ""}</div></div>`; }).join("")}</div>
    <button class="btn blue" id="hfOk">They're right</button><button class="btn quiet" id="hfX">Not now</button></div></div>`;
  document.getElementById("hfX").onclick = () => { h.innerHTML = ""; };
  h.querySelectorAll("[data-hf]").forEach(b => { b.onclick = () => { const f = hfFix(xs[+b.dataset.hf]); if (!f) return; h.innerHTML = "";
    if (f.contact) S.sel.contact = f.contact; if (f.opp) S.sel.opp = f.opp; S.at = { s: "hfcheck", id: null }; /* Back returns to this check */ go(f.screen); if (f.form) { openForm(f.form, f.contact, f.item); if (V) G.hfForm = true; } }; });
  document.getElementById("hfOk").onclick = () => { xs.forEach(x => { x.hfChecked = true; }); save(); h.innerHTML = ""; render(); toast("Hands-free saves checked"); };
}
