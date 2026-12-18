// Voice fix plan v1.5.1 (Pat #50 on v1.5, Kip's audit Dec 17 2026 7:01 PM ET): the quiet hang-up after a save, a read-back cut by a line drop,
// and the Interaction report opened again by the saving turn's own words (Bug A) or by the save line before a next-step offer (Bug B).
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));

  test("v1.5.1 edge 1 (Pat #50 3#5, 6#5): an app line after the hang-up question calls it off; a confirmed goodbye stands", async (p) => {
    await signIn(p); await live(p);
    const r = await p.evaluate(() => { idleStart(); const asked = G.idleEnding && !!G.idleAsked; forceSay("Interaction report saved for Jordan. Do you want to do that now, yes or no?");
      const off = !G.idleEnding && !G.idleAsked && !G.idleAt; G.idleEnding = true; G.goodbye = true; forceSay("Something else."); const bye = G.idleEnding && G.goodbye; cancelIdle(true);
      return { asked, off, bye, clear: !G.idleEnding && !G.goodbye }; });
    ok(r.asked && r.off && r.bye && r.clear, "hang-up state: " + JSON.stringify(r));
  });

  test("v1.5.1 edge 1, None: a handed form question calls the hang-up question off", async (p) => {
    await p.evaluate(() => { window.__scripted = "none"; });
    await signIn(p); await live(p);
    await said(p, "Add a task to call Ruth Abernathy.");
    await p.evaluate(() => idleStart());
    await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Call Ruth" });
    ok(await p.evaluate(() => !G.idleEnding && !G.idleAsked), "the hang-up question survived a handed form line");
  });

  test("v1.5.1 edge 2 (Pat #50 1#1): a line drop during the read-back: a yes brings the whole read-back again, the yes after it saves", async (p) => {
    await signIn(p); await live(p);
    await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the spring invitation", due: "2026-12-30" });
    const r = await p.evaluate(() => { G.lastLine = { at: Date.now(), text: "What's the task?", heardN: G.heardN || 0 }; rbLineCut("the line dropped"); return { cut: !!G.saveCheck.cutAt, where: formPosition().where, replay: G.saveCheck.replay }; });
    ok(r.cut && /cut off/.test(r.where) && /^Task for|Send Ruth the spring invitation/.test(r.replay) && /\?$/.test(r.replay), "drop mark: " + JSON.stringify(r));
    await said(p, "Yes."); await p.waitForTimeout(300);
    ok(!(await p.evaluate(() => window.__demo.state.tasks.some(t => t.text === "Send Ruth the spring invitation"))), "a yes to an unheard read-back saved it");
    await p.evaluate(() => { G.hfYesAt = 0; G.lastBot = G.saveCheck.replay; recent("Ara", G.lastBot); G.playHead = 0; G.lastLine = { at: Date.now(), text: G.lastBot }; rbTalkOver(); });
    await said(p, "Yes."); await p.waitForTimeout(400);
    ok(await p.evaluate(() => window.__demo.state.tasks.some(t => t.text === "Send Ruth the spring invitation")), "the yes after the read-back was heard didn't save: " + (await p.log()).slice(-300));
  });

  test("v1.5.1 edge 2: a read-back heard to its end is not marked cut by a later drop", async (p) => {
    await signIn(p); await live(p);
    await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the spring invitation", due: "2026-12-30" });
    const cut = await p.evaluate(() => { G.playHead = 0; G.lastLine = { at: Date.now(), text: readbackLine(), heardN: G.heardN || 0 }; rbLineCut("the line dropped"); return !!G.saveCheck.cutAt; });
    ok(!cut, "a heard read-back was marked cut");
  });

  test("v1.5.1 Bugs A and B (Pat #50): the saving turn's own words and the save line before a next-step offer don't reopen the Interaction report", async (p) => {
    await signIn(p); await live(p);
    const r = await p.evaluate(() => {
      const push = (t) => { (G.recent = G.recent || []).push("Officer: " + t); G.heardN = (G.heardN || 0) + 1; };
      push("Yes. Call him on Friday about the donation."); G.lastSaved = { at: Date.now(), action: "interaction", n: G.heardN, nextLine: "The next step in the process is to confirm Jordan's move to Cultivation. Do you want to do that now, yes or no?" };
      const a = formAskedFor("interaction");
      G.recent.push("App: Sounds like a good meeting! Interaction report saved for Jordan. The next step in the process is to confirm Jordan's move to Cultivation. Do you want to do that now, yes or no?"); push("Yes.");
      const b = formAskedFor("interaction"), cult = formAskedFor("cultivate");
      push("Yes. Now log another interaction for Bob."); G.lastSaved = { at: Date.now(), action: "interaction", n: G.heardN }; const another = formAskedFor("interaction");
      return { a, b, cult, another }; });
    ok(!r.a && !r.b && r.cult && r.another, "formAskedFor: " + JSON.stringify(r));
  });
};
