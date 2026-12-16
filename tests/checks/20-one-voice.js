// One voice, one owner (plan v1.1 item 3, Dec 16 2026, agreed by Carverhill's tester Kip and Claude): Ara's words with a refused tool call, her
// replies after the app's own undo, her repeat of the app's question and a second stop after the end are never heard.
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const araRows = (p) => p.evaluate(() => __logs.flatMap(l => l.events || [l]).concat(ACT.q).filter(r => r.role === "grok").map(r => r.text));

  test("One voice (Dec 16): \"Saving it.\" with a refused save_form is dropped, not heard", async (p) => {
    await signIn(p); await live(p);
    await said(p, "Save it.");
    await p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: "Saving it." }, { type: "response.function_call_arguments.done", call_id: "r1", name: "save_form", arguments: "{\"confirmed\":true}" }, { type: "response.done", response: { status: "completed" } }]);
    await p.waitForTimeout(300);
    ok(/Ara's words with the refused call are dropped, not heard \("Saving it\."\)/.test(await p.log()), "the filler with the refused call wasn't dropped: " + (await p.log()).slice(-300));
    ok(!(await araRows(p)).includes("Saving it."), "the dropped filler was logged as said");
  });

  test("One voice (Dec 16): after the app's \"Undone\" line, Ara's own reply about the undo is dropped", async (p) => {
    await signIn(p); await live(p);
    await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the brochure", due: "2026-12-30" }); await said(p, "Yes, save it."); await p.waitForTimeout(400);
    await said(p, "Undo."); await p.waitForTimeout(300);
    await p.evaluate(() => { G.asked = false; G.createAt = 0; });
    await p.says("The app handles undos itself, so I can't take that back."); await p.waitForTimeout(200);
    ok(!(await araRows(p)).some(t => /handles undos itself/.test(t)), "Ara's reply after the app's undo was heard: " + (await p.log()).slice(-300));
  });

  test("One voice (Dec 16): Ara's repeat of the app's question straight after it is cut", async (p) => {
    await signIn(p); await live(p);
    const q = "A counter means the investor offered a different amount. What amount did they offer?";
    await p.evaluate((q) => { G.lastLine = { app: true, line: q, text: q, at: Date.now(), from: Date.now() - 3000, resp: G.respSeq }; G.asked = false; G.createAt = 0; }, q);
    await p.says("What amount did they offer for the counter?"); await p.waitForTimeout(200);
    ok(/Ara repeated the app's question straight after it/.test(await p.log()), "Ara's copy of the question wasn't cut: " + (await p.log()).slice(-300));
  });

  test("One voice (Dec 16): a second stop_conversation after the end is confirmed is quiet", async (p) => {
    await signIn(p); await live(p);
    await said(p, "That's all, goodbye.");
    await ara(p, "stop_conversation", {});
    const n = await p.evaluate(() => __sent.filter(s => s.includes('"response.create"')).length);
    const r = await ara(p, "stop_conversation", {});
    ok(r.already_ending && await p.evaluate((n) => __sent.filter(s => s.includes('"response.create"')).length === n, n), "the second stop wasn't quiet: " + JSON.stringify(r));
  });

  test("One voice (Dec 16): an owned moment ends when the officer speaks; Ara's own line doesn't end it; the next app line holds only while it plays", async (p) => {
    await signIn(p); await live(p);
    const w = await p.evaluate(() => { floorOwn("undo"); const a = floorWhy().why; smSend("FLOOR_FREE"); const b = floorWhy() && floorWhy().why; smSend("SPEECH_START"); const c = floorWhy(); smSend("APP_LINE"); return [a, b, c, floorWhy().why]; });
    ok(JSON.stringify(w) === JSON.stringify(["undo", "undo", null, "line"]), "the floor's owner went wrong: " + JSON.stringify(w));
  });
};
