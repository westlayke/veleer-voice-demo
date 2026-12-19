// Checks: hands-free mode. tests/bot.js loads this file and passes in its helpers.
module.exports = ({ test, ok, fresh, signIn, state, tab, ara, said, titleOf, PAGE, fs, path }) => {
const OUTCOME = "What was the outcome: interested, continue cultivation; ask made; ask accepted; not now, revisit; not interested; or referred elsewhere?"; /* Ara asks it after the substantive question (Dec 12) */
const giveOutcome = async (p, name, words = "Interested, continue cultivation") => { await p.says(OUTCOME); await said(p, words + "."); return ara(p, "show_interaction_draft", { contact_name: name, outcome: words }); };
const NEXT_OWN = "What's the next step: an in-person meeting, a phone call, a video call, an email, or something else? And when is it due?"; /* the app's own question, the kinds of next step listed (Dec 12) */

test("Hands-free: Ara saves only after a read-back and the officer's yes, money gets a second yes, and undo takes it back", async (p) => {
  await signIn(p);
  await p.waitForFunction(() => G.live, null, { timeout: 8000 }); await p.evaluate(() => { G.hands = false; paintCall(); }); // this check starts in tap mode; hands-free is on by default since Oct 25
  // off by default: Ara can't save
  await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the board deck", due: "2026-11-30" });
  let r = await ara(p, "save_form", { confirmed: false });
  ok(r.ok === false && /Hands-free mode is off/.test(r.error), "save_form worked with hands-free off: " + JSON.stringify(r));
  // the officer turns it on by voice; the draft tool now points Ara at save_form
  await said(p, "I'm driving"); await p.waitForTimeout(900);
  ok(await p.isVisible(".cb-hf.on"), "the call bar does not show Hands-free on");
  r = await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the board deck", due: "2026-11-30" });
  // the app reads a finished draft back itself, as a scripted line, without waiting for Ara to call save_form (Oct 25: she said "Tap Confirm")
  ok(r.saved === false && /Yes to save, or no to change something\?$/.test(r.read_back) && /Send Ruth the board deck/.test(r.read_back) && !/Not saved|call save_form/.test(r.read_back), "no clean read-back from the finished draft: " + JSON.stringify(r));
  ok(await p.evaluate(() => /Send Ruth the board deck.*Yes to save, or no to change something\?$/.test((__sent.map(x => JSON.parse(x)).filter(x => x.item && x.item.type === "force_message").pop() || { item: { content: [{ text: "" }] } }).item.content[0].text)), "the read-back wasn't the app's own scripted line");
  ok(/HANDS-FREE MODE IS ON/.test(await p.evaluate(() => __sent.join(" "))), "Ara's instructions do not mention hands-free");
  ok(await p.isVisible("text=Say “yes” to save"), "the screen does not say it's waiting for a yes");
  // a "no" does not save
  await said(p, "No, change the date.");
  r = await ara(p, "save_form", { confirmed: true });
  ok(r.saved === false && /Yes to save, or no to change something\?$/.test(r.read_back || ""), "saved after a no, or not read back again: " + JSON.stringify(r)); /* since Oct 31 a no closes the read-back: it is read again before a yes saves (5:08 PM call) */
  // "don't" elsewhere in a yes still counts (from a real call)
  ok(await p.evaluate(() => { const hfYes = window.__demo.hfYes; return [hfYes("Yeah, I don't think you needed to say that last part, but yes, I do want to save."), hfYes("Save it."), !hfYes("No, change the date."), !hfYes("Don't save it yet"), !hfYes("Wait")].every(Boolean); }), "yes/no reading is wrong");
  ok(!(await state(p)).tasks.some(t => t.text === "Send Ruth the board deck"), "the task was saved after a no");
  // read back again, then yes saves it
  await said(p, "Yeah, I don't think you needed to say that, but yes, save it.");
  r = await ara(p, "save_form", { confirmed: true });
  ok(r.saved === true && r.already && /undo/.test(r.said || ""), "not saved on the officer's own yes, or Ara's save_form wasn't answered as already saved: " + JSON.stringify(r)); /* since Oct 29 the yes itself saves; save_form is a late echo */
  let st = await state(p);
  ok(st.tasks.some(t => t.text === "Send Ruth the board deck"), "task missing after the hands-free save");
  ok(st.history[0].hf === true, "History does not mark the save hands-free");
  // undo takes back the save
  await said(p, "Undo"); await p.waitForTimeout(900);
  ok(!(await state(p)).tasks.some(t => t.text === "Send Ruth the board deck"), "undo did not take back the hands-free save");
  // a gift needs a second yes on the amount
  const who = await p.evaluate(() => { const S = window.__demo.state, o = S.opps.find(o => o.stage !== "Closed"); o.stage = "Commitment"; o.pledge = { amount: 1000, fund: "National C3", status: "Current", confirmedBy: "Email", payments: [] }; const c = S.contacts.find(c => c.id === o.contactId); return c.first + " " + c.last; });
  await said(p, `Record a gift from ${who}, a thousand dollars by check.`);
  await ara(p, "show_gift_draft", { contact_name: who, amount: 1000, date: "2026-10-22", method: "Check" });
  await ara(p, "save_form", { confirmed: false }); await said(p, "Yes.");
  r = await ara(p, "save_form", { confirmed: true });
  ok(r.saved === true && !r.read_back, "the gift on a Commitment opportunity (amount from the pledge) should save on one yes: " + JSON.stringify(r)); // the policy (Oct 28): the second yes stays on gift and pledge, not on the routed payment
  // Needs attention asks the officer to check the hands-free save
  await said(p, "I've parked"); await p.waitForTimeout(300);
  ok(await p.isVisible(".cb-hf:not(.on)"), "hands-free did not turn off");
  await p.tap(".cb-end"); await p.waitForTimeout(300); await tab(p, "Home");
  ok(await p.isVisible("text=Check 1 hands-free save"), "Needs attention does not list the hands-free save");
  await p.tap("[data-act2=hfcheck]"); await p.waitForTimeout(300);
  ok(await p.isVisible("text=Check your hands-free saves"), "the check list did not open");
  // each save links to where it can be corrected
  const fixes = await p.evaluate(() => [...document.querySelectorAll(".hf-fix")].map(b => b.textContent.trim()));
  ok(fixes.length >= 1 && fixes.every(t => /Open the opportunity: \S/.test(t)), "the gift has no link to its opportunity: " + JSON.stringify(fixes));
  await p.tap(".hf-fix"); await p.waitForTimeout(300);
  ok(await p.evaluate(() => S.screen === "opp" && !document.querySelector("#modal .wmodal")), "the link did not open the opportunity");
  const kinds = await p.evaluate(() => { const c = S.contacts[0], i = S.interactions.find(i => i.contactId === c.id && i.kind !== "ask");
    return [hfFix({ contactId: c.id, text: "Contact added by X" }), i && hfFix({ contactId: c.id, text: `Interaction report: ${i.type}, ${fmtDate(i.date)}` })].map(f => f && f.form); });
  ok(kinds[0] === "editContact" && (kinds[1] === undefined || kinds[1] === "editInteraction"), "contact or report saves do not open their edit form: " + JSON.stringify(kinds));
  // Back from the record, and closing a fix form, return to the check list
  await p.tap("header .back"); await p.waitForTimeout(300);
  ok(await p.evaluate(() => S.screen === "home" && !!document.querySelector("#modal .wmodal")), "Back from the opportunity did not return to the check list");
  await p.evaluate(() => { S.history.unshift({ at: new Date().toISOString(), text: "Contact added by Test", contactId: S.contacts[0].id, hf: true }); hfCheckModal(); });
  ok(await p.evaluate(() => { const c = S.contacts[0]; return [...document.querySelectorAll(".hf-fix")].some(b => b.textContent.includes(`Edit ${c.first} ${c.last}'s contact`)); }), "the fix link does not name the contact");
  ok(await p.evaluate(() => { const c = S.contacts[0]; return document.querySelector(".hf-list .row .t").textContent.startsWith(`${c.first} ${c.last} added as a contact by Test`); }), "the save's first line does not start with the contact's name");
  await p.tap(".hf-fix >> text=contact"); await p.waitForTimeout(300);
  ok(await p.isVisible("#overlay .sheet"), "Edit the contact did not open the form");
  await p.tap("#overlay [data-act=close]"); await p.waitForTimeout(300);
  ok(await p.isVisible("text=Check your hands-free saves"), "closing the fix form did not return to the check list");
  await p.tap("#hfOk"); await p.waitForTimeout(300);
  ok(!(await p.isVisible("text=Check 1 hands-free save")), "the check did not clear");
});


test("Hands-free: a drop right after a save tells Ara it went through, and saving again just says it's saved", async (p) => {
  await signIn(p);
  await said(p, "I'm driving"); await p.waitForTimeout(900);
  await said(p, "Add a task for Ruth: send her the agenda, due November 30.");
  await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the agenda", due: "2026-11-30" });
  await ara(p, "save_form", { confirmed: false });
  await said(p, "Yes."); const r = await ara(p, "save_form", { confirmed: true });
  ok(r.saved === true, "not saved: " + JSON.stringify(r));
  await p.evaluate(() => { window.__ws0 = __ws; __ws.onclose({ code: 1006 }); }); await p.waitForTimeout(1500);
  const line = await p.evaluate(() => ((G.justNow || {}).text || "")); /* Oct 29: the app says the sorry line itself; what Ara is told is the Right now text */
  ok(/Carry on where you were/.test(line) && /Say "Sorry, I lost you for a moment\." with no other aside, then ask just one question/.test(line) && !/went through just before the drop|Saved so far/.test(line), "the reconnect line still rebuilds Ara's memory of the save (Oct 28): " + line.slice(0, 300)); /* Oct 30: after a save the drop goes to Ara (asked and checked), not to a line of the app's */
  ok(await p.evaluate(() => ACT.q.some(a => /Reconnected: Ara is asked to say where we were herself \((saved|last line)\)/.test(a.text))), "the drop after the save didn't go to Ara: " + await p.evaluate(() => ACT.q.slice(-4).map(a => a.text).join(" | ")));
  const again = await ara(p, "save_form", { confirmed: true });
  ok(again.saved === true && again.already && /already saved/.test(again.status || again.note || ""), "saving again after the drop didn't say it was already saved: " + JSON.stringify(again));
});
test("Carverhill's 2:52 PM call (Oct 30): a replayed tool call the guard refuses keeps the where-we-were check, so Ara's \"What next?\" is caught", async (p) => {
  await signIn(p);
  await said(p, "I'm driving"); await p.waitForTimeout(900);
  const words = (text) => p.evaluate((text) => { [{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: text }, { type: "response.done", response: { status: "completed" } }].forEach(e => __ws.onmessage({ data: JSON.stringify(e) })); }, text);
  await said(p, "Add a task for Ruth: send her the agenda, due November 30.");
  await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the agenda", due: "2026-11-30" });
  await ara(p, "save_form", { confirmed: false });
  await said(p, "Yes."); const r = await ara(p, "save_form", { confirmed: true });
  ok(r.saved === true, "not saved: " + JSON.stringify(r));
  // the line drops right after the save; on the pickup Ara is asked to say where we were
  await p.evaluate(() => { G.forced = null; G.pendingForce = null; clearTimeout(G.forceTimer); window.__ws0 = __ws; __ws.onclose({ code: 1006 }); }); await p.waitForTimeout(1800);
  ok(await p.evaluate(() => (checkNow("ctxWatch") || {}).what === "reconnect"), "no where-we-were check after the drop: " + (await p.log()).slice(-300));
  await p.evaluate(() => { G.resumedAt = Date.now(); G.resumedHeardN = G.heardN || 0; }); /* the pretend service doesn't pick up the same conversation; the real one did, and replayed the call */
  // the service replays the save_form from before the drop (a reply of its own): the guard refuses it, and the check stays armed
  await p.evaluate(() => __ws.onmessage({ data: JSON.stringify({ type: "response.created" }) }));
  const again = await ara(p, "save_form", { confirmed: true });
  ok(again.ok === false && /already handled before the line dropped/.test(again.error || ""), "the replayed save wasn't refused: " + JSON.stringify(again));
  ok(/Guard: tool call replayed after a pickup \(save_form\)/.test(await p.log()) && /A tool call a guard refused while Ara was asked where we were: her words are still awaited/.test(await p.log()), "the refusal wasn't logged as keeping the check: " + (await p.log()).slice(-300));
  ok(await p.evaluate(() => !!checkNow("ctxWatch")), "the refused tool call cleared the where-we-were check");
  // her open question is caught and she is asked again; her proper line passes
  await words("Ruth's task is saved. What next?"); await p.waitForTimeout(150);
  ok(/asked an open question \("Ruth's task is saved\. What next\?"\): asked again for where we were \(2 of 3, the missing part only\)/.test(await p.log()), "her \"What next?\" wasn't caught: " + (await p.log()).slice(-300));
  const need = await p.evaluate(() => checkNow("ctxWatch").need);
  await words(`Sorry, I lost you for a moment. The task for ${need.who || "Ruth"} is saved. ${need.q}`); await p.waitForTimeout(150);
  ok(/Ara said where we were on try 2/.test(await p.log()) && await p.evaluate(() => !checkNow("ctxWatch")), "her proper line didn't pass: " + (await p.log()).slice(-300));
  ok(await p.evaluate(() => grokInstructions().includes('After a save, never ask "what next?"')), "the guardrail line is missing from the instructions");
});
test("Hands-free: a line that stalls without closing (officer talking, nothing heard back) is reconnected instead of hung up", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.waitForFunction(() => G.live, null, { timeout: 8000 }); await p.evaluate(() => { G.hands = false; paintCall(); }); // this check starts in tap mode; hands-free is on by default since Oct 25
  await p.evaluate(() => { const f = window.fetch; window.fetch = (u, o) => /ping=/.test(String(u)) ? new Promise((res, rej) => { if (o && o.signal) o.signal.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError"))); }) : f(u, o); });
  await p.evaluate(() => { window.__ws0 = __ws; G.lastMsg = Date.now() - 7000; G.speechSince = Date.now() - 6000; G.loudAt = Date.now(); });
  await p.waitForTimeout(5500);
  const out = await p.evaluate(() => ({ newLine: __ws !== __ws0, live: G.live, log: ACT.q.concat(__logs.flatMap(l => l.events || [l])).map(a => a.text).join(" | "), heard: __sent.some(s => s.includes("talking while the line was down") || s.includes("Sorry, I lost you for a moment. Could you say that again?")) }));
  ok(out.live && out.newLine && /Line stalled \(officer talking/.test(out.log) && out.heard, "the stalled line wasn't reconnected: " + JSON.stringify({ newLine: out.newLine, live: out.live, heard: out.heard }));
});

test("Hands-free: a new opportunity always asks the campaign when the entity has two, a slow test on a live line doesn't reconnect, and a late answer calls off the quiet hang-up", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.waitForFunction(() => G.live, null, { timeout: 8000 }); await p.evaluate(() => { G.hands = false; paintCall(); }); // this check starts in tap mode; hands-free is on by default since Oct 25
  await said(p, "I'm driving"); await p.waitForTimeout(900);
  ok(await p.evaluate(() => idleMs() === 30000), "hands-free doesn't wait 30 seconds before the quiet hang-up");
  await p.evaluate(() => { const c = S.contacts.find(x => x.first === "James"); S.opps = S.opps.filter(o => o.contactId !== c.id); c.capacity = c.capacity || "C"; save(); });
  await said(p, "Create an opportunity for James, the Idaho C4.");
  const r = await ara(p, "show_opportunity_draft", { contact_name: "James Okafor", fund: "Idaho C4" });
  ok((r.still_needed || []).some(x => /Campaign of interest/.test(x) && /National or Idaho/.test(x)), "the campaign wasn't asked for: " + JSON.stringify(r));
  const s1 = await ara(p, "save_form", { confirmed: false });
  ok(s1.saved === false && /which campaign/.test(s1.error || ""), "a read-back went ahead without the campaign: " + JSON.stringify(s1));
  // a slow test request while the voice service is still sending is not a stall
  await p.evaluate(() => { const f = window.fetch; window.fetch = (u, o) => /ping=/.test(String(u)) ? new Promise(res => setTimeout(() => res(new Response("{}")), 2800)) : f(u, o); });
  await p.evaluate(() => { clearTimeout(G.askWatch); clearTimeout(G.tickWatch); G.asked = false; window.__noAutoForce = true; }); // the pretend service never answered the earlier reply requests, and leaves the goodbye line pending
  await p.evaluate(() => { window.__ws0 = __ws; G.lastAct = Date.now() - 61000; G.loudAt = 0; /* a form is open: the phone allows 60 s of quiet (Oct 28) */ const keep = setInterval(() => { if (!G.live) return clearInterval(keep); G.lastMsg = Date.now(); G.loudAt = 0; G.speechSince = 0; }, 100); window.__keep = keep; }); // the test browser's pretend mic beeps
  await p.waitForTimeout(4500);
  ok(await p.evaluate(() => __ws === __ws0 && G.idleEnding && G.forced && /Should I hang up now/.test(G.forced.text)), "a live line with a slow test was reconnected instead of the normal quiet hang-up (Ara's scripted question)");
  await p.evaluate(() => { clearInterval(__keep); __busy(true); __ws.onmessage({ data: JSON.stringify({ type: "input_audio_buffer.speech_started" }) }); });
  await p.waitForTimeout(3400); // long enough for a pending scripted line's fallback, which must not happen
  const off = await p.evaluate(() => ({ live: G.live, ending: G.idleEnding, forced: !!G.forced, fallback: __sent.some(s => s.includes("Should I hang up now") && JSON.parse(s).type === "response.create"), cancel: __sent.some(s => JSON.parse(s).type === "response.cancel") }));
  ok(off.live && !off.ending && !off.forced && !off.fallback && off.cancel, "the officer's late answer didn't call off the hang-up cleanly: " + JSON.stringify(off));
});

test("Hands-free: words said while the line was down make Ara ask for them again, and she doesn't start over", async (p) => {
  await signIn(p); await p.evaluate(() => { window.__reconnectBy = "app"; }); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the agenda" });
  await p.evaluate(() => { G.spokeInGap = true; window.__ws0 = __ws; __ws.onclose({ code: 1006 }); }); await p.waitForTimeout(1500);
  const line = await p.evaluate(() => __sent.filter(s => s.includes("Sorry, I lost you")).pop() || ""), now = await p.evaluate(() => (G.justNow || {}).text || "");
  ok(/Sorry, I lost you for a moment\. We're on the new task for Ruth\. When is it due\?/.test(line) && /say that again/.test(now) && /"New task" form still needs/.test(now) && await p.evaluate(() => !!V), "the reconnect didn't re-ask the task's question or keep the form: " + line.slice(0, 300) + " | " + now.slice(0, 300));
  ok(await p.evaluate(() => !G.spokeInGap), "the missed-words flag stayed on after the line came back");
});

test("Hands-free: after a save Ara says the undo line once per call, never 'Saved: X saved', and offers the next step", async (p) => {
  await signIn(p);
  await said(p, "I'm driving"); await p.waitForTimeout(900);
  const who = await p.evaluate(() => { const S = window.__demo.state, o = S.opps.find(o => o.stage !== "Closed"); const c = S.contacts.find(c => c.id === o.contactId); return c.first + " " + c.last; });
  const saveTask = async (text) => { await said(p, `Add a task for ${who}: ${text.toLowerCase()}, due November 30.`); await ara(p, "show_task_draft", { contact_name: who, text, due: "2026-11-30" }); await ara(p, "save_form", { confirmed: false }); await said(p, "Yes, save it."); await p.waitForTimeout(150); return ara(p, "save_form", { confirmed: true }); } /* Ara's late save_form after the app's save line has started, as on a real line: the fake service answered the tool call before the scripted line it was sent first, and the line waited out its 8 s check (fails every run since Dec 16 afternoon) */;
  const a0 = await saveTask("Send the board deck"); await p.evaluate((t) => lineSaid(t), a0.ask_exactly || a0.said || ""); const b0 = await saveTask("Send the agenda"); /* the undo line counts as said once heard with sound (Oct 30): a typed run marks it heard here */ /* the app saved on the yes and said the line itself; save_form reports it as already said */
  const a = Object.assign({}, a0, { ask_exactly: a0.ask_exactly || a0.said }), b = Object.assign({}, b0, { ask_exactly: b0.ask_exactly || b0.said });
  ok(a.saved && /Say undo/.test(a.ask_exactly), "the first save has no undo line: " + JSON.stringify(a));
  ok(b.saved && b.ask_exactly && !/Say undo/.test(b.ask_exactly), "the second save repeats the undo line: " + JSON.stringify(b));
  ok(![a.ask_exactly, b.ask_exactly].some(s => /Saved: /.test(s)), "a save line still starts with 'Saved:': " + a.ask_exactly);
  ok(/^Task added for \w+\. Say undo if that's wrong\. The next step in the process (to move \w+ to [\w ]+ is|is to confirm \w+'s move) to .*\. Do you want to do that now, yes or no\?$/.test(a.ask_exactly), "the save line isn't the scripted save plus next step: " + a.ask_exactly);
  ok(await p.evaluate(() => !grokInstructions().includes("whether to stop")), "Ara's instructions still ask whether to stop");
  // a bare no to "Do you want to do that now?" gets the app's own "What would you like to do?"; "no, <step>" is left to Ara (Carverhill, Oct 28)
  await p.evaluate((t) => lineSaid(t), b.ask_exactly || ""); /* the second save line heard too, as the first one above: a typed run has no sound, and the no only counts after the question was heard (it raced the line's own timeout, Dec 12) */
  /* the no counts only once the save line's question is among the lines heard; on a fast machine the test said it before the line started (Dec 13) */
  for (let i = 0; i < 40 && !(await p.evaluate(() => (G.recent || []).some(l => !l.startsWith("Officer: ") && /yes or no\?$/.test(l)))); i++) await p.waitForTimeout(100);
  await p.evaluate(() => { __sent.length = 0; }); await said(p, "No."); await p.waitForTimeout(600);
  ok(await p.evaluate(() => __sent.some(s => s.includes("force_message") && s.includes("What would you like to do?"))) && await p.evaluate(() => ACT.q.concat(__logs.flatMap(l => l.events || [l])).some(a => /a no to the next step: the app asks what they'd like to do/.test(a.text))), "a bare no to the next step didn't get the app's question: " + JSON.stringify(await p.evaluate(() => ({ forced: __sent.filter(s => s.includes("force_message")).map(s => JSON.parse(s).item.content[0].text), recent: (G.recent || []).slice(-3), log: ACT.q.slice(-6).map(a => a.text), noAt: G.noAt && Date.now() - G.noAt, ara: araState(), line: lineState(), form: formState(), check: checkNow() && checkNow().kind, pending: G.pendingForce, forced2: G.forced, left: playingLeft(), ev: __sm.events.slice(-10), sm: __sm.log.slice(-4) }))).slice(0, 2500));
  await p.evaluate(() => { __sent.length = 0; recent(botName(), "The next step in the process to move Ruth to Ask Planning is to add a planned ask. Do you want to do that now, yes or no?"); }); await said(p, "No, record a gift."); await p.waitForTimeout(600);
  ok(await p.evaluate(() => !__sent.some(s => s.includes("What would you like to do?"))), "\"no, <step>\" was taken as a bare no");
});

test("Oct 24 call fixes: email spelling, substantive asked and read back, edits need a next step, going back in optional questions", async (p) => {
  await signIn(p);
  ok(await p.evaluate(() => { G.recent = ["Officer: Yeah, it's J B at g mail dot com."]; const a = spelledWords().length === 0; G.recent = ["Officer: Bat. B A T."]; return a && spelledWords().join() === "BAT"; }), "the s of it's was read as a spelled letter");
  // a new contact for the rest
  await ara(p, "show_contact_draft", { first: "Pat", last: "Moss", email: "pat@example.org", mobile: "(555) 010-0150" });
  await said(p, "Rate them C."); await ara(p, "show_contact_draft", { first: "Pat", last: "Moss", email: "pat@example.org", mobile: "(555) 010-0150", capacity: "C" });
  for (let i = 0; i < 3 && !(await p.isVisible("[data-act=save]")); i++) await p.waitForTimeout(200);
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  // optional questions: an entity answer while the amount is asked goes to the entity, back works, no read-back mid-way
  await said(p, "Create an opportunity for Pat.");
  let r = await ara(p, "show_opportunity_draft", { contact_name: "Pat Moss" });
  ok(/Save it, or add the optional details first\?$/.test(r.ask_exactly || ""), "the opportunity draft didn't open: " + JSON.stringify(r) + JSON.stringify((await state(p)).contacts.filter(c => c.first === "Pat")));
  r = await ara(p, "optional_fields", { step: "start" });
  ok(r.field === "fund" && /entity/.test(r.ask_exactly) && !/ask exactly/i.test(r.ask_exactly), "the question isn't on its own: " + JSON.stringify(r));
  r = await ara(p, "optional_fields", { step: "skip" });
  ok(r.field === "potential" && !/Skip it and move on/.test(JSON.stringify(r)), "skip reply: " + JSON.stringify(r));
  r = await ara(p, "optional_fields", { step: "answer", value: "one of the New Hampshire entities" });
  ok((await p.inputValue("#f_fund")) === "New Hampshire C4", "the entity answer given at the amount question wasn't used: " + JSON.stringify(r));
  r = await ara(p, "optional_fields", { step: "back", field: "entity" });
  ok(r.field === "fund", "back to the entity didn't ask the entity: " + JSON.stringify(r));
  r = await ara(p, "optional_fields", { step: "answer", value: "New Hampshire C4" });
  r = await ara(p, "save_form", { confirmed: false });
  ok(r.ok === false && r.field && r.ask_exactly, "save_form read back before the optional questions finished: " + JSON.stringify(r));
  await ara(p, "optional_fields", { step: "stop" });
  for (let i = 0; i < 3 && !(await p.isVisible("[data-act=save]")); i++) await p.waitForTimeout(200);
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  // the interaction report asks whether it was substantive, takes the officer's yes, then needs a next step
  r = await ara(p, "show_interaction_draft", { contact_name: "Pat Moss", date: "2026-10-24", meetingType: "Video call", summary: "Very interested in New Hampshire." });
  ok(!r.ask_exactly && /Ask exactly: "Was it a substantive interaction/.test(r.status || "") && !r.still_needed, "Ara wasn't asked to ask whether it was substantive: " + JSON.stringify(r));
  await p.says("Was it a substantive interaction, one that advanced the relationship, yes or no?"); await said(p, "Yes, it was.");
  r = await ara(p, "show_interaction_draft", { contact_name: "Pat Moss" });
  r = await giveOutcome(p, "Pat Moss");
  ok((r.still_needed || []).some(x => /Next step/.test(x)), "a yes to substantive didn't make the next step needed: " + JSON.stringify(r));
  await p.says("Was it a substantive interaction, one that advanced the relationship, yes or no?"); await said(p, "No, it wasn't.");
  r = await ara(p, "show_interaction_draft", { contact_name: "Pat Moss", substantive: false });
  await said(p, "I'm driving"); await p.waitForTimeout(900);
  r = await ara(p, "save_form", { confirmed: true });
  ok(/not substantive/.test(r.read_back || ""), "the read-back doesn't say whether it was substantive: " + JSON.stringify(r));
  await said(p, "Yes."); r = await ara(p, "save_form", { confirmed: true });
  ok(r.saved, "the report wasn't saved: " + JSON.stringify(r));
  // marking it substantive later needs a next step too
  await said(p, "Actually, edit that report for Pat, it was substantive.");
  r = await ara(p, "show_interaction_edit_draft", { contact_name: "Pat Moss", substantive: true });
  ok((r.still_needed || []).some(x => /Next step/.test(x)), "the edit didn't ask for a next step: " + JSON.stringify(r));
  await said(p, "Hands-free off"); await p.waitForTimeout(900);
  await p.evaluate(() => { G.hands = false; });
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  ok(await p.isVisible("#draftErr"), "the edit saved substantive without a next step");
  await said(p, "Next step: send the New Hampshire plan, due November 5.");
  await ara(p, "show_interaction_edit_draft", { contact_name: "Pat Moss", substantive: true, nextStep: "Send the New Hampshire plan", nextDue: "2026-11-05" });
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  const st = await state(p);
  ok(st.tasks.some(t => t.text === "Send the New Hampshire plan") && st.interactions.some(i => i.substantive && /New Hampshire/.test(i.summary)), "the edit didn't save substantive with its task");
  // the tapped save is said by the app itself, with the next step
  ok(await p.evaluate(() => __sent.join(" ").includes("Changes saved for Pat. The next step in the process")), "the app didn't say the tapped save and the next step");
  await p.evaluate(() => { G.saveAck = Object.assign(G.saveAck || {}, { at: Date.now() - 1000 }); [{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: "Go ahead and tap it." }, { type: "response.done", response: { status: "completed" } }].forEach(e => __ws.onmessage({ data: JSON.stringify(e) })); });
  await p.waitForTimeout(300);
  ok(await p.evaluate(() => __sent.join(" ").includes("Correction: the officer already tapped Save changes")), "Ara wasn't told again about the save she missed");
});

test("Oct 24 call fixes: the phone pausing the sound doesn't end the call, and Carry on keeps hands-free on", async (p) => {
  await signIn(p);
  await said(p, "I'm driving"); await p.waitForTimeout(900);
  await p.evaluate(() => G.ctx.suspend()); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => G.live && G.ctx.state === "running" && !G.soundPausedAt), "the call ended or the sound didn't come back after a short pause");
  await p.evaluate(() => { const AC = window.AudioContext; window.__heldAC2 = AC; window.AudioContext = class extends AC { constructor() { super(); this.resume = () => Promise.resolve(); super.suspend(); } }; G.ctx.resume = () => Promise.resolve(); return G.ctx.suspend(); });
  await p.waitForTimeout(7000);
  // Oct 28: one fresh start of the sound and mic first; the phone keeps that one held too, so the call ends with the reason on the card
  ok(await p.evaluate(() => ACT.q.concat(__logs.flatMap(l => l.events || [l])).some(a => /^Starting the sound and mic afresh after the sound stayed paused/.test(a.text))), "no fresh start of the sound before giving up");
  await p.waitForFunction(() => !G.live, null, { timeout: 6000 }).catch(() => {});
  ok(await p.evaluate(() => !G.live), "the call didn't end when the sound stayed paused");
  ok(await p.isVisible("#rsmGo") && /kept the sound/.test(await p.evaluate(() => document.getElementById("modal").innerText)), "no Carry on with the reason after the sound stayed paused: " + await p.evaluate(() => document.getElementById("modal").innerText.slice(0, 200)));
  await p.evaluate(() => { window.AudioContext = window.__heldAC2; });
  // Carry on picks up the same conversation with a fresh pass: the one the button's touch warmed a line with is spent (Nov 1: every Carry on had been refused and opened a new conversation)
  await p.evaluate(() => { G.convId = "conv_test1"; G.convAt = Date.now(); warmLine(); }); await p.waitForTimeout(300);
  const warmN = await p.evaluate(() => (window.__wsProtoList || []).length);
  await p.tap("#rsmGo"); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => G.live && G.hands), "hands-free was lost after Carry on");
  const socks = await p.evaluate((n) => ({ urls: window.__wsUrls.slice(n - 1), protos: window.__wsProtoList.slice(n - 1).map(x => x[0]) }), warmN);
  ok(socks.urls.length === 2 && !/conversation_id/.test(socks.urls[0]) && /conversation_id=conv_test1/.test(socks.urls[1]) && socks.protos[0] !== socks.protos[1] && /^xai-client-secret\.test-pass-\d+$/.test(socks.protos[1]), "the resumed line reused the warmed line's pass, or didn't carry the conversation: " + JSON.stringify(socks));
  ok(await p.evaluate(() => __sent.join(" ").includes("Hands-free mode is still on")), "Ara wasn't told hands-free is still on");
});

test("Carry on with the phone's sound held (Oct 27): the app waits and says so instead of letting Ara talk unheard, and repeats her line when the sound is back", async (p) => {
  await signIn(p);
  await said(p, "I'm driving"); await p.waitForTimeout(900);
  // the phone keeps the sound engine from running after the tap (iOS "interrupted"): every new engine starts held until released
  await p.evaluate(() => { const AC = window.AudioContext; window.__heldAC = AC; window.AudioContext = class extends AC { constructor() { super(); const real = this.resume.bind(this); this.resume = () => Promise.resolve(); this.__release = () => { this.resume = real; return real(); }; super.suspend(); } }; });
  await p.evaluate(() => { G.ctx.resume = () => Promise.resolve(); return G.ctx.suspend(); });
  await p.waitForFunction(() => !G.live, null, { timeout: 14000 }).catch(() => {});
  ok(await p.isVisible("#rsmGo"), "no Carry on card after the sound stayed paused");
  const logAt = () => p.evaluate(() => ACT.q.concat(__logs.flatMap(l => l.events || [l])).map(a => a.text));
  await p.tap("#rsmGo"); await p.waitForTimeout(3500);
  ok(await p.evaluate(() => G.live && G.ctx && G.ctx.state !== "running" && G.soundPausedAt > 0), "the call didn't wait for the held sound: " + JSON.stringify(await p.evaluate(() => ({ live: G.live, state: G.ctx && G.ctx.state, paused: G.soundPausedAt }))));
  ok((await logAt()).some(t => /^Sound not running .* after the tap/.test(t)), "the held sound wasn't logged: " + JSON.stringify((await logAt()).slice(-6)));
  ok(/held by another app, a call or Siri/.test(await p.evaluate(() => document.body.innerText)), "the officer wasn't told on screen that the phone holds the sound");
  // Ara answers into the silence: the line is kept
  await p.evaluate(() => { const audio = btoa(String.fromCharCode(...new Array(960).fill(0))); [{ type: "response.created" }, { type: "response.output_audio.delta", delta: audio }, { type: "response.output_audio_transcript.delta", delta: "Welcome back. Was it in person, a phone call, or a video call?" }, { type: "response.done", response: { status: "completed" } }].forEach(e => __ws.onmessage({ data: JSON.stringify(e) })); });
  await p.waitForTimeout(4000); // past the usual 6 s pause limit in all: the call must still be up
  ok(await p.evaluate(() => G.live && G.unheard === "Welcome back. Was it in person, a phone call, or a video call?"), "the unheard line wasn't kept, or the call ended: " + JSON.stringify(await p.evaluate(() => ({ live: G.live, unheard: G.unheard }))));
  // the phone gives the sound back: the line is said again
  const n1 = await p.evaluate(() => __sent.length);
  await p.evaluate(() => G.ctx.__release()); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => G.live && !G.soundPausedAt && !G.unheard), "the sound coming back wasn't noticed: " + JSON.stringify(await p.evaluate(() => ({ live: G.live, paused: G.soundPausedAt, unheard: G.unheard }))));
  const forced = await p.evaluate((n) => __sent.slice(n).map(x => JSON.parse(x)).filter(x => x.item && x.item.type === "force_message").map(x => x.item.content[0].text), n1);
  ok(forced.some(t => /^Welcome back\. Was it in person/.test(t)), "Ara's unheard line wasn't said again: " + JSON.stringify(forced));
  await p.evaluate(() => { window.AudioContext = window.__heldAC; endCall(); });
});

test("Turning on hands-free mid-form: Ara says she'll read back all the information, then asks the form's next question", async (p) => {
  await signIn(p);
  await ara(p, "show_contact_draft", {});
  await p.evaluate(() => recent("Ara", "Mind the cobwebs. What's the first name?"));
  await ara(p, "set_hands_free", { on: true }); await p.waitForTimeout(300);
  const forced = await p.evaluate(() => __sent.map(x => JSON.parse(x)).filter(x => x.item && x.item.type === "force_message").pop());
  // the line carries the form's last question itself, so no second turn is needed (Oct 25: Ara went quiet after the line until the officer spoke)
  ok(forced && /read back all the information on the form and save it when you say yes\. What's the first name\?$/.test(forced.item.content[0].text), "the hands-free line wasn't sent word for word with the form's question: " + JSON.stringify(forced));
  ok(!(await p.evaluate(() => __sent.some(x => x.includes("The app just said")))), "a second turn was still requested after the line");
  // if xAI doesn't play a scripted line within 8 s, Ara is asked to say it; if it then plays late, the repeat is cut
  await p.evaluate(() => { window.__noAutoForce = true; forceSay("Test line here please.", "", "FALLBACK please say Test line."); }); await p.waitForTimeout(3400);
  ok(!(await p.evaluate(() => __sent.some(x => x.includes("FALLBACK please say Test line.")))), "the fallback came before 8 s");
  await p.waitForTimeout(5000);
  ok(await p.evaluate(() => __sent.some(x => x.includes("FALLBACK please say Test line."))), "a scripted line that didn't play had no fallback");
  const tell = (n) => p.evaluate((n) => { [{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: "Test line here " }, { type: "response.output_audio_transcript.delta", delta: "please." }].forEach(e => __ws.onmessage({ data: JSON.stringify(e) }));
    if (n === 1) { G.audioSamples = 30000; __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "completed" } }) }); } }, n); // the first telling had over half a second of sound, so it was heard
  const n0 = await p.evaluate(() => __sent.length);
  await tell(1); await p.waitForTimeout(100);
  ok(!(await p.evaluate((n) => __sent.slice(n).some(x => JSON.parse(x).type === "response.cancel"), n0)), "the first telling of the line was cut");
  await tell(2); await p.waitForTimeout(100);
  ok(await p.evaluate((n) => __sent.slice(n).some(x => JSON.parse(x).type === "response.cancel") && G.dropNext, n0), "the late repeat of the scripted line wasn't cut");
  await p.evaluate(() => __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "cancelled" } }) }));
  // xAI extras: resumption, words to listen for, pronunciation fixes; a dropped line picks up the same conversation
  const ups = await p.evaluate(() => __sent.map(x => JSON.parse(x)).filter(x => x.type === "session.update").map(x => x.session));
  ok(ups.some(u => u.resumption && u.resumption.enabled) && ups.some(u => u.replace && u.replace["Fed PAC"]) && ups.some(u => u.audio && u.audio.input.transcription && u.audio.input.transcription.keyterms.includes("Ruth Abernathy") && u.audio.input.transcription.keyterms.length <= 100) && ups[0].instructions, "the xAI extras weren't sent after the main settings");
  await p.evaluate(() => { __ws.onmessage({ data: JSON.stringify({ type: "conversation.created", conversation: { id: "conv_test1" } }) }); G.drops = 0; G.loudAt = 0; __ws.onclose({ code: 1006, reason: "" }); }); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => /conversation_id=conv_test1/.test(__wsUrls[__wsUrls.length - 1])), "the reopened line didn't ask for the same conversation: " + await p.evaluate(() => __wsUrls.join(" ")));
  // a mic muted for a moment doesn't end the call
  const kept = await p.evaluate(async () => { const tr = { muted: true }; G.stream = { getAudioTracks: () => [tr], getTracks: () => [] }; micMuted(tr); await new Promise(r => setTimeout(r, 700)); tr.muted = false; await new Promise(r => setTimeout(r, 700)); return G.live && !G.micMutedAt; });
  ok(kept, "a short mic mute ended the call");
  // the mic stays muted with the app in view and its sound back (a headset switch, Carverhill's 2:09 PM call, Dec 13): after 5 s the phone shows and says
  // "Mic reconnecting" and starts the mic afresh, instead of waiting 45 s; the call goes on
  // under an iOS system alert (no focus: "Stop audio recording?" needs the officer's tap, Oct 26 drive) the mic is not restarted early: the 45 s wait stands
  const kept1 = await p.evaluate(async () => { const tr = { muted: true }; G.stream = { getAudioTracks: () => [tr], getTracks: () => [] }; G.soundPausedAt = 0; G.hiddenAt = 0; G.freshStarts = new Set();
    const focus = document.hasFocus; document.hasFocus = () => false; micMuted(tr); await new Promise(r => setTimeout(r, 6000)); const still = G.live && !!G.micMutedAt && !(G.freshStarts && G.freshStarts.has("mic"));
    tr.muted = false; await new Promise(r => setTimeout(r, 700)); document.hasFocus = focus; return still && G.live && !G.micMutedAt && MIC_BACK_MS >= 30000; });
  ok(kept1, "the mic was restarted early under a system alert, or a 6 s mute ended the call");
  const kept2 = await p.evaluate(async () => { const tr = { muted: true }; G.stream = { getAudioTracks: () => [tr], getTracks: () => [] }; G.soundPausedAt = 0; G.hiddenAt = 0; G.freshStarts = new Set(); const focus = document.hasFocus; document.hasFocus = () => true;
    let restarted = "", shown = ""; const real = restartAudio, paint = paintCall; paintCall = () => { if (/Mic reconnecting/.test(G.status)) shown = G.status; paint(); };
    restartAudio = async (why) => { restarted = why; G.stream = { getAudioTracks: () => [], getTracks: () => [] }; return true; };
    micMuted(tr); await new Promise(r => setTimeout(r, 4000)); const early = !restarted && !shown;
    await new Promise(r => setTimeout(r, 5000)); const toast = document.getElementById("toastHost").textContent; restartAudio = real; paintCall = paint; document.hasFocus = focus;
    return { early, shown, toast, restarted, live: G.live, status: G.status }; });
  ok(kept2.early && kept2.shown === "Mic reconnecting…" && /Mic reconnecting/.test(kept2.toast) && /after the mic stayed muted for 5 s/.test(kept2.restarted) && kept2.live && kept2.status === "Listening", "a muted mic wasn't restarted after 5 s with the Mic reconnecting message: " + JSON.stringify(kept2));
  ok(/the phone says "Mic reconnecting\. One moment\." and starts the mic afresh/.test(await p.log()), "the mic restart wasn't logged");
});

