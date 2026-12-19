// Voice fix plan v1.6.2 (Carverhill's 11:29 AM and 11:38 AM ET calls, Dec 18 2026; approved by Carverhill via Kip 12:36 PM ET).
module.exports = ({ test, ok, signIn, ara, said }) => {
  const live = (p) => p.waitForFunction(() => window.__ws && G.live && G.status === "Listening", null, { timeout: 8000 }).then(() => p.waitForTimeout(300)).then(() => p.evaluate(() => { window.__quietMic = true; G.audioEver = true; }));
  const araSays = (p, text) => p.fire([{ type: "response.created" }, { type: "response.output_audio_transcript.delta", delta: text }, { type: "response.done", response: { status: "completed" } }]);
  const END_Q = "Do you want to end the call now, yes or no?";

  test("v1.6.2 commit 1 (mxt7dvde 16:36): \"let's actually stop for today\" ends the call; \"Hello?\" leaves the end question open; Ara's own repeat of it re-opens it", async (p) => {
    await signIn(p); await live(p);
    const words = await p.evaluate(() => ["Actually, let's actually stop for today. Thank you for your help.", "Let's just stop here.", "We can stop for the day."].map(t => END_WORDS.test(t.toLowerCase()))
      .concat(["Let's stop by his office next week.", "Stop the form for a second."].map(t => !END_WORDS.test(t.toLowerCase()))));
    ok(words.every(Boolean), "END_WORDS: " + JSON.stringify(words));
    /* the call's sequence: a hang-up on unclear words, Ara asks, "Hello?", she asks again herself, "Yes." */
    await said(p, "Okay, I think I'm about done with this one."); await p.waitForTimeout(150);
    await ara(p, "stop_conversation", {}); await p.waitForTimeout(200); await araSays(p, END_Q); await p.waitForTimeout(150);
    await said(p, "Hello?"); await p.waitForTimeout(250);
    ok(await p.evaluate(() => G.live && G.endAsked && !G.goodbye), "\"Hello?\" closed the end-the-call question: " + (await p.log()).slice(-300));
    await p.evaluate(() => { G.endAsked = 0; }); /* as on live: the question cleared */
    await araSays(p, "I'm here. " + END_Q); await p.waitForTimeout(150);
    ok(await p.evaluate(() => !!G.endAsked), "Ara's own repeat of the question didn't open it again");
    await p.evaluate(() => { G.endAsked = 0; }); await araSays(p, "Do you want to save it now, yes or no?"); await p.waitForTimeout(100);
    ok(await p.evaluate(() => !G.endAsked), "a save question opened the end-the-call question");
    await araSays(p, "Would you like to end the call now, yes or no?"); await p.waitForTimeout(150);
    ok(await p.evaluate(() => !!G.endAsked), "her reworded end question didn't open it");
    await p.evaluate(() => { window.__noAutoForce = true; }); await said(p, "Yes."); await p.waitForTimeout(400);
    ok(await p.evaluate(() => G.goodbye && G.idleEnding) && /officer said yes to ending the call/.test(await p.log()), "\"Yes.\" to her repeat didn't bring the goodbye: " + (await p.log()).slice(-300));
    await p.evaluate(() => { window.__noAutoForce = false; });
  });

  test("v1.6.2 commit 2 (mxt7dvde 16:34): \"Let's take the next step\" is no planned ask date; next Friday, the 23rd, early January still are", async (p) => {
    await signIn(p); await live(p);
    const r = await p.evaluate(() => ({ no: ["okay, let's take the next step then.", "this one", "first", "may i ask", "last time we spoke", "read me the first three tasks", "we sat down", "this may take a minute", "he said in may i ask"].filter(t => DATE_WORDS.test(t)),
      yes: ["next friday", "this week", "early january", "may 5", "the first", "in may", "the 23rd", "december 23rd", "in two weeks", "mid-march", "this morning", "last night", "the first of january"].filter(t => !DATE_WORDS.test(t)) }));
    ok(!r.no.length && !r.yes.length, "DATE_WORDS: " + JSON.stringify(r));
    await p.evaluate(() => { window.__noAutoForce = true; }); await said(p, "Okay, let's take the next step then."); await p.waitForTimeout(150);
    await ara(p, "show_ask_plan_draft", { contact_name: "James Okafor" }); await p.waitForTimeout(300);
    ok(!/has just said the planned ask date/i.test(await p.log()), "\"next step\" counted as the planned ask date: " + (await p.log()).slice(-300));
    await p.evaluate(() => { window.__noAutoForce = false; });
  });

  test("v1.6.2 commit 3 (mxt7dvde 16:32): contact details give a capacity rating with its range", async (p) => {
    await signIn(p); await live(p);
    const r = await ara(p, "get_contact_details", { contact_name: "James Okafor" });
    const rated = await p.evaluate(() => S.contacts.find(c => c.first === "James").capacity);
    ok(rated && new RegExp("^" + rated + ", \\$").test(String(r.fields && r.fields.capacity_rating.value)), "contact details: " + JSON.stringify(r.fields && r.fields.capacity_rating));
  });

  test("v1.6.2 commit 4 (mxt7dvde 16:35:02): Ara's repeat of a line just heard, over the app's line, is not played again as the app's line", async (p) => {
    await signIn(p); await live(p);
    const audio = { type: "response.output_audio.delta", delta: btoa(String.fromCharCode(...new Array(9600).fill(1))) };
    const Q = "How much is the amount?";
    /* the app's question was said earlier; Ara says it once (heard, with sound), then again over the floor */
    await p.evaluate((q) => { G.lastForcedText = q; G.pendingForce = null; G.forced = null; }, Q);
    await p.fire([{ type: "response.created" }, audio, { type: "response.output_audio_transcript.delta", delta: Q }, audio, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(150);
    ok(await p.evaluate((q) => G.lastLine && G.lastLine.text === q && G.lastLine.audioS > 0.3, Q), "the first copy wasn't heard with sound: " + JSON.stringify(await p.evaluate(() => G.lastLine && [G.lastLine.text, G.lastLine.audioS])));
    await p.evaluate(() => { floorOwn("app line"); });
    await p.fire([{ type: "response.created" }]);
    const held = await p.evaluate(() => replyFate() === "over");
    await p.fire([audio, { type: "response.output_audio_transcript.delta", delta: Q }, { type: "response.done", response: { status: "completed" } }]); await p.waitForTimeout(150);
    ok(held && /repeats the line just heard/.test(await p.log()), "the repeat was played as the app's line: " + (await p.log()).slice(-300));
    ok(!/Not a collision after all/.test((await p.log()).slice(-600)), "the repeat was taken for the app's line: " + (await p.log()).slice(-300));
  });

  test("v1.6.2 commit 5 (mxt7prxz 16:42:11): \"still open\" is no promise to open a form", async (p) => {
    await signIn(p); await live(p);
    const r = await p.evaluate(() => ({ no: ["Your open tasks. We've been working through it, and there are fifty-six still open.", "Bill'll get it later.", "It will open tomorrow."].filter(t => promised(t)),
      yes: ["I'll open the form.", "Let's add that.", "Opening the planned ask form.", "We'll fill in the form together as you talk."].filter(t => !promised(t)) }));
    ok(!r.no.length && !r.yes.length, "promised(): " + JSON.stringify(r));
  });

  test("v1.6.2 commit 6 (__toolSay, 6a): with the toggle on, a Cultivation \"ready\" list and an uncovered FAQ question give Ara spoken guidance, no note to read out; off, as before", async (p) => {
    await signIn(p); await live(p);
    const run = async (on, fq) => { await p.evaluate(([on, fq]) => { window.__toolSay = on ? "on" : ""; window.__faqSay = fq ? "" : "off"; }, [on, fq]);
      const list = await ara(p, "show_list", { list: "opportunities", view: "open", stage: "Cultivation", ready: true });
      const faq = await ara(p, "get_process_faq", { question: "Does recording a gift close the swipe-the-card task automatically?" });
      return { list, faq }; };
    const off = await run(false, false), on = await run(true, true), split = [await run(true, false), await run(false, true)]; /* v1.6.8 commit 3: the FAQ wording has its own toggle, __faqSay */
    ok(/offer to pass/.test(split[0].faq.say) && !split[0].list.note, "__toolSay alone still changed the FAQ wording: " + split[0].faq.say);
    ok(/in your own words/.test(split[1].faq.say) && /only applies to Qualification/.test(split[1].list.note || ""), "__faqSay alone didn't change only the FAQ wording: " + JSON.stringify(split[1]).slice(0, 300));
    ok(/only applies to Qualification/.test(off.list.note || "") && /offer to pass/.test(off.faq.say), "toggle off changed: " + JSON.stringify(off).slice(0, 300));
    ok(!on.list.note && /opportunities in Cultivation/.test(on.list.say) && /Don't mention readiness/.test(on.list.say), "list, toggle on: " + JSON.stringify(on.list).slice(0, 300));
    ok(/in your own words/.test(on.faq.say) && /ask whether they'd like you to pass/.test(on.faq.say) && !/offer to pass/.test(on.faq.say), "FAQ, toggle on: " + on.faq.say);
    await p.evaluate(() => { window.__toolSay = ""; window.__faqSay = ""; });
  });

  test("v1.6.2 commit 7 (__taskCount, 6b): with the toggle on, \"tell me what the first three tasks are\" reads three, no menu; off, as before", async (p) => {
    await signIn(p); await live(p);
    const run = async (on, words) => { await p.evaluate((on) => { window.__taskCount = on ? "on" : ""; }, on); await said(p, words); await p.waitForTimeout(150); return ara(p, "get_my_tasks", { which: "all" }); };
    const off = await run(false, "Let's go look at my task list and can you tell me what the first three tasks are?");
    ok(!/asked for 3/.test(off.say), "toggle off changed: " + off.say);
    const on = await run(true, "Can you tell me what the first three tasks are on my list?");
    ok(/asked for 3: read the first 3/.test(on.say) && !/oldest five/.test(on.say), "toggle on, three: " + on.say);
    const none = await run(true, "What's on my task list today?");
    ok(!/asked for/.test(none.say), "no number named, toggle on: " + none.say);
    ok(await p.evaluate(() => [tasksAsked("read me the oldest 5"), tasksAsked("the next two please"), tasksAsked("first of all, my tasks"), tasksAsked("due in the next 7 days")].join()) === "5,2,0,0", "tasksAsked");
    await p.evaluate(() => { window.__taskCount = ""; });
  });
};
