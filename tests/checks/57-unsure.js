// A reply that says the officer isn't sure is never a yes (approved by Kay through Kip, Dec 22): "I'm not sure yet" and "That's not correct" saved the
// form at a read-back, since "sure" and "correct" are yes words, and a short reply with no no in it ("I'm undecided.") counted as one.
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const UNSURE = ["Not sure.", "I'm not sure yet.", "I'm not sure.", "Unsure.", "I'm unsure.", "I'm still unsure.", "I'm not so sure.", "I'm not really sure about that.", "Not a hundred percent sure.", "I can't be sure.", "I'm not certain.", "I don't know.", "I don't know if I should save it.", "I'm not sure we should save it.", "I'm not sure that's right.", "I don't think that's right.", "That's not correct.", "That isn't correct.", "I don't have one right now.", "I'm driving right now.", "I'm undecided.", "I can't decide.", "I haven't decided.", "Maybe.", "Maybe later.", "Perhaps later.", "Yeah, I'm not sure.", "Save it? I'm not sure.", "No idea."];
  const YES = ["Yes.", "Yeah.", "Yep.", "Sure.", "Sure, save it.", "For sure.", "Okay, sure.", "Right.", "That's right.", "Correct.", "Go ahead.", "Do it.", "Save it.", "Save it right now.", "Yes, save it right now.", "Yes, right now.", "Sounds good.", "Perfect.", "Looks good.", "Why not? Sure.", "I'm sure.", "Yes, I'm sure.", "I'm not sure why you're asking, but yes.", "I'm not sure, but save it anyway.", "I don't know why it asks twice, but yes, save it.", "Yes, save it. I'm not sure why it asks twice.", "Yes, I don't think we need anything else.", "Yeah, I don't think you needed to say that last part, but yes, I do want to save.", "Absolutely.", "Yes please."];
  const reads = (p, list) => p.evaluate((l) => l.map(t => { readTurn.last = null; return [t, hfYes(t), readTurn(t)]; }), list);

  test("Unsure is never a yes (Dec 22): not sure, unsure, not correct, right now and maybe later aren't a yes; every real yes still is; __unsure off reads as before", async (p) => {
    await signIn(p);
    const bad = (await reads(p, UNSURE)).filter(r => r[1] || r[2] === "yes"); ok(!bad.length, "unsure replies taken as a yes: " + JSON.stringify(bad));
    const lost = (await reads(p, YES)).filter(r => r[2] !== "yes"); ok(!lost.length, "real yeses no longer a yes: " + JSON.stringify(lost));
    ok(await p.evaluate(() => { const f = { type: "bool" }; return optParse("x", "I'm not sure", { f }) === null && optParse("x", "Sure", { f }) === true && optParse("x", "No", { f }) === false; }), "\"I'm not sure\" ticks a yes/no field, or a sure or a no is lost");
    await p.evaluate(() => { window.__unsure = "off"; }); ok((await reads(p, ["I'm not sure yet."]))[0][1], "the off escape doesn't read as before");
  });

  /* a fresh page each: the app remembers the last save for a while */
  for (const words of ["I'm not sure yet.", "Not sure.", "I'm unsure.", "That's not correct."]) test(`Unsure at a read-back (Dec 22): "${words}" doesn't save, even when Ara calls save_form as confirmed; the yes after it saves once`, async (p) => {
    await signIn(p); await live(p); const saved = () => p.evaluate(() => S.history.filter(h => h.text.includes("Selling his firm next year")).length + "/" + S.history.length);
    await ara(p, "show_note_draft", { contact_name: "Ken Ito", notes: "Selling his firm next year." }); await p.waitForTimeout(150);
    await p.evaluate(() => { if (!G.saveCheck) hfSave("t", { confirmed: false }); G.hfYesAt = 0; }); const before = await saved();
    await said(p, words); await p.waitForTimeout(250); const r = await ara(p, "save_form", { confirmed: true });
    ok(r.saved === false && await saved() === before && await p.evaluate(() => !!V && V.action === "note"), "it saved the note, or closed the form: " + JSON.stringify(r));
    await p.evaluate(() => { if (!G.saveCheck) hfSave("t2", { confirmed: false }); G.hfYesAt = 0; });
    await said(p, "Yes, save it."); await p.waitForTimeout(400); const after = await saved();
    ok(await p.evaluate(() => !V || V.action !== "note") && +after.split("/")[1] === +before.split("/")[1] + 1, `the yes after it didn't save once: ${before} -> ${after}`);
  });
};