test("Hands-free: an interaction report is never read back without the substantive answer, and a due date today is said as today", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await said(p, "I'm driving"); await p.waitForTimeout(900);
  await said(p, "Log an interaction with Ruth, I met her at the Halloween party yesterday. Interested, continue cultivation.");
  let r = await ara(p, "show_interaction_draft", { contact_name: "Ruth Abernathy", date: "2026-10-24", meetingType: "Event", summary: "Met Ruth at the Halloween party.", outcome: "Interested, continue cultivation" });
  ok(!r.ask_exactly && /Ask exactly: "Was it a substantive interaction/.test(r.status || "") && !r.read_back, "the finished report was read back before the substantive question: " + JSON.stringify(r));
  await p.evaluate(() => { V.askedSubst = false; }); // as if Ara had skipped the question (Oct 25)
  r = await ara(p, "save_form", { confirmed: false });
  ok(r.saved === false && !r.ask_exactly && /Ask exactly: "Was it a substantive interaction/.test(r.status || "") && !r.read_back, "save_form read back without the substantive answer: " + JSON.stringify(r));
  await p.says("Was it a substantive interaction, one that advanced the relationship, yes or no?"); await said(p, "Yes, it was.");
  r = await ara(p, "save_form", { confirmed: false });
  ok(r.saved === false && /Do you want to set it now, yes or no\?$/.test(r.ask_exactly || "") && (await p.isChecked("#f_substantive")), "the yes wasn't taken, or the next step wasn't asked as a yes-or-no decision (Oct 30): " + JSON.stringify(r));
  await said(p, "Sure."); // a short answer that isn't a no is a yes
  r = await ara(p, "save_form", { confirmed: false });
  ok(r.saved === false && r.ask_exactly === NEXT_OWN && await p.evaluate(() => V.askedNext === "own" && formPosition().ask === NEXT_OWN_Q), "a yes to the next-step question didn't get the own-words question (and the reconnect line with it): " + JSON.stringify([r.ask_exactly, await p.evaluate(() => [V.askedNext, formPosition().ask])]));
  const today = await p.evaluate(() => todayISO());
  await said(p, "Make the ask, today."); // the officer answers the next-step question (Oct 25: a next step the officer never said is dropped)
  r = await ara(p, "show_interaction_draft", { contact_name: "Ruth Abernathy", nextStep: "Make the ask", nextDue: today });
  ok(/due [A-Z][a-z]+ \d+, today(, summary( noted|, [^.]*))?\. Yes to save, or no to change something\?$/.test(r.read_back || ""), "the read-back doesn't say the due date is today: " + JSON.stringify(r));
  ok(await p.evaluate((d) => dateSaid(d).endsWith("(today)"), today), "dateSaid has no day word");
  // a no to the next-step question: the report goes to the read-back without one (Oct 30)
  await p.evaluate(() => { V = null; G.recent = []; renderOverlay(); });
  await said(p, "Log a phone call with Ken Ito today, we talked about the gala. Interested, continue cultivation.");
  r = await ara(p, "show_interaction_draft", { contact_name: "Ken Ito", date: today, meetingType: "Phone call", summary: "Talked about the gala.", outcome: "Interested, continue cultivation" });
  await p.says("Was it a substantive interaction, one that advanced the relationship, yes or no?"); await said(p, "Yes, it was."); r = await ara(p, "save_form", { confirmed: false });
  ok(/Do you want to set it now, yes or no\?$/.test(r.ask_exactly || ""), "the second report didn't ask the next-step question: " + JSON.stringify(r));
  await said(p, "No."); r = await ara(p, "save_form", { confirmed: false });
  ok(/Yes to save, or no to change something\?$/.test(r.read_back || "") && !/next step/.test(r.read_back || "") && await p.evaluate(() => V.nextSkipped && !formPosition().ask.includes("next step")) && /The officer said no to setting a next step now: the report goes on without one/.test(await p.evaluate(() => ACT.q.concat(__logs.flatMap(l => l.events || [l])).map(a => a.text).join(" | "))), "a no to the next-step question didn't go on to the read-back without one: " + JSON.stringify([r.read_back, r.ask_exactly, await p.evaluate(() => [V.nextSkipped, formPosition().ask])]));
});

test("Hands-free: a yes to a read-back saves the form even when Ara opens another form instead of calling save_form; without the yes the other form waits", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await said(p, "I'm driving"); await p.waitForTimeout(900);
  // Oct 25, 9:16 AM: "Yes, let's go ahead and do that" to an interaction report's read-back became show_cultivation_decision; the report was never saved
  await p.evaluate(() => { const c = S.contacts.find(x => x.first === "James"); S.opps = S.opps.filter(o => o.contactId !== c.id); S.interactions = S.interactions.filter(i => i.contactId !== c.id); c.capacity = "C";
    S.opps.push({ id: "o_jo", contactId: c.id, name: "Okafor, James - 2026", stage: "Qualification", asks: [], fund: "", campaign: "", officer: OFFICER, participants: "", createdOn: todayISO() }); save(); });
  const today = await p.evaluate(() => todayISO()), n0 = await p.evaluate(() => S.interactions.length);
  await said(p, "I met James at the Halloween party, it was substantive, and I'll follow up with him today. Interested, continue cultivation."); // said by the officer, so the fields are kept (Oct 25)
  let r = await ara(p, "show_interaction_draft", { contact_name: "James Okafor", date: today, meetingType: "Event", summary: "Met James at the Halloween party.", outcome: "Interested, continue cultivation", substantive: true, nextStep: "Follow up with James", nextDue: today });
  ok(/Yes to save, or no to change something\?$/.test(r.read_back || ""), "the finished report wasn't read back: " + JSON.stringify(r));
  await said(p, "Yes, let's go ahead and do that."); await p.waitForTimeout(200);
  r = await ara(p, "show_cultivation_decision", { contact_name: "James Okafor", decision: "Move to Cultivation" });
  const after = await p.evaluate(() => ({ n: S.interactions.length, form: V && V.action, hf: S.history[0] && S.history[0].hf, log: ACT.q.concat(__logs.flatMap(l => l.events || [l])).map(a => a.text).join(" | ") }));
  ok(after.n === n0 + 1 && !after.form && /saved the Interaction report form (before the next one opened|itself, from their words)/.test(after.log) && /refused: the officer hasn't asked for the Move to Cultivation\? form/.test(after.log), "the yes didn't save the report, or the unasked Cultivation form opened anyway (Oct 25: a form opens only on the officer's word): " + JSON.stringify(after));
  ok(await p.evaluate(() => __sent.some(s => s.includes("The officer's yes saved the Interaction report form first") || s.includes("Interaction report saved"))), "Ara wasn't told the report was saved first");
  await p.evaluate(() => recent(botName(), "The next step in the process is to confirm James's move to Cultivation. Do you want to do that now, or something else?")); await said(p, "Yes.");
  r = await ara(p, "show_cultivation_decision", { contact_name: "James Okafor", decision: "Move to Cultivation" });
  ok(await p.evaluate(() => V && V.action === "cultivate"), "the Cultivation form didn't open after the officer's yes to Ara's offer: " + JSON.stringify(r));
  // the Cultivation decision read back, no yes yet: another form has to wait
  r = await ara(p, "save_form", { confirmed: false });
  ok(/^Move James to Cultivation\? That means you, as the gift officer/.test(r.read_back || ""), "the Cultivation read-back lacks its explanation: " + JSON.stringify(r));
  r = await ara(p, "show_task_draft", { contact_name: "James Okafor", text: "Call James" });
  ok(r.ok === false && /waiting for the officer's yes; it is NOT saved/.test(r.error || "") && (await p.evaluate(() => V && V.action === "cultivate")), "another form opened over an unsettled read-back: " + JSON.stringify(r));
});

test("Hands-free: when Ara reads a form back herself, in full, and the officer says yes, the app saves instead of reading it back again", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await said(p, "I'm driving"); await p.waitForTimeout(900);
  // Oct 25, 10:04 AM: Ara read the new contact back herself, the officer said yes, and the app read it all back again
  let r = await ara(p, "show_contact_draft", { first: "Jack", last: "Baloney", email: "jb@example.org" });
  await p.evaluate(() => recent("Ara", "Here's the read-back. New contact: Jack Baloney, email jb at example dot org, email and calls permitted. Shall I save it?"));
  await said(p, "Yes");
  r = await ara(p, "save_form", { confirmed: true });
  ok(r.saved === true && !r.read_back && (await state(p)).contacts.some(c => c.last === "Baloney"), "a complete read-back by Ara plus a yes wasn't taken as the read-back: " + JSON.stringify(r));
  // but a read-back that left a field out still gets the app's own
  await said(p, "New contact: Rita Moss, rita at example dot org, mobile 555 010 0166.");
  r = await ara(p, "show_contact_draft", { first: "Rita", last: "Moss", email: "rita@example.org", mobile: "(555) 010-0166" });
  await p.evaluate(() => { V.opt = null; __form("FORM_ASKING"); recent("Ara", "New contact: Rita Moss, rita at example dot org. Shall I save it?"); }); // the mobile was left out (and Ara skipped the app's rating question)
  await said(p, "Yes");
  r = await ara(p, "save_form", { confirmed: true });
  ok(r.saved === false && /Yes to save, or no to change something\?$/.test(r.read_back || "") && !(await state(p)).contacts.some(c => c.last === "Moss"), "an incomplete read-back by Ara was accepted: " + JSON.stringify(r));
});
test("Hands-free: a planned ask with no entity said is read back without one and the entity is asked (never the first in the list)", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await said(p, "Plan an ask for Ruth for today, seventy-five thousand dollars.");
  await p.evaluate(() => { const c = S.contacts.find(x => x.last === "Abernathy"); S.opps.filter(o => o.contactId === c.id).forEach(o => { o.fund = null; o.campaign = null; }); save(); }); // an opportunity with no entity of interest yet
  const r = await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy", plannedDate: "2026-10-26", amount: 75000, fund: "Idaho PAC" }, 900);
  const d = await p.evaluate(() => readDraft());
  ok(d.fund === "" || d.fund === undefined, "a blank entity became the first in the list (the Oct 26 drive saved National C3 for an Idaho PAC ask): " + JSON.stringify(d.fund));
  const txt = [r.ask_exactly, r.read_back, r.status, r.say, (r.still_needed || []).join(" ")].join(" ");
  ok(/entity/i.test(txt) && !/National C3|National C3/.test(txt), "the app didn't ask for the entity, or named one: " + txt.slice(0, 300));
});

test("The phone locking (page hidden) closes the line at once and reopens the same conversation when the app is back, no Carry on tap", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { G.convId = "conv_locktest"; G.convAt = Date.now(); window.__lockWs = window.__ws; window.__lockCtx = G.ctx; window.__lockStream = G.stream; Object.defineProperty(document, "visibilityState", { get: () => "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  await p.waitForTimeout(300);
  ok(await p.evaluate(() => G.live && !!G.hiddenAt && !!G.lockPaused && G.ws === null), "the line wasn't closed the moment the page went hidden (Oct 31: a line kept open through a short lock was dead afterwards, three times)");
  await p.evaluate(() => { const tr = G.stream.getAudioTracks()[0]; Object.defineProperty(tr, "muted", { get: () => true, configurable: true }); tr.onmute && tr.onmute(); soundPaused(G.ctx); }); /* the phone mutes the mic and pauses the sound at the lock (Oct 26) */
  await p.waitForTimeout(2500);
  ok(await p.evaluate(() => G.live && !!G.lockPaused && G.ws === null && window.__lockWs.readyState === 3 && /Paused/.test(G.status)), "the line wasn't closed after the lock (xAI would charge for a locked phone): " + await p.evaluate(() => G.status));
  await p.evaluate(() => { Object.defineProperty(document, "visibilityState", { get: () => "visible", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  await p.waitForFunction(() => G.ws && G.ws !== window.__lockWs && G.status === "Listening", null, { timeout: 5000 }).catch(() => {});
  ok(await p.evaluate(() => G.live && !G.hiddenAt && !G.lockPaused && G.ws && G.ws !== window.__lockWs && G.status === "Listening" && !document.querySelector(".scrim")), "the line didn't reopen when the page came back, or a Carry on card appeared: " + await p.evaluate(() => G.status));
  ok(await p.evaluate(() => G.ctx && G.ctx !== window.__lockCtx && G.ctx.state === "running" && G.stream && G.stream !== window.__lockStream && window.__lockStream.getTracks().every(t => t.readyState === "ended") && G.outAn && G.outAn.context === G.ctx), "the sound and mic weren't started afresh after the lock (iOS brings the sound back on the earpiece otherwise)");
  ok(await p.evaluate(() => /conversation_id=conv_locktest/.test(window.__wsUrls[window.__wsUrls.length - 1])), "the reopened line didn't pick up the same conversation: " + await p.evaluate(() => window.__wsUrls.slice(-1)[0]));
  const steps = await p.evaluate(() => __logs.flatMap(b => b.events.map(e => e.text)).concat(ACT.q.map(e => e.text))); /* sent rows plus the ones still queued (the 4 s flush restarts on every row) */
  ok(steps.some(t => /Phone locked: voice line closed after [\d.]+ s/.test(t)) && steps.some(t => /App hidden for [\d.]+ s: reopening the line/.test(t)) && steps.some(t => /Sound and mic started afresh after the lock/.test(t)), "the lock pause or the audio restart wasn't logged: " + steps.slice(-6).join(" | "));
});


test("Hands-free greeting (Oct 27): the first calls say hands-free is on and how it works, later calls say it in a word, the button names the switch", async (p) => {
  await signIn(p);
  await p.waitForFunction(() => G.live, null, { timeout: 8000 });
  // a typed name starts the call with the greeting as Ara's opening instruction (an exact line); a plain mic tap says it as a scripted line
  await p.waitForFunction(() => __sent.some(x => /Hands-free is on, so you don't need to look at your phone/.test(x)), null, { timeout: 8000 }).catch(() => {});
  const hello = await p.evaluate(() => (__sent.find(x => /Hi Sam, I'm/.test(x)) || "").match(/Hi Sam, I'm [^"]*\?/) ? __sent.find(x => /Hi Sam, I'm/.test(x)).match(/Hi Sam, I'm [^"]*\?/)[0] : "");
  ok(/^Hi Sam, I'm \w+\. Hands-free is on, so you don't need to look at your phone: I'll read each form back and save it when you say yes\. What would you like to do\?$/.test(hello), "the first greeting doesn't explain hands-free: " + hello);
  ok((await p.evaluate(() => S.settings.hfGreeted)) === 1, "the greeting count didn't move");
  ok(/Turn hands-free off/.test(await p.textContent(".cb-hf")), "the button doesn't read Turn hands-free off");
  await p.evaluate(() => { G.hands = false; paintCall(); });
  ok(/Turn hands-free on/.test(await p.textContent(".cb-hf")), "the button doesn't read Turn hands-free on when it's off");
  // a phone past its first three calls hears the short line; the call-bar tap flips the label back
  ok(await p.evaluate(() => { S.settings.hfGreeted = 3; G.hands = true; return /^Hi \w+, I'm \w+, hands-free is on\. What would you like to do\?$/.test(helloLine(S.settings.userName)); }), "the later greeting isn't the short line");
  ok(await p.evaluate(() => { G.hands = false; return /^Hi \w+, I'm \w+, what would you like to do\?$/.test(helloLine(S.settings.userName)); }), "the tap-mode greeting mentions hands-free");
});
// Oct 28: the phone discarded the page while the conversation was paused at a lock; the next page offers Carry on and says why
test("Brad's call (Dec 11): the next-step question lists the kinds, and a yes to \"Is the next step ...?\" is kept when Ara answers with save_form", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await said(p, "I'm driving"); await p.waitForTimeout(900);
  const today = await p.evaluate(() => todayISO());
  await said(p, "Log a phone call with Ken Ito today, we talked about Christmas. Interested, continue cultivation.");
  let r = await ara(p, "show_interaction_draft", { contact_name: "Ken Ito", date: today, meetingType: "Phone call", summary: "Talked about Christmas.", outcome: "Interested, continue cultivation" });
  await p.says("Was it a substantive interaction, one that advanced the relationship, yes or no?"); await said(p, "Yes."); r = await ara(p, "save_form", { confirmed: false });
  await said(p, "Yes."); r = await ara(p, "save_form", { confirmed: false });
  ok(r.ask_exactly === NEXT_OWN, "the next-step question doesn't list the kinds: " + JSON.stringify(r.ask_exactly));
  /* the app was unsure of the step Ara filled in and asked to confirm it; Brad said yes, Ara called save_form, and the step was asked for again */
  await p.evaluate(() => { V.nextConfirm = { heardN: G.heardN || 0, nextStep: "Ask how Christmas went with his kids.", nextDue: "2027-01-08" }; });
  await p.says('Is the next step "Ask how Christmas went with his kids.", due January 8, 2027, yes or no?'); await said(p, "Yes.");
  r = await ara(p, "save_form", { confirmed: true });
  const d = await p.evaluate(() => readDraft());
  ok(r.ask_exactly !== NEXT_OWN && d.nextStep === "Ask how Christmas went with his kids." && d.nextDue === "2027-01-08" && /Ask how Christmas went with his kids/.test(r.read_back || ""), "the confirmed next step was dropped on save_form: " + JSON.stringify([r, d.nextStep, d.nextDue]));
});

test("A page the phone closed while a conversation was paused offers Carry on on the next open, with the reason", async (p) => {
  await signIn(p); await p.waitForFunction(() => G.live, null, { timeout: 8000 }); await p.evaluate(() => endCall()); await p.waitForTimeout(300); /* no live call: since Nov 1 the lock copy is kept the moment the page hides, and a reload hides it */
  await p.evaluate(() => localStorage.setItem("resumeKeep", JSON.stringify({ at: Date.now() - 20000, lines: ["Ara: What's the last name?", "Officer: Smith"], draft: "x", where: "", what: "New contact", hands: true, plain: "Your phone closed the app while it was locked." })));
  await p.reload(); await p.waitForTimeout(1500);
  const txt = await p.evaluate(() => document.getElementById("modal").innerText);
  ok(await p.isVisible("#rsmGo") && /closed the app while it was locked/.test(txt) && /“New contact” form went with it/.test(txt), "the kept conversation wasn't offered with the reason: " + txt.slice(0, 200));
  ok(await p.evaluate(() => !localStorage.getItem("resumeKeep")), "the kept copy wasn't cleared once offered");
  await p.tap("#rsmGo"); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => G.live && G.hands && __sent.join(" ").includes("Officer: Smith")), "Carry on from the kept copy didn't start with the last lines");
  await p.evaluate(() => endCall());
  // a normal call start or end leaves nothing kept behind
  ok(await p.evaluate(() => !localStorage.getItem("resumeKeep")), "a kept copy survived a normal end");
});
test("A page the phone closed in the middle of a call (no end logged) is noticed on the next open: the silent end is logged against that call and Carry on is offered", async (p) => {
  await signIn(p); await p.waitForFunction(() => G.live, null, { timeout: 8000 });
  await said(p, "Let's add a task for Ruth."); await p.evaluate(() => act("step", "breadcrumb check")); await p.waitForTimeout(2300); /* the copy is refreshed by the 1 s tick */
  const kept = await p.evaluate(() => { const r = JSON.parse(localStorage.getItem("resumeKeep") || "null"); return r && { killed: r.killed, same: r.session === G.session, last: r.last, lines: r.lines.length }; });
  ok(kept && kept.killed && kept.same && /breadcrumb check/.test(kept.last) && kept.lines > 0, "the live call isn't kept on the phone with its session and last row: " + JSON.stringify(kept));
  const oldSession = await p.evaluate(() => G.session);
  await p.evaluate(() => { G.hiddenAt = Date.now(); }); /* the phone killing the page sends no hidden event; a reload does, and since Nov 1 that would keep a lock copy at once */
  await p.reload(); await p.waitForTimeout(1500);
  const txt = await p.evaluate(() => document.getElementById("modal").innerText);
  ok(await p.isVisible("#rsmGo") && /closed the app in the middle of the conversation/.test(txt), "the cut-off call wasn't offered as Carry on: " + txt.slice(0, 200));
  await p.waitForTimeout(4600);
  const batch = (await p.evaluate(() => __logs)).find(b => b.events.some(e => /ended without the app noticing/.test(e.text)));
  ok(batch && batch.session === oldSession && batch.events.some(e => /after "step: breadcrumb check"/.test(e.text)), "the silent end wasn't logged against the cut-off call: " + JSON.stringify(batch && { session: batch.session, old: oldSession }));
  await p.tap("#rsmX"); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !localStorage.getItem("resumeKeep")), "the kept copy stayed after Not now");
});

test("Carverhill's 7:39 AM call (Oct 29): a yes said after a pickup saves the second form, even when the first form's save was a minute before the drop, and the replay guard stops at the officer's first words", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  // first form, saved on the officer's yes (hands-free is on by default)
  await said(p, "Add a task for Ruth: send her the board deck, due November 30.");
  await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the board deck", due: "2026-11-30" });
  await ara(p, "save_form", { confirmed: false }); await said(p, "Save it."); await p.waitForTimeout(300);
  let r = await ara(p, "save_form", { confirmed: true });
  ok(r.saved === true && r.already && (await state(p)).tasks.some(t => t.text === "Send Ruth the board deck"), "the first form wasn't saved on the yes: " + JSON.stringify(r));
  // second form, read back and waiting for the yes when the line drops; the new line picks the conversation up
  await said(p, "And another task for Ruth: send her the agenda, due November 30.");
  await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the agenda", due: "2026-11-30" });
  r = await ara(p, "save_form", { confirmed: false });
  ok(/Yes to save, or no to change something\?$/.test(r.read_back || ""), "the second form wasn't read back: " + JSON.stringify(r));
  await p.evaluate(() => { G.convId = "c-oct29"; G.convAt = Date.now(); G.loudAt = 0; window.__ws0 = __ws; __ws.onclose({ code: 1006, reason: "" }); });
  await p.waitForFunction(() => G.live && G.ws === window.__ws && window.__ws !== window.__ws0 && G.status === "Listening", null, { timeout: 9000 }); await p.waitForTimeout(500);
  ok(await p.evaluate(() => !!G.resumedAt && G.resumedHeardN === G.heardN), "the pickup didn't note how much the officer had said: " + JSON.stringify(await p.evaluate(() => ({ at: G.resumedAt, n: G.resumedHeardN, heard: G.heardN }))));
  // before the officer says anything on the new line, the service's replay of the last call is still refused
  r = await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the agenda", due: "2026-11-30" });
  ok(r.ok === false && /already handled before the line dropped/.test(r.error || ""), "the replayed draft call wasn't refused: " + JSON.stringify(r));
  // the officer's yes on the new line saves the form, from their words; Ara's save_form (the same words as the first form's save a minute earlier) is a late echo
  await said(p, "Save it."); await p.waitForTimeout(300);
  const st = await state(p), l = await p.log();
  ok(st.tasks.some(t => t.text === "Send Ruth the agenda") && await p.evaluate(() => V === null) && /saved the New task form itself, from their words/.test(l), "the yes after the pickup didn't save the second form: " + l.slice(-600));
  r = await ara(p, "save_form", { confirmed: true });
  ok(r.saved === true && r.already && !/save_form came again after the line was picked up/.test(await p.log()) && !/didn't go through/.test(await p.evaluate(() => __sent.join(" "))), "Ara's save_form after the officer's yes was refused as a replay: " + JSON.stringify(r));
  ok(await p.evaluate(() => __sent.filter(s => s.includes("force_message") && s.includes("Task added for Ruth")).length === 2), "the saved line wasn't said by the app itself, once per save");
});

test("Officer's turn watch (Oct 29): no reply after the officer's words gets the taking-a-moment line at 4 s, a line test at 8 s (healthy: a reply request with their words; slow: a fresh line), and no goodbye meanwhile", async (p) => {
  const fire = (p, evs) => p.evaluate((evs) => evs.forEach(e => __ws.onmessage({ data: JSON.stringify(e) })), evs);
  await signIn(p); await p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { const f = window.fetch; window.__fetch0 = f; window.__pingMs = 200; window.fetch = (u, o) => /ping=/.test(String(u)) ? new Promise(res => setTimeout(() => res(new Response("{}")), window.__pingMs)) : f(u, o); window.__said = []; window.__quietMic = true; /* the test browser's pretend mic is loud: the stall watch (officer talking, nothing back) must not run instead */ });
  // a healthy line that is just slow: tick, then a reply request with the officer's words
  await p.evaluate(() => { __ws.onmessage({ data: JSON.stringify({ type: "input_audio_buffer.speech_started" }) }); __ws.onmessage({ data: JSON.stringify({ type: "input_audio_buffer.speech_stopped" }) }); G.lastAct = Date.now() - 40000; });
  await said(p, "Let's add a new contact, Jordan Pike.");
  await p.waitForTimeout(5200);
  let log = await p.evaluate(() => ACT.q.concat(__logs.flatMap(l => l.events || [l])).map(a => a.text).join(" | "));
  ok(/No reply started 4 s after the officer spoke \("Let's add a new contact/.test(log) && !/seconds quiet: hanging up/.test(await p.evaluate(() => VLOG.join("\n"))) && await p.evaluate(() => G.live && !G.idleEnding), "no taking-a-moment tick 4 s after the officer's words, or the goodbye fired meanwhile: " + log.slice(-300));
  await p.waitForTimeout(4200);
  const asked = await p.evaluate(() => __sent.filter(s => /response\.create/.test(s) && /The officer just said: \\"Let's add a new contact/.test(s)).length);
  log = await p.evaluate(() => ACT.q.concat(__logs.flatMap(l => l.events || [l])).map(a => a.text).join(" | "));
  ok(asked === 1 && /healthy line: asked for one with their words/.test(log) && await p.evaluate(() => G.asked && !G.turnOpen), "8 s after the officer's words on a healthy line, the app didn't ask once for a reply with their words: " + JSON.stringify({ asked, tail: log.slice(-200) }));
  // a reply arrives: the watch is over
  await fire(p, [{ type: "response.created" }]); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !G.turnOpen), "a reply that started didn't close the officer's turn");
  // the officer's "yes" is answered by the app's own save line before the service reports their speech stopped (the real-line runs, Oct 29): no turn opens, and a finished reply closes one
  await p.evaluate(() => { G.slowSaid = false; __ws.onmessage({ data: JSON.stringify({ type: "input_audio_buffer.speech_stopped" }) }); });
  ok(await p.evaluate(() => !G.turnOpen && araBusy()), "speech stopping while the save line was already playing opened a turn");
  await p.evaluate(() => { __busy(false); G.turnOpen = Date.now() - 1000; G.turnStep = 0; G.respTool = true; __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "completed" } }) }); }); /* a reply that called a tool: an empty one, or words without the form the officer asked for, is asked again, and that wait is the quiet clock's (Oct 30) */
  await p.waitForTimeout(4500);
  ok(await p.evaluate(() => !G.turnOpen && !G.slowSaid), "a finished reply didn't close the officer's turn (the taking-a-moment line played after the save line)");
  // a partial transcript while the officer is still talking (a long sentence) opens no turn; the turn opens when their speech stops
  await p.evaluate(() => { __busy(false); G.slowSaid = false; __ws.onmessage({ data: JSON.stringify({ type: "input_audio_buffer.speech_started" }) }); __ws.onmessage({ data: JSON.stringify({ type: "conversation.item.input_audio_transcription.completed", transcript: "I met him yesterday at the party, in person. We talked about" }) }); });
  await p.waitForTimeout(4500);
  ok(await p.evaluate(() => !G.turnOpen && !G.slowSaid), "a partial transcript mid-sentence opened the officer's turn (taking-a-moment played while they were still talking)");
  await p.evaluate(() => { __ws.onmessage({ data: JSON.stringify({ type: "input_audio_buffer.speech_stopped" }) }); });
  ok(await p.evaluate(() => !!G.turnOpen), "the officer's speech stopping didn't open their turn");
  await p.evaluate(() => { G.turnOpen = 0; __busy(false); G.respAsked = false; }); /* the pretend reply is left unfinished so the reply watch doesn't take it for an empty one */
  // a slow line: the test fails and a fresh line asks the officer to say it again
  await p.evaluate(() => { window.__pingMs = 2800; window.__ws0 = __ws; G.slowSaid = false; G.asked = false; clearTimeout(G.askWatch); clearTimeout(G.tickWatch); G.retried = 0; G.spokeInGap = false; G.lastAct = Date.now(); __ws.onmessage({ data: JSON.stringify({ type: "input_audio_buffer.speech_started" }) }); __ws.onmessage({ data: JSON.stringify({ type: "input_audio_buffer.speech_stopped" }) }); });
  await said(p, "J Pike at gmail dot com.");
  await p.waitForFunction(() => __ws !== __ws0 && G.live, null, { timeout: 14000 }).catch(() => {});
  await p.waitForTimeout(1200);
  const out = await p.evaluate(() => ({ newLine: __ws !== __ws0, live: G.live, log: ACT.q.concat(__logs.flatMap(l => l.events || [l])).map(a => a.text).join(" | "), again: (G.justNow && G.justNow.text) || "" }));
  ok(out.newLine && out.live && /on a slow line \(test request .*: fresh line/.test(out.log) && /Could you say that again\?/.test(out.again), "a slow line 8 s after the officer's words didn't get a fresh line that asks them to say it again: " + JSON.stringify({ newLine: out.newLine, live: out.live, again: out.again, tail: out.log.slice(-700) }));
});

test("Carverhill's 1:14 PM call (Oct 29): a form with every required field in still has a pending question after a drop, and the reconnect line says where we are first", async (p) => {
  await signIn(p); await p.evaluate(() => { window.__reconnectBy = "app"; }); /* the app's own reconnect line (Settings "app"); Ara's route: the 5:34 PM call check */ await p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__quietMic = true; });
  await said(p, "Log an interaction with James Okafor.");
  await ara(p, "show_interaction_draft", { contact_name: "James Okafor" });
  await said(p, "In person."); await ara(p, "show_interaction_draft", { contact_name: "James Okafor", date: "2026-10-29", meetingType: "In person" });
  await said(p, "He's excited about giving to Citizens Alliance. Interested, continue cultivation."); await ara(p, "show_interaction_draft", { contact_name: "James Okafor", summary: "He's excited about giving to Citizens Alliance.", outcome: "Interested, continue cultivation" });
  await p.says("Was it a substantive interaction, one that advanced the relationship, yes or no?"); await said(p, "Yes."); await ara(p, "show_interaction_draft", { contact_name: "James Okafor", substantive: true }); await p.waitForTimeout(300);
  // the line drops before the next-step question went out: the fresh line says the form and asks the next step itself, never "say that again"
  await p.evaluate(() => { window.__ws0 = __ws; G.forced = null; G.pendingForce = null; clearTimeout(G.forceTimer); __ws.onclose({ code: 1006 }); }); await p.waitForTimeout(1800);
  const out = await p.evaluate(() => ({ forced: __sent.filter(s => /force_message/.test(s)).map(s => JSON.parse(s).item.content[0].text).pop() || "", told: (G.justNow || {}).text || "", log: ACT.q.concat(__logs.flatMap(l => l.events || [l])).map(a => a.text).join(" | ") }));
  ok(/^Sorry, I lost you for a moment\. We're on the interaction report for James\. A substantive interaction needs a next step/.test(out.forced) && !/say that again/i.test(out.forced) && /says where we are and asks the pending question itself/.test(out.log), "after the drop the app didn't say where we are and ask the form's next-step question: " + JSON.stringify({ forced: out.forced.slice(0, 200), tail: out.log.slice(-200) }));
  ok(/needs its next step; the app asks its own next-step question itself/.test(out.told), "Ara wasn't told the form's position: " + out.told.slice(-300));
  // the next step answered: the read-back follows as usual
  await said(p, "Yes. Call him Friday about the donation."); const r = await ara(p, "show_interaction_draft", { contact_name: "James Okafor", nextStep: "Call James about the donation", nextDue: "2026-10-30" });
  ok(/Yes to save, or no to change something\?$/.test(r.read_back || r.ask_exactly || ""), "the form didn't go on to its read-back after the next step: " + JSON.stringify(r).slice(0, 300));
  // a contact form with everything in and the optional details not yet offered: the position is the save-or-optional question
  await p.evaluate(() => { try { closeOverlay(); } catch (e) {} V = null; });
  await said(p, "New contact, Jordan Pike, email jpike at example dot com."); await ara(p, "show_contact_draft", { first: "Jordan", last: "Pike", email: "jpike@example.com" }); await p.waitForTimeout(300);
  const fp = await p.evaluate(() => { V.askedCap = true; V.opt = null; __form("FORM_ASKING"); V.askedOptional = false; V.choice = null; return formPosition(); });
  ok(/^That's everything the new contact form needs for Jordan\. Save it, or add the optional details first\?$/.test(fp.ask), "a complete contact form's position isn't the save-or-optional question: " + JSON.stringify(fp));
});
test("Carverhill's 6:22 and 6:23 PM calls (Oct 29): a question is never a yes, a muted mic blocks the idle hang-up, a save drops the stale read-back", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  // 1. the read-back is waiting for a yes; "Are you there?" (and any question) is not one
  await said(p, "Add a task for Ruth: send her the board deck, due November 30.");
  await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the board deck", due: "2026-11-30" });
  let r = await ara(p, "save_form", { confirmed: false });
  ok(/Yes to save, or no to change something\?$/.test(r.read_back || ""), "the form wasn't read back: " + JSON.stringify(r));
  ok(await p.evaluate(() => ["Are you there?", "Is it saved?", "Can you hear me?", "Hello?", "Ara?", "Did you get that?"].every(t => !appYes(t)) && appYes("Yes.") && appYes("Go ahead.") && appYes("That's right.")), "a question counted as a yes");
  await said(p, "Are you there?"); await p.waitForTimeout(400);
  ok(!(await state(p)).tasks.some(t => t.text === "Send Ruth the board deck") && await p.evaluate(() => !!G.saveCheck), "\"Are you there?\" saved the form (6:23 PM call)");
  // 2. the service's idle timer while the phone has the mic muted: no hang-up
  await p.evaluate(() => { G.micMutedAt = Date.now() - 5000; G.lastAct = Date.now() - 40000; __ws.onmessage({ data: JSON.stringify({ type: "input_audio_buffer.timeout_triggered" }) }); }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => G.live && !G.idleEnding && !G.idleAt) && /idle timer\): ignored, (the phone has the microphone muted|a form is open)/.test(await p.log()), "the idle timer hung up while the phone had the mic muted (6:22 PM call): " + JSON.stringify(await p.evaluate(() => [G.live, G.idleEnding])));
  await p.evaluate(() => { const v = V; V = null; G.micMutedAt = Date.now() - 5000; G.lastAct = Date.now() - 40000; G.dropIdle = 0; __ws.onmessage({ data: JSON.stringify({ type: "input_audio_buffer.timeout_triggered" }) }); V = v; }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => G.live && !G.idleEnding && !G.idleAt) && /idle timer\): ignored, the phone has the microphone muted/.test(await p.log()), "with no form open the idle timer hung up while the mic was muted: " + JSON.stringify(await p.evaluate(() => [G.live, G.idleEnding])));
  await p.evaluate(() => { G.micMutedAt = 0; G.dropIdle = 0; });
  // 3. the yes saves; a read-back still waiting to play is dropped, Ara's late telling of it is cut, and the reconnect line says it's saved
  await p.evaluate(() => { window.__noAutoForce = true; });
  await ara(p, "save_form", { confirmed: false }); /* the read-back is forced again and, on this slow line, never starts */
  ok(await p.evaluate(() => G.forced && /Yes to save, or no to change something\?$/.test(G.forced.text)), "no read-back waiting to play");
  await said(p, "Yes."); await p.waitForTimeout(400);
  ok((await state(p)).tasks.some(t => t.text === "Send Ruth the board deck") && await p.evaluate(() => !G.forced || !/Yes to save/.test(G.forced.text)) && /Guard: stale read-back dropped after the save/.test(await p.log()), "the save didn't drop the waiting read-back: " + JSON.stringify(await p.evaluate(() => G.forced && G.forced.text)));
  await p.evaluate(() => { window.__noAutoForce = false; G.forced = null; });
  await p.evaluate(() => { G.bot = ""; G.respSeq = (G.respSeq || 0) + 1; __ws.onmessage({ data: JSON.stringify({ type: "response.created" }) }); __ws.onmessage({ data: JSON.stringify({ type: "response.output_audio_transcript.delta", delta: "New task for Ruth Abernathy: Send Ruth the board deck, due Nov 30. Yes to save, or no to change something?" }) }); }); await p.waitForTimeout(200);
  ok(/scripted line played late: duplicate cut|Scripted line played late after Ara said it: cut the repeat/.test(await p.log()) || await p.evaluate(() => G.dropNext), "Ara's late telling of the saved read-back wasn't cut");
  await p.evaluate(() => { __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "cancelled" } }) }); G.dropNext = false; G.lastBot = "New task for Ruth Abernathy: Send Ruth the board deck, due Nov 30. Yes to save, or no to change something?"; G.lastBotAt = Date.now(); G.lastHeard = null; });
  ok(await p.evaluate(() => !V && /^(Task added for Ruth|It's saved)/.test(lastQuestion().line)), "the reconnect line after a save still asks the old read-back: " + JSON.stringify(await p.evaluate(() => lastQuestion())));
});
test("Carverhill's 7:41 PM call (Oct 29): the state goes to Ara at the save with a receipt, a late save_form after the next-step yes opens the step, the save line is never said twice", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(400);
  ok(/Ara's state confirmed by the voice service in \d+ ms \(call start\)/.test(await p.log()), "the call-start configuration got no receipt: " + (await p.log()).slice(-300));
  // 1. the ask is saved by the officer's yes; the state goes up at that instant and is confirmed
  await said(p, "Record the ask for Elena Vasquez. It was a video call yesterday and she accepted the forty thousand. She's excited to write the check. Next step, pick up the check from Elena, due today.");
  await ara(p, "show_ask_result_draft", { contact_name: "Elena Vasquez", date: new Date(Date.now() - 864e5).toISOString().slice(0, 10), meetingType: "Video call", amount: 40000, response: "Accepted", summary: "She's excited to write the check.", nextStep: "Pick up the check from Elena", nextDue: new Date().toISOString().slice(0, 10) });
  let r = await ara(p, "save_form", { confirmed: false });
  ok(/Yes to save, or no to change something\?$/.test(r.read_back || ""), "no read-back: " + JSON.stringify(r));
  const sentBefore = await p.evaluate(() => __sent.length);
  await said(p, "Yes."); await p.waitForTimeout(500);
  ok((await state(p)).opps.some(o => /Vasquez/.test(o.name) && o.stage === "Commitment"), "the yes didn't save the ask: " + JSON.stringify(await p.evaluate(() => [G.hands, G.saveCheck, !!V, (window.__demo.state.opps || []).map(o => o.name + " " + o.stage), ACT.q.slice(-6).map(a => a.text.slice(0, 100))])));
  const sync = await p.evaluate((n) => __sent.slice(n).map(s => JSON.parse(s)).filter(e => e.type === "session.update" && e.session && e.session.instructions), sentBefore);
  ok(sync.length >= 1 && /No form is open now/.test(sync[0].session.instructions) && /Just now: the app saved and closed the .*Never call save_form/.test(sync[0].session.instructions), "the state didn't go up at the save: " + sync.length);
  ok(/Ara's state sent \(form saved\)/.test(await p.log()) && /Ara's state confirmed by the voice service in \d+ ms \(form saved\)/.test(await p.log()), "no receipt logged for the save: " + (await p.log()).slice(-400));
  ok(await p.evaluate(() => G.sync && G.sync.confirmed >= 2 && G.sync.missed === 0), "the tally is off: " + JSON.stringify(await p.evaluate(() => G.sync)));
  // 2. the save line plays; 13 s later the officer says yes to its next-step question; Grok answers with a late save_form (16 s after the save)
  const line = await p.evaluate(() => G.savedByWordsLine); ok(/Do you want to do that now, yes or no\?$/.test(line) && /record the gift/.test(line), "the save line doesn't end with the next-step question: " + line);
  await p.evaluate((line) => { G.lastBot = line; G.lastBotAt = Date.now(); G.savedAt -= 13000; G.savedByWords -= 13000; G.lastBotAt -= 2000; }, line);
  await said(p, "Yes."); await p.waitForTimeout(300);
  const forcedBefore = await p.evaluate(() => __sent.filter(s => /force_message/.test(s)).length);
  r = await ara(p, "save_form", { confirmed: true });
  ok(r.already && r.saved && /answers the app's question .*a yes to the next step\. Open that step now with its tool/.test(r.note || ""), "the late save_form wasn't routed to the next step: " + JSON.stringify(r));
  ok(await p.evaluate((n) => __sent.filter(s => /force_message/.test(s)).length === n, forcedBefore), "the save line was said again (the 7:41 PM repeat)");
  ok(await p.evaluate(() => __sent.filter(x => !/input_audio_buffer/.test(x)).slice(-3).some(s => /response\.create/.test(s))), "Ara wasn't asked to act on the yes: " + JSON.stringify(await p.evaluate(() => [__sent.slice(-4).map(x => x.slice(0, 120)), G.qCreate, !!G.qTimer, playingLeft(), G.responding, G.asked, G.qGuide])));
  ok(/Guard: late save_form after the save, officer had spoken \("Yes\." to the next-step question\); Ara had the state confirmed \d+ s before, so she acted on an old picture/.test(await p.log()), "the guard wasn't counted as after a confirmed receipt: " + (await p.log()).slice(-300));
  // 3. the same late save_form when the officer said something else: answered silently with their words, never the save line
  await said(p, "What's Elena's capacity?"); await p.waitForTimeout(200);
  r = await ara(p, "save_form", { confirmed: true });
  ok(r.already && /the officer heard it\. Don't say it again\. Answer their last words instead: "What's Elena's capacity\?"/.test(r.note || ""), "other words after the save weren't answered: " + JSON.stringify(r));
  ok(await p.evaluate((n) => __sent.filter(s => /force_message/.test(s)).length === n, forcedBefore), "the save line was said again after other words");
  // 4. the officer silent since the save: the line is still said again (they may not have heard it), and counted
  await p.evaluate(() => { G.lastHeard = { text: "Yes.", n: G.heardN, at: G.savedAt + 100 }; });
  r = await ara(p, "save_form", { confirmed: true });
  ok(r.already && r.said === line && /Guard: save_form after a save, officer silent since/.test(await p.log()), "the re-say for a silent officer is gone: " + JSON.stringify(r));
  // 5. no receipt: the state goes again after 3 s, then the call carries on; the tally shows the miss
  await p.evaluate(() => { window.__noReceipt = true; });
  await p.evaluate(() => syncState("test"));
  await p.waitForTimeout(3400);
  ok(/No receipt for Ara's state in 3 s \(test\): sent again/.test(await p.log()) && await p.evaluate(() => G.sync.resent === 1 && G.sync.missed === 1), "no resend after a missed receipt: " + (await p.log()).slice(-300));
  await p.evaluate(() => { window.__noReceipt = false; });
  await p.waitForTimeout(3400);
  ok(/Ara's state not confirmed after the resend \(test\)/.test(await p.log()) && await p.evaluate(() => !G.syncPending), "the second miss didn't stand down: " + (await p.log()).slice(-200));
  // 6. a reconnect waits for the receipt before the sorry line (and goes on without one)
  await p.evaluate(() => { window.__noReceipt = true; });
  const openBefore = await p.evaluate(() => __sent.length);
  await p.evaluate(() => { __ws.onclose && __ws.onclose({ code: 1006, reason: "" }); });
  await p.waitForFunction((n) => __sent.length > n && __sent.slice(n).some(s => /session\.update/.test(s)), openBefore, { timeout: 8000 }); await p.waitForTimeout(400);
  ok(await p.evaluate(() => !__sent.filter(x => !/input_audio_buffer/.test(x)).slice(-6).some(s => /force_message/.test(s) && /Sorry, I lost you/.test(s))) && /Ara's state sent \((line picked up|new line)\)/.test(await p.log()), "the sorry line didn't wait for the receipt: " + (await p.log()).slice(-300));
  await p.evaluate(() => { window.__noReceipt = false; for (let i = __ws.ackN || 0; i < (__ws.upN || 0); i++) __ws.onmessage({ data: JSON.stringify({ type: "session.updated" }) }); }); await p.waitForTimeout(300); /* one receipt per update the new line was sent */
  ok(await p.evaluate(() => __sent.filter(x => !/input_audio_buffer/.test(x)).slice(-4).some(s => /force_message/.test(s) && /Sorry, I lost you/.test(s))) || (/Ara is asked to say where we were herself \(reconnect, 1 of 3\)/.test(await p.log()) && await p.evaluate(() => __sent.filter(x => !/input_audio_buffer/.test(x)).slice(-4).some(s => /response\.create/.test(s) && /App guidance/.test(s)))), "neither the sorry line nor the where-we-were ask (the Ara route since the 1:51 PM build) followed the receipt: " + JSON.stringify(await p.evaluate(() => __sent.filter(x => !/input_audio_buffer/.test(x)).slice(-4).map(x => x.slice(0, 100)))));
  ok(/State syncs \d+, confirmed \d+ \(median \d+ ms\), missed \d+, resent \d+; guards .*after a confirmed receipt \d+\./.test(await p.evaluate(() => syncSummary())), "no tally for the end row: " + await p.evaluate(() => syncSummary()));
  // 7. a quick yes: the next-step question answered 5 s after the save, inside the 8 s same-yes window, but after the save line started playing (Patient Pat, Oct 29: 6 lost)
  await p.evaluate(() => { G.savedAt = Date.now() - 5000; G.savedByWords = Date.now() - 5000; G.forceStartAt = Date.now() - 3000; G.lastHeard = { text: "Yes.", n: G.heardN, at: Date.now() - 200 }; G.lastBot = G.savedByWordsLine; G.lastBotAt = Date.now() - 3000; });
  r = await ara(p, "save_form", { confirmed: true });
  ok(r.already && /a yes to the next step\. Open that step now with its tool/.test(r.note || ""), "a quick yes inside the 8 s window wasn't routed to the next step: " + JSON.stringify(r));
  // 7b. the save line fell back to Ara (no scripted start): her finished line counts the same way
  await p.evaluate(() => { G.savedAt = Date.now() - 5000; G.savedByWords = Date.now() - 5000; G.forceStartAt = 0; G.lastBot = G.savedByWordsLine; G.lastBotAt = Date.now() - 1000; G.lastHeard = { text: "Yes.", n: G.heardN, at: Date.now() - 200 }; });
  r = await ara(p, "save_form", { confirmed: true });
  ok(r.already && /a yes to the next step\. Open that step now with its tool/.test(r.note || ""), "a quick yes after Ara's own telling of the save line wasn't routed: " + JSON.stringify(r));
  // 8. the same words again with sound, after a words-only copy: one line, not two rows
  const rows = () => p.evaluate(() => ACT.q.filter(a => a.role === "grok").length);
  const before = await rows();
  await p.evaluate(() => { G.lastLine = { text: "Gift recorded for Elena. What would you like to do next?", at: Date.now() - 1500, resp: G.respSeq, audioS: 0, out: 0, echo: 0, state: "running", left: 0 }; G.bot = "Gift recorded for Elena. What would you like to do next?"; G.audioSamples = 48000; __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "completed" } }) }); });
  ok(await rows() === before && /Ara's line arrived again, this time with sound \(2\.0 s\): the officer hears it once/.test(await p.log()), "the sounded copy was logged as a second telling: " + (await p.log()).slice(-200));
  await p.evaluate(() => { G.bot = "Gift recorded for Elena. What would you like to do next?"; G.audioSamples = 48000; __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "completed" } }) }); });
  ok(await rows() === before + 1, "a real second telling (after a sounded one) wasn't logged");
});

