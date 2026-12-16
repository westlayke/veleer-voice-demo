// Final words only (plan v1.1 item 1, Dec 16 2026, agreed by Carverhill's tester Kip and Claude under Carverhill's agreement rule):
// xAI's in-progress transcript pieces are captions, the turn chain runs once on the final words, unfinished words wait for the rest, and an undo
// names what it undid. Kip's raw xAI capture (tests/captures/xai-transcript-capture-dec16.json, seeded names only) is replayed as it came.
module.exports = ({ test, ok, signIn, ara, said, fs, path }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const userRows = (p) => p.evaluate(() => __logs.flatMap(l => l.events || [l]).concat(ACT.q).filter(r => r.role === "user").map(r => r.text));
  const piece = (id, text) => ({ type: "conversation.item.input_audio_transcription.completed", item_id: id, status: "in_progress", transcript: text });
  const final = (id, text) => [{ type: "input_audio_buffer.committed", item_id: id }, { type: "conversation.item.input_audio_transcription.completed", item_id: id, transcript: text }];
  // a hands-free task save, read back and said yes to
  const saveTask = async (p, text) => { await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text, due: "2026-12-30" }); await said(p, "Yes, save it."); await p.waitForTimeout(400);
    ok((await p.evaluate(() => window.__demo.state)).tasks.some(t => t.text === text), "the hands-free save didn't happen: " + (await p.log()).slice(-300)); };
  const hasTask = (p, text) => p.evaluate((text) => window.__demo.state.tasks.some(t => t.text === text), text);

  test("Final words (Dec 16): Kip's xAI capture gives one officer row per sentence, the cut sentence joined, and nothing acted on from a piece", async (p) => {
    await signIn(p); await live(p);
    const cap = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "captures", "xai-transcript-capture-dec16.json"), "utf8"));
    const evs = cap.filter(x => /^input_audio_buffer\.|input_audio_transcription\.(completed|updated)$/.test(x.type)).map(x => {
      const e = { type: x.type, item_id: x.item_id, t: x.t }; if (x.status && x.status !== "(none)") e.status = x.status; if (x.text != null) e.transcript = x.text; return e; });
    let last = evs[0].t;
    for (const e of evs) { await p.waitForTimeout(Math.min(300, Math.max(0, (e.t - last) * 1000))); last = e.t; delete e.t; await p.fire([e]); } /* gaps cut to 0.3 s: the 2.2 s before "And mention" stays inside the wait */
    await p.waitForTimeout(400);
    const rows = await userRows(p);
    ok(rows.length === 3, `wanted 3 officer rows, got ${rows.length}: ${JSON.stringify(rows)}`);
    ok(rows[1] === "Please save the note. About And mention the scholarship program.", "the cut sentence wasn't joined: " + rows[1]);
    ok(!rows.some(r => r === "I" || r === "And mention" || r === "Please save"), "a piece was taken as the officer's words");
    ok(await p.evaluate(() => G.piecesN > 10 && G.heardN === 3), "the pieces weren't kept as captions only: " + (await p.evaluate(() => [G.piecesN, G.heardN])));
  });

  test("Final words (Dec 16): a bare \"Undo\" piece of \"Undo declining Daniel Reyes\" undoes nothing", async (p) => {
    await signIn(p); await live(p);
    await saveTask(p, "Send Ruth the scholarship letter");
    await p.fire([piece("u1", "Undo")]); await p.waitForTimeout(300);
    ok(await hasTask(p, "Send Ruth the scholarship letter"), "the piece \"Undo\" undid the save (the data loss of Dec 16)");
    await p.fire(final("u1", "Undo declining Daniel Reyes.")); await p.waitForTimeout(300);
    ok(await hasTask(p, "Send Ruth the scholarship letter"), "the whole sentence undid the save");
    ok(!(await userRows(p)).includes("Undo"), "the piece was logged as the officer's words");
  });

  test("Final words (Dec 16): unfinished words wait, and Ara's reply to them and a tool call in it are dropped", async (p) => {
    await signIn(p); await live(p);
    ok(await p.evaluate(() => !unfinished("Turn hands free on") && !unfinished("Log it in") && unfinished("Please save the note. About") && unfinished("Send it to")), "a whole command was read as unfinished, or a cut one as whole");
    await p.evaluate(() => { G.createAt = 0; G.asked = false; }); /* no reply the app asked for is outstanding: this one is the service's own */
    await p.fire(final("s1", "Please save the note. About")); await p.waitForTimeout(100);
    ok(await p.evaluate(() => !!G.heldTurn), "the unfinished words weren't held");
    await p.fire([{ type: "response.created" }]); await p.waitForTimeout(50);
    ok(await p.evaluate(() => G.dropNext), "Ara's reply to the unfinished words wasn't dropped: " + JSON.stringify(await p.evaluate(() => [G.asked, G.createAt, !!G.forced, !!G.heldTurn])) + (await p.log()).slice(-400));
    await p.fire([{ type: "response.function_call_arguments.done", call_id: "h1", name: "show_note_draft", arguments: "{}" }, { type: "response.done", response: { status: "cancelled" } }]); await p.waitForTimeout(200);
    ok(/while the officer's sentence was unfinished: nothing done/.test(await p.log()), "the tool call in the dropped reply was acted on: " + (await p.log()).slice(-300));
    await p.waitForTimeout(2600);
    ok(await p.evaluate(() => !G.heldTurn && __sent.some(s => s.includes("Go on?"))), "with nothing more, Ara wasn't asked to say \"Go on?\"");
    ok((await userRows(p)).includes("Please save the note. About"), "the unfinished words were never logged");
  });

  test("Final words (Dec 16): undo names the save; a minute on Ara asks first; \"put it back\" restores it", async (p) => {
    await signIn(p); await live(p);
    await saveTask(p, "Call Ruth about the gala");
    await said(p, "Undo."); await p.waitForTimeout(400);
    ok(!(await hasTask(p, "Call Ruth about the gala")), "undo didn't take the save back");
    ok(await p.evaluate(() => __sent.some(s => s.includes("Undone: the task for Ruth Abernathy. It's not saved."))), "the undo line didn't name what was undone");
    await said(p, "Put it back."); await p.waitForTimeout(400);
    ok(await hasTask(p, "Call Ruth about the gala"), "\"put it back\" didn't restore the save");
    await p.evaluate(() => { G.lastSave.at = Date.now() - 3 * 60e3; });
    await said(p, "Undo."); await p.waitForTimeout(400);
    ok(await hasTask(p, "Call Ruth about the gala"), "an undo 3 minutes on took the save back without asking");
    const q = "The last save was the task for Ruth Abernathy, 3 minutes ago. Do you want me to undo that, yes or no?";
    ok(await p.evaluate((q) => __sent.some(s => s.includes(q)), q), "Ara wasn't asked to name the save and ask first: " + (await p.log()).slice(-300));
    await p.says(q); await said(p, "Yes."); await p.waitForTimeout(400);
    ok(!(await hasTask(p, "Call Ruth about the gala")), "a yes to the named undo didn't take it back");
  });
};
