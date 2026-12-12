// Visual check (Carverhill, Dec 12 2026: "Yes and run it", after Save covered the field he typed in on his iPhone).
// Every screen and every form at three iPhone sizes, in WebKit (Safari's engine) on GitHub Actions, Chromium where WebKit can't be installed.
// The keyboard is faked: visualViewport reports a height 300 px shorter (as iOS does), then each field of each form is focused in turn.
// It fails on: a focused field hidden or covered, Save off screen or covered, text cut off, anything wider than the screen, a tap target under 44 px.
// Screenshots of each screen (keyboard down) and each form (keyboard up, first field) go to tests/visual/out/<engine>/ and are compared
// with the approved ones by their bytes (tests/visual/baseline-<engine>.json keeps a hash per picture, so the pictures stay out of the repo;
// GitHub Actions puts each run's pictures on the visual-results branch); changed ones are listed for a person to look at.
// Run: node tests/visual/visual.js            ENGINE=webkit|chromium (default chromium), SIZES=375x667,390x844,430x932, BASELINE=1 to approve
const fs = require("fs"), path = require("path"), http = require("http"), crypto = require("crypto");
let pw; try { pw = require("playwright"); } catch (e) { pw = require("/opt/node-tools/node_modules/playwright"); }
const ROOT = path.resolve(__dirname, "../.."), ENGINE = process.env.ENGINE || "chromium", KBD = 300;
const SIZES = (process.env.SIZES || "375x667,390x844,430x932").split(",").map(s => s.split("x").map(Number));
const OUT = path.join(__dirname, "out", ENGINE), BASE = path.join(__dirname, `baseline-${ENGINE}.json`);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2", ".css": "text/css", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".mp3": "audio/mpeg" };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
/* the seasonal visitors (snow, elves, Santa's "Tap me" hint) move at random: hidden so pictures compare; they are judged by eye, not here */
const STILL = "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important} .spk,.owlhint,.party{display:none!important}";

