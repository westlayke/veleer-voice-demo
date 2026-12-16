// Checks: forms, by touch and by voice: fields, rules, edits and History. tests/bot.js loads this file and passes in its helpers.
module.exports = ({ test, ok, fresh, signIn, state, tab, ara, said, titleOf, PAGE, fs, path }) => {

test("New contact needs a name and an email (mobile optional since Dec 12), then saves", async (p) => {
  await signIn(p);
  await tab(p, "Contacts"); const before = (await state(p)).contacts.length;
  await p.tap("[data-form=contact]"); await p.waitForTimeout(300);
  await p.tap("[data-act=save]"); await p.waitForTimeout(200);
  ok(await p.isVisible("#draftErr"), "saved a contact with no name");
  await p.fill("#f_first", "Test"); await p.fill("#f_last", "Bot"); await p.tap("[data-act=save]"); await p.waitForTimeout(200);
  ok((await state(p)).contacts.length === before, "saved a contact with no email");
  await p.fill("#f_email", "test.bot@example.org"); await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  ok((await state(p)).contacts.length === before + 1, "contact was not saved");
});
test("The + button on every screen opens one menu to log, add or record anything", async (p) => {
  await signIn(p);
  for (const t of ["Home", "Contacts", "Opportunities", "Tasks"]) { if (t !== "Home") await tab(p, t); ok(await p.locator("header.top .addbtn").isVisible(), `no + button on ${t}`); }
  // a small phone: the search box keeps room beside the initials and the + button
  await p.setViewportSize({ width: 375, height: 700 }); await tab(p, "Opportunities");
  const [srch, add] = await Promise.all(["header.top .gsearch", "header.top .addbtn"].map(s => p.locator(s).boundingBox()));
  ok(srch.width >= 150 && add.x + add.width <= 375, `the top row is too tight on a small phone: ${JSON.stringify({ srch, add })}`);
  await p.setViewportSize({ width: 390, height: 844 }); await tab(p, "Home");
  // from a list: pick the contact, then the form opens for them
  await p.tap("header.top .addbtn"); await p.waitForTimeout(250);
  for (const label of ["Log a meeting or call", "Schedule a meeting", "Add a task", "Add a contact", "Plan an ask", "Record a gift"]) ok(await p.locator(`[data-qa] >> text=${label}`).count(), "menu is missing " + label);
  ok(!(await p.locator("[data-qa] >> text=Record a payment").count()), "the menu still has a separate Record a payment");
  // Record the ask says why each opportunity is there
  await p.tap("[data-qa=ask]"); await p.waitForTimeout(250);
  const askList = await p.evaluate(() => [...document.querySelectorAll("[data-pick] small")].map(s => s.textContent));
  const heads = await p.$$eval(".qa-h", hs => hs.filter(h => h.closest("#modal")).map(h => h.textContent));
  ok(heads[0] === "Planned asks (Ask Planning)" && heads[1] === "Other opportunities" && /^Ask Planning/.test(askList[0]), "Record the ask does not group planned asks first: " + heads.join(" | "));
  ok(askList.some(x => /^Ask Planning · planned for/.test(x)) && askList.includes("Ask Made · record the answer") && askList.includes("Cultivation · unplanned ask"), "Record the ask list doesn't say why: " + askList.join(" | "));
  await p.evaluate(() => document.getElementById("modal").innerHTML = ""); await p.tap("header.top .addbtn"); await p.waitForTimeout(250);
  await p.tap("[data-qa=task]"); await p.waitForTimeout(250);
  ok(await p.locator("#pkTitle").isVisible(), "Add a task did not ask who it is for");
  // the list is A to Z by last name, shown "Last, First", with a search box at the top
  const names = await p.evaluate(() => [...document.querySelectorAll("[data-pick]")].map(b => b.textContent.trim()));
  ok(names.every(n => /^[^,]+, /.test(n)) && names.join("|") === names.slice().sort((a, b) => a.localeCompare(b)).join("|"), "the picker is not A to Z as Last, First: " + names.join(" | "));
  ok(await p.isVisible(".pick-q"), "the picker has no search box");
  await p.fill(".pick-q", "ken ito"); await p.waitForTimeout(100);
  ok((await p.$$eval("[data-pick]", bs => bs.filter(b => !b.hidden).map(b => b.textContent.trim()))).join("|") === "Ito, Ken", "searching ken ito did not find just Ito, Ken");
  await p.tap("[data-pick] >> text=Ito, Ken"); await p.waitForTimeout(300);
  ok(await p.evaluate(() => /New task/.test(document.getElementById("overlay").textContent) && /Ken Ito/.test(document.getElementById("overlay").textContent)), "the task form did not open for Ken Ito");
  await p.tap("[data-act=close]"); await p.waitForTimeout(200);
  // on a contact: the menu is for that contact, with no picker
  await tab(p, "Contacts"); await p.tap("text=Abernathy, Ruth"); await p.waitForTimeout(300);
  await p.tap("header.top .addbtn"); await p.waitForTimeout(250);
  ok(/For Ruth Abernathy/.test(await p.locator(".qa-for").textContent()), "the menu on Ruth's record is not for Ruth");
  await p.tap("[data-qa=interaction]"); await p.waitForTimeout(300);
  ok(await p.evaluate(() => /Interaction report/.test(document.getElementById("overlay").textContent) && /Ruth Abernathy/.test(document.getElementById("overlay").textContent)), "Log a meeting did not open for Ruth");
  await p.tap("[data-act=close]"); await p.waitForTimeout(200);
  await p.tap("header.top .addbtn"); await p.waitForTimeout(250); await p.tap("[data-qaany]"); await p.waitForTimeout(200);
  ok(!(await p.locator(".qa-for").count()), "Someone else did not clear the contact");
  await p.tap("[data-qa=contact]"); await p.waitForTimeout(300);
  ok(await p.evaluate(() => /New contact/.test(document.getElementById("overlay").textContent)), "Add a contact did not open the New contact form");
  ok(!(await p.locator("#overlay .vfill").count()) && await p.isDisabled("#f_owner") && await p.isVisible("#overlay [data-act=close]"), "New contact has a voice button, or lacks the Gift officer field or the X (Dec 11)");
  await p.fill("#f_email", "typed@example.org"); await p.dispatchEvent("#f_email", "input"); await p.waitForTimeout(200);
  ok(!/Check this/.test(await p.textContent("#overlay")), "a typed email shows Check this (Dec 11: only what voice filled in)");
});
test("Ending a conversation with a form open brings back the voice button, keeping what was filled in", async (p) => {
  await signIn(p); await tab(p, "Contacts"); await p.tap("text=Ito, Ken"); await p.waitForTimeout(300);
  await p.waitForFunction(() => G.live, null, { timeout: 8000 }); await p.evaluate(() => { G.hands = false; paintCall(); }); // this check starts in tap mode; hands-free is on by default since Oct 25
  await ara(p, "show_meeting_draft", { contact_name: "Ken Ito", title: "Coffee with Ken" });
  ok(!(await p.locator(".vfill").count()), "the voice button showed during the conversation");
  await p.tap(".cb-end"); await p.waitForTimeout(400);
  ok(await p.locator(".vfill").isVisible() && /Continue by voice/.test(await p.locator(".vfill").textContent()), "no Continue by voice button after End");
  ok(await p.inputValue("#f_title") === "Coffee with Ken", "the title filled in by voice was lost");
  await p.tap(".vfill"); await p.waitForTimeout(600);
  const start = await p.evaluate(() => __sent.map(s => JSON.parse(s)).filter(e => e.type === "conversation.item.create").map(e => JSON.stringify(e)).join(" "));
  ok(/Coffee with Ken/.test(start), "the new conversation was not told what is already on the form");
});
test("The Meeting or call form (Dec 11): no capacity rating; the report shows only when Held; Planned hands over to Schedule a meeting; chips fill the next step", async (p) => {
  await signIn(p); await tab(p, "Contacts"); await p.tap("[data-contact] >> nth=0"); await p.waitForTimeout(400);
  await p.tap(".addbar [data-form=interaction]"); await p.waitForTimeout(300);
  ok(!(await p.$("#f_capacity")) && await p.inputValue("#f_status") === "Held" && await p.isVisible("#f_substantive") && await p.isVisible(".rephead"), "the form has a capacity rating, or isn't Held with the report showing");
  await p.tap('.ideas .idea:has-text("Send a proposal")'); ok(await p.inputValue("#f_nextStep") === "Send a proposal", "a suggestion didn't fill the next step");
  await p.selectOption("#f_status", "Not held"); await p.waitForTimeout(250);
  ok(!(await p.$("#f_substantive")) && !(await p.$(".rephead")), "the report still shows for a meeting not held");
  await p.selectOption("#f_meetingType", "Phone call"); await p.fill("#f_subject", "Call about the year-end ask"); const before = (await state(p)).interactions.length;
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  const st = await state(p), i = st.interactions[0];
  ok(st.interactions.length === before + 1 && i.held === false && !i.substantive && !st.tasks.some(t => t.text === "Send a proposal"), "a meeting not held saved wrong: " + JSON.stringify(i));
  await p.tap(".addbar [data-form=interaction]"); await p.waitForTimeout(300);
  await p.fill("#f_subject", "Coffee at the club"); await p.selectOption("#f_status", "Planned"); await p.waitForTimeout(300);
  ok(await p.isVisible('#overlay h3:has-text("Schedule a meeting")') && await p.inputValue("#f_title") === "Coffee at the club", "Planned didn't hand over to Schedule a meeting with the subject");
});
test("The Meeting or call form (Dec 12): Subject and Outcome required, a calendar icon in both dates, the substantive rule in an ⓘ, next step starred only while substantive, a voice draft gets its subject from the app", async (p) => {
  await signIn(p); await tab(p, "Contacts"); await p.tap("[data-contact] >> nth=0"); await p.waitForTimeout(400);
  await p.tap(".addbar [data-form=interaction]"); await p.waitForTimeout(300);
  const star = (k) => p.evaluate((k) => !!document.querySelector(`#f_${k}`).closest(".fld").querySelector(".req"), k);
  ok(await star("subject") && await star("outcome") && !(await star("nextStep")) && !(await star("nextDue")), "Subject and Outcome aren't starred, or the next step is starred before Substantive is ticked");
  ok(await p.locator("#overlay .dpick").count() === 2, "the two date fields don't both have a calendar icon");
  /* a tap on the icon lands on the date box itself, which opens the phone's picker (Dec 12: a button calling showPicker did nothing on an iPhone) */
  ok(await p.evaluate(() => [...document.querySelectorAll("#overlay .dpick")].every(ic => { ic.scrollIntoView({ block: "center" }); const r = ic.getBoundingClientRect(), el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return el && el.tagName === "INPUT" && el.type === "date"; })), "a tap on a calendar icon doesn't reach the date box");
  ok(await p.isVisible('#overlay label.tg:has-text("Substantive: advanced the relationship")') && await p.locator("#overlay #info_substantive").count() === 1, "the substantive label or its ⓘ is missing");
  ok(!/needs a next step and its due date, unless/.test(await p.evaluate(() => [...document.querySelectorAll("#overlay .sb > .left")].map(x => x.textContent).join(" "))), "the substantive paragraph is still under the form");
  await p.tap('#overlay .finfo[data-for="substantive"]'); ok(await p.isVisible("#info_substantive") && /advanced the relationship/.test(await p.textContent("#info_substantive")), "the ⓘ didn't open its note");
  await p.check("#f_substantive"); await p.waitForTimeout(300);
  ok(await star("nextStep") && await star("nextDue"), "the next step and its due date aren't starred once Substantive is ticked");
  await p.selectOption("#f_outcome", "Not interested"); await p.waitForTimeout(300);
  ok(!(await star("nextStep")), "Not interested still stars the next step");
  await p.selectOption("#f_outcome", ""); await p.waitForTimeout(300);
  await p.selectOption("#f_meetingType", "Phone call"); await p.tap("[data-act=save]"); await p.waitForTimeout(300);
  ok(/Subject/.test(await p.textContent("#draftErr")) && /Outcome/.test(await p.textContent("#draftErr")), "saving without Subject and Outcome wasn't refused: " + await p.textContent("#draftErr"));
  /* a voice draft: no star on Subject, the app writes it from the type and the contact */
  const subj = await p.evaluate(() => { V.typed = false; V.data = Object.assign(readDraft(), { meetingType: "Phone call" }); renderOverlay(); return document.getElementById("f_subject").value; });
  const name = await p.evaluate(() => nameOf(V.target.contact));
  ok(subj === "Call with " + name && !(await star("subject")), "a voice draft didn't get its subject from the app: " + subj);
});
test("On a computer the Meeting or call form opens inside Activities: Ara's fills show, Held -> Not held -> Held keeps the report, Not held saves without Notes, another tab turns it into a pop-up", async (p) => {
  await signIn(p); await tab(p, "Contacts"); await p.tap("[data-contact] >> nth=0"); await p.waitForTimeout(400);
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(400);
  await p.tap(".addbar [data-form=interaction]"); await p.waitForTimeout(300);
  ok(await p.isVisible("#app .inlineform #f_status") && !(await p.$("#overlay .sheet")), "the form didn't open inline");
  await p.fill("#f_subject", "Lunch"); await p.fill("#f_nextStep", "Send the plan");
  await p.evaluate(() => { V.data = Object.assign(readDraft(), { outcome: "Interested" }); V.fromVoice.add("outcome"); renderOverlay(); });
  ok(await p.inputValue("#f_outcome") === "Interested" && await p.inputValue("#f_subject") === "Lunch", "a voice fill was lost on the inline form");
  await p.selectOption("#f_status", "Not held"); await p.waitForTimeout(250); await p.selectOption("#f_status", "Held"); await p.waitForTimeout(250);
  ok(await p.inputValue("#f_nextStep") === "Send the plan", "switching back to Held lost the next step");
  await p.selectOption("#f_status", "Not held"); await p.waitForTimeout(250); await p.selectOption("#f_meetingType", "Phone call"); const before = (await state(p)).interactions.length;
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  ok((await state(p)).interactions.length === before + 1, "a meeting not held wouldn't save without Notes");
  await p.tap(".addbar [data-form=interaction]"); await p.waitForTimeout(300); await p.fill("#f_subject", "Kept");
  await p.tap('.rtabs button:has-text("Details")'); await p.waitForTimeout(400);
  ok(await p.isVisible("#overlay .sheet #f_subject") && await p.inputValue("#f_subject") === "Kept", "leaving Activities lost the open form");
});
test("Save is pale until the required fields are filled, still tappable, and dark blue once they are (Carverhill, Dec 13)", async (p) => {
  await signIn(p); await tab(p, "Contacts"); await p.tap(".phbtn"); await p.waitForTimeout(300);
  const pale = () => p.evaluate(() => document.querySelector(".savebar [data-act=save]").classList.contains("pale"));
  ok(await pale(), "an empty New contact form's Save is not pale");
  await p.tap("[data-act=save]"); await p.waitForTimeout(300);
  ok(/Fill in/.test(await p.textContent("#draftErr")) && (await state(p)).contacts.every(c => c.first !== "Paleo"), "a pale Save tap did not say what's missing, or saved");
  await p.fill("#f_first", "Paleo"); await p.fill("#f_last", "Test"); ok(await pale(), "Save turned dark blue with the email still empty");
  await p.fill("#f_email", "paleo@example.org"); await p.waitForTimeout(100); ok(!(await pale()), "Save stayed pale with every required field filled");
  await p.fill("#f_email", ""); await p.waitForTimeout(100); ok(await pale(), "Save did not go pale again when a required field was emptied");
  await p.tap("[data-act=close]"); await p.waitForTimeout(300);
  await p.evaluate(() => { const S = window.__demo.state; openForm("task", S.contacts[0].id); });
  ok(await pale(), "the task form's Save is not pale before the task is typed");
});
test("Meeting or call: ticking Substantive and choosing an Outcome don't repaint the form, so the Outcome list doesn't reopen; the stars still follow (Carverhill, Dec 13)", async (p) => {
  await signIn(p);
  await p.evaluate(() => { const S = window.__demo.state; openForm("interaction", S.contacts[0].id); }); await p.waitForTimeout(300);
  if (await p.inputValue("#f_status") !== "Held") { await p.selectOption("#f_status", "Held"); await p.waitForTimeout(300); }
  await p.evaluate(() => { window.__outEl = document.getElementById("f_outcome"); });
  const starred = (k) => p.evaluate((k) => !!document.getElementById("f_" + k).closest(".fld").querySelector(".lbl .req"), k);
  await p.check("#f_substantive"); await p.waitForTimeout(200);
  ok(await starred("nextStep") && await starred("nextDue"), "ticking Substantive didn't star the next step");
  const opt = await p.evaluate(() => [...document.getElementById("f_outcome").options].map(o => o.value).find(v => v && !NO_NEXT_STEP.includes(v)));
  await p.selectOption("#f_outcome", opt); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.getElementById("f_outcome") === window.__outEl), "choosing an Outcome repainted the form (the iPhone reopens the list when the new one is focused)");
  ok(await p.inputValue("#f_outcome") === opt && await starred("nextStep"), "the Outcome choice or the next step's star was lost");
  const red = () => p.evaluate(() => document.getElementById("f_nextStep").closest(".fld").classList.contains("miss"));
  await p.focus("#f_nextStep"); await p.tap("[data-act=idea][data-for=nextStep] >> nth=0"); await p.waitForTimeout(200);
  ok(!(await red()) && (await p.inputValue("#f_nextStep")).length > 0, "tapping a next-step idea left the Next step box red, or didn't fill it");
  await p.fill("#f_nextStep", ""); await p.focus("#f_nextStep"); await p.type("#f_nextStep", "Send the plan"); await p.waitForTimeout(150);
  ok(!(await red()), "typing in Next step showed red");
  await p.uncheck("#f_substantive"); await p.waitForTimeout(200);
  ok(!(await starred("nextStep")), "unticking Substantive left the next step starred");
});
test("Adding a task from a contact puts it on the Tasks list", async (p) => {
  await signIn(p); await tab(p, "Contacts"); await p.tap("[data-contact] >> nth=0"); await p.waitForTimeout(400);
  await p.tap("[data-form=task]"); await p.waitForTimeout(300);
  await p.fill("#f_text", "Bot task: send the annual report"); await p.fill("#f_due", "2026-12-01");
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  await tab(p, "Tasks"); ok(await p.isVisible("text=Bot task: send the annual report"), "new task not on the Tasks list");
});
test("Log a meeting will not save without its required fields", async (p) => {
  await signIn(p); await tab(p, "Contacts"); await p.tap("[data-contact] >> nth=0"); await p.waitForTimeout(400);
  const before = (await state(p)).interactions.length;
  await p.tap("main .addbar [data-form=interaction]"); await p.waitForTimeout(300); /* Meeting (Carverhill, Dec 12: no Interaction report button) */
  await p.tap("[data-act=save]"); await p.waitForTimeout(300);
  ok((await state(p)).interactions.length === before, "an empty interaction report was saved");
});
test("New contact, new opportunity and the other forms show every field (no More details fold), and Ara offers the opportunity's optional fields", async (p) => {
  await signIn(p);
  await p.waitForFunction(() => G.live, null, { timeout: 8000 }); await p.evaluate(() => { G.hands = false; paintCall(); }); // this check starts in tap mode; hands-free is on by default since Oct 25
  await ara(p, "show_contact_draft", { first: "Ana", last: "Ruiz" });
  ok(!(await p.isVisible("details.more")) && (await p.isVisible("#f_howMet")), "the new contact form still hides fields under More details");
  await p.tap("[data-act=close]"); await p.waitForTimeout(300);
  await ara(p, "show_contact_draft", { first: "Ana", last: "Ruiz", email: "ana@example.org", mobile: "(555) 010-0142" });
  await said(p, "Rate her B."); await ara(p, "show_contact_draft", { first: "Ana", last: "Ruiz", email: "ana@example.org", mobile: "(555) 010-0142", capacity: "B" });
  for (let i = 0; i < 3 && !(await p.isVisible("[data-act=save]")); i++) await p.waitForTimeout(200);
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  const ready = "Ana Ruiz";
  await said(p, "Create an opportunity for Ana.");
  let r = await ara(p, "show_opportunity_draft", { contact_name: ready });
  ok(!(await p.isVisible("details.more")) && (await p.isVisible("#f_potential")) && (await p.isVisible("#f_notes")), "the new opportunity form still hides fields under More details");
  ok(/Save it, or add the optional details first\?$/.test(r.ask_exactly || ""), "the opportunity's optional fields weren't offered: " + JSON.stringify(r));
  r = await ara(p, "optional_fields", { step: "start" });
  ok(r.field === "fund", "the opportunity's first optional question wasn't the entity");
  r = await ara(p, "optional_fields", { step: "answer", value: "National C3" });
  ok(r.field === "potential" && (await p.inputValue("#f_fund")) === "National C3", "the entity wasn't filled in, or the potential amount didn't come next");
  r = await ara(p, "optional_fields", { step: "answer", value: "50k" });
  ok(r.field === "notes", "notes didn't come last");
  r = await ara(p, "optional_fields", { step: "stop" });
  ok(r.done && /tap/.test(r.status), "stop didn't end the questions");
  r = await ara(p, "show_opportunity_draft", { contact_name: ready, potential: 50000 });
  ok(/tap/.test(r.status) && !/one at a time/.test(r.status), "the optional-fields question repeated");
  // the other forms have no More details fold either (the open opportunity draft is closed first, then the call ended so the tab bar is plain)
  await p.tap("[data-act=close]").catch(() => {}); await p.evaluate(() => { try { endCall(); } catch (e) {} }); await p.waitForTimeout(400); await p.evaluate(() => { const m = document.getElementById("modal"); if (m) m.innerHTML = ""; });
  await tab(p, "Contacts"); await p.tap("text=Ito, Ken"); await p.waitForTimeout(300);
  for (const a of ["interaction", "meeting", "task", "pledge"]) {
    await p.tap("header.top .addbtn"); await p.waitForTimeout(250); await p.tap(`[data-qa=${a}]`); await p.waitForTimeout(300);
    const r = await p.evaluate(() => ({ fold: !!document.querySelector("#overlay details"), title: document.querySelector("#overlay h3") && document.querySelector("#overlay h3").textContent }));
    ok(r.title && !r.fold, `${a}: ${r.title ? "fields are still folded under More details" : "the form did not open"}`);
    await p.tap("[data-act=close]"); await p.waitForTimeout(200);
  }
});
test("Interaction report: Next step is a three-line box, and Summary and Next step have no field mics", async (p) => {
  await signIn(p); await tab(p, "Contacts"); await p.tap("text=Abernathy, Ruth"); await p.waitForTimeout(300);
  await p.tap("header.top .addbtn"); await p.waitForTimeout(250); await p.tap("[data-qa=interaction]"); await p.waitForTimeout(300);
  ok(await p.evaluate(() => { const t = document.getElementById("f_nextStep"); return t && t.tagName === "TEXTAREA" && t.rows === 3; }), "Next step is not a three-line box");
  ok(!(await p.$(".fmic, [data-dict]")), "the field mics are still there");
});
test("Ask planning: the campaign choices follow the entity (touch and voice)", async (p) => {
  await signIn(p);
  let r = await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy", fund: "National C3", campaign: "Pennsylvania", plannedDate: "2026-12-01", amount: 50000 });
  ok(r.still_needed && r.still_needed.some(x => /Pennsylvania isn't a campaign for National C3.*National/ /* Ara hears spoken names (Oct 31) */.test(x)), "Ara was not told the campaign doesn't suit the entity: " + JSON.stringify(r).slice(0, 200));
  const opts = async () => p.$$eval("#f_campaign option", os => os.map(o => o.value).filter(Boolean));
  ok((await opts()).join() === "National", "C3 should offer National only");
  await p.selectOption("#f_fund", "Idaho C4"); await p.waitForTimeout(300);
  ok((await opts()).join() === "National,Idaho", "Idaho C4 should offer National and Idaho: " + (await opts()).join());
  const ents = await p.$$eval("#f_fund option", os => os.map(o => o.value).filter(Boolean));
  ok(ents.length === 12 && !ents.some(e => / - Citizens Alliance$|C\.A\./.test(e)), "the entity list is not the 12 short names (Dec 9)");
});
test("Contacts can be edited by touch and voice; changes go to History; Do Not Contact stays locked on", async (p) => {
  await signIn(p); await tab(p, "Contacts"); await p.tap("text=Abernathy, Ruth"); await p.waitForTimeout(300);
  await p.tap(".editbtn"); await p.waitForTimeout(300);
  ok((await p.inputValue("#f_email")) === "ruth.abernathy@example.org", "the edit form is not filled in from the record");
  await p.fill("#f_mobile", "(555) 010-0199"); await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  const st = await state(p), ruth = st.contacts.find(c => c.first === "Ruth");
  ok(ruth.mobile === "(555) 010-0199", "the new mobile was not saved");
  ok(st.history.some(h => /Mobile changed from .* to \(555\) 010-0199/.test(h.text)), "the change is not in History");
  await p.tap(".editbtn"); await p.waitForTimeout(300); await p.fill("#f_email", ""); await p.tap("[data-act=save]"); await p.waitForTimeout(300);
  ok(await p.isVisible(".fmsg >> text=Fill in Email") /* email required, mobile optional (Dec 12) */, "clearing the email was allowed");
  await p.tap("[data-act=close]"); await p.waitForTimeout(250); ok(await p.isVisible("#draftErr >> text=Close without saving?"), "closing a changed form didn't ask first"); /* Kip, Dec 16 */
  await p.tap("[data-act=close]"); await p.waitForTimeout(250);
  await ara(p, "show_contact_edit_draft", { contact_name: "Ruth Abernathy", dnc: true });
  ok(await p.isChecked("#f_dnc"), "voice edit did not tick Do Not Contact");
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  ok((await state(p)).contacts.find(c => c.first === "Ruth").dnc, "Do Not Contact not saved");
  await p.tap(".editbtn"); await p.waitForTimeout(300);
  ok(await p.isDisabled("#f_dnc"), "a gift officer could turn Do Not Contact off");
});
test("Edit a saved meeting, task and planned ask, by tapping and by voice; recorded money stays locked", async (p) => {
  await signIn(p);
  // planned ask, typed: Elena's opportunity is in Ask Planning
  await tab(p, "Opportunities"); await p.tap("text=Elena Vasquez >> nth=0"); await p.waitForTimeout(300);
  await p.tap("[data-form=editPlan]"); await p.waitForTimeout(300);
  await p.fill("#f_amount", "45000"); await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  let st = await state(p), el = st.contacts.find(c => c.first === "Elena"), o = st.opps.find(x => x.contactId === el.id);
  ok(o.asks[0].amount === 45000 && o.asks[0].status === "Planned", "typed planned-ask edit not saved: " + JSON.stringify(o.asks[0]));
  ok(st.history.some(h => /Planned ask edited .*Amount changed from \$40,000 to \$45,000/.test(h.text)), "planned-ask edit not in History");
  // planned ask, voice: move the date; the reminder task follows
  await ara(p, "show_ask_plan_edit_draft", { contact_name: "Elena Vasquez", plannedDate: "2026-12-15" });
  ok(await p.isVisible("text=Edit planned ask"), "voice planned-ask edit form did not open");
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  st = await state(p); o = st.opps.find(x => x.contactId === el.id);
  ok(o.asks[0].plannedDate === "2026-12-15", "voice planned-ask date not saved");
  const rem = st.tasks.find(k => k.oppId === o.id && /^Make the ask/.test(k.text) && !k.done);
  ok(!rem || rem.due === "2026-12-08", "reminder task did not move with the planned date: " + (rem && rem.due));
  // recorded ask: Ken's is Ask Made, so it can't be edited
  const r = await ara(p, "show_ask_plan_edit_draft", { contact_name: "Ken Ito", amount: 1 });
  ok(r.ok === false && /Chief Gift Officer/.test(r.error), "a recorded ask could be edited: " + JSON.stringify(r).slice(0, 160));
  // meeting, typed: Ruth's latest report
  await tab(p, "Contacts"); await p.tap("text=Abernathy, Ruth"); await p.waitForTimeout(300);
  ok(!(await p.$("main .rowedit[data-form=editInteraction]")), "an interaction row still has its own Edit button");
  await p.tap("main [data-iopen] >> nth=0"); await p.waitForTimeout(300);
  ok(await p.isVisible("#icTitle") && /Held/.test(await p.textContent(".hmodal")), "tapping an interaction row did not open it");
  await p.tap("#icEdit"); await p.waitForTimeout(300); /* Edit inside the opened interaction (Carverhill, Dec 12) */
  await p.fill("#f_summary", "Edited summary for the test."); await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  st = await state(p); const ruth = st.contacts.find(c => c.first === "Ruth");
  ok(st.interactions.some(i => i.contactId === ruth.id && i.summary === "Edited summary for the test."), "typed meeting edit not saved");
  // meeting, voice
  await ara(p, "show_interaction_edit_draft", { contact_name: "Ruth Abernathy", meetingType: "Video call" });
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  st = await state(p);
  ok(st.interactions.some(i => i.contactId === ruth.id && i.summary === "Edited summary for the test." && i.type === "Video call"), "voice meeting edit not saved");
  // task, voice then typed
  await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send the annual report", due: "2026-11-20" }); await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  await ara(p, "show_task_edit_draft", { contact_name: "Ruth Abernathy", which: "annual report", due: "2026-11-27" });
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  st = await state(p); let tk = st.tasks.find(k => k.text === "Send the annual report");
  ok(tk && tk.due === "2026-11-27", "voice task edit not saved: " + JSON.stringify(tk));
  await tab(p, "Tasks"); await p.tap(`[data-form=editTask][data-item="${tk.id}"]`); await p.waitForTimeout(300);
  await p.fill("#f_text", "Send the annual report and a thank-you note"); await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  st = await state(p); tk = st.tasks.find(k => k.id === tk.id);
  ok(tk.text === "Send the annual report and a thank-you note", "typed task edit not saved");
});
test("Carverhill's bug reports 2-5 (Dec 12): New contact in the list heading, email required with the error under the field, the new field order, the info notes, the bug icon on a form, Save above the keyboard", async (p) => {
  await signIn(p); await p.setViewportSize({ width: 402, height: 690 }); await tab(p, "Contacts"); await p.waitForTimeout(300);
  const b = await p.$(".ph .phbtn[data-form=contact]"); ok(b, "New contact is not in the My contacts heading");
  const box = b && await b.boundingBox(); ok(box && box.y + box.height < 690, "New contact is off the screen at 402x690: " + JSON.stringify(box));
  await b.tap(); await p.waitForTimeout(300);
  const order = await p.$$eval("input[id^=f_], select[id^=f_], textarea[id^=f_]", els => els.map(e => e.id.slice(2)));
  const want = ["first", "last", "email", "mobile", "howMet", "capacity", "permEmail", "permCalls", "permText", "ally", "dnc"];
  ok(want.every((k, i) => order.indexOf(k) >= 0 && (i === 0 || order.indexOf(k) > order.indexOf(want[i - 1]))), "the field order is not name, email, mobile, how we met, capacity, tick boxes: " + order.join());
  ok(order.at(-1) === "owner" || order.indexOf("owner") > order.indexOf("dnc"), "Gift officer is not last: " + order.join());
  ok(!(await p.isVisible("text=Must be off")), "the Must be off tag is still there");
  await p.tap(".finfo[data-for=ally]"); await p.waitForTimeout(150);
  ok(await p.isVisible("#info_ally") && !(await p.isChecked("#f_ally")), "the ⓘ didn't show its note, or it ticked the box");
  for (const k of ["capacity", "owner"]) { await p.tap(`.finfo[data-for=${k}]`); await p.waitForTimeout(100); ok(await p.isVisible("#info_" + k), `the ⓘ on ${k} didn't open its note (Carverhill, Dec 12)`); }
  ok(!(await p.inputValue("#f_capacity")), "the capacity ⓘ changed the rating");
  await p.fill("#f_first", "Ana"); await p.fill("#f_last", "Ruiz"); await p.fill("#f_mobile", "(555) 010-0111");
  await p.tap("[data-act=save]"); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.activeElement && document.activeElement.id === "f_email"), "the missing email was not focused");
  const m = await p.$(".fld:has(#f_email) .fmsg"); const mb = m && await m.boundingBox();
  ok(mb && mb.y >= 0 && mb.y < 690 && /Email/.test(await m.textContent()), "the error is not shown on screen at the email field: " + JSON.stringify(mb));
  ok(!(await state(p)).contacts.some(c => c.first === "Ana" && c.last === "Ruiz"), "a contact with no email was saved");
  await p.fill("#f_email", "ana@example.org"); await p.waitForTimeout(100);
  ok(!(await p.$(".fmsg")), "the field error stayed after typing");
  // bug reports only from the + menu (Carverhill, Dec 13: no bug icon at the top of forms); a report opened over the form keeps it
  ok(!(await p.$(".bugx, [data-act=bug]")), "the form still has a bug icon at the top");
  await p.evaluate(() => bugForm()); await p.waitForTimeout(300);
  ok(await p.isVisible("#bugNote") && await p.evaluate(() => V && V.action === "contact"), "the bug report didn't open over the form");
  await p.tap("#modal .hm-x"); await p.waitForTimeout(200);
  ok((await p.inputValue("#f_email")) === "ana@example.org", "closing the bug report lost what was typed");
  // the keyboard: the form fits the visible part of the screen, so Save stays above it
  await p.evaluate(() => { document.documentElement.style.setProperty("--vvh", "380px"); document.documentElement.style.setProperty("--vvt", "0px"); });
  await p.waitForTimeout(100);
  const sb = await p.evaluate(() => { const s = document.querySelector("[data-act=save]"); return s && s.getBoundingClientRect().bottom; });
  ok(sb && sb <= 381, "Save is not above a 380 px visible area: " + sb);
  // Carverhill's iPhone (Dec 12, 10:56 AM): with the keyboard up the heading, notes and Save bar filled the space and hid First name.
  // The keyboard is faked by a shorter visualViewport; the field typed in must sit between the top and Save, at 380 and at 300 px
  for (const H of [380, 300]) for (const id of ["f_first", "f_howMet"]) {
    const r = await p.evaluate(([H, id]) => { Object.defineProperty(visualViewport, "height", { get: () => H, configurable: true }); Object.defineProperty(visualViewport, "offsetTop", { get: () => 0, configurable: true });
      visualViewport.dispatchEvent(new Event("resize")); document.getElementById(id).focus(); return new Promise(res => setTimeout(() => {
        const f = document.getElementById(id).getBoundingClientRect(), s = document.querySelector("[data-act=save]").getBoundingClientRect();
        res({ kbd: document.body.classList.contains("kbd"), top: f.top, bottom: f.bottom, save: s.top, saveBottom: s.bottom }); }, 300)); }, [H, id]);
    ok(r.kbd && r.top >= 0 && r.bottom <= r.save && r.saveBottom <= H + 1, `the ${id} field is not visible above Save with ${H} px above the keyboard: ` + JSON.stringify(r));
  }
});
test("Two Maria Chens (Carverhill, Dec 12): the duplicate check follows the typing (name and email), Save asks once more, and forms opened from a record use that record", async (p) => {
  await signIn(p); await tab(p, "Contacts"); await p.tap(".phbtn"); await p.waitForTimeout(300);
  ok(!(await p.textContent("#dupe")).trim() && !(await p.$("#overlay .sb > .left + #dupe, #overlay .sb > .left ~ #draftForm")) && !(await p.$("#overlay .vh")), "the New contact form still has text boxes at the top (Carverhill, Dec 12): " + await p.textContent("#dupe"));
  await p.fill("#f_first", "Maria"); await p.fill("#f_last", "Chen"); await p.fill("#f_email", "maria.chen@example.org"); await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  ok((await state(p)).contacts.filter(c => c.last === "Chen").length === 1, "the first Maria Chen was not saved");
  await tab(p, "Contacts"); await p.tap(".phbtn"); await p.waitForTimeout(300);
  await p.fill("#f_first", "Maria"); await p.fill("#f_last", "Chen"); await p.waitForTimeout(100);
  ok(/Possible match: Maria Chen \(maria\.chen@example\.org\)/.test(await p.textContent("#dupe")), "the name match didn't show as it was typed: " + await p.textContent("#dupe"));
  await p.fill("#f_first", "M"); await p.fill("#f_last", "C"); await p.fill("#f_email", "MARIA.CHEN@example.org"); await p.waitForTimeout(100);
  ok(/Possible match: Maria Chen/.test(await p.textContent("#dupe")), "the email match didn't show: " + await p.textContent("#dupe"));
  await p.fill("#f_first", "Maria"); await p.fill("#f_last", "Chen");
  await p.tap("[data-act=save]"); await p.waitForTimeout(300);
  ok((await state(p)).contacts.filter(c => c.last === "Chen").length === 1 && (await p.textContent("#overlay [data-act=save]")).trim() === "Save anyway" && await p.isVisible(".fmsg >> text=may already be a contact"), "a likely duplicate was saved on the first tap, or no Save anyway");
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  const st = await state(p), two = st.contacts.filter(c => c.last === "Chen"); ok(two.length === 2, "Save anyway didn't save the second one");
  // on the second Maria's record, every tapped form is for her, never "More than one contact matches"
  for (const a of ["interaction", "task", "editContact"]) {
    const r = await p.evaluate(([a, id]) => { V = null; renderOverlay(); document.querySelectorAll("#toastHost > *").forEach(t => t.remove()); S.sel.contact = id; go("contact"); openForm(a, id); return { action: V && V.action, who: V && V.target && V.target.contact && V.target.contact.id, toast: document.getElementById("toastHost").textContent }; }, [a, two[1].id]);
    ok(r.who === two[1].id && !/More than one/.test(r.toast), `${a} from the second Maria's record: ` + JSON.stringify(r));
  }
  await p.evaluate(() => { V = null; renderOverlay(); }); await p.waitForTimeout(200);
  const dl = await p.textContent(".kv"); ok(/Do Not ContactNo/.test(dl) && /How we metNot given/.test(dl), "Details lacks the Do Not Contact row or Not given: " + dl);
});
test("Manny Smith (Carverhill, Dec 12): a next step logged before the opportunity existed moves onto it when it is created, and shows under its Next steps", async (p) => {
  await signIn(p); await tab(p, "Contacts"); await p.tap(".phbtn"); await p.waitForTimeout(300);
  await p.fill("#f_first", "Manny"); await p.fill("#f_last", "Smith"); await p.fill("#f_email", "manny.smith@example.org");
  await p.selectOption("#f_capacity", { index: 2 }); await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  const cid = (await state(p)).contacts.find(c => c.last === "Smith").id;
  await p.evaluate((id) => openForm("interaction", id), cid); await p.waitForTimeout(300);
  await p.fill("#f_subject", "Coffee with Manny"); await p.selectOption("#f_meetingType", { label: "In person" }); await p.check("#f_substantive");
  await p.selectOption("#f_outcome", { label: "Interested, continue cultivation" }); await p.fill("#f_nextStep", "Send the Idaho brief"); await p.fill("#f_nextDue", "2026-12-31");
  await p.tap("#overlay [data-act=save]"); await p.waitForTimeout(400);
  ok((await state(p)).tasks.some(k => k.contactId === cid && k.text === "Send the Idaho brief" && !k.oppId), "the next step was not saved on the contact");
  await p.evaluate((id) => openForm("opportunity", id), cid); await p.waitForTimeout(300); await p.tap("#overlay [data-act=save]"); await p.waitForTimeout(500);
  const st = await state(p), o = st.opps.find(x => x.contactId === cid), k = st.tasks.find(x => x.text === "Send the Idaho brief");
  ok(o && k.oppId === o.id, "the open task did not move onto the new opportunity: " + JSON.stringify(k));
  const panel = await p.evaluate(() => [...document.querySelectorAll("main section")].find(s => /Next steps/.test(s.textContent)).textContent);
  ok(/Send the Idaho brief/.test(panel) && /1 open/.test(panel), "the opportunity's Next steps doesn't show it: " + panel);
  await p.evaluate((id) => { S.sel.contact = id; go("contact"); }, cid); await p.waitForTimeout(200);
  ok(/Send the Idaho brief/.test(await p.textContent("main")), "the task left the contact's record");
  // a phone that already has Manny's opportunity and the stranded task: the data upgrade moves it
  const up = await p.evaluate((id) => { const st = JSON.parse(JSON.stringify(S)); st.tasks.forEach(k => { if (k.contactId === id) k.oppId = null; }); MIGRATIONS[11](st); const o = st.opps.find(x => x.contactId === id); return st.tasks.filter(k => k.contactId === id).every(k => k.oppId === o.id); }, cid);
  ok(up, "the data upgrade did not move the stranded task onto the open opportunity");
});
test("Contact form: Texting permission source shows only while Texting permitted is ticked", async (p) => {
  await signIn(p);
  await ara(p, "show_contact_draft", { first: "Lee", last: "Park", email: "lee.park@example.org" });
  ok(!(await p.$("#f_permSource")), "the permission source showed with texting off");
  await p.check("#f_permText"); await p.waitForTimeout(200);
  ok(await p.$("#f_permSource"), "ticking Texting permitted did not show the permission source");
  await p.fill("#f_permSource", "Told Dana at the town hall");
  await p.uncheck("#f_permText"); await p.waitForTimeout(200);
  ok(!(await p.$("#f_permSource")), "unticking Texting permitted did not hide the permission source");
  await p.check("#f_permText"); await p.waitForTimeout(200);
  ok((await p.inputValue("#f_permSource")) === "Told Dana at the town hall", "the typed source was lost when texting was toggled");
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  const c = (await state(p)).contacts.find(x => x.first === "Lee" && x.last === "Park");
  ok(c && c.permText && c.permSource === "Told Dana at the town hall", "the source was not saved");
  ok(/Texting permission source: Told Dana/.test(await p.textContent("body")), "the record does not show the texting permission source");
});

