// Checks: each multiple-choice list lives in one place (Oct 31, Carverhill). Every list is in preview/lists.js. For entities: its table (ENTITIES) is the only
// copy; every name (one name for screen and voice since Dec 9) is heard as its own entity by both the matcher and the evidence guard; and
// no legal name ("C.A. ...") ever reaches the voice service. See the doc "Changing a multiple-choice list in Citizens VCRM".
module.exports = ({ test, ok, signIn, ara, said }) => {

test("One entity list: every name is unique and has no C.A., and the matcher and the evidence guard hear the name and the legal name as that entity (Oct 31, Dec 9)", async (p) => {
  const bad = await p.evaluate(() => {
    const out = [], seen = new Set();
    ENTITIES.forEach(([name, legal, , code]) => {
      if (seen.has(name.toLowerCase())) out.push("name used twice: " + name); seen.add(name.toLowerCase());
      if (/c\.a\.|\bfed\b/i.test(name)) out.push("name keeps C.A. or Fed: " + name);
      if (!legal || !code) out.push("no legal name or Anedot code: " + name);
      for (const n of [name, legal]) if (fundFromSpoken(n) !== name) out.push(`"${n}" turns into ${fundFromSpoken(n)}, not ${name}`);
      for (const t of [name, "the " + name.toLowerCase() + ".", "it's the " + name.toLowerCase(), legal]) {
        const h = matchEntity(t).hits; if (h.length !== 1 || h[0] !== name) out.push(`matcher: "${t}" -> ${JSON.stringify(h)}`);
        if (!entityHeardIn(name, [t.toLowerCase()])) out.push(`evidence guard: "${t}" not counted for ${name}`);
        if (fieldEvidence("plan", { k: "fund", type: "select" }, name, {}, [t.toLowerCase()]) !== true) out.push(`fieldEvidence: "${t}" not counted for ${name}`);
      }
      if (toSpoken("x " + legal + " y") !== "x " + name + " y") out.push("toSpoken misses " + legal);
    });
    const cfg = JSON.stringify(sessionCfg()); /* Ara's instructions and Grok's tools as built, before the last-step swap in wire() */
    SPOKEN_SWAP.forEach(([legal]) => { if (cfg.includes(legal)) out.push("Ara's set-up names " + legal); });
    return out;
  });
  ok(!bad.length, bad.slice(0, 6).join(" | "));
});

test("Entities: HRW C4 is the 12th, national only, heard as \"H R W\"; each entity carries its Anedot code (Dec 9, Carverhill)", async (p) => {
  const r = await p.evaluate(() => ({ n: FUNDS.length, camp: campaignsFor("HRW C4"), hrw: ["HRW", "h r w", "the H.R.W. C4"].map(t => matchEntity(t).hits.join("|")),
    c4: matchEntity("the C4").hits.length, codes: ENTITIES.map(e => e[3] + (e[4] ? "/" + e[4] : "")).join(", "), list: ENTITY_LIST_SPOKEN() }));
  ok(r.n === 12 && r.camp.join() === "National" && r.hrw.every(h => h === "HRW C4"), "HRW C4 isn't set up right: " + JSON.stringify(r));
  ok(r.c4 === 6, "\"the C4\" should fit the six C4s: " + r.c4);
  ok(r.codes === "CA C3, CA C4, CA PAC, HRW, CAI C4, CAI PAC, CAND C4, CAND PAC/For the State PAC, CAND PAC/General Fund, CANH C4, CAP C4, CAP PAC", "Anedot codes: " + r.codes);
  ok(/^National has C3, C4, Federal PAC and HRW C4\./.test(r.list), "Ara's entity list: " + r.list);
});

test("One entity list: an ask planned by the spoken name keeps the entity, is not asked again, and nothing sent to the voice service says C.A. (Oct 31 loop)", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { G.hands = false; const c = S.contacts.find(x => x.first === "Ruth"); S.opps.filter(o => o.contactId === c.id).forEach(o => { o.fund = ""; o.campaign = ""; }); }); /* tap mode, and an opportunity with no entity yet, so the form asks for one */
  await said(p, "Plan an ask for Ruth, twenty-five thousand dollars, today.");
  await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy", amount: 25000, plannedDate: new Date().toISOString().slice(0, 10) });
  await said(p, "National C4.");
  const r = await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy", fund: "National C4" });
  ok((await p.inputValue("#f_fund")) === "National C4", "the entity said as \"National C4\" wasn't kept: " + (await p.inputValue("#f_fund")) + " " + JSON.stringify(r).slice(0, 300));
  ok(!/Which entity/.test(JSON.stringify(r)), "the entity was asked again after \"National C4\": " + JSON.stringify(r).slice(0, 300));
  await ara(p, "get_opportunity_details", { contact_name: "Ruth Abernathy" }).catch(() => {}); /* reads the record, whose entity is a record name */
  const leaks = await p.evaluate(() => __sent.filter(s => typeof s === "string" && SPOKEN_SWAP.some(([rec]) => s.includes(rec))).map(s => s.slice(0, 160)));
  ok(!leaks.length, "a legal name reached the voice service: " + leaks.slice(0, 2).join(" | "));
});


