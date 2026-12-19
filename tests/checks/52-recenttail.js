// __recentTail (Kip's OK Dec 19 9:54 AM ET): a line over 300 chars keeps its start and its closing question in G.recent,
// so a plain "Yes." still answers the substantive question at the end of a long FAQ + question reply (Flow 8 2afba6e4-mxuj6co7)
module.exports = ({ test, ok, signIn }) => {
  const LONG = "Ask Planning is the stage where you and the team agree the entity, the campaign, the planned ask date and the amount before the ask is made, " +
    "and a manager may review it first if your organization asks for that review, which helps keep every ask in step with the plan and the goals set for the year. " +
    "Now, back to the interaction report: was it a substantive interaction, one that advanced the relationship, yes or no?";
  const run = (p, flag) => p.evaluate(([flag, long]) => { window.__recentTail = flag; G.recent = [];
    recent("Ara", long); recent("Officer", "Yes."); const v = officerSubstantive(), ara = G.recent[0];
    recent("Ara", "Was it substantive?"); const short = G.recent[2]; G.recent = []; window.__recentTail = ""; return { v, ara, short }; }, [flag, LONG]);

  test("__recentTail (default on, \"off\" escape): a long Ara line keeps its closing substantive question, so a plain yes counts; off, the 300-char cut drops it as before; short lines unchanged", async (p) => {
    await signIn(p);
    ok(LONG.length > 400, "test line too short: " + LONG.length);
    const on = await run(p, "");
    ok(on.v === true, "default on: the officer's yes wasn't taken as the substantive answer: " + JSON.stringify(on));
    ok(/^Ara: Ask Planning is the stage/.test(on.ara) && / … /.test(on.ara) && /yes or no\?$/.test(on.ara) && on.ara.length < 310, "default on: kept line has the wrong shape: " + on.ara);
    ok(on.short === "Ara: Was it substantive?", "default on: a short line changed: " + on.short);
    const off = await run(p, "off");
    ok(off.v === null, "toggle off changed: the yes counted although the question was cut: " + JSON.stringify(off));
    ok(off.ara === "Ara: " + LONG.slice(0, 300), "toggle off changed: the line isn't the first 300 chars");
  });
};
