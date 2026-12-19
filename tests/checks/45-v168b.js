// Voice fix plan v1.6.8 commit 2 (Kay's Jacqueline bug 2, mxtfst04 20:28:51-20:29:02Z; Kip's go Dec 19 3:07 AM ET): behind window.__handedBack
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  /* None: the task is saved by a yes, the save line is handed to Ara, and the line drops before she says it */
  const dropBeforeSaveLine = async (p, text, own) => {
    await p.evaluate(() => { V = null; G.saveCheck = null; G.hfYesAt = 0; G.lastSave = null; }); await said(p, `Add a task for Ruth Abernathy: ${text}, due December 30.`);
    await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text, due: "2026-12-30" }); await p.waitForTimeout(150);
    await p.evaluate(() => { if (V && !G.saveCheck) hfSave("t", { confirmed: false }); });
    const rb = await p.evaluate(() => { const w = checkNow("sayWatch"); return w && w.q; }); if (rb) { await p.says(rb); await p.waitForTimeout(200); }
    await said(p, "Yes."); if (own) await p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: own }]); /* her own reply to the yes, muted (__handedKeep) */
    await p.waitForTimeout(300);
    const sl = await p.evaluate(() => { const w = checkNow("sayWatch"); return w && w.q; });
    const saved = await p.evaluate((text) => window.__demo.state.tasks.some(t => t.text === text), text);
    const n0 = (await p.log()).length; await p.evaluate(() => { __sent.length = 0; __ws.onclose({ code: 1006, reason: "" }); }); await live(p); await p.waitForTimeout(1500);
    const asks = await p.evaluate(() => __sent.map(s => JSON.parse(s)).filter(e => e.type === "response.create" || (e.type === "session.update" && e.session && e.session.instructions)).map(e => JSON.stringify(e)).join(" "));
    return { sl, saved, asks, log: (await p.log()).slice(n0) }; };

  test("v1.6.8 commit 2 (__handedBack on, None): a drop before Ara says the handed save line brings that line back on the new line; off, as before", async (p) => {
    await p.evaluate(() => { window.__scripted = "none"; }).catch(() => {}); await signIn(p); await live(p);
    await p.evaluate(() => { window.__scripted = "none"; window.__handedBack = "on"; });
    const on = await dropBeforeSaveLine(p, "Send Ruth the gala invitation");
    ok(on.saved && on.sl && !/Yes to save/.test(on.sl), "setup: the task wasn't saved by the yes, or no save line was handed: " + JSON.stringify(on.sl) + on.log);
    ok(/line dropped before Ara said the line handed to her/.test(on.log) && on.asks.includes(on.sl.slice(0, 40)), "toggle on: the save line didn't come back after the drop: " + on.log + on.asks.slice(0, 600));
    ok(!/Yes to save, or no to change something/.test(on.asks), "toggle on: the saved task's read-back was asked again: " + on.asks.slice(0, 600));
    const muted = await dropBeforeSaveLine(p, "Email Ruth the gala program", "Saving it."); /* Kip's A/B on 5e07083 (mxu5csic): the muted "Saving it." counted as her saying the line */
    ok(/line dropped before Ara said the line handed to her/.test(muted.log) && muted.asks.includes(muted.sl.slice(0, 40)), "toggle on: Ara's own muted reply stopped the save line coming back: " + muted.log.slice(0, 1500));
    await p.evaluate(() => { window.__handedBack = ""; });
    const off = await dropBeforeSaveLine(p, "Call Ruth about the gala");
    ok(off.saved && !/line dropped before Ara said the line handed to her/.test(off.log), "toggle off: the old reconnect changed: " + off.log);
    await p.evaluate(() => { window.__scripted = "all"; });
  });
};
