// Voice fix plan v1.6.3 (Kip None T7 62abb975-mxtc2m89 and named undo 4308980f-mxt9mh7y, Dec 18 2026; agreed by Kip 2:26 PM ET): behind window.__undoSay
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const saveTask = async (p, text) => { await p.evaluate(() => { V = null; G.saveCheck = null; G.hfYesAt = 0; G.lastSave = null; }); await said(p, `Add a task for Ruth Abernathy: ${text}, due December 30.`);
    await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text, due: "2026-12-30" }); await p.waitForTimeout(150);
    await p.evaluate(() => { if (V && !G.saveCheck) hfSave("t", { confirmed: false }); });
    const rb = await p.evaluate(() => { const w = checkNow("sayWatch"); return w && w.q; }); /* None: Ara says the read-back herself first */
    if (rb) { await p.says(rb); await p.waitForTimeout(200); }
    await said(p, "Yes."); await p.waitForTimeout(300);
    return p.evaluate((text) => window.__demo.state.tasks.some(t => t.text === text), text); };
  const told = (p) => p.evaluate(() => __sent.some(s => /The app has already undone it/.test(s)) || !!(G.forced && /The app has already undone it/.test(G.forced.then || "")));

  test("v1.6.3 (__undoSay on): after an undo the app carried out, Ara is told it's done (None: the handed line; All: the named undo's follow-up); off, as before", async (p) => {
    await signIn(p); await live(p);
    const run = async (mode, on, text, words) => { await p.evaluate(([mode, on]) => { window.__scripted = mode; window.__undoSay = on ? "on" : ""; window.__noAutoForce = true; }, [mode, on]);
      ok(await saveTask(p, text), `${mode}: task not saved: ` + (await p.log()).slice(-300));
      await p.evaluate(() => { __sent.length = 0; G.forced = null; G.pendingForce = null; }); await said(p, words); await p.waitForTimeout(400); /* __handedKeep (None, on by default): up to 2 s hold for the service's own reply, which this stand-in never sends */
      await p.waitForFunction(() => __sent.some(s => /The app has already undone it/.test(s)) || !!(G.forced && /The app has already undone it/.test(G.forced.then || "")), null, { timeout: 3000 }).catch(() => {});
      const gone = await p.evaluate((text) => !window.__demo.state.tasks.some(t => t.text === text), text);
      return { gone, told: await told(p) }; };
    const noneOn = await run("none", true, "Send Ruth the gala invitation", "Undo that.");
    ok(noneOn.gone && noneOn.told, "None, toggle on: " + JSON.stringify(noneOn) + (await p.log()).slice(-300));
    const allOn = await run("all", true, "Call Ruth about the gala", "Can you please undo the last action on Ruth Abernathy's task?");
    ok(allOn.gone && allOn.told, "All named, toggle on: " + JSON.stringify(allOn) + (await p.log()).slice(-300));
    const noneOff = await run("none", false, "Mail Ruth the gala program", "Undo that.");
    ok(noneOff.gone && !noneOff.told, "None, toggle off: " + JSON.stringify(noneOff));
    await p.evaluate(() => { window.__scripted = "all"; window.__undoSay = ""; window.__noAutoForce = false; });
  });
};
