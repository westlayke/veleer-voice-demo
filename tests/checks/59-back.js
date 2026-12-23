// Back (Carverhill, Dec 23; Screens Build Guide R87): every Back button says "Back" and returns to the screen the officer came from.
module.exports = ({ test, ok, signIn, state, tab, said }) => {
  const back = async (p) => { await p.tap("header .back"); await p.waitForTimeout(350); };
  const label = (p) => p.getAttribute("header .back", "aria-label");
  const at = (p) => p.evaluate(() => S.screen);
  const toOpp = async (p) => { await tab(p, "Contacts"); await p.evaluate(() => { const o = S.opps.find(x => x.stage !== "Closed"); S.sel.contact = o.contactId; go("contact"); }); await p.evaluate(() => openOppFrom(S.opps.find(o => o.contactId === S.sel.contact && o.stage !== "Closed"))); await p.waitForTimeout(200); };

  test("Back (R87): an opportunity opened from a contact goes back to that contact, then to the Contacts list", async (p) => {
    await signIn(p); await toOpp(p); const cid = (await state(p)).sel.contact;
    ok(await at(p) === "opp" && await label(p) === "Back to Contact" && (await p.textContent("header .back")).trim() === "Back", "the opportunity's Back is " + await label(p));
    await back(p); ok(await at(p) === "contact" && (await state(p)).sel.contact === cid, "Back didn't return to the contact");
    await back(p); ok(await at(p) === "contacts", "the second Back didn't return to the list");
    ok(!(await p.$("header .back")), "the list has a Back button");
  });
  test("Back (R87): the list keeps its saved view, and by voice \"Go back\" follows the same rule", async (p) => {
    await signIn(p); await tab(p, "Contacts"); const chip = p.locator('[data-act2="cfilt"]').nth(1), v = await chip.getAttribute("data-v"); await chip.tap(); await p.waitForTimeout(300);
    await p.locator("main [data-contact]:visible").first().tap(); await p.waitForTimeout(350); await back(p);
    ok(await at(p) === "contacts" && (await state(p)).cFilter === v, "the saved view was lost");
    await toOpp(p); await said(p, "Go back."); await p.waitForTimeout(900);
    ok(await at(p) === "contact" && /Back on the contact\./.test(await p.evaluate(() => __sent.join(" "))), "by voice it went to " + await at(p));
  });
  test("Back (R87): from Home and from Tasks a record goes back there, a save that lands on a record too, and a page reload keeps it", async (p) => {
    await signIn(p);
    await p.evaluate(() => { S.sel.contact = S.contacts[0].id; go("contact"); }); ok(await label(p) === "Back to Home", "from Home: " + await label(p));
    await p.reload(); await p.waitForTimeout(700); ok(await at(p) === "contact" && await label(p) === "Back to Home", "after a reload: " + await label(p)); await back(p); ok(await at(p) === "home", "Back didn't return Home");
    await tab(p, "Tasks"); await p.evaluate(() => { S.sel.contact = S.contacts[1].id; S.screen = "contact"; save(); render(); }); /* as a save does (drafts.js) */
    ok(await label(p) === "Back to Tasks", "after a save from Tasks: " + await label(p)); await back(p); ok(await at(p) === "tasks", "Back didn't return to Tasks");
  });
  test("Back (R87): with no earlier screen a record goes to its list, and a record undone since is skipped", async (p) => {
    await signIn(p);
    for (const [s, list] of [["contact", "contacts"], ["opp", "board"]]) { await p.evaluate((s) => { S.sel[s] = (s === "contact" ? S.contacts : S.opps)[0].id; S.screen = s; S.at = null; S.trail = []; render(); }, s); await back(p); ok(await at(p) === list, `${s} went back to ${await at(p)}`); }
    await p.evaluate(() => { S.sel.contact = S.contacts[0].id; S.at = { s: "contacts", id: null }; S.trail = [{ s: "contacts", id: null }, { s: "opp", id: "gone" }]; S.at = { s: "contact", id: S.sel.contact }; S.screen = "contact"; render(); });
    await back(p); ok(await at(p) === "contacts", "Back went to a record that isn't there: " + await at(p));
  });
  test("Back (R87): search results, Settings and How it works return to the record they were opened from; Ara's own screen changes count too", async (p) => {
    await signIn(p); await toOpp(p);
    for (const s of ["settings", "flow"]) { await p.evaluate((s) => go(s), s); ok(await label(p) === "Back to Opportunity", `${s}: ${await label(p)}`); await back(p); ok(await at(p) === "opp", `Back from ${s} went to ${await at(p)}`); }
    await p.fill("#gsIn", "ito"); await p.press("#gsIn", "Enter"); await p.waitForTimeout(300); await p.tap(".gsrow[data-contact]"); await p.waitForTimeout(300);
    await back(p); ok(await at(p) === "search", "not the results"); await back(p); ok(await at(p) === "opp", "not the opportunity");
  });
  test("Back (R87) on a computer: the button shows, and Back doesn't reopen a record whose tab was closed", async (p) => {
    await signIn(p); await p.setViewportSize({ width: 1280, height: 800 }); await p.evaluate(() => { S.trail = []; go("contacts"); S.sel.contact = S.contacts[0].id; go("contact"); S.sel.contact = S.contacts[1].id; go("contact"); });
    ok(await p.isVisible("header .back") && await label(p) === "Back to Contact", "no Back on a computer");
    await p.evaluate(() => document.querySelector(`[data-act2=rtabx][data-id="${S.contacts[0].id}"]`).click()); await p.waitForTimeout(200);
    ok(await label(p) === "Back to Contacts", "Back still points at the closed tab"); await p.click("header .back"); await p.waitForTimeout(350); ok(await at(p) === "contacts", "not the list");
  });
};