test("Carverhill's 8:58 AM call (Oct 30): Ara talks but doesn't call the tool; the app asks her again for the tool call at once, up to three times, never opens or fills the form itself", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  const words = (text) => p.evaluate((text) => { [{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: text }, { type: "response.done", response: { status: "completed" } }].forEach(e => __ws.onmessage({ data: JSON.stringify(e) })); }, text);
  const asks = () => p.evaluate(() => __sent.map(s => JSON.parse(s)).filter(e => e.type === "response.create" && e.response && e.response.instructions).map(e => e.response.instructions));
  const forced = () => p.evaluate(() => __sent.filter(s => /force_message/.test(s)).length);
  // 1. "Let's create a new contact form": Ara promises the form, no tool call: asked again at once, no form opened by the app, no scripted line
  await said(p, "Let's create a new contact form."); await words("We'll fill in the form together as you talk."); await p.waitForTimeout(150);
  let a = await asks(); ok(a.length === 1 && /Your reply \("We'll fill in the form together as you talk\."\) promised a form but had no tool call, so nothing opened on the screen\. Call that form's tool now/.test(a[0]), "no retry for the promised form: " + JSON.stringify(a));
  ok(await p.evaluate(() => !V), "the app opened the form itself (split brain)"); ok(await forced() === 0, "a scripted line went out instead of the retry: " + await forced());
  ok(/Guard: Ara talked but didn't open the form/.test(await p.log()) && /asked again for the tool call \(1 of 3\)/.test(await p.log()), "the first ask wasn't logged: " + (await p.log()).slice(-300));
  // 2. the retry comes back as words again: asked a second time, no "taking a moment" (the retry was fast)
  await words("Sure, let's add them."); await p.waitForTimeout(150);
  a = await asks(); ok(a.length === 2 && a[1] === a[0], "no second ask: " + a.length); ok(!/taking a moment/.test(await p.log()), "the phone said taking a moment on a fast retry");
  ok(/Ara answered again without the tool call .*asked again \(2 of 3\)/.test(await p.log()), "the second ask wasn't logged");
  // 3. the tool call arrives on the second ask: the ask stands down and the form's scripted first question plays as usual
  let r = await ara(p, "show_contact_draft", {});
  ok(/Ara called show_contact_draft on ask 2 of 3/.test(await p.log()), "the tool call didn't close the ask: " + (await p.log()).slice(-200));
  ok(await p.evaluate(() => V && V.action === "contact"), "the contact form isn't open"); ok(/first and last name/.test(r.ask_exactly || ""), "no name question: " + JSON.stringify(r));
  ok(await p.evaluate(() => !checkNow("nudge")), "the ask is still pending after the tool call");
  // 4. "Joe Jones" answered with words only and nothing filled: asked again to fill the form with what they said
  await p.fire([{ type: "input_audio_buffer.speech_started" }]); await said(p, "Joe Jones."); /* the officer speaks (frees the form question's hold, Dec 16) */ await words("Joe Jones it is."); await p.waitForTimeout(150);
  a = await asks(); ok(a.length === 3 && /answered the open New contact form's question with "Joe Jones\.", and your last reply had no tool call, so nothing was filled in\. Call show_contact_draft now with what they said/.test(a[2]), "no retry for the unfilled answer: " + JSON.stringify(a.slice(2)));
  ok(await p.evaluate(() => !(V.data && V.data.first)), "the app filled the name itself (split brain)");
  r = await ara(p, "show_contact_draft", { first: "Joe", last: "Jones" }); ok(/Ara called show_contact_draft on ask 1 of 3/.test(await p.log()), "the fill didn't close the ask");
  ok(/email/i.test(r.ask_exactly || r.status || ""), "the next question didn't follow the fill: " + JSON.stringify(r));
  // 4b. an answer already filled by a tool call, then words to the app's guidance: no ask (Patient Pat drew three on "In person.")
  await said(p, "The mobile is 555 0100."); await ara(p, "show_contact_draft", { first: "Joe", last: "Jones", mobile: "555 0100" }); await words("Okay."); await p.waitForTimeout(150);
  ok((await asks()).length === 3, "words after a tool call that already took the answer drew an ask");
  // 4c. no form open, a bare yes to the next-step question, Ara promises the form in words with no tool call: her own promise draws the ask
  await p.evaluate(() => { V = null; smSend("FORM_CLOSED"); });
  await said(p, "Yes."); await words("Sure, let's add that."); await p.waitForTimeout(150);
  a = await asks(); ok(a.length === 4 && /Your reply \("Sure, let's add that\."\) promised a form but had no tool call, so nothing opened/.test(a[3]), "Ara's promise after a yes drew no ask: " + JSON.stringify(a.slice(3)));
  await ara(p, "show_contact_draft", {}); ok(await p.evaluate(() => !checkNow("nudge")), "the ask didn't close on the tool call");
  await said(p, "Joe Jones."); await ara(p, "show_contact_draft", { first: "Joe", last: "Jones" });
  // 5. a side question answered in words is not a missing tool call; a question from Ara isn't either
  const n = (await asks()).length;
  await p.fire([{ type: "input_audio_buffer.speech_started" }]); await said(p, "What's the capacity rating for?"); await words("It's the gift range you think they could give."); await p.waitForTimeout(150);
  ok((await asks()).length === n, "a side question was taken for an unfilled answer");
  await p.fire([{ type: "input_audio_buffer.speech_started" }]); await said(p, "joe@example.com"); await words("Is that joe at example dot com?"); await p.waitForTimeout(150);
  ok((await asks()).length === n, "Ara's own question was taken for an unfilled answer");
  // 6. three misses: the app stops asking and waits for the officer; the officer speaking stands an ask down
  await p.fire([{ type: "input_audio_buffer.speech_started" }]); await said(p, "The email is joe at example dot com."); await words("Got it."); await words("Noted."); await words("Okay."); await words("Fine."); await p.waitForTimeout(150);
  ok((await asks()).length === n + 3 && /Ara still didn't call the tool after 3 asks .*waiting for the officer/.test(await p.log()), "the asks didn't stop at three: " + ((await asks()).length - n) + (await p.log()).slice(-700));
  ok(await p.evaluate(() => !checkNow("nudge")), "an ask is still pending after three misses");
  await said(p, "Mobile is 555 0100."); await words("Thanks."); await p.waitForTimeout(100);
  await p.evaluate(() => __ws.onmessage({ data: JSON.stringify({ type: "input_audio_buffer.speech_started" }) })); await p.waitForTimeout(100);
  ok(await p.evaluate(() => !checkNow("nudge")) && /The officer spoke: the ask for the tool call stands down/.test(await p.log()), "the officer's words didn't stand the ask down");
});
test("Carverhill's 10:36 AM call (Oct 30): after a drop with no form open Ara says where we were herself (the app checks her reply and asks again, twice at most; Nov 1: then it says nothing); a late yes after a save; Closed Won recommends the next item", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__quietMic = true; });
  const words = (text) => p.evaluate((text) => { [{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: text }, { type: "response.done", response: { status: "completed" } }].forEach(e => __ws.onmessage({ data: JSON.stringify(e) })); }, text);
  const asks = () => p.evaluate(() => __sent.map(s => JSON.parse(s)).filter(e => e.type === "response.create" && e.response && e.response.instructions).map(e => e.response.instructions));
  const forcedAll = () => p.evaluate(() => __sent.filter(s => /force_message/.test(s)).map(s => JSON.parse(s).item.content[0].text));
  const drop = () => p.evaluate(() => { G.lastBot = ""; G.lastBotAt = Date.now() - 5000; G.lastHeard = { text: "yes", at: Date.now() - 20000 }; G.forced = null; G.pendingForce = null; clearTimeout(G.forceTimer); window.__ws0 = __ws; __ws.onclose({ code: 1006 }); });
  // where we are, by state: nothing yet; a contact on screen; a save; an open form
  let w = await p.evaluate(() => whereWeAre()); ok(w.kind === "none" && /^We hadn't started anything yet\. What would you like to do\?$/.test(w.line), "nothing started: " + JSON.stringify(w));
  const first = await p.evaluate(() => { const c = S.contacts.find(x => !x.capacity && !x.dnc && !x.ally) || S.contacts[0]; S.screen = "contact"; S.sel.contact = c.id; return c.first; });
  w = await p.evaluate(() => whereWeAre()); ok(w.kind === "focus" && new RegExp("^We were on " + first + "\\. ").test(w.line) && /\?$/.test(w.q) && w.who === first, "contact on screen: " + JSON.stringify(w));
  const saved = await p.evaluate(() => { const c = contactById(S.sel.contact); grokSaved("contact", { contact: c }); G.saveAck = null; /* a tapped save's own check is not under test */ return { line: G.savedLine, next: G.lastSaved.nextLine }; }); await p.waitForTimeout(400);
  w = await p.evaluate(() => whereWeAre()); ok(w.kind === "saved" && w.line === saved.line + ". " + saved.next && w.q === (saved.next.match(/[^.?!]*\?/g) || []).pop().trim(), "after a save: " + JSON.stringify(w));
  ok(/Where we are: Contact saved for /.test(await p.evaluate(() => ctxNow())), "Right now doesn't carry where we are: " + await p.evaluate(() => ctxNow()));
  // 1. the line drops after the save line with Ara's last line gone (as on the call): Ara is asked to say where we were; her bare "what would you like to do?" is caught and asked again; her proper line passes
  let n0 = (await asks()).length, f0 = (await forcedAll()).length; await drop(); await p.waitForTimeout(1800);
  let a = await asks(); ok(a.length === n0 + 1 && /say in one sentence where we were \(name \w+\): Contact saved for .*Then ask this question word for word: "Do you want to do that now, yes or no\?"\. Never ask what they'd like to do/.test(a[n0]), "no ask for where we were: " + JSON.stringify(a.slice(n0)));
  ok((await forcedAll()).length === f0, "the app said the line itself in Ara mode: " + JSON.stringify((await forcedAll()).slice(f0)));
  ok(/Reconnected: Ara is asked to say where we were herself \(saved\)/.test(await p.log()), "the reconnect wasn't logged as Ara's: " + (await p.log()).slice(-300));
  await words("Sorry, I lost you for a moment. What would you like to do?"); await p.waitForTimeout(150);
  a = await asks(); ok(a.length === n0 + 2 && /Your last reply \("Sorry, I lost you for a moment\. What would you like to do\?"\) asked an open question\./.test(a[n0 + 1]), "the bare open question wasn't caught: " + JSON.stringify(a.slice(n0 + 1)));
  await words(`Sorry about that. We just saved ${first} as a contact. The next step is to set a capacity rating. Do you want to do that now, yes or no?`); await p.waitForTimeout(150);
  ok(/Ara said where we were on try 2 \(/.test(await p.log()) && await p.evaluate(() => !checkNow("ctxWatch")), "her proper line didn't pass: " + (await p.log()).slice(-300));
  ok((await asks()).length === n0 + 2 && (await forcedAll()).length === f0, "asked again after a good line");
  // 2. three misses: a stale line (another person), a line without the question, an open question: the app says the line itself (the floor)
  n0 = (await asks()).length; f0 = (await forcedAll()).length; await drop(); await p.waitForTimeout(1800);
  ok((await asks()).length === n0 + 1, "no ask after the second drop");
  await words("Sorry, I lost you for a moment. We were on Elena Vasquez. Do you want to do that now, yes or no?"); await p.waitForTimeout(150);
  ok(/didn't name \w+ \("Sorry, I lost you for a moment\. We were on Elena/.test(await p.log()), "the stale person wasn't caught: " + (await p.log()).slice(-200));
  await words(`Sorry, I lost you for a moment. We saved ${first}. Let's carry on.`); await p.waitForTimeout(150);
  ok(/didn't ask the pending question \("Sorry, I lost you for a moment\. We saved/.test(await p.log()), "the missing question wasn't caught: " + (await p.log()).slice(-200));
  await words(`Sorry, I lost you for a moment. We saved ${first}. What's next?`); await p.waitForTimeout(500);
  ok(/Ara didn't say where we were in 3 tries \(asked an open question/.test(await p.log()) && /Guard: Ara didn't say where we were/.test(await p.log()), "the floor wasn't logged: " + (await p.log()).slice(-300));
  let f = await forcedAll(); ok(f.length === f0 && /the app stops asking and says nothing/.test(await p.log()), "the app said a line itself after three misses (Nov 1: no app lines): " + JSON.stringify(f.slice(f0)));
  a = await asks(); ok(a.length === n0 + 3 && await p.evaluate(() => !checkNow("ctxWatch")), "asks didn't stop at three: " + (a.length - n0));
  ok(/Don't say sorry again and don't repeat yourself\. Say only: "/.test(a[n0 + 1]) && /Don't say sorry again\. Say exactly this, word for word, and nothing else: "/.test(a[n0 + 2]) && !/Sorry, I lost you/.test(a[n0 + 2].split("Say exactly this")[1]), "the retries didn't ask for the missing part, then the sentence word for word: " + JSON.stringify(a.slice(n0 + 1)));
  // 3. the officer speaking stands the ask down
  await drop(); await p.waitForTimeout(1800); await p.evaluate(() => __ws.onmessage({ data: JSON.stringify({ type: "input_audio_buffer.speech_started" }) })); await p.waitForTimeout(100);
  await p.evaluate(() => { __ws.onmessage({ data: JSON.stringify({ type: "input_audio_buffer.speech_stopped" }) }); __speech(false); G.cutMidSpeech = false; });
  ok(/The officer spoke: the ask for where we were stands down/.test(await p.log()) && await p.evaluate(() => !checkNow("ctxWatch")), "the officer's words didn't stand the ask down");
  // 4. a late yes after the save with her last line gone: Ara is told it was already saved and asked for the next-step question word for word, checked the same way
  await p.evaluate(() => { G.lastBot = ""; G.savedAt = Date.now() - 20000; G.lastSaved.at = Date.now() - 20000; G.staleRbAt = 0; });
  await said(p, "Yes."); let r = await ara(p, "save_form", { confirmed: true });
  ok(r.already && /Say in a few words that it was already saved, then ask this question word for word: "Do you want to do that now, yes or no\?"\. Never ask what's next/.test(r.note || ""), "the late yes wasn't routed to the next-step question: " + JSON.stringify(r));
  ok(await p.evaluate(() => (checkNow("ctxWatch") || {}).what === "late-yes"), "no check armed for the late yes");
  await words("That's saved. What's next?"); await p.waitForTimeout(150);
  ok(/asked an open question \("That's saved\. What's next\?"\): asked again for where we were \(2 of 3, the missing part only\)/.test(await p.log()), "the late-yes miss wasn't caught: " + (await p.log()).slice(-200));
  await words("That was already saved. Do you want to do that now, yes or no?"); await p.waitForTimeout(150);
  ok(/Ara said where we were on try 2/.test(await p.log()) && await p.evaluate(() => !checkNow("ctxWatch")), "the late-yes line didn't pass: " + (await p.log()).slice(-200));
  // 5. app mode: the scripted line carries where we were after the drop, and after a late yes
  await p.evaluate(() => { window.__reconnectBy = "app"; });
  n0 = (await asks()).length; f0 = (await forcedAll()).length; await p.evaluate(() => { G.lastSaved.at = Date.now(); }); await drop(); await p.waitForTimeout(1800);
  f = await forcedAll(); ok(f.length === f0 + 1 && f[f0] === `Sorry, I lost you for a moment. ${saved.line}. ${saved.next}` && /Reconnected: (no question was waiting: where we were \(saved\)|a save landed after Ara's last line)/.test(await p.log()) /* __resumeSaved default on (Dec 19): the same line, its own reason */, "app mode didn't say where we were: " + JSON.stringify({ f: f.slice(f0), tail: (await p.log()).slice(-200) }));
  ok(!/What would you like to do\?$/.test(f[f0]), "the app's line ended in the open question");
  await p.evaluate(() => { G.lastBot = ""; G.savedAt = Date.now() - 20000; G.lastSaved.at = Date.now() - 20000; });
  await said(p, "Yes."); r = await ara(p, "save_form", { confirmed: true }); await p.waitForTimeout(300);
  f = await forcedAll(); ok(/the app is saying so itself now, with the next step\. Say nothing/.test(r.note || "") && f[f.length - 1] === `That was already saved. ${saved.next}`, "app mode late yes: " + JSON.stringify({ note: r.note, last: f[f.length - 1] }));
  await p.evaluate(() => { window.__reconnectBy = ""; });
  // 6. Closed Won: the top Needs attention item is recommended, with the yes-or-no question, instead of "what would you like to do next?"
  const cw = await p.evaluate(() => ({ line: nextStepLine(S.contacts[0], true), list: listNextLine(), top: (attentionItems()[0] || {}).say || "", first: S.contacts[0].first }));
  ok(cw.top ? cw.line === `That completes the process for ${cw.first}. Would you like to hear what's next on your list, yes or no?` && /^Next on your list: /.test(cw.list) : /What would you like to do next\?$/.test(cw.line), "Closed Won line: " + JSON.stringify(cw)); /* the list only on a yes (Tiffany, Nov 29) */
  // 8. the line drops right after the save line, which is still Ara's last line: she is asked to say it herself (the drop-after-save runs, Oct 30: every one took the app's path)
  await p.evaluate(() => { G.lastSaved.at = Date.now(); G.lastBot = `${G.savedLine}. ${G.lastSaved.nextLine}`; G.lastBotAt = Date.now() - 2000; G.lastHeard = { text: "yes", at: Date.now() - 30000 }; G.staleRbAt = 0; });
  n0 = (await asks()).length; f0 = (await forcedAll()).length; await p.evaluate(() => { G.forced = null; G.pendingForce = null; clearTimeout(G.forceTimer); __ws.onclose({ code: 1006 }); }); await p.waitForTimeout(1800);
  a = await asks(); ok(a.length === n0 + 1 && new RegExp(`say in one sentence where we were \\(name ${first}\\): .*Then ask this question word for word: "Do you want to do that now, yes or no\\?"`).test(a[n0]) && /Reconnected: Ara is asked to say where we were herself \(last line\)/.test(await p.log()), "the save line wasn't handed to Ara after the drop: " + JSON.stringify({ asks: a.slice(n0), tail: (await p.log()).slice(-200) }));
  ok((await forcedAll()).length === f0, "the app said its save line again itself: " + JSON.stringify((await forcedAll()).slice(f0)));
  await words(`Sorry, I lost you for a moment. We saved ${first}. ${saved.next}`); await p.waitForTimeout(150);
  ok(/Ara said where we were on try 1/.test(await p.log()) && await p.evaluate(() => !checkNow("ctxWatch")), "her save line didn't pass: " + (await p.log()).slice(-200));
  // 7. a bare "what would you like to do?" from Ara is never said again after a drop: where we were is
  await p.evaluate(() => { G.lastSaved.at = Date.now(); G.lastBot = "What would you like to do?"; G.lastBotAt = Date.now() - 2000; G.lastHeard = { text: "ok", at: Date.now() - 30000 }; });
  const q = await p.evaluate(() => lastQuestion()); ok(q.where && q.where.kind === "saved", "the bare question came back after a drop: " + JSON.stringify(q));
});
// Carverhill, Oct 30 4:09 PM: he opened the app, said nothing, and got the "I'll hang up for now" recording. Now Ara asks first, as a yes-or-no decision, and says goodbye before the hang-up.
test("Quiet hang-up (Oct 30): at 20 s Ara asks whether to hang up, yes or no; no carries on; no answer in 10 s gets her goodbye, the recording when it doesn't play, then the hang-up; yes gets the goodbye at once", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  const quietStart = () => p.evaluate(() => { window.__noAutoForce = true; window.__quietMic = true; const f = window.__fetch0 || window.fetch; window.__fetch0 = f; window.fetch = (u, o) => /ping=/.test(String(u)) ? new Promise(res => setTimeout(() => res(new Response("{}")), 50)) : f(u, o);
    clearInterval(window.__keep); window.__keep = setInterval(() => { if (!G.live) return clearInterval(window.__keep); G.lastMsg = Date.now(); G.loudAt = 0; G.speechSince = 0; }, 100); /* the test browser's pretend mic beeps */ });
  await quietStart();
  ok(await p.evaluate(() => IDLE_MS === 30000 && IDLE_HF_MS === 30000 && IDLE_ASK_BEFORE_MS === 10000 && idleAskMs() === 20000), "the quiet allowance isn't 30 s in both modes with the question 10 s before");
  // 1. 20 s of quiet: Ara asks, as a scripted line; nothing hangs up yet
  await p.evaluate(() => { G.lastAct = Date.now() - 20500; }); await p.waitForTimeout(2500);
  ok(await p.evaluate(() => G.live && G.idleEnding && !G.goodbye && G.idleAsked && G.idleAsked.at > 0 && G.forced && G.forced.text === "Should I hang up now, yes or no?") && /Quiet for 20 s: Ara asks whether to hang up, yes or no/.test(await p.log()), "20 s of quiet didn't get Ara's hang-up question: " + JSON.stringify(await p.evaluate(() => [G.live, G.idleEnding, G.forced && G.forced.text])) + (await p.log()).slice(-300));
  // 2. "No.": the call carries on, the clock starts over
  await p.fire([{ type: "input_audio_buffer.speech_started" }, { type: "input_audio_buffer.speech_stopped" }]); await said(p, "No."); await p.waitForTimeout(300);
  ok(await p.evaluate(() => G.live && !G.idleEnding && !G.idleAt && !G.goodbye && !G.idleAsked && !G.forced) && /The officer answered the hang-up question: their words decide/.test(await p.log()) && /The officer answered the hang-up question with other words: the call carries on/.test(await p.log()), "a no to the hang-up question didn't keep the call going: " + JSON.stringify(await p.evaluate(() => [G.live, G.idleEnding, G.idleAt, G.goodbye, G.idleAsked, !!G.forced])) + (await p.log()).slice(-300));
  await p.fire([{ type: "response.created" }, { type: "response.output_audio.delta", delta: btoa("\0\0\0\0") }, { type: "response.done", response: { status: "completed" } }]); /* Ara answers the no; the officer's turn is over */
  await p.waitForTimeout(3000);
  ok(await p.evaluate(() => G.live && !G.idleEnding && !G.turnOpen), "the hang-up came back although the officer said no: " + JSON.stringify(await p.evaluate(() => [G.idleEnding, G.turnOpen])));
  // 3. the question again, no answer for 10 s: Ara's goodbye; her line doesn't start in 8 s, so the phone's recording stands in, then the hang-up
  await p.evaluate(() => { G.lastAct = Date.now() - 20500; G.forced = null; clearTimeout(G.forceTimer); }); await p.waitForTimeout(2500);
  ok(await p.evaluate(() => G.idleEnding && G.forced && G.forced.text === "Should I hang up now, yes or no?"), "the question wasn't asked a second time");
  await p.evaluate(() => { G.forced = null; clearTimeout(G.forceTimer); window.__said = []; window.__sayLocal0 = window.sayLocal; window.sayLocal = (t, k, name) => { __said.push(t); G.lineEndAt = Date.now() + 1500; return true; }; }); /* the question's own line is out of the way; the recording is pretend */
  await p.waitForTimeout(10500);
  ok(await p.evaluate(() => G.live && G.goodbye && G.forced && G.forced.text === "Goodbye for now. Tap the mic when you need me.") && /Hanging up \(no answer in 10 s\): Ara says goodbye first/.test(await p.log()), "10 s without an answer didn't get Ara's goodbye: " + JSON.stringify(await p.evaluate(() => [G.live, G.goodbye, G.forced && G.forced.text])) + (await p.log()).slice(-300));
  await p.waitForTimeout(8500);
  ok(await p.evaluate(() => __said.includes("I'll hang up for now. Tap the mic when you need me.")) && /Ara's goodbye didn't play: the phone's recording stands in/.test(await p.log()), "the phone's recording didn't stand in for a goodbye that never played: " + JSON.stringify(await p.evaluate(() => __said)) + (await p.log()).slice(-300));
  await p.waitForFunction(() => !G.live, null, { timeout: 5000 }).catch(() => {});
  ok(await p.evaluate(() => !G.live) && /Conversation ended \(30 seconds of quiet\)/.test(await p.log()), "the call didn't end after the stand-in recording: " + (await p.log()).slice(-200));
  await p.evaluate(() => { window.sayLocal = window.__sayLocal0; });
  // 4. a fresh call, the question, "Yes.": the goodbye at once, and the hang-up once it has played
  if (await p.isVisible("#rsmGo")) await p.tap("#rsmGo"); else await p.tap("[data-act2=mic]");
  await p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(500);
  await quietStart(); await p.evaluate(() => { G.forced = null; clearTimeout(G.forceTimer); G.lastAct = Date.now() - 20500; }); await p.waitForTimeout(2500);
  ok(await p.evaluate(() => G.idleEnding && G.forced && G.forced.text === "Should I hang up now, yes or no?"), "the fresh call didn't ask at 20 s: " + JSON.stringify(await p.evaluate(() => [G.live, G.idleEnding, G.forced && G.forced.text])));
  await p.fire([{ type: "input_audio_buffer.speech_started" }, { type: "input_audio_buffer.speech_stopped" }]); await said(p, "Yes."); await p.waitForTimeout(400);
  ok(await p.evaluate(() => G.live && G.goodbye && G.idleEnding && G.forced && G.forced.text === "Goodbye for now. Tap the mic when you need me.") && /Hanging up \(the officer said yes \("Yes\."\)\): Ara says goodbye first/.test(await p.log()), "a yes didn't get the goodbye line: " + JSON.stringify(await p.evaluate(() => [G.live, G.goodbye, G.forced && G.forced.text])) + (await p.log()).slice(-300));
  await p.fire([{ type: "response.created" }, { type: "response.output_audio.delta", delta: btoa("\0\0\0\0") }, { type: "response.done", response: { status: "completed" } }]);
  await p.waitForFunction(() => !G.live, null, { timeout: 5000 }).catch(() => {});
  ok(await p.evaluate(() => !G.live) && /Conversation ended \(30 seconds of quiet\)/.test(await p.log()), "the call didn't end after Ara's goodbye played: " + (await p.log()).slice(-200));
  await p.evaluate(() => { clearInterval(window.__keep); window.fetch = window.__fetch0; window.__noAutoForce = false; });
});
test("Carverhill's 5:50 PM call (Oct 30): the late-copy watch ends on a new line, on 'are you there?' and on 'say that again'; with a form open, 13 s of quiet has Ara put the pending question again, once", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__noAutoForce = true; window.__quietMic = true; const f = window.__fetch0 || window.fetch; window.__fetch0 = f; window.fetch = (u, o) => /ping=/.test(String(u)) ? new Promise(res => setTimeout(() => res(new Response("{}")), 50)) : f(u, o);
    clearInterval(window.__keep); window.__keep = setInterval(() => { if (!G.live) return clearInterval(window.__keep); G.lastMsg = Date.now(); G.loudAt = 0; G.speechSince = 0; }, 100); });
  const line = "Sorry, I lost you for a moment. We're on the interaction report for Jack. Interaction report for Jack Skeleton: Oct 30, today, Event, summary noted. Yes to save, or no to change something?";
  const arm = () => p.evaluate((line) => { G.lateForced = { text: line, said: 0, at: Date.now(), resp: 7, firstAudio: 30000 }; G.resend = { text: "Which campaign: National, or Idaho?", at: Date.now(), seq: 1, resp: 2, firstAudio: 30000 }; }, line); /* as after a first telling heard with sound */
  // 1. "are you there?" ends both watches, so Ara's repeat of her last line plays
  await arm(); await said(p, "Are you there?"); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !G.lateForced && !G.resend) && /The late-copy watch is off \(the officer asked whether Ara is there\): a repeat of the line is wanted/.test(await p.log()), "'are you there?' didn't end the watch: " + (await p.log()).slice(-300));
  // 2. "say that again" ends them too
  await arm(); await p.evaluate(() => recent(botName(), "Which campaign: National, or Idaho?")); await said(p, "Say that again."); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !G.lateForced && !G.resend) && /watch is off \(the officer asked for the line again\)/.test(await p.log()), "'say that again' didn't end the watch: " + (await p.log()).slice(-300));
  // 3. a new line after a drop ends them: the re-ask on it is its first telling (the 5:50 PM call: it was cut, and 38 s of dead air followed)
  await arm(); const n0 = await p.evaluate(() => __sent.length);
  await p.evaluate(() => { G.drops = 0; G.loudAt = 0; __ws.onclose({ code: 1006, reason: "" }); }); await p.waitForTimeout(1800);
  await p.waitForFunction(() => G.ws && G.status === "Listening", null, { timeout: 8000 }).catch(() => {});
  ok(await p.evaluate(() => !G.lateForced && !G.resend) && /watch is off \(a new line\)/.test(await p.log()), "a new line didn't end the watch: " + (await p.log()).slice(-300));
  await p.evaluate((line) => forceSay(line), line); await p.waitForTimeout(100);
  await p.fire([{ type: "response.created", response: { id: "r9" } }, { type: "response.output_audio_transcript.delta", delta: line }]); await p.waitForTimeout(200);
  ok(await p.evaluate((n0) => !__sent.slice(n0).some(s => /response\.cancel/.test(s)), n0) && !/cut the repeat/.test(await p.log()), "the re-ask on the new line was cut as a duplicate: " + (await p.log()).slice(-300));
  await p.fire([{ type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(200);
  // 4. without a repeat wanted, a late copy is still cut; the after-save watch survives "are you there?"
  await arm(); const n1 = await p.evaluate(() => __sent.length);
  await p.fire([{ type: "response.created", response: { id: "r10" } }, { type: "response.output_audio_transcript.delta", delta: line }]); await p.waitForTimeout(200);
  ok(await p.evaluate((n1) => __sent.slice(n1).some(s => /response\.cancel/.test(s)), n1) && /cut the repeat/.test(await p.log()), "a plain late copy wasn't cut any more: " + (await p.log()).slice(-300));
  await p.fire([{ type: "response.done", response: { status: "cancelled" } }]); await p.waitForTimeout(200);
  await p.evaluate((line) => { G.lateForced = { text: line, said: 0, at: Date.now(), resp: 7, firstAudio: 99999, keep: true }; }, line); await said(p, "Are you there?"); await p.waitForTimeout(200);
  ok(await p.evaluate(() => G.lateForced && G.lateForced.keep), "the after-save watch was ended by 'are you there?'");
  await p.evaluate(() => { G.lateForced = null; });
  // 5. a form open and 13 s of quiet: Ara is asked to put the pending question again, in her own words, once per quiet spell; the app says nothing itself
  await p.evaluate(() => { window.__noAutoForce = false; }); /* the form's own scripted question plays, as on a phone */
  await said(p, "Create a new contact for Jack Skeleton."); await ara(p, "show_contact_draft", { first: "Jack", last: "Skeleton" }); await p.evaluate(() => { G.turnOpen = 0; }); /* the fake service answered the turn with the tool call */
  await p.waitForFunction(() => G.status === "Listening" && !G.forced && !G.pendingForce && !downAt(), null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => FORM_REASK_MS === 13000), "the form re-ask isn't at 13 s");
  const n2 = await p.evaluate(() => __sent.length);
  await p.evaluate(() => { G.asked = false; G.forced = null; G.pendingForce = null; G.turnOpen = 0; __down(0); if (G.silentWait) { clearTimeout(G.silentWait.resend); G.silentWait = null; } G.lastAct = Date.now() - 13500; clearTimeout(G.forceTimer); }); /* the soundless lines above left a sound wait behind */ await p.waitForTimeout(2500);
  ok(/Quiet for 1[34] s with the New contact form open: Ara is asked to put the pending question again/.test(await p.log()), "13 s of quiet with a form open didn't get the re-ask: " + JSON.stringify(await p.evaluate(() => [!!V, G.turnOpen, G.asked, !!G.forced, !!G.pendingForce, !!G.silentWait, G.downAt, G.status, G.idleEnding])) + (await p.log()).slice(-300));
  ok(await p.evaluate((n2) => __sent.slice(n2).some(s => { const x = JSON.parse(s); return x.type === "response.create" && /quiet for 1[34] seconds/.test(x.response && x.response.instructions || "") && /email address/.test(x.response.instructions); }), n2), "Ara wasn't asked for the pending question with its words: " + JSON.stringify(await p.evaluate((n2) => __sent.slice(n2).slice(-2), n2)).slice(0, 400));
  ok(await p.evaluate((n2) => !__sent.slice(n2).some(s => /force_message/.test(s)), n2), "the app put the question itself as a scripted line: " + JSON.stringify(await p.evaluate((n2) => __sent.slice(n2).filter(s => /force_message/.test(s)).map(s => s.slice(0, 200)), n2)) + (await p.log()).slice(-500));
  await p.evaluate(() => { G.asked = false; }); await p.waitForTimeout(2500);
  ok((await p.log()).split("Ara is asked to put the pending question again").length === 2, "the re-ask came twice in one quiet spell: " + (await p.log()).split(" | ").filter(t => /Quiet for|asked to put|Reconnect|taking a moment/.test(t)).slice(-8).join(" | "));
  await p.evaluate(() => { clearInterval(window.__keep); window.fetch = window.__fetch0; V = null; });
});
test("Next step and step offers (Oct 31): a yes or no to Ara's own next-step question counts, she gets one nudge when her reply misses it, a yes to a step offer asked again opens that step, and a soft tone plays while she thinks", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__noAutoForce = true; });
  const araSays = (text) => p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: text }, { type: "response.done", response: { status: "completed" } }]);
  const creates = () => p.evaluate(() => __sent.map(x => JSON.parse(x)).filter(x => x.type === "response.create" && x.response && x.response.instructions).map(x => x.response.instructions));
  const today = await p.evaluate(() => todayISO());
  // 1. Ara asks the next-step question herself (from still_needed); the officer says yes; her reply misses it: one nudge, then none
  await said(p, "Log an interaction with Ruth, I met her at the Halloween party today. Interested, continue cultivation.");
  let r = await ara(p, "show_interaction_draft", { contact_name: "Ruth Abernathy", date: today, meetingType: "Event", summary: "Met Ruth at the Halloween party.", outcome: "Interested, continue cultivation" });
  await p.says("Was it a substantive interaction, one that advanced the relationship, yes or no?"); await said(p, "Yes, it was."); r = await ara(p, "show_interaction_draft", { contact_name: "Ruth Abernathy", substantive: true });
  await p.evaluate(() => { V.askedNext = false; }); /* as if the app had not asked: Ara asks it herself */
  await araSays("A substantive interaction needs a next step. Do you want to set it now, yes or no?"); await p.waitForTimeout(100);
  await said(p, "Yes."); await p.waitForTimeout(100);
  ok(await p.evaluate(() => (checkNow("ynWatch") || {}).what === "next" && checkNow("ynWatch").ans === "yes"), "the officer's yes to Ara's next-step question wasn't watched");
  let n0 = (await creates()).length;
  await araSays("Okay."); await p.waitForTimeout(200);
  let c = await creates();
  ok(c.length === n0 + 1 && /answering your question "Do you want to set it now, yes or no\?"/.test(c[c.length - 1]) && /Ask exactly "What's the next step: an in-person meeting, a phone call, a video call, an email, or something else\? And when is it due\?"/.test(c[c.length - 1]) && /Your last reply \("Okay\."\) didn't ask what the next step is/.test(c[c.length - 1]), "no nudge naming the question and the yes branch: " + JSON.stringify(c.slice(n0)));
  await araSays("Got it."); await p.waitForTimeout(200);
  ok((await creates()).length === n0 + 1 && /still didn't ask what the next step is after one nudge/.test(await p.log()), "a second nudge was sent, or the miss wasn't logged");
  // her draft call after that yes: the form asks for the step itself, not the yes-or-no again
  r = await ara(p, "show_interaction_draft", { contact_name: "Ruth Abernathy" });
  ok(await p.evaluate(() => V.askedNext === "own") && (r.still_needed || []).some(x => /ask exactly "What's the next step: an in-person meeting, a phone call, a video call, an email, or something else\? And when is it due\?"/.test(x)) || r.ask_exactly === NEXT_OWN, "the yes to Ara's own question wasn't taken: " + JSON.stringify(r));
  // 2. a no to her question: the report goes on without a next step
  await p.evaluate(() => { V = null; G.recent = []; checkEnd("", "ynWatch"); renderOverlay(); });
  await said(p, "Log a phone call with Ken Ito today, we talked about the gala. Interested, continue cultivation.");
  r = await ara(p, "show_interaction_draft", { contact_name: "Ken Ito", date: today, meetingType: "Phone call", summary: "Talked about the gala.", outcome: "Interested, continue cultivation" });
  await p.says("Was it a substantive interaction, one that advanced the relationship, yes or no?"); await said(p, "Yes, it was."); r = await ara(p, "show_interaction_draft", { contact_name: "Ken Ito", substantive: true });
  await p.evaluate(() => { V.askedNext = false; });
  await araSays("Since it was substantive, it needs a next step and a due date. Do you want to set that now, and if so, what is it and when is it due?"); /* her own wording (next-step-no run, Nov 1) */ await p.waitForTimeout(100);
  await said(p, "No."); await p.waitForTimeout(100);
  ok(/That is a no: the report goes on without a next step/.test(await p.evaluate(() => answerGuide("No."))), "the no branch isn't in the guidance");
  // Nov 1 next-step-no run (3 of 5 unsaved): her reply to the no has no tool call: one nudge to call the draft tool again, then none
  n0 = (await creates()).length; await araSays("No problem."); await p.waitForTimeout(200);
  c = await creates(); ok(c.length === n0 + 1 && /That is a no: the report goes on without a next step/.test(c[c.length - 1]) && /Your last reply \("No problem\."\) didn't call the draft tool again/.test(c[c.length - 1]), "no nudge when Ara's reply to the no had no tool call: " + JSON.stringify(c.slice(n0)));
  ok(await p.evaluate(() => __sent.slice(-12).map(s => JSON.parse(s)).some(e => e.type === "conversation.item.create" && e.item.role === "user" && /the officer didn't speak\) Your last reply didn't call the draft tool again/.test(e.item.content[0].text))), "the nudge didn't go as a conversation item before the reply request (Nov 1 option 2)");
  await araSays("Okay."); await p.waitForTimeout(200);
  ok((await creates()).length === n0 + 1 && /still didn't call the draft tool again after one nudge/.test(await p.log()), "a second nudge went out, or the miss wasn't logged: " + (await p.log()).slice(-300));
  r = await ara(p, "show_interaction_draft", { contact_name: "Ken Ito" });
  ok(await p.evaluate(() => V && V.nextSkipped) && !(r.still_needed || []).some(x => /next step/i.test(x)) && !/set it now/.test(r.ask_exactly || ""), "the no to Ara's own question wasn't taken: " + JSON.stringify(r));
  await p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: r.read_back || "" }, { type: "response.done", response: { status: "completed" } }]);
  await said(p, "Yes."); await p.waitForTimeout(300); r = await ara(p, "save_form", { confirmed: true });
  ok(r.saved === true && /saved for Ken/.test(r.said || r.note || ""), "the report with no next step wasn't saved on the yes (Oct 31 real-Ara run: the read-back looped 7 times): " + JSON.stringify(r));
  // 3. a yes to a step offer Ara asked again without its step: the step the save line named counts as asked for
  await p.evaluate(() => { V = null; checkEnd("", "ynWatch"); G.recent = []; renderOverlay(); const line = "The next step in the process to move Ruth to Qualification is to create an opportunity. Do you want to do that now, yes or no?";
    G.lastSaved = { who: "Ruth Abernathy", contactId: null, next: "", nextLine: line, at: Date.now() }; recent("Ara", "Planned ask saved for Ruth. " + line); });
  await araSays("That was already saved. Do you want to do that now, yes or no?"); await p.waitForTimeout(100);
  await said(p, "Yes."); await p.waitForTimeout(100);
  ok(await p.evaluate(() => formAskedFor("opportunity")), "a yes to the step offer asked again was refused as not asked for");
  ok(await p.evaluate(() => !formAskedFor("gift")), "a yes to the step offer opened a different form");
  ok(await p.evaluate(() => /That is a yes to this step: "The next step in the process to move Ruth to Qualification is to create an opportunity\."\. Open that step now by calling its tool/.test(answerGuide("Yes."))), "the step offer's guidance doesn't name the step: " + await p.evaluate(() => answerGuide("Yes.")));
  n0 = (await creates()).length; await araSays("Sure, sounds good."); await p.waitForTimeout(200);
  c = await creates(); ok(c.length === n0 + 1 && /didn't open the step/.test(c[c.length - 1]), "no nudge when Ara's reply to the yes didn't open the step: " + JSON.stringify(c.slice(n0)));
  // 4. no reply 2.5 s after the officer stops: a soft thinking tone, before "Ara's taking a moment"
  await p.evaluate(() => { checkEnd("", "ynWatch"); __busy(false); G.asked = false; });
  await said(p, "What's on my list today?"); await p.fire([{ type: "input_audio_buffer.speech_stopped" }]);
  await p.waitForTimeout(1800); ok(!/soft thinking tone/.test(await p.log()), "the thinking tone came before 2.5 s");
  await p.waitForTimeout(1000); ok(/No reply 2\.5 s after the officer stopped: soft thinking tone/.test(await p.log()), "no thinking tone 2.5 s after the officer stopped: " + (await p.log()).slice(-300));
});

