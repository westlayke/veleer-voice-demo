/* Bug report (Carverhill, Dec 12): + > Bug report opens a short form. The tester writes what happened and may paste or attach one picture;
   the screen, open record, build, window size, voice on or off and the last 200 log lines go with it. It is sent to the Worker's /bug
   (the note in the activity database, the picture in KV, both kept 90 days) and shows on the activity page. A report that can't go out
   waits on this phone and is sent the next time the app opens. Works with voice off, which greys "Ara, I found a bug". */
const BUG_NOTE_MAX = 2000, BUG_PX = 1600, BUG_BYTES = 1e6, BUG_RAW_MAX = 20e6, BUG_WAIT_KEY = "vcrm-bugs-waiting";
const BUG_ICON = '<path d="M8 2l1.9 1.9M16 2l-1.9 1.9"/><path d="M9 7.1V6a3 3 0 0 1 6 0v1.1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6z"/><path d="M12 20v-9M6 13H2M22 13h-4M3 21c0-2.1 1.6-3.8 3.6-4M21 21c0-2.1-1.6-3.8-3.6-4M3 5c0 2.1 1.6 3.8 3.6 4M21 5c0 2.1-1.6 3.8-3.6 4"/>';
let bugPic = null; /* the picture as a shrunk JPEG data URL, while the form is open */

