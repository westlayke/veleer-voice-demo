// Voice fix plan v1.6.4 (Kip's None T7 A/B on ffeea25, Dec 18 2026; agreed by Kip 3:53 PM ET): behind window.__handedKeep (on by default since Step 3; "off" turns it off)
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const audio = { type: "response.output_audio.delta", delta: btoa(String.fromCharCode(...new Array(9600).fill(1))) };
  const saveTask = async (p, text) => { await p.evaluate(() => { V = null; G.saveCheck = null; G.hfYesAt = 0; G.lastSave = null; }); await said(p, `Add a task for Ruth Abernathy: ${text}, due December 30.`);
    await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text, due: "2026-12-30" }); await p.waitForTimeout(150);
    await p.evaluate(() => { if (V && !G.saveCheck) hfSave("t", { confirmed: false }); });
    const rb = await p.evaluate(() => { const w = checkNow("sayWatch"); return w && w.q; }); if (rb) { await p.says(rb); await p.waitForTimeout(200); }
    await said(p, "Yes."); await p.waitForTimeout(300);
    const sl = await p.evaluate(() => { const w = checkNow("sayWatch"); return w && w.q; }); if (sl) { await p.says(sl); await p.waitForTimeout(1200); }
    return p.evaluate((text) => window.__demo.state.tasks.some(t => t.text === text), text); };
  /* Ara's own reply to the officer's turn is running when the undo is heard, as in every failing None T7 trial */
  const undoOverReply = async (p) => { await p.evaluate(() => { __sent.length = 0; }); await p.fire([{ type: "response.created" }, audio]); await p.waitForTimeout(50);
    await said(p, "Undo that."); await p.waitForTimeout(150);
    const mid = await p.evaluate(() => __sent.map(s => JSON.parse(s).type).filter(t => t !== "input_audio_buffer.append"));
    await p.fire([{ type: "response.output_audio_transcript.delta", delta: "Undoing it. The app will take it from here." }, audio, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(900);
    const handed = await p.evaluate(() => __sent.some(s => { const e = JSON.parse(s); return e.type === "response.create" && /Say this now, word for word[^"]*"Undone: /.test((e.response || {}).instructions || ""); }));
    return { mid, handed, log: (await p.log()).slice(-1500) }; };

  test("v1.6.4 (__handedKeep on, None): an undo over Ara's running reply mutes it on the phone, sends no response.cancel, no nudge, and the handed \"Undone\" line follows; off, the cancel as before", async (p) => {
    await p.evaluate(() => { window.__scripted = "none"; }).catch(() => {}); await signIn(p); await live(p);
    await p.evaluate(() => { window.__scripted = "none"; window.__handedKeep = "on"; });
    ok(await saveTask(p, "Send Ruth the gala invitation"), "task 1 not saved: " + (await p.log()).slice(-400));
    const on = await undoOverReply(p);
    ok(!on.mid.includes("response.cancel") && /muted on the phone, not cancelled/.test(on.log), "toggle on: a cancel went, or nothing muted: " + JSON.stringify(on.mid) + on.log);
    ok(!/nudged once/.test(on.log) && /Cancelled, not heard: "Undoing it/.test(on.log), "toggle on: the muted reply was taken for her answer: " + on.log);
    ok(on.handed, "toggle on: the handed Undone line wasn't asked for: " + on.log);
    await p.evaluate(() => { window.__handedKeep = "off"; });
    ok(await saveTask(p, "Call Ruth about the gala"), "task 2 not saved");
    const off = await undoOverReply(p);
    ok(off.mid.includes("response.cancel"), "toggle off: no cancel as before: " + JSON.stringify(off.mid));
    await p.evaluate(() => { window.__scripted = "all"; });
  });

  /* v1.6.5 (Kip's v1.6.4 A/B, Dec 18: 6 of 6 trials): the words come before the service's own reply starts; a request sent then is dropped */
  test("v1.6.5 (__handedKeep on, None): an undo heard before Ara's own reply starts marks that reply: it is muted, and the handed \"Undone\" request waits for its end; off, the request goes at once", async (p) => {
    await p.evaluate(() => { window.__scripted = "none"; }).catch(() => {}); await signIn(p); await live(p);
    await p.evaluate(() => { window.__scripted = "none"; window.__handedKeep = "off"; });
    const handedSent = () => p.evaluate(() => __sent.some(s => { const e = JSON.parse(s); return e.type === "response.create" && /"Undone: /.test((e.response || {}).instructions || ""); }));
    const undoBeforeReply = async () => { await p.evaluate(() => { __sent.length = 0; }); await said(p, "Undo that."); await p.waitForTimeout(200); return handedSent(); };
    ok(await saveTask(p, "Send Ruth the gala invitation"), "task 1 not saved: " + (await p.log()).slice(-400)); /* saved with the toggle off: the test's save line stands in for the handed one */
    await p.evaluate(() => { window.__handedKeep = "on"; });
    ok(!(await undoBeforeReply()), "toggle on: the handed request went before the service's own reply: " + (await p.log()).slice(-800));
    await p.fire([{ type: "response.created" }, audio, { type: "response.output_audio_transcript.delta", delta: "Undoing it. The app will take it from here." }, audio, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(900);
    const log = (await p.log()).slice(-1500);
    ok(/own reply to the officer's words is muted/.test(log) && !/nudged once/.test(log), "toggle on: the reply wasn't muted, or was taken for her answer: " + log);
    ok(await handedSent(), "toggle on: the handed Undone request didn't follow the muted reply: " + log);
    await p.evaluate(() => { window.__handedKeep = "off"; });
    ok(await saveTask(p, "Call Ruth about the gala"), "task 2 not saved");
    ok(await undoBeforeReply(), "toggle off: the handed request didn't go at once as before");
    await p.evaluate(() => { window.__scripted = "all"; });
  });

  /* v1.6.6 (Kip's v1.6.5 A/B, Dec 18: 6 of 6): the service ignores the request sent on the done of a plain reply; asked again later, it answers */
  test("v1.6.6 (__handedKeep on, None): a reply request no reply follows in 1.5 s goes once more, logged; off, only the 10 s re-ask as before", async (p) => {
    await p.evaluate(() => { window.__scripted = "none"; }).catch(() => {}); await signIn(p); await live(p);
    await p.evaluate(() => { window.__scripted = "none"; window.__handedKeep = "off"; });
    const handedN = () => p.evaluate(() => __sent.filter(s => { const e = JSON.parse(s); return e.type === "response.create" && /"Undone: /.test((e.response || {}).instructions || ""); }).length);
    const undoIgnored = async () => { await p.evaluate(() => { __sent.length = 0; }); await said(p, "Undo that."); await p.waitForTimeout(100);
      await p.fire([{ type: "response.created" }, audio, { type: "response.output_audio_transcript.delta", delta: "Undoing it. The app will take it from here." }, { type: "response.done", response: { status: "completed" } }]);
      await p.waitForTimeout(300); const first = await handedN(); await p.waitForTimeout(1500); return [first, await handedN()]; };
    ok(await saveTask(p, "Send Ruth the gala invitation"), "task 1 not saved: " + (await p.log()).slice(-400));
    await p.evaluate(() => { window.__handedKeep = "on"; });
    const on = await undoIgnored(), log = (await p.log()).slice(-1200);
    ok(on[0] === 1 && on[1] === 2 && /no answer from the voice service in 1.5 s \(sent [^)]*\): sent again once/.test(log), "toggle on: the request wasn't sent again once at 1.5 s: " + JSON.stringify(on) + log);
    await p.evaluate(() => { window.__handedKeep = "off"; });
    ok(await saveTask(p, "Call Ruth about the gala"), "task 2 not saved");
    const off = await undoIgnored(); ok(off[1] === off[0], "toggle off: a resend went: " + JSON.stringify(off));
    await p.evaluate(() => { window.__scripted = "all"; });
  });
};
