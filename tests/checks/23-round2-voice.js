// Plan v1.2 items 4-6 (Kip's round 2, Dec 16 2026): one goodbye at the end of the call, a form question the app says holds the floor until
// the officer speaks (Carverhill, 2:39 PM ET), and the read-back replay leaves out Ara's lead-in.
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));

  test("Round 2 (Dec 16): a no to \"anything else?\" ends the call with no end-the-call question; words after the goodbye start nothing", async (p) => {
    await signIn(p); await live(p);
    for (const [q, a] of [["Is there anything else I can help with?", "No next steps for now. Thanks."], ["What would you like to do next?", "No, that's all I needed."]]) {
      const yes = await p.evaluate(([q, a]) => { recent("Ara", q); recent("Officer", a); return endMeant(); }, [q, a]);
      ok(yes, `"${a}" after "${q}" wasn't taken as ending the call`);
    }
    ok(!(await p.evaluate(() => { recent("Ara", "Which campaign: National, or Idaho?"); recent("Officer", "No."); return endMeant(); })), "a no to a form question was taken as ending the call");
    await p.evaluate(() => { recent("Ara", "Anything else today?"); });
    await said(p, "No, that's all I needed."); await p.waitForTimeout(200);
    const r = await ara(p, "stop_conversation", {});
    ok(r.ok === true && !/end the call now/.test(JSON.stringify(r)), "the end-the-call question was asked after a clear no: " + JSON.stringify(r).slice(0, 200));
    await said(p, "Hold on."); await p.waitForTimeout(200);
    ok(/after the goodbye: the call is ending/.test(await p.log()), "words after the goodbye were acted on: " + (await p.log()).slice(-300));
    ok(await p.evaluate(() => floorWhy() && floorWhy().why === "ending"), "the officer's words freed the floor after the goodbye");
  });

  test("Round 2 (Dec 16): a form question the app says holds the floor until the officer speaks, and Ara is told to say nothing", async (p) => {
    await signIn(p); await live(p);
    await said(p, "Add a task for Ruth to send her the gala photos by January 15.");
    const r = await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the gala photos", due: "2027-01-15" });
    ok(/Say nothing until the officer answers/.test(JSON.stringify(r)), "Ara wasn't told the app asked it: " + JSON.stringify(r).slice(0, 200));
    ok(await p.evaluate(() => floorWhy() && floorWhy().why === "question"), "the app's question doesn't hold the floor");
    await p.fire([{ type: "input_audio_buffer.speech_started" }]); await p.waitForTimeout(100);
    ok(await p.evaluate(() => !floorWhy()), "the officer speaking didn't free the floor");
  });

  test("Round 2 (Dec 16): the replay leaves out Ara's lead-in (O2: \"You missed: That's on the form. New opportunity...\")", async (p) => {
    await signIn(p);
    const out = await p.evaluate(() => { const lead = "That's on the form.", q = "Yes to save, or no to change something?";
      const line = `${lead} New opportunity for Tom Reed: opportunity name, Reed, Tom - 2026, Idaho C4, Idaho, $40,000, notes noted. ${q}`;
      return [missedPart(line, q, 10.5, lead), missedPart(line, q, 4, lead)]; });
    ok(out[0].startsWith("New opportunity for Tom Reed") && !/on the form/.test(out[0]), "the lead-in came back, or the body didn't: " + out[0]);
    ok(!/New opportunity/.test(out[1]) && /\$40,000|notes/.test(out[1]), "a late cut replayed more than the unheard part: " + out[1]);
  });
};
