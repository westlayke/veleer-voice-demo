// Voice fix plan v1.6.8 commit 1 (Kay's Jacqueline bug 1, mxtfst04; agreed by Carverhill/Kip Dec 19 1:59 AM ET): behind window.__fixSaid
module.exports = ({ test, ok, signIn, ara, said }) => {
  const toSaveQ = async (p, first) => {
    await p.waitForFunction(() => G.live, null, { timeout: 8000 }); await p.evaluate(() => { G.hands = false; paintCall(); });
    await ara(p, "show_contact_draft", { first, last: "Florence", email: first.toLowerCase() + "@example.org" }); await said(p, "E.");
    const r = await ara(p, "show_contact_draft", { first, last: "Florence", email: first.toLowerCase() + "@example.org", capacity: "E" });
    ok(r.choice === "saveOrOpt", "the save-or-details question didn't come: " + JSON.stringify(r)); };
  const cap = (p) => p.inputValue("#f_capacity");

  test("v1.6.8 (__fixSaid on): \"No, I meant B as in boy.\" at the save-or-details question puts B on the form and asks again; off, as before", async (p) => {
    await signIn(p); await p.evaluate(() => { window.__fixSaid = "on"; });
    await toSaveQ(p, "Kimberly");
    await said(p, "I meant E."); let r = await ara(p, "optional_fields", { step: "start" });
    ok((await cap(p)) === "E" && r.choice === "saveOrOpt" && /^Rating E is on the form\. That's everything the new contact form needs for Kimberly\. Save it, or add the optional details first\?$/.test(r.ask_exactly || ""), "\"I meant E\" with E on the form didn't leave it as it was and ask again: " + JSON.stringify(r));
    await said(p, "Sorry, I meant 202 555 0142."); r = await ara(p, "optional_fields", { step: "start" });
    ok((await cap(p)) === "E", "a phone number changed the rating: " + (await cap(p)));
    await p.evaluate(() => { V.choice = "saveOrOpt"; });
    await said(p, "No, I meant B, as in boy."); r = await ara(p, "optional_fields", { step: "start" });
    ok((await cap(p)) === "B" && r.choice === "saveOrOpt" && /^Rating B is on the form\. That's everything/.test(r.ask_exactly || ""), "the correction didn't reach the form: " + (await cap(p)) + " " + JSON.stringify(r));
    r = await ara(p, "optional_fields", { step: "start" }); /* the same line read again (a second tool call): not a second correction */
    ok(r.field === "mobile", "a correction already taken was taken again: " + JSON.stringify(r));
    await p.evaluate(() => { V.opt = { done: [] }; V.choice = "saveOrOpt"; });
    await said(p, "No, I meant a quick question first."); r = await ara(p, "optional_fields", { step: "start" });
    ok((await cap(p)) === "B" && r.field === "mobile", "\"a quick question\" was taken as rating A, or the details didn't start: " + (await cap(p)) + " " + JSON.stringify(r));
    await ara(p, "optional_fields", { step: "stop" }).catch(() => {});
    /* during an optional question: the correction of a filled field, not an answer to the open one */
    await p.evaluate(() => { V.choice = null; V.opt = { done: [], cur: "mobile" }; });
    await said(p, "Sorry, change the rating to C."); r = await ara(p, "optional_fields", { step: "answer", value: "C" });
    ok((await cap(p)) === "C" && r.field === "mobile" && /^Rating C is on the form\. .*mobile/i.test(r.ask_exactly || ""), "the correction during the mobile question didn't reach the rating, or the mobile wasn't asked again: " + JSON.stringify(r));
    await p.evaluate(() => { window.__fixSaid = ""; });
  });

  test("v1.6.8 (__fixSaid on): \"No, just save it\" still saves; a value two filled fields take changes neither; off, the correction starts the details as before", async (p) => {
    await signIn(p); await p.evaluate(() => { window.__fixSaid = "on"; });
    await toSaveQ(p, "Jacqueline");
    await said(p, "No, just save it."); let r = await ara(p, "optional_fields", { step: "start" });
    ok((await cap(p)) === "E" && r.field !== "mobile" && /save|tap/i.test(JSON.stringify(r)), "\"No, just save it\" didn't save: " + JSON.stringify(r));
    /* a pledge: "I meant 4" fits the total pledged and the installments */
    const who = await p.evaluate(() => { const S = window.__demo.state, o = S.opps.find(o => o.stage === "Ask Made") || S.opps.find(o => o.stage !== "Closed"); o.stage = "Ask Made"; const c = S.contacts.find(c => c.id === o.contactId); return c.first + " " + c.last; });
    await p.evaluate(() => cancelForm()); await said(p, `Record a pledge for ${who}.`);
    const pr = await ara(p, "show_pledge_draft", { contact_name: who, amount: 5000, fund: "National C3", confirmedBy: "Email", confirmedOn: "2026-10-22", firstDue: "2026-11-10", frequency: "Quarterly", installments: 2 });
    ok(pr.ok !== false, "the pledge draft did not open: " + JSON.stringify(pr).slice(0, 200));
    const before = await p.evaluate(() => { const d = readDraft(); return [d.amount, d.installments]; });
    await p.evaluate(() => { V.choice = "saveOrOpt"; }); await said(p, "No, I meant 4."); const amb = await ara(p, "optional_fields", { step: "start" });
    const after = await p.evaluate(() => { const d = readDraft(); return [d.amount, d.installments]; });
    ok(JSON.stringify(before) === JSON.stringify(after) && !amb.field && /could correct amount or installments: no field changed/.test(await p.log()), "an ambiguous value changed a field, or the question wasn't asked again: " + JSON.stringify([before, after, amb]) + (await p.log()).slice(-300));
    await p.evaluate(() => { V.choice = "saveOrOpt"; }); await said(p, "No, I meant 4 installments."); await ara(p, "optional_fields", { step: "start" });
    const named = await p.evaluate(() => { const d = readDraft(); return [d.amount, d.installments]; });
    ok(String(named[0]) === String(before[0]) && String(named[1]) === "4", "naming the field didn't pick it: " + JSON.stringify(named));
    await p.evaluate(() => { window.__fixSaid = ""; });
  });

  test("v1.6.8 (__fixSaid off): the correction at the save-or-details question is not looked for (baseline)", async (p) => {
    await signIn(p); await toSaveQ(p, "Kay");
    await said(p, "No, I meant B as in boy."); const r = await ara(p, "optional_fields", { step: "start" });
    ok((await cap(p)) === "E" && r.field === "mobile", "toggle off changed the old path: " + (await cap(p)) + " " + JSON.stringify(r));
  });
};
