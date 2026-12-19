// __micRecover (Kay's choices Dec 19 10:41 AM ET, Kip's go 1:13 PM ET): the phone ends the mic with the app in view and in focus -> it is started
// afresh without a tap (2 tries an episode, 2 a call), then the "down" tone and the Carry on card; out of focus or at a lock, as before
module.exports = ({ test, ok, signIn }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  /* Jacqueline's case: the mic was started afresh 41.6 s ago, nothing said since */
  const end = (p, o = {}) => p.evaluate((o) => { window.__micRecover = o.flag; document.hasFocus = () => o.focus !== false; G.audioRestartAt = Date.now() - 41600; G.micLetGoN = 0;
    window.__restarts = 0; window.restartAudio = async () => { window.__restarts++; return !o.fail; };
    if (o.lock) G.hiddenAt = Date.now(); const tr = {}; micEnded(tr, () => true); }, o);
  const ended = (p) => p.evaluate(() => !G.live);

  test("__micRecover (default on): a mic the phone ended in view is started afresh without a tap; 2 failed starts, no focus or a 3rd episode -> tone + Carry on card; a lock stays a lock; off, the card at once", async (p) => {
    await signIn(p); await live(p);
    await end(p, { flag: "" }); await p.waitForTimeout(5000); /* 1.5 s grace + the "Mic reconnecting" line plays first */
    ok(!(await ended(p)) && (await p.evaluate(() => window.__restarts)) === 1 && /The mic came back without a tap \(try 1\)/.test(await p.log()), "on: the mic wasn't started afresh, or the call ended: " + (await p.log()).slice(-400));
    /* the fresh mic ends again 5 s later: try 2 of the same episode */
    await p.evaluate(() => { G.micRecover.at = Date.now() - 5000; }); await end(p, { flag: "" }); await p.waitForTimeout(2600);
    ok(!(await ended(p)) && /try 2 of 2, episode 1/.test(await p.log()), "on: the second ending wasn't try 2 of the episode: " + (await p.log()).slice(-300));
    /* and again: 2 starts didn't hold -> tone + card */
    await p.evaluate(() => { G.micRecover.at = Date.now() - 5000; }); await end(p, { flag: "" }); await p.waitForTimeout(2600);
    ok(await ended(p) && /2 fresh starts didn't hold: the tone, then the Carry on card/.test(await p.log()) && /Conversation ended \(interrupted: mic ended/.test(await p.log()), "on: no card after 2 starts that didn't hold: " + (await p.log()).slice(-300));
  });

  test("__micRecover (default on): both fresh starts fail -> tone + card", async (p) => {
    await signIn(p); await live(p);
    await end(p, { flag: "", fail: true }); await p.waitForTimeout(9500);
    ok(await ended(p) && (await p.evaluate(() => window.__restarts)) === 2 && /2 fresh starts didn't hold/.test(await p.log()), "on, failing starts: " + (await p.log()).slice(-300));
    await p.evaluate(() => { window.__micRecover = ""; });
  });
  test("__micRecover (default on): no focus (the iOS recording dialog) -> card without a try", async (p) => {
    await signIn(p); await live(p);
    await end(p, { flag: "", focus: false }); await p.waitForTimeout(2600);
    ok(await ended(p) && (await p.evaluate(() => window.__restarts)) === 0 && /isn't in view or in focus/.test(await p.log()), "on, no focus: " + (await p.log()).slice(-300));
    await p.evaluate(() => { window.__micRecover = ""; });
  });
  test("__micRecover (default on): a lock stays the lock path; off: the card at once, as before", async (p) => {
    await signIn(p); await live(p);
    await end(p, { flag: "", lock: true }); await p.waitForTimeout(400);
    ok(!(await ended(p)) && /The phone took the mic as it locked/.test(await p.log()) && (await p.evaluate(() => window.__restarts)) === 0, "on, lock: " + (await p.log()).slice(-300));
    await p.evaluate(() => { G.hiddenAt = 0; G.micEndedAtLock = false; });
    await end(p, { flag: "off" }); await p.waitForTimeout(2000);
    ok(await ended(p) && (await p.evaluate(() => window.__restarts)) === 0, "off changed: a restart was tried, or no card: " + (await p.log()).slice(-300));
    await p.evaluate(() => { window.__micRecover = ""; });
  });
};
