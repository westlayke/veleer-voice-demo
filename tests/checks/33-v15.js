// Voice fix plan v1.5, build 1 (Kip's final All vs None run and Pat #48/#49, Dec 17 2026): items 2, 4, 5, 7, 9 and Pat (b-lite), (c).
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));

  test("v1.5 item 2 (Kip None T4, Dec 17): installments said by voice after the default \"One payment\" make it Annual, keeping the first payment", async (p) => {
    await signIn(p); await live(p);
    const pg = await p.evaluate(() => { const o = S.opps.find(x => x.stage === "Ask Made") || S.opps.find(x => x.stage === "Cultivation" || x.stage === "Ask Planning"); if (o.stage !== "Ask Made") { o.stage = "Ask Made"; save(); } return nameOf(S.contacts.find(c => c.id === o.contactId)); });
    await said(p, `Record a pledge for ${pg}.`); await ara(p, "show_pledge_draft", { contact_name: pg, amount: 25000 });
    let d = await p.evaluate(() => readDraft()); ok(d.frequency === "One payment", "the first draft's frequency: " + d.frequency);
    await said(p, "Change it to five installments of five thousand dollars each."); await ara(p, "show_pledge_draft", { contact_name: pg, installments: 5, firstAmount: 5000 });
    d = await p.evaluate(() => readDraft()); ok(d.frequency === "Annual" && Number(d.installments) === 5 && Number(d.firstAmount) === 5000, "installments after the default: " + JSON.stringify(d));
  });

  test("v1.5 item 4 (Kip None T5, Dec 17): a note starting with \"no\" is the note; a bare \"No thanks\" still moves on", async (p) => {
    await signIn(p);
    const r = await p.evaluate(() => ["No reply since the summer.", "No thanks.", "Nothing.", "No, that's it.", "Skip that one"].map(v => MOVE_ON_ALL.test(v)).join());
    ok(r === "false,true,true,true,true", "move-on reading of text answers: " + r);
  });

  test("v1.5 item 5 (Kip All T1, Dec 17): \"B. Fitz, Maria.\" doesn't rename Maria Chen; \"Her last name is Park\" does", async (p) => {
    await signIn(p); await live(p);
    await said(p, "Add a new contact, Maria Chen."); await ara(p, "show_contact_draft", { first: "Maria", last: "Chen" });
    await said(p, "B. Fitz, Maria."); await ara(p, "show_contact_draft", { first: "Maria", last: "Fitz", email: "maria.chen@example.org" });
    let d = await p.evaluate(() => readDraft()); ok(d.last === "Chen" && d.email === "maria.chen@example.org", "a mishearing renamed her: " + JSON.stringify(d));
    ok(/the last name stays Chen/.test(await p.log()), "no log row for the kept name");
    await said(p, "Her last name is Park, not Chen."); await ara(p, "show_contact_draft", { first: "Maria", last: "Park" });
    d = await p.evaluate(() => readDraft()); ok(d.last === "Park", "a named change was refused: " + d.last);
  });

  test("v1.5 items 7 and 9 (Kip, Dec 17): an offer is no promise; installments \"-2\" are refused; no phone lines fetched with voice off", async (p) => {
    await signIn(p);
    const r = await p.evaluate(async () => {
      const offer = promised("Glad it was. Her Pennsylvania update task is still open if you want to tackle it before Tuesday."), promise = promised("I'll open the interaction report.");
      const rule = fieldRule({ installments: "-2", frequency: "Annual", amount: 1000 }, ACTIONS.pledge);
      S.settings.voiceOff = true; let calls = 0; const f0 = window.fetch; window.fetch = (...a) => { calls++; return f0(...a); }; await prepNamedLines("test"); window.fetch = f0;
      return { offer, promise, rule: rule && rule[0], calls }; });
    ok(!r.offer && r.promise, "promise reading: " + JSON.stringify(r));
    ok(r.rule === "installments", "installments -2 passed the field rule: " + JSON.stringify(r));
    ok(r.calls === 0, "phone lines fetched with voice off: " + r.calls);
  });

  test("v1.5 Pat (c) and (b-lite): the same form right after its save needs new words; \"Are you there?\" doesn't hide the request before it", async (p) => {
    await signIn(p); await live(p);
    const r = await p.evaluate(() => {
      const push = (t) => { (G.recent = G.recent || []).push("Officer: " + t); G.heardN = (G.heardN || 0) + 1; };
      push("Log a meeting with Ruth Abernathy today. It was substantive."); push("Yes."); G.lastSaved = { at: Date.now(), action: "interaction", n: G.heardN || 0 };
      const again = formAskedFor("interaction"); push("Log another meeting with Ruth, yesterday."); const newWords = formAskedFor("interaction"); push("Yes. Now log another meeting with James."); G.lastSaved = { at: Date.now(), action: "interaction", n: G.heardN || 0 }; const sameTurn = formAskedFor("interaction");
      G.lastSaved = { at: Date.now(), action: "contact", n: G.heardN || 0 }; push("Add a task to call Ruth on Friday."); push("Are you there?"); const r0 = formAskedFor("task");
      G.lastSaved = { at: Date.now(), action: "task", n: G.heardN || 0 }; push("Are you there?"); const ayt = formAskedFor("task");
      return { again, newWords, sameTurn, task: r0, ayt }; });
    ok(!r.again && r.newWords && r.sameTurn && r.task && !r.ayt, "formAskedFor after a save: " + JSON.stringify(r));
  });
};
