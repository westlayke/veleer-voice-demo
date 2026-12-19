// O1 __refuseHanded (Kip None Step 1, 361310a9-mxtojblw; Kip's OK Dec 19 6:06 AM ET): a draft call on the old picture right after a save by words
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const saveThenStale = async (p, text) => {
    await p.evaluate(() => { V = null; G.saveCheck = null; G.hfYesAt = 0; G.lastSave = null; }); await said(p, `Add a task for Ruth Abernathy: ${text}, due December 30.`);
    await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text, due: "2026-12-30" }); await p.waitForTimeout(150);
    await p.evaluate(() => { if (V && !G.saveCheck) hfSave("t", { confirmed: false }); });
    const rb = await p.evaluate(() => { const w = checkNow("sayWatch"); return w && w.q; }); if (rb) { await p.says(rb); await p.waitForTimeout(200); }
    await said(p, "Yes."); await p.waitForTimeout(200);
    const sl = await p.evaluate(() => { const w = checkNow("sayWatch"); return w && w.q; });
    const r = await ara(p, "show_contact_draft", { first: "Ruth", last: "Abernathy", email: "ruth@example.org" }); /* Ara on the old picture */
    if (sl) { await p.says(sl); await p.waitForTimeout(1200); }
    return { sl, r: JSON.stringify(r) }; };

  test("O1 (__refuseHanded on, None): a draft call refused right after a save by words carries the handed save line; off, \"offer the form\" as before", async (p) => {
    await p.evaluate(() => { window.__scripted = "none"; }).catch(() => {}); await signIn(p); await live(p);
    await p.evaluate(() => { window.__scripted = "none"; window.__refuseHanded = ""; });
    const on = await saveThenStale(p, "Send Ruth the gala invitation");
    ok(on.sl && on.r.includes(on.sl.slice(0, 40)) && /app has just saved and closed it/.test(on.r) && !/Offer it in one short question/.test(on.r) && /refusal carries the line just handed/.test(await p.log()), "toggle on: " + JSON.stringify(on).slice(0, 800));
    await p.evaluate(() => { window.__refuseHanded = "off"; });
    const off = await saveThenStale(p, "Call Ruth about the gala");
    ok(/Offer it in one short question/.test(off.r) && !off.r.includes((off.sl || "zzzz").slice(0, 40)), "toggle off changed: " + off.r.slice(0, 500));
    await p.evaluate(() => { window.__scripted = "all"; window.__refuseHanded = ""; });
  });
};
