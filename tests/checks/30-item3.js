// Item 3 (Carverhill, Dec 17 6:53 AM ET, option A): a question over the read-back is answered, then the talked-over part is said again at once.
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const setup = async (p, on = true) => { await signIn(p); await live(p); await p.evaluate((v) => { window.__sideReplay = v; }, on ? "on" : "off");
    await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the spring invitation", due: "2026-12-30" });
    await p.evaluate(() => { G.saveCheck.cutAt = Date.now(); G.saveCheck.replay = "You missed: due Dec 30. Yes to save, or no to change something?"; }); };
  const saved = (p) => p.evaluate(() => window.__demo.state.tasks.some(t => t.text === "Send Ruth the spring invitation"));

  test("Item 3 (Dec 17, window.__sideReplay on): a question over the read-back is answered, the missed part follows at once, and one yes saves", async (p) => {
    await setup(p);
    await said(p, "Which Ruth is this, the one in Boise?"); await p.waitForTimeout(300);
    ok(/Ara answers it, then the talked-over part/.test(await p.log()), "the side question wasn't answered first: " + (await p.log()).slice(-400));
    ok(await p.evaluate(() => !__sent.some(x => String(x).includes("talked over your read-back with a question"))), "M1: in All a guide went on top of her own answer (two answers)");
    await p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: "Ruth Abernathy, your contact in Boise." }, { type: "response.done", response: { status: "completed" } }]);
    await p.waitForTimeout(900);
    ok(/You missed: due Dec 30\. Yes to save, or no to change something\?/.test(await p.log()), "the missed part didn't follow the answer: " + (await p.log()).slice(-400));
    await p.evaluate(() => { G.hfYesAt = 0; G.lastBot = "You missed: due Dec 30. Yes to save, or no to change something?"; recent("Ara", G.lastBot);
      G.playHead = 0; G.lastLine = { at: Date.now(), text: G.lastBot }; rbTalkOver(); }); /* the replay played to its end */
    await said(p, "Yes."); await p.waitForTimeout(400);
    ok(await saved(p), "one yes after the replay didn't save: " + (await p.log()).slice(-300));
  });

  test("Item 3 toggle off (the default until A vs B): the old way, no replay after the answer", async (p) => {
    await setup(p, false);
    await said(p, "Which Ruth is this, the one in Boise?"); await p.waitForTimeout(300);
    await p.fire([{ type: "response.created" }, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(900);
    ok(!/You missed: due Dec 30/.test(await p.log()), "the replay played with the toggle off");
  });
  test("Item 3 M1 (Kip, Dec 17, None): her own reply to the side question is cut or dropped, and one guided reply answers it with the handed words", async (p) => {
    await setup(p); await p.evaluate(() => { window.__scripted = "none"; });
    await p.fire([{ type: "response.created" }, { type: "response.output_audio.delta", delta: "AAAA" }, { type: "response.output_audio_transcript.delta", delta: "Sure, Ruth is" }]); await p.waitForTimeout(150);
    await said(p, "Which Ruth is this, the one in Boise?"); await p.waitForTimeout(200);
    await p.fire([{ type: "response.done", response: { status: "cancelled" } }]); await p.waitForTimeout(1200);
    ok(/own reply to the side question: cut/.test(await p.log()) && await p.evaluate(() => __sent.some(x => String(x).includes("response.cancel")) && __sent.some(x => String(x).includes("word for word") && String(x).includes("You missed: due Dec"))), "None: her own reply wasn't cut, or no one guided reply: " + (await p.evaluate(() => JSON.stringify(__sent.filter(x => !/input_audio_buffer.append/.test(String(x))).filter(x => String(x).includes("word for word")).map(x => String(x).slice(-300))))));
  });

  test("Item 3 M1 (None): an unrequested reply that starts just after the side question is dropped", async (p) => {
    await setup(p); await p.evaluate(() => { window.__scripted = "none"; });
    await said(p, "Which Ruth is this, the one in Boise?"); await p.waitForTimeout(300);
    await p.evaluate(() => { G.asked = 0; G.createAt = 0; });
    await p.fire([{ type: "response.created" }]); await p.waitForTimeout(150);
    ok(/own reply to the side question: dropped/.test(await p.log()) && await p.evaluate(() => G.dropNext), "None: her unrequested reply wasn't dropped: " + (await p.log()).slice(-300));
  });
  test("Item 3 fixes (Kip, Dec 17 None B1/B3, B2): a side question over the closing question, after a pause, is answered and the question asked again; the retry asks only for the words", async (p) => {
    await signIn(p); await live(p); await p.evaluate(() => { window.__sideReplay = "on"; window.__scripted = "none"; });
    await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the spring invitation", due: "2026-12-30" });
    await p.evaluate(() => { G.saveCheck.overQ = Date.now(); G.saveCheck.overQText = "Yes to save, or no to change something?"; rbTalkOver(); }); /* the pause: a second speech start with nothing playing */
    await said(p, "Quick question, does Ruth Abernathy have an email address on file?"); await p.waitForTimeout(300);
    ok(/A question over the read-back/.test(await p.log()) && await p.evaluate(() => __sent.some(x => String(x).includes("word for word: \\\"Yes to save, or no to change something?"))), "the side question over the closing question didn't get the question again: " + (await p.log()).slice(-400));
    ok(await p.evaluate(() => { const w = checkNow("sayWatch"); return !!w && /^Say this now, word for word/.test(w.guide) && !/Answer it/.test(w.guide); }), "the retry carries the answer part again: " + await p.evaluate(() => JSON.stringify(checkNow("sayWatch"))));
  });
};
