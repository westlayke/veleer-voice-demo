"use strict";
// Citizens VCRM demo: finding contacts, draft forms and saves. Loaded in order by the page; all files share one scope.
/* ---------- finding the contact the officer means ---------- */
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
function findContacts(spoken) {
  const q = norm(spoken); if (!q) return [];
  const words = q.split(" ");
  const exact = S.contacts.filter(c => norm(nameOf(c)) === q || norm(`${c.last} ${c.first}`) === q);
  if (exact.length) return exact;
  return S.contacts.filter(c => { const f = norm(c.first), l = norm(c.last); return words.every(w => f.startsWith(w) || l.startsWith(w) || f === w || l === w); });
}
function focusContact() {
  if (S.screen === "contact" && S.sel.contact) return contactById(S.sel.contact);
  if (S.screen === "opp" && S.sel.opp) { const o = oppById(S.sel.opp); return o && contactById(o.contactId); }
  return null;
}
// editing a contact uses the New contact fields, filled in from the record
ACTIONS.editContact = { title: "Edit contact", saved: "Changes saved", saveLabel: "Save changes", fields: ACTIONS.contact.fields, pairs: ACTIONS.contact.pairs,
  left: "A contact needs an email address. Every change is recorded in History. Only the Chief Gift Officer can turn off Do Not Contact; Ally - Do Not Solicit can be turned off by whoever set it or the Chief Gift Officer." };
// editing a saved meeting, task or planned ask: the same fields, filled in from what was saved
ACTIONS.editInteraction = { title: "Edit interaction report", saved: "Changes saved", saveLabel: "Save changes", fields: ACTIONS.interaction.fields.filter(f => !["status", "subject", "includesAsk"].includes(f.k)), pairs: [["date", "meetingType"]],
  left: "Every change is recorded in History. Marking it substantive needs a next step and its due date, which creates one Task. To change an existing next step, edit its task. A recorded ask is changed only by the Chief Gift Officer." };
ACTIONS.editTask = { title: "Edit task", saved: "Changes saved", saveLabel: "Save changes", fields: ACTIONS.task.fields.filter(f => f.k !== "onOpp"), left: "Every change is recorded in History. Change the status from the task's status button." };
ACTIONS.editPlan = { title: "Edit planned ask", saved: "Changes saved", saveLabel: "Save changes", plain: true, fields: ACTIONS.plan.fields.filter(f => f.k !== "review"), pairs: ACTIONS.plan.pairs, /* review is asked for when the ask is planned */
  left: "A planned ask can be changed until the ask is recorded. Its reminder task moves with the planned date. Every change is recorded in History." };
