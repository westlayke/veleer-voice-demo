// Voice fix plan v1.6.1 (Kip's v1.6 preview test on 1f24a79, Dec 18 2026; commits 1-3 agreed by Kip 9:42 AM ET).
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const readOver = async (p, tool, args, turns) => { await p.evaluate(() => { V = null; G.saveCheck = null; G.hfYesAt = 0; }); await ara(p, tool, args); await p.waitForTimeout(150);
    return p.evaluate((ts) => { if (V && !G.saveCheck) hfSave("t", { confirmed: false }); return ts.map(t => { readTurn.last = null; return readTurn(t) + (nextFormAsk(t) ? "+next" : ""); }); }, turns); };
  const REPORT = { contact_name: "James Okafor", date: "2026-12-17", meetingType: "In person", summary: "Lunch with James about the spring campaign.", outcome: "Interested, continue cultivation", substantive: true, nextStep: "Call James about the donation", nextDue: "2026-12-30" };

  test("v1.6.1 commit 1 (Kip All T7 #3, None T9 #2): a yes naming the other list value is a change; \", and yes, please\" splits off a separate request", async (p) => {
    await signIn(p); await live(p);
    const dec = await readOver(p, "show_assignment_decision", { contact_name: "Daniel Reyes", decision: "Decline", reason: "I don't know him and my portfolio is full." }, ["Yes. Accept the assignment.", "Yes, decline it.", "Yes.", "Yes, then accept the assignment."]);
    ok(dec.join() === "correction,yes,yes,correction", "Decline read-back: " + dec.join());
    const rep = await readOver(p, "show_interaction_draft", REPORT, ["Yes, it was a phone call.", "Yes, save the interaction, and please email the team.", "Yes, in person.", "Yes. Now log a phone call with Ken for tomorrow."]);
    ok(rep[0] === "correction" && /^yes/.test(rep[1]) && rep[2] === "yes" && /^yes/.test(rep[3]), "interaction read-back: " + rep.join());
    const note = await readOver(p, "show_note_draft", { contact_name: "Ken Ito", notes: "His board chair says he is selling his firm next year." }, ["Yes, save the note, and yes, please add Mei Ito as a new contact.", "Yes, save the note and yes, please add Mei Ito as a new contact."]);
    ok(note.every(x => x === "yes+next"), "note read-back: " + note.join());
    const t = await p.evaluate(() => nextFormAsk("Yes, save the note, and yes, please add Mei Ito as a new contact."));
    ok(/please add Mei Ito as a new contact/.test(t), "rest for Ara: " + t);
  });

  // Commit 2 (Kip All T7 #1/#2, Dec 18 14:13/14:16 UTC), behind the __echoYes toggle: a stray "Save" after the yes is the same yes
  const LINE = "Decision recorded. Say undo if that's wrong. What would you like to do next?";
  const echo = async (p, left, word = "Save", wait = 250) => { await p.evaluate(([line, left]) => { window.__noAutoForce = true; V = null; G.saveCheck = null; __sent.length = 0; G.forced = null; G.pendingForce = null; G.cancelAt = 0; G.dropNext = false; G.dropEcho = 0;
      G.savedByWords = Date.now() - 1400; G.savedByWordsLine = line; G.interrupt = left ? { at: Date.now(), left, line } : null; }, [LINE, left]);
    await said(p, word); await p.waitForTimeout(wait);
    return p.evaluate(() => ({ forced: __sent.filter(s => /force_message/.test(s)).map(s => JSON.parse(s).item.content[0].text), dropEcho: !!G.dropEcho })); };
  test("v1.6.1 commit 2 (Kip All T7, __echoYes on): a repeated \"Save\" that cut the save line gets the cut part again and Ara's reply to it is dropped", async (p) => {
    await p.evaluate(() => { window.__echoYes = "on"; }).catch(() => {}); await signIn(p); await live(p); await p.evaluate(() => { window.__echoYes = "on"; });
    const r2 = await echo(p, 5.2, "Save", 1800);
    ok(r2.forced.length === 1 && /What would you like to do next\?$/.test(r2.forced[0]) && /undo/.test(r2.forced[0]), "cut 5.2 s: " + JSON.stringify(r2) + " | " + (await p.log()).slice(-300));
    await p.evaluate(() => { G.forced = null; G.pendingForce = null; G.asked = false; G.createAt = 0; G.dropEcho = Date.now(); __sent.length = 0; });
    await p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: "It's already saved, Kip." }]);
    ok(await p.evaluate(() => __sent.some(s => /response\.cancel/.test(s)) && G.dropNext), "Ara's reply to the echo wasn't dropped: " + (await p.log()).slice(-300));
    await p.fire([{ type: "response.done", response: { status: "cancelled" } }]);
    const r1 = await echo(p, 0.3, "Yes, save it.");
    ok(r1.forced.length === 0 && r1.dropEcho && /already answered/.test(await p.log()), "cut 0.3 s: " + JSON.stringify(r1));
    const rn = await echo(p, 0, "Yes. Now log a call with Ken.");
    ok(rn.forced.length === 0 && !rn.dropEcho, "a new request after the save was taken as an echo: " + JSON.stringify(rn));
  });

  test("v1.6.1 commit 2: with __echoYes off, a repeated \"Save\" is left as before", async (p) => {
    await signIn(p); await live(p);
    const r = await echo(p, 5.2);
    ok(r.forced.length === 0 && !r.dropEcho && !/already answered/.test(await p.log()), "toggle off changed the reading: " + JSON.stringify(r));
  });

  test("v1.6.1 commit 3 (Kip None T9 #3): the no-reply retry after a handed line asks for that line alone", async (p) => {
    await p.evaluate(() => { window.__scripted = "none"; }); await signIn(p); await live(p);
    const q = "You missed: His board chair says he is selling his firm next year. Yes to save, or no to change something?";
    await p.evaluate((q) => { __sent.length = 0; sayWatch(q, `Answer the officer, then say this: "${q}"`); G.askGuide = "Answer the officer's question about Ken's history, then say the line."; G.respAsked = true; G.retried = 0; replyCheck({ status: "never started" }); }, q);
    await p.waitForTimeout(600);
    const r = await p.evaluate(() => ({ guide: G.askGuide, sent: __sent.filter(s => /response\.create/.test(s)).pop() || "" }));
    ok(/^Say only this now/.test(r.guide) && r.guide.includes(q) && !/history/.test(r.guide) && r.sent.includes("Say only this now"), "retry guide: " + JSON.stringify(r).slice(0, 400) + " | " + (await p.log()).slice(-300));
  });

  // Commit 4 (Kip All T7 #3; Carverhill Dec 18 10:56 AM ET via Kip): polite undo wording, and an undo naming the last save's contact is undone at
  // once within 5 minutes; a bare "Undo." after a minute still asks first
  test("v1.6.1 commit 4 (Carverhill): a polite undo works; an undo naming the contact within 5 min undoes at once; a bare late undo asks first", async (p) => {
    await signIn(p); await live(p);
    const saveTask = async (text, yes) => { await p.evaluate(() => { V = null; G.saveCheck = null; G.hfYesAt = 0; G.lastSave = null; }); await said(p, `Add a task for Ruth Abernathy: ${text}, due December 30.`); await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text, due: "2026-12-30" }); await p.waitForTimeout(150);
      await p.evaluate(() => { if (V && !G.saveCheck) hfSave("t", { confirmed: false }); }); await said(p, yes); await p.waitForTimeout(300);
      return p.evaluate((text) => window.__demo.state.tasks.some(t => t.text === text), text); };
    const has = (text) => p.evaluate((text) => window.__demo.state.tasks.some(t => t.text === text), text);
    ok(await saveTask("Send Ruth the gala invitation", "Yes."), "task 1 not saved: " + (await p.log()).slice(-700));
    await said(p, "Can you undo that?"); await p.waitForTimeout(300);
    ok(!(await has("Send Ruth the gala invitation")), "\"Can you undo that?\" within a minute didn't undo: " + (await p.log()).slice(-300));
    ok(await saveTask("Call Ruth about the gala", "Yes, save it."), "task 2 not saved: " + (await p.log()).slice(-400));
    await p.evaluate(() => { G.lastSave.at = Date.now() - 120000; });
    await said(p, "Can you please undo the last action on Ruth Abernathy's task so I can fix it?"); await p.waitForTimeout(300);
    ok(!(await has("Call Ruth about the gala")) && /by name: undone at once/.test(await p.log()), "named undo 2 min after didn't undo: " + (await p.log()).slice(-300));
    ok(await saveTask("Mail Ruth the gala program", "Yes please."), "task 3 not saved");
    await p.evaluate(() => { G.lastSave.at = Date.now() - 120000; });
    await said(p, "Undo? No wait, keep Ruth Abernathy's task."); await said(p, "Undo Ruth's meeting."); await p.waitForTimeout(300);
    ok(await has("Mail Ruth the gala program") && !/by name: undone at once/.test((await p.log()).split("Mail Ruth the gala program").pop()), "a kept or other-kind named undo undid at once");
    await p.evaluate(() => { G.lastSave.at = Date.now() - 120000; });
    await said(p, "Undo."); await p.waitForTimeout(300);
    ok(await has("Mail Ruth the gala program") && /Undo asked for 2 min after the save/.test(await p.log()), "bare late undo didn't ask first: " + (await p.log()).slice(-300));
  });
};
