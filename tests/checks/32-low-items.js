// Kip's low hardening items (Dec 17 8:46 AM ET): session updates wait for the running reply; a quick restart can't trip old timers.
module.exports = ({ test, ok, signIn, ara }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const updates = (p) => p.evaluate(() => __sent.filter(s => String(s).includes("\"session.update\"")).length);

  test("Low items (Kip, Dec 17): a speed change during Ara's reply waits for it to finish before the session.update goes", async (p) => {
    await signIn(p); await live(p);
    await p.fire([{ type: "response.created" }, { type: "response.output_audio.delta", delta: "AAAA" }]); await p.waitForTimeout(150);
    const n0 = await updates(p); await p.evaluate(() => whenIdle("sess")); await p.waitForTimeout(200); /* what set_speaking_speed and the theme tools call */
    ok(await updates(p) === n0, "the session.update went mid-reply");
    await p.evaluate(() => { G.playHead = 0; }); await p.fire([{ type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(400);
    ok(await updates(p) > n0, "the session.update never went after the reply");
  });

  test("Low items: an early-final timer or a held release after a quick restart does nothing and throws nothing", async (p) => {
    await signIn(p); await live(p);
    const r = await p.evaluate(() => { const errs = []; try { G.earlyFinals = undefined; releaseEarly("x1"); } catch (e) { errs.push(String(e)); } return errs.join(); });
    ok(r === "", "releaseEarly threw after a restart: " + r);
    ok(await p.evaluate(() => CALL_TIMERS.includes("heldTimer")), "the held-words timer isn't cleared with the call");
  });
};
