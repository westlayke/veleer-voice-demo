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
};
