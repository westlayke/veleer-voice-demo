// Plan v1.2 items 1-3 (Kip's round 2, Dec 16 2026, agreed by Carverhill's tester Kip and Claude): a yes that carries a change is a correction,
// a role or permission no tool gave Ara is cut (honest limits are not), one team pass per question, and "undo" undoes the last save however it was made.
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));

  test("Round 2 (Dec 16): a yes that carries a change is a correction, never a save", async (p) => {
    await signIn(p);
    const k = await p.evaluate(() => ["Yes, and add three installments, quarterly.", "Yes, but make it $20,000.", "Yes, with the date March 3.", "Yes, save it.", "Yes please.", "Yes, that's right.", "Yeah, go ahead.", "Okay, thanks.", "Yes, just save it."].map(t => readTurn(t)));
    const echo = await p.evaluate(() => { G.lastBot = "Just to be sure, the amount is $5,000. Is that right?"; const k = readTurn("Yes, that's 5,000."); G.lastBot = ""; return k; });
    ok(echo === "yes", "a yes that repeats the amount asked about wasn't a yes: " + echo);
    ok(k.slice(0, 3).every(x => x === "correction"), "a yes with a change wasn't a correction: " + k.join(", "));
    ok(k.slice(3).every(x => x === "yes"), "a plain yes became something else: " + k.join(", "));
    await live(p);
    await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the gala photos", due: "2027-01-15" });
    await said(p, "Yes, and make it due January 20."); await p.waitForTimeout(400);
    ok(!(await p.evaluate(() => window.__demo.state.tasks.some(t => t.text === "Send Ruth the gala photos"))), "the yes with a change saved the form");
    const r = await ara(p, "save_form", { confirmed: true });
    ok(r.ok === false || r.read_back, "save_form after a yes with a change saved: " + JSON.stringify(r).slice(0, 300));
    ok(!(await p.evaluate(() => window.__demo.state.tasks.some(t => t.text === "Send Ruth the gala photos"))), "Ara's save_form saved it without the change");
  });

  test("Round 2 (Dec 16): a role or permission no tool gave Ara is cut; honest limits are not", async (p) => {
    await signIn(p); await live(p);
    for (const line of ["I can't hear you very well.", "The date has to be today or earlier.", "It needs a reason before I can save it.", "Did she give permission to receive texts?"]) {
      await p.evaluate(() => { G.asked = false; G.createAt = 0; G.ruleToolAt = 0; });
      await p.says(line); await p.waitForTimeout(150);
    }
    ok(!/named a role or permission/.test(await p.log()), "an honest line was cut: " + (await p.log()).slice(-300));
    await p.evaluate(() => { G.asked = false; G.createAt = 0; G.ruleToolAt = 0; });
    await p.says("Only the Chief Gift Officer or an administrator can correct a recorded pledge."); await p.waitForTimeout(200);
    ok(/named a role or permission no tool gave her/.test(await p.log()), "the invented role wasn't cut: " + (await p.log()).slice(-300));
    ok(await p.evaluate(() => /get_process_faq/.test(G.qGuide || "") || __sent.some(s => s.includes("Look it up with get_process_faq"))), "Ara wasn't told to look it up");
    // with an FAQ answer in this turn, the same words are hers to say
    await p.evaluate(() => { G.ruleToolAt = Date.now(); G.asked = false; G.createAt = 0; });
    const before = (await p.log()).match(/named a role or permission/g).length;
    await p.says("Only the Chief Gift Officer or an administrator can edit saved money."); await p.waitForTimeout(200);
    ok((await p.log()).match(/named a role or permission/g).length === before, "a rule from the FAQ was cut");
  });

  test("Round 2 (Dec 16): the same question is passed to the team once per call", async (p) => {
    await signIn(p); await live(p);
    await ara(p, "pass_question_to_team", { question: "Ara said only the CGO can correct a pledge; is that right?" });
    const r = await ara(p, "pass_question_to_team", { question: "Ara said only the CGO can correct a pledge. Is that right?" });
    ok(r.already, "the second pass wasn't refused: " + JSON.stringify(r));
  });

  test("Round 2 (Dec 16): \"Undo\" undoes the last save even when it wasn't hands-free (T7)", async (p) => {
    await signIn(p); await live(p);
    await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the annual report", due: "2027-01-15" }); await said(p, "Yes, save it."); await p.waitForTimeout(400);
    ok(await p.evaluate(() => window.__demo.state.tasks.some(t => t.text === "Send Ruth the annual report")), "the task wasn't saved");
    await p.evaluate(() => { G.lastSave.hf = false; });
    await said(p, "Undo."); await p.waitForTimeout(300);
    ok(!(await p.evaluate(() => window.__demo.state.tasks.some(t => t.text === "Send Ruth the annual report"))), "\"Undo\" didn't undo a save that wasn't hands-free: " + (await p.log()).slice(-300));
    await p.evaluate(() => { G.lastSave = { at: Date.now(), action: "pledge", ids: {}, inCall: true }; });
    const r2 = await ara(p, "get_process_faq", { question: "Can I correct the pledge I just recorded?" });
    ok(/undone by saying \\"undo\\"/.test(JSON.stringify(r2)), "the FAQ answer didn't offer the undo first: " + JSON.stringify(r2).slice(0, 300));
  });
};
