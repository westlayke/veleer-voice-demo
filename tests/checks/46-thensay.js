// __thenSay (Kip None Step 1 T2, 499b5a99-mxtneptj; Kip's OK Dec 19 5:08 AM ET): the rest of a yes or an undo goes to Ara as something to do, not words to say
module.exports = ({ test, ok, signIn, ara, said, PAGE }) => {
  if (PAGE === "index.html") return; /* preview-only until __thenSay goes live (v1.6.8 live = abd1a0c has no nextAsked) */
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const sent = (p) => p.evaluate(() => __sent.map(s => JSON.parse(s)).filter(e => e.type === "response.create").map(e => (e.response || {}).instructions || "").join(" || "));
  const readBack = async (p, text) => { await p.evaluate(() => { V = null; G.saveCheck = null; G.hfYesAt = 0; G.lastSave = null; }); await said(p, `Add a task for Ruth Abernathy: ${text}, due December 30.`);
    await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text, due: "2026-12-30" }); await p.waitForTimeout(150);
    await p.evaluate(() => { if (V && !G.saveCheck) hfSave("t", { confirmed: false }); });
    const rb = await p.evaluate(() => { const w = checkNow("sayWatch"); return w && w.q; }); if (rb) { await p.says(rb); await p.waitForTimeout(200); } };
  const yesRest = async (p, text) => { await readBack(p, text); await p.evaluate(() => { __sent.length = 0; G.hfYesAt = 0; });
    await said(p, "Yes. Now record that the ask was made today, December 16th."); await p.waitForTimeout(400);
    const w = await p.evaluate(() => { const w = checkNow("sayWatch"); return w ? [w.guide || "", w.q] : ["", ""]; });
    if (w[1]) { await p.says(w[1]); await p.waitForTimeout(1200); } /* the handed save line said, as in 42-v164 */
    return w[0]; };

  test("__thenSay (None): the rest of a yes is handed as something to do, never \"in their words\"; off, as before", async (p) => {
    await p.evaluate(() => { window.__scripted = "none"; }).catch(() => {}); await signIn(p); await live(p);
    await p.evaluate(() => { window.__scripted = "none"; window.__thenSay = ""; });
    const on = await yesRest(p, "Send Ruth the gala invitation");
    ok(/act on the officer's next request at once/.test(on) && /never say this instruction aloud/.test(on) && /record that the ask was made today/i.test(on) && !/in their words/.test(on), "toggle on: " + on.slice(0, 700));
    await p.evaluate(() => { window.__thenSay = "off"; });
    const off = await yesRest(p, "Call Ruth about the gala");
    ok(/Then do what the officer asked next, in their words/.test(off), "toggle off changed: " + off.slice(0, 700));
    await p.evaluate(() => { window.__scripted = "all"; window.__thenSay = ""; });
  });

  test("__thenSay: the undo path uses the same wording (one helper)", async (p) => {
    await signIn(p);
    const w = await p.evaluate(() => { window.__thenSay = ""; const a = nextAsked("add a note"); window.__thenSay = "off"; const b = nextAsked("add a note"); window.__thenSay = ""; return [a, b]; });
    ok(/act on the officer's next request/.test(w[0]) && /in their words/.test(w[1]), "nextAsked: " + JSON.stringify(w));
  });
};
