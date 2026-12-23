// Checks: moving around: tabs, titles, back buttons and lists. tests/bot.js loads this file and passes in its helpers.
module.exports = ({ test, ok, fresh, signIn, state, tab, ara, said, titleOf, PAGE, fs, path }) => {

test("Every tab opens with its title centred", async (p) => {
  await signIn(p);
  for (const [t, title] of [["Contacts", "Contacts"], ["Opportunities", "Opportunities"], ["Tasks", "Tasks"]]) {
    await tab(p, t); ok(await titleOf(p) === title, `${t} tab shows "${await titleOf(p)}"`);
    const c = await p.$eval("header.top h1", h => { const r = h.getBoundingClientRect(); return r.left + r.width / 2; });
    ok(Math.abs(c - 195) < 6, `${title} title is not centred (${Math.round(c)} px)`);
  }
});
test("Contact opens from the list and the back button returns", async (p) => {
  await signIn(p); await tab(p, "Contacts");
  await p.tap("[data-contact] >> nth=0"); await p.waitForTimeout(400);
  ok(await titleOf(p) === "Contact", "contact record did not open");
  const b = await p.$eval(".back", e => { const r = e.getBoundingClientRect(); return { w: r.width, h: r.height, t: e.textContent.trim() }; });
  ok(b.t === "Back", `back button says "${b.t}"`); ok(b.w >= 44 && b.h >= 44, `back button tap area is ${Math.round(b.w)}x${Math.round(b.h)}`);
  await p.tap(".back"); await p.waitForTimeout(300); ok(await titleOf(p) === "Contacts", "back did not return to Contacts");
});
test("Opportunity opens from the list and the back button returns", async (p) => {
  await signIn(p); await tab(p, "Opportunities");
  await p.tap("[data-opp] >> nth=0"); await p.waitForTimeout(400);
  ok(await titleOf(p) === "Opportunity", "opportunity record did not open");
  await p.tap(".back"); await p.waitForTimeout(300); ok(await titleOf(p) === "Opportunities", "back did not return to Opportunities");
});
test("No screen scrolls sideways on a phone", async (p) => {
  await signIn(p);
  for (const t of ["Home", "Contacts", "Opportunities", "Tasks"]) {
    await tab(p, t); const w = await p.evaluate(() => document.documentElement.scrollWidth);
    ok(w <= 391, `${t} is ${w} px wide on a 390 px phone`);
  }
});

test("Top row (doc 2): the menu button at the top left, search, the initials and the + button at the far right; Home has no title row; the menu opens Settings", async (p) => {
  await signIn(p);
  for (const t of ["Home", "Contacts", "Tasks"]) { if (t !== "Home") await tab(p, t);
    const r = await p.evaluate(() => [".top .menubtn", ".top .gsearch", ".top .srow .chip", ".top .srow .addbtn"].map(s => document.querySelector(s).getBoundingClientRect()).concat([{ right: innerWidth }]));
    ok(r[0].left < 16 && r[0].left < r[1].left && r[1].right < r[2].left, `on ${t} the top row isn't menu, search, initials`);
    ok(r[3].left > r[2].right && r[4].right - r[3].right < 24, `on ${t} the + button is not at the far right of the top row`);
    ok(!!(await p.$(".top .tbar")) === (t !== "Home"), `${t} ${t === "Home" ? "has" : "lacks"} a title row`); }
  await p.tap(".top .menubtn"); await p.waitForTimeout(250);
  for (const m of ["Home", "Contacts", "Opportunities", "Tasks", "Settings"]) ok(await p.isVisible(`.mdrawer >> text=${m}`), "the menu has no " + m);
  await p.tap(".mdrawer >> text=Settings"); await p.waitForTimeout(300);
  ok(await titleOf(p) === "Settings" && !(await p.isVisible(".mdrawer")), "the menu didn't open Settings and close");
  await p.fill("#gsIn", "ito"); await p.press("#gsIn", "Enter"); await p.waitForTimeout(300); /* SpiceCRM's way (Dec 11): type in the field, the screen below lists the results */
  ok(await titleOf(p) === "Search results" && await p.inputValue("#gsIn") === "ito" && !(await p.$(".gsmodal")), "Enter in the search field didn't show the results screen");
  await p.fill("#gsIn", "zzqx"); await p.press("#gsIn", "Enter"); await p.waitForTimeout(250);
  ok(await p.isVisible("main .empty >> text=Nothing matches"), "a search with no matches didn't say so");
  ok(await p.getAttribute(".back", "aria-label") === "Back to Settings", "Back on the results doesn't return to the screen the search started from");
  await p.fill("#gsIn", "ito"); await p.press("#gsIn", "Enter"); await p.waitForTimeout(250);
  await p.tap(".gsrow >> text=Ito, Ken"); await p.waitForTimeout(300);
  const st = await state(p);
  ok(await titleOf(p) === "Contact" && st.sel.contact === st.contacts.find(c => c.last === "Ito").id, "search didn't open Ken's record");
});
test("Review badge (guide v1.17): in the top row on a phone and a computer, it counts opportunities assigned and not yet accepted and opens Awaiting my review; the example Daniel Reyes (Dec 12) is accepted or declined from his record", async (p) => {
  await signIn(p);
  const badge = () => p.evaluate(() => { const b = document.querySelector(".top .srow .gbadge"); return b && { n: (b.querySelector("i") || {}).textContent || "", label: b.getAttribute("aria-label") }; });
  let b = await badge(); ok(b && b.n === "1" && /Awaiting my review: 1/.test(b.label), "the example assignment (Daniel Reyes) isn't counted on the phone's badge");
  await p.evaluate(() => { S.opps[0].assignedBy = "Luis Ortega"; save(); render(); }); await p.waitForTimeout(200);
  b = await badge(); ok(b.n === "2", "the review badge doesn't count a second assigned, unaccepted opportunity");
  await p.tap(".top .srow .gbadge"); await p.waitForTimeout(350);
  ok(await titleOf(p) === "Opportunities" && await p.isVisible(".cfilt .on >> text=Awaiting my review") && (await p.$$("[data-opp]")).length === 2, "the badge didn't open Awaiting my review with the two assignments");
  await p.evaluate(() => { S.opps[0].acceptedOn = todayISO(); save(); render(); }); await p.waitForTimeout(200);
  ok((await badge()).n === "1", "an accepted opportunity still counts");
  await p.tap("main >> text=Daniel Reyes"); await p.waitForTimeout(350);
  ok(await p.isVisible("text=Assigned to you by Luis Ortega") && !(await p.$("[data-form=interaction].btn.blue")), "Daniel's record doesn't offer Accept or Decline in place of the stage button");
  await p.tap("[data-act2=asgdecline]"); await p.tap("[data-act2=asgsave]"); await p.waitForTimeout(200);
  ok(await p.isVisible("#draftErr"), "a decline with no reason was taken");
  ok((await p.$$eval(".cmpop", x => x.length)) === 0 && await p.evaluate(() => { const o = S.opps.find(x => /Reyes/.test(x.name)); return awaitingReview(o); }), "the refused decline changed the assignment");
  await p.type("#f_reason", "O"); ok(!(await p.isVisible("#draftErr")), "the decline note stayed after a reason was typed (keyboard trial, Dec 12)");
  await p.tap("main [data-oppactions]"); await p.waitForTimeout(200);
  ok((await p.$$eval(".cmpop [data-pm]", bs => bs.filter(b => !b.disabled).length)) === 0, "an assignment not yet accepted left Actions open"); await p.tap(".cmscrim", { position: { x: 5, y: 5 } }); await p.waitForTimeout(150);
  await p.fill("#f_reason", "Outside my region"); await p.tap("[data-act2=asgsave]"); await p.waitForTimeout(350);
  ok(await titleOf(p) === "Opportunities" && !(await state(p)).opps.some(o => /Reyes/.test(o.name)) && (await badge()).n === "", "a declined assignment stayed with the officer");
  await p.tap("#undoBtn"); await p.waitForTimeout(350);
  ok(await titleOf(p) === "Opportunity" && (await badge()).n === "1" && !(await state(p)).history.some(h => /^Declined/.test(h.text)), "Undo didn't bring the assignment back");
  await p.tap(".hero [data-act2=asgaccept]"); await p.waitForTimeout(350);
  ok((await badge()).n === "" && (await state(p)).history[0].text === "Accepted Reyes, Daniel - " + new Date().getFullYear() + ", assigned by Luis Ortega" && await p.isVisible(".hero [data-form=interaction]"), "Accept didn't take the opportunity on with its stage button back");
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(400);
  const r = await p.evaluate(() => [".top .srow .micbtn", ".top .srow .gbadge", ".top .srow .chip"].map(s => document.querySelector(s).getBoundingClientRect().left));
  ok(r[0] < r[1] && r[1] < r[2], "on a computer the review badge isn't between the mic and the initials");
});
test("Many record tabs on a computer (Carverhill, Dec 12): the search box keeps its width, names shorten with the full name on hover, and the oldest go into More (N), which opens them back into the row", async (p) => {
  await signIn(p);
  for (const W of [1280, 1024]) {
    await p.setViewportSize({ width: W, height: 800 }); await p.waitForTimeout(250);
    await p.evaluate(() => { S.recTabs = []; for (const c of S.contacts) { S.sel.contact = c.id; go("contact"); } for (const o of S.opps.slice(0, 6)) { S.sel.opp = o.id; go("opp"); } }); await p.waitForTimeout(250);
    const r = await p.evaluate(() => { const nav = document.querySelector(".gtabs"), more = document.querySelector(".gmore");
      return { search: document.querySelector(".gsearch").getBoundingClientRect().width, fits: nav.scrollWidth <= nav.clientWidth, shown: document.querySelectorAll(".gtabs .rtab:not([hidden])").length,
        more: more.hidden ? 0 : +more.querySelector("b").textContent, hidden: document.querySelectorAll(".gtabs .rtab[hidden]").length, on: !!document.querySelector(".gtabs .rtab.on:not([hidden])"), title: document.querySelector(".gtabs .rtab button").title }; });
    ok(r.search >= 239 && r.fits && r.on && r.more === r.hidden && r.shown + r.hidden === 6 && /, /.test(r.title), `${W} wide: ` + JSON.stringify(r));
    if (r.more) { const first = await p.evaluate(() => document.querySelector(".gtabs .rtab[hidden]").dataset.id);
      await p.click(".gmore"); await p.waitForTimeout(200); ok((await p.$$(".cmpop [data-pm]")).length === r.more, "More lists " + (await p.$$(".cmpop [data-pm]")).length + " records, not " + r.more);
      await p.click(".cmpop [data-pm] >> nth=0"); await p.waitForTimeout(250);
      ok(await p.evaluate((id) => { const t = document.querySelector(`.gtabs .rtab[data-id="${id}"]`); return !!t && !t.hidden && t.classList.contains("on"); }, first), "a record opened from More didn't come back into the row"); }
  }
  ok((await p.evaluate(() => document.querySelectorAll(".gtabs .rtab[hidden]").length)) > 0, "at 1024 wide no tab went into More");
});
test("Keyboard-only trial (Carverhill, Dec 12): #keyboard turns voice off; the mic, the welcome's mic and the voice settings stay on screen greyed, a tap says so and starts nothing; a Try it opens the form; Prepare on a meeting is greyed and starts nothing (Dec 13); the setting survives a restart", async (p) => {
  await p.goto(p.url().split("#")[0] + "#keyboard"); await p.reload(); await p.waitForTimeout(700);
  ok(await p.isVisible("#wlName") && await p.evaluate(() => voiceOff() && document.body.classList.contains("voiceoff")), "the trial link didn't turn voice off and open on the typed name");
  await p.fill("#wlName", "Sam"); await p.tap("text=Start"); await p.waitForTimeout(500);
  ok(await p.evaluate(() => !G.live), "entering the name started a conversation");
  ok(await p.evaluate(() => getComputedStyle(document.querySelector(".micbtn")).opacity < 0.6), "the mic isn't greyed");
  await p.tap(".micbtn"); await p.waitForTimeout(250);
  ok(await p.evaluate(() => !G.live) && /Voice is turned off for this trial/.test(await p.textContent("#toastHost")), "a tap on the greyed mic didn't say voice is off, or started a call");
  await p.evaluate(() => go("settings")); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.querySelectorAll(".vsec [inert]").length === 2 && !document.querySelector("#xmasMode").closest("[inert]") && !document.querySelector("#voiceOffTgl").closest("[inert]")), "the voice settings aren't greyed, or the other settings are");
  await p.evaluate(() => { document.getElementById("modal").innerHTML = ""; const b = document.createElement("button"); b.dataset.say = "Log a meeting"; hintCard(b); }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !G.live && !!document.querySelector("#modal [data-pick]")), "a Try it didn't offer the form to type (pick who it's for)");
  await p.evaluate(() => { document.getElementById("modal").innerHTML = ""; go("home"); }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => getComputedStyle(document.querySelector(".mtg-prep")).opacity < 0.6), "Prepare on a meeting isn't greyed");
  await p.tap(".mtg-prep"); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !G.live) && /Voice is turned off for this trial/.test(await p.textContent("#toastHost")), "a tap on the greyed Prepare didn't say voice is off, or started its briefing");
  await p.evaluate(() => doRestart()); await p.waitForTimeout(300);
  ok(await p.evaluate(() => voiceOff()), "a restart turned voice back on");
});
test("A computer screen (768 px and up) gets Home and a tab per open record and the mic in the top row, tables for Contacts and Tasks, the stacked Home (pipeline and goals side by side) and an opportunity opened as its own record with tabs (Dec 11); a phone keeps the phone layout", async (p) => {
  await signIn(p);
  ok(!(await p.$("main.home-wide")), "the phone got the computer layout");
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(400);
  const tops = await p.evaluate(() => [...document.querySelectorAll("main.home-wide > .panel h2, main.home-wide .hpair h2")].map(h => [h.textContent.trim(), Math.round(h.getBoundingClientRect().top), Math.round(h.getBoundingClientRect().left)]));
  const at = (t) => tops.find(x => x[0].startsWith(t)) || [t, -1, -1];
  ok(at("Needs attention")[1] < at("Upcoming meetings")[1] && at("Upcoming meetings")[1] < at("My pipeline")[1], "Home isn't stacked as Needs attention, then Upcoming meetings, then pipeline and goals (Dec 11)");
  ok(at("My pipeline")[1] === at("My goals")[1] && at("My pipeline")[2] < at("My goals")[2], "My pipeline and My goals aren't side by side on a computer");
  ok(!(await p.$("text=Say things like")), "Home still has the Say things like panel (removed Dec 11)");
  ok(await p.isVisible("text=accepted") && await p.isVisible(".mtg-prep"), "Upcoming meetings has no acceptances or no Prepare");
  ok(await p.isVisible(".nascope >> text=Team"), "Needs attention has no Mine | Team switch");
  ok(await p.evaluate(() => getComputedStyle(document.querySelector(".tabbar")).display === "none"), "the bottom tab bar stayed on a computer");
  ok(await p.evaluate(() => fetch((ON_PREVIEW ? "preview/" : "app/") + "fonts/titillium-web-400.woff2").then(r => r.ok)), "the Titillium Web font file isn't beside the styles (Dec 8: the app fell back to Helvetica)");
  ok(await p.isVisible(".top .gtab.on >> text=Home") && await p.isVisible(".top .srow .micbtn"), "the top row has no Home tab or mic");
  ok(!(await p.$(".top .gtab >> text=Contacts")) && !(await p.$(".top .gtab >> text=Tasks")), "the top row still has fixed module tabs (removed Dec 11)");
  await p.evaluate(() => { S.sel.contact = S.contacts.find(c => c.first === "Ruth").id; go("contact"); }); await p.waitForTimeout(300);
  ok(await p.isVisible(".top .rtab.on >> text=Abernathy, Ruth"), "opening a Contact didn't add its tab");
  await p.click(".top .gtab >> text=Home"); await p.waitForTimeout(300);
  ok(await p.isVisible(".top .rtab >> text=Abernathy, Ruth"), "the record's tab went when Home was opened");
  await p.click(".top .rtab .rtx"); await p.waitForTimeout(300);
  ok(!(await p.$(".top .rtab")), "closing the record's tab didn't remove it");
  await p.evaluate(() => go("contacts")); await p.waitForTimeout(300);
  ok(await p.isVisible("table.ltable >> text=Last interaction") && await p.isVisible("tr[data-contact] >> text=Overdue"), "Contacts isn't a table with the Next column");
  await p.selectOption("#cView", "investors"); await p.waitForTimeout(300);
  ok((await p.$$("tr[data-contact]")).length === 3, "the saved view didn't filter the table");
  ok((await p.$$eval("#cView option", os => os.map(o => o.value))).join() === "all,prospects,investors,lapsed,allies", "the saved views aren't the guide's five");
  ok(/sorted by name/.test(await p.textContent(".lfoot")) && await p.getAttribute("tr[data-contact]", "title") !== null, "no sort order in the footer or details on hover");
  await p.click("[data-act2=cfilters]"); await p.click(".cmpop >> text=Has an open opportunity"); await p.waitForTimeout(300);
  ok(/Filter: Has an open opportunity/.test(await p.textContent("[data-act2=cfilters]")) && (await p.$$eval("tr[data-contact] td:nth-child(5)", ts => ts.every(t => t.textContent !== "None"))), "the Filters menu didn't filter");
  await p.click("[data-act2=cmore]"); await p.click(".cmpop >> text=Sort by next step, soonest first"); await p.waitForTimeout(300);
  ok(/sorted by next step/.test(await p.textContent(".lfoot")), "the More menu didn't sort");
  await p.evaluate(() => { window.__demo.state.cXf = null; window.__demo.state.cSort = null; });
  await p.evaluate(() => go("tasks")); await p.waitForTimeout(300);
  ok(await p.isVisible("table.ttable [data-tk-stat]"), "Tasks isn't a table");
  await p.setViewportSize({ width: 800, height: 900 }); await p.waitForTimeout(400);
  ok(await p.isVisible("table.ttable"), "768 to 999 px didn't get the computer layout");
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(400); await p.click(".top .gtab >> text=Home"); await p.waitForTimeout(300);
  await p.evaluate(() => go("board")); await p.waitForTimeout(300);
  const other = await p.$$eval("main [data-opp]", rs => rs.map(r => r.dataset.opp));
  await p.click(`main [data-opp="${other[2]}"]`); await p.waitForTimeout(300);
  ok((await state(p)).screen === "opp" && (await state(p)).sel.opp === other[2] && !(await p.$("main [data-opp]:not(.lnk)")), "an opportunity didn't open as its own record (Carverhill, Dec 11: no list beside it)");
  ok(await p.isVisible(".top .gtab.on:has-text('2026')") && !(await p.$(".top .gtab:has-text('Opportunities')")), "the opportunity has no record tab of its own, or Opportunities has a fixed tab");
  ok(JSON.stringify(await p.$$eval("main .rtabs button", bs => bs.map(b => b.textContent))) === '["Fundraising","Activities","Files","History"]', "the record's tabs aren't Fundraising, Activities, Files, History");
  await p.click("main .rtabs button:has-text('History')"); await p.waitForTimeout(250);
  ok(await p.isVisible("main .ph h2:has-text('History')") && !(await p.$("main .ph h2:has-text('People and details')")), "the History tab didn't show only History");
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400);
  ok(!(await p.$("main .rtabs")) && await p.isVisible("main .ph h2:has-text('People and details')"), "the phone didn't show the opportunity as one page");
});
};
