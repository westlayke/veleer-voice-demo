// Kip's keyboard-trial findings, Dec 16 2026 (fixed on Carverhill's go): the trial link, the shape checks on forms, the pledge's First due,
// odd dates, closing an opportunity, the next opportunity after a close, a move back withdrawn, the report on a past meeting, Undo in History
module.exports = ({ test, ok, fresh, signIn, state }) => {
  const S = (p, fn, arg) => p.evaluate(fn, arg);
  const open = (p, action, first, pre) => S(p, ([action, first, pre]) => { const c = window.__demo.state.contacts.find(x => x.first === first); openForm(action, c && c.id, null, pre); }, [action, first, pre || null]);
  const typeIn = async (p, vals) => { for (const [k, v] of Object.entries(vals)) await p.fill("#f_" + k, v); };
  const tapSave = async (p) => { await p.tap("[data-act=save]"); await p.waitForTimeout(350); };
  const err = (p) => p.evaluate(() => { const b = document.getElementById("draftErr"); return b && !b.hidden ? b.textContent : ""; });

  test("Kip, Dec 16: the keyboard trial link turns voice off and keeps it, by # or by ?", async (p0) => {
    for (const end of ["#keyboard", "?keyboard"]) {
      const p = await fresh("preview-flow.html" + end);
      ok(await p.evaluate(() => S.settings.voiceOff && JSON.parse(localStorage.getItem(KEY)).settings.voiceOff === true), `${end} didn't save voice off`);
      ok(await p.evaluate(() => !/keyboard/.test(location.href)), `${end} stayed in the address`);
      await p.context().close();
    }
  });

  test("Kip, Dec 16: New contact checks email, mobile and name length, marks every missing field and hides voice words with voice off", async (p) => {
    await signIn(p); await p.evaluate(() => { S.settings.voiceOff = true; });
    await open(p, "contact"); ok(!(await p.textContent("#overlay")).includes("Voice ticks"), "voice words show with voice off");
    await tapSave(p); ok(await p.locator(".fmsg").count() >= 3, "not every missing field is marked");
    await typeIn(p, { first: "Zoë", last: "O'Brien-Núñez", email: "maria", mobile: "123" }); await tapSave(p);
    ok(/email address/.test(await err(p)), "a bad email saved: " + await err(p));
    await p.fill("#f_email", "zoe@example.org"); await tapSave(p); ok(/mobile number/.test(await err(p)), "a bad mobile saved");
    await p.fill("#f_mobile", "(555) 010-0177"); await p.fill("#f_last", "X".repeat(51)); await tapSave(p); ok(/50 characters/.test(await err(p)), "a long name saved");
    await p.fill("#f_last", "O'Brien-Núñez"); await tapSave(p);
    ok((await state(p)).contacts.some(c => c.last === "O'Brien-Núñez" && c.mobile === "(555) 010-0177"), "a good contact didn't save");
  });

  test("Kip, Dec 16: amounts refuse a minus sign, a third decimal and over $100 million; cents show; odd dates are asked about once", async (p) => {
    await signIn(p);
    await open(p, "plan", "Priya"); await p.selectOption("#f_fund", { index: 1 }); await p.waitForTimeout(150);
    if (await p.$eval("#f_campaign", el => !el.value)) await p.selectOption("#f_campaign", { index: 1 });
    await p.fill("#f_plannedDate", await p.evaluate(() => addDays(todayISO(), 7)));
    for (const [v, re] of [["-500", /negative/], ["25000.555", /2 numbers/], ["1000000000000", /over \$100,000,000/]]) { await p.fill("#f_amount", v); await tapSave(p); ok(re.test(await err(p)), `${v} saved: ` + await err(p)); }
    await p.fill("#f_amount", "25000.50"); await p.fill("#f_plannedDate", "2099-06-01"); await tapSave(p);
    ok(/Is that right\?/.test(await err(p)), "a date in 2099 saved without a word");
    await tapSave(p); const st = await state(p), o = st.opps.find(o => o.asks.some(a => a.plannedDate === "2099-06-01"));
    ok(o && o.asks[0].amount === 25000.5, "the second Save didn't keep the date and the cents");
    ok((await p.textContent("#app")).includes("$25,000.50"), "the cents don't show");
  });

  test("Kip, Dec 16: Record pledge's First due isn't rebuilt while typed; 0 installments is refused", async (p) => {
    await signIn(p);
    const name = await p.evaluate(() => { const o = S.opps.find(o => o.stage !== "Closed"); o.stage = "Ask Made"; o.asks = [{ fund: "National C3", campaign: "National", amount: 9000, askType: "Pledge", status: "Accepted", plannedDate: todayISO(), askedOn: todayISO() }]; save(); return contactById(o.contactId).first; });
    await open(p, "pledge", name);
    await p.selectOption("#f_frequency", "Annual"); await p.waitForTimeout(150);
    await p.evaluate(() => { window.__fd = document.getElementById("f_firstDue"); });
    await p.fill("#f_firstDue", "0002-01-15"); await p.waitForTimeout(100);
    ok(await p.evaluate(() => window.__fd === document.getElementById("f_firstDue")), "First due was rebuilt by a change");
    await p.fill("#f_firstDue", await p.evaluate(() => addDays(todayISO(), 30)));
    await p.fill("#f_installments", "0"); await tapSave(p); ok(/whole number from 1/.test(await err(p)), "0 installments saved");
  });

  test("Kip, Dec 16: closing ends tasks and marks a planned ask Not made; the next opportunity waits for a substantive interaction", async (p) => {
    await signIn(p);
    await open(p, "closeLost", "Elena"); await p.selectOption("#f_lostReason", { index: 1 }); await tapSave(p);
    let st = await state(p); const el = st.contacts.find(c => c.first === "Elena"), lost = st.opps.find(o => o.contactId === el.id);
    ok(lost.closed === "Lost" && lost.asks[0].status === "Not made", "the planned ask stayed " + lost.asks[0].status);
    ok(!st.tasks.some(k => k.oppId === lost.id && !k.done), "tasks stayed open after Closed Lost");
    ok(await p.evaluate((id) => !oppReady(contactById(id)) && /Closed/.test(oppPill(contactById(id))), el.id), "Ready for opportunity right after the close");
    await p.evaluate((id) => { S.interactions.unshift({ id: uid(), contactId: id, date: todayISO(), type: "Phone call", substantive: true, summary: "x" }); }, el.id);
    ok(await p.evaluate((id) => oppReady(contactById(id)), el.id), "a substantive interaction after the close didn't make them ready");
  });

  test("Kip, Dec 16: recording a pledge withdraws a pending move back; Closed Won ends the open tasks", async (p) => {
    await signIn(p);
    const oid = await p.evaluate(() => { const o = S.opps.find(o => o.stage !== "Closed"); o.stage = "Ask Made"; o.asks = [{ fund: "National C3", campaign: "National", amount: 9000, askType: "Pledge", status: "Accepted", plannedDate: todayISO(), askedOn: todayISO() }];
      o.stageBack = { from: "Ask Made", to: "Ask Planning", reason: "x", on: todayISO() }; S.tasks.unshift({ id: uid(), contactId: o.contactId, oppId: o.id, text: "Send the proposal", due: todayISO(), done: false }); save(); return o.id; });
    const c = await p.evaluate((id) => contactById(S.opps.find(o => o.id === id).contactId).first, oid);
    await open(p, "pledge", c); await p.fill("#f_firstDue", await p.evaluate(() => addDays(todayISO(), 30))); await p.selectOption("#f_confirmedBy", { index: 1 }); await tapSave(p);
    let st = await state(p), o = st.opps.find(x => x.id === oid);
    ok(o.stage === "Commitment" && !o.stageBack && st.history.some(h => /Move back to Ask Planning withdrawn/.test(h.text)), "the move back wasn't withdrawn: " + o.stage);
    await open(p, "gift", c); await tapSave(p); st = await state(p);
    ok(st.opps.find(x => x.id === oid).closed === "Won" && !st.tasks.some(k => k.oppId === oid && !k.done), "tasks stayed open after Closed Won");
  });

  test("Kip, Dec 16: a past meeting's report goes on the opportunity open that day; Undo leaves a line in History; Esc closes a form", async (p) => {
    await signIn(p);
    await open(p, "closeLost", "Elena"); await p.selectOption("#f_lostReason", { index: 1 }); await tapSave(p);
    const m = await p.evaluate(() => { const c = S.contacts.find(x => x.first === "Elena"); return S.meetings.find(x => x.contactId === c.id && needsNotes(x)); });
    await p.evaluate((m) => openForm("interaction", m.contactId, null, { meetingId: m.id, date: m.date, meetingType: m.type, subject: m.title, status: "Held" }), m);
    await p.selectOption("#f_outcome", { index: 1 }); await tapSave(p);
    let st = await state(p); const lost = st.opps.find(o => o.contactId === m.contactId);
    ok(st.interactions[0].oppId === lost.id, "the report isn't on the opportunity open on the meeting's day");
    await p.tap("#undoBtn"); await p.waitForTimeout(200); st = await state(p);
    ok(st.history[0].text === "Undone: Interaction report saved", "Undo left no line in History: " + st.history[0].text);
    await open(p, "task", "Ruth"); await p.keyboard.press("Escape"); await p.waitForTimeout(150);
    ok(await p.evaluate(() => !V), "Esc didn't close an untouched form");
  });

  test("Kip, Dec 16: the pipeline says how many have no potential; Past activities show the subject", async (p) => {
    await signIn(p);
    await p.evaluate(() => { S.opps.find(o => o.stage !== "Closed").potential = null; save(); go("home"); });
    ok(/not estimated/.test(await p.textContent("#app")), "the pipeline doesn't say some have no potential");
    await p.evaluate(() => { const c = S.contacts[0]; S.interactions.unshift({ id: uid(), contactId: c.id, date: todayISO(), type: "In person", subject: "Breakfast at the Grill", summary: "x" }); S.sel.contact = c.id; window.__subj = "Breakfast at the Grill"; go("contact"); S.cTab = "activities"; render(); });
    ok(await p.evaluate(() => document.getElementById("app").textContent.includes(window.__subj)), "the subject doesn't show");
  });
};