const EDITS = ["editContact", "editInteraction", "editTask", "editPlan"];
const reportTask = (i) => S.tasks.find(k => k.fromReport === i.id && !k.done) || null; /* an interaction report's next step, while it is open */
// which saved item an edit is for: by id when tapped, otherwise the one the officer described (or the latest)
function editItem(action, c, sel) {
  const words = (x) => norm(x).split(" ").filter(w => w.length > 2);
  if (action === "editInteraction") {
    const l = S.interactions.filter(i => i.contactId === c.id && i.kind !== "ask").sort((x, y) => String(y.date).localeCompare(String(x.date)));
    const hit = sel.id ? l.find(i => i.id === sel.id) : sel.date ? l.find(i => i.date === sel.date) : l[0];
    if (!hit) return { error: l.length ? `${nameOf(c)} has no interaction report on ${fmtDate(sel.date)}. Their reports are on ${l.map(i => fmtDate(i.date)).join(", ")}. Ask which one.` : `${nameOf(c)} has no interaction reports to edit. A recorded ask can be corrected only by the Chief Gift Officer.` };
    return { contact: c, item: hit };
  }
  if (action === "editTask") {
    const l = S.tasks.filter(t => t.contactId === c.id && !t.done);
    let hit = sel.id ? S.tasks.find(t => t.id === sel.id) : null;
    if (!hit && sel.which) { // the exact text, else the task sharing the most words with it (Oct 25: any one shared word, such as the person's name, made two tasks "match")
      const nw = words(nameOf(c)), w = words(sel.which).filter(x => !nw.includes(x)), exact = l.filter(t => norm(t.text) === norm(sel.which));
      const scored = l.map(t => [t, w.filter(x => norm(t.text).includes(x)).length]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
      hit = exact.length === 1 ? exact[0] : scored.length && (scored.length === 1 || scored[0][1] > scored[1][1]) ? scored[0][0] : null; }
    if (!hit && !sel.id && l.length === 1) hit = l[0];
    if (!hit) return { error: l.length ? `Which of ${nameOf(c)}'s tasks? ${l.map(t => `"${t.text}"`).join("; ")}. Ask which one, then call again with which set to words from it.` : `${nameOf(c)} has no open tasks to edit.` };
    return { contact: c, item: hit, opp: hit.oppId ? oppById(hit.oppId) : null };
  }
  if (action === "editPlan") {
    const o = openOpp(c.id), a = latestAsk(o);
    if (!o) return { error: `${nameOf(c)} has no open opportunity, so there's no planned ask to edit.` };
    if (!a || a.status !== "Planned") return { error: a ? `${o.name} has no planned ask: the ask was already recorded (${a.status}). A recorded ask, pledge or gift can be corrected only by the Chief Gift Officer or an administrator. Explain that.` : `${o.name} has no planned ask yet. Offer to plan one.` };
    return { contact: c, opp: o, item: a };
  }
}
const EDIT_KEYS = ["first", "last", "email", "mobile", "permEmail", "permCalls", "permText", "ally", "dnc", "permSource", "howMet", "capacity"];
// flags this officer may not turn off (the demo officer is a gift officer, not the Chief Gift Officer)
const lockedOff = (c, k) => k === "dnc" ? !!c.dnc : k === "ally" ? !!c.ally && (c.allySetBy || "") !== OFFICER : false;
// Returns { contact, opp } or { error } for Grok to relay.
// the name evidence guard (Oct 29 real-line runs: after a drop cut "Record the ask for Elena", Grok guessed "That sounds like Ken Ito" and the form took it):
// a contact Ara names counts only when the officer has named them, or they're open on screen, the form's target, or the last save
const unnamed = (c) => !!c && G.live && typeof nameHeard === "function" && officerLines(1).length > 0 && !nameHeard(c);
const unnamedError = (c) => `The officer hasn't named ${nameOf(c)} in this conversation, so don't assume it's them. Ask exactly: "Which investor is this for?" and wait for the name.`;
function resolveTarget(action, spoken, sel = {}) {
  if (action === "contact") return {};
  let list = sel.contact ? [sel.contact] : spoken ? findContacts(spoken) : [];
  if (!spoken) { const f = focusContact(); if (f) list = [f]; }
  if (!list.length) return { error: spoken ? `No contact named "${spoken}". Known contacts: ${S.contacts.map(nameOf).join(", ")}. Ask who they mean, or offer to add them as a new contact.` : "Ask which contact this is for." };
  if (list.length > 1) return { error: `More than one contact matches: ${list.map(nameOf).join(", ")}. Ask which one.` };
  const contact = list[0];
  if (spoken && !sel.noNameGuard && unnamed(contact)) return { error: unnamedError(contact) }; /* Oct 29 real-line runs: after a drop cut "Record the ask for Elena", Grok guessed "That sounds like Ken Ito" and the form took it */
  if (action === "editContact") return { contact };
  if (EDITS.includes(action)) return editItem(action, contact, sel);
  if (action === "opportunity") { const ch = oppChecks(contact), miss = ch.filter(x => !x.ok);
    return miss.length ? { gate: contact, error: `An opportunity can be created for ${nameOf(contact)} only when all of these are true: ${ch.map(x => `${x.need.replace(/^They/, nameOf(contact).split(" ")[0])} (${x.ok ? "done" : "not yet"}: ${x.now})`).join("; ")}. Still to do: ${miss.map(x => x.todo).join(" ")} Explain this briefly: what is already true and what still needs doing.${!contact.capacity && !contact.dnc && !contact.ally ? " Then offer to set their capacity rating now (set_capacity_rating)." : ""}` } : { contact }; }
  if (contact.dnc && ["meeting", "plan", "ask", "opportunity"].includes(action)) return { error: `${nameOf(contact)} is marked Do Not Contact, so no outreach can be planned. Only a Chief Gift Officer can clear it.` };
  if (contact.ally && ["opportunity", "plan", "ask", "pledge", "gift"].includes(action)) return { error: `${nameOf(contact)} is an Ally - Do Not Solicit, so they can't be asked for a gift. The officer who set the flag or the Chief Gift Officer can turn it off.` };
  if (action === "response") { const o = openOpp(contact.id), a = latestAsk(o); // the answer to the ask that is out
    if (!o) return { error: `${nameOf(contact)} has no open opportunity, so there's no ask waiting for an answer.` };
    if (o.stage !== "Ask Made" || !a || a.status !== "Made") return { error: o.stage === "Ask Made" ? `${o.name} already has its answer: ${a ? a.status : "none"}. Offer to record the pledge or a gift.` : o.stage === "Ask Planning" ? `${o.name} hasn't been asked yet; the ask is planned for ${fmtDate(latestAsk(o).plannedDate)}. When it's made, record the ask with its response.` : `${o.name} is in ${o.stage}, with no ask waiting for an answer.` };
    return { contact, opp: o, item: a }; }
  if (action === "interaction") return { contact, opp: openOpp(contact.id) || null };
  const waits = (o) => `${o.name} was assigned to the officer and waits for them to accept or decline it before anything else is done on it. Offer to do that now (show_assignment_decision).`; /* guide v1.17: Accept or Decline comes first (Carverhill's 8:22 AM call, Dec 16) */
  if (action === "note") { const o = (sel.id && oppById(sel.id)) || openOpp(contact.id) || null; return o && awaitingReview(o) ? { error: waits(o) } : { contact, opp: o }; } /* a note also goes on a closed opportunity, or on the contact alone; not before Accept (the Actions menu greys it) */
  if (action === "assign") { const o = sel.id ? oppById(sel.id) : openOpp(contact.id), s = typeof G !== "undefined" && G.lastSave;
    return o && awaitingReview(o) ? { contact, opp: o } : { error: s && s.action === "assign" && (s.ids || {}).contactId === contact.id && typeof undoable === "function" && undoable(s)
      ? `It was just declined and sent back. Say exactly: "You just declined it. Say undo to put it back, then accept." Nothing else.` /* not an invented rule (Kip All T7 B2, Dec 17: "only the Chief Gift Officer can reassign it") */
      : "Nothing on this contact is waiting for your review." }; }
  if (action === "reopen") { const o = sel.id && oppById(sel.id);
    if (!o || o.closed !== "Lost") return { error: "Only a Closed Lost opportunity can be reopened." };
    const other = openOpp(contact.id); return other ? { error: `${nameOf(contact)} already has an open opportunity, ${other.name}. An investor has one open opportunity at a time.` } : { contact, opp: o }; }
  if (action === "task" || action === "meeting") return { contact, opp: openOpp(contact.id) || null };
  const opp = openOpp(contact.id);
  if (!opp) return { error: `${nameOf(contact)} has no open opportunity yet. Offer to create one first.` };
  if (awaitingReview(opp)) return { error: waits(opp) };
  const qual = `${opp.name} is still in Qualification. An ask can be planned only once it is in Cultivation, which needs a capacity rating, a substantive interaction and the officer's confirmation${cultMissing(contact).length ? "; it still needs " + cultMissing(contact).join(" and ") : "; the criteria are met, so offer to move it to Cultivation"}.`;
  if (action === "cultivate") {
    if (opp.stage !== "Qualification") return { error: `${opp.name} is already in ${opp.stage}. Say so and offer what comes next there.` };
    const m = cultMissing(contact); if (m.length) return { error: `${opp.name} can't move to Cultivation yet: it still needs ${m.join(" and ")}. Offer to log a meeting.` };
  }
  if ((action === "plan" || action === "ask") && opp.stage === "Qualification") return { error: qual, held: contact }; /* held: the voice flow keeps what was said (heldAsk) */
  if (action === "plan" && opp.stage === "Ask Planning") return { error: `${opp.name} already has an ask planned for ${fmtDate(latestAsk(opp).plannedDate)}. Offer to record the ask once it's made.` };
  if (action === "plan" && ["Ask Made", "Commitment"].includes(opp.stage)) return { error: `${opp.name} is already in ${opp.stage}; an ask has been made. Offer to record ${opp.stage === "Commitment" ? "a gift on the pledge" : "the pledge or a gift"} instead.` };
  if (action === "ask" && opp.stage === "Commitment") return { error: `${opp.name} already has a pledge recorded (Commitment). Offer to record a gift on the pledge.` };
  if (action === "gift" && opp.stage === "Commitment") return { contact, opp, route: "payment" }; // the gift is applied to the pledge
  if ((action === "pledge" || action === "gift") && opp.stage !== "Ask Made") return { error: opp.stage === "Commitment" ? (opp.pledge && opp.pledge.outright ? `${opp.name} has an outright gift agreed at the ask (Commitment). Offer to record the gift when it arrives.` : `${opp.name} already has a pledge recorded. Offer to record a gift on the pledge.`) : `${opp.name} is in ${opp.stage}. A ${action} is recorded after the ask is made and the investor says yes. Offer to ${opp.stage === "Ask Planning" ? "record the ask first" : opp.stage === "Cultivation" ? "plan the ask first" : "log a meeting"}.` };
  if (action === "payment" && opp.stage !== "Commitment") return { error: `${opp.name} has no pledge recorded yet (it is in ${opp.stage}). ${opp.stage === "Ask Made" ? "Offer to record the pledge, or Record gift for an outright gift." : "A gift is applied to a pledge once there is one."}` };
  return { contact, opp };
}

/* ---------- drafts ---------- */
// show the officer the first field that still needs something
/* a form error (Carverhill's bug 4, Dec 12: the band at the end of a long form was off screen, under the keyboard): the message also goes
   under the field it is about, which is scrolled to and focused */
function clearFormErr() { if (V) V.closeOk = false; const band = document.getElementById("draftErr"); if (band) band.hidden = true; document.querySelectorAll(".fmsg").forEach(x => x.remove()); }
/* more: [id, message] for other fields that need something (Kip, Dec 16: every missing field marked at once, under its own field) */
function formErr(msg, id, more = []) {
  clearFormErr(); const band = document.getElementById("draftErr"); if (band) { band.hidden = false; band.textContent = msg; }
  [[id, msg], ...more].forEach(([fid, m], i) => { const fld = (document.getElementById(fid) || {}).closest?.(".fld"); if (fld) fld.insertAdjacentHTML("beforeend", `<div class="wl-err fmsg"${i ? "" : ' role="alert"'}>${esc(m)}</div>`); });
  focusField(document.getElementById(id)); if (V && V.inline) toast(msg); /* a pop-up form shows the band; a form inside a record may have it off screen */
}
/* the New contact duplicate check (Carverhill, Dec 12: a second Maria Chen got through; the check ran once, on the empty form):
   the same full name or the same email, checked again as the name and email are typed (guide.js) and once more on Save */
const dupeMatches = (d) => { const n = norm(`${d.first || ""} ${d.last || ""}`), e = String(d.email || "").trim().toLowerCase();
  return S.contacts.filter(c => (n.includes(" ") && norm(nameOf(c)) === n) || (e && String(c.email || "").trim().toLowerCase() === e)); };
function dupeInner(d) {
  const m = dupeMatches(d);
  if (m.length) return `<div class="note">Possible match: ${m.map(c => `<button type="button" class="linkbtn" data-act="dupeopen" data-id="${c.id}">${esc(nameOf(c))}${c.email ? " (" + esc(c.email) + ")" : ""}</button>`).join(", ")} is already a contact. Save only if this is someone new.</div>`;
  return ""; /* no note until a match (Carverhill, Dec 12: no text boxes at the top) */
}
/* "Save anyway" after one warned tap; typing the name or email again asks again */
function setDupeOk(on) { V.dupeOk = on; setSaveAs(on ? "Save anyway" : ""); }
/* a Save button that asks for one more tap says what that tap does: Save anyway, Close as lost */
function setSaveAs(text) { V.saveAs = text; const b = document.querySelector("#overlay [data-act=save]"); if (b) b.textContent = text || ACTIONS[V.action].saveLabel; }
function focusField(el) { if (el) { el.scrollIntoView({ block: "center", behavior: "smooth" }); try { el.focus({ preventScroll: true }); } catch (x) {} } }
// a recorded pledge or gift settles the contact's "Follow up on agreed pledge" tasks
const doneAgreedPledgeTasks = (c) => S.tasks.forEach(k => { if (k.contactId === c.id && (k.follow || /^Follow up on agreed pledge/.test(k.text))) k.done = true; });
// the answer, a pledge or a gift settles the opportunity's "Check on the answer to the ask" task (Oct 28)
const doneAskCheckTasks = (o) => S.tasks.forEach(k => { if (k.oppId === o.id && askCheckTask(k)) { k.done = true; k.status = "done"; k.doneOn = todayISO(); } });
/* an opportunity that closes, Won or Lost (Kip, Dec 16): its open tasks end with it, and a planned ask that was never made is marked Not made */
function closeOpp(o, how, on) {
  withdrawBack(o, how === "Won" ? "a gift recorded" : "closed as lost");
  const ended = S.tasks.filter(k => k.oppId === o.id && !k.done), unmade = o.asks.flatMap((a, i) => a.status === "Planned" ? [i] : []);
  if (how === "Lost") o.reopenTo = { stage: o.stage, tasks: ended.map(k => k.id), asks: unmade }; /* what Reopen puts back (Tiffany's Bug 9, Dec 16) */
  Object.assign(o, { stage: "Closed", closed: how, closedOn: on });
  ended.forEach(k => Object.assign(k, { done: true, status: "done", doneOn: todayISO() }));
  unmade.forEach(i => { o.asks[i].status = "Not made"; });
}
const closeLost = (o, why, on) => { closeOpp(o, "Lost", on); o.lostReason = why; }; /* a declined ask or Close as lost… */
/* Reopen undoes a close as lost: the stage it closed at, the tasks and planned asks the close ended; a declined ask waits for its answer again
   at Ask Made, so Record the response can be done again (Bug 9, Dec 16: Declined picked for a counter). Closed before Dec 16: from the asks */
function reopenOpp(o) {
  const a = latestAsk(o), declined = a && a.status === "Declined", was = o.reopenTo || { tasks: [], asks: a && a.status === "Not made" ? [o.asks.indexOf(a)] : [] };
  if (declined) { Object.assign(a, { status: "Made", response: "Awaiting" }); delete a.reason; }
  was.asks.forEach(i => { if (o.asks[i] && o.asks[i].status === "Not made") o.asks[i].status = "Planned"; });
  const reopen = new Set(was.tasks); S.tasks.forEach(k => { if (reopen.has(k.id)) Object.assign(k, { done: false, status: "todo", doneOn: undefined }); });
  o.stage = a && a.status === "Made" ? "Ask Made" : was.stage || (a ? "Ask Planning" : "Cultivation");
  ["closed", "closedOn", "lostReason", "reopenTo"].forEach(k => delete o[k]);
}
/* recording the pledge or a gift moves the opportunity on, so a move back still waiting for the Chief Gift Officer is withdrawn (Carverhill, Dec 16, from Kip's test) */
const oppOn = (c, day) => S.opps.find(o => o.contactId === c.id && (o.created || "") <= day && (!o.closedOn || o.closedOn >= day));
function withdrawBack(o, what) { if (backWaits(o)) log(`Move back to ${o.stageBack.to} withdrawn: ${what}`, { contactId: o.contactId, oppId: o.id }); delete o.stageBack; }
// what the investor's answer does to the ask, the opportunity and the tasks: shared by Record the ask and Record the response (Oct 28).
// Awaiting's next step is the check on the answer (askCheck), and the note says so (stated to the officer, not asked); any answer marks it done.
function askOutcome(o, c, a, d, lead) {
  const ids = { contactId: c.id, oppId: o.id }, r = d.response || "Awaiting";
  a.response = r;
  if (r === "Accepted") { a.status = "Accepted"; if (d.agreedAmount) a.amount = d.agreedAmount; }
  if (r === "Countered") { a.status = "Countered"; o.asks.unshift({ fund: d.counterFund || a.fund, campaign: a.campaign, amount: d.agreedAmount || a.amount, askType: a.askType, status: "Agreed, pledge to follow", plannedDate: d.date, askedOn: d.date, terms: d.terms || "" }); }
  if (r === "Declined") { a.status = "Declined"; a.reason = d.lostReason; }
  if (r === "Declined") { closeLost(o, d.lostReason, d.date); log(`${lead}: Declined. Closed Lost: ${d.lostReason}`, ids); }
  else { const moved = o.stage !== "Ask Made"; o.stage = "Ask Made"; log(`${lead}: ${r}${d.agreedAmount ? ", " + money(d.agreedAmount) : ""}${r === "Countered" && d.terms ? ` (terms: ${d.terms})` : ""}${moved ? ". Moved to Ask Made" : ""}`, ids); }
  const yes = (r === "Accepted" || r === "Countered") ? latestAsk(o) : null, outright = yes && (yes.askType || "Outright") === "Outright";
  // a yes to an outright ask is the commitment: straight to Commitment, waiting for the gift (a pledge ask still waits for Record pledge with its schedule)
  if (outright) { const due = addDays(d.date || todayISO(), PLEDGE_FOLLOWUP_DAYS); yes.status = "Accepted";
    o.pledge = { outright: true, amount: yes.amount, fund: yes.fund, confirmedBy: "Ask accepted", confirmedDate: d.date, installments: 1, frequency: "One payment", firstAmount: yes.amount, firstDue: due, payments: [], status: "Current" };
    o.stage = "Commitment"; c.status = "Investor";
    log(`Outright gift of ${money(yes.amount)} agreed at the ask. Moved to Commitment`, ids); }
  /* the form's next step is the one follow-up task (the form asks for it on every answer but Declined, and suggests standardNext) */
  if (d.nextStep) { log(`Task added: ${d.nextStep} by ${fmtDate(d.nextDue)} (the follow-up on this ask)`, ids);
    S.tasks.unshift({ id: uid(), contactId: c.id, oppId: o.id, text: d.nextStep, due: d.nextDue, done: false, askCheck: r === "Awaiting", follow: !!yes || undefined }); }
  let note = "";
  if (r === "Awaiting") { if (d.nextStep) note = `The task "${d.nextStep}" by ${fmtDate(d.nextDue)} is the follow-up on this ask.`; }
  else { const had = S.tasks.filter(k => k.oppId === o.id && askCheckTask(k)).length; doneAskCheckTasks(o); if (had) note = "The task to check on the answer is marked done."; }
  return note;
}
/* the standard follow-up on an ask's answer: the step Ara suggests, and the one a typed form starts with (Carverhill, Dec 21: one rule for Awaiting,
   Accepted and Countered). null for a meeting or call, where the officer decides, and while a counter has no amount. own: the officer gave the date */
function standardNext(action, d, t) {
  if (!["ask", "response"].includes(action) || !askNeedsNext(d) || !t.opp) return null;
  const last = t.item || latestAsk(t.opp), a = action === "response" || (last && ["Planned", "Made"].includes(last.status)) ? last : null; /* as APPLY.ask: anything else is an unplanned ask */
  const kind = ((a ? a.askType : d.askType) || "Outright") === "Outright" ? "gift" : "pledge", amount = d.agreedAmount || (action === "ask" ? d.amount : a && a.amount);
  const waiting = d.response === "Awaiting", days = waiting ? ASK_CHECK_DAYS : PLEDGE_FOLLOWUP_DAYS;
  return { why: waiting ? "An ask that's still waiting for an answer" : `An agreed ${kind}`, days, due: addDays(d.date || todayISO(), days),
    text: waiting ? `Follow up with ${t.contact ? t.contact.first : "them"} to get an answer on the ask` : `Follow up on agreed ${kind}${amount ? ": " + money(amount) : ""}` };
}
/* puts the standard follow-up on the draft, and keeps it in step with the answer, amount and date until the officer changes it (V.std: what was put there) */
function fillStandard(d) {
  const s = standardNext(V.action, d, V.target), was = V.std || {};
  [["nextStep", "text"], ["nextDue", "due"]].forEach(([k, p]) => { if (!d[k] || d[k] === was[p]) d[k] = s ? s[p] : ""; });
  V.std = s; return d;
}
let V = null; // { action, data, fromVoice, target }
function prefill(action, d, t) {
  const out = Object.assign({}, d);
  const c = t.contact, o = t.opp, a = latestAsk(o);
  if (action === "interaction") { out.forName = nameOf(c); if (!out.status) out.status = "Held"; /* logging what happened; Planned hands over to Schedule a meeting */
    if (out.meetingAuto && !(S.meetings || []).some(x => x.id === out.meetingId && x.date === out.date)) { delete out.meetingId; delete out.meetingAuto; } /* the date changed: matched again */
    if (!out.meetingId && out.date) { const m = (S.meetings || []).find(x => x.contactId === c.id && x.date === out.date && !x.reported); if (m) Object.assign(out, { meetingId: m.id, meetingAuto: true }); } } /* a report by voice for a meeting on the calendar is that meeting's report, not a second one (Kip, Dec 16) */
  if (action === "task") { out.forName = nameOf(c); if (out.onOpp && !o) out.onOpp = false; }
  if (["plan", "ask", "pledge", "cultivate", "gift", "payment", "note", "participant", "stageBack", "closeLost", "reopen", "assign"].includes(action)) out.forName = o ? o.name : nameOf(c);
  if (action === "stageBack") out.fromStage = o.stage;
  if (action === "cultivate" && !out.decision) out.decision = "Move to Cultivation";
  if (action === "gift") { if (!out.fund) out.fund = (a && a.fund) || o.fund || ""; if (out.amount == null && a) out.amount = a.amount; if (!out.date) out.date = todayISO(); }
  if (action === "payment") { if (out.amount == null && o.pledge) out.amount = (installments(o.pledge).find(r => r.status !== "Paid") || { left: o.pledge.amount }).left; /* what is left on the next installment due */ if (!out.date) out.date = todayISO(); } /* prefilled (VOICE_RULES): the agreed amount, never asked (Oct 28 4:41 PM call: it was dropped and asked again) */
  if (action === "interaction" || action === "ask" || action === "response") { if (!out.date) out.date = todayISO(); }
  if (action === "response") out.forName = o ? o.name : "";
  if (action === "opportunity") { if (!out.name) out.name = `${c.last}, ${c.first} - ${YEAR}`; out.officer = OFFICER; }
  if (action === "plan") { out.officer = o.officer || OFFICER; if (!out.fund && o.fund) out.fund = o.fund; if (!out.campaign && o.campaign && out.fund === o.fund) out.campaign = o.campaign; }
  if (action === "ask") { if (out.amount == null && a) out.amount = a.amount; if (!out.fund) out.fund = (a && a.fund) || o.fund || "";
    const plan = a && ["Planned", "Made"].includes(a.status) ? a : null; /* the Meeting or call form with the ask ticked (guide item 6.5) */
    Object.assign(out, { status: "Held", substantive: true, outcome: "Ask made", includesAsk: true, askLine: plan ? `${money(plan.amount)} · ${plan.fund} · ${OFFICER}` : "None: this is an unplanned ask" }, plan ? {} : { askType: out.askType || "Outright" }); }
  if (action === "response" && !out.fund && a) out.fund = a.fund; /* the counter's entity starts as the ask's */
  if (action === "pledge") {
    if (!out.fund) out.fund = (a && a.fund) || o.fund || "";
    if (out.amount == null && a) out.amount = a.amount;
    if (!out.confirmedDate) out.confirmedDate = todayISO(); if (!out.installments) out.installments = 1;
    if (!out.frequency) out.frequency = out.installments > 1 ? "Annual" : "One payment";
    const saidInst = V && V.action === "pledge" && V.fromVoice && V.fromVoice.has("installments") && !V.fromVoice.has("frequency") && !V.freqTapped; /* installments said by voice, the frequency only the default (Kip None T4, Dec 17: 5 installments dropped as "One payment") */
    if (out.frequency === "One payment" && saidInst && toNum(out.installments) > 1) out.frequency = "Annual";
    if (out.frequency === "One payment") out.installments = 1;
    out.investor = nameOf(c); if (!out.softCredits) out.softCredits = []; /* the hard credit is the contact; soft credits are typed (no households in the proof of concept) */
  }
  if (action === "meeting") { out.forName = nameOf(c); if (!out.title) out.title = `Meeting with ${nameOf(c)}`; if (!out.duration) out.duration = "1 hour"; if (!out.meetingType) out.meetingType = "In person"; }
  const it = t.item;
  if (action === "editInteraction" && it) { out.forName = nameOf(c); if (it.held === false) out.status = "Not held"; [["date", "date"], ["meetingType", "type"], ["summary", "summary"], ["substantive", "substantive"], ["outcome", "outcome"]].forEach(([k, f]) => { if (out[k] == null) out[k] = it[f] == null ? "" : it[f]; }); out.substantive = !!out.substantive;  const k = reportTask(it); if (k) { if (out.nextStep == null) out.nextStep = k.text; if (out.nextDue == null) out.nextDue = k.due || ""; } }
  if (action === "editTask" && it) { out.forName = nameOf(c); if (out.text == null) out.text = it.text; if (out.due == null) out.due = it.due || ""; }
  if (action === "editPlan" && it) { out.forName = o.name; out.officer = it.officer || o.officer || OFFICER; ["fund", "campaign", "plannedDate", "amount", "askType", "participants"].forEach(k => { if (out[k] == null) out[k] = it[k] == null ? "" : it[k]; }); }
  if (action === "editContact" && c) EDIT_KEYS.forEach(k => { if (out[k] === undefined || out[k] === null) out[k] = c[k] == null ? (typeof c[k] === "boolean" ? false : "") : c[k]; });
  if (action === "contact") { if (out.permEmail == null) out.permEmail = true; if (out.permCalls == null) out.permCalls = true; if (out.permText == null) out.permText = false; } // guide defaults
  if (ACTIONS[action].fields.some(f => f.k === "campaign") && out.fund) { const ok = campaignsFor(out.fund); // the campaign must suit the entity; National-only entities fill it in
    if (out.campaign && !ok.includes(out.campaign)) { out.badCampaign = out.campaign; out.campaign = ""; } else delete out.badCampaign;
    if (!out.campaign && ok.length === 1 && !out.badCampaign) out.campaign = ok[0]; }
  return out;
}
const OPP_MARK = '<svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6h7M6.5 3 9.5 6l-3 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// the New contact form's Gift officer: the officer themself, greyed; a Chief Gift Officer would choose from a list (the proof of concept has no roles)
const ownerField = () => `<div class="fld"><div class="lbl">Gift officer${infoTip("owner", "Gift officer", OWNER_INFO)}<span class="opptag off">a Chief Gift Officer chooses</span></div>${infoNote("owner", OWNER_INFO)}<input type="text" id="f_owner" value="${esc(OFFICER)}" readonly disabled></div>`;
// Create opportunity: the contact, who becomes its Investor automatically
const investorField = (c) => `<div class="fld"><div class="lbl">Contact<span class="opptag">Investor</span></div><input type="text" id="f_investor" value="${esc(nameOf(c))}" readonly disabled></div>`;
/* the schedule preview on Record pledge (guide item 6.7): one row per installment, redrawn as the total, frequency, count or first due date change */
function scheduleHTML(d) {
  const rows = scheduleOf(d);
  return `<div class="sched"><div class="lbl">Schedule preview</div>${rows.length ? `<div class="schedwrap">${instRows(rows.map(r => Object.assign({ status: d.firstPaid && r.n === 1 ? "Paid" : "Scheduled" }, r)))}</div>` : `<div class="fhint">Fill in the total to see the installments.</div>`}</div>`;
}
const notHeld = (d) => !!(d && d.status && d.status !== "Held"); /* a meeting or call that was not held has no interaction report */
const isReq = (f, d) => (f.req || (f.reqWhen && f.reqWhen(d))) && shownWhen(f, d) && !(f.typedOpt && V && V.typed) && !(f.report && notHeld(d));
/* the stars follow the draft in place, with no repaint: the repaint's refocus reopened the Outcome picker on an iPhone (Carverhill, Dec 13) */
const REQ_STAR = '<span class="req">*</span>';
function restar(d) {
  ACTIONS[V.action].fields.forEach(f => {
    const el = f.reqWhen && document.getElementById("f_" + f.k), fld = el && el.closest(".fld"), lbl = fld && fld.querySelector(".lbl"); if (!lbl) return;
    const on = isReq(f, d), star = lbl.querySelector(".req");
    fld.classList.toggle("rq", on); if (!on) fld.classList.remove("miss");
    if (on && !star) lbl.firstChild.after(document.createRange().createContextualFragment(REQ_STAR)); /* after the label's words, where the form draws it */
    else if (!on && star) star.remove();
  });
}
const byDraft = (x, d) => typeof x === "function" ? x(d) : x; /* a field property given as a value or worked out from the draft */
/* ⓘ beside a tick box: hover shows the note on a computer, a tap opens it under the box (formClick "info") */
/* ⓘ beside a field's label (Carverhill, Dec 12: Capacity rating and Gift officer too): the button, then its note, which opens under the label */
const infoTip = (k, label, info) => `<button type="button" class="finfo" data-act="info" data-for="${k}" title="${esc(info)}" aria-label="About ${esc(label)}" aria-expanded="false">ⓘ</button>`;
const infoNote = (k, info) => `<div class="left finote" id="info_${k}" hidden><button type="button" class="finx" data-act="info" data-for="${k}" aria-label="Close this note">×</button>${esc(info)}</div>`; /* its own × (Kip, Dec 16) */
const infoBtn = (f) => infoTip(f.k, f.label, f.info) + infoNote(f.k, f.info);
/* Participants in the ask (Carverhill, Dec 12): chips, and a search box that lists staff and contacts to tap; up to PEOPLE_MAX names.
   No names until PEOPLE_MIN_Q letters are typed, then at most PEOPLE_SHOWN, staff first (thousands of contacts; the real build asks SpiceCRM's search) */
const PEOPLE_MAX = 4, PEOPLE_MIN_Q = 2, PEOPLE_SHOWN = 8, STAFF = () => [OFFICER, "Luis Ortega"]; /* the officers the proof of concept knows; no staff directory yet */
const namesOf = (v) => Array.isArray(v) ? v.slice() : String(v || "").split(/,\s*/).filter(Boolean);
const chipsHTML = (k, list) => list.map((x, i) => `<span class="scchip" data-v="${esc(x)}">${esc(x)}<button type="button" data-act="chipx" data-for="${k}" data-i="${i}" aria-label="Remove ${esc(x)}">×</button></span>`).join("");
const chipNames = (el) => [...el.closest(".chips").querySelectorAll(".scchip")].map(x => x.dataset.v);
function peopleMatches(k, q) {
  const staff = STAFF(), skip = new Set(namesOf(V.data[k]).concat(V.target.contact ? [nameOf(V.target.contact)] : []));
  const all = staff.map(n => ({ n, kind: "Staff" })).concat(S.contacts.map(c => ({ n: nameOf(c), kind: "Contact" })).filter(x => !staff.includes(x.n)));
  q = q.trim().toLowerCase(); /* a match is a name with a word starting with what was typed */
  return q.length < PEOPLE_MIN_Q ? [] : all.filter(x => !skip.has(x.n) && x.n.toLowerCase().split(/\s+/).some(w => w.startsWith(q))).slice(0, PEOPLE_SHOWN);
}
const peopleList = (k, q) => { const m = peopleMatches(k, q); return m.length ? m.map(x => `<button type="button" class="ppopt" role="option" data-act="ppadd" data-for="${k}" data-v="${esc(x.n)}">${esc(x.n)}<small>${x.kind}</small></button>`).join("") : `<div class="ppnone">${q.trim().length < PEOPLE_MIN_Q ? `Type ${PEOPLE_MIN_Q} letters of a name` : "No staff member or contact matches"}</div>`; };
function peopleHTML(f, v) {
  const list = namesOf(v), full = list.length >= PEOPLE_MAX, id = "f_" + f.k;
  return `<div class="chips people">${chipsHTML(f.k, list)}<input type="text" id="${id}" class="ppq" enterkeyhint="done" autocomplete="off" placeholder="${full ? `Up to ${PEOPLE_MAX} people` : esc(f.place || "")}"${full ? " disabled" : ""} role="combobox" aria-expanded="false" aria-controls="pp_${f.k}"></div><div class="ppick" id="pp_${f.k}" role="listbox" aria-label="${esc(f.label)}" hidden></div>`;
}
/* show, refresh or hide the list under a participants search box */
function peopleOpen(el, show) {
  const k = el.id.slice(2), box = document.getElementById("pp_" + k); if (!box) return;
  if (show) box.innerHTML = peopleList(k, el.value);
  box.hidden = !show; el.setAttribute("aria-expanded", show ? "true" : "false");
}
const focusPeople = (k) => { const el = document.getElementById("f_" + k); if (el && document.getElementById("pp_" + k)) { el.focus(); peopleOpen(el, true); } };
const isPeopleQ = (el) => !!el && el.classList && el.classList.contains("ppq");
document.addEventListener("focusin", (e) => { if (isPeopleQ(e.target)) peopleOpen(e.target, true); });
document.addEventListener("input", (e) => { if (isPeopleQ(e.target)) peopleOpen(e.target, true); });
document.addEventListener("focusout", (e) => { const el = e.target; if (isPeopleQ(el)) setTimeout(() => { if (el.isConnected && document.activeElement !== el && !(document.activeElement && document.activeElement.closest(".ppick"))) peopleOpen(el, false); }, 250); }); /* late, so a tap on a name in the list lands first (a phone may blur the box on touch) */
["pointerdown", "mousedown"].forEach(t => document.addEventListener(t, (e) => { if (e.target.closest && e.target.closest(".ppopt")) e.preventDefault(); })); /* the search box keeps focus where the browser allows it */
document.addEventListener("keydown", (e) => { if (!isPeopleQ(e.target)) return;
  const first = document.querySelector(`#pp_${e.target.id.slice(2)} .ppopt`);
  if (e.key === "Escape") { peopleOpen(e.target, false); e.stopPropagation(); }
  else if (e.key === "Enter") { e.preventDefault(); if (first) first.click(); } /* Enter adds the first match */
  else if (e.key === "ArrowDown" && first) { e.preventDefault(); first.focus(); } }, true);
/* red on a required field only once it matters (Carverhill, Dec 12): after a Save tap, or once the officer leaves it empty; the star shows before that */
const missShown = (k) => !!V && (V.tried || (!!V.left && V.left.has(k)));
function markMiss(el, on) { const fld = el && el.closest(".fld.rq"); if (!fld) return; fld.classList.toggle("miss", on); const k = el.id.slice(2); V.left = V.left || new Set(); if (on) V.left.add(k); else V.left.delete(k); }
const reqBox = (el) => !!V && !!el && /^f_/.test(el.id || "") && el.type !== "checkbox" && !!el.closest(".fld.rq");
document.addEventListener("focusout", (e) => { if (reqBox(e.target) && !e.target.value.trim()) markMiss(e.target, true); });
["input", "change"].forEach(t => document.addEventListener(t, (e) => { if (reqBox(e.target) && e.target.value.trim()) markMiss(e.target, false); if (e.target.id && e.target.id.startsWith("f_")) paintSave(); }));
function fieldHTML(f, d, fromVoice) {
  const v = d[f.k] || (f.dflt ? f.dflt(d) : d[f.k]);
  const voiced = fromVoice.has(f.k) && !f.fixed;
  const req = isReq(f, d), missing = req && fieldBlank(f, v) && missShown(f.k);
  const same = V && V.action === "editContact" && V.target.contact && (V.target.contact[f.k] || "") === (v || ""); // unchanged on an edit: nothing to check
  /* Check this: only on what voice filled in (Carverhill, Dec 11): a spoken email, or a date Ara worked out from words like "next Tuesday" */
  const check = !voiced || !v || same ? "" : f.check || (f.type === "date" && V.worked && V.worked[f.k] === v ? `Worked out from what you said. Check it's ${dateSaid(v)}.` : "");
  const cls = ["fld", voiced ? "v" : "", missing ? "miss" : "", check ? "chk" : "", req ? "rq" : ""].join(" ");
  const tag = voiced ? `<span class="via">${mic(12)} <span class="vt">from voice</span></span>` : (f.fixed && !ACTIONS[V.action].plain ? `<span class="via" style="color:var(--muted)">filled in</span>` : "");
  const oppTag = f.opp ? `<span class="opptag" title="Optional now, needed before you can create an opportunity">${OPP_MARK} For opportunity</span>` : "";
  const pill = f.tag ? f.tag(d) : "", off = f.off ? f.off(d) : "";
  const lab = `<div class="lbl">${esc(byDraft(f.shown, d) || f.label)}${req ? REQ_STAR : ""}${f.info ? infoTip(f.k, f.label, f.info) : ""}${oppTag}${pill ? ` <span class="alert ok">${esc(pill)}</span>` : ""}${tag}</div>${f.info ? infoNote(f.k, f.info) : ""}`;
  const id = "f_" + f.k;
  let input;
  const lock = V && V.action === "editContact" && V.target.contact && lockedOff(V.target.contact, f.k);
  if (f.type === "bool") return `<div class="${cls}${f.info ? " info" : ""}"><label class="tg" for="${id}"><input type="checkbox" id="${id}" ${v ? "checked" : ""}${lock || f.fixed ? " disabled" : ""}> ${esc(f.shown || f.label)}${lock ? `<span class="opptag off">Only the Chief Gift Officer can turn this off</span>` : ""}${voiced ? ` <span class="via" style="margin-left:auto">${mic(12)} from voice</span>` : ""}</label>${f.info ? infoBtn(f) : ""}</div>`;
  const opts = typeof f.opts === "function" ? f.opts(d) : f.opts;
  if (f.type === "select") input = `<select id="${id}">${(opts.includes(v) || !v ? opts : [v, ...opts]).map(o => `<option value="${esc(o)}" ${o === (v || "") ? "selected" : ""}>${esc(o === "" ? (f.fmt ? f.fmt("") : "Not set") : (f.fmt ? f.fmt(o) : o))}</option>`).join("")}</select>`;
  else if (f.type === "area") input = `<textarea id="${id}">${esc(v)}</textarea>`;
  else if (f.k === "nextStep") input = `<textarea id="${id}" class="short" rows="3"${off ? ` disabled placeholder="${esc(off)}"` : ""}>${esc(v)}</textarea>`; // room for a full sentence
  else if (f.type === "time") input = `<input type="time" id="${id}" value="${esc(v || "")}">`;
  else if (f.type === "date") input = `<div class="dwrap"><input type="date" id="${id}" value="${esc(v || "")}"${off ? " disabled" : ""}><span class="dpick" aria-hidden="true">${ICON(CAL_ICON, 18)}</span></div>`; /* a calendar icon in the field (Carverhill, Dec 12); it takes no taps: the tap lands on the date box, which opens the phone's picker (a button calling showPicker did nothing on his iPhone) */
  else if (f.type === "money") input = `<input type="text" inputmode="decimal" id="${id}" value="${off || (v == null || v === "" ? "" : esc(f.num ? v : money(v)))}"${off ? " disabled" : ""}>`;
  else if (f.type === "people") input = peopleHTML(f, v);
  else if (f.type === "chips") input = `<div class="chips">${chipsHTML(f.k, v || [])}<input type="text" id="${id}" placeholder="${esc(f.place || "")}"><button type="button" class="idea" data-act="chipadd">+ add</button></div>`;
  else input = `<input type="text" id="${id}" value="${esc(v)}"${f.place ? ` placeholder="${esc(f.place)}"` : ""} ${f.fixed ? "readonly" : ""}>`;
  const hint = f.hint && V && V.target ? f.hint(V.target) : "";
  return `<div class="${cls}">${lab}${input}${hint ? `<div class="fhint">Hint: ${esc(hint)}</div>` : ""}${check ? `<div class="cn">! Check this. ${esc(check)}</div>` : ""}</div>`;
}
function draftHTML() {
  const A = ACTIONS[V.action], d = V.data, fv = V.fromVoice;
  const paired = new Set((A.pairs || []).flat());
  // every field shows, in form order (no "More details" fold)
  let body = "", box = "";
  for (const f of A.fields) {
    if (!shownWhen(f, d)) continue; // shown only while its switch is on (texting permission source), or its condition holds (the counter)
    if (f.report && notHeld(d)) continue; /* the interaction report: only for a held meeting or call */
    let unit = [f];
    if (paired.has(f.k)) { const pair = A.pairs.find(p => p[0] === f.k); if (!pair) continue; unit = pair.map(k => A.fields.find(x => x.k === k)).filter(x => shownWhen(x, d)); }
    const fb = byDraft(f.box, d) || "", head = byDraft(f.head, d);
    if (fb !== box) { body += (box ? "</div>" : "") + (fb ? `<div class="fbox ${fb}">` : ""); box = fb; } /* a run of fields in one coloured box (the counter) */
    if (head) body += `<div class="rephead">${head}</div>`; /* a section heading before the field or its row */
    if (V.action === "opportunity" && f.k === "officer") { body += ownerField(); continue; } /* greyed: a Chief Gift Officer chooses (Carverhill, Dec 11) */
    body += unit.length > 1 ? `<div class="two n${unit.length}">${unit.map(x => fieldHTML(x, d, fv)).join("")}</div>` : fieldHTML(f, d, fv);
    unit.forEach(x => { if (x.ideas) body += `<div class="ideas"><span>${x.ideasLabel || "Suggestions"}</span>${(typeof x.ideas === "function" ? x.ideas() : x.ideas).map(i => `<button type="button" class="idea" data-act="idea" data-for="${x.k}">${esc(i)}</button>`).join("")}</div>`; });
    if (V.action === "plan" && f.k === "participants") body += `<div class="famline"><span>Family members expected at the ask</span><span class="ctick">✓ ${esc(nameOf(V.target.contact))}</span></div>
      <div class="fld"><div class="lbl">Attachments</div><div class="attach off">Attachments come with the CRM build</div></div>`; /* no households or files in the proof of concept: a greyed line, not a button (Carverhill, Dec 12) */
    if (V.action === "pledge" && f.k === "frequency") body += scheduleHTML(d); /* the schedule preview, under the fields that make it */
    if (V.action === "contact" && f.k === "dnc") body += ownerField(); /* the owning gift officer, last (Carverhill, Dec 12; was after Mobile) */
    if (V.action === "opportunity" && f.k === "name") body = investorField(V.target.contact) + body; /* the contact, marked Investor, above the name (Carverhill, Dec 11) */
  }
  if (box) body += "</div>";
  const left = byDraft(A.left, d), typed = !viaVoice(), band = A.check && V.target ? A.check(V.target) : ""; /* a typed form has no voice button: voice opens forms from the mic (Carverhill, Dec 11); a voice draft keeps Continue by voice */
  const sub = V.action === "contact" ? `Contact · added by ${OFFICER}` : V.action === "editContact" ? esc(nameOf(V.target.contact)) : V.action === "opportunity" ? `For ${esc(nameOf(V.target.contact))}` : V.action === "task" ? `For ${esc(nameOf(V.target.contact))}${V.target.opp ? " · open opportunity " + esc(V.target.opp.name) : ""}` : (V.target.contact ? esc(nameOf(V.target.contact)) + (V.target.opp ? " · " + esc(V.target.opp.name) : "") : esc(V.target.opp ? V.target.opp.name : ""));
  const dupe = V.action === "contact" ? `<div id="dupe">${dupeInner(d)}</div>` : "";
  return `<div class="grab"></div>
  <div class="sh"><div style="min-width:0">${typed && A.plain ? "" : typed ? `<div class="vh">${V.action === "editContact" ? "Change and save" : "Fill in and save"}</div>` : `<div class="vh">${mic(15)} Draft from voice · check and save</div>`}<h3>${esc(A.heading || A.title)}</h3><div class="s">${sub}</div></div><button class="x" data-act="close" aria-label="Close">×</button></div>
  <div class="sb">
    ${G.live || typed ? "" : `<button type="button" class="vfill vc" data-act="voicefill">${mic(16)} Continue by voice</button>`}
    ${A.plain ? "" : `<div class="left">${typed ? "Fields marked * are required." : "Drafted from your conversation. Say a correction out loud, or edit here."}${A.top ? " " + esc(A.top) : ""}</div>`}
    ${dupe}${band ? `<div class="note checkband"><b>Check before you save:</b> ${esc(band)}</div>` : ""}
    <form id="draftForm" novalidate>${body}</form>
    ${left ? `<div class="left" id="formLeft">${esc(left)}</div>` : ""}
    <div class="err" id="draftErr" hidden></div>
  </div>
  <div class="savebar"><button class="btn blue${blocked(formGaps(Object.assign({}, V.data))) ? " pale" : ""}" data-act="save">${V.saveAs || A.saveLabel}</button>${V.inline ? `<button type="button" class="btn out" data-act="close">Cancel</button>` : ""}<small>${G.hands && V.action !== "meeting" ? `Hands-free: ${esc(botName())} reads it back and saves when you say yes` : `Nothing is saved until you tap ${A.saveLabel}`}</small></div>`;
}
function readDraft() {
  const out = Object.assign({}, V.data);
  for (const f of ACTIONS[V.action].fields) {
    const el = document.getElementById("f_" + f.k); if (!el || f.fixed) continue;
    if (f.type === "bool") out[f.k] = el.checked;
    else if (f.type === "people") out[f.k] = chipNames(el).join(", "); /* stored as "Luis Ortega, Ken Ito", as voice gives it */
    else if (f.type === "chips") out[f.k] = [...el.parentNode.querySelectorAll(".scchip")].map(x => x.dataset.v).concat(el.value.trim() ? [el.value.trim()] : []); /* the chips on screen, and a name typed but not added */
    else if (f.type === "money") out[f.k] = toNum(el.value);
    else out[f.k] = el.value.trim();
    if (f.dflt && out[f.k] === f.dflt(out)) out[f.k] = ""; /* the default (the counter's entity = the ask's): kept blank so it follows a later change */
  }
  return out;
}
// fields that become required by a rule (a substantive meeting needs a next step; a declined ask or a defer needs a reason)
const COND_REQ = ["nextStep", "nextDue", "lostReason", "reason", "substantive", "outcome"]; // plus two that decide those rules
// a form opened by tapping: the officer types, or hands it to the assistant
function openForm(action, cid, item, pre) {
  let target = {};
  if (action !== "contact") { const c = contactById(cid); target = resolveTarget(action, c ? nameOf(c) : "", { id: item, contact: c }); } /* the record tapped, never a name lookup (Dec 12: two Maria Chens) */
  if (target.gate) { oppGate(target.gate); return; }
  if (target.error) { toast(plainErr(target.error)); return; }
  if (target.route) action = target.route;
  let backTo = null; // Oct 28 (Carverhill): a form opened from the Tasks list goes back there on cancel; a save stays on the record
  if (action === "response" && target.opp && !(S.screen === "opp" && S.sel.opp === target.opp.id)) { backTo = S.screen === "tasks" ? "tasks" : null; S.sel.opp = target.opp.id; S.screen = "opp"; save(); render(); } // the task's link lands on the opportunity, with the form over it
  V = { action, target, data: prefill(action, Object.assign({}, pre), target), fromVoice: new Set(), typed: true, backTo }; if (inlineForm(true)) S[tabKey()] = INLINE_TAB[action];
  document.querySelectorAll(".party").forEach(x => x.remove()); /* the celebration stops when the next form opens */
  formEvent("FORM_OPEN"); renderOverlay(); spookyCue("creak"); V.base = JSON.stringify(readDraft()); /* what the form opened with: closeForm asks before losing more */
  if (action === "response") focusField(document.getElementById("f_response")); // straight to the field the officer came for
  if (G.live && !ACTIONS[action].typedOnly) guide(`The officer opened the ${ACTIONS[action].title} form${target.contact ? " for " + nameOf(target.contact) : ""} by tapping. In a few words, say you see it and that they can tell you the details (you fill it in with ${toolFor(action)}).`);
}
const toolFor = (action) => (TOOLS.find(t => t.action === (action === "payment" ? "gift" : action)) || {}).name || "the draft tool";
// rule messages are written for the assistant ("Offer to..."); on screen keep only the facts
const plainErr = (m) => m.split(/(?<=\.)\s+/).filter(x => !/^(Offer|Ask|Explain)\b/.test(x)).join(" ") || m;
function voiceFill() {
  V.data = readDraft();
  const A = ACTIONS[V.action], c = V.target.contact;
  startCall(`The officer opened the ${A.title} form${c ? " for " + nameOf(c) : ""} on screen and tapped Continue by voice. ${draftSummary()} Help them finish it: ask only for what is still needed, one short question at a time, and call ${toolFor(V.action)}${c ? ` with contact_name "${nameOf(c)}"` : ""} as you go. Don't ask about anything already filled in.`);
}
// Home options typed instead of spoken: pick who it's for, then the form opens
const FORM_FOR = { "Add a contact": "contact", "Let's add a contact": "contact", "Log a meeting": "interaction", "Plan an ask": "plan", "Record an ask": "ask", "Record the ask": "ask", "Record the response": "response", "Record a pledge": "pledge", "Record a gift": "gift", "Record a payment": "gift", "Add a task": "task", "Schedule a meeting": "meeting" };
function pickFor(action) {
  if (action === "contact") { openForm("contact"); return; }
  const ok = S.contacts.map(c => ({ c, t: resolveTarget(action, nameOf(c)) })).filter(x => !x.t.error || (action === "opportunity" && !openOpp(x.c.id))); // not ready yet: tapping shows what's missing
  const h = document.getElementById("modal"), A = ACTIONS[action], oppFirst = ["plan", "ask", "response", "pledge", "gift", "payment"].includes(action);
  // A to Z by last name, then first name (the small label still says why each opportunity is listed)
  ok.sort((a, b) => (a.c.last || "").localeCompare(b.c.last || "") || (a.c.first || "").localeCompare(b.c.first || ""));
  const why = (o) => { if (action === "gift") return o.stage === "Commitment" ? (o.pledge && o.pledge.outright ? "Commitment · agreed outright gift" : "Commitment · applied to the pledge") : "Ask Made · implied commitment";
    if (action !== "ask") return o.stage; const a = latestAsk(o);
    return o.stage === "Ask Planning" ? `Ask Planning · planned for ${a ? fmtDate(a.plannedDate) : "a set date"}` : o.stage === "Ask Made" ? (a && a.status === "Made" ? "Ask Made · record the answer" : "Ask Made · record another ask") : o.stage === "Cultivation" ? "Cultivation · unplanned ask" : o.stage; };
  // Record the ask: planned asks in their own section first, then everything else, each A to Z
  const planned = ok.filter(x => x.t.opp && x.t.opp.stage === "Ask Planning");
  const groups = action === "ask" && planned.length && planned.length < ok.length ? [["Planned asks (Ask Planning)", planned], ["Other opportunities", ok.filter(x => !planned.includes(x))]] : [["", ok]];
  h.innerHTML = `<div class="scrim center" data-helpx="1"><div class="wmodal hmodal" role="dialog" aria-modal="true" aria-labelledby="pkTitle">
    ${HELP_X}
    <h2 id="pkTitle">${esc(action === "ask" ? "Record the ask" : A.title)}: ${oppFirst ? "which opportunity?" : "who is it for?"}</h2>
    ${ok.length ? groups.map(([head, xs]) => `${head ? `<div class="qa-h">${head}</div>` : ""}<div class="pick">${xs.map(x => `<button type="button" class="btn quiet" data-pick="${x.c.id}">${esc(oppFirst && x.t.opp ? x.t.opp.name : `${x.c.last}, ${x.c.first}`)}${oppFirst && x.t.opp ? `<small>${esc(why(x.t.opp))}</small>` : x.t.gate ? "<small>Not ready yet</small>" : ""}</button>`).join("")}</div>`).join("")
      : `<p class="wl-hint">None of your ${oppFirst ? "opportunities is at the right stage" : "contacts can take this"} yet.</p>`}
    <button type="button" class="btn quiet" data-helpx="1">Cancel</button></div></div>`;
  h.querySelectorAll("[data-pick]").forEach(b => b.onclick = () => { h.innerHTML = ""; openForm(action, b.dataset.pick); });
  // a search box at the top narrows the list; every word typed must match ("ken ito" finds "Ito, Ken")
  const list = h.querySelector(".pick");
  if (list) { const q = document.createElement("input"); q.type = "search"; q.className = "pick-q"; q.placeholder = "Search by name"; q.setAttribute("aria-label", "Search by name");
    q.oninput = () => { const ws = q.value.trim().toLowerCase().split(/[\s,]+/).filter(Boolean); h.querySelectorAll("[data-pick]").forEach(b => { const t = b.textContent.toLowerCase(); b.hidden = ws.some(w => !t.includes(w)); });
      h.querySelectorAll(".pick").forEach(g => { const hd = g.previousElementSibling; if (hd && hd.classList.contains("qa-h")) hd.hidden = g.hidden = ![...g.querySelectorAll("[data-pick]")].some(b => !b.hidden); }); };
    (list.previousElementSibling && list.previousElementSibling.classList.contains("qa-h") ? list.previousElementSibling : list).before(q); }
}
// the + button on every screen: one place to log, add or record anything
const QUICK = [["People and meetings", [["interaction", "Log a meeting or call"], ["meeting", "Schedule a meeting"], ["task", "Add a task"], ["contact", "Add a contact"]]],
  ["Opportunities", [["opportunity", "Create an opportunity"], ["plan", "Plan an ask"], ["ask", "Record the ask"], ["pledge", "Record a pledge"], ["gift", "Record a gift"]]]];
function quickAdd(anyone) {
  const c = anyone ? null : focusContact(), h = document.getElementById("modal");
  h.innerHTML = `<div class="scrim center" data-helpx="1"><div class="wmodal hmodal" role="dialog" aria-modal="true" aria-labelledby="qaTitle">
    ${HELP_X}
    <h2 id="qaTitle">What would you like to do?</h2>
    ${c ? `<p class="qa-for">For ${esc(nameOf(c))} · <button type="button" data-qaany="1">Someone else</button></p>` : ""}
    ${QUICK.map(([head, items]) => `<div class="qa-h">${head}</div><div class="pick">${items.map(([a, label]) => `<button type="button" class="btn quiet" data-qa="${a}">${label}</button>`).join("")}</div>`).join("")}
    <div class="qa-h">Something wrong?</div><button type="button" class="btn quiet qa-bug" data-qabug="1">${ICON(BUG_ICON, 18)} Bug report</button>
    <button type="button" class="btn quiet" data-helpx="1" style="margin-top:10px">Cancel</button></div></div>`;
  const any = h.querySelector("[data-qaany]"); if (any) any.onclick = () => quickAdd(true);
  h.querySelector("[data-qabug]").onclick = bugForm; /* bugs.js */
  h.querySelectorAll("[data-qa]").forEach(b => b.onclick = () => { const a = b.dataset.qa; h.innerHTML = ""; if (a === "contact") openForm("contact"); else if (c) openForm(a, c.id); else pickFor(a); });
}
/* a repaint removes a focused field, and Chrome then fires that field's change event, whose handler would repaint again mid-repaint (the
   "Failed to set innerHTML" error on Record pledge, keyboard trial Dec 12): changes fired while painting are ignored, the draft was read already */
let painting = false, paintAgain = false;
function renderOverlay() {
  if (painting) { paintAgain = true; return; } painting = true; /* once the paint is done, paint again with what that change did */
  try { do { paintAgain = false; paintOverlay(); } while (paintAgain); } finally { painting = false; }
  paintSave(); /* again from the fields on screen, which hold the form's defaults */
}
function paintOverlay() {
  if (!V && G.hfForm) { G.hfForm = false; setTimeout(() => { if (!V && hfUnchecked().length) hfCheckModal(); }, 0); } // a fix opened from the hands-free check returns to it
  const host = document.getElementById("overlay"), was = !!(V && V.inline) || !!document.querySelector("#app .inlineform");
  if (V) V.inline = inlineForm();
  if (V && V.inline) { host.innerHTML = ""; const sec = document.querySelector("#app .inlineform"); if (sec) sec.innerHTML = draftHTML(); else render(); return; } /* only the form repaints: what Ara or a new form put in V.data stays */
  if (was) render(); /* the inline form closed: take it off the record */
  host.innerHTML = V ? `<div class="scrim" data-act="scrim"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(ACTIONS[V.action].title)}">${draftHTML()}</div></div>` : "";
}
/* a typed Meeting or call form on a computer opens inside the record's Activities tab, not over it (Carverhill, Dec 11: the previous design) */
const INLINE_TAB = { interaction: "activities", ask: "activities", plan: "fundraising", pledge: "fundraising" }; /* the forms that open inside a record on a computer, and on which tab */
const tabKey = () => S.screen === "opp" ? "oTab" : "cTab";
const inlineForm = (anyTab) => V.typed && !!INLINE_TAB[V.action] && wide() && (anyTab || curTab() === INLINE_TAB[V.action])
  && (S.screen === "opp" ? !!V.target.opp && S.sel.opp === V.target.opp.id : S.screen === "contact" && INLINE_TAB[V.action] === "activities" && !!V.target.contact && S.sel.contact === V.target.contact.id);
/* × or Esc: a typed form with something filled in asks once, and a second × or Esc closes it unsaved (Kip, Dec 16: typing was lost without a word) */
function closeForm() {
  if (V.base !== undefined && !V.closeOk && JSON.stringify(readDraft()) !== V.base) { formErr("Close without saving? What you've filled in will be lost. Close again to leave it, or Save to keep it.", "draftErr"); V.closeOk = true; return; }
  cancelForm();
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && V && !document.querySelector("#modal .scrim")) { e.preventDefault(); closeForm(); } });
function formClick(e) {
  const a = e.target.closest("[data-act]"); if (!a || !V) return;
  if (a.dataset.act === "close") closeForm();
  else if (a.dataset.act === "voicefill") voiceFill();
  else if (a.dataset.act === "save") afterNet(a, () => V && saveDraft());
  else if (a.dataset.act === "idea") { const el = document.getElementById("f_" + a.dataset.for); if (el) { el.value = a.textContent; el.dispatchEvent(new Event("input", { bubbles: true })); el.focus(); } } /* as typing: clears the red the tap's blur put on the empty box (Carverhill, Dec 13) */
  else if (a.dataset.act === "chipadd") repaintForm(readDraft());
  else if (a.dataset.act === "chipx") { const d = readDraft(), k = a.dataset.for, list = namesOf(d[k]); list.splice(+a.dataset.i, 1); d[k] = Array.isArray(d[k]) ? list : list.join(", "); repaintForm(d); focusPeople(k); }
  else if (a.dataset.act === "ppadd") { const d = readDraft(), k = a.dataset.for, list = namesOf(d[k]); if (!list.includes(a.dataset.v) && list.length < PEOPLE_MAX) list.push(a.dataset.v); d[k] = list.join(", "); repaintForm(d); focusPeople(k); }
  else if (a.dataset.act === "dupeopen") { V = null; formEvent("FORM_CLOSED"); renderOverlay(); S.sel.contact = a.dataset.id; go("contact"); } /* the possible duplicate, instead of a new contact */
  else if (a.dataset.act === "info") { e.preventDefault(); const k = a.dataset.for, n = document.getElementById("info_" + k), b = document.querySelector(`.finfo[data-for="${k}"]`); n.hidden = !n.hidden; if (b) b.setAttribute("aria-expanded", String(!n.hidden)); }
}
/* Status decides the rest: Held shows the interaction report, Planned hands over to Schedule a meeting (Google Calendar) */
function statusChanged() {
  const d = readDraft();
  if (d.status === "Planned") { const c = V.target.contact; V = null; formEvent("FORM_CLOSED"); renderOverlay(); openForm("meeting", c.id, null, { title: d.subject || undefined, date: d.date >= todayISO() ? d.date : undefined, meetingType: MEETING_FORM_TYPES.includes(d.meetingType) ? d.meetingType : undefined }); return; }
  V.data = d; renderOverlay();
}
/* "This meeting included the ask" (guide item 6.5, previous design): offered on a typed held meeting while the opportunity is in Cultivation or Ask Planning;
   ticking it turns the Meeting or call form into the ask form, unticking turns it back, keeping what both share */
