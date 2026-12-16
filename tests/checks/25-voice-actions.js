// Plan v1.2 item V (Carverhill, Dec 16 2026, 2:30 and 2:35 PM ET): Close as lost, Accept or Decline an assignment, and Add note by voice.
// Each is read back and saved only on the officer's yes; a value the officer never said is left out and asked for.
module.exports = ({ test, ok, signIn, ara, said, state }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const opp = async (p, last) => (await state(p)).opps.find(o => o.name.startsWith(last + ","));

  test("Voice actions (Dec 16): Close as lost by voice is read back, refused without a yes, and saved on the yes; an unsaid lost reason is asked for", async (p) => {
    await signIn(p); await live(p);
    ok(await p.evaluate(() => !tapOnlyAsked("close elena's opportunity as lost") && !tapOnlyAsked("add a note to ken's opportunity") && !tapOnlyAsked("decline this assignment")), "Close as lost, Add note or Decline is still answered as tap-only");
    await said(p, "Close Ken Ito's opportunity as lost."); await p.waitForTimeout(150);
    let r = await ara(p, "show_close_lost_draft", { contact_name: "Ken Ito", lostReason: "Giving elsewhere" });
    ok(r.saved !== true && !/Giving elsewhere/.test(JSON.stringify(r)) && (await opp(p, "Ito")).stage !== "Closed", "a lost reason the officer never said was kept or saved: " + JSON.stringify(r).slice(0, 300));
    await p.evaluate(() => cancelForm()); await p.waitForTimeout(200);
    await said(p, "Close Elena Vasquez's opportunity as lost. She stopped responding after October."); await p.waitForTimeout(150);
    r = await ara(p, "show_close_lost_draft", { contact_name: "Elena Vasquez", lostReason: "No response", notes: "Stopped responding after October" });
    ok(r.saved === false && /No response/.test(r.read_back || "") && /Yes to save, or no to change something\?$/.test(r.read_back || ""), "no read-back for Close as lost: " + JSON.stringify(r).slice(0, 300));
    await p.waitForTimeout(300);
    ok((await opp(p, "Vasquez")).stage !== "Closed", "Close as lost saved before the officer's yes");
    await said(p, "Yes."); await p.waitForTimeout(400);
    const o = await opp(p, "Vasquez");
    ok(o.stage === "Closed" && o.closed === "Lost" && /^No response/.test(o.lostReason || ""), "Close as lost wasn't saved on the yes: " + (await p.log()).slice(-700));
  });

  test("Voice actions (Dec 16): Accept and Decline an assignment by voice (Decline needs a reason); Add note by voice reads the short note back", async (p) => {
    await signIn(p); await live(p);
    await said(p, "Decline Daniel Reyes's assignment."); await p.waitForTimeout(150);
    let r = await ara(p, "show_assignment_decision", { contact_name: "Daniel Reyes", decision: "Decline" });
    ok(r.saved !== true && /reason/i.test(JSON.stringify(r)), "Decline without a reason wasn't asked for one: " + JSON.stringify(r).slice(0, 300));
    await said(p, "Actually, accept it."); await p.waitForTimeout(150);
    r = await ara(p, "show_assignment_decision", { contact_name: "Daniel Reyes", decision: "Accept" });
    ok(r.saved === false && /Accept/.test(r.read_back || ""), "no read-back for Accept: " + JSON.stringify(r).slice(0, 300));
    await said(p, "Yes."); await p.waitForTimeout(400);
    ok(!!(await opp(p, "Reyes")).acceptedOn, "Accept wasn't saved on the yes");
    await p.evaluate(() => { G.hfYesAt = 0; }); /* the yes to Accept came a moment ago: a second yes that soon is the same yes heard twice (HF_YES_AGAIN_MS) */
    await said(p, "Add a note to Ken Ito's opportunity. His board chair says he is selling his firm next year."); await p.waitForTimeout(150);
    r = await ara(p, "show_note_draft", { contact_name: "Ken Ito", notes: "His board chair says he is selling his firm next year." });
    ok(r.saved === false && /His board chair says he is selling his firm next year[,.]/.test(r.read_back || "") && !/noted/.test(r.read_back || ""), "the note wasn't read back in full: " + JSON.stringify(r).slice(0, 300));
    await said(p, "Yes, save it."); await p.waitForTimeout(400);
    ok(((await state(p)).notes || []).some(n => /selling his firm/.test(n.text)), "the note wasn't saved on the yes: " + (await p.log()).slice(-600));
  });

  test("Round 2 small items (Dec 16): the meeting type and substantive said in passing fill the report (O3); the app lists the optional details again on asking; an echo of the officer is cut; names and wording", async (p) => {
    await signIn(p); await live(p);
    await said(p, "Log a meeting with Ken Ito. We had lunch yesterday and it was really substantive, he liked the Pennsylvania plan."); await p.waitForTimeout(150);
    const r = await ara(p, "show_interaction_draft", { contact_name: "Ken Ito", date: "yesterday", summary: "He liked the Pennsylvania plan." });
    const d = await p.evaluate(() => V && V.data);
    ok(d && d.meetingType === "In person" && d.substantive === true && !/substantive interaction, one that advanced/.test(JSON.stringify(r)), "the type or substantive said in passing wasn't taken, or substantive was asked again: " + JSON.stringify([d && d.meetingType, d && d.substantive, r]).slice(0, 400));
    await p.evaluate(() => cancelForm()); await p.waitForTimeout(200);
    // Ara's reply that is the officer's whole answer, word for word, is cut
    await said(p, "He wants a proposal by next Friday."); await p.waitForTimeout(100);
    await p.says("He wants a proposal by next Friday."); await p.waitForTimeout(300);
    ok(/the officer's own words back/.test(await p.log()), "Ara's echo of the officer's answer wasn't cut: " + (await p.log()).slice(-300));
    await said(p, "Send her the proposal on Friday."); await p.waitForTimeout(100);
    await p.says("Send her the proposal on Friday. Is that right?"); await p.waitForTimeout(300);
    ok(((await p.log()).match(/own words back/g) || []).length === 1, "a confirmation that goes on after the officer's words was cut too");
    ok(await p.evaluate(() => ["Nothing substantive came of it.", "It wasn't a very substantive lunch.", "Was it substantive?"].every(t => { G.heardLines = [{ n: 1e6, text: t.toLowerCase() }]; return substSaid() === null; })), "a negated or asked \"substantive\" was taken as a yes");
    // names Ara's transcription listens for; the app's own name question answered yes counts as the name; "the ask planned for"
    ok(await p.evaluate(() => keyTerms().includes("Mei Ito")), "Mei Ito isn't in the names the transcription listens for");
    ok(await p.evaluate(() => { const c = S.contacts.find(c => c.first === "James"); recent("App", `Is that ${nameOf(c)}?`); recent("Officer", "Yes."); return nameHeard(c); }), "a yes to the app's own \"Is that James...?\" didn't count as naming him");
    ok(await p.evaluate(() => { const o = S.opps.find(o => o.stage === "Ask Planning"); return /^record the ask planned for /.test(nextStep(o).line); }), "the next step still says \"record the ask, <date>\"");
    // "What were they again?": the app lists the form's own optional details again (Ara's own list named "any interest")
    await said(p, "Add a new contact, Ana Ruiz, ana@example.org. Rate her B.");
    await ara(p, "show_contact_draft", { first: "Ana", last: "Ruiz", email: "ana@example.org", capacity: "B" });
    for (let i = 0; i < 3 && !(await p.isVisible("[data-act=save]")); i++) await p.waitForTimeout(200);
    await p.tap("[data-act=save]"); await p.waitForTimeout(400);
    await said(p, "Create an opportunity for Ana."); await ara(p, "show_opportunity_draft", { contact_name: "Ana Ruiz" });
    for (const q of ["What are the optional details?", "What were they again?"]) {
      await said(p, q); const l = await ara(p, "optional_fields", { step: "start" });
      ok(l.listed && /The optional details are the entity/.test(l.status || "") && !/interest/.test(l.status || ""), `"${q}" didn't get the form's own list: ` + JSON.stringify(l).slice(0, 300)); }
  });
};
