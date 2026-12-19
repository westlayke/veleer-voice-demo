// __nudgeAsk (Kip's v1.6.7 distraction A/B, Dec 19; Kip's OK 6:42 AM ET): the say-check nudge asks only the question; a paraphrase of a single question counts
module.exports = ({ test, ok, signIn }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const nudge = async (p, q, reply) => { await p.evaluate((q) => { __sent.length = 0; checkEnd("", "sayWatch"); forceSay(q); }, q); await p.waitForTimeout(200);
    await p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: reply }, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(700);
    return p.evaluate(() => __sent.map(s => JSON.parse(s)).filter(e => e.type === "response.create").map(e => (e.response || {}).instructions || "").filter(i => /Ask only this|didn't ask it/.test(i)).join(" || ")); };

  test("__nudgeAsk (on, None): the nudge asks only the question without quoting her reply; a paraphrase naming the same person counts; off, as before", async (p) => {
    await p.evaluate(() => { window.__scripted = "none"; }).catch(() => {}); await signIn(p); await live(p);
    const judged = await p.evaluate(() => [
      askedInOwnWords("Sure. Would you like to log a substantive interaction with Tom now?", "The next step is to log a substantive interaction. Do you want to log it with Tom now, yes or no?"),
      askedInOwnWords("Anything else I can help with?", "Do you want to log a substantive interaction with Tom now, yes or no?"),
      askedInOwnWords("Do you want to log a substantive interaction with Ruth now?", "Do you want to log a substantive interaction with Tom now, yes or no?"),
      askedInOwnWords("What would you like to do?", "Do you want to do that now, yes or no?")]);
    ok(judged.join() === "true,false,false,false", "paraphrase judge: " + judged.join());
    await p.evaluate(() => { window.__scripted = "none"; window.__nudgeAsk = "on"; });
    const missed = await nudge(p, "What's Tom's email address?", "Ask Planning is the stage where the officer plans the ask, with the amount and date.");
    ok(/Don.t repeat, summarise or answer your last reply again\. Ask only this, word for word, and nothing else: "What's Tom's email address\?"$/.test(missed) && !/Ask Planning/.test(missed), "toggle on, nudge: " + missed);
    const para = await nudge(p, "Do you want to log a substantive interaction with Tom now, yes or no?", "Got it. Shall we log a substantive interaction with Tom now?");
    ok(para === "", "toggle on: a paraphrase was nudged: " + para);
    await p.evaluate(() => { window.__nudgeAsk = ""; });
    const off = await nudge(p, "What's Tom's mobile number?", "Ask Planning is the stage where the officer plans the ask.");
    ok(/Your last reply \("Ask Planning is the stage/.test(off), "toggle off changed: " + off);
    await p.evaluate(() => { checkEnd("", "sayWatch"); window.__scripted = "all"; });
  });
};