const askable = () => !!(V && V.typed && V.target.opp && ["Cultivation", "Ask Planning"].includes(V.target.opp.stage));
const counterOutright = () => { const a = latestAsk(V.target.opp); return !a || !["Planned", "Made"].includes(a.status) || (a.askType || "Outright") === "Outright"; }; /* askOutcome: a yes to an outright ask is the commitment; an unplanned ask is recorded as outright */
const ASK_SHARED = ["subject", "date", "meetingType", "nextStep", "nextDue", "summary"];
function askSwitch(on) {
  const d = readDraft(), keep = {}; ASK_SHARED.forEach(k => { if (d[k] != null) keep[k] = d[k]; });
  const action = on ? "ask" : "interaction";
  if (V.std && keep.nextStep === V.std.text) { delete keep.nextStep; delete keep.nextDue; } /* the ask's standard follow-up is no meeting's next step */
  if (!on) Object.assign(keep, { status: "Held", substantive: true });
  V = Object.assign({}, V, { action, data: prefill(action, keep, V.target), fromVoice: new Set(), std: null }); smSend("Q_CLOSE"); /* another form: its open question ends */ renderOverlay();
}
["overlay", "app"].forEach(id => document.getElementById(id).addEventListener("click", formClick));
// while Ara saves hands-free, what's wrong with the form goes back in her tool reply instead of as a notice
// a substantive interaction needs a next step (guide rule), also when an edit turns substantive on (seen Oct 24: an edit skipped it)
/* the outcome is asked by voice once the substantive question is answered, before the next step, which it decides (Carverhill, Dec 12) */
const outcomeDue = (action, d) => action === "interaction" && !!V && V.fromVoice.has("substantive") && !notHeld(d) && fieldBlank(null, d.outcome);
function needsNextStep(action, d, t) {
  if (!d.substantive || NO_NEXT_STEP.includes(d.outcome)) return false;
  return action === "interaction" || (action === "editInteraction" && !(t && t.item && t.item.substantive));
}
/* a save the checks stopped: text is Ara's instruction, say the one sentence the officer hears (plan v1.1 item 2: Ara read "The officer tapped Save
   contact but the mobile number isn't 10 digits; ask for it again..." aloud, Dec 16) */