test("One lists module: short forms are heard for every list, and the evidence guard agrees with the answer-taker (Oct 31, 3:02 PM call)", async (p) => {
  const bad = await p.evaluate(() => {
    const out = [], one = (k, t, want) => { const h = listMatch(k, t).hits; if (h.length !== 1 || h[0] !== want) out.push(`${k}: "${t}" -> ${JSON.stringify(h)}, not ${want}`); };
    [["fund", "C3", "National C3"], ["fund", "C-3.", "National C3"], ["fund", "the c 3", "National C3"], ["fund", "Idaho C4", "Idaho C4"],
     ["capacity", "bee", "B"], ["capacity", "it's a C", "C"], ["capacity", "about 300 thousand", "A"], ["method", "card", "Credit card"], ["method", "a check", "Check"],
     ["meetingType", "in-person", "In person"], ["askType", "a pledge", "Pledge"], ["frequency", "every month", "Monthly"], ["confirmedBy", "by email", "Email"], ["status", "waiting", "Waiting"],
     ["status", "it's done", "Done"], ["status", "I've started on it", "In progress"], ["outcome", "she's really interested", "Interested, continue cultivation"], ["outcome", "he passed on it", "Not interested"],
     ["campaign", "the national one", "National"], ["campaign", "nationwide", "National"], ["campaign", "Pennsylvania", "Pennsylvania"]].forEach(a => one(...a));
    /* Nov 1: every list with a words table is heard the same way by the answer-taker and the evidence guard, for each value's own name */
    Object.entries(LIST_WORDS).forEach(([k, tbl]) => Object.keys(tbl).forEach(v => { if (!/^(true|false)$/.test(v)) { const t = "i'd say " + v.toLowerCase() + ".";
      if (!listMatch(k, t).hits.includes(v)) out.push(`matcher: ${k} "${t}" misses ${v}`); if (listHeard(k, v, [t]) !== true) out.push(`guard: ${k} "${t}" not counted for ${v}`); } }));
    Object.keys(LIST_WORDS).forEach(k => { if (!LISTS()[k] && !["ally", "dnc", "permText"].includes(k)) out.push("words for a list that isn't in LISTS: " + k); });
    if (listMatch("campaign", "The PAC. C.A. Idaho PAC.").hits.length) out.push("an entity answer was taken as a campaign"); /* Oct 25 */
    if (listTake("campaign", "the state one", ["National", "Idaho"]) !== "Idaho") out.push("\"the state one\" wasn't the entity's own state"); if (listTake("campaign", "the state one") !== null) out.push("\"the state one\" with no entity picked a state");
    if (fieldEvidence("opportunity", { k: "campaign", type: "select" }, "North Dakota", { fund: "North Dakota C4" }, ["the north dakota campaign."]) !== true) out.push("evidence: North Dakota campaign refused");
    if (fieldEvidence("opportunity", { k: "campaign", type: "select" }, "National", { fund: "North Dakota C4" }, ["log an interaction with ruth."]) !== false) out.push("evidence: an unsaid National campaign kept");
    if (fieldEvidence("interaction", { k: "outcome", type: "select" }, "Not now, revisit", {}, ["she said not now, maybe next year."]) !== true) out.push("evidence: outcome words refused");
    if (listMatch("fund", "C4").hits.length !== 6) out.push("\"C4\" should fit the six C4s");
    if (listTake("fund", "C4") !== null) out.push("\"C4\" was taken as one entity");
    if (listMatch("fund", "Idaho").hits.length !== 2) out.push("\"Idaho\" should fit two entities");
    /* Ara sends the spoken name, the officer said the short form: the guard must agree (the 3:02 PM call refused "C-3" three times) */
    if (fieldEvidence("plan", { k: "fund", type: "select" }, "National C3", {}, ["c-3."]) !== true) out.push("evidence: spoken National C3 with \"c-3.\" refused");
    if (fieldEvidence("plan", { k: "fund", type: "select" }, "National C3", {}, ["c3"]) !== true) out.push("evidence: C3 refused");
    Object.entries(LISTS()).forEach(([k, vals]) => { if (!Array.isArray(vals) || !vals.filter(Boolean).length) out.push("empty list " + k); });
    if (onlyNoise("[B]") || onlyNoise("[B] that's it")) out.push("\"[B]\" taken as noise"); if (!onlyNoise("[noise]") || !onlyNoise(" [breath] [music] ")) out.push("a sound tag wasn't noise");
    return out;
  });
  ok(!bad.length, bad.slice(0, 6).join(" | "));
});

