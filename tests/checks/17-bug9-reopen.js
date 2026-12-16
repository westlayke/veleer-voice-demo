// Bug 9 (Tiffany, Dec 16 2026, fixed on Carverhill's go): Declined picked for a counter closed Ken Ito's opportunity as lost, with
// the counter amount typed as the reason. Now: a number-only reason is refused, a tapped Declined asks for one more tap, and Reopen undoes Closed Lost
module.exports = ({ test, ok, signIn, state }) => {
  const err = (p) => p.evaluate(() => { const b = document.getElementById("draftErr"); return b && !b.hidden ? b.textContent : ""; });
  const tapSave = async (p) => { await p.tap("[data-act=save]"); await p.waitForTimeout(350); };
  const ken = (st) => st.opps.find(o => o.name.startsWith("Ito, Ken"));
  const openResponse = (p) => p.evaluate(() => { const c = S.contacts.find(x => x.first === "Ken"); openForm("response", c.id); });

  test("Bug 9 (Tiffany, Dec 16): Declined refuses a reason that is only an amount and asks once more before closing as lost", async (p) => {
    await signIn(p); await openResponse(p);
    await p.selectOption("#f_response", "Declined"); await p.waitForTimeout(150);
    await p.fill("#f_lostReason", "20000"); await tapSave(p);
    ok(/looks like an amount/.test(await err(p)) && ken(await state(p)).stage === "Ask Made", "a number-only reason saved: " + await err(p));
    await p.fill("#f_lostReason", "Not a priority this year"); await tapSave(p);
    ok(/Tap Close as lost/.test(await err(p)) && await p.textContent("[data-act=save]") === "Close as lost" && ken(await state(p)).stage === "Ask Made", "Declined saved on the first tap");
    await p.selectOption("#f_response", "Countered"); await p.waitForTimeout(150);
    ok(await p.textContent("[data-act=save]") !== "Close as lost", "the button kept Close as lost after switching to Countered");
    await p.selectOption("#f_response", "Declined"); await p.waitForTimeout(150); await tapSave(p);
    ok(ken(await state(p)).stage === "Ask Made", "switching back to Declined skipped the check");
    await tapSave(p); const o = ken(await state(p));
    ok(o.stage === "Closed" && o.closed === "Lost" && o.reopenTo && o.reopenTo.stage === "Ask Made", "the second tap didn't close it as lost: " + JSON.stringify(o.reopenTo));
  });

  test("Bug 9 (Tiffany, Dec 16): Reopen puts a declined Closed Lost back at Ask Made with its ask and tasks, and Countered can then be recorded", async (p) => {
    await signIn(p);
    const id = await p.evaluate(() => { const c = S.contacts.find(x => x.first === "Ken"), o = openOpp(c.id), a = latestAsk(o);
      Object.assign(a, { status: "Declined", response: "Declined", reason: "20000" }); closeLost(o, "20000", todayISO()); save(); render(); return o.id; });
    let st = await state(p); ok(st.tasks.every(k => k.oppId !== id || k.done), "the close left a task open");
    const menu = await p.evaluate((id) => { const c = S.contacts.find(x => x.first === "Ken"); return resolveTarget("reopen", "", { contact: c, id }).error || ""; }, id);
    ok(!menu, "Reopen is refused: " + menu);
    await p.evaluate((id) => { const c = S.contacts.find(x => x.first === "Ken"); openForm("reopen", c.id, id); }, id);
    await tapSave(p); ok(/Reason/.test(await err(p)) || await p.locator(".fmsg").count() > 0, "Reopen saved without a reason");
    await p.fill("#f_reason", "Picked Declined by mistake: he countered at $20,000"); await tapSave(p);
    st = await state(p); const o = ken(st), a = o.asks[0];
    ok(o.stage === "Ask Made" && !o.closed && !o.lostReason && !o.reopenTo, "not back at Ask Made: " + o.stage);
    ok(a.status === "Made" && a.response === "Awaiting" && !a.reason, "the ask isn't waiting for its answer: " + JSON.stringify(a));
    ok(st.tasks.some(k => k.oppId === id && !k.done && /Check on the answer/.test(k.text)), "the check-on-the-answer task wasn't reopened");
    ok(st.history.some(h => /^Reopened by .* at Ask Made \(was Closed Lost: 20000\): Picked Declined/.test(h.text)), "History has no Reopened line");
    await openResponse(p); await p.selectOption("#f_response", "Countered"); await p.waitForTimeout(150);
    await p.fill("#f_agreedAmount", "20000"); if (await p.$("#f_nextStep")) { await p.fill("#f_nextStep", "Send the pledge form"); await p.fill("#f_nextDue", await p.evaluate(() => addDays(todayISO(), 7))); }
    await tapSave(p); const k = ken(await state(p));
    ok(k.stage === "Ask Made" && k.asks.some(x => x.status === "Countered"), "Countered couldn't be recorded after Reopen: " + await err(p));
  });

  test("Bug 9 (Tiffany, Dec 16): Reopen is only for Closed Lost, waits while another opportunity is open, and old closes reopen from their asks", async (p) => {
    await signIn(p);
    const r = await p.evaluate(() => { const c = S.contacts.find(x => x.first === "Ken"), o = openOpp(c.id), why = (id) => resolveTarget("reopen", "", { contact: c, id }).error || "";
      const openErr = why(o.id); closeLost(o, "Timing", todayISO()); delete o.reopenTo; /* closed before Dec 16: no record of the stage */
      const other = { id: uid(), contactId: c.id, name: "Ito, Ken - 2027", stage: "Qualification", asks: [] }; S.opps.push(other);
      const busy = why(o.id); S.opps.splice(S.opps.indexOf(other), 1); reopenOpp(o);
      return { openErr, busy, stage: o.stage }; });
    ok(/Only a Closed Lost/.test(r.openErr), "an open opportunity offered Reopen");
    ok(/already has an open opportunity/.test(r.busy), "Reopen allowed beside another open opportunity");
    ok(r.stage === "Ask Made", "an old close didn't reopen from its asks: " + r.stage);
  });
};
