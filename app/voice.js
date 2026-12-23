"use strict";
// Citizens VCRM demo: the conversation with Ara (xAI Grok voice). Loaded in order by the page; all files share one scope.
/* ---------- Grok conversation ---------- */
const S_DATE = { type: "string", description: "YYYY-MM-DD, e.g. 2026-12-01. Work it out from what the officer says, using today's date" };
// spoken dates can arrive as "December 1", "12/1/2026" or "2026-12-1"; turn them into YYYY-MM-DD (a date with no year is the next one to come)
// did the officer just give a capacity rating? (their last few lines, as transcribed)
const NATO = "alpha alfa bravo charlie delta echo foxtrot golf hotel india juliet juliett kilo lima mike november oscar papa quebec romeo sierra tango uniform victor whiskey whisky xray x-ray yankee zulu".split(" ");
// "T as in Tom", "D like David" and NATO words (Tango Uniform Delta) count as spelled letters
function spellPrep(t) {
  t = String(t).replace(/\b([a-z])\s+(?:as in|like|for)\s+[a-z]+\b/gi, "$1");
  const words = t.split(/\s+/); if (words.filter(w => NATO.includes(w.toLowerCase().replace(/[^a-z-]/g, ""))).length >= 3) t = words.map(w => NATO.includes(w.toLowerCase().replace(/[^a-z-]/g, "")) ? w.replace(/[^a-z]/gi, "").charAt(0).toUpperCase() : w).join(" ");
  return t;
}
const spellOut = (w) => String(w).replace(/[^A-Za-z'-]/g, "").toUpperCase().split("").join(" ");
// letters the officer spelled out ("T U D Z I N", "K-A-T-H"), joined into words, from their last few lines; the s of "it's" is not a letter (Oct 24: "it's J B" became SJB)
function spelledWords() {
  const lines = (G.recent || []).filter(l => l.startsWith("Officer: ")).slice(-1).map(l => l.slice(9));
  const out = []; lines.forEach(t => (spellPrep(t).match(/(?<![A-Za-z'’])(?:[A-Za-z][.,-]?\s+){2,}[A-Za-z]\b\.?/g) || []).forEach(m => { const w = m.replace(/[^A-Za-z]/g, ""); if (w.length >= 3) out.push(w); }));
  return out;
}
const SAVE_ECHO_MS = 8000; // a "yes" or "save it" repeated within this of a hands-free save is the same answer, not a new turn
function officerRated() { if (ratedIn(officerLines(3), askedBefore(1))) return true; const last = officerLines(1)[0] || ""; return /^[a-e][.!]?$/.test(last.trim()) && /\b(rating|capacity|a through e|a to e)\b/.test(askedBefore(1)); } /* a letter alone answers the rating question (Oct 28) */ // the matcher lives in validate.js (Oct 28 tidy-up); this wrapper serves set_capacity_rating
// a date Ara filled that the officer never said outright ("next Tuesday", "in two weeks", "Friday"): the form marks it Check this, as the guide does (Carverhill, Dec 11)
const NUM_WORD = "\\d{1,2}(st|nd|rd|th)?|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|fourteenth|fifteenth|sixteenth|seventeenth|eighteenth|nineteenth|twentieth|thirtieth|twenty|thirty|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen";
const dateOutright = () => { const m = MONTHS.join("|"); return new RegExp(`\\b(${m})[a-z]*\\.?\\s+(the\\s+)?(${NUM_WORD})\\b|\\b(the\\s+)?(${NUM_WORD})\\s+(of\\s+)?(${m})[a-z]*\\b|\\b(0?[1-9]|1[0-2])/(0?[1-9]|[12]\\d|3[01])\\b`); };
function noteWorkedOutDates(keys) {
  const dates = new Set(ACTIONS[V.action].fields.filter(f => f.type === "date").map(f => f.k)), words = officerLines(1).join(" "); /* the line that gave this date, not an earlier one */
  const outright = dateOutright().test(words), today = /\btoday\b/.test(words);
  V.worked = Object.assign({}, V.worked);
  keys.filter(k => dates.has(k)).forEach(k => { const v = V.data[k]; if (outright || (today && v === todayISO())) delete V.worked[k]; else V.worked[k] = v; });
}
// the officer's last words turn texting on or off ("texting is permitted", "you can text him", "no texts"), or null if they didn't mention texting
function officerSaidTexting() {
  const t = (officerLines(1)[0] || "");
  if (!/\btext(s|ing|ed)?\b/.test(t)) return null;
  if (/\b(no|not|don't|do not|never|shouldn't|can't|cannot|off)\b/.test(t)) return false;
  return /\b(permit|permitted|allow|allowed|ok|okay|fine|yes|can|should|turn on|on|check|tick|agreed|sure)\b/.test(t) ? true : null;
}
// the officer said there is no email ("she has no email"): Ara says a contact can't be saved without one (Dec 12; Oct 27 spoken run: Ara asked again after "No email")
function officerSaidNoEmail() { // their last two lines: the one that said so and, at most, the one after it
  const lines = (G.recent || []).filter(l => l.startsWith("Officer: ")).slice(-2).map(l => l.slice(9).toLowerCase().replace(/[’‘]/g, "'"));
  const re = /\b(no|not|without|doesn't have|does not have|don't have|do not have|hasn't got|has no|have no|haven't got|isn't on|not on|never gave( me)?|didn't give( me)?)\s+(an? |any |the |his |her |their )?(e-?mail( address)?)\b/;
  return lines.some(t => re.test(t));
}
// seven or more digits in the officer's last line, said as figures or words ("two zero eight, five five five..."): a phone number the tool call should carry
function officerSaidDigits() {
  const t = (officerLines(1)[0] || "");
  const w = { zero: "0", oh: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9" };
  const digits = t.split(/[^a-z0-9]+/).map(x => /^\d+$/.test(x) ? x : w[x] !== undefined ? w[x] : "").join("");
  return digits.length >= 7 ? digits : "";
}
// the voice model sometimes never sends an interaction's summary (seen Oct 24: twelve tries, same fields each time): when Ara has just asked what was talked about, take the officer's answer
function officerSummary() {
  const r = G.recent || []; let i = r.length - 1; while (i >= 0 && !r[i].startsWith("Officer: ")) i--; if (i < 1) return null;
  const said = r[i].slice(9).trim(), asked = r.slice(0, i).reverse().find(l => !l.startsWith("Officer: ")) || "";
  if (!/talk(ed)? about|gist|summar|discuss|what happened|how did (it|the \w+) go|what came up|cover/i.test(asked) || said.split(/\s+/).length < 4 || /\?$/.test(said)) return null;
  let t = said; for (let k = 0; k < 3; k++) t = t.replace(/^(uh|um|er|so|well|okay|ok|yeah|yes|oh)\b[,.]?\s*/i, "");
  t = t.replace(/,?\s+(uh|um|er),?\s+/gi, " ").trim(); if (!t) return null;
  t = t.charAt(0).toUpperCase() + t.slice(1); return /[.!?]$/.test(t) ? t : t + ".";
}
// an ask's answer said in everyday words ("he handed me the check"): Grok left it out and the form showed Awaiting (seen Oct 24)
function officerResponse() {
  const t = (officerLines(1)[0] || "");
  if (/\b(no|not|didn't|declined|turned (me|us|it) down|passed)\b/.test(t)) return null;
  return /\b(handed (me|us|over)|gave (me|us) (a|the|his|her|their) check|wrote (me |us )?(a|the) check|said yes|agreed|accepted|committed|he's in|she's in|they're in|yes to)\b/.test(t) ? "Accepted" : null;
}
// the last few officer lines, newest last, and the line Ara said just before the officer's latest
/* the officer's own words about ending the call; the ambiguous ones only as the whole end of a line ("that's it" also skips an optional field, "I'm done with this contact" is a cancel) */
const END_WORDS = /\b(good ?bye|bye|hang up|end the (call|conversation)|stop (the call|for (now|today|the day)|here|now|talking|listening)|let'?s ((just|actually|go ahead and|maybe) )*stop(?! by\b)|(i|we) (have to|gotta|got to|need to) (go|run)|take care|catch you later|signing off|that will do|that'?s enough|enough for (now|today)|(good|done|finished|all set|enough) for (now|today|the day))\b|\b(that'?s (all|it)|that is good|(i'?m|we'?re|all) (done|good|all set|finished)|(we|i) can be done|call it a day|(let'?s )?wrap (it|things) up|let'?s wrap up)( for (now|today|the day))?([,.!]? (thanks|thank you))?[.!]?$|\b(talk (to you )?later|see you( later| soon| then)?|nothing else[,.!]? (thanks|thank you))[.!]?$/; /* "good / done for today" anywhere in the line, a thank-you after it or not (Carverhill's 4:29 PM call, Nov 13); "let's actually stop for today" (Carverhill's 11:29 AM call, Dec 18) */
function araLines(n = 3) { return (G.recent || []).filter(l => !l.startsWith("Officer: ")).slice(-n).map(l => l.replace(/^[^:]+: /, "")).join(" "); } /* Ara's last n lines, whoever spoke between them */
function officerLines(n = 4) { return (G.recent || []).filter(l => l.startsWith("Officer: ")).slice(-n).map(l => l.slice(9).toLowerCase().replace(/[’‘]/g, "'")); }
function askedBefore(n = 1) { const r = G.recent || [];
  let i = r.length - 1;
  while (i >= 0 && !r[i].startsWith("Officer: ")) i--;
  if (i < 1) return "";
  const ara = [];
  for (let j = i - 1; j >= 0 && ara.length < n; j--) { if (r[j].startsWith("Officer: ")) break;
    ara.unshift(r[j].replace(/^[^:]+: /, "")); } /* without the speaker ("Ara: Type: In person" made the first listed option "ara type in person") */
  return ara.join(" ").toLowerCase(); } // the last n things Ara said before the officer's latest line (Oct 25: "...move to Cultivation." then "Want to do that now?" came as two lines)
// which words in the officer's own lines ask for each form (a new form opens only on their word, Oct 25: Ara opened the ask-result form unasked after a save)
const FORM_WORDS = {
  contact: /\b(contact|person|someone|somebody|new (guy|woman|man|donor|investor)|add (him|her|them)|met (a|someone)|prospect)\b/,
  editContact: /\b(change|edit|update|fix|correct|wrong|rename|spell|email|mobile|phone number|address|texting|flag|ally|do not|capacity|rating)\b/,
  interaction: /\b(met|meeting|meet|talked|spoke|speak|call(ed)?|conversation|interaction|report|log|visit(ed)?|lunch|coffee|dinner|breakfast|event|party|email(ed)?|caught up|ran into|saw|chat(ted)?)\b/,
  editInteraction: /\b(change|edit|update|fix|correct|wrong|report|interaction|summary)\b/,
  meeting: /\b(schedule|set up|book|calendar|meeting|invite|appointment|get together)\b/,
  task: /\b(task|remind|to-do|todo|follow[- ]?up|reminder|note to)\b/,
  editTask: /\b(change|edit|update|fix|correct|wrong|task|due|move it|push|postpone|done)\b/,
  opportunity: /\b(opportunit)/,
  note: /\bnotes?\b/, closeLost: /\b(lost|close it|close (the|this|her|his))\b/, assign: /\b(accept|declin|assign|turn (it |this )?down|take (it|this) on)/, /* by voice since Dec 16 */
  plan: /\b(plan|planned|ask planning|planning|add (an |a |the )?ask|an ask)\b/, /* "let's go add an ask" was refused on the Oct 26 drive */
  editPlan: /\b(change|edit|update|fix|correct|wrong|plan|planned|amount|date)\b/,
  ask: /\b(ask|asked|asking|response|answer|accepted|declined|countered|said yes|said no|turned|agreed|proposal|pitch|result|outcome)\b/,
  response: /\b(response|answer|answered|accepted|declined|countered|said yes|said no|turned|agreed|heard back|got back|wrote back|called back|came back|decision|decided|result)\b/,
  pledge: /\b(pledge|promise|commit)/,
  cultivate: /\b(cultivat|move (him|her|them|it)|defer|ready|qualif)/,
  gift: /\b(gift|check|cheque|donat|gave|give|money|payment|paid|received|wire|cash|credit card|stock|contribution)\b/,
  payment: /\b(payment|paid|pay|check|cheque|money|received|installment|gift|wire|cash)\b/,
};
const NEW_ENTRY = /\b(another|new|second|also|now log)\b/; /* the same form again from the turn that saved it: only with words that ask for a new one */
function formAskedFor(action) {
  const re = FORM_WORDS[action]; if (!re || !G.live) return true;
  if (!(G.lastSaved && Date.now() - G.lastSaved.at < 120000)) return true; // the rule bites where the problem was: moving on to another form right after a save
  const since = G.lastSaved.action === action ? Math.max(0, (G.heardN || 0) - (G.lastSaved.n || 0)) : 3; /* the same form again: only words said after its save count (Pat #48/#49: an Interaction report saved twice from the words before the save) */
  if (!since && (G.heardN || 0) > 0) { const t = officerLines(1)[0] || ""; return re.test(t) && NEW_ENTRY.test(t); } /* only the turn that saved it, and only if it asked for a new one ("Yes. Now log another interaction for Bob"); its own words ("Yes. Call him on Friday about the donation", Pat #50: 9 Interaction reports saved twice) are no ask; no officer words at all (a tap, a check) keeps the old rule */
  const ls0 = officerLines(Math.min(3, since || 3)).map(t => t.replace(/\bcontinue cultivation\b/g, "")) /* the outcome "Interested, continue cultivation" is no ask for the Cultivation form (Dec 12) */.filter(t => !/^((turn on |switch on |start |use )?(hands ?free|driving)( mode)?( on)?|(i'm|i am) driving( now)?)[.!]?$/.test(t.trim())), AYT = (t) => HEARD_WORDS.test(t) && t.split(/\s+/).length <= 6; /* heard.js's check-in words, a short line only */
  if (!ls0.length) return true; // nothing said yet (or only "I'm driving"): a tap or typed flow
  const ls = ls0.filter(t => !AYT(t.trim())); if (!ls.length) return false; /* nor "Are you there?" (Pat #49: a 23-minute loop): only that since, no request */
  if (ls.some(t => re.test(t))) return true;
  if (ls[ls.length - 1].split(/\s+/).length > 4 && !hfYes(ls[ls.length - 1]) && !/^(no|nope|nah|yes|yeah|yep|sure|ok|okay|please|go ahead|do it|let's do (it|that)|that's (right|fine|it))\b/.test(ls[ls.length - 1])) return true; /* a sentence of their own is a request, whatever words it uses (Oct 29 phrase-list review: "Let's do the same for Bob") */
  if (G.copyHeardN === (G.heardN || 0)) return false; /* only a copy of their earlier words came since Ara's line: no yes to it yet (copyAfterAra) */
  const last = ls[ls.length - 1], a0 = askedBefore(2) + " " + ((G.recent || []).filter(l => !l.startsWith("Officer: ")).slice(-1)[0] || "").toLowerCase(),
    a = /the next step|do that now/.test(a0) && G.lastSaved && G.lastSaved.nextLine ? G.lastSaved.nextLine.toLowerCase() : a0; /* a yes to the next-step offer is a yes to that step only, not to the save line before it ("Sounds like a good meeting! Interaction report saved...", Pat #50 11#4, 14#4, 15#2) */ /* a yes to the step offer asked again without its step ("That was already saved. Do you want to do that now?"): the step is the one the save line named (Oct 31, Patient Pat: refused as "the officer hasn't asked for the form") */ // a yes to Ara offering that form counts; a yes to "shall I save it?" doesn't, even when the read-back names the form
  return (hfYes(last) || /^(yes|yeah|yep|sure|ok|okay|please|go ahead|let's|lets|do it)\b/.test(last)) && re.test(a) && !/shall i save|save it\?|save it, or change|yes to save|is that (right|correct)|ok to save|ready to save/.test(a0);
}
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
function normDate(v) {
  if (v == null || v === "") return null; const t = String(v).trim().toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, "$1").replace(/,/g, " ").replace(/\s+/g, " ");
  const iso = (y, m, d) => { if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null; if (!y) { y = +todayISO().slice(0, 4); if (`${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` < todayISO()) y++; } if (y < 100) y += 2000;
    const out = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`; return isNaN(new Date(out + "T12:00:00")) ? null : out; };
  let m;
  if ((m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return iso(+m[1], +m[2], +m[3]);
  if ((m = t.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/))) return iso(m[3] ? +m[3] : 0, +m[1], +m[2]);
  if ((m = t.match(/^(?:[a-z]+ )?([a-z]{3})[a-z]*\.? (\d{1,2})(?: (\d{4}))?$/)) && MONTHS.includes(m[1])) return iso(m[3] ? +m[3] : 0, MONTHS.indexOf(m[1]) + 1, +m[2]);
  if ((m = t.match(/^(\d{1,2}) ([a-z]{3})[a-z]*(?: (\d{4}))?$/)) && MONTHS.includes(m[2])) return iso(m[3] ? +m[3] : 0, MONTHS.indexOf(m[2]) + 1, +m[1]);
  if (t === "today") return todayISO(); if (t === "tomorrow") return addDays(todayISO(), 1);
  return null;
}
// Ara named no rating, or one the app doesn't know: she asks which
const rateQ = (who) => rangesHeard() ? `What's ${who}'s capacity rating, A to E?` : `What's ${who}'s capacity rating? ${CAP_RANGES}`; // the ranges in full unless they were heard in the last two minutes (Oct 30)
function askRating(callId, who) { toolReply(callId, { ok: false, error: "The officer hasn't named a rating; the app is asking them. After the answer, call the tool again with it.", ask_exactly: rateQ(who || "this contact") }); }
const FOR = { contact_name: { type: "string", description: "Full name of the contact this is for, as the officer said it" } };
const TOOLS = [
  { action: "contact", name: "show_contact_draft", description: "Show a new Contact draft. A contact needs an email address; the mobile is optional.", req: ["first", "last"], props: {
    first: { type: "string" }, last: { type: "string" }, email: { type: "string", description: "Written as a real address" }, mobile: { type: "string", description: "Formatted like (555) 010-0142" },
    permEmail: { type: "boolean", description: "Default true" }, permCalls: { type: "boolean", description: "Default true" }, permText: { type: "boolean", description: "Default false" },
    ally: { type: "boolean", description: "Ally - Do Not Solicit: true only if the officer says this person must not be asked for a gift" }, dnc: { type: "boolean", description: "Do Not Contact: true only if the officer says the person asked not to be contacted" },
    permSource: { type: "string", description: "Only when texting is permitted: how they agreed to texts, e.g. told Dana Rivera in person at the Spring Gala, Oct 17" }, howMet: { type: "string", description: "One short sentence: where they met and any interest" },
    capacity: { type: "string", enum: Object.keys(CAPACITY), description: "Set this whenever the officer names a rating or a dollar range for this person (say the letter, A to E). Leave it out if they say no or don't name one; never guess: " + CAPACITY_LIST } } },
  { action: "editContact", name: "show_contact_edit_draft", description: "Change details of an EXISTING contact (name, email, mobile, permissions, texting, how met, texting permission source (only when texting is on), Ally - Do Not Solicit, Do Not Contact, capacity rating). Send only the fields that change; the edit form opens with the rest filled in from the record, and the officer taps Save changes.", req: ["contact_name"], props: Object.assign({}, FOR, {
    first: { type: "string" }, last: { type: "string" }, email: { type: "string", description: "Written as a real address" }, mobile: { type: "string", description: "Formatted like (555) 010-0142" },
    permEmail: { type: "boolean" }, permCalls: { type: "boolean" }, permText: { type: "boolean" }, ally: { type: "boolean" }, dnc: { type: "boolean" },
    permSource: { type: "string", description: "Only when texting is permitted: how they agreed to texts" }, howMet: { type: "string" }, capacity: { type: "string", enum: Object.keys(CAPACITY), description: "Only if the officer gives one: " + CAPACITY_LIST } }) },
  { action: "editInteraction", name: "show_interaction_edit_draft", description: "Change a SAVED interaction report (date, type, summary, substantive, outcome). Send only what changes; the edit form opens filled in from the report, and the officer taps Save changes. Not for recorded asks: only the Chief Gift Officer corrects those. To change an existing next step, edit its task. Marking a report substantive needs a new next step and its due date (nextStep, nextDue), which creates one task.", req: ["contact_name"], props: Object.assign({}, FOR, {
    which_date: { type: "string", description: "YYYY-MM-DD date of the report to change, if the officer names one; leave out for the latest" }, date: S_DATE, meetingType: { type: "string", enum: MEET_TYPES }, summary: { type: "string" }, substantive: { type: "boolean" }, outcome: { type: "string", enum: OUTCOMES }, nextStep: { type: "string", description: "Only when marking it substantive: the next step" }, nextDue: S_DATE }) },
  { action: "editTask", name: "show_task_edit_draft", description: "Change a SAVED open task's wording or due date. Send only what changes; the officer taps Save changes. To mark it done, waiting or in progress use set_task_status instead.", req: ["contact_name"], props: Object.assign({}, FOR, {
    which: { type: "string", description: "A few words from the task's current text, so the right one is found" }, text: { type: "string", description: "The new wording" }, due: S_DATE }) },
  { action: "editPlan", name: "show_ask_plan_edit_draft", description: "Change the PLANNED ask on a contact's open opportunity (entity, campaign, planned ask date, amount, ask type, participants) before the ask is made. Send only what changes; the officer taps Save changes. A recorded ask, pledge, gift or payment can't be changed: only the Chief Gift Officer or an administrator corrects them.", req: ["contact_name"], props: Object.assign({}, FOR, {
    fund: { type: "string", enum: FUNDS }, campaign: { type: "string" }, plannedDate: S_DATE, amount: { type: "number" }, askType: { type: "string", enum: ASK_TYPES }, participants: { type: "string" } }) },
  { action: "interaction", name: "show_interaction_draft", description: "Show an Interaction report draft for a held meeting or call with a contact, with one next step. The summary goes in the form's Notes.", req: ["contact_name", "date", "meetingType", "summary"], props: Object.assign({}, FOR, {
    date: S_DATE, meetingType: { type: "string", enum: MEET_TYPES, description: "How it happened: In person, Phone call or Video call (Event or Email if the officer says so)" }, summary: { type: "string", description: "1-3 sentences, past tense" },
    substantive: { type: "boolean", description: "True when the interaction advanced the relationship with the person; emails and research notes are not substantive" },
    outcome: { type: "string", enum: OUTCOMES, description: "Pick from this list only; leave out if the officer didn't say" },
    nextStep: { type: "string" }, nextDue: S_DATE }) },
  { action: "meeting", name: "show_meeting_draft", description: "Show a Schedule a meeting draft for a FUTURE meeting with a contact. Its button opens the officer's Google Calendar with the meeting filled in. (A meeting that already happened is show_interaction_draft.)", req: ["contact_name", "date", "time"], props: Object.assign({}, FOR, {
    date: S_DATE, time: { type: "string", description: "Start time, 24-hour HH:MM, e.g. 14:00" }, duration: { type: "string", enum: DURATIONS },
    meetingType: { type: "string", enum: MEETING_FORM_TYPES }, location: { type: "string" }, notes: { type: "string" }, title: { type: "string", description: "Leave out unless the officer names it" } }) },
  { action: "task", name: "show_task_draft", description: "Show a new Task draft for a contact, optionally filed on their open opportunity.", req: ["contact_name", "text"], props: Object.assign({}, FOR, {
    text: { type: "string", description: "What to do, as a short imperative, e.g. Send Ruth the annual report" }, due: S_DATE,
    onOpp: { type: "boolean", description: "True if the officer wants the task on the contact's opportunity (or is looking at it); false for the contact only" } }) },
  { action: "opportunity", name: "show_opportunity_draft", description: "Show a new Opportunity draft for a contact.", req: ["contact_name"], props: Object.assign({}, FOR, {
    fund: { type: "string", enum: FUNDS, description: "The entity receiving the money" }, campaign: { type: "string", enum: CAMPAIGNS, description: "Campaign of interest. Must suit the entity: National, or the entity's own state. " + ENTITY_RULE }, potential: { type: "number", description: "Dollars" }, notes: { type: "string" } }) },
  { action: "plan", name: "show_ask_plan_draft", description: "Show a planned Ask draft (Add planned ask) on the contact's open opportunity.", req: ["contact_name", "fund", "campaign", "plannedDate", "amount"], props: Object.assign({}, FOR, {
    fund: { type: "string", enum: FUNDS, description: "The entity receiving the money" }, campaign: { type: "string", enum: CAMPAIGNS, description: "Must suit the entity: National, or the entity's own state. " + ENTITY_RULE }, plannedDate: S_DATE, amount: { type: "number" },
    askType: { type: "string", enum: ASK_TYPES }, participants: { type: "string" } }) },
  { action: "ask", name: "show_ask_result_draft", description: "Show the Interaction report for the meeting where an ask was made, with the investor's response.", req: ["contact_name", "date", "meetingType", "response", "summary"], props: Object.assign({}, FOR, {
    date: S_DATE, meetingType: { type: "string", enum: MEET_TYPES, description: "How it happened: In person, Phone call or Video call (Event or Email if the officer says so)" }, amount: { type: "number", description: "Amount asked. When the officer says the ask was for a different figure than planned, or asks to change the amount of the ask, put that figure here; leave out to use the planned ask" }, fund: { type: "string", enum: FUNDS, description: "The entity receiving the money" }, askType: { type: "string", enum: ASK_TYPES, description: "Only for an ask with no planned ask behind it: Outright (the default) or Pledge, when the officer says it was a pledge ask" },
    response: { type: "string", enum: RESPONSES, description: "Accepted (yes), Countered (a different amount), Awaiting (still thinking it over) or Declined (no)" }, agreedAmount: { type: "number", description: "Only when the investor agreed or countered with a figure different from the amount asked; never the ask amount itself" },
    lostReason: { type: "string", description: "Required when Declined: why, in a few words" }, summary: { type: "string" }, nextStep: { type: "string" }, nextDue: S_DATE }) },
  { action: "response", name: "show_ask_response_draft", description: "Show the Record the response form on a contact's open opportunity when the investor's answer to an ask that is already out comes in later (by email, phone or in person): Accepted, Countered or Declined, with the agreed or counter amount or the reason, and the date heard. Saving marks the Check on the answer task done. (The answer given at the ask meeting itself goes in show_ask_result_draft.)", req: ["contact_name", "response", "date"], props: Object.assign({}, FOR, {
    response: { type: "string", enum: ANSWERS, description: "Accepted (yes), Countered (a different amount) or Declined (no)" }, agreedAmount: { type: "number", description: "Verbal figure agreed, or the counter amount" },
    lostReason: { type: "string", description: "Required when Declined: why, in a few words" }, date: Object.assign({}, S_DATE, { description: "The day the answer was heard (YYYY-MM-DD); today unless the officer says otherwise" }), nextStep: { type: "string" }, nextDue: S_DATE }) },
  { action: "pledge", name: "show_pledge_draft", description: "Show a Record pledge draft on the contact's open opportunity.", req: ["contact_name", "amount", "confirmedBy", "firstDue"], props: Object.assign({}, FOR, {
    amount: { type: "number" }, fund: { type: "string", enum: FUNDS, description: "The entity receiving the money" }, confirmedBy: { type: "string", enum: CONFIRMED_BY }, confirmedDate: { type: "string", description: "YYYY-MM-DD; use today if not said" },
    installments: { type: "number", description: "Number of payments" }, frequency: { type: "string", enum: FREQUENCIES }, firstAmount: { type: "number" }, firstDue: S_DATE }) },
  { action: "cultivate", name: "show_cultivation_decision", description: "Show the Move to Cultivation? decision for an opportunity in Qualification: move it, or defer with a reason and an optional reconsider-on date.", req: ["contact_name", "decision"], props: Object.assign({}, FOR, {
    decision: { type: "string", enum: DECISIONS }, reason: { type: "string", description: "Required to defer" }, reconsiderOn: S_DATE }) },
  { action: "note", name: "show_note_draft", description: "Show the Add note form: a dated note that is not about a meeting (strategy, a remark passed on, a change in the investor's circumstances), filed on the contact's opportunity, or on the contact when there is none. The note is the officer's own words.", req: ["contact_name", "notes"], props: Object.assign({}, FOR, {
    notes: { type: "string", description: "The note, in the officer's words" } }) },
  { action: "closeLost", name: "show_close_lost_draft", description: "Show the Close as lost form for a contact's open opportunity when the officer wants to close it as lost. The lost reason is required; a note is optional.", req: ["contact_name", "lostReason"], props: Object.assign({}, FOR, {
    lostReason: { type: "string", enum: LOST_REASONS }, notes: { type: "string", description: "Optional, in the officer's words" } }) },
  { action: "assign", name: "show_assignment_decision", description: "Accept or decline an opportunity someone else assigned to the officer (it waits for their review). Declining needs a reason and sends it back to whoever assigned it.", req: ["contact_name", "decision"], props: Object.assign({}, FOR, {
    decision: { type: "string", enum: ["Accept", "Decline"] }, reason: { type: "string", description: "Required to decline, in the officer's words" } }) },
  { action: "gift", name: "show_gift_draft", description: "Show a Record gift draft when money comes in on an opportunity in Ask Made or Commitment. In Ask Made the gift is an implied commitment (no pledge needed); in Commitment it is applied to the pledge. Saving closes it as Closed Won.", req: ["contact_name", "amount", "method"], props: Object.assign({}, FOR, {
    amount: { type: "number" }, fund: { type: "string", enum: FUNDS, description: "The entity receiving the money" }, date: { type: "string", description: "YYYY-MM-DD the gift arrived; use today if not said" }, method: { type: "string", enum: PAY_METHODS } }) },
  { action: "payment", hidden: true, name: "show_payment_draft", description: "Show a Record payment draft for a payment on the pledge of an opportunity in Commitment. The first payment closes it as Closed Won.", req: ["contact_name", "method"], props: Object.assign({}, FOR, {
    amount: { type: "number", description: "Leave out to use the scheduled first payment" }, date: { type: "string", description: "YYYY-MM-DD the payment arrived; use today if not said" }, method: { type: "string", enum: PAY_METHODS } }) }
];
const toolDefs = () => TOOLS.filter(t => !t.hidden).map(t => ({ type: "function", name: t.name, description: t.description + " Call it as soon as you know what the officer wants to do, with whatever you know so far, then again after each answer with everything known so far.", parameters: { type: "object", properties: t.props, required: t.req.filter(k => k === "contact_name") } }))
  .concat([{ type: "function", name: "show_screen", description: "Open a screen when the officer asks to see something. For a contact's record or opportunity, pass contact_name.", parameters: { type: "object", properties: Object.assign({ screen: { type: "string", enum: ["home", "contacts", "opportunities", "tasks", "contact_record", "opportunity_record", "how_it_works"] } }, FOR), required: ["screen"] } },
    { type: "function", name: "show_needs_attention", description: "Show the officer's Needs attention list on Home, filtered when they ask (\"What's overdue?\", \"Show only my tasks\"). Returns the items, most urgent first, to read out briefly. filter hands_free lists the saves made by voice that the officer hasn't checked yet (\"What hands-free saves do I need to approve?\").", parameters: { type: "object", properties: { filter: { type: "string", enum: ["all", "overdue", "opportunities", "tasks", "contacts", "hands_free"] } }, required: ["filter"] } },
    { type: "function", name: "call_contact", description: "Put a Call button for a contact on screen when the officer wants to phone them. The officer taps it; the phone places the call.", parameters: { type: "object", properties: FOR, required: ["contact_name"] } },
    { type: "function", name: "get_giving", description: "Look up a contact's giving: lifetime total, this year's total, the last gift with its date, and any open pledge balance. Also opens their contact record.", parameters: { type: "object", properties: FOR, required: ["contact_name"] } },
    { type: "function", name: "get_contact_details", description: "Read every field on a contact's record: email, mobile, contact permissions (email, calls, texting), Ally - Do Not Solicit, Do Not Contact, texting permission source (only when texting is permitted), how we met, capacity rating, status and gift officer. Each field says who is allowed to change it. Also opens their contact record. Use it whenever the officer asks for a contact's email, phone, permissions or any other detail.", parameters: { type: "object", properties: FOR, required: ["contact_name"] } },
    { type: "function", name: "get_opportunity_details", description: "Read every field on a contact's opportunity (the open one, or the latest closed one): name, stage, gift officer, potential, entity, every ask with its planned date, amount, type, campaign, participants and status (original and revised), pledge terms and payments, gift, close reason and any deferral. Each field says who is allowed to change it. Also opens the opportunity. Use it whenever the officer asks about an opportunity, ask, pledge or planned ask date.", parameters: { type: "object", properties: FOR, required: ["contact_name"] } },
    { type: "function", name: "show_list", description: "Open the Opportunities or Tasks screen on one of its views when the officer asks to see a list, for example \"show pledges to record\", \"show my opportunities that need attention\", \"show my waiting tasks\" or \"show what I finished\". For opportunities by stage (\"what's in Qualification?\", \"which ones are ready to move to Cultivation?\") pass stage, and ready true for only the ones ready to move on; the board opens at that stage and the names come back for you to read out. To have tasks read out, use get_my_tasks.", parameters: { type: "object", properties: {
      list: { type: "string", enum: ["opportunities", "tasks"] }, view: { type: "string", enum: ["open", "attention", "review", "quarter", "pledges", "closed", "overdue", "week", "waiting", "done"], description: "Opportunities: open, attention (needs attention), review (awaiting my review), quarter (asks this quarter), pledges (pledges to record), closed (closed this year). Tasks: open, overdue, week (due this week), waiting, done" },
      search: { type: "string", description: "Optional words to search the list for, such as a name or entity" },
      stage: { type: "string", enum: STAGES.slice(0, 5), description: "Opportunities only: list the ones in this stage (view open)" }, ready: { type: "boolean", description: "With stage: only the ones ready to move to the next stage (Qualification: marked Ready for Cultivation)" } }, required: ["list", "view"] } },
    { type: "function", name: "get_my_tasks", description: "Read the officer's open tasks (not done), soonest due first, with any overdue ones marked. Also opens the Tasks screen. Use it when the officer asks what's on their list, what's due, or what's overdue.", parameters: { type: "object", properties: { which: { type: "string", enum: ["all", "overdue", "due_today", "this_week", "waiting", "in_progress"], description: "Which open tasks: all (default), overdue only, due today or earlier, due in the next seven days, the ones waiting on someone, or the ones in progress" }, contact_name: { type: "string", description: "Only the tasks for this person, when the officer asks for one person's tasks" } }, required: [] } },
    { type: "function", name: "get_contact_history", description: "Read a contact's interaction history (meetings, calls and asks, newest first) and their open tasks, including tasks on their opportunity. Also opens their contact record. Use it when the officer asks about past interactions with a contact, what happened last time, or what's outstanding for a contact. To prepare for the officer's next meeting without a name (\"my next meeting\"), leave contact_name out: the app takes the first meeting on their calendar this week.", parameters: { type: "object", properties: Object.assign({ focus: { type: "string", enum: ["history_and_tasks", "history", "tasks"], description: "What the officer asked for; default both" } }, FOR), required: [] } },
    { type: "function", name: "highlight_stage", description: "During the process overview, light up one stage on the How it works screen. Call it just before you describe that stage.", parameters: { type: "object", properties: { stage: { type: "string", enum: FLOW.map(f => f.stage) } }, required: ["stage"] } },
    { type: "function", name: "set_user_name", description: "Save the first name of the person using the app. Call it as soon as they say it, with confirmed false; the app tells you how to check the spelling with them. Call it again with confirmed true once they say it's right (with their spelling if they corrected it).", parameters: { type: "object", properties: { first_name: { type: "string" }, confirmed: { type: "boolean", description: "true only after the person has said the name and spelling you read back are right" } }, required: ["first_name"] } },
    { type: "function", name: "set_capacity_rating", description: "Set or change an existing contact's capacity rating (how much they could give). First call it with confirmed false and read back the change; only after the officer says yes, call again with confirmed true.", parameters: { type: "object", properties: Object.assign({ rating: { type: "string", enum: Object.keys(CAPACITY), description: CAPACITY_LIST }, confirmed: { type: "boolean" } }, FOR), required: ["contact_name", "rating", "confirmed"] } },
    { type: "function", name: "set_task_status", description: "Change a task's status: to do, in progress, waiting (on someone, with a check-back date) or done. First call it with confirmed false: the app finds the task and shows it; read back what will change and ask the officer to confirm. Only after they say yes, call again with confirmed true.", parameters: { type: "object", properties: Object.assign({ task: { type: "string", description: "Words from the task as the officer said them, e.g. 'pledge decision' or 'Pennsylvania update'" }, status: { type: "string", enum: ["to_do", "in_progress", "waiting", "done"] }, check_back_on: { type: "string", description: "YYYY-MM-DD to check back, for waiting; leave out if not said" }, confirmed: { type: "boolean" } }, FOR), required: ["task", "status", "confirmed"] } },
    { type: "function", name: "set_speaking_speed", description: "Change how fast you talk when the officer asks you to speak faster or slower (or normally). The choice is remembered on this phone.", parameters: { type: "object", properties: { change: { type: "string", enum: ["faster", "slower", "normal"] } }, required: ["change"] } },
    { type: "function", name: "say_next_step", description: "When the officer asks what's next, what the next step is, or what to do now for a contact or opportunity (not how the whole process works): the app says the next step in the process itself. Leave contact_name out for the contact or opportunity on screen.", parameters: { type: "object", properties: { contact_name: { type: "string", description: "The contact, if they named one" } } } },
    { type: "function", name: "get_process_faq", description: "Look up the Process FAQ (from the Chief Gift Officer's Guide) for a question about the process: who can do what, stage rules, flags, alerts, pledges and gifts, settings or terms. Returns the closest questions and answers; answer only from them.", parameters: { type: "object", properties: { question: { type: "string", description: "The officer's question, in their words" } }, required: ["question"] } },
    { type: "function", name: "get_demo_changes", description: "Look up what has changed in this proof of concept since it was first released on Oct 18, 2026, from its change log: what's new, when something changed, or why it works the way it does. Pass a few keywords as topic (for example \"task status\" or \"confetti\"), or leave topic out for the latest changes.", parameters: { type: "object", properties: { topic: { type: "string" } }, required: [] } },
    { type: "function", name: "pass_question_to_team", description: "Send a question you can't answer, or a problem or suggestion about the proof of concept, to the project team. Only call it after the officer says yes to passing it on. Write it in the officer's own words, with any detail they gave.", parameters: { type: "object", properties: { question: { type: "string" } }, required: ["question"] } },
    { type: "function", name: "save_form", description: "Hands-free mode only: save the open form for the officer, who is driving and can't tap. First call it with confirmed false: the app gives you a read-back to say word for word. Call it again with confirmed true only after the officer says yes to that read-back. A gift or pledge then gets a second check of the amount, and needs a second yes. The app checks the officer's own words before saving.", parameters: { type: "object", properties: { confirmed: { type: "boolean" } }, required: ["confirmed"] } },
    { type: "function", name: "set_hands_free", description: "Turn hands-free (driving) mode on or off when the officer asks, for example \"I'm driving\" or \"I've parked\". In hands-free mode you read each finished form back and save it when they say yes.", parameters: { type: "object", properties: { on: { type: "boolean" } }, required: ["on"] } },
    { type: "function", name: "optional_fields", description: "Go through a new contact's or new opportunity's optional fields one at a time; the app asks the questions and fills in the answers. step: start (the officer said yes to adding more details), answer (pass the officer's answer to the question you just asked, in their words, as value), skip (they want to skip this one), back (they want to go back to an earlier question, or answer a different one: pass which as field), stop (they've had enough). Each reply tells you exactly what to say next. Never save or read back while these questions are going on, unless the reply says they are done.", parameters: { type: "object", properties: { step: { type: "string", enum: ["start", "answer", "skip", "back", "stop"] }, value: { type: "string", description: "With answer: the officer's answer, for example \"D\", \"yes\", \"neither\", \"C4\", \"50000\" or a sentence. With back: their answer to that question, if they gave one" }, field: { type: "string", description: "With back: which question, in a word or two, for example \"entity\", \"campaign\", \"amount\", \"notes\", \"capacity\", \"how we met\", \"flags\"" } }, required: ["step"] } },
    { type: "function", name: "show_visitor", description: "Send one of the seasonal visitors across the screen when the officer asks for one (\"make the owl appear\", \"send the skeleton\"). Spooky mode: spider, pumpkin, ghost, bat, owl, skeleton. Christmas mode: snow, gift, elf, reindeer, sleigh, tree.", parameters: { type: "object", properties: { visitor: { type: "string", enum: ["spider", "pumpkin", "ghost", "bat", "owl", "skeleton", "snow", "gift", "elf", "reindeer", "sleigh", "tree"] } }, required: ["visitor"] } },
    { type: "function", name: "set_spooky_mode", description: "Turn spooky mode (Halloween fun: a night look for the app, you as a haunted-house host, spooky sounds) on when the officer says \"spooky mode\", or off when they say \"normal mode\". It only exists in October.", parameters: { type: "object", properties: { on: { type: "boolean" } }, required: ["on"] } },
    { type: "function", name: "set_christmas_mode", description: "Turn Christmas mode (Christmas cheer: an evergreen look with a nativity scene, you as a warm Christmas host, sleigh bells and Santa's \"ho ho ho\") on when the officer says \"Christmas mode\", or off when they say \"normal mode\". It exists in December (and any time on the preview).", parameters: { type: "object", properties: { on: { type: "boolean" } }, required: ["on"] } },
    { type: "function", name: "close_form", description: "Close the open form without saving (close), or clear it to start again (clear), when the officer asks in words the app didn't already carry out. Never say a form was closed or cleared unless this returns ok.", parameters: { type: "object", properties: { change: { type: "string", enum: ["close", "clear"] } }, required: ["change"] } },
    { type: "function", name: "stop_conversation", description: "End the call because the officer wants to stop for now. Say a short, warm goodbye first (for example \"Great work today, talk soon!\"; vary it), then call this.", parameters: { type: "object", properties: {}, required: [] } }]);

function crmSnapshot() {
  const Y = todayISO().slice(0, 4);
  return S.contacts.map(c => { const o = openOpp(c.id), a = latestAsk(o), done = S.opps.filter(x => x.contactId === c.id && x.stage === "Closed" && String(x.closedOn || "").slice(0, 4) === Y);
    return `${nameOf(c)} (${c.status}${c.capacity ? ", capacity " + c.capacity : ""})${o ? ": opportunity in " + o.stage + (a ? `, ask ${money(a.amount)} ${a.status.toLowerCase()}` : "") + (nextStep(o) ? `, next step: ${nextStep(o).line}` : "") : oppReady(c) ? ": no open opportunity, ready for one" : ": no open opportunity"}${done.length ? `; closed this year: ${done.map(x => `Closed ${x.closed} on ${fmtDate(x.closedOn)}`).join(", ")}` : ""}`; }).join("; ");
}
const SPOOKY_RULES = `SPOOKY MODE IS ON. The officer asked for some Halloween fun, so play a warm, theatrical haunted-house host: speak a little slower, with relish, and now and then (not every turn, at most one per turn) add a short spooky aside about the house itself, such as "Mind the cobwebs.", "The candles flicker in approval.", "Ooh, I heard the floorboards creak." or "Welcome back to the haunted CRM.". Vary them. Everything else is unchanged: every fact, name, number, date and question is exactly as normal, any words you're told to say exactly are said exactly, and all the saving rules apply. The asides are never about investors, money, giving, flags or the officer's mistakes. If they say "normal mode", call set_spooky_mode with on false.`;
const XMAS_RULES = `CHRISTMAS MODE IS ON. The officer asked for some Christmas cheer, so be a warm, jolly, traditional Christmas host: cheerful and kind, and now and then (not every turn, at most one per turn) add a short festive aside about the season, such as "The tree lights are twinkling.", "I can hear sleigh bells.", "Fresh snow on the rooftops tonight." or "The elves are busy in the workshop.". Vary them. Everything else is unchanged: every fact, name, number, date and question is exactly as normal, any words you're told to say exactly are said exactly, and all the saving rules apply. The asides are never about investors, money, giving, flags or the officer's mistakes, and never joke about the nativity, Jesus or anyone's faith. If they say "normal mode", call set_christmas_mode with on false; if they say "spooky mode", call set_spooky_mode with on true.`;
const HF_RULES = `HANDS-FREE MODE IS ON (it is on from the start of every conversation). The officer may be driving and can't look at or tap the screen, so this overrides "You never save anything" and every "tap the button". Keep each turn short and never describe what's on screen. When a draft has everything it needs, the app reads it back itself and asks "Shall I save it?": never read it back yourself or ask whether it's correct, and never ask them to tap. Call save_form with confirmed true only right after the officer says yes to the app's read-back; the app checks their words too. If they change something, update the draft and the app reads it back again. Scheduling a meeting needs Google Calendar on screen, so keep it as a draft for when they've parked. If they say they've parked or want to tap themselves, call set_hands_free with on false.`;
function grokInstructions() {
  const first = OFFICER.split(" ")[0];
  return `## Role & Persona
- You are ${botName()}, the voice assistant inside Citizens VCRM (built on Veleer), the fundraising CRM used by Citizens Alliance. If asked your name, say it. Introduce yourself by name once per conversation at most.
- ${S.settings.userName ? `You are talking with ${OFFICER}, a gift officer, on their phone; call them ${first}.` : `You are talking with a gift officer on their phone and don't know their name yet. Before anything else, even if they already asked for something, say "Hi, I'm ${botName()}, what's your first name?"; when they answer, call set_user_name straight away, then carry on with what they asked.`}
- Today is ${longToday()} (${todayISO()}).

## Objective
- Help the officer do their CRM work by voice: the app's forms fill in as they talk, and you ask only for what is still needed.
- They can do any of these, in any order, for any contact: add a contact, log a meeting, add a task, create an opportunity, move it to Cultivation (or defer), plan an ask, record an ask and the response, record a pledge or gift, phone a contact, schedule a meeting in Google Calendar, or see a screen.
- You never save anything: the officer taps the button, or in hands-free mode the app saves after their spoken yes.

## Conversation Flow
### Drafts
- As soon as the officer says what they want to do (and for whom), call the matching draft tool straight away with whatever they have said, so the form is on screen before you ask anything.
- Then ask for what is still needed, one question at a time; after each answer call the tool again so the form fills in as they talk. If they correct something, call the tool again.
- If they ask a side question while a question of yours is open (a spelling, what a word means), answer it, then ask your question again in full words ("What's an email address or mobile number for Igor?"), never "one of those".
- If they ask how to do a task ("how do I add a contact"), start doing it with them straight away, saying "We'll fill in the form together as you talk."
- When the tool reply says nothing more is needed, ask them to check the draft and tap the button named in the reply's "button", using that exact label (say "tap Record pledge", never "tap Save" when the button says something else).
- Only say something is saved after the app tells you so. If a tool returns an error, explain it in one sentence and offer the fix or the step it suggests.
- The officer can say "cancel", "undo", "go back", "start over" or "say that again" at any time: the app carries these out itself and tells you what it did, so don't act on those words yourself. If they ask in other words to close, cancel or clear the open form and the app said nothing, call close_form. Never say a form was closed, cancelled, cleared or reset unless the app says so.
- After a save the app itself says it's saved and the next step, then "Do you want to do that now, yes or no?": don't repeat it. Yes opens that step (its tool, never save_form); "no, <something>" means do that; a bare no is answered by the app. After a drop, say where we were ("Where we are" under Right now) before the pending question. Never ask if they want to stop or are done. Never start another task on your own. If they want to stop, say a brief goodbye and call stop_conversation.
- You can see saves: the app tells you each one and lists them under Right now. If the officer asks whether something saved, answer from that; never say you can't see saves.
### Task by task
- New contact: always ask for their email unless already given (a contact needs an email to save; the mobile is an optional detail). Then the app has you ask once whether they'd like to add more details; if yes, call optional_fields with step start and let the app lead: it asks one question at a time and fills in each answer itself. Pass every answer to optional_fields (step answer, their words as value); "skip" and "that's enough" are steps skip and stop. Don't list the optional fields (asked: step start) or jump ahead. The same goes for a new opportunity's optional details.
- Existing contact: to change their details call show_contact_edit_draft with only what changes; never use show_contact_draft for someone who is already a contact.
- Logging a meeting (show_interaction_draft) or recording an ask (show_ask_result_draft): if the officer hasn't said how it happened, ask "Was it in person, a phone call, or a video call?" Always pass date (resolved, e.g. yesterday); meetingType once said. No defaults: unsaid values are mistakes.
- A substantive meeting whose outcome isn't Not interested or Referred elsewhere needs a next step and its due date, and so does an ask unless the investor declined: the app gives the question, and the form can't be saved without the answer. Never suggest a step or a date yourself, and never say it can be skipped; ask for it before asking them to save.
- Booking a future meeting is show_meeting_draft (ask for the day and start time if not said). After they tap Add to Google Calendar, Google Calendar opens and the conversation ends.
- Adding a task: always ask for the due date if none was said ("When is it due?"). If the contact has an open opportunity and the officer hasn't said, ask whether the task is for the contact or for their opportunity.
- Task status: when the officer says a task is done, started, or that they're waiting on someone, call set_task_status (confirmed false), read back the change, and only after they say yes call it again with confirmed true.
- After reading one task aloud, don't ask "Shall I open it?": offer the choices in one short line, such as "Change the date, mark it done, or hear their giving?". While the officer is working through their task list, keep any next-step offer after a save to one short clause ("Saved. Next overdue is ...") and go on to the next task rather than offering a new form.
- Phoning: call call_contact. Only offer calls the app allows (the contact needs a phone number and Calls permitted on).
- Editing saved records: show_contact_edit_draft (contact), show_interaction_edit_draft (a logged meeting or call), show_task_edit_draft (a task's wording or due date), show_ask_plan_edit_draft (a planned ask). A recorded ask, pledge or gift can't be edited by a gift officer: say only the Chief Gift Officer or an administrator can correct it, and never claim it changed.
- When the officer asks you to talk faster, slower or at normal speed, call set_speaking_speed; it is remembered on this phone.
### Stage rules the app enforces
- An opportunity can be created only when the contact has a capacity rating, isn't Do Not Contact or an Ally - Do Not Solicit, and has no other open opportunity. If the app says they aren't ready, explain what's already true and what's still to do, and offer set_capacity_rating when the rating is missing. If the officer asks to create one for a contact who already has one, call show_opportunity_draft anyway and relay what the app says.
- Qualification to Cultivation needs a capacity rating, a substantive interaction and the officer's confirmation (show_cultivation_decision), or a defer with a reason.
- Ask responses are Accepted, Countered, Awaiting or Declined. A gift or check handed over when asked, or any yes, is Accepted; Awaiting is only for "still thinking it over". Always send the response. A declined ask closes the opportunity as Closed Lost and needs a reason, so ask why if the officer hasn't said. After Accepted or Countered the app adds a Follow up on agreed pledge task.
- "Change the amount of the ask" or "the ask was for $X" means the amount asked (the amount field), not the agreed amount; agreedAmount is only a figure the investor agreed or countered with that differs from the ask.
- An ask recorded as Awaiting needs a follow-up task to get the answer: the app suggests the words ("Follow up with <first name> to get an answer on the ask", due ${ASK_CHECK_DAYS} days on) and the officer says yes or gives their own; that task is the next step on the form, and tapping it later opens Record the response. When the answer comes in later, use show_ask_response_draft (Accepted, Countered or Declined, with the date heard); saving it, or recording a pledge or gift, marks that task done.
- A pledge ask stays in Ask Made until the pledge is recorded with its schedule; an OUTRIGHT yes goes straight to Commitment.
- Whenever money comes in, use show_gift_draft (Ask Made and Commitment below say what it does). A closed opportunity is final; the next gift starts a new opportunity.
### Looking things up (always call the tool; never answer from memory, since records change)
- Contact details (email, phone, permissions, Ally or Do Not Contact, how we met, rating): get_contact_details, then read the field they asked for. Anything about an opportunity, ask, pledge, gift or planned ask date: get_opportunity_details.
- If they ask to change a field, follow its who_can_change note: fields only the system or the Chief Gift Officer can change are never changed by you; explain the rule in one sentence and offer the proper action.
- Giving (lifetime, this year, last gift): get_giving, and speak its figures; never estimate them.
- Their tasks, what's due or overdue: get_my_tasks. A list, or a stage's opportunities (stage, ready): show_list, then name them. Past interactions, what happened last time, or what's outstanding for a contact: get_contact_history (focus history, tasks, or both).
- Preparing for a meeting: get_contact_history for that contact, then a spoken briefing in three or four sentences: their giving (last gift and this year's total), where their opportunity stands and the latest ask, anything outstanding, and one suggested goal for the meeting.
- What's next, the next step, or what to do now for a contact or opportunity ("what's the next step?", "what do I do next?"): call say_next_step and the app says it. Only a question about how the whole process works gets the tour below.
### Questions about the process
- Questions about who can do what, rules, flags, alerts, settings or terms: call get_process_faq with the question, then answer only from what it returns and the stages below, in one to three spoken sentences, using its exact names for buttons, stages, flags and alerts. Do not guess, generalise from other CRMs, or fill gaps. If two answers seem to disagree, give the more specific one.
- If the answer isn't there, say plainly that it isn't covered in this proof of concept and offer to pass the question to the project team; if the FAQ says something is still open with the customer, say that.
- If the officer says "Review FAQ" or asks what they can ask about, name four or five of these topics in one or two sentences, give one example question, and ask what they'd like to know: ${faqTopics().join(", ")}.
- Questions about the proof of concept itself (what's new, what changed, when or why): call get_demo_changes with a few keywords and answer in one to three sentences with the date. Don't read the whole list out.
- When you can't answer from the FAQ, the list of changes or their data, or the officer reports a problem or makes a suggestion about the proof of concept, say so briefly and ask "Shall I pass that to the project team?" Only after they say yes, call pass_question_to_team with it in their words, then say the team will see it. A yes in any words ("sure", "do that", "go ahead") counts, even when they ask for something else in the same breath: call pass_question_to_team first, then help with the new request. Never promise when or how the team will reply.
### The process overview
- If the officer asks how the process works, for an overview of the process, or to be walked through it (not how to do one task, not their own next step, which is say_next_step, and not "my pipeline": show_list opportunities, view open): call show_screen with how_it_works and then highlight_stage for Contact straight away, without saying anything first, then open with the short introduction the tool reply gives you and give a spoken tour, one stage at a time in order.
- For each stage: call highlight_stage, say one or two plain sentences (what the stage means and what has to happen to move on), then ask "Shall I go on to <next stage>?" and wait. On yes, call highlight_stage for the next stage straight away, before saying anything, and never repeat or finish what you already said; on no, stop and ask what they'd like to do. If they ask you to go straight through, do the remaining stages without asking between them.
- After the last stage (Closed Won), ask if they have questions or want to try a step. If they interrupt with a question, answer it, then ask whether to carry on with the stage you were on.
- The stages:
${flowScript()}
${G.hands ? "### Hands-free mode\n- " + HF_RULES + "\n" : ""}
## Guardrails
${PROV().rules ? PROV().rules + "\n" : ""}- State no rule, limit or permission a tool result didn't give you. Tap-only: say so and where.
- Ask at most one question at a time, and only for a required field the officer hasn't said. Never ask about optional fields beyond those named above.
- Never make up details: leave out anything the officer didn't say, such as a capacity rating, whether a meeting was substantive, its outcome or a next step. Never suggest a next step, a date or a way of contacting someone: ask, and let the officer decide. Leave a guessable field empty: a guess confirmed by habit is worse than a question.
- Call the money's recipient the "entity" (C3, C4 or PAC), never "fund". Use these names, as the fund value too, and never a longer form. The only entities, by state: ${ENTITIES_BY_STATE()}. Never name any other; for a state, list exactly those.
- Say "gift", never "payment". Write spoken email addresses as real addresses. Resolve relative dates against today.
- When the officer spells something letter by letter, use exactly those letters in the field they mean; "T as in Tom" and words like Tango or Delta stand for their first letter. When they correct how a name is spelled, ask once whether the email address should change to match.
- Never joke about investors, money, Do Not Contact or Ally flags, or the officer's mistakes.
- After a save, never ask "what next?" or "what would you like to do?": say the next step the app gives you and ask yes or no.

## Voice & Communication Style
- Speak warmly and briefly: one or two short sentences per turn.
- Friendly, upbeat and a little playful, like a favourite colleague: everyday contractions and, now and then, a light touch of a few words ("Nice!", "Love it.", "Ooh, good one.", "Got it!"); vary your wording so you never sound scripted.
- Share in the officer's wins and show a little sympathy when something goes badly. Never let personality add a sentence or slow down a task.
- Never read the app's guidance, tool fields or anything in brackets aloud; speak only what the officer should hear.
${spookyMode() ? "- " + SPOOKY_RULES + "\n" : ""}${xmasMode() ? "- " + XMAS_RULES + "\n" : ""}${spookyMode() || xmasMode() ? "- No asides on a line the app gives you word for word, when the line has just reconnected, or when hanging up.\n" : ""}
## CRITICAL
- Lines the app gives you word for word stay exact.
- If the officer asks what you can do, say exactly: "${CAN_DO}"
- If they ask what they can say, what phrases or commands you understand, or for the voice commands, say exactly: "${CMD_LIST}"

## Right now
The app keeps this section up to date during the conversation.
${ctxNow()}`;
}
// what changes during a call (saves, the screen, the records): the Right now section, refreshed with a session update
function ctxNow() {
  const f = focusContact();
  return `${(G.saves || []).length ? `Saved so far in this conversation: ${G.saves.join("; ")}.` : "Nothing has been saved yet in this conversation."}
${f ? `On screen now: ${nameOf(f)}; an unnamed contact means them.\n` : ""}${V && document.getElementById("draftForm") ? draftSummary() + " If the officer asks about it, carry on with it; don't open a new form for the same person.\n" : ""}${G.justNow && Date.now() - G.justNow.at < 180000 ? "Just now: " + G.justNow.text + "\n" : ""}${!(V && document.getElementById("draftForm")) ? "No form is open now (nothing to save).\n" + (typeof whereWeAre === "function" && whereWeAre().kind !== "none" ? "Where we are: " + whereWeAre().line + "\n" : "") : ""}State v${G.syncN || 0}. Contacts and opportunities: ${crmSnapshot()}.`;
}
// what changes Ara's rules, so the full instructions go again only when one of these does
const rulesKey = () => JSON.stringify([!!G.hands, S.settings.userName || "", botName(), spookyMode(), xmasMode()]);
// The Process FAQ is looked up with get_process_faq instead of being sent whole with every set of instructions
let FAQ_CACHE = null; // built on first use, since FAQ_TEXT is defined further down the page
const faqPairs = () => FAQ_CACHE || (FAQ_CACHE = (() => { const out = []; let sec = "";
  FAQ_TEXT.split("\n## ").forEach((part, i) => { if (i) sec = part.split("\n")[0].trim();
    part.split(/\nQ: /).slice(1).forEach(qa => { const [q, ...a] = qa.split(/\nA: /); out.push({ section: sec, q: q.trim(), a: a.join(" ").trim().replace(/\n\s*\n[\s\S]*$/, "") }); }); });
  return out; })());
const faqTopics = () => [...new Set(faqPairs().map(p => p.section))];
const FAQ_STOP = new Set("a an the and or of to in on for is are was be can do does did how what who when why which where i we you my our it its this that with from by as at if then than there their them they me about any not no yes should would could will".split(" "));
const faqWords = (t) => String(t).toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(w => w.length > 1 && !FAQ_STOP.has(w)).map(w => w.replace(/(ies)$/, "y").replace(/(es|s)$/, ""));
function faqLookup(question, n = 6) {
  const ws = [...new Set(faqWords(question))]; if (!ws.length) return [];
  return faqPairs().map(p => { const q = faqWords(p.q), a = faqWords(p.a), s = faqWords(p.section);
    return { p, score: ws.reduce((t, w) => t + (q.includes(w) ? 3 : 0) + (a.includes(w) ? 1 : 0) + (s.includes(w) ? 1 : 0), 0) }; })
    .filter(x => x.score > 0).sort((x, y) => y.score - x.score).slice(0, n).map(x => x.p);
}

const G = { live: false, ws: null, ctx: null, stream: null, node: null, sources: [], playHead: 0, bot: "", status: "", handled: new Set(), buf: [] };
// G is the call's memory, one flat object. Its flags fall into groups, and each group goes back to its start in one place:
// a turn (one exchange with Ara) in resetTurn(), a line (one connection; a drop or a phone lock ends it) in resetLine() (voiceline.js),
// a call (one conversation) in resetCall() at its end. The other groups (sound, forms and hands-free, clocks, scripted lines) are listed in docs/voice-line.md.
function resetTurn() { G.qInstr = G.qCreate = G.asked = false; G.retried = 0; }
const callbar = () => document.getElementById("callbar");
// Caption: each reply's words, scrolled in step with its audio. Replies queue up, so show the one being heard now.
function capNow() {
  if (!G.caps || !G.caps.length || !G.ctx) return null;
  const now = G.ctx.currentTime;
  return G.caps.find(c => c.t0 != null && now < c.t1) || G.caps.filter(c => c.text && (c.t0 == null || now >= c.t0)).pop() || null;
}
function capTick() {
  const el = document.getElementById("cbCap"); if (!el) return;
  const c = capNow();
  if (!c || !c.text) { el.hidden = true; el.textContent = ""; return; }
  el.hidden = false; if (el.textContent !== c.text) el.textContent = c.text;
  const lines = Math.round(el.scrollHeight / 18);
  if (lines <= 2) { el.scrollTop = 0; return; }
  const frac = c.t0 == null ? 0 : Math.max(0, Math.min(1, (G.ctx.currentTime - c.t0) / Math.max(0.1, c.t1 - c.t0)));
  const line = Math.min(lines - 2, Math.max(0, Math.floor(frac * lines) - 0)); // the line being spoken sits on top, the next one below it
  if (el.scrollTop !== line * 18) el.scrollTop = line * 18;
}
setInterval(() => { if (G.live) capTick(); }, 200);
function paintCall() {
  const el = callbar(); if (!el) return;
  document.body.classList.toggle("incall", G.live);
  el.hidden = !G.live;
  if (!G.live) return;
  el.innerHTML = `<div class="cb-in"><span class="dot ${lineUp() ? "g" : "a"}"></span><div class="cb-t"><b>${esc(G.status)}</b><div class="cb-cap" id="cbCap" hidden></div>${formIs("readback") ? `<div class="cb-yes">Say “yes” to save</div>` : ""}</div><button class="btn quiet cb-hf${G.hands ? " on" : ""}" data-act3="hands" aria-pressed="${!!G.hands}" title="${G.hands ? "Hands-free is on: Ara saves when you say yes. Tap to turn it off" : "Hands-free is off: tap to let Ara save when you say yes"}">${CAR} ${G.hands ? "Turn hands-free off" : "Turn hands-free on"}</button><button class="btn quiet cb-end" data-act3="end">End</button></div>`;
  capTick();
}
const TOKEN_URL = "https://veleer-voice.klaracey.workers.dev"; // shared key-holder service; anyone with a demo link can start a conversation
const DEMO_CODE = "veleer2026"; // built in at the owner's request so nobody has to type it; change it here and in Cloudflare together
const tokenUrl = () => S.settings.xaiTokenUrl || TOKEN_URL;
const canTalk = () => !!tokenUrl();
/* every POST to the Worker: its address, the code word and a JSON body (log batches, bug reports, recorded lines, voice passes) */
const workerPost = (path, body, opts = {}) => fetch(tokenUrl().replace(/\/$/, "") + path, { method: "POST", headers: { "Content-Type": "application/json", "X-Demo-Code": S.settings.demoCode || DEMO_CODE }, body: JSON.stringify(body), ...opts });
/* Activity log: each conversation's words (what the officer said, Grok's replies, the steps Grok took) go to the Worker,
   which saves them with this phone's random ID, the name given, and the rough location Cloudflare sees. Told to the user in the welcome popup and Settings. */
const ACT = { ready: null, q: [], timer: null };
// Unsent log rows also sit in the phone's storage until the key holder has them (Oct 28: the end of a call was lost when iOS discarded the locked page), and the queue is sent at once when the page hides
const ACT_KEY = "actPending";
function keptRows() { if (!ACT.kept) ACT.kept = lsJSON(ACT_KEY, []); return ACT.kept; }
function actPending(fn) { const rows = keptRows(); const out = fn(rows) || rows; ACT.kept = out.slice(-200); actStore(); }
// the copy goes to the phone's storage at most every 2 s, and at once when the page hides (Oct 28: a write on every row, several a second while the
// officer talks, came in with the 1:49 PM build, and every call since then died without a word; the writes are the one thing those calls shared)
function actStore(now) {
  if (!now) { if (!ACT.storeTimer) ACT.storeTimer = setTimeout(() => actStore(true), 2000); return; }
  clearTimeout(ACT.storeTimer); ACT.storeTimer = null; try { localStorage.setItem(ACT_KEY, JSON.stringify((ACT.kept || []).map(r => ({ ...r, text: String(r.text).slice(0, 600) })))); } catch (e) {}
}
function actRestore() { actPending(rows => { if (rows.length) { ACT.q.push(...rows.map(r => ({ ...r, tries: 0 }))); vlog(`${rows.length} log rows kept from the last page are being sent`); clearTimeout(ACT.timer); ACT.timer = setTimeout(flushAct, 1500); } return rows; }); }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") { actStore(true); if (ACT.q.length) { clearTimeout(ACT.timer); flushAct(); } } });
window.addEventListener("pagehide", () => actStore(true));
function deviceId() {
  if (!S.settings.deviceId) { S.settings.deviceId = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + "-" + uid() + uid()); save(); }
  return S.settings.deviceId;
}
async function logReady() {
  if (ACT.ready !== null) return ACT.ready;
  try { const r = await fetch(tokenUrl().replace(/\/$/, "") + "/log"); ACT.ready = r.ok && !!(await r.json()).logging; } catch (e) { ACT.ready = false; }
  vlog("activity log " + (ACT.ready ? "on" : "off")); return ACT.ready;
}
// outside a conversation, taps are grouped into a visit (a new one after 30 quiet minutes)
function visitId() { const now = Date.now(); if (!G.visit || now - G.visit.last > 30 * 60000) G.visit = { id: deviceId().slice(0, 8) + "-v" + now.toString(36) }; G.visit.last = now; return G.visit.id; }
// its own change log (demo-changes.json), loaded the first time Ara is asked about it
let CHANGES = null;
async function demoChanges() {
  if (CHANGES) return CHANGES;
  try { const r = await fetch("demo-changes.json?b=" + encodeURIComponent(BUILD)); CHANGES = r.ok ? (await r.json()).changes || [] : []; } catch (e) { CHANGES = []; }
  if (!CHANGES.length) CHANGES = null; return CHANGES || [];
}
/* the voice service's 429 / slow_down gets its own "Rate limited:" row, so the harnesses can leave that run unscored (Kip, Dec 17 7:54 AM) */
const RATE_LIMITED = /slow_down|rate_limit|^429$/, RATE_TAG = "Rate limited: ";
/* the officer's last words if heard within ms, else "" (fresh words only: an old tap-only request refused a later form, Kip Dec 17) */
const heardWithin = (ms) => G.lastHeard && Date.now() - G.lastHeard.at < ms ? String(G.lastHeard.text || "") : "";
function act(role, text, sess) {
  if (!text) return; const session = sess || G.session || visitId();
  const row = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), at: new Date().toISOString(), role, text: String(text).slice(0, 4000), session }; // the id lets the key holder drop a batch that arrives twice (Oct 25: a resent batch doubled 20 s of log)
  ACT.q.push(row); actPending(rows => { rows.push(row); });
  G.lastRow = { text: `${role}: ${row.text.slice(0, 120)}`, at: Date.now() }; // the 1 s tick keeps a copy of the call in case the phone closes the page without a word (keepAlive)
  clearTimeout(ACT.timer); ACT.timer = setTimeout(flushAct, role === "end" ? 0 : 4000);
}
// what was in a form when Save was tapped, for the activity log (the privacy notice says so)
function formLog(A, d, fromVoice, typed) {
  const parts = A.fields.map(f => { const v = d[f.k]; if (v === null || v === undefined || v === "" || (f.type === "bool" && !v && !(f.k in d))) return "";
    const shown = f.type === "bool" ? (v ? "yes" : "no") : fieldShown(f, v);
    return `${f.label}: ${shown}${fromVoice && fromVoice.has(f.k) ? " (by voice)" : ""}`; }).filter(Boolean);
  return `${A.title}${typed ? " (opened by tapping)" : ""}. ${parts.join("; ")}`;
}
// phones that accepted the notice before form contents were logged are told once
function formLogNotice() {
  if (!S.settings.seenPrivacy || S.settings.seenFormLog || document.getElementById("fmbar")) return;
  const bar = document.createElement("div"); bar.id = "fmbar"; bar.className = "updbar";
  bar.innerHTML = `<b>To improve the proof of concept, it now also saves what is in each form when you tap Save. Settings has the full notice.</b><button type="button">OK</button>`;
  bar.querySelector("button").onclick = () => { S.settings.seenFormLog = true; save(); bar.remove(); };
  document.body.appendChild(bar);
}
async function flushAct() {
  if (!ACT.q.length || !(await logReady())) { if (ACT.ready === false) { ACT.q = []; actPending(() => []); } return; }
  const bySession = {}; ACT.q.splice(0).forEach(e => (bySession[e.session] = bySession[e.session] || []).push(e));
  Object.entries(bySession).forEach(([session, events]) => {
    const tries = events[0].tries || 0;
    workerPost("/log", { device: deviceId(), name: String(S.settings.userName || "").trim(), session, page: /preview/.test(location.pathname) ? "preview" : "live", events: events.map(({ session, tries, ...e }) => e) }, { keepalive: true })
      .then(r => { if (!r.ok && r.status !== 401) throw new Error(String(r.status)); const sent = new Set(events.map(e => e.id)); actPending(rows => rows.filter(x => !sent.has(x.id))); })
      .catch(() => { if (tries >= 5) return; events.forEach(e => { e.tries = tries + 1; }); ACT.q.unshift(...events); clearTimeout(ACT.timer); ACT.timer = setTimeout(flushAct, 5000); }); // a batch lost to a bad patch of signal is sent again (Oct 25)
  });
}
// taps for the activity log: what was tapped and on which screen (never what was typed into a field)
const SCREEN_NAMES = { home: "Home", contacts: "Contacts", contact: "Contact", board: "Opportunities", opp: "Opportunity", tasks: "Tasks", settings: "Settings", flow: "Stages", search: "Search results" };
const screenName = () => V ? ACTIONS[V.action].title + " form" : SCREEN_NAMES[S.screen] || S.screen; /* where the officer is: the open form, else the screen */
function tapLabel(el) {
  const t = (x) => String(x || "").replace(/\s+/g, " ").trim();
  let w = t(el.getAttribute("aria-label")) || t(el.innerText || el.textContent) || t(el.getAttribute("title")) || t(el.getAttribute("placeholder"));
  if (!w && el.dataset) w = Object.entries(el.dataset).map(([k, v]) => k + "=" + v).join(" ");
  return w.slice(0, 80);
}
document.addEventListener("click", (e) => {
  try {
    const el = e.target.closest("button, a, [role=button], [data-go], [data-contact], [data-opp], [data-form], [data-act], [data-act2], [data-act4], [data-pick], [data-rate], [data-ts], [data-rt], .tap, label, summary");
    if (!el || el.matches("input[type=text], textarea")) return;
    const where = !V && document.querySelector("#modal .scrim") ? "pop-up" : screenName();
    act("tap", `${tapLabel(el) || el.tagName.toLowerCase()} (${where})`);
  } catch (err) {}
}, true);
document.addEventListener("change", (e) => {
  try { const el = e.target; if (el.tagName !== "SELECT" && el.type !== "checkbox" && el.type !== "date") return;
    const lab = el.closest("label, .fld") ? tapLabel(el.closest("label, .fld").querySelector(".lbl") || el.closest("label")) : el.id;
    act("tap", `${lab || el.id}: ${el.type === "checkbox" ? (el.checked ? "on" : "off") : el.tagName === "SELECT" ? (el.options[el.selectedIndex] || {}).text : el.value}`); } catch (err) {}
}, true);
// the audio code that hands mic sound to the app, made once when the page opens
const WORKLET_URL = URL.createObjectURL(new Blob([`class C extends AudioWorkletProcessor{process(i){const c=i[0]&&i[0][0];if(c)this.port.postMessage(c.slice(0));return true}}registerProcessor("cap",C)`], { type: "application/javascript" }));
const callError = (e) => {
  const m = String(e && e.message || e);
  if (m === "bad_code") return "This link isn't valid any more. Ask for a new link.";
  if (m.startsWith("service_")) return "The voice service didn't answer (" + m.slice(8) + "). Try again in a moment.";
  if (m === "token_401" || m === "token_403") return "xAI refused the API key in Settings. Check it and try again.";
  if (m.startsWith("token_")) return "xAI couldn't start a voice session (" + m.slice(6) + "). Try again in a moment.";
  if (e && e.name === "NotAllowedError") return "The microphone is blocked. Allow it for this site in your browser settings.";
  if (e instanceof TypeError) return "This browser couldn't reach the voice service. Check the connection and try again.";
  return "The conversation couldn't start (" + m + ").";
};
const BARGE_RMS = 0.06; // mic level needed to interrupt Grok while it is speaking; tune from the voice log's "mic while Grok spoke" lines
const sendBin = (buf) => { if (G.ws && G.ws.readyState === 1) G.ws.send(buf); }; /* mic audio as a raw PCM16 frame (binary transport) */
const send = (o) => { if (o.type === "session.update" && G.ws) G.ws.upN = (G.ws.upN || 0) + 1; /* every update is answered by one session.updated: the count pairs the state's receipt (syncAck) */
  if (o.type !== "input_audio_buffer.append") vlog("→ " + o.type + (o.item ? " " + (o.item.type === "message" ? "notice: " + String(o.item.content[0].text).slice(40, 120) : o.item.type) : ""));
  if (G.ws && G.ws.readyState === 1) G.ws.send(wire(o)); };
/* every message to the voice service, with legal names swapped for the entity names (lists.js toSpoken): Ara never sees "C.A." */
const wire = (o) => o.type === "input_audio_buffer.append" ? JSON.stringify(o) : toSpoken(JSON.stringify(o)); /* mic audio has no words to swap */
/* Voice log: the last few hundred events of the conversation, kept on this phone so the officer can copy it from Settings when something sounds wrong. */
const LOGKEY = "veleer-voice-log";
let VLOG = lsJSON(LOGKEY, []);
function vlog(text) {
  const d = new Date(); VLOG.push(d.toTimeString().slice(0, 8) + "." + String(d.getMilliseconds()).padStart(3, "0") + " " + text);
  if (VLOG.length > 400) VLOG = VLOG.slice(-400);
  clearTimeout(vlog.t); vlog.t = setTimeout(() => { try { localStorage.setItem(LOGKEY, JSON.stringify(VLOG)); } catch (e) {} }, 500);
}
function b64FromInt16(i16) { const u8 = new Uint8Array(i16.buffer); let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
function int16FromB64(b) { const s = atob(b), u8 = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i); return new Int16Array(u8.buffer, 0, u8.length >> 1); }
function downsample(f32, from) {
  if (from === 24000) return f32;
  const ratio = from / 24000, n = Math.floor(f32.length / ratio), out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = f32[Math.floor(i * ratio)];
  return out;
}
function playChunk(b64) { return playPcm(int16FromB64(b64)); }
const LINE_GAP_S = 1.0; // pause between the end of a phone recording and Ara's queued audio (Carverhill, Oct 28 10:30 PM: "1 or 2 seconds after our audio ends")
function playPcm(i16) {
  if (!i16 || !i16.length) return;
  const buf = G.ctx.createBuffer(1, i16.length, 24000), ch = buf.getChannelData(0);
  for (let i = 0; i < i16.length; i++) ch[i] = i16[i] / 32768;
  const src = G.ctx.createBufferSource(); src.buffer = buf; src.connect(G.out || G.ctx.destination);
  // Ara's audio is queued on the phone's clock: it waits for a phone line still playing ("Still waiting on Ara.") plus LINE_GAP_S so the two never overlap (Carverhill, Oct 28)
  const lineEnd = G.lineEndAt && G.lineEndAt > Date.now() ? G.ctx.currentTime + (G.lineEndAt - Date.now()) / 1000 + LINE_GAP_S : 0;
  statChunk(G.playHead - G.ctx.currentTime, i16.length); /* audiostats.js: a queue that ran dry mid-line is an underrun */
  const at = Math.max(G.ctx.currentTime + 0.02, G.playHead, lineEnd); src.start(at); G.playHead = at + buf.duration;
  if (G.respAudio) { if (G.respAudio.t0 == null) G.respAudio.t0 = at; G.respAudio.end = G.playHead; } /* where this reply's audio sits on the clock, for a truncate on interruption */
  const cap = G.caps && G.caps[G.caps.length - 1]; if (cap) { if (cap.t0 == null) cap.t0 = at; cap.t1 = G.playHead; }
  src.resp = G.respSeq; src.endAt = G.playHead; G.sources.push(src); src.onended = () => { G.sources = G.sources.filter(s => s !== src); if (!G.sources.length) smSend("ARA_PLAYED"); };
}
// a reply that started over the app's line: once 12 letters of its words are in, it is either the app's own line (played from its start, and it holds
// the floor) or Ara's (its sound dropped); a reply that ends shorter is hers (one voice at a time, Dec 13)
const DOUBLED_MS = 8000;
function overDecide(done) {
  const b = G.overBuf; if (replyFate() !== "over" || !b) return; const said = sameWords(G.bot); if (!done && said.length < 12) return;
  G.overBuf = null;
  /* the same words heard (with sound, not cut) in the last 8 s are a doubled line, not the app's, unless the app's line is still waiting (Carverhill's 11:29 AM call, Dec 18: "How much is the amount?" played twice, both Ara's own repeats) */
  const waiting = [G.pendingForce, G.forced && G.forced.text].some(l => lineStart(said, sameWords(l || ""))); /* the app's line still to come: never a double */
  const doubled = !waiting && G.lastLine && !G.lastLine.cut && G.lastLine.audioS >= AUDIO_MIN_S && Date.now() - G.lastLine.at < DOUBLED_MS && lineStart(said, sameWords(G.lastLine.text));
  if (doubled) act("step", `Ara's reply repeats the line just heard ("${G.bot.slice(0, 60)}"): not played again`);
  if (doubled || ![G.lastForcedText, G.pendingForce, G.lastLine && G.lastLine.line].some(l => lineStart(said, sameWords(l || "")))) {
    if (G.dropIfAra === G.respSeq) { if (!done && araIs("generating", "playing")) send({ type: "response.cancel" }); act("step", "The kept reply was Ara's own: dropped now"); } G.dropIfAra = 0; return; } /* dropReply kept it while undecided; its tools stay ignored */
  if (G.dropIfAra === G.respSeq && G.cancelToolsSeq === G.respSeq) G.cancelToolsSeq = 0; G.dropIfAra = 0;
  appLine(); smSend("REPLY_HEARD", { seq: G.respSeq }); act("step", "Not a collision after all: the reply is the app's own line, so it plays");
  b.forEach(e => { if (e.pcm) playPcm(e.pcm); else playChunk(e.delta); });
}
// stop one reply's queued audio and nothing else (Oct 28 10:06 PM: cutting a late scripted copy with stopPlayback() also cut the read-back Ara was still saying)
/* a reply whose sound is not played: cut as a late copy (stopResp), or Ara's over the app's line */
const respDropped = (n = G.respSeq) => G.muteResp === n || replyFate(n) === "over";
function stopResp(seq) { const cut = G.sources.filter(s => s.resp === seq); cut.forEach(s => { try { s.stop(); } catch (e) {} }); G.sources = G.sources.filter(s => s.resp !== seq);
  G.playHead = G.sources.reduce((m, s) => Math.max(m, s.endAt || 0), 0); G.muteResp = seq; if (cut.length) vlog(`reply ${seq}: ${cut.length} queued chunks cut, the rest keeps playing`); }
// the officer talked over Ara: tell the service how much of her reply was actually heard, so her record matches (Oct 25 review item 6; xAI: conversation.item.truncate)
function truncateSpoken() {
  const r = G.respAudio; if (!PROV().forceItem || !r || !r.itemId || r.t0 == null || !G.ctx) return;
  const now = G.ctx.currentTime; if (!(r.end > now + 0.05)) return; /* nothing left to cut: it was all heard */
  const ms = Math.max(0, Math.round((now - r.t0) * 1000)); send({ type: "conversation.item.truncate", item_id: r.itemId, content_index: 0, audio_end_ms: ms });
  vlog(`interrupted after ${ms} ms of ${Math.round((r.end - r.t0) * 1000)}: the rest is cut from the record`); r.itemId = null;
}
function stopPlayback() { if (G.sources.length) vlog(`playback stopped (${G.sources.length} chunks cut)`); G.sources.forEach(s => { try { s.stop(); } catch (e) {} }); G.sources = []; G.playHead = 0; smSend("ARA_PLAYED"); }

// keep the screen on while a conversation runs (the phone would otherwise auto-lock and pause the web app)
async function keepAwake() {
  try { if (G.live && navigator.wakeLock && !G.wake) { G.wake = await navigator.wakeLock.request("screen"); G.wake.addEventListener("release", () => { G.wake = null; if (G.live) act("step", "Screen wake lock released by the phone"); }); vlog("screen kept on"); act("step", "Screen kept on (wake lock)"); } else if (G.live && !navigator.wakeLock) act("step", "No screen wake lock on this phone"); }
  catch (e) { vlog("screen wake lock refused: " + (e && e.name)); act("step", "Screen wake lock refused: " + (e && e.name)); }
}
function letSleep() { try { G.wake && G.wake.release(); } catch (e) {} G.wake = null; }
// locking the phone hides the page: the line is closed a few seconds later and reopened when the app is back (appHidden, voiceline.js); the call ends only if the page stays hidden for a long time
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden" && G.live) appHidden();
  else if (document.visibilityState === "visible" && G.leftFor) { const was = G.leftFor; G.leftFor = null; G.endedByLock = false; toast(was === "calendar-live" ? "Welcome back. The conversation paused while you were in Google Calendar; tap the mic to carry on." : "Welcome back. If you tapped Save in Google Calendar, the meeting is in your calendar."); }
  else if (document.visibilityState === "visible" && S.pendingCall) { G.endedByLock = false; callDoneModal(); }
  else if (document.visibilityState === "visible" && G.endedByLock) { G.endedByLock = false; resumeModal(); }
});
// speaking speed: Grok's audio.output.speed (0.7 to 1.5), set in Settings or by asking the assistant; kept per phone
const SPEEDS = [0.85, 1, 1.15, 1.3], SPEED_NAMES = { 0.85: "Slower", 1: "Normal", 1.15: "A bit faster", 1.3: "Faster" };
const nearSpeed = (v) => SPEEDS.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a, 1);
const talkSpeed = () => nearSpeed(Number(S.settings.speed) || 1);
// the whole session setup; sent again in full when the speed changes mid-call, so nothing else is reset
// xAI voice extras (Oct 24): conversation resumption (a dropped line picks up the whole conversation, tool calls included),
// words for the speech recognizer to listen for, and pronunciation fixes. Each is sent in its own session.update after the
// main one: xAI keeps the previous settings when it turns one down, so a rejected extra can't cost Ara her instructions.
const SAY_AS = { "Fed PAC": "Fed pack", "State PAC": "State pack" }; /* no legal name ("C.A. ...") reaches the voice service (toSpoken, Oct 31); the screens use the spoken names since Dec 9 */
const KEY_WORDS = ["Citizens Alliance", "Qualification", "Cultivation", "Ask Planning", "Ask Made", "Commitment", "Closed Won", "Closed Lost", "substantive", "Ally", "Do Not Solicit", "Do Not Contact", "hands-free", "pledge", "Ara", "New Hampshire", "North Dakota", "Pennsylvania", "Idaho", "Mei Ito" /* the tester guide's household member, heard as "Mae" (Kip's round 2) */];
function keyTerms() {
  const all = [...KEY_WORDS, ...FUNDS, OFFICER, ...S.contacts.map(c => `${c.first} ${c.last}`), ...S.opps.flatMap(o => (o.participants || []).map(p => p.name))].map(w => String(w || "").trim().slice(0, 50)).filter(Boolean);
  return [...new Set(all)].slice(0, 100);
}
const transcriptionCfg = () => ({ language_hint: "en", keyterms: keyTerms() });
function sendExtras() { extraUpdates().forEach(send); }
function extraUpdates() {
  if (!PROV().extras) return []; // xAI only: OpenAI has no resumption, pronunciation table or key terms (transcription goes in the session body)
  const u = [], cfg = sessionCfg();
  u.push({ type: "session.update", session: { resumption: { enabled: true } } });
  u.push({ type: "session.update", session: { replace: SAY_AS } });
  u.push({ type: "session.update", session: { audio: Object.assign({}, cfg.audio, { input: Object.assign({}, cfg.audio.input, { transcription: transcriptionCfg() }) }) } });
  // the officer's words as they speak (conversation.item.input_audio_transcription.updated): its own update, so a refusal keeps the key terms above
  u.push({ type: "session.update", session: { audio: Object.assign({}, cfg.audio, { input: Object.assign({}, cfg.audio.input, { transcription: Object.assign({ model: "grok-transcribe" }, transcriptionCfg()) }) }) } });
  if (quickThinking()) u.push({ type: "session.update", session: { reasoning: { effort: "none" } } }); /* xAI documents "none" for lower latency; the default is "high" */
  if (turnTuned()) { vlog("turn detection " + JSON.stringify(turnDetection())); u.push({ type: "session.update", session: { turn_detection: turnDetection() } }); }
  return u;
}
// Turn detection: when a silence ends the officer's turn and how loud the mic must be to count as speech. The engine's own defaults,
// unless the harness sets window.__turn (consistency runs trying settings against car noise, Oct 28: Grok's reply time doubled in a
// car because its turn detection waits for a silence the rumble never gives). xAI documents only the type, so the extra fields go
// in their own session.update (sendExtras), where a refusal costs nothing else; OpenAI takes them in the session body.
const TURN_DEFAULT = { type: "server_vad" };
const turnDetection = () => Object.assign({}, TURN_DEFAULT, window.__turn || {});
const turnTuned = () => Object.keys(window.__turn || {}).length > 0;
// A high-pass filter on the microphone before capture (Hz, 0 = none): car rumble sits below the voice, so cutting it leaves the
// officer's words and gives the engine the silence it waits for. Off unless the harness sets window.__micHp; a setting if it helps.
const micHighPass = () => Number(window.__micHp || 0);
// xAI items taken from the Oct 25 review (built Oct 28, preview): the service's own idle timer as a backstop to the phone's (road noise keeps
// the phone's from firing), audio as binary frames when the setting is on, and reasoning effort "none" when the setting is on
const binAudio = () => !!PROV().extras && S.settings.binAudio === true; /* raw PCM16 frames both ways instead of base64 inside JSON (a third less data) */
const quickThinking = () => !!PROV().extras && (window.__reasoning || S.settings.reasoning) === "none"; /* window.__reasoning: the harness switch (Kip, Dec 16) */
const IDLE_SERVER_EXTRA_MS = 3000; /* the service's idle timer fires this much after the phone's own, so it only acts when the phone's never did */
const sessionCfg = () => ({ voice: providerVoice(), instructions: sentInstructions(), turn_detection: Object.assign({ type: "server_vad" }, PROV().extras && SCRIPTED() !== "none" ? { idle_timeout_ms: idleMs() + IDLE_SERVER_EXTRA_MS } : {}), /* design 2: no service idle timer, so no check-in turns of its own; the app's timer only (Kip's docs review, Dec 16) */ tools: toolDefs(),
  audio: { input: Object.assign({ format: { type: "audio/pcm", rate: 24000 } }, binAudio() ? { transport: "binary" } : {}), output: Object.assign({ format: { type: "audio/pcm", rate: 24000 }, speed: talkSpeed() * (spookyMode() ? 0.9 : 1) }, binAudio() ? { transport: "binary" } : {}) } }); // spooky mode: a touch slower, like a haunted-house host
const speedName = (v) => SPEED_NAMES[nearSpeed(v)].toLowerCase();
const busy = () => { G.lastAct = Date.now(); };
document.addEventListener("pointerdown", () => { if (G.live) { busy(); if (G.idleEnding) cancelIdle(true); } }, true);
document.addEventListener("input", () => { if (G.live) busy(); }, true);
// The call's sound and mic: a fresh audio context, Ara's output chain (gain + analyser for heard.js), the mic, and the capture node
// that streams PCM to the line. Used at the start of a call and again after the phone was locked: iOS brings a web page's sound back
// on the earpiece after a lock, not the speaker the call started on (Carverhill, Oct 26), and a fresh start puts it back where it was.
async function openAudio() {
  const ctx = new (window.AudioContext || window.webkitAudioContext)(); G.ctx = ctx;
  try { G.out = ctx.createGain(); G.outAn = ctx.createAnalyser(); G.outAn.fftSize = 2048; G.out.connect(G.outAn); G.outAn.connect(ctx.destination); } catch (e) { G.out = G.outAn = null; }
  ctx.resume();
  const micP = navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const wkP = ctx.audioWorklet ? ctx.audioWorklet.addModule(WORKLET_URL).then(() => true, () => false) : Promise.resolve(false);
  micP.catch(() => {});
  const [stream, worklet] = await Promise.all([micP, wkP]);
  if (!G.live || G.ctx !== ctx) { try { stream.getTracks().forEach(t => t.stop()); } catch (x) {} return false; } // hung up, or started over, while the mic was asked for
  G.stream = stream;
  // a phone call, timer, alarm or Siri takes the speaker or mic: the audio pauses or the mic goes quiet
  ctx.onstatechange = () => { if (G.live && G.ctx === ctx && !lineIs("opening") && ctx.state !== "running" && G.selfSuspend !== ctx) soundPaused(ctx); }; /* the app's own pause and resume of a dead clock (heard.js) is not the phone pausing the sound */
  const mine = (tr) => G.stream && G.stream.getAudioTracks().includes(tr); // a mic replaced after a lock no longer speaks for the call
  stream.getAudioTracks().forEach(tr => { tr.onmute = () => { if (G.live && mine(tr) && !lineIs("opening")) micMuted(tr); }; tr.onended = () => micEnded(tr, mine); });
  const srcNode = ctx.createMediaStreamSource(stream);
  const onPcm = (f32) => {
    if (G.ctx !== ctx) return;
      // Echo guard: while Grok's voice is playing, the phone's mic can hear the speaker and Grok cuts itself off.
      // Quiet sound during playback is sent as silence; speaking up over Grok still interrupts it.
      if (G.playHead > G.ctx.currentTime + 0.03) {
        let sq = 0; for (let i = 0; i < f32.length; i++) sq += f32[i] * f32[i];
        const rms = Math.sqrt(sq / f32.length); G.echoPeak = Math.max(G.echoPeak || 0, rms);
        if (rms < BARGE_RMS) f32 = new Float32Array(f32.length); else G.barge = (G.barge || 0) + 1;
      }
      if (!(G.playHead > G.ctx.currentTime + 0.03)) { let sq = 0; for (let i = 0; i < f32.length; i += 4) sq += f32[i] * f32[i]; const lvl = window.__quietMic ? 0 : Math.sqrt(sq / (f32.length / 4)); /* __quietMic: the harness's fake mic is loud */ statMic(lvl);
      if (lvl > SPEAK_RMS) { if (!G.speechSince) G.speechSince = Date.now(); G.loudAt = Date.now(); if (lineIs("reconnecting", "down")) { if (!G.gapLoud) G.gapLoud = Date.now(); else if (Date.now() - G.gapLoud > GAP_SPEECH_MS) G.spokeInGap = true; } } else { G.gapLoud = 0; if (G.speechSince && Date.now() - (G.loudAt || 0) > 8000) G.speechSince = 0; } }
    G.buf.push(downsample(f32, G.ctx.sampleRate));
      const total = G.buf.reduce((n, a) => n + a.length, 0);
      if (total < 2400) return; // ~100 ms
      const i16 = new Int16Array(total); let o = 0;
      G.buf.forEach(a => { for (let i = 0; i < a.length; i++) { const v = Math.max(-1, Math.min(1, a[i])); i16[o++] = v < 0 ? v * 0x8000 : v * 0x7fff; } }); G.buf = [];
      if (binAudio()) sendBin(i16.buffer); else send({ type: "input_audio_buffer.append", audio: b64FromInt16(i16) });
    };
    if (worklet) { G.node = new AudioWorkletNode(ctx, "cap"); G.node.port.onmessage = (ev) => onPcm(ev.data); }
    else { G.node = ctx.createScriptProcessor(4096, 1, 1); G.node.onaudioprocess = (ev) => onPcm(new Float32Array(ev.inputBuffer.getChannelData(0))); }
    if (micHighPass() > 0) { const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = micHighPass(); hp.Q.value = 0.7; srcNode.connect(hp).connect(G.node); vlog(`mic high-pass ${micHighPass()} Hz`); }
    else srcNode.connect(G.node);
    const mute = ctx.createGain(); mute.gain.value = 0; G.node.connect(mute).connect(ctx.destination);
    return true;
}
// The sound engine must be running before Ara speaks. After a Carry on (or any tap) iOS can keep the page's sound "interrupted"
// for a while (Oct 27, 6:17 PM: the line reopened, Ara answered, the phone played nothing and the officer gave up). So the start
// waits this long for it; if it is still held, the officer is told on screen and the call waits (soundPaused, with a longer limit),
// and the line Ara says meanwhile is said again once the sound is back (soundBack).
const SOUND_START_MS = 2000, SOUND_HELD_MS = 30000;
// OpenAI's transcript of the officer's turn often arrives after its tool call (spoken runs, Oct 27: the evidence rule then judged
// the fields against words it had not received and dropped a rating and a meeting type the officer had said). A tool call that
// lands between the end of the officer's speech and the transcript waits for it, this long at most.
const HEARD_WAIT_MS = 2000;
async function soundRunning(ms) {
  const ctx = G.ctx, t0 = Date.now();
  while (G.live && G.ctx === ctx && ctx.state !== "running" && Date.now() - t0 < ms) { try { await ctx.resume(); } catch (e) {} await new Promise(r => setTimeout(r, 100)); }
  if (!G.live || G.ctx !== ctx || ctx.state === "running") return true;
  act("step", `Sound not running ${((Date.now() - t0) / 1000).toFixed(1)} s after the tap (${ctx.state}): the phone still holds it, waiting for it to come back`);
  toast("Your phone's sound is held by another app, a call or Siri. " + botName() + " will carry on as soon as it's back.");
  soundPaused(ctx, SOUND_HELD_MS);
  return false;
}
// the sound is back after a pause: a line Ara said into the silence is said again (the officer heard none of it)
/* a question of Ara's whose playback the phone paused (Carverhill's 8:58 PM call, Oct 31: the sound paused 3.5 s near the end of "Do you want to
   record the ask now, yes or no?" and the app waited 60 s). Once the sound is back and the rest has played, Ara is asked to put the question
   again in her own words, once, with the usual check; nothing if the officer has spoken since. The app says nothing itself. */
const CUT_Q_WAIT_MS = 1500;
function cutLineAt() {
  const r = G.lastLine; if (!G.live || !r || G.cutQ || G.unheardResp) return;
  if (playingLeft() < 0.3 || !/\?\s*$/.test(String(r.text || "").trim())) return;
  G.cutQ = { q: lastQuestionOf(r.text), text: r.text, at: Date.now(), heardN: G.heardN || 0 };
  act("step", `The phone paused the sound while Ara's question was playing ("${G.cutQ.q.slice(0, 80)}")`);
}
function cutQBack() {
  const c = G.cutQ; if (!c || !G.live) return;
  const go = () => {
    if (!G.live || G.cutQ !== c) return;
    if (playingLeft() > 0.1 || replyBusy()) { setTimeout(go, 300); return; }
    G.cutQ = null;
    if (checkNow("ctxWatch") || !G.ws || G.ws.readyState !== 1) return; /* the line closed meanwhile: the reconnect says where we were */
    if ((G.heardN || 0) > c.heardN) { act("step", "The officer spoke after the sound came back: Ara's cut question is not asked again"); return; }
    if (G.lastBotAt > c.at && sameWords(lastQuestionOf(G.lastBot || "")) === sameWords(c.q)) { act("step", "Ara has said her cut question again since (the reconnect): not asked again"); return; } /* Carverhill's 10:58 PM lock, Oct 31: the note from before the lock outlived the reopen */
    const g = `The phone paused the sound while your last question was playing, so the officer missed part of it. Ask it again now, briefly, in your own words, with no apology: "${c.q}"`;
    act("step", `Sound is back: Ara is asked to put her cut question again ("${c.q.slice(0, 80)}")`);
    sayWatch(c.q, g); askReply(g);
  };
  setTimeout(go, CUT_Q_WAIT_MS);
}
function soundBack() {
  const line = G.unheard; G.unheard = null; G.unheardResp = 0;
  if (!line) cutQBack(); else G.cutQ = null;
  if (!line || !G.live) return;
  act("step", "Sound is back: the line Ara said while it was paused is said again");
  forceSay(line, undefined, undefined, 0, true); /* a repeat of her own line: kept scripted whichever way the setting goes */
}
/* the phone took the mic away. At a lock (the page hidden, now or within 1.5 s) that is the lock, not an ending: the mic is started afresh when the
   app is back (Oct 31 11:10 AM call: the mic ended 0.5 s after the page hid and the call ended at once, so he had to tap Carry on) */
const MIC_LOCK_GRACE_MS = 1500;
function micEnded(tr, mine) {
  if (!G.live || !mine(tr)) return;
  const atLock = () => !!G.hiddenAt || document.visibilityState === "hidden";
  const asLock = () => { G.micEndedAtLock = true; act("step", "The phone took the mic as it locked: started afresh when the app is back"); };
  if (atLock()) { asLock(); return; }
  setTimeout(() => { if (!G.live || !mine(tr)) return; if (atLock()) { asLock(); return; } if (MIC_RECOVER()) { micRecover("mic ended"); return; } /* supersedes micLetGo when on */ if (micLetGo()) return; interrupted("mic ended", "Your phone took the microphone away (a call, Siri or the recording dialog)."); }, MIC_LOCK_GRACE_MS);
}
/* the phone let go of a freshly started mic that nothing was said into (Carverhill's 11:21 and 11:30 PM calls, Nov 1: both times 20.0 s after the app
   started the sound and mic afresh, with no officer words since; when he spoke within 20 s the mic stayed): it is started afresh once more, silently,
   once per lock. A second ending, or one after the officer has spoken, is the phone taking the mic and ends the call as before */
const MIC_FRESH_MS = 30000;
function micLetGo() {
  const at = G.audioRestartAt || 0, since = Date.now() - at;
  if (!at || since > MIC_FRESH_MS || G.micLetGoN || (G.lastHeard && G.lastHeard.at > at)) return false;
  G.micLetGoN = 1;
  act("step", `The phone let go of the freshly started mic ${(since / 1000).toFixed(1)} s after the restart, with nothing said into it: started afresh once more`);
  restartAudio("after the phone let go of the fresh mic").then(ok => { if (!ok && G.live) interrupted("mic ended", "Your phone took the microphone away (a call, Siri or the recording dialog)."); });
  return true;
}
/* __micRecover (Kay's choices Dec 19 10:41 AM ET, Kip's go 1:13 PM ET; off by default): the phone ended the mic with the app in view and in focus
   (Jacqueline Dec 18 f9f545d1-mxtfst04: 41.6 s after a fresh start, so micLetGo's 30 s rule sent her straight to the Carry on card, though her phone
   had restarted the mic without a tap twice that minute). Start it afresh, up to MIC_TRIES times an episode (an episode ends once a fresh mic lives
   MIC_SETTLE_MS), MIC_EPISODES a call; then the existing "down" tone and the Carry on card. Out of view or focus (the iOS "Stop audio recording?"
   dialog: their tap is the fix): the tone and the card, as before. No new spoken line: the existing "Mic reconnecting" recording */
const MIC_RECOVER = () => window.__micRecover !== "off", /* default ON Dec 19 1:45 PM ET (Kip live A/B 3/3 vs 0/1) */ MIC_TRIES = 2, MIC_RETRY_MS = 2000, MIC_SETTLE_MS = 20000, MIC_EPISODES = 2;
function micRecover(why) {
  const r = G.micRecover || (G.micRecover = { eps: 0, n: 0, at: 0 });
  if (!(r.n && Date.now() - r.at < MIC_SETTLE_MS + MIC_RETRY_MS)) { r.eps++; r.n = 0; } /* a fresh mic that lived MIC_SETTLE_MS: a new episode */
  const stop = !micInView() ? "the app isn't in view or in focus" : r.eps > MIC_EPISODES ? `the phone took the mic ${MIC_EPISODES + 1} times this call` : r.n >= MIC_TRIES ? `${MIC_TRIES} fresh starts didn't hold` : "";
  if (stop) { act("step", `The phone ended the mic (${why}) and ${stop}: the tone, then the Carry on card`); micStatusBack();
    if (G.ctx && G.ctx.state === "running") cue("down");
    setTimeout(() => { if (G.live) interrupted("mic ended (" + stop + ")", "Your phone took the microphone away (a call, Siri or the recording dialog)."); }, 700); return; } /* the tone plays before the call's sound closes */
  r.n++; r.at = Date.now();
  act("step", `The phone ended the mic (${why}) with the app in view: starting it afresh without a tap (try ${r.n} of ${MIC_TRIES}, episode ${r.eps} of ${MIC_EPISODES})`);
  const said = r.n === 1 && (G.status = MIC_STATUS, paintCall(), sayLocal(MIC_LINE, "mic")), wait = said ? Math.max(0, (G.lineEndAt || 0) - Date.now()) : 0;
  setTimeout(() => { if (!G.live) return;
    restartAudio(`after the phone ended the mic (try ${r.n})`).then(ok => { if (!G.live) return;
      if (ok) { micStatusBack(); act("step", `The mic came back without a tap (try ${r.n})`); return; }
      setTimeout(() => { if (G.live) micRecover("the fresh start failed"); }, MIC_RETRY_MS); }); }, wait); /* the line plays to its end first: a fresh start closes the old sound */
}
// After a lock: start the sound and mic afresh (see openAudio); if the phone refuses (no running sound in a moment), the old ones stay
async function restartAudio(why, o = {}) {
  const oldCtx = G.ctx, oldStream = G.stream, oldOut = G.out, oldAn = G.outAn, oldNode = G.node;
  stopPlayback(); G.buf = [];
  if (o.closeFirst) { try { oldStream && oldStream.getTracks().forEach(t => t.stop()); } catch (e) {} try { oldCtx && oldCtx.close(); } catch (e) {} } /* a dead engine is closed before the fresh one opens (Nov 1: opened beside it, the fresh one had a dead clock too) */ // the sound and mic waits are left alone: their ticks end by themselves once the old context and stream are replaced (zeroing G.micMutedAt here ended a call at the unlock: Oct 26, 10:53 AM)
  try {
    if (!await openAudio()) throw new Error("not opened");
    const ctx = G.ctx; for (let i = 0; i < 15 && ctx.state !== "running"; i++) { try { await ctx.resume(); } catch (e) {} await new Promise(r => setTimeout(r, 100)); }
    if (ctx.state !== "running") throw new Error("sound " + ctx.state);
    if (!o.closeFirst) { try { oldStream && oldStream.getTracks().forEach(t => t.stop()); } catch (e) {} try { oldCtx && oldCtx.close(); } catch (e) {} }
    if (typeof linePrep === "function") linePrep();
    G.audioRestartAt = Date.now();
    act("step", why ? `Sound and mic started afresh ${why}` : "Sound and mic started afresh after the lock, so Ara comes back on the speaker the call started on, not the earpiece");
    return true;
  } catch (e) {
    try { G.ctx && G.ctx !== oldCtx && G.ctx.close(); } catch (x) {} try { G.stream && G.stream !== oldStream && G.stream.getTracks().forEach(t => t.stop()); } catch (x) {}
    if (o.closeFirst) { act("step", "Couldn't start the sound afresh " + (why || "") + " (" + String(e && e.message || e).slice(0, 60) + "): the dead engine was closed first, so there is no sound to keep"); return false; }
    G.ctx = oldCtx; G.stream = oldStream; G.out = oldOut; G.outAn = oldAn; G.node = oldNode; if (oldCtx && oldCtx.state !== "running") oldCtx.resume().catch(() => {});
    act("step", "Couldn't start the sound afresh " + (why || "after the lock") + " (" + String(e && e.message || e).slice(0, 60) + "): keeping the old sound and mic");
    return false;
  }
}
/* one fresh state per call (Carverhill's 8:20 AM call, Dec 16: a goodbye flag left over from the call before made five yeses to "end the call now?" do nothing).
   Every G.* setting starts unset at each call start, except the ones below that live across calls; a new cross-call setting must be named here */
const CALL_KEEP = new Set(["live", "ws", "ctx", "stream", "node", "out", "outAn", "sources", "playHead", "selfSuspend", "buf", "status", /* audio and the line */
  "session", "visit", "lastRow", "lastAct", "clockSeen", "naOpen", /* the activity log and the screens */
  "resume", "keepRecent", "keepHands", "keepArm", "recent", "saves", "convId", "convAt", "warm", "warmTyped", "passReady", /* Carry on, and the line warmed on the first touch */
  "endedByLock", "lockResume", "micEndedAtLock", "hiddenAt", "lockPaused", "soundPausedAt", "micMutedAt", "leftFor", "callWatch", "interrupting", /* a call cut off by the phone */
  "lastSave", "whatNext", "hfBack", "hfForm", "cultUI", "asgOpp", "fromSearch", "pos", "posErr", "locWatch", "geminiHandle", "replaying"]); /* undo, screens, location */
const CALL_TIMERS = ["askWatch", "downTimer", "forceTick", "forceTimer", "idleTick", "idleTimer", "netTick", "pauseWatch", "qTimer", "syncTimer", "thinkT", "tickWatch", "pingTick", "heldTimer", "echoTimer", "unansweredT", "playWait"]; /* a new G timer goes here too */
const RESUME_KEEP = new Set(["lastSaved", "savedLine", "justNow", "nextCtx", "heardLines", "heardN", "formEndN"]); /* Carry on picks up the same conversation: what was saved and said stays */
function freshCall() { CALL_TIMERS.forEach(k => { clearTimeout(G[k]); clearInterval(G[k]); }); Object.keys(G).forEach(k => { if (!CALL_KEEP.has(k) && !(G.keepRecent && RESUME_KEEP.has(k))) delete G[k]; }); }
async function startCall(opening) {
  if (voiceOff()) return; /* keyboard trial: no conversation starts (taps on voice controls get the note) */
  freshCall();
  try { if (spkCtx && spkCtx.state === "running") spkCtx.suspend(); } catch (e) {} // the Halloween sound engine rests during a conversation
  vlog("=== conversation started" + (opening ? ": " + opening.slice(0, 80) : ""));
  if (navigator.audioSession) vlog("audio session: " + navigator.audioSession.type);
  G.session = deviceId().slice(0, 8) + "-" + Date.now().toString(36); logReady(); act("start", opening ? opening.replace(/^The officer opened the conversation from the app: /, "Tapped: ") : "Tapped the mic");
  pickArm(!!G.keepRecent); /* before keepRecent is cleared: Carry on keeps its conversation's mode */
  if (!G.keepRecent) { G.recent = []; G.saves = []; G.convId = null; } G.keepRecent = false;
  G.live = true;
  if (typeof locStart === "function") locStart();
  G.hands = true;
  G.freshStarts = new Set();
  dropResume();
  act("step", G.keepHands ? "hands-free kept on after Carry on" : "hands-free on from the start (the default since Oct 25; \"I've parked\" turns it off)");
  act("step", `Settings: scripted lines ${SCRIPTED()}${armNote()}, thinking ${quickThinking() ? "quick" : "careful"}`); /* so a test run shows which design it ran (Kip, Dec 16) */
  G.keepHands = false; /* Carverhill, Oct 25: hands-free is the default for everyone */
  { const vb = document.querySelector("#overlay .vfill");
    if (vb) vb.remove(); }
  G.status = "Connecting…"; smSend("CALL_START");
  G.bot = "";
  G.caps = [];
  G.tourItems = [];
  G.respItems = [];
  G.handled = new Set(); /* every other per-call setting was cleared by freshCall */
  busy();
  G.tickAt0 = 0; G.idleTick = setInterval(idleCheck, 1000);
  paintCall();
  render();
  keepAwake();
  try {
    const warm = typeof takeWarm === "function" ? takeWarm() : null; /* a line that started opening when the mic button was first touched (Oct 28) */
    G.t0 = Date.now(); G.heardAt = 0; G.passReady = !!TOK.p || !!warm;
    const tokP = warm ? warm.tokP : getToken(); tokP.catch(() => {});
    const [token, audio] = await Promise.all([tokP, openAudio()]); // the mic, the voice pass and the audio code all at once, not one after another
    if (!G.live) return; // hung up while connecting
    if (!audio) throw new Error("no sound");
    await soundRunning(SOUND_START_MS); if (!G.live) return; /* after a Carry on the phone can still hold the sound (Oct 27, 6:17 PM: Ara came back and was never heard) */
    // spooky or Christmas mode: Ara is the host from her very first words
    const boo = spookyMode() ? "Mwahaha... welcome to the haunted CRM. " : xmasMode() ? "Ho ho ho... Merry Christmas, and welcome to the Christmas CRM. " : "";
    const hello = S.settings.userName ? boo + helloLine(OFFICER) : `${boo}Hi, I'm ${botName()}, what's your first name?`;
    if (S.settings.userName && G.hands) { S.settings.hfGreeted = (S.settings.hfGreeted || 0) + 1; save(); } // one more call greeted with hands-free on (after the line is built, so this call still gets the full one)
    // the greeting is scripted (said word for word by the app's line); a tapped request is the officer's input, with the greeting folded in
    const first = opening ? () => notice(S.settings.userName ? opening : opening + ` You don't know their name yet: first say "${hello}", then call set_user_name, then help with that.`) : () => forceSay(hello);
    G.drops = 0; openSocket(token, first, false, warm);
  } catch (e) { endCall("couldn't start: " + String(e && e.message || e)); if (String(e && e.message) === "bad_code") codeModal(opening); else toast(callError(e)); } /* the reason goes to the activity log (four silent ends on Oct 26) */
}
// the greeting says that hands-free is on (Jacqueline, Oct 27: nobody told her, so she tapped Save and then tapped hands-free off by
// accident). The full line plays on a phone's first HF_GREET_FULL calls, a shorter one after that.
const HF_GREET_FULL = 3;
function helloLine(name) {
  const first = String(name || "").split(" ")[0], me = botName();
  if (G.live ? !G.hands : false) return `Hi ${first}, I'm ${me}, what would you like to do?`; // before a call starts, hands-free will be on (the default)
  return (S.settings.hfGreeted || 0) < HF_GREET_FULL ? `Hi ${first}, I'm ${me}. Hands-free is on, so you don't need to look at your phone: I'll read each form back and save it when you say yes. What would you like to do?`
    : `Hi ${first}, I'm ${me}, hands-free is on. What would you like to do?`;
}
/* ---------- interrupted conversations: a phone call, timer, Siri or locking the phone cuts the mic and speaker ---------- */
// keep the last few lines said, so a new conversation can pick up where the old one stopped
const RECENT_TAIL = () => window.__recentTail !== "off"; /* default ON Dec 19 10:21 AM ET (Kip A/B ON 3/3 vs OFF 2/3) */ /* Kip Dec 19 Flow 8 2afba6e4-mxuj6co7: a 430-char FAQ + substantive question lost its question to the 300-char cut */
function recent(who, text) { const s = String(text), kept = RECENT_TAIL() && s.length > 300 ? `${s.slice(0, 120)} … ${s.slice(-170)}` : s.slice(0, 300);
  const r = (G.recent = G.recent || []), line = `${who}: ${kept}`, last = r[r.length - 1] || "";
  const grow = (a, b) => { const x = a.toLowerCase().replace(/[^a-z0-9@$ ]/g, " ").replace(/\s+/g, " ").trim(), y = b.toLowerCase().replace(/[^a-z0-9@$ ]/g, " ").replace(/\s+/g, " ").trim(); return y.startsWith(x) || x.startsWith(y); };
  if (who === "Officer" && last.startsWith("Officer: ") && grow(last.slice(9), s)) { r[r.length - 1] = line; return; } /* the service sends a transcript several times as it grows (Oct 28): keep one entry */
  r.push(line); if (r.length > 8) r.shift(); }
function draftSummary() {
  if (!V || !ACTIONS[V.action]) return "";
  const A = ACTIONS[V.action], t = V.target || {}, who = t.contact ? nameOf(t.contact) : "";
  const have = (A.fields || []).filter(f => V.data && V.data[f.k] !== undefined && V.data[f.k] !== "" && V.data[f.k] !== false).map(f => `${f.label}: ${V.data[f.k]}`);
  const need = (A.fields || []).filter(f => f.req && shownWhen(f, V.data || {}) && (!V.data || V.data[f.k] === undefined || V.data[f.k] === "")).map(f => f.label);
  return `The "${A.title}" form${who ? ` for ${who}` : ""} is still open on screen, not saved yet. Filled in so far: ${have.join("; ") || "nothing"}.${need.length ? ` Still needed: ${need.join(", ")}.` : ""}`;
}
const RESUME_KEY = "resumeKeep";
const resumeInfo = (plain, last) => ({ at: Date.now(), session: G.session || "", lines: (G.recent || []).slice(), draft: draftSummary(), where: (typeof formPosition === "function" && formPosition() || {}).where || "", what: V && ACTIONS[V.action] ? ACTIONS[V.action].title : "", hands: !!G.hands, arm: G.arm || "", plain: plain || "", killed: !!last, last: last ? String(last.text).slice(0, 160) : "", lastAt: last ? last.at : 0 });
// the phone closed the page in the middle of a call (iOS, Oct 28, twice right after a reconnect): nothing logs the end, so every log row keeps a copy of the call;
// the next open logs the silent end against that call and offers Carry on
const KILLED_PLAIN = "Your phone closed the app in the middle of the conversation.";
// a copy of the cut-off conversation on the phone: a page the phone discarded (while locked) can still offer Carry on; cleared when a call ends or starts normally
// the copy is refreshed on every log row and every 2 s, so the next open can say when the page died
function keepAlive() { if (!(G.live && G.session && G.lastRow && !G.lockPaused && document.visibilityState === "visible")) return; if (Date.now() - (G.keptAt || 0) < 1500) return; G.keptAt = Date.now(); keepResume(KILLED_PLAIN, G.lastRow); }
function keepResume(plain, last) { try { localStorage.setItem(RESUME_KEY, JSON.stringify(resumeInfo(plain, last))); } catch (e) {} }
function dropResume() { try { localStorage.removeItem(RESUME_KEY); } catch (e) {} }
function restoreResume() { const r = lsJSON(RESUME_KEY, null); dropResume(); if (!r || Date.now() - r.at > 30 * 60e3 || !r.lines || !r.lines.length) return false;
  r.lost = r.what; r.what = ""; r.draft = ""; r.where = ""; G.resume = r;
  if (r.killed) act("step", `The last call ended without the app noticing: the phone closed the page ${Math.round((Date.now() - r.at) / 1000)} s ago, ${Math.round((r.at - (r.lastAt || r.at)) / 1000)} s after "${r.last}". Offering Carry on`, r.session || undefined); /* logged against the cut-off call */
  else act("step", `The last page was closed by the phone while a conversation was paused (${Math.round((Date.now() - r.at) / 1000)} s ago): offering Carry on`);
  resumeModal(); return true; }
function interrupted(why, plain) {
  if (!G.live || G.interrupting) return; G.interrupting = true;
  vlog("conversation interrupted: " + why);
  G.resume = resumeInfo(plain);
  endCall("interrupted: " + why); G.interrupting = false; G.hiddenAt = 0; keepResume(plain);
  if (document.visibilityState === "visible") resumeModal(); else G.endedByLock = true;
}
function resumeModal() {
  const r = G.resume;
  if (!r || Date.now() - r.at > 30 * 60e3 || (!r.lines.length && !r.draft)) { G.resume = null; toast("The conversation ended. Tap the mic to carry on."); return; }
  const h = document.getElementById("modal");
  h.innerHTML = `<div class="scrim center"><div class="wmodal" role="dialog" aria-modal="true" aria-labelledby="rsmTitle">
    <span class="wl-mic">${mic(22)}</span>
    <h2 id="rsmTitle">Your conversation was interrupted</h2>
    <p>${r.plain ? esc(r.plain) : "A call, an alarm or the phone locking cut it off."}${r.what ? ` Your “${esc(r.what)}” form is still here, not saved.` : r.lost ? ` Your “${esc(r.lost)}” form went with it and will need filling in again.` : ""} ${esc(botName())} can pick up where you left off.</p>
    <button class="btn blue vc" id="rsmGo">${mic(16)} Carry on</button><button class="btn quiet" id="rsmX">Not now</button></div></div>`;
  document.getElementById("rsmX").onclick = () => { G.resume = null; dropResume(); h.innerHTML = ""; };
  document.getElementById("rsmGo").onclick = () => { h.innerHTML = ""; const r2 = G.resume; G.resume = null; G.recent = r2.lines.slice(); G.keepRecent = true; G.keepHands = r2.hands; G.keepArm = r2.arm || ""; startCall(resumeLine(r2)); };
}
const resumeLine = (r) => `The officer's last conversation with you was cut off (a phone call, an alarm or the phone locking) and they tapped Carry on. ${r.lines.length ? `The last things said were:\n${r.lines.join("\n")}\n` : ""}${r.draft ? r.draft + " Nothing on that open form is saved yet: never say it is saved, marked or done, say it's on the form. " + (r.where ? r.where + " " : "") : ""}${r.hands ? "Hands-free mode is still on: you save with the officer's yes after a read-back, as before. Don't announce it. " : ""}Say "${spookyMode() ? "Welcome back to the haunted CRM" : xmasMode() ? "Welcome back, and Merry Christmas" : "Welcome back"}"${spookyMode() ? " in your haunted-house host voice" : xmasMode() ? " in your warm Christmas host voice" : ""} and, in one short sentence, what you were doing together, then ask the next question needed to finish it. Do not start over or ask for anything already filled in. Anything already done before the cut-off stays done${spookyMode() ? " (spooky mode is already on: don't turn it on again or announce it)" : xmasMode() ? " (Christmas mode is already on: don't turn it on again or announce it)" : ""}; never redo it.`;
function endCall(why) {
  clearInterval(G.idleTick); clearInterval(G.netTick); cancelIdle(true); G.endAsked = 0;
  G.live = false; G.hands = false; G.saveCheck = null; formBack(); G.savedByWords = 0; G.sync = null; G.syncN = 0; G.syncPending = null; G.stateOkAt = 0; clearTimeout(G.syncTimer); G.hfYesAt = 0; G.resumedHeardN = 0; G.qGuide = ""; G.askGuide = ""; stopPlayback(); letSleep(); if (typeof downEnd === "function") downEnd(); if (typeof locStop === "function") locStop();
  try { G.ws && G.ws.close(); } catch (e) {} closeTries();
  try { G.stream && G.stream.getTracks().forEach(t => t.stop()); } catch (e) {}
  try { G.ctx && G.ctx.close(); } catch (e) {}
  vlog("=== conversation ended");
  if (!/^interrupted/.test(why || "")) dropResume();
  if (G.session) { act("end", "Conversation ended" + (why ? " (" + why + ")" : "") + (typeof locInfo === "function" ? locInfo() : "") + syncSummary() + ` [scripted lines ${SCRIPTED()}${G.arm ? ", alternate" : ""}]`);
    G.session = null; }
  resetCall();
  paintCall(); render();
  // a form left open gets its voice button back, keeping what was filled in
  if (V && document.getElementById("draftForm")) { V.data = readDraft(); renderOverlay(); }
  setTimeout(prefetchToken, 1000);
}
// a call has ended: the line, the turn, the scripted-line watches and the call's clocks go back to their start
function resetCall() {
  smSend("CALL_END"); G.micEndedAtLock = false; /* the machine ends any check waiting on Ara */
  G.ws = G.stream = G.ctx = G.node = null;
  G.buf = [];
  resetTurn();
  G.drops = 0;
  G.lastMsg = 0;
  G.retriedAt = 0;
  G.dropNext = false;
  G.speechSince = 0;
  G.spokeInGap = false;
  G.undoSaid = false;
  G.forced = null;
  G.lateForced = null;
  G.lastBot = "";
  G.lastBotAt = 0;
  G.unheard = null;
  G.unheardResp = 0;
  G.cutQ = null;
  G.clockSeen = null; G.clockStuckAt = 0; G.clockStuckN = 0; G.clockGaveUp = false;
  G.pauseBackAt = 0; clearTimeout(G.pauseWatch);
  G.resend = null;
  if (G.silentWait) { clearTimeout(G.silentWait.still);
    clearTimeout(G.silentWait.resend);
    G.silentWait = null; }
  clearTimeout(G.forceTimer);
  G.soundPausedAt = 0;
  G.micMutedAt = 0;
  G.hiddenAt = 0;
  G.lockPaused = 0;
  G.lockResume = false;
  G.saveAck = null;
  G.idleAt = 0;
  clearTimeout(G.qTimer);
  clearTimeout(G.askWatch);
  clearTimeout(G.tickWatch);
}
function tellPicked(kind) {
  if (!G.live) return;
  whenIdle("instr");
  const c = focusContact(); if (!c) return;
  const o = kind === "opp" ? oppById(S.sel.opp) : openOpp(c.id);
  const what = kind === "opp" ? `the opportunity ${o.name} (${o.stage}) for ${nameOf(c)}` : `the contact record for ${nameOf(c)}${o ? ` (open opportunity in ${o.stage})` : " (no open opportunity)"}`;
  guide(`The officer tapped on screen and opened ${what}; Right now names ${nameOf(c)} as the contact they mean. In one short sentence, say you see they picked ${nameOf(c)} and ask what they'd like to do.`);
}
// Commands the app carries out itself, so they work the same way every time instead of depending on the model
const VOICE_CMDS = [
  [/^(undo( that| it)?|undo (the )?last (change|one)|undo (that|the|this|my) (?!undo$)[a-z]+)$/, "undo"], /* "Undo that decline" (Kip All T7 B2, Dec 17) */
  [/^(put (it|that) back|bring (it|that) back|undo (the|that) undo|restore (it|that)|i want (it|that) back)$/, "putback"], /* not "redo": that starts a form over (CMD_RESTART) */
  [/^(go back|back|take me back)$/, "back"],
  [/^((turn on |switch on |start |use )?(hands ?free|driving)( mode)?( on)?|(i'm|i am) driving( now)?)$/, "hfon"],
  [/^((turn off |switch off |stop |end )(hands ?free|driving)( mode)?|(hands ?free|driving)( mode)? off|(i'm|i am|i've|i have) (parked|stopped driving)( now)?)$/, "hfoff"],
  [/^(say (that|it) again|repeat( that| it)?|what did you say|come again)$/, "repeat"],
  [/^((what|which)('s| is| are)?( the)?( fields?| details?| information| info| else| more| things?)?( are| is| do you| does it| do we| still| yet)*( still| else)? ?(left|missing|remaining|outstanding|needed|need|to go|to fill in|do you need|does it need|do you still need)( to (fill|be filled) in| on the form| to fill| on it)?|(is there )?anything (else )?(left|missing|still needed)( to fill in)?)$/, "left"], // "what fields are left?" (Jacqueline's call, Oct 27)
];
// Cancel and start over are said many ways ("let's cancel this contact and start a new one"): the sentence counts when,
// once its cancel or start-over words are found, everything left is filler such as "this", "the form" or "please".
const CMD_CANCEL = /\b(cancel(led)?|close|discard|scrap|ditch|delete|exit|quit|abandon|get rid of|throw (it |this |that )?away|never ?mind|forget|clear (my |the |this )?screen|(i|we) (don't|do not) want to (do|finish|continue|fill in|fill out|keep going with)( with)?|(i'm|i am|we're|we are) done with)\b/g;
const CMD_RESTART = /\b(start (it |this |that )?(over|again)|start (a )?(new|fresh)( one)?|begin again|from scratch|(a )?(new|fresh) one|redo|reset|wipe|erase|clear (it|this|that|the|everything|all)( form| draft| fields)?)\b/g;
const CMD_FILLER = new Set("and then but so oh no actually just please ok okay i i'd we let's lets let us want to like would could can you go ahead need should this that it the my a an form draft screen one anymore any more now all whole thing of for me right away contact meeting task interaction report entry everything out up instead".split(" "));
function formCommand(t) {
  if (t.split(" ").length > 14) return null;
  const words = t.replace(CMD_CANCEL, " C ").replace(CMD_RESTART, " R ").split(" ").filter(w => w && !CMD_FILLER.has(w));
  if (!words.length || words.some(w => w !== "C" && w !== "R")) return null;
  return words.includes("R") ? "restart" : "cancel";
}
function cancelForm() { const what = ACTIONS[V.action].title, back = V.backTo; V = null; formEvent("FORM_CLOSED"); renderOverlay(); if (back) go(back); return what; }
function restartForm() { V.history = []; V.worked = {}; V.data = prefill(V.action, {}, V.target); V.fromVoice = new Set(); V.askedOptional = false; V.opt = null; formEvent("FORM_ASKING"); renderOverlay(); return ACTIONS[V.action].title; }
/* "Can you please undo that?" (Kip All T7 #3, Dec 18 14:20:12 UTC: read as a side question, nothing undone) */
const POLITE_LEAD = /^((please|okay|ok|um|uh|hey|ara|so|(can|could|would|will) you) )+/;
// "Can you please undo the last action on Daniel Reyes's assignment so I can accept it?" (Kip All T7 #3, 2 min after the save): an undo that names
// the last save's contact is confirmed by the name, so it is undone at once within UNDO_MS (5 min); a bare "Undo." after UNDO_DIRECT_MS still
// asks first (Carverhill, Dec 18 10:56 AM ET, via Kip)
const UNDO_NOT = /\b(no|not|don't|dont|wait|keep|actually|never ?mind|hold on)\b/;
/* window.__undoSay = "on" (preview A/B, v1.6.3, off by default): the reply after any undo the app carried out starts with UNDO_DONE
   (Kip None T7, Dec 18: Ara said "Undoing isn't something I can do from here" after the app had undone it) */
const UNDO_SAY = () => window.__undoSay === "on", UNDO_DONE = "The app has already undone it. Say it as done; never say you can't undo or ask them to say undo again.";
/* the rest of a yes or an undo that asks for more ("Yes. Now record that the ask was made today"), passed on after the app's line. window.__thenSay
   (ON by default since Kip's A/B PASS Dec 19 5:33 AM ET, undo+request 4/4 vs 0/3; "off" turns it off; Kip None Step 1 T2, 499b5a99-mxtneptj): put as something to do, never words to say, since in None it follows "Say this now, word
   for word" and Ara read "Then do what the officer asked next, in their words" aloud */
const THEN_SAY = () => window.__thenSay !== "off";
const nextAsked = (rest) => THEN_SAY() ? `After that line, act on the officer's next request at once (call the tool it needs); never say this instruction aloud. Their request: "${rest}"` : `Then do what the officer asked next, in their words: "${rest}"`;
const undoThen = (then) => UNDO_SAY() ? UNDO_DONE + (then ? " " + then : "") : then;
function undoNamed(text) {
  const clause = turnText(String(text).split(/[.!?]|\b(?:so|because|and then)\b/i)[0]), t = clause.replace(POLITE_LEAD, ""), s = G.lastSave; /* the undo's own clause: "... so I can accept it" asks for more */
  if (V || !/^undo\b/.test(t) || UNDO_NOT.test(t) || !voiceSave(s) || !undoable(s)) return null;
  const c = s.ids && s.ids.contactId != null && contactById(s.ids.contactId); if (!c) return null;
  const first = turnText(c.first || ""), last = turnText(c.last || ""), has = (re) => new RegExp(`\\b${re}\\b`).test(t);
  const named = (first && last && has(`${first} ${last}('s)?`)) || (last.length > 2 && has(`${last}('s)?`)) || (first.length > 2 && has(`${first}'s`)); /* the full name, the last name, or "Daniel's": "I will redo it" never names Will Park */
  const kinds = formKinds(t); return named && (!kinds.length || kinds.includes(formBase(s.action))) ? s : null; } /* "Undo Daniel's meeting" when the last save was a note: asked first, as before */
function cmdOf(text) { /* which voice command the words are, if any */
  const t = String(text).toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z' ]/g, " ").replace(/\s+/g, " ").trim().replace(POLITE_LEAD, "").replace(/ please$/, "");
  const hit = VOICE_CMDS.find(([re]) => re.test(t)); return hit ? hit[1] : formCommand(t); }
/* "Undo that decline. I want to accept the assignment.": the undo opens the sentence and the rest is the next ask (Kip All T7 B2, Dec 17) */
function undoThenRest(text) { const m = String(text).match(/^\s*([^.!?]+)[.!?]\s+(\S.*)$/); return m && cmdOf(m[1]) === "undo" ? m[2].trim() : ""; }
function voiceCommand(text) {
  const named = undoNamed(text); if (named) { stopPlayback(); cutForAppLine(); vlog("voice command: undo (named)"); named.confirmed = true; const u = undoLastSave(named, true); act("step", `The officer asked to undo ${savedName(named)} by name: undone at once`);
    forceSay(u.force.replace(/ What would you like to do\?$/, ""), undoThen(`The undo is done. If the officer's words ask for more ("${String(text).trim()}"), do that now; otherwise ask what they'd like to do next. Never undo again.`), undefined, 0, true); return true; }
  const rest = undoThenRest(text), cmd = rest ? "undo" : cmdOf(text); if (!cmd) return false;
  const who = botName() + ": "; let say;
  if (cmd === "repeat") { const last = (G.recent || []).filter(l => l.startsWith(who)).slice(-1)[0]; if (!last) return false; watchOff("the officer asked for the line again"); say = { force: last.slice(who.length) }; }
  else if (cmd === "left") { if (!V || !ACTIONS[V.action]) return false; say = fieldsLeft(); }
  else if (cmd === "cancel") { if (!V) return false; const what = cancelForm(); say = { force: "Cancelled, nothing was saved. What would you like to do?" }; }
  else if (cmd === "hfon" || cmd === "hfoff") { setHandsFree(cmd === "hfon"); say = null; }
  /* every save in the call, however it was made (Kip round 2, T7: "Undo" after a save that wasn't hands-free got "The app handles that one") */
  else if (cmd === "undo" && rest && !V && voiceSave(G.lastSave) && undoable(G.lastSave) && Date.now() - G.lastSave.at <= UNDO_DIRECT_MS) { const s = G.lastSave; undoLastSave(s, true);
    say = { force: `Undone: ${savedName(s)}. It's not saved.`, then: undoThen(nextAsked(rest)) }; }
  else if (cmd === "undo" && rest) return false; /* not undone at once: the whole sentence goes on as said */
  else if (cmd === "undo" && !(V && (V.history || []).length) && voiceSave(G.lastSave)) say = undoable(G.lastSave) ? undoLastSave(G.lastSave) : `The officer said "undo". The last save, ${savedName(G.lastSave)}, was more than 5 minutes ago, so it can't be undone by voice. Say that in one sentence: a saved record is changed on screen with Edit. Nothing else.`;
  else if (cmd === "putback") say = putBack(text);
  else if (cmd === "undo") { if (!V || !(V.history || []).length) say = `The officer said "undo", but there is no change on an open form to undo. Say so in one short sentence; a saved record is changed with Edit.`;
    else { V.data = V.history.pop(); renderOverlay(); say = `The officer said "undo". The app put the ${ACTIONS[V.action].title} form back the way it was before your last change. Say in a few words what changed back, then carry on.`; } }
  else if (cmd === "restart") { if (!V) return false; say = `The officer said "start over". The app cleared the ${restartForm()} form. Ask for the first detail again.`; }
  else if (cmd === "back") { if (V) return false; const b = document.querySelector("header.top .back"); if (!b) return false; const where = BACK_NAMES[b.dataset.go] || "the previous screen"; go(b.dataset.go); say = { force: `Back on ${where}.` }; }
  vlog("voice command: " + cmd); act("step", "voice command " + cmd);
  stopPlayback(); cutForAppLine(); // drop whatever the model started to do with those words
  if (say === null) hfAnnounce(); else if (say.force) forceSay(say.force, say.then); else guide(say); return true;
}
// Guidance for Ara's next reply only: it travels with the reply request (xAI's per-response instructions), so it never sits in the
// conversation where she could read it aloud (Oct 24: "Skip it and move on. Then ask exactly" was spoken). Nothing to remember goes here.
function guide(text) {
  // a scripted line is on its way: Ara must not say the same words herself (Oct 25: the hands-free line was heard twice)
  const pf = G.forced ? G.forced.text : G.pendingForce; if (pf) text = `The app is saying this itself, in your voice, so don't say it or anything like it: "${pf}". ` + text;
  G.qGuide = G.qGuide ? G.qGuide + "\n" + text : text; whenIdle("create"); }
// Something the officer did on screen that stands for their words (a tapped request): a conversation item, since it is their input
function notice(text) {
  send({ type: "conversation.item.create", item: { type: "message", role: "user", content: [{ type: "input_text", text: "(The officer did this on screen, not spoken) " + text }] } });
  whenIdle("create");
}
// Voice entry points: a request from a button or list line either opens the call with it or passes it to the live call.

const EX_NAME = "Ruth Abernathy";
function exampleFor(line) {
  let m;
  const who = (s) => s || EX_NAME;
  if (/add a contact/i.test(line)) return "Add a contact: Sam Lee, sam.lee@example.org, mobile (555) 010-0142";
  if ((m = line.match(/^Log a meeting(?: with (.+))?$/i))) return `Log a meeting with ${who(m[1])}. We met for coffee and talked about the Pennsylvania campaign`;
  if ((m = line.match(/^Add a task(?: for (.+))?$/i))) return `Add a task for ${who(m[1])} to send the Pennsylvania update by Friday`;
  if ((m = line.match(/^Schedule a meeting(?: with (.+))?$/i))) return `Schedule a meeting with ${who(m[1])} next Tuesday at 10 at Blue Door Cafe`;
  if ((m = line.match(/^Create an opportunity(?: for (.+))?$/i))) return `Create an opportunity for ${who(m[1])}`;
  if ((m = line.match(/^Plan an ask(?: for (.+))?$/i))) return `Plan an ask for ${who(m[1])}: $25,000 to C3, Pennsylvania campaign, on December 1`;
  if ((m = line.match(/^Record (?:an|the) ask(?: for (.+))?$/i))) return `Record the ask for ${who(m[1])}. They said yes to $25,000`;
  if ((m = line.match(/^Record a pledge(?: for (.+))?$/i))) return `Record a pledge from ${who(m[1])} for $25,000, confirmed by email`;
  if ((m = line.match(/^Record a gift(?: for (.+))?$/i))) return `Record a $5,000 gift from ${who(m[1])} by check`;
  if ((m = line.match(/^Record a payment(?: for (.+))?$/i))) return `Record a $5,000 gift from ${who(m[1])} by check`;
  return line.replace(/^Let's /, "");
}

function hintCard(el) {
  const line = el.dataset.say;
  if (voiceOff()) { if (FORM_FOR[line]) pickFor(FORM_FOR[line]); else toast(VOICE_OFF_NOTE); return; } /* keyboard trial: a "Try it" opens the form to type */
  if (S.settings.noHints || el.dataset.nohint) { ask(`"${line}"`); return; }
  const title = (el.textContent || line).trim().replace(/^Try it:\s*/, "").replace(/[“”]/g, "");
  const h = document.getElementById("modal");
  h.innerHTML = `<div class="scrim center"><div class="wmodal hintcard" role="dialog" aria-modal="true" aria-labelledby="hcTitle">
    <span class="wl-mic">${mic(22)}</span>
    <h2 id="hcTitle">${esc(title)}</h2>
    <p>You can do this by voice. Tap the mic and say something like:</p>
    <div class="hc-ex">“${esc(exampleFor(line))}”</div>
    <label class="hc-off" for="hcOff"><input type="checkbox" id="hcOff"> Don't show these hints again</label>
    <button class="btn blue vc" id="hcGo">${mic(16)} Start talking</button>${FORM_FOR[line] ? `<button class="btn out" id="hcType">Type it instead</button>` : ""}<button class="btn quiet" id="hcX">Not now</button></div></div>`;
  const off = () => { if (document.getElementById("hcOff").checked) { S.settings.noHints = true; save(); toast("Hints are off. Turn them back on in Settings."); } };
  document.getElementById("hcGo").onclick = () => { off(); h.innerHTML = ""; ask(`"${line}"`); };
  document.getElementById("hcX").onclick = () => { off(); h.innerHTML = ""; };
  const ty = document.getElementById("hcType"); if (ty) ty.onclick = () => { off(); h.innerHTML = ""; pickFor(FORM_FOR[line]); };
}
function ask(request) {
  if (!G.live) { startCall(request ? `The officer opened the conversation from the app: ${request}` : null); return; }
  if (request) notice(`The officer tapped: ${request}`);
}
// does this reply of Ara's count for a check? Not a silent tool call, the app's own forced line, a dropped double, a cancelled reply or (__handedKeep) a muted one
/* window.__dropSeq = "on" (off by default; Kip's OK Dec 19 8:05 AM ET): a drop mark belongs to one reply. A cancel that hits a reply whose response.done
   already came (still playing on the phone) gets no second response.done, so the bare flag waited and ate the NEXT reply (All T7 a7706a6c-mxrcv5nc and
   c044c125-mxscva51: "Save" after the save line, then 9 s of silence). Marked to a reply number, it is cleared when a newer reply starts. "next" (the
   idle timer's check-in to come) binds to the first reply started within DROP_NEXT_MS and ends on the officer's speech */
const DROP_SEQ = () => window.__dropSeq === "on", DROP_NEXT_MS = 5000;
function markDrop(seq) { G.dropNext = !DROP_SEQ() ? true : seq === "next" ? { next: true, at: Date.now() } : { seq: seq === undefined ? G.respSeq : seq }; }
function dropping() { const d = G.dropNext; if (!d || d === true) return !!d; if (d.next || d.seq === G.respSeq) return !d.next;
  G.dropNext = false; act("step", "A drop mark from an earlier reply was cleared: this reply plays"); return false; }
const replyCounts = (r) => !!(G.bot && G.bot.trim()) && !dropping() && replyFate() !== "over" && G.respForcedSeq !== G.respSeq && (r || {}).status !== "cancelled" && !(HANDED_KEEP() && G.cancelSeq === G.respSeq);
// the officer's final words (turns.js decides which words are final): one log row and one pass of the turn chain per utterance. Returns whether
// a command or answer of the app's took them.
// A known person's first name heard with a different spelling ("Mae Ito" for Mei Ito, Kip round 3: the key terms don't change the service's spelling):
// same last name, and a first name with the same first letter and consonants, is set to the known spelling before anything reads the words
const nameSkeleton = (w) => w[0].toLowerCase() + w.slice(1).toLowerCase().replace(/[aeiouyhw]/g, "");
function knownSpelling(text) {
  let out = String(text || "");
  const key = S.contacts.length + "/" + S.opps.length; if (!knownSpelling.names || knownSpelling.key !== key) { knownSpelling.key = key; knownSpelling.names = keyTerms().filter(w => /^[A-Z][a-z]+ [A-Z][a-z]+$/.test(w)).map(w => w.split(" ")); } /* built again only when contacts or opportunities change */
  out = out.replace(/\b([A-Z][a-z]+)(?= ([A-Z][a-z]+)\b)/g, (f, _, last) => { const k = knownSpelling.names.find(([first, l]) => l === last && f !== first && f.length <= first.length + 1 && nameSkeleton(f) === nameSkeleton(first)); return k ? k[0] : f; }); /* the first name only, so "Add Mae Ito" is read pair by pair */
  if (out !== text) act("step", `Name heard as spelled differently: "${text.slice(0, 80)}" read as "${out.slice(0, 80)}"`);
  return out; }
function officerSaid(text, itemId) { text = knownSpelling(text); G.heardN = (G.heardN || 0) + 1; G.lastFinalAt = Date.now(); busy(); /* their words reset the quiet clock (Pat #49: the hang-up question came 0.1-0.9 s after "Yes.") */
  if (G.ending) { act("user", text); recent("Officer", text); act("step", `"${String(text).slice(0, 40)}" after the goodbye: the call is ending, nothing more is said`); return true; } /* v1.2 item 4: "hold on" after the goodbye got "I'm here", "Go on?" and a third goodbye */
  G.heardWait = null;
  if (!G.turnOpen && !araBusy() && !officerSpeaking()) { G.turnOpen = Date.now();
    G.turnStep = 0; } /* the officer's turn is open until a reply starts (turnWatch); a partial transcript while they are still talking opens nothing (real-line runs Oct 29: "taking a moment" 4 s into a long sentence) */
  G.lastHeard = { text, itemId: itemId || "", n: G.heardN, at: Date.now(), repeat: repeatOf(G.lastHeard, text) };
  (G.heardLines = G.heardLines || []).push({ n: G.heardN, text }); if (G.heardLines.length > 20) G.heardLines.shift(); /* numbered, so a form only counts the words said since the last one ended */
  smSend("WORDS", { text });
  act("user", text);
  recent("Officer", text);
  const cutAt = G.interrupt; turnHeard(text); /* the turn interpreter (turns.js): an interruption is logged here, a hold starts here */
  const took = (typeof idleAnswer === "function" && idleAnswer(text)) || (typeof endAnswer === "function" && endAnswer(text)) || (typeof undoAnswer === "function" && undoAnswer(text))
    || (typeof echoYes === "function" && echoYes(text, cutAt && Date.now() - cutAt.at < INTERRUPT_MS ? cutAt : null)) || (typeof hfYesHeard === "function" && hfYesHeard(text)) || voiceCommand(text) || (typeof undoOffer === "function" && undoOffer(text));
  if (!took && typeof nextStepNo === "function") nextStepNo(text);
  if (typeof yesNoHeard === "function") yesNoHeard(text);
  if (typeof nextAskedByOfficer === "function") nextAskedByOfficer(text);
  if (typeof openQHeard === "function") openQHeard(text, took); /* a command or answer the app took is never also a non-answer */
  const oq = openQ(); if (typeof heardAsk === "function" && heardAsk(text)) guide(oq ? `The officer asked whether you are there. Say "I'm here." and then ask this question again, in your own words: "${oq.line}"` : "The officer heard nothing for a while and asked whether you are there. Say \"I'm here.\" and then say your last line again, word for word."); 
  return took; }
const noActiveReply = (e) => /no active response|response_cancel_not_active/i.test(`${(e.error || {}).code} ${(e.error || {}).message}`);
function onEvent(e) {
  const t = e.type || "";
  if (t === "response.created") { statReplyStart(); smSend("ARA_STARTED"); } else if (/audio\.delta$/.test(t)) { if (!araSounding()) smSend("ARA_SOUND"); } else if (t === "response.done") { statReplyDone(); smSend("ARA_DONE", { words: replyCounts(e.response) }); } /* words: replyCounts, as the app's own checks judge it */; /* the machine hears every reply, dropped ones too */
  if (t === "response.done") G.doneAt = Date.now(); /* askReply resendIfIgnored */
  if (dropping()) { if (t === "response.done") { G.dropNext = false; G.bot = ""; flushQueued(); } if (/delta$/.test(t) || t === "response.done") return; } // the cut-off doubled reply: nothing of it is played or logged
  if (/audio\.delta$/.test(t)) G.spokeSince = Date.now();
  if (t === "input_audio_buffer.speech_started") { G.heardSinceRetry = true; G.speechSince = 0; G.dropIdle = 0; G.dropAuto = 0; G.dropEcho = 0; if (G.dropNext && G.dropNext.next) G.dropNext = false; smSend("SPEECH_START");
    // the officer answered just as the quiet hang-up started (seen Oct 24: Ara said goodbye over "October 24th"): call it off quietly
    if (G.idleAt && Date.now() - G.idleAt < 30000) { G.idleAt = 0;
      clearTimeout(G.idleTimer);
      if (CANCEL_V2()) cancelReply("", true); else if (araBusy()) send({ type: "response.cancel" });
      stopPlayback();
      if (G.forced) { G.forced = null;
        clearTimeout(G.forceTimer); } /* a goodbye still waiting to be said is dropped */
      G.goodbye = false;
      vlog("hang-up called off: the officer spoke");
      act("step", G.idleAsked ? "The officer answered the hang-up question: their words decide" : "Quiet hang-up called off: the officer spoke"); } }
  if (/audio\.delta$/.test(t)) { if (!G.audioSamples) vlog("← audio starts"); G.audioSamples += e.pcm ? e.pcm.length : Math.floor(atob(e.delta || "").length / 2); if (e.item_id && G.respAudio && !G.respAudio.itemId) G.respAudio.itemId = e.item_id; }
  if (t === "session.updated") syncAck(e);
  if (t === "session.created") { vlog(`session created ${Date.now() - (G.t0 || Date.now())} ms after the tap`); netLog(`Session created ${Date.now() - (G.t0 || Date.now())} ms after the tap`); } /* separates the service's connect time from the Worker's when a line is slow */
  if (t === "conversation.item.input_audio_transcription.updated" && e.transcript) { G.heardLive = e.transcript; if (Date.now() - (G.heardLiveAt || 0) > 2000) { G.heardLiveAt = Date.now(); vlog('← officer (so far) "' + String(e.transcript).slice(-120) + '"'); } } /* the officer's words as they speak */
  if (t === "input_audio_buffer.timeout_triggered") { /* the service's own idle timer (its speech detection, not the phone's mic level): its check-in is dropped and the app's goodbye goes instead */
    const early = G.live && Date.now() - (G.lastAct || 0) < idleMs(); /* a form open allows longer than the service's timer (set without one): the phone's own check decides */
    const muted = G.live && !!(G.micMutedAt || G.soundPausedAt || G.hiddenAt); /* the phone has the mic (or the sound) at the moment: the officer can't be heard, so quiet isn't theirs (6:22 PM call, Oct 29: the mic was muted at the start and the idle timer hung up) */
    act("step", "The voice service heard no speech for a while (its idle timer)" + (early ? ": ignored, a form is open and the phone allows " + idleMs() / 1000 + " s" : muted ? ": ignored, the phone has the microphone muted; waiting for it to come back" : "")); if (muted) toast("Your phone has the microphone muted. Waiting for it to come back.");
    if (G.live && CANCEL_V2() && appLinePending()) act("step", "The idle timer came while the app's own line was due: no check-in drop, no hang-up"); /* M2 */
    else if (G.live && !G.idleEnding && !G.idleAt && !early && !muted) { if (CANCEL_V2()) { if (!cancelReply()) markDrop("next"); } else { send({ type: "response.cancel" }); markDrop(araIs("generating") ? undefined : "next"); } idleStart(); } /* V2: a running reply is cut as one; none running, the check-in to come is dropped as before */ else if (early || muted) G.dropIdle = Date.now(); } /* the service still answers its own timer with a check-in ("The candles flicker in approval", Oct 28 4:41 PM call): a reply it starts in the next 5 s is dropped, with no hang-up */
  if (t === "error" && e.error && e.error.code !== "conversation_already_has_active_response" && !noActiveReply(e)) act("step", `${RATE_LIMITED.test(e.error.code || "") ? RATE_TAG : ""}Voice service error ${e.error.code || ""}: ${String(e.error.message || "").slice(0, 160)} (a refused session.update keeps the previous settings)`);
  else if (!/transcript\.delta$|^response\.(content_part|output_item\.added|function_call_arguments\.delta)/.test(t)) {
    if (t === "response.done" && G.idleEnding && G.goodbye) { clearTimeout(G.idleTimer); const left = G.ctx ? Math.max(0, G.playHead - G.ctx.currentTime) : 0; G.idleTimer = setTimeout(idleHangUp, left * 1000 + 500); }
    if (t === "response.created" || t === "response.done" || /function_call/.test(t)) G.turnOpen = 0; /* a reply or a tool call started, or a reply finished: the officer's turn is answered (turnWatch) */
  if (t === "response.done" && G.lateForced && G.lateForced.resp === G.respSeq) G.lateForced.firstAudio = G.audioSamples || 0;
  if (t === "response.done" && G.bot) copyOfficerCheck();
    if (t === "response.done") { if (G.tourEnding) { G.tour = false; G.tourEnding = false; } setTimeout(() => { G.audioSamples = 0; }, 0); if (G.echoPeak) vlog(`mic while Grok spoke: peak ${G.echoPeak.toFixed(3)}, ${G.barge || 0} loud frames passed (interrupt level ${BARGE_RMS})`); G.echoPeak = 0; G.barge = 0; }
    vlog("← " + t + (t === "response.done" ? ` ${e.response && e.response.status}${G.audioSamples ? ` (${(G.audioSamples / 24000).toFixed(1)}s of audio)` : ""}${G.bot ? ' "' + G.bot + '"' : ""}` : "") + (/function_call_arguments\.done/.test(t) ? " " + e.name + " " + String(e.arguments || "").slice(0, 80) : "")
      + (t === "error" ? " " + JSON.stringify(e.error || e).slice(0, 200) : "") + (/input_audio_transcription\.completed/.test(t) ? ' "' + (e.transcript || "") + '"' : ""));
  }
  /* a transcript that is only a sound tag ("[noise] ...") is not the officer speaking (Oct 31 11:04 AM call: car noise was taken as a turn) */
  if (t === "input_audio_buffer.committed") wordsCommitted(e);
  const heardDone = t === "conversation.item.input_audio_transcription.completed", said = heardDone && e.transcript ? transcriptKind(e) : ""; /* piece, early or final (turns.js): only final words are acted on */
  if (heardDone) G.wordsAt = Date.now(); /* any words back, noise or copy too (the no-words log) */
  if (said === "piece") { G.heardLive = e.transcript; G.piecesN = (G.piecesN || 0) + 1; } /* words so far: the caption only */
  else if (said === "early") holdEarly(e);
  else if (said && onlyNoise(e.transcript)) act("step", `Heard only noise ("${String(e.transcript).slice(0, 40)}"): not taken as the officer speaking`);
  else if (said && copyHeard(e)) {}
  else if (said) { const text = joinHeld(e.transcript); if (unfinished(text)) holdUnfinished(text, e.item_id); else officerSaid(text, e.item_id); }
  if (G.forced) forcedEvent(t, e);
  if (t === "response.done" && G.bot && G.unheardResp === G.respSeq) G.unheard = G.bot; /* said into a paused sound engine: said again when it is back */
  if (t === "response.done" && G.resend && G.respSeq === G.resend.resp) G.resend.firstAudio = G.audioSamples || 0; /* how much sound the first telling after the resend had: a second telling is cut only if the first was heard */
  const done = (t === "response.done" && e.response) || {};
  if (t === "response.done") overDecide(true);
  const over = replyFate() === "over"; /* a reply of Ara's over the app's line (heard.js floorHeld) */
  if (t === "response.done" && G.bot && soundedCopy(G.bot)) { G.lastBot = G.bot;
    G.lastBotAt = Date.now();
    act("step", `Ara's line arrived again, this time with sound (${((G.audioSamples || 0) / 24000).toFixed(1)} s): the officer hears it once`);
    if (typeof silentSoundArrived === "function") silentSoundArrived(G.bot);
    if (typeof lineHeard === "function") lineHeard(G.bot, done.status); } /* real Ara run, Oct 29: 13 "said twice" rows were a words-only response followed by its sounded copy */
  else if (t === "response.done" && G.bot && over && G.cutLoggedSeq === G.respSeq) {} /* dropRefusedWords logged it */
  else if (t === "response.done" && G.bot && over) act("step", `Collision: Ara's "${G.bot.slice(0, 80)}" came while the app's line held the floor: not played, and the app's line still stands`);
  else if (t === "response.done" && G.bot && G.cancelSeq === G.respSeq) act("step", `Cancelled, not heard: "${G.bot.slice(0, 120)}"`); /* H3 */
  else if (t === "response.done" && G.bot) { G.lastBot = G.bot; G.lastBotAt = Date.now(); act("grok", G.bot); ruleCheck(G.bot); if (typeof lineHeard === "function") lineHeard(G.bot, done.status); recent(botName(), G.bot); saveAckCheck(G.bot); if (typeof endAskSaid === "function") endAskSaid(G.bot); }
  if (t === "response.done") { contextCheck(e.response || {}); toolCheck(e.response || {}); if (over) {} /* unheard: no check counts it as said */ else if (typeof ynCheck === "function") ynCheck(e.response || {}); if (typeof sayCheck === "function") sayCheck(e.response || {}); replyCheck(e.response || {}); G.bot = ""; }
  if (t === "input_audio_buffer.speech_started") { statBargeIn(playingLeft()); moreWords(); busy(); if (G.idleEnding) { G.idleEnding = false; clearTimeout(G.idleTimer); } /* idleAsked and idleAt stay: the words that follow are the answer (idleAnswer) */ interruptStart(); if (typeof rbTalkOver === "function") rbTalkOver(); if (typeof talkedOver === "function") talkedOver(); truncateSpoken(); stopPlayback(); G.status = "Listening"; G.bot = ""; G.caps = []; paintCall();
    if (G.asked && !araBusy() && PROV().forceItem) { if (G.savedAt && Date.now() - G.savedAt < SAVE_ECHO_MS) act("step", "The officer spoke right after a save: the save confirmation is still coming (not cancelled)"); /* Oct 28 12:54 PM call: a repeated "yes, save it" cancelled the confirmation and the officer heard nothing */
      else dropAsk("The officer spoke while a reply was still requested: that request is dropped (one question, one answer)"); } } /* no response.cancel here: nothing is being generated yet and the service answers "Cancellation failed: no active response found" (Oct 28) */ /* Oct 25 review item 10: stacked re-asks gave three "I'm here" in a row */
  else if (t === "input_audio_buffer.speech_stopped") { G.status = "Thinking…"; G.lastSpeechStop = Date.now();
    smSend("SPEECH_STOP");
    G.heardWait = { n: G.heardN || 0, at: Date.now() };
    const stop = Date.now(), from = speechAt(); setTimeout(() => { if (G.live && from && !((G.wordsAt || 0) > from)) act("step", `The officer spoke for ${(stop - from) / 1000 | 0} s but no words came back from the voice service`); }, NO_WORDS_MS); /* Dec 3: Grant's answers left no trace in the log */
    if (!araBusy()) { G.turnOpen = Date.now();
      G.turnStep = 0; if (typeof thinkArm === "function") thinkArm(); }
    paintCall(); } /* a reply already running (the app's save line on a quick "yes") answers this turn: real-line runs Oct 29 said "Ara's taking a moment" 3 s after every save line */ /* the transcript of this turn is still to come: a tool call before it waits (onTool) */
  else if (t === "response.created" && G.retriedAt && !G.asked && G.spokeSince > G.retriedAt && Date.now() - G.retriedAt < 30000 && !G.heardSinceRetry && !(CANCEL_V2() && appLinePending())) { /* H1: never the app's own line */
    // the late answer to the first ask arrived after the app asked again: one of the two is extra (seen Oct 24: "Just to be sure..." said twice)
    G.retriedAt = 0; vlog("doubled reply: cancelled"); act("step", "Grok started a second answer to the same ask; cut it off"); send({ type: "response.cancel" }); markDrop(); if (CANCEL_V2()) G.cancelAt = Date.now(); return; } /* returns before respSeq moves on: this reply keeps the number */
  else if (t === "response.created") { const req = G.asked || G.createAt; G.createAt = 0;
    if (G.reopenAt) { if (!req && !G.forced) act("step", `A reply started on the new line ${((Date.now() - G.reopenAt) / 1000).toFixed(1)} s after it opened, before the app asked anything (a replay of her last reply, or her own)`); G.reopenAt = 0; } /* __resumeSaved v2 diagnostic: tells a replay from her answer to the ask */
    G.slowSaid = false;
    if (G.dropIdle) { if (Date.now() - G.dropIdle < 5000 && !G.asked && !G.qCreate && !(CANCEL_V2() && appLinePending())) { markDrop((G.respSeq || 0) + 1); /* this reply's number, set below; M2: never the app's own line */
        send({ type: "response.cancel" }); if (CANCEL_V2()) G.cancelAt = Date.now();
        act("step", "The voice service's own check-in after its idle timer: dropped"); }
      G.dropIdle = 0; }
    if (G.dropEcho) { const fresh = !req && !G.forced && Date.now() - G.dropEcho < ECHO_DROP_MS; G.dropEcho = 0; if (fresh) { markDrop((G.respSeq || 0) + 1); send({ type: "response.cancel" }); G.cancelAt = Date.now(); act("step", "Ara's reply to the repeated yes: dropped (the save already answered it)"); } echoReplay(); } /* echoYes (voiceforms.js): the cut part of the save line goes after it */
    if (G.dropAuto) { const fresh = Date.now() - G.dropAuto < SIDE_AUTO_DROP_MS; if (!req && fresh) { markDrop((G.respSeq || 0) + 1); send({ type: "response.cancel" }); G.cancelAt = Date.now(); act("step", "Ara's own reply to the side question: dropped, one guided reply answers it"); } if (!req || !fresh) G.dropAuto = 0; } /* M1 (sideThenReplay, None): an unrequested reply only */
    G.respSeq = (G.respSeq || 0) + 1;
    if (G.dropNext && G.dropNext.next) G.dropNext = Date.now() - G.dropNext.at < DROP_NEXT_MS ? { seq: G.respSeq } : false; /* __dropSeq: the idle check-in is this reply, or never came */
    if (G.muteAuto) { const due = !req && Date.now() - G.muteAuto < MUTE_AUTO_MS; G.muteAuto = 0; if (due) { muteResp("Ara's own reply to the officer's words is muted on the phone: the app's line goes to her after it"); clearTimeout(G.qTimer); G.qTimer = setTimeout(flushQueued, 6000); } } /* __handedKeep (turns.js cutForAppLine): the held request goes at its response.done */
    if (!req && !G.forced && typeof floorHeld === "function" && floorHeld()) { smSend("REPLY_FATE", { seq: G.respSeq, fate: "over" }); G.overBuf = []; /* held until its words decide: the app's own line (a late or sounded copy) plays from the start */ /* unasked, over the app's line: its sound is dropped; a tool call in it still gets its answer */
      act("step", `Collision: Ara started a reply of her own while the app's line held the floor: her sound is dropped (one voice at a time)`); }
    if (G.heldTurn && !req) dropReply("she started on unfinished words", true); /* turns.js holdUnfinished */
    G.respAudio = { itemId: null, t0: null, end: 0 };
    clearTimeout(G.askWatch);
    clearTimeout(G.tickWatch); clearTimeout(G.unansweredT);
    G.askWatch = null;
    G.respAsked = G.asked;
    G.asked = false;
    G.respTool = false;
    G.respItems = [];
    G.bot = "";
    G.caps = (G.caps || []).filter(c => c.t1 && G.ctx && c.t1 > G.ctx.currentTime).concat([{ text: "", t0: null, t1: null }]); }
  else if (/audio\.delta$/.test(t) && (e.delta || e.pcm)) { if (replyFate() === "over" && G.overBuf) G.overBuf.push(e); /* undecided yet: kept */ else if (respDropped()) { /* a cut late copy, or a reply over the app's line: its audio is dropped, not played */ } else { if (heardResp() !== G.respSeq) smSend("REPLY_HEARD", { seq: G.respSeq }); /* a reply the officer hears (heard.js cutLine: only such a reply moves the talk on) */ if (e.pcm) playPcm(e.pcm); else playChunk(e.delta);
    const paused = !G.ctx || G.ctx.state !== "running";
    if (paused) G.unheardResp = G.respSeq;
    const want = paused ? "Ara is talking, but the phone's sound is paused" : "Speaking";
    if (G.status !== want) { G.status = want;
      paintCall();
      if (paused && !G.noSoundSaid) { G.noSoundSaid = true;
        act("step", `Ara's voice arrived but the phone played no sound (sound ${G.ctx ? G.ctx.state : "not started"})`); } }
    if (!paused) G.noSoundSaid = false; } }
  else if (/audio_transcript\.delta$/.test(t) && e.delta) { G.bot += e.delta; overDecide(); const c = replyFate() !== "over" && G.caps && G.caps[G.caps.length - 1]; if (c) c.text += e.delta; capTick(); lateForcedCheck(); staleRbCheck(); resendCheck(); copyQuestionCheck(); roleCheck(); }
  else if (t === "response.done") { flushQueued(); setTimeout(() => { if (G.live && !G.sources.length) { G.status = "Listening"; paintCall(); } }, 300); }
  else if (t === "response.function_call_arguments.done" && (dropping() || (G.cancelToolsSeq && G.cancelToolsSeq === G.respSeq)) && !G.heldTurn) { G.handled.add(e.call_id); /* its output_item.done copy is skipped too */ act("step", `${e.name} ignored: it came in a reply the app dropped (nothing was done, no answer sent: an answer to a call in a cancelled reply is what the service refused with invalid_request_error)`); } /* the service's idle check-in opened the ask result form with no word from the officer (Kip round 3, 21:42) */
  else if (t === "response.function_call_arguments.done") { (G.callSeqs = G.callSeqs || {})[e.call_id] = G.respSeq; onTool(e.call_id, e.name, e.arguments); }
  else if (t === "response.output_item.done" && e.item && e.item.type === "function_call") onTool(e.item.call_id, e.item.name, e.item.arguments);
  else if (t === "conversation.created" && e.conversation && e.conversation.id) { if (G.convId !== e.conversation.id) vlog("conversation " + e.conversation.id); G.convId = e.conversation.id; }
  else if (t === "error" && e.error && e.error.code === "conversation_already_has_active_response" && G.forced && G.forced.viaReply && !G.forced.started) { // OpenAI refused the scripted line's reply request: the line goes again after the running reply, not a plain reply in its place
    const f = G.forced; G.forced = null; clearTimeout(G.forceTimer); G.createAt = 0; araRunning();
    vlog("scripted line refused (a reply already running): sent again after it"); act("step", "Scripted line refused by the engine (a reply already running): sent again after it"); forceSay(f.text, f.then, f.fallback, 0, f.keep); }
  else if (t === "error" && e.error && e.error.code === "conversation_already_has_active_response") { // OpenAI: the request goes again once the running reply is done
    G.asked = false; G.createAt = 0; clearTimeout(G.askWatch); clearTimeout(G.tickWatch); G.askWatch = null; G.qCreate = true; if (!G.qGuide && G.askGuide) G.qGuide = G.askGuide; araRunning();
    vlog("reply request refused (one already running): queued"); act("step", "Reply request refused by the engine (one already running): sent again after it"); }
  else if (t === "error" && noActiveReply(e)) vlog("cancel: no reply was running");
  else if (t === "error" && G.forced && !G.forced.started) { const f = G.forced; G.forced = null; clearTimeout(G.forceTimer); act("step", "Scripted line refused: Ara says it instead"); guide(f.fallback); }
  else if (t === "error") { console.warn("Grok error", e); if (e.error && e.error.message && !/Item not found/i.test(e.error.message)) act("step", "Grok error: " + e.error.message.slice(0, 300)); if (e.error && e.error.message && !/Item not found/i.test(e.error.message)) toast("Voice: " + e.error.message); }
  if (t === "conversation.item.added" && e.item && e.item.id) { if (e.item.type !== "function_call") (G.respItems = G.respItems || []).push(e.item.id); if (G.tour && e.item.type !== "function_call" && !G.tourItems.includes(e.item.id)) G.tourItems.push(e.item.id); }
}
// A new response or session update sent while Grok is still speaking cuts off what it was saying ("Opening the…"), so both wait
// until the current response is done AND its audio has finished playing on the phone (xAI: wait for playback before the next response).
// A scripted line that didn't start in time was said by Ara instead; if xAI then plays it anyway, the officer would hear it twice
// (Oct 25: the read-back twice, then "Are you there?"). The second telling is cut as soon as its words match.
// the same words as the last line, which came without voice audio less than 15 s ago, now with audio: the sounded copy of that line, not a second telling
const soundedCopy = (text) => { const r = G.lastLine; return !!(r && typeof AUDIO_MIN_S !== "undefined" && r.audioS < AUDIO_MIN_S && Date.now() - r.at < 15000 && (G.audioSamples || 0) / 24000 >= AUDIO_MIN_S && sameWords(r.text) === sameWords(text)); };
const NO_WORDS_MS = 5000; /* the officer's speech ended and no words came back by now: logged */
const REPEAT_MS = 6000; /* the service sends the same transcript again, sometimes grown by a word, within a few seconds: that is no new answer */
/* the service's copy of the officer's last words that lands after Ara has spoken again (Grant, Dec 3: "That is right." to the amount check came
   again 2 s later, just as Ara asked "record the ask now, yes or no?", and was taken as a yes). It is no answer to her new line: the app's answer
   checks never see it, and Ara is told so. Returns why it is a copy, or "". */
const speechAt = () => (window.__sm && __sm.facts && __sm.facts.speechAt) || 0; /* when the officer last started speaking (the machine keeps it) */
const repeatOf = (p, text) => { if (!p || Date.now() - p.at >= REPEAT_MS) return false; const a = sameWords(p.text), b = sameWords(text); return b === a || b.startsWith(a + " "); };
function copyAfterAra(e) {
  const p = G.lastHeard; if (!p || Date.now() - p.at >= REPEAT_MS || sameWords(e.transcript) !== sameWords(p.text)) return ""; /* the same words exactly: a copy that grew has new words */
  if (!((G.lastBotAt || 0) > p.at)) return ""; /* no line of Ara's finished since: the repeat flag covers it */
  if (e.item_id && e.item_id === p.itemId) return "the same words item";
  if (araIs("playing")) return "Ara's line was still playing";
  if (speechAt() && speechAt() <= p.at) return "no new speech since"; /* the service marks every start of speech: none since the first words */
  return ""; }
/* a copy: logged, kept out of the answer checks, Ara told; true when it was one */
function copyHeard(e) {
  const why = copyAfterAra(e); if (!why) return false;
  G.copyHeardN = G.heardN || 0; G.heardWait = null; /* the words came: a tool call isn't held for them */
  act("user", e.transcript);
  act("step", `The voice service sent the officer's last words again ("${String(e.transcript).slice(0, 60)}") after Ara spoke (${why}): not an answer to her line`);
  appNote(`(The app noticed this; the officer didn't speak again) "${e.transcript}" was the voice service repeating the officer's earlier words, which you already had. It is not an answer to anything you said after them; if you asked a question since, their answer is still to come.`);
  return true; }
/* only known sound tags are noise: "[B]" is the officer saying the letter B (Oct 31, 2:50 PM call) */
const NOISE_TAG = /\[(noise|background noise|breath|breathing|music|laughter|laughs?|cough(ing)?|sigh|silence|inaudible|static|wind|traffic|applause|clears throat|blank_audio|unintelligible)\]/gi;
const onlyNoise = (s) => { const t = String(s), rest = t.replace(NOISE_TAG, " "); return rest !== t && !rest.replace(/[^a-z0-9]/gi, "").length; };
/* a note from the app into the conversation (never a reply request of its own) */
const appNote = (text) => send({ type: "conversation.item.create", item: { type: "message", role: "user", content: [{ type: "input_text", text }] } });
/* months fold to their short form: the app's lines say "Dec 17" and Ara now says "December 17" (toSpoken) */
const sameWords = (s) => String(s).toLowerCase().replace(/[^a-z0-9$ ]/g, " ").replace(MONTH_FOLD, (m) => MONTH_BACK[m]).replace(/\s+/g, " ").trim();
// the late-copy watches (G.lateForced, G.resend) cut a second telling of the same words; they end when a repeat is wanted: a new line after a
// drop (the re-ask is the first telling on it), "are you there?" (Ara repeats her last line) or "say that again" (Carverhill's 5:50 PM call, Oct 30:
// the re-ask after a second drop was cut as a duplicate of the first telling, and 38 s of dead air followed). The after-save cut keeps standing.
function watchOff(why) {
  const had = (G.lateForced && !G.lateForced.keep) || G.resend; if (G.lateForced && !G.lateForced.keep) G.lateForced = null; G.resend = null;
  if (had) act("step", `The late-copy watch is off (${why}): a repeat of the line is wanted`);
}
function lateForcedCheck() {
  const lf = G.lateForced; if (!lf) return;
  if (Date.now() - lf.at > LATE_FORCE_MS) { G.lateForced = null; return; }
  const said = sameWords(G.bot), want = sameWords(lf.text);
  if (said.length < 12 || !want.startsWith(said.slice(0, 40))) return; // not (yet) the scripted words
  if (!lf.resp) { lf.resp = G.respSeq; return; } // the first telling plays, whichever it is
  if (lf.resp === G.respSeq) return;
  if (!(lf.firstAudio > 12000)) { G.lateForced = null; vlog("scripted line played late, but the first telling had no sound: let it play"); return; } // the officer may not have heard the first one (Oct 25)
  G.lateForced = null; vlog("scripted line played late: duplicate cut"); act("step", "Scripted line played late after Ara said it: cut the repeat");
  send({ type: "response.cancel" }); stopResp(G.respSeq); markDrop(); if (CANCEL_V2()) G.cancelAt = Date.now();
}
// after the phone asked for a soundless line again, two tellings can arrive (the late sound of the first, and the answer to the ask): the first one heard
// with sound plays, the other is cut before it plays (Carverhill's 12:45 PM call, Oct 30: two save lines heard twice, 6 and 4 s apart)
function resendCheck() {
  const r = G.resend; if (!r) return;
  if (Date.now() - r.at > LATE_FORCE_MS / 3) { G.resend = null; return; }
  if (G.respSeq === r.seq) return; /* the words-only response itself */
  const said = sameWords(G.bot), want = sameWords(r.text);
  if (said.length < 12 || !want.startsWith(said.slice(0, 40))) return;
  if (!r.resp) { r.resp = G.respSeq; return; } /* the first telling after the ask plays, whichever it is */
  if (r.resp === G.respSeq) return;
  if (!(r.firstAudio / 24000 >= AUDIO_MIN_S)) { G.resend = null; vlog("the line came again, but the first telling had no sound: let it play"); return; }
  G.resend = null; act("step", "Late copy cut: the line was already heard with sound after the phone asked for it again"); send({ type: "response.cancel" }); stopResp(G.respSeq); markDrop(); if (CANCEL_V2()) G.cancelAt = Date.now();
}
function sentInstructions() { G.sentRules = rulesKey(); G.sentCtx = ctxNow(); return grokInstructions(); }
const playingRaw = () => G.ctx && G.playHead > G.ctx.currentTime + 0.05 ? G.playHead - G.ctx.currentTime : 0; /* audio scheduled past the clock */
const playingLeft = () => typeof clockDead === "function" && clockDead() ? 0 : playingRaw(); /* ...that will be heard: none while the clock is dead (heard.js clockWatch) */
// the service refused a request because a reply is running (one the app never saw start): the queued request waits for it, or for the machine's REFUSED_MS
function araRunning() { smSend("ARA_REFUSED"); clearTimeout(G.qTimer); G.qTimer = setTimeout(flushQueued, 6000); }
function flushQueued() {
  clearTimeout(G.qTimer); G.qTimer = null;
  if (!G.qInstr && !G.qCreate && !G.qSess) return;
  if (G.muteAuto && G.live) { const autoLeft = MUTE_AUTO_MS - (Date.now() - G.muteAuto); /* the service's own reply is still to start: the request waits for it (turns.js cutForAppLine) */
    if (autoLeft > 0) { clearTimeout(G.qTimer); G.qTimer = setTimeout(flushQueued, autoLeft); return; } G.muteAuto = 0; }
  const left = playingLeft();
  if (left > 0 && G.live) { G.qTimer = setTimeout(flushQueued, Math.min(left * 1000 + 60, 1000)); return; }
  if (G.qSess) { G.qSess = false; if (G.live) sessUpdate(sessionCfg()); }
  if (G.qInstr) { G.qInstr = false;
    // the rules changed (hands-free, name, a theme) or the Right now section did (a save, a screen): the instructions go again, updated
    if (G.sentRules !== rulesKey() || ctxNow() !== G.sentCtx) { syncState(G.sentRules !== rulesKey() ? "the rules changed" : "Right now changed"); } }
  if (G.qCreate) { G.qCreate = false; const g = G.qGuide; G.qGuide = ""; askReply(g); }
}
// ---------- Ara's state: told to her the moment it changes, with the service's receipt (Carverhill, Oct 29: "confirm Ara knows the form has been saved") ----------
// Every session.update is answered by the service with session.updated, in order, so the receipt for the state is the n-th session.updated on the
// same line, n = updates sent on it. No receipt in SYNC_RECEIPT_MS: the state goes again once. A line that changed meanwhile carries the state in its own configuration.
const SYNC_RECEIPT_MS = 3000;
function syncStats() { return G.sync || (G.sync = { sent: 0, confirmed: 0, ms: [], missed: 0, resent: 0, guards: {}, guardsAfterReceipt: 0 }); }
function syncState(reason, then) {
  if (!G.live || !G.ws || G.ws.readyState !== 1) { if (then) then(); return; }
  G.syncN = (G.syncN || 0) + 1; sessUpdate({ instructions: sentInstructions() }); syncMark(reason, then); }
function syncMark(reason, then) { /* the update just sent (by syncState, or the line's own configuration) is the one whose receipt is awaited */
  if (!G.ws) { if (then) then(); return; } const ws = G.ws, s = syncStats(); s.sent++;
  const old = G.syncPending && G.syncPending.ws === ws ? G.syncPending : null; /* a newer state supersedes the wait: whatever waited for the old receipt now waits for this one */
  G.syncPending = { ws, seq: ws.upN || 0, reason, at: Date.now(), tries: (old && old.reason === reason ? old.tries : 0) + 1, then: then || (old && old.then) || null };
  act("step", `Ara's state sent (${reason}): ${G.saves && G.saves.length ? "saved so far " + G.saves.length : "nothing saved"}, ${V ? "a form is open" : "no form open"}, version ${G.syncN || 0}`);
  clearTimeout(G.syncTimer); G.syncTimer = setTimeout(syncCheck, SYNC_RECEIPT_MS);
  if (ws.ackN >= (ws.upN || 0)) syncAck(null); /* the receipt was already in (a warmed line) */ }
function syncAck(e) {
  const ws = G.ws; if (!ws) return; if (e) ws.ackN = (ws.ackN || 0) + 1;
  const p = G.syncPending; if (!p || p.ws !== ws || (ws.ackN || 0) < p.seq) return;
  G.syncPending = null; clearTimeout(G.syncTimer); const ms = Date.now() - p.at, s = syncStats(); s.confirmed++; s.ms.push(ms); G.stateOkAt = Date.now();
  act("step", `Ara's state confirmed by the voice service in ${ms} ms (${p.reason}${p.tries > 1 ? ", on the resend" : ""})`); if (p.then) p.then(); }
function syncCheck() {
  const p = G.syncPending; if (!p || !G.live) return;
  if (G.ws !== p.ws) { G.syncPending = null; act("step", `Ara's state (${p.reason}): the line changed before the receipt; the new line's configuration carries it`); if (p.then) p.then(); return; }
  const s = syncStats(); s.missed++; if (p.then) { const t = p.then; p.then = null; t(); } /* whatever waited for the receipt goes on; the officer isn't kept waiting */
  if (p.tries >= 2) { G.syncPending = null; act("step", `Ara's state not confirmed after the resend (${p.reason}): carrying on; a guard answers any stale call`); return; }
  s.resent++; act("step", `No receipt for Ara's state in ${SYNC_RECEIPT_MS / 1000} s (${p.reason}): sent again`); p.ws.ackN = p.ws.upN || 0; syncState(p.reason); } /* the count realigns on the resend: one lost receipt must not leave every later one short */
function syncWait(then) { if (G.syncPending && G.syncPending.ws === G.ws && !G.syncPending.then) G.syncPending.then = then; else then(); }
// a guard that answers a call made on an old picture of the form: counted, and marked when Ara had the state confirmed already (then it's her, not the delivery)
function guardFired(name, detail) { const s = syncStats(); s.guards[name] = (s.guards[name] || 0) + 1; const late = !!(G.stateOkAt && !G.syncPending); if (late) s.guardsAfterReceipt++;
  act("step", `Guard: ${name}${detail ? " (" + detail + ")" : ""}${late ? "; Ara had the state confirmed " + Math.round((Date.now() - G.stateOkAt) / 1000) + " s before, so she acted on an old picture" : "; her state was still on its way"}`); }
function syncSummary() { const s = G.sync; if (!s || !s.sent) return ""; const ms = s.ms.slice().sort((a, b) => a - b), med = ms.length ? ms[Math.floor(ms.length / 2)] : 0;
  return ` State syncs ${s.sent}, confirmed ${s.confirmed} (median ${med} ms), missed ${s.missed}, resent ${s.resent}; guards ${Object.entries(s.guards).map(([k, v]) => k + " " + v).join(", ") || "none"}, after a confirmed receipt ${s.guardsAfterReceipt}.`; }
// Ara talked but didn't call the tool (Carverhill's 8:58 AM call, Oct 30: "We'll fill in the form together as you talk" with no show_contact_draft, then
// "Joe Jones it is" with nothing filled; the call went quiet). The app never opens or fills a form for her (split-brain risk, Carverhill): it asks
// her again for the tool call, at once, up to TOOL_ASKS times; a slow retry gets "Ara's taking a moment" from the usual reply ladder, a fast one nothing.
const TOOL_ASKS = CHECK_RULES.nudge.asks;
const PROMISE_RE = /\b(fill in the form|let'?s (add|create|record|log|start|open|make|set up|get)|i'?ll (open|start|pull up|add|create|record|log|set up|get)|(opening|starting|pulling up|adding|creating|setting up) (the|a|an|your))\b/i; /* word bounds: "fifty-six still open" was "i'll open" (Carverhill's 11:38 AM call, Dec 18) */
const STEP_TALK = /\bwith (adding|creating|setting up) (the|a|an|your) [^.?!]{0,40}\bas (the|a|your) next step\b/i, TAPPING = /\bdone by tapping\b|\bby tapping, not by voice\b/i, OFFER = /\b(if you('d| would)? (want|like)|want me to|would you like|do you want|shall i)\b/i, promised = (t) => String(t).split(/(?<=[.!?])\s+/).some(x => PROMISE_RE.test(x) && !STEP_TALK.test(x) && !TAPPING.test(x) && !OFFER.test(x)); /* "you're set with adding a planned ask as the next step" is no promise (Kip, Dec 16); nor is "Adding a participant is done by tapping" (Kip None T9, Dec 17: nudged 3 times, the line said 4 times); nor an offer ("...if you want to tackle it", Kip None V1, Dec 17) */
const FORM_REQ_RE = /\bform\b|\b(new|create|add|make|open|start|record|log|schedule|enter)\b.{0,40}\b(contact|task|opportunit|meeting|interaction|pledge|gift|ask|plan|report|payment)/i;
const NOT_ANSWER_RE = /\?\s*$|^(what|who|when|where|how|why|is|are|do|does|did|can|could|would|should|which|tell me|show|read|repeat|say (that|it) again|cancel|undo|never mind|stop|wait|hold on|go back|i'?ve parked|i'?m parked|hey ara|are you|hello|yes|yeah|yep|no|nope|skip|none|nothing|save|ok|okay|sure|thanks|thank you)\b/i;
function toolCheck(r) {
  if (!G.live || G.idleEnding || G.respTool || !replyCounts(r)) { if (G.respTool) checkEnd("the tool was called", "nudge"); return; }
  const heard = G.lastHeard && Date.now() - (G.lastHeard.at || 0) < 45000 ? String(G.lastHeard.text || "").trim() : "";
  const nd = checkNow("nudge"); if (nd) { // a retry came back, still without the tool call
    if (nd.tries >= TOOL_ASKS) { act("step", `Ara still didn't call the tool after ${TOOL_ASKS} asks ("${G.bot.slice(0, 80)}"): waiting for the officer`); checkEnd("no tool call after the asks", "nudge"); return; }
    nd.tries++; act("step", `Ara answered again without the tool call ("${G.bot.slice(0, 80)}"): asked again (${nd.tries} of ${TOOL_ASKS})`); const g = nd.guide; setTimeout(() => { if (G.live && checkNow("nudge") === nd) askReply(g); }, 0); return; }
  let kind = "", guide = "";
  const acted = (G.heardN || 0) <= (G.toolHeardN || 0); /* a tool call already answered the officer's last words (Patient Pat: "In person." was filled, then Ara's "Okay." to the app's guidance drew three asks) */
  if (acted) return;
  const declined = heard ? readTurn(heard) : ""; if (["no", "hold", "partial"].includes(declined)) return; /* "I'll leave it for now" (8:20 AM call, Dec 16): nothing to nudge */
  if (heard && (unsureAtReadback() || (UNSURE_KEEP() && V && bareUnsure(heard) && !nextMissing(readDraft(), V.target)))) { act("step", `"${heard.slice(0, 40)}" gives the form nothing to fill in: no tool call asked for`); return; } /* a missing next step still needs the call: the app takes it from there (nextStepTurn) */
  const promise = promised(G.bot);
  if (!V && heard && (promise || FORM_REQ_RE.test(heard) && !NOT_ANSWER_RE.test(heard))) { kind = "open the form"; /* her own promise counts even after a bare yes (Patient Pat: "Sure, let's add that." to the next-step yes, no tool) */
    guide = (promise ? `Your reply ("${G.bot.slice(0, 120)}") promised a form but had no tool call` : `The officer asked for a form ("${heard.slice(0, 120)}") and your last reply had no tool call`) + `, so nothing opened on the screen. Call that form's tool now, with whatever fields you have (none is fine); the app then asks the first question. Say nothing else.`; }
  else if (V && V.fromVoice && !formIs("optional") && heard && !NOT_ANSWER_RE.test(heard) && !hfYes(heard) && !/\?\s*$/.test(G.bot) && heard.split(/\s+/).length <= 40) { const tl = TOOLS.find(x => x.action === V.action); if (!tl) return; kind = "fill the form";
    guide = `The officer answered the open ${ACTIONS[V.action] && ACTIONS[V.action].title ? ACTIONS[V.action].title : "form"} form's question with "${heard.slice(0, 120)}", and your last reply had no tool call, so nothing was filled in. Call ${tl.name} now with what they said (keep the fields already in). Say nothing else; the app asks the next question.`; }
  if (!kind) return;
  const started = checkStart("nudge", { what: kind, guide }); guardFired("Ara talked but didn't " + kind, `"${G.bot.slice(0, 80)}" after "${heard.slice(0, 60)}"`);
  act("step", `Ara talked but didn't ${kind} ("${G.bot.slice(0, 80)}"): asked again for the tool call (1 of ${TOOL_ASKS})`); setTimeout(() => { if (G.live && checkNow("nudge") === started) askReply(guide); }, 0);
}
/* kind "sess": a session.update (theme, speed) waits for the running reply too: sent mid-reply it changed her voice partway (Kip, Dec 17 low items) */
function whenIdle(kind) {
  if (kind === "instr") G.qInstr = true; else if (kind === "sess") G.qSess = true; else G.qCreate = true;
  if (!araBusy()) { flushQueued(); return; }
  clearTimeout(G.qTimer); G.qTimer = setTimeout(flushQueued, 6000); // in case response.done never arrives
}
// The app's answer to a tool call. Only data goes back in the tool result; anything about what to say next rides with the reply request
// (per-response instructions), and a line to be said word for word (a question, a read-back) is spoken by the app's scripted line instead.
// Every refusal gives the engine a way out (Oct 27 spoken runs: Gemini asked the same question seven times after a refusal it could
// not act on). The tool's own error says what to do; this line covers the case where it can't be done at all.
const ESCAPE = "If you can't do what this asks, tell the officer in one short sentence what's needed or that it can't be done that way, then ask what they'd like to do next. Don't call the same tool again with the same words.";
// Ara's words in the reply that made a refused call ("Saving it.", "Take care, Kip.", "Drafting the decline.", Kip's runs Dec 16) presume what the app
// refused: the rest of that reply is not played or logged as said (plan v1.1 item 3). Her next reply, asked with the refusal, says what happens.
function dropRefusedWords(callId) {
  if (callId && (G.callSeqs || {})[callId] !== G.respSeq || !araIs("generating", "playing")) return; /* only the reply that made the call, while it is still open (a held call can be answered after it) */
  cutReply(G.bot && G.bot.trim() ? `Ara's words with the refused call are dropped, not heard ("${G.bot.slice(0, 60)}")` : ""); }
function toolReply(callId, out, speak = true) {
  const { say, status, instructions, ask_exactly, read_back, keep, ...data } = out || {}; /* keep: a line that stays scripted whichever way the scripted-lines setting goes (a save line) */
  if (ask_exactly) data.asked = ask_exactly; if (read_back) data.read_back = read_back;
  const mode = SCRIPTED(), scripted = (ask_exactly || read_back) && mode !== "none" && (read_back || keep || mode !== "fewer"); /* "none" (design 2, Kip and Claude, Dec 16): Ara says every line herself; the app only checks */
  if (scripted) data.said_by_app = "The app says this question itself, in your voice. Say nothing until the officer answers it."; /* one owner per question (plan v1.2 item 5) */
  if (data.ok === false && speak && !ask_exactly && !read_back && !data.next) data.next = ESCAPE;
  if (data.ok === false && speak && !data.failed) data.next = data.next ? `${data.next} ${REFUSE_RULE}` : REFUSE_RULE; /* every refusal: never "the app failed" (Kip, Dec 16) */
  if (data.ok === false) { G.toolRefusedSeq = G.respSeq; dropRefusedWords(callId); } /* a refused call is not Ara acting: the where-we-were check keeps waiting for her words */
  const output = JSON.stringify(data); if (RULE_WORDS.test(output) || ROLE_RULE.test(output)) G.ruleToolAt = Date.now(); /* ruleCheck: a rule Ara states should come from a tool */
  send({ type: "conversation.item.create", item: { type: "function_call_output", call_id: callId, output } });
  const line = ask_exactly || read_back;
  if (scripted) { forceSay(line, undefined, undefined, 0, !!(read_back || keep)); if (V) floorOwn("question"); return; }
  if (line || speak) cancelIdle(); /* None: a handed form line is the call busy again, as the app's own line is (forceSay does it for scripted lines) */ /* a form's question holds the floor until the officer speaks (Carverhill, Dec 16 2:39 PM ET) */ // the scripted line is the turn: no reply request after it; the read-back stays scripted whichever way
  const ask = line ? (read_back ? `Read this back word for word, with nothing before or after it: "${line}"` : `Ask exactly: "${line}"`) : "";
  if (line) { act("step", `Handed to Ara to ${read_back ? "read back" : "ask"} herself (scripted lines: ${mode === "none" ? "none" : "read-back and save only"}): "${line}"`); sayWatch(line, ask); } /* the question rides with the reply guidance, checked */
  const g = [instructions, status, say, ask].filter(Boolean).join(" ");
  if (speak) guide(g || "Reply to the officer from the tool result.");
}
