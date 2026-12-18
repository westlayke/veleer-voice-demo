// Voice fix plan v1.6 (Kip's Round 1 review, Dec 18 2026; agreed by Carverhill 8:20 AM ET).
// Commit 1: a yes, then a separate request that changes nothing in the open form (Kip None T9, Dec 18 03:06-03:08 UTC): the yes saves the form as
// it is and the rest goes to Ara; no words after the yes don't make it a no. A real change after the yes is still a change.
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const T9A = "Yes, save the note for Ken Ito. For Mei Ito, just add her as Ken's household member on his opportunity.";
  const T9B = "Yes. Save the note, and please pass to the project team. I tried to add Mei Ito as a new contact and as a household member participant on Ken Ito's opportunity, but you said you can't do that by voice. I expected to add her as a participant with the household member role. Also, I still need to move Ken Ito's opportunity stage back to ask planning reason.";
  const T9C = "Yes. Save the note, and please pass to the project team. I tried to move Ken Ito's opportunity stage back to ask planning with the reason the counter needs a new proposal, but you said you can't do that by voice. I expected to update the stage and add the reason.";
  const SEP = [T9A, T9B, T9C, "Yes, save it. Also log a call with Ruth Park.", "Yes. Please pass to the project team: the date was wrong."];
  const CHANGE = ["Yes, and add a reason to the note.", "Yes. Also log a call with Ruth Park. And change the due date to Friday.", "Yes. Send it to Tom Reed instead.", "Yes. Also the meeting was on Tuesday.", "Yes. Change the due date to Friday.", "Yes. Actually, it's wrong.", "Yes, but the amount is 6000.", "Yes, save it for Mei Ito instead."];
  const read = (p) => p.evaluate(([sep, ch]) => { const k = (t) => { readTurn.last = null; return readTurn(t) + (nextFormAsk(t) ? "+next" : ""); };
    return { open: !!(V && G.saveCheck), form: V && V.action, sep: sep.map(k), ch: ch.map(k), part: (readTurn.last = null, readTurn("Yes. Also log a call with Ruth Park, and")) }; }, [SEP, CHANGE]);

  test("v1.6 commit 1 (Kip None T9): a yes then a separate request reads as a yes with the rest for Ara, over Note, Task, Contact and Interaction read-backs", async (p) => {
    await signIn(p); await live(p);
    const forms = [["show_note_draft", { contact_name: "Ken Ito", notes: "His board chair says he is selling his firm next year." }],
      ["show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the spring invitation", due: "2026-12-30" }],
      ["show_contact_draft", { first: "Ana", last: "Ruiz", email: "ana@example.org", mobile: "(555) 010-0142", capacity: "B", ally: false, dnc: false }],
      ["show_interaction_draft", { contact_name: "James Okafor", date: "2026-12-17", meetingType: "In person", summary: "Lunch with James about the spring campaign.", outcome: "Interested, continue cultivation", substantive: true, nextStep: "Call James about the donation", nextDue: "2026-12-30" }]];
    for (const [tool, args] of forms) {
      await p.evaluate(() => { V = null; G.saveCheck = null; G.hfYesAt = 0; });
      await ara(p, tool, args); await p.waitForTimeout(150);
      await p.evaluate(() => { if (V && !G.saveCheck && typeof hfSave === "function") hfSave("t", { confirmed: false }); });
      const r = await read(p);
      ok(r.open, `${tool}: no read-back open (${r.form})`);
      ok(r.sep.every(x => x === "yes+next"), `${tool} separate requests: ${r.sep.join()}`);
      ok(r.part === "partial", `${tool}: cut-off reading ${r.part}`);
      ok(r.ch.every((x, i) => (i === 0 && tool !== "show_note_draft") || (x !== "yes" && x !== "yes+next")), `${tool} changes read as a yes: ${r.ch.join()}`); /* "add a reason to the note" over another form asks for a note (v1.4.2) */
    }
  });

  test("v1.6 commit 1 (Kip None T9): the T9 turn saves the note and hands the team pass to Ara; a change after the yes doesn't save", async (p) => {
    await signIn(p); await live(p);
    await ara(p, "show_note_draft", { contact_name: "Ken Ito", notes: "His board chair says he is selling his firm next year." }); await p.waitForTimeout(150);
    await said(p, "Yes, and add a reason to the note."); await p.waitForTimeout(300);
    ok(!/saved the Add note form itself/.test(await p.log()), "a change after the yes saved the note");
    await p.evaluate(() => { if (!G.saveCheck) hfSave("t2", { confirmed: false }); G.hfYesAt = 0; });
    await said(p, T9B); await p.waitForTimeout(400);
    const log = await p.log();
    ok(/saved the Add note form itself/.test(log) && /asks for another form: passed to Ara \("and please pass to the project team/.test(log), "T9 turn: " + log.slice(-600));
  });

  // Commit 2: "Yes, send the deck." over "Send the agenda" (Kip, Dec 17): a word put in the place of the line's own is a change; small,
  // confirming and time words, and the line's own words, are not (Kip's Round 1 list, Dec 18)
  test("v1.6 commit 2 (Kip): \"Yes, send the deck.\" over \"Send the agenda\" is a change; Kip's yes phrases and AB1 stay yeses", async (p) => {
    await signIn(p); await live(p);
    const k = async (tool, args, ts) => { await p.evaluate(() => { V = null; G.saveCheck = null; G.hfYesAt = 0; }); await ara(p, tool, args); await p.waitForTimeout(150);
      return p.evaluate((ts) => { if (V && !G.saveCheck) hfSave("t", { confirmed: false }); return ts.map(t => { readTurn.last = null; return readTurn(t); }); }, ts); };
    const task = await k("show_task_draft", { contact_name: "Ruth Abernathy", text: "Send the agenda", due: "2026-12-30" },
      ["Yes, send the deck.", "Yes, send it to Tom Reed.", "Yes, send it over.", "Yes, send that over to her.", "Yes, send the agenda, thanks.", "Yes, send the agendas.", "Yes, send it by email.", "Yes, send it tonight.", "Yes, send it, that's all.", "Yes, the task looks good."]);
    const call = await k("show_task_draft", { contact_name: "Ruth Abernathy", text: "Call Ruth", due: "2026-12-30" }, ["Yes, call her about it.", "Yes, call her tomorrow."]);
    const report = await k("show_interaction_draft", { contact_name: "James Okafor", date: "2026-12-17", meetingType: "In person", summary: "Lunch with James about the spring campaign.", outcome: "Interested, continue cultivation", substantive: true, nextStep: "Call James about the donation", nextDue: "2026-12-30" }, ["Yes, log that right away.", "Yes, log the call.", "Yes, the report looks good."]);
    ok(task.slice(0, 2).every(x => x === "correction"), "changes: " + task.slice(0, 2).join());
    ok(task.slice(2).concat(call, report).every(x => x === "yes"), "yeses: " + task.slice(2).concat(call, report).join());
    await p.evaluate(() => { V = null; G.saveCheck = null; G.forced = null; G.lastBot = "Move James to Cultivation? That means you, as the gift officer, believe they're ready to be pursued for a gift. Yes to save, or no to change something?"; readTurn.last = null; });
    ok(await p.evaluate(() => readTurn("Yes, move him to Cultivation.")) === "yes", "AB1 not a yes");
  });
};
