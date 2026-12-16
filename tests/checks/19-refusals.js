// Refusals reach the officer as one plain sentence (plan v1.1 item 2, Dec 16 2026, agreed by Carverhill's tester Kip and Claude): each check
// carries Ara's instruction and the officer's sentence, a form that breaks a rule is never read back, and Ara's own rules are logged.
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const internal = /the officer|call the draft tool|ask for it again/i;

  test("Refusals (Dec 16): a 9-digit mobile is refused when it's given, in one sentence for the officer", async (p) => {
    await signIn(p); await live(p);
    await said(p, "New contact, Lena Ortiz, mobile 555 010 014.");
    const r = await ara(p, "show_contact_draft", { first: "Lena", last: "Ortiz", mobile: "555 010 014" });
    ok(r.ask_exactly === "The mobile number isn't 10 digits. What should the mobile number be?", "the bad mobile wasn't refused when given: " + JSON.stringify(r).slice(0, 300));
  });

  test("Refusals (Dec 16): a report dated tomorrow is never read back; Ara's repeat save gets silence, not the read-back again", async (p) => {
    await signIn(p); await live(p);
    await said(p, "Log my meeting with Ruth Abernathy today, in person.");
    await ara(p, "show_interaction_draft", { contact_name: "Ruth Abernathy", status: "Held", meetingType: "In person", substantive: false });
    await p.evaluate(() => { const d = readDraft(); d.date = addDays(todayISO(), 1); d.outcome = "Not now, revisit"; V.data = prefill(V.action, d, V.target); V.fromVoice.add("substantive"); V.fromVoice.add("outcome"); renderOverlay(); }); /* set the way a typed edit would, so the read-back is what stops it */
    let r = await ara(p, "save_form", { confirmed: false });
    ok(!r.read_back && /^It isn't saved yet\. The date is after today, and this records something that has already happened\. What should the date be\?$/.test(r.ask_exactly || ""), "a report dated tomorrow was read back, or the sentence is wrong: " + JSON.stringify(r).slice(0, 300));
    r = await ara(p, "save_form", { confirmed: false });
    ok(!r.read_back && !r.ask_exactly, "the refused draft was read back or asked again: " + JSON.stringify(r).slice(0, 300));
  });

  test("Refusals (Dec 16): a refused save is spoken as the check's sentence, never its instruction to Ara", async (p) => {
    await signIn(p); await live(p);
    const say = await p.evaluate(() => { G.hfTry = {}; hfNotice("The officer tapped Save contact but the mobile number isn't 10 digits; ask for it again, then call the draft tool again.", "The mobile number isn't 10 digits. What should the mobile number be?"); const t = G.hfTry; G.hfTry = null; return REFUSE.notSaved(t.say); });
    ok(say === "It isn't saved yet. The mobile number isn't 10 digits. What should the mobile number be?" && !internal.test(say), "the officer would hear: " + say);
    const all = await p.evaluate(() => [["contact", "mobile", "123"], ["contact", "email", "x"], ["interaction", { date: addDays(todayISO(), 2), status: "Held" }], ["contact", "first", "x".repeat(99)]].map(([a, k, v]) => { const rule = fieldRule(typeof k === "object" ? k : { [k]: v }, ACTIONS[a]); return rule ? ruleSay(rule, ACTIONS[a]) : "none for " + k; }));
    ok(all.every(s => !internal.test(s) && /\?$/.test(s) && !/^none/.test(s)), "a rule's sentence isn't for the officer: " + JSON.stringify(all));
  });

  test("Refusals (Dec 16): \"Add Mae Ito as a participant\" is tap-only, and a rule Ara states that no tool gave her is logged", async (p) => {
    await signIn(p); await live(p);
    ok(await p.evaluate(() => !!tapOnlyAsked("add mae ito as a participant")), "\"Add Mae Ito as a participant\" wasn't read as the tap-only action");
    await p.says("Only the Chief Gift Officer or an administrator can change a recorded ask."); await p.waitForTimeout(150);
    ok(/(Possible rule no tool gave Ara|named a role or permission no tool gave her) \("Only the Chief Gift Officer"/.test(await p.log()), "Ara's invented rule wasn't logged: " + (await p.log()).slice(-300));
  });

  test("Refusals (Dec 16): a possible duplicate is asked about once, and the same draft is then read back and saved on a yes", async (p) => {
    await signIn(p); await live(p);
    await said(p, "New contact, Ruth Abernathy, ruth.a@example.org.");
    await ara(p, "show_contact_draft", { first: "Ruth", last: "Abernathy", email: "ruth.a@example.org" });
    await p.evaluate(() => { V.askedCap = true; V.askedOptional = true; V.opt = null; });
    let r = await ara(p, "save_form", { confirmed: false });
    ok(/Yes to save/.test(r.read_back || ""), "no read-back: " + JSON.stringify(r).slice(0, 200));
    await said(p, "Yes, save it."); await p.waitForTimeout(400);
    ok(await p.evaluate(() => __sent.some(s => s.includes("may already be a contact. Is this someone new?"))), "the duplicate wasn't asked about in one sentence: " + (await p.log()).slice(-300));
    await said(p, "Yes, someone new.");
    r = await ara(p, "save_form", { confirmed: false });
    ok(/Yes to save/.test(r.read_back || ""), "after the duplicate question the draft went silent instead of being read back: " + JSON.stringify(r).slice(0, 200));
    await p.evaluate(() => { G.hfYesAt = 0; }); /* the yes before was over 2.5 s ago in a real call (HF_YES_AGAIN_MS) */
    await said(p, "Yes."); await p.waitForTimeout(400);
    ok(await p.evaluate(() => window.__demo.state.contacts.filter(c => c.first === "Ruth" && c.last === "Abernathy").length === 2), "the new Ruth Abernathy wasn't saved: " + (await p.log()).slice(-700));
  });
};
