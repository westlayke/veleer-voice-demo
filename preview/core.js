"use strict";
// Citizens VCRM demo: the app's lists, settings, example data and saved data. Loaded in order by the page; all files share one scope.
let OFFICER = "Dana Rivera", OFFICER_INITIALS = "DR"; // the demo user's own name replaces Dana's when they give one
function applyName() {
  const n = String((S && S.settings && S.settings.userName) || "").trim().replace(/\s+/g, " ").slice(0, 60);
  OFFICER = n || "Dana Rivera";
  OFFICER_INITIALS = OFFICER.split(" ").filter(Boolean).map(w => w[0]).join("").slice(0, 2).toUpperCase() || "DR";
}
const STAGES = ["Qualification", "Cultivation", "Ask Planning", "Ask Made", "Commitment", "Closed"];
// a spoken amount -> a number: "one hundred thousand dollars", "250k", "$1.5 million", "a hundred and fifty thousand" (Oct 24: Ara couldn't record "one hundred thousand")
const NUM_WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
function spokenAmount(raw) {
  const l = String(raw || "").toLowerCase().replace(/[$,]/g, "").replace(/half a million/g, "500 thousand").replace(/-/g, " ").replace(/[^a-z0-9. ]/g, " ").replace(/\.(?!\d)/g, " ");
  const m = l.match(/(\d+(?:\.\d+)?)\s*(k|thousand|m|million)?\b/);
  if (m) return Math.round(Number(m[1]) * (/^(k|thousand)$/.test(m[2] || "") ? 1000 : /^(m|million)$/.test(m[2] || "") ? 1e6 : 1));
  let total = 0, cur = 0, any = false;
  for (const w of l.split(/\s+/)) {
    if (NUM_WORDS[w] !== undefined) { cur += NUM_WORDS[w]; any = true; }
    else if (w === "hundred") { cur = (cur || 1) * 100; any = true; }
    else if (w === "thousand" || w === "k") { total += (cur || 1) * 1000; cur = 0; any = true; }
    else if (w === "million") { total += (cur || 1) * 1e6; cur = 0; any = true; }
  }
  const n = total + cur; return any && n > 1 ? n : null;
}
// "Oct 25 (today)": the model misread a same-day due date as tomorrow (Oct 25 call), so dates are handed back with their day word
const dayWord = (iso) => { const t = typeof todayISO === "function" ? todayISO() : ""; if (!iso || !t) return ""; const d = Math.round((new Date(iso) - new Date(t)) / 86400000); return d === 0 ? "today" : d === 1 ? "tomorrow" : d === -1 ? "yesterday" : ""; };
const fieldShown = (f, v) => f.type === "money" ? (f.num ? String(toNum(v) || v) : money(v)) : String(v); /* a count kept in a money field (a pledge's number of payments) is shown as a number, not "$1" (Tiffany, Nov 29) */
const dateSaid = (iso) => { const w = dayWord(iso); return fmtDate(iso) + (w ? ` (${w})` : ""); };
/* the next-step question, as the app words it or as Ara words it herself ("Do you want to set that now, and if so, what is it and when is it due?", next-step-no run, Nov 1) */
const NEXT_ASKED_RE = /set (it|that|one) now|set (a|the) next step|next step.*yes or no|what is it and when is it due/i; /* never "What's the next step, and when is it due?" itself: that is the detail question after a yes */
const dateSpoken = (iso) => dateSaid(iso).replace(/ \((today|tomorrow|yesterday)\)$/, ", $1"); /* "Nov 1, today": the day word spoken after the date */
const PLEDGE_FOLLOWUP_DAYS = 10; // demo default; the guide's pledge reminder interval is still open with the customer
const ASK_CHECK_DAYS = 14; // a setting: an ask still waiting for its answer gets a task to check on it within this many days (Carverhill, Oct 28: 30, then 14 the same day)
const ASK_CHECK_RE = /^Check on the answer to the /; // the text of that task; a recorded response, pledge or gift marks it done
const askCheckTask = (t) => !!t && !t.done && (t.askCheck || ASK_CHECK_RE.test(t.text || "")) && !!t.oppId;
const MIC = '<svg width="SZ" height="SZ" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>';
const mic = (s) => MIC.replace(/SZ/g, s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/* cents show when there are any (Kip, Dec 16: $25,000.555 showed as $25,001 with no word; forms now refuse more than 2 decimals) */
const money = (n) => n == null || n === "" || isNaN(n) ? "$0" : "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: cents(n) % 100 ? 2 : 0, maximumFractionDigits: 2 });
const toNum = (v) => { if (v == null || v === "") return null; const n = Number(String(v).replace(/[^0-9.]/g, "")); return isNaN(n) ? null : n; };
// a field counts as blank when empty, or when a money field is $0 or less (Oct 25: Grok sent amount 0 on a planned ask, it read back "Amount: $0" and saved)
const fieldBlank = (f, v) => v === null || v === undefined || String(v).trim() === "" || (f && f.type === "money" && !(toNum(v) > 0));
const todayISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const fmtDate = (s) => { if (!s) return ""; const d = new Date(s + "T12:00:00"); return isNaN(d) ? s : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: d.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined }); };
const longToday = () => new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
const uid = () => Math.random().toString(36).slice(2, 9);
const addDays = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const YEAR = new Date().getFullYear();

/* ---------- actions: what the officer can do by voice, in any order ---------- */
// fields that several forms share, defined once. past: the date of something that has already happened, so never after today (Carverhill's 8:13 AM call, Dec 16: an ask saved as held a week ahead)
const F_WHEN = () => [{ k: "date", label: "Date", type: "date", req: true, past: (d) => d.status === "Held" }, { k: "meetingType", label: "Type", type: "select", opts: ["", ...MEET_TYPES], req: true }];
/* Subject is required on the typed form; once voice fills any of it the app writes it from the type and the contact, "Call with Maria Chen", instead of Ara asking (Carverhill, Dec 12) */
const subjectFor = (d, c) => d.meetingType && c ? `${SUBJECT_WORD[d.meetingType] || "Meeting"} with ${nameOf(c)}` : "";
const F_SUBJECT = () => ({ k: "subject", label: "Subject", reqWhen: () => !!V && !viaVoice(), place: "For example: Call with Maria Chen", dflt: (d) => V && viaVoice() ? subjectFor(d, V.target.contact) : "" });
/* an ask's answer other than Declined needs a next step and its due date; a counter waits for its amount first, which the suggested step names.
   One rule for typing and voice, and nothing skips it (Carverhill, Dec 21; was: a spoken no skipped it, Oct 30) */
const askNeedsNext = (d) => !!d.response && d.response !== "Declined" && !(countered(d) && !d.agreedAmount);
const F_NEXT = () => [{ k: "nextStep", label: "Next step (creates one Task)" }, { k: "nextDue", label: "Next step due", type: "date" }];
const F_ASK_NEXT = () => F_NEXT().map(f => Object.assign(f, { off: (d) => !d.response && "Choose a response first", reqWhen: (d) => d.response !== "Declined" })); /* starred from the start (Carverhill, Dec 21); Declined takes the star away */
/* a field's when: the switch it follows (a key), or a condition on the draft (the counter) */
const shownWhen = (f, d) => !f.when || (typeof f.when === "function" ? f.when(d) : !!d[f.when]);
/* the counter section (guide item 6.5, previous design): shown once the response is Countered; an agreed amount voice gave with a yes shows on its own.
   counterFund left blank means the ask's entity (drafts.js readDraft stores a choice equal to the default as blank, askOutcome falls back to the ask's) */
