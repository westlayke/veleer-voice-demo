// Voice fix plan v1.6.7 (Real Ara #106 on 9f79fbf, Dec 18 2026; agreed by Kip Dec 19 12:18 AM ET): behind window.__afterPlay
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const audio = { type: "response.output_audio.delta", delta: btoa(String.fromCharCode(...new Array(9600).fill(1))) };
  const nudges = (p) => p.evaluate(() => __sent.filter(s => { const e = JSON.parse(s); return e.type === "response.create" && /didn't ask it\. Ask it now/.test((e.response || {}).instructions || ""); }).length);
  /* Ara's reply doesn't ask the handed question and still has about 2 s of sound to play when it is judged */
  const missedAsk = async (p, q) => { await p.evaluate((q) => { __sent.length = 0; forceSay(q); }, q); await p.waitForTimeout(200);
    await p.fire([{ type: "response.created" }, audio, audio, audio, audio, audio, { type: "response.output_audio_transcript.delta", delta: "Sure, let's keep going with Tom's details." }, { type: "response.done", response: { status: "completed" } }]);
    await p.waitForTimeout(300); const atDone = await nudges(p); await p.waitForTimeout(2600); return [atDone, await nudges(p)]; };

  test("v1.6.7 (__afterPlay on): a nudge judged while Ara's reply still plays waits for its end, then goes; the officer speaking first drops it; off, it goes at once", async (p) => {
    await p.evaluate(() => { window.__scripted = "none"; }).catch(() => {}); await signIn(p); await live(p);
    await p.evaluate(() => { window.__scripted = "none"; window.__afterPlay = "on"; });
    const on = await missedAsk(p, "What's Tom's email address?"), log = (await p.log()).slice(-900);
    ok(on[0] === 0 && on[1] >= 1 && /held until Ara's reply has finished playing/.test(log), "toggle on: the nudge didn't wait for the playback, or never went: " + JSON.stringify(on) + log);
    await p.evaluate(() => { checkEnd("", "sayWatch"); });
    await p.evaluate(() => { __sent.length = 0; forceSay("What's Tom's mobile number?"); }); await p.waitForTimeout(200);
    await p.fire([{ type: "response.created" }, audio, audio, audio, audio, audio, { type: "response.output_audio_transcript.delta", delta: "Sure, let's keep going." }, { type: "response.done", response: { status: "completed" } }]);
    await p.waitForTimeout(300); await p.evaluate(() => { window.__speech(true); window.__speech(false); }); await said(p, "Hold on a second."); await p.waitForTimeout(2600);
    ok((await nudges(p)) === 0 && /officer spoke before Ara's reply finished playing/.test(await p.log()), "toggle on: the held nudge went after the officer spoke: " + (await p.log()).slice(-600));
    await p.evaluate(() => { checkEnd("", "sayWatch"); window.__afterPlay = "off"; });
    const off = await missedAsk(p, "What's Tom's address?");
    ok(off[0] === 1, "toggle off: the nudge didn't go at once as before: " + JSON.stringify(off));
    await p.evaluate(() => { window.__scripted = "all"; });
  });
};
