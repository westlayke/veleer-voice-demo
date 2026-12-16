// Carverhill's test calls, Dec 16 2026 (8:05 and 8:20 AM ET), fixed at the root on his go: one fresh state per call (A), one table of what is done
// by tapping only (C), and only the officer's words since the last form count for a form, with report dates never after today (D)
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const araSays = (p, text) => p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: text }, { type: "response.done", response: { status: "completed" } }]);
  const endQ = "Do you want to end the call now, yes or no?";

  test("Root fixes, Dec 16 (A): a call that ended with a goodbye leaves nothing behind, so a yes to Ara's end-the-call question in the next call hangs up", async (p) => {
    await signIn(p); await live(p);
    for (const call of [1, 2]) {
      await said(p, "Okay, I think that covers everything."); await p.waitForTimeout(150); await ara(p, "stop_conversation", {}); await p.waitForTimeout(300);
      await araSays(p, endQ); await p.waitForTimeout(200);
      await p.evaluate(() => { window.__noAutoForce = true; }); await said(p, "Yes."); await p.waitForTimeout(400);
      ok(await p.evaluate(() => G.goodbye && G.forced && /^Goodbye for now/.test(G.forced.text)), `call ${call}: the yes to "${endQ}" didn't bring the goodbye: ` + (await p.log()).slice(-300));
      await p.fire([{ type: "response.created" }, { type: "response.output_audio.delta", delta: btoa("\0\0\0\0") }, { type: "response.done", response: { status: "completed" } }]);
      await p.waitForFunction(() => !G.live, null, { timeout: 5000 }).catch(() => {});
      ok(!(await p.evaluate(() => G.live)), `call ${call} didn't end after the goodbye`);
      await p.evaluate(() => { window.__noAutoForce = false; });
      if (call === 1) { if (await p.isVisible("#rsmGo")) await p.tap("#rsmGo"); else await p.tap("[data-act2=mic]"); await live(p);
        ok(await p.evaluate(() => !G.goodbye && !G.endAsked && !G.idleEnding && Array.isArray(G.saves)), "the second call started with the first call's settings: " + JSON.stringify(await p.evaluate(() => [G.goodbye, G.endAsked, G.idleEnding]))); }
    }
  });

  test("Root fixes, Dec 16 (C): a tap-only action asked for by voice gets the table's answer (where to tap), never an invented rule; Ara's rules list them all", async (p) => {
    await signIn(p); await live(p);
    const rules = await p.evaluate(() => grokInstructions ? grokInstructions() : "");
    ok(/Tap-only: say so and where/.test(rules) && /State no rule, limit or permission a tool result didn.t give you/.test(rules), "Ara's rules don't say how to answer a tap-only action, or to state no rule a tool didn't give");
    await said(p, "Request to move the stage back to ask planning."); await p.waitForTimeout(150);
    const faq = await ara(p, "get_process_faq", { question: "Can an opportunity in Ask Made be moved back to Ask Planning?" });
    ok(faq.ok && /Move stage back is done by tapping[^.]*: in the opportunity's Actions menu/.test(JSON.stringify(faq.answers)), "the Process FAQ didn't give the tap-only answer for moving a stage back: " + JSON.stringify(faq).slice(0, 300));
    ok(/"my pipeline": show_list opportunities/.test(rules), "an overview of the officer's own pipeline still goes to the process tour");
    for (const [words, tool, args, re] of [
      ["Decline this assignment. The reason is I don't know him and my portfolio is full.", "show_cultivation_decision", { contact_name: "Daniel Reyes", decision: "Defer", reason: "I don't know him" }, /Accept or decline an assigned opportunity is done by tapping[^.]*: in the Accept or Decline panel at the top of the opportunity/],
      ["Add a note to Ken Ito's opportunity.", "show_opportunity_draft", { contact_name: "Ken Ito", notes: "" }, /Add note is done by tapping[^.]*: in the opportunity.s Actions menu/],
      ["Add participant Mae Ito to this opportunity as a household member.", "show_ask_plan_edit_draft", { contact_name: "Ken Ito", participants: "Mae Ito (household member)" }, /Add participant is done by tapping/],
      ["Close Elena Vasquez's opportunity as lost.", "show_ask_response_draft", { contact_name: "Elena Vasquez", response: "Declined" }, /Close as lost is done by tapping/]]) {
      await said(p, words); await p.waitForTimeout(150);
      const r = await ara(p, tool, args);
      ok(r.ok === false && re.test(r.error) && /give no other reason/.test(r.error) && !(await p.evaluate(() => !!V)), `"${words}" didn't get the tap-only answer: ` + JSON.stringify(r).slice(0, 300));
    }
    // ordinary words that only sound like one: the form opens as usual
    for (const words of ["Had a call with Ken Ito, I'll send the deck and he'll call back Friday.", "Had a call with Ken Ito, she said the board declined the opportunity, make a note that he's keen."]) {
      await said(p, words); await p.waitForTimeout(150);
      const r = await ara(p, "show_interaction_draft", { contact_name: "Ken Ito", meetingType: "Phone call" });
      ok(r.ok !== false || !/done by tapping/.test(r.error || ""), `"${words}" was taken for a tap-only action: ` + JSON.stringify(r).slice(0, 200));
      await p.evaluate(() => cancelForm()); }
    // the same opportunity by another road: anything on an assignment not yet accepted says Accept or Decline comes first
    await said(p, "Move Daniel to cultivation."); await p.waitForTimeout(150);
    const r = await ara(p, "show_cultivation_decision", { contact_name: "Daniel Reyes", decision: "Move to Cultivation" });
    ok(r.ok === false && /waits for them to accept or decline it/.test(r.error) && !/substantive/.test(r.error), "an assigned opportunity not yet accepted got another reason: " + JSON.stringify(r).slice(0, 300));
    const m = await p.evaluate(() => { const x = weekMeetings().find(m => contactById(m.contactId)); return x && nameOf(contactById(x.contactId)); });
    const h = await ara(p, "get_contact_history", {});
    ok(m && h.ok && h.contact === m && /,/.test(h.meeting || ""), "the next meeting, asked for without a name, didn't bring that person's history: " + JSON.stringify(h).slice(0, 200));
  });

  test("Root fixes, Dec 16 (D): words said for a saved form are no evidence for the next one, and a report can't be dated after today", async (p) => {
    await signIn(p); await live(p);
    const ahead = await p.evaluate(() => addDays(todayISO(), 7)), spoken = await p.evaluate((d) => fmtDate(d), ahead);
    await said(p, `Plan it for ${spoken}.`); await p.waitForTimeout(100);
    await p.evaluate(() => formEvent("FORM_SAVED")); /* that date went on a form that is now saved */
    await said(p, "Yes, let's log the meeting with Ruth."); await p.waitForTimeout(150);
    const r = await ara(p, "show_interaction_draft", { contact_name: "Ruth Abernathy", date: ahead, meetingType: "In person" });
    ok(await p.evaluate((d) => V && V.data.date !== d, ahead) && /Left out date/.test(await p.log()), "a date said for the saved form went on the next one: " + JSON.stringify(r).slice(0, 200) + (await p.log()).slice(-200));
    await p.evaluate(() => { cancelForm(); });
    // tapped: a held meeting, a gift and a pledge dated after today are stopped, a planned meeting isn't
    await p.evaluate(() => { G.hands = false; });
    const rule = (action, d) => p.evaluate(([action, d]) => fieldRule(d, ACTIONS[action]), [action, d]);
    ok(/after today/.test(String(await rule("interaction", { status: "Held", date: ahead, meetingType: "In person" }))), "a held meeting a week ahead passed");
    ok(!(await rule("interaction", { status: "Planned", date: ahead, meetingType: "In person" })), "a planned meeting a week ahead was stopped");
    ok(/after today/.test(String(await rule("gift", { amount: "500", date: ahead, method: "Check" }))), "a gift received a week ahead passed");
    ok(/after today/.test(String(await rule("pledge", { amount: "5000", confirmedDate: ahead }))), "a pledge dated a week ahead passed");
    ok(!(await rule("gift", { amount: "500", date: await p.evaluate(() => todayISO()), method: "Check" })), "a gift received today was stopped");
  });

  test("Audio measurements, Dec 16: one row per line of Ara's (first sound, length, largest gap, underruns) with the mic levels before it, and a row when talking over her drops audio", async (p) => {
    await signIn(p); await live(p);
    await p.evaluate(() => { G.micTurn = null; statMic(0.2); statMic(0.1); });
    await p.fire([{ type: "input_audio_buffer.speech_stopped" }, { type: "response.created" }]); await p.waitForTimeout(150);
    const chunk = btoa(String.fromCharCode(...new Uint8Array(4800))); /* 0.1 s of silence */
    await p.fire([{ type: "response.output_audio.delta", delta: chunk }]); await p.waitForTimeout(250);
    await p.fire([{ type: "response.output_audio.delta", delta: chunk }, { type: "response.output_audio_transcript.delta", delta: "Hello there." }, { type: "response.done", response: { status: "completed" } }]);
    await p.waitForTimeout(200);
    const row = (await p.log()).split(" | ").find(t => /^Audio: Ara's line: /.test(t)) || "";
    ok(/first sound \d+\.\d s after her reply started, \d+\.\d s after you stopped speaking; 0\.2 s of audio over \d+\.\d s; largest gap \d{3} ms; 1 underrun, longest \d+ ms\. Your mic before it: loudest 0\.200, average while speaking 0\.150\./.test(row), "the audio row is missing or wrong: " + row);
    await p.evaluate(() => { G.playHead = G.ctx.currentTime + 2; }); await p.fire([{ type: "input_audio_buffer.speech_started" }]); await p.waitForTimeout(150);
    ok(/Audio: talking over Ara dropped [12]\.\d s of her audio/.test(await p.log()), "talking over Ara left no row");
    ok(await p.evaluate(() => { try { G.replyStat = { chunks: 1 }; statChunk("x"); statReplyDone(); return true; } catch (e) { return false; } }), "a bad reading threw into the voice path");
  });
};
