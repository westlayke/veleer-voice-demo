// The turn interpreter (B, Dec 16 2026, Carverhill: "Merge into B as turn interpreter"): one reading of the officer's words for every question,
// words said over Ara's line (Kip's interruption kinds), and one table of refusal lines
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const araSays = (p, text) => p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: text }, { type: "response.done", response: { status: "completed" } }]);

  test("Turn interpreter (Dec 16): today's calls and Kip's interruption kinds read the same way for every question", async (p) => {
    await signIn(p);
    const cases = [
      ["Yes.", "", "yes"], ["Looks good.", "", "yes"], ["Lock it in.", "", "yes"], ["That's all.", "", "yes"],
      ["Give me an", "", "partial"], ["Give me an", "hangup", "partial"], ["Yes, but", "", "partial"], ["Yes, I'd like to", "", "yes"], ["So the—", "", "partial"],
      ["You already saved it.", "", "other"], ["Nothing else. Thanks.", "", "end"], ["That's it for now. Thanks.", "", "end"], ["Goodbye.", "", "end"],
      ["Nothing else. Thanks.", "hangup", "yes"], ["That's it for now. Thanks.", "end", "yes"], ["No, keep going.", "end", "no"], ["Yes.", "hangup", "yes"],
      ["Hold on.", "", "hold"], ["Hang on a second.", "", "hold"], ["Give me a minute.", "", "hold"], ["Let me check.", "", "hold"], ["Wait.", "", "hold"],
      ["I'll leave it for now.", "", "no"], ["No.", "", "no"], ["Not now.", "", "no"], ["No, to change something.", "", "no"],
      ["Actually, the amount should be ten thousand.", "", "correction"], ["Wait, that's wrong.", "", "correction"],
      ["What's the date on that?", "", "side"], ["Nothing else.", "hangup", "yes"], ["Let's do that for her.", "", "other"], ["No, change the amount to", "", "correction"], ["How many do I have left?", "", "side"],
      ["So", "", "partial"], ["Question", "", "partial"], ["Well", "", "partial"], ["Sure.", "", "yes"], ["Great.", "", "yes"], ["Do it.", "", "yes"], ["Go for it.", "", "yes"], ["Perfect.", "", "yes"] /* Kip round 3, Dec 16: "So" and "Question" were yeses */];
    const bad = await p.evaluate((cs) => cs.filter(([t, q, k]) => readTurn(t, q) !== k).map(([t, q, k]) => `"${t}"${q ? " (" + q + ")" : ""}: ${readTurn(t, q)}, wanted ${k}`), cases);
    ok(!bad.length, "read wrongly: " + bad.join("; "));
    const yn = await p.evaluate(() => [turnYesNo("Yes."), turnYesNo("Nothing else. Thanks."), turnYesNo("Hold on."), turnYesNo("You already saved it."), appYes("Give me an"), appYes("Let me check."), turnYesNo("Okay, bye.")]);
    ok(JSON.stringify(yn) === JSON.stringify(["yes", "no", null, null, false, false, null]), "the yes-or-no readers disagree with the interpreter: " + JSON.stringify(yn));
  });

  test("Turn interpreter (Dec 16): the hang-up question ignores a cut-off start and ends on \"Nothing else. Thanks.\"", async (p) => {
    await signIn(p); await live(p);
    await p.evaluate(() => { window.__noAutoForce = true; idleStart(); }); await p.waitForTimeout(150);
    await said(p, "Give me an"); await p.waitForTimeout(250);
    ok(await p.evaluate(() => !G.goodbye), "\"Give me an\" was taken as a yes to hanging up: " + (await p.log()).slice(-300));
    await p.evaluate(() => { idleStart(); }); await p.waitForTimeout(150);
    await said(p, "Nothing else. Thanks."); await p.waitForTimeout(250);
    ok(await p.evaluate(() => G.goodbye), "\"Nothing else. Thanks.\" didn't end the call: " + (await p.log()).slice(-300));
  });

  test("Turn interpreter (Dec 16): \"Hold on\" over Ara's line is logged as an interruption, and the hang-up question waits a minute (Ara answers it herself, once)", async (p) => {
    await signIn(p); await live(p);
    await p.evaluate(() => { G.interrupt = { at: Date.now(), left: 3.1, line: "A substantive interaction needs a next step.", readback: false, q: "", form: "" }; });
    await said(p, "Hold on."); await p.waitForTimeout(250);
    const log = await p.log();
    ok(/Interruption: hold \("Hold on\."\) over "A substantive interaction needs a next step\." with 3\.1 s left/.test(log), "no interruption row: " + log.slice(-300));
    ok(await p.evaluate(() => holding() && !G.interrupt), "the hold didn't pause the hang-up question");
    const extra = await p.evaluate(() => __sent.filter(s => s.includes('"response.create"') && s.includes("wait")).length);
    ok(extra === 0, "the hold asked Ara for a second reply");
    await said(p, "Okay, I'm back."); await p.waitForTimeout(200);
    ok(await p.evaluate(() => !holding()), "the hold outlasted the officer's next words");
  });

  test("Turn interpreter (Dec 16): \"I'll leave it for now\" is a no, so Ara's promise after it isn't nudged into opening a form", async (p) => {
    await signIn(p); await live(p);
    await said(p, "I'll leave it for now."); await p.waitForTimeout(150);
    await araSays(p, "Okay, let's accept it later then."); await p.waitForTimeout(300);
    ok(!/asked again for the tool call/.test(await p.log()), "a decline was nudged into a form: " + (await p.log()).slice(-300));
  });

  test("Turn interpreter (Dec 16): every refusal tells Ara never to say the app failed, and an unclear answer to the read-back gets the table's line", async (p) => {
    await signIn(p); await live(p);
    const r = await p.evaluate(() => { toolReply("c1", { ok: false, error: "Not ready." }); const out = __sent.map(s => JSON.parse(s)).filter(e => e.item && e.item.call_id === "c1").pop(); return JSON.parse(out.item.output); });
    ok(r.ok === false && /Never tell the officer the app failed/.test(r.next || ""), "a refusal went to Ara without the rule: " + JSON.stringify(r).slice(0, 300));
    const line = await p.evaluate(() => REFUSE.unclear);
    ok(line === "Should I save it, or change something?", "the unclear-answer line changed: " + line);
  });
};
