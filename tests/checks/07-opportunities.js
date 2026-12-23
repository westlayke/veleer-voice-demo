// Checks: opportunities: stages, next steps, money, Needs attention and lists. tests/bot.js loads this file and passes in its helpers.
module.exports = ({ test, ok, fresh, signIn, state, tab, ara, said, titleOf, PAGE, fs, path }) => {

test("On a phone, Activities is a headed panel with the Add bar and icons, above People and details", async (p) => {
  await signIn(p);
  const r = await p.evaluate(() => { const S = window.__demo.state, o = S.opps.find(o => o.stage !== "Closed"); S.sel.opp = o.id; go("opp");
    const hs = [...document.querySelectorAll("main .panel > .ph h2")].map(h => h.textContent), act = document.querySelector("main .actpanel");
    S.sel.contact = o.contactId; go("contact"); const cact = document.querySelector("main .actpanel");
    return { hs, bar: !!(act && act.querySelector(".addbar")), icons: act ? act.querySelectorAll(".addbar .btn svg").length : 0, lists: act ? act.textContent.includes("Next steps") : false,
      contact: !!(cact && cact.querySelector(".addbar")) }; });
  ok(r.hs.indexOf("Activities") > -1 && r.hs.indexOf("Activities") < r.hs.indexOf("People and details"), "Activities is not a panel above People and details: " + r.hs.join(", "));
  ok(r.bar && r.icons === 5 && r.lists, "the Activities panel lacks the Add bar, its 5 icons or the Next steps list");
  ok(r.contact, "the Contact record has no Activities panel with the Add bar");
});
test("A save is acknowledged by Ara and listed for her, and a gift on a pledge sets off confetti and balloons", async (p) => {
  await signIn(p);
  const who = await p.evaluate(() => { const S = window.__demo.state, o = S.opps.find(o => o.stage !== "Closed"); o.stage = "Commitment"; o.pledge = { amount: 1000, fund: "National C3", status: "Current", confirmedBy: "Email", payments: [] }; const c = S.contacts.find(c => c.id === o.contactId); return c.first + " " + c.last; });
  const gone = await ara(p, "show_payment_draft", { contact_name: who, amount: 1000, date: "2026-10-22", method: "Check" });
  ok(gone && gone.ok === false, "Ara still has a separate payment tool");
  await ara(p, "show_gift_draft", { contact_name: who, amount: 1000, date: "2026-10-22", method: "Check", fund: "National C3" });
  ok(/applied to the (pledge|commitment)/.test(await p.evaluate(() => document.body.innerText)), "Record gift in Commitment does not say it is applied to the pledge");
  const n = await p.evaluate(() => __sent.length);
  await p.tap("[data-act=save]"); await p.waitForTimeout(500);
  ok(await p.isVisible(".party .bl"), "no balloons after recording the payment");
  ok(await p.isVisible(".party .cf"), "no confetti after recording the payment");
  const sent = await p.evaluate((n) => __sent.slice(n).join(" "), n);
  ok(/force_message/.test(sent) && /Woohoo, money in the door! Gift recorded/.test(sent), "the app didn't say the save line itself: " + sent.slice(-300));
  ok(/Saved so far in this conversation: Gift recorded/.test(sent), "the save is not listed in Ara's instructions");
  await p.waitForTimeout(6800);
  ok(!(await p.isVisible(".party")), "the celebration did not clear away");
});
test("Recording an outright gift by tapping also sets off confetti and balloons", async (p) => {
  await signIn(p); await tab(p, "Contacts"); await p.tap("text=Ito, Ken"); await p.waitForTimeout(300);
  await p.tap("header.top .addbtn"); await p.waitForTimeout(250); await p.tap("[data-qa=gift]"); await p.waitForTimeout(300);
  for (const sel of await p.$$("#draftForm select")) { if (!(await sel.inputValue())) { const v = await sel.evaluate(s => [...s.options].map(o => o.value).find(Boolean)); if (v) await sel.selectOption(v); } }
  await p.tap("[data-act=save]"); await p.waitForTimeout(500);
  ok((await state(p)).opps.some(o => o.name === "Ito, Ken - 2026" && o.closed === "Won"), "the gift did not close Ken's opportunity as Closed Won");
  ok(await p.isVisible(".party .bl") && await p.isVisible(".party .cf"), "no confetti and balloons after recording a gift by tapping");
  // a gift with no pledge is an implied commitment: it passes through Commitment and the screen says so
  const o = (await state(p)).opps.find(o => o.name === "Ito, Ken - 2026");
  ok(o.pledge && o.pledge.implied && o.pledge.status === "Paid in full", "the gift did not record an implied commitment");
  const hist = (await state(p)).history.filter(h => h.oppId === o.id).map(h => h.text).join(" | ");
  ok(/Implied commitment of/.test(hist) && /Closed Won/.test(hist), "History does not show the implied commitment: " + hist);
  const body = await p.evaluate(() => document.body.innerText);
  ok(/Implied commitment/.test(body) && /Committed/.test(body), "the opportunity does not show the implied commitment");
});
test("A yes to an outright ask moves the opportunity to Commitment; a yes to a pledge ask waits for Record pledge", async (p) => {
  await signIn(p);
  const [who, other] = await p.evaluate(() => { const S = window.__demo.state, open = S.opps.filter(o => o.stage !== "Closed").slice(0, 2);
    open.forEach((o, i) => { o.stage = "Ask Made"; o.asks = [{ fund: "National C3", campaign: "National", amount: 5000, askType: i ? "Pledge" : "Outright", status: "Made", plannedDate: "2026-10-01", askedOn: "2026-10-01" }]; delete o.pledge; });
    return open.map(o => { const c = S.contacts.find(c => c.id === o.contactId); return c.first + " " + c.last; }); });
  for (const name of [who, other]) {
    await ara(p, "show_ask_result_draft", { contact_name: name, date: "2026-10-23", meetingType: "Phone call", amount: 5000, fund: "National C3", response: "Accepted", summary: "Said yes on the call.", nextStep: "Thank them", nextDue: "2026-10-30" });
    for (let i = 0; i < 3 && !(await p.isVisible("[data-act=save]")); i++) await p.waitForTimeout(200);
    await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  }
  const st = await state(p), oid = (n) => st.opps.find(o => o.stage !== "Closed" && st.contacts.find(c => c.id === o.contactId && c.first + " " + c.last === n));
  const o1 = oid(who), o2 = oid(other);
  ok(o1 && o1.stage === "Commitment" && o1.pledge && o1.pledge.outright, "an accepted outright ask did not move to Commitment: " + (o1 && o1.stage));
  ok(o2 && o2.stage === "Ask Made" && !o2.pledge, "an accepted pledge ask did not stay in Ask Made for Record pledge: " + (o2 && o2.stage));
  /* the officer gave a next step, so it is the follow-up and no automatic one is added (Kip, Dec 16: two tasks for one thing) */
  ok(st.tasks.some(k => k.oppId === o1.id && k.follow && !k.done) && !st.tasks.some(k => k.oppId === o1.id && /^Follow up on agreed/.test(k.text)), "the next step isn't the only follow-up task");
  const body = await p.evaluate((id) => { S.sel.opp = id; go("opp"); return document.body.innerText; }, o1.id);
  ok(/Agreed, gift to follow/.test(body), "the opportunity does not show the agreed gift");
  await ara(p, "show_gift_draft", { contact_name: who, amount: 5000, date: "2026-10-24", method: "Check" });
  await p.tap("[data-act=save]"); await p.waitForTimeout(500);
  const o3 = (await state(p)).opps.find(o => o.id === o1.id);
  ok(o3.stage === "Closed" && o3.closed === "Won" && (await state(p)).tasks.filter(k => k.oppId === o1.id && /^Follow up on agreed gift/.test(k.text)).every(k => k.done), "Record gift did not close the agreed outright gift as Closed Won");
});
test("Home: Needs attention has filter chips and urgency groups; the overview panel is last", async (p) => {
  await signIn(p); await tab(p, "Home");
  const chips = await p.$$eval(".na-chips button", bs => bs.map(b => b.textContent.trim()));
  ok(["All", "Overdue", "Opportunities", "Tasks", "Contacts"].every((k, i) => chips[i] && chips[i].startsWith(k)), "Needs attention chips missing: " + chips.join(" | "));
  ok(await p.evaluate(() => { const ps = [...document.querySelectorAll("main > section.panel")]; return /From first contact to Closed Won/.test(ps[ps.length - 1].textContent); }), "the overview panel is not last on Home");
  await p.tap(".na-chips button >> text=Tasks"); await p.waitForTimeout(250);
  ok(await p.evaluate(() => [...document.querySelectorAll(".na-chips ~ .row")].every(r => r.dataset.go === "tasks" || r.dataset.form === "response" || r.dataset.mnotes)), "the Tasks chip shows more than tasks"); /* a meeting that needs notes is a to-do too (Dec 11) */ // a Check on the answer task links to the response form (Oct 28)
  ok((await state(p)).naFilter === "tasks", "the chip choice is not remembered");
  const r = await ara(p, "show_needs_attention", { filter: "overdue" });
  ok(r.ok && r.filter === "Overdue" && (await state(p)).naFilter === "overdue", "Ara cannot filter Needs attention");
});
test("Ask Made has one stage button; Record gift before a pledge is in the empty Pledges and installments panel (Carverhill, Dec 11), and Record gift in Commitment applies to the pledge", async (p) => {
  await signIn(p);
  const name = await p.evaluate(() => { const S = window.__demo.state, o = S.opps.find(o => o.stage === "Ask Made" && (o.asks[0] || {}).askType !== "Outright"); const c = o && S.contacts.find(c => c.id === o.contactId); return o && c.first + " " + c.last; });
  ok(name, "no Ask Made pledge opportunity in the seed");
  await tab(p, "Opportunities"); await p.tap(`text=${name}`); await p.waitForTimeout(300);
  ok(await p.locator("button.btn.blue[data-form=response] >> text=Record the response").count() && !(await p.locator(".sbtns button.btn.out[data-form=gift]").count()) && await p.locator("main button.btn.out[data-form=gift] >> text=Record gift").count(), "Ask Made awaiting its answer is missing Record the response (Oct 28), still has a second stage button, or the pledges panel has no Record gift");
  await p.evaluate((name) => { const S = window.__demo.state, c = S.contacts.find(c => c.first + " " + c.last === name), o = S.opps.find(o => o.contactId === c.id && o.stage !== "Closed"); o.stage = "Commitment"; o.pledge = { amount: 3000, fund: "National C3", confirmedBy: "Email", installments: 3, frequency: "Annual", firstAmount: 1000, firstDue: "2026-12-01" }; }, name);
  await tab(p, "Home"); await tab(p, "Opportunities"); await p.tap(`text=${name}`); await p.waitForTimeout(300);
  ok(await p.locator("button.btn.blue >> text=Record gift").count(), "Commitment's button is not Record gift");
  await p.tap("button.btn.blue >> text=Record gift"); await p.waitForTimeout(300);
  ok(await p.inputValue("#f_amount").then(v => /1,?000/.test(v)), "Record gift in Commitment did not fill in the scheduled first gift");
  ok(/applied to the (pledge|commitment)/.test(await p.evaluate(() => document.body.innerText)), "the form does not say the gift is applied to the pledge");
});
test("Planning an ask: the entity set on the opportunity is on the form, and Ara is told not to ask for it", async (p) => {
  await signIn(p);
  await ara(p, "show_contact_draft", { first: "Lee", last: "Park", email: "lee@example.org", capacity: "B" });
  await said(p, "B."); await ara(p, "show_contact_draft", { first: "Lee", last: "Park", email: "lee@example.org", capacity: "B" });
  for (let i = 0; i < 3 && !(await p.isVisible("[data-act=save]")); i++) await p.waitForTimeout(200);
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  await said(p, "Create an opportunity for Lee.");
  await ara(p, "show_opportunity_draft", { contact_name: "Lee Park" });
  await p.selectOption("#f_fund", "North Dakota C4"); await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  await p.evaluate(() => { window.__demo.state.opps.find(o => o.name.startsWith("Park")).stage = "Cultivation"; });
  await said(p, "Plan an ask for Lee.");
  const r = await ara(p, "show_ask_plan_draft", { contact_name: "Lee Park" });
  ok((await p.inputValue("#f_fund")) === "North Dakota C4", "the planned ask form did not take the opportunity's entity");
  ok(/Already on the form[^.]*Entity: North Dakota C4/ /* Ara hears spoken names (Oct 31) */.test(r.status || r.next) && /Never ask for these again/.test(r.status || r.next), "Ara was not told the entity is already set: " + JSON.stringify(r));
  ok(!r.still_needed.includes("Entity") && /already set/.test(r.still_needed[0]), "Ara was asked for the entity again");
});
test("Opportunity: an unrated contact gets the checklist, not the form (voice and touch)", async (p) => {
  await signIn(p);
  await ara(p, "show_contact_draft", { first: "Noor", last: "Haddad", email: "noor@example.org", mobile: "(555) 010-0199" });
  for (let i = 0; i < 3 && !(await p.isVisible("[data-act=save]")); i++) await p.waitForTimeout(200);
  await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  const r = await ara(p, "show_opportunity_draft", { contact_name: "Noor Haddad" });
  ok(r.ok === false && /only when all of these are true/.test(r.error) && /capacity rating \(not yet/.test(r.error), "Ara was not given the checklist: " + JSON.stringify(r).slice(0, 160));
  ok(!(await p.isVisible("[data-act=save]")), "the opportunity form opened anyway");
  ok(!(await p.isVisible("main [data-form=opportunity]")), "Create opportunity is offered before a capacity rating (Dec 11: rating first)");
  ok(await p.isVisible(".gate li.gnext"), "the missing item is not marked");
  ok(await p.isVisible("text=To create an opportunity"), "the record has no To create an opportunity checklist");
  await p.tap("main [data-rate]"); await p.waitForTimeout(200); await p.tap("[data-rt=B]"); await p.waitForTimeout(400);
  ok((await state(p)).contacts.find(c => c.first === "Noor").capacity === "B", "rating not saved");
  await p.tap("main [data-form=opportunity]"); await p.waitForTimeout(300);
  ok(await p.isVisible("[data-act=save]"), "Create opportunity did not open the form after rating");
  ok(await p.isVisible("#f_investor") && await p.isDisabled("#f_owner") && /Qualification/.test(await p.textContent("#overlay")) && await p.isVisible("#overlay [data-act=close]"), "the form lacks the Investor contact, the greyed Gift officer, the Qualification note or the X (Dec 11)");
  await p.tap("[data-act=close]"); await p.waitForTimeout(300);
  ok(await p.isVisible("main [data-form=opportunity]"), "the record does not offer Create opportunity once rated");
  await tab(p, "Contacts");
  ok(await p.isVisible(".row:has-text('Haddad, Noor') .alert.ok"), "the list does not show Ready for opportunity");
  ok(!(await p.$("[data-act2=cfilt][data-v=ready]")), "the Contacts list still has the Ready view (guide views only, Dec 11)");
  await tab(p, "Home");
  ok(await p.isVisible("text=Noor meets every requirement"), "Needs attention does not list Noor as ready");
});
test("Guided flow: a Next: line in the list; the opportunity has the stage button, four tiles and the save shown, no Next: line or checklist (Dec 11)", async (p) => {
  await signIn(p); await tab(p, "Opportunities");
  ok(await p.isVisible(".row:has-text('Ken Ito') .nextline"), "the list has no Next: line for Ken");
  ok(/record Ken's answer/.test(await p.textContent(".row:has-text('Ken Ito') .nextline")), "Ken's Next: line is wrong");
  await p.tap(".row:has-text('James Okafor')"); await p.waitForTimeout(400);
  ok(!(await p.$(".nextp")) && !/To reach|Next: /.test(await p.textContent("main")), "the opportunity still has the Next: line or the To reach checklist (Carverhill, Dec 11: previous design)");
  const btns = await p.evaluate(() => [...document.querySelectorAll("main .sbtns button")].map(b => b.textContent.trim()));
  ok(btns.length === 1 && btns[0] === "Move to Cultivation" && await p.isVisible(".cultp:has-text('Move to Cultivation?')"), "a ready opportunity's stage button should read Move to Cultivation, with the panel still shown (Carverhill, Dec 13; was Log interaction): " + JSON.stringify(btns));
  ok(await p.locator(".track div").count() === 7 && /Qualif/.test(await p.textContent(".track div.on")), "the stepper does not mark Qualification as the current stage");
  ok(JSON.stringify(await p.$$eval("main .tiles .k", ks => ks.map(k => k.textContent))) === '["Potential","Asked","Committed","Received"]', "the money tiles aren't Potential, Asked, Committed, Received");
  await ara(p, "show_ask_plan_draft", { contact_name: "Ruth Abernathy", fund: "National C3", campaign: "National", plannedDate: "2026-12-01", amount: 50000 });
  await p.tap("[data-act=save]"); await p.waitForTimeout(500);
  ok(/Planned ask saved/.test(await p.textContent(".nextblk .justsaved")), "the record does not show the save");
  ok(/Record the ask/.test(await p.textContent("main .sbtns")), "the header has no Record the ask button");
  ok(!(await p.$(".whatnext")), "the old What's next card is still there");
  await p.tap("main .sbtns .btn.blue"); await p.waitForTimeout(400);
  ok(/the ask/.test(await p.textContent("#overlay")), "the Next block's button did not open the Record the ask form");
  await p.tap("[data-act=close]"); await p.waitForTimeout(300);
  await ara(p, "show_contact_draft", { first: "Lee", last: "Park", email: "lee.park@example.org" });
  await p.tap("[data-act=save]"); await p.waitForTimeout(500);
  ok(/Contact saved/.test(await p.textContent(".nextblk .justsaved")) && !/Next: /.test(await p.textContent("main")) && /Contact/.test(await p.textContent(".track div.on")), "the new contact should show the save and the stage bar, with no Next: line (Dec 11)");
  ok(/To create an opportunity/.test(await p.textContent("main")) && !(await p.isVisible("main [data-form=opportunity]")), "an unrated contact should show the checklist, not Create opportunity");
  await p.tap("main [data-rate]"); await p.waitForTimeout(250); await p.tap("[data-rt=C]"); await p.waitForTimeout(400);
  ok(await p.isVisible("main [data-form=opportunity]"), "after the rating the record does not offer Create opportunity");
  await tab(p, "Home"); await tab(p, "Contacts"); await p.tap("text=Park, Lee"); await p.waitForTimeout(300);
  ok(!(await p.$(".justsaved")), "the saved line stayed after leaving the record");
});
test("Contact next-step button: Log interaction, Set capacity, Create opportunity, then the opportunity's own; none for an ally (Carverhill, Dec 13)", async (p) => {
  await signIn(p);
  const btn = async () => p.evaluate(() => [...document.querySelectorAll("main .sbtns button")].map(b => b.textContent.trim()).join("|"));
  await ara(p, "show_contact_draft", { first: "Lee", last: "Park", email: "lee.park@example.org" });
  await p.tap("[data-act=save]"); await p.waitForTimeout(500);
  ok((await btn()) === "Log interaction", "a new contact's button is not Log interaction: " + await btn());
  await p.tap("main .sbtns .btn.blue"); await p.waitForTimeout(400);
  ok(/Meeting or call/.test(await p.textContent("#overlay")), "Log interaction did not open the Meeting or call form");
  await p.tap("[data-act=close]"); await p.waitForTimeout(300);
  await p.evaluate(() => { const S = window.__demo.state, c = S.contacts.find(c => c.first === "Lee"); S.interactions.push({ id: "t1", contactId: c.id, date: todayISO(), type: "Phone call", summary: "Intro call" }); render(); });
  ok((await btn()) === "Set capacity rating", "after an interaction the button is not Set capacity rating: " + await btn());
  await p.tap("main .sbtns .btn.blue"); await p.waitForTimeout(250); await p.tap("[data-rt=C]"); await p.waitForTimeout(400);
  ok((await btn()) === "Create opportunity", "after the rating the button is not Create opportunity: " + await btn());
  await p.tap("main .sbtns .btn.blue"); await p.waitForTimeout(400);
  ok(await p.isVisible("#f_investor"), "Create opportunity did not open the New opportunity form");
  await p.tap("[data-act=close]"); await p.waitForTimeout(300);
  const seeded = await p.evaluate(() => { const S = window.__demo.state, o = S.opps.find(o => o.stage !== "Closed" && oppPrimary(o)); S.sel.contact = o.contactId; go("contact");
    const label = [...document.querySelectorAll("main .sbtns button")].map(b => b.textContent.trim()).join("|"), want = oppPrimary(o).label;
    const c = contactById(o.contactId); S.opps = S.opps.filter(x => x !== o); c.ally = true; render();
    return { label, want, ally: document.querySelectorAll("main .sbtns button").length, actions: !!document.querySelector("main [data-cactions]") }; });
  ok(seeded.label === seeded.want, `a contact with an open opportunity shows "${seeded.label}", not the opportunity's "${seeded.want}"`);
  ok(seeded.ally === 0 && seeded.actions, "an ally still has a next-step button, or lost Actions");
});
test("Details always open on a phone, with every setting of the contact and the opportunity, set or not (Carverhill, Dec 13)", async (p) => {
  await signIn(p);
  const r = await p.evaluate(() => { const S = window.__demo.state, o = S.opps.find(o => o.stage !== "Closed"); S.sel.contact = o.contactId; go("contact");
    const h = [...document.querySelectorAll("main .panel > .ph h2")].find(x => x.textContent === "Details"), dts = h ? [...h.closest(".panel").querySelectorAll("dt")].map(d => d.textContent) : [];
    const folded = !!document.querySelector("main details"); o.notes = ""; S.sel.opp = o.id; go("opp");
    return { dts, folded, oppNotes: [...document.querySelectorAll("main dt")].some(d => d.textContent === "Notes") }; });
  ok(!r.folded && r.dts.length, "the contact's Details is still folded, or missing");
  for (const k of ["Email", "Mobile", "How we met", "Capacity rating", "Gift officer", "Email permitted", "Calls permitted", "Texting permitted", "Texting permission source", "Ally - Do Not Solicit", "Do Not Contact"]) ok(r.dts.includes(k), "Details lacks " + k + ": " + r.dts.join(", "));
  ok(r.oppNotes, "People and details hides Notes when there are none");
});
test("Move to Cultivation: a ready opportunity's stage button and its contact's button move it in one tap (Carverhill, Dec 13)", async (p) => {
  await signIn(p); await tab(p, "Opportunities"); await p.tap(".row:has-text('James Okafor')"); await p.waitForTimeout(400);
  const cid = await p.evaluate(() => oppById(S.sel.opp).contactId);
  await p.evaluate((id) => { S.sel.contact = id; go("contact"); }, cid); await p.waitForTimeout(300);
  ok((await p.textContent("main .sbtns")).trim() === "Move to Cultivation", "the contact's button doesn't mirror Move to Cultivation: " + await p.textContent("main .sbtns"));
  await p.tap("main .sbtns .btn.blue"); await p.waitForTimeout(600);
  const st = await state(p); ok(st.opps.find(o => o.contactId === cid && o.stage !== "Closed").stage === "Cultivation", "the contact's Move to Cultivation button didn't move the opportunity");
  ok((await p.textContent("main .sbtns")).trim() === "+ Add planned ask", "after the move the contact's button isn't + Add planned ask: " + await p.textContent("main .sbtns"));
});
test("Record the ask: Next step and its due date are starred unless the answer is Declined (Carverhill, Dec 13)", async (p) => {
  await signIn(p);
  const r = await p.evaluate(() => { const S = window.__demo.state, o = S.opps.find(o => o.stage === "Ask Planning") || S.opps.find(o => o.stage !== "Closed"); o.stage = "Ask Planning"; openForm("ask", o.contactId);
    const star = () => ["nextStep", "nextDue"].map(k => !!document.querySelector(`#f_${k}`) && !!document.getElementById("f_" + k).closest(".fld").querySelector(".req"));
    const set = (v) => { const el = document.getElementById("f_response"); el.value = v; el.dispatchEvent(new Event("change", { bubbles: true })); return star(); };
    return { awaiting: set("Awaiting"), declined: set("Declined") }; });
  ok(r.awaiting.every(Boolean), "Next step or its due date isn't starred for Awaiting: " + JSON.stringify(r));
  ok(!r.declined.some(Boolean), "Next step is still starred for Declined: " + JSON.stringify(r));
});
test("Stage bar: the stage the blue button moves to is dashed, on the Opportunity and the Contact; none when the button doesn't move it (Carverhill, Dec 13)", async (p) => {
  await signIn(p);
  const r = await p.evaluate(() => { const S = window.__demo.state, out = {}, dashed = () => [...document.querySelectorAll("main .track div.avail")].map(d => d.textContent);
    for (const o of S.opps.filter(o => o.stage !== "Closed")) { S.sel.opp = o.id; go("opp"); const btn = (document.querySelector("main .sbtns .btn") || {}).textContent;
      S.sel.contact = o.contactId; go("contact"); out[o.stage + " / " + btn] = { opp: dashed(), contact: dashed() }; }
    return out; });
  const want = { "+ Add planned ask": "Plan ask", "Record the ask": "Ask Made", "Record pledge": "Commit", "Move to Cultivation": "Cultiv." };
  for (const [k, v] of Object.entries(r)) { const btn = k.split(" / ")[1], w = want[btn];
    if (btn === "Record gift") ok(v.opp.length === 1 && /Won|Closed|Commit/.test(v.opp[0]), k + ": " + JSON.stringify(v));
    else if (w) ok(v.opp.join() === w && v.contact.join() === w, k + " should dash " + w + ": " + JSON.stringify(v));
    else if (/Log interaction|Record the response|Accept/.test(btn || "")) ok(!v.opp.length, k + " dashes a stage the button doesn't move to: " + JSON.stringify(v)); }
  ok(Object.keys(r).length >= 3, "too few open opportunities to judge: " + JSON.stringify(r));
});
test("Opportunities and Tasks have search and filter chips like Contacts, and Ara can open a view", async (p) => {
  await signIn(p);
  await tab(p, "Opportunities");
  ok(await p.isVisible("#oSearch"), "Opportunities has no search box");
  for (const c of ["Open", "Needs attention", "Asks this quarter", "Pledges to record", "Closed this year"]) ok(await p.isVisible(`.cfilt button:has-text("${c}")`), "missing chip " + c);
  const openN = await p.evaluate(() => window.__demo.state.opps.filter(o => o.stage !== "Closed").length);
  ok((await p.$$("main [data-opp]")).length === openN, "Open view doesn't list every open opportunity");
  await p.fill("#oSearch", "ruth"); await p.waitForTimeout(150);
  const vis = await p.$$eval("main [data-opp]", rs => rs.filter(r => r.style.display !== "none").map(r => r.textContent));
  ok(vis.length === 1 && /Ruth/.test(vis[0]), "search didn't narrow to Ruth: " + vis.length);
  await p.tap('.cfilt button:has-text("Pledges to record")'); await p.waitForTimeout(250);
  const want = await p.evaluate(() => window.__demo.state.opps.filter(o => o.stage === "Ask Made" && o.asks && o.asks[0] && (o.asks[0].status === "Accepted" || /Agreed/.test(o.asks[0].status))).length);
  ok((await p.$$("main [data-opp]")).length === want, "Pledges to record shows the wrong opportunities");
  await p.tap('.seg button:has-text("Board")'); await p.waitForTimeout(250);
  ok((await p.$$("main .card[data-opp]")).length === want, "Board doesn't follow the chip");
  // Tasks
  await tab(p, "Tasks");
  ok(await p.isVisible("#tSearch"), "Tasks has no search box");
  for (const c of ["Open", "Overdue", "This week", "Waiting", "Done"]) ok(await p.isVisible(`.cfilt button:has-text("${c}")`), "missing task chip " + c);
  ok(!(await p.isVisible(".ph h2:has-text('Done')")), "the separate Done panel is still there");
  await p.tap('.cfilt button:has-text("Overdue")'); await p.waitForTimeout(250);
  const od = await p.evaluate(() => window.__demo.state.tasks.filter(t => !t.done && t.due && t.due < new Date().toISOString().slice(0, 10)).length);
  ok((await p.$$("main .trow")).length === od, "Overdue shows the wrong tasks");
  // Ara opens a view
  const r = await ara(p, "show_list", { list: "tasks", view: "done" });
  ok(r.ok && /Done/.test(r.showing), "show_list failed: " + JSON.stringify(r));
  ok((await state(p)).tFilter === "done" && await p.isVisible(".cfilt button.on:has-text('Done')"), "Ara didn't open the Done view");
  // Nov 1 (Carverhill's 1:35 PM call): opportunities by stage, and only the ones ready to move on; the board opens at that stage
  const wantS = await p.evaluate(() => ({ q: S.opps.filter(o => o.stage === "Qualification").map(o => o.name), ready: S.opps.filter(readyForCultivation).map(o => o.name) }));
  await p.evaluate(() => { S.oppView = "list"; }); let rs = await ara(p, "show_list", { list: "opportunities", view: "open", stage: "qualification" }); /* case as Grok may send it */
  ok(rs.ok && rs.showing === "Opportunities in Qualification" && rs.count === wantS.q.length && rs.items.every((x, i) => x.startsWith(wantS.q[i])), "the stage list is wrong: " + JSON.stringify([rs, wantS]));
  ok((await state(p)).screen === "board" && (await state(p)).oppView === "board" && await p.isVisible(".board .col h3:has-text('Qualification')"), "the board didn't open at Qualification");
  rs = await ara(p, "show_list", { list: "opportunities", view: "open", stage: "Qualification", ready: true });
  ok(rs.ok && rs.showing === "Opportunities ready to move from Qualification to Cultivation" && wantS.ready.length > 0 && rs.count === wantS.ready.length && JSON.stringify(rs.items) === JSON.stringify(wantS.ready.slice(0, 8)) && /how many opportunities are ready to move|no opportunity is ready/.test(rs.say || ""), "the ready list is wrong: " + JSON.stringify([rs, wantS]));
  rs = await ara(p, "show_list", { list: "opportunities", view: "open", stage: "Cultivation", ready: true });
  ok(rs.ok && rs.showing === "Opportunities in Cultivation" && /only applies to Qualification/.test(rs.note || ""), "ready on another stage wasn't explained: " + JSON.stringify(rs));
});

test("Ken's last gift gives its year once, and a defer reason ending in a full stop isn't doubled in History", async (p) => {
  await signIn(p);
  const r = await ara(p, "get_giving", { contact_name: "Ken Ito" });
  ok(/^\$12,000 on October 2, 2025 to /.test(r.last_gift), "the last gift's date is wrong: " + r.last_gift);
  await tab(p, "Opportunities"); await p.tap(".row:has-text('James Okafor')"); await p.waitForTimeout(400);
  await p.tap(".cultp [data-act2=cultdefer]"); await p.waitForTimeout(400);
  await p.selectOption("#f_decision", "Defer"); await p.fill("#f_reason", "Wait for his board meeting."); await p.fill("#f_reconsiderOn", "2026-11-07");
  await p.tap("[data-act=save]"); await p.waitForTimeout(500);
  const h = (await state(p)).history.map(x => x.text).find(t => /deferred/.test(t));
  ok(h && /board meeting\. Reconsider on/.test(h) && !/\.\./.test(h), "the defer reason is wrong in History: " + h);
});

test("Move to Cultivation? (Dec 11, guide Figure 26): a panel under the stage bar with three ticks; Cultivation dashed; on a computer Defer asks for a reason in the panel, the dashed stage brings it back, and one click moves", async (p) => {
  await signIn(p); await tab(p, "Opportunities"); await p.tap(".row:has-text('James Okafor')"); await p.waitForTimeout(400);
  await p.setViewportSize({ width: 1280, height: 900 }); await p.waitForTimeout(400);
  ok(await p.locator(".cultp .ctick").count() === 3 && await p.isVisible(".track div.avail") && /First substantive interaction: /.test(await p.textContent(".cultp")), "the panel doesn't show the three ticks, or Cultivation isn't dashed");
  await p.tap(".cultp [data-act2=cultdefer]"); await p.waitForTimeout(300);
  ok(await p.isVisible("#cultReason") && !(await p.$("#overlay .sheet")), "Defer didn't open the reason inside the panel");
  await p.tap(".cultp [data-act2=cultdefersave]"); await p.waitForTimeout(200);
  ok(await p.isVisible("#cultErr"), "Defer saved without a reason");
  await p.fill("#cultReason", "After his board meeting"); await p.tap(".cultp [data-act2=cultdefersave]"); await p.waitForTimeout(400);
  let st = await state(p), o = st.opps.find(x => x.id === st.sel.opp);
  ok(o.defer && o.defer.reason === "After his board meeting" && !(await p.$(".cultp")) && await p.isVisible(".track div.avail[data-act2=cultopen]"), "the defer wasn't saved, or the panel stayed, or Cultivation isn't clickable");
  await p.tap(".track div.avail[data-act2=cultopen]"); await p.waitForTimeout(300);
  await p.tap(".cultp [data-act2=cultmove]"); await p.waitForTimeout(400);
  st = await state(p); o = st.opps.find(x => x.id === st.sel.opp);
  ok(o.stage === "Cultivation" && !(await p.$(".cultp")) && await p.isVisible("text=Moved to Cultivation"), "one click didn't move it to Cultivation: " + o.stage);
});
test("Plan the ask (Dec 11, Screen Mockups Figure 16; plain Dec 12): on a computer it opens inside Fundraising with no top notes, no check band, no Gift officer field and the amount's hint; participants picked from staff and contacts as chips; attachments and manager review; saving moves to Ask Planning with a reminder and the officer on the ask", async (p) => {
  await signIn(p); await tab(p, "Opportunities"); await p.tap("text=Ruth Abernathy >> nth=0"); await p.waitForTimeout(400);
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(400);
  ok(await p.isVisible(".askempty") && !(await p.$(".askempty [data-form=plan]")) && await p.isVisible("main .btn.blue[data-form=plan]"), "a Cultivation opportunity with no ask doesn't show No ask yet with + Add planned ask only as the stage button (Carverhill, Dec 12: one button, not two)");
  await p.tap("main .btn.blue[data-form=plan]"); await p.waitForTimeout(300);
  ok(await p.isVisible("#app .inlineform") && !(await p.$("#overlay .sheet")), "Plan the ask didn't open inline");
  const txt = await p.textContent("#app .inlineform");
  ok(!(await p.$("#app .inlineform .checkband")) && !(await p.$("#app .inlineform .vh")) && !/Fields marked|Check before you save/.test(txt) && !(await p.$("#app .inlineform .via")) && !(await p.$("#f_officer")), "the plain Plan the ask still shows a top note, the check band, a filled in tag or the Gift officer field (Carverhill, Dec 12)");
  ok(/Plan the ask/.test(txt) && /lifetime giving/.test(await p.textContent("#app .inlineform .fhint")) && /Optional · can be filled in later/.test(txt) && /7 days before the planned ask date/.test(txt), "the heading, the amount's hint, the optional heading or the reminder line is missing");
  ok(!(await p.$("#app .inlineform .fld.miss")), "a fresh form shows required fields in red before anything was done (Carverhill, Dec 12: the star only)");
  await p.focus("#f_amount"); await p.keyboard.press("Tab"); await p.waitForTimeout(100);
  ok(await p.$("#app .inlineform .fld.miss #f_amount") && !(await p.$("#app .inlineform .fld.miss #f_plannedDate")), "leaving Amount empty didn't turn it red, or turned another field red");
  await p.tap("#app .inlineform [data-act=save]"); await p.waitForTimeout(200);
  ok(await p.$("#app .inlineform .fld.miss #f_plannedDate"), "a Save tap didn't show the empty Planned ask date in red");
  await p.fill("#f_amount", "1"); await p.waitForTimeout(100);
  ok(!(await p.$("#app .inlineform .fld.miss #f_amount")), "typing in Amount didn't take its red away");
  ok(await p.isVisible("#app .inlineform .attach.off:has-text('Attachments come with the CRM build')") && !(await p.$("#app .inlineform [data-act=attach]")), "Attachments isn't the greyed line");
  await p.click("#f_participants"); await p.keyboard.type("l"); await p.waitForTimeout(150);
  ok(!(await p.$("#pp_participants .ppopt")) && /Type 2 letters/.test(await p.textContent("#pp_participants")), "the picker lists names before 2 letters are typed (thousands of contacts)");
  await p.keyboard.type("u"); await p.waitForTimeout(150);
  ok(await p.isVisible("#pp_participants .ppopt:has-text('Luis Ortega')") && !(await p.$("#pp_participants .ppopt:has-text('Ruth Abernathy')")), "typing lu didn't list Luis Ortega (staff), or the list offers the investor");
  await p.tap("#pp_participants .ppopt:has-text('Luis Ortega')"); await p.waitForTimeout(150);
  await p.keyboard.type("oka"); await p.keyboard.press("Enter"); await p.waitForTimeout(150); /* Enter adds the first match, a contact */
  ok(await p.isVisible("#app .inlineform .scchip:has-text('Luis Ortega')") && await p.isVisible("#app .inlineform .scchip:has-text('James Okafor')"), "the picker didn't add Luis Ortega and James Okafor as chips");
  await p.tap("#app .inlineform .scchip:has-text('James Okafor') button"); await p.waitForTimeout(150);
  ok(!(await p.$("#app .inlineform .scchip:has-text('James Okafor')")), "the chip's x didn't remove James Okafor");
  await p.selectOption("#f_fund", "National C3"); await p.waitForTimeout(200);
  await p.fill("#f_plannedDate", "2027-01-20"); await p.fill("#f_amount", "50000"); await p.check("#f_review");
  await p.tap("#app .inlineform [data-act=save]"); await p.waitForTimeout(500);
  const st = await state(p), c = st.contacts.find(x => x.first === "Ruth"), o = st.opps.find(x => x.contactId === c.id);
  ok(o.stage === "Ask Planning" && o.asks[0].review === "Requested" && o.asks[0].participants === "Luis Ortega" && !!o.asks[0].officer && st.tasks.some(t => t.oppId === o.id && /2027-01-13/.test(t.due)), "the save didn't move to Ask Planning with review and a reminder 7 days before: " + JSON.stringify([o.stage, o.asks[0], st.tasks.filter(t => t.oppId === o.id)]));
  ok(await p.isVisible("text=Review requested") && st.history.some(h => /Manager review requested/.test(h.text)), "no Review requested pill or History line");
});
test("Recording the ask (Dec 11, guide item 6.5): Record the ask opens the Meeting or call form with the ask ticked; Countered shows the counter section and adds the agreed ask with its terms; unticking goes back; an unplanned ask is ticked from a meeting", async (p) => {
  await signIn(p); await tab(p, "Opportunities"); await p.tap("text=Elena Vasquez >> nth=0"); await p.waitForTimeout(400);
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(400);
  await p.tap("main .sbtns .btn:has-text('Record the ask')"); await p.waitForTimeout(300);
  const F = "#app .inlineform";
  ok(await p.isVisible(F + " #f_includesAsk:checked") && /Record the ask/.test(await p.textContent(F)) && await p.inputValue(F + " #f_outcome") === "Ask made" && await p.isDisabled(F + " #f_nextStep"), "Record the ask didn't open its form inline with the ask ticked and the next step waiting");
  ok(/\$40,000 · /.test(await p.inputValue(F + " #f_askLine")) && !(await p.$(F + " .fbox.counter")), "the planned ask line is missing, or the counter shows before Countered");
  const order = await p.evaluate((F) => [...document.querySelectorAll(F + " [id^=f_]")].map(e => e.id.slice(2)), F);
  ok(!(await p.$(F + " #f_subject")) && !(await p.$(F + " #f_forName")) && order.join() === "status,meetingType,date,substantive,outcome,includesAsk,askLine,amount,response,fund,summary,nextStep,nextDue", "Record the ask's fields or their order (Dec 21): " + order);
  const star = (k) => p.evaluate(([F, k]) => !!document.querySelector(F + " #f_" + k).closest(".fld").querySelector(".req"), [F, k]);
  ok(/Notes - key points/.test(await p.textContent(F)) && await star("summary") && await star("nextStep") && await star("nextDue"), "Notes - key points, Next step or its due date isn't starred from the start");
  await p.selectOption(F + " #f_response", "Declined"); await p.waitForTimeout(250);
  ok(!(await star("nextStep")) && !(await star("nextDue")) && await p.inputValue(F + " #f_nextStep") === "", "Declined still asks for a next step");
  await p.selectOption(F + " #f_response", "Awaiting"); await p.waitForTimeout(250);
  ok(/^Follow up with Elena to get an answer on the ask$/.test(await p.inputValue(F + " #f_nextStep")) && await p.inputValue(F + " #f_nextDue"), "Awaiting didn't start with the standard follow-up");
  await p.selectOption(F + " #f_response", "Accepted"); await p.waitForTimeout(250);
  ok(await p.inputValue(F + " #f_nextStep") === "Follow up on agreed gift: $40,000", "Accepted didn't change the standard follow-up: " + await p.inputValue(F + " #f_nextStep"));
  await p.fill(F + " #f_amount", "45000"); await p.locator(F + " #f_amount").blur(); await p.waitForTimeout(150);
  ok(await p.inputValue(F + " #f_nextStep") === "Follow up on agreed gift: $45,000", "the standard follow-up didn't follow the amount"); await p.fill(F + " #f_amount", "40000"); await p.locator(F + " #f_amount").blur();
  await p.selectOption(F + " #f_meetingType", "In person");
  await p.selectOption(F + " #f_response", "Countered"); await p.waitForTimeout(250);
  ok(await p.isVisible(F + " .fbox.counter #f_agreedAmount") && /Same as the ask/.test(await p.textContent(F + " .fbox.counter")) && !(await p.isDisabled(F + " #f_nextStep")), "Countered didn't show the counter section or open the next step");
  await p.fill(F + " #f_nextStep", "Follow up on the agreed pledge"); await p.fill(F + " #f_nextDue", "2026-12-20");
  ok(/outright gift agreed/.test(await p.textContent(F)), "the footer doesn't say what saving the counter does");
  await p.tap(F + " [data-act=save]"); await p.waitForTimeout(300);
  ok(await p.isVisible("text=Fill in Notes - key points before saving."), "the ask saved without its key points");
  await p.fill(F + " #f_summary", "They want to spread it out."); await p.tap(F + " [data-act=save]"); await p.waitForTimeout(300);
  ok(await p.isVisible("text=Add the counter amount before saving."), "a counter saved without its amount");
  await p.fill(F + " #f_agreedAmount", "30000"); await p.fill(F + " #f_terms", "Over three years"); await p.tap(F + " [data-act=save]"); await p.waitForTimeout(500);
  let st = await state(p), c = st.contacts.find(x => x.first === "Elena"), o = st.opps.find(x => x.contactId === c.id);
  ok(o.stage === "Commitment" /* Elena's ask is outright: the agreed counter is the commitment */ && o.asks[0].amount === 30000 && o.asks[0].terms === "Over three years" && o.asks[1].status === "Countered", "the counter wasn't recorded: " + JSON.stringify([o.stage, o.asks.slice(0, 2)]));
  ok(st.interactions.some(i => i.oppId === o.id && i.kind === "ask" && i.subject === "Meeting with Elena Vasquez") && st.tasks.filter(k => k.oppId === o.id && k.follow).length === 1 && st.history.filter(h => /^Task added: Follow up on the agreed pledge/.test(h.text)).length === 1 && st.history.some(h => /terms: Over three years/.test(h.text)), "the meeting or the terms didn't reach History");
  // Ruth: Cultivation, no planned ask; a meeting ticks the ask in and out
  await p.evaluate(() => { const c = S.contacts.find(x => x.first === "Ruth"); S.sel.opp = S.opps.find(o => o.contactId === c.id).id; S.oTab = "activities"; go("opp"); }); await p.waitForTimeout(400);
  await p.tap(".addbar [data-form=interaction]"); await p.waitForTimeout(300);
  await p.fill(F + " #f_subject", "Coffee"); await p.check(F + " #f_includesAsk"); await p.waitForTimeout(300);
  ok(await p.isVisible(F + " #f_amount") && /unplanned/.test(await p.inputValue(F + " #f_askLine")) && await p.evaluate(() => readDraft().subject) === "Coffee", "ticking the ask on a meeting didn't turn it into the ask form for an unplanned ask");
  await p.uncheck(F + " #f_includesAsk"); await p.waitForTimeout(300);
  ok(!(await p.$(F + " #f_amount")) && await p.inputValue(F + " #f_subject") === "Coffee" && await p.isVisible(F + " #f_status"), "unticking didn't go back to the Meeting or call form");
});
test("The opportunity at Ask Made (Dec 11, guide item 6.6): the verbal amount under Committed, the first ask under Asked, Ask history keeps the countered ask with its terms and Record pledge on the agreed one", async (p) => {
  await signIn(p); await tab(p, "Opportunities"); await p.tap("text=Ken Ito >> nth=0"); await p.waitForTimeout(400);
  await p.tap("button.btn.blue[data-form=response]"); await p.waitForTimeout(300);
  await p.selectOption("#f_response", "Countered"); await p.waitForTimeout(250);
  await p.fill("#f_agreedAmount", "20000"); await p.fill("#f_terms", "Over two years"); await p.fill("#f_nextStep", "Send the pledge form"); await p.fill("#f_nextDue", "2026-12-20");
  await p.tap("[data-act=save]"); await p.waitForTimeout(500);
  const tiles = await p.$$eval(".tiles .tile", ts => ts.map(t => t.innerText.replace(/\s+/g, " ")));
  ok(/Asked \$20,000 first ask \$30,000 · countered/.test(tiles[1]) && /Committed \$0 \$20,000 verbal/.test(tiles[2]), "the tile notes are wrong: " + JSON.stringify(tiles));
  ok(!(await p.isVisible(".hero .alert.ok")), "the green Agreed alert is still in the header");
  const rows = await p.$$eval(".askrow", rs => rs.map(r => r.innerText.replace(/\s+/g, " ")));
  ok(rows.length === 2 && /Agreed, pledge to follow/.test(rows[0]) && /Record pledge/.test(rows[0]) && /Countered → \$20,000/.test(rows[1]) && /Over two years/.test(rows[1]), "Ask history is wrong: " + JSON.stringify(rows));
  ok(/2 · newest first/.test(await p.textContent(".ph:has(h2:text(\"Ask history\")) .meta")) && await p.isVisible("text=Recording the pledge moves the opportunity to Commitment."), "no Ask history count or empty pledges panel");
  ok(await p.isVisible(".hero .btn.blue[data-form=pledge]") && !(await p.$(".askempty [data-form=pledge]")) && await p.isVisible(".askempty [data-form=gift]"), "Record pledge is repeated in the Pledges panel, or Record gift is missing there (Carverhill, Dec 12: one stage button)");
});
test("Recording the pledge (Dec 11, guide item 6.7): the schedule preview splits the total by frequency, soft credit chips, the first payment received with the pledge closes it as Closed Won", async (p) => {
  await signIn(p); await tab(p, "Opportunities"); await p.tap("text=Ken Ito >> nth=0"); await p.waitForTimeout(400);
  await p.tap("button.btn.blue[data-form=response]"); await p.waitForTimeout(300);
  await p.selectOption("#f_response", "Countered"); await p.waitForTimeout(250);
  await p.fill("#f_agreedAmount", "20000"); await p.fill("#f_nextStep", "Send the pledge form"); await p.fill("#f_nextDue", "2026-12-20");
  await p.tap("[data-act=save]"); await p.waitForTimeout(500);
  await p.tap(".askrow [data-form=pledge]"); await p.waitForTimeout(400);
  ok(await p.inputValue("#f_investor") === "Ken Ito" && await p.inputValue("#f_amount") === "$20,000" && !(await p.$(".checkband")) && !(await p.$("#f_firstAmount")), "the pledge form doesn't start from the agreed ask with the investor as hard credit");
  await p.selectOption("#f_frequency", "Quarterly"); await p.waitForTimeout(200);
  await p.fill("#f_installments", "3"); await p.press("#f_installments", "Tab"); await p.waitForTimeout(200);
  await p.fill("#f_firstDue", "2027-01-31"); await p.press("#f_firstDue", "Tab"); await p.waitForTimeout(200);
  const rows = await p.$$eval(".sched tbody tr", rs => rs.map(r => r.innerText.replace(/\s+/g, " ").trim()));
  ok(rows.length === 3 && /^1 Jan 31, 2027 \$6,666\.66 Scheduled$/.test(rows[0]) && /^2 Apr 30, 2027 \$6,666\.66/.test(rows[1]) && /^3 Jul 31, 2027 \$6,666\.68/.test(rows[2]), "the schedule preview is wrong: " + JSON.stringify(rows));
  await p.fill("#f_softCredits", "Mei Ito · spouse"); await p.tap("[data-act=chipadd]"); await p.waitForTimeout(200);
  ok(/Mei Ito · spouse/.test(await p.textContent(".chips .scchip")) && await p.inputValue("#f_softCredits") === "", "the soft credit chip wasn't added");
  await p.check("#f_firstPaid"); await p.waitForTimeout(200);
  ok(await p.isVisible("#f_method") && /Committed becomes \$20,000 · Outstanding \$13,333\.34/.test(await p.evaluate(() => document.querySelector(".sheet, .inlineform").innerText)), "the first payment tick didn't add the method or change the summary");
  await p.selectOption("#f_method", "Check"); await p.selectOption("#f_confirmedBy", "Email");
  await p.tap("[data-act=save]"); await p.waitForTimeout(500);
  const st = await state(p), o = st.opps.find(o => o.pledge && o.pledge.softCredits && o.pledge.softCredits.length);
  ok(o && o.stage === "Closed" && o.closed === "Won" && o.pledge.schedule.length === 3 && o.pledge.payments.length === 1 && o.pledge.payments[0].amount === 6666.66, "the pledge with its first payment didn't close Closed Won: " + JSON.stringify(o && o.pledge));
  const inst = await p.$$eval("table.sched tbody tr", rs => rs.map(r => r.innerText.replace(/\s+/g, " ").trim()));
  ok(inst.length === 3 && /Paid$/.test(inst[0]) && /Scheduled$/.test(inst[1]), "the Pledge and installments panel doesn't list each installment: " + JSON.stringify(inst));
  const band = await p.evaluate(() => pledgeBand({ asks: [{ amount: 20000, status: "Made" }] }));
  ok(/The \$20,000 ask is still awaiting a response\. Saving this pledge will mark it Accepted on the pledge date\./.test(band), "no awaiting band: " + band);
});
test("Oct 28 ask follow-up: an awaiting ask creates the 14-day check task, its text links to the response field, the answer or a gift marks it done", async (p) => {
  await signIn(p);
  // two open opportunities with a planned ask; the ask is recorded with the answer still to come
  const [who, other] = await p.evaluate(() => { const S = window.__demo.state, open = S.opps.filter(o => o.stage !== "Closed").slice(0, 2);
    open.forEach((o, i) => { o.stage = "Ask Planning"; o.asks = [{ fund: "National C3", campaign: "National", amount: 5000, askType: i ? "Pledge" : "Outright", status: "Planned", plannedDate: "2026-10-20" }]; delete o.pledge; });
    S.tasks = S.tasks.filter(t => !open.some(o => o.id === t.oppId)); return open.map(o => { const c = S.contacts.find(c => c.id === o.contactId); return c.first + " " + c.last; }); });
  for (const name of [who, other]) {
    const r = await ara(p, "show_ask_result_draft", { contact_name: name, date: "2026-10-21", meetingType: "Phone call", response: "Awaiting", summary: "Made the ask on the call; they'll think it over.", nextStep: "Send the proposal", nextDue: "2026-10-25" });
    ok(/Awaiting/.test(await p.inputValue("#f_response")), "the ask draft didn't take Awaiting: " + JSON.stringify(r));
    await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  }
  let st = await state(p); const oid = (n) => st.opps.find(o => o.stage !== "Closed" && st.contacts.find(c => c.id === o.contactId && c.first + " " + c.last === n));
  // the officer's next step on an awaiting ask is the follow-up task itself (one task, linked to Record the response)
  const o1 = oid(who), o2 = oid(other), check = (o) => st.tasks.find(k => k.oppId === o.id && k.askCheck && k.text === "Send the proposal");
  ok(o1.stage === "Ask Made" && o1.asks[0].status === "Made" && check(o1) && !check(o1).done && check(o1).due === "2026-10-25" && !st.tasks.some(k => k.oppId === o1.id && /^Check on the answer/.test(k.text)), "an awaiting ask's next step isn't its one follow-up task: " + JSON.stringify(st.tasks.filter(k => k.oppId === o1.id)));
  ok(/Task added: Send the proposal by Oct 25 \(the follow-up on this ask\)/.test((await p.evaluate(() => document.body.innerText))), "History doesn't state the task was added");
  // Tasks list: the task's text is a link that opens the opportunity with Record the response over it, Response focused
  await tab(p, "Tasks"); await p.waitForTimeout(300);
  const link = p.locator(`.trow[data-tid="${check(o1).id}"] .fchip[data-form=response]`);
  ok(await p.locator(`.trow[data-tid="${check(o1).id}"] .ttext .ftext[data-form=response]`).count() === 1 && /Response: Awaiting/.test(await link.evaluate(e => e.textContent)), "the check task's text isn't tappable or the field chip doesn't show Response: Awaiting");
  ok(await link.count() === 1, "the check task's text isn't a link to the response form");
  await link.first().tap(); await p.waitForTimeout(500);
  // cancel takes the officer back to the Tasks list they came from (Oct 28); then open it again for the rest of the check
  await p.tap("#overlay [data-act=close]"); await p.waitForTimeout(400);
  ok(await p.evaluate(() => S.screen === "tasks" && !V), "cancelling the form opened from a task didn't return to the Tasks list");
  await link.first().tap(); await p.waitForTimeout(500);
  ok(await p.evaluate(() => S.screen === "opp") && (await state(p)).sel.opp === o1.id, "the task link didn't land on the opportunity");
  ok(await p.evaluate(() => /Record the response/.test(document.getElementById("overlay").textContent)), "the Record the response form isn't open");
  ok(await p.evaluate(() => document.activeElement && document.activeElement.id === "f_response"), "the Response field isn't focused: " + (await p.evaluate(() => document.activeElement && document.activeElement.id)));
  ok(await p.evaluate(() => V && V.action === "response" && V.data.date === new Date().toISOString().slice(0, 10)), "the date heard doesn't default to today");
  // Accepted (outright): Commitment, the agreed-gift follow-up, and the check task done
  await p.selectOption("#f_response", "Accepted"); await p.tap("[data-act=save]"); await p.waitForTimeout(500);
  st = await state(p); const o1b = st.opps.find(o => o.id === o1.id);
  ok(o1b.stage === "Commitment" && o1b.pledge && o1b.pledge.outright && o1b.asks[0].status === "Accepted", "an accepted outright response didn't move the opportunity to Commitment: " + o1b.stage);
  ok(st.tasks.find(k => k.id === check(o1).id).done && st.tasks.some(k => k.oppId === o1.id && /^Follow up on agreed gift/.test(k.text)), "the check task wasn't marked done, or no agreed-gift follow-up was added");
  ok(/Response recorded: Accepted/.test(await p.evaluate(() => document.body.innerText)), "History doesn't show the response");
  // the opportunity record: Asks panel row has the Record the response button while awaiting, the stage button too, both gone once answered
  await tab(p, "Opportunities"); await p.tap(`text=${other}`); await p.waitForTimeout(300);
  ok(await p.locator(".rowedit[data-form=response]").count() === 1 && await p.locator("button.btn.blue[data-form=response]").count() === 1, "the awaiting opportunity lacks the Record the response buttons");
  ok(await p.locator("button.btn.out[data-form=gift]").count() === 1, "Record gift isn't beside it");
  // a gift that arrives while the ask is out answers it: Closed Won and the check task done
  await ara(p, "show_gift_draft", { contact_name: other, amount: 5000, date: "2026-10-24", method: "Check" });
  await p.tap("[data-act=save]"); await p.waitForTimeout(500);
  st = await state(p); const o2b = st.opps.find(o => o.id === o2.id);
  ok(o2b.stage === "Closed" && o2b.closed === "Won" && st.tasks.find(k => k.id === check(o2).id).done, "a gift while awaiting didn't close the opportunity and the check task");
  // Needs attention: a check task due this week links to the response form too (not just the Tasks list)
  const nm = await p.evaluate(([a, b]) => { const S = window.__demo.state, o = S.opps.find(o => o.stage !== "Closed" && o.id !== a && o.id !== b) || null; if (!o) return null; // a third opportunity, set up as an ask out for a while
    o.stage = "Ask Made"; o.asks = [{ fund: "National C3", campaign: "National", amount: 12000, askType: "Pledge", status: "Made", plannedDate: "2026-09-28", askedOn: "2026-09-28" }]; delete o.pledge;
    S.tasks = S.tasks.filter(k => k.oppId !== o.id); S.tasks.unshift({ id: uid(), contactId: o.contactId, oppId: o.id, text: "Check on the answer to the $12,000 ask", due: new Date().toISOString().slice(0, 10), done: false, auto: true });
    save(); S.screen = "home"; render(); return o.name; }, [o1.id, o2.id]);
  ok(nm && await p.locator(`.row.tap[data-form=response][data-cid]`).count() >= 1, "Needs attention doesn't link the check task to the response form (seed opportunity: " + nm + ")");
  // the voice tool: Countered creates the follow-on ask and marks the check task done
  const seed = await p.evaluate(() => { const S = window.__demo.state, o = S.opps.find(o => o.stage !== "Closed" && o.asks && o.asks[0] && o.asks[0].status === "Made"); const c = S.contacts.find(c => c.id === o.contactId); return { name: c.first + " " + c.last, oid: o.id }; });
  await said(p, `${seed.name} got back to me, they countered at twenty thousand.`);
  const r = await ara(p, "show_ask_response_draft", { contact_name: seed.name, response: "Countered", agreedAmount: 20000, date: "2026-10-28" });
  ok(r.ok !== false && await p.evaluate(() => V && V.action === "response" && V.data.response === "Countered"), "the voice response draft didn't open: " + JSON.stringify(r));
  await p.tap("[data-act=save]"); await p.waitForTimeout(300);
  ok(await p.isVisible("text=Add the next step and next step due before saving."), "a countered response saved without a next step (Dec 21)");
  await p.fill("#f_nextStep", "Send the pledge form"); await p.fill("#f_nextDue", "2026-11-04"); await p.tap("[data-act=save]"); await p.waitForTimeout(500);
  st = await state(p); const o3 = st.opps.find(o => o.id === seed.oid);
  ok(o3.stage === "Ask Made" && o3.asks[0].status === "Agreed, pledge to follow" && o3.asks[0].amount === 20000 && o3.asks[1].status === "Countered" && st.tasks.filter(k => k.oppId === o3.id && /^Check on the answer/.test(k.text)).every(k => k.done), "a countered response didn't create the follow-on ask and settle the check task: " + JSON.stringify(o3.asks));
  // a phone with an older ask still awaiting gets the task from the data upgrade, and the example task takes the standard wording
  const mig = await p.evaluate(() => { const st = { opps: [{ id: "o1", contactId: "c1", stage: "Ask Made", asks: [{ amount: 30000, status: "Made", askedOn: "2026-09-30" }] }, { id: "o2", contactId: "c2", stage: "Ask Made", asks: [{ amount: 8000, status: "Made", askedOn: "2026-10-10" }] }], tasks: [{ id: "t1", oppId: "o1", contactId: "c1", text: "Follow up on Ken's pledge decision", due: "2026-10-24", done: false }], contacts: [] };
    MIGRATIONS[6](st); return st.tasks.map(t => [t.oppId, t.text, t.due]); });
  ok(mig.length === 2 && mig[0][1] === "Check on the answer to the $8,000 ask" && mig[0][2] === "2026-10-24" && mig[1][1] === "Check on the answer to the $30,000 ask" && mig[1][2] === "2026-10-24", "the data upgrade didn't add or rename the check tasks: " + JSON.stringify(mig));
});
test("Board card menu (guide v1.14, Dec 8; Dec 12): Log call, Log meeting, Add task, Add note, Open opportunity; the card itself still opens", async (p) => {
  await signIn(p); await tab(p, "Opportunities");
  await p.tap('.seg button:has-text("Board")'); await p.waitForTimeout(250);
  const n = (await p.$$("main .card[data-opp]")).length;
  ok(n > 0 && (await p.$$("main .card .cmenu")).length === n, "not every board card has a menu button");
  await p.tap("main .card .cmenu >> nth=0"); await p.waitForTimeout(200);
  const items = await p.$$eval(".cmpop [data-pm]", bs => bs.map(b => b.textContent.trim()));
  ok(items.join("|") === "Log call|Log meeting|Add task|Add note|Open opportunity", "menu items: " + items.join("|"));
  ok(await titleOf(p) === "Opportunities", "the menu button opened the card");
  await p.tap('.cmpop [data-pm]:has-text("Add task")'); await p.waitForTimeout(300);
  ok(await p.isVisible('#overlay h3:has-text("New task")'), "Add task did not open the task form");
  await p.tap("#overlay [data-act=close]"); await p.waitForTimeout(200);
  await p.tap("main .card .cmenu >> nth=0"); await p.waitForTimeout(200);
  await p.tap(".cmscrim", { position: { x: 5, y: 5 } }); await p.waitForTimeout(200);
  ok(!(await p.$(".cmpop")), "tapping outside did not close the menu");
  await p.tap("main .card[data-opp] b >> nth=0"); await p.waitForTimeout(300);
  ok(await titleOf(p) === "Opportunity", "the card no longer opens the opportunity");
});
test("No Interaction report button or menu item (Carverhill, Dec 12): the Contact's Actions menu has the Add bar's items, Log call opens the form with Phone call, Note opens the note form", async (p) => {
  await signIn(p);
  await p.evaluate(() => { const d = window.__demo.state, c = d.contacts.find(x => x.last === "Abernathy"); d.sel.contact = c.id; go("contact"); }); await p.waitForTimeout(300);
  ok(!/Interaction report/.test(await p.$eval("main .addbar", e => e.textContent)), "the Add bar still has Interaction report");
  await p.tap("main [data-cactions]"); await p.waitForTimeout(200);
  const t = await p.$$eval(".cmpop [data-pm]", bs => bs.map(b => b.textContent.trim()));
  ok(t.slice(-6).join("|") === "Log call|Log meeting|Add task|Add note|Send email|Schedule a meeting" && !t.some(x => /interaction report/i.test(x)), "Contact Actions: " + t.join("|"));
  await p.tap('.cmpop [data-pm]:has-text("Log call")'); await p.waitForTimeout(300);
  ok(await p.$eval("#f_meetingType", e => e.value) === "Phone call", "Log call did not open the form with Phone call");
  await p.tap("#overlay [data-act=close]"); await p.waitForTimeout(200);
  await p.tap('main .addbar [data-form=note]'); await p.waitForTimeout(300);
  ok(await p.isVisible('#overlay h3:has-text("Add note")'), "the Note button did not open the note form");
});
test("Contact (Carverhill, Dec 12): Opportunities and Asks, pledges and gifts come before Activities on a phone; History and past activities show the 5 latest and Show all (N) opens the rest", async (p) => {
  await signIn(p);
  const r = await p.evaluate(() => { const d = window.__demo.state, c = d.contacts.find(x => x.last === "Abernathy");
    for (let i = 0; i < 9; i++) { d.history.unshift({ at: Date.now() - i * 1000, text: "Bot history " + i, contactId: c.id }); d.interactions.push({ id: "bi" + i, contactId: c.id, type: "Phone call", date: "2026-0" + (i + 1) + "-02", summary: "Bot call " + i }); }
    d.sel.contact = c.id; go("contact");
    const hs = [...document.querySelectorAll("main > .panel > .ph h2, main > .panel > summary h2")].map(h => h.textContent);
    const rows = (t) => { const h = [...document.querySelectorAll("main .ph h2")].find(x => x.textContent === t); return h ? h.closest(".panel").querySelectorAll(":scope > .row").length : -1; };
    return { hs, hist: rows("History"), past: rows("Past activities"), btns: [...document.querySelectorAll("main .showall")].map(b => b.textContent) }; });
  ok(r.hs.indexOf("Opportunities") < r.hs.indexOf("Asks, pledges and gifts") && r.hs.indexOf("Asks, pledges and gifts") < r.hs.indexOf("Activities"), "order: " + r.hs.join(", "));
  ok(r.hist === 5 && r.past === 5 && r.btns.length === 2 && r.btns.every(b => /^Show all \(\d+\)$/.test(b)), "not 5 rows with Show all: " + JSON.stringify(r));
  await p.tap("main .showall >> nth=0"); await p.waitForTimeout(250);
  const n = await p.evaluate(() => { const b = document.querySelector("main .showall"); return { rows: b.closest(".panel").querySelectorAll(":scope > .row").length, label: b.textContent }; });
  ok(n.rows >= 10 && n.label === "Show the latest 5", "Show all didn't open the rest: " + JSON.stringify(n));
});
test("Opportunity (Carverhill, Dec 12): no Edit in the header; Edit sits on the People and details panel", async (p) => {
  await signIn(p);
  await p.evaluate(() => { const d = window.__demo.state, c = d.contacts.find(x => x.last === "Abernathy"); d.sel.opp = d.opps.find(o => o.contactId === c.id).id; go("opp"); }); await p.waitForTimeout(300);
  ok(await p.locator("main .hero [data-act2=oppedit], main .hero .editbtn").count() === 0, "the Opportunity header still has Edit");
  ok(await p.evaluate(() => { const b = document.querySelector("main [data-act2=oppedit]"); return !!b && /People and details/.test(b.closest(".ph").textContent); }), "no Edit on the People and details panel");
});
test("Opportunity Actions menu (Carverhill, Dec 11): the previous design's list, greyed when it doesn't fit the stage", async (p) => {
  await signIn(p);
  const items = async (last) => { await p.evaluate((l) => { const d = window.__demo.state, c = d.contacts.find(x => x.last === l); d.sel.opp = d.opps.find(o => o.contactId === c.id).id; go("opp"); }, last); await p.waitForTimeout(300);
    await p.tap("main [data-oppactions]"); await p.waitForTimeout(200); return p.$$eval(".cmpop [data-pm]", bs => bs.map(b => (b.disabled ? "-" : "") + b.textContent.trim())); };
  const ALL = "Add ask|Record pledge|Record gift|Log call|Log meeting|Add task|Add note|Send email|Add participant|Move stage back…|Close as lost…|Reopen…|New opportunity from this one";
  let t = await items("Ito");
  ok(t.map(x => x.replace(/^-/, "")).join("|") === ALL, "the menu isn't the previous design's list: " + t.join("|"));
  ok(t.join("|") === "-Add ask|Record pledge|Record gift|Log call|Log meeting|Add task|Add note|Send email|Add participant|Move stage back…|Close as lost…|-Reopen…|-New opportunity from this one", "Ask Made awaiting: " + t.join("|"));
  await p.tap('.cmpop [data-pm]:has-text("Add task")'); await p.waitForTimeout(300);
  ok(await p.isVisible('#overlay h3:has-text("New task")'), "Add task did not open the task form");
  await p.tap("#overlay [data-act=close]"); await p.waitForTimeout(200);
  t = await items("Okafor");
  ok(t.join("|") === "-Add ask|-Record pledge|-Record gift|Log call|Log meeting|Add task|Add note|Send email|Add participant|-Move stage back…|Close as lost…|-Reopen…|-New opportunity from this one", "Qualification: " + t.join("|"));
  await p.tap('.cmpop [data-pm]:has-text("Close as lost")'); await p.waitForTimeout(250);
  ok(await p.isVisible('#overlay h3:has-text("Close as lost")'), "Close as lost didn't open its form"); await p.tap("#overlay [data-act=close]"); await p.waitForTimeout(200);
  await p.tap("main [data-oppactions]"); await p.waitForTimeout(200); await p.tap('.cmpop [data-pm]:has-text("Record gift")', { force: true }); await p.waitForTimeout(200);
  ok(!(await p.isVisible("#overlay h3")), "a greyed item opened a form");
});
test("Create opportunity: a changed name is kept and the opportunity starts in Qualification (Carverhill, Dec 11)", async (p) => {
  await signIn(p);
  await p.evaluate(() => { const c = S.contacts.find(x => x.last === "Okafor"); S.opps = S.opps.filter(o => o.contactId !== c.id || o.stage === "Closed"); save(); go("contact"); S.sel.contact = c.id; render(); openForm("opportunity", c.id); });
  await p.waitForTimeout(300);
  await p.fill("#f_name", "Okafor family - 2026"); await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  ok(await p.evaluate(() => S.opps.some(o => o.name === "Okafor family - 2026" && o.stage === "Qualification")), "a changed opportunity name was not saved, or it did not start in Qualification");
});

test("The Actions menu's other items (Carverhill, Dec 12): Add note, Add participant, Move stage back (waits for the Chief Gift Officer) and Close as lost (needs a lost reason); typed saves are not marked via voice; Back from a search result; the celebration stops when a form opens", async (p) => {
  await signIn(p);
  const open = async (last, label) => { await p.evaluate((l) => { const c = S.contacts.find(x => x.last === l); S.sel.opp = S.opps.find(o => o.contactId === c.id).id; go("opp"); }, last); await p.waitForTimeout(300);
    await p.tap("main [data-oppactions]"); await p.waitForTimeout(200); await p.tap(`.cmpop [data-pm]:has-text("${label}")`); await p.waitForTimeout(300); };
  const saveBtn = "#overlay [data-act=save], main [data-act=save]";
  await open("Ito", "Add note"); await p.fill("#f_notes", "Board member says he is selling his firm"); await p.tap(saveBtn); await p.waitForTimeout(300);
  let st = await state(p), ken = st.opps.find(o => /Ito/.test(o.name));
  ok((st.notes || []).length === 1 && st.notes[0].oppId === ken.id && st.history[0].text.startsWith("Note added") && !st.history[0].via, "Add note didn't save a typed note on the opportunity: " + JSON.stringify(st.history[0]));
  ok(await p.isVisible("main >> text=Board member says he is selling his firm") && !(await p.isVisible("main .row:has-text('Board member says') .via")), "the note isn't among the activities, or is marked via voice");
  await open("Ito", "Add participant"); await p.fill("#f_name", "Mei Ito"); await p.selectOption("#f_role", "Household member"); await p.tap(saveBtn); await p.waitForTimeout(300);
  ok(await p.isVisible("main >> text=Mei Ito (Household member)"), "the participant isn't under People and details");
  await open("Ito", "Move stage back"); const opts = await p.$$eval("#f_toStage option", os => os.map(o => o.value).filter(Boolean));
  ok(opts.join("|") === "Qualification|Cultivation|Ask Planning", "Move back offers: " + opts.join("|"));
  await p.selectOption("#f_toStage", "Ask Planning"); await p.fill("#f_reason", "The ask was recorded on the wrong opportunity"); await p.tap(saveBtn); await p.waitForTimeout(300);
  st = await state(p); ken = st.opps.find(o => /Ito/.test(o.name));
  ok(ken.stage === "Ask Made" && ken.stageBack && ken.stageBack.to === "Ask Planning" && await p.isVisible("text=Move back to Ask Planning waiting for the Chief Gift Officer's approval"), "a move back didn't wait for approval");
  await p.tap("main [data-oppactions]"); await p.waitForTimeout(200);
  ok(await p.isDisabled('.cmpop [data-pm]:has-text("Move stage back")'), "a second move back could be asked while one waits"); await p.tap(".cmscrim", { position: { x: 5, y: 5 } }); await p.waitForTimeout(150);
  await open("Okafor", "Close as lost"); await p.tap(saveBtn); await p.waitForTimeout(200);
  ok(await p.isVisible("#draftErr") && /Lost reason/.test(await p.textContent("#draftErr")), "Close as lost saved without a lost reason");
  await p.selectOption("#f_lostReason", "No response"); await p.fill("#f_notes", "No reply since June"); await p.tap(saveBtn); await p.waitForTimeout(300);
  st = await state(p); const ok2 = st.opps.find(o => /Okafor/.test(o.name));
  ok(ok2.stage === "Closed" && ok2.closed === "Lost" && ok2.lostReason === "No response: No reply since June" && await p.isVisible("text=Closed Lost: No response: No reply since June"), "Close as lost didn't close it: " + JSON.stringify([ok2.stage, ok2.lostReason]));
  await p.tap("#undoBtn"); await p.waitForTimeout(300);
  ok((await state(p)).opps.find(o => /Okafor/.test(o.name)).stage !== "Closed", "Undo didn't reopen it");
  await p.evaluate(() => { G.live = true; }); ok(await p.evaluate(() => viaVoice()), "a change during a call isn't via voice"); await p.evaluate(() => { G.live = false; });
  await p.fill("#gsIn", "Ito"); await p.press("#gsIn", "Enter"); await p.waitForTimeout(300); await p.tap(".gsrow[data-contact]"); await p.waitForTimeout(300);
  ok(await p.getAttribute(".tbar .back", "aria-label") === "Back to Search results", "Back from a search result doesn't return to the results"); await p.tap(".tbar .back"); await p.waitForTimeout(300);
  ok(await titleOf(p) === "Search results", "Back didn't land on the results");
  ok(await p.evaluate(() => { celebrate(); openForm("task", S.contacts[0].id); return !document.querySelector(".party"); }), "the celebration stayed over the next form");
});
test("The next step, one rule (Carverhill, Dec 21): a yes to an accepted ask gets a suggested follow-up; a no, then no step of the officer's own, uses it, says so and reads it back; the save makes one task and one History line", async (p) => {
  await signIn(p); await p.waitForFunction(() => window.__ws && G.status === "Listening", null, { timeout: 8000 }); await p.waitForTimeout(300);
  const setup = (type) => p.evaluate((type) => { V = null; G.recent = []; renderOverlay(); const c = S.contacts.find(x => x.first === "Elena"), o = S.opps.find(x => x.contactId === c.id); o.stage = "Ask Planning"; delete o.pledge; o.asks = [{ fund: "National C3", campaign: "National", amount: 50000, askType: type, status: "Planned", plannedDate: "2026-12-20" }]; S.tasks = S.tasks.filter(t => t.oppId !== o.id); S.history = S.history.filter(h => h.oppId !== o.id); save(); return o.id; }, type);
  const draft = { contact_name: "Elena Vasquez", date: "2026-12-21", meetingType: "In person", amount: 50000, fund: "National C3", response: "Accepted", summary: "She said yes to the fifty thousand." };
  const open = async () => { await said(p, "Record the ask for Elena Vasquez, in person today, fifty thousand for National C3. She accepted."); return ara(p, "show_ask_result_draft", draft); };
  const own = "What's the next step: an in-person meeting, a phone call, a video call, an email, or something else? And when is it due?";
  let id = await setup("Outright"), r = await open();
  ok(/^An agreed gift needs a next step, which becomes a Task for you\. I suggest "Follow up on agreed gift: \$50,000", due in 10 days, on .*31.*\. Shall I use that, yes or no\?$/.test(r.ask_exactly || ""), "an accepted ask didn't get the suggestion: " + JSON.stringify(r));
  r = await ara(p, "save_form", { confirmed: false }); ok(/Shall I use that/.test(r.ask_exactly || "") && !r.read_back, "nothing was said, yet the question moved on: " + JSON.stringify(r));
  ok(await p.evaluate(() => ["No.", "No, thanks.", "I don't know.", "I'm not sure yet.", "Not right now.", "I don't have one right now.", "No, I don't."].every(x => NO_STEP.test(turnText(x))) && !["No, call her Tuesday.", "Nothing fancy, just call her.", "Call her later this week.", "Not sure, maybe a call next week.", "Email."].some(x => NO_STEP.test(turnText(x)))), "which answers mean there is no step");
  await said(p, "I'm not sure yet."); r = await ara(p, "show_ask_result_draft", { contact_name: "Elena Vasquez" });
  ok(((r.status || "") + (r.ask_exactly || "")).includes(own), "\"I'm not sure yet\" was taken as a yes, or didn't get the question for the officer's own step: " + JSON.stringify(r));
  r = await ara(p, "save_form", { confirmed: false }); ok(r.ask_exactly === own && !r.read_back, "the same answer was counted twice: " + JSON.stringify(r));
  await said(p, "I don't know."); r = await ara(p, "save_form", { confirmed: false });
  ok(/^I'll use "Follow up on agreed gift: \$50,000", due .*31.*, for now\. You can change it later\./.test(r.read_back || "") && /Yes to save, or no to change something\?$/.test(r.read_back), "with no step of their own the standard follow-up wasn't used and read back: " + JSON.stringify(r));
  ok(await p.evaluate(() => !!V && V.data.nextDue === "2026-12-31"), "the standard follow-up isn't on the form");
  await p.evaluate(() => { G.hands = false; paintCall(); }); await p.tap("[data-act=save]"); await p.waitForTimeout(400);
  let st = await state(p); ok(st.tasks.filter(k => k.oppId === id && !k.done).length === 1 && st.history.filter(h => h.oppId === id && /^Task added/.test(h.text)).length === 1, "not one task and one History line: " + JSON.stringify([st.tasks.filter(k => k.oppId === id), st.history.filter(h => h.oppId === id).map(h => h.text)]));
  // a pledge ask names the pledge; a yes fills it; then the answer changes and the follow-up on the form follows
  await p.evaluate(() => { G.hands = true; }); id = await setup("Pledge"); r = await open();
  ok(/^An agreed pledge needs a next step.*Follow up on agreed pledge: \$50,000/.test(r.ask_exactly || ""), "a pledge ask's suggestion: " + JSON.stringify(r));
  await said(p, "Yes."); r = await ara(p, "save_form", { confirmed: false });
  ok(/Follow up on agreed pledge/.test(r.read_back || "") && !/for now/.test(r.read_back), "a yes to the suggestion wasn't read back: " + JSON.stringify(r));
  await said(p, "Change it, she's still thinking about it."); r = await ara(p, "show_ask_result_draft", { contact_name: "Elena Vasquez", response: "Awaiting" });
  ok(await p.evaluate(() => V.data.response === "Awaiting" && V.data.nextStep === "Follow up with Elena to get an answer on the ask"), "the follow-up on the form didn't follow the changed answer: " + JSON.stringify([r, await p.evaluate(() => [V.data.response, V.data.nextStep])]));
});
};