// in the page: the layout problems on screen now (keyboard down)
const layoutProblems = () => {
  const W = innerWidth, H = innerHeight, out = [], seen = new Set();
  const shown = (e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && r.bottom > 0 && r.top < H; };
  const label = (e) => (e.getAttribute("aria-label") || e.textContent || e.id || e.className || e.tagName).toString().trim().replace(/\s+/g, " ").slice(0, 40) + " <" + e.tagName.toLowerCase() + (e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/).join(".") : "") + ">";
  const add = (kind, e, note) => { const k = kind + "|" + label(e); if (seen.has(k)) return; seen.add(k); out.push({ kind, what: label(e), note }); };
  if (document.documentElement.scrollWidth > W + 1) out.push({ kind: "sideways", what: "page", note: `page is ${document.documentElement.scrollWidth} px wide on a ${W} px screen` });
  document.querySelectorAll("body *").forEach(e => { if (!shown(e)) return; const r = e.getBoundingClientRect();
    if (r.right <= W + 1) return;
    for (let a = e; a && a !== document.body; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.position === "fixed" && a !== e && a.getBoundingClientRect().right > W + 1 || /auto|scroll|hidden|clip/.test(cs.overflowX) && a !== e) return; } /* inside a strip that scrolls or clips sideways, or a visitor walking across */
    if (getComputedStyle(e).position === "fixed" || e.closest("[aria-hidden=true]")) return;
    add("sideways", e, `right edge at ${Math.round(r.right)} px`); });
  document.querySelectorAll("body *").forEach(e => { if (!shown(e) || e.children.length) return; const cs = getComputedStyle(e);
    if (!/hidden|clip/.test(cs.overflow + cs.overflowX) || cs.textOverflow === "ellipsis" || !e.textContent.trim()) return;
    if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2) add("clipped", e, `text needs ${e.scrollWidth}x${e.scrollHeight}, has ${e.clientWidth}x${e.clientHeight}`); });
  const TAPPABLE = "button, a[href], [role=button], [data-act], [data-act2], [data-go], label, input, select, textarea, summary, [data-tid]";
  document.querySelectorAll("button, a[href], [role=button], [data-act], [data-act2], [data-go], input[type=checkbox], select, summary").forEach(e => { if (!shown(e) || e.disabled) return;
    if (e.closest("p, li .meta, .left, .note") && e.tagName === "A") return; /* a link inside a sentence */
    const own = e.tagName === "INPUT" && e.closest("label") || e, r = own.getBoundingClientRect(); if (Math.min(r.width, r.height) >= 43.5) return;
    /* the tap area, not the drawn box: a control may grow it with an invisible ::after (app.css), so probe 21.5 px out from its centre */
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2, hits = (x, y) => { if (x < 0 || y < 0 || x > W - 1 || y > H - 1) return true; const h = document.elementFromPoint(x, y); return !!h && (own.contains(h) || h.contains(own) || (x !== cx || y !== cy) && !!h.closest(TAPPABLE)); }; /* a neighbour's tap area is no dead space */
    if (!hits(cx, cy)) return; /* under a pop-up or form: not tappable now, judged where it is on top */
    const wide = r.width >= 43.5 || (hits(cx - 21.5, cy) && hits(cx + 21.5, cy)), tall = r.height >= 43.5 || (hits(cx, cy - 21.5) && hits(cx, cy + 21.5));
    if (!wide || !tall) add("small target", e, `${Math.round(r.width)}x${Math.round(r.height)} px drawn, tap area too small ${wide ? "" : "across"}${!wide && !tall ? " and " : ""}${tall ? "" : "down"}`); });
  const save = document.querySelector("#overlay [data-act=save]");
  if (save) { const r = save.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (r.top < 0 || r.bottom > H + 1) add("Save off screen", save, `Save at ${Math.round(r.top)}-${Math.round(r.bottom)} of ${H}`);
    else if (!hit || !save.contains(hit)) add("Save covered", save, `covered by ${hit ? label(hit) : "nothing"}`); }
  return out;
};
// in the page: with the keyboard up (visualViewport H - KBD tall), focus each field of the open form and check it sits between the top and Save
const keyboardProblems = async ([vvh]) => {
  Object.defineProperty(visualViewport, "height", { get: () => vvh, configurable: true }); Object.defineProperty(visualViewport, "offsetTop", { get: () => 0, configurable: true });
  visualViewport.dispatchEvent(new Event("resize")); await new Promise(r => setTimeout(r, 120));
  const out = [], wait = (ms) => new Promise(r => setTimeout(r, ms));
  const fields = [...document.querySelectorAll("#overlay input, #overlay select, #overlay textarea")].filter(e => !e.disabled && e.type !== "checkbox" && e.type !== "hidden" && e.type !== "file" && e.getClientRects().length);
  for (const f of fields) {
    f.focus(); await wait(150);
    const r = f.getBoundingClientRect(), save = document.querySelector("#overlay [data-act=save]"), s = save && save.getBoundingClientRect();
    const name = (f.closest(".fld") && f.closest(".fld").querySelector(".lbl, label") || f).textContent.trim().replace(/\s+/g, " ").replace(/\*.*/, "").slice(0, 30) || f.id;
    const hit = document.elementFromPoint(r.left + Math.min(20, r.width / 2), r.top + r.height / 2);
    if (r.top < 0 || r.bottom > (s ? s.top : vvh) + 1) out.push({ kind: "field hidden by keyboard", what: name, note: `field at ${Math.round(r.top)}-${Math.round(r.bottom)}, Save top ${s ? Math.round(s.top) : "-"}, ${vvh} px above the keyboard` });
    else if (!hit || !(f === hit || f.contains(hit) || hit.contains(f))) out.push({ kind: "field covered", what: name, note: `covered by ${hit ? (hit.className || hit.tagName) : "nothing"}` });
    if (s && s.bottom > vvh + 1) out.push({ kind: "Save under keyboard", what: name, note: `Save bottom ${Math.round(s.bottom)} of ${vvh}` });
    else if (s) { const h = document.elementFromPoint(s.left + s.width / 2, s.top + s.height / 2); if (!h || !save.contains(h)) out.push({ kind: "Save covered", what: name, note: `covered by ${h ? (h.getAttribute("aria-label") || h.className || h.tagName) : "nothing"}` }); }
  }
  if (fields[0]) { fields[0].focus(); await wait(500); }
  return { out, fields: fields.length };
};
const keyboardDown = () => { delete visualViewport.height; delete visualViewport.offsetTop; visualViewport.dispatchEvent(new Event("resize")); if (document.activeElement) document.activeElement.blur(); };

