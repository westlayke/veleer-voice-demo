// Voice fix plan v1.3 (Kip's round 3, Dec 16 2026): items 1-4 and the rest as they are built.
module.exports = ({ test, ok, signIn, ara, said, state }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));

  test("Round 3 (Dec 16): the no-sound check reads the Audio row's count; a tool call in a dropped idle check-in does nothing; a line silent for 20 s while the app waits is reconnected", async (p) => {
    await signIn(p); await live(p);
    // item 3: neither event count saw the opening line's sound when its words ended; the Audio row did (Kip's opening lines, 22:14 and 22:17 UTC)
    await p.evaluate(() => { window.__noAutoForce = true; const L = "Hi Sam, I'm Ara. What would you like to do?"; forceSay(L);
      const f = (o) => __ws.onmessage({ data: JSON.stringify(o) }); f({ type: "response.created" }); f({ type: "response.output_audio_transcript.delta", delta: L });
      for (let i = 0; i < 4; i++) f({ type: "response.output_audio.delta", delta: btoa("\0".repeat(36000)) });
      G.audioSamples = 0; G.replyStat.samples = 0; f({ type: "response.done", response: { status: "completed" } });
      const st = G.lastLine && G.lastLine.stat; if (st) st.samples = 72000; /* the held sound, queued after the words ended */ });
    await p.waitForTimeout(5500);
    ok(!/no voice audio came from the voice service/.test(await p.log()), "a line whose sound the Audio row counted was still judged soundless");
    // item 4: the service's own idle check-in carried a tool call (21:42:09 UTC): the reply is dropped and so is the call
    await p.evaluate(() => { G.forced = null; G.dropIdle = Date.now(); V = null; window.__sent = []; const s0 = __ws.send.bind(__ws); __ws.send = (m) => { __sent.push(m); return s0(m); }; });
    await p.fire([{ type: "response.created" }, { type: "response.function_call_arguments.done", call_id: "c-idle", name: "show_ask_result_draft", arguments: JSON.stringify({ contact_name: "Maria Chen" }) }, { type: "response.done", response: { status: "cancelled" } }]);
    await p.waitForTimeout(300);
    ok(await p.evaluate(() => !V && !__sent.some(m => /c-idle/.test(m))) && /show_ask_result_draft ignored: it came in a reply the app dropped/.test(await p.log()), "a tool call in the dropped idle check-in opened a form or was answered: " + await p.evaluate(() => JSON.stringify([V && V.action, __sent.filter(m => /c-idle/.test(m))])));
    // item 2: waiting on a reply, nothing at all from the voice service for 20 s, no mic level to go on: a fresh line
    await p.evaluate(() => { G.asked = Date.now(); G.askedAt = Date.now(); G.lastMsg = Date.now() - 21000; G.speechSince = 0; });
    await p.waitForTimeout(1500);
    ok(/Line stalled \(nothing from the voice service for 2\d s while waiting on a reply\)/.test(await p.log()), "a dead line while waiting on Ara wasn't reconnected");
  });
  test("Round 3 (Dec 16): the re-ask names the field; a closing thanks ends the call; the decline read-back says decline; Mae Ito is Mei Ito; a yes with details answers the open question", async (p) => {
    await signIn(p); await live(p);
    const r = await p.evaluate(() => {
      const re = reaskQ("The Idaho campaign is on the form. Next field: the potential amount. Fill it in, or move on?");
      G.recent = ["Ara: Priya Sandaruwan's record is open. What do you need on her?", "Officer: Nothing right now. Thanks."]; G.lastBot = "Priya Sandaruwan's record is open. What do you need on her?";
      const ends = endMeant(); G.recent = ["Ara: Shall I save it, yes or no?", "Officer: Nothing right now. Thanks."]; G.lastBot = "Shall I save it, yes or no?"; const ynNoEnd = !endMeant();
      const title = ACTIONS.assign.spoken({ decision: "Decline" }) + " / " + ACTIONS.assign.spoken({ decision: "Accept" });
      if (!keyTerms().includes("Mei Ito")) KEY_WORDS.push("Mei Ito"); knownSpelling.names = null;
      const name = knownSpelling("Add Mae Ito as a participant on this opportunity."), keep = knownSpelling("Ken Ito got back to me.");
      return { re, ends, ynNoEnd, title, name, keep, yes: [yesWithChange("Yes, but the ask was actually made today, December 16th, not December 23rd."), yesWithChange("Yes. Add a planned ask.")] };
    });
    ok(r.re === "Next field: the potential amount. Fill it in, or move on?", "the re-ask isn't the field question: " + r.re);
    ok(r.ends && r.ynNoEnd, "a closing thanks didn't end the call, or ended it after a yes-or-no question: " + JSON.stringify(r));
    ok(r.title === "Decline this opportunity / Accept this opportunity", "the assignment read-back title: " + r.title);
    ok(r.name === "Add Mei Ito as a participant on this opportunity." && r.keep === "Ken Ito got back to me.", "known spelling: " + JSON.stringify([r.name, r.keep]));
    ok(r.yes[0] && r.yes[1], "a yes with details isn't read as a yes with a change: " + JSON.stringify(r.yes));
  });

  test("Round 3 (Dec 16, Carverhill 5:58 PM): an amount the officer said gets one yes; the read-back yes saves without the amount check", async (p) => {
    await signIn(p); await live(p);
    await said(p, "Add a planned ask for Ruth.");
    await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy" });
    await said(p, "Idaho C4, today, twenty thousand dollars.");
    await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy", fund: "Idaho C4", campaign: "Idaho", plannedDate: new Date().toISOString().slice(0, 10), amount: 20000 });
    await ara(p, "save_form", { confirmed: false }); await p.waitForTimeout(300);
    await p.evaluate(() => { G.hfYesAt = 0; }); await said(p, "Yes."); await p.waitForTimeout(600);
    ok(await p.evaluate(() => !V || !G.saveCheck || G.saveCheck.step !== "amount") && /Ask planned: \$20,000/.test(await p.log()) && !/Just to be sure, the amount/.test(await p.log()), "an amount the officer said still got the second yes: " + (await p.log()).slice(-400));
  });
  test("Design 2 (Dec 16, Scripted lines: None): Ara says the read-back and the save line herself, checked; no line is forced; no service idle timer; two tool calls in one reply bring one reply request", async (p) => {
    await p.evaluate(() => { window.__scripted = "none"; });
    await signIn(p); await live(p);
    const forced = () => p.evaluate(() => __sent.filter(s => /force_message/.test(s)).map(s => s.slice(0, 120)));
    ok(await p.evaluate(() => !__sent.some(s => /idle_timeout_ms/.test(s))), "the service's idle timer was still set");
    await said(p, "Add a contact, Pat Moss, pat@example.org, mobile 555 010 0150.");
    let r = await ara(p, "show_contact_draft", { first: "Pat", last: "Moss", email: "pat@example.org", mobile: "(555) 010-0150" });
    await p.says(r.asked); await p.waitForTimeout(150);
    await said(p, "Rate them C."); r = await ara(p, "show_contact_draft", { first: "Pat", last: "Moss", email: "pat@example.org", mobile: "(555) 010-0150", capacity: "C" });
    await p.says(r.asked); await said(p, "Save it."); r = await ara(p, "save_form", { confirmed: false });
    ok(/Yes to save, or no to change something\?$/.test(r.read_back || "") && /Handed to Ara to read back herself \(scripted lines: none\)/.test(await p.log()) && await p.evaluate(() => !!checkNow("sayWatch")), "the read-back wasn't handed to Ara: " + JSON.stringify(r).slice(0, 300));
    await p.says(r.read_back); await p.waitForTimeout(200);
    await p.evaluate(() => { G.hfYesAt = 0; }); await said(p, "Yes."); await p.waitForTimeout(800);
    ok((await state(p)).contacts.some(c => c.first === "Pat" && c.last === "Moss") && /Handed to Ara to say herself \(scripted lines: none\): "Contact saved for Pat/.test(await p.log()), "the yes didn't save, or the save line wasn't handed to Ara: " + (await p.log()).slice(-400));
    ok(!(await forced()).length, "a line was forced in design 2: " + JSON.stringify(await forced()));
    // two tool calls in one reply: two outputs, one reply request
    await p.evaluate(() => { __sent.length = 0; });
    await p.fire([{ type: "response.created" }, { type: "response.function_call_arguments.done", call_id: "pa", name: "get_contact_details", arguments: JSON.stringify({ contact_name: "Ruth Abernathy" }) }, { type: "response.function_call_arguments.done", call_id: "pb", name: "get_giving", arguments: JSON.stringify({ contact_name: "Ruth Abernathy" }) }, { type: "response.done", response: { status: "completed" } }]);
    await p.waitForTimeout(800);
    const n = await p.evaluate(() => [__sent.filter(s => /function_call_output/.test(s)).length, __sent.filter(s => /"response\.create"/.test(s)).length]);
    ok(n[0] === 2 && n[1] === 1, "two calls in one reply didn't bring two outputs and one reply request: " + JSON.stringify(n));
  });
  test("Talked-over read-back (Kip, Dec 16 6:52 PM): the missed part goes by the line's own pace and starts at the clause being said", async (p) => {
    await signIn(p);
    const m = await p.evaluate(() => { const line = "Interaction report for Maria Chen: December 16, today, In person, substantive, Interested, continue cultivation, next step, Send a proposal, due December 22, summary noted. Yes to save, or no to change something?", q = lastQuestionOf(line);
      return [missedPart(line, q, 10.2, "", 14.7), missedPart(line, q, 10.2)]; });
    ok(/^In person, substantive/.test(m[0]), "the missed part didn't start at the clause being said: " + m[0]);
    ok(/^December 16, today/.test(m[1]), "a clause ending on the last word said wasn't a boundary: " + m[1]);
  });
  test("Optional fields (Kip, Dec 16 6:49 PM): \"Add how we met.\" starts at that question; an answer Ara files under \"how we met\" goes there", async (p) => {
    await signIn(p); await live(p);
    await said(p, "Add a new contact, Ana Ruiz, ana@example.org. Rate her B.");
    await ara(p, "show_contact_draft", { first: "Ana", last: "Ruiz", email: "ana@example.org", capacity: "B" });
    await said(p, "Add how we met."); let r = await ara(p, "optional_fields", { step: "start" });
    ok(await p.evaluate(() => V.opt && V.opt.cur === "howMet") && /met/i.test(r.asked || ""), "start didn't begin at how we met: " + JSON.stringify(r).slice(0, 200));
    await p.evaluate(() => { V.opt.cur = "mobile"; });
    await said(p, "Met at the Idaho Donor Breakfast."); await ara(p, "optional_fields", { step: "answer", field: "how we met", value: "Met at the Idaho Donor Breakfast." });
    const d = await p.evaluate(() => readDraft());
    ok(/Idaho Donor Breakfast/.test(d.howMet || "") && !d.mobile, "the answer filed under \"how we met\" didn't go there: " + JSON.stringify({ howMet: d.howMet, mobile: d.mobile }));  });
  test("Optional fields (Kip, Dec 16 7:22 PM): \"Add a note. She wants ...\" starts at the notes and takes the rest as the note", async (p) => {
    await signIn(p); await live(p); let r;
    await ara(p, "show_contact_draft", { first: "Lee", last: "Park", email: "lee@example.org", capacity: "B" });
    for (let i = 0; i < 3 && !(await p.isVisible("[data-act=save]")); i++) await p.waitForTimeout(200);
    await p.tap("[data-act=save]"); await p.waitForTimeout(400);
    await said(p, "Add a new opportunity for Lee Park."); await ara(p, "show_opportunity_draft", { contact_name: "Lee Park" });
    await said(p, "Add a note. She wants to fund the Idaho field program."); r = await ara(p, "optional_fields", { step: "start" });
    ok(/Idaho field program/.test((await p.evaluate(() => readDraft())).notes || ""), "the note said with \"Add a note.\" wasn't taken: " + JSON.stringify(r).slice(0, 200));
  });
  test("Undo in the same breath (Kip, Dec 16 8:42 PM): \"Yes, now undo that decline.\" saves the decline, then undoes it, named", async (p) => {
    await signIn(p); await live(p);
    await said(p, "Decline Daniel Reyes's assignment. I don't know him and my portfolio is full."); await p.waitForTimeout(150);
    const r = await ara(p, "show_assignment_decision", { contact_name: "Daniel Reyes", decision: "Decline", reason: "I don't know him and my portfolio is full." });
    await p.says(r.read_back); await p.waitForTimeout(150);
    await p.evaluate(() => { G.hfYesAt = 0; }); await said(p, "Yes, now undo that decline."); await p.waitForTimeout(600);
    const o = (await state(p)).opps.find(x => /^Reyes/.test(x.name));
    ok(/Undone: the assignment decision/.test(await p.log()) && o && !o.declinedOn && !o.acceptedOn, "the undo said with the yes wasn't done: " + JSON.stringify(o && { declinedOn: o.declinedOn, owner: o.owner }) + " " + (await p.log()).slice(-500));
  });
};
