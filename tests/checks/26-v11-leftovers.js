// Leftovers from voice fix plan v1.1 (Kip's Dec 16 runs): items 6 and 7 and the small items, built Dec 16 2026 at Carverhill's "always start as long as
// issues are outstanding" (4:31 PM ET).
module.exports = ({ test, ok, signIn, ara, said, state }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));

  test("v1.1 leftovers (Dec 16): a report's edit shows and changes its own next-step task; a voice report for a calendar meeting is that meeting's report; gifts come with their entity", async (p) => {
    await signIn(p); await live(p);
    const r = await p.evaluate(() => {
      const c = S.contacts.find(x => x.first === "Ken"), t = { contact: c, opp: openOpp(c.id) };
      V = { action: "interaction", target: t, data: prefill("interaction", { date: todayISO(), meetingType: "In person", summary: "Lunch", substantive: true, outcome: "Interested, continue cultivation", nextStep: "Send the deck", nextDue: addDays(todayISO(), 7) }, t), fromVoice: new Set(), typed: true };
      APPLY.interaction(V.data, t); const i = S.interactions[0];
      const tE = editItem("editInteraction", c, { id: i.id }), pre = prefill("editInteraction", {}, tE);
      V = { action: "editInteraction", target: tE, data: pre, fromVoice: new Set(), typed: true };
      APPLY.editInteraction(Object.assign({}, pre, { nextStep: "Send the revised deck" }), tE);
      const ks = S.tasks.filter(k => k.fromReport === i.id);
      // a calendar meeting for the same contact and day: a voice report is linked to it
      const m = { id: "m1", contactId: c.id, date: addDays(todayISO(), -1), title: "Coffee", type: "In person" }; S.meetings.push(m);
      const pl = prefill("interaction", { date: m.date }, t), linked = pl.meetingId === "m1" && !prefill("interaction", Object.assign({}, pl, { date: addDays(m.date, 1) }), t).meetingId && pl.meetingId;
      V = null; return { pre: [pre.nextStep, pre.nextDue], tasks: ks.map(k => k.text), linked };
    });
    ok(r.pre[0] === "Send the deck" && r.pre[1], "the edit form didn't show the report's next step: " + JSON.stringify(r.pre));
    ok(r.tasks.length === 1 && r.tasks[0] === "Send the revised deck", "editing the next step added a task instead of changing it: " + JSON.stringify(r.tasks));
    ok(r.linked === "m1", "a report for a meeting on the calendar wasn't linked to it, or kept the link after its date changed");
    await said(p, "Where did Ruth's gifts go?");
    const g = await ara(p, "get_giving", { contact_name: "Ruth Abernathy" });
    ok(Array.isArray(g.gifts) && g.gifts.length && g.gifts.every(x => / to [A-Z]/.test(x)), "the giving lookup doesn't give each gift's entity: " + JSON.stringify(g).slice(0, 300));
  });

  test("v1.1 leftovers (Dec 16): an optional answer goes to the field Ara names when it doesn't fit the open question; \"with adding a planned ask as the next step\" is no promise of a form", async (p) => {
    await signIn(p); await live(p);
    ok(await p.evaluate(() => !promised("you're all set with adding a planned ask as the next step") && promised("adding a planned ask now") && promised("let me start by opening the pledge form")), "the form-promise words are wrong");
    await said(p, "Add a new contact, Ana Ruiz, ana@example.org. Rate her B.");
    await ara(p, "show_contact_draft", { first: "Ana", last: "Ruiz", email: "ana@example.org", capacity: "B" });
    await said(p, "Yes, the details."); await ara(p, "optional_fields", { step: "start" });
    const cur = await p.evaluate(() => V.opt && V.opt.cur);
    await said(p, "We met at the spring gala.");
    await ara(p, "optional_fields", { step: "answer", field: "howMet", value: "We met at the spring gala." });
    const d = await p.evaluate(() => readDraft());
    ok(cur === "mobile" ? (!d.mobile && /spring gala/i.test(d.howMet || "")) : /spring gala/i.test(d.howMet || ""), "the how-we-met answer went to the open question instead of the field Ara named: " + JSON.stringify({ cur, mobile: d.mobile, howMet: d.howMet }));
  });
};
