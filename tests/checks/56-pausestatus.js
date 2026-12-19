// __pauseStatus (Kay's choices Dec 19 10:41 AM ET, Kip's go 1:45 PM ET): a sound pause with the app in view and focus shows
// "Your phone paused the sound. Reconnecting…" at once and starts the sound afresh at 2.5 s (not 6 s); off, as before
module.exports = ({ test, ok, signIn }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const pause = (p, flag, focus = true) => p.evaluate(async ([flag, focus]) => { window.__pauseStatus = flag; document.hasFocus = () => focus; window.__retryAt = 0;
    window.audioRetry = () => { window.__retryAt = Date.now(); return true; }; const ctx = G.ctx; ctx.resume = async () => {}; await ctx.suspend();
    window.__pausedAt = Date.now(); soundPaused(ctx); return G.status; }, [flag, focus]);
  const after = (p) => p.evaluate(() => ({ retry: window.__retryAt ? window.__retryAt - window.__pausedAt : 0, status: G.status }));
  const undo = (p) => p.evaluate(async () => { delete G.ctx.resume; await G.ctx.resume(); G.soundPausedAt = 0; window.__pauseStatus = ""; });

  test("__pauseStatus (default on): the screen says the phone paused the sound at once and the fresh start comes at 2.5 s; no focus or off: as before (6 s, no new status)", async (p) => {
    await signIn(p); await live(p);
    const s = await pause(p, ""); await p.waitForTimeout(3600); const a = await after(p);
    ok(s === "Your phone paused the sound. Reconnecting…" && a.retry >= 2000 && a.retry < 3600, "on: " + JSON.stringify({ s, a }));
    await p.waitForTimeout(1600); ok((await after(p)).status !== "Your phone paused the sound. Reconnecting…", "on: the pause status stayed after the fresh start");
    await undo(p); await p.waitForTimeout(300);
    const s2 = await pause(p, "", false); await p.waitForTimeout(3600); const b = await after(p);
    ok(s2 !== "Your phone paused the sound. Reconnecting…" && !b.retry, "on, no focus: the status or the early start came: " + JSON.stringify({ s2, b }));
    await undo(p); await p.waitForTimeout(300);
    const s3 = await pause(p, "off"); await p.waitForTimeout(3600); const c = await after(p);
    ok(s3 !== "Your phone paused the sound. Reconnecting…" && !c.retry, "off changed: " + JSON.stringify({ s3, c }));
    await p.waitForTimeout(3200); ok((await after(p)).retry >= 5500, "off: the fresh start no longer came at 6 s: " + JSON.stringify(await after(p)));
    await undo(p);
  });
};
