// Carverhill's 3:51 PM call, Dec 27 2026: Ara's quick "Saving." taken for the app's save line, and a filler before a no
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const LINE = "Woohoo, money in the door! Gift recorded for James. The opportunity is now Closed Won. That completes the process for James. Would you like to hear what's next on your list, yes or no?";
  const pcm = Buffer.alloc(43200).toString("base64"); /* 0.9 s */
  /* a reply as xAI sends it: its item is added without its words, then sound and words */
  const reply = (id, text) => { const item = { id, type: "message", role: "assistant", content: [] };
    return [{ type: "response.created", response: { id: "r" + id } }, { type: "response.output_item.added", item }, { type: "conversation.item.added", item }, { type: "response.output_audio.delta", item_id: id, delta: pcm },
      ...text.split(/(?<= )/).map(delta => ({ type: "response.output_audio_transcript.delta", item_id: id, delta })), { type: "response.done", response: { id: "r" + id, status: "completed" } }]; };

  for (const gap of [300, 2700]) test(`Dec 27: Ara's quick "Saving." isn't taken for the save line, which plays once (${gap} ms later)`, async (p) => {
    await signIn(p); await live(p); await p.waitForTimeout(1500);
    await p.evaluate((l) => { const o = __ws.send.bind(__ws); __ws.send = (d) => { if (!/force_message/.test(d)) o(d); }; forceSay(l); }, LINE); await p.waitForTimeout(100);
    ok(await p.evaluate(() => !!G.forced), "the save line wasn't sent");
    await p.fire(reply("A", "Saving."));
    ok(await p.evaluate(() => !!G.forced && !G.lastLine.app), "Ara's \"Saving.\" was taken for the app's line");
    await p.waitForTimeout(gap); await p.fire(reply("B", LINE)); await p.waitForTimeout(300);
    const rows = await p.evaluate((l) => __logs.flatMap(x => x.events || [x]).concat(ACT.q).filter(r => r.role === "grok" && r.text === l).length, LINE), log = await p.log();
    ok(rows === 1 && !/Ara repeated the app's question straight after it/.test(log), "the save line didn't play once: " + rows + " " + log.slice(-600));
  });

  test("Dec 27: a filler before a no or a wait never makes it a yes", async (p) => {
    await signIn(p); await live(p);
    const r = await p.evaluate(() => ["Uh, no that's okay.", "Uh, no that's okay that's all for today.", "Um, no.", "Well, no, okay.", "Uh, no, the amount.", "Um, wait, okay.", "Uh, yes.", "Um, okay, save it."].map(t => [t, turnYesNo(t), hfYes(t)]));
    ok(r.slice(0, 5).every(x => x[1] !== "yes" && !x[2]) && r[5][1] !== "yes" && !r[5][2] && r.slice(6).every(x => x[1] === "yes" && x[2]), JSON.stringify(r));
    ok(r.slice(0, 4).every(x => x[1] === "no"), "not read as a no: " + JSON.stringify(r));
  });

  test("Dec 27: \"Uh, no that's okay.\" at the read-back doesn't save the form", async (p) => {
    await signIn(p); await live(p);
    await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the brochure", due: "2099-12-30" }); await p.waitForTimeout(600);
    const n = await p.evaluate(() => S.tasks.length); await said(p, "Uh, no that's okay."); await p.waitForTimeout(500);
    ok(await p.evaluate((n) => S.tasks.length === n && !!V, n), "the no saved or closed the form: " + (await p.log()).slice(-400));
    await said(p, "Uh, yes."); await p.waitForTimeout(500);
  });
};