function hfNotice(text, say, again) { if (V && ACTIONS[V.action].typedOnly) return; /* no voice tool fills these */ if (G.hfTry) Object.assign(G.hfTry, { msg: text, say, again }); else guide(`${text} Say exactly: "${say}"`); } /* again: a one-time check (a possible duplicate, a far-off date) that a second save of the same draft passes */
const DEFER_NEEDS_REASON = "Add a reason before saving. Deferring needs a reason, which the Chief Gift Officer can see.";
const AMOUNT_ONLY = /^\$?\s*\d[\d.,]*\s*(k|m|thousand|million)?$/i; /* a reason that is only a number (Bug 9, Dec 16: the counter amount typed as the reason) */
/* what still stops a save: empty required fields, a missing next step, or a rule the form breaks (also Save's pale look, Carverhill Dec 13).
   A meeting not held has its hidden report emptied first, as that is not saved; switching back to Held before saving keeps it */
function formGaps(d, A = ACTIONS[V.action]) {
  if (notHeld(d)) A.fields.forEach(f => { if (f.report) d[f.k] = f.type === "bool" ? false : ""; });
  const miss = A.fields.filter(f => isReq(f, d) && fieldBlank(f, d[f.k]) && !["nextStep", "nextDue"].includes(f.k)); /* their star follows the substantive rule; the check below says why they are needed */
  const need = !miss.length && wantsNextStep(V.action, d, V.target)
    ? [!String(d.nextStep || "").trim() && "Next step", !d.nextDue && "Next step due"].filter(Boolean) : [];
  const ruleMsg = miss.length || need.length ? "" : fieldRule(d, A) || (["ask", "response"].includes(V.action) && d.response === "Countered" && !d.agreedAmount ? ["agreedAmount", "Add the counter amount before saving.", "the ask was countered but there is no amount; ask for it", "It's marked Countered, but there's no counter amount. What amount did the investor offer?"]
    : V.action === "ask" && d.response === "Declined" && !String(d.lostReason || "").trim() ? ["lostReason", "Add the reason before saving. A declined ask closes the opportunity as Closed Lost, with a reason.", "the ask was declined but there is no reason. Explain that a declined ask closes the opportunity as Closed Lost and needs a reason, ask why", "A declined ask closes the opportunity, so it needs a reason. Why did the investor decline?"]
    : V.action === "cultivate" && d.decision !== "Defer" && cultMissing(V.target.contact).length ? ["decision", `Can't move to Cultivation yet: it still needs ${cultMissing(V.target.contact).join(" and ")}.`, `the move to Cultivation still needs ${cultMissing(V.target.contact).join(" and ")}. Say so in one sentence and offer to log the interaction or set the rating`, `It can't move to Cultivation yet: it still needs ${cultMissing(V.target.contact).join(" and ")}. What would you like to do?`]
    : V.action === "cultivate" && d.decision === "Defer" && !String(d.reason || "").trim() ? ["reason", DEFER_NEEDS_REASON, "they chose Defer without a reason. Explain that a defer needs a reason the Chief Gift Officer can see, ask for it", "A defer needs a reason the Chief Gift Officer can see. What's the reason?"] : "");
  return { miss, need, ruleMsg };
}
/* the shape of what was typed or heard (Kip, Dec 16): email and mobile formats, name length, amounts (no minus sign, at most 2 decimals,
   at most $100 million) and whole installments. [field, what the screen says, what Ara is told] */
