// Checks: Ara (voice), simulated: contacts, ratings, details, spelling, voice commands and her instructions. tests/bot.js loads this file and passes in its helpers.
module.exports = ({ test, ok, fresh, signIn, state, tab, ara, said, titleOf, PAGE, fs, path }) => {
const OUTCOME = "What was the outcome: interested, continue cultivation; ask made; ask accepted; not now, revisit; not interested; or referred elsewhere?"; /* Ara asks it after the substantive question (Dec 12) */
const giveOutcome = async (p, name, words = "Interested, continue cultivation") => { await p.says(OUTCOME); await said(p, words + "."); return ara(p, "show_interaction_draft", { contact_name: name, outcome: words }); };
const FOLLOW_OWN = "What should the task be: an in-person meeting, a phone call, a video call, an email, or something else? And when is it due?"; /* the app's own question, the kinds of next step listed (Dec 12) */

test("Ara: a new contact is asked for the email (required since Dec 12), then the capacity rating, then the mobile and the other optional details", async (p) => {
  await signIn(p);
  await p.waitForFunction(() => G.live, null, { timeout: 8000 }); await p.evaluate(() => { G.hands = false; paintCall(); }); // this check starts in tap mode; hands-free is on by default since Oct 25
  let r = await ara(p, "show_contact_draft", { first: "Maya", last: "Lin" });
  ok(r.still_needed && r.still_needed.includes("Email") && r.ask_exactly === "What's Maya's email address?", "the app didn't ask for the email itself: " + JSON.stringify(r));
  // after a reconnect the form's position is that question, not "that's everything the form needs" (6:58 PM call, Oct 29)
  ok(await p.evaluate(() => formPosition().ask === "What's Maya's email address?"), "the form position without an email isn't the email question: " + JSON.stringify(await p.evaluate(() => formPosition())));
  // the rating an opportunity will need is asked right away, by the app's own line (Carverhill, Oct 25); the mobile is no longer asked for as the other detail
  r = await ara(p, "show_contact_draft", { first: "Maya", last: "Lin", email: "maya@example.org" });
  ok(r.field === "capacity" && /Maya's capacity rating, which an opportunity needs/.test(r.ask_exactly || ""), "the rating wasn't asked for after the email: " + JSON.stringify(r));
  ok((await p.textContent("#f_capacity option:checked")).trim() === "No rating set", "the rating does not default to No rating set");
  await said(p, "C.");
  r = await ara(p, "show_contact_draft", { first: "Maya", last: "Lin", email: "maya@example.org", capacity: "C" });
  ok(r.choice === "saveOrOpt" && /That's everything the new contact form needs for Maya\. Save it, or add the optional details first\?$/.test(r.ask_exactly || ""), "the optional details didn't start after the rating, led by the app: " + JSON.stringify(r));
  await said(p, "The details."); r = await ara(p, "optional_fields", { step: "start" });
  ok(r.field === "mobile", "the mobile is not the first optional detail: " + JSON.stringify(r));
  await ara(p, "optional_fields", { step: "stop" });
  r = await ara(p, "show_contact_draft", { first: "Maya", last: "Lin", email: "maya@example.org", capacity: "C", howMet: "Town hall" });
  ok(!r.ask_exactly, "a question repeated: " + JSON.stringify(r));
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  ok((await state(p)).contacts.find(c => c.first === "Maya").capacity === "C", "the rating was not saved with the contact");
});
test("Ara: no email, so Ara says a contact can't be saved without one (Dec 12); a phone number said but not sent is waited for", async (p) => {
  await signIn(p);
  await p.waitForFunction(() => G.live, null, { timeout: 8000 }); await p.evaluate(() => { G.hands = false; paintCall(); });
  await said(p, "New contact, Priya Natarajan. She has no email.");
  let r = await ara(p, "show_contact_draft", { first: "Priya", last: "Natarajan" });
  ok(r.still_needed && r.still_needed.some(x => /^Email \(the officer said there is no email: .*can't be saved without an email address/.test(x)) && !r.ask_exactly, "after \"no email\" Ara wasn't told the contact needs one: " + JSON.stringify(r));
  // the officer reads a number out, but Grok's call doesn't carry it (Oct 27 spoken run): the app asks for the same call again with the number, not the officer to repeat it
  await said(p, "The mobile is two zero eight, five five five, zero one four seven.");
  r = await ara(p, "show_contact_draft", { first: "Priya", last: "Natarajan" });
  ok(/said a phone number \(the digits 2085550147\)/.test(r.status || ""), "the number the officer said wasn't waited for: " + JSON.stringify(r));
  r = await ara(p, "show_contact_draft", { first: "Priya", last: "Natarajan", mobile: "208-555-0147" });
  ok(r.still_needed && r.still_needed.some(x => /^Email/.test(x)), "the email stopped being needed once a mobile came in: " + JSON.stringify(r));
});
test("Jacqueline's call: a dropped rating is said to be not caught before it's asked for (never \"noted\"), and \"what fields are left?\" gets the list", async (p) => {
  await signIn(p);
  await p.waitForFunction(() => G.live, null, { timeout: 8000 }); await p.evaluate(() => { G.hands = false; paintCall(); });
  await said(p, "New contact, Dana Fox, email dana at example dot org, mobile five five five, zero one zero, zero one nine nine.");
  let r = await ara(p, "show_contact_draft", { first: "Dana", last: "Fox", email: "dana@example.org", mobile: "555-010-0199", capacity: "B" });
  ok(r.field === "capacity" && /^I didn't catch the capacity rating from you, so it's not on the form\. Next, Dana's capacity rating, which an opportunity needs\./.test(r.ask_exactly || ""), "the dropped rating wasn't owned up to before the rating question: " + JSON.stringify(r));
  let n = await p.evaluate(() => __sent.length);
  await said(p, "What fields are left?"); await p.waitForTimeout(400);
  let forced = await p.evaluate((n) => __sent.slice(n).map(s => JSON.parse(s)).filter(e => e.item && e.item.type === "force_message").map(e => e.item.content[0].text), n);
  ok(forced.length === 1 && /^Everything required is in on the new contact form\. You could still add how we met and capacity rating\. Next, Dana's capacity rating/.test(forced[0]) && /which an opportunity needs\. (A is \$250,000 and up|A to E: which fits Dana)/.test(forced[0]), "\"what fields are left?\" with everything required in didn't list the optional ones and the pending question: " + JSON.stringify(forced));
  // a form with required fields still empty: the list, then Ara asks for the first one
  await p.evaluate(() => { V = null; renderOverlay(); });
  await said(p, "Plan an ask for Ruth Abernathy.");
  r = await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy" });
  ok(r.still_needed && r.still_needed.length === 2, "the planned ask didn't need its fields: " + JSON.stringify(r));
  n = await p.evaluate(() => __sent.length);
  await said(p, "Um, what's still needed?"); await p.waitForTimeout(400);
  forced = await p.evaluate((n) => __sent.slice(n).map(s => JSON.parse(s)).filter(e => e.item && e.item.type === "force_message").map(e => e.item.content[0].text), n);
  ok(forced.length === 1 && /^Still needed on the add planned ask form: planned ask date and amount\. Optional, if you want them: participants in the ask\.$/.test(forced[0]), "the list of fields left is wrong: " + JSON.stringify(forced));
  // a dropped amount the form needs: the app says it didn't catch it, then Ara asks (the tool result carries what was said)
  await said(p, "On December first.");
  r = await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy", plannedDate: "2026-12-01", amount: 25000 });
  ok(/^I didn't catch the amount from you, so it's not on the form\. How much is the amount\?$/.test(r.ask_exactly || "") && r.still_needed && r.still_needed.includes("Amount") && /Still needed: Amount/.test(r.next || "") && /never say "noted"/.test(r.next || ""), "a dropped required amount wasn't owned up to before the ask: " + JSON.stringify(r));
});
test("A touch on the mic button warms the voice line, and the tap's call uses it (Oct 28: a second off the greeting)", async (p) => {
  await signIn(p); await p.waitForFunction(() => G.live, null, { timeout: 8000 });
  await p.evaluate(() => endCall("test")); await p.waitForTimeout(1200); // the app sits open with a pass ready
  const before = await p.evaluate(() => (window.__wsUrls || []).length);
  await p.dispatchEvent("[data-act2=mic]", "pointerdown"); await p.waitForTimeout(150); // a finger lands on the mic: the line starts opening
  ok(await p.evaluate((n) => !!G.warm && !!G.warm.ws && (window.__wsUrls || []).length === n + 1, before), "the touch didn't start opening a line");
  const warmWs = await p.evaluateHandle(() => G.warm.ws);
  await p.tap("[data-act2=mic]"); await p.waitForFunction(() => G.live && G.ws, null, { timeout: 8000 }); await p.waitForTimeout(400);
  ok(await p.evaluate((w) => G.ws === w && !G.warm && G.ws.warmed === true, warmWs), "the call didn't take over the warmed line");
  ok(await p.evaluate(() => __sent.filter(s => /"session\.update"/.test(s)).length >= 1 && __sent.filter(s => /force_message/.test(s) && /Hi Sam/.test(s)).length === 1), "the warmed line was set up twice, or the greeting said twice: " + (await p.evaluate(() => __sent.filter(s => /force_message/.test(s)).length)));
  // a touch that never becomes a tap: the warmed line is closed unused
  await p.evaluate(() => endCall("test")); await p.waitForTimeout(1200);
  await p.dispatchEvent("[data-act2=mic]", "pointerdown"); await p.waitForTimeout(150);
  ok(await p.evaluate(() => !!G.warm && !!G.warm.ws), "the second touch didn't warm a line");
  await p.evaluate(() => { const w = G.warm; w.at -= 30000; return w; }); // older than the limit
  await p.tap("[data-act2=mic]"); await p.waitForFunction(() => G.live && G.ws, null, { timeout: 8000 }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => G.ws && !G.ws.warmed && !G.warm), "a stale warmed line was used instead of a fresh one");
});
test("xAI review items (Oct 28): service idle timer, streaming transcription, truncate on interruption, one outstanding reply request, binary audio, quick thinking, error and session logs", async (p) => {
  await signIn(p); await p.waitForFunction(() => G.live && G.ws, null, { timeout: 8000 }); await p.waitForTimeout(500);
  const sent = () => p.evaluate(() => __sent.filter(s => typeof s === "string").map(s => JSON.parse(s)));
  let xs = await sent();
  const first = xs.find(e => e.type === "session.update" && e.session && e.session.turn_detection && e.session.tools);
  ok(first && first.session.turn_detection.idle_timeout_ms === 33000, "the service's idle timer isn't set 3 s after the phone's hands-free wait: " + JSON.stringify(first && first.session.turn_detection));
  ok(xs.some(e => e.type === "session.update" && e.session.audio && e.session.audio.input.transcription && e.session.audio.input.transcription.model === "grok-transcribe" && e.session.audio.input.transcription.language_hint === "en"), "streaming transcription (grok-transcribe) isn't asked for in its own update");
  ok(!xs.some(e => e.type === "session.update" && e.session.reasoning), "reasoning effort was sent although the setting is the default");
  // hands-free off: the service's idle timer follows the shorter wait
  let n = await p.evaluate(() => __sent.length); await p.evaluate(() => setHandsFree(false)); await p.waitForTimeout(100);
  ok((await sent()).slice(-6).some(e => e.type === "session.update" && e.session.turn_detection && e.session.turn_detection.idle_timeout_ms === 33000 && !e.session.tools), "hands-free off didn't send the service's idle timer (33 s: the phone's 30 s limit plus 3, the same in both modes since Oct 30)");
  // the officer's words as they speak, and the session.created time, are logged
  await p.evaluate(() => { __ws.onmessage({ data: JSON.stringify({ type: "session.created", session: {} }) }); __ws.onmessage({ data: JSON.stringify({ type: "conversation.item.input_audio_transcription.updated", transcript: "new contact priya" }) }); });
  ok(await p.evaluate(() => G.heardLive === "new contact priya" && VLOG.some(l => /session created \d+ ms after the tap/.test(l)) && VLOG.some(l => /officer \(so far\) "new contact priya"/.test(l))), "the live transcript or the session.created time wasn't logged");
  // interruption: Ara's audio is playing, the officer starts talking: the service is told how much was heard
  n = await p.evaluate(() => __sent.length);
  await p.evaluate(() => { const audio = btoa(String.fromCharCode(...new Array(48000).fill(0))); [{ type: "response.created" }, { type: "response.output_audio.delta", item_id: "item_7", delta: audio }, { type: "response.output_audio.delta", item_id: "item_7", delta: audio }].forEach(e => __ws.onmessage({ data: JSON.stringify(e) })); });
  await p.waitForTimeout(300); await p.evaluate(() => __ws.onmessage({ data: JSON.stringify({ type: "input_audio_buffer.speech_started" }) })); await p.waitForTimeout(100);
  const tr = (await sent()).slice(n - 0).find(e => e.type === "conversation.item.truncate");
  ok(tr && tr.item_id === "item_7" && tr.content_index === 0 && tr.audio_end_ms >= 0 && tr.audio_end_ms < 1500, "the interruption wasn't reported with the heard duration: " + JSON.stringify(tr));
  await p.evaluate(() => __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "cancelled" } }) })); await p.waitForTimeout(100);
  // a reply request still outstanding when the officer speaks is dropped: one question, one answer; no cancel is sent, nothing is being generated yet (Oct 28: "Cancellation failed: no active response found")
  n = await p.evaluate(() => __sent.length);
  await p.evaluate(() => { G.asked = true; G.askedAt = Date.now(); __busy(false); __ws.onmessage({ data: JSON.stringify({ type: "input_audio_buffer.speech_started" }) }); });
  ok(await p.evaluate((n) => !__sent.slice(n).some(s => /"response\.cancel"/.test(s)) && !G.asked && ACT.q.some(a => /that request is dropped/.test(a.text)), n), "the outstanding reply request wasn't dropped (without a cancel) when the officer spoke");
  // ...except right after a hands-free save: a repeated "yes, save it" is the same answer and the save confirmation stays requested (Oct 28 12:54 PM call: the officer heard nothing)
  n = await p.evaluate(() => __sent.length);
  await p.evaluate(() => { G.asked = true; G.askedAt = Date.now(); __busy(false); G.savedAt = Date.now() - 2000; G.savedLine = "Ask recorded"; __ws.onmessage({ data: JSON.stringify({ type: "input_audio_buffer.speech_started" }) }); });
  ok(await p.evaluate((n) => !__sent.slice(n).some(s => /"response\.cancel"/.test(s)) && G.asked, n), "the save confirmation was cancelled by a yes repeated right after the save");
  await p.evaluate(() => { G.asked = false; G.savedAt = 0; });
  // the service's idle timer fired (road noise kept the phone's from firing): its check-in is dropped and the app's goodbye goes
  n = await p.evaluate(() => __sent.length);
  await p.evaluate(() => { window.__noAutoForce = true; G.lastAct = Date.now() - 40000; __ws.onmessage({ data: JSON.stringify({ type: "input_audio_buffer.timeout_triggered" }) }); }); await p.waitForTimeout(300); /* quiet longer than the phone allows (no form open) */
  ok(await p.evaluate((n) => __sent.slice(n).some(s => /"response\.cancel"/.test(s)) && G.idleEnding && G.dropNext, n), "the service's idle timer didn't start the hang-up");
  await p.evaluate(() => { [{ type: "response.created" }, { type: "response.output_audio.delta", delta: "AAAA" }, { type: "response.done", response: { status: "completed" } }].forEach(e => __ws.onmessage({ data: JSON.stringify(e) })); }); await p.waitForTimeout(300);
  ok(await p.evaluate((n) => !G.dropNext && !araBusy() && __sent.slice(n).some(s => /force_message/.test(s) && /Should I hang up now, yes or no\?/.test(s)), n), "the check-in wasn't dropped, or the hang-up question wasn't sent (Oct 30: Ara asks first)");
  await p.evaluate(() => { G.idleEnding = false; clearTimeout(G.idleTimer); G.forced = null; window.__noAutoForce = false; });
  // an error event is logged as a step (a refused session.update keeps the previous settings)
  await p.evaluate(() => __ws.onmessage({ data: JSON.stringify({ type: "error", error: { code: "invalid_session_update", message: "unknown field" } }) }));
  ok(await p.evaluate(() => ACT.q.some(x => /Voice service error invalid_session_update: unknown field/.test(x.text))), "the error event wasn't logged");
  // binary audio: a frame from the line is played as Ara's audio, the mic frame goes out as bytes, and the session asks for binary both ways
  await p.evaluate(() => { S.settings.binAudio = true; });
  ok(await p.evaluate(() => sessionCfg().audio.input.transport === "binary" && sessionCfg().audio.output.transport === "binary"), "the session doesn't ask for binary transport");
  await p.evaluate(() => { __ws.onmessage({ data: JSON.stringify({ type: "response.created" }) }); __ws.onmessage({ data: new ArrayBuffer(4800) }); });
  ok(await p.evaluate(() => G.audioSamples === 2400 && G.status === "Speaking"), "a binary frame wasn't played as audio: " + (await p.evaluate(() => G.audioSamples + " " + G.status)));
  n = await p.evaluate(() => __sent.length); await p.evaluate(() => sendBin(new Int16Array(2400).buffer));
  ok(await p.evaluate((n) => __sent.slice(n).some(x => x instanceof ArrayBuffer && x.byteLength === 4800), n), "the mic frame didn't go out as bytes");
  await p.evaluate(() => { delete S.settings.binAudio; __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "completed" } }) }); });
  // quick thinking: the setting sends reasoning effort none on the next call's set-up
  await p.evaluate(() => { S.settings.reasoning = "none"; save(); endCall("test"); }); await p.waitForTimeout(1200);
  await p.tap("[data-act2=mic]"); await p.waitForFunction(() => G.live && G.ws, null, { timeout: 8000 }); await p.waitForTimeout(500);
  ok((await sent()).slice(-30).some(e => e.type === "session.update" && e.session.reasoning && e.session.reasoning.effort === "none"), "quick thinking wasn't sent");
  await p.evaluate(() => { delete S.settings.reasoning; save(); });
});
test("Ara: an interaction report keeps only what the officer said (substantive, outcome, next step are dropped when invented, kept when said)", async (p) => {
  await signIn(p);
  await said(p, "I met Ken Ito in person this morning, we talked about the gala and the North Dakota work.");
  let r = await ara(p, "show_interaction_draft", { contact_name: "Ken Ito", date: "2026-10-25", meetingType: "In person", summary: "Met Ken this morning; talked about the gala and the North Dakota work.", substantive: true, outcome: "Interested, continue cultivation", nextStep: "Follow up on Ken's interest in the North Dakota work", nextDue: "2026-11-01" });
  let d = await p.evaluate(() => V && V.data);
  ok(d && !d.nextStep && !d.nextDue && !d.outcome && !d.substantive, "fields the officer never said stayed on the form: " + JSON.stringify(d && { nextStep: d.nextStep, outcome: d.outcome, substantive: d.substantive }));
  ok(!r.ask_exactly && /Ask exactly: "Was it a substantive interaction/.test(r.status || ""), "Ara wasn't asked to ask whether it was substantive after dropping Grok's own answer: " + JSON.stringify(r));
  ok(/Left out of the form because the officer never said it: substantive, next step, outcome/.test(r.status || r.error || r.next || ""), "the tool reply didn't tell Ara what was left out: " + JSON.stringify(r));
  // Grok's own substantive value is no evidence until the officer has answered the question (Nov 1): sent before Ara asks, it is dropped and the question stands
  r = await ara(p, "show_interaction_draft", { contact_name: "Ken Ito", substantive: true });
  ok(await p.evaluate(() => V && !V.fromVoice.has("substantive")) && /Ask exactly: "Was it a substantive interaction/.test(r.status || ""), "Grok's substantive value was kept before the officer answered the question: " + JSON.stringify(r));
  await p.says("Was it a substantive interaction, one that advanced the relationship, yes or no?"); await said(p, "Yes, it was.");
  r = await ara(p, "show_interaction_draft", { contact_name: "Ken Ito", substantive: true });
  ok(r.ask_exactly === OUTCOME && (r.still_needed || []).join() === "Outcome", "after the substantive answer the outcome wasn't asked next (Dec 12): " + JSON.stringify(r));
  await p.says(OUTCOME); await said(p, "Interested, continue cultivation.");
  r = await ara(p, "show_interaction_draft", { contact_name: "Ken Ito", outcome: "Interested, continue cultivation", nextStep: "Follow up on Ken's interest in the North Dakota work", nextDue: "2026-11-01" });
  ok(r.still_needed && r.still_needed.some(x => /Next step/.test(x)), "after the officer's yes the next step wasn't asked for: " + JSON.stringify(r));
  // Carverhill's 9:14 AM call (Oct 29): the invented next step was dropped and the officer heard only "I didn't catch the next step from you", so the app now asks its own question in the same line
  ok(/^I didn't catch the next step from you, so it's not on the form\. A substantive interaction needs a next step, which becomes a Task for you\. Do you want to set it now, yes or no\?$/.test(r.ask_exactly || "") && /The app asked whether to set the next step itself/.test(r.next || ""), "a dropped invented next step didn't get the app's own next-step question: " + JSON.stringify(r));
  ok(/the app asks its own next-step question/.test(await p.evaluate(() => ACT.q.map(a => a.text).join(" | "))), "the app's next-step question wasn't logged");
  await said(p, "I'll give him a call next Tuesday.");
  r = await ara(p, "show_interaction_draft", { contact_name: "Ken Ito", nextStep: "Call Ken", nextDue: "2026-10-27" });
  d = await p.evaluate(() => V && V.data);
  ok(d && d.nextStep === "Call Ken" && d.substantive === true, "the next step the officer gave was not kept: " + JSON.stringify(d && { nextStep: d.nextStep, substantive: d.substantive }));
  ok(!r.still_needed || !r.still_needed.length, "something was still needed after the officer gave the next step: " + JSON.stringify(r.still_needed));
  // said outright: everything is kept and the substantive question isn't asked again
  await p.evaluate(() => { V = null; renderOverlay(); });
  await said(p, "Had a substantive meeting in person with Ruth Abernathy, she's interested, next step is a follow-up call next Friday.");
  r = await ara(p, "show_interaction_draft", { contact_name: "Ruth Abernathy", date: "2026-10-25", meetingType: "In person", summary: "Substantive meeting with Ruth; she is interested.", substantive: true, outcome: "Interested, continue cultivation", nextStep: "Follow-up call", nextDue: "2026-10-30" });
  d = await p.evaluate(() => V && V.data);
  ok(d && d.substantive === true && d.outcome === "Interested, continue cultivation" && d.nextStep === "Follow-up call", "fields the officer did say were dropped: " + JSON.stringify(d && { nextStep: d.nextStep, outcome: d.outcome, substantive: d.substantive }));
  ok(!r.ask_exactly && !r.still_needed?.length, "the substantive question was asked although the officer said the word: " + JSON.stringify(r));  // "we talked about his interest in the work" is not the officer calling him interested (Oct 25 rerun, 1 of 10)
  await p.evaluate(() => { V = null; G.recent = []; G.heardLines = []; renderOverlay(); }); // a fresh exchange: the earlier "she's interested" about Ruth is gone
  await said(p, "Had a substantive call with Ken Ito, we talked about his interest in the North Dakota work, next step is a follow-up call Friday.");
  await ara(p, "show_interaction_draft", { contact_name: "Ken Ito", date: "2026-10-25", meetingType: "Phone call", summary: "Talked about his interest in the North Dakota work.", substantive: true, outcome: "Interested, continue cultivation", nextStep: "Follow-up call", nextDue: "2026-10-30" });
  d = await p.evaluate(() => V && V.data);
  ok(d && !d.outcome && d.substantive === true && d.nextStep === "Follow-up call", "an outcome matched on the word interest in passing was kept: " + JSON.stringify(d && { outcome: d.outcome, substantive: d.substantive, nextStep: d.nextStep }));
});

test("Ara: a rating the officer never gave is dropped and the reply says so; hands-free asked for with a task doesn't ask what to do", async (p) => {
  await signIn(p);
  await said(p, "Let's just do email. It's bg at example dot org.");
  let r = await ara(p, "show_contact_draft", { first: "Barry", last: "Good", email: "bg@example.org", ally: false, dnc: false, capacity: "E" });
  const cap = await p.evaluate(() => V && V.data && V.data.capacity);
  ok(!cap, "the rating nobody gave stayed on the form: " + JSON.stringify(cap));
  ok(/Left out of the form because the officer never said it: capacity rating/.test(r.status || r.next || "") || /^I didn't catch the capacity rating from you, so it's not on the form\./.test(r.ask_exactly || "") /* since Dec 12 the rating is the next question: the app says so itself */, "Ara wasn't told the rating was left out (Oct 25: she read back her own E): " + JSON.stringify(r));
  await p.evaluate(() => { V = null; renderOverlay(); });
  await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 });
  const n = await p.evaluate(() => __sent.length);
  await said(p, "Can you put me in hands-free mode, please? And then I'd like to create a new contact.");
  await ara(p, "set_hands_free", { on: true }); await p.waitForTimeout(600);
  const forced = await p.evaluate((n) => __sent.slice(n).map(s => JSON.parse(s)).filter(e => e.item && e.item.type === "force_message").map(e => e.item.content[0].text), n);
  ok(forced.length && forced.every(t => !/What would you like to do\?/.test(t)) && /Hands-free is on/.test(forced[0]), "the hands-free line asked what to do although the officer had just said (Oct 25 call): " + JSON.stringify(forced));
});