function bugContext() {
  const c = S.screen === "contact" && contactById(S.sel.contact), o = S.screen === "opp" && oppById(S.sel.opp);
  return { screen: V ? ACTIONS[V.action].title + " form" : SCREEN_NAMES[S.screen] || S.screen, record: o ? o.name : c ? nameOf(c) : "", build: buildLabel(),
    page: ON_PREVIEW ? "preview" : "live", size: innerWidth + "×" + innerHeight, voice: voiceOff() ? "off" : "on" };
}
function bugForm() {
  const x = bugContext(), h = document.getElementById("modal"); bugPic = null;
  h.innerHTML = `<div class="scrim center" data-helpx="1"><div class="wmodal hmodal bugm" role="dialog" aria-modal="true" aria-labelledby="bugTitle">
    ${HELP_X}<h2 id="bugTitle">${ICON(BUG_ICON, 22)} Report a bug</h2>
    <label for="bugNote">What happened?<textarea id="bugNote" rows="4" maxlength="${BUG_NOTE_MAX}" placeholder="What did you tap, what did you expect, and what happened instead?"></textarea></label>
    <div class="bugcount meta"><span id="bugN">0</span> / ${BUG_NOTE_MAX}</div>
    <div class="bugpic"><div id="bugThumb" hidden><img alt="Your picture"><button type="button" class="linkbtn" id="bugRm">Remove picture</button></div>
      <button type="button" class="btn out" id="bugAttach">Attach picture</button><input type="file" id="bugFile" accept="image/*" hidden>
      <div class="meta">${wide() ? "Or paste a screen grab here: Ctrl+V, or ⌘V on a Mac." : "Take a screenshot first, then pick it from Photos."}</div></div>
    <details class="bugctx"><summary>Sent with it</summary><ul><li>Screen: ${esc(x.screen)}${x.record ? " (" + esc(x.record) + ")" : ""}</li><li>Build: ${esc(x.build)}, ${x.page}</li>
      <li>Window: ${x.size}, voice ${x.voice}</li><li>Your first name and this phone's random ID</li><li>The last 200 lines of the app's log</li></ul></details>
    <div class="meta">Your note and picture go to the project team and are kept 90 days. Use the example contacts, not real investors' details.</div>
    <div id="bugErr" class="err" hidden></div>
    <button type="button" class="btn blue" id="bugSend">Send report</button><button type="button" class="btn quiet" data-helpx="1">Cancel</button></div></div>`;
  const note = h.querySelector("#bugNote"), file = h.querySelector("#bugFile");
  note.oninput = () => { h.querySelector("#bugN").textContent = note.value.length; h.querySelector("#bugErr").hidden = true; };
  h.querySelector("#bugAttach").onclick = () => file.click();
  file.onchange = () => { if (file.files[0]) bugTakePic(file.files[0]); file.value = ""; };
  h.querySelector("#bugRm").onclick = () => bugShowPic(null);
  h.querySelector("#bugSend").onclick = () => bugSend(x);
  note.focus();
}
const bugErr = (t) => { const e = document.getElementById("bugErr"); if (e) { e.textContent = t; e.hidden = !t; } };
function bugShowPic(url) {
  bugPic = url; const t = document.getElementById("bugThumb"); if (!t) return;
  t.hidden = !url; t.querySelector("img").src = url || ""; document.getElementById("bugAttach").textContent = url ? "Change picture" : "Attach picture";
}
/* shrink to BUG_PX on the long side, then lower the JPEG quality until it is under BUG_BYTES */
async function bugTakePic(f) {
  if (!/^image\//.test(f.type) || f.size > BUG_RAW_MAX) { bugErr("That file isn't a picture we can send."); return; }
  try {
    const img = await createImageBitmap(f), k = Math.min(1, BUG_PX / Math.max(img.width, img.height)), cv = document.createElement("canvas");
    cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k); cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
    let url = ""; for (const q of [0.82, 0.65, 0.5, 0.35]) { url = cv.toDataURL("image/jpeg", q); if (url.length * 0.75 < BUG_BYTES) break; }
    if (url.length * 0.75 >= BUG_BYTES) { bugErr("That picture is too large to send. Try a smaller screenshot."); return; }
    bugErr(""); bugShowPic(url);
  } catch (e) { bugErr("That file isn't a picture we can send."); }
}
document.addEventListener("paste", (e) => {
  if (!document.getElementById("bugNote")) return;
  const f = [...(e.clipboardData && e.clipboardData.files || [])].find(x => /^image\//.test(x.type)); if (!f) return;
  e.preventDefault(); bugTakePic(f);
});
async function bugPost(r) {
  const res = await fetch(tokenUrl().replace(/\/$/, "") + "/bug", { method: "POST", headers: { "Content-Type": "application/json", "X-Demo-Code": S.settings.demoCode || DEMO_CODE },
    body: JSON.stringify(r), signal: AbortSignal.timeout(20000) });
  return { status: res.status, n: res.ok ? (await res.json()).n : null };
}
const BUG_REFUSED = { 429: "That's a lot of reports today. Send the rest tomorrow, or tell the project team.", 413: "Too large to send. Try without the picture." };
async function bugSend(x) {
  const text = document.getElementById("bugNote").value.trim(), btn = document.getElementById("bugSend");
  if (!text) { bugErr("Write a line or two about what happened."); return; }
  const r = { id: deviceId().slice(0, 8) + "-" + Date.now().toString(36), device: deviceId(), name: String(S.settings.userName || "").trim(), ...x, note: text,
    log: VLOG.slice(-200).join("\n").slice(-60000), image: bugPic };
  btn.disabled = true; btn.classList.add("netbusy"); vlog("bug report sent: " + text.slice(0, 80));
  let got = null; try { got = await bugPost(r); } catch (e) {}
  btn.disabled = false; btn.classList.remove("netbusy");
  if (got && got.n) { document.getElementById("modal").innerHTML = ""; toast(`Thanks. Bug ${got.n} is with the project team.`); return; }
  if (got && got.status < 500) { bugErr(BUG_REFUSED[got.status] || "The report wasn't accepted (" + got.status + "). Copy the log in Settings and send it to the project team."); return; }
  bugWait(r); document.getElementById("modal").innerHTML = ""; toast("No connection. Your report is saved and goes the next time the app opens.");
}
/* reports that couldn't go out: kept on this phone (two at most; a picture that doesn't fit in storage is dropped, the note is kept) */
const bugList = () => { try { return JSON.parse(localStorage.getItem(BUG_WAIT_KEY) || "[]"); } catch (e) { return []; } };
function bugWait(r) {
  const list = bugList().concat(r).slice(-2);
  try { localStorage.setItem(BUG_WAIT_KEY, JSON.stringify(list)); } catch (e) { try { localStorage.setItem(BUG_WAIT_KEY, JSON.stringify(list.map(b => ({ ...b, image: null })))); } catch (e2) {} }
}
async function bugRetry() {
  const list = bugList(); if (!list.length) return;
  const left = [];
  for (const r of list) { try { const got = await bugPost(r); if (got.n) toast(`Your saved report went through: Bug ${got.n}.`); else if (got.status >= 500) left.push(r); } catch (e) { left.push(r); } }
  try { if (left.length) localStorage.setItem(BUG_WAIT_KEY, JSON.stringify(left)); else localStorage.removeItem(BUG_WAIT_KEY); } catch (e) {}
}
setTimeout(bugRetry, 3000);