test("Check this shows on a spoken email, never on a typed one (Carverhill, Dec 11)", async (p) => {
  await signIn(p); await p.waitForFunction(() => G.live, null, { timeout: 8000 }); await p.evaluate(() => { G.hands = false; paintCall(); });
  await said(p, "Add Lee Park, lee at example dot org.");
  await ara(p, "show_contact_draft", { first: "Lee", last: "Park", email: "lee@example.org" });
  ok(/Spoken addresses/.test(await p.textContent("#overlay")), "a spoken email has no Check this note");
});
test("Check this on a date Ara worked out from the officer's words, not on one said outright (Carverhill, Dec 11)", async (p) => {
  await signIn(p); await p.waitForFunction(() => G.live, null, { timeout: 8000 }); await p.evaluate(() => { G.hands = false; paintCall(); });
  const d = await p.evaluate(() => addDays(todayISO(), 7));
  await said(p, "Log coffee with Ken Ito next week, same day."); await ara(p, "show_meeting_draft", { contact_name: "Ken Ito", title: "Coffee with Ken", date: d });
  ok(/Worked out from what you said/.test(await p.textContent("#overlay")), "a date worked out from 'next week' has no Check this note");
  await said(p, "Make it December 30th."); await ara(p, "show_meeting_draft", { contact_name: "Ken Ito", title: "Coffee with Ken", date: "2026-12-30" });
  ok(!/Worked out from what you said/.test(await p.textContent("#overlay")), "a date said outright still has the Check this note");
});
};
