// Worker check for POST /bug and the activity page's Bug reports (Dec 12): runs worker/token-worker.js against stand-ins for D1 (node:sqlite)
// and KV (a Map). node tests/worker/bug.mjs
import { DatabaseSync } from "node:sqlite";
import worker from "../../worker/token-worker.js";
const sql = new DatabaseSync(":memory:");
const stmt = (q, args = []) => ({ bind: (...a) => stmt(q, a), run: async () => sql.prepare(q).run(...args), first: async () => sql.prepare(q).get(...args) ?? null,
  all: async () => ({ results: sql.prepare(q).all(...args) }) });
const kv = new Map();
const env = { DEMO_CODE: "c", ADMIN_PASSWORD: "pw", DB: { prepare: (q) => stmt(q), batch: async (l) => Promise.all(l.map(x => x.run())) },
  LINES: { get: async (k) => kv.get(k)?.v ?? null, put: async (k, v, o = {}) => kv.set(k, { v, o }), getWithMetadata: async (k) => kv.has(k) ? { value: kv.get(k).v, metadata: kv.get(k).o.metadata } : { value: null } } };
const ORIGIN = "https://westlayke.github.io", base = "https://w.test";
const post = (body, code = "c") => worker.fetch(new Request(base + "/bug", { method: "POST", headers: { Origin: ORIGIN, "X-Demo-Code": code, "Content-Type": "application/json" }, body: typeof body === "string" ? body : JSON.stringify(body) }), env);
const admin = (path) => worker.fetch(new Request(base + path, { headers: { Authorization: "Basic " + btoa("admin:pw") } }), env);
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) fails++; };
const png = "data:image/png;base64," + Buffer.from("fake picture bytes").toString("base64");
const good = { id: "b1", device: "dev1", name: "Sam", page: "preview", build: "Dec 12", screen: "Opportunity", record: "Ito, Ken - 2026", size: "390×844", voice: "off", note: "Save did nothing", log: "line 1\nline 2", image: png };

let r = await post(good); let j = await r.json(); ok(r.status === 200 && j.n === 1, "a good report is saved as Bug 1");
ok(kv.has("bug:1") && kv.get("bug:1").o.expirationTtl === 90 * 86400 && kv.get("bug:1").o.metadata.type === "image/png", "its picture is in KV for 90 days");
j = await (await post(good)).json(); ok(j.n === 1 && sql.prepare("SELECT COUNT(*) n FROM bugs").get().n === 1, "the same report sent twice is kept once");
r = await post({ ...good, id: "b2" }, "wrong"); ok(r.status === 401, "a wrong code word is refused");
r = await post({ ...good, id: "b3", note: "  " }); ok(r.status === 400, "a report with no note is refused");
r = await post("x".repeat(1.6e6)); ok(r.status === 413, "an oversized body is refused");
r = await post({ ...good, id: "b4", image: "data:text/html;base64,PGI+" }); j = await r.json(); ok(r.status === 200 && !kv.has("bug:" + j.n), "a non-picture is not stored as a picture");
for (let i = 0; i < 18; i++) await post({ ...good, id: "x" + i, image: null });
r = await post({ ...good, id: "x99" }); ok(r.status === 429, "the 21st report from one phone in a day is refused");
r = await post({ ...good, id: "o1", device: "dev2" }); ok(r.status === 200, "another phone can still send");
r = await worker.fetch(new Request(base + "/activity/bug/1"), env); ok(r.status === 401, "a picture needs the admin password");
r = await admin("/activity/bug/1"); ok(r.status === 200 && r.headers.get("Content-Type") === "image/png" && Buffer.from(await r.arrayBuffer()).toString() === "fake picture bytes", "the picture comes back for the admin");
const page = await (await admin("/activity")).text(); ok(/Bug reports \(\d+\)/.test(page) && page.includes("Save did nothing") && page.includes('src="/activity/bug/1"') && page.includes("Ito, Ken - 2026"), "the activity page lists the reports with the picture");
sql.prepare("UPDATE bugs SET at = '2026-01-01T00:00:00Z' WHERE id = 1").run(); kv.delete("purge:" + new Date().toISOString().slice(0, 10));
await worker.fetch(new Request(base + "/log", { method: "POST", headers: { Origin: ORIGIN, "X-Demo-Code": "c" }, body: JSON.stringify({ device: "d", events: [{ at: new Date().toISOString(), role: "open", text: "x" }] }) }), env);
ok(!sql.prepare("SELECT id FROM bugs WHERE id = 1").get(), "a report older than 90 days is deleted by the daily purge");
r = await worker.fetch(new Request(base + "/log", { method: "POST", headers: { Origin: ORIGIN, "X-Demo-Code": "c" }, body: JSON.stringify({ device: "d", events: [{ at: new Date().toISOString(), role: "open", text: "y" }] }) }), env);
ok(r.status === 200 && (await r.json()).stored === 1, "the live app's /log is unchanged");
console.log(fails ? fails + " failed" : "all passed"); process.exit(fails ? 1 : 0);