const NAME_MAX = 50, AMOUNT_MAX = 1e8, INSTALL_MAX = 120;
const rawOf = (f, d) => { const el = document.getElementById("f_" + f.k); return String(el ? el.value : d[f.k] ?? "").trim(); };
const SPOKEN_LABEL = { "Received on": "gift date", "Date heard": "date you heard back" }; /* a label that isn't a noun when spoken ("The received on is after today", Kip round 2 T4) */
function fieldRule(d, A) {
  const today = todayISO();
  for (const f of A.fields) {
    const raw = !f.fixed && shownWhen(f, d) ? rawOf(f, d) : "", l = (SPOKEN_LABEL[f.label] || f.label).toLowerCase(); if (!raw) continue;
    if (f.k === "lostReason" && AMOUNT_ONLY.test(raw)) return [f.k, "The reason looks like an amount. If the investor offered a different amount, choose Countered as the response and put the amount in Counter amount.", "the reason given for the decline is only an amount. Ask whether the investor declined or offered a different amount (a counter)", "The reason is only an amount. Did the investor decline, or offer a different amount?"];
    if ((f.k === "first" || f.k === "last") && raw.length > NAME_MAX) return [f.k, `Keep the ${l} to ${NAME_MAX} characters or fewer.`, `the ${l} is too long; ask for it again`];
    if (f.k === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw)) return [f.k, "Check the email address: it needs a name, an @ and a domain, such as maria@example.org.", "the email address isn't complete (it needs an @ and a domain); ask for it again"];
    if (raw > today && (typeof f.past === "function" ? f.past(d) : f.past)) return [f.k, `${f.label} is after today. A report is for something that has already happened: check the date.`, `the ${l} is after today, and this records something that has already happened; ask for the date again`];
    const digits = raw.replace(/\D/g, "");
    if (f.k === "mobile" && (!/^[\d\s()+.-]+$/.test(raw) || !(digits.length === 10 || (digits.length === 11 && digits[0] === "1")))) return [f.k, "Check the mobile number: 10 digits, such as (555) 010-0141.", "the mobile number isn't 10 digits; ask for it again"];
    if (f.type !== "money") continue;
    const n = toNum(raw);
    if (f.num) { if (raw.includes("-") || !Number.isInteger(n) || n < 1 || n > INSTALL_MAX) return [f.k, `${f.label} must be a whole number from 1 to ${INSTALL_MAX}.`, `the ${l} must be a whole number from 1 to ${INSTALL_MAX}; ask again`]; continue; } /* toNum drops the minus sign: "-2" read as 2 (Kip's keyboard run, Dec 17) */
    if (raw.includes("-")) return [f.k, `${f.label} can't be a negative amount.`, `the ${l} came through as a negative amount; ask for it again`];
    if (/\.\d{3}/.test(raw)) return [f.k, `${f.label}: use dollars and cents, with at most 2 numbers after the point.`, `the ${l} has more than 2 numbers after the point; ask for it again`];
    if (n > AMOUNT_MAX) return [f.k, `${f.label} is over ${money(AMOUNT_MAX)}. Check the amount.`, `the ${l} is over ${money(AMOUNT_MAX)}; check it with them`];
  }
  return "";
}
// the officer's sentence for a broken rule: the rule's own reason, then the question (a rule may carry its own whole sentence, 4th)
const ruleWhy = (rule) => rule[2].split(/; |\. /)[0];
function ruleSay(rule, A) {
  if (rule[3]) return rule[3];
  const f = A.fields.find(x => x.k === rule[0]), why = ruleWhy(rule), what = (why.match(/^(the [a-z ]+?) (is|isn't|has|came)\b/) || [])[1] || `the ${(f ? f.label : rule[0]).toLowerCase()}`;
  return `${why[0].toUpperCase()}${why.slice(1)}. What should ${what} be?`; }
/* a date more than a year back or 5 years ahead is asked about once, and a second Save keeps it (Kip, Dec 16: 2020, 2099 and the year 2 all saved) */
const oddDate = (d, A) => { const t = todayISO(); return A.fields.find(f => f.type === "date" && !f.fixed && shownWhen(f, d) && d[f.k] && (d[f.k] < addDays(t, -365) || d[f.k] > addDays(t, 5 * 365))); };
/* Undo puts the data back as it was, and History says so (Kip, Dec 16: a decline then Undo left no trace) */
function undoSave(snap, what, ids) { S = JSON.parse(snap); G.whatNext = null; log(`Undone: ${what}`, ids); save(); render(); }
/* Save looks pale until nothing stops the save, and dark blue then; a pale Save can still be tapped, and says what's missing */
const blocked = (g) => !!(g.miss.length || g.need.length || g.ruleMsg);
function paintSave() { const b = V && document.querySelector(".savebar [data-act=save]"); if (b) b.classList.toggle("pale", blocked(formGaps(readDraft()))); }
function saveDraft() {
  const d = readDraft(), A = ACTIONS[V.action], { miss, need, ruleMsg } = formGaps(d, A);
  if (miss.length) { V.tried = true; miss.forEach(f => markMiss(document.getElementById("f_" + f.k), true)); } /* a Save tap shows every empty required field in red */
  if (need.length) {
    const why = `${["ask", "response"].includes(V.action) ? "an ask that wasn't declined" : "a substantive interaction"} needs a next step and its due date`;
    const msg = `Add the ${need.join(" and ").toLowerCase()} before saving. ${why[0].toUpperCase() + why.slice(1)}.`;
    formErr(msg, need[0] === "Next step" ? "f_nextStep" : "f_nextDue");
    if (G.live) hfNotice(`The officer tapped ${A.saveLabel} but the draft has no ${need.join(" or ").toLowerCase()}. After their answer, call the draft tool again.`, `${why[0].toUpperCase() + why.slice(1)}. What's the next step, and when is it due?`);
    return;
  }
  if (ruleMsg) {
    formErr(ruleMsg[1], "f_" + ruleMsg[0]);
    if (G.live) hfNotice(`The officer tapped ${A.saveLabel} but ${ruleMsg[2]}, then call the draft tool again.`, ruleSay(ruleMsg, A));
    return;
  }
  const dupes = !miss.length && V.action === "contact" && !V.dupeOk ? dupeMatches(d) : [];
  if (dupes.length) { /* one more tap saves anyway */
    const m = dupes; setDupeOk(true);
    formErr(`${m.map(nameOf).join(", ")} may already be a contact. Tap Save anyway if this is someone new.`, "f_first");
    if (G.live) hfNotice(`The officer tapped ${A.saveLabel}, but ${m.map(nameOf).join(", ")} may already be a contact.`, `${m.map(nameOf).join(" or ")} may already be a contact. Is this someone new?`, true);
    return;
  }
  if (miss.length) {
    const seen = (f) => byDraft(f.shown, d) || f.label, msg = "Fill in " + miss.map(seen).join(", ") + " before saving."; /* the words on the screen */
    formErr(msg, "f_" + miss[0].k, miss.slice(1).map(f => ["f_" + f.k, `Fill in ${seen(f)}.`]));
    if (G.live) hfNotice(`The officer tapped ${A.saveLabel} but the draft is missing: ${miss.map(f => f.label).join(", ")}. After their answer, call the draft tool again with everything filled in.`, `It still needs the ${miss.map(f => f.label.toLowerCase()).join(" and the ")}. What's the ${miss[0].label.toLowerCase()}?`);
    return;
  }
  const odd = !V.dateOk && oddDate(d, A);
  if (odd) { V.dateOk = true; formErr(`${odd.label} is ${fmtDate(d[odd.k])}. Is that right? Tap ${A.saveLabel} again to keep it.`, "f_" + odd.k);
    if (G.live) hfNotice(`The officer tapped ${A.saveLabel}, but the ${odd.label.toLowerCase()} is ${fmtDate(d[odd.k])}, far from today.`, `The ${odd.label.toLowerCase()} is ${fmtDate(d[odd.k])}. Is that right?`, true); return; }
  /* a tapped Declined closes the opportunity, so one more tap confirms it (Bug 9, Dec 16); hands-free already had the read-back and a yes */
  if (["ask", "response"].includes(V.action) && d.response === "Declined" && !V.saveAs && !G.hfTry) { setSaveAs(ACTIONS.closeLost.saveLabel);
    formErr("Declined closes this opportunity as Closed Lost. If the investor offered a different amount, choose Countered instead. Tap Close as lost to go ahead.", "f_response"); return; }
  const undo = JSON.stringify(S), action = V.action, t = V.target;
  try { act("form", formLog(A, d, V.fromVoice, V.typed)); } catch (e) {}
  const result = APPLY[action](d, t);
  const said = (result && result.saved) || A.saved, ids = { contactId: (t.contact || result?.contact)?.id ?? null, oppId: (t.opp || result?.opp)?.id ?? null };
  G.lastSave = { undo, at: Date.now(), action, hf: !!G.hfTry, inCall: !!G.live, said, ids }; G.lastUndo = null; // a hands-free save can be taken back by saying "undo"; a put-back now would lose this save
  save(); V = null; formEvent("FORM_SAVED"); renderOverlay(); render(); window.scrollTo(0, 0);
  setWhatNext(action, result, t); if (G.whatNext) render();
  const note = result && result.note, onScreen = G.whatNext && G.whatNext.screen === S.screen; /* the record's ✓ line says what was saved; the pop-up then says only the rest (Kip, Dec 16: said twice) */
  toast(onScreen ? note || "Saved" : said + (note ? ". " + note : ""), () => undoSave(undo, said, ids));
  if (action === "payment" || action === "gift" || (action === "pledge" && d.firstPaid)) celebrate(); // the money came in: a pledge payment or an outright gift
  else spookyCue("thunder");
  grokSaved(action, result, d);
  return true;
}

// Google Calendar's "create event" link: the officer's own calendar opens with the meeting filled in, and they tap Save there
function gcalLink(d, c) {
  const mins = { "30 minutes": 30, "45 minutes": 45, "1 hour": 60, "90 minutes": 90, "2 hours": 120 }[d.duration] || 60;
  const start = new Date(`${d.date}T${d.time || "09:00"}:00`), end = new Date(start.getTime() + mins * 6e4);
  const f = (x) => `${x.getFullYear()}${String(x.getMonth() + 1).padStart(2, "0")}${String(x.getDate()).padStart(2, "0")}T${String(x.getHours()).padStart(2, "0")}${String(x.getMinutes()).padStart(2, "0")}00`;
  const details = [`${d.meetingType || "Meeting"} with ${nameOf(c)}${c.mobile ? " · " + c.mobile : ""}${c.email ? " · " + c.email : ""}`, d.notes || "", "Scheduled from Citizens VCRM"].filter(Boolean).join("\n\n");
  const q = { action: "TEMPLATE", text: d.title || `Meeting with ${nameOf(c)}`, dates: `${f(start)}/${f(end)}`, details, location: d.location || "" };
  if (c.email) q.add = c.email; // the contact as a guest, so Google offers to send the invite when the officer saves
  if (d.meetingType === "Video call") q.vcon = "meet"; // asks Google Calendar to attach a Meet link (not an official link option; the event screen also has an Add Google Meet button)
  return "https://calendar.google.com/calendar/render?" + new URLSearchParams(q).toString().replace("%2F", "/");
}
const fmtTime = (t) => { if (!t) return ""; const [h, m] = t.split(":").map(Number); return `${(h % 12) || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
// copy the changed fields onto a saved item; returns "Label changed from A to B" for each change
// a field's value as it is compared: a flag as true or false, money as a number, anything else as trimmed text (shared by the History log and the voice read-back of an edit)
const fieldNorm = (type, v) => type === "bool" ? !!v : type === "money" ? (toNum(v) || 0) : v == null ? "" : String(v).trim();
const fieldChanged = (type, now, was) => fieldNorm(type, now) !== fieldNorm(type, was);
function editLog(obj, d, map) {
  const out = [];
  Object.entries(map).forEach(([k, [f, label, show]]) => {
    const type = typeof obj[f] === "boolean" || k === "substantive" ? "bool" : k === "amount" ? "money" : "text";
    if (!fieldChanged(type, d[k], obj[f])) return;
    const v = type === "money" ? toNum(d[k]) : fieldNorm(type, d[k]), was = type === "bool" ? !!obj[f] : obj[f] == null ? "" : obj[f];
    const sh = (x) => x === "" || x == null ? "blank" : show ? show(x) : String(x);
    out.push(`${label} changed from ${sh(was)} to ${sh(v)}`); obj[f] = v;
  });
  return out;
}
const APPLY = {
  meeting(d, t) {
    const c = t.contact; S.meetings = S.meetings || [];
    S.meetings.push({ id: uid(), contactId: c.id, title: d.title, date: d.date, time: d.time, duration: d.duration, type: d.meetingType, location: d.location, notes: d.notes });
    log(`Meeting scheduled: ${fmtDate(d.date)} at ${fmtTime(d.time)} (${d.meetingType})`, { contactId: c.id });
    G.leftFor = G.live ? "calendar-live" : "calendar"; if (G.live) endCall(); // Google Calendar takes over the screen
    window.open(gcalLink(d, c), "_blank");
    S.sel.contact = c.id; S.screen = "contact"; return { contact: c };
  },
  editInteraction(d, t) {
    const i = t.item, ch = editLog(i, d, { date: ["date", "Date", fmtDate], meetingType: ["type", "Type"], summary: ["summary", "Summary"], substantive: ["substantive", "Substantive", (v) => v ? "yes" : "no"], outcome: ["outcome", "Outcome"] });
    if (ch.length) log(`Interaction report of ${fmtDate(i.date)} edited by ${OFFICER}: ${ch.join("; ")}`, { contactId: i.contactId, oppId: i.oppId }, !V.typed);
    const k = reportTask(i), ns = String(d.nextStep || "").trim(); /* the report's own next step is changed, not added again (Kip, Dec 16: a duplicate task) */
    if (k && ns) { const kc = editLog(k, Object.assign({}, d, { nextStep: ns }), { nextStep: ["text", "Next step"], nextDue: ["due", "Next step due", fmtDate] });
      if (kc.length) log(`Next step edited by ${OFFICER}: ${kc.join("; ")}`, { contactId: i.contactId, oppId: i.oppId }, !V.typed); }
    else if (ns) { S.tasks.unshift({ id: uid(), contactId: i.contactId, oppId: i.oppId, text: ns, due: d.nextDue, done: false, fromReport: i.id }); log(`Task added: ${d.nextStep.trim()}${d.nextDue ? ", due " + fmtDate(d.nextDue) : ""}`, { contactId: i.contactId, oppId: i.oppId }); }
    S.sel.contact = t.contact.id; S.screen = "contact"; return { contact: t.contact };
  },
  editTask(d, t) {
    const k = t.item, ch = editLog(k, d, { text: ["text", "Task"], due: ["due", "Due date", fmtDate] });
    if (ch.length) log(`Task edited by ${OFFICER}: ${ch.join("; ")}`, { contactId: k.contactId, oppId: k.oppId }, !V.typed);
    S.screen = "tasks"; return { contact: t.contact };
  },
  editPlan(d, t) {
    const a = t.item, o = t.opp, ch = editLog(a, d, { fund: ["fund", "Entity"], campaign: ["campaign", "Campaign"], plannedDate: ["plannedDate", "Planned ask date", fmtDate], amount: ["amount", "Amount", money], askType: ["askType", "Ask type"], participants: ["participants", "Participants"] });
    const r = S.tasks.find(k => k.oppId === o.id && !k.done && /^Make the ask/.test(k.text));
    if (r) { r.text = `Make the ask: ${money(a.amount)} for ${a.fund} on ${fmtDate(a.plannedDate)}`; const due = addDays(a.plannedDate, -7); r.due = due < todayISO() ? todayISO() : due; }
    if (ch.length) log(`Planned ask edited by ${OFFICER}: ${ch.join("; ")}`, { contactId: o.contactId, oppId: o.id }, !V.typed);
    S.sel.opp = o.id; S.screen = "opp"; return t;
  },
  editContact(d, t) {
    const c = t.contact, show = (k, v) => k === "capacity" ? (v ? `${v} (${CAPACITY[v]})` : "not rated") : typeof c[k] === "boolean" || ["permEmail", "permCalls", "permText", "ally", "dnc"].includes(k) ? (v ? "on" : "off") : (v || "blank");
    const label = (k) => (ACTIONS.contact.fields.find(f => f.k === k) || {}).label || k;
    EDIT_KEYS.forEach(k => {
      let v = d[k]; if (["permEmail", "permCalls", "permText", "ally", "dnc"].includes(k)) v = !!v; else v = v == null ? "" : String(v).trim();
      if (k === "capacity") v = v || null;
      if (k === "permSource" && !d.permText) return; // hidden while texting is off; any earlier source is kept
      const was = ["permEmail", "permCalls", "permText", "ally", "dnc"].includes(k) ? !!c[k] : k === "capacity" ? (c[k] || null) : (c[k] || "");
      if (v === was) return;
      if (!v && lockedOff(c, k)) return; // the form disables these, so this only guards a voice draft
      c[k] = v; if (k === "ally" && v) c.allySetBy = OFFICER;
      log(`${label(k)} changed from ${show(k, was)} to ${show(k, v)} by ${OFFICER}`, { contactId: c.id }, !V.typed);
    });
    S.sel.contact = c.id; S.screen = "contact"; return { contact: c };
  },
  contact(d) {
    const ct = { id: uid(), first: d.first, last: d.last, email: d.email, mobile: d.mobile, permEmail: !!d.permEmail, permCalls: !!d.permCalls, permText: !!d.permText,
      permSource: d.permText ? d.permSource : "", howMet: d.howMet, capacity: d.capacity || null, status: "Prospect", added: todayISO(), gifts: [] };
    ct.ally = !!d.ally; ct.dnc = !!d.dnc; if (ct.ally) ct.allySetBy = OFFICER;
    S.contacts.push(ct); log(`Contact added by ${OFFICER}`, { contactId: ct.id });
    if (ct.ally) log(`Ally - Do Not Solicit set by ${OFFICER}`, { contactId: ct.id });
    if (ct.dnc) log(`Do Not Contact set by ${OFFICER}`, { contactId: ct.id });
    if (ct.capacity) log(`Capacity rated ${ct.capacity} (${CAPACITY[ct.capacity]})`, { contactId: ct.id });
    S.sel.contact = ct.id; S.screen = "contact"; return { contact: ct };
  },
  interaction(d, t) {
    const c = t.contact;
    const held = (d.status || "Held") === "Held", m = d.meetingId && (S.meetings || []).find(x => x.id === d.meetingId);
    const on = (m && oppOn(c, m.date)) || t.opp, oppId = on ? on.id : null; /* a meeting's report goes on the opportunity open on its day, even if it has closed since (Carverhill, Dec 16) */
    const iid = uid(); S.interactions.unshift({ id: iid, contactId: c.id, oppId, date: d.date, type: d.meetingType, subject: d.subject || subjectFor(d, c), held, via: viaVoice(), summary: d.summary, substantive: held && !!d.substantive, outcome: d.outcome || "", kind: "meeting" });
    if (m) m.reported = true; /* its Needs notes pill goes */
    log(`${held ? "Interaction report" : "Not held"}: ${d.meetingType}, ${fmtDate(d.date)}`, { contactId: c.id, oppId });
    if (d.nextStep) { S.tasks.unshift({ id: uid(), contactId: c.id, oppId: t.opp ? t.opp.id : null, text: d.nextStep, due: d.nextDue, done: false, fromReport: iid }); log(`Task added: ${d.nextStep}${d.nextDue ? ", due " + fmtDate(d.nextDue) : ""}`, { contactId: c.id, oppId }); } /* the report's next step: its edit shows and changes this task */
    if (!(S.screen === "opp" && t.opp && S.sel.opp === t.opp.id)) { S.sel.contact = c.id; S.screen = "contact"; } /* saved from the opportunity: stay on it */
    return { contact: c };
  },
  task(d, t) {
    const c = t.contact, oppId = d.onOpp && t.opp ? t.opp.id : null;
    S.tasks.unshift({ id: uid(), contactId: c.id, oppId, text: d.text, due: d.due, done: false });
    log(`Task added: ${d.text}${d.due ? ", due " + fmtDate(d.due) : ""}`, { contactId: c.id, oppId });
    if (oppId) { S.sel.opp = oppId; S.screen = "opp"; } else { S.sel.contact = c.id; S.screen = "contact"; }
    return t;
  },
  opportunity(d, t) {
    const c = t.contact;
    const op = { id: uid(), contactId: c.id, name: (d.name || "").trim() || `${c.last}, ${c.first} - ${YEAR}`, stage: "Qualification", fund: d.fund || null, campaign: d.campaign || null, potential: d.potential, notes: d.notes, asks: [], pledge: null, created: todayISO() };
    op.via = viaVoice(); S.opps.push(op); log("Opportunity created in Qualification", { contactId: c.id, oppId: op.id });
    tasksToOpp(S, op); /* the contact's open next steps move onto it */
    S.sel.opp = op.id; S.screen = "opp"; return { contact: c, opp: op };
  },
  plan(d, t) {
    const o = t.opp;
    o.asks.unshift({ fund: d.fund, campaign: d.campaign, plannedDate: d.plannedDate, amount: d.amount, askType: d.askType || "Outright", officer: o.officer || OFFICER, participants: d.participants, status: "Planned", review: d.review ? "Requested" : "" });
    if (d.review) log("Manager review requested for the planned ask", { contactId: o.contactId, oppId: o.id });
    if (d.fund) o.fund = d.fund; if (d.campaign) o.campaign = d.campaign; /* the opportunity carries the planned ask's entity and campaign (Oct 26: Ara read "entity not set" beside an ask to New Hampshire) */
    o.stage = "Ask Planning"; log(`Ask planned: ${money(d.amount)} for ${d.fund}, ${fmtDate(d.plannedDate)}. Moved to Ask Planning`, { contactId: o.contactId, oppId: o.id });
    const remind = addDays(d.plannedDate, -7); // the reminder is due seven days before the planned ask date
    S.tasks.unshift({ id: uid(), contactId: o.contactId, oppId: o.id, text: `Make the ask: ${money(d.amount)} for ${d.fund} on ${fmtDate(d.plannedDate)}`, due: remind < todayISO() ? todayISO() : remind, done: false, auto: true });
    S.sel.opp = o.id; S.screen = "opp"; return t;
  },
  ask(d, t) {
    const o = t.opp, c = t.contact;
    S.interactions.unshift({ id: uid(), contactId: c.id, oppId: o.id, date: d.date, type: d.meetingType, subject: d.subject || subjectFor(d, c), summary: d.summary, substantive: true, kind: "ask", via: viaVoice() });
    S.tasks.forEach(k => { if (k.contactId === c.id && /^Make the ask/.test(k.text)) k.done = true; });
    let a = latestAsk(o);
    if (!a || !["Planned", "Made"].includes(a.status)) { a = { fund: d.fund, campaign: "National", amount: d.amount, askType: d.askType || "Outright", plannedDate: d.date }; o.asks.unshift(a);
      if (o.stage === "Cultivation") log(`Unplanned ask: ${money(d.amount)} for ${d.fund}. Moved through Ask Planning`, { contactId: c.id, oppId: o.id }); }
    Object.assign(a, { amount: d.amount, fund: d.fund, status: "Made", askedOn: a.askedOn || d.date });
    const note = askOutcome(o, c, a, d, "Ask recorded");
    S.sel.opp = o.id; S.screen = "opp"; return Object.assign({ note }, t);
  },
  note(d, t) {
    const ids = { contactId: t.contact.id, oppId: t.opp ? t.opp.id : null }, text = d.notes.trim(); S.notes = S.notes || [];
    S.notes.unshift(Object.assign({ id: uid(), date: todayISO(), text, via: viaVoice() }, ids)); log(`Note added: ${text.slice(0, 80)}`, ids);
    if (t.opp) { S.sel.opp = t.opp.id; S.screen = "opp"; } else { S.sel.contact = t.contact.id; S.screen = "contact"; } return t;
  },
  participant(d, t) {
    const o = t.opp, name = d.name.trim(); o.participants = (o.participants || []).concat({ name, role: d.role });
    log(`Participant added: ${name} (${d.role})`, { contactId: o.contactId, oppId: o.id }); S.sel.opp = o.id; S.screen = "opp"; return t;
  },
  /* the Chief Gift Officer approves before the stage moves (guide, Exceptions and corrections); the proof of concept has no approver, so it waits */
  stageBack(d, t) {
    const o = t.opp; o.stageBack = { from: o.stage, to: d.toStage, reason: d.reason.trim(), on: todayISO() };
    log(`Move back from ${o.stage} to ${d.toStage} requested by ${OFFICER}, waiting for the Chief Gift Officer's approval: ${o.stageBack.reason}`, { contactId: o.contactId, oppId: o.id });
    S.sel.opp = o.id; S.screen = "opp"; return t;
  },
  closeLost(d, t) {
    const o = t.opp, note = String(d.notes || "").trim(), why = d.lostReason + (note ? ": " + note : "");
    closeLost(o, why, todayISO());
    log(`Closed Lost by ${OFFICER}: ${why}`, { contactId: o.contactId, oppId: o.id });
    S.sel.opp = o.id; S.screen = "opp"; return t;
  },
  reopen(d, t) {
    const o = t.opp, from = o.lostReason; reopenOpp(o);
    log(`Reopened by ${OFFICER} at ${o.stage} (was Closed Lost${from ? ": " + from : ""}): ${d.reason.trim()}`, { contactId: o.contactId, oppId: o.id });
    S.sel.opp = o.id; S.screen = "opp"; return t;
  },
  assign(d, t) {
    const o = t.opp, by = o.assignedBy;
    if (d.decision === "Accept") { o.acceptedOn = todayISO(); log(`Accepted ${o.name}, assigned by ${by}`, { contactId: o.contactId, oppId: o.id }); S.sel.opp = o.id; S.screen = "opp"; return { saved: `Accepted ${o.name}` }; }
    S.opps.splice(S.opps.indexOf(o), 1); dropRecTab("opp", o.id); /* back to whoever assigned it: it leaves this officer's lists */
    log(`Declined ${o.name} and sent it back to ${by}: ${d.reason.trim()}`, { contactId: o.contactId }); S.screen = "board"; return { saved: `${o.name} sent back to ${by}` };
  },
  // the investor's answer, when it comes in after the ask meeting (Oct 28): the same outcome logic as recording the ask
  response(d, t) {
    const o = t.opp, c = t.contact, a = t.item || latestAsk(o);
    const note = askOutcome(o, c, a, d, "Response recorded");
    S.sel.opp = o.id; S.screen = "opp"; return Object.assign({ note }, t);
  },
  pledge(d, t) {
    const o = t.opp, c = t.contact;
    const schedule = scheduleOf(d), soft = d.softCredits || [], ids = { contactId: c.id, oppId: o.id };
    o.pledge = { amount: d.amount, fund: d.fund, confirmedBy: d.confirmedBy, confirmedDate: d.confirmedDate, installments: schedule.length || 1, frequency: d.frequency, firstAmount: schedule.length ? schedule[0].amount : d.amount, firstDue: d.firstDue, schedule, softCredits: soft };
    let a = latestAsk(o);
    if (!a) { a = { fund: d.fund, campaign: "National", amount: d.amount, askType: "Pledge", plannedDate: d.confirmedDate }; o.asks.unshift(a); }
    a.status = "Accepted"; a.acceptedOn = d.confirmedDate; /* on the pledge date (the awaiting band says so) */
    withdrawBack(o, "the pledge recorded"); o.stage = "Commitment"; c.status = "Investor";
    doneAgreedPledgeTasks(c);
    doneAskCheckTasks(o);
    log(`Pledge recorded: ${money(d.amount)}, ${schedule.length > 1 ? `${schedule.length} ${String(d.frequency).toLowerCase()} installments` : "one payment"} from ${fmtDate(d.firstDue)}, confirmed by ${String(d.confirmedBy).toLowerCase()} on ${fmtDate(d.confirmedDate)}. Moved to Commitment`, ids);
    if (soft.length) log(`Soft credit: ${soft.join(", ")}`, ids);
    if (d.firstPaid && schedule.length) { APPLY.payment({ amount: schedule[0].amount, date: d.confirmedDate, method: d.method }, t); return Object.assign(t, { saved: "Pledge and first payment recorded" }); } /* Commitment, then Closed Won */
    S.sel.opp = o.id; S.screen = "opp"; return t;
  },
  gift(d, t) {
    const o = t.opp, c = t.contact;
    // money in while the ask is open is an implied commitment: a one-payment pledge, paid in full by this gift
    o.pledge = { implied: true, amount: d.amount, fund: d.fund, confirmedBy: "Gift received", confirmedDate: d.date, installments: 1, frequency: "One payment", firstAmount: d.amount, firstDue: d.date,
      payments: [{ amount: d.amount, date: d.date, method: d.method }], status: "Paid in full" };
    (c.gifts = c.gifts || []).push({ date: d.date, amount: d.amount, fund: d.fund, method: d.method, pledge: true });
    let a = latestAsk(o);
    if (!a) { a = { fund: d.fund, campaign: "National", amount: d.amount, askType: d.askType || "Outright", plannedDate: d.date }; o.asks.unshift(a); }
    a.status = "Accepted";
    closeOpp(o, "Won", d.date); c.status = "Investor"; /* Closed Won ends the open tasks too */
    log(`Implied commitment of ${money(d.amount)} from gift received. Moved to Commitment`, { contactId: c.id, oppId: o.id });
    log(`Gift recorded: ${money(d.amount)} to ${d.fund} by ${String(d.method).toLowerCase()}, ${fmtDate(d.date)}. Closed Won`, { contactId: c.id, oppId: o.id });
    S.sel.opp = o.id; S.screen = "opp"; return t;
  },
  payment(d, t) {
    const o = t.opp, c = t.contact, p = o.pledge;
    p.payments = (p.payments || []).concat([{ amount: d.amount, date: d.date, method: d.method }]);
    (c.gifts = c.gifts || []).push({ date: d.date, amount: d.amount, fund: p.fund, method: d.method, pledge: true });
    const paid = p.payments.reduce((n, x) => n + (x.amount || 0), 0);
    p.status = paid >= p.amount ? "Paid in full" : "Current";
    if (o.stage !== "Closed") closeOpp(o, "Won", d.date); /* the first gift closes it; later installments leave the close date */
    log(`Gift recorded${p.outright ? "" : " on the pledge"}: ${money(d.amount)} by ${String(d.method).toLowerCase()}, ${fmtDate(d.date)}. Closed Won`, { contactId: c.id, oppId: o.id });
    S.sel.opp = o.id; S.screen = "opp"; return t;
  },
  cultivate(d, t) {
    const o = t.opp, c = t.contact, ids = { contactId: c.id, oppId: o.id };
    if (d.decision === "Defer") {
      o.defer = { reason: d.reason, until: d.reconsiderOn || "", subs: subCount(c), on: todayISO() };
      log(`Move to Cultivation deferred: ${String(d.reason || "").trim().replace(/[.\s]+$/, "")}${d.reconsiderOn ? ". Reconsider on " + fmtDate(d.reconsiderOn) : ""}`, ids);
    } else { o.stage = "Cultivation"; delete o.defer; log("Moved to Cultivation (criteria met: capacity rating and a substantive interaction)", ids); }
    G.cultUI = null; /* the panel closes however the decision was made: panel, phone form or voice */
    S.sel.opp = o.id; S.screen = "opp"; return Object.assign(t, { saved: d.decision === "Defer" ? "Move to Cultivation deferred" : "Moved to Cultivation" });
  }
};

/* ---------- toast ---------- */
let toastTimer = null;
// confetti falling and balloons floating up across the screen, when a payment is recorded on a pledge (bats in spooky mode)
function celebrate() {
  const spooky = spookyMode(), xmas = xmasMode(), colors = xmas ? ["#c62f3b", "#2f8a4a", "#e8c15a", "#a9b8c8", "#1f6b39"] : spooky ? ["#f07b2a", "#8a4fd1", "#2b2233", "#e8b923", "#6fcf5a"] : ["#1f5fbf", "#e8b923", "#d94848", "#2e9d6a", "#8a4fd1", "#f07b2a"], rnd = (a, b) => a + Math.random() * (b - a);
  let h = "";
  for (let i = 0; i < 90; i++) { const w = Math.round(rnd(6, 11)); h += `<i class="cf" style="left:${rnd(0, 100).toFixed(1)}%;width:${w}px;height:${Math.round(w * 0.45)}px;background:${colors[i % colors.length]};animation-delay:${rnd(0, 0.8).toFixed(2)}s;animation-duration:${rnd(2.4, 4).toFixed(2)}s;--r:${Math.round(rnd(-540, 540))}deg;--dx:${Math.round(rnd(-70, 70))}px"></i>`; }
  if (xmas) { spookyCue("won");
    spookyOnce("sleigh");
    for (let i = 0; i < 9; i++) h += `<b class="bat" style="left:${(3 + i * 10.5 + rnd(0, 4)).toFixed(1)}%;animation-delay:${rnd(0, 1).toFixed(2)}s;animation-duration:${rnd(3.2, 4.6).toFixed(2)}s;--dx:${Math.round(rnd(-60, 60))}px">${["🎁", "⭐", "❄️"][i % 3]}</b>`; } // Christmas mode: gifts, stars and snowflakes rise, Santa's sleigh flies over, "Joy to the World" then "ho ho ho"
  else if (spooky) { spookyCue("won"); for (let i = 0; i < 9; i++) h += `<b class="bat" style="left:${(3 + i * 10.5 + rnd(0, 4)).toFixed(1)}%;animation-delay:${rnd(0, 1).toFixed(2)}s;animation-duration:${rnd(3.2, 4.6).toFixed(2)}s;--dx:${Math.round(rnd(-60, 60))}px">🦇</b>`; } // spooky mode: bats instead of balloons, and an organ sting with a cackle
  else for (let i = 0; i < 9; i++) h += `<b class="bl" style="left:${(3 + i * 10.5 + rnd(0, 4)).toFixed(1)}%;--c:${colors[i % colors.length]};animation-delay:${rnd(0, 1).toFixed(2)}s;animation-duration:${rnd(3.6, 5).toFixed(2)}s;--dx:${Math.round(rnd(-60, 60))}px"></b>`;
  const box = document.createElement("div"); box.className = "party"; box.setAttribute("aria-hidden", "true"); box.innerHTML = h;
  document.body.appendChild(box); setTimeout(() => box.remove(), 6600);
}
function toast(text, undo) {
  const h = document.getElementById("toastHost");
  h.innerHTML = `<div class="toast" role="status"><span>${esc(text)}</span>${undo ? '<button id="undoBtn">Undo</button>' : ""}</div>`;
  if (undo) document.getElementById("undoBtn").onclick = () => { undo(); h.innerHTML = ""; };
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { h.innerHTML = ""; }, 6000);
}