test("Carverhill's 5:08 PM call (Oct 31): \"C-3\" is not an amount or a date, a no closes the read-back so \"The amount\" doesn't save it, and a planned ask gets the amount check", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { const c = S.contacts.find(x => x.first === "Ruth"); S.opps.filter(o => o.contactId === c.id).forEach(o => { o.fund = ""; o.campaign = ""; }); });
  const v = await p.evaluate(() => [amountSaid(3, ["c-3."]), amountSaid(3, ["c 3"]), amountSaid(3000, ["three thousand"]), fieldSaidIn("plan", { k: "amount", type: "money" }, ["c-3."]), fieldSaidIn("plan", { k: "plannedDate", type: "date" }, ["c-3."]), fieldSaidIn("plan", { k: "amount", type: "money" }, ["c-3, ten thousand"])]);
  ok(JSON.stringify(v) === "[false,false,true,false,false,true]", "the 3 in C-3 still read as an amount or a date: " + JSON.stringify(v));
  await said(p, "Add a planned ask for Ruth.");
  await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy" });
  await said(p, "C-3.");
  let r = await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy", fund: "National C3", campaign: "National", plannedDate: new Date().toISOString().slice(0, 10), amount: 3 });
  ok(!(await p.inputValue("#f_amount")) && /amount/i.test(JSON.stringify(r)), "the $3 from \"C-3\" was kept: " + (await p.inputValue("#f_amount")) + " " + JSON.stringify(r).slice(0, 300));
  // the read-back with a (made up) amount, then the officer's no, Ara's question, and "The amount": nothing saves
  await p.evaluate(() => { V.data.amount = 3; renderOverlay(); });
  await said(p, "Twenty-five thousand."); await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy", amount: 25000 });
  r = await ara(p, "save_form", { confirmed: false });
  ok(/Yes to save, or no to change something\?$/.test(r.read_back || ""), "the planned ask wasn't read back: " + JSON.stringify(r).slice(0, 300));
  await said(p, "No, to change something."); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !G.saveCheck) && /closed the read-back/.test(await p.log()), "the no didn't close the read-back");
  await p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: "Sure. What would you like to change?" }, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(100);
  await said(p, "The amount."); await p.waitForTimeout(300);
  ok(await p.evaluate(() => V && V.action === "plan") && !(await p.evaluate(() => S.opps.some(o => (o.asks || []).some(a => a.amount === 25000)))), "\"The amount\" after a no saved the planned ask");
  // read back again: yes, then the app's own amount check before the save
  r = await ara(p, "save_form", { confirmed: false });
  await p.evaluate(() => { window.__amountCheckAlways = true; }); /* the officer said the amount: since Dec 16 one yes saves; this check is of the amount check itself */ await said(p, "Yes."); await p.waitForTimeout(300);
  ok(await p.evaluate(() => V && G.saveCheck && G.saveCheck.step === "amount") && await p.evaluate(() => __sent.some(s => s.includes("Just to be sure, the amount is $25,000"))), "the planned ask didn't get the amount check after the yes");
  await said(p, "The amount."); await p.waitForTimeout(300);
  ok(await p.evaluate(() => V && V.action === "plan"), "\"The amount\" was taken as a yes to the amount check");
});

