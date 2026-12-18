// Voice fix plan v1.6.1 (Kip's v1.6 preview test on 1f24a79, Dec 18 2026; commits 1-3 agreed by Kip 9:42 AM ET).
module.exports = ({ test, ok, signIn, ara }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const readOver = async (p, tool, args, turns) => { await p.evaluate(() => { V = null; G.saveCheck = null; G.hfYesAt = 0; }); await ara(p, tool, args); await p.waitForTimeout(150);
    return p.evaluate((ts) => { if (V && !G.saveCheck) hfSave("t", { confirmed: false }); return ts.map(t => { readTurn.last = null; return readTurn(t) + (nextFormAsk(t) ? "+next" : ""); }); }, turns); };
  const REPORT = { contact_name: "James Okafor", date: "2026-12-17", meetingType: "In person", summary: "Lunch with James about the spring campaign.", outcome: "Interested, continue cultivation", substantive: true, nextStep: "Call James about the donation", nextDue: "2026-12-30" };

  test("v1.6.1 commit 1 (Kip All T7 #3, None T9 #2): a yes naming the other list value is a change; \", and yes, please\" splits off a separate request", async (p) => {
    await signIn(p); await live(p);
    const dec = await readOver(p, "show_assignment_decision", { contact_name: "Daniel Reyes", decision: "Decline", reason: "I don't know him and my portfolio is full." }, ["Yes. Accept the assignment.", "Yes, decline it.", "Yes.", "Yes, then accept the assignment."]);
    ok(dec.join() === "correction,yes,yes,correction", "Decline read-back: " + dec.join());
    const rep = await readOver(p, "show_interaction_draft", REPORT, ["Yes, it was a phone call.", "Yes, save the interaction, and please email the team.", "Yes, in person.", "Yes. Now log a phone call with Ken for tomorrow."]);
    ok(rep[0] === "correction" && /^yes/.test(rep[1]) && rep[2] === "yes" && /^yes/.test(rep[3]), "interaction read-back: " + rep.join());
    const note = await readOver(p, "show_note_draft", { contact_name: "Ken Ito", notes: "His board chair says he is selling his firm next year." }, ["Yes, save the note, and yes, please add Mei Ito as a new contact.", "Yes, save the note and yes, please add Mei Ito as a new contact."]);
    ok(note.every(x => x === "yes+next"), "note read-back: " + note.join());
    const t = await p.evaluate(() => nextFormAsk("Yes, save the note, and yes, please add Mei Ito as a new contact."));
    ok(/please add Mei Ito as a new contact/.test(t), "rest for Ara: " + t);
  });
};
