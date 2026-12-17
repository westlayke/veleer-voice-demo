// Voice fix plan v1.5, build 2 (Kip's final All vs None run and Pat #48/#49, Dec 17 2026): items 1 and 3 (yes handling) and Pat (a) (quiet hang-up).
module.exports = ({ test, ok, signIn, ara, said, state }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));

  test("v1.5 item 1 (Kip None T4, Dec 17): \"Yes, please try updating it to five installments...\" is a change; plain yeses with a save tail stay yeses", async (p) => {
    await signIn(p);
    const r = await p.evaluate(() => ["Yes, please try updating it to five installments of five thousand dollars each, annual, with the first due January 15th.", "Yes please save it.", "Yes. Save the pledge.", "Yes, go ahead and save it, thanks.", "Yes, and change the date to Friday."].map(t => readTurn(t)).join());
    ok(r === "correction,yes,yes,yes,correction", "readings: " + r);
  });

  test("v1.5 item 3 (Kip None O5, Dec 17): a yes before Ara has said the handed read-back saves nothing; after she says it, the yes saves", async (p) => {
    await p.evaluate(() => { window.__scripted = "none"; });
    await signIn(p); await live(p);
    await said(p, "Add a contact, Pat Moss, pat@example.org, mobile 555 010 0150. Rate them C.");
    await ara(p, "show_contact_draft", { first: "Pat", last: "Moss", email: "pat@example.org", mobile: "(555) 010-0150", capacity: "C" });
    let r = await ara(p, "save_form", { confirmed: false }); const rb = r.read_back || await p.evaluate(() => G.handed && G.handed.text);
    await p.evaluate(() => { G.hfYesAt = 0; }); await said(p, "Save"); await p.waitForTimeout(400);
    r = await ara(p, "save_form", { confirmed: true });
    let st = await state(p); ok(!st.contacts.some(c => c.last === "Moss"), "saved before the read-back was said: " + JSON.stringify(r).slice(0, 200));
    ok(/Ara hasn't said the read-back yet/.test(await p.log()) && /haven't said the read-back/.test(JSON.stringify(r)), "no refusal for the early yes: " + JSON.stringify(r).slice(0, 200));
    await p.says(rb); await p.waitForTimeout(300); await p.evaluate(() => { G.hfYesAt = 0; }); await said(p, "Yes."); await p.waitForTimeout(600);
    st = await state(p); ok(st.contacts.some(c => c.last === "Moss"), "the yes after the read-back didn't save: " + (await p.log()).slice(-300));
  });

  test("v1.5 Pat (a): \"No.\" to the hang-up question keeps the call past the 10 s timer; words from before the question are no answer", async (p) => {
    await signIn(p); await live(p);
    const r = await p.evaluate(async () => { idleStart(); const before = idleAnswer("yes"); G.heardN = (G.heardN || 0) + 1; const no = idleAnswer("No."); return { before, no, ending: G.idleEnding, timerOff: true }; });
    ok(r.before === false && r.no === false && r.ending === false, "hang-up state after No.: " + JSON.stringify(r));
    await p.waitForTimeout(500); ok(await p.evaluate(() => G.live && !G.goodbye), "the call is ending after No.");
  });
};
