// Plan v1.2 items 7-10 (Kip's round 2, Dec 16 2026): tap-only actions get the tap answer in more phrasings, no stray "do that now?" is chased,
// the counter amount is asked by voice too, and words inside a task's own text are not its due date.
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));

  test("Round 2 forms (Dec 16): participant and move-back questions get the tap answer, not \"not covered\"", async (p) => {
    await signIn(p);
    const hits = await p.evaluate(() => ["Can I add a participant?", "How do I add a participant?", "Add Mei to Ken's opportunity.", "Add Mei Ito as a participant.", "Move it back a stage.", "Can we go back a stage?", "Move Ken back to Ask Planning.", "Put it in the previous stage."].map(q => { const A = tapOnlyAsked(q); return A ? A.title : ""; }));
    ok(hits.slice(0, 4).every(t => t === "Add participant"), "a participant phrasing missed: " + hits.join(" | "));
    ok(hits.slice(4).every(t => t === "Move stage back"), "a move-back phrasing missed: " + hits.join(" | "));
  });

  test("Round 2 forms (Dec 16): Ara's \"Do you want to do that now?\" with no step offered isn't chased (T8)", async (p) => {
    await signIn(p); await live(p);
    await said(p, "No, that's all I needed.");
    await p.says("Alright, Priya's right there whenever you need her. Do you want to do that now, yes or no?"); await p.waitForTimeout(300);
    await said(p, "Add a note to Ken Ito's opportunity."); await p.waitForTimeout(300);
    ok(!/Not an answer to the open question/.test(await p.log()), "the stray question was asked again: " + (await p.log()).slice(-300));
  });

  test("Round 2 forms (Dec 16): a counter by voice without an amount is asked for it; a task's own words are not its due date", async (p) => {
    await signIn(p); await live(p);
    await said(p, "Ken countered.");
    await ara(p, "show_ask_response_draft", { contact_name: "Ken Ito", response: "Countered", date: "2026-12-16" });
    await said(p, "The next step is to send the pledge form by December 30.");
    const r = await ara(p, "show_ask_response_draft", { contact_name: "Ken Ito", response: "Countered", date: "2026-12-16", nextStep: "Send the pledge form", nextDue: "2026-12-30" });
    ok(/counter amount|amount did the investor offer/i.test(JSON.stringify(r)), "the voice counter without an amount wasn't asked for it: " + JSON.stringify(r).slice(0, 300));
    await p.evaluate(() => cancelForm()); await p.waitForTimeout(200);
    await said(p, "Make a task on Ken Ito's opportunity that says, his board chair says he is selling his firm next year.");
    await ara(p, "show_task_draft", { contact_name: "Ken Ito", text: "His board chair says he is selling his firm next year.", onOpp: true });
    ok(!/has just said the due/.test(await p.log()), "\"next year\" in the task's text was taken as its due date: " + (await p.log()).slice(-300));
  });

  test("Round 2 forms (Dec 16): \"Move on\" to save-or-details saves (read back); a bare no gets \"Save now?\" once (O5)", async (p) => {
    await signIn(p); await live(p);
    await said(p, "Add a new contact, Ana Ruiz, ana@example.org. Rate her B.");
    await ara(p, "show_contact_draft", { first: "Ana", last: "Ruiz", email: "ana@example.org", capacity: "B" });
    for (let i = 0; i < 3 && !(await p.isVisible("[data-act=save]")); i++) await p.waitForTimeout(200);
    await p.tap("[data-act=save]"); await p.waitForTimeout(400);
    await said(p, "Create an opportunity for Ana.");
    let r = await ara(p, "show_opportunity_draft", { contact_name: "Ana Ruiz" });
    ok(/Save it, or add the optional details first\?$/.test(r.ask_exactly || ""), "no save-or-details question: " + JSON.stringify(r).slice(0, 200));
    await said(p, "No.");
    r = await ara(p, "optional_fields", { step: "start" });
    ok(r.ok === false && /Save now\?/.test(JSON.stringify(r)), "a bare no didn't get \"Save now?\": " + JSON.stringify(r).slice(0, 200));
    await said(p, "Move on.");
    r = await ara(p, "optional_fields", { step: "start" });
    ok(/Yes to save/.test(r.read_back || ""), "\"Move on\" started the details instead of the read-back: " + JSON.stringify(r).slice(0, 300));
  });
};
