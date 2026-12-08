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
  ok(b.t === "Contacts", `back button says "${b.t}"`); ok(b.w >= 44 && b.h >= 44, `back button tap area is ${Math.round(b.w)}x${Math.round(b.h)}`);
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
  await p.tap(".top .gsearch"); await p.waitForTimeout(250); await p.fill("#gsIn", "ito"); await p.waitForTimeout(150);
  await p.tap(".gsrow >> text=Ito, Ken"); await p.waitForTimeout(300);
  const st = await state(p);
  ok(await titleOf(p) === "Contact" && st.sel.contact === st.contacts.find(c => c.last === "Ito").id, "search didn't open Ken's record");
});
test("A computer screen (768 px and up) gets the module tabs and the mic in the top row, tables for Contacts and Tasks, a two-column Home and the Opportunities list beside the open opportunity; a phone keeps the phone layout", async (p) => {
  await signIn(p);
  ok(!(await p.$("main.home-wide")), "the phone got the computer layout");
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(400);
  ok(await p.$("main.home-wide .hcol"), "Home didn't switch to two columns on a wide screen");
  ok(await p.evaluate(() => getComputedStyle(document.querySelector(".tabbar")).display === "none"), "the bottom tab bar stayed on a computer");
  ok(await p.evaluate(() => fetch((ON_PREVIEW ? "preview/" : "app/") + "fonts/titillium-web-400.woff2").then(r => r.ok)), "the Titillium Web font file isn't beside the styles (Dec 8: the app fell back to Helvetica)");
  ok(await p.isVisible(".top .gtab.on >> text=Home") && await p.isVisible(".top .srow .micbtn"), "the top row has no module tabs or mic");
  await p.click(".top .gtab >> text=Contacts"); await p.waitForTimeout(300);
  ok(await p.isVisible("table.ltable >> text=Last interaction") && await p.isVisible("tr[data-contact] >> text=Overdue"), "Contacts isn't a table with the Next column");
  await p.selectOption("#cView", "investors"); await p.waitForTimeout(300);
  ok((await p.$$("tr[data-contact]")).length === 3, "the saved view didn't filter the table");
  await p.click(".top .gtab >> text=Tasks"); await p.waitForTimeout(300);
  ok(await p.isVisible("table.ttable [data-tk-stat]"), "Tasks isn't a table");
  await p.setViewportSize({ width: 800, height: 900 }); await p.waitForTimeout(400);
  ok(await p.isVisible("table.ttable"), "768 to 999 px didn't get the computer layout");
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(400); await p.click(".top .gtab >> text=Home"); await p.waitForTimeout(300);
  await p.evaluate(() => go("board")); await p.waitForTimeout(300);
  const first = await p.$eval(".split-list [aria-current=true]", r => r.dataset.opp).catch(() => null);
  ok(first && await p.$(".split-detail .stepper, .split-detail h2, .split-detail section"), "the list and the open opportunity aren't side by side");
  const other = await p.$$eval(".split-list [data-opp]", rs => rs.map(r => r.dataset.opp));
  await p.click(`.split-list [data-opp="${other[2]}"]`); await p.waitForTimeout(300);
  ok(await p.$eval(".split-list [aria-current=true]", r => r.dataset.opp) === other[2] && (await state(p)).screen === "board", "picking another opportunity didn't show it beside the list");
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400);
  ok(!(await p.$("main.split")), "going back to phone width kept the computer layout");
});
};
