// __resumeSaved v2 (Kip's go Dec 19 11:18 AM ET, after 6e32465d-mxum0qkb / 68aacd65-mxum53y1): a drop right after a tap save reconnects at once;
// on, the ask says the form was saved by tap, a reply that starts with the old read-back is cut and refused, and the question check goes by content words
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const audio = { type: "response.output_audio.delta", delta: btoa(String.fromCharCode(...new Array(9600).fill(1))) };
  const reply = (p, words) => p.fire([{ type: "response.created" }, audio, { type: "response.output_audio_transcript.delta", delta: words }, { type: "response.done", response: { status: "completed" } }]);
  const asks = (p) => p.evaluate(() => __sent.map(s => JSON.parse(s)).filter(e => e.type === "response.create").map(e => (e.response && e.response.instructions) || ""));
  const RB = "New task for Ruth Abernathy: Send Ruth the board deck, Dec 30. Yes to save, or no to change something?";
  const run = async (p, flag) => {
    await p.evaluate((f) => { window.__scripted = "none"; window.__resumeSaved = f; window.addEventListener("unhandledrejection", e => { window.__rej = String(e.reason && e.reason.message || e.reason); }); }, flag);
    await said(p, "Add a task to send Ruth the board deck, due December 30."); await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the board deck", due: "2026-12-30" }); await p.waitForTimeout(300);
    await reply(p, RB); await p.waitForTimeout(100);
    await p.tap("[data-act=save]"); await p.waitForTimeout(200);
    await p.evaluate(() => { __sent.length = 0; __ws.onclose({ code: 1005 }); }); await p.waitForTimeout(1800);
    const ask = (await asks(p)).find(a => /where we were/.test(a)) || "";
    const order = await p.evaluate(() => __sent.map(s => JSON.parse(s)).filter(e => e.type === "response.create" || e.type === "conversation.item.create").map(e => e.type === "response.create" ? ((e.response && e.response.instructions) || "").includes("where we were") ? "ask" : "create" : (((e.item || {}).content || [{}])[0].text || "").includes("tapped Save") ? "note" : "item"));
    const ack = await p.evaluate(() => G.saveAck);
    await reply(p, RB); await p.waitForTimeout(600);
    return { rej: await p.evaluate(() => window.__rej || ""), log: await p.log(), ask, order, ack };
  };

  test("__resumeSaved v2-v3 (default on): a drop right after a tap save reconnects at once; on, the ask says it was saved by tap, the old read-back is cut and refused; off, as before", async (p) => {
    await signIn(p); await live(p);
    const on = await run(p, "");
    ok(!on.rej && /Reconnecting \(1\): the voice line dropped/.test(on.log), "the reconnect after a tap save didn't start: " + on.rej + " " + on.log.slice(-300));
    ok(/saved that form \(by tapping Save\)/.test(on.ask) && /Task added/.test(on.ask), "toggle on: the ask isn't the save with the tap clause: " + on.ask.slice(0, 300));
    ok(/started the saved form's read-back again after the reconnect: cut/.test(on.log) && /didn't ask the pending question/.test(on.log) && !/Ara said where we were on try 1/.test(on.log), "toggle on: the old read-back wasn't cut and refused: " + on.log.slice(-500));
    ok(on.order.indexOf("note") >= 0 && on.order.indexOf("note") < on.order.indexOf("ask") && !on.ack, "v3: no note before the saved ask, or the tapped-save check still armed: " + JSON.stringify({ order: on.order, ack: on.ack }));
    /* v3 #1 (always on): the form's own saved word counts as seeing the tapped save */
    await p.evaluate(() => { G.saveAck = { at: Date.now() - 1000, action: "task", who: "Ruth Abernathy", next: "say exactly: \"x\"" }; saveAckCheck("Task added for Ruth Abernathy. Do you want to do that now, yes or no?"); });
    ok(!/Ara missed the tapped save/.test(await p.log()), "saveAckCheck: 'Task added' counted as missing the save");
    await p.evaluate(() => { G.saveAck = { at: Date.now() - 1000, action: "task", who: "Ruth Abernathy", next: "say exactly: \"x\"" }; saveAckCheck("Go ahead and tap it."); });
    ok(/Ara missed the tapped save/.test(await p.log()), "saveAckCheck: a reply that ignores the save no longer gets the correction");
    const qm = await p.evaluate(() => ({ rb: qMatch("Yes to save, or no to change something?", "Do you want to do that now, yes or no?"), same: qMatch("Do you want to add the planned ask now, yes or no?", "Do you want to add the planned ask now, yes or no?"), bare: qMatch("Yes or no?", "Yes or no?") }));
    ok(qm.same && qm.bare, "qMatch: " + JSON.stringify(qm));
    await p.evaluate(() => { checkEnd("", "ctxWatch"); window.__resumeSaved = ""; window.__scripted = "all"; });
  });
};
