// A yes after talking over the read-back (plan v1.1 item 4, option A, approved by Carverhill Dec 16 12:23 PM ET): the app says again only the part
// that was talked over, then the save question, and the yes after it saves.
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));

  test("Read-back talked over (Dec 16): only the cut part is said again, back to its clause, then the save question", async (p) => {
    await signIn(p);
    const line = "Interaction report for Elena Vasquez: held, Dec 16, in person, substantive, outcome interested, continue cultivation, next step call her about the spring event, due Dec 30. Yes to save, or no to change something?";
    const m = await p.evaluate((line) => { G.audioSamples = 0; const words = line.split(/\s+/).length; const q = lastQuestionOf(line); return [missedPart(line, q, 6 / 2.6), missedPart(line, q, 0.1), missedPart(line, q, words / 2.6), missedPart("You missed: " + line, q, 3)]; }, line);
    ok(m[0] === "next step call her about the spring event, due Dec 30" || m[0] === "due Dec 30" || /call her about the spring event/.test(m[0]), "the cut part isn't the next step: " + m[0]);
    ok(m[2].startsWith("Interaction report for Elena Vasquez"), "a read-back cut at its start isn't said whole: " + m[2]);
    ok(!/You missed/.test(m[3]), "a talked-over replay keeps its \"You missed\" when said again: " + m[3]);
  });

  test("Read-back talked over (Dec 16): the officer's next words bring the replay, and the yes after it saves", async (p) => {
    await signIn(p); await live(p);
    await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the spring invitation", due: "2026-12-30" });
    await p.evaluate(() => { G.saveCheck.cutAt = Date.now(); G.saveCheck.replay = "You missed: due Dec 30. Yes to save, or no to change something?"; });
    await said(p, "Hold on."); await p.waitForTimeout(200);
    ok(await p.evaluate(() => !!G.saveCheck.cutAt), "\"Hold on\" brought the replay instead of waiting");
    await said(p, "Okay, yes."); await p.waitForTimeout(300);
    ok(/You missed: due Dec 30\. Yes to save, or no to change something\?/.test(await p.log()), "the cut part wasn't said again with the save question: " + (await p.log()).slice(-300));
    ok(!(await p.evaluate(() => window.__demo.state.tasks.some(t => t.text === "Send Ruth the spring invitation"))), "the yes said over the read-back saved it");
    await said(p, "Yes."); await p.waitForTimeout(200); /* before the replay has played: still not a yes */
    ok(!(await p.evaluate(() => window.__demo.state.tasks.some(t => t.text === "Send Ruth the spring invitation"))), "a yes before the replay played saved it");
    await p.evaluate(() => { G.hfYesAt = 0; G.lastBot = "You missed: due Dec 30. Yes to save, or no to change something?"; recent("Ara", G.lastBot);
      G.playHead = 0; G.lastLine = { at: Date.now(), text: G.lastBot }; rbTalkOver(); }); /* the replay played to its end; the officer starts talking */
    await said(p, "Yes."); await p.waitForTimeout(400);
    ok(await p.evaluate(() => window.__demo.state.tasks.some(t => t.text === "Send Ruth the spring invitation")), "the yes after the replay didn't save: " + (await p.log()).slice(-300));
  });
};