test("Carverhill's 5:34 PM call (Oct 31): a confirmation lost in a reconnect is said by Ara with the form's question, a soundless line's answer counts only after it would have played, and \"Save it\" after a save is never a yes to the next step", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  const creates = (n) => p.evaluate((n) => __sent.slice(n).map(s => JSON.parse(s)).filter(x => x.type === "response.create" && x.response && x.response.instructions).map(x => x.response.instructions), n);
  const forced = (n) => p.evaluate((n) => __sent.slice(n).map(s => JSON.parse(s)).filter(x => x.item && x.item.type === "force_message").map(x => x.item.content[0].text), n);
  // 1. the rating's confirmation never played; the line reconnects: Ara is asked to say it with the form's question, the app doesn't say it
  await ara(p, "show_contact_draft", { first: "Pink", last: "Ribbon", email: "pr@example.org", mobile: "(555) 010-0190" });
  await p.evaluate(() => { const q = formPosition().ask; G.forced = null; clearTimeout(G.forceTimer); G.pendingForce = "Rating B is on the form. " + lastQuestionOf(q); });
  let n0 = await p.evaluate(() => __sent.length);
  await p.evaluate(() => { G.drops = 0; G.loudAt = 0; __ws.onclose({ code: 1006, reason: "" }); }); await p.waitForTimeout(2200);
  const c = await creates(n0), f = await forced(n0);
  ok(c.some(g => /The line was down and is back/.test(g) && /Rating B is on the form/.test(g) && /word for word/.test(g)) && !f.some(t => /Sorry, I lost you/.test(t)), "the lost confirmation wasn't handed to Ara (or the app said the sorry line itself): " + JSON.stringify({ c: c.slice(-2), f }).slice(0, 500));
  ok(/Ara is asked to say where we were herself \(form, with the line the old line never played\)/.test(await p.log()), "the form reconnect didn't go to Ara");
  await p.evaluate(() => { checkEnd("", "ctxWatch"); V = null; renderOverlay(); });
  // 2. a soundless next-step line: "Save it." 1.4 s after it is not an answer to it
  const ans = await p.evaluate(() => { const rec = { text: "Opportunity created for Pink. The next step in the process to move Pink to Cultivation is to log a substantive interaction. Do you want to do that now, yes or no?", at: Date.now() - 1400, left: 0, audioS: 0 };
    rec.sayS = rec.text.split(/\s+/).length / 2.6; G.lastHeard = { text: "Save it.", at: Date.now(), repeat: false }; const early = answeredAfter(rec);
    G.lastHeard = { text: "Yes.", at: rec.at + rec.sayS * 1000 + 500, repeat: false }; return [early, answeredAfter(rec)]; });
  ok(JSON.stringify(ans) === "[false,true]", "an answer to a soundless line was judged wrongly (early, after): " + JSON.stringify(ans));
  // 3. Ara's late save_form after "Save it." to a save line that ends in the next-step question: nothing opens
  await p.evaluate(() => { G.savedAt = Date.now() - 6000; G.savedLine = "Opportunity created"; G.savedByWords = 0; G.lastSaved = null;
    G.lastBot = "Opportunity created for Pink. " + nextStepLine(S.contacts[0]).replace(/^.*?(The next step)/, "$1"); G.lastBotAt = Date.now() - 4000; G.lastHeard = { text: "Save it.", at: Date.now() - 1000 }; });
  const r = await ara(p, "save_form", { confirmed: true });
  ok(r.already && !/Open that step now/.test(JSON.stringify(r)) && /was about that form/.test(JSON.stringify(r)), "\"Save it\" after a save was taken as a yes to the next step: " + JSON.stringify(r).slice(0, 400));
});
test("Carverhill's 8:58 PM call (Oct 31): a question the phone's sound pause cut is put again by Ara once the sound is back, never by the app, and not if the officer spoke", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  const creates = (n) => p.evaluate((n) => __sent.slice(n).map(s => JSON.parse(s)).filter(x => x.type === "response.create" && x.response && x.response.instructions).map(x => x.response.instructions), n);
  const forced = (n) => p.evaluate((n) => __sent.slice(n).map(s => JSON.parse(s)).filter(x => x.item && x.item.type === "force_message").length, n);
  const cut = (q) => p.evaluate((q) => { G.playHead = G.ctx.currentTime + 0.8; G.lastLine = { text: "Planned ask saved for Hello. " + q, at: Date.now() - 10000, left: 0 };
    __busy(false); G.createAt = 0; soundPaused(G.ctx); }, q);
  // 1. the sound pauses while the question plays and comes back: after the rest has played, Ara is asked to put it again, with the check
  let n0 = await p.evaluate(() => __sent.length);
  await cut("Do you want to record the ask now, yes or no?"); await p.waitForTimeout(3500);
  const c = await creates(n0);
  ok(c.some(g => /missed part of it/.test(g) && /record the ask now, yes or no\?/.test(g)) && await forced(n0) === 0, "the cut question wasn't handed to Ara (or the app said it): " + JSON.stringify(c).slice(0, 400));
  ok(await p.evaluate(() => !!checkNow("sayWatch") && /record the ask/.test(checkNow("sayWatch").q)), "no check that Ara asked the question again");
  ok(/Ara is asked to put her cut question again/.test(await p.log()), "the repeat wasn't logged");
  // 2. the officer answers once the sound is back: nothing is asked again
  await p.evaluate(() => { checkEnd("", "sayWatch"); G.cutQ = null; });
  n0 = await p.evaluate(() => __sent.length);
  await cut("Do you want to log an interaction now, yes or no?"); await p.waitForTimeout(1200);
  await p.evaluate(() => { G.heardN = (G.heardN || 0) + 1; }); await p.waitForTimeout(2000);
  ok(!(await creates(n0)).some(g => /missed part of it/.test(g)), "the question was asked again though the officer had spoken");
  ok(/not asked again/.test(await p.log()), "the stand-down wasn't logged");
});
test("Carverhill's 9:18 PM call (Oct 31): right after the phone paused the sound, a reply request that doesn't start in 4 s gets a fresh line; otherwise the usual wait", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  // 1. no pause: a reply request that doesn't start keeps the usual wait (no fresh line at 4.5 s)
  let n = await p.evaluate(() => { G.pauseBackAt = 0; askReply("Ask the officer what they would like to do."); return __wsUrls.length; });
  await p.waitForTimeout(4600);
  ok(await p.evaluate((n) => __wsUrls.length === n, n), "a fresh line opened without a pause");
  await p.evaluate(() => { clearTimeout(G.askWatch); clearTimeout(G.tickWatch); G.asked = false; G.askWatch = null; });
  // 2. the sound just came back from a pause: no reply started in 4 s -> fresh line, once
  n = await p.evaluate(() => { G.pauseBackAt = Date.now() - 2000; askReply("Ask it again now: \"Do you want to do that now, yes or no?\""); return __wsUrls.length; });
  await p.waitForTimeout(4600);
  ok(/No reply started 4 s after the phone paused the sound: fresh line/.test(await p.log()), "no fresh line 4 s after a pause");
  ok(await p.waitForFunction((n) => __wsUrls.length > n, n, { timeout: 8000 }).then(() => true, () => false), "the line wasn't reopened");
  ok(await p.evaluate(() => !G.pauseBackAt), "the pause was not used up (it would fire again)");
});
test("Carverhill's 9:36 PM call (Oct 31): a second transcript of the read-back's yes, before the amount check is said, never saves; a yes after it does", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await said(p, "Add a planned ask for Ruth.");
  await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy" });
  await said(p, "Idaho C4, today, twenty thousand dollars.");
  await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy", fund: "Idaho C4", campaign: "Idaho", plannedDate: new Date().toISOString().slice(0, 10), amount: 20000 });
  await ara(p, "save_form", { confirmed: false });
  await p.evaluate(() => { window.__noAutoForce = true; }); /* the amount check is sent but doesn't start playing (a slow line) */
  await p.evaluate(() => { window.__amountCheckAlways = true; }); /* the officer said the amount: since Dec 16 one yes saves; this check is of the amount check itself */ await said(p, "Yes."); await p.waitForTimeout(300);
  ok(await p.evaluate(() => V && G.saveCheck && G.saveCheck.step === "amount" && G.saveCheck.askedByApp), "the app didn't start its own amount check");
  await said(p, "Yes."); /* the same yes again, from the service */
  const r = await ara(p, "save_form", { confirmed: true });
  const saved = () => p.evaluate(() => S.opps.some(o => (o.asks || []).some(a => a.amount === 20000)));
  ok(!(await saved()) && r && r.saved === false, "the repeated yes saved before the amount check was said: " + JSON.stringify(r).slice(0, 300));
  // the check plays, then the officer's yes saves
  await p.waitForTimeout(2600); await p.evaluate(() => { G.forceStartAt = Date.now(); }); await p.waitForTimeout(900);
  await said(p, "Yes."); await p.waitForTimeout(400);
  ok(await saved(), "the yes after the amount check didn't save");
});
test("Shadow machine findings (Oct 31): one check on Ara at a time, and a drop ends every check", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  const live = () => p.evaluate(() => (checkNow() || {}).kind || "none"); /* one check object, read through checkNow() (the machine's answer) */
  await p.evaluate(() => { sayWatch("Which entity?", "Ask exactly: \"Which entity?\""); });
  ok(await live() === "sayWatch", "the ask check didn't start");
  await p.evaluate(() => { contextWatch("reconnect", { who: "", q: "Which entity?", line: "Which entity?", guide: "g" }); });
  ok(await live() === "ctxWatch", "two checks ran at once: " + await live());
  await p.evaluate(() => { checkStart("ynWatch", { what: "step", heardN: G.heardN || 0 }); G.drops = 0; __ws.onclose({ code: 1006, reason: "" }); });
  await p.waitForTimeout(150);
  ok(!(await p.evaluate(() => checkNow("ynWatch") || checkNow("sayWatch"))), "a check outlived the drop: " + await live());
});
test("Carverhill's 10:02 PM call (Oct 31) and 12:02 AM call (Nov 1): a sound engine whose clock stands still with Ara's audio queued is closed and started afresh once, Ara says her last line again word for word, and a dead clock counts as nothing playing", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  const n0 = await p.evaluate(() => __sent.length);
  const stick = () => p.evaluate(() => { window.__ctx0 = G.ctx; G.lastBot = "Ask recorded for Roger. The next step is to record the gift. Do you want to do that now, yes or no?"; G.status = "Speaking";
    Object.defineProperty(G.ctx, "currentTime", { get: () => 5, configurable: true }); G.playHead = 35; });
  await stick();
  ok(await p.evaluate(() => { G.clockSeen = { ctx: G.ctx, t: 5, at: Date.now() - 2000 }; return clockDead() && playingLeft() === 0 && playingRaw() === 30; }), "a dead clock still counted as playing: " + JSON.stringify(await p.evaluate(() => [clockDead(), playingLeft(), playingRaw()])));
  await p.waitForTimeout(4200);
  ok(await p.evaluate(() => G.status !== "Speaking"), "the screen kept Speaking on a dead clock");
  let log = await p.log();
  ok(/sound clock stood still for \d\.\d s with 30\.0 s of Ara's audio queued/.test(log), "the still clock wasn't noticed: " + log.split("\n").slice(-6).join(" | ").slice(0, 400));
  ok(/Starting the sound and mic afresh after the sound clock stood still \(1 of 1; the dead engine is closed first\)/.test(log) && await p.evaluate(() => G.ctx !== window.__ctx0 && G.playHead === 0 && window.__ctx0.state === "closed"), "the sound wasn't started afresh with the dead engine closed first: " + log.split("\n").slice(-4).join(" | ").slice(0, 300));
  ok(await p.evaluate((n) => __sent.slice(n).some(s => s.includes("force_message") && s.includes("record the gift")), n0) && /says her last line again, word for word/.test(log), "Ara wasn't given her last line to say again word for word: " + log.split("\n").slice(-4).join(" | ").slice(0, 300));
  ok(await p.evaluate((n) => !__sent.slice(n).some(s => /played none of your last reply/.test(s)), n0), "Ara was still asked for the line in her own words");
  // the fresh engine's clock is dead too: one fresh start is all the app tries (three in a row never helped on Nov 1), then the Carry on card
  await stick(); await p.waitForTimeout(6000); log = await p.log();
  ok(/1 fresh start had a dead clock too, so the Carry on card is shown/.test(log) && /pausing and resuming the engine/.test(log), "a second dead clock wasn't given up on, or no pause and resume was tried first: " + log.slice(-700));
  // the usual Carry on card, with the reason: its tap starts the sound and mic inside the touch (Carverhill, Nov 1: the card, not a new button)
  await p.waitForTimeout(500);
  ok(await p.evaluate(() => !G.live) && await p.isVisible("#rsmGo") && /kept its sound off after the lock/.test(await p.evaluate(() => document.getElementById("modal").innerText)), "the Carry on card with the reason wasn't shown: " + (await p.evaluate(() => document.getElementById("modal").innerText)).slice(0, 200));
  await p.tap("#rsmGo"); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => G.live && G.ctx !== window.__ctx0 && !G.clockStuckN && !G.clockGaveUp), "Carry on didn't start a call with fresh sound and a fresh watch");
});
test("State machine (Nov 1): the line and Ara parts answer from the app's own events", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  const st = () => p.evaluate(() => ({ line: lineState(), ara: araState(), up: lineUp(), busy: araBusy(), down: downAt() }));
  let s = await st(); ok(s.line === "connected" && s.up && /^(idle|asked)$/.test(s.ara) && !s.busy, "after the line opened: " + JSON.stringify(s) + " events " + JSON.stringify(await p.evaluate(() => __sm.events.slice(-12)))); /* asked: the pretend line never answers the opening reply request */
  await p.evaluate(() => { __ws.onmessage({ data: JSON.stringify({ type: "response.created", response: { id: "r1" } }) }); });
  s = await st(); ok(s.ara === "generating" && s.busy, "a reply started: " + JSON.stringify(s));
  await p.evaluate(() => { __ws.onmessage({ data: JSON.stringify({ type: "response.output_audio.delta", delta: btoa(String.fromCharCode(0, 0, 0, 0)), item_id: "i1" }) }); });
  s = await st(); ok(s.ara === "playing" && s.busy, "its sound arrived: " + JSON.stringify(s));
  await p.evaluate(() => { stopPlayback(); __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "completed" } }) }); });
  s = await st(); ok(/^(idle|asked)$/.test(s.ara) && !s.busy, "the reply is done and nothing is left to play: " + JSON.stringify(s) + " events " + JSON.stringify(await p.evaluate(() => __sm.events.slice(-8)))); /* asked: the request queued behind the reply goes out as it ends */
  /* a line test, then a drop: the line part moves with the app's events, and the reconnect brings it back */
  await p.evaluate(() => { G.drops = 0; G.loudAt = 0; G.speechSince = 0; __ws.onclose({ code: 1006, reason: "" }); });
  await p.waitForTimeout(120);
  s = await st(); ok(/^(reconnecting|down)$/.test(s.line) && !s.up && s.ara === "idle", "right after the drop: " + JSON.stringify(s));
  await p.waitForFunction(() => lineState() === "connected" && G.status === "Listening", null, { timeout: 8000 });
  s = await st(); ok(s.up && !s.down, "after the reconnect: " + JSON.stringify(s));
});
test("State machine (Nov 1): a yes/no watch ends when Ara opens the offered form, with the reason logged", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { G.hands = false; const c = S.contacts.find(x => x.first === "Ken"); c.capacity = "B"; S.opps = S.opps.filter(o => o.contactId !== c.id); save(); checkStart("ynWatch", { what: "next", ans: "yes", heardN: G.heardN || 0 }); }); /* Ken has no open opportunity, so the draft opens */
  ok(await p.evaluate(() => !!checkNow("ynWatch")), "the yes/no watch wasn't armed");
  await ara(p, "show_opportunity_draft", { contact_name: "Ken Ito" }); await p.waitForTimeout(300);
  const r = await p.evaluate(() => ({ now: checkNow(), ended: __sm.ended }));
  ok(!r.now && r.ended["ynWatch: the form changed"] === 1 && /check ynWatch ended by the machine: the form changed/.test(await p.log()), "the watch didn't end with the form: " + JSON.stringify(r) + " " + (await p.log()).slice(-300) + " SM " + JSON.stringify(await p.evaluate(() => ({ log: __sm.log.slice(-6), events: __sm.events.slice(-8), st: __sm.state() }))));
});

