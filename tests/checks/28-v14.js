// Voice fix plan v1.4 (Kip's All / Fewer / None comparison, Dec 16 2026 evening).
module.exports = ({ test, ok, signIn, ara, said, state }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));

  test("v1.4 items 1-3 (None, Dec 16 9:05 PM): Ara's own save_form after a save by yes is told to say the save line; a talked-over part never said stops blocking the yes; the quiet re-ask repeats Ara's own last question", async (p) => {
    await p.evaluate(() => { window.__scripted = "none"; });
    await signIn(p); await live(p);
    await said(p, "Add a contact, Pat Moss, pat@example.org, mobile 555 010 0150. Rate them C.");
    let r = await ara(p, "show_contact_draft", { first: "Pat", last: "Moss", email: "pat@example.org", mobile: "(555) 010-0150", capacity: "C" });
    await said(p, "Save it."); r = await ara(p, "save_form", { confirmed: false });
    await p.says(r.read_back); await p.waitForTimeout(200);
    await p.evaluate(() => { G.hfYesAt = 0; }); await said(p, "Yes."); await p.waitForTimeout(500);
    r = await ara(p, "save_form", { confirmed: true });
    ok(/Say this now, word for word/.test(r.note || "") && /Contact saved for Pat/.test(r.note || ""), "Ara's save_form after the save by yes was told to say nothing: " + JSON.stringify(r).slice(0, 300));
    // item 2: a replay handed to Ara and never said
    await p.evaluate(() => { const c = G.saveCheck || (G.saveCheck = {}); });
    await said(p, "Add a task for Ruth Abernathy: send the spring invitation, due December 30.");
    r = await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the spring invitation", due: "2026-12-30" });
    await p.evaluate(() => { const c = G.saveCheck; c.cutAt = Date.now() - 9000; c.replayAt = Date.now() - 9000; c.replay = "You missed: due Dec 30. Yes to save, or no to change something?"; G.hfYesAt = 0; if (G.lastLine) G.lastLine.at = c.replayAt - 1000; });
    await said(p, "Yes, save it."); await p.waitForTimeout(500);
    ok(/a yes counts again/.test(await p.log()), "a replay never said kept blocking the yes: " + (await p.log()).slice(-400));
  });

  test("v1.4.1 (Pat #43, None): Ara's save_form refused after a save by yes asks her for a reply carrying the handed save line; once she has said it, a refusal stays silent", async (p) => {
    await p.evaluate(() => { window.__scripted = "none"; });
    await signIn(p); await live(p);
    await said(p, "Add a contact, Pat Moss, pat@example.org, mobile 555 010 0150. Rate them C.");
    let r = await ara(p, "show_contact_draft", { first: "Pat", last: "Moss", email: "pat@example.org", mobile: "(555) 010-0150", capacity: "C" });
    await said(p, "Save it."); r = await ara(p, "save_form", { confirmed: false });
    await p.says(r.read_back); await p.waitForTimeout(200);
    await p.evaluate(() => { G.hfYesAt = 0; }); await said(p, "Yes."); await p.waitForTimeout(500);
    const before = await p.evaluate(() => __sent.length);
    r = await ara(p, "save_form", { confirmed: true }); /* __handedKeep (None, on by default here): the request waits up to 2 s for the service's own reply, which this stand-in never sends */
    const handedAsk = (n) => __sent.slice(n).filter(s => /response\.create/.test(s) && /Say this now, word for word/.test(s) && /Contact saved for Pat/.test(s)).length;
    await p.waitForFunction(handedAsk, before, { timeout: 3000 }).catch(() => {}); const asked = await p.evaluate(handedAsk, before);
    ok(asked >= 1, "no reply was requested with the handed save line after the refused save_form: " + JSON.stringify(r).slice(0, 200));
    await p.says(await p.evaluate(() => G.handed.text)); await p.waitForTimeout(300);
    const n2 = await p.evaluate(() => __sent.length); r = await ara(p, "save_form", { confirmed: true }); await p.waitForTimeout(300);
    const again = await p.evaluate((n) => __sent.slice(n).filter(s => /response\.create/.test(s)).length, n2);
    ok(again === 0 && !/Say this now, word for word/.test(r.note || ""), "a refusal after the handed line was said still asked for a reply: " + JSON.stringify(r).slice(0, 200));
  });

  test("v1.4 item 3: after Ara asks her own question, the quiet re-ask repeats hers, not the form's answered one", async (p) => {
    await signIn(p); await live(p);
    await said(p, "Add a new contact, Pat Moss.");
    await ara(p, "show_contact_draft", { first: "Pat", last: "Moss" });
    const q = await p.evaluate(() => { const L = "Before the email, do you want to set the next step now, yes or no?"; G.lastBot = L; G.lastBotAt = Date.now() + 5; recent("Ara", L);
      G.forced = null; G.pendingForce = null; G.asked = false; G.turnOpen = false; G.formReaskAt = 0; G.lastAct = 0; G.loudAt = 0; const why = [holding(), G.turnOpen, G.asked, !!G.forced, !!G.pendingForce, G.silentWait, lineIs("down"), JSON.stringify(formPosition())].join("|"); formReask(14000); return (__sent.filter(s => /Ask exactly/.test(s)).slice(-1)[0] || "") + " WHY " + why; });
    ok(/set the next step now, yes or no\?/.test(q), "the re-ask didn't repeat Ara's own question: " + q.slice(0, 300));
  });

  test("v1.4 items 5-8: a note named before any question goes to the notes; no amount check on the app's prefill; no \"note noted\"; \"should be added as a participant\" is tap-only", async (p) => {
    await signIn(p); await live(p);
    await ara(p, "show_contact_draft", { first: "Lee", last: "Park", email: "lee@example.org", capacity: "B" });
    for (let i = 0; i < 3 && !(await p.isVisible("[data-act=save]")); i++) await p.waitForTimeout(200);
    await p.tap("[data-act=save]"); await p.waitForTimeout(400);
    await said(p, "Create an opportunity for Lee Park."); await ara(p, "show_opportunity_draft", { contact_name: "Lee Park" });
    await said(p, "Add a note. She wants to fund the Idaho field program.");
    await p.evaluate(() => { G.forced = null; G.pendingForce = null; });
    await ara(p, "optional_fields", { step: "answer", field: "notes", value: "She wants to fund the Idaho field program." });
    ok(/Idaho field program/.test((await p.evaluate(() => readDraft())).notes || ""), "the note named before any question was lost: " + JSON.stringify(await p.evaluate(() => readDraft())).slice(0, 300) + (await p.log()).slice(-500));
    const rb = await p.evaluate(() => readbackParts(ACTIONS.note, voiceRule("note"), { notes: "It was a substantive lunch and Elena is interested and wants to continue cultivation with a call about the spring event." }).join(", "));
    ok(!/note noted/i.test(rb) && /note written down/.test(rb), "a long note still reads \"note noted\": " + rb);
    ok(await p.evaluate(() => !!tapOnlyAsked("actually, mei should be added as a participant with the role household member on this opportunity.") && !!tapOnlyAsked("no, instead add mei ito as a participant on this opportunity.")), "the participant asks aren't tap-only");
  });
  test("v1.4 O3 (Carverhill, Dec 16 10:02 PM): an unplanned ask can be recorded as a pledge ask, so a yes waits for Record pledge instead of an outright gift", async (p) => {
    await signIn(p); await live(p);
    await said(p, "I met Ruth Abernathy today in person and asked her for a fifteen thousand dollar pledge to National C3. She said yes. Next step send the pledge paperwork by January 5.");
    let r = await ara(p, "show_ask_result_draft", { contact_name: "Ruth Abernathy", date: new Date().toISOString().slice(0, 10), meetingType: "In person", amount: 15000, fund: "National C3", askType: "Pledge", response: "Accepted", summary: "Asked for a pledge.", nextStep: "Send the pledge paperwork", nextDue: "2027-01-05" });
    ok(await p.evaluate(() => V && V.data.askType === "Pledge"), "the ask type wasn't taken: " + JSON.stringify(r).slice(0, 300));
    for (let i = 0; i < 3 && !(await p.isVisible("[data-act=save]")); i++) await p.waitForTimeout(200);
    await p.tap("[data-act=save]"); await p.waitForTimeout(500);
    const o = (await state(p)).opps.find(x => /^Abernathy/.test(x.name));
    ok(o && o.stage === "Ask Made" && !(o.pledge && o.pledge.outright) && (o.asks[0] || {}).askType === "Pledge", "the pledge ask was saved as an outright gift: " + JSON.stringify(o && { stage: o.stage, pledge: o.pledge, ask: o.asks[0] }).slice(0, 300));
  });
};
