// __resumeSaved (Kay's OK via Kip, Dec 19 10:41 AM ET): a save that landed after Ara's last line (a tap on Save, the save line never said) makes the
// reconnect resume from the save and its next step, never her old read-back (Jacqueline Dec 18 f9f545d1-mxtfst04)
module.exports = ({ test, ok, signIn }) => {
  const RB = "New task for Kimberly Florence: Call Kimberly on Christmas Day, December 25. Yes to save, or no to change something?";
  const run = (p, flag, savedAfter) => p.evaluate(([flag, rb, savedAfter]) => { window.__resumeSaved = flag; V = null;
    G.savedLine = "Task added for Kimberly Florence"; G.lastSaved = { who: "Kimberly Florence", contactId: S.contacts[0].id, nextLine: "The next step is to create an opportunity. Do you want to do that now, yes or no?", at: Date.now() - (savedAfter ? 1000 : 20000) };
    G.lastBot = rb; G.lastBotAt = Date.now() - 10000; G.lastHeard = { text: "Call Kimberly on Christmas Day.", at: Date.now() - 30000 }; G.staleRbAt = 0; G.spokeInGap = false; G.cutMidSpeech = false;
    const q = lastQuestion(); window.__resumeSaved = ""; G.lastSaved = null; return q; }, [flag, RB, savedAfter]);

  test("__resumeSaved (default on, off escape): a save after Ara's last line resumes from the save and its next step, never the old read-back; off, or a save before her line, as before", async (p) => {
    await signIn(p);
    const on = await run(p, "", true);
    ok(on.where && on.where.kind === "saved" && /^Task added for Kimberly Florence\. The next step/.test(on.line) && !/Yes to save/.test(on.line), "toggle on: the reconnect didn't resume from the save: " + JSON.stringify(on));
    const before = await run(p, "", false);
    ok(before.line === RB, "toggle on: a save before Ara's last line changed the resume: " + JSON.stringify(before));
    const off = await run(p, "off", true);
    ok(off.line === RB, "toggle off changed: the old read-back isn't the resume line: " + JSON.stringify(off));
  });
};
