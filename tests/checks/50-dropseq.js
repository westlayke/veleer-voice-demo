// __dropSeq (Kip's OK Dec 19 8:05 AM ET): a drop mark belongs to one reply, so a cancel that hits an already-finished reply can't eat the next one
// (All T7 a7706a6c-mxrcv5nc, c044c125-mxscva51: 9 s of silence after "Save")
module.exports = ({ test, ok, signIn }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const audio = { type: "response.output_audio.delta", delta: btoa(String.fromCharCode(...new Array(9600).fill(1))) };
  const reply = (p, words) => p.fire([{ type: "response.created" }, audio, { type: "response.output_audio_transcript.delta", delta: words }, { type: "response.done", response: { status: "completed" } }]);
  const heard = (p, words) => p.evaluate((w) => String(G.lastBot || "").includes(w), words);
  /* a reply finishes (its response.done came), the app drops it while it still plays, then Ara's next reply comes */
  const staleCase = async (p, words) => { await reply(p, "Saving."); await p.waitForTimeout(150);
    await p.evaluate(() => { G.forced = null; dropReply("test: the officer went on speaking", true); }); await p.waitForTimeout(150);
    await reply(p, words); await p.waitForTimeout(400); return heard(p, words); };

  test("__dropSeq (on): a drop after a reply's done is cleared when the next reply starts, so that reply plays; the idle check-in mark binds to the next reply within 5 s and ends on speech; off, as before", async (p) => {
    await signIn(p); await live(p);
    await p.evaluate(() => { window.__dropSeq = "on"; });
    ok(await staleCase(p, "Decision recorded. What's next?"), "toggle on: the next reply was eaten by the old drop mark: " + (await p.log()).slice(-400));
    ok(/A drop mark from an earlier reply was cleared/.test(await p.log()), "toggle on: no log row for the cleared mark");
    await p.evaluate(() => { G.dropNext = false; markDrop("next"); }); await reply(p, "Are you still there, Kip?"); await p.waitForTimeout(300);
    ok(!(await heard(p, "Are you still there, Kip?")) && !(await p.evaluate(() => G.dropNext)), "toggle on: the idle check-in within 5 s wasn't dropped, or its mark stayed");
    await p.evaluate(() => { markDrop("next"); }); await p.fire([{ type: "input_audio_buffer.speech_started" }, { type: "input_audio_buffer.speech_stopped" }]); await p.waitForTimeout(100);
    await reply(p, "Sure, opening it now."); await p.waitForTimeout(300);
    ok(await heard(p, "Sure, opening it now."), "toggle on: after the officer spoke, the idle mark still dropped her reply");
    await p.evaluate(() => { window.__dropSeq = "off"; G.dropNext = false; });
    ok(!(await staleCase(p, "Pledge recorded. What's next?")), "toggle off changed: the next reply played after a drop on a finished reply");
    await p.evaluate(() => { G.dropNext = false; window.__dropSeq = ""; });
  });
};