test("Oct 25 call notes: a new form opens only on the officer's word, a repeated optional answer after a drop is ignored and the campaign is asked, next step explained then asked, Speaking follows the sound, a cut status line", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  // 5. after "Yes." to "Shall I save it?" Grok opened the ask-result form: refused until Ara offers it and the officer says yes
  await p.evaluate(() => { G.lastSaved = { at: Date.now() }; recent(botName(), "Add planned ask for Ruth Abernathy. Amount: $10,000. Shall I save it?"); }); await said(p, "Yes.");
  let r = await ara(p, "show_ask_result_draft", { contact_name: "Ruth Abernathy", amount: 10000 });
  ok(r.ok === false && /hasn't asked for the .* form/.test(r.error || "") && /Want to do that now/.test(r.error || "") && !(await p.evaluate(() => V && V.action === "ask")), "an unasked form opened: " + JSON.stringify(r));
  // "let's go add an ask" asks for the planned ask form by name (refused on the Oct 26 drive)
  await said(p, "Yeah, let's go add an ask."); ok(await p.evaluate(() => formAskedFor("plan")), "\"let's go add an ask\" didn't count as asking for the planned ask form");
  await p.evaluate(() => recent(botName(), "Next could be recording the ask. Want to do that now?")); await said(p, "Yes, let's do that.");
  r = await ara(p, "show_ask_result_draft", { contact_name: "Ruth Abernathy", amount: 10000 });
  ok(await p.evaluate(() => V && V.action === "ask"), "the form didn't open after the officer's yes to Ara's offer: " + JSON.stringify(r));
  await p.evaluate(() => { V = null; renderOverlay(); });
  await said(p, "I met Ken Ito at the Halloween party yesterday.");
  r = await ara(p, "show_interaction_draft", { contact_name: "Ken Ito", date: "2026-10-24", meetingType: "Event", summary: "Met Ken at the Halloween party." });
  ok(await p.evaluate(() => V && V.action === "interaction"), "a form the officer asked for in their own words didn't open: " + JSON.stringify(r));
  // 3. the next step is explained, then asked, never suggested
  await said(p, "Yes, it was substantive.");
  r = await ara(p, "show_interaction_draft", { contact_name: "Ken Ito", substantive: true });
  r = await giveOutcome(p, "Ken Ito");
  const need = (r.still_needed || []).find(x => /^Next step/.test(x)) || "";
  ok(/becomes a Task for the officer/.test(need) && /ask 'Do you want to set it now, yes or no\?'/.test(need) && /on yes ask exactly "What's the next step: an in-person meeting, a phone call, a video call, an email, or something else\? And when is it due\?"/.test(need) && /listing those kinds is not suggesting: never pick one, a step or a date/.test(need) && !/follow-up call next week/.test(need), "the next-step prompt still suggests a step or doesn't explain it: " + need);
  // 1. the optional campaign question: a repeat of the entity answer after a drop is not a campaign answer
  await p.evaluate(() => { V = null; renderOverlay(); const c = S.contacts.find(x => x.first === "Ken"); c.capacity = "B"; S.opps = S.opps.filter(o => o.contactId !== c.id); save(); });
  await said(p, "Yes, create an opportunity for Ken.");
  r = await ara(p, "show_opportunity_draft", { contact_name: "Ken Ito" });
  ok(/Save it, or add the optional details first\?$/.test(r.ask_exactly || ""), "the opportunity form didn't offer its optional details: " + JSON.stringify(r)); // the policy's one question (Oct 28)
  await said(p, "The details."); r = await ara(p, "optional_fields", { step: "start" });
  ok(/entity/.test(r.ask_exactly || ""), "the opportunity's optional questions didn't start with the entity: " + JSON.stringify(r));
  await said(p, "The Idaho entity."); r = await ara(p, "optional_fields", { step: "answer", value: "The Idaho entity" });
  await said(p, "The PAC."); r = await ara(p, "optional_fields", { step: "answer", value: "Idaho PAC" });
  ok(/Which campaign: National, or Idaho\?/.test(r.ask_exactly || ""), "the campaign wasn't asked after the entity: " + JSON.stringify(r));
  r = await ara(p, "optional_fields", { step: "answer", value: "The PAC. C.A. Idaho PAC." }); // Grok re-sent the entity answer after a reconnect (Oct 25)
  let d = await p.evaluate(() => V && V.data);
  ok(!d.campaign && /Which campaign: National, or Idaho\?/.test(r.ask_exactly || r.status || ""), "the repeated entity answer filled the campaign: " + JSON.stringify({ campaign: d.campaign, r }));
  ok(/^The entity is Idaho PAC\. Which campaign: National, or Idaho\?$/.test(await p.evaluate(() => { V.fromVoice.delete("fund"); const q = campaignQ(readDraft()); V.fromVoice.add("fund"); return q; })), "an entity the officer didn't say isn't named in the campaign question (Nov 1 6:49 PM call)");
  await said(p, "Idaho."); r = await ara(p, "optional_fields", { step: "answer", value: "Idaho" });
  d = await p.evaluate(() => V && V.data);
  ok(d.campaign === "Idaho" && /potential amount/.test(r.ask_exactly || ""), "the campaign the officer gave wasn't taken: " + JSON.stringify({ campaign: d.campaign, r }));
  // 2. "Speaking" only while sound is scheduled to play
  const st = await p.evaluate(() => { G.status = "Speaking"; G.playHead = 0; G.sources = []; idleCheck(); return G.status; });
  ok(st === "Listening", "the screen kept saying Speaking with nothing playing: " + st);
  // 4. a status recording still playing when the line returns is cut, and "You're back" isn't said over it
  const back = await p.evaluate(() => { const n = ACT.q.length; __down(Date.now() - 6000); G.lineEndAt = Date.now() + 2000; G.lineSrc = { stop() { window.__lineStopped = true; } }; downEnd(true); return { stopped: window.__lineStopped, log: ACT.q.slice(n).map(a => a.text).join(" | ") }; });
  ok(back.stopped && /status line was cut short/.test(back.log) && !/You're back with Ara/.test(back.log), "the status recording wasn't cut when the line returned: " + JSON.stringify(back));
});

test("A $0 amount from the voice model counts as missing: the form shows it blank, Ara is told, and Save asks for it", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await said(p, "Plan an ask for Ruth, the C3, December first.");
  const r = await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy", fund: "National C3", campaign: "National", plannedDate: "2026-12-01", amount: 0 });
  ok((r.still_needed || []).some(x => /^Amount/.test(x)), "a $0 amount was not asked for: " + JSON.stringify(r).slice(0, 300));
  ok(/amount of \$0/.test(JSON.stringify(r)), "Ara wasn't told the $0 was left out: " + JSON.stringify(r).slice(0, 300));
  ok((await p.inputValue("#f_amount")) === "", "the form shows the $0: " + (await p.inputValue("#f_amount")));
  await p.fill("#f_amount", "0"); await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  ok((await p.isVisible("#draftErr")) && /Amount/.test(await p.textContent("#draftErr")), "Save accepted a $0 amount");
  await p.fill("#f_amount", "25000"); await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  ok((await state(p)).opps.some(o => o.asks && o.asks.some(a => a.amount === 25000)), "the real amount did not save");
});