test("One lists module: an entity answer that fits several is asked back, a repeat is confirmed not taken for the next question, and an answer before the question has played is not taken (Oct 31, 2:50 PM call)", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { G.hands = false; const c = S.contacts.find(x => x.first === "Ken"); c.capacity = "B"; S.opps = S.opps.filter(o => o.contactId !== c.id); save(); });
  await said(p, "Create an opportunity for Ken.");
  let r = await ara(p, "show_opportunity_draft", { contact_name: "Ken Ito" });
  await said(p, "The details."); r = await ara(p, "optional_fields", { step: "start" });
  await said(p, "C4."); r = await ara(p, "optional_fields", { step: "answer", value: "C4" });
  ok(!r.ask_exactly && /Ask exactly: "Which one: .*Idaho C4.*\?"/.test(r.status || "") && r.ok !== false, "\"C4\" wasn't handed to Ara as which one: " + JSON.stringify(r).slice(0, 300));
  await said(p, "Idaho C4."); r = await ara(p, "optional_fields", { step: "answer", value: "Idaho C4" });
  let d = await p.evaluate(() => V.data);
  ok(d.fund === "Idaho C4" && /campaign/i.test(r.ask_exactly || ""), "the entity wasn't taken after which one: " + JSON.stringify({ fund: d.fund, r }).slice(0, 300));
  await said(p, "Idaho C4."); r = await ara(p, "optional_fields", { step: "answer", value: "Idaho C4" });
  d = await p.evaluate(() => V.data);
  ok(!d.campaign && r.repeat === "fund" && !r.ask_exactly && /"Idaho C4 is on the form\." Then ask exactly: "Which campaign: National, or Idaho\?"/.test(r.status || ""), "a repeated answer wasn't handed to Ara to confirm with the open question: " + JSON.stringify({ campaign: d.campaign, r }).slice(0, 300));
  // Ara's reply misses the question: one nudge; her next reply asks it: no more
  const araSays = (text) => p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: text }, { type: "response.done", response: { status: "completed" } }]);
  const nudges = () => p.evaluate(() => __sent.map(x => JSON.parse(x)).filter(x => x.type === "response.create" && x.response && /didn't ask it\. Ask it now/.test(x.response.instructions || "")).length);
  await araSays("Got it, Idaho C4 is on the form."); await p.waitForTimeout(200);
  ok((await nudges()) === 1 && /nudged once/.test(await p.log()), "Ara's reply missed the question and she wasn't nudged once");
  await araSays("Which campaign: National, or Idaho?"); await p.waitForTimeout(200);
  ok((await nudges()) === 1 && /Ara asked the question herself after one nudge/.test(await p.log()), "Ara's reply asked the question but wasn't counted, or she was nudged again");
  r = await ara(p, "optional_fields", { step: "answer", value: "Idaho C4" });
  ok(r.repeat === "fund" && /Don't ask that question again/.test(r.status || ""), "a second repeat asked the question again: " + JSON.stringify(r).slice(0, 300));
  // an answer that arrives while the app's question is still waiting to play is not taken
  await p.evaluate(() => { G.pendingForce = "Which campaign: National, or Idaho?"; });
  r = await ara(p, "optional_fields", { step: "answer", value: "National" });
  d = await p.evaluate(() => { const x = V.data; G.pendingForce = null; return x; });
  ok(!d.campaign && r.waiting && /came before the app's question had played/.test(await p.log()), "an answer before the question played was taken: " + JSON.stringify({ campaign: d.campaign, r }).slice(0, 300));
  await said(p, "Idaho."); r = await ara(p, "optional_fields", { step: "answer", value: "Idaho" });
  ok((await p.evaluate(() => V.data.campaign)) === "Idaho", "the campaign wasn't taken once the question had played: " + JSON.stringify(r).slice(0, 300));
});

test("Pat's Pennsylvania C4 loop (Oct 31): once the entity is on the Record the ask form, Ara is asked for the amount alone and the app checks she asks it", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { const c = S.contacts.find(x => x.first === "Ruth"); S.opps.filter(o => o.contactId === c.id).forEach(o => { o.fund = ""; o.campaign = ""; (o.asks || []).length = 0; }); });
  await said(p, "Record the ask for Ruth, today, in person.");
  let r = await ara(p, "show_ask_result_draft", { contact_name: "Ruth Abernathy", date: new Date().toISOString().slice(0, 10), meetingType: "In person" });
  ok(r.ask_exactly === "How much was the ask, and for which entity?", "the pair question wasn't asked first: " + JSON.stringify(r).slice(0, 300));
  await said(p, "The Pennsylvania C4, Pennsylvania.");
  r = await ara(p, "show_ask_result_draft", { contact_name: "Ruth Abernathy", fund: "Pennsylvania C4", campaign: "Pennsylvania" });
  ok((await p.evaluate(() => V.data.fund)) === "Pennsylvania C4", "the entity wasn't kept");
  ok(!r.ask_exactly && /^Ask exactly: "How much was the ask\?"/.test(r.status || "") && !/The app asked for the first one itself/.test(r.status || ""), "the amount alone wasn't handed to Ara: " + JSON.stringify(r).slice(0, 400));
  const araSays = (text) => p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: text }, { type: "response.done", response: { status: "completed" } }]);
  await araSays("Got it, Pennsylvania C4. How much was the ask?"); await p.waitForTimeout(200);
  ok(/Ara asked the question herself: "How much was the ask\?"/.test(await p.log()), "Ara's question wasn't counted: " + (await p.log()).slice(-300));
  // Nov 1: a check on where we were stands down as soon as another form opens (the app's stale line 23 s later); the machine ends it, in the app's words
  await p.evaluate(() => contextWatch("reconnect", { who: "Ruth", q: "Which entity?", line: "We're on the add planned ask for Ruth. Which entity?" }));
  await p.evaluate(() => { checkNow("ctxWatch").seq = -1; smSend("FORM_OPEN", { form: "plan" }); });
  await araSays("Sorry, I lost you for a moment. What would you like to do?"); await p.waitForTimeout(200);
  ok(/The form changed: the ask for where we were stands down/.test(await p.log()) && await p.evaluate(() => !checkNow("ctxWatch")), "the check didn't stand down for another form: " + (await p.log()).slice(-300));
});
test("Carverhill's 9:30 PM call (Nov 1): a state entity answered to the entity question is not the campaign; the campaign question follows", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { const c = S.contacts.find(x => x.first === "Ruth"); S.opps.filter(o => o.contactId === c.id).forEach(o => { o.fund = ""; o.campaign = ""; }); });
  await said(p, "Add a planned ask for Ruth.");
  let r = await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy" });
  ok(/Which entity\?$/.test(r.ask_exactly || ""), "the entity question wasn't asked: " + JSON.stringify(r).slice(0, 300));
  await p.waitForFunction(() => !G.forced, null, { timeout: 5000 }); await said(p, "North Dakota C4.");
  r = await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy", fund: "North Dakota C4" });
  ok((await p.evaluate(() => V.data.fund)) === "North Dakota C4" && !(await p.evaluate(() => V.data.campaign)), "the campaign was filled from the entity answer: " + JSON.stringify(await p.evaluate(() => V.data)).slice(0, 200));
  ok(!/The app filled the campaign/.test(await p.log()), "the app filled the campaign from the entity answer");
  ok(r.ask_exactly === "Which campaign: National, or North Dakota?", "the campaign question didn't follow (short form: the officer just said the entity): " + JSON.stringify({ ask: r.ask_exactly, status: (r.status || "").slice(-400) }));
  await p.waitForFunction(() => !G.forced, null, { timeout: 5000 }); await said(p, "North Dakota.");
  r = await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy", plannedDate: "2026-11-03" });
  ok((await p.evaluate(() => V.data.campaign)) === "North Dakota" && /The app filled the campaign from the officer's answer/.test(await p.log()), "the campaign answer to the campaign question wasn't taken: " + (await p.log()).slice(-300));
});
};
