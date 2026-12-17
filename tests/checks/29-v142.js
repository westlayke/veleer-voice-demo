// Voice fix plan v1.4.2 (Kip's 18-flow scorecard, Dec 17 2026): items 1, 1b and 2.
module.exports = ({ test, ok, signIn, ara, said, state }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));

  test("v1.4.2 item 1 (Kip T2->T3, Dec 17): a yes followed by a request for another form saves the open form as it is and passes the rest to Ara", async (p) => {
    await signIn(p); await live(p);
    const kinds = await p.evaluate(() => { V = { action: "editInteraction" };
      const k = [readTurn("Yes. Now record that the ask was made today, December 16th. Subject Ask Meeting."), readTurn("Yes, now add three installments, quarterly."), readTurn("Yes, and add three installments, quarterly."), readTurn("Yes. Record that the ask was made today."), nextFormAsk("Yes, log it.")]; V = { action: "cultivate" }; k.push(readTurn("Yes. After that, add the planned ask. Idaho C4, January 20th. Fifteen thousand dollars."));
      V = { action: "pledge" }; k.push(nextFormAsk("Yes, and add the installments, five annual payments.")); V = null; return k; });
    ok(kinds.join() === "yes,correction,correction,yes,,yes,", "the yes with a request for another form, or a change, read wrong: " + kinds.join());
    await said(p, "Add a task for Ruth Abernathy: send the annual report, due December 30.");
    let r = await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send the annual report", due: "2026-12-30" });
    await p.says(r.read_back); await p.waitForTimeout(200);
    await p.evaluate(() => { G.hfYesAt = 0; }); await said(p, "Yes. Now record that the ask was made today, December 16th, next step send pledge paperwork due December 28th."); await p.waitForTimeout(600);
    const tk = (await state(p)).tasks.find(k => k.text === "Send the annual report"), log = await p.log();
    ok(tk && tk.due === "2026-12-30" && /asks for another form: passed to Ara/.test(log), "the open form wasn't saved as it was, or the rest wasn't passed on: " + JSON.stringify(tk) + " " + log.split(" | ").filter(l => /yes|Yes|saved|step/.test(l)).slice(-8).join(" || "));
  });

  test("v1.4.2b (Kip None T9, Dec 17 10:46 UTC): a short request (\"Record Tom Reed's pledge.\") is never a yes; short yeses still are", async (p) => {
    await signIn(p); await live(p);
    const k = await p.evaluate(() => ["Record Tom Reed's pledge.", "Add a planned ask.", "Yes, please.", "Sounds good.", "Go ahead.", "Send it."].map(t => readTurn(t)));
    ok(k[0] !== "yes" && k[1] !== "yes" && k.slice(2).every(x => x === "yes"), "short requests or yeses read wrong: " + k.join());
  });

  test("Item 5 (Kip None T9, Dec 17 10:31 UTC): Ara's tap-only line is no promise of a form (no nudge loop); a real promise still is", async (p) => {
    await signIn(p); await live(p);
    const r = await p.evaluate(() => [promised("Adding a participant is done by tapping, not by voice, in this proof of concept: in the opportunity's Actions menu."), promised("Opening the new contact form now."), promised("I'll open the task form."), promised("Adding a participant is done by tapping, not by voice. I'll open the task form.")]);
    ok(r.join() === "false,true,true,true", "promise reading: " + r.join());
  });

  test("Goodbye chain (Kip V1/V2, Dec 17): \"That's all I needed for now.\" ends the call at once; after a yes to the end question, Ara's words with her stop_conversation are dropped beside the app's goodbye", async (p) => {
    await signIn(p); await live(p);
    await said(p, "Thanks, that's helpful. That's all I needed for now."); await p.waitForTimeout(150);
    const r = await ara(p, "stop_conversation", {}); await p.waitForTimeout(1600);
    ok(!(await p.evaluate(() => G.live)) && r.ok, "\"That's all I needed for now.\" didn't end the call at once: " + JSON.stringify(r).slice(0, 200));
    await p.tap("[data-act2=mic]").catch(() => p.tap("#rsmGo")); await live(p);
    await said(p, "Hmm."); await p.waitForTimeout(150); await ara(p, "stop_conversation", {}); await p.waitForTimeout(300);
    await p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: "Do you want to end the call now, yes or no?" }, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(200);
    await p.evaluate(() => { window.__noAutoForce = true; }); await said(p, "Yes."); await p.waitForTimeout(300);
    await p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: "Take care, Kip." }, { type: "response.output_audio.delta", delta: btoa("\0".repeat(4000)) }, { type: "response.function_call_arguments.done", call_id: "c-bye", name: "stop_conversation", arguments: "{}" }]);
    await p.waitForTimeout(300);
    ok(/Ara's words with the refused call are dropped, not heard \("Take care, Kip/.test(await p.log()) && await p.evaluate(() => G.goodbye && G.forced && /^Goodbye for now/.test(G.forced.text)), "Ara's extra goodbye wasn't dropped, or the app's goodbye was lost: " + (await p.log()).slice(-400));
    await p.evaluate(() => { window.__noAutoForce = false; });
  });

  test("Cut-off tool arguments (Kip, Dec 17): a call whose arguments don't parse is not run as {} and gets a quiet error; a whole copy still runs", async (p) => {
    await signIn(p); await live(p);
    await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the agenda", due: "2027-03-17" });
    const n0 = await p.evaluate(() => __sent.length);
    await p.fire([{ type: "response.created" }, { type: "response.function_call_arguments.done", call_id: "c-cut", name: "close_form", arguments: '{"change":"cl' }, { type: "response.done", response: { status: "completed" } }]);
    await p.waitForTimeout(700);
    const r = await p.evaluate((n) => ({ open: !!V, out: __sent.slice(n).filter(m => /c-cut/.test(m)), create: __sent.slice(n).filter(m => /response\.create/.test(m)).length }), n0);
    ok(r.open && r.out.length === 1 && /cut off/.test(r.out[0]) && /didn't parse/.test(await p.log()), "a cut-off close_form ran, or got no quiet answer: " + JSON.stringify(r).slice(0, 300));
  });

  test("M4 (Kip, Dec 17): the tap-only guard reads only the officer's fresh words; an old tap-only request doesn't refuse a later form", async (p) => {
    await signIn(p); await live(p);
    await said(p, "Add participant Mei Ito to Ken Ito's opportunity."); await p.waitForTimeout(150);
    let r = await ara(p, "show_ask_plan_edit_draft", { contact_name: "Ken Ito" });
    ok(/tapping/.test(JSON.stringify(r)), "a fresh tap-only request wasn't refused: " + JSON.stringify(r).slice(0, 200));
    await p.evaluate(() => { G.lastHeard.at = Date.now() - 15000; });
    r = await ara(p, "show_task_draft", { contact_name: "Ken Ito", text: "Call Ken", due: "2027-03-17" });
    ok(!/tapping/.test(JSON.stringify(r)), "an old tap-only request refused a later form: " + JSON.stringify(r).slice(0, 200));
  });

  test("v1.4.2 item 1b: an edit read-back of a long text field says \"changed\", not \"summary noted, was summary noted\"", async (p) => {
    await signIn(p); await live(p);
    await ara(p, "show_interaction_edit_draft", { contact_name: "Ruth Abernathy", summary: "We went over the spring program in detail and she wants the Idaho numbers before the board meets." });
    const rb = await p.evaluate(() => hfReadback());
    ok(/Summary: changed/.test(rb) && !/noted, was/.test(rb), "the edit read-back: " + rb);
  });

  test("v1.4.2 item 2 (Kip T6b, Dec 17): a counter amount equal to the ask's own amount is dropped and asked for; a different one is kept", async (p) => {
    await signIn(p); await live(p);
    const asked = await p.evaluate(() => { const c = S.contacts.find(x => x.first === "Ken"), o = S.opps.find(x => x.contactId === c.id && !/^Closed/.test(x.stage)); return latestAsk(o).amount; });
    await said(p, `Ken Ito got back to me on the ask. He countered.`);
    let r = await ara(p, "show_ask_response_draft", { contact_name: "Ken Ito", response: "Countered", agreedAmount: asked, date: "2026-12-16" });
    ok(!(await p.evaluate(() => readDraft().agreedAmount)), "a counter equal to the ask amount (" + asked + ") was kept: " + JSON.stringify(await p.evaluate(() => readDraft())).slice(0, 300) + (await p.log()).slice(-300));
    await said(p, "He countered at $20,000.");
    r = await ara(p, "show_ask_response_draft", { contact_name: "Ken Ito", response: "Countered", agreedAmount: 20000, date: "2026-12-16" });
    ok(Number(await p.evaluate(() => readDraft().agreedAmount)) === 20000, "a different counter amount was dropped: " + JSON.stringify(r).slice(0, 300));
  });
  test("Item 6a (Carverhill, Dec 17 8:48 AM): a pledge amount equal to the accepted ask on file saves on one yes; another amount Ara filled still gets the check", async (p) => {
    await signIn(p); await live(p);
    const pg = await p.evaluate(() => { const o = S.opps.find(x => x.stage === "Ask Made") || S.opps.find(x => x.stage === "Cultivation" || x.stage === "Ask Planning"); if (o.stage !== "Ask Made") { o.stage = "Ask Made"; save(); } return nameOf(S.contacts.find(c => c.id === o.contactId)); });
    await said(p, `Record a pledge for ${pg}.`); await ara(p, "show_pledge_draft", { contact_name: pg });
    const r = await p.evaluate(() => { const o = V.target.opp; o.asks.unshift({ fund: "National C3", campaign: "National", amount: 25000, status: "Accepted", askedOn: todayISO() });
      const d = readDraft(), out = []; for (const amt of [25000, 30000]) { d.amount = amt; V.data = prefill(V.action, d, V.target); renderOverlay(); V.fromVoice.add("amount"); out.push(secondYes() || "none"); } return out.join(); });
    ok(r === "none,amount", "the amount check on the accepted ask's amount, or on another amount, read wrong: " + r);
  });
  test("429 (Kip, Dec 17): a slow_down error from the voice service gets its own Rate limited row", async (p) => {
    await signIn(p); await live(p);
    await p.fire([{ type: "error", error: { code: "slow_down", message: "Too many requests" } }]); await p.waitForTimeout(200);
    ok(/Rate limited: Voice service error slow_down/.test(await p.log()), "no Rate limited row: " + (await p.log()).slice(-300));
  });
  test("Undo then accept (Kip All T7 B2, Dec 17): \"Undo that decline. I want to accept...\" undoes at once and passes the rest to Ara; an accept on a just-declined opportunity is refused with the undo, not an invented rule", async (p) => {
    await signIn(p); await live(p);
    const decline = async () => { await said(p, "Decline Daniel Reyes's assignment. I don't know him and my portfolio is full."); await p.waitForTimeout(150);
      const r = await ara(p, "show_assignment_decision", { contact_name: "Daniel Reyes", decision: "Decline", reason: "I don't know him and my portfolio is full." });
      await p.says(r.read_back); await p.waitForTimeout(150); await p.evaluate(() => { G.hfYesAt = 0; }); await said(p, "Yes. Save."); await p.waitForTimeout(600); };
    await decline();
    let o = (await state(p)).opps.find(x => /^Reyes/.test(x.name)); ok(!o, "the decline didn't save: " + (await p.log()).slice(-300));
    const r = await ara(p, "show_assignment_decision", { contact_name: "Daniel Reyes", decision: "Accept" });
    ok(/Say undo to put it back, then accept/.test(JSON.stringify(r)), "the accept after a decline wasn't refused with the undo: " + JSON.stringify(r).slice(0, 300));
    await p.evaluate(() => { G.forced = null; G.pendingForce = null; });
    await said(p, "Undo that decline. I want to accept the assignment for Daniel Reyes."); await p.waitForTimeout(600);
    o = (await state(p)).opps.find(x => /^Reyes/.test(x.name));
    ok(await p.evaluate(() => cmdOf("undo the undo") === "putback" && cmdOf("undo that decline") === "undo"), "\"undo the undo\" isn't put back any more");
    ok(o && !o.acceptedOn && /Undone: the assignment decision/.test(await p.log()) && await p.evaluate(() => __sent.some(x => String(x).includes("I want to accept the assignment for Daniel Reyes"))), "the undo with a next ask wasn't done, or the rest wasn't passed on: " + (await p.log()).slice(-500));
  });
};