test("State machine (Nov 1): the officer and form parts answer from the app's own events", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  const st = () => p.evaluate(() => ({ officer: officerState(), talking: officerSpeaking(), form: formState() }));
  const msg = (type, more) => p.evaluate(([type, more]) => { __ws.onmessage({ data: JSON.stringify(Object.assign({ type }, more || {})) }); }, [type, more]);
  let s = await st(); ok(s.officer === "silent" && !s.talking && s.form === "none", "at the start: " + JSON.stringify(s));
  /* the officer talks: speaking while the mic hears them, said once their words are in, silent again when a reply starts */
  await msg("input_audio_buffer.speech_started"); s = await st(); ok(s.officer === "speaking" && s.talking, "speech started: " + JSON.stringify(s));
  await msg("input_audio_buffer.speech_stopped"); s = await st(); ok(s.officer === "silent" && !s.talking, "speech stopped with no words yet: " + JSON.stringify(s));
  await msg("conversation.item.input_audio_transcription.completed", { transcript: "Add a task for Ruth: send her the board deck, due November 30th." }); s = await st(); ok(s.officer === "said", "the words came in: " + JSON.stringify(s));
  await msg("response.created", { response: { id: "r1" } }); s = await st(); ok(s.officer === "silent", "a reply started: " + JSON.stringify(s));
  await p.evaluate(() => { stopPlayback(); }); await msg("response.done", { response: { status: "completed" } });
  /* a form: open (asking), read back by the app in hands-free, saved on the yes; the machine's answer is what the app reads */
  let r = await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the board deck", due: "2026-11-30" }); await p.waitForTimeout(200);
  s = await st(); ok(s.form === "readback" && await p.isVisible("text=Say “yes” to save"), "the finished draft wasn't read back and waiting: " + JSON.stringify(s) + " reply " + JSON.stringify(r) + " log " + (await p.log()).slice(-400) + " events " + JSON.stringify(await p.evaluate(() => __sm.events.slice(-8))));
  await said(p, "No, make it December 1st."); await p.waitForTimeout(200);
  s = await st(); ok(s.form === "asking" && !(await p.isVisible("text=Say “yes” to save")), "the no didn't take the form back to its questions: " + JSON.stringify(s));
  await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the board deck", due: "2026-12-01" }); await p.waitForTimeout(200);
  s = await st(); ok(s.form === "readback", "the changed draft wasn't read back again: " + JSON.stringify(s));
  await said(p, "Yes, save it."); await p.waitForTimeout(400);
  s = await st(); ok(s.form === "saved" && (await state(p)).tasks.some(t => t.text === "Send Ruth the board deck"), "the yes didn't save, or the form part isn't saved: " + JSON.stringify(s));
  /* a form opened by a tap and closed by its own close button */
  await said(p, "New contact, Nell Rowe."); await ara(p, "show_contact_draft", { first: "Nell", last: "Rowe" }); await p.waitForTimeout(200);
  s = await st(); ok(s.form === "asking", "a new contact still missing its email isn't the asking stage: " + JSON.stringify(s));
  await p.tap("[data-act=close]"); await p.waitForTimeout(200);
  s = await st(); ok(s.form === "none", "the closed form isn't none: " + JSON.stringify(s));
});
test("Carverhill's 12:09 AM call (Nov 1): \"Let's set a new date\" with Ara sending today drops the date and asks for it; an entity already on the form is not reported left out", async (p) => {
  await signIn(p); await p.waitForFunction(() => G.live, null, { timeout: 8000 });
  await said(p, "Let's look at Elena Vasquez."); await p.evaluate(() => { recent("Ara", "Next on your list: Vasquez, Elena - 2026: Ask date passed. The planned date for your $40,000 ask was Oct 31. Do you want to set a new date now?"); });
  await said(p, "Let's set a new date.");
  let r = await ara(p, "show_ask_plan_edit_draft", { contact_name: "Elena Vasquez", plannedDate: new Date().toISOString().slice(0, 10) });
  ok(await p.evaluate(() => V && V.action === "editPlan" && V.data.plannedDate !== new Date().toISOString().slice(0, 10)), "today was kept as the new planned ask date although the officer never said it: " + JSON.stringify(r));
  ok(/planned ask date/i.test(r.ask_exactly || r.asked || "") && /Left out of the form.*planned ask date/i.test(r.next || ""), "the app didn't ask for the date: " + JSON.stringify(r));
  await said(p, "November 21st."); r = await ara(p, "show_ask_plan_edit_draft", { contact_name: "Elena Vasquez", plannedDate: "2026-11-21" });
  ok(await p.evaluate(() => V.data.plannedDate === "2026-11-21"), "the said date wasn't taken: " + JSON.stringify(r));
  /* the entity on the form from an earlier answer stays and is not reported as left out when a later tool call repeats it (since the 10:10 AM fix the finished edit is read back at once, so the officer's no keeps it open) */
  ok(/^Edit planned ask for Elena Vasquez: Planned ask date: November 21, was /.test(r.read_back || ""), "the finished edit wasn't read back as the change: " + JSON.stringify(r));
  await said(p, "No, the amount is twelve thousand."); r = await ara(p, "show_ask_plan_edit_draft", { contact_name: "Elena Vasquez", plannedDate: "2026-11-21", fund: "New Hampshire C4", amount: 12000 });
  ok(!/Left out[^.]*entity/.test(await p.log()) && await p.evaluate(() => /New Hampshire/.test(V.data.fund)), "the entity already on the form was reported left out: " + (await p.log()).slice(-600));
  ok(/Amount: \$12,000, was \$40,000\. Yes to save/.test(r.read_back || ""), "the amount change wasn't read back with the date change: " + JSON.stringify(r));
});


