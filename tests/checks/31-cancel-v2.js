// Cancel hygiene (Kip's cancel audit, Dec 17 8:46 AM ET): behind the cancelV2 preview toggle, A/B on All T7 first.
module.exports = ({ test, ok, signIn }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const setup = async (p, on) => { await signIn(p); await live(p); await p.evaluate((v) => { window.__cancelV2 = v; }, on ? "on" : "off"); };
  const running = (p, words) => p.fire([{ type: "response.created" }, { type: "response.output_audio.delta", delta: "AAAA" }, { type: "response.output_audio_transcript.delta", delta: words }]);
  const cancels = (p) => p.evaluate(() => __sent.filter(s => String(s).includes("response.cancel")).length);
  const followOn = (p, heard) => p.evaluate((h) => { G.lastHeard = { text: h, at: Date.now() }; G.lastFinalAt = Date.now(); G.respTool = null; G.respAsked = null; G.forced = null; G.pendingForce = null; G.handed = null; G.savedAt = 0; dropReply("the officer went on speaking", true); }, heard);

  test("Cancel V2 (Kip, Dec 17): a follow-on after a short yes keeps Ara's running reply; after a longer sentence it is cut, muted and logged as not heard; off keeps the old cut", async (p) => {
    await setup(p, true); await running(p, "Saved. What next?"); await p.waitForTimeout(150);
    let n0 = await cancels(p); await followOn(p, "Yes."); ok(await cancels(p) === n0, "V2: the reply to a short yes was cancelled");
    await followOn(p, "Tell me about Ruth's last gift and her pledge"); await p.waitForTimeout(100);
    ok(await cancels(p) === n0 + 1 && await p.evaluate(() => G.cancelAt > 0 && G.cancelSeq === G.respSeq), "V2: the follow-on after a sentence didn't cancel with cancelAt and cancelSeq");
    await p.fire([{ type: "response.done", response: { status: "cancelled" } }]); await p.waitForTimeout(150);
    ok(/Cancelled, not heard: "Saved\. What next\?"/.test(await p.log()), "V2: the cancelled words weren't logged as not heard: " + (await p.log()).slice(-300));
  });

  test("Cancel V2 off (baseline): a follow-on after a short yes still cuts the running reply", async (p) => {
    await setup(p, false); await running(p, "Saved. What next?"); await p.waitForTimeout(150);
    const n0 = await cancels(p); await followOn(p, "Yes."); ok(await cancels(p) === n0 + 1, "off: the old follow-on cut changed");
  });

  test("Cancel V2 (M2, H1): the idle timer and the doubled-reply cut leave the app's own line alone", async (p) => {
    await setup(p, true); await p.evaluate(() => { G.forced = { text: "Saved: task for Ruth.", at: Date.now() }; G.lastAct = 0; G.idleEnding = false; G.idleAt = 0; });
    const n0 = await cancels(p); await p.fire([{ type: "input_audio_buffer.timeout_triggered" }]); await p.waitForTimeout(150);
    ok(await cancels(p) === n0 && /app's own line was due: no check-in drop/.test(await p.log()) && await p.evaluate(() => !G.idleEnding && !G.dropIdle), "M2: the idle timer cut or hung up over the app's line");
    await p.evaluate(() => { G.retriedAt = Date.now() - 1000; G.asked = 0; G.spokeSince = Date.now(); G.heardSinceRetry = false; });
    await p.fire([{ type: "response.created" }]); await p.waitForTimeout(150);
    ok(await cancels(p) === n0 && await p.evaluate(() => !G.dropNext), "H1: the doubled-reply cut landed on the app's line");
  });
  test("Cancel V2: a tool call in a reply the follow-on cut is ignored; one in a reply cut by the officer's yes still runs", async (p) => {
    await setup(p, true); await running(p, "Let me save that."); await p.waitForTimeout(150);
    await followOn(p, "Tell me about Ruth's last gift and her pledge");
    await p.fire([{ type: "response.function_call_arguments.done", name: "get_tasks", call_id: "cx1", arguments: "{}" }]); await p.waitForTimeout(200);
    ok(/get_tasks ignored: it came in a reply the app dropped/.test(await p.log()), "a tool call in the cut reply ran: " + (await p.log()).slice(-300));
    await p.fire([{ type: "response.done", response: { status: "cancelled" } }]); await running(p, "Okay."); await p.waitForTimeout(150);
    await p.evaluate(() => cancelReply("", true));
    await p.fire([{ type: "response.function_call_arguments.done", name: "get_tasks", call_id: "cx2", arguments: "{}" }]); await p.waitForTimeout(200);
    ok(((await p.log()).match(/get_tasks ignored/g) || []).length === 1, "the kept tool call was ignored too: " + (await p.log()).slice(-300));
  });
};
