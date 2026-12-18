// Phase 3 (Carverhill's go, Dec 17 2026 8:08 PM ET): Settings "Alternate" gives each new conversation the scripted-lines mode the last one didn't use,
// starting with All; the mode holds through the conversation and Carry on; a mode picked by hand or window.__scripted wins; the log rows name it.
module.exports = ({ test, ok, signIn }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300));
  test("Alternate (Phase 3): calls take All, None, All; a reconnect and Carry on keep the mode; hand-picked and test settings win; rows name the mode", async (p) => {
    await signIn(p); await live(p);
    const arms = []; const next = async (carry) => { await p.evaluate(async (carry) => { const r = carry ? resumeInfo("") : null; endCall("test"); if (r) { G.keepRecent = true; G.keepArm = r.arm; } await startCall(); }, carry); await live(p); arms.push(await p.evaluate(() => SCRIPTED())); };
    await p.evaluate(() => { delete S.settings.scripted; delete S.settings.lastArm; S.settings.armN = 0; window.__scripted = ""; });
    await next(); await next(); await next(true); await next();
    ok(arms.join() === "all,none,none,all", "modes by call (the third is Carry on): " + arms.join());
    const log = await p.log();
    ok(/Settings: scripted lines none \(alternate, call 2 on this phone\)/.test(log) && /Conversation ended \(test\).*\[scripted lines all, alternate\]/.test(log), "start/end rows: " + log.slice(-400));
    const r = await p.evaluate(() => { const a = G.arm; reconnect("test drop"); const kept = SCRIPTED() === a; S.settings.scripted = "none"; const hand = SCRIPTED(); window.__scripted = "all"; const test = SCRIPTED(); window.__scripted = ""; delete S.settings.scripted; return { kept, hand, test }; });
    ok(r.kept && r.hand === "none" && r.test === "all", "overrides: " + JSON.stringify(r));
    const picks = await p.evaluate(() => [undefined, "fewer", "alternate", "all", "none"].map(v => { if (v === undefined) delete S.settings.scripted; else S.settings.scripted = v; return scriptedPick(); }).join());
    ok(picks === "alternate,alternate,alternate,all,none", "default and old picks (nothing saved and \"fewer\" become Alternate): " + picks);
  });
};
