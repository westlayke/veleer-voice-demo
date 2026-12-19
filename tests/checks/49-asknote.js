// __askNote (Kip's __nudgeAsk A/B with __afterPlay, Dec 19 7:13 AM ET; Kip's OK 7:15 AM ET): a note item closes the earlier turn before the nudge and the 13 s re-ask
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const seq = (p) => p.evaluate(() => __sent.map(s => JSON.parse(s)).filter(e => e.type === "response.create" || e.type === "conversation.item.create").map(e => e.type === "response.create" ? "create" : (((e.item || {}).content || [{}])[0].text || "").includes("Ask only this now") ? "note" : "item"));
  const nudgeSeq = async (p, q) => { await p.evaluate((q) => { checkEnd("", "sayWatch"); __sent.length = 0; forceSay(q); __sent.length = 0; }, q); await p.waitForTimeout(150);
    await p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: "Ask Planning is the stage where you plan the ask." }, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(700); return seq(p); };
  const reaskSeq = async (p) => { await p.evaluate(() => { checkEnd("", "sayWatch"); __sent.length = 0; G.asked = false; G.turnOpen = 0; G.loudAt = 0; G.formReaskAt = 0; G.lastAct = 0; formReask(20000); }); await p.waitForTimeout(300); return seq(p); };

  test("__askNote (on, None): the say-check nudge and the 13 s re-ask send a note item, then the request; off, the bare request as before", async (p) => {
    await p.evaluate(() => { window.__scripted = "none"; }).catch(() => {}); await signIn(p); await live(p);
    await p.evaluate(() => { window.__scripted = "none"; window.__askNote = "on"; });
    const on = await nudgeSeq(p, "What's Tom's email address?");
    ok(on.join() === "note,create", "toggle on, nudge: " + on.join());
    await said(p, "Add a new contact, Tom Reed."); await ara(p, "show_contact_draft", { first: "Tom", last: "Reed" }); await p.waitForTimeout(300);
    const re = await reaskSeq(p); const log = await p.log();
    ok(/Ara is asked to put the pending question again/.test(log) && re.join() === "note,create", "toggle on, re-ask: " + re.join() + " " + log.slice(-300));
    await p.evaluate(() => { window.__askNote = "off"; });
    const off = await nudgeSeq(p, "What's Tom's mobile number?"), reOff = await reaskSeq(p);
    ok(off.join() === "create" && reOff.join() === "create", "toggle off changed: " + off.join() + " / " + reOff.join());
    await p.evaluate(() => { checkEnd("", "sayWatch"); window.__scripted = "all"; });
  });
};