test("Carverhill's 10:10 AM call (Nov 1): \"Yes, set a new date\" on a planned ask asks for the date only, reads back just the change, saves on one yes; the amount check only when the amount changed; one-sentence overdue line; quiet clock after a mic restart", async (p) => {
  await signIn(p); await p.waitForFunction(() => G.live, null, { timeout: 8000 });
  const forcedAll = () => p.evaluate(() => __sent.filter(s => /force_message/.test(s)).map(s => JSON.parse(s).item.content[0].text));
  // Elena's planned ask is overdue: the Needs attention line is one sentence, and the next-step line after a Closed Won has no double full stop
  const was = await p.evaluate(() => { const o = S.opps.find(x => /Vasquez/.test(x.name)); o.asks[0].plannedDate = addDays(todayISO(), -5); return fmtDate(o.asks[0].plannedDate); });
  const top = await p.evaluate(() => ({ say: attentionItems().find(x => x.kind === "opp" && /Vasquez/.test(x.name)).say, line: listNextLine() }));
  ok(top.say === `Elena Vasquez's $40,000 planned ask was due ${was}: make the ask or set a new date.`, "the overdue-ask line isn't one sentence: " + top.say);
  ok(!/\.\./.test(top.line) && /set a new date\. Do you want to do that now, yes or no\?$/.test(top.line) && !/Ask date passed/.test(top.line), "the next-step line doubles up or has a double full stop: " + top.line);
  // "Yes, set a new date": Ara sends the name only; the app blanks the date and asks for it, with no optional-details offer
  await p.evaluate((line) => { recent("Ara", line); }, top.line); await said(p, "Yes, set a new date.");
  let r = await ara(p, "show_ask_plan_edit_draft", { contact_name: "Elena Vasquez" });
  ok(await p.evaluate(() => V && V.action === "editPlan" && V.data.plannedDate === ""), "the old planned ask date wasn't blanked: " + JSON.stringify(r));
  ok(/planned ask date/i.test(r.ask_exactly || "") && !/participant|optional/i.test(JSON.stringify(r)), "the app didn't ask for the date alone: " + JSON.stringify(r));
  ok(/planned ask date is blanked on the Edit planned ask form/.test(await p.log()), "the blanking wasn't logged: " + (await p.log()).slice(-300));
  // the date said: the read-back is the change only, then a yes saves it with no amount check
  await said(p, "November 21st."); r = await ara(p, "show_ask_plan_edit_draft", { contact_name: "Elena Vasquez", plannedDate: "2026-11-21" });
  ok(r.saved === false && r.read_back === `Edit planned ask for Elena Vasquez: Planned ask date: November 21, was ${await p.evaluate((w) => toSpoken(w), was)}. Yes to save, or no to change something?`, "the read-back isn't the change only: " + JSON.stringify(r));
  await p.evaluate(() => { window.__amountCheckAlways = true; }); /* the officer said the amount: since Dec 16 one yes saves; this check is of the amount check itself */ await said(p, "Yes."); await p.waitForTimeout(600);
  let st = await state(p), o = st.opps.find(x => /Vasquez/.test(x.name));
  ok(o.asks[0].plannedDate === "2026-11-21" && !(await forcedAll()).some(t => /Just to be sure, the amount/.test(t)), "the date change didn't save on one yes, or the amount was checked: " + JSON.stringify([o.asks[0].plannedDate, (await forcedAll()).slice(-2)]));
  r = await ara(p, "save_form", { confirmed: true }); ok(r.saved === true && r.already, "Ara's late save_form wasn't answered as already saved: " + JSON.stringify(r));
  ok(st.history.some(h => /Planned ask edited .*Planned ask date changed from/.test(h.text)), "the edit isn't in History");
  // an amount change: read back as the change, then the amount check once, then saved
  await p.waitForTimeout(2100); await said(p, "Change the amount of Elena's planned ask to forty-five thousand.");
  r = await ara(p, "show_ask_plan_edit_draft", { contact_name: "Elena Vasquez", amount: 45000 });
  ok(r.saved === false && r.read_back === "Edit planned ask for Elena Vasquez: Amount: $45,000, was $40,000. Yes to save, or no to change something?", "the amount change wasn't read back as the change only: " + JSON.stringify(r));
  await said(p, "Yes."); await p.waitForTimeout(600);
  ok(/^Just to be sure, the amount is \$45,000\. Is that right\?$/.test((await forcedAll()).at(-1) || ""), "the amount check didn't follow the yes: " + JSON.stringify((await forcedAll()).slice(-2)));
  await p.waitForTimeout(2600); await p.evaluate(() => { G.forceStartAt = Date.now(); }); await p.waitForTimeout(900); await said(p, "Yes."); await p.waitForTimeout(400); /* the check plays, then the yes (as the 9:36 PM check) */
  st = await state(p); o = st.opps.find(x => /Vasquez/.test(x.name));
  ok(o.asks[0].amount === 45000 && o.asks[0].plannedDate === "2026-11-21", "the amount change wasn't saved after the second yes: " + JSON.stringify(o.asks[0]));
  // a second change asked on the open form with no value sent: that field is blanked and asked for too
  await p.waitForTimeout(2100); await said(p, "Change the date of Elena's planned ask."); r = await ara(p, "show_ask_plan_edit_draft", { contact_name: "Elena Vasquez" });
  ok(/planned ask date/i.test(r.ask_exactly || ""), "the date wasn't asked for on the reopened edit: " + JSON.stringify(r));
  await said(p, "No, the amount."); r = await ara(p, "show_ask_plan_edit_draft", { contact_name: "Elena Vasquez" });
  ok(await p.evaluate(() => V && V.action === "editPlan" && V.data.amount === "" && V.data.plannedDate === ""), "the amount named on the open edit form with no value sent wasn't blanked: " + JSON.stringify(r));
  await said(p, "Change Elena's last name to Vasquez-Smith."); await ara(p, "cancel_form", {}); await p.waitForTimeout(300); r = await ara(p, "show_contact_edit_draft", { contact_name: "Elena Vasquez", last: "Vasquez-Smith" });
  ok(await p.evaluate(() => V && V.action === "editContact" && V.data.first === "Elena" && V.data.last === "Vasquez-Smith"), "\"last name\" blanked the first name: " + JSON.stringify(await p.evaluate(() => [V && V.action, V && V.data.first, V && V.data.last])));
  // the hang-up and quiet clocks start again when the app is back after a lock (the question came 15 s after the mic restart, counted from before the lock)
  const clock = await p.evaluate(() => { G.lastAct = Date.now() - 60000; G.quietAt = 0; clocksFresh("in the check"); return { lastAct: Date.now() - G.lastAct, quietAt: Date.now() - G.quietAt, inResume: /clocksFresh\("the app is back after the lock"\)/.test(String(lockResume)) }; });
  ok(clock.inResume && clock.lastAct < 1500 && clock.quietAt < 1500, "the quiet clocks don't start again when the app is back: " + JSON.stringify(clock));
});


test("Carverhill's 11:00 AM call (Nov 1): after a no to the next step, where we were after a drop names what was done and the step, and ends with the open question instead of asking yes or no again", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__quietMic = true; });
  const araSays = (text) => p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: text }, { type: "response.done", response: { status: "completed" } }]);
  const asks = () => p.evaluate(() => __sent.map(s => JSON.parse(s)).filter(e => e.type === "response.create" && e.response && e.response.instructions).map(e => e.response.instructions));
  const forcedAll = () => p.evaluate(() => __sent.filter(s => /force_message/.test(s)).map(s => JSON.parse(s).item.content[0].text));
  const drop = () => p.evaluate(() => { G.lastBot = "What would you like to do?"; G.lastBotAt = Date.now() - 3000; G.lastHeard = { text: "No.", at: Date.now() - 6000 }; G.forced = null; G.pendingForce = null; clearTimeout(G.forceTimer); G.drops = 0; G.loudAt = 0; __ws.onclose({ code: 1006 }); });
  // a contact is saved; the app offers the next step; the officer says no (as on the call: three times, over two drops)
  const saved = await p.evaluate(() => { const c = S.contacts.find(x => !x.capacity && !x.dnc && !x.ally) || S.contacts[0]; S.screen = "contact"; S.sel.contact = c.id; grokSaved("contact", { contact: c }); G.saveAck = null; return { first: c.first, line: G.savedLine, next: G.lastSaved.nextLine }; }); await p.waitForTimeout(400);
  ok(/Do you want to do that now, yes or no\?$/.test(saved.next), "the next step isn't offered with the yes-or-no question: " + saved.next);
  await araSays(`${saved.line}. ${saved.next}`); await p.waitForTimeout(150);
  let f0 = (await forcedAll()).length; await said(p, "No."); await p.waitForTimeout(300);
  let f = await forcedAll(); ok(f.length === f0 + 1 && f[f0] === "What would you like to do?" && await p.evaluate(() => G.lastSaved.declined === true), "the no wasn't taken as declining the step: " + JSON.stringify({ forced: f.slice(f0), declined: await p.evaluate(() => G.lastSaved.declined) }));
  const step = saved.next.replace(/ Do you want to do that now, yes or no\?$/, ""); /* the step is still named (Carverhill: "repeat what was just done and recommend the next step"), the answered question isn't asked again */
  let w = await p.evaluate(() => whereWeAre()); ok(w.kind === "saved" && w.line === `${saved.line}. ${step} What would you like to do?` && w.q === "What would you like to do?", "where we were doesn't name what was done and the step, ending with the open question: " + JSON.stringify(w));
  // the line drops twice: each reconnect asks Ara to say where we were with the open question, never "do you want to do that now"
  for (let i = 1; i <= 2; i++) {
    const n0 = (await asks()).length; await drop(); await p.waitForTimeout(1800);
    const a = (await asks()).slice(n0), mine = a.filter(g => /where we were/.test(g));
    ok(mine.length === 1 && /Then ask this question word for word: "What would you like to do\?"/.test(mine[0]) && !/Do you want to do that now/.test(mine[0]) && mine[0].includes(step.replace(/"/g, "'")), `drop ${i}: the reconnect offered the declined step again: ` + JSON.stringify(a).slice(0, 600));
    await p.evaluate(() => { checkEnd("", "ctxWatch"); });
    await p.waitForFunction(() => lineState() === "connected" && G.status === "Listening", null, { timeout: 8000 });
  }
  // a fresh save starts over: its next step is offered again
  const again = await p.evaluate(() => { const c = contactById(S.sel.contact); grokSaved("contact", { contact: c }); G.saveAck = null; return { declined: G.lastSaved.declined, w: whereWeAre() }; });
  ok(!again.declined && again.w.kind === "saved" && /Do you want to do that now, yes or no\?$/.test(again.w.line), "a new save didn't offer its next step: " + JSON.stringify(again));
});

test("State machine (Nov 1): a yes/no or say check ends by the machine's clock after its time limit, a nudge restarts the clock, and a kind with no limit stays", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__maxMs = CHECK_RULES.ynWatch.maxMs; CHECK_RULES.ynWatch.maxMs = 600; checkStart("ynWatch", { what: "next", ans: "yes", heardN: G.heardN || 0 }); });
  await p.waitForTimeout(400); ok(await p.evaluate(() => !!checkNow("ynWatch")), "the check ended before its time limit");
  await p.evaluate(() => { smSend("CHECK_NUDGED"); }); await p.waitForTimeout(400);
  ok(await p.evaluate(() => !!checkNow("ynWatch")), "the nudge didn't restart the clock");
  await p.waitForTimeout(400);
  const r = await p.evaluate(() => ({ now: checkNow(), ended: __sm.ended["ynWatch: its time limit passed"] }));
  ok(!r.now && r.ended === 1 && /check ynWatch ended by the machine: its time limit passed/.test(await p.log()), "the check didn't end at its time limit, or the reason wasn't logged: " + JSON.stringify(r) + " " + (await p.log()).slice(-200));
  await p.evaluate(() => { CHECK_RULES.ynWatch.maxMs = window.__maxMs; checkStart("ctxWatch", { what: "drop", need: { who: "", q: "What would you like to do?" }, seq: G.respSeq || 0, line: "x", guide: "y" }); });
  await p.waitForTimeout(1200); ok(await p.evaluate(() => !!checkNow("ctxWatch")), "a kind with no time limit was ended by the clock");
  await p.evaluate(() => { checkEnd("", "ctxWatch"); });
});

test("Carverhill's 12:25 PM call (Nov 1): a no to the next step is answered by the app's line, so the officer's turn is closed (no re-ask of \"No.\" to Ara); stop_conversation is refused unless the officer asked to end", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__quietMic = true; G.audioEver = true; });
  const araSays = (text) => p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: text }, { type: "response.done", response: { status: "completed" } }]);
  const asks = () => p.evaluate(() => __sent.map(s => JSON.parse(s)).filter(e => e.type === "response.create" && e.response && e.response.instructions).map(e => e.response.instructions));
  const saved = await p.evaluate(() => { const c = S.contacts.find(x => !x.capacity && !x.dnc && !x.ally) || S.contacts[0]; S.screen = "contact"; S.sel.contact = c.id; grokSaved("contact", { contact: c }); G.saveAck = null; return { line: G.savedLine, next: G.lastSaved.nextLine }; }); await p.waitForTimeout(400);
  await araSays(`${saved.line}. ${saved.next}`); await p.waitForTimeout(150);
  // the officer stops talking, then the transcript lands: the app's own line answers it (its reply comes as words only, as on the call)
  await p.evaluate(() => { __ws.onmessage({ data: JSON.stringify({ type: "input_audio_buffer.speech_started" }) }); __ws.onmessage({ data: JSON.stringify({ type: "input_audio_buffer.speech_stopped" }) }); });
  const n0 = (await asks()).length; await said(p, "No."); await p.waitForTimeout(400);
  /* a trailing bit of speech (a breath, the car) ends 0.4 s later with no words of its own: on the call it reopened the officer's turn with "No." as its words */
  await p.evaluate(() => { __ws.onmessage({ data: JSON.stringify({ type: "input_audio_buffer.speech_started" }) }); __ws.onmessage({ data: JSON.stringify({ type: "input_audio_buffer.speech_stopped" }) }); }); await p.waitForTimeout(9000);
  const a = (await asks()).slice(n0), log = await p.log();
  ok(!a.some(g => /The officer just said: "No\."/.test(g)) && !/asked for one with their words/.test(log) && !/soft thinking tone/.test(log), "the app re-asked Ara to answer the no it had already answered: " + JSON.stringify({ a, tail: log.slice(-400) }));
  // Ara calls stop_conversation with no word from the officer about ending: refused, the call stays open
  const r = await ara(p, "stop_conversation", {}); await p.waitForTimeout(1600);
  ok(await p.evaluate(() => G.live) && /didn't ask to end/i.test(JSON.stringify(r)), "stop_conversation ended the call on no word from the officer: " + JSON.stringify(r).slice(0, 300));
  await said(p, "That's all for today, goodbye."); await p.waitForTimeout(200);
  const r2 = await ara(p, "stop_conversation", {}); await p.waitForTimeout(1600);
  ok(!(await p.evaluate(() => G.live)) && r2.ok, "stop_conversation after the officer said goodbye didn't end the call: " + JSON.stringify(r2).slice(0, 300));
});
test("Carverhill's 12:53 PM call (Nov 1): Ara asks whether it was substantive (checked, nudged once); an answer to an earlier question is never taken as the yes or no, and the question is put again before any read-back", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await said(p, "I'm driving"); await p.waitForTimeout(900);
  await said(p, "Log an interaction with Ruth, I emailed her yesterday. Interested, continue cultivation.");
  let r = await ara(p, "show_interaction_draft", { contact_name: "Ruth Abernathy", date: "2026-10-31", meetingType: "Email", outcome: "Interested, continue cultivation" });
  ok(/What happened/.test(r.ask_exactly || ""), "the summary wasn't asked for: " + JSON.stringify(r));
  await said(p, "We had a good meeting."); // the answer to "What happened?"
  r = await ara(p, "show_interaction_draft", { contact_name: "Ruth Abernathy", summary: "We had a good meeting." });
  ok(!r.ask_exactly && /Ask exactly: "Was it a substantive interaction, one that advanced the relationship, yes or no\?"/.test(r.status || "") && await p.evaluate(() => !!checkNow("sayWatch")), "Ara wasn't asked to put the substantive question, with the say-check: " + JSON.stringify(r));
  // the question never reaches the officer (a slow line) and Ara's next draft call comes without the answer: the officer's last words are NOT the answer
  r = await ara(p, "show_interaction_draft", { contact_name: "Ruth Abernathy", summary: "We had a good meeting." });
  ok(await p.evaluate(() => V && !V.fromVoice.has("substantive") && !document.getElementById("f_substantive").checked), "\"We had a good meeting\" was taken as the answer to a question never asked: " + JSON.stringify(await p.evaluate(() => ({ data: V && V.data, fromVoice: V && [...V.fromVoice], recent: G.recent }))));
  ok(r.saved === false && !r.read_back && !r.ask_exactly && /Not read back yet\. Ask exactly: "Was it a substantive interaction/.test(r.status || ""), "the report was read back without the substantive answer, or the question wasn't given to Ara again: " + JSON.stringify(r));
  // Ara replies without asking it: nudged once, then she asks; the officer's no then counts
  await p.says("Got it, the summary is noted."); await p.waitForTimeout(150);
  ok(/Ara's reply didn't ask "Was it a substantive interaction[^"]*" \(.*\): nudged once/.test(await p.log()), "Ara wasn't nudged: " + (await p.log()).slice(-300));
  await p.says("Was it a substantive interaction, one that advanced the relationship, yes or no?"); await p.waitForTimeout(150);
  ok(/Ara asked the question herself after one nudge/.test(await p.log()) && await p.evaluate(() => !checkNow("sayWatch")), "Ara's question after the nudge wasn't counted: " + (await p.log()).slice(-300));
  await said(p, "No, it wasn't."); r = await ara(p, "show_interaction_draft", { contact_name: "Ruth Abernathy" });
  ok(await p.evaluate(() => V && V.data.substantive === false && V.fromVoice.has("substantive")) && /not substantive/.test(r.read_back || ""), "the officer's no after the question wasn't taken, or the read-back didn't follow: " + JSON.stringify(r) + " " + JSON.stringify(await p.evaluate(() => V && V.data)));
  ok(!/One more thing/.test(await p.evaluate(() => __sent.join("|"))) && !(await p.evaluate(() => __sent.some(s => /force_message/.test(s) && /substantive interaction/.test(s)))), "the app said the substantive question itself");
});