const countered = (d) => d.response === "Countered";
const F_COUNTER = () => [{ k: "agreedAmount", label: "Agreed or counter amount (verbal)", shown: (d) => countered(d) ? "Counter amount" : "Agreed amount (verbal)", type: "money", box: (d) => countered(d) && "counter", when: (d) => countered(d) || !!d.agreedAmount,
  head: (d) => countered(d) && "The counter <small>appears when the response is Countered</small>" },
  { k: "counterFund", label: "Counter entity", shown: "Entity", type: "select", opts: ["", ...FUNDS], box: "counter", when: countered, dflt: (d) => d.fund || "", tag: (d) => !d.counterFund || d.counterFund === d.fund ? "Same as the ask" : "" },
  { k: "terms", label: "Terms note", box: "counter", when: countered }];
const F_LOST = () => ({ k: "lostReason", label: "Reason declined", when: (d) => d.response === "Declined" || !!d.lostReason });
const F_RECEIVED = () => [{ k: "date", label: "Received on", type: "date", req: true, past: true }, { k: "method", label: "Payment method", type: "select", opts: PAY_METHODS, req: true }];
const HELP_X = '<button type="button" class="hm-x" data-helpx="1" aria-label="Close">×</button>'; // the close button on help popups
/* the ⓘ notes beside the two flags that stop an opportunity (Carverhill, Dec 12: in place of "Must be off") */
const ALLY_INFO = "While this is on, no opportunity can be created and no ask planned or recorded for this person. The person who set it, or the Chief Gift Officer, can turn it off.";
const CAL_ICON = '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>';
const SUBST_SHOWN = "Substantive: advanced the relationship"; /* was "a real conversation" (Carverhill, Dec 12); Ara's question uses the same words */
const SUBST_INFO = "Tick it when the call or meeting advanced the relationship with the investor or a participant. A substantive interaction needs a next step and its due date, unless the outcome is Not interested or Referred elsewhere. Saving creates the next step as a task: on the opportunity, or on the contact while there is none yet (it moves onto the opportunity when one is created).";
const CAP_INFO = "Your estimate of what this person could give, from A (the most) to E. It's optional here, but an opportunity can't be created until it's set.";
const OWNER_INFO = "The gift officer who owns this contact. A Chief Gift Officer chooses; anyone else owns the contacts they add.";
const DNC_INFO = "While this is on, this person can't be contacted or asked, and no opportunity can be created. Only the Chief Gift Officer can turn it off.";
const ACTIONS = {
  contact: { title: "New contact", saved: "Contact saved", saveLabel: "Save contact", plain: true, /* no top notes (Carverhill, Dec 12, as Plan the ask) */
    fields: [
      { k: "first", label: "First name", req: true }, { k: "last", label: "Last name", req: true },
      { k: "email", label: "Email", req: true, check: "Spoken addresses are easy to mishear. Check the spelling before you save." }, /* required, mobile optional (Carverhill, Dec 12; was email or mobile, Oct 18) */
      { k: "mobile", label: "Mobile" },
      { k: "howMet", label: "How we met", type: "area" }, /* then capacity, the tick boxes and the gift officer last (Carverhill, Dec 12, bug 5) */
      { k: "capacity", label: "Capacity rating", type: "select", opts: ["", ...Object.keys(CAPACITY)], fmt: (v) => v ? `${v} · ${CAPACITY[v]}` : "No rating set", opp: true, info: CAP_INFO },
      { k: "permEmail", label: "Email permitted", type: "bool" }, { k: "permCalls", label: "Calls permitted", type: "bool" }, { k: "permText", label: "Texting permitted", type: "bool" },
      { k: "permSource", label: "Texting permission source", when: "permText" },
      { k: "ally", label: "Ally - Do Not Solicit", type: "bool", info: ALLY_INFO }, { k: "dnc", label: "Do Not Contact", type: "bool", info: DNC_INFO } ],
    pairs: [["first", "last"]],
    left: () => "A contact needs an email address. A capacity rating is needed before you can create an opportunity." + (voiceOff() ? "" : " Voice ticks Ally - Do Not Solicit or Do Not Contact only when you say so.") }, /* no voice words with voice off (Kip, Dec 16) */
  /* the Meeting or call form (Carverhill, Dec 11: the previous design): the interaction report part shows only when Status is Held.
     title and label are what Ara and the read-back say; heading and shown are what the screen says */
  interaction: { title: "Interaction report", heading: "Meeting or call", saved: "Interaction report saved", saveLabel: "Save",
    fields: [
      { k: "forName", label: "Contact", fixed: true }, F_SUBJECT(),
      { k: "status", label: "Status", type: "select", opts: MEET_STATUS, req: true }, ...F_WHEN(),
      { k: "substantive", label: "Substantive interaction", shown: SUBST_SHOWN, type: "bool", report: true, info: SUBST_INFO, head: "Interaction report <small>appears when Status is Held</small>" },
      { k: "outcome", label: "Outcome", type: "select", opts: ["", ...OUTCOMES], report: true, reqWhen: () => !!V && V.action === "interaction" }, /* required on a held meeting or call, typed or by voice (Carverhill, Dec 12); an older report's edit keeps it optional */
      { k: "includesAsk", label: "This meeting included the ask", type: "bool", report: true, when: () => askable() }, /* ticking it turns this into the ask form (drafts.js askSwitch) */
      ...F_NEXT().map(f => Object.assign(f, { report: true, reqWhen: (d) => !!V && needsNextStep(V.action, d, V.target) }, f.k === "nextStep" && { ideas: NEXT_STEP_IDEAS })), /* starred while the report is substantive (Carverhill, Dec 12) */
      { k: "summary", label: "Summary", shown: "Notes", type: "area", req: true, typedOpt: true, report: true } ], /* Notes are optional on the typed form; Ara still asks for the summary */
    pairs: [["status", "meetingType"]] }, /* the substantive rule is in the ⓘ beside the tick, not a paragraph under the form (Carverhill, Dec 12) */
  meeting: { title: "Schedule a meeting", saved: "Meeting added. Finish in Google Calendar", saveLabel: "Add to Google Calendar",
    fields: [
      { k: "forName", label: "Contact", fixed: true },
      { k: "title", label: "Title", req: true },
      { k: "date", label: "Date", type: "date", req: true }, { k: "time", label: "Start time", type: "time", req: true },
      { k: "duration", label: "Length", type: "select", opts: DURATIONS }, { k: "meetingType", label: "Type", type: "select", opts: MEETING_FORM_TYPES },
      { k: "location", label: "Where" }, { k: "notes", label: "Notes", type: "area" } ],
    left: "Opens Google Calendar with this meeting filled in. Tap Save there, then come back." },
  task: { title: "New task", saved: "Task added", saveLabel: "Save task",
    fields: [
      { k: "forName", label: "Contact", fixed: true },
      { k: "text", label: "Task", req: true }, { k: "due", label: "Due date", type: "date", req: true },
      { k: "onOpp", label: "Add to the opportunity", type: "bool" } ],
    left: "Every task belongs to the contact. Tick Add to the opportunity to file it on their open opportunity too." },
  opportunity: { title: "New opportunity", saved: "Opportunity created", saveLabel: "Save",
    fields: [
      { k: "name", label: "Opportunity name", req: true }, { k: "officer", label: "Gift officer", fixed: true }, /* the suggested name can be changed (Carverhill, Dec 11) */
      { k: "fund", label: "Entity of interest", type: "select", opts: ["", ...FUNDS] }, { k: "campaign", label: "Campaign of interest", type: "select", opts: (d) => ["", ...campaignsFor(d.fund)] }, { k: "potential", label: "Potential amount", type: "money" },
      { k: "notes", label: "Notes", type: "area" } ],
    top: "Saving starts it in Qualification, with the contact as its Investor. The entity, campaign, potential amount and notes are optional: fill them in now if you know them, or during Cultivation." }, // moving to Cultivation is always its own step (Move to Cultivation?, or defer with a reason)
  /* Plan the ask (Carverhill, Dec 11: the previous design, Screen Mockups Figure 16): heading is the screen's, title what Ara says */
  /* plain (Carverhill, Dec 12): no "Fill in and save" line, no "Fields marked *" box, no "Check before you save" band, no "filled in" tags; only a value Ara worked out gets a Check this */
  plan: { title: "Add planned ask", heading: "Plan the ask", saved: "Planned ask saved", saveLabel: "Save planned ask", plain: true,
    fields: [
      { k: "forName", label: "Opportunity", fixed: true },
      { k: "fund", label: "Entity", type: "select", opts: ["", ...FUNDS], req: true }, { k: "campaign", label: "Campaign", type: "select", opts: (d) => { const c = campaignsFor(d.fund); return c.length > 1 ? ["", ...c] : c; }, req: true },
      { k: "plannedDate", label: "Planned ask date", type: "date", req: true }, { k: "amount", label: "Amount", type: "money", req: true, hint: (t) => askHint(t.contact) },
      { k: "askType", label: "Ask type", type: "select", opts: ASK_TYPES, head: "Optional · can be filled in later" },
      { k: "officer", label: "Gift officer", fixed: true, when: () => !!V && V.action === "editPlan" }, /* hidden when planning: saved as the opportunity's officer, shown on Edit planned ask (Carverhill, Dec 12) */
      { k: "participants", label: "Participants in the ask", type: "people", place: "Search staff or contacts" }, /* picked from staff and contacts, up to PEOPLE_MAX (Carverhill, Dec 12) */
      { k: "review", label: "Request manager review", shown: "Request manager review (optional for this organization)", type: "bool" } ],
    pairs: [["fund", "campaign", "plannedDate", "amount"], ["askType", "officer"]],
    left: "A reminder task will be created 7 days before the planned ask date." },
  /* Recording the ask (Carverhill, Dec 11: the previous design, guide item 6.5): the Meeting or call form with "This meeting included the ask" ticked.
     title is what Ara says; heading is the screen's. Unticking goes back to the plain Meeting or call form (drafts.js askSwitch) */
  ask: { title: "Interaction report · the ask", heading: "Record the ask", saved: "Ask recorded", saveLabel: "Save",
    fields: [
      { k: "status", label: "Status", fixed: true }, ...F_WHEN(), /* no Opportunity (the header names it) and no Subject (the app writes it on save), Carverhill, Dec 21 */
      { k: "substantive", label: "Substantive interaction", shown: SUBST_SHOWN, type: "bool", fixed: true, head: "Interaction report" },
      { k: "outcome", label: "Outcome", fixed: true },
      { k: "includesAsk", label: "This meeting included the ask", type: "bool", when: () => !!(V && V.typed) }, { k: "askLine", label: "Planned ask on this opportunity", fixed: true },
      { k: "amount", label: "Amount asked", type: "money", req: true }, { k: "response", label: "Response", type: "select", opts: ["", ...RESPONSES], req: true, fmt: (v) => v || "Choose a response" },
      { k: "fund", label: "Entity", type: "select", opts: ["", ...FUNDS], req: true },
      { k: "askType", label: "Ask type", type: "select", opts: ASK_TYPES, when: () => !!(V && /unplanned/.test(V.data.askLine || "")) }, /* an unplanned ask can be a pledge ask (Carverhill, Dec 16 10:02 PM, from Kip's O3) */
      ...F_COUNTER(),
      F_LOST(),
      { k: "summary", label: "Summary", shown: "Notes - key points", type: "area", req: true }, /* required typed too, before the next step (Carverhill, Dec 21) */
      ...F_ASK_NEXT() ],
    pairs: [["status", "meetingType"], ["amount", "response", "fund"], ["agreedAmount", "counterFund"]],
    left: (d) => countered(d) ? `Saving marks the ${money(d.amount)} ask Countered and adds the counter as a new ask${counterOutright() ? ": an outright gift agreed, so the opportunity moves to Commitment, waiting for the gift" : ": Agreed, pledge to follow"}.`
      : "An ask meeting is substantive, so it needs a next step and its due date unless the investor declined. A declined ask closes the opportunity as Closed Lost and needs a reason. A yes to an outright ask moves it to Commitment, waiting for the gift; a pledge ask waits in Ask Made until Record pledge adds the schedule." },
  // the investor's answer to an ask that is out, when it comes in later by email, phone or in person (Carverhill, Oct 28)
  response: { title: "Record the response", saved: "Response recorded", saveLabel: "Save response",
    fields: [
      { k: "forName", label: "Opportunity", fixed: true },
      { k: "response", label: "Response", type: "select", opts: ["", ...ANSWERS], req: true },
      ...F_COUNTER(), F_LOST(),
      { k: "date", label: "Date heard", type: "date", req: true, past: true },
      ...F_ASK_NEXT() ],
    pairs: [["agreedAmount", "counterFund"]],
    left: "The investor's answer to the ask that is out. A yes to an outright ask moves the opportunity to Commitment, waiting for the gift; a yes to a pledge ask waits for Record pledge; a counter creates the follow-on ask; a decline closes it as Closed Lost, with a reason. Saving marks the Check on the answer task done." },
  /* Recording the pledge (Carverhill, Dec 11: the previous design, guide item 6.7): the schedule preview fills in as the officer types */
  pledge: { title: "Record pledge", saved: "Pledge recorded", saveLabel: "Save pledge", top: "Saving moves this opportunity to Commitment.",
    fields: [
      { k: "forName", label: "Opportunity", fixed: true }, { k: "investor", label: "Investor (hard credit)", fixed: true },
      { k: "amount", label: "Total pledged", type: "money", req: true }, { k: "fund", label: "Entity", type: "select", opts: ["", ...FUNDS], req: true },
      { k: "confirmedDate", label: "Pledge date", type: "date", req: true, past: true },
      { k: "frequency", label: "Frequency", type: "select", opts: FREQUENCIES }, { k: "installments", label: "Installments", type: "money", num: true, off: (d) => d.frequency === "One payment" ? "1" : "" },
      { k: "firstDue", label: "First due", type: "date", req: true }, { k: "confirmedBy", label: "Confirmed by", type: "select", opts: CONFIRMED_BY, req: true },
      { k: "firstAmount", label: "First payment", type: "money", when: (d) => !!ownFirst(d) }, /* only when voice heard a different first amount: the schedule splits the rest */
      { k: "softCredits", label: "Soft credit", type: "chips", head: "Credits", when: () => !!(V && V.typed), place: "Name · relationship, such as Priya Sandaruwan · spouse" },
      { k: "firstPaid", label: "First payment received with the pledge", type: "bool", when: () => !!(V && V.typed) },
      { k: "method", label: "Payment method", type: "select", opts: ["", ...PAY_METHODS], req: true, when: "firstPaid" } ],
    pairs: [["investor", "amount", "fund", "confirmedDate"], ["frequency", "installments", "firstDue", "confirmedBy"]],
    check: (t) => pledgeBand(t.opp),
    left: (d) => pledgeSummary(d) },
  cultivate: { title: "Move to Cultivation?", saved: "Decision recorded", saveLabel: "Confirm",
    fields: [
      { k: "forName", label: "Opportunity", fixed: true },
      { k: "decision", label: "Decision", type: "select", opts: DECISIONS, req: true },
      { k: "reason", label: "Reason (needed to defer)", type: "area" }, { k: "reconsiderOn", label: "Reconsider on", type: "date" } ],
    left: "All three criteria are met: accepted, rated and talked to. Defer keeps it in Qualification; the prompt comes back on the Reconsider on date or after the next substantive interaction." },
  /* the Actions menu's other items (guide v1.12, v1.13 and Exceptions and corrections; Carverhill, Dec 12): typed forms only, no voice tool (typedOnly);
     Add note, Close as lost and Accept or Decline by voice since Dec 16 (Carverhill, 2:30 and 2:35 PM): read back, then saved on the officer's yes */
  note: { title: "Add note", saved: "Note added", saveLabel: "Save note", words: /(^|[.!?,] )(yes |please |can you |could you |i want to |let's )?(add|put|leave|write) (a |the )?note (to|on|for)\b/,
    fields: [{ k: "forName", label: "Opportunity", fixed: true }, { k: "notes", label: "Note", type: "area", req: true }],
    left: "A dated note that is not about a meeting: strategy, a remark passed on by a board member, a change in the investor's circumstances. It shows under Activities and in History." },
  participant: { title: "Add participant", saved: "Participant added", saveLabel: "Save participant", typedOnly: true, words: /(^|[.!?,] )((yes|no|instead|actually|also|and|then|please|now) )*(can you |could you |can i |could i |how do i |how can i |i want to |i'd like to |i need to |let's )?((add|put) (a |another |one more )?participants?\b|(add|put) [a-z]+( [a-z]+)? (as|to be) (a |an )?participant\b|(add|put) (?!(a|an|the|another|one|some|that|this|it|my|his|her|their) )(?!(task|meeting|call|note|gift|ask|amount|payment|pledge|date|reminder|interaction|report|[a-z]*(thousand|hundred|million))\b)[a-z]+( [a-z]+)? (to|on) (the|this|her|his|their|[a-z]+'s) opportunity\b)|\b(be|is|was|get|gets) added (as|to be) (a |an )?participant\b/ /* "Add Mae Ito as a participant" (Kip, Dec 16); "Mei should be added as a participant" (Kip, Dec 16 8:03 PM) */,
    fields: [{ k: "forName", label: "Opportunity", fixed: true }, { k: "name", label: "Name", req: true }, { k: "role", label: "Role", type: "select", opts: ["", ...PART_ROLES], req: true }],
    pairs: [["name", "role"]], left: "Someone else involved in this opportunity. The investor is already its primary participant." },
  stageBack: { title: "Move stage back", saved: "Sent to the Chief Gift Officer for approval", saveLabel: "Send for approval", typedOnly: true, words: /\b(move[sd]?|moving|put|take)( (it|this|her|him|the (opportunity|stage)|\w+'s opportunity|[a-z]+))? back (to\b|(a|one) stage\b)|\b(go|send)( (it|this|her|him|the opportunity))? back (a|one) stage\b|\bstage back\b|\b(move|put|take)( it| this)? (to|in|into) the previous stage\b/,
    fields: [{ k: "forName", label: "Opportunity", fixed: true }, { k: "toStage", label: "Move back to", type: "select", opts: (d) => ["", ...STAGES.slice(0, Math.max(0, STAGES.indexOf(d.fromStage)))], req: true }, { k: "reason", label: "Reason", type: "area", req: true }],
    left: "From Ask Planning on, the stage follows the records, so a wrong stage is usually fixed by fixing the record. The Chief Gift Officer approves a move back before the stage changes, and History records both." },
  closeLost: { title: "Close as lost", saved: "Closed Lost", saveLabel: "Close as lost", words: /\bclose (it|this|the opportunity|\w+ \w+'s opportunity|\w+'s opportunity|\w+'s) as lost\b|\bmark (it|this|the opportunity|\w+'s opportunity) (as )?lost\b/,
    fields: [{ k: "forName", label: "Opportunity", fixed: true }, { k: "lostReason", label: "Lost reason", type: "select", opts: ["", ...LOST_REASONS], req: true }, { k: "notes", label: "Note", type: "area" }],
    left: "Sets the stage to Closed Lost; History records who closed it, when and why. The next conversation with this investor is a new opportunity." },
  reopen: { title: "Reopen opportunity", saved: "Opportunity reopened", saveLabel: "Reopen", typedOnly: true, words: /\breopen (it|this|the opportunity|\w+ \w+'s opportunity|\w+'s opportunity)\b|\bundo (the )?clos(e|ed|ing) (as )?lost\b/,
    fields: [{ k: "forName", label: "Opportunity", fixed: true }, { k: "reason", label: "Reason", type: "area", req: true }],
    left: "Undoes Closed Lost: the opportunity goes back to the stage it closed at, with the tasks and planned asks the close ended. If a declined answer closed it, the ask waits for its answer again, so you can record the response again. History keeps both." },
  /* Path B (guide v1.17): accepting or declining an opportunity someone else assigned, from the panel on the record (screens.js assignPanel) */
  assign: { title: "Accept this opportunity?", spoken: (d) => `${d.decision === "Decline" ? "Decline" : "Accept"} this opportunity`, saved: "Decision recorded", saveLabel: "Accept", words: /(^|[.!?,] )(yes |please |no |i want to |i'd like to |let me |i'll |i will )?(accept|decline|turn down) (this|the|my|that|\w+'s) (assignment|assigned opportunity|opportunity)\b|\bthe assignment as is\b/,
    fields: [{ k: "forName", label: "Opportunity", fixed: true }, { k: "decision", label: "Decision", type: "select", opts: ["Accept", "Decline"], req: true }, { k: "reason", label: "Reason for declining", type: "area", req: true, when: (d) => d.decision === "Decline" }] },
  gift: { title: "Record gift", saved: "Gift recorded", saveLabel: "Record gift",
    fields: [
      { k: "forName", label: "Opportunity", fixed: true },
      { k: "amount", label: "Gift amount", type: "money", req: true }, { k: "fund", label: "Entity", type: "select", opts: ["", ...FUNDS], req: true },
      ...F_RECEIVED() ],
    pairs: [["amount", "fund"], ["date", "method"]],
    left: "A gift that arrives while the ask is open is an implied commitment: the opportunity passes through Commitment and closes as Closed Won." },
  // Record gift on an opportunity in Commitment: the gift is applied to the pledge (one button for money in, whatever the stage)
  payment: { title: "Record gift", saved: "Gift recorded", saveLabel: "Record gift",
    fields: [
      { k: "forName", label: "Opportunity", fixed: true },
      { k: "amount", label: "Gift amount", type: "money", req: true },
      ...F_RECEIVED() ],
    pairs: [["date", "method"]],
    left: "This gift is applied to the commitment: the outright gift agreed at the ask, or the pledge. The first gift closes the opportunity as Closed Won; later installments are tracked on the pledge." }
};

// optional: the optional fields asked one at a time, in this order (absent = every optional field); groups: fields asked as one question
// Voice form policy (Carverhill, Oct 28: one generic way to fill every form by voice; what differs between forms is declared here,
// and voiceforms.js applies it the same way to every form). A rule not in this table is not a rule the voice engine knows about.
const VOICE_RULES = {
  contact: { askFirst: "capacity", optional: ["capacity", "mobile", "howMet", "permText", "permSource", "flags"], groups: { flags: ["ally", "dnc"] }, defaultOn: ["permEmail", "permCalls"] },
  editContact: { optional: [], groups: { flags: ["ally", "dnc"] }, defaultOn: ["permEmail", "permCalls"] },
  interaction: { alwaysAsk: "substantive", optional: [], requiredWhen: (d) => outcomeDue("interaction", d) ? ["outcome"] : [], nextStepWhen: (d, t) => needsNextStep("interaction", d, t) }, /* outcome and the rating stay on the screen: the report is long enough */
  editInteraction: { optional: [], nextStepWhen: (d, t) => needsNextStep("editInteraction", d, t) },
  ask: { optional: [], defaultOn: ["includesAsk"], nextStepWhen: askNeedsNext, requiredWhen: (d) => d.response === "Declined" ? ["lostReason"] : [] },
  response: { optional: [], nextStepWhen: askNeedsNext, requiredWhen: (d) => d.response === "Declined" ? ["lostReason"] : [] },
  cultivate: { optional: [], requiredWhen: (d) => d.decision === "Defer" ? ["reason", "reconsiderOn"] : [], ownWords: true },
  opportunity: { optional: ["fund", "campaign", "potential", "notes"] },
  plan: { secondYes: "amount", optional: ["askType"] }, /* the amount checked once more after the yes, as gifts and pledges (Carverhill, Oct 31 5:23 PM) */
  editPlan: { secondYes: "amount", optional: [] }, /* an edit changes what the officer named: no optional details offered (10:10 AM call, Nov 1) */
  editTask: { optional: [] },
  task: { optional: [] },
  pledge: { secondYes: "amount", optional: ["installments", "frequency"] },
  gift: { secondYes: "amount", optional: [] },
  payment: { prefilled: ["amount"], optional: [], routedFrom: "gift" }, /* Record gift on a Commitment opportunity opens this form (drafts.js resolveTarget) */
  meeting: { noVoiceSave: true, optional: [] }
};
const voiceRule = (action) => VOICE_RULES[action] || {};
/* the one check's rules, read by the app's checks and by the machine: how many worded replies Ara gets before the app stops asking (the machine's own
   net is one more), whether the officer's voice alone ends it (a yes/no or say check waits for the words: a cough is not an answer), and how long it stands */
const CHECK_RULES = {
  ctxWatch: { asks: 3, onSpeech: true },                /* where we were after a drop */
  sayWatch: { asks: 2, onSpeech: false, maxMs: 20000 }, /* the question Ara was told to ask; maxMs: the machine ends the check after this, the clock restarted by a nudge */
  ynWatch: { asks: 2, onSpeech: false, maxMs: 20000 },  /* Ara following the officer's yes or no */
  nudge: { asks: 3, onSpeech: true }                     /* the tool call Ara owes */
};
const checkRule = (kind) => CHECK_RULES[kind];


/* ---------- giving history (example gifts already received) ---------- */
const g = (date, amount, fund, method) => ({ date, amount, fund, method });
const SEED_GIFTS = {
  "Ruth Abernathy": [g("2026-03-15", 15000, "National C3", "Check"), g("2025-11-20", 50000, "National C3", "Stock"), g("2024-12-10", 40000, "National C3", "Check"), g("2023-12-05", 30000, "National C4", "Check"), g("2022-11-30", 25000, "National C3", "Check")],
  "Ken Ito": [g("2025-10-02", 12000, "National C4", "Bank transfer"), g("2024-09-18", 10000, "National C4", "Bank transfer")],
  "Elena Vasquez": [g("2026-02-10", 2500, "National Federal PAC", "Credit card"), g("2025-06-04", 8000, "National C3", "Check"), g("2023-05-22", 5000, "National C3", "Check")]
};
/* Plan the ask's amount hint (Screen Mockups Figure 16) */
function askHint(c) {
  if (!c) return "";
  const v = givingOf(c);
  return [c.capacity && `capacity rating ${c.capacity} (${CAPACITY[c.capacity]})`, `lifetime giving ${money(v.lifetime)}`, v.largest && `largest gift ${money(v.largest)}`, v.last && `last gift ${money(v.last.amount)} (${fmtDate(v.last.date)})`].filter(Boolean).join(" · ");
}
/* a pledge's installments (guide item 6.7): equal parts with the odd cents on the last, due dates stepping by the frequency from the first due date;
   a first payment that voice heard is kept and the rest split */
const FREQ_MONTHS = { Annual: 12, Quarterly: 3, Monthly: 1 };
const addMonths = (iso, n) => { const d = new Date(iso + "T12:00:00"), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }; /* local date parts: toISOString would shift a day east of UTC+12 */
const cents = (n) => Math.round((Number(n) || 0) * 100);
const instCount = (p) => p.frequency === "One payment" ? 1 : Math.max(1, Math.min(120, Math.round(toNum(p.installments) || 1)));
const ownFirst = (p) => { const fa = cents(p.firstAmount); return instCount(p) > 1 && fa > 0 && fa < cents(toNum(p.amount)) ? fa : 0; }; /* a first payment voice heard, kept when it fits the plan */
function scheduleOf(p) {
  const total = cents(toNum(p.amount)), n = instCount(p);
  if (!total) return [];
  const f = ownFirst(p), m = f ? n - 1 : n, rest = total - f, part = Math.floor(rest / m);
  return Array.from({ length: n }, (_, i) => ({ n: i + 1, due: p.firstDue ? addMonths(p.firstDue, i * (FREQ_MONTHS[p.frequency] || 12)) : "",
    amount: (f && i === 0 ? f : i === n - 1 ? rest - part * (m - 1) : part) / 100 }));
}
/* each installment Paid, Overdue or Scheduled: the gifts on the pledge pay them in order */
function installments(p) {
  let paid = cents(paidOf(p));
  return (p.schedule || scheduleOf(p)).map(r => { const c = cents(r.amount), ok = paid >= c, left = (c - Math.min(paid, c)) / 100; paid = Math.max(0, paid - c);
    return Object.assign({}, r, { left, status: ok ? "Paid" : r.due && r.due < todayISO() ? "Overdue" : "Scheduled" }); });
}
const pledgeBand = (o) => { const a = o && latestAsk(o); return a && a.status === "Made" ? `The ${money(a.amount)} ask is still awaiting a response. Saving this pledge will mark it Accepted on the pledge date.` : ""; };
function pledgeSummary(d) {
  const amt = toNum(d.amount); if (!amt) return "No pledge card is needed. The pledge is confirmed by email, phone or in person.";
  const first = d.firstPaid ? (scheduleOf(d)[0] || {}).amount || 0 : 0;
  return `Committed becomes ${money(amt)} · Outstanding ${money(amt - first)}${first ? " · the first payment closes the opportunity as Closed Won" : ""}`;
}
const openPledges = (cid) => S.opps.filter(x => x.contactId === cid && x.pledge && x.pledge.status !== "Paid in full" && x.pledge.status !== "Written off");
const paidOf = (p) => (p.payments || []).reduce((n, x) => n + (x.amount || 0), 0);
const pledgeLeft = (o) => Math.max(0, o.pledge.amount - paidOf(o.pledge));
function givingOf(c) {
  const gs = (c.gifts || []).slice().sort((a, b) => b.date.localeCompare(a.date)), yr = todayISO().slice(0, 4);
  const sum = (l) => l.reduce((n, x) => n + (x.amount || 0), 0);
  const o = openPledges(c.id)[0];
  return { lifetime: sum(gs), ytd: sum(gs.filter(x => x.date.startsWith(yr))), last: gs[0] || null, count: gs.length, pledgeLeft: o ? pledgeLeft(o) : 0, largest: Math.max(0, ...gs.map(x => x.amount || 0)) };
}

/* ---------- state ---------- */
const KEY = "veleer-voice-demo-v1";
const SEED_EMAILS = { "Ruth Abernathy": "ruth.abernathy@example.org", "Ken Ito": "ken.ito@example.org", "James Okafor": "james.okafor@example.org", "Priya Sandaruwan": "priya.s@example.org", "Elena Vasquez": "elena.vasquez@example.org", "Daniel Reyes": "daniel.reyes@example.org" };
// how many invitees the example meetings have and how many accepted (Home, Upcoming meetings)
const EX_MTG = { Ruth: { invited: 2, accepted: 2 }, Priya: { invited: 3, accepted: 1 } };
// past interactions, open tasks and booked meetings for the example contacts, so every panel has something in it
function seedActivity(st) {
  const T = todayISO(), by = (n) => st.contacts.find(c => c.example && c.first + " " + c.last === n), opp = (c) => c && st.opps.find(o => o.contactId === c.id && o.stage !== "Closed");
  const ru = by("Ruth Abernathy"), ke = by("Ken Ito"), ja = by("James Okafor"), pr = by("Priya Sandaruwan"), el = by("Elena Vasquez");
  const I = (c, daysAgo, type, summary, substantive, kind) => c && st.interactions.push({ id: uid(), contactId: c.id, oppId: opp(c) ? opp(c).id : null, date: addDays(T, -daysAgo), type, summary, substantive, outcome: "", kind: kind || "meeting", example: true });
  I(ru, 36, "In person", "Lunch at the club. Keen on the national program; wants an update on Pennsylvania before the year-end ask.", true);
  I(ke, 18, "In person", "Asked for a $30,000 pledge to C4, Pennsylvania campaign. Ken will talk it over with his wife.", true, "ask");
  I(ja, 16, "Phone call", "Intro call after the alumni luncheon. Strong interest in the PAC program; open to a meeting.", true);
  I(pr, 23, "Video call", "Talked through the Pennsylvania field plan. Asked for the budget summary.", true);
  I(el, 59, "In person", "First meeting after Luis Ortega's handover. Toured the New Hampshire office.", true);
  const K = (c, text, due, onOpp, example) => c && st.tasks.push({ id: uid(), contactId: c.id, oppId: onOpp && opp(c) ? opp(c).id : null, text, due, done: false, example: true });
  K(ke, "Check on the answer to the $30,000 ask", addDays(T, -4), true); // the task every awaiting ask gets (Oct 28); Ken's is overdue in the example data
  K(el, "Ask reminder: Vasquez, Elena - 2026", addDays(T, 11), true);
  K(ru, "Send Ruth the Pennsylvania update", addDays(T, 6), false);
  st.meetings = st.meetings || [];
  if (ru) st.meetings.push({ id: uid(), contactId: ru.id, title: "Coffee with Ruth Abernathy", date: addDays(T, 5), time: "10:00", duration: "1 hour", type: "In person", location: "Blue Door Cafe", notes: "", ...EX_MTG.Ruth, example: true });
  if (el) st.meetings.push({ id: uid(), contactId: el.id, title: "Lunch with Elena Vasquez", date: addDays(T, -2), time: "12:30", duration: "1 hour", type: "In person", location: "Harbor Grill", notes: "", example: true }); /* held, no report yet: Needs notes */
  if (pr) st.meetings.push({ id: uid(), contactId: pr.id, title: "Budget walk-through with Priya Sandaruwan", date: addDays(T, 6), time: "15:00", duration: "45 minutes", type: "Video call", location: "", notes: "", ...EX_MTG.Priya, example: true });
}
const SEED_MOBILES = { "Ruth Abernathy": "(555) 010-0141", "Ken Ito": "(555) 010-0142", "James Okafor": "(555) 010-0143", "Priya Sandaruwan": "(555) 010-0144", "Elena Vasquez": "(555) 010-0145", "Daniel Reyes": "(555) 010-0146" };
function seed() {
  const c = (first, last, status, capacity, howMet) => ({ id: uid(), first, last, status, capacity, howMet, permEmail: true, permCalls: true, permText: false, added: "2025-03-14", example: true });
  const contacts = [c("Ruth", "Abernathy", "Investor", "A", "Long-time supporter of the national program."), c("Ken", "Ito", "Investor", "B", "Board member's referral."),
    c("James", "Okafor", "Prospect", "C", "Met at the alumni luncheon."), c("Priya", "Sandaruwan", "Prospect", "B", "Met at the Pennsylvania campaign kickoff."), c("Elena", "Vasquez", "Investor", "B", "Assigned by Luis Ortega."), c("Daniel", "Reyes", "Prospect", "B", "Assigned by Luis Ortega.")];
  const [ab, it, ok, sa, va, re] = contacts;
  contacts.forEach(ct => { ct.mobile = SEED_MOBILES[ct.first + " " + ct.last] || ""; ct.email = SEED_EMAILS[ct.first + " " + ct.last] || ""; });
  contacts.forEach(ct => { ct.gifts = (SEED_GIFTS[ct.first + " " + ct.last] || []).map(g => Object.assign({}, g)); });
  const o = (ct, stage, fund, potential, ask) => ({ id: uid(), contactId: ct.id, name: `${ct.last}, ${ct.first} - ${YEAR}`, stage, fund, potential, asks: ask ? [ask] : [], pledge: null, created: "2026-02-01", example: true });
  const opps = [o(ab, "Cultivation", "National C3", 75000), o(it, "Ask Made", "Pennsylvania C4", 30000, { fund: "Pennsylvania C4", campaign: "Pennsylvania", amount: 30000, askType: "Pledge", status: "Made", askedOn: "2026-09-30", plannedDate: "2026-09-30" }),
    o(ok, "Qualification", "National Federal PAC", 20000), o(sa, "Cultivation", "National C3", 25000),
    o(va, "Ask Planning", "New Hampshire C4", 40000, { fund: "New Hampshire C4", campaign: "New Hampshire", amount: 40000, askType: "Outright", status: "Planned", plannedDate: addDays(todayISO(), 18) }),
    Object.assign(o(re, "Qualification", "Idaho C4", 50000), { assignedBy: "Luis Ortega", assignedOn: addDays(todayISO(), -2) })]; /* Path B example (keyboard trial, Dec 12): assigned, not yet accepted, so the review badge has something to count */
  return { contacts, opps };
}
const fresh = () => Object.assign({ v: 2, screen: "home", sel: { contact: null, opp: null }, interactions: [], tasks: [], history: [], seenWelcome: false,
  settings: { xaiTokenUrl: "", demoCode: "", voice: "ara", voicePicked: false } }, seed());
let S = fresh(); seedActivity(S); S.seed2 = true;
try {
  const raw = localStorage.getItem(KEY);
  if (raw) {
    const old = JSON.parse(raw);
    if (old.v === 2) { S = Object.assign(fresh(), old); S.settings = Object.assign(fresh().settings, old.settings); }
    else { // carry over the single contact and opportunity from the earlier one-journey demo
      S.settings = Object.assign(S.settings, old.settings || {}); S.seenWelcome = !!old.seenWelcome;
      if (old.contact) {
        const ct = Object.assign({ id: uid() }, old.contact); S.contacts.push(ct);
        (old.interactions || []).forEach(i => S.interactions.push(Object.assign({ id: uid(), contactId: ct.id }, i)));
        (old.tasks || []).forEach(t => S.tasks.push(Object.assign({ id: uid(), contactId: ct.id }, t)));
        if (old.opp) { const op = Object.assign({ id: uid(), contactId: ct.id, asks: [] }, old.opp); delete op.ask; if (old.opp.ask && !op.asks.length) op.asks = [old.opp.ask]; S.opps.push(op); }
      }
    }
  }
} catch (e) {}
let KBD_LINK = false;
(() => { const h = location.hash || ""; const c = /[#&]code=([^&]+)/.exec(h);
  delete S.settings.xaiKey; // the key lives only in Cloudflare; forget any key an older version saved on this phone
  try { if (c) S.settings.demoCode = decodeURIComponent(c[1]).trim(); } catch (e) {}
  /* the keyboard trial link: the app's address ending in #keyboard, or ?keyboard, which survives link handlers that drop the # part (Kip, Dec 16: his
     trial opened with voice on); start.js saves it, and the open is logged as a trial-link open (start.js logOpen) */
  if (/[#&]keyboard\b/.test(h) || /[?&]keyboard\b/.test(location.search)) { S.settings.voiceOff = true; KBD_LINK = true; history.replaceState(null, "", location.pathname); } })();
// Data on each phone carries a version number. Each step below upgrades saved data by one version, in order;
// on load only the steps above the phone's version run. Add new steps at the end, never change old ones.
/* a contact's open next steps belong to its open opportunity (Carverhill, Dec 12: Manny Smith's Dec 31 task, logged before the opportunity, was missing from its Next steps) */
const tasksToOpp = (st, o, ownOnly) => (st.tasks || []).forEach(k => { if (k.contactId === o.contactId && !k.oppId && !k.done && !(ownOnly && k.example)) k.oppId = o.id; });
const MIGRATIONS = [
  // 1: contacts added by voice before the permission defaults were fixed came out with email and calls off; the guide has them on
  (S) => { if (!S.permFix1) { S.contacts.forEach(ct => { if (!ct.example && !ct.permEmail && !ct.permCalls) { ct.permEmail = true; ct.permCalls = true; } }); S.permFix1 = true; } },
  // 2: phones that started before the example activity existed get it once
  (S) => { if (!S.seed2) { S.contacts.forEach(ct => { if (ct.example && !ct.email) ct.email = SEED_EMAILS[ct.first + " " + ct.last] || ""; }); seedActivity(S); S.seed2 = true; } },
  // 3: example contacts saved before they had mobile numbers get them now
  (S) => { S.contacts.forEach(ct => { if (ct.example && !ct.mobile) ct.mobile = SEED_MOBILES[ct.first + " " + ct.last] || ""; }); },
  // 4: earlier versions used funds and campaigns that the guide has since replaced
  (S) => { const FIXC = { "Building campaign 2027": "Pennsylvania", "Scholars campaign 2026": "National" };
    const OLDF = { "C3 - Citizens Alliance": "Citizens Alliance C3", "C4 - Citizens Alliance": "C.A. of America Action C4", "PAC - Citizens Alliance": "C.A. Fed PAC" };
    const STATE_C4 = { Idaho: "C.A. Idaho C4", "North Dakota": "C.A. North Dakota C4", "New Hampshire": "C.A. New Hampshire C4", Pennsylvania: "C.A. Pennsylvania C4" };
    const fx = (x) => { if (!x) return; if (x.fund && !FUNDS.includes(nameOfLegal(x.fund))) x.fund = OLDF[x.fund] || "Citizens Alliance C3";
      if (x.campaign && !CAMPAIGNS.includes(x.campaign)) x.campaign = FIXC[x.campaign] || "National";
      if (x.fund && x.campaign && !campaignsFor(nameOfLegal(x.fund)).includes(x.campaign)) x.fund = STATE_C4[x.campaign] || x.fund; }; // Oct 20 entity list: a state campaign goes with that state's entity
    S.opps.forEach(o => { (o.asks || []).forEach(fx); const a = (o.asks || [])[0]; fx(o); if (a && a.fund) o.fund = a.fund; fx(o.pledge); if (o.pledge && a && a.fund) o.pledge.fund = a.fund; fx(o.gift); });
    S.contacts.forEach(c => (c.gifts || []).forEach(fx)); },
  // 5: earlier versions had no giving history
  (S) => { S.contacts.forEach(c => { if (!c.gifts) c.gifts = c.example ? (SEED_GIFTS[c.first + " " + c.last] || []).map(x => Object.assign({}, x)) : []; }); },
  // 6: earlier versions used the responses Yes / Counter-offer / Considering / No
  (S) => { const ST = { Asked: "Made", Pledged: "Accepted" }, RS = { Yes: "Accepted", "Counter-offer": "Countered", Considering: "Awaiting", No: "Declined" };
    S.opps.forEach(o => (o.asks || []).forEach(a => { if (ST[a.status]) a.status = ST[a.status]; if (RS[a.response]) a.response = RS[a.response]; })); },
  // 7: every ask still awaiting its answer gets the Check on the answer task (Oct 28); the example task for Ken's ask takes the standard wording
  (S) => { S.opps.filter(o => o.stage === "Ask Made").forEach(o => { const a = (o.asks || [])[0]; if (!a || a.status !== "Made") return;
    const old = S.tasks.find(t => t.oppId === o.id && !t.done && /pledge decision/.test(t.text || ""));
    if (old) old.text = `Check on the answer to the ${money(a.amount)} ask`;
    else if (!S.tasks.some(t => t.oppId === o.id && askCheckTask(t))) S.tasks.unshift({ id: uid(), contactId: o.contactId, oppId: o.id, text: `Check on the answer to the ${money(a.amount)} ask`, due: addDays(a.askedOn || todayISO(), ASK_CHECK_DAYS), done: false, auto: true }); }); },
  // 8 (Oct 28): check-on-the-answer tasks made under the 30-day rule move to 14 days after the ask
  (S) => { (S.tasks || []).forEach(t => { if (!askCheckTask(t) || t.done) return; const o = (S.opps || []).find(x => x.id === t.oppId), a = o && latestAsk(o); if (!a || !a.askedOn) return; const due = addDays(a.askedOn, ASK_CHECK_DAYS); if (t.due > due) t.due = due; }); },
  // 9 (Dec 9, Carverhill): entities are shown by their short names ("Idaho C4", not "C.A. Idaho C4"); saved records and texts take the new names
  (S) => { const fx = (x) => { if (x && x.fund) x.fund = nameOfLegal(x.fund); };
    (S.opps || []).forEach(o => { fx(o); (o.asks || []).forEach(fx); fx(o.pledge); fx(o.gift); });
    (S.contacts || []).forEach(c => (c.gifts || []).forEach(fx));
    [[S.history, "text"], [S.interactions, "summary"], [S.tasks, "text"]].forEach(([rows, k]) => (rows || []).forEach(r => { if (r[k]) r[k] = legalToName(r[k]); })); },
  // 10 (Dec 11, Carverhill): Home's Upcoming meetings shows this week's meetings with how many invitees have accepted; the example meetings get those counts
  (S) => { (S.meetings || []).filter(m => m.example && m.invited == null).forEach(m => { const k = /Ruth/.test(m.title) ? "Ruth" : "Priya"; Object.assign(m, EX_MTG[k]); if (k === "Priya" && m.date > addDays(todayISO(), 7)) m.date = addDays(todayISO(), 6); }); },
  // 11 (Dec 12, Carverhill): the keyboard trial's Path B example, Daniel Reyes with an opportunity Luis Ortega assigned and not yet accepted
  (S) => { if (S.contacts.some(c => c.example && c.first === "Daniel" && c.last === "Reyes")) return; const f = fresh(), c = f.contacts.find(x => x.first === "Daniel" && x.last === "Reyes"); S.contacts.push(c); S.opps.push(f.opps.find(o => o.contactId === c.id)); },
  // 12 (Dec 12, Carverhill): open next steps logged on a contact before its opportunity was created move onto that opportunity
  (S) => { (S.opps || []).filter(o => o.stage !== "Closed").forEach(o => tasksToOpp(S, o, true)); }, /* the example tasks keep where they were seeded */
];
const DATA_VERSION = MIGRATIONS.length;
// phones saved before versioning have no number and run every step once (each step is safe to repeat)
(() => { const from = Number.isInteger(S.dataVersion) ? S.dataVersion : 0;
  for (let i = from; i < DATA_VERSION; i++) { try { MIGRATIONS[i](S); } catch (e) { console.warn("Data upgrade " + (i + 1) + " failed", e); } }
  S.dataVersion = DATA_VERSION; })();
if (!S.settings.voicePicked) S.settings.voice = "ara"; // Ara is the default until someone picks a voice in Settings
// keyboard-only trial (Carverhill, Dec 12): voice controls stay on screen, greyed, and say so when tapped
const voiceOff = () => !!S.settings.voiceOff;
const lsJSON = (k, fallback) => { try { const v = localStorage.getItem(k); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; } }; /* a saved list or record on this device; fallback when missing or unreadable */
/* a pretend CRM server (Carverhill, Dec 12: "so users don't get spoiled"): a tapped save, record or list waits NET_MS with a spinner, as it will
   against SpiceCRM. Taps only: voice saves and Ara's screens stay instant. Settings switch, on unless S.settings.instant; the last tap wins */
const NET_MS = 100; let netWait = null; /* the tap still waiting: its timer and element */
function afterNet(el, fn) {
  if (S.settings.instant) return fn();
  if (netWait) { clearTimeout(netWait.t); netWait.el?.classList.remove("netbusy"); } /* a second tap replaces the first: a double tap runs once, nothing tapped meanwhile is lost */
  el?.classList.add("netbusy");
  netWait = { el, t: setTimeout(() => { netWait = null; el?.classList.remove("netbusy"); fn(); }, NET_MS) };
}
const VOICE_OFF_NOTE = "Voice is turned off for this trial";
const vmic = (n) => voiceOff() ? "" : mic(n); /* a mic icon on a button that would start a conversation */
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

const contactById = (id) => S.contacts.find(c => c.id === id);
const oppById = (id) => S.opps.find(o => o.id === id);
const nameOf = (c) => c ? `${c.first} ${c.last}` : "";
const openOpp = (cid) => S.opps.find(o => o.contactId === cid && o.stage !== "Closed");
function latestAsk(o) { return o && o.asks.length ? o.asks[0] : null; } /* a declaration, not a const: the data upgrades above run before this line (upgrade 8 failed on new phones, Dec 14) */
/* a planned ask that was never made: still Planned, or Not made once its opportunity closed (Kip, Dec 16: it stayed Planned after Closed Lost) */
const unasked = (a) => a.status === "Planned" || a.status === "Not made";
const askedOf = (o) => { const a = latestAsk(o); return a && !unasked(a) ? a.amount : 0; };
const agreed = (a) => !!a && (a.status === "Accepted" || /Agreed/.test(a.status));
const subCount = (c) => S.interactions.filter(i => i.contactId === c.id && i.substantive).length;
// one alert on a contact with no open opportunity: ready, the step that's missing, or the flag that stops it
/* after an opportunity closes, a contact is ready for the next one only after a substantive interaction dated after the close
   (Carverhill, Dec 16, from Kip's test: Maria showed Ready for opportunity the moment hers closed Won) */
const lastClose = (c) => S.opps.reduce((m, o) => o.contactId === c.id && o.stage === "Closed" && o.closedOn > m ? o.closedOn : m, "");
/* on or after the close day, not on a closed opportunity (the meeting that closed it is on it; a talk later that day counts) */
const talkedSinceClose = (c, d = lastClose(c)) => !d || S.interactions.some(i => i.contactId === c.id && i.substantive && i.date >= d && !(i.oppId && (oppById(i.oppId) || {}).stage === "Closed"));
const oppReady = (c) => !openOpp(c.id) && oppChecks(c).every(x => x.ok);
const needsRating = (c) => !openOpp(c.id) && !c.dnc && !c.ally && !c.capacity;
function oppPill(c) {
  if (openOpp(c.id)) return "";
  if (c.dnc) return ' <span class="alert mute">Do Not Contact</span>';
  if (c.ally) return ' <span class="alert mute">Ally</span>';
  const miss = oppChecks(c).filter(x => !x.ok);
  if (miss.length === 1 && miss[0].since) return ` <span class="alert mute">Closed ${fmtDate(miss[0].since)}</span>`; /* waiting for the first talk after a close */
  return miss.length ? ` <span class="alert warn">${miss.length === 1 && !c.capacity ? "Needs rating" : miss.length + " steps to opportunity"}</span>`
    : ' <span class="alert ok">Ready for opportunity</span>';
}
// what must be true before a contact can have an opportunity: shown as a checklist on screen, read out by the assistant
const oppChecks = (c) => { const o = openOpp(c.id), since = lastClose(c); return [
  { ok: !!c.capacity, need: "They have a capacity rating", now: c.capacity ? `Rated ${c.capacity} · ${CAPACITY[c.capacity]}` : "Not rated yet", todo: "Set a capacity rating, or pick one when you log a meeting." },
  { ok: !c.dnc, need: "They aren't marked Do Not Contact", now: c.dnc ? "Marked Do Not Contact" : "Contact allowed", todo: "Only a Chief Gift Officer can clear Do Not Contact." },
  { ok: !c.ally, need: "They aren't an Ally - Do Not Solicit", now: c.ally ? "Marked Ally - Do Not Solicit" : "Can be asked for a gift", todo: "The officer who set Ally - Do Not Solicit, or the Chief Gift Officer, can turn it off." },
  { ok: !o, need: "They have no other open opportunity", now: o ? `${o.name} is open (${o.stage})` : "None open", todo: o ? `Work on ${o.name} instead; Veleer keeps one open opportunity per investor.` : "" },
  ...(since ? [{ ok: talkedSinceClose(c, since), since, need: "A substantive interaction since their last opportunity closed", now: `Last opportunity closed ${fmtDate(since)}`, todo: `Log a substantive interaction with ${c.first} first.` }] : []) ]; };
const cultMissing = (c) => [!c.capacity && "a capacity rating", !subCount(c) && "a substantive interaction"].filter(Boolean);
// Qualification -> Cultivation: criteria met and not deferred (a defer lasts until its Reconsider on date or the next substantive interaction)
const deferActive = (o) => { const f = o.defer, c = contactById(o.contactId); return !!f && (!f.until || f.until > todayISO()) && subCount(c) <= f.subs; };
const readyForCultivation = (o) => { const c = contactById(o.contactId); return o.stage === "Qualification" && !!c && !cultMissing(c).length && !deferActive(o); };
/* saved by voice: a draft Ara filled, or a change made during a call; a typed form is not (keyboard trial, Dec 12: History said "via voice" for typed saves) */
const viaVoice = () => V ? !V.typed || !!(V.fromVoice && V.fromVoice.size) : !!G.live;
const log = (text, ids, via = viaVoice()) => { try { act("saved", text); } catch (e) {} return S.history.unshift(Object.assign({ at: new Date().toISOString(), text, via }, ids)); };

/* ---------- what the voice can do (Carverhill, Dec 16: one table, so Ara never invents a rule for what she can't do) ----------
   An action marked typedOnly in ACTIONS is done by tapping only: tap says where, words is how an officer asks for it.
   A form tool or a Process FAQ question asking for one of them gets the same answer (tapOnlyAsked, tapOnlyLine) */
const TAP_ONLY = Object.values(ACTIONS).filter(A => A.typedOnly && A.words), tapPlace = (A) => A.tap || "the opportunity's Actions menu";
const tapName = (A) => A.tapName || A.title;
const tapOnlyLine = (A) => `${tapName(A)} is done by tapping, not by voice, in this proof of concept: in ${tapPlace(A)}.`;
const TAP_SAY = "Say that in one sentence and offer to open the opportunity; give no other reason (no rule or permission).", tapOnlyReply = (A) => `${tapOnlyLine(A)} ${TAP_SAY}`;
const tapOnlyAsked = (...lines) => { for (const l of lines) { const t = String(l || "").toLowerCase(), A = t && TAP_ONLY.find(A => A.words.test(t)); if (A) return A; } return null; };