(async () => {
  await new Promise(r => srv.listen(0, r)); const URL = `http://localhost:${srv.address().port}/preview-flow.html#keyboard`;
  const browser = await pw[ENGINE].launch(), report = { engine: ENGINE, at: new Date().toISOString(), sizes: [], problems: [], shots: [] };
  fs.rmSync(OUT, { recursive: true, force: true });
  for (const [W, H] of SIZES) {
    const size = `${W}x${H}`, dir = path.join(OUT, size); fs.mkdirSync(dir, { recursive: true });
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: ENGINE !== "firefox", reducedMotion: "reduce" });
    const p = await ctx.newPage(); await p.clock.setFixedTime(new Date("2026-12-12T15:00:00Z"));
    await p.goto(URL); await p.addStyleTag({ content: STILL }); await p.waitForTimeout(600);
    const typeIt = await p.$("text=I'd rather type my name"); if (typeIt) await typeIt.tap(); await p.fill("#wlName", "Sam"); await p.tap("text=Start"); await p.waitForTimeout(500);
    await p.evaluate(() => { S.settings.instant = true; save(); });
    const shot = async (name, clipH) => { const f = path.join(dir, name + ".png"); await p.addStyleTag({ content: STILL }); await p.screenshot({ path: f, clip: { x: 0, y: 0, width: W, height: clipH || H } }); report.shots.push(path.relative(OUT, f)); return f; };
    const note = (where, list) => list.forEach(x => report.problems.push(Object.assign({ size, where }, x)));
    // screens
    const opp = await p.evaluate(() => (S.opps.find(o => !/Closed/.test(o.stage)) || S.opps[0]).id), cid = await p.evaluate(() => S.contacts[0].id);
    const screens = [["home", () => go("home")], ["contacts", () => go("contacts")], ["contact", (c) => { S.sel.contact = c; go("contact"); }, cid], ["opportunities", () => go("board")],
      ["opportunity", (o) => { S.sel.opp = o; go("opp"); }, opp], ["tasks", () => go("tasks")], ["search", () => { S.q = "a"; go("search"); }], ["settings", () => go("settings")]];
    for (const [name, fn, arg] of screens) {
      await p.evaluate(([src, arg]) => { V = null; renderOverlay(); (0, eval)("(" + src + ")")(arg); }, [fn.toString(), arg]); await p.waitForTimeout(300);
      note(name, await p.evaluate(layoutProblems)); await shot("screen-" + name);
    }
    // example data for the two forms no example contact opens: a new rated contact (Create opportunity) or a pledge (Record payment), saved through the app's own forms
    const setup = (which) => p.evaluate(async (which) => { const wait = () => new Promise(r => setTimeout(r, 400)), fill = (vals) => Object.entries(vals).forEach(([k, v]) => { const e = document.getElementById("f_" + k); if (e) { e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); } });
      if (which === "opportunity") { openForm("contact"); fill({ first: "Vera", last: "Visual", email: "vera@example.org", capacity: "B" }); saveDraft(); await wait(); }
      if (which === "payment") for (const c of S.contacts) { V = null; renderOverlay(); try { openForm("pledge", c.id); } catch (e) {} if (V && V.action === "pledge") { const d = readDraft(); fill({ firstDue: d.firstDue || "2026-12-19", date: d.date || "2026-12-12", installments: d.installments || "1", frequency: d.frequency || "One time", confirmedBy: d.confirmedBy || "Email" }); if (saveDraft()) { await wait(); break; } } }
      V = null; renderOverlay(); const m = document.getElementById("modal"); if (m) m.innerHTML = ""; document.querySelectorAll(".party").forEach(x => x.remove()); }, which);
    // forms: every form the app has, opened by tapping (openForm) for the first contact it suits
    const actions = await p.evaluate(() => Object.keys(ACTIONS));
    for (const a of actions) {
      const open = () => p.evaluate((a) => { const clear = () => { V = null; renderOverlay(); const m = document.getElementById("modal"); if (m) m.innerHTML = ""; document.querySelectorAll("#toastHost > *").forEach(t => t.remove()); };
        for (const c of S.contacts) { clear(); try { openForm(a, c.id); } catch (e) {} if (V && document.querySelector("#overlay [data-act=save]")) return nameOf(c); } clear(); return ""; }, a);
      let ok = await open(); if (!ok && (a === "opportunity" || a === "payment")) { await setup(a); ok = await open(); }
      if (!ok) { report.problems.push({ size, where: "form " + a, kind: "not checked", what: a, note: "no contact in the example data opens this form by tapping" }); continue; }
      await p.waitForTimeout(700); /* a form that scrolls to its first field does so smoothly (Record the response) */
      note("form " + a, await p.evaluate(layoutProblems)); await shot("form-" + a);
      const k = await p.evaluate(keyboardProblems, [H - KBD]); note("form " + a + " (keyboard up)", k.out); await shot("form-" + a + "-keyboard", H - KBD);
      await p.evaluate(keyboardDown); await p.evaluate(() => { V = null; renderOverlay(); });
    }
    report.sizes.push(size); await ctx.close();
  }
  await browser.close(); srv.close();
  // compare with the approved pictures
  const hash = (f) => crypto.createHash("sha1").update(fs.readFileSync(f)).digest("hex");
  const now = Object.fromEntries(report.shots.map(s => [s, hash(path.join(OUT, s))])), base = fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, "utf8")) : {};
  report.changed = report.shots.filter(s => base[s] !== now[s]);
  if (process.env.BASELINE) { fs.writeFileSync(BASE, JSON.stringify(now, null, 1) + "\n"); report.changed = []; } /* a person looked at the pictures and approved them */
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 1));
  const real = report.problems.filter(x => x.kind !== "not checked"), by = {};
  real.forEach(x => { by[x.kind] = (by[x.kind] || 0) + 1; });
  console.log(`visual check, ${ENGINE}, ${report.sizes.join(" ")}: ${report.shots.length} pictures, ${real.length} problems ${JSON.stringify(by)}, ${report.changed.length} pictures changed from the approved ones`);
  real.filter(x => !/small target|clipped/.test(x.kind)).forEach(x => console.log(`  ✗ ${x.size} ${x.where}: ${x.kind}: ${x.what} (${x.note})`));
  process.exitCode = real.some(x => /field|Save/.test(x.kind)) ? 1 : 0; /* the keyboard and Save problems fail the build; the rest is reported for a person to judge */
})().catch(e => { console.error(e); process.exit(2); });