test("Scripted lines: read-back and save only (Nov 1, the middle path): the hands-free line and a field question go to Ara with the say-check; the read-back, the amount check and the save line stay scripted", async (p) => {
  await p.evaluate(() => { window.__scripted = "fewer"; });
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(400);
  const sent = () => p.evaluate(() => __sent.join("\n")), forced = async (re) => (await p.evaluate(() => __sent.filter(s => /force_message/.test(s)).join("\n"))).match(re);
  /* the greeting after a typed name is already Ara's own (a notice); the scripted greeting is the mic tap's */
  let q;
  // hands-free on: the line is Ara's to say, and she is told to carry on after it
  await said(p, "I'm driving"); await p.waitForTimeout(900);
  q = await p.evaluate(() => { const c = checkNow("sayWatch"); return c ? c.q : ""; });
  ok(/^Hands-free is on\./.test(q) && !(await forced(/Hands-free/)) && /response\.create[^\n]*word for word, with nothing before or after it: \\"Hands-free is on\./.test(await sent()), "the hands-free line was scripted, or not handed to Ara: " + q + " " + (await sent()).slice(-400));
  await p.says("Hands-free is on. I'll read back all the information on the form and save it when you say yes. What would you like to do?"); await p.waitForTimeout(150);
  ok(await p.evaluate(() => !checkNow("sayWatch")), "Ara's hands-free line wasn't counted: " + (await p.log()).slice(-300));
  // a form's question rides with the reply guidance instead of a scripted line
  await said(p, "Add a contact, Pat Moss, pat@example.org, mobile 555 010 0150.");
  let r = await ara(p, "show_contact_draft", { first: "Pat", last: "Moss", email: "pat@example.org", mobile: "(555) 010-0150" });
  ok(!r.ask_exactly && r.asked && new RegExp('Ask exactly: "' + r.asked.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + '"').test(r.status || "") && await p.evaluate(() => !!checkNow("sayWatch")) && /Handed to Ara to ask herself/.test(await p.log()), "the contact's question was scripted, or not handed to Ara with the check: " + JSON.stringify(r));
  await p.says(r.asked); await p.waitForTimeout(150);
  await said(p, "Rate them C."); r = await ara(p, "show_contact_draft", { first: "Pat", last: "Moss", email: "pat@example.org", mobile: "(555) 010-0150", capacity: "C" });
  ok(!r.ask_exactly && /Save it, or add the optional details first\?/.test(r.asked || "") && await p.evaluate(() => !!checkNow("sayWatch")), "the save-or-details question was scripted, or not handed to Ara: " + JSON.stringify(r));
  await p.says(r.asked); await said(p, "Save it."); r = await ara(p, "save_form", { confirmed: false });
  ok(/Yes to save, or no to change something\?$/.test(r.read_back || "") && await forced(/New contact: Pat Moss/), "the read-back wasn't scripted: " + JSON.stringify(r));
  await p.evaluate(() => { window.__amountCheckAlways = true; }); /* the officer said the amount: since Dec 16 one yes saves; this check is of the amount check itself */ await said(p, "Yes."); await p.waitForTimeout(700);
  ok((await state(p)).contacts.some(c => c.first === "Pat" && c.last === "Moss") && await forced(/Contact saved for Pat/), "the save line wasn't scripted, or the yes didn't save: " + (await p.log()).slice(-300));
  // a gift: the read-back and the amount check are scripted, the save line too
  const who = await p.evaluate(() => { const S = window.__demo.state, o = S.opps.find(o => o.stage !== "Closed"); o.stage = "Ask Made"; const c = S.contacts.find(c => c.id === o.contactId); return c.first + " " + c.last; });
  await said(p, `Record a gift from ${who}, five thousand dollars by check today.`);
  r = await ara(p, "show_gift_draft", { contact_name: who, amount: 5000, date: new Date().toISOString().slice(0, 10), method: "Check" });
  if (!r.read_back) { await said(p, "Save it."); r = await ara(p, "save_form", { confirmed: false }); }
  ok(/Yes to save, or no to change something\?$/.test(r.read_back || "") && await forced(/Record gift for/), "the gift read-back wasn't scripted: " + JSON.stringify(r));
  await p.evaluate(() => { G.hfYesAt = 0; }); /* a yes within 8 s of the last one is a repeat; the clock is reset to keep the check short */
  await said(p, "Yes."); await p.waitForTimeout(400);
  ok(await forced(/Just to be sure, the amount is \$5,000/), "the amount check wasn't scripted: " + (await p.log()).slice(-300));
  await p.waitForTimeout(2600); await p.evaluate(() => { G.forceStartAt = Date.now(); G.hfYesAt = 0; }); await p.waitForTimeout(900); /* the check plays, then the officer's yes saves (as in the 9:36 PM check) */
  await said(p, "Yes."); await p.waitForTimeout(700);
  ok(await forced(/Gift recorded for/), "the gift's save line wasn't scripted: " + (await p.log()).slice(-300));
  ok(!(await forced(/Hands-free|Hi |capacity|rating/)), "a line other than the read-back, the amount check and the save line was scripted: " + (await p.evaluate(() => __sent.filter(s => /force_message/.test(s)).map(s => s.slice(0, 120)).join("\n"))));
});
test("Carverhill's 4:29 PM call (Nov 13): 'good for today' ends the call at once; a hang-up on unclear words gets Ara's end-the-call question (no carries on, yes brings the goodbye); a task marked done carries the contact's next step; 'what can we do next?' hands Ara that step", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__quietMic = true; G.audioEver = true; });
  const araSays = (text) => p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: text }, { type: "response.done", response: { status: "completed" } }]);
  const asks = () => p.evaluate(() => __sent.map(s => JSON.parse(s)).filter(e => e.type === "response.create" && e.response && e.response.instructions).map(e => e.response.instructions));
  const fresh = async () => { if (await p.isVisible("#rsmGo")) await p.tap("#rsmGo"); else await p.tap("[data-act2=mic]"); await p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(400); await p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }); };
  // 1. his two lines from the call: ending words, so the hang-up goes through with no question
  for (const line of ["You know, that, uh, is good for today. Thank you for being so helpful.", "No, we can be done for today. Thank you for your help."]) {
    await said(p, line); await p.waitForTimeout(150);
    const r = await ara(p, "stop_conversation", {}); await p.waitForTimeout(1600);
    ok(!(await p.evaluate(() => G.live)) && r.ok && !/end the call now/.test(JSON.stringify(r)), `"${line}" didn't end the call at once: ` + JSON.stringify(r).slice(0, 200) + (await p.log()).slice(-200));
    await fresh(); }
  // 2. a bare "No." (the Nov 1 case) and a hang-up call: Ara asks whether to end the call, the call stays open; "No." carries on
  await said(p, "No."); await said(p, "No."); await p.waitForTimeout(150); const n0 = (await asks()).length;
  const r = await ara(p, "stop_conversation", {}); await said(p, "No."); await p.waitForTimeout(600); /* the transcript's third copy lands after the hang-up call: not an answer to the question */
  ok(await p.evaluate(() => G.live && G.endAsked && G.endAsked.at > 0) && /didn't ask to end/.test(JSON.stringify(r)) && /don't call this tool again until they say yes/.test(r.next || "") && /Ask exactly: "Do you want to end the call now, yes or no\?"/.test(r.error + " " + (r.status || "")) && /Ara is handed the end-the-call question/.test(await p.log()), "a hang-up on a bare no didn't get the question: " + JSON.stringify(r).slice(0, 300) + (await p.log()).slice(-200));
  await araSays("Do you want to end the call now, yes or no?"); await p.waitForTimeout(200);
  await said(p, "No."); await said(p, "No."); await p.waitForTimeout(300);
  ok(await p.evaluate(() => G.live && !G.endAsked && !G.goodbye && !G.idleEnding) && /answered the end-the-call question with other words: the call carries on/.test(await p.log()), "a no to the end-the-call question didn't keep the call going: " + (await p.log()).slice(-300));
  ok(!(await asks()).slice(n0).some(g => /answering your question "Do you want to end the call now/.test(g)), "the no was handed to Ara as a yes-or-no answer as well (the app answers that question itself): " + JSON.stringify((await asks()).slice(n0)).slice(0, 300));
  // 3. the question again, "Yes.": Ara's goodbye, then the hang-up; a second stop_conversation meanwhile does nothing more
  await said(p, "Hmm."); await p.waitForTimeout(150); await ara(p, "stop_conversation", {}); await p.waitForTimeout(400);
  ok(await p.evaluate(() => G.live && G.endAsked && G.endAsked.at > 0), "the question wasn't asked a second time");
  await araSays("Do you want to end the call now, yes or no?"); await p.waitForTimeout(200);
  await p.evaluate(() => { window.__noAutoForce = true; }); await said(p, "Yes."); await p.waitForTimeout(400);
  ok(await p.evaluate(() => G.live && G.goodbye && G.idleEnding && G.forced && /^Goodbye for now/.test(G.forced.text)) && /Hanging up \(the officer said yes to ending the call \("Yes\."\)\): Ara says goodbye first/.test(await p.log()), "a yes didn't bring the goodbye: " + JSON.stringify(await p.evaluate(() => [G.live, G.goodbye, G.forced && G.forced.text])) + (await p.log()).slice(-300));
  const r3 = await ara(p, "stop_conversation", {}, 200); ok(r3.ok && r3.already_ending, "a hang-up call while the goodbye is on its way wasn't waved through quietly: " + JSON.stringify(r3).slice(0, 200));
  await p.fire([{ type: "response.created" }, { type: "response.output_audio.delta", delta: btoa("\0\0\0\0") }, { type: "response.done", response: { status: "completed" } }]);
  await p.waitForFunction(() => !G.live, null, { timeout: 5000 }).catch(() => {});
  ok(!(await p.evaluate(() => G.live || G.endAsked)) && /Conversation ended/.test(await p.log()), "the call didn't end after Ara's goodbye, or the question is still armed: " + (await p.log()).slice(-200));
  await p.evaluate(() => { window.__noAutoForce = false; });
  // 4. Ruth's task marked done: the reply hands Ara Ruth's next step; her yes opens that step's tool
  await fresh(); await p.evaluate(() => { window.__noAutoForce = true; });
  const expect = await p.evaluate(() => nextStepLine(S.contacts.find(c => /Ruth/.test(c.first))));
  ok(/^The next step in the process to move Ruth to [A-Za-z ]+ is to .*Do you want to do that now, yes or no\?$/.test(expect), "Ruth has no next step in the seed data: " + expect);
  await said(p, "I have done that update. Can you mark that task as completed?"); await p.waitForTimeout(150);
  await ara(p, "set_task_status", { task: "Pennsylvania update", status: "done", confirmed: false, contact_name: "Ruth Abernathy" });
  await said(p, "Yes."); await p.waitForTimeout(150);
  const yes = await ara(p, "set_task_status", { task: "Pennsylvania update", status: "done", confirmed: true, contact_name: "Ruth Abernathy" });
  ok(yes.saved && (yes.say || "").includes(`then ask exactly: "${expect}"`) && /Ara is handed Ruth's next step after the task/.test(await p.log()), "the task-done reply didn't carry Ruth's next step: " + JSON.stringify(yes).slice(0, 400));
  ok(!(yes.ask_exactly) && !(await p.evaluate(() => G.forced && /next step/.test(G.forced.text))), "the next step after the task was scripted by the app, not asked by Ara");
  await araSays(`Done, that task is closed out. ${expect}`); await p.waitForTimeout(200);
  await said(p, "Yes."); await p.waitForTimeout(300);
  const w = await p.evaluate(() => { const w = checkNow("ynWatch"); return w ? { what: w.what, ans: w.ans, step: w.step, guide: w.guide } : null; });
  ok(w && w.what === "step" && w.ans === "yes" && /move Ruth/.test(w.step) && /That is a yes to this step/.test(w.guide), "the yes to Ruth's next step isn't watched as the step to open (as after a form save): " + JSON.stringify(w));
  await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy" }); await p.waitForTimeout(200);
  ok(!(await p.evaluate(() => checkNow("ynWatch"))) && await p.evaluate(() => V && V.action === "plan"), "opening the planned ask after the yes didn't settle the watch: " + JSON.stringify(await p.evaluate(() => [!!checkNow("ynWatch"), V && V.action])));
  await p.evaluate(() => { cancelForm(); }); await p.waitForTimeout(200);
  // 5. "What can we do next?" with no form open: the app hands Ara Ruth's next step instead of leaving it to her
  const n2 = (await asks()).length; await said(p, "What can we do next?"); await p.waitForTimeout(400);
  ok(/The officer asked what's next: Ara is handed Ruth's next step/.test(await p.log()) && (await asks()).slice(n2).some(g => g.includes(`Ask exactly: "${expect}"`)), "'what can we do next?' wasn't answered with Ruth's next step: " + JSON.stringify((await asks()).slice(n2)).slice(0, 400) + (await p.log()).slice(-200));
  await p.evaluate(() => { window.__noAutoForce = false; });
});

test("Tiffany and Grant (Nov 29-30): no save on a talked-over read-back, the undo offer, ask before leaving an unsaved form, the optional details named, payments as a count, the list on a yes, the held ask", async (p) => {
  await signIn(p); await p.waitForFunction(() => G.live, null, { timeout: 8000 }); await p.evaluate(() => { window.__quietMic = true; G.audioEver = true; });
  // 1. the officer talks over the read-back: their words aren't a yes, save_form is refused, and nothing is saved
  await said(p, "Add a task for Ruth to send her the board deck by December 4.");
  let r = await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the board deck", due: "2026-12-04" });
  ok(/Yes to save, or no to change something\?$/.test(r.read_back || ""), "no read-back: " + JSON.stringify(r).slice(0, 300));
  await p.evaluate(() => { G.bot = ""; G.lastBot = (G.forced && G.forced.text) || G.lastBot; if (G.ctx) G.playHead = G.ctx.currentTime + 4; });
  await p.fire([{ type: "input_audio_buffer.speech_started" }]); await p.waitForTimeout(150);
  ok(/The officer talked over the read-back/.test(await p.log()), "the talk-over wasn't noticed: " + (await p.log()).slice(-300));
  await said(p, "Actually, Ara."); await p.waitForTimeout(300);
  /* Dec 16 (plan v1.1 item 4): their words bring back the part they talked over and the save question; nothing saves before their answer to it */
  ok(/You missed: .*Yes to save, or no to change something\?/.test(await p.log()) && !(await state(p)).tasks.some(t => t.text === "Send Ruth the board deck"), "the talked-over read-back wasn't asked again, or it saved: " + (await p.log()).slice(-300));
  ok(await p.evaluate(() => !appYes("Actually, Ara") && !appYes("Actually, wait")), "\"Actually, Ara\" still counts as a yes");
  await p.evaluate(() => { G.playHead = 0; cancelForm(); G.saveCheck = null; }); await p.waitForTimeout(200);
  // 2. "go back" just after a hands-free save: Ara offers the undo, and a yes undoes it
  const undo = await p.evaluate(() => { G.lastSave = { hf: true, at: Date.now() }; return undoOffer("Actually, Ara, I want to go back."); });
  ok(undo && /Ara offers the undo/.test(await p.log()), "no undo offer after a change of mind: " + (await p.log()).slice(-200));
  await p.evaluate(() => { G.lastSave = null; });
  // 3. another form while the interaction report has the officer's answers: Ara asks whether to finish it first; no drops it
  await said(p, "Log a phone call with Ruth. We talked about her family.");
  await ara(p, "show_interaction_draft", { contact_name: "Ruth Abernathy", meetingType: "Phone call", summary: "We talked about her family." });
  await said(p, "Move Ruth to the next stage.");
  r = await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Call Ruth" });
  ok(r.ok === false && /isn't saved yet\. Do you want to finish it first, yes or no\?/.test(r.error || "") && await p.evaluate(() => V && V.action === "interaction"), "the unsaved report was left without a question: " + JSON.stringify(r).slice(0, 300));
  await said(p, "No."); r = await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Call Ruth" });
  ok(await p.evaluate(() => V && V.action === "task") && /it is dropped, nothing saved/.test(await p.log()), "a no didn't drop the report and open the task: " + JSON.stringify(r).slice(0, 300));
  await p.evaluate(() => cancelForm()); await p.waitForTimeout(200);
  // 4. "What are the optional details?": Ara names them first, then asks whether to go through them
  await said(p, "Add a new contact, Pat Whitfield, pat@example.org. Rate her C.");
  await ara(p, "show_contact_draft", { first: "Pat", last: "Whitfield", email: "pat@example.org", capacity: "C" });
  await said(p, "What are the optional details?");
  r = await ara(p, "optional_fields", { step: "start" });
  ok(r.listed && /The optional details are .*how you met.*the Ally or Do Not Contact flags\. Do you want to go through them, yes or no\?/.test(r.status || ""), "the optional details weren't named first: " + JSON.stringify(r).slice(0, 400));
  await p.evaluate(() => cancelForm()); await p.waitForTimeout(200);
  // 5. a one-payment pledge reads "one payment of $50,000", never "$1"
  const rb = await p.evaluate(() => { const d = { installments: 1, frequency: "One payment", firstAmount: 50000, firstDue: "2026-12-02" }; return [planSpoken(d), fieldShown(ACTIONS.pledge.fields.find(f => f.k === "installments"), 1)]; });
  ok(/^one payment of \$50,000, due /.test(rb[0]) && rb[1] === "1", "the payment plan still reads as money: " + JSON.stringify(rb));
  // 5b. a next step the check can't place is confirmed with the officer only when its verb is theirs ("ask her for"), never an invented one
  const vs = await p.evaluate(() => { const r0 = G.recent; G.recent = ["Ara: When is it due?", "Officer: I want to ask her for 50,000 at the end of next week."]; const out = [verbSaid("Ask Pat for $50,000"), verbSaid("Follow up on her interest")]; G.recent = r0; return out; });
  ok(vs[0] === true && vs[1] === false, "the next-step confirm takes the wrong steps: " + JSON.stringify(vs));
  // 6. after Closed Won, the next task is read only on a yes
  const won = await p.evaluate(() => { const c = S.contacts[0]; return nextStepLine(c, true); });
  ok(/That completes the process for \w+\. (Would you like to hear what's next on your list, yes or no\?|What would you like to do next\?)$/.test(won), "the Closed Won line goes straight to the list: " + won);
  // 7. an ask said in Qualification is kept: after the move to Cultivation the next step offers it back, already filled
  const who = await p.evaluate(() => { const o = S.opps.find(x => x.stage === "Cultivation"); if (!o) return null; o.stage = "Qualification"; save(); const c = S.contacts.find(c => c.id === o.contactId); return nameOf(c); });
  ok(who, "no opportunity in Cultivation in the seed data");
  await said(p, `Plan an ask for ${who} of 50,000 dollars in the national C3 by December 15.`);
  r = await ara(p, "show_ask_plan_draft", { contact_name: who, amount: 50000, fund: "National C3", plannedDate: "December 15" });
  ok(r.ok === false && /still in Qualification/.test(r.error || "") && await p.evaluate(() => G.held && G.held.data.amount == 50000), "the ask wasn't held: " + JSON.stringify(r).slice(0, 300));
  const line = await p.evaluate((who) => { const o = S.opps.find(x => x.stage === "Qualification"); o.stage = "Cultivation"; save(); return nextStepLine(S.contacts.find(c => nameOf(c) === who)); }, who);
  ok(/^The next step is to go back to the \$50,000 ask you started for \w+ and plan it with what you already told me\. Do you want to do that now, yes or no\?$/.test(line), "the next step doesn't offer the held ask: " + line);
  await p.says(line); await p.waitForTimeout(200); await said(p, "Yes."); await p.waitForTimeout(200);
  await ara(p, "show_ask_plan_draft", { contact_name: who });
  const d = await p.evaluate(() => V && V.action === "plan" ? Object.assign(readDraft(), { n: toNum(readDraft().amount) }) : null);
  ok(d && d.n === 50000 && d.plannedDate && /C3/.test(d.fund || "") && await p.evaluate(() => !G.held), "the held ask wasn't filled in again: " + JSON.stringify(d));
  await p.evaluate(() => cancelForm());
});

test("Tiffany and Grant (Nov 29-30): \"Welcome back\" after the app was hidden, never \"the line dropped\"; two failed starts say the voice service is out", async (p) => {
  await signIn(p, "Grant"); await p.waitForFunction(() => G.live, null, { timeout: 8000 });
  const back = await p.evaluate(() => [backLine(true), backLine(false), reconnectLine(true, ""), reconnectLine(false, "")]);
  ok(back[0] === "Welcome back, Grant." && back[1] === "Sorry, I lost you for a moment." && /never say the line dropped/.test(back[2]) && /Say "Welcome back, Grant\."/.test(back[2]) && !/Sorry, I lost you/.test(back[2]) && /don't say "welcome back"/.test(back[3]), "the lines after a lock: " + JSON.stringify(back).slice(0, 400));
  const n = await p.evaluate(() => __sent.length);
  await p.evaluate(() => contextAsk("reconnect", { kind: "last line", line: "How can I help, Grant?", q: "How can I help, Grant?", who: "Grant" }, true)); await p.waitForTimeout(200);
  const g = await p.evaluate((n) => __sent.slice(n).map(s => JSON.parse(s)).filter(e => e.type === "response.create" && e.response && e.response.instructions).map(e => e.response.instructions).join(" "), n);
  ok(/Say exactly "Welcome back, Grant\." \(never that the line dropped\)/.test(g) && !/Say sorry/.test(g), "Ara's guidance after a lock: " + g.slice(0, 300));
  await p.evaluate(() => checkEnd("", "ctxWatch"));
  const t = await p.evaluate(() => { startFailed(); const a = document.getElementById("toastHost").textContent; startFailed(); return [a, document.getElementById("toastHost").textContent]; });
  ok(/Try again in a moment/.test(t[0]) && /The voice service isn't available right now\. Please try again later\./.test(t[1]), "the failed-start toasts: " + JSON.stringify(t));
});

test("Grant (Nov 30): the voice line opens while the name is typed", async (p) => {
  await p.tap("text=I'd rather type my name"); await p.waitForTimeout(400); await p.fill("#wlName", "Gr"); await p.waitForTimeout(1000); /* once the typing pauses */
  ok(await p.evaluate(() => !!G.warm), "no line was warmed while the name was typed");
});

test("Optional details named first on every form that offers them (Nov 30, after Tiffany's call): opportunity; a planned ask and a pledge start with theirs filled in, so the details are already in", async (p) => {
  await signIn(p); await p.waitForFunction(() => G.live, null, { timeout: 8000 });
  const listed = async (what, re) => { await said(p, "What are the optional details?"); const r = await ara(p, "optional_fields", { step: "start" });
    ok(r.listed && re.test(r.status || ""), `${what}: the optional details weren't named first: ` + JSON.stringify(r).slice(0, 400)); await p.evaluate(() => cancelForm()); await p.waitForTimeout(200); };
  // a new opportunity: a contact with a rating and no open opportunity
  await p.evaluate(() => { G.hands = false; paintCall(); }); /* the new contact is saved by a tap */
  await ara(p, "show_contact_draft", { first: "Pat", last: "Moss", email: "pat@example.org", mobile: "(555) 010-0150" });
  await said(p, "Rate them C."); await ara(p, "show_contact_draft", { first: "Pat", last: "Moss", email: "pat@example.org", mobile: "(555) 010-0150", capacity: "C" });
  for (let i = 0; i < 3 && !(await p.isVisible("[data-act=save]")); i++) await p.waitForTimeout(200);
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  await said(p, "Create an opportunity for Pat."); const ro = await ara(p, "show_opportunity_draft", { contact_name: "Pat Moss" });
  ok(await p.evaluate(() => V && V.action === "opportunity"), "the opportunity form didn't open: " + JSON.stringify(ro).slice(0, 300));
  await listed("opportunity", /The optional details are the entity they're most likely to give to, the potential amount and notes\. Do you want to go through them, yes or no\?/);
  // a planned ask: an opportunity in Cultivation
  const pl = await p.evaluate(() => { const o = S.opps.find(x => x.stage === "Cultivation"); return o ? nameOf(S.contacts.find(c => c.id === o.contactId)) : null; });
  ok(pl, "no opportunity in Cultivation in the seed data");
  await said(p, `Plan an ask for ${pl}.`); await ara(p, "show_ask_plan_draft", { contact_name: pl });
  /* its one optional detail, the ask type, starts filled in (Outright): nothing is left to list, so the details are already in */
  await said(p, "What are the optional details?"); const rp = await ara(p, "optional_fields", { step: "start" });
  ok(!rp.listed && rp.done && /details are in/.test(rp.status || ""), "planned ask: " + JSON.stringify(rp).slice(0, 300)); await p.evaluate(() => cancelForm()); await p.waitForTimeout(200);
  // a pledge: an opportunity whose ask was made
  const pg = await p.evaluate(() => { const o = S.opps.find(x => x.stage === "Ask Made") || S.opps.find(x => x.stage === "Cultivation" || x.stage === "Ask Planning"); if (o.stage !== "Ask Made") { o.stage = "Ask Made"; save(); } return nameOf(S.contacts.find(c => c.id === o.contactId)); });
  await said(p, `Record a pledge for ${pg}.`); await ara(p, "show_pledge_draft", { contact_name: pg });
  /* its payment plan starts filled in (one payment of the whole amount): nothing is left to list either */
  await said(p, "What are the optional details?"); const rg = await ara(p, "optional_fields", { step: "start" });
  ok(!rg.listed && rg.done && /details are in/.test(rg.status || ""), "pledge: " + JSON.stringify(rg).slice(0, 300)); await p.evaluate(() => cancelForm());
});

/* Ara's reply that carries a tool call, with a few words while the call goes out (the voice service's own pattern) */
const araAck = (p, name, args, ack) => p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: ack }, { type: "response.function_call_arguments.done", call_id: "t" + Math.random(), name, arguments: JSON.stringify(args) }, { type: "response.done", response: { status: "completed" } }]);

test("Grant, Dec 3: the substantive question is judged on Ara's reply after the tool's answer, not on her few words with the call: no nudge, no 'taking a moment', asked once", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await said(p, "Log a video call with Ruth, today.");
  await ara(p, "show_interaction_draft", { contact_name: "Ruth Abernathy", date: "2026-12-03", meetingType: "Video call" });
  await p.fire([{ type: "input_audio_buffer.speech_started" }]); await said(p, "I shared the Red Wall plan and she was very excited.");
  await araAck(p, "show_interaction_draft", { contact_name: "Ruth Abernathy", summary: "Shared the Red Wall plan; she was very excited." }, "Capturing her excitement."); await p.waitForTimeout(350);
  ok(await p.evaluate(() => !!checkNow("sayWatch")), "the substantive question wasn't handed to Ara with the check");
  ok(!/nudged once/.test(await p.log()), "Ara's few words with the tool call were judged as missing the question: " + (await p.log()).slice(-400));
  await p.says("Was it a substantive interaction, one that advanced the relationship, yes or no?"); await p.waitForTimeout(150);
  ok(/Ara asked the question herself: "Was it a substantive/.test(await p.log()) && await p.evaluate(() => !checkNow("sayWatch") && !G.asked), "Ara's question wasn't counted, or a reply request is still waiting: " + (await p.log()).slice(-400));
  // a nudge already sent, then Ara's own earlier reply asks it: the app stops waiting on the nudge's reply (no "Ara's taking a moment", no second ask)
  await p.evaluate(() => { sayWatch("Is that right?", "Ask exactly: \"Is that right?\""); });
  await p.says("Noted."); await p.waitForTimeout(150);
  ok(/Ara's reply didn't ask "Is that right\?" \("Noted\."\): nudged once/.test(await p.log()), "a plain reply without the question wasn't nudged: " + (await p.log()).slice(-300));
  await p.evaluate(() => { G.asked = true; }); /* the nudge's reply request, not answered yet */
  await p.says("Is that right?"); await p.waitForTimeout(150);
  ok(await p.evaluate(() => !G.asked && !G.askWatch), "the app kept waiting on the nudge's reply after Ara asked the question");
  // and if the nudge's reply starts after she asked (with sound), it is cut as a doubled answer
  await p.evaluate(() => { G.spokeSince = Date.now() + 5; }); await p.waitForTimeout(20);
  await p.fire([{ type: "response.created" }]); await p.waitForTimeout(100);
  ok(/Grok started a second answer to the same ask; cut it off/.test(await p.log()), "the nudge's late reply wasn't cut: " + (await p.log()).slice(-300));
});

test("Grant, Dec 3, every form: a tool call's few words never count as a missed question (middle path, all questions with Ara)", async (p) => {
  await p.evaluate(() => { window.__scripted = "fewer"; });
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  const forms = [["show_contact_draft", { first: "Jeremy", last: "Smith" }, "Add a contact, Jeremy Smith."],
    ["show_task_draft", { contact_name: "Ruth Abernathy" }, "Add a task for Ruth."],
    ["show_interaction_draft", { contact_name: "Ruth Abernathy", date: "2026-12-03" }, "Log a meeting with Ruth today."],
    ["show_opportunity_draft", { contact_name: "Jeremy Smith" }, "Create an opportunity for Jeremy Smith."],
    ["show_ask_plan_draft", { contact_name: "Ruth Abernathy" }, "Add a planned ask for Ruth."],
    ["show_pledge_draft", { contact_name: "Ruth Abernathy" }, "Record a pledge from Ruth."],
    ["show_gift_draft", { contact_name: "Ruth Abernathy" }, "Record a gift from Ruth."]];
  let armed = 0;
  for (const [name, args, words] of forms) {
    await p.evaluate(() => { V = null; renderOverlay(); G.lastSaved = null; checkEnd("", "sayWatch"); });
    await said(p, words);
    const n0 = (await p.log()).length;
    await araAck(p, name, args, "On it."); await p.waitForTimeout(350);
    const w = await p.evaluate(() => { const c = checkNow("sayWatch"); return c ? c.q : ""; });
    ok(!/nudged once/.test((await p.log()).slice(n0)), `${name}: the tool call's few words were nudged: ` + (await p.log()).slice(n0, n0 + 400));
    if (w) { armed++; await p.says(w); await p.waitForTimeout(150); ok(/Ara asked the question herself/.test((await p.log()).slice(n0)) && !/nudged once/.test((await p.log()).slice(n0)), `${name}: Ara's question "${w}" wasn't counted`); }
  }
  ok(armed >= 3, "too few forms handed a question to Ara to show the rule: " + armed);
});

test("Grant, Dec 3: dates go to the voice with the month in full ('Dec' was read as 'deck'); the screen keeps the short form", async (p) => { /* a date months ahead, so "tomorrow" or a weekday never replaces it (P0, plan v1.2: failed from Dec 16) */
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await said(p, "I'm driving"); await p.waitForTimeout(900);
  await said(p, "Add a task for Ruth: send her the agenda, due March 17.");
  let r = await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the agenda", due: "2027-03-17" });
  ok(/March 17, 2027\. Yes to save/.test(r.read_back || ""), "the read-back didn't reach the voice with the month in full: " + JSON.stringify(r));
  const sent = await p.evaluate(() => __sent.filter(s => !/input_audio_buffer/.test(s)).join("\n"));
  ok(/March 17/.test(sent), "the date didn't reach the voice in full");
  ok(!/\b(Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\.? \d/.test(sent), "a short month went to the voice: " + (sent.match(/.{40}\b(Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\.? \d.{20}/) || [""])[0]);
  ok(await p.evaluate(() => /^Mar 17\b/.test(fmtDate("2027-03-17")) && document.getElementById("f_due").value === "2027-03-17"), "the screen no longer shows the short date"); /* the screen's formatter, not page text: a read-back near the date says the weekday (failed from Dec 13) */
  ok(await p.evaluate(() => sameWords("Due December 17") === sameWords("Due Dec 17") && sameWords("Mary") === "mary"), "Ara saying the month in full no longer matches the app's line");
});

test("Grant, Dec 3: the service's copy of the officer's last words, landing after Ara's next question, is no answer to it (no form opens, no yes, Ara told)", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { G.lastSaved = { at: Date.now() }; recent(botName(), "Just to be sure, the amount is $5,000. Is that right?"); __sm.facts.speechAt = Date.now() - 50; });
  await said(p, "That is right.");
  const n0 = await p.evaluate(() => G.heardN);
  await p.says("Planned ask saved for Ruth. The next step in the process to move Ruth to Ask Made is to record the ask. Do you want to do that now, yes or no?");
  await said(p, "That is right."); await p.waitForTimeout(150); /* the copy: no new speech since the first */
  ok(/sent the officer's last words again \("That is right\."\) after Ara spoke/.test(await p.log()), "the copy wasn't recognised: " + (await p.log()).slice(-300));
  ok(await p.evaluate((n0) => G.heardN === n0 && !/That is right/.test(G.recent.at(-1)), n0), "the copy counted as the officer speaking again");
  ok(await p.evaluate(() => __sent.some(s => /repeating the officer's earlier words, which you already had/.test(s))), "Ara wasn't told it was a copy");
  let r = await ara(p, "show_ask_result_draft", { contact_name: "Ruth Abernathy", amount: 5000 });
  ok(r.ok === false && /hasn't asked for/.test(r.error || "") && !(await p.evaluate(() => V && V.action === "ask")), "the copy opened the ask form (Grant's case): " + JSON.stringify(r));
  // their real answer, with speech heard, opens it
  await p.evaluate(() => { __sm.facts.speechAt = Date.now() + 1; }); await said(p, "Yes.");
  r = await ara(p, "show_ask_result_draft", { contact_name: "Ruth Abernathy", amount: 5000 });
  ok(await p.evaluate(() => V && V.action === "ask"), "the officer's real yes didn't open the form: " + JSON.stringify(r));
  // a real second "yes" (new speech heard) to a new question is an answer, not a copy
  await p.evaluate(() => { V = null; renderOverlay(); __sm.facts.speechAt = Date.now() + 1; }); await said(p, "Yes.");
  await p.says("Shall I add a task too, yes or no?"); await p.evaluate(() => { __sm.facts.speechAt = Date.now() + 1; }); await said(p, "Yes.");
  ok(!/sent the officer's last words again \("Yes\."\)/.test(await p.log()), "a real repeated yes after new speech was dropped as a copy");
  // a copy that grew new words is new words; a long request of their own still opens its form when the service repeats it
  await p.evaluate(() => { __sm.facts.speechAt = Date.now() - 50; }); await said(p, "That is right.");
  await p.says("Do you want to record the ask now, yes or no?"); await said(p, "That is right, yes record it.");
  ok(!/sent the officer's last words again \("That is right, yes/.test(await p.log()) && await p.evaluate(() => /yes record it/.test(G.recent.at(-1))), "new words after a repeat were dropped as a copy");
  await p.evaluate(() => { V = null; renderOverlay(); G.lastSaved = { at: Date.now() }; __sm.facts.speechAt = Date.now() - 50; }); await said(p, "Let's do the same thing for Ken Ito please.");
  await p.says("Sure, one moment."); await said(p, "Let's do the same thing for Ken Ito please.");
  ok(/sent the officer's last words again \("Let's do the same/.test(await p.log()) && await p.evaluate(() => formAskedFor("ask")), "a request of their own was refused because the service repeated it");
});

test("Grant, Dec 3, inside a form: a copy of 'Yes.' to the substantive question is not taken as a yes to the next-step question", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await said(p, "Log a video call with Ruth today, we went over the Red Wall plan.");
  await ara(p, "show_interaction_draft", { contact_name: "Ruth Abernathy", date: "2026-12-03", meetingType: "Video call", summary: "Went over the Red Wall plan." });
  await p.says("Was it a substantive interaction, one that advanced the relationship, yes or no?");
  await p.evaluate(() => { __sm.facts.speechAt = Date.now() - 50; }); await said(p, "Yes.");
  await ara(p, "show_interaction_draft", { contact_name: "Ruth Abernathy", substantive: true });
  await p.says("A substantive interaction needs a next step and due date, and it becomes a Task for you. Do you want to set it now, yes or no?");
  const n0 = await p.evaluate(() => G.heardN);
  await said(p, "Yes."); await p.waitForTimeout(150); /* the copy */
  ok(/sent the officer's last words again \("Yes\."\)/.test(await p.log()) && await p.evaluate((n0) => G.heardN === n0 && !/Yes/.test(G.recent.at(-1)), n0), "the copy was taken as an answer to the next-step question: " + (await p.log()).slice(-300));
});

test("Grant, Dec 3: speech the phone heard that brought back no words is logged (his answers left no trace)", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.fire([{ type: "input_audio_buffer.speech_started" }]); await p.waitForTimeout(1200); await p.fire([{ type: "input_audio_buffer.speech_stopped" }]);
  await p.waitForTimeout(5400);
  ok(/The officer spoke for 1 s but no words came back from the voice service/.test(await p.log()), "speech with no words wasn't logged: " + (await p.log()).slice(-300));
  await p.fire([{ type: "input_audio_buffer.speech_started" }, { type: "input_audio_buffer.speech_stopped" }]); await said(p, "Yes."); await p.waitForTimeout(5400);
  ok(((await p.log()).match(/no words came back/g) || []).length === 1, "speech that brought words was logged as wordless");
  await p.fire([{ type: "input_audio_buffer.speech_started" }, { type: "input_audio_buffer.speech_stopped" }]); await said(p, "[noise]"); await p.waitForTimeout(5400);
  ok(((await p.log()).match(/no words came back/g) || []).length === 1, "a noise transcript was logged as no words");
});
};