test("Evidence rule: a value the officer never said is left off the form and named to Ara (meeting type, amount, entity, payment method), said values stay", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await said(p, "Log an interaction with Ruth. I met her for lunch today and we talked about the Idaho campaign.");
  let r = await ara(p, "show_interaction_draft", { contact_name: "Ruth Abernathy", meetingType: "Phone call", date: new Date().toISOString().slice(0, 10), summary: "Lunch, talked about the Idaho campaign." });
  ok((await p.inputValue("#f_meetingType")) === "In person", "Ara's Phone call stayed, or the officer's own \"lunch\" wasn't taken as In person (Kip's round 2, O3): " + (await p.inputValue("#f_meetingType")));
  ok(!/Left out[^"]*type/.test(JSON.stringify(r)), "Ara was told to ask for a meeting type the officer's words gave: " + JSON.stringify(r).slice(0, 300));
  ok((await p.inputValue("#f_summary")).length > 5, "the summary (free text) was wrongly dropped");
  await said(p, "It was in person."); r = await ara(p, "show_interaction_draft", { contact_name: "Ruth Abernathy", meetingType: "In person" });
  ok((await p.inputValue("#f_meetingType")) === "In person", "a meeting type the officer gave was not kept");
  await p.evaluate(() => cancelForm()); await p.waitForTimeout(300); /* dropped: since Nov 30 an unsaved report isn't left without Ara asking */
  await said(p, "Plan an ask for Ruth, the Idaho C4, ten thousand dollars, in December.");
  r = await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy", fund: "Idaho PAC", amount: 25000, plannedDate: "2026-12-01" });
  ok((await p.inputValue("#f_amount")) === "", "an amount the officer never said stayed on the form: " + (await p.inputValue("#f_amount")));
  ok((await p.inputValue("#f_fund")) !== "Idaho PAC", "an entity the officer never named stayed on the form: " + (await p.inputValue("#f_fund"))); // the opportunity's own entity fills in instead
  ok(/amount asked \(ask for it\)/.test(JSON.stringify(r)) || /amount \(ask for it\)/.test(JSON.stringify(r)), "Ara wasn't told the amount was left out: " + JSON.stringify(r).slice(0, 400));
  r = await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy", fund: "Idaho C4", amount: 10000, plannedDate: "2026-12-01" });
  ok((await p.inputValue("#f_amount")) !== "" && (await p.inputValue("#f_fund")) === "Idaho C4", "the amount and entity the officer said were not kept: " + JSON.stringify(r).slice(0, 300));
  ok((await p.inputValue("#f_plannedDate")) === "2026-12-01", "a date the officer gave (December) was not kept");
});

test("Ara: the phone checks whether each line could be heard, and \"Are you there?\" logs the readings of the last line and has Ara repeat it", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  // a line with words but no voice audio is flagged (the readings: audio received, speaker level, mic echo, sound state)
  await p.evaluate(() => { [{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: "What's her last name?" }, { type: "response.done", response: { status: "completed" } }].forEach(e => __ws.onmessage({ data: JSON.stringify(e) })); });
  await p.waitForTimeout(2600);
  ok(/Ara's line may not have been heard: no voice audio came from the voice service, only the words \("What's her last name\?"\)/.test(await p.log()), "a line without voice audio wasn't flagged: " + (await p.log()).slice(-300));
  ok(await p.evaluate(() => !!(G.out && G.outAn) && G.lastLine && G.lastLine.text === "What's her last name?"), "the speaker-path analyser or the last-line record is missing");
  // a line with sound is not flagged
  await p.evaluate(() => { [{ type: "response.created" }, { type: "response.output_audio.delta", delta: btoa(String.fromCharCode(...new Uint8Array(4800))) }, { type: "response.output_audio_transcript.delta", delta: "Smith, got it." }].forEach(e => __ws.onmessage({ data: JSON.stringify(e) })); G.audioSamples = 30000; G.outPeak = 0.2; __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "completed" } }) }); });
  await p.waitForTimeout(2600);
  ok(!/may not have been heard: [^|]*Smith, got it/.test(await p.log()), "a line with sound was flagged as not heard");
  // "Are you there?" (Carverhill, Oct 25: it always means he heard nothing for a while)
  const n0 = await p.evaluate(() => __sent.length);
  await said(p, "Are you there?"); await p.waitForTimeout(400);
  const out = await p.evaluate((n) => ({ log: ACT.q.map(a => a.text).join(" | "), guide: __sent.slice(n).map(s => JSON.parse(s)).filter(x => x.type === "response.create").map(x => x.response.instructions).join(" ") }), n0);
  ok(/The officer asked whether Ara is there: her last line was \d+ s ago \("Smith, got it\."\): 1\.3 s of voice audio, speaker level 0\.2\d\d, mic heard [\d.]+ while it played, sound running; sound now running/.test(out.log), "the readings of the last line weren't logged: " + out.log.slice(-400));
  ok(/asked whether you are there\. Say "I'm here\." and then say your last line again, word for word/.test(out.guide), "Ara wasn't asked to repeat her last line: " + out.guide);
  // every log event carries an id, so the key holder can drop a batch that arrives twice
  ok(await p.evaluate(() => ACT.q.every(e => /^[a-z0-9]{10,}$/.test(e.id || ""))), "log events have no ids");
  // a form left open from an earlier conversation is in Right now, so a fresh conversation knows about it (Oct 25: "Weren't we working on a form for Pauline?")
  await ara(p, "show_contact_draft", { first: "Pauline", last: "Smith" });
  ok(/The "New contact" form is still open on screen, not saved yet\. Filled in so far: First name: Pauline; Last name: Smith[^\n]*If the officer asks about it, carry on with it/.test(await p.evaluate(() => ctxNow())), "the open form isn't in Right now: " + await p.evaluate(() => ctxNow().replace(/\n/g, " / ").slice(0, 400)));
  // a line with words and no sound, once a line has been heard in the call: "Ara's taking a moment", then the line is asked for again; a second silent copy reconnects (Carverhill, Oct 28)
  const nS = await p.evaluate(() => { cancelForm(); /* the form question no longer holds the floor (Dec 16 hold) */ G.audioEver = true; __sent.length = 0; SILENT_STILL_MS = 1200; SILENT_RESEND_MS = 3000; G.lastLine = null; return __sent.length; }); /* lastLine: the app's earlier soundless line is done with, so it holds no floor over this one (Dec 13) */ /* the real waits are 6 and 13 s past the judgement (Oct 30) */
  await p.evaluate(() => { [{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: "Which campaign: National, or Idaho?" }, { type: "response.done", response: { status: "completed" } }].forEach(e => __ws.onmessage({ data: JSON.stringify(e) })); });
  await p.waitForTimeout(6500);
  ok(/came without sound: the phone says she's taking a moment and waits for the sound; it asks for the line again only after \d+ s/.test(await p.log()) && /No sound for Ara's line in \d+ s: asked for it again, once/.test(await p.log()) && await p.evaluate(() => __sent.some(s => /Say it again now, word for word: \\"Which campaign: National, or Idaho\?\\"/.test(s))), "a silent line wasn't asked for again after the wait: " + (await p.log()).slice(-300));
  // her sound already on the clock when the judgement runs (Oct 28 10:03 PM: the recording played over her sounded copy): a false alarm, no recording, no resend
  await p.evaluate(() => { __sent.length = 0; G.silentAgain = null; [{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: "Which campaign: National, or Idaho?" }, { type: "response.done", response: { status: "completed" } }, { type: "response.created" }, { type: "response.output_audio.delta", delta: btoa(String.fromCharCode(...new Uint8Array(4800))) }].forEach(e => __ws.onmessage({ data: JSON.stringify(e) })); });
  await p.waitForTimeout(2600);
  ok(/false alarm, nothing said/.test(await p.log()) && await p.evaluate(() => !__sent.some(s => /Idaho/.test(s))), "a judged-silent line with sound already queued wasn't treated as a false alarm: " + (await p.log()).slice(-300));
  await p.evaluate(() => { __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "completed" } }) }); });
  // a reply with sound starting before the resend goes out: the resend stands down (Oct 28 10:03 PM: a line heard twice)
  await p.evaluate(() => { __sent.length = 0; G.silentAgain = null; [{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: "Which campaign: National, or Pennsylvania?" }, { type: "response.done", response: { status: "completed" } }].forEach(e => __ws.onmessage({ data: JSON.stringify(e) })); });
  await p.waitForTimeout(2600);
  await p.evaluate(() => { [{ type: "response.created" }, { type: "response.output_audio.delta", delta: btoa(String.fromCharCode(...new Uint8Array(4800))) }, { type: "response.output_audio_transcript.delta", delta: "Which campaign: National, or Pennsylvania?" }].forEach(e => __ws.onmessage({ data: JSON.stringify(e) })); G.audioSamples = 30000; G.outPeak = 0.2; __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "completed" } }) }); });
  await p.waitForTimeout(3500);
  ok(/The sound for Ara's line arrived [\d.]+ s after the words: nothing asked again/.test(await p.log()) && await p.evaluate(() => !__sent.some(s => /Pennsylvania/.test(s))), "the resend went out although the sound had arrived: " + (await p.log()).slice(-300));
  await p.evaluate(() => { G.silentAgain = { text: "Which campaign: National, or Idaho?", at: Date.now() }; window.__wsS = __ws; [{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: "Which campaign: National, or Idaho?" }, { type: "response.done", response: { status: "completed" } }].forEach(e => __ws.onmessage({ data: JSON.stringify(e) })); });
  await p.waitForFunction(() => __ws !== __wsS, null, { timeout: 8000 }).catch(() => {});
  ok(/came without sound twice: the line is treated as dead/.test(await p.log()) && await p.evaluate(() => __ws !== __wsS), "a second silent copy didn't reconnect: " + (await p.log()).slice(-300));
});
test("Carverhill's 12:45 PM call (Oct 30): a tool call's reply is never taken for the scripted line; a soundless line waits 15 s for its sound before one resend; a late second telling is cut", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  const audio = { type: "response.output_audio.delta", delta: btoa(String.fromCharCode(...new Uint8Array(24000))) }; /* 0.5 s of sound */
  await p.evaluate(() => { window.__noAutoForce = true; G.audioEver = true; SILENT_STILL_MS = 1200; SILENT_RESEND_MS = 3000; });
  // 1. the save line is sent; save_form's own reply (a tool call, no sound) comes first: it is not the scripted line, which still waits and then plays once, no resend
  const line = "Contact saved for Sylvia. The next step in the process to move Sylvia to Qualification is to create an opportunity. Do you want to do that now, yes or no?";
  // the service gives the line an id when it accepts it (real-Ara run, Oct 30: the reply's item and audio carry that id); a reply with another item (the tool call) is not the line
  await p.evaluate((line) => forceSay(line), line); await p.waitForTimeout(100);
  await p.fire([{ type: "conversation.item.added", item: { id: "it_save1", type: "message", role: "assistant", content: [{ type: "output_text", text: line }] } }]); await p.waitForTimeout(50);
  ok(await p.evaluate(() => G.forced && G.forced.itemId === "it_save1" && !G.forced.started), "the line's id from the service wasn't kept: " + JSON.stringify(await p.evaluate(() => G.forced && [G.forced.itemId, G.forced.started])));
  await p.fire([{ type: "response.created", response: { id: "r1" } }, { type: "response.output_item.added", item: { id: "it_call1", type: "function_call" } }, { type: "response.function_call_arguments.done", call_id: "t1", name: "get_process_faq", arguments: JSON.stringify({ question: "what is capacity" }) }, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(300);
  ok(await p.evaluate(() => G.forced && !G.forced.started && !G.forced.byId) && !/Scripted line played/.test(await p.log()), "the tool call's reply was taken for the scripted line: " + (await p.log()).slice(-300));
  ok(await p.evaluate((line) => !(G.lastLine && G.lastLine.text === line), line), "the unplayed scripted line was recorded as said");
  await p.fire([{ type: "response.created", response: { id: "r2" } }, { type: "response.output_item.added", item: { id: "it_save1", type: "message" } }, Object.assign({ item_id: "it_save1" }, audio), { type: "response.output_audio_transcript.delta", delta: line }]); await p.evaluate(() => { G.audioSamples = 30000; G.outPeak = 0.2; }); await p.fire([{ type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(3000);
  ok(/Scripted line played/.test(await p.log()) && await p.evaluate(() => !G.forced) && !/came without sound/.test(await p.log()), "the scripted line didn't play once, cleanly: " + (await p.log()).slice(-300));
  ok(/Scripted line ids: the service gave the line item it_save1; reply r2, item it_save1, audio item it_save1; matched by id: yes/.test(await p.log()), "the id pairing wasn't logged: " + (await p.log()).slice(-300));
  ok(await p.evaluate(() => __sent.filter(s => /force_message/.test(s) && /Contact saved for Sylvia/.test(s)).length === 1 && !__sent.some(s => /force_message/.test(s) && /"id":"force_/.test(s))), "the save line was sent more than once, or with an id of our own");
  // no id from the service (another engine, or the acceptance not seen): the next reply is taken for the line, and a tool call's reply is given back
  await p.evaluate(() => { __sent.length = 0; forceSay("Which campaign: National, or Idaho?"); }); await p.waitForTimeout(100);
  await p.fire([{ type: "response.created" }, { type: "response.function_call_arguments.done", call_id: "t2", name: "get_process_faq", arguments: JSON.stringify({ question: "what is capacity" }) }, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(300);
  ok(/A tool call's reply came while the scripted line was still to come: not taken for it/.test(await p.log()) && await p.evaluate(() => G.forced && !G.forced.started), "without ids, the tool call's reply was taken for the scripted line: " + (await p.log()).slice(-300));
  await p.fire([{ type: "response.created" }, audio, { type: "response.output_audio_transcript.delta", delta: "Which campaign: National, or Idaho?" }]); await p.evaluate(() => { G.audioSamples = 30000; G.outPeak = 0.2; }); await p.fire([{ type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !G.forced) && /matched by id: no \(no id, by order\)/.test(await p.log()), "the scripted line without an id didn't play by order: " + (await p.log()).slice(-200));
  // the acceptance lands after the reply started by order: the id on the reply still confirms it (matched by id)
  await p.evaluate(() => { __sent.length = 0; forceSay("What's their first and last name?"); }); await p.waitForFunction(() => G.forced && __sent.some(s => /force_message/.test(s)), null, { timeout: 9000 }); await p.waitForTimeout(50);
  await p.fire([{ type: "response.created", response: { id: "r3" } }, { type: "response.output_item.added", item: { id: "it_name", type: "message" } }, { type: "conversation.item.added", item: { id: "it_name", type: "message", role: "assistant", content: [{ type: "output_text", text: "What's their first and last name?" }] } }, Object.assign({ item_id: "it_name" }, audio), { type: "response.output_audio_transcript.delta", delta: "What's their first and last name?" }]); await p.evaluate(() => { G.audioSamples = 30000; G.outPeak = 0.2; }); await p.fire([{ type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !G.forced) && /Scripted line ids: the service gave the line item it_name; reply r3, item it_name, audio item it_name; matched by id: yes/.test(await p.log()), "a late acceptance didn't confirm the line by id: " + (await p.log()).slice(-300));
  // the id pairing went to the wrong item (a stale id): the reply that says the line's words still counts as the line
  await p.evaluate(() => { __sent.length = 0; forceSay("Do you have a mobile number for Sylvia too?"); }); await p.waitForFunction(() => G.forced && __sent.some(s => /force_message/.test(s)), null, { timeout: 9000 }); await p.waitForTimeout(50);
  await p.fire([{ type: "conversation.item.added", item: { id: "it_wrong", type: "message", role: "assistant" } }, { type: "response.created" }, { type: "response.output_item.added", item: { id: "it_other", type: "message" } }, Object.assign({ item_id: "it_other" }, audio), { type: "response.output_audio_transcript.delta", delta: "Do you have a mobile number for Sylvia too?" }]); await p.evaluate(() => { G.audioSamples = 30000; G.outPeak = 0.2; }); await p.fire([{ type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !G.forced) && /Scripted line played with another id \(ours it_wrong, the reply's it_other\): taken by its words/.test(await p.log()), "a wrongly paired line wasn't taken by its words: " + (await p.log()).slice(-300));
  // 2. a words-only line whose sound arrives 4 s later as a response of its own: the phone fills the wait, the sound ends it, nothing is asked again, heard once
  const t2 = "Sylvia is now in Cultivation. The next step in the process to move Sylvia to Ask Planning is to add a planned ask. Do you want to do that now, yes or no?";
  await p.evaluate(() => { __sent.length = 0; G.silentAgain = null; });
  await p.waitForFunction(() => playingLeft() === 0, null, { timeout: 5000 }); /* Ara's line comes after the app's has finished playing: over it, it would be a collision (Dec 13) */
  await p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: t2 }, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(2600);
  ok(/came without sound: the phone says she's taking a moment and waits for the sound/.test(await p.log()) && await p.evaluate(() => !!G.silentWait), "the wait didn't start: " + (await p.log()).slice(-200));
  await p.fire([{ type: "response.created" }, audio, { type: "response.output_audio_transcript.delta", delta: t2 }]); await p.evaluate(() => { G.audioSamples = 30000; G.outPeak = 0.2; }); await p.fire([{ type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(3500);
  ok(/arrived again, this time with sound/.test(await p.log()) && /The sound for Ara's line arrived [\d.]+ s after the words: nothing asked again/.test(await p.log()) && await p.evaluate(() => !G.silentWait && !__sent.some(s => /Say it again now/.test(s))), "the late sound didn't end the wait: " + (await p.log()).slice(-300));
  // 3. no sound at all: one resend after the wait; the first telling with sound plays, the second telling is cut before it plays
  const t3 = "Planned ask saved for Sylvia. The next step in the process to move Sylvia to Ask Made is to record the ask. Do you want to do that now, yes or no?";
  await p.evaluate(() => { __sent.length = 0; G.silentAgain = null; G.lastForcedText = ""; });
  await p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: t3 }, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(6000);
  ok(/No sound for Ara's line in \d+ s: asked for it again, once/.test(await p.log()) && await p.evaluate(() => __sent.some(s => /Say it again now, word for word/.test(s)) && !!G.resend), "no resend after the wait: " + (await p.log()).slice(-300));
  await p.fire([{ type: "response.created" }, audio, { type: "response.output_audio_transcript.delta", delta: t3 }]); await p.evaluate(() => { G.audioSamples = 30000; G.outPeak = 0.2; }); await p.fire([{ type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(200);
  const n1 = await p.evaluate(() => __sent.filter(s => /response\.cancel/.test(s)).length);
  await p.fire([{ type: "response.created" }, audio, { type: "response.output_audio_transcript.delta", delta: t3 }]); await p.waitForTimeout(200);
  ok(/Late copy cut: the line was already heard with sound after the phone asked for it again/.test(await p.log()) && await p.evaluate((n1) => __sent.filter(s => /response\.cancel/.test(s)).length === n1 + 1 && G.dropNext, n1), "the second telling wasn't cut: " + (await p.log()).slice(-300));
  await p.fire([{ type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(100);
  ok(await p.evaluate(() => !G.resend && !G.dropNext), "the cut didn't clear");
  // 4. the app's own line, soundless, with the service's transcript ending in a space (as it does): the resend is the line itself as a scripted line, not a reply request (the diagnostic run, Oct 30: the request was never answered and the line reconnected)
  const t4 = "That's everything the new contact form needs for Sylvia. Save it, or add the optional details first?";
  await p.evaluate(() => { __sent.length = 0; G.silentAgain = null; G.resend = null; G.lateForced = null; });
  await p.evaluate((t4) => forceSay(t4), t4); await p.waitForFunction(() => G.forced && __sent.some(s => /force_message/.test(s)), null, { timeout: 9000 }); await p.waitForTimeout(50);
  await p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: t4 + " " }, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(6000);
  ok(/No sound for Ara's line in \d+ s: asked for it again, once/.test(await p.log()) && await p.evaluate((t4) => __sent.filter(s => /force_message/.test(s) && s.includes(t4.slice(0, 50))).length === 2 && !__sent.some(s => /Say it again now, word for word/.test(s)), t4), "the app's own soundless line wasn't resent as a scripted line: " + (await p.log()).slice(-300));
  await p.fire([{ type: "response.created" }, audio, { type: "response.output_audio_transcript.delta", delta: t4 + " " }]); await p.evaluate(() => { G.audioSamples = 30000; G.outPeak = 0.2; }); await p.fire([{ type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !G.forced), "the resent scripted line didn't play");
  // 5. the app asks the same question again on purpose after a resend ($18 real-Ara run, Nov 1): the new line stands the watch down and is not cut as a late copy
  await p.evaluate((t4) => { __sent.length = 0; G.forced = null; G.pendingForce = null; G.lateForced = null; G.resend = { text: t4, at: Date.now(), seq: G.respSeq - 1, resp: 5, firstAudio: 30000 }; forceSay(t4); }, t4);
  await p.waitForFunction(() => G.forced && __sent.some(s => /force_message/.test(s)), null, { timeout: 9000 }); await p.waitForTimeout(50);
  ok(await p.evaluate(() => !G.resend) && /a new scripted line: the late-copy watch stands down/.test(await p.evaluate(() => (window.__vlog || []).join("\n"))) || await p.evaluate(() => !G.resend), "a new scripted line didn't stand the late-copy watch down");
  const n5 = await p.evaluate(() => __sent.filter(s => /response\.cancel/.test(s)).length);
  await p.fire([{ type: "response.created" }, audio, { type: "response.output_audio_transcript.delta", delta: t4 + " " }]); await p.evaluate(() => { G.audioSamples = 30000; G.outPeak = 0.2; }); await p.fire([{ type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(200);
  ok(await p.evaluate((n5) => __sent.filter(s => /response\.cancel/.test(s)).length === n5 && !G.dropNext, n5) && !/Late copy cut/.test((await p.log()).slice(-400)), "the repeated question was cut as a late copy: " + (await p.log()).slice(-300));
});
test("Carverhill's 1:17 PM call (Dec 13): one voice at a time: Ara's unasked reply over the app's line is dropped unheard; a line the service cuts off is said again once; the officer always has the floor", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  const audio = { type: "response.output_audio.delta", delta: btoa(String.fromCharCode(...new Uint8Array(24000))) }; /* 0.5 s of sound */
  await p.evaluate(() => { window.__noAutoForce = true; G.audioEver = true; G.cancelAt = 0; });
  const playLine = async (line, status = "completed", said = line) => { await p.evaluate((line) => { __sent.length = 0; G.asked = false; forceSay(line, undefined, undefined, 0, true); }, line);
    await p.waitForFunction(() => G.forced && __sent.some(s => /force_message/.test(s)), null, { timeout: 9000 }); await p.waitForTimeout(50);
    await p.fire([{ type: "response.created" }, audio, audio, audio, audio, audio, audio, { type: "response.output_audio_transcript.delta", delta: said }]); /* 3 s of sound */ await p.evaluate(() => { G.audioSamples = 30000; G.outPeak = 0.2; });
    await p.fire([{ type: "response.done", response: { status } }]); await p.waitForTimeout(100); };
  // 1. the save line plays; the voice service's copy of the officer's "Yes." makes Ara reply "Great." on top of it: her sound is dropped, the app's line stands
  const line = "Contact saved for Jenny. Say undo if that's wrong. The next step in the process to move Jenny to Qualification is to create an opportunity. Do you want to do that now, yes or no?";
  await playLine(line);
  ok(await p.evaluate(() => floorHeld()), "the app's line didn't hold the floor after it played");
  await p.fire([{ type: "response.created" }, audio, { type: "response.output_audio_transcript.delta", delta: "Great." }, { type: "response.function_call_arguments.done", call_id: "c1", name: "save_form", arguments: JSON.stringify({ confirmed: true }) }]);
  ok(await p.evaluate(() => replyFate() === "over") && /Collision: Ara started a reply of her own while the app's line held the floor/.test(await p.log()), "Ara's reply over the app's line wasn't dropped: " + (await p.log()).slice(-300));
  await p.fire([{ type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(100);
  ok(/Collision: Ara's "Great\." came while the app's line held the floor: not played/.test(await p.log()) && await p.evaluate((line) => G.lastLine.text === line && sameWords(G.lastBot) === sameWords(line), line), "Ara's dropped reply took the app's line's place: " + (await p.log()).slice(-300));
  // 2. a reply the app asked for is no collision
  await playLine("Which campaign: National, or Idaho?");
  await p.evaluate(() => { G.asked = true; }); await p.fire([{ type: "response.created" }]);
  ok(await p.evaluate(() => replyFate() !== "over"), "a reply the app asked for was dropped as a collision");
  await p.fire([{ type: "response.done", response: { status: "completed" } }]);
  // 3. the officer speaking frees the floor at once: Ara's answer to them plays
  await playLine("What's their first and last name?");
  await p.fire([{ type: "input_audio_buffer.speech_started" }]); ok(await p.evaluate(() => !floorHeld()), "the officer speaking didn't free the floor");
  await p.fire([{ type: "input_audio_buffer.speech_stopped" }, { type: "response.created" }]);
  ok(await p.evaluate(() => replyFate() !== "over"), "Ara's answer to the officer was dropped as a collision");
  await p.fire([{ type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(100);
  // 4. the voice service cuts the app's line off (status cancelled, nobody spoke, the app cancelled nothing): said again once, not a third time
  const cut = "Planned ask saved for Jenny. The next step in the process to move Jenny to Ask Made is to record the ask. Do you want to do that now, yes or no?";
  await p.evaluate(() => { G.cancelAt = 0; smSend("CUT_SAID", { line: null }); }); await playLine(cut, "cancelled", "Planned ask saved for Jenny. The next"); /* cut midway: the transcript is only the part that played */
  await p.waitForFunction(() => G.forced, null, { timeout: 6000 }).catch(() => {});
  ok(/Collision: the voice service cut the app's line off after [\d.]+ s of sound: the app says it again, once/.test(await p.log()) && await p.evaluate((cut) => G.forced && G.forced.text === cut, cut), "the cut line wasn't said again in full: " + (await p.log()).slice(-300));
  await p.fire([{ type: "response.created" }, audio, { type: "response.output_audio_transcript.delta", delta: cut }]); await p.evaluate(() => { G.audioSamples = 30000; G.outPeak = 0.2; }); await p.fire([{ type: "response.done", response: { status: "cancelled" } }]); await p.waitForTimeout(3000);
  ok(/Collision: the app's line was cut off again: left for Ara to carry on/.test(await p.log()) && await p.evaluate(() => !G.forced), "a line cut twice was said a third time: " + (await p.log()).slice(-300));
  // 5. the app's line came as words only (1:47 PM call, Dec 13): it holds the floor until it is judged; Ara's "Saving that." is dropped and can't take its
  // place, so the phone's no-sound repair still asks for the line again
  const mute = "Opportunity created for Jerry. Say undo if that's wrong. The next step in the process to move Jerry to Cultivation is to log a substantive interaction. Do you want to do that now, yes or no?";
  await p.evaluate((mute) => { __sent.length = 0; G.asked = false; G.silentAgain = null; G.silentWait = null; SILENT_STILL_MS = 1200; SILENT_RESEND_MS = 3000; forceSay(mute, undefined, undefined, 0, true); }, mute);
  await p.waitForFunction(() => G.forced && __sent.some(s => /force_message/.test(s)), null, { timeout: 9000 }); await p.waitForTimeout(50);
  await p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: mute }, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(100);
  ok(await p.evaluate(() => floorHeld()), "a soundless app line didn't hold the floor");
  await p.fire([{ type: "response.created" }, audio, { type: "response.output_audio_transcript.delta", delta: "Saving that." }, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(100);
  ok(await p.evaluate((mute) => G.lastLine.text === mute, mute) && /Collision: Ara's "Saving that\." came while the app's line held the floor/.test(await p.log()), "Ara's filler took the soundless app line's place: " + (await p.log()).slice(-300));
  await p.waitForFunction(() => __sent.filter(s => /force_message/.test(s)).length >= 2, null, { timeout: 30000 }).catch(() => {});
  ok(/No sound for Ara's line in \d+ s: asked for it again, once/.test(await p.log()), "the soundless app line wasn't asked for again: " + (await p.log()).slice(-400));
  // its sounded copy, late and unasked, is the line itself: not a collision, it plays
  await p.waitForTimeout(300); await p.evaluate(() => { G.forced = null; G.pendingForce = null; }); /* the copy comes unasked, with no line of the app's in flight */
  await p.fire([{ type: "response.created" }]); ok(await p.evaluate(() => replyFate() === "over"), "an unasked reply over the app's soundless line wasn't held as a possible collision");
  await p.fire([audio, { type: "response.output_audio_transcript.delta", delta: "Opportunity created for Jerry." }]);
  ok(await p.evaluate(() => replyFate() !== "over" && replyFate() === "app") && /Not a collision after all: the reply is the app's own line/.test(await p.log()), "the app line's own late copy was dropped as a collision");
  await p.fire([audio, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(100);
  // 6. a short reply of Ara's taken for the scripted line by order ("Confirmed.", 1:46 PM call, Dec 13) is not the app's line: it holds no floor, the real line plays
  const save = "Contact saved for Jerry. Say undo if that's wrong. The next step in the process to move Jerry to Qualification is to create an opportunity. Do you want to do that now, yes or no?";
  await p.evaluate((save) => { __sent.length = 0; G.asked = false; G.forced = null; G.pendingForce = null; G.lateForced = null; G.resend = null; G.silentWait = null; forceSay(save, undefined, undefined, 0, true); }, save);
  await p.waitForFunction(() => G.forced && __sent.some(s => /force_message/.test(s)), null, { timeout: 9000 }); await p.waitForTimeout(50);
  await p.fire([{ type: "response.created" }, audio, audio, audio, audio, { type: "response.output_audio_transcript.delta", delta: "Confirmed." }]); await p.evaluate(() => { G.audioSamples = 30000; G.outPeak = 0.2; }); await p.fire([{ type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(100);
  ok(await p.evaluate(() => !floorHeld()), "Ara's \"Confirmed.\" held the floor as if it were the app's line");
  await p.fire([{ type: "response.created" }, audio, { type: "response.output_audio_transcript.delta", delta: save }]);
  ok(await p.evaluate(() => replyFate() !== "over"), "the app's real save line was dropped as a collision: " + (await p.log()).slice(-300));
  await p.fire([{ type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(100);
});
test("Carverhill's 3:47 PM call (Dec 13): a yes-or-no question the officer talks over stays open until answered; Ara's words with a refused save are never heard", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  const audio = { type: "response.output_audio.delta", delta: btoa(String.fromCharCode(...new Uint8Array(24000))) }; /* 0.5 s of sound */
  await p.evaluate(() => { window.__noAutoForce = true; G.audioEver = true; G.cancelAt = 0; smSend("Q_CLOSE"); });
  const q = "Contact saved for Kyle. The next step in the process to move Kyle to Qualification is to create an opportunity. Do you want to do that now, yes or no?";
  await p.evaluate((q) => { __sent.length = 0; G.asked = false; forceSay(q, undefined, undefined, 0, true); }, q);
  await p.waitForFunction(() => G.forced && __sent.some(s => /force_message/.test(s)), null, { timeout: 9000 }); await p.waitForTimeout(50);
  await p.fire([{ type: "response.created" }, ...Array(12).fill(audio), { type: "response.output_audio_transcript.delta", delta: q }]); /* 6 s of sound */
  await p.evaluate(() => { G.audioSamples = 144000; G.outPeak = 0.2; }); await p.fire([{ type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(150);
  // 1. a voice in the room and the officer's "Save it" start a second into the question: the speaker stops, the question stays open
  await p.fire([{ type: "input_audio_buffer.speech_started" }]);
  ok(await p.evaluate(() => questionNow() && /do that now, yes or no\?$/.test(questionNow().q) && !(playingLeft() > 0)) && /Talked over: the officer started speaking before the end of/.test(await p.log()), "the talked-over question wasn't kept open: " + (await p.log()).slice(-300));
  // 2. not an answer: Ara is asked to ask it again, in her words; a second copy of the same words doesn't ask twice
  await p.evaluate(() => { __sent.length = 0; }); await said(p, "Save it. Save it."); await p.waitForTimeout(300);
  ok(/Not an answer to the open question \("Save it\. Save it\."\): Ara asks it again \(1 of 2\)/.test(await p.log()), "the open question wasn't asked again after \"Save it\": " + (await p.log()).slice(-300));
  ok(await p.evaluate(() => [G.qGuide || "", ...__sent].some(s => /hasn't answered this question yet/.test(s) && /create an opportunity/.test(s))), "Ara wasn't given the open question to ask again"); /* sent with her next reply (guide) */
  await said(p, "Save it. Save it."); await p.waitForTimeout(200);
  ok(!/Ara asks it again \(2 of 2\)/.test(await p.log()), "a repeat of the same words asked the question twice");
  // 3. Ara's save_form with her "Saving Kyle now.": refused (already saved), her words dropped, and she isn't asked to say anything of her own
  await p.evaluate(() => { G.savedAt = Date.now() - 20000; G.savedLine = "Contact saved for Kyle"; G.lastBot = questionNow().line; G.lastBotAt = Date.now() - 3000; V = null; });
  await p.fire([{ type: "response.created" }, audio, { type: "response.output_audio_transcript.delta", delta: "Saving Kyle now." }, { type: "response.function_call_arguments.done", call_id: "k1", name: "save_form", arguments: JSON.stringify({ confirmed: true }) }]);
  await p.waitForTimeout(200);
  ok(/Ara's words with the refused save are dropped, not heard \("Saving Kyle now\."\)/.test(await p.log()) && await p.evaluate(() => G.muteResp === G.respSeq), "Ara's words with the refused save weren't dropped: " + (await p.log()).slice(-300));
  ok(await p.evaluate(() => __sent.some(s => /function_call_output/.test(s) && /The app has asked you separately to ask it again/.test(s))), "the refused save didn't point Ara at the open question");
  await p.fire([{ type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(100);
  // 4. "Are you there?": Ara says she's here and asks the open question, not her last line
  await p.evaluate(() => { __sent.length = 0; G.qGuide = ""; }); await said(p, "Are you there?"); await p.waitForTimeout(300);
  ok(await p.evaluate(() => [G.qGuide || "", ...__sent].some(s => /ask this question again/.test(s) && /create an opportunity/.test(s))), "\"Are you there?\" didn't bring the open question back: " + (await p.evaluate(() => __sent.slice(-3).join(" | ").slice(0, 400))));
  // 5. a yes answers it: the question is closed
  await p.waitForTimeout(100); await said(p, "Yes."); await p.waitForTimeout(200);
  ok(await p.evaluate(() => questionNow() === null) && /The officer answered the open question \(yes/.test(await p.log()), "a yes didn't close the talked-over question");
});
test("Carverhill's 4:23 PM call (Dec 13): a copy of the officer's yes cuts the app's question before any sound; the dropped reply isn't moving on, so the question is said again; an open question comes back after the officer asks something else", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  const audio = { type: "response.output_audio.delta", delta: btoa(String.fromCharCode(...new Uint8Array(24000))) }; /* 0.5 s of sound */
  await p.evaluate(() => { window.__noAutoForce = true; G.audioEver = true; G.cancelAt = 0; smSend("Q_CLOSE"); smSend("CUT_SAID", { line: null }); });
  const q = "Opportunity created for George. Say undo if that's wrong. The next step in the process to move George to Cultivation is to log a substantive interaction. Do you want to do that now, yes or no?";
  // 1. the app's question starts; the service's copy of "Yes." sets off a reply of Ara's that cuts the question off before any sound
  await p.evaluate((q) => { __sent.length = 0; G.asked = false; forceSay(q, undefined, undefined, 0, true); }, q);
  await p.waitForFunction(() => G.forced && __sent.some(s => /force_message/.test(s)), null, { timeout: 9000 }); await p.waitForTimeout(50);
  await p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: q }, { type: "response.done", response: { status: "cancelled" } }]); await p.waitForTimeout(100);
  await p.fire([{ type: "response.created" }, audio, { type: "response.output_audio_transcript.delta", delta: "Saving it." }, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(100);
  ok(/Collision: Ara's "Saving it\." came while the app's line held the floor/.test(await p.log()), "Ara's reply over the cut question wasn't dropped: " + (await p.log()).slice(-300));
  // 2. the dropped reply isn't the talk moving on: the cut question is said again, in full
  await p.waitForFunction(() => G.forced, null, { timeout: 8000 }).catch(() => {});
  ok(/Collision: the voice service cut the app's line off after 0\.0 s of sound: the app says it again, once/.test(await p.log()) && await p.evaluate((q) => G.forced && G.forced.text === q, q), "the cut question wasn't said again: " + (await p.log()).slice(-400));
  await p.fire([{ type: "response.created" }, ...Array(10).fill(audio), { type: "response.output_audio_transcript.delta", delta: q }]); await p.evaluate(() => { G.audioSamples = 120000; G.outPeak = 0.2; });
  await p.fire([{ type: "response.done", response: { status: "completed" } }]);
  // 3. heard to its end with no form open: the question is open; the officer asks something else; Ara answers and asks it again
  await p.waitForFunction(() => questionNow() && /log a substantive interaction/.test(questionNow().line), null, { timeout: 12000 }).catch(() => {});
  ok(await p.evaluate(() => !!questionNow()), "the heard question wasn't kept open");
  await p.evaluate(() => { __sent.length = 0; G.qGuide = ""; }); await said(p, "Did you save the prior form?"); await p.waitForTimeout(300);
  ok(/Not an answer to the open question \("Did you save the prior form\?"\): Ara asks it again \(1 of 2\)/.test(await p.log()) && await p.evaluate(() => [G.qGuide || "", ...__sent].some(s => /hasn't answered this question yet/.test(s) && /answer it in a sentence/.test(s) && /log a substantive interaction/.test(s))), "the open question didn't come back after the officer's question: " + (await p.log()).slice(-300));
  await p.waitForTimeout(4200); await said(p, "Yes."); await p.waitForTimeout(200);
  ok(await p.evaluate(() => questionNow() === null), "a yes didn't close the open question");
});
test("Said means heard (Oct 30): the A to E ranges count as read only once heard with sound; a late copy of an earlier answer doesn't stand the resend down", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  const audio = { type: "response.output_audio.delta", delta: btoa(String.fromCharCode(...new Uint8Array(24000))) }; /* 0.5 s of sound */
  await p.evaluate(() => { window.__noAutoForce = true; G.audioEver = true; G.rangesSaidAt = 0; SILENT_STILL_MS = 1200; SILENT_RESEND_MS = 3000; });
  const ranges = await p.evaluate(() => "What's Carver's capacity rating? " + CAP_RANGES);
  // 1. Carverhill's 4:50 PM call: "No." to the question before is transcribed three times; the ranges arrive as text only after the second copy
  await said(p, "No."); await p.waitForTimeout(200); await said(p, "No.");
  await p.fire([{ type: "response.created", response: { id: "r1" } }, { type: "response.output_audio_transcript.delta", delta: ranges }, { type: "response.done", response: { status: "completed" } }]);
  await p.waitForTimeout(300); await said(p, "No."); /* the third copy lands after the soundless line */
  ok(await p.evaluate(() => G.lastHeard && G.lastHeard.repeat === true), "the third copy of \"No.\" wasn't marked as a repeat: " + JSON.stringify(await p.evaluate(() => G.lastHeard)));
  await p.waitForTimeout(5800);
  ok(/\(no sound\) Ara's line may not have been heard: no voice audio/.test(await p.log()) && !/officer answered after it/.test(await p.log()) && /No sound for Ara's line in \d+ s: asked for it again, once/.test(await p.log()), "a soundless ranges line after a repeated answer wasn't asked for again: " + (await p.log()).slice(-400));
  ok(await p.evaluate(() => !G.rangesSaidAt && !rangesHeard()), "the ranges were marked as read with no sound (the Oct 30 bug)");
  ok(/A is \$250,000 and up/.test(await p.evaluate(() => rateQ("Carver"))), "the next rating question is the short form although the ranges were never heard: " + await p.evaluate(() => rateQ("Carver")));
  // 2. a new answer after the line would have finished stands the resend down
  await p.evaluate(() => { G.silentAgain = null; G.resend = null; });
  await p.fire([{ type: "response.created", response: { id: "r2" } }, { type: "response.output_audio_transcript.delta", delta: "Which campaign: National, or Idaho?" }, { type: "response.done", response: { status: "completed" } }]);
  await p.waitForTimeout(2300); await said(p, "National."); await p.waitForTimeout(5800); /* after the line would have finished playing (5:34 PM call, Oct 31: an answer before that can't be to this line) */
  ok(/officer answered after it: (not asked again|the resend stands down)/.test(await p.log()), "a new answer after the soundless line didn't stand the resend down: " + (await p.log()).slice(-300));
  // 3. the ranges heard with sound: now they count as read, and the next rating question is the short form; after two minutes the list is read again
  await p.fire([{ type: "response.created", response: { id: "r3" } }, audio, { type: "response.output_audio_transcript.delta", delta: ranges }]); await p.evaluate(() => { G.audioSamples = 30000; G.outPeak = 0.2; }); await p.fire([{ type: "response.done", response: { status: "completed" } }]);
  await p.waitForFunction(() => G.rangesSaidAt > 0, null, { timeout: 6000 }).catch(() => {}); /* the judgement runs 2 s after the queued sound has played */
  ok(await p.evaluate(() => G.rangesSaidAt > 0 && rangesHeard()), "the ranges heard with sound weren't marked as read: " + JSON.stringify(await p.evaluate(() => [G.lastLine, G.ctx && G.ctx.state])) + (await p.log()).slice(-300));
  ok(await p.evaluate(() => rateQ("Carver")) === "What's Carver's capacity rating, A to E?", "the rating question after the ranges were heard isn't the short form");
  ok(/A is \$250,000 and up/.test(await p.evaluate(() => { G.rangesSaidAt = Date.now() - RANGES_HEARD_MS - 1; return rateQ("Carver"); })), "the list isn't read again after two minutes");
  // 4. the capacity confirmation and the task-status confirmation are yes-or-no decisions
  await p.evaluate(() => { const c = S.contacts[0]; c.capacity = ""; save(); });
  const who = await p.evaluate(() => S.contacts[0].first + " " + S.contacts[0].last), first = who.split(" ")[0];
  await said(p, "Let's give " + first + " a B."); const r = await ara(p, "set_capacity_rating", { contact_name: who, rating: "B", confirmed: false });
  ok(r.ask_exactly === `Set ${first}'s capacity to B, $100,000 to $250,000, yes or no?`, "the rating confirmation isn't a yes-or-no decision: " + JSON.stringify(r));
});
test("Ara: after a reconnect the app says where the form stands and asks the pending question itself (an optional question, or the read-back waiting for a yes)", async (p) => {
  await signIn(p); await p.evaluate(() => { window.__reconnectBy = "app"; }); /* the app's own reconnect line (Settings "app"); Ara's route: the 5:34 PM call check */ await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await ara(p, "show_contact_draft", { first: "Nora", last: "Quist", email: "nora@example.org", mobile: "(555) 010-0188" });
  ok(await p.evaluate(() => V && V.opt && V.opt.cur === "capacity"), "the capacity question isn't pending after the required details");
  const forced = (n) => p.evaluate((n) => __sent.slice(n).map(s => JSON.parse(s)).filter(x => x.item && x.item.type === "force_message").map(x => x.item.content[0].text), n);
  const instr = (n) => p.evaluate((n) => __sent.slice(n).map(s => JSON.parse(s)).filter(x => x.type === "session.update" && x.session.instructions).map(x => x.session.instructions).join(" "), n);
  let n0 = await p.evaluate(() => __sent.length);
  await p.evaluate(() => { G.drops = 0; G.loudAt = 0; __ws.onclose({ code: 1006, reason: "" }); }); await p.waitForTimeout(1800);
  let f = await forced(n0), i = await instr(n0);
  ok(f.some(t => /^Sorry, I lost you for a moment\. We're on the new contact for Nora\. Next, Nora's capacity rating, which an opportunity needs\. (A is \$250,000 and up|A to E: which fits Nora)/.test(t)), "the pending optional question wasn't asked again by the app after the reconnect: " + JSON.stringify(f));
  ok(/Just now: The connection to the officer dropped[^]*The optional questions for the "New contact" form are at "Capacity rating" \(the earlier ones are done\); the app asks it again itself\./.test(i), "Ara's instructions don't say where the optional questions stand: " + i.slice(-500));
  ok(!(await p.evaluate((n) => __sent.slice(n).some(s => { const x = JSON.parse(s); return x.type === "response.create" && /Sorry, I lost you/.test(x.response.instructions || ""); }), n0)), "Ara was also asked to say the sorry line herself (a doubled turn)");
  // the read-back waiting for a yes is read again by the app
  await p.evaluate(() => { window.__noAutoForce = false; });
  await ara(p, "optional_fields", { step: "stop" }, 600);
  ok(await p.evaluate(() => !!(G.saveCheck && G.hands)), "the form wasn't read back and waiting for a yes");
  n0 = await p.evaluate(() => __sent.length);
  await p.evaluate(() => { G.drops = 0; G.loudAt = 0; __ws.onclose({ code: 1006, reason: "" }); }); await p.waitForTimeout(1800);
  f = await forced(n0); i = await instr(n0);
  ok(f.some(t => /^Sorry, I lost you for a moment\. We're on the new contact for Nora\. New contact: Nora Quist, email, nora@example\.org[^]*Yes to save, or no to change something\?$/.test(t)), "the read-back wasn't repeated by the app after the reconnect: " + JSON.stringify(f));
  ok(/has been read back in full and is waiting for the officer's yes to save it/.test(i), "Ara's instructions don't say the form is waiting for a yes: " + i.slice(-400));
  // a form with required fields still missing: Ara is guided as before, told what's still needed
  await p.evaluate(() => { V = null; G.saveCheck = null; __form("FORM_CLOSED"); renderOverlay && renderOverlay(); });
  await p.evaluate(() => { V = null; });
  await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy" });
  n0 = await p.evaluate(() => __sent.length);
  await p.evaluate(() => { G.drops = 0; G.loudAt = 0; __ws.onclose({ code: 1006, reason: "" }); }); await p.waitForTimeout(1800);
  ok(await p.evaluate((n) => __sent.slice(n).some(s => { const x = JSON.parse(s); return /Sorry, I lost you for a moment\. We're on the add planned ask for \w+\. (The entities: National has C3, C4 and Federal PAC|Which entity\\?|When is the planned ask date|Which campaign)/.test(s); }), n0), "a form with required fields missing wasn't asked its first required question after the reconnect");
});
test("Ara: a task named in full is found even when another task shares a word with it; the hands-free filter lists the saves to check; Ara's own answer isn't taken for a scripted line", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  // two tasks for Ruth sharing the word Ruth (Oct 25: "Record the pledge or gift from Joey" also matched "Follow up with Joey on the $50,000 ask")
  await p.evaluate(() => { const c = S.contacts.find(x => x.last === "Abernathy"); S.tasks.push({ id: "tk_a1", contactId: c.id, text: "Record the pledge or gift from Ruth", due: "2026-10-31" }, { id: "tk_a2", contactId: c.id, text: "Follow up with Ruth on the $50,000 ask", due: "2026-10-31" }); save(); });
  let r = await ara(p, "show_task_edit_draft", { contact_name: "Ruth Abernathy", which: "Follow up with Ruth on the $50,000 ask", due: "2026-11-20" });
  ok(!r.error && await p.evaluate(() => V && V.action === "editTask" && V.target.item.id === "tk_a2"), "the task named in full wasn't found: " + JSON.stringify(r));
  await p.evaluate(() => { V = null; document.getElementById("overlay").innerHTML = ""; });
  r = await ara(p, "show_task_edit_draft", { contact_name: "Ruth Abernathy", which: "record the pledge", due: "2026-11-24" });
  ok(!r.error && await p.evaluate(() => V && V.target.item.id === "tk_a1"), "a few words from the task didn't find it: " + JSON.stringify(r));
  await p.evaluate(() => { V = null; document.getElementById("overlay").innerHTML = ""; });
  r = await ara(p, "show_task_edit_draft", { contact_name: "Ruth Abernathy", which: "Ruth", due: "2026-11-24" });
  ok(r.error && /Which of Ruth Abernathy's tasks\?/.test(r.error), "a name alone picked a task: " + JSON.stringify(r));
  // the hands-free saves still to be checked (Oct 25: "read off all of the hands-free decisions that I made that I need to approve")
  await p.evaluate(() => { const c = S.contacts.find(x => x.last === "Abernathy"); S.history.unshift({ id: "h_hf1", contactId: c.id, text: "Capacity rated B ($100k to $250k)", hf: true, at: new Date().toISOString() }); save(); });
  r = await ara(p, "show_needs_attention", { filter: "hands_free" });
  ok(r.ok && r.count === 1 && r.items[0] === "Ruth Abernathy's capacity rated B ($100k to $250k)" && /checks them off on the phone/.test(r.status), "the hands-free filter didn't list the save to check: " + JSON.stringify(r));
  // a scripted line is pending; Ara answers on her own instead (Oct 25 6:04 PM: a read-back heard twice, 8 s apart)
  await p.evaluate(() => { window.__noAutoForce = true; forceSay("Edit task for Joe Paratore. Task: Meet 10/23; Due date: Nov 10. Shall I save it?"); });
  await p.waitForTimeout(300);
  const tell = (text) => p.evaluate((text) => { [{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: text }].forEach(e => __ws.onmessage({ data: JSON.stringify(e) })); G.audioSamples = 30000; __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "completed" } }) }); }, text);
  await tell("The weather is lovely today, isn't it, with the leaves turning.");
  let f = await p.evaluate(() => ({ pending: !!G.forced, started: G.forced && G.forced.started, late: !!G.lateForced, log: ACT.q.map(a => a.text).join(" | ") }));
  ok(f.pending && !f.started && !f.late && /Ara answered on her own while the scripted line was still to come/.test(f.log), "an unrelated answer was taken for the scripted line: " + JSON.stringify([f.pending, f.started, f.late]));
  await tell("Edit task for Joe Paratore. Task: Meet ten twenty three; Due date: Nov ten. Shall I save it?");
  f = await p.evaluate(() => ({ pending: !!G.forced, late: G.lateForced && G.lateForced.text, log: ACT.q.map(a => a.text).join(" | ") }));
  ok(!f.pending && /^Edit task for Joe Paratore/.test(f.late || "") && /Ara said the scripted line in her own words before it played: its late copy will be cut/.test(f.log), "Ara's own telling of the read-back wasn't recognised: " + JSON.stringify(f));
  const n0 = await p.evaluate(() => __sent.length);
  await p.evaluate(() => { [{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: "Edit task for Joe Paratore. Task: Meet 10/23; Due date: Nov 10. Shall I save it?" }].forEach(e => __ws.onmessage({ data: JSON.stringify(e) })); });
  await p.waitForTimeout(150);
  ok(await p.evaluate((n) => __sent.slice(n).some(x => JSON.parse(x).type === "response.cancel") && G.dropNext, n0), "the late scripted copy wasn't cut");
  await p.evaluate(() => __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "cancelled" } }) }));
});
test("Ara: optional fields one at a time, filled in by the app (rating, how met, texting and its source, flags)", async (p) => {
  await signIn(p);
  await said(p, "I've parked, I'll tap myself."); await ara(p, "set_hands_free", { on: false }); // this check is the tap flow; hands-free is on by default since Oct 25
  let r = await ara(p, "show_contact_draft", { first: "Jack", last: "Lantern", email: "jack@example.org", mobile: "(555) 010-0199" });
  ok(r.field === "capacity" && /which an opportunity needs/.test(r.ask_exactly || ""), "the rating wasn't asked first: " + JSON.stringify(r));
  r = await ara(p, "optional_fields", { step: "skip" });
  ok(r.choice === "saveOrOpt" && /^No problem\. That's everything the new contact form needs for Jack\. Save it, or add the optional details first\?$/.test(r.ask_exactly || ""), "skipping the rating didn't lead on to the save-or-details question: " + JSON.stringify(r)); // the policy's one question (Oct 28)
  r = await ara(p, "optional_fields", { step: "back", field: "the rating" });
  ok(r.field === "capacity" && /Sure, back to that\. First, Jack's capacity rating\./.test(r.ask_exactly) && /(under \$5,000\. Which fits Jack|A to E: which fits Jack), or move on\?$/.test(r.ask_exactly), "going back to the rating didn't ask it with its bands (or the short A to E form once the bands were said): " + JSON.stringify(r));
  r = await ara(p, "optional_fields", { step: "answer", value: "D" });
  ok((await p.inputValue("#f_capacity")) === "D" && r.field === "howMet" && /how you met Jack\. Fill it in, or move on\?/.test(r.ask_exactly), "the rating wasn't filled in, or How we met didn't come next");
  r = await ara(p, "optional_fields", { step: "answer", value: "In the pumpkin patch" });
  ok(/pumpkin patch/.test(await p.inputValue("#f_howMet")) && r.field === "permText", "How we met wasn't filled in, or texting didn't come next");
  r = await ara(p, "optional_fields", { step: "answer", value: "Yes, that's fine" });
  ok(await p.isChecked("#f_permText") && r.field === "permSource", "texting wasn't turned on, or its source wasn't asked next");
  r = await ara(p, "optional_fields", { step: "answer", value: "Move on." }); // said to a fill-in field, that means skip (Carverhill, Oct 25)
  ok(r.field === "flags" && /Most people are neither/.test(r.ask_exactly), "the flags question didn't come last");
  r = await ara(p, "optional_fields", { step: "answer", value: "maybe" });
  ok(r.ok === false && /didn't catch/.test(r.say), "an unclear answer wasn't asked again");
  r = await ara(p, "optional_fields", { step: "answer", value: "Neither" });
  ok(r.done && /tap "Save contact"/.test(r.status) && !(await p.isChecked("#f_ally")) && !(await p.isChecked("#f_dnc")), "the steps didn't finish by asking to tap Save contact");
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  const c = (await state(p)).contacts.find(c => c.first === "Jack");
  ok(c && c.capacity === "D" && c.permText === true && /pumpkin/.test(c.howMet), "the answers weren't saved with the contact");
});
test("Ara: a new opportunity's optional fields understand \"the C-3\" and \"one hundred thousand\", and ask the campaign when there's a choice", async (p) => {
  await signIn(p);
  const who = "Noor Haddad";
  let r = await ara(p, "show_contact_draft", { first: "Noor", last: "Haddad", email: "noor@example.org" });
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  await p.evaluate(() => { S.contacts.find(c => c.first === "Noor").capacity = "B"; save(); render(); });
  r = await ara(p, "show_opportunity_draft", { contact_name: who });
  r = await ara(p, "optional_fields", { step: "start" });
  ok(r.field === "fund", "the first question wasn't the entity");
  r = await ara(p, "optional_fields", { step: "answer", value: "The C, the C-3." });
  ok(r.ok !== false && (await p.inputValue("#f_fund")) === "National C3", "\"The C, the C-3\" wasn't read as National C3: " + JSON.stringify(r).slice(0, 200));
  ok(/National campaign/.test(JSON.stringify(r)) && (await p.inputValue("#f_campaign")) === "National" && r.field === "potential", "the campaign wasn't filled in as National, or the amount didn't come next");
  r = await ara(p, "optional_fields", { step: "answer", value: "One hundred thousand." });
  ok(r.ok !== false && /100,000/.test(await p.inputValue("#f_potential")) && r.field === "notes", "\"One hundred thousand\" wasn't read as $100,000: " + JSON.stringify(r).slice(0, 200));
  const idaho = await p.evaluate(() => { optSet("fund", "Idaho PAC"); optSet("campaign", ""); return [optNext() && optNext().k, optParse("campaign", "the state one"), optParse("campaign", "National"), matchEntity("Idaho").hits.length, matchEntity("C.A. Federal PAC").hits.join()]; });
  ok(idaho[0] === "campaign" && idaho[1] === "Idaho" && idaho[2] === "National", "an Idaho entity didn't ask for its campaign: " + JSON.stringify(idaho));
  ok(idaho[3] === 2 && idaho[4] === "National Federal PAC", "entity matching is wrong: " + JSON.stringify(idaho));
  await p.evaluate(() => optSet("fund", "National C3"));
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  const o = (await state(p)).opps.find(o => o.name.startsWith(who.split(" ").slice(-1)[0]));
  ok(o && o.campaign === "National" && o.potential === 100000, "the opportunity wasn't saved with its campaign and amount: " + JSON.stringify(o && { c: o.campaign, p: o.potential }));
});
test("Ara: texting permitted said by the officer reaches a new contact's form even when Ara leaves it out", async (p) => {
  await signIn(p);
  await ara(p, "show_contact_draft", { first: "Ivy", last: "Moss", email: "ivy@example.org", mobile: "(555) 010-0177" });
  await said(p, "Sure, texting should be permitted.");
  await ara(p, "show_contact_draft", { first: "Ivy", last: "Moss", email: "ivy@example.org", mobile: "(555) 010-0177" });
  ok(await p.isChecked("#f_permText"), "texting permitted didn't reach the form");
});
test("Ara has a friendly personality and congratulates the officer when a pledge is recorded", async (p) => {
  await signIn(p);
  const who = await p.evaluate(() => { const S = window.__demo.state, o = S.opps.find(o => o.stage === "Ask Made") || S.opps.find(o => o.stage !== "Closed"); o.stage = "Ask Made"; const c = S.contacts.find(c => c.id === o.contactId); return c.first + " " + c.last; });
  const r = await ara(p, "show_pledge_draft", { contact_name: who, amount: 5000, fund: "National C3", confirmedBy: "Email", confirmedOn: "2026-10-22", firstDue: "2026-11-10" });
  ok(r.ok !== false, "the pledge draft did not open: " + JSON.stringify(r).slice(0, 160));
  const n = await p.evaluate(() => __sent.length);
  await p.tap("[data-act=save]"); await p.waitForTimeout(500);
  const sent = await p.evaluate((n) => __sent.slice(n).join(" "), n);
  ok(/force_message/.test(sent) && /Congrats! Pledge recorded/.test(sent), "the save line doesn't open with a congratulation: " + sent.slice(-300));  const instr = await p.evaluate(() => __sent.map(s => JSON.parse(s)).filter(e => e.type === "session.update" && e.session.instructions).map(e => e.session.instructions).pop());
  ok(/## Voice & Communication Style\n- Speak warmly and briefly/.test(instr) && /Friendly, upbeat and a little playful/.test(instr) && /Never joke about investors/.test(instr), "Ara has no personality section");
});
test("Ara: an interaction report keeps the spoken summary (new contact)", async (p) => {
  await signIn(p);
  await ara(p, "show_contact_draft", { first: "Jenny", last: "Arena", email: "jenny@example.org", mobile: "(555) 010-0123" });
  for (let i = 0; i < 3 && !(await p.isVisible("[data-act=save]")); i++) await p.waitForTimeout(200);
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  let r = await ara(p, "show_interaction_draft", { contact_name: "Jenny Arena", date: "2026-10-20", meetingType: "In person" });
  ok(/summary parameter/.test(r.status || r.next || ""), "Ara was not told where the summary goes: " + JSON.stringify(r));
  r = await ara(p, "show_interaction_draft", { contact_name: "Jenny Arena", date: "2026-10-20", meetingType: "In person", notes: "Met Jenny for coffee; she is keen on the Pennsylvania program.", substantive: true });
  const v = await p.inputValue("#f_summary");
  ok(/coffee/.test(v), "the spoken summary is not in the Summary field");
});
test("Ara: a planned ask takes a spoken date in any common form", async (p) => {
  await signIn(p);
  const y = new Date().getFullYear(), want = (m, d) => { let iso = `${y}-${m}-${d}`; if (iso < new Date().toISOString().slice(0, 10)) iso = `${y + 1}-${m}-${d}`; return iso; };
  for (const [said, iso] of [["December 1", want("12", "01")], ["12/15/2026", "2026-12-15"], ["2026-11-3", "2026-11-03"]]) {
    await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy", fund: "National C3", campaign: "National", plannedDate: said, amount: 50000 });
    ok((await p.inputValue("#f_plannedDate")) === iso, `"${said}" did not become ${iso}: got ${await p.inputValue("#f_plannedDate")}`);
    await p.tap("[data-act=close]"); await p.waitForTimeout(250);
  }
  await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy", fund: "National C3", campaign: "National", planned_ask_date: "2026-12-20", amount: 50000 });
  ok((await p.inputValue("#f_plannedDate")) === "2026-12-20", "a date sent under another name was dropped");
});
test("Ara: sets a capacity rating on a new contact (in the draft, any wording, or with set_capacity_rating)", async (p) => {
  await signIn(p);
  await said(p, "Add Lou Ng, lou@example.org, 555 010 0111.");
  await ara(p, "show_contact_draft", { first: "Lou", last: "Ng", email: "lou@example.org", mobile: "(555) 010-0111", capacity: "E" });
  ok(!(await p.inputValue("#f_capacity")), "a rating the officer never gave was kept");
  await said(p, "Give him a capacity of C.");
  await ara(p, "show_contact_draft", { first: "Lou", last: "Ng", capacity: "c · $25k to $100k" });
  ok((await p.inputValue("#f_capacity")) === "C", "a rating in other words was not set: " + await p.inputValue("#f_capacity"));
  await said(p, "Actually about 150 thousand.");
  await ara(p, "show_contact_draft", { first: "Lou", last: "Ng", capacity: "$150,000" });
  ok((await p.inputValue("#f_capacity")) === "B", "a dollar amount did not become B");
  const r = await ara(p, "set_capacity_rating", { contact_name: "Lou Ng", rating: "A", confirmed: true });
  ok(r.on_draft && (await p.inputValue("#f_capacity")) === "A", "set_capacity_rating did not reach the open New contact form");
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  ok((await state(p)).contacts.find(c => c.first === "Lou").capacity === "A", "the rating was not saved with the contact");
});
test("Ara: a spelled-out name the update missed is sent back to her to apply", async (p) => {
  await signIn(p);
  await said(p, "Add Katherine Hudson, katherine@example.org.");
  await ara(p, "show_contact_draft", { first: "Katherine", last: "Hudson", email: "katherine@example.org" });
  await said(p, "The last name is actually Tudzin. T U D Z I N.");
  const r = await ara(p, "show_contact_draft", { email: "katherine@example.org", ally: false, dnc: false });
  ok(/T U D Z I N/.test(r.status || "") && /spelled/.test(r.status), "the missed spelling was not flagged: " + JSON.stringify(r));
  await said(p, "The last name is actually Tudzin. T U D Z I N.");
  const r2 = await ara(p, "show_contact_draft", { last: "Tudzin" });
  ok(!/spelled out/.test(r2.status || "") && (await p.inputValue("#f_last")) === "Tudzin", "the applied spelling was still flagged or not on the form");
});
test("Ara: giving history and screens", async (p) => {
  await signIn(p);
  const g = await ara(p, "get_giving", { contact_name: "Ruth Abernathy" }); ok(g.ok !== false, "giving lookup failed: " + JSON.stringify(g).slice(0, 120));
  ok(await titleOf(p) === "Contact", "Ruth's record did not open");
  await ara(p, "show_screen", { screen: "opportunities" }); ok(await titleOf(p) === "Opportunities", "show_screen did not open Opportunities");
});
test("Ara answers what changed in the proof of concept, and passes a question she can't answer to the team", async (p) => {
  await signIn(p);
  const sent = await p.evaluate(() => __sent.map(s => JSON.parse(s)).filter(e => e.type === "session.update" && e.session.tools).at(-1).session);
  ok(sent.tools.some(t => t.name === "get_demo_changes") && sent.tools.some(t => t.name === "pass_question_to_team"), "Ara was not given the demo changes or pass-to-team tools");
  ok(/Shall I pass that to the project team\?/.test(sent.instructions), "Ara is not told to offer passing a question on");
  const c = await ara(p, "get_demo_changes", { topic: "confetti balloons" });
  ok(c.ok && c.total_changes > 100 && c.changes.length && /confetti/i.test(c.changes[0].change), "the change log lookup did not find the confetti change: " + JSON.stringify(c).slice(0, 160));
  const latest = await ara(p, "get_demo_changes", {}); ok(latest.ok && latest.changes.length === 8, "the latest changes were not returned");
  const q = await ara(p, "pass_question_to_team", { question: "Can the app show pledges by entity?" });
  ok(q.ok, "the question was not passed on: " + JSON.stringify(q)); await p.waitForTimeout(4400);
  const ev = (await p.evaluate(() => __logs)).flatMap(b => b.events.map(e => e.role + ": " + e.text));
  ok(ev.includes("question: Can the app show pledges by entity?"), "the question did not reach the activity log: " + ev.slice(-4).join(" | "));
});
test("Ara: reads contact and opportunity details, with who can change each field", async (p) => {
  await signIn(p);
  const elena = (await state(p)).contacts.find(c => c.first === "Elena");
  const d = await ara(p, "get_contact_details", { contact_name: "Elena Vasquez" });
  ok(d.ok && d.fields.email.value === (elena.email || "Not given"), "Elena's email was not returned: " + JSON.stringify(d).slice(0, 160));
  ok(/Chief Gift Officer/.test(d.fields.gift_officer.who_can_change), "gift officer change rule missing");
  const o = await ara(p, "get_opportunity_details", { contact_name: "Ken Ito" });
  ok(o.ok && o.fields.stage.value === "Ask Made", "Ken's stage was not returned: " + JSON.stringify(o).slice(0, 160));
  ok(/system/i.test(o.fields.stage.who_can_change) && /system/i.test(o.fields.asked_tile.who_can_change), "stage and Asked are not marked system-controlled");
  ok(o.fields.asks.value[0].planned_ask_date && await titleOf(p) !== "Contact", "planned ask date missing or opportunity did not open");
  const v = await ara(p, "get_opportunity_details", { contact_name: "Elena Vasquez" });
  ok(/You can edit a planned ask/.test(v.fields.asks.value[0].who_can_change), "a planned ask is not marked editable");
  const gap = await p.evaluate(async () => { const o = S.opps.find(x => x.contactId === S.contacts.find(c => c.first === "Elena").id); const keep = { fund: o.fund, campaign: o.campaign, potential: o.potential }; o.fund = null; o.campaign = null; o.potential = 0; window.__gapKeep = keep; return true; });
  const g = await ara(p, "get_opportunity_details", { contact_name: "Elena Vasquez" });
  ok(gap && g.fields.entity.value === g.fields.asks.value[0].entity && g.fields.campaign.value === g.fields.asks.value[0].campaign && g.fields.potential.value === "Not set", "a blank opportunity entity, campaign or potential isn't read from the planned ask / as Not set: " + JSON.stringify({ e: g.fields.entity.value, c: g.fields.campaign.value, p: g.fields.potential.value }));
  await p.evaluate(() => { const o = S.opps.find(x => x.contactId === S.contacts.find(c => c.first === "Elena").id); Object.assign(o, window.__gapKeep); save(); });
});
test("Ara's instructions stay short and the Process FAQ is looked up with get_process_faq", async (p) => {
  await signIn(p, "Alexandria Montgomery-Fitzwilliam"); /* a long officer name (Dec 9: "Sam" passed at 19,999 while Dana Rivera was 20,008) */
  const instr = await p.evaluate(() => __sent.map(s => JSON.parse(s)).filter(e => e.session && e.session.instructions).map(e => e.session.instructions).at(-1));
  ok(instr && instr.length < 19700, "instructions are " + (instr || "").length + " characters: keep 300 under 20,000 for longer dates and the officer's own contacts under Right now");
  ok(!/\nQ: /.test(instr) && /get_process_faq/.test(instr) && /Ally - Do Not Solicit/.test(instr), "the FAQ is still sent whole, or the topics are missing");
  let r = await ara(p, "get_process_faq", { question: "Who can clear the ally flag?" });
  ok(r.ok && /clear the Ally - Do Not Solicit flag/.test(r.answers[0].q), "FAQ lookup missed: " + JSON.stringify(r.answers && r.answers[0]));
  r = await ara(p, "get_process_faq", { question: "What are the status choices for a task?" });
  ok(r.ok && /status choices for a Task/.test(r.answers[0].q) && /To do, In progress, Waiting/.test(r.answers[0].a), "the task status FAQ entry is missing: " + JSON.stringify(r.answers && r.answers[0]));
  r = await ara(p, "get_process_faq", { question: "zebra xylophone" });
  ok(r.ok && !r.answers.length && /isn't covered|doesn't cover it/.test(r.say), "an unmatched question returned answers");
});
test("During a call, a save or a rule change refreshes Ara's instructions (a session update), never a message in the conversation", async (p) => {
  await signIn(p);
  const full = () => p.evaluate(() => __sent.map(s => JSON.parse(s)).filter(e => e.type === "session.update" && e.session && e.session.instructions).length);
  const msgs = () => p.evaluate(() => __sent.map(s => JSON.parse(s)).filter(e => e.item && e.item.type === "message").length);
  const f0 = await full(), m0 = await msgs();
  await ara(p, "show_task_draft", { contact_name: "Ruth Abernathy", text: "Send Ruth the board deck", due: "2026-11-30" });
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  const upd = await p.evaluate(() => __sent.map(s => JSON.parse(s)).filter(e => e.type === "session.update" && e.session && e.session.instructions).at(-1).session.instructions);
  ok(await full() === f0 + 1 && /Saved so far in this conversation: Task added/.test(upd), "the save did not refresh the Right now section");
  ok(await msgs() === m0, "the save was sent as a message in the conversation");
  await said(p, "I'm driving"); await p.waitForTimeout(900);
  ok(/HANDS-FREE MODE IS ON/.test(await p.evaluate(() => __sent.map(s => JSON.parse(s)).filter(e => e.type === "session.update" && e.session && e.session.instructions).at(-1).session.instructions)), "turning on hands-free did not send the new rules");
});
test("Voice commands: undo, start over, cancel and go back are carried out by the app", async (p) => {
  await signIn(p);
  await said(p, "Add Lou Ng."); await ara(p, "show_contact_draft", { first: "Lou", last: "Ng" });
  await said(p, "Email lou@example.org."); await ara(p, "show_contact_draft", { email: "lou@example.org" });
  await said(p, "Undo that."); await p.waitForTimeout(900);
  ok(!(await p.inputValue("#f_email")) && (await p.inputValue("#f_first")) === "Lou", "undo did not take back the last change");
  await said(p, "Start over"); await p.waitForTimeout(900);
  ok(!(await p.inputValue("#f_first")), "start over did not clear the form");
  await said(p, "Never mind."); await p.waitForTimeout(900);
  ok(!(await p.isVisible(".sheet")), "cancel did not close the form");
  await p.evaluate(() => window.__demo && 0); await tab(p, "Contacts"); await p.tap("text=Abernathy, Ruth"); await p.waitForTimeout(300);
  await said(p, "Go back."); await p.waitForTimeout(900);
  ok((await titleOf(p)) === "Contacts", "go back did not return to Contacts");
  const sent = await p.evaluate(() => __sent.map(s => JSON.parse(s)));
  const guided = sent.filter(e => e.type === "response.create" && e.response && e.response.instructions).map(e => e.response.instructions).join(" | ");
  const forced = sent.filter(e => e.item && e.item.type === "force_message").map(e => e.item.content[0].text).join(" | ");
  ok(/said "undo"/.test(guided) && /said "start over"/.test(guided), "Ara was not told what the app did: " + guided.slice(-300));
  ok(/Cancelled, nothing was saved/.test(forced) && /Back on Contacts\./.test(forced), "the cancel and go back lines weren't said by the app itself: " + forced);
  ok(!sent.some(e => e.item && e.item.type === "message" && /App notice/.test(e.item.content[0].text)), "an app notice was still sent as a message");
});
test("Voice commands: everyday ways of saying cancel or start over work, and Ara can close a form herself", async (p) => {
  await signIn(p);
  const open = async () => { await said(p, "Add Pat Lee."); await ara(p, "show_contact_draft", { first: "Pat", last: "Lee", email: "pat@example.org" }); };
  const closed = async (line) => { await open(); await said(p, line); await p.waitForTimeout(900); ok(!(await p.isVisible(".sheet")), `"${line}" did not close the form`); };
  for (const line of ["Let's cancel this contact.", "I don't want to do this anymore. Let's cancel.", "Can you clear my screen, please?", "Close this form.", "Okay, get rid of it."]) await closed(line);
  await open(); await said(p, "Cancel this contact and start a new one."); await p.waitForTimeout(900);
  ok((await p.isVisible(".sheet")) && !(await p.inputValue("#f_first")), "cancel-and-start-a-new-one did not clear the form");
  await said(p, "Never mind."); await p.waitForTimeout(900);
  await open(); await said(p, "Cancel Ken's pledge from last week."); await p.waitForTimeout(900);
  ok(await p.isVisible(".sheet"), "a sentence about something else was taken as cancel");
  const r = await ara(p, "close_form", { change: "close" });
  ok(!(await p.isVisible(".sheet")) && r.ok, "Ara could not close the form herself");
  const r2 = await ara(p, "close_form", { change: "close" });
  ok(!r2.ok, "close_form said ok with no form open");
});
test("Ara: a rating said while the contact's Edit form is open goes on the form, then saves with it", async (p) => {
  await signIn(p); await tab(p, "Contacts"); await p.tap("text=Ito, Ken"); await p.waitForTimeout(300);
  const before = (await state(p)).contacts.find(c => c.first === "Ken").capacity;
  await ara(p, "show_contact_edit_draft", { contact_name: "Ken" });
  await said(p, "How about let's take him to A.");
  const want = before === "A" ? "B" : "A";
  const r = await ara(p, "set_capacity_rating", { contact_name: "Ken", rating: want, confirmed: true });
  ok(r.on_draft && (await p.inputValue("#f_capacity")) === want, "the open Edit form did not show the new rating");
  ok((await state(p)).contacts.find(c => c.first === "Ken").capacity === before, "the rating was saved without the officer tapping Save");
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  ok((await state(p)).contacts.find(c => c.first === "Ken").capacity === want, "Save changes did not save the rating");
});


test("Ara: an interaction's summary is taken from the officer's answer when Ara never sends it; a misplaced next-step date is dropped; \"neither\" flags", async (p) => {
  await signIn(p);
  await ara(p, "show_interaction_draft", { contact_name: "Ken Ito", meetingType: "Phone call" });
  await p.evaluate(() => recent(botName(), "Date is October twenty-first now. What was the gist of the call?"));
  await said(p, "Uh, we talked about the alliance and how he liked our work");
  const r = await ara(p, "show_interaction_draft", { contact_name: "Ken Ito", date: "2026-10-21", meetingType: "Phone call", nextStep: "", nextDue: "2026-10-21" });
  ok(await p.inputValue("#f_summary") === "We talked about the alliance and how he liked our work.", "the officer's answer didn't become the summary");
  ok(!(r.still_needed || []).some(x => /summary/i.test(x)), "the summary was still listed as needed");
  ok(!(await p.inputValue("#f_nextDue").catch(() => "")), "the meeting date was kept as a next-step due date");
  await p.tap(".cb-end").catch(() => {});
  ok(await p.evaluate(() => JSON.stringify(optParse("flags", "neither Ally - Do Not Solicit nor Do Not Contact")) === JSON.stringify({ ally: false, dnc: false }) && optParse("flags", "Ally - Do Not Solicit").ally === true && optParse("flags", "No, that's none of those").dnc === false), "\"neither\" was read as both flags");
});


test("Ara: when Grok goes silent after the app asks for a reply, the app asks once more on a healthy line, then opens a fresh line; on a slow line it goes straight to a fresh line; Grok errors are logged", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  const creates = () => p.evaluate(() => __sent.filter(s => JSON.parse(s).type === "response.create").length);
  await p.fire([{ type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(100);
  await p.evaluate(() => notice("Ask the officer the next question."));
  const c0 = await creates(); await p.evaluate(() => { window.__ws0 = __ws; });
  await p.fire([{ type: "response.created" }, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(600);
  ok(await creates() === c0 + 1 && await p.evaluate(() => __ws === __ws0), "an empty reply on a healthy line was not asked for again");
  await p.fire([{ type: "error", error: { message: "Something broke upstream" } }]); await p.waitForTimeout(100);
  await p.fire([{ type: "response.created" }, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => __ws !== __ws0 && G.live), "a second silent reply did not open a fresh line");
  const q = await p.log();
  ok(/empty reply, asked again/.test(q) && /after asking again/.test(q) && /Reconnecting \(1\)/.test(q) && /Grok error: Something broke upstream/.test(q), "the silent replies, the reconnect or the Grok error were not logged");
  // a slow line: no asking again, a fresh line straight away
  await p.waitForFunction(() => G.status === "Listening", null, { timeout: 5000 });
  await p.evaluate(() => { const f = window.fetch; window.fetch = (u, o) => /ping=/.test(String(u)) ? new Promise(res => setTimeout(() => res(new Response("{}")), 2500)) : f(u, o); window.__ws1 = __ws; G.drops = 0; });
  await p.evaluate(() => notice("Ask the officer the next question."));
  const c1 = await creates();
  await p.fire([{ type: "response.created" }, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(4000);
  ok(await p.evaluate(() => __ws !== __ws1) && await creates() >= c1, "a silent reply on a slow line didn't go straight to a fresh line");
  ok(/on a slow line \(test request \d+ ms\): fresh line/.test(await p.log()), "the slow-line reconnect wasn't logged");
});
test("Ara: a dropped voice line reconnects and picks up where it left off; it keeps reconnecting past 3 tries, and only 10 minutes without a working line ends the call (warned at 8, last try announced)", async (p) => {
  await signIn(p); await p.evaluate(() => { window.__reconnectBy = "app"; }); /* the app's own reconnect line (Settings "app"); Ara's route: the 5:34 PM call check */ await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy" });
  await p.evaluate(() => recent(botName(), "Which entity is the ask for?"));
  await p.evaluate(() => { window.__ws0 = __ws; __ws.onclose({ code: 1006, reason: "" }); }); await p.waitForTimeout(1200);
  const back = await p.evaluate(() => ({ newLine: __ws !== __ws0, live: G.live, sorry: __sent.some(s => /Sorry, I lost you for a moment\. We're on the add planned ask for Ruth\. (Which entity|When is the planned ask date|Which campaign)/.test(s)) }));
  ok(back.newLine && back.live && back.sorry, "the dropped line wasn't reopened with the last question and the open form");
  ok(await p.evaluate(() => !!document.getElementById("draftForm")), "the planned ask form closed when the line dropped");
  await p.evaluate(() => { window.speechSynthesis.speak = (u) => { window.__spoke = u.text; }; }); // the phone's built-in speech must never be used (Oct 25: iOS "Stop audio recording?" dialog)
  // a fourth drop with the line heard from recently keeps reconnecting (Oct 25: a driveway dead spot took 4 tries and the call was hung up)
  await p.evaluate(() => { G.drops = 3; G.lastMsg = Date.now() - 20000; window.__ws1 = __ws; __ws.onclose({ code: 1006 }); }); await p.waitForTimeout(1200);
  const four = await p.evaluate(() => ({ live: G.live, drops: G.drops, log: ACT.q.map(a => a.text).join(" | ") }));
  ok(four.live && four.drops === 4 && /Reconnecting \(4\)/.test(four.log), "the fourth drop ended the call instead of reconnecting: " + JSON.stringify({ live: four.live, drops: four.drops }));
  // a new line that doesn't open (G.lastMsg is 0 while it opens) counts from when the service was last heard, not from the call's start (Oct 25 3:42 PM: gave up after one try)
  await p.evaluate(() => { G.t0 = Date.now() - 300000; G.lastMsg = 0; G.heardAt = Date.now() - 15000; reconnect("the line didn't open"); }); await p.waitForTimeout(600);
  ok(await p.evaluate(() => G.live && G.drops === 5), "a line that didn't open ended the call although the service was heard 15 s ago");
  await p.waitForFunction(() => window.__ws !== window.__ws1, null, { timeout: 12000 }); await p.waitForTimeout(300);
  // 5 minutes without a word (Carverhill, Oct 25: a 3-minute dead spot in the driveway outlasted the old 2-minute limit by 5 s)
  await p.evaluate(() => { G.lastMsg = Date.now() - 200000; __ws.onclose({ code: 1006 }); }); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => G.live), "3 minutes without a word ended the call; the limit is 10 minutes");
  await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 12000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { G.lastMsg = Date.now() - 400000; __ws.onclose({ code: 1006 }); }); await p.waitForTimeout(600);
  ok(await p.evaluate(() => G.live), "6.7 minutes without a word ended the call; the limit is 10 minutes (Carverhill, Oct 29; an 8-minute dead spot, Oct 28)");
  await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 12000 }); await p.waitForTimeout(300);
  // from 8 minutes the next "still trying" is the warning that it stops at 10; a try within 40 s of the limit is announced as the last, and the drop after it ends the call (Carverhill, Oct 29)
  await p.evaluate(() => { window.__said = []; window.sayLocal = (t, k, n) => { __said.push(k + ": " + (n || t)); return true; }; G.lastMsg = Date.now() - 500000; __sm.facts.downAt = Date.now() - 500000; __sm.send("LINE_DROP"); __sm.send("LINE_DOWN"); G.warnSaid = false; downSay("still"); downSay("still"); });
  ok(await p.evaluate(() => __said.length === 2 && /^warn: Still no signal/.test(__said[0]) && /^still: /.test(__said[1])), "at 8 minutes down the phone didn't warn once that it will hang up at 10: " + JSON.stringify(await p.evaluate(() => __said)));
  await p.evaluate(() => { __said.length = 0; G.lastMsg = Date.now() - 570000; __ws.onclose({ code: 1006 }); }); await p.waitForTimeout(800);
  ok(await p.evaluate(() => G.live && G.lastTry && __said.some(x => /^last: This is my last try/.test(x))), "a try 30 s before the limit wasn't announced as the last: " + JSON.stringify(await p.evaluate(() => [G.live, G.lastTry, __said])));
  await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 12000 }).catch(() => {}); await p.waitForTimeout(300);
  await p.evaluate(() => { G.lastMsg = Date.now() - 610000; __ws.onclose({ code: 1006 }); }); await p.waitForTimeout(1500);
  const out = await p.evaluate(() => ({ live: G.live, spoke: window.__spoke || "", log: ACT.q.map(a => a.text).join(" | ") + __logs.map(l => JSON.stringify(l)).join(" ") }));
  ok(!out.live && out.spoke === "", "after the tries ran out the call didn't end, or the phone's built-in speech was used (never allowed since Oct 25): " + out.spoke);
  ok(await p.isVisible("text=The voice service isn't answering"), "the screen doesn't say the voice service isn't answering");
  ok(/Voice line closed \(code 1006\)/.test(out.log) && /online/.test(out.log) && /unavailable after 10 minutes without a working line/.test(out.log) && /Conversation ended \(voice service unavailable\)/.test(out.log), "the drop, the connection reading or the reason the call ended weren't logged");
});
test("Ara: no reply at the first tick on a slow line gets a fresh line at once, and a new line that won't open gets a second line alongside", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { const f = window.fetch; window.__fetch0 = f; window.fetch = (u, o) => /ping=/.test(String(u)) ? new Promise((res, rej) => { const t = setTimeout(() => res(new Response("{}")), 2800); o && o.signal && o.signal.addEventListener("abort", () => { clearTimeout(t); rej(new Error("aborted")); }); }) : f(u, o); window.__ws1 = __ws; G.drops = 0; G.loudAt = 0; G.speechSince = 0; __busy(false); });
  await p.evaluate(() => notice("Ask the officer the next question."));
  // 4 s tick + 2.5 s line test + 1 s before the reconnect; the log line below proves it came from the early test, not the 10 s re-ask
  await p.waitForFunction(() => __ws !== __ws1, null, { timeout: 11000 }).catch(() => {});
  ok(await p.evaluate(() => __ws !== __ws1 && G.live), "no reply at the first tick on a slow line didn't get a fresh line before the 10 s re-ask");
  ok(/No reply started after 4 s on a slow line \(test request no answer in 2.5 s\): fresh line/.test(await p.log()), "the early slow-line check wasn't logged");
  // the next line hangs without opening: after 5 s a second one is tried alongside, and the first to open is kept
  await p.waitForFunction(() => G.status === "Listening", null, { timeout: 8000 });
  await p.evaluate(() => { window.fetch = window.__fetch0; window.__quietMic = true; const Orig = window.WebSocket; let n = 0;
    window.WebSocket = function (...a) { n++; if (n === 1) { const w = { readyState: 0, send() {}, close() { this.closed = true; } }; window.__hung = w; return w; } window.WebSocket = Orig; return new Orig(...a); };
    window.__ws2 = __ws; G.drops = 0; G.loudAt = 0; G.speechSince = 0; G.spokeInGap = false; G.lastHeard = null; __ws.onclose({ code: 1006, reason: "" }); });
  await p.waitForTimeout(8000);
  const st = await p.evaluate(() => ({ live: G.live, status: G.status, onSecond: G.ws === __ws && __ws !== __ws2, hungClosed: !!__hung.closed }));
  ok(st.live && st.status === "Listening" && st.onSecond && st.hungClosed, "a line that wouldn't open didn't get a second line alongside: " + JSON.stringify(st));
  const q = await p.log();
  ok(/trying a second line alongside/.test(q) && /\(the second line\)/.test(q), "the second line wasn't logged");
  // Oct 29: with no form open the app says the whole line itself (sorry + the open question); Ara is told not to say it again
  await p.waitForFunction(() => __sent.some(s => /force_message/.test(s) && s.includes("Sorry, I lost you")), null, { timeout: 6000 }).catch(() => {}); /* the sorry line waits for the state receipt, 3 s at most when the line never confirms (Oct 29) */
  const sorry = await p.evaluate(() => ({ forced: __sent.filter(s => /force_message/.test(s) && s.includes("Sorry, I lost you")).pop() || "", told: __sent.some(s => /don't say it or anything like it again/.test(s)), oneQ: __sent.some(s => /then ask just one question/.test(s)) }));
  ok(/Sorry, I lost you for a moment\. We hadn't started anything yet\. What would you like to do\?/.test(sorry.forced) && sorry.told && !sorry.oneQ, "after a drop with no form open the app didn't say the whole reconnect line itself: " + JSON.stringify(sorry).slice(0, 400));
});
test("Reconnect with no form open (Oct 29): the app says the sorry and the question itself, so Ara can't stop after the sorry", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  const lastForced = () => p.evaluate(() => __sent.map(s => { try { return JSON.parse(s); } catch (e) { return {}; } }).filter(e => e.item && e.item.type === "force_message").map(e => e.item.content[0].text).pop() || "");
  await p.evaluate(() => { window.__quietMic = true; window.__reconnectBy = "app"; }); /* the fake mic is loud: it would count as the officer talking while the line is down; app mode: this check is about the app's own lines (Ara mode is checked in 09, the 10:36 AM call) */
  const drop = async () => { await p.evaluate(() => { G.drops = 0; G.loudAt = 0; G.speechSince = 0; G.spokeInGap = false; __ws.onclose({ code: 1006, reason: "" }); }); await p.waitForFunction(() => G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(600); };
  // Ara had just asked a question and the officer hadn't answered: the line comes back with that question (the 9:45 AM call: Ara said only the sorry, then 12 s of dead air)
  await p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: "Billy is now in Cultivation. The next step is to add a planned ask. Do you want to do that now?" }, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(300);
  await drop();
  ok((await lastForced()) === "Sorry, I lost you for a moment. Billy is now in Cultivation. The next step is to add a planned ask. Do you want to do that now?" && /the app says Ara's whole last line again itself/.test(await p.log()), "Ara's whole last line wasn't said again by the app (Oct 29 10:05 AM call): " + (await lastForced()));
  // a second drop before the officer says anything (the real-line probe, Oct 29): the same question again, the sorry said once, not stacked
  await p.evaluate(() => { G.lastBot = "Sorry, I lost you for a moment. Billy is now in Cultivation. The next step is to add a planned ask. Do you want to do that now?"; G.lastBotAt = Date.now(); G.lastHeard = null; });
  await drop();
  ok((await lastForced()) === "Sorry, I lost you for a moment. Billy is now in Cultivation. The next step is to add a planned ask. Do you want to do that now?", "a second drop stacked the sorry: " + (await lastForced()));
  const instr = await p.evaluate(() => __sent.filter(s => /instructions/.test(s) && s.includes("Sorry, I lost you")).pop() || "");
  ok(/Carry on where you were/.test(instr) && /don't say it or anything like it again/.test(instr), "Ara wasn't told the app said the line: " + instr.slice(0, 300));
  // the officer had answered after Ara's last line and the app heard it, but Ara never replied (the 3:57 PM call, Oct 29): the whole line again, the answer the app heard, and Ara told to act on it
  await p.evaluate(() => { G.lastHeard = { text: "Yes, let's do it.", n: (G.heardN || 0) + 1, at: Date.now() }; window.__sentN = __sent.length; });
  await drop();
  ok((await lastForced()) === "Sorry, I lost you for a moment. Billy is now in Cultivation. The next step is to add a planned ask. Do you want to do that now? You said: \"Yes, let's do it\".", "the heard answer wasn't said back with the question: " + (await lastForced()));
  ok(await p.evaluate(() => __sent.slice(window.__sentN).some(s => /response\.create/.test(s) && /had already answered that question before the line dropped: \\"Yes, let's do it\\"/.test(s))), "Ara wasn't asked to act on the heard answer");
  // the officer talked while the line was down (nothing heard): the whole line again, and that the answer was lost
  await p.evaluate(() => { G.lastBot = "Billy is now in Cultivation. The next step is to add a planned ask. Do you want to do that now?"; G.lastBotAt = Date.now(); G.lastHeard = null; G.drops = 0; G.loudAt = 0; G.speechSince = 0; G.spokeInGap = false; __ws.onclose({ code: 1006, reason: "" }); G.spokeInGap = true; });
  await p.waitForFunction(() => G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(600);
  ok((await lastForced()) === "Sorry, I lost you for a moment. Billy is now in Cultivation. The next step is to add a planned ask. Do you want to do that now? I didn't catch your answer.", "words lost in the gap didn't get the whole line plus 'I didn't catch your answer': " + (await lastForced()));
  // the line went while the officer was still talking (speech started, never stopped): what was heard is a fragment, so the answer counts as lost (real-line run, Oct 29: "You said: Record the")
  await p.evaluate(() => { G.lastBot = "Billy is now in Cultivation. The next step is to add a planned ask. Do you want to do that now?"; G.lastBotAt = Date.now(); G.lastHeard = { text: "Record the", n: (G.heardN || 0) + 1, at: Date.now() }; __speech(true); });
  await drop();
  ok((await lastForced()) === "Sorry, I lost you for a moment. Billy is now in Cultivation. The next step is to add a planned ask. Do you want to do that now? I didn't catch your answer." && await p.evaluate(() => !officerSpeaking() && !G.cutMidSpeech), "a fragment heard as the line went was taken for the officer's answer: " + (await lastForced()));
  // the officer had spoken after a statement (no question): the app asks them to say it again
  await p.evaluate(() => { G.lastBot = "Noted, Billy's rating is C."; G.lastBotAt = Date.now(); G.lastHeard = { text: "Yes, let's do it.", n: (G.heardN || 0) + 1, at: Date.now() }; });
  await drop();
  ok((await lastForced()) === "Sorry, I lost you for a moment. Noted, Billy's rating is C. Then you started to say something. Can you repeat what you said?", "after a statement the app didn't say it again and ask for what the officer had started to say (Carverhill, 4:15 PM Oct 29): " + (await lastForced()));
  // nothing waiting: the open question
  await p.evaluate(() => { G.lastBot = "Noted."; G.lastBotAt = Date.now(); G.lastHeard = null; });
  await drop();
  ok((await lastForced()) === "Sorry, I lost you for a moment. We hadn't started anything yet. What would you like to do?", "with nothing waiting the app didn't say so and ask what to do: " + (await lastForced()));
});
test("Scripted line (Oct 29): nothing back 4 s after it gets \"Ara's taking a moment\" and a line test; a slow line gets a fresh one that says the line again", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__noAutoForce = true; window.__said = []; window.__cues = []; window.sayLocal = (t, k) => { __said.push(k + ": " + t); return true; }; window.cue = (k) => { __cues.push(k); };
    const f = window.fetch; window.__fetch0 = f; window.__pingMs = 200; window.fetch = (u, o) => /ping=/.test(String(u)) ? new Promise((res, rej) => { const t = setTimeout(() => res(new Response("{}")), window.__pingMs); o && o.signal && o.signal.addEventListener("abort", () => { clearTimeout(t); rej(new Error("aborted")); }); }) : f(u, o); window.__ws1 = __ws; G.drops = 0; G.loudAt = 0; G.speechSince = 0; __busy(false); G.slowSaid = false; });
  // a healthy line (test request 200 ms): the phone says the line once at 4 s, the line is kept, and the 8 s fallback still hands the words to Ara
  await p.evaluate(() => forceSay("Task added for Ruth. What's next?")); await p.waitForTimeout(4600);
  ok(await p.evaluate(() => __said.length === 1 && __said[0] === "slow: Ara's taking a moment." && __ws === __ws1 && G.forced && !G.forced.started), "4 s after a scripted line with nothing back the phone didn't say \"Ara's taking a moment.\" once and keep the healthy line: " + JSON.stringify(await p.evaluate(() => [__said, __ws === __ws1, !!G.forced])));
  ok(/Nothing back 4 s after a scripted line: the phone says Ara's taking a moment and tests the line/.test(await p.log()), "the 4 s check wasn't logged");
  await p.waitForTimeout(4000);
  ok(await p.evaluate(() => __ws === __ws1 && !G.forced && G.lateForced && G.lateForced.text === "Task added for Ruth. What's next?" && __said.length === 1), "on a healthy line the 8 s fallback didn't hand the line to Ara, or the phone spoke twice: " + JSON.stringify(await p.evaluate(() => [__said, !!G.forced, G.lateForced])));
  await p.evaluate(() => { __ws.onmessage({ data: JSON.stringify({ type: "response.created" }) }); __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "completed" } }) }); }); await p.waitForTimeout(300);
  // a slow line (the test request gets no answer in 2.5 s): a fresh line at about 6.5 s, which says the scripted line itself with "Sorry, I lost you for a moment"
  await p.evaluate(() => { window.__pingMs = 2800; window.__said = []; G.slowSaid = false; G.lateForced = null; G.cancelAt = 0; G.asked = false; G.qCreate = false; __busy(false); clearTimeout(G.askWatch); clearTimeout(G.tickWatch); G.askWatch = null; }); /* the fallback's own reply request is out of the way: this half is about the scripted line's check alone */
  const n = await p.evaluate(() => __sent.length);
  await p.evaluate(() => forceSay("Task added for Ruth. What's next?"));
  await p.waitForFunction(() => __ws !== __ws1, null, { timeout: 9000 }).catch(() => {});
  ok(await p.evaluate(() => __ws !== __ws1 && G.live), "a scripted line with nothing back on a slow line didn't get a fresh line before the 8 s fallback");
  ok(/Scripted line not started after 4 s on a slow line \(test request no answer in 2.5 s\): fresh line/.test(await p.log()), "the slow-line check after a scripted line wasn't logged: " + (await p.log()).slice(-900));
  await p.waitForFunction(() => G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(1200);
  const forced = await p.evaluate((n) => __sent.slice(n).map(s => { try { return JSON.parse(s); } catch (e) { return {}; } }).filter(e => e.item && e.item.type === "force_message").map(e => e.item.content[0].text), n);
  ok(forced.length === 2 && forced[1] === "Sorry, I lost you for a moment. Task added for Ruth. What's next?" && /the app says the scripted line the old line never started/.test(await p.log()), "the fresh line didn't say the scripted line the old one never started: " + JSON.stringify(forced));
  ok(await p.evaluate(() => __said.length >= 1 && __said[0] === "slow: Ara's taking a moment." && __said.slice(1).every(s => QUIET_LINES.some(q => s === ": " + q))), "the phone's line before the fresh line is wrong (the quiet clock may add its lines after it, Oct 30): " + JSON.stringify(await p.evaluate(() => __said)));
  // a slow web test on a line that answered after the scripted line went (9:30 PM call, Nov 1: the service was answering save_form first): no fresh line, the fallback stands
  await p.evaluate(() => { clearTimeout(G.forceTimer); clearTimeout(G.forceTick); G.forced = null; G.lateForced = null; G.pendingForce = null; G.slowSaid = false; G.cancelAt = 0; __busy(false); window.__ws2 = __ws; window.__said = []; });
  await p.evaluate(() => forceSay("Task added for Ruth. What's next?")); await p.waitForTimeout(500);
  await p.evaluate(() => { __ws.onmessage({ data: JSON.stringify({ type: "conversation.item.added", item: { type: "message" } }) }); }); await p.waitForTimeout(6000);
  ok(await p.evaluate(() => __ws === __ws2 && G.live), "a slow web test reconnected a voice line that had answered since the scripted line went: " + (await p.log()).slice(-600));
  ok(/The voice line answered \d+ s ago, after the scripted line went \(test request no answer in 2.5 s\): the line is kept, the fallback stands/.test(await p.log()), "the kept line wasn't logged: " + (await p.log()).slice(-600));
  await p.evaluate(() => { window.fetch = window.__fetch0; window.__noAutoForce = false; });
});
test("Scripted line (5:59 PM call, Oct 29): the app fills a pick-list from the answer; a reply with no sound in 6 s counts as not started; Ara's own question stands only within 12 s", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  // 1. the app asked the type, the officer answered, Grok's call leaves the type out: the app fills it from the answer
  await said(p, "Log an interaction with Ken Ito.");
  let r = await ara(p, "show_interaction_draft", { contact_name: "Ken Ito", date: "2026-10-28", summary: "We talked about the gala." });
  ok(/^Type: In person, Phone call, Video call, Event, Email\?$/.test(r.ask_exactly || ""), "the type question wasn't asked by the app: " + JSON.stringify(r));
  await p.waitForFunction(() => !G.forced, null, { timeout: 5000 }); await said(p, "In person."); await p.waitForTimeout(200);
  r = await ara(p, "show_interaction_draft", { contact_name: "Ken Ito", response: "Awaiting", summary: "" });
  ok((await p.inputValue("#f_meetingType")) === "In person" && /The app filled the type from the officer's answer to the question just asked/.test(await p.log()) && !/^Type:/.test(r.ask_exactly || ""), "the type the officer answered wasn't filled in by the app when Grok left it out: " + JSON.stringify(r).slice(0, 300) + " " + (await p.inputValue("#f_meetingType")));
  await p.waitForFunction(() => !G.forced, null, { timeout: 5000 }).catch(() => {});
  await p.evaluate(() => { window.__noAutoForce = true; window.__said = []; window.sayLocal = (t, k) => { __said.push(k + ": " + t); return true; }; window.cue = () => {}; G.forced = null; G.lateForced = null; G.slowSaid = false; G.bot = ""; G.lastBot = "";
    const f = window.fetch; window.__fetch0 = f; window.fetch = (u, o) => /ping=/.test(String(u)) ? new Promise((res) => setTimeout(() => res(new Response("{}")), 200)) : f(u, o); window.__ws1 = __ws; G.drops = 0; G.loudAt = 0; G.speechSince = 0; });
  // 2. the reply is created at once but no sound comes: 6 s later the phone says Ara's taking a moment, and the fallback hands the words to Ara 4 s after that
  await p.evaluate(() => { forceSay("Ask recorded for Charlie. Do you want to do that now, yes or no?"); __ws.onmessage({ data: JSON.stringify({ type: "response.created" }) }); });
  await p.waitForTimeout(4600);
  ok(await p.evaluate(() => __said.length === 0 && G.forced && G.forced.started), "the 4 s tick fired although the reply had started: " + JSON.stringify(await p.evaluate(() => __said)));
  await p.waitForTimeout(2000);
  ok(await p.evaluate(() => __said.length === 1 && __said[0] === "slow: Ara's taking a moment." && G.forced && !G.forced.started && __ws === __ws1) && /Scripted line's reply started but no sound in 6 s: treated as not started/.test(await p.log()), "a started reply with no sound for 6 s wasn't treated as not started: " + JSON.stringify(await p.evaluate(() => [__said, !!G.forced, G.forced && G.forced.started])));
  await p.waitForTimeout(4300);
  ok(await p.evaluate(() => !G.forced && G.lateForced && /Ask recorded for Charlie/.test(G.lateForced.text)), "the fallback didn't hand the silent line to Ara: " + JSON.stringify(await p.evaluate(() => [!!G.forced, G.lateForced])));
  await p.evaluate(() => { __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "completed" } }) }); G.lateForced = null; __said.length = 0; G.slowSaid = false; G.lastSoundAt = Date.now(); /* Ara spoke the handed-over line: without its sound the quiet clock, still waiting on her reply 5 s after step 2's line, spoke in the next 300 ms on some runs */ }); await p.waitForTimeout(300);
  // 3. sound within 6 s: the line counts as started, no tick
  await p.evaluate(() => { forceSay("Task added for Ruth. What's next?"); __ws.onmessage({ data: JSON.stringify({ type: "response.created" }) }); __ws.onmessage({ data: JSON.stringify({ type: "response.output_audio.delta", delta: btoa("\0".repeat(48000)) }) }); });
  for (let i = 0; i < 7; i++) { await p.waitForTimeout(950); await p.evaluate(() => __ws.onmessage({ data: JSON.stringify({ type: "response.output_audio.delta", delta: btoa("\0".repeat(48000)) }) })); } /* a second of her sound every second, as on a real line (a 2-sample first chunk left a gap of up to a second after step 2's 5 s quiet, so the quiet clock sometimes spoke first); her sound keeps coming, as on a real line: 5 s of silence mid-reply rightly gets the quiet clock's "Ara's taking a moment." (on and off since Oct 29) */
  ok(await p.evaluate(() => __said.length === 0 && G.forced && G.forced.started && G.forced.sound), "a line whose sound came was treated as not started: " + JSON.stringify(await p.evaluate(() => [__said, G.forced])));
  // 4. Ara asks her own question while the scripted line is 15 s old: the scripted line is news the officer hasn't heard, so it is not cut
  await p.evaluate(() => { G.forced.at = Date.now() - 15000; G.bot = "The read-back is still waiting on you. Shall I save it, yes or no?"; __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "completed" } }) }); }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => G.forced && !G.forced.started && !G.lateForced) && /Ara answered on her own while the scripted line was still to come/.test(await p.log()), "a stale question of Ara's cut a 15 s old scripted line: " + JSON.stringify(await p.evaluate(() => [!!G.forced, G.lateForced])));
  // and within 12 s: hers stands, the copy is cut (the 10:05 AM rule)
  await p.evaluate(() => { G.forced.at = Date.now() - 3000; G.forced.started = true; G.bot = "Which contact is this task for?"; __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "completed" } }) }); }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !G.forced && G.lateForced && G.lateForced.text === "Task added for Ruth. What's next?"), "two questions within 12 s: hers didn't stand: " + JSON.stringify(await p.evaluate(() => [!!G.forced, G.lateForced])));
  await p.evaluate(() => { G.lateForced = null; clearTimeout(G.forceTimer); window.fetch = window.__fetch0; window.__noAutoForce = false; });
});
test("Ara: sees opportunities closed this year, passes a question on after any yes, and hands-free read-backs skip long text", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  const snap = await p.evaluate(() => { const o = S.opps.find(x => x.stage !== "Closed"); o.stage = "Closed"; o.closed = "Won"; o.closedOn = todayISO(); return crmSnapshot(); });
  ok(/closed this year: Closed Won on /.test(snap), "Ara's records don't show opportunities closed this year");
  ok(await p.evaluate(() => /even when they ask for something else in the same breath: call pass_question_to_team first/.test(grokInstructions())), "Ara isn't told to pass a question on after a yes in other words");
  await ara(p, "show_interaction_draft", { contact_name: "Ken Ito", date: "2026-10-21", meetingType: "Phone call", summary: "Talked at length about the spring gala, the new wing and her new grandchild in Boise" });
  const rb = await p.evaluate(() => hfReadback());
  ok(/summary noted/.test(rb) && !/grandchild/.test(rb), "the hands-free read-back still reads out a long summary: " + rb);
  /* text of 12 words or fewer is read out, so it can be checked by ear, with no double full stop (Carverhill, Dec 16 2:35 PM ET) */
  await ara(p, "show_interaction_draft", { contact_name: "Ken Ito", summary: "Met at the gala." });
  const rb2 = await p.evaluate(() => hfReadback());
  ok(/summary, Met at the gala[,.]/.test(rb2) && !/\.\./.test(rb2), "a short summary wasn't read out: " + rb2);
});
test("Ara: a planned ask for an entity with a state campaign leaves the campaign blank so Ara asks for it", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  const r = await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy", fund: "Pennsylvania C4" });
  ok(await p.inputValue("#f_campaign") === "", "the campaign was filled in without asking");
  ok((r.still_needed || r.missing || []).some(x => /Campaign/.test(x) && /National or Pennsylvania/.test(x)), "Ara wasn't told to ask National or Pennsylvania");
});

test("Ara: a slow reply gets a soft tick, a doubled reply is cut off, readings time a test request, and a voice pass stays ready during a call", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.waitForFunction(() => G.live, null, { timeout: 8000 }); await p.evaluate(() => { G.hands = false; paintCall(); }); // this check starts in tap mode; hands-free is on by default since Oct 25
  await p.fire([{ type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(100);
  await p.evaluate(() => { window.__cues = []; window.__said = []; const c = cue; window.cue = (k) => { __cues.push(k); }; window.sayLocal = (t, k) => { __said.push(k + ": " + t); return true; }; });
  await p.evaluate(() => notice("Ask the officer the next question."));
  await p.waitForTimeout(4400);
  // Oct 27/28 (Carverhill): the first slow tick is the recorded "Ara's taking a moment.", not a beep; the beep only repeats after it
  ok(await p.evaluate(() => __said.includes("slow: Ara's taking a moment.") && !__cues.includes("wait")), "the first slow tick wasn't the spoken \"Ara's taking a moment.\": " + JSON.stringify(await p.evaluate(() => [__said, __cues])));
  await p.waitForTimeout(4200);
  ok(await p.evaluate(() => !__cues.includes("wait") && __said.length === 2 && __said[1] === ": Still waiting on Ara."), "after the spoken line the next tick wasn't the quiet clock's \"Still waiting on Ara.\" (Oct 30; a beep before): " + JSON.stringify(await p.evaluate(() => [__said, __cues])));
  // the first ask comes back empty, the app asks again, then both answers arrive: the second is cut off
  await p.fire([{ type: "response.created" }, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(600);
  await p.fire([{ type: "response.created" }, { type: "response.output_audio.delta", delta: "AAAA" }, { type: "response.output_audio_transcript.delta", delta: "Just to be sure?" }, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(200);
  const n = await p.evaluate(() => __sent.length);
  await p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: "Just to be sure again?" }, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(300);
  const cut = await p.evaluate((n) => ({ cancel: __sent.slice(n).some(s => JSON.parse(s).type === "response.cancel"), said: ACT.q.concat(__logs.flatMap(l => l.events || [l])).map(a => a.text).join(" | ") }), n);
  ok(cut.cancel && !/Just to be sure again/.test(cut.said) && /second answer to the same ask/.test(cut.said), "the doubled reply wasn't cut off");
  await p.evaluate(() => netLog("Reading")); await p.waitForTimeout(300);
  ok(/test request \d+ ms/.test(await p.evaluate(() => ACT.q.concat(__logs.flatMap(l => l.events || [l])).map(a => a.text).join(" | "))), "the reading didn't time a test request");
  await p.evaluate(() => { TOK.p = null; TOK.at = 0; prefetchToken(); }); await p.waitForTimeout(200);
  ok(await p.evaluate(() => G.live && !!TOK.p), "no voice pass was kept ready during the call");
});
test("Ara: \"he handed me the check\" records the ask as Accepted, and a new ask's response starts blank", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  const st = await state(p); const o = st.opps.find(x => x.stage === "Ask Planning"); const c = st.contacts.find(x => x.id === o.contactId);
  const who = c.first + " " + c.last;
  await ara(p, "show_ask_result_draft", { contact_name: who });
  ok(await p.inputValue("#f_response") === "", "the response started as " + await p.inputValue("#f_response"));
  await p.evaluate(() => recent(botName(), "What was his response?"));
  await said(p, "He was enthusiastic and he, uh, handed me the check for one hundred thousand dollars.");
  await ara(p, "show_ask_result_draft", { contact_name: who, summary: "Enthusiastic." });
  ok(await p.inputValue("#f_response") === "Accepted", "a check handed over wasn't read as Accepted");
});


test("Ara: an entity comes from the state the officer names, a rating is never invented, and the Cultivation decision is explained", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  const instr = await p.evaluate(() => __sent.map(s => JSON.parse(s)).filter(e => e.session && e.session.instructions).map(e => e.session.instructions).at(-1));
  ok(/Pennsylvania: Pennsylvania C4, Pennsylvania State PAC[;.]/.test(instr) && /Never name any other/.test(instr), "the entities by state aren't in Ara's instructions");
  await p.evaluate(() => { const c = S.contacts.find(x => x.first === "James"); S.opps = S.opps.filter(o => o.contactId !== c.id); c.capacity = c.capacity || "C"; save(); });
  // one entity in that state: filled in; several: exactly those are named
  await said(p, "Create an opportunity for James. Let's pick the New Hampshire entity.");
  let r = await ara(p, "show_opportunity_draft", { contact_name: "James Okafor" });
  ok((await p.inputValue("#f_fund")) === "New Hampshire C4", "the New Hampshire entity wasn't filled in from the state: " + JSON.stringify(r));
  await said(p, "Cancel."); await p.waitForTimeout(900);
  await said(p, "The North Dakota entity.");
  r = await ara(p, "show_opportunity_draft", { contact_name: "James Okafor" });
  ok(/named North Dakota, which has exactly these entities: North Dakota C4, North Dakota State PAC, North Dakota Federal PAC\. Ask which one of those, and name no other/.test(r.status || ""), "the North Dakota entities weren't listed exactly: " + JSON.stringify(r));
  await said(p, "Cancel."); await p.waitForTimeout(900);
  // a rating the officer never said is asked for, not proposed
  await said(p, "Let's take the next step for Ruth.");
  r = await ara(p, "set_capacity_rating", { contact_name: "Ruth Abernathy", rating: "A", confirmed: false });
  ok((r.ok === false || r.already) && (/What's Ruth's capacity rating\? A is \$250,000 and up/.test(r.ask_exactly || "") || (r.already && /already rated/.test(r.ask_exactly || ""))), "an invented rating wasn't turned into the question: " + JSON.stringify(r));
  await said(p, "Let's do C.");
  r = await ara(p, "set_capacity_rating", { contact_name: "Ruth Abernathy", rating: "C", confirmed: false });
  ok(r.ok && /^Set Ruth's capacity to C, \$25,000 to \$100,000, yes or no\?$/.test(r.ask_exactly || ""), "a rating the officer did say wasn't confirmed as a yes-or-no decision with the letter and the range (Oct 30): " + JSON.stringify(r));
  // the Cultivation read-back opens with what the decision means
  await p.evaluate(() => { const c = S.contacts.find(x => x.first === "James"); S.opps = S.opps.filter(o => o.contactId !== c.id); c.capacity = "C"; S.opps.unshift({ id: "o_cult", contactId: c.id, name: "Okafor, James - 2026", stage: "Qualification", asks: [], fund: "Idaho C4", campaign: "Idaho", officer: OFFICER, participants: "", createdOn: todayISO() }); S.interactions.unshift({ id: "i_cult", contactId: c.id, date: todayISO(), type: "In person", summary: "Good talk.", substantive: true, kind: "interaction" }); save(); });
  await said(p, "I'm driving"); await p.waitForTimeout(900); await said(p, "Move James to Cultivation.");
  r = await ara(p, "show_cultivation_decision", { contact_name: "James Okafor", decision: "Move to Cultivation" });
  ok(/^Move James to Cultivation\? That means you, as the gift officer, believe they're ready to be pursued for a gift\. Yes to save, or no to change something\?$/.test(r.read_back || ""), "the Cultivation read-back isn't the decision with its meaning and the save question (Oct 29): " + JSON.stringify(r));
  await said(p, "Yes.");
  r = await ara(p, "save_form", { confirmed: true });
  ok(r.saved && /^James is now in Cultivation\. (Say undo if that's wrong\. )?The next step in the process to move James to Ask Planning is to add a planned ask\. Do you want to do that now, yes or no\?$/.test(r.ask_exactly || r.said || ""), "the Cultivation save line isn't \"James is now in Cultivation\": " + JSON.stringify(r));
  // a deferral reads back and saves as what it is
  await p.evaluate(() => { const c = S.contacts.find(x => x.first === "James"); const o = S.opps.find(o => o.id === "o_cult"); o.stage = "Qualification"; G.lastSaved = null; });
  await said(p, "Let's defer James's move, he's travelling until the new year, reconsider on January 15th.");
  r = await ara(p, "show_cultivation_decision", { contact_name: "James Okafor", decision: "Defer", reason: "Travelling until the new year", reconsiderOn: "2027-01-15" });
  ok(/^Defer James's move to Cultivation, reason: Travelling until the new year, reconsider on January 15, 2027\. Yes to save, or no to change something\?$/.test(r.read_back || ""), "the deferral read-back: " + JSON.stringify(r));
  await said(p, "Yes.");
  r = await ara(p, "save_form", { confirmed: true });
  ok(r.saved && /^James's move to Cultivation is deferred until January 15, 2027\. /.test(r.ask_exactly || ""), "the deferral save line: " + JSON.stringify(r));
});
test("Carverhill's Bugs call (Oct 28): \"in-person\" is in person; \"a follow-up in seven days\" keeps the date the officer gave; a three-word echo isn't the scripted line; a replayed tool call after a pick-up isn't done twice", async (p) => {
  await signIn(p);
  await p.waitForFunction(() => G.live, null, { timeout: 8000 }); await p.evaluate(() => { G.hands = false; paintCall(); });
  await p.evaluate(() => { const S = window.__demo.state, o = S.opps.find(x => x.stage !== "Closed"); o.stage = "Ask Planning"; o.asks = [{ fund: "National C3", campaign: "National", amount: 50000, askType: "Outright", status: "Planned", plannedDate: "2026-10-28" }]; delete o.pledge; S.tasks = S.tasks.filter(t => t.oppId !== o.id); window.__who = (() => { const c = S.contacts.find(c => c.id === o.contactId); return [c.first + " " + c.last, c.first]; })(); });
  const [name, first] = await p.evaluate(() => window.__who);
  await said(p, `Let's record the ask for ${name}.`);
  let r = await ara(p, "show_ask_result_draft", { contact_name: name, date: "2026-10-28" });
  await said(p, "In-person.");
  r = await ara(p, "show_ask_result_draft", { contact_name: name, date: "2026-10-28", meetingType: "In person" });
  let d = await p.evaluate(() => V.data);
  ok(d.meetingType === "In person" && !/Left out/.test(r.status || ""), "\"In-person.\" (with the hyphen) was not taken as the type: " + JSON.stringify({ type: d.meetingType, status: r.status }));
  await said(p, "He's going to think about it and talk to his wife.");
  r = await ara(p, "show_ask_result_draft", { contact_name: name, date: "2026-10-28", meetingType: "In person", response: "Awaiting", summary: "He needs to talk to his wife about it." });
  const in14 = (() => { const d = new Date(); d.setDate(d.getDate() + 14); return d.toLocaleDateString("en-US", { month: "long", day: "numeric" }); })(); /* the month in full, as the voice gets it (Dec 7). Not a fixed date: the check ran past midnight UTC once (Oct 29) */
  ok(new RegExp("due in 14 days, on " + in14).test(r.ask_exactly || ""), "the suggestion didn't offer 14 days when no date was given: " + JSON.stringify(r));
  await said(p, "How about if it's a follow-up in seven days?");
  r = await ara(p, "show_ask_result_draft", { contact_name: name, date: "2026-10-28", meetingType: "In person", response: "Awaiting", summary: "He needs to talk to his wife about it.", nextDue: "2026-11-04" });
  d = await p.evaluate(() => V.data);
  ok(d.nextDue === "2026-11-04" && !/Left out/.test(r.status || "") && /due on November 4 as you said/.test(r.ask_exactly || ""), "the officer's seven days was dropped or the suggestion ignored it: " + JSON.stringify({ due: d.nextDue, r }));
  await said(p, "Yes, use that.");
  r = await ara(p, "show_ask_result_draft", { contact_name: name, date: "2026-10-28", meetingType: "In person", response: "Awaiting", summary: "He needs to talk to his wife about it.", nextStep: `Follow up with ${first} to get an answer on the ask`, nextDue: "2026-11-04" });
  d = await p.evaluate(() => V.data);
  ok(d.nextDue === "2026-11-04" && d.nextStep === `Follow up with ${first} to get an answer on the ask` && !r.still_needed, "the yes didn't keep the task with the officer's date: " + JSON.stringify({ step: d.nextStep, due: d.nextDue, still: r.still_needed }));
  // a short echo of the officer ("For the date.") shares words with the read-back but isn't Ara saying it: the scripted line stays pending
  await p.evaluate(() => { window.__noAutoForce = true; forceSay("Interaction report, the ask for Bugs Bunny. Date: Oct 28, today; Type: In person; Amount asked: $50,000; Response: Awaiting; Next step due: Nov 4. Shall I save it?"); });
  await p.waitForTimeout(300);
  await p.evaluate(() => { [{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: "For the date." }].forEach(e => __ws.onmessage({ data: JSON.stringify(e) })); G.audioSamples = 30000; __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "completed" } }) }); });
  const f = await p.evaluate(() => ({ pending: !!G.forced, late: !!G.lateForced, log: ACT.q.map(a => a.text).join(" | ") }));
  ok(f.pending && !f.late && /Ara answered on her own while the scripted line was still to come/.test(f.log), "a three-word echo was taken for the scripted read-back (its real telling would then be cut): " + JSON.stringify(f));
  await p.evaluate(() => { G.forced = null; G.lateForced = null; window.__noAutoForce = false; });
  // the voice service replays its last tool call when the conversation is picked up after a drop: the same call, identical, is not done again
  await p.evaluate(() => { G.resumedAt = Date.now(); G.resumedHeardN = G.heardN || 0; }); /* nothing said yet on the new line */
  r = await ara(p, "show_ask_result_draft", { contact_name: name, date: "2026-10-28", meetingType: "In person", response: "Awaiting", summary: "He needs to talk to his wife about it.", nextStep: `Follow up with ${first} to get an answer on the ask`, nextDue: "2026-11-04" });
  ok(r.ok === false && /already handled before the line dropped/.test(r.error || "") && /Every required field of the "Interaction report · the ask" form is in|form has been read back|still needs/.test(r.error || ""), "the replayed call wasn't refused with where the form stands: " + JSON.stringify(r));
  ok(/Guard: tool call replayed after a pickup/.test(await p.evaluate(() => ACT.q.map(a => a.text).join(" | "))), "the replay wasn't logged");
  await p.evaluate(() => { G.resumedAt = 0; });
  r = await ara(p, "show_ask_result_draft", { contact_name: name, date: "2026-10-28", meetingType: "In person", response: "Awaiting", summary: "He needs to talk to his wife about it.", nextStep: `Follow up with ${first} to get an answer on the ask`, nextDue: "2026-11-04", amount: 50000 });
  ok(r.ok !== false, "a different call after the replay window was refused: " + JSON.stringify(r));
});
test("Ara: guidance sent while a scripted line is pending tells her not to say that line herself", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { __busy(true); forceSay("A scripted line."); guide("Answer the officer."); __busy(false); flushQueued(); });
  await p.waitForTimeout(300);
  const g = await p.evaluate(() => __sent.map(s => JSON.parse(s)).filter(e => e.type === "response.create" && e.response && e.response.instructions).map(e => e.response.instructions).pop() || "");
  ok(/don't say it or anything like it: "A scripted line\."/.test(g), "the guidance doesn't mention the pending scripted line: " + g);
});

test("Ara: a dead spot while reconnecting: the voice pass is tried again every few seconds instead of hanging, the phone says what's happening, and the line comes back", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  // Oct 25, 9:09 and 9:18 AM: the reconnect waited 89 s for a voice pass, then for ever; the officer heard nothing and had to end the call
  await p.evaluate(() => { window.__spoken = []; speechSynthesis.speak = (u) => __spoken.push(u.text); speechSynthesis.cancel = () => {}; TOK.p = null; TOK.at = 0;
    const f = window.fetch; window.__hang = true; window.fetch = (u, o) => (window.__hang && o && o.method === "POST" && /workers\.dev/.test(String(u)) && !/\/log/.test(String(u))) ? new Promise((_, rej) => { if (o.signal) o.signal.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError"))); }) : f(u, o); // a dead spot: the request never answers, only the app's own time limit ends it
    __ws.onclose({ code: 1006, reason: "" }); });
  await p.waitForTimeout(8500);
  const mid = await p.evaluate(() => ({ spoken: __spoken.slice(), status: G.status, live: G.live })); mid.log = await p.log();
  ok(mid.live && /^Reconnecting/.test(mid.status) && /No voice pass yet \(no answer in 6 s\): trying again in 2 s/.test(mid.log), "a hanging voice pass fetch wasn't given up on and tried again: " + mid.status + " " + mid.log.slice(-300));
  const saidLines = (log) => (log.match(/The phone said \((recording|phone's speech)\): "[^"]*"/g) || []).map(x => x.replace(/^[^"]*"/, "").replace(/"$/, ""));
  ok(saidLines(mid.log).join("|") === "The line dropped. Reconnecting you to Ara.", "the phone didn't say the line dropped at 5 s: " + JSON.stringify(saidLines(mid.log)));
  await p.waitForTimeout(5000);
  const s2 = saidLines(await p.log());
  ok(s2.length === 2 && s2[1] === "Still trying to reconnect.", "the phone didn't say it's still trying at 12 s: " + JSON.stringify(s2));
  await p.evaluate(() => { window.__hang = false; }); await p.waitForTimeout(4500);
  const end = await p.evaluate(() => ({ live: G.live, status: G.status, downAt: downAt(), timer: G.downTimer, spoken: __spoken.length })); end.log = await p.log();
  ok(end.live && end.status === "Listening" && /Voice pass fetched in \d+ ms/.test(end.log) && /Voice line open in/.test(end.log), "the line didn't come back once a voice pass could be fetched: " + end.status + " " + end.log.slice(-300));
  ok(!end.downAt && !end.timer && saidLines(end.log).join("|") === "The line dropped. Reconnecting you to Ara.|Still trying to reconnect.|You're back with Ara.", "the spoken reconnect lines didn't stop when the line came back, or the back line wasn't said: " + JSON.stringify(saidLines(end.log)));
  ok(/\(recording\)/.test(end.log), "the lines were not played as recordings through the call's own sound: " + end.log.slice(-400));
  // the still-trying lines come from the quiet clock: every 5 s of silence (Oct 30; until then every 10 s, every 30 s after a minute)
  ok(await p.evaluate(() => QUIET_MS === 5000 && typeof quietWatch === "function"), "the quiet clock isn't 5 s");
});
test("Ara: the quiet clock: during a 30 s outage the officer never hears more than 5 s of silence, and the recordings stop when the line is back", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { TOK.p = null; TOK.at = 0; const f = window.fetch; window.__hang = true; window.fetch = (u, o) => (window.__hang && o && o.method === "POST" && /workers\.dev/.test(String(u)) && !/\/log/.test(String(u))) ? new Promise((_, rej) => { if (o.signal) o.signal.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError"))); }) : f(u, o);
    window.__dropAt = Date.now(); __ws.onclose({ code: 1006, reason: "" }); });
  await p.waitForTimeout(30000);
  const out = await p.evaluate(() => { const rows = ACT.q.concat(__logs.flatMap(l => l.events || [l])).filter(a => /^The phone said/.test(a.text)).map(a => ({ at: Date.parse(a.at), text: a.text })).sort((a, b) => a.at - b.at);
    const t = rows.map(r => (r.at - window.__dropAt) / 1000), gaps = t.map((x, i) => i ? x - t[i - 1] : x); return { n: rows.length, first: t[0], maxGap: Math.max(0, ...gaps), texts: rows.map(r => r.text.replace(/^.*: /, "")), quiet: ACT.q.concat(__logs.flatMap(l => l.events || [l])).filter(a => /^Quiet for \d+ s while waiting on the line/.test(a.text)).length, status: G.status }; });
  ok(/^Reconnecting/.test(out.status) && out.n >= 4 && out.first <= 5.6 && out.maxGap <= 8.5, "the recordings didn't keep the silence under 5 s (start to start: the recording, up to 3 s, then 5 s, on a 1 s tick): " + JSON.stringify(out)); /* the dropped line at 5 s, then a still-trying line 5 s after each recording ends */
  ok(out.quiet >= 3 && out.texts.slice(1).every(x => /^"Still trying/.test(x)), "the quiet clock's lines weren't logged, or the wrong lines were said: " + JSON.stringify(out));
  await p.evaluate(() => { window.__hang = false; }); await p.waitForTimeout(4500);
  const saidN = () => p.evaluate(() => ACT.q.concat(__logs.flatMap(l => l.events || [l])).filter(a => /^The phone said/.test(a.text)).length); /* ACT.q is posted and emptied as the call goes: count the posted rows too */
  const back = await p.evaluate(() => ({ status: G.status, downAt: downAt(), waiting: waitingOn() })); back.said = await saidN();
  await p.waitForTimeout(6000);
  ok(back.status === "Listening" && !back.downAt && !back.waiting && await saidN() === back.said, "the quiet clock kept talking after the line came back: " + JSON.stringify(back) + " now " + await saidN());
});
test("Ara: a drop with no form open comes back to the person just worked on, and a rating said before the questions is taken", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  let r = await ara(p, "show_contact_draft", { first: "Nora", last: "Quist", email: "nora@example.org", mobile: "(555) 010-0188" });
  ok(r.field === "capacity", "the rating wasn't asked first: " + JSON.stringify(r));
  // the officer answers before the questions have started (Oct 25: "a capacity rating of C" got every option read out)
  await p.evaluate(() => { V.opt = null; __form("FORM_ASKING"); });
  r = await ara(p, "optional_fields", { step: "answer", value: "C" });
  ok((await p.inputValue("#f_capacity")) === "C" && r.field === "howMet" && /^Rating C is on the form\. Next field: how you met Nora/.test(r.ask_exactly || ""), "the rating said before the questions wasn't taken: " + JSON.stringify(r));
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  ok((await state(p)).contacts.find(c => c.first === "Nora").capacity === "C", "the contact didn't save with the rating");
  // the line drops with no form open: Ara carries on with Nora, never "anyone else" (Carverhill, Oct 25)
  await p.evaluate(() => { window.__ws0 = __ws; __ws.onclose({ code: 1006, reason: "" }); }); await p.waitForTimeout(1200);
  const line = await p.evaluate(() => ((G.justNow || {}).text || "")); /* Oct 29: the app says the line itself; what Ara is told is the Right now text */
  ok(/Carry on where you were/.test(line) && /Say "Sorry, I lost you for a moment\." with no other aside, then ask just one question/.test(line) && !/You were working on|Saved so far|last things said/.test(line), "the reconnect line rebuilds Ara's memory instead of letting her carry on (Oct 28): " + line.slice(0, 600)); /* Oct 30: Ara says the line herself (asked and checked), so the Right now text carries no line of the app's */
  ok(await p.evaluate(() => ACT.q.some(a => /Reconnected: Ara is asked to say where we were herself \((saved|last line|focus)\)/.test(a.text))), "the drop didn't go to Ara: " + await p.evaluate(() => ACT.q.slice(-4).map(a => a.text).join(" | ")));
});
test("Ara: Move to Cultivation is refused while the criteria are missing, by voice and at the save", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  await ara(p, "show_contact_draft", { first: "Vera", last: "Quill", email: "vera@example.org", capacity: "C" });
  for (let i = 0; i < 3 && !(await p.isVisible("[data-act=save]")); i++) await p.waitForTimeout(200);
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  await p.evaluate(() => { const c = S.contacts.find(x => x.first === "Vera"); S.opps.push({ id: "o_vq", contactId: c.id, name: "Quill, Vera - 2026", stage: "Qualification", asks: [], fund: "", campaign: "", officer: OFFICER, participants: "", createdOn: todayISO() }); save(); });
  const r = await ara(p, "show_cultivation_decision", { contact_name: "Vera Quill", decision: "Move to Cultivation" });
  ok(r.ok === false && /still needs .*a substantive interaction/.test(r.error || ""), "the move was offered without a substantive interaction: " + JSON.stringify(r));
  ok(!(await p.evaluate(() => !!document.getElementById("draftForm"))), "the Cultivation form opened anyway");
});
test("A voice pass refused by the key holder ends the call with the reason in the activity log and on screen", async (p) => {
  await signIn(p); await p.tap(".cb-end").catch(() => {}); await p.waitForTimeout(400);
  await p.evaluate(() => { TOK.p = null; TOK.t = 0; const f = window.fetch; window.fetch = (u, o) => /workers\.dev\/log/.test(String(u)) ? f(u, o) : Promise.resolve(new Response('{"error":"rate"}', { status: 429 })); });
  await p.tap("nav .micbtn"); await p.waitForTimeout(1500);
  ok(!(await p.evaluate(() => G.live)), "the call stayed live without a voice pass");
  ok(await p.isVisible("text=The voice service didn't answer (429)"), "the screen didn't name the refusal");
  await p.waitForTimeout(4600); const ends = (await p.evaluate(() => __logs)).flatMap(b => b.events.filter(e => e.role === "end").map(e => e.text));
  ok(ends.some(t => /couldn't start: service_429/.test(t)), "the end row doesn't carry the reason: " + ends.join(" | "));
});

test("OpenAI voice engine (Oct 27): the pass, the socket, the session shape, scripted lines by reply (one request at a time, no second copy), the replay after a drop", async (p) => {
  // the engine is chosen before the call: the pass is minted for it and the socket address, subprotocols and session body follow the provider table (preview/provider.js)
  await p.evaluate(() => { S.settings.provider = "openai"; save(); });
  await signIn(p);
  await p.waitForFunction(() => G.live, null, { timeout: 8000 });
  const url = await p.evaluate(() => __wsUrls[__wsUrls.length - 1]), protos = await p.evaluate(() => __wsProtos);
  ok(/^wss:\/\/api\.openai\.com\/v1\/realtime\?model=gpt-realtime-2\.1$/.test(url), "the socket isn't OpenAI's: " + url);
  ok(protos[0] === "realtime" && /^openai-insecure-api-key\.test-pass(-\d+)?$/.test(protos[1] || ""), "the subprotocols don't carry the pass: " + JSON.stringify(protos));
  const sess = await p.evaluate(() => __sent.map(s => JSON.parse(s)).filter(x => x.type === "session.update").map(x => x.session));
  ok(sess.length >= 1 && sess[0].type === "realtime" && sess[0].model === "gpt-realtime-2.1" && sess[0].audio.input.turn_detection.type === "server_vad" && sess[0].audio.input.transcription.model && sess[0].audio.output.voice === "marin" && sess[0].tools.length > 10 && sess[0].instructions.length > 1000, "the OpenAI session body is wrong: " + JSON.stringify(sess.map(x => ({ type: x.type, model: x.model, td: x.audio && x.audio.input && x.audio.input.turn_detection, tr: x.audio && x.audio.input && x.audio.input.transcription, voice: x.audio && x.audio.output && x.audio.output.voice, tools: x.tools && x.tools.length, il: x.instructions && x.instructions.length }))).slice(0, 600));
  ok(!sess.some(x => x.resumption || x.replace || x.keyterms), "xAI-only extras were sent to OpenAI: " + JSON.stringify(sess.map(x => Object.keys(x))));
  ok(!sess.some(x => x.instructions && !x.type), "a session update went out without the session type: " + JSON.stringify(sess.map(x => Object.keys(x))));
  // a scripted line: no force_message on this engine, so the assistant is asked in a reply of its own to say it word for word
  let n0 = await p.evaluate(() => __sent.length);
  await p.evaluate(() => { __busy(false); G.createAt = 0; forceSay("Contact saved for Nora."); }); // a free line: nothing asked for and not yet started
  await p.waitForTimeout(300);
  const sent = (n) => p.evaluate((n) => __sent.slice(n).map(s => JSON.parse(s)), n);
  let out = await sent(n0);
  ok(!out.some(x => x.item && x.item.type === "force_message"), "a force_message was sent to OpenAI");
  ok(out.some(x => x.type === "response.create" && /word for word[^]*"Contact saved for Nora\."/.test(x.response.instructions || "")), "the scripted line wasn't asked for by reply: " + JSON.stringify(out).slice(0, 300));
  // the assistant says it in its own words: accepted as said, no late copy expected
  await p.evaluate(() => { __ws.onmessage({ data: JSON.stringify({ type: "response.created" }) }); __ws.onmessage({ data: JSON.stringify({ type: "response.output_audio_transcript.delta", delta: "Okay, contact saved for Nora, all set." }) }); __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "completed" } }) }); });
  await p.waitForTimeout(200);
  ok(await p.evaluate(() => !G.forced && !G.lateForced && G.lastForcedText === "Contact saved for Nora."), "the line said in the assistant's own words wasn't taken as said: " + JSON.stringify(await p.evaluate(() => ({ forced: G.forced, late: G.lateForced }))));
  // one reply request at a time (run 1, Oct 27: "conversation_already_has_active_response" six times): the second waits for the first to finish
  const creates = (n) => p.evaluate((n) => __sent.slice(n).map(s => JSON.parse(s)).filter(x => x.type === "response.create"), n);
  n0 = await p.evaluate(() => __sent.length);
  await p.evaluate(() => { __busy(false); G.createAt = 0; askReply("first guidance"); askReply("second guidance"); });
  await p.waitForTimeout(900); // the engine can take over half a second to report the first reply started: the second still waits
  ok((await creates(n0)).length === 1, "two reply requests went out at once: " + JSON.stringify(await creates(n0)).slice(0, 200));
  await p.evaluate(() => { __ws.onmessage({ data: JSON.stringify({ type: "response.created" }) }); __ws.onmessage({ data: JSON.stringify({ type: "response.output_audio_transcript.delta", delta: "Sure." }) }); __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "completed" } }) }); });
  await p.waitForTimeout(400);
  let cr = await creates(n0);
  ok(cr.length === 2 && /second guidance/.test(cr[1].response.instructions || ""), "the held request didn't go out after the reply finished: " + JSON.stringify(cr).slice(0, 300));
  // a refused request goes again after the running reply, not lost
  n0 = await p.evaluate(() => __sent.length);
  await p.evaluate(() => { __ws.onmessage({ data: JSON.stringify({ type: "response.created" }) }); __ws.onmessage({ data: JSON.stringify({ type: "error", error: { type: "invalid_request_error", code: "conversation_already_has_active_response", message: "Conversation already has an active response in progress" } }) }); });
  await p.waitForTimeout(100);
  ok((await creates(n0)).length === 0, "a request went out while the engine said one was running");
  await p.evaluate(() => { __ws.onmessage({ data: JSON.stringify({ type: "response.output_audio_transcript.delta", delta: "One moment." }) }); __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "completed" } }) }); });
  await p.waitForTimeout(400);
  ok((await creates(n0)).length === 1, "the refused request wasn't sent again after the running reply: " + JSON.stringify(await creates(n0)).slice(0, 200));
  ok(!(await p.evaluate(() => VLOG)).some(l => /Grok error/.test(l)), "the refusal was logged as an engine error");
  // a finished reply with no words is silence, not a dead line: asked again with the officer's words, and never a fresh line for it
  await said(p, "Move on.");
  await p.waitForTimeout(200);
  const urlsBefore = await p.evaluate(() => __wsUrls.length), dropsBefore = await p.evaluate(() => G.drops);
  n0 = await p.evaluate(() => __sent.length);
  const emptyReply = () => p.evaluate(() => { G.asked = true; __ws.onmessage({ data: JSON.stringify({ type: "response.created" }) }); __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "completed" } }) }); });
  await emptyReply(); await p.waitForTimeout(700);
  cr = await creates(n0);
  ok(cr.length === 1 && /The officer just said: "Move on\."/.test(cr[0].response.instructions || ""), "an empty reply wasn't asked again with the officer's words: " + JSON.stringify(cr).slice(0, 300));
  await emptyReply(); await p.waitForTimeout(1500);
  ok((await p.evaluate(() => __wsUrls.length)) === urlsBefore && (await p.evaluate(() => G.drops)) === dropsBefore && (await p.evaluate(() => G.live)) === true, "a second empty reply opened a fresh line");
  ok((await p.evaluate(() => VLOG.join("\n"))).includes("had no words twice"), "the second empty reply wasn't logged as waiting for the officer");
  // a scripted line is a reply request too: it waits while another request is pending (run 2, Oct 27: the line's request raced the tool-result request and was refused)
  n0 = await p.evaluate(() => __sent.length);
  await p.evaluate(() => { __busy(false); G.createAt = 0; G.lastBot = ""; askReply("tool guidance"); forceSay("What's the first name?"); });
  await p.waitForTimeout(300);
  cr = await creates(n0);
  ok(cr.length === 1 && /tool guidance/.test(cr[0].response.instructions || ""), "the scripted line's request went out while the tool-result request was pending: " + JSON.stringify(cr).slice(0, 300));
  // the engine answers the tool result with the question itself: the scripted copy is dropped, not said a second time
  await p.evaluate(() => { __ws.onmessage({ data: JSON.stringify({ type: "response.created" }) }); __ws.onmessage({ data: JSON.stringify({ type: "response.output_audio_transcript.delta", delta: "What's the first name?" }) }); __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "completed" } }) }); });
  await p.waitForTimeout(600);
  cr = await creates(n0);
  ok(cr.length === 1 && !(await p.evaluate(() => G.forced || G.pendingForce)), "the question the engine had just asked was sent again as a scripted line: " + JSON.stringify(cr).slice(0, 300));
  ok((await p.evaluate(() => VLOG.join("\n"))).includes("scripted line already said"), "the dropped copy wasn't logged");
  // a scripted line refused because a reply was running goes again as a scripted line after it, not as a plain reply
  n0 = await p.evaluate(() => __sent.length);
  await p.evaluate(() => { __busy(false); G.createAt = 0; G.lastBot = ""; forceSay("Shall I save it?"); });
  await p.waitForTimeout(100);
  ok((await creates(n0)).length === 1, "the scripted line didn't go out on a free line");
  await p.evaluate(() => { __ws.onmessage({ data: JSON.stringify({ type: "error", error: { type: "invalid_request_error", code: "conversation_already_has_active_response", message: "Conversation already has an active response in progress" } }) }); __ws.onmessage({ data: JSON.stringify({ type: "response.created" }) }); __ws.onmessage({ data: JSON.stringify({ type: "response.output_audio_transcript.delta", delta: "Got it, capacity C." }) }); __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "completed" } }) }); });
  await p.waitForTimeout(600);
  cr = await creates(n0);
  ok(cr.length === 2 && /word for word[^]*"Shall I save it\?"/.test(cr[1].response.instructions || ""), "the refused scripted line didn't go again as a scripted line: " + JSON.stringify(cr).slice(0, 400));
  await p.evaluate(() => { __ws.onmessage({ data: JSON.stringify({ type: "response.created" }) }); __ws.onmessage({ data: JSON.stringify({ type: "response.output_audio_transcript.delta", delta: "Shall I save it?" }) }); __ws.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "completed" } }) }); });
  await p.waitForTimeout(200);
  // the engine's own rule: tool first, no preamble (Grok's rules don't carry it)
  ok(/Call the tool first, with no words before it/.test(sess[0].instructions), "OpenAI's rules lack the no-preamble line");
  // a drop: no resumption on this engine, so the new line carries the last lines as text
  await said(p, "Let's add Nora Quist as a contact.");
  n0 = await p.evaluate(() => __sent.length);
  await p.evaluate(() => { G.drops = 0; G.loudAt = 0; __ws.onclose({ code: 1006, reason: "" }); }); await p.waitForTimeout(1800);
  const url2 = await p.evaluate(() => __wsUrls[__wsUrls.length - 1]);
  ok(/api\.openai\.com/.test(url2) && !/conversation_id/.test(url2), "the new line isn't a plain OpenAI socket: " + url2);
  out = await sent(n0);
  const items = out.filter(x => x.type === "conversation.item.create" && x.item.type === "message");
  ok(items.some(x => x.item.role === "user" && /Let's add Nora Quist/.test(x.item.content[0].text)) && items.some(x => x.item.role === "assistant" && /contact saved for Nora/i.test(x.item.content[0].text)) && items[items.length - 1].item.content[0].text.startsWith("(The line dropped"), "the last lines weren't replayed into the new session: " + JSON.stringify(items.map(x => x.item.content[0].text)));
  // Grok keeps everything as it was
  await p.evaluate(() => { endCall(); S.settings.provider = "grok"; save(); });
});

test("Gemini voice engine (Oct 27): the setup message, transcripts and tool calls translated, audio at 16 kHz, a scripted line and typed words as turns", async (p) => {
  await p.evaluate(() => { S.settings.provider = "gemini"; save(); });
  await signIn(p);
  await p.waitForFunction(() => G.live, null, { timeout: 8000 }).catch(async () => { throw new Error("the call never went live: " + JSON.stringify({ errors: p.errors, status: await p.evaluate(() => G.status), urls: await p.evaluate(() => window.__wsUrls), vlog: await p.evaluate(() => (G.vlog || []).slice(-6)) })); });
  const url = await p.evaluate(() => __wsUrls[__wsUrls.length - 1]);
  ok(/^wss:\/\/generativelanguage\.googleapis\.com\/ws\/google\.ai\.generativelanguage\.v1beta\.GenerativeService\.BidiGenerateContentConstrained\?access_token=test-pass(-\d+)?$/.test(url), "the socket isn't Gemini's: " + url);
  const raw = (n) => p.evaluate((n) => __sent.slice(n).map(s => JSON.parse(s)), n);
  let out = await raw(0); const setup = out.find(x => x.setup);
  ok(setup && setup.setup.model === "models/gemini-3.8-live" && setup.setup.generationConfig.responseModalities[0] === "AUDIO" && setup.setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName === "Kore" && setup.setup.systemInstruction.parts[0].text.length > 1000 && setup.setup.tools[0].functionDeclarations.length > 10 && setup.setup.inputAudioTranscription && setup.setup.outputAudioTranscription, "the setup message is wrong: " + JSON.stringify(setup).slice(0, 300));
  ok(!JSON.stringify(setup.setup.tools).includes('"additionalProperties"'), "a tool schema still carries additionalProperties, which Gemini refuses");
  ok(!out.some(x => x.type), "an app event reached Gemini's socket untranslated: " + JSON.stringify(out.filter(x => x.type).map(x => x.type)));
  // the line is ready; the officer's words come as transcript pieces, then a tool call
  const gem = (o) => p.evaluate((o) => __ws.onmessage({ data: JSON.stringify(o) }), o);
  await gem({ setupComplete: {} });
  ok(await p.evaluate(() => G.ws.ready === true), "setupComplete didn't mark the line ready");
  let n0 = await p.evaluate(() => __sent.length);
  await gem({ serverContent: { inputTranscription: { text: "Show me " } } }); await gem({ serverContent: { inputTranscription: { text: "the contacts." } } });
  await gem({ toolCall: { functionCalls: [{ id: "c1", name: "show_screen", args: { screen: "contacts" } }] } });
  await p.waitForTimeout(500);
  ok((await p.evaluate(() => G.recent)).some(l => l === "Officer: Show me the contacts."), "the officer's transcript pieces weren't joined into one heard line: " + JSON.stringify(await p.evaluate(() => G.recent)));
  ok(await titleOf(p) === "Contacts", "the tool call didn't open the Contacts screen: " + await titleOf(p));
  out = await raw(n0); const tr = out.find(x => x.toolResponse);
  ok(tr && tr.toolResponse.functionResponses[0].id === "c1" && tr.toolResponse.functionResponses[0].name === "show_screen" && typeof tr.toolResponse.functionResponses[0].response === "object" && tr.toolResponse.functionResponses[0].response.app_guidance, "the tool result didn't go back as a toolResponse with the app's guidance inside: " + JSON.stringify(tr).slice(0, 300));
  ok(!out.some(x => x.clientContent && x.clientContent.turnComplete), "a reply was requested as a user turn on top of the tool result (two replies)");
  // the model's turn: audio and its transcript, then the end of the turn
  const pcm = await p.evaluate(() => b64FromInt16(new Int16Array(480)));
  await gem({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: "audio/pcm;rate=24000", data: pcm } }] }, outputTranscription: { text: "Here are your contacts." } } });
  await p.waitForTimeout(100);
  ok(await p.evaluate(() => araBusy() && /Here are your contacts\./.test(G.bot)), "the model turn didn't reach the app as a reply with its transcript: " + JSON.stringify(await p.evaluate(() => ({ responding: G.responding, bot: G.bot }))));
  await gem({ serverContent: { turnComplete: true } }); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !araBusy()), "turnComplete didn't end the reply");
  // a scripted line and typed words become user turns; the microphone goes out at 16 kHz
  n0 = await p.evaluate(() => __sent.length);
  await p.evaluate(() => { forceSay("Contact saved for Nora."); send({ type: "conversation.item.create", item: { type: "message", role: "user", content: [{ type: "input_text", text: "Hello there." }] } }); send({ type: "input_audio_buffer.append", audio: b64FromInt16(new Int16Array(240)) }); });
  await p.waitForTimeout(300);
  out = await raw(n0);
  ok(out.some(x => x.clientContent && x.clientContent.turnComplete && x.clientContent.turns[0].role === "user" && /word for word[^]*Contact saved for Nora\./.test(x.clientContent.turns[0].parts[0].text)), "the scripted line wasn't asked for as a user turn: " + JSON.stringify(out).slice(0, 300));
  ok(out.some(x => x.clientContent && x.clientContent.turnComplete && x.clientContent.turns[0].parts[0].text === "Hello there."), "typed words weren't sent as a whole user turn");
  const au = out.find(x => x.realtimeInput && x.realtimeInput.audio);
  ok(au && au.realtimeInput.audio.mimeType === "audio/pcm;rate=16000" && atob(au.realtimeInput.audio.data).length === 320, "the microphone audio wasn't sent at 16 kHz: " + JSON.stringify(au && { mime: au.realtimeInput.audio.mimeType, bytes: atob(au.realtimeInput.audio.data).length }));
  await p.evaluate(() => { endCall(); S.settings.provider = "grok"; save(); });
});


test("Ara: a tool call that lands before the officer's transcript waits for it (OpenAI sends the call first), and goes ahead without it after 2 s", async (p) => {
  await signIn(p);
  await p.waitForFunction(() => G.live, null, { timeout: 8000 });
  const ev = (p, e) => p.evaluate((e) => __ws.onmessage({ data: JSON.stringify(e) }), e);
  // the officer's speech ends, the engine's tool call arrives, and the transcript only 600 ms later: the meeting type must survive the evidence rule
  await ev(p, { type: "input_audio_buffer.speech_started" }); await ev(p, { type: "input_audio_buffer.speech_stopped" });
  await ev(p, { type: "response.function_call_arguments.done", call_id: "hold1", name: "show_interaction_draft", arguments: JSON.stringify({ contact_name: "Ken Ito", date: "2026-10-25", meetingType: "In person", summary: "Met Ken this morning; talked about the gala." }) });
  await p.waitForTimeout(600);
  ok(await p.evaluate(() => !V), "the form opened before the officer's transcript arrived");
  await said(p, "I met Ken Ito in person this morning, we talked about the gala.");
  await ev(p, { type: "response.done", response: { status: "completed" } }); await p.waitForTimeout(500);
  let d = await p.evaluate(() => V && V.data);
  ok(d && d.meetingType === "In person", "the meeting type the officer said was dropped (the call did not wait for the transcript): " + JSON.stringify(d && { meetingType: d.meetingType }));
  ok(await p.evaluate(() => VLOG.some(l => /show_interaction_draft: held \d+ ms for the officer's transcript$/.test(l))), "the hold was not logged");
  // no transcript at all: the call goes ahead after HEARD_WAIT_MS and the unsaid value is dropped as before
  await p.evaluate(() => { V = null; renderOverlay(); });
  await ev(p, { type: "input_audio_buffer.speech_started" }); await ev(p, { type: "input_audio_buffer.speech_stopped" });
  await ev(p, { type: "response.function_call_arguments.done", call_id: "hold2", name: "show_interaction_draft", arguments: JSON.stringify({ contact_name: "Ken Ito", date: "2026-10-25", meetingType: "Phone call", summary: "Met Ken this morning; talked about the gala." }) });
  await ev(p, { type: "response.done", response: { status: "completed" } });
  await p.waitForTimeout(1500); ok(await p.evaluate(() => !V), "the call did not wait when no transcript came");
  await p.waitForTimeout(1200);
  d = await p.evaluate(() => V && V.data);
  ok(d && !d.meetingType, "a meeting type the officer never said stayed on the form after the wait: " + JSON.stringify(d && { meetingType: d.meetingType }));
  ok(await p.evaluate(() => VLOG.some(l => /show_interaction_draft: held \d+ ms for the officer's transcript \(it didn't come\)$/.test(l))), "the give-up was not logged");
});

test("Carverhill's Ruth call (Oct 28): \"change the amount of the ask\" is the amount asked, not an agreed amount, and the next-step line has no day count", async (p) => {
  await signIn(p);
  await p.waitForFunction(() => G.live, null, { timeout: 8000 }); await p.evaluate(() => { G.hands = false; paintCall(); });
  await said(p, "Let's go record the ask for Ruth Abernathy. It was an in-person meeting.");
  let r = await ara(p, "show_ask_result_draft", { contact_name: "Ruth Abernathy", date: "2026-10-28", meetingType: "In person" });
  ok(r.ok && (await p.evaluate(() => V && V.action === "ask")), "the ask form didn't open: " + JSON.stringify(r));
  await said(p, "Well, she accepted, but can we change the amount of the ask? It was for 75,000 dollars.");
  r = await ara(p, "show_ask_result_draft", { contact_name: "Ruth Abernathy", date: "2026-10-28", meetingType: "In person", response: "Accepted", agreedAmount: 75000, summary: "Ruth accepted the ask in person." });
  const d = await p.evaluate(() => V.data);
  ok(d.amount === 75000 && !d.agreedAmount, "the changed ask amount landed in Agreed instead of Amount asked: " + JSON.stringify({ amount: d.amount, agreedAmount: d.agreedAmount }));
  ok(/\$75,000 is now the Amount asked/.test(r.status || ""), "Ara wasn't told the amount moved: " + JSON.stringify(r.status));
  // a genuine counter figure stays an agreed amount
  await said(p, "Actually she countered at 50,000.");
  r = await ara(p, "show_ask_result_draft", { contact_name: "Ruth Abernathy", date: "2026-10-28", meetingType: "In person", response: "Countered", agreedAmount: 50000, summary: "Ruth countered." });
  const d2 = await p.evaluate(() => V.data);
  ok(d2.amount === 75000 && d2.agreedAmount === 50000, "a counter figure was moved out of Agreed: " + JSON.stringify({ amount: d2.amount, agreedAmount: d2.agreedAmount }));
  // the spoken next step for an ask awaiting its answer carries no "(N days)"
  const line = await p.evaluate(() => { const o = S.opps.find(x => x.stage === "Ask Made" && latestAsk(x) && latestAsk(x).status === "Made"); return o ? nextStep(o).line : "none"; });
  ok(/^record \w+'s answer$/.test(line), "the next-step line still carries a day count: " + JSON.stringify(line));
});

test("Awaiting answer (Oct 28): Ara explains the follow-up task is required and suggests the words; the officer's yes fills it; hands-free asks the same way", async (p) => {
  await signIn(p);
  await p.waitForFunction(() => G.live, null, { timeout: 8000 }); await p.evaluate(() => { G.hands = false; paintCall(); });
  await p.evaluate(() => { const S = window.__demo.state, o = S.opps.find(x => x.stage !== "Closed"); o.stage = "Ask Planning"; o.asks = [{ fund: "National C3", campaign: "National", amount: 5800, askType: "Outright", status: "Planned", plannedDate: "2026-10-23" }]; delete o.pledge; S.tasks = S.tasks.filter(t => t.oppId !== o.id); window.__who = (() => { const c = S.contacts.find(c => c.id === o.contactId); return [c.first + " " + c.last, c.first]; })(); });
  const [name, first] = await p.evaluate(() => window.__who);
  await said(p, `Let's record the ask for ${name}. It was in person yesterday. He's going to think about it.`);
  let r = await ara(p, "show_ask_result_draft", { contact_name: name, date: "2026-10-27", meetingType: "In person", response: "Awaiting", summary: "He needs to talk to his wife about it." });
  const want = `Follow up with ${first} to get an answer on the ask`;
  ok(r.field === "nextStep" && (r.ask_exactly || "").includes(`needs a follow-up task, which becomes a Task for you. I suggest "${want}", due in 14 days, on November 10. Shall I use that, yes or no?`) && /nextDue 2026-11-10/.test(r.next || ""), "the app didn't ask the follow-up question as a yes-or-no decision: " + JSON.stringify(r));
  await said(p, "Use that."); /* Carverhill's 3:12 PM call (Oct 30): "Use that" looped three times, it wasn't in the yes words */
  r = await ara(p, "show_ask_result_draft", { contact_name: name, date: "2026-10-27", meetingType: "In person", response: "Awaiting", summary: "He needs to talk to his wife about it.", nextStep: want, nextDue: "2026-11-10" });
  let d = await p.evaluate(() => V.data);
  ok(d.nextStep === want && d.nextDue === "2026-11-10" && !r.still_needed, "the officer's yes didn't keep the suggested task (the evidence rule dropped Ara's words?): " + JSON.stringify({ nextStep: d.nextStep, nextDue: d.nextDue, still: r.still_needed }));
  // hands-free: the app asks the same question itself at the read-back, and a bare yes fills the task
  await p.evaluate(() => { V = null; G.recent = []; G.hands = true; renderOverlay(); });
  await said(p, `Record the ask for ${name}, in person yesterday, awaiting his answer, he'll talk to his wife.`);
  r = await ara(p, "show_ask_result_draft", { contact_name: name, date: "2026-10-27", meetingType: "In person", response: "Awaiting", summary: "He'll talk to his wife." });
  ok(r.field === "nextStep" && /needs a follow-up task, which becomes a Task for you\. I suggest "Follow up with \w+ to get an answer on the ask", due in 14 days, on November 10\. Shall I use that, yes or no\?$/.test(r.ask_exactly || ""), "hands-free didn't ask with the suggestion: " + JSON.stringify(r));
  await said(p, "Sounds fine.");
  r = await ara(p, "save_form", { confirmed: false });
  d = await p.evaluate(() => V.data);
  ok(d.nextStep === want && d.nextDue === "2026-11-10" && /next step, Follow up with/.test(r.ask_exactly || r.read_back || ""), "a short yes in other words didn't fill the suggested task before the read-back: " + JSON.stringify({ nextStep: d.nextStep, r }));
  // a no gets one question for the officer's own words, and after a drop the reconnect line asks that same question
  await p.evaluate(() => { V = null; G.recent = []; renderOverlay(); });
  await said(p, `Record the ask for ${name}, in person yesterday, awaiting his answer.`);
  r = await ara(p, "show_ask_result_draft", { contact_name: name, date: "2026-10-27", meetingType: "In person", response: "Awaiting", summary: "Awaiting." });
  ok(/Shall I use that, yes or no\?$/.test(r.ask_exactly || ""), "the suggestion wasn't asked again on a new form: " + JSON.stringify(r));
  await said(p, "No.");
  r = await ara(p, "save_form", { confirmed: false });
  ok(r.ask_exactly === FOLLOW_OWN && await p.evaluate(() => V.askedFollow === "own" && formPosition().ask === FOLLOW_OWN_Q), "a no to the suggestion didn't get the own-words question (and the reconnect line with it): " + JSON.stringify([r.ask_exactly, await p.evaluate(() => [V.askedFollow, formPosition().ask])]));
  await said(p, "Call him Tuesday about the ask, due November third.");
  r = await ara(p, "show_ask_result_draft", { contact_name: name, date: "2026-10-27", meetingType: "In person", response: "Awaiting", summary: "Awaiting.", nextStep: "Call him Tuesday about the ask", nextDue: "2026-11-03" });
  d = await p.evaluate(() => V.data);
  ok(d.nextStep === "Call him Tuesday about the ask" && d.nextDue === "2026-11-03" && !/task be/.test(r.ask_exactly || ""), "the officer's own task words after a no weren't kept: " + JSON.stringify({ nextStep: d.nextStep, nextDue: d.nextDue, r }));
});
// Carverhill's Oct 28 11:51 AM call: "B. B." refused as a rating, his yes to Ara's own opportunity offer refused, a saved rating re-asked after a reconnect, the A to E ranges read twice
test("Oct 28 11:51 AM call: a repeated letter rates, a yes to Ara's offer opens the form, a saved rating isn't re-asked, the ranges are read once", async (p) => {
  await signIn(p);
  await ara(p, "show_contact_draft", { first: "Horatio", last: "Alger", email: "ha@example.org" });
  for (let i = 0; i < 3 && !(await p.isVisible("[data-act=save]")); i++) await p.waitForTimeout(200);
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  const c0 = (await state(p)).contacts.find(c => c.first === "Horatio"), name = "Horatio Alger";
  ok(c0 && !c0.capacity, "test contact not added unrated");
  // the first rating question reads the ranges; the officer answers "B" and the service sends the transcript three times as it grows
  await p.evaluate(() => { G.rangesSaidAt = 0; recent("Ara", "What rating would you give him, A through E?"); });
  const first = await ara(p, "set_capacity_rating", { contact_name: name, rating: "B", confirmed: false });
  ok(/A is \$250,000 and up/.test(first.ask_exactly || ""), "the first rating question didn't read the ranges: " + JSON.stringify(first));
  await p.evaluate((t) => lineSaid(t), first.ask_exactly); /* the ranges count as read only once heard with sound (Oct 30); a typed run marks them heard here */
  await said(p, "B"); await said(p, "B"); await said(p, "B. B.");
  ok((await p.evaluate(() => officerLines(3))).join("|") === "b. b.", "the growing transcript piled up as several officer lines: " + (await p.evaluate(() => officerLines(3))).join("|"));
  const bb = await ara(p, "set_capacity_rating", { contact_name: name, rating: "B", confirmed: false });
  ok(/^Set Horatio's capacity to B, \$100,000 to \$250,000, yes or no\?$/.test(bb.ask_exactly || ""), "\"B. B.\" wasn't taken as the officer's rating: " + JSON.stringify(bb));
  // a bare letter right after Ara's rating question counts too
  await p.evaluate(() => { recent("Ara", "What's Horatio's capacity rating, A to E?"); }); await said(p, "C.");
  const c = await ara(p, "set_capacity_rating", { contact_name: name, rating: "C", confirmed: false });
  ok(/^Set Horatio's capacity to C, \$25,000 to \$100,000, yes or no\?$/.test(c.ask_exactly || ""), "a bare letter after the rating question wasn't taken: " + JSON.stringify(c));
  // a later rating question is short
  await said(p, "Let's take the next step."); await said(p, "What else is there?"); await said(p, "Go on.");
  const again = await ara(p, "set_capacity_rating", { contact_name: name, rating: "A", confirmed: false });
  ok(again.ask_exactly === "What's Horatio's capacity rating, A to E?", "the second rating question read the ranges again: " + JSON.stringify(again));
  await said(p, "B."); const yes = await ara(p, "set_capacity_rating", { contact_name: name, rating: "B", confirmed: true });
  ok(yes.saved && (await state(p)).contacts.find(x => x.id === c0.id).capacity === "B", "not saved after yes");
  // the resumed line asks about the saved rating again: the app answers "already B" instead of asking
  const already = await ara(p, "set_capacity_rating", { contact_name: name, rating: "B", confirmed: false });
  ok(already.already && /^Horatio is already rated B, \$100,000 to \$250,000\. The next step in the process to move Horatio to Qualification is to create an opportunity\. Do you want to do that now, yes or no\?$/.test(already.ask_exactly || ""), "a saved rating was re-asked, or the line lacks the letter, range and next step: " + JSON.stringify(already));
  // Ara offers the opportunity, the officer says yes (sent three times as the transcript grows): the form opens
  await p.evaluate(() => { G.lastSaved = { at: Date.now(), who: "Horatio Alger", next: "" }; recent("Ara", "It's saved. Would you like to create an opportunity for him?"); });
  await said(p, "Yes."); await said(p, "Yes."); await said(p, "Yes.");
  const opp = await ara(p, "show_opportunity_draft", { contact_name: name });
  ok(opp.opened !== false && !/hasn't asked for/.test(opp.error || "") && await p.evaluate(() => !!(V && V.action === "opportunity")), "the yes to Ara's own offer didn't open the opportunity form: " + JSON.stringify(opp));
});

test("Reconnect lines with the officer's name (Oct 28): fetched once from the key holder and kept on the phone, said in turn while the line is down, the stock recordings when the phone has none", async (p) => {
  await signIn(p, "Pat"); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  // the fetch: one request per line, in the stand-in voice, stored under the name; a reply that isn't audio is not kept
  await p.evaluate(() => { window.__tts = []; const f = window.fetch; window.fetch = (u, o) => { if (/workers\.dev\/tts/.test(String(u))) { const b = JSON.parse(o.body); b.code = (o.headers || {})["X-Demo-Code"]; __tts.push(b); return Promise.resolve(new Response(new Uint8Array([1, 2, 3, 4]), { status: 200, headers: { "Content-Type": "audio/mpeg" } })); } return f(u, o); };
    localStorage.removeItem("namedLines:v5"); Object.keys(namedRaw).forEach(k => delete namedRaw[k]); });
  await p.evaluate(() => prepNamedLines("test")); await p.waitForTimeout(400);
  const fetched = await p.evaluate(() => ({ n: __tts.length, voices: [...new Set(__tts.map(b => b.voice))], texts: __tts.map(b => b.text), stored: JSON.parse(localStorage.getItem("namedLines:v5") || "null"), log: ACT.q.map(a => a.text).join(" | ") }));
  ok(await p.evaluate(() => __tts.every(b => b.code === "veleer2026")), "the line fetch didn't carry the demo code (the key holder refuses it without one; Oct 28)");
  ok(fetched.n === 15 && fetched.voices.join() === "eve" && fetched.texts[0] === "The line dropped, Pat. Reconnecting you to Ara." && fetched.texts.includes("Still trying, Pat. I'm not giving up on you.") && fetched.texts.includes("Hang in there, Pat. I'll keep knocking until Ara answers.") && fetched.texts[7] === "You're back with Ara, Pat." && fetched.texts.includes("Still waiting on Ara.") && fetched.texts.includes("I'll hang up for now. Your form stays on the screen."), "the named and phone lines weren't fetched as expected: " + JSON.stringify(fetched.texts));
  ok(fetched.stored && fetched.stored.name === "Pat" && Object.keys(fetched.stored.lines).length === 15 && /15 phone lines with Pat's name fetched \(test\)/.test(fetched.log), "the lines weren't kept on the phone under the name: " + JSON.stringify(fetched.stored && Object.keys(fetched.stored.lines).length) + " " + fetched.log.slice(-200));
  await p.evaluate(() => { __tts.length = 0; }); await p.evaluate(() => prepNamedLines("again")); await p.waitForTimeout(200);
  ok(await p.evaluate(() => __tts.length === 0), "the lines were fetched a second time although the phone has them");
  // with the lines decoded, the dropped line and the still-trying lines come with the name, in turn; back too
  const saidLines = (log) => (log.match(/The phone said \(recording\): "[^"]*"/g) || []).map(x => x.replace(/^[^"]*"/, "").replace(/"$/, ""));
  await p.evaluate(() => { namedTexts("Pat").forEach(t => { namedBuf[t] = G.ctx.createBuffer(1, 240, 24000); }); G.live = true; __down(Date.now() - 6000); G.downN = 0; downSay("dropped"); downSay("still"); downSay("still"); downSay("still"); });
  await p.waitForTimeout(150); await p.evaluate(() => { downEnd(true); __down(0); }); /* a status line still playing would be cut instead */
  let said = saidLines(await p.evaluate(() => ACT.q.map(a => a.text).join(" | ")));
  ok(said.join("|") === "The line dropped, Pat. Reconnecting you to Ara.|Still trying, Pat. I'm not giving up on you.|Hang in there, Pat. I'll keep knocking until Ara answers.|No signal yet, Pat, but I'm as determined as ever.|You're back with Ara, Pat.", "the named lines weren't said in turn: " + JSON.stringify(said));
  // a phone without the named lines falls back to the stock recordings
  await p.evaluate(() => { Object.keys(namedBuf).forEach(k => delete namedBuf[k]); ACT.q.length = 0; __down(Date.now() - 6000); G.downN = 0; downSay("dropped"); downSay("still"); });
  await p.waitForTimeout(150); await p.evaluate(() => { G.lineEndAt = 0; downEnd(true); __down(0); }); /* as if the recording had finished */
  said = saidLines(await p.evaluate(() => ACT.q.map(a => a.text).join(" | ")));
  ok(said.join("|") === "The line dropped. Reconnecting you to Ara.|Still trying to reconnect.|You're back with Ara.", "without the named lines the stock recordings weren't used: " + JSON.stringify(said));
  // the give-up is 10 minutes, warned from 8 (Carverhill Oct 29; an 8-minute dead spot, Oct 28)
  ok(await p.evaluate(() => NO_LINE_GIVE_UP_MS === 600000 && DOWN_GIVE_UP_MS === 600000 && WARN_GIVE_UP_MS === 480000), "the give-up isn't 10 minutes with the warning at 8");
  // 4:12 PM call: while a reply is outstanding, after "Ara's taking a moment." the phone says the quiet lines in turn, from "Still waiting on Ara.", every 5 s of silence (the quiet clock, Oct 30; every 10 s before); with a form open the quiet allowance is 60 s and the hang-up line is the phone's own
  await p.evaluate(() => { namedTexts("Pat").forEach(t => { namedBuf[t] = G.ctx.createBuffer(1, 240, 24000); }); ACT.q.length = 0; G.asked = true; G.askedAt = Date.now() - 5000; G.slowSaid = true; G.slowAt = Date.now() - 11000; G.quietN = 0; G.t0 = Date.now() - 20000; G.quietAt = G.lastSoundAt = Date.now() - 6000; G.lineEndAt = 0; G.speechStopAt = 0; G.lastHeard = { text: "ok", at: Date.now() - 6000 }; G.tickAt = 0; idleCheck(); G.asked = false; });
  ok(await p.evaluate(() => ACT.q.some(a => a.text === 'The phone said (recording): "Still waiting on Ara."') && ACT.q.some(a => /^Quiet for 6 s while waiting on a reply: the phone filled it/.test(a.text))), "the still-waiting line wasn't said after 5 s of silence: " + JSON.stringify(await p.evaluate(() => ACT.q.map(a => a.text))));
  await p.evaluate(() => { G.lineEndAt = 0; G.quietAt = Date.now() - 2000; G.tickAt = 0; ACT.q.length = 0; G.asked = true; idleCheck(); G.asked = false; });
  ok(await p.evaluate(() => !ACT.q.some(a => /The phone said/.test(a.text))), "a quiet line repeated within the 2.5 s spacing of the last sound");
  await p.evaluate(() => { G.quietAt = Date.now() - 5500; G.tickAt = 0; ACT.q.length = 0; G.asked = true; idleCheck(); G.asked = false; });
  ok(await p.evaluate(() => ACT.q.some(a => a.text === 'The phone said (recording): "Still here. Hang on."')), "the quiet lines don't rotate: " + JSON.stringify(await p.evaluate(() => ACT.q.map(a => a.text))));
  const idle = await p.evaluate(() => { const a = idleMs(); V = { action: "task", data: {}, target: {}, fromVoice: new Set() }; const b = idleMs(); G.hands = false; const c = idleMs(); G.hands = true; return [a, b, c]; });
  ok(idle[0] === 30000 && idle[1] === 60000 && idle[2] === 60000, "the quiet allowance isn't 30 s, and 60 s with a form open: " + JSON.stringify(idle));
  await p.evaluate(() => { ACT.q.length = 0; G.lastAct = Date.now(); __ws.onmessage({ data: JSON.stringify({ type: "input_audio_buffer.timeout_triggered" }) }); });
  ok(await p.evaluate(() => !G.idleEnding && ACT.q.some(a => /its idle timer\): ignored, a form is open and the phone allows 60 s/.test(a.text))), "the service's idle timer hung up although a form is open and the phone allows 60 s: " + JSON.stringify(await p.evaluate(() => [G.idleEnding, ACT.q.map(a => a.text)])));
  await p.evaluate(() => { ACT.q.length = 0; idleStart(); });
  ok(await p.evaluate(() => G.idleEnding && !!G.idleTimer && G.forced && G.forced.text === HANGUP_Q && ACT.q.some(a => /^Quiet for 50 s: Ara asks whether to hang up, yes or no/.test(a.text))), "with a form open the hang-up question didn't come at 50 s as Ara's line (Oct 30): " + JSON.stringify(await p.evaluate(() => [G.forced && G.forced.text, ACT.q.map(a => a.text)])));
  await p.evaluate(() => { clearTimeout(G.idleTimer); G.idleEnding = false; G.idleAt = 0; G.idleAsked = 0; G.forced = null; clearTimeout(G.forceTimer); V = null; });
  // Ara's audio arriving while a phone line still plays is queued until the line ends (no overlap)
  const q = await p.evaluate(() => { G.lineEndAt = Date.now() + 1500; G.playHead = 0; const t0 = G.ctx.currentTime; playPcm(new Int16Array(2400)); const d = G.playHead - 0.1 - t0; G.lineEndAt = 0; G.playHead = 0; return d; });
  ok(q > 2.4 && q < 3.2, /* the line's 1.5 s plus the 1 s gap (LINE_GAP_S, Oct 28 10:43 PM) */ "Ara's audio wasn't held until the phone's line had finished: started " + q.toFixed(2) + " s out");
});

test("Call start (Oct 29): Ara's configuration goes up on the warmed line at the touch, and the tap sends it again only if something changed", async (p) => {
  // a finger rests on the button before the tap lands (on a phone the mic then takes about a second): the warm-up has time to open
  await p.tap("text=I'd rather type my name"); await p.waitForTimeout(400); /* the welcome clears an autofilled name 300 ms after it opens; a name typed before that goes with it (the quick signIn helper taps Start before then) */ await p.fill("#wlName", "Sam"); { const b = (await p.$("[data-act4=welcome-ok]")), box = await b.boundingBox(); await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down(); await p.waitForTimeout(300); await p.mouse.up(); } await p.waitForTimeout(500);
  await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }).catch(async () => { throw new Error("no live line: " + JSON.stringify(await p.evaluate(() => ({ status: G.status, live: G.live, name: S.settings.userName, vlog: VLOG.slice(-8) })))); }); await p.waitForTimeout(400);
  const f = await p.evaluate(() => { const sent = __sent.map(s => { try { return JSON.parse(s); } catch (e) { return {}; } }); const ups = sent.filter(x => x.type === "session.update");
    return { full: ups.filter(x => x.session && x.session.instructions && x.session.tools).length, instrOnly: ups.filter(x => x.session && x.session.instructions && !x.session.tools).length, extras: ups.filter(x => x.session && (x.session.resumption || x.session.replace)).length,
      log: ACT.q.map(a => a.text).join(" | "), vlog: VLOG.join(" | "), rules: G.sentRules === rulesKey(), ctx: G.sentCtx === ctxNow() }; });
  ok(/configuration sent on the warmed line \(5 updates\)/.test(f.vlog) && /Ara's configuration went up on the warmed line \d+ ms before the tap finished/.test(f.log), "the configuration didn't go up on the warmed line: " + f.vlog.slice(0, 600));
  ok(f.full === 1 && f.extras === 2 && f.instrOnly === 0 && f.rules && f.ctx, "the tap sent the configuration again, or the rules/Right now markers don't match the live call: " + JSON.stringify({ full: f.full, extras: f.extras, instrOnly: f.instrOnly, rules: f.rules, ctx: f.ctx }));
  // a line opened without a warm-up (a reconnect, a Carry on) still sends the whole configuration itself
  await p.evaluate(() => { __sent.length = 0; G.loudAt = 0; __ws.onclose({ code: 1006, reason: "" }); });
  await p.waitForFunction(() => G.live && G.ws === window.__ws && G.status === "Listening" && __sent.some(s => s.includes('"session.update"')), null, { timeout: 9000 }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => __sent.map(s => { try { return JSON.parse(s); } catch (e) { return {}; } }).filter(x => x.type === "session.update" && x.session && x.session.tools).length === 1), "the fresh line after a drop didn't send the full configuration");
});

test("Carverhill's 11:04 and 11:10 AM calls (Oct 31): Ara's own question isn't taken for a scripted line whose confirmation never played; noise isn't a turn; the mic lost at a lock comes back", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  const audio = { type: "response.output_audio.delta", delta: btoa(String.fromCharCode(...new Uint8Array(24000))) };
  await p.evaluate(() => { window.__noAutoForce = true; G.audioEver = true; });
  // 1. the line's id went astray and Ara's own reply asked only its question: not the line, so the confirmation is still to be said
  const line = "Capacity C, $25,000 to $100,000. That's everything the contact needs. Save it, or add the optional details first?";
  await p.evaluate((l) => { __sent.length = 0; forceSay(l); }, line); await p.waitForFunction(() => G.forced && __sent.some(s => /force_message/.test(s)), null, { timeout: 9000 }); await p.waitForTimeout(50);
  await p.fire([{ type: "conversation.item.added", item: { id: "it_cap", type: "message", role: "assistant" } }, { type: "response.created" }, { type: "response.output_item.added", item: { id: "it_ara", type: "message" } }, Object.assign({ item_id: "it_ara" }, audio), { type: "response.output_audio_transcript.delta", delta: "I didn't catch that. Save Penny's contact, or add the optional details first?" }]);
  await p.evaluate(() => { G.audioSamples = 30000; G.outPeak = 0.2; }); await p.fire([{ type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !!G.forced && !G.forced.started) && !/taken by its words/.test(await p.log()), "Ara's own question was taken for the capacity line: " + (await p.log()).slice(-300));
  ok(await p.evaluate(() => saidLine(sameWords("Capacity C, 25,000 to 100,000. That's everything the contact needs. Save it, or add the optional details first?"), sameWords(G.forced.text), G.forced.text)), "the whole line said in other ids no longer counts");
  await p.evaluate(() => { clearTimeout(G.forceTimer); clearTimeout(G.forceTick); G.forced = null; });
  // 2. a transcript that is only noise is not the officer's turn
  const n0 = await p.evaluate(() => G.heardN || 0);
  await p.fire([{ type: "conversation.item.input_audio_transcription.completed", transcript: "[noise] ..." }]); await p.waitForTimeout(150);
  ok(await p.evaluate((n0) => (G.heardN || 0) === n0 && !(G.recent || []).some(l => /\[noise\]/.test(l)), n0) && /Heard only noise/.test(await p.log()), "a noise-only transcript was taken as the officer speaking");
  // 3. the phone takes the mic as it locks: the call goes on, and the mic is started afresh when the app is back
  await p.evaluate(() => { Object.defineProperty(document, "visibilityState", { get: () => "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  await p.waitForTimeout(300);
  await p.evaluate(() => { const tr = G.stream.getAudioTracks()[0]; tr.stop(); tr.onended && tr.onended(); });
  await p.waitForTimeout(1800);
  ok(await p.evaluate(() => G.live && G.micEndedAtLock) && /took the mic as it locked/.test(await p.log()), "the mic ending at the lock ended the call: " + (await p.log()).slice(-200));
  await p.evaluate(() => { window.__oldStream = G.stream; Object.defineProperty(document, "visibilityState", { get: () => "visible", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  await p.waitForTimeout(2500);
  ok(await p.evaluate(() => G.live && G.stream !== window.__oldStream && !G.micEndedAtLock), "the mic wasn't started afresh after the lock: " + (await p.log()).slice(-300));
  // 4. the phone lets go of the fresh mic 20 s after the restart with nothing said into it (Nov 1, 11:21 and 11:30 PM calls): started afresh once more, the call goes on
  await p.evaluate(() => { window.__micRecover = "off"; }); /* the old micLetGo path; __micRecover (default on since Dec 19) is check 55 */
  await p.evaluate(() => { window.__oldStream = G.stream; G.lastHeard = null; G.audioRestartAt = Date.now() - 20000; const tr = G.stream.getAudioTracks()[0]; tr.stop(); tr.onended && tr.onended(); }); await p.waitForTimeout(2500);
  ok(await p.evaluate(() => G.live && G.stream !== window.__oldStream && G.micLetGoN === 1) && /let go of the freshly started mic 2\d\.\d s after the restart/.test(await p.log()), "the mic let go after the restart ended the call: " + (await p.log()).slice(-300));
  // a second ending (or one after the officer spoke) is the mic taken with the app in front (Siri, a phone call): the call ends, after the short grace
  await p.evaluate(() => { const tr = G.stream.getAudioTracks()[0]; tr.stop(); tr.onended && tr.onended(); }); await p.waitForTimeout(1900);
  ok(await p.evaluate(() => !G.live), "the mic taken with the app in front didn't end the call");
});
};

