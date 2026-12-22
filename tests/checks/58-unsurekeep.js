// An unsure reply gives the form nothing (Kip's calls 2aed1bcb-mxyum7un and 60878fdf-mxyurdgm, Dec 22): after "I'm not sure yet." at a read-back and
// Ara's "No rush.", the didn't-fill-the-form guard asked her for a tool call, she sent the words as the note, and the next yes saved them.
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const araSays = (p, text) => p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: text }, { type: "response.done", response: { status: "completed" } }]);
  const speaks = async (p, text) => { await p.fire([{ type: "input_audio_buffer.speech_started" }, { type: "input_audio_buffer.speech_stopped" }]); await p.waitForTimeout(30); await said(p, text); }; /* starting to speak frees the floor from the app's read-back: without it Ara's reply is dropped and nothing is tested */
  const NOTE = ["show_note_draft", { contact_name: "Ken Ito", notes: "Selling his firm next year." }, "notes"];
  const FORMS = [NOTE,
    ["show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the spring invitation", due: "2026-12-30" }, "text"],
    ["show_contact_draft", { first: "Ana", last: "Ruiz", email: "ana@example.org", mobile: "(555) 010-0142", capacity: "B", howMet: "At the spring gala", ally: false, dnc: false }, "howMet"],
    ["show_interaction_draft", { contact_name: "James Okafor", date: "2026-12-17", meetingType: "In person", summary: "Lunch about the spring campaign.", outcome: "Interested, continue cultivation", substantive: true, nextStep: "Call James about the donation", nextDue: "2026-12-30" }, "summary"],
    ["show_interaction_draft", { contact_name: "James Okafor", date: "2026-12-17", meetingType: "In person", summary: "Lunch about the spring campaign.", outcome: "Interested, continue cultivation", substantive: true, nextStep: "Call James about the donation", nextDue: "2026-12-30" }, "nextStep"]];
  const readBack = async (p, [tool, args]) => { await ara(p, tool, args); await p.waitForTimeout(150); await p.evaluate(() => { if (V && !G.saveCheck) hfSave("t", { confirmed: false }); G.hfYesAt = 0; }); await p.waitForTimeout(250); /* the read-back is said in full first */ return p.evaluate(() => ({ open: !!(V && G.saveCheck), form: JSON.stringify(readDraft()) })); };
  const form = (p) => p.evaluate(() => V ? JSON.stringify(readDraft()) : "closed");

  for (const F of FORMS) test(`Unsure keeps the form (Dec 22): ${F[0]}, "I'm not sure yet." then "No rush." asks for no tool call, and the words don't go into ${F[2]}; the yes saves what was read back`, async (p) => {
    await signIn(p); await live(p); const a = await readBack(p, F); ok(a.open, "no read-back open");
    await speaks(p, "I'm not sure yet."); await p.waitForTimeout(150); await araSays(p, "No rush. Take your time deciding."); await p.waitForTimeout(400);
    ok(!/Collision/.test(await p.log()), "Ara's reply was dropped, so the guard wasn't tested: " + (await p.log()).slice(-1500)); ok(!/didn't fill the form/.test(await p.log()), "the guard fired: " + (await p.log()).slice(-400));
    const who = F[1].contact_name ? { contact_name: F[1].contact_name } : {}, r = await ara(p, F[0], Object.assign({}, who, { [F[2]]: "I'm not sure yet." })); /* Ara sends it all the same */
    ok(r.changed === false && r.saved === false && await form(p) === a.form && await p.evaluate(() => !!G.saveCheck), "the unsure words changed the form, or closed the read-back: " + JSON.stringify([r, await form(p)]));
    await speaks(p, "Yes, save it."); await p.waitForTimeout(400);
    const all = await p.evaluate(() => JSON.stringify([S.history, S.tasks, S.interactions, S.contacts]));
    ok(await form(p) === "closed" && all.includes(F[1][F[2]]) && !/not sure yet/i.test(all), "the yes didn't save what was read back: " + (await p.log()).slice(-300));
  });

  test("Unsure keeps the form (Dec 22): a guess of another kind isn't taken either; a real change after it is", async (p) => {
    await signIn(p); await live(p); await readBack(p, FORMS[1]);
    await speaks(p, "Not sure."); let r = await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", due: "2027-01-15" });
    ok(r.changed === false && await p.evaluate(() => V.data.due) === "2026-12-30", "a date nobody said was taken after an unsure reply: " + JSON.stringify(r));
    await speaks(p, "Make it January 15th."); r = await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", due: "2027-01-15" });
    ok(r.changed !== false && await p.evaluate(() => V.data.due) === "2027-01-15", "a real change after an unsure reply was refused: " + JSON.stringify(r));
  });

  test("Unsure keeps the form (Dec 22): at a note's read-back, \"Add that I'm not sure he'll renew\" is a change", async (p) => {
    await signIn(p); await live(p); await readBack(p, NOTE); let r;
    await speaks(p, "Add that I'm not sure he'll renew."); r = await ara(p, NOTE[0], { contact_name: "Ken Ito", notes: "Selling his firm next year. Not sure he'll renew." });
    ok(/renew/.test(await p.evaluate(() => V.data.notes)), "a note about being unsure was refused: " + JSON.stringify(r));
  });

  test("Unsure keeps the form (Dec 22): __unsureKeep off is as before, the guard fires and the words become the note (Kip's failed calls)", async (p) => {
    await signIn(p); await live(p); await p.evaluate(() => { window.__unsureKeep = "off"; }); await readBack(p, NOTE);
    await speaks(p, "I'm not sure yet."); await p.waitForTimeout(150); await araSays(p, "No rush. Take your time deciding."); await p.waitForTimeout(400);
    ok(/didn't fill the form/.test(await p.log()), "the off escape isn't as before: the guard didn't fire");
    await ara(p, NOTE[0], { contact_name: "Ken Ito", notes: "I'm not sure yet." }); ok(await p.evaluate(() => V.data.notes) === "I'm not sure yet.", "the off escape isn't as before: the note was kept");
  });

  for (const [words, noise] of [["Yeah, I'm not sure.", true], ["I'm not sure Ken really said that.", false]]) test(`Unsure keeps the form (Dec 22): "${words}"${noise ? " and then noise" : ""} at a read-back asks for no tool call`, async (p) => {
    await signIn(p); await live(p); const a = await readBack(p, NOTE); ok(a.open, "no read-back open"); await speaks(p, words); await p.waitForTimeout(150);
    if (noise) await p.fire([{ type: "input_audio_buffer.speech_started" }, { type: "input_audio_buffer.speech_stopped" }]);
    await araSays(p, "No rush. Take your time deciding."); await p.waitForTimeout(400); const log = await p.log();
    ok(!/Collision/.test(log), "Ara's reply was dropped, so the guard wasn't tested"); ok(!/didn't fill the form/.test(log) && await form(p) === a.form, "the guard fired: " + log.slice(-400));
  });

  test("Unsure keeps the form (Dec 22): away from a read-back, unsure words are no note, no optional answer and no next step", async (p) => {
    await signIn(p); await live(p);
    await speaks(p, "Add a note for Ken Ito."); await ara(p, NOTE[0], { contact_name: "Ken Ito" }); await speaks(p, "I'm not sure yet.");
    await ara(p, NOTE[0], { contact_name: "Ken Ito", notes: "I'm not sure yet." }); ok(!(await p.evaluate(() => V.data.notes)), "the unsure words became the note");
    await speaks(p, "Not sure he can meet before June."); await ara(p, NOTE[0], { contact_name: "Ken Ito", notes: "Not sure he can meet before June." });
    ok(/before June/.test(await p.evaluate(() => V.data.notes)), "a note that says something was refused");
    await p.evaluate(() => { V = null; G.saveCheck = null; renderOverlay(); }); await ara(p, FORMS[2][0], { first: "Ana", last: "Ruiz", email: "ana@example.org", mobile: "(555) 010-0142", capacity: "B" });
    await p.evaluate(() => { G.forced = null; G.pendingForce = null; V.opt = { done: [], cur: "howMet" }; V.askedOptional = true; optStep("t", { step: "answer", value: "I'm not sure." }); });
    ok(await p.evaluate(() => !readDraft().howMet && V.opt.done.includes("howMet")), "\"I'm not sure\" was saved as how they met, or the question wasn't moved on");
  });
};
