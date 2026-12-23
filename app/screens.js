"use strict";
// Citizens VCRM demo: screens, phone calls and task statuses. Loaded in order by the page; all files share one scope.
/* ---------- screens ---------- */
const go = (s) => { G.whatNext = null; if (S.sel[s]) addRecTab(s, S.sel[s]); S.screen = s; save(); render(); window.scrollTo(0, 0); };
/* Back (Carverhill, Dec 23; Screens Build Guide R87): returns to the screen the officer came from. render() keeps the trail, so taps, voice and
   saves all count; Home and the lists have no Back and start it again. With nothing before it, a record goes to its list */
const LIST_OF = { contact: "contacts", opp: "board" }, HAS_BACK = new Set(["contact", "opp", "search", "settings", "flow"]), TRAIL_MAX = 20;
const sameAt = (a, b) => a.s === b.s && a.id === b.id;
const hereAt = () => ({ s: S.screen, id: LIST_OF[S.screen] ? S.sel[S.screen] : null });
function trackScreen() {
  const at = hereAt(); if (S.at && sameAt(S.at, at)) return;
  S.trail = HAS_BACK.has(at.s) ? [...(S.trail || []), ...(S.at ? [S.at] : [])].slice(-TRAIL_MAX) : []; S.at = at;
}
const backIndex = () => (S.trail || []).findLastIndex(t => !sameAt(t, hereAt()) && (!LIST_OF[t.s] || recTabName(t))); /* not a record undone since */
const backTo = () => S.trail?.[backIndex()] || { s: LIST_OF[S.screen] || "home", id: null };
function goBack() {
  const t = backTo(); S.trail = (S.trail || []).slice(0, Math.max(0, backIndex())); S.at = t; if (t.id) S.sel[t.s] = t.id;
  if (t.s === "hfcheck") { go("home"); hfCheckModal(); } else go(t.s);
}
// the computer top row's tabs (Carverhill, Dec 11): Home, then a tab for each record opened, which goes when its × is clicked, as SpiceCRM's own tabbed navigation works
const REC_TABS_MAX = 6;
const dropRecTab = (s, id) => (S.recTabs = (S.recTabs || []).filter(x => !(x.s === s && x.id === id)));
function addRecTab(s, id) { const t = dropRecTab(s, id); t.push({ s, id }); if (t.length <= REC_TABS_MAX) return;
  const gone = recTabName(t.shift()); if (gone && wide()) toast(`Closed the ${gone} tab: up to ${REC_TABS_MAX} records stay open as tabs.`); } /* the oldest goes, and says so (Kip, Dec 16) */
const recTabName = (t) => { if (t.s === "contact") { const c = contactById(t.id); return c && `${c.last}, ${c.first}`; } const o = S.opps.find(x => x.id === t.id); return o && o.name; };
function recTabs() {
  return (S.recTabs || []).map(t => { const name = recTabName(t); if (!name) return ""; const on = S.screen === t.s && S.sel[t.s] === t.id;
    return `<span class="gtab rtab${on ? " on" : ""}" data-s="${t.s}" data-id="${t.id}"><button type="button" data-act2="rtab" data-s="${t.s}" data-id="${t.id}" title="${esc(name)}"${on ? ' aria-current="page"' : ""}>${esc(name)}</button><button type="button" class="rtx" data-act2="rtabx" data-s="${t.s}" data-id="${t.id}" aria-label="Close ${esc(name)}">×</button></span>`; }).join("") + `<button type="button" class="gtab gmore" data-act2="rtabmore" aria-haspopup="menu" hidden>More (<b></b>) ▾</button>`;
}
/* tabs that don't fit (Carverhill, Dec 12): names shorten with "…" first (CSS), then the oldest move into More (N) ▾; the search box keeps
   its width. Opening one from More makes it the newest, so it comes back into the row */
function fitRecTabs() {
  const nav = document.querySelector(".gtabs"), more = nav && nav.querySelector(".gmore"); if (!more) return;
  const tabs = [...nav.querySelectorAll(".rtab")]; tabs.forEach(t => { t.hidden = false; }); more.hidden = true;
  for (const t of tabs) { if (nav.scrollWidth - nav.clientWidth <= 1) break; /* widths round: 1 px is not an overflow */ if (!t.classList.contains("on")) { t.hidden = true; more.hidden = false; } } /* More shows first, so its own width counts */
  more.querySelector("b").textContent = tabs.filter(t => t.hidden).length;
}
let fitFrame = 0; window.addEventListener("resize", () => { cancelAnimationFrame(fitFrame); fitFrame = requestAnimationFrame(fitRecTabs); }); /* once a frame while a window is dragged */
if (document.fonts) document.fonts.ready.then(fitRecTabs); /* names measured in the real font, not the fallback */
const openRecTab = (s, id) => { S.sel[s] = id; go(s); };
function moreTabs(btn) {
  popMenu(btn, "More open records", [...document.querySelectorAll(".gtabs .rtab[hidden]")].map(t => [recTabName(t.dataset), () => afterNet(null, () => openRecTab(t.dataset.s, t.dataset.id))]));
}
const CHEV = '<svg width="8" height="13" viewBox="0 0 8 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 1.5 6.5 6.5l-5 5"/></svg>'; // iPhone-style row chevron
const BACK_NAMES = { hfcheck: "Hands-free saves", home: "Home", opp: "Opportunity", contact: "Contact", contacts: "Contacts", board: "Opportunities", opps: "Opportunities", tasks: "Tasks", settings: "Settings", search: "Search results" }; // where Back goes, for screen readers and Ara; the button itself says "Back"
// Christmas mode: a wreath in the top row on Home, and a still nativity scene at the top of Home (shown with reverence: no motion across the screen, no sound)
const WREATH = '<span class="wreath" aria-hidden="true"><svg width="34" height="34" viewBox="0 0 40 40"><circle cx="20" cy="19" r="12" fill="none" stroke="#1f6b39" stroke-width="7"/><circle cx="20" cy="19" r="12" fill="none" stroke="#3f9a55" stroke-width="3" stroke-dasharray="2 4"/><g fill="#d4202f"><circle cx="11" cy="13" r="1.8"/><circle cx="29" cy="12" r="1.8"/><circle cx="31" cy="24" r="1.8"/><circle cx="9" cy="25" r="1.8"/></g><path d="M20 31l-6 6 2-8zM20 31l6 6-2-8z" fill="#c62f3b"/><circle cx="20" cy="30.5" r="2.6" fill="#e0303e"/></svg></span>';
// Spooky mode's skeleton visitor: an original drawing (a tall, thin skeleton in a pinstripe suit with a bat bow tie), not a licensed character (Carverhill asked for a Jack Skellington picture on Oct 26; the retailer's product photo can't go in a public app)
const SKELETON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 260" aria-label="A tall thin skeleton in a pinstripe suit with a bat bow tie"><defs><pattern id="pin" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#15121c"/><rect x="2.5" width="1" height="6" fill="#4a4458"/></pattern></defs><path d="M48 160 L44 240" stroke="url(#pin)" stroke-width="11" stroke-linecap="round"/><path d="M72 160 L78 240" stroke="url(#pin)" stroke-width="11" stroke-linecap="round"/><ellipse cx="40" cy="246" rx="13" ry="5" fill="#15121c"/><ellipse cx="82" cy="246" rx="13" ry="5" fill="#15121c"/><path d="M38 100 L82 100 L92 170 L28 170 Z" fill="url(#pin)"/><path d="M38 100 L60 128 L82 100 L78 100 L60 118 L42 100 Z" fill="#f2efe6"/><path d="M38 100 L50 100 L60 120 Z" fill="#2a2536"/><path d="M82 100 L70 100 L60 120 Z" fill="#2a2536"/><circle cx="60" cy="136" r="1.8" fill="#f2efe6"/><circle cx="60" cy="150" r="1.8" fill="#f2efe6"/><path d="M60 104 L46 96 L50 104 L46 112 Z M60 104 L74 96 L70 104 L74 112 Z" fill="#111"/><circle cx="60" cy="104" r="3" fill="#111"/><path d="M40 104 L20 150 L14 182" stroke="url(#pin)" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/><g class="sk-arm"><path d="M80 104 L100 140 L112 118" stroke="url(#pin)" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M112 118 l-2 -11 M112 118 l3 -11 M112 118 l7 -8 M112 118 l9 -3" stroke="#f2efe6" stroke-width="2.2" stroke-linecap="round" fill="none"/></g><g stroke="#f2efe6" stroke-width="2.2" stroke-linecap="round" fill="none"><path d="M14 182 l-4 10 M14 182 l1 11 M14 182 l5 9 M14 182 l8 6"/></g><g class="sk-skull"><rect x="56" y="84" width="8" height="14" rx="3" fill="#f2efe6"/><ellipse cx="60" cy="56" rx="34" ry="36" fill="#f6f3ea"/><ellipse cx="46" cy="52" rx="10" ry="12" fill="#111"/><ellipse cx="74" cy="52" rx="10" ry="12" fill="#111"/><path d="M57 68 l3 -6 l3 6 Z" fill="#111"/><path d="M34 76 Q60 94 86 76" stroke="#111" stroke-width="2.6" fill="none" stroke-linecap="round"/><g stroke="#111" stroke-width="2" stroke-linecap="round"><path d="M42 77 v7 M50 81 v7 M60 84 v7 M70 81 v7 M78 77 v7"/></g></g></svg>';
const NATIVITY = `<section class="nativity" aria-label="Nativity scene: Mary and Joseph with the baby Jesus in the manger, under the star"><svg viewBox="0 0 320 120" width="100%" role="img" aria-hidden="true">
  <defs><radialGradient id="nstar" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff6c8"/><stop offset="1" stop-color="#fff6c8" stop-opacity="0"/></radialGradient></defs>
  <circle cx="160" cy="16" r="16" fill="url(#nstar)"/><path d="M160 4l2.6 8.4 8.4 3.6-8.4 3.6-2.6 8.4-2.6-8.4-8.4-3.6 8.4-3.6z" fill="#ffe27a"/><path d="M160 30v14" stroke="#ffe27a" stroke-width="1" opacity=".55"/>
  <path d="M84 58L160 34l76 24" fill="none" stroke="#8a5a36" stroke-width="5" stroke-linecap="round"/><path d="M98 56v58M222 56v58" stroke="#7a4d2c" stroke-width="5"/>
  <path d="M90 114h140" stroke="#5d3a20" stroke-width="3"/><path d="M104 114q10-10 22-4M196 110q12-8 22 4" stroke="#c9a24a" stroke-width="2" fill="none" opacity=".7"/>
  <g><circle cx="128" cy="76" r="7" fill="#f1d3b3"/><path d="M119 72q9-12 18 0v8q8 6 8 34h-34q0-26 8-34z" fill="#3d6fb6"/><path d="M121 70q7-9 14 0" fill="none" stroke="#dfe8f6" stroke-width="2"/></g>
  <g><circle cx="196" cy="66" r="7.5" fill="#e6c09a"/><path d="M188 62q8-10 16 0v6q9 6 9 46h-34q0-40 9-46z" fill="#8b5e3c"/><path d="M212 58v56" stroke="#6b4426" stroke-width="2.5" stroke-linecap="round"/><path d="M212 58q-5-4-2-9" fill="none" stroke="#6b4426" stroke-width="2.5"/></g>
  <path d="M146 100h28l-5 14h-18z" fill="#9b6b3e"/><path d="M144 100q16-6 32 0" stroke="#e1b85a" stroke-width="3" fill="none"/>
  <circle cx="160" cy="95" r="9" fill="none" stroke="#ffe27a" stroke-width="1.5" opacity=".85"/><ellipse cx="160" cy="98" rx="9" ry="4.5" fill="#f7f1e3"/><circle cx="154" cy="96" r="3.4" fill="#f1d3b3"/>
  <g fill="#ece8df"><ellipse cx="70" cy="106" rx="11" ry="7"/><circle cx="60" cy="102" r="4"/></g><g fill="#ece8df"><ellipse cx="252" cy="107" rx="10" ry="6.5"/><circle cx="262" cy="103" r="3.8"/></g>
</svg><div class="nat-cap">Merry Christmas</div></section>`;
// Doc 2 v10 (Part 1): SpiceCRM's own top row on every screen (menu at the top left, search, the user's initials, then + at the far right:
// Carverhill, Dec 8), and under it our title row (back button, title) on every screen but Home. At 768 px and wider the top row also carries
// the module tabs and the mic, and the bottom tab bar goes.
const ICON = (p, w = 22) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const TABS = [["home", "Home", '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'], ["contacts", "Contacts", '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/>', "contact"],
  ["board", "Opportunities", '<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="11" rx="1"/><rect x="17" y="4" width="4" height="7" rx="1"/>', "opp"], ["tasks", "Tasks", '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>']];
const tabOn = ([id, , , also]) => S.screen === id || S.screen === also;
/* keyboard-only trial (Carverhill, Dec 12): a tap on a greyed voice control says so instead of starting a conversation; Prepare on meetings is greyed too (Carverhill, Dec 13) */
const VOICE_CTRLS = ".vc, .vsec"; /* .vc marks every voice control (app.css greys them) */
window.addEventListener("click", (e) => { if (voiceOff() && !G.live && e.target.closest(VOICE_CTRLS)) { e.preventDefault(); e.stopImmediatePropagation(); toast(VOICE_OFF_NOTE); } }, true);
const micBtn = () => `<button class="micbtn vc ${G.live ? "oncall" : "pulse"}" data-act2="mic" aria-label="${G.live ? "End conversation" : "Start conversation"}">${G.live ? '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>' : mic(28)}</button>`;
function topbar(title, home) {
  const w = wide(), n = S.opps.filter(awaitingReview).length; // the review badge (guide v1.17): on a computer and a phone
  const add = title === "Settings" ? "" : `<button class="iconbtn addbtn" data-act2="quickadd" aria-label="Add or log something"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>`;
  const srow = `<div class="srow"><button type="button" class="menubtn" data-act2="menu" aria-label="Menu">${ICON('<path d="M3 6h18M3 12h18M3 18h18"/>', 24)}</button>
    ${w ? `<nav class="gtabs" aria-label="Home and open records"><button type="button" class="gtab${S.screen === "home" ? " on" : ""}" data-go="home"${S.screen === "home" ? ' aria-current="page"' : ""}>Home</button>${recTabs()}</nav>` : ""}
    <form class="gsearch" role="search">${ICON('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', 16)}<input id="gsIn" type="search" enterkeyhint="search" autocomplete="off" aria-label="Search everything" placeholder="${w ? "Search everything" : "Search"}" value="${S.screen === "search" ? esc(S.q || "") : ""}"></form>
    ${w ? micBtn() : ""}<button type="button" class="gbadge" data-act2="ofilt" data-v="review" aria-label="Awaiting my review: ${n}">${ICON('<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/>', 16)}${n ? `<i>${n}</i>` : ""}</button>
    ${home ? (spookyMode() ? '<span class="candle" aria-hidden="true">🕯️</span>' : xmasMode() ? WREATH : "") : ""}
    <button type="button" class="chip" data-act2="editname" aria-label="${esc(OFFICER)}: change your name">${OFFICER_INITIALS}</button>${add}</div>`;
  const backBtn = HAS_BACK.has(S.screen) ? `<button class="back" data-act2="back" aria-label="Back to ${BACK_NAMES[backTo().s]}"><svg width="12" height="20" viewBox="0 0 12 20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2 2 10l8 8"/></svg><span>Back</span></button>` : "";
  return `<header class="top${home ? " notitle" : ""}">${srow}${home ? "" : `<div class="tbar">${backBtn}<h1>${esc(title)}</h1></div>`}</header>`;
}
// the menu button: the modules, then Settings and help (SpiceCRM's stock menu holds Settings, the role's modules and Sign out)
function menuModal() {
  const h = document.getElementById("modal");
  const item = (attrs, label, icon, on) => `<button type="button" class="mitem${on ? " on" : ""}" ${attrs}>${icon ? ICON(icon, 20) : ""}<span>${label}</span></button>`;
  h.innerHTML = `<div class="scrim drawer" data-helpx="1"><aside class="mdrawer" role="dialog" aria-modal="true" aria-label="Menu">
    <div class="mhead"><span class="chip">${OFFICER_INITIALS}</span><div><b>${esc(OFFICER)}</b><span>Gift officer</span></div></div>
    ${TABS.map(t => item(`data-mgo="${t[0]}"`, t[1], t[2], tabOn(t))).join("")}<hr>
    ${item('data-mgo="settings"', "Settings", '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>', S.screen === "settings")}
    ${item('data-mfn="help"', `How to talk to ${esc(botName())}`, '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>')}
    ${item('data-mfn="flow"', "How the process works", '<path d="M4 6h10M4 12h16M4 18h7"/>')}
    ${item('data-mfn="share"', "Share this proof of concept", '<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v8h14v-8"/>')}</aside></div>`;
  const close = () => { h.innerHTML = ""; };
  h.querySelectorAll("[data-mgo]").forEach(b => b.onclick = () => { close(); goNet(null, b.dataset.mgo); });
  const fns = { help: helpModal, flow: () => go("flow"), share: shareDemo };
  h.querySelectorAll("[data-mfn]").forEach(b => b.onclick = () => { close(); fns[b.dataset.mfn](); });
}
// the top row's search, as in SpiceCRM (Carverhill, Dec 11): type in the field, press Enter or the keyboard's Search key, and the screen below
// becomes the results list. Contacts and opportunities by name; every word typed must match.
document.addEventListener("submit", (e) => { if (!e.target.matches(".gsearch")) return; e.preventDefault();
  const q = e.target.querySelector("input").value.trim(); if (!q) return;
  document.activeElement.blur(); afterNet(e.target, () => { S.q = q; go("search"); }); });
function searchScreen() {
  const ws = (S.q || "").toLowerCase().split(/[\s,]+/).filter(Boolean), hit = (t) => ws.length && ws.every(x => t.includes(x));
  const cs = S.contacts.filter(c => hit(contactSearchText(c))), os = S.opps.filter(o => hit(oppSearchText(o)));
  const grp = (head, list, row) => list.length ? `<div class="qa-h">${head} (${list.length})</div>${list.map(row).join("")}` : "";
  const body = grp("Contacts", cs, c => `<button type="button" class="gsrow" data-contact="${c.id}"><b>${esc(c.last)}, ${esc(c.first)}</b><span>${esc(c.status)}${c.capacity ? " · capacity " + c.capacity : ""}</span></button>`)
    + grp("Opportunities", os, o => `<button type="button" class="gsrow" data-opp="${o.id}"><b>${esc(o.name)}</b><span>${esc(stageName(o))}</span></button>`);
  return `${topbar("Search results")}<main class="gsres"><p class="gsfor">Results for <b>${esc(S.q || "")}</b></p>${body || `<div class="empty">Nothing matches. Search finds contacts and opportunities by name.</div>`}</main>`;
}
const APP_BTN = (px) => `<img src="apple-touch-icon-v5.png" alt="" class="appbtn" style="width:${px}px;height:${px}px">`;
const SAVE_TITLE = `Add Citizens VCRM to your Home Screen`;
function saveTip(inSettings) {
  const standalone = isStandalone();
  if (standalone) return inSettings ? `<div style="font-size:14px;color:var(--muted)">Citizens VCRM is already on your home screen. You're using it from there now.</div>` : "";
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
  // iPhone: a section for Safari and a separate one for Chrome, the browser in use first; Android: Chrome only
  const order = android ? ["android"] : ios && /CriOS/.test(ua) ? ["chrome", "safari"] : ["safari", "chrome"]; // the browser in use first
  const title = { safari: "iPhone, in Safari", chrome: "iPhone, in Chrome", android: "Android, in Chrome" };
  const head = (t) => `<h3><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/></svg>${t}</h3>`;
  const sec = (k, i) => `<div class="wl-save">${head(title[k])}
    ${!ios && !android && i === 0 ? `<p class="wl-note">Open this link on your phone, then:</p>` : ""}${saveSteps(k)}
    ${inSettings || i === order.length - 1 ? `<small>Then open it from the Citizens VCRM icon. It works like an app, with <span class="wl-inmic" role="img" aria-label="microphone" style="width:18px;height:18px;vertical-align:-4px">${mic(11)}</span> ready.</small>` : ""}</div>`;
  // in Settings only the steps for the browser in use are open; the other browser's steps sit behind "Using a different browser?"
  if (inSettings) return sec(order[0], 0) + (order.length > 1 ? `<details class="othbr"><summary>Using a different browser?</summary>${order.slice(1).map((k, i) => sec(k, i + 1)).join("")}</details>` : "");
  return `<h3 class="wl-savetitle">${SAVE_TITLE}</h3>` + order.map(sec).join("");
}
// drawings of the browser bar each phone shows, with the button to tap ringed in red
const SAVE_ICO = {
  share: `<span class="ico"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v8h14v-8"/></svg></span>`,
  hdots: `<span class="ico"><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg></span>`,
  vdots: `<span class="ico"><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg></span>`
};
function saveBar(kind) {
  const ring = (x, y) => `<circle cx="${x}" cy="${y}" r="15" fill="none" stroke="#d62b2b" stroke-width="2.5"/>`;
  const shareG = (x, y) => `<g transform="translate(${x - 8},${y - 9})" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 1v10M4.5 4.5 8 1l3.5 3.5"/><path d="M2.5 8v8.5h11V8"/></g>`;
  const url = (x, w, y) => `<rect x="${x}" y="${y - 13}" width="${w}" height="26" rx="13" fill="var(--surface)" stroke="var(--line)"/><text x="${x + w / 2}" y="${y + 4}" text-anchor="middle" font-size="11" fill="currentColor" opacity=".7">westlayke.github.io</text>`;
  let inner, cap;
  if (kind === "safari") {
    inner = `<rect x="1" y="1" width="258" height="46" rx="23" fill="var(--bg, #f4f6f9)" stroke="var(--line)"/>
      <path d="M26 16l-8 8 8 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>${url(46, 156, 24)}
      <g fill="currentColor"><circle cx="223" cy="24" r="2.2"/><circle cx="230" cy="24" r="2.2"/><circle cx="237" cy="24" r="2.2"/></g>${ring(230, 24)}`;
    cap = "Bottom of Safari";
  } else if (kind === "safari-old") {
    inner = `<rect x="1" y="1" width="258" height="46" rx="10" fill="var(--bg, #f4f6f9)" stroke="var(--line)"/>
      <path d="M30 16l-8 8 8 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".5"/><path d="M68 16l8 8-8 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".5"/>
      ${shareG(130, 24)}${ring(130, 24)}<path d="M178 18h12v14h-12zM183 18v-2h12v14h-2" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".5"/><rect x="220" y="17" width="14" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".5"/>`;
    cap = "Bottom of Safari";
  } else if (kind === "chrome") {
    inner = `<rect x="1" y="1" width="258" height="46" rx="10" fill="var(--bg, #f4f6f9)" stroke="var(--line)"/>${url(12, 196, 24)}${shareG(232, 24)}${ring(232, 24)}`;
    cap = "Top of Chrome";
  } else {
    inner = `<rect x="1" y="1" width="258" height="46" rx="10" fill="var(--bg, #f4f6f9)" stroke="var(--line)"/>${url(12, 196, 24)}
      <g fill="currentColor"><circle cx="236" cy="17" r="2.2"/><circle cx="236" cy="24" r="2.2"/><circle cx="236" cy="31" r="2.2"/></g>${ring(236, 24)}`;
    cap = "Top of Chrome";
  }
  return `<figure class="wl-bar"><svg viewBox="0 0 260 48" width="100%" style="max-width:260px" role="img" aria-label="${cap}, with the button to tap circled">${inner}</svg><figcaption>${cap}</figcaption></figure>`;
}
function saveSteps(kind) {
  const v = +((navigator.userAgent.match(/Version\/(\d+)/) || [])[1] || 0);
  const oldSafari = kind === "safari" && v && v < 26; // Safari before iOS 26 has Share right in the bottom bar
  const steps = kind === "chrome" ? [`Tap ${SAVE_ICO.share} Share at the top right, next to the address.`, `Tap <b>Add to Home Screen</b>. If you don't see it, tap <b>More</b> first.`, `Tap <b>Add</b>.`]
    : kind === "android" ? [`Tap ${SAVE_ICO.vdots} at the top right of Chrome.`, `Tap <b>Add to home screen</b> (or <b>Install app</b>).`, `Tap <b>Add</b> or <b>Install</b>.`]
    : oldSafari ? [`Tap ${SAVE_ICO.share} Share at the bottom of Safari.`, `Scroll down and tap <b>Add to Home Screen</b>.`, `Tap <b>Add</b>.`]
    : [`Tap ${SAVE_ICO.hdots} at the bottom right of Safari.`, `Tap ${SAVE_ICO.share} <b>Share</b>.`, `Scroll down and tap <b>Add to Home Screen</b>. If you don't see it, tap <b>View More</b> first.`, `Tap <b>Add</b>.`];
  return `${saveBar(oldSafari ? "safari-old" : kind)}<ol>${steps.map(x => `<li>${x}</li>`).join("")}</ol>`;
}
// a phone that opens the demo without its #code (for example from the home-screen icon) asks for the code word once
function codeModal(opening) {
  const h = document.getElementById("modal");
  h.innerHTML = `<div class="scrim center"><div class="wmodal" role="dialog" aria-modal="true" aria-labelledby="cmTitle">
    <h2 id="cmTitle">Enter the code word</h2>
    <p>${S.settings.demoCode ? "That code word didn't work." : "This copy of the demo doesn't have its code word yet."} It's the word after <b>#code=</b> in the demo link you were sent.</p>
    <input id="codeIn" type="text" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Code word" style="font:inherit;font-size:16px;padding:11px 12px;border:1px solid var(--line);border-radius:10px">
    <button class="btn blue" id="codeGo">Save and start</button><button class="btn quiet" id="codeX">Cancel</button></div></div>`;
  const inp = document.getElementById("codeIn"); inp.focus();
  const go = () => { const v = inp.value.trim(); if (!v) return; S.settings.demoCode = v; save(); h.innerHTML = ""; startCall(opening); };
  document.getElementById("codeGo").onclick = go; inp.onkeydown = (e) => { if (e.key === "Enter") go(); };
  document.getElementById("codeX").onclick = () => { h.innerHTML = ""; };
}
const SHARE_URL = "https://westlayke.github.io/veleer-voice-demo/";
function copyShareLink() {
  const done = () => toast("Link copied");
  (navigator.clipboard ? navigator.clipboard.writeText(SHARE_URL).then(done) : Promise.reject()).catch(() => showQR(true));
}
function shareDemo() {
  if (navigator.share) {
    navigator.share({ title: "Citizens VCRM voice proof of concept", text: "Try the Citizens VCRM voice proof of concept: talk to the CRM like a colleague.", url: SHARE_URL })
      .catch((e) => { if (!e || e.name !== "AbortError") copyShareLink(); });
  } else copyShareLink();
}
function showQR(copyFailed) {
  const h = document.getElementById("modal");
  const draw = () => {
    const q = qrcode(0, "M"); q.addData(SHARE_URL); q.make();
    h.innerHTML = `<div class="scrim center"><div class="wmodal" role="dialog" aria-modal="true" aria-labelledby="qrTitle" style="align-items:center;text-align:center">
      <h2 id="qrTitle">Scan to open the proof of concept</h2>
      <p style="color:var(--muted)">Point a phone camera at the code.</p>
      <div style="background:#fff;padding:10px;border-radius:12px;line-height:0">${q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }).replace("<svg ", '<svg style="width:240px;height:240px" ')}</div>
      <input readonly value="${SHARE_URL}" onclick="this.select()" aria-label="Link" style="width:100%;font:inherit;font-size:14px;padding:9px 10px;border:1px solid var(--line);border-radius:10px;text-align:center">
      ${copyFailed ? `<p style="font-size:13px;color:var(--muted)">Copying isn't available here. Tap the link above to select it, then copy it.</p>` : ""}
      <button class="btn blue" id="qrClose" style="width:100%">Done</button></div></div>`;
    document.getElementById("qrClose").onclick = () => { h.innerHTML = ""; welcomeModal(); };
  };
  if (window.qrcode) return draw();
  const sc = document.createElement("script"); sc.src = "qrcode.js"; sc.onload = draw;
  sc.onerror = () => toast("Couldn't load the QR code. Check the connection."); document.head.appendChild(sc);
}
// How to talk to the assistant (menu): a short how-to with a clear way out (× at the top, Close at the bottom, tap outside, or Esc)
function helpModal() {
  const h = document.getElementById("modal");
  h.innerHTML = `<div class="scrim center" data-helpx="1"><div class="wmodal hmodal" role="dialog" aria-modal="true" aria-labelledby="hmTitle">
    ${HELP_X}
    <h2 id="hmTitle">How to talk to ${esc(botName())}</h2>
    <ol class="hm-steps"><li>Tap <span class="wl-inmic" role="img" aria-label="microphone">${mic(13)}</span> ${wide() ? "in the bar at the top" : "at the bottom of the screen"}.</li>
      <li>Say what you want, like <b>“Log a meeting with Ruth”</b> or <b>“What are my open tasks?”</b> You can interrupt at any time.</li>
      <li>${esc(botName())} fills in the form on screen. Check it, then tap <b>Save</b>.</li>
      <li>Tap the mic again to hang up. After ${(IDLE_MS - IDLE_ASK_BEFORE_MS) / 1000} seconds of quiet ${esc(botName())} asks whether to hang up; say no to carry on. With no answer the call ends at ${IDLE_MS / 1000} seconds (${IDLE_FORM_MS / 1000} with a form open).</li></ol>
    <button type="button" class="btn blue" data-helpx="1">Close</button></div></div>`;
}
document.addEventListener("click", (e) => { const x = e.target.closest("[data-helpx]"); if (!x) return; if (x.classList.contains("scrim") && e.target !== x) return; document.getElementById("modal").innerHTML = ""; });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && document.querySelector(".hmodal, .cmpop")) document.getElementById("modal").innerHTML = ""; });
let WELCOME_FULL = false; // set when the officer chooses to type their name on the first screen
function welcomeModal() {
  const h = document.getElementById("modal");
  if (S.seenWelcome && S.settings.seenPrivacy && S.settings.userName) { h.innerHTML = ""; return; } // phones that saw the welcome before activity logging see it once more, for the notice
  // first visit: one big mic, so the first tap starts the assistant, which asks for the first name (phones need a tap before sound or the mic)
  if (!S.settings.userName && !WELCOME_FULL && !voiceOff()) { /* the keyboard trial starts on the typed name */
    h.innerHTML = `<div class="scrim center"><div class="wmodal wl-start" role="dialog" aria-modal="true" aria-labelledby="wmTitle">
      <img src="logo-v6.png" alt="Citizens Alliance" class="wl-logo">
      <h2 id="wmTitle">Meet your new voice assistant!</h2>
      <p>You're a gift officer at Citizens Alliance. Tap the mic and ${esc(botName())} will introduce itself and ask your first name.</p>
      <button type="button" class="wl-mic big vc" data-act4="voice" aria-label="Tap to start talking">${mic(40)}</button>
      <div class="wl-tap">Tap to start</div>
      <p class="wl-priv">Conversations and taps are saved to improve the proof of concept. Details in Settings.</p>
      <button type="button" class="btn quiet" data-act5="typename">I'd rather type my name</button></div></div>`;
    return;
  }
  h.innerHTML = `<div class="scrim center"><div class="wmodal wl-type" role="dialog" aria-modal="true" aria-labelledby="wmTitle">
    <img src="logo-v6.png" alt="Citizens Alliance" class="wl-logo">
    <h2 id="wmTitle">What's your first name?</h2>
    <p class="wl-sub">${esc(botName())} will use it. You're a gift officer at Citizens Alliance, working with example contacts.</p>
    <input id="wlName" class="wl-input" aria-label="Your first name" name="vcrm-first-name-x" autocomplete="off" autocorrect="off" spellcheck="false" data-lpignore="true" data-1p-ignore placeholder="For example, Sam" value="${esc(S.settings.userName || "")}">
    <div class="wl-err" id="wlErr" hidden>Please enter your first name.</div>
    <button class="btn blue" data-act4="welcome-ok">Start</button>
    <p class="wl-priv">This proof of concept saves when you open the app, what you say to the assistant and its replies, what you tap, and what is in each form when you tap Save, how well your connection to the voice service holds up during a conversation, with your first name, a random ID for this phone and your rough location (city), to improve the proof of concept. Your exact location is added to the notes about the voice line only if you turn that on in Settings. No audio is kept. Kept for 90 days.</p>
    <div class="wl-links"><button type="button" class="linkbtn vc" data-act4="voice">${mic(14)} Say it instead</button><button type="button" class="linkbtn" data-act2="share">Share this proof of concept</button></div></div></div>`;
  setTimeout(() => { const el = document.getElementById("wlName"); if (el && el.value !== (S.settings.userName || "")) el.value = S.settings.userName || ""; }, 300); // browsers may autofill an old name
}
/* "Hey Ara" start-up address (Carverhill, Oct 25): the app's address ending in #call, for an iPhone Shortcut run by a Vocal Shortcut ("Hey Ara").
   The phone only turns the mic and sound on after a tap, so the address opens straight onto one big mic: one tap and the conversation starts. */
const CALL_URL = () => location.origin + location.pathname + "#call";
function callLink() {
  if (!/[#&]call\b/.test(location.hash || "")) return false;
  history.replaceState(null, "", location.pathname + location.search); // a reload or Back doesn't ask again
  if (G.live || !S.settings.userName || voiceOff()) return false; // already talking, or the first visit (its welcome has the big mic already)
  act("open", "Opened with the Hey Ara start-up address (#call)");
  document.getElementById("modal").innerHTML = `<div class="scrim center"><div class="wmodal wl-start" role="dialog" aria-modal="true" aria-labelledby="wmTitle">
      <img src="logo-v6.png" alt="Citizens Alliance" class="wl-logo">
      <h2 id="wmTitle">Talk to ${esc(botName())}</h2>
      <p>Tap the mic and ${esc(botName())} is listening.</p>
      <button type="button" class="wl-mic big vc" data-act4="voice" aria-label="Tap to start talking">${mic(40)}</button>
      <div class="wl-tap">Tap to start</div>
      <button type="button" class="btn quiet" data-act5="notnow">Not now</button></div></div>`;
  return true;
}
document.addEventListener("click", (e) => { if (e.target.closest("[data-act5=notnow]")) { document.getElementById("modal").innerHTML = ""; act("step", "Not now on the Hey Ara start"); } });
document.addEventListener("click", (e) => { const a = e.target.closest("[data-act4]"); if (a && a.dataset.act4 === "voice") { const el = document.getElementById("wlName"), v = el ? el.value.trim().replace(/\s+/g, " ").slice(0, 60) : "";
    if (v) S.settings.userName = v; S.seenWelcome = true; S.settings.seenPrivacy = true; S.settings.seenFormLog = true; S.screen = "home"; save(); document.getElementById("modal").innerHTML = ""; render(); window.scrollTo(0, 0); ask(null); return; }
  if (a) { const el = document.getElementById("wlName"); const v = el ? el.value.trim().replace(/\s+/g, " ").slice(0, 60) : (S.settings.userName || "");
    if (!v) { const er = document.getElementById("wlErr"); if (er) er.hidden = false; if (el) el.focus(); return; }
    const isNew = v !== (S.settings.userName || "");
    S.settings.userName = v; S.seenWelcome = true; S.settings.seenPrivacy = true; S.settings.seenFormLog = true; S.screen = "home"; save(); welcomeModal(); render(); window.scrollTo(0, 0);
    if (typeof prepNamedLines === "function") setTimeout(() => prepNamedLines("name entered"), 2500); /* the reconnect lines with this name, while there is signal */
    if (isNew && !G.live) startCall(greetLine(v)); } }); // a newly entered name starts the conversation with the standard greeting
document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.id === "wlName") { e.preventDefault(); const b = document.querySelector("[data-act4=welcome-ok]"); if (b) b.click(); } }); // the keyboard Go key starts too
document.addEventListener("click", (e) => { if (e.target.closest("[data-act5=typename]")) { WELCOME_FULL = true; welcomeModal(); setTimeout(() => { const el = document.getElementById("wlName"); if (el) el.focus(); }, 50); } });
const botName = () => (S.settings.botName || "").trim() || ((S.settings.voice || "ara")[0].toUpperCase() + (S.settings.voice || "ara").slice(1)); // the assistant's name: set in Settings, else its voice's name
const CMD_LIST = "Ask me for any task in your own words. While a form is open you can also say: cancel, to close it without saving; start over, to clear it; undo, to take back my last change; go back, for the previous screen; or say that again, to hear me repeat.";
const CAN_DO = "I can do things related to managing your contacts and opportunities, like reviewing your open tasks, creating a contact, hearing a contact's giving history, reviewing your open opportunities, or review our fundraising process, and much more. What would you like to do today?";
const greetLine = (name) => `The officer just entered their first name and tapped Start. Say exactly this and nothing more, then wait for their answer: "${helloLine(name)}" If they ask what you can do, say exactly: "${CAN_DO}" If they ask for the process, walk them through it as you would for "Walk me through the process".`;

const myOpen = () => S.opps.filter(o => o.stage !== "Closed");
const AWAIT_WARN_DAYS = 14; // tenant setting in the guide; demo default
const daysAwaiting = (a) => Math.max(0, Math.round((new Date(todayISO()) - new Date(a.askedOn || todayISO())) / 864e5)); // days since the ask was made
// the amount line on an opportunity's list row and board card
const oppAmountText = (o, a) => o.pledge ? (o.pledge.implied ? "Committed " + money(o.pledge.amount) + " · implied" : o.pledge.outright ? "Committed " + money(o.pledge.amount) + " · gift to follow" : "Pledged " + money(o.pledge.amount)) : a ? (a.status === "Planned" ? "Planned ask " : a.status === "Not made" ? "Ask not made " : "Asked ") + money(a.amount) : "Potential " + money(o.potential);
const isStandalone = () => (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone; // opened from the home screen icon
// an opportunity's alert: the pill (tone, text), whether it needs the officer (act), the to-do line on Home and the spoken line, from one table by kind
const ALERT_LINES = {
  ready: { todo: (x) => `${x.first} meets every Qualification step. Move to Cultivation?`, say: (x) => `${x.who} meets every Qualification step: move them to Cultivation.` },
  pledge: { todo: (x) => `${x.first} agreed to give. Record the pledge.`, say: (x) => `${x.who} agreed to give${x.amt ? " " + x.amt.trim() : ""}: record the pledge.` },
  awaiting: { todo: (x) => `No reply to your ${x.amt}ask for ${x.days} days. Follow up with ${x.first}?`, say: (x) => `No reply from ${x.who} to your ${x.amt}ask for ${x.days} days: follow up.` },
  passed: { todo: (x) => `The planned date for your ${x.amt}ask has passed. Make the ask or set a new date.`, say: (x) => `${x.who}'s ${x.amt}planned ask was due ${x.date}: make the ask or set a new date.` },
  review: { todo: (x) => `${x.by} assigned ${x.first}'s opportunity to you. Accept or decline?`, say: (x) => `${x.by} assigned ${x.who}'s opportunity to you: accept or decline it.` },
  planned: { todo: (x) => `Your ${x.amt}ask to ${x.first} is coming up. Get ready.`, say: (x) => `Your ${x.amt}ask to ${x.who} is planned for ${x.date}.` }
};
function oppAlert(o) {
  const a = latestAsk(o), c = contactById(o.contactId);
  if (o.stage === "Closed") return o.closed === "Lost" ? { tone: "warn", text: "Closed Lost" } : { tone: "ok", text: "Closed Won" };
  if (awaitingReview(o)) return { tone: "warn", text: "Awaiting review", act: true, kind: "review" };
  if (readyForCultivation(o)) return { tone: "ok", text: "Ready for Cultivation", act: true, kind: "ready" };
  if (o.stage === "Ask Made" && agreed(a)) return { tone: "warn", text: "Pledge to record", act: true, kind: "pledge" };
  if (o.stage === "Commitment" && o.pledge && o.pledge.outright) return { tone: "ok", text: "Gift to follow" };
  if (o.stage === "Ask Made" && a && a.status === "Made") { const days = daysAwaiting(a); return { tone: days >= AWAIT_WARN_DAYS ? "warn" : "info", text: `Awaiting response · ${days} day${days === 1 ? "" : "s"}`, act: days >= AWAIT_WARN_DAYS, kind: "awaiting", days }; }
  if (o.stage === "Ask Planning" && a) { const days = Math.round((new Date(a.plannedDate) - new Date(todayISO())) / 864e5); return { tone: days < 0 ? "bad" : days <= 7 ? "warn" : "info", text: days < 0 ? `Ask date passed ${fmtDate(a.plannedDate)}` : `Ask planned for ${fmtDate(a.plannedDate)}`, act: days <= 7, kind: days < 0 ? "passed" : "planned" }; }
  return null;
}
// the alert's to-do line (Home) or spoken line (the next-step offer, Needs attention read out), from the table
function alertLine(o, al, which) {
  if (!al) return ""; const a = latestAsk(o), c = contactById(o.contactId), row = ALERT_LINES[al.kind]; if (!row) return which === "say" ? `${o.name}: ${al.text.replace(/\.$/, "")}.` : "";
  return row[which]({ first: c ? c.first : "them", who: c ? nameOf(c) : o.name, amt: a ? money(a.amount) + " " : "", days: al.days, date: a ? fmtDate(a.plannedDate) : "", by: o.assignedBy });
}
const alertTodo = (o, al) => alertLine(o, al, "todo"), alertSay = (o, al) => alertLine(o, al, "say");
// what moves an opportunity to its next stage: a checklist on the record, one "Next:" line in the list, and the assistant's summary
function nextStep(o) {
  if (!o || o.stage === "Closed") return null;
  const c = contactById(o.contactId), a = latestAsk(o), first = c ? c.first : "them", today = todayISO();
  const days = (iso) => Math.round((new Date(iso) - new Date(today)) / 864e5);
  if (awaitingReview(o)) return { to: "Cultivation", items: [{ st: "next", need: "Accept or decline the assignment", sub: `${o.assignedBy} assigned it to you. Nothing else happens on it until you accept.` }], line: "accept or decline it" };
  if (o.stage === "Qualification") {
    const rated = !!(c && c.capacity), talked = !!(c && subCount(c)), d = o.defer && deferActive(o);
    const items = [
      { st: rated ? "yes" : "no", need: "A capacity rating", sub: rated ? `Rated ${c.capacity} · ${CAPACITY[c.capacity]}` : `To do: rate ${first} on their record, or when you log a meeting.` },
      { st: talked ? "yes" : "no", need: "A substantive interaction", sub: talked ? `${subCount(c)} logged` : "To do: log an interaction with them that advanced the relationship." },
      { st: rated && talked ? (d ? "no" : "next") : "wait", need: "You confirm the move", sub: !(rated && talked) ? "Once the two above are done." : d ? `Deferred${o.defer.until ? " until " + fmtDate(o.defer.until) : ""}: ${o.defer.reason}` : "Tap Move to Cultivation, or defer with a reason." } ];
    const line = !rated ? `rate ${first}` : !talked ? "log a substantive interaction" : d ? `deferred${o.defer.until ? " until " + fmtDate(o.defer.until) : ""}` : "confirm the move to Cultivation";
    return { to: "Cultivation", items, line, warn: false };
  }
  if (o.stage === "Cultivation") return { to: "Ask Planning", items: [{ st: "next", need: "Add a planned ask", sub: "Tap + Add planned ask: entity, campaign, planned date and amount." }], line: "add a planned ask" };
  if (o.stage === "Ask Planning" && a) { const n = days(a.plannedDate), late = n < 0;
    return { to: "Ask Made", warn: late, items: [{ st: late ? "no" : "next", need: `Make the ${money(a.amount)} ask, then record it`, sub: late ? `The planned date, ${fmtDate(a.plannedDate)}, has passed. Make the ask or set a new date.` : `Planned for ${fmtDate(a.plannedDate)}${n === 0 ? " (today)" : n === 1 ? " (tomorrow)" : ` (in ${n} days)`}.` }], line: `record the ask planned for ${fmtDate(a.plannedDate)}${late ? " (that date has passed)" : ""}` }; } /* "the ask planned for Jan 3", not "the ask, Jan 3" (Kip's round 2) */
  if (o.stage === "Ask Made" && a) {
    if (agreed(a)) return { to: "Commitment", items: [{ st: "next", need: "Record the pledge", sub: `${first} said yes to ${money(a.amount)}. Record the pledge once it's confirmed by email, phone or in person, or Record gift if the money arrives first.` }], line: "record the pledge" };
    const n = Math.max(0, -days(a.askedOn || today)), late = n >= AWAIT_WARN_DAYS;
    return { to: "Commitment", warn: late, items: [{ st: "yes", need: `Ask made: ${money(a.amount)}`, sub: a.askedOn ? `On ${fmtDate(a.askedOn)}` : "" }, { st: late ? "no" : "next", need: `Record ${first}'s answer`, sub: `Waiting ${n} day${n === 1 ? "" : "s"}${late ? ". Time to follow up." : "."} Then record ${a.askType === "Outright" ? "the answer: a yes moves it to Commitment," : "the pledge, or Record gift if the money arrives first,"} or a counter or decline.` }], line: `record ${first}'s answer` };
  }
  if (o.stage === "Commitment" && o.pledge && o.pledge.outright) { const due = o.pledge.firstDue, late = due && due < today;
    return { to: "Closed Won", warn: late, items: [{ st: "yes", need: `Outright gift agreed: ${money(o.pledge.amount)}`, sub: `At the ask on ${fmtDate(o.pledge.confirmedDate)}` }, { st: late ? "no" : "next", need: "Record the gift", sub: `Follow up by ${fmtDate(due)}${late ? ", now overdue" : ""}. Record gift when it arrives; it closes the opportunity as Closed Won.` }], line: `record the gift (${money(o.pledge.amount)} agreed)` }; }
  if (o.stage === "Commitment" && o.pledge) { const due = o.pledge.firstDue, late = due && due < today;
    return { to: "Closed Won", warn: late, items: [{ st: "yes", need: `Pledge recorded: ${money(o.pledge.amount)}`, sub: `Confirmed by ${o.pledge.confirmedBy || "the investor"}` }, { st: late ? "no" : "next", need: "Record the first gift on the pledge", sub: `${money(o.pledge.firstAmount)} due ${fmtDate(due)}${late ? ", now overdue" : ""}. Record gift closes the opportunity as Closed Won.` }], line: `record the first gift on the pledge (due ${fmtDate(due)})` }; }
  return null;
}
// a task's alert: the same pill on Home (Needs attention), the Tasks screen and the record screens
const taskAlert = (t) => !t.done && t.due && t.due < todayISO() ? { tone: "bad", text: "Overdue" } : null; /* red: overdue (doc 2, Part 1) */
const alertPill = (al) => al ? `<span class="alert ${al.tone}">${esc(al.text)}</span>` : "";
// Needs attention: every item with its kind and urgency, so it can be filtered (chips) and grouped (All)
function attentionItems() {
  const items = [], late = (al) => /overdue|passed/i.test(al.text);
  const rank = (al) => !al ? 3 : late(al) ? 0 : al.tone === "warn" ? 1 : al.tone === "ok" ? 2 : 3;
  myOpen().forEach(o => {
    const al = oppAlert(o);
    if (al && al.act) items.push({ kind: "opp", overdue: late(al), rank: rank(al), name: o.name, say: alertSay(o, al),
      html: `<div class="row tap" data-opp="${o.id}"><div class="t">${alertPill(al)}<div class="na-do">${esc(alertTodo(o, al))}</div><div class="s">${esc(o.name)}</div></div><span class="chev">${CHEV}</span></div>` });
  });
  (S.meetings || []).filter(needsNotes).forEach(m => { const c = contactById(m.contactId); if (c) items.push({ kind: "task", overdue: false, rank: 1, name: m.title, say: `How did ${m.title.charAt(0).toLowerCase() + m.title.slice(1)} go?`,
    html: `<div class="row tap" ${notesBtn(m, "Add notes for " + m.title)}><div class="t"><span class="alert warn">Needs notes</span><div class="na-do">How did ${esc(m.title.charAt(0).toLowerCase() + m.title.slice(1))} go?</div><div class="s">${fmtDate(m.date)} · ${esc(nameOf(c))}</div></div><span class="chev">${CHEV}</span></div>` }); });
  S.contacts.filter(oppReady).forEach(c => items.push({ kind: "contact", overdue: false, rank: 2, name: `${c.last}, ${c.first}`, say: `${nameOf(c)} is ready for an opportunity.`,
    html: `<div class="row tap" data-contact="${c.id}"><div class="t"><span class="alert ok">Ready for opportunity</span><div class="na-do">${esc(c.first)} meets every requirement. Create an opportunity?</div><div class="s">${esc(nameOf(c))} · capacity ${c.capacity}</div></div><span class="chev">${CHEV}</span></div>` }));
  S.tasks.filter(t => !t.done && t.due && t.due <= addDays(todayISO(), 7)).forEach(t => { const al = taskAlert(t);
    items.push({ kind: "task", overdue: !!al, rank: al ? 0 : 3, due: t.due, name: t.text, say: `Task "${t.text}" for ${nameOf(contactById(t.contactId))}, due ${fmtDate(t.due)}${al ? " (overdue)" : ""}.`,
      html: `<div class="row tap" ${askCheckTask(t) ? `data-form="response" data-cid="${t.contactId}" data-item="${t.oppId}"` : `data-go="tasks"`}><div class="t">${alertPill(al)}<div class="${al ? "na-do" : ""}">${esc(t.text)}</div><div class="s">Due ${fmtDate(t.due)} · ${esc(nameOf(contactById(t.contactId)))}</div></div><span class="chev">${CHEV}</span></div>` }); });
  const hf = hfUnchecked();
  if (hf.length) items.push({ kind: "hf", overdue: false, rank: 1, name: "hands-free", say: `${hf.length} hands-free save${hf.length > 1 ? "s" : ""} to check.`,
    html: `<div class="row tap" data-act2="hfcheck"><div class="t"><span class="alert warn">Hands-free</span><div class="na-do">Check ${hf.length} hands-free save${hf.length > 1 ? "s" : ""}</div><div class="s">Saved by voice after you said yes. Make sure they're right.</div></div><span class="chev">${CHEV}</span></div>` });
  // most urgent first: overdue, then waiting too long (amber), then ready to move (green); tasks by due date
  return items.sort((a, b) => a.rank - b.rank || (a.due || "").localeCompare(b.due || "") || a.name.localeCompare(b.name));
}
const NA_FILTERS = { all: ["All", () => true], overdue: ["Overdue", x => x.overdue], opps: ["Opportunities", x => x.kind === "opp"], tasks: ["Tasks", x => x.kind === "task"], contacts: ["Contacts", x => x.kind === "contact"] };
const NA_GROUPS = [["hf", "Hands-free saves", x => x.kind === "hf"], ["overdue", "Overdue", x => x.overdue], ["opps", "Move an opportunity forward", x => !x.overdue && x.kind === "opp"], ["tasks", "Tasks this week", x => !x.overdue && x.kind === "task"], ["contacts", "Ready for an opportunity", x => x.kind === "contact"]];
const NA_SHOW = 5;
function needsAttention() {
  const items = attentionItems(), fk = NA_FILTERS[S.naFilter] ? S.naFilter : "all";
  if (!items.length) return `<div class="empty">Nothing needs your attention right now.</div>`;
  const chips = `<div class="cfilt na-chips" role="tablist" aria-label="Show">${Object.entries(NA_FILTERS).map(([k, f]) => `<button type="button" role="tab" aria-selected="${k === fk}" class="${k === fk ? "on" : ""}" data-act2="nafilt" data-v="${k}">${f[0]} <b>${items.filter(f[1]).length}</b></button>`).join("")}</div>`;
  if (fk !== "all") { const rows = items.filter(NA_FILTERS[fk][1]); return chips + (rows.length ? rows.map(x => x.html).join("") : `<div class="empty">Nothing here right now.</div>`); }
  // All: short groups, up to five each, with Show all
  G.naOpen = G.naOpen || {};
  return chips + NA_GROUPS.map(([k, head, f]) => { const xs = items.filter(f); if (!xs.length) return "";
    const shown = G.naOpen[k] ? xs : xs.slice(0, NA_SHOW);
    return `<div class="na-h">${head} <b>${xs.length}</b></div>${shown.map(x => x.html).join("")}${xs.length > shown.length ? `<button type="button" class="linkbtn na-more" data-act2="namore" data-v="${k}">Show all ${xs.length}</button>` : ""}`; }).join("");
}
// "Sun, Oct 25 · in 5 days"
function dayLabel(iso) { const d = new Date(iso + "T12:00:00"), n = Math.round((new Date(iso) - new Date(todayISO())) / 864e5);
  return `${d.toLocaleDateString("en-US", { weekday: "short" })}, ${fmtDate(iso)} · ${n <= 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`}`; }
// Upcoming meetings (guide, Fig 4): this week's meetings from Google Calendar, with how many invitees have accepted and the opportunity's stage, and Prepare (the meeting briefing)
const weekMeetings = () => { const today = todayISO(), end = addDays(today, 7); return (S.meetings || []).filter(x => x.date >= today && x.date <= end).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)); };
function upcomingPanel() {
  const m = weekMeetings();
  const row = (x) => { const c = contactById(x.contactId), o = c && openOpp(c.id), acc = x.invited ? `<span class="${x.accepted >= x.invited ? "st-ok" : "st-warn"}">${x.accepted} of ${x.invited} accepted</span>` : "Invitation sent";
    return `<div class="row tap mtg" data-contact="${x.contactId}"><div class="t">${esc(x.title)}<div class="s">${dayLabel(x.date)} · ${fmtTime(x.time)} · ${esc(x.type || "")}</div><div class="s">${acc}${o ? " · " + esc(o.stage) : ""}</div></div>${c ? `<button type="button" class="mtg-prep vc" data-act2="mtgprep" data-who="${esc(nameOf(c))}">${mic(11)} Prepare</button>` : `<span class="chev">${CHEV}</span>`}</div>`; };
  return `<section class="panel"><div class="ph"><h2>Upcoming meetings</h2><span class="meta">this week · from Google Calendar</span></div>${m.length ? m.map(row).join("") : `<div class="empty">No meetings this week. Say “Schedule a meeting with Ruth”.</div>`}</section>`;
}
// My pipeline (guide, Fig 4): the officer's open opportunities by stage, with the potential total
const PIPE_STAGES = STAGES.filter(st => st !== "Closed");
function pipelinePanel() {
  const open = myOpen(), n = PIPE_STAGES.map(st => open.filter(o => o.stage === st).length), top = Math.max(1, ...n), pot = open.reduce((t, o) => t + (o.potential || 0), 0), unest = open.filter(o => !o.potential).length; /* Kip, Dec 16: a total without them looked wrong */
  return `<section class="panel"><div class="ph"><h2>My pipeline</h2><span class="meta">${open.length} open · ${money(pot)} potential${unest ? ` · ${unest} not estimated` : ""}</span></div>
    <div class="pipe">${PIPE_STAGES.map((st, k) => `<div class="prow tap" data-act2="ofilt" data-v="open"><span>${st}</span>${goalBar(n[k], top)}<b>${n[k]}</b></div>`).join("")}</div>
    <button type="button" class="linkbtn pmore" data-act2="ofilt" data-v="open">Open the pipeline list</button></section>`;
}
const goalBar = (v, g) => `<div class="gbar"><span style="width:${Math.min(100, Math.round(v / g * 100))}%"></span></div>`;
// My goals (guide, Fig 4): the quarter and the year to date, counted on what has been committed (pledges and commitments made in the period, and gifts that
// came without one), and the pace: on track when the total is at least the goal's share of the time gone. Example goals until the customer gives real ones.
const GOALS = { quarter: 150000, year: 600000 };
function goalsPanel() {
  const today = todayISO(), y = today.slice(0, 4), q = quarterOf(today), got = { q: 0, y: 0 };
  const add = (d, amt) => { if (!d || d > today || !d.startsWith(y)) return; got.y += amt; if (quarterOf(d) === q) got.q += amt; };
  S.opps.forEach(o => o.pledge && add(o.pledge.confirmedDate, o.pledge.amount));
  S.contacts.forEach(c => (c.gifts || []).forEach(g => !g.pledge && add(g.date, g.amount)));
  const t = new Date(today + "T12:00:00"), qn = Number(q.slice(-1)), qEnd = new Date(t.getFullYear(), qn * 3 + 3, 1), yStart = new Date(t.getFullYear(), 0, 1);
  const share = (t - yStart) / (new Date(t.getFullYear() + 1, 0, 1) - yStart), weeks = Math.max(0, Math.round((qEnd - t) / 6048e5)), onTrack = got.y >= GOALS.year * share;
  const line = (k, v, g) => `<div class="gl"><div class="gk"><span>${k}</span><span>${money(v)} of ${money(g)}</span></div>${goalBar(v, g)}</div>`;
  return `<section class="panel"><div class="ph"><h2>My goals · Q${qn + 1} ${y}</h2><span class="meta">committed basis · example goals</span></div>
    <div class="goals">${line("Quarter", got.q, GOALS.quarter)}${line("Year to date", got.y, GOALS.year)}
    <div class="gk"><span>Pace</span><span class="${onTrack ? "st-ok" : "st-warn"}">${onTrack ? "on track" : "behind"} · ${weeks} week${weeks === 1 ? "" : "s"} left in the quarter</span></div></div></section>`;
}
// Home (last on the page): a slim card pointing to the add-to-home-screen steps in Settings; gone once the app is opened from the home screen, or when closed with ×
function addBtnCard() {
  const standalone = isStandalone();
  if (standalone || S.settings.hideAddBtn) return "";
  return `<div class="addbtn-card" role="button" tabindex="0" data-act2="addbtn">${APP_BTN(40)}<div class="t"><b>Add Citizens VCRM to your Home Screen</b><span>Open Citizens VCRM like an app. Show me how</span></div><span class="chev">${CHEV}</span><button type="button" class="x" data-act2="addbtnx" aria-label="Hide this">×</button></div>`;
}
// Home (Carverhill, Dec 11: the earlier design back): stacked full-width panels, Needs attention, then Upcoming meetings, then My pipeline and My goals
// side by side on a computer (one column on a phone)
function homeScreen() {
  const ov = `<section class="panel"><div class="ovrow"><div class="t"><b>From first contact to Closed Won</b><button type="button" class="linkbtn" data-act2="flowhome">See the stages</button></div>
    <button class="btn blue vc" data-say="Walk me through the process" data-nohint="1">${mic(15)} Hear the overview</button></div></section>`;
  const team = S.naScope === "team", btn = (k, l, on) => `<button type="button" class="${on ? "on" : ""}" aria-pressed="${on}" data-act2="nascope" data-v="${k}">${l}</button>`;
  const na = `<section class="panel"><div class="ph"><h2>Needs attention</h2><div class="nascope" role="group" aria-label="Whose items">${btn("mine", "Mine", !team)}${btn("team", "Team", team)}</div></div>${team ? `<div class="na-team">The Chief Gift Officer's view: every gift officer's items. ${esc(OFFICER)} is the only officer in this proof of concept, so the list is the same.</div>` : ""}${needsAttention()}</section>`;
  return topbar("Home", true) + `<main class="home${wide() ? " home-wide" : ""}">${xmasMode() ? NATIVITY : ""}
  ${na}
  ${upcomingPanel()}
  <div class="hpair">${pipelinePanel()}${goalsPanel()}</div>
  ${canTalk() ? "" : `<section class="note" style="border-radius:12px">Voice needs an xAI API key on this phone. <button class="btn quiet" data-go="settings" style="margin-top:8px;width:100%">Open Settings</button></section>`}
  ${ov}
  ${addBtnCard()}
  </main>`;
}
// the Contacts list's saved views: the guide's five, opening on All (Carverhill, Dec 11: All, not the old My prospects); allies only in My allies
const CVIEWS = { all: ["All", () => true, "My contacts"], prospects: ["My prospects", c => c.status === "Prospect" && !c.ally], investors: ["My investors", c => c.status === "Investor" && !c.ally],
  lapsed: ["My lapsed investors", c => c.status === "Lapsed" && !c.ally], allies: ["My allies", c => !!c.ally, "My allies (Do Not Solicit)"] };
// the computer list's Filters menu (one at a time) and its More menu's sort orders (guide Fig 7)
const CFILTERS = { ...Object.fromEntries(Object.keys(CAPACITY).map(k => ["cap" + k, ["Capacity " + k, c => c.capacity === k]])), unrated: ["Not rated", c => !c.capacity],
  opp: ["Has an open opportunity", c => !!openOpp(c.id)], noopp: ["No open opportunity", c => !openOpp(c.id)] };
const nextTask = (c) => S.tasks.filter(k => k.contactId === c.id && !k.done).sort((x, y) => (x.due || "9999").localeCompare(y.due || "9999"))[0];
const CSORTS = { name: ["name", null], last: ["last interaction, newest first", (a, b) => String((lastInteraction(b) || {}).date || "").localeCompare(String((lastInteraction(a) || {}).date || ""))],
  next: ["next step, soonest first", (a, b) => ((nextTask(a) || {}).due || "9999").localeCompare((nextTask(b) || {}).due || "9999")] };
const overdueTask = (c) => S.tasks.find(t => t.contactId === c.id && taskAlert(t));
const contactSearchText = (c) => [nameOf(c), c.email, c.mobile].filter(Boolean).join(" ").toLowerCase();
// the name cell both layouts share: name, then New and the guided-path pill
const contactName = (c) => `<span class="lnk">${esc(c.last)}, ${esc(c.first)}</span>${c.added === todayISO() ? ' <span class="alert info">New</span>' : ""}${oppPill(c)}`;
const lastInteraction = (c) => S.interactions.filter(i => i.contactId === c.id).sort((x, y) => String(y.date).localeCompare(String(x.date)))[0];
// the Next column (guide Fig 7): the next open task's date, plus a red Overdue pill once it has passed; an open opportunity with no next step is a red None, a contact with none is neutral
function nextCell(c) {
  const t = nextTask(c);
  if (t) return t.due ? `${fmtDate(t.due)}${taskAlert(t) ? " " + alertPill(taskAlert(t)) : ""}` : esc(t.text);
  return openOpp(c.id) ? alertPill({ tone: "bad", text: "None" }) : "—";
}
// the Open opportunity column: entity short name and stage, with Awaiting review while an assigned opportunity waits for the officer (guide Fig 7)
const oppCell = (o) => o ? `${o.fund ? esc(o.fund) + " · " : ""}${esc(o.stage)}${awaitingReview(o) ? " " + alertPill({ tone: "warn", text: "Awaiting review" }) : ""}` : "None";
const contactDetails = (c) => [c.email, c.mobile, c.city].filter(Boolean).join(" · ");
function contactsScreen() {
  const all = S.contacts.slice().sort((a, b) => `${a.last} ${a.first}`.localeCompare(`${b.last} ${b.first}`));
  const fk = CVIEWS[S.cFilter] ? S.cFilter : "all", V = CVIEWS[fk], rows = all.filter(V[1]), title = V[2] || V[0];
  if (wide()) { // a computer: the list as a table (guide Fig 7)
    const xf = CFILTERS[S.cXf], sk = CSORTS[S.cSort] ? S.cSort : "name", shown = rows.filter(xf ? xf[1] : () => true);
    if (CSORTS[sk][1]) shown.sort(CSORTS[sk][1]);
    const n = Object.fromEntries(Object.entries(CVIEWS).map(([k, f]) => [k, k === fk ? rows.length : all.filter(f[1]).length]));
    const lst = (c) => { const i = lastInteraction(c); return i ? `${fmtDate(i.date)} · ${esc(String(i.type).toLowerCase())}` : "None"; };
    return topbar("Contacts") + `<main><div class="lhead"><select id="cView" class="vsel" aria-label="Saved view">${Object.entries(CVIEWS).map(([k, f]) => `<option value="${k}"${k === fk ? " selected" : ""}>${f[0]} · ${n[k]}</option>`).join("")}</select>
      <input id="cSearch" class="search" type="search" placeholder="Search in this view" autocomplete="off"><button type="button" class="btn out${xf ? " on" : ""}" data-act2="cfilters" aria-haspopup="menu">${xf ? "Filter: " + esc(xf[0]) : "Filters"}</button>
      <button type="button" class="btn out" data-act2="cmore" aria-haspopup="menu" aria-label="More">⋮</button><span class="grow"></span><button class="btn blue" data-form="contact">New contact</button></div>
      <section class="panel"><table class="ltable"><thead><tr><th>Name</th><th>Status</th><th>Capacity</th><th>Last interaction</th><th>Open opportunity</th><th>Next</th><th></th></tr></thead><tbody>
      ${shown.map(c => `<tr class="tap" data-contact="${c.id}" data-name="${esc(contactSearchText(c))}" title="${esc(contactDetails(c))}"><td>${contactName(c)}</td>
        <td><span class="pill">${c.ally ? "Ally" : esc(c.status)}</span></td><td>${c.capacity || "Not rated"}</td><td>${lst(c)}</td><td>${oppCell(openOpp(c.id))}</td><td>${nextCell(c)}</td><td class="chev">${CHEV}</td></tr>`).join("")}
      </tbody></table>${shown.length ? "" : '<div class="empty">Nobody in this view.</div>'}</section><div class="lfoot">${shown.length} contact${shown.length === 1 ? "" : "s"} · sorted by ${CSORTS[sk][0]} · point at a row for email and mobile</div></main>`;
  }
  return topbar("Contacts") + `<main><input id="cSearch" class="search" type="search" placeholder="Search contacts" autocomplete="off">${chipRow(CVIEWS, fk, "cfilt", all, "all", "Saved views")}<section class="panel"><div class="ph"><h2>${title}</h2><span class="meta">${rows.length}</span><button class="btn blue sm phbtn" data-form="contact">+ New contact</button></div>${rows.length ? "" : '<div class="empty">Nobody in this view.</div>'}
  ${rows.map(c => { const o = openOpp(c.id);
    return `<div class="row tap lrow" data-contact="${c.id}" data-name="${esc(contactSearchText(c))}"><div class="t">${contactName(c)}${overdueTask(c) ? " " + alertPill(taskAlert(overdueTask(c))) : ""}<div class="s">${c.ally ? "Ally" : esc(c.status)}${c.capacity ? " · capacity " + c.capacity : ""}${o ? " · " + esc(o.stage) : ""}</div></div><span class="chev">${CHEV}</span></div>`; }).join("")}
  </section></main>`; /* New contact sits in the list's heading, on screen without scrolling (Carverhill's bug 2, Dec 12) */
}
// the Contacts list's Filters and More (⋮) menus on a computer
const contactFilters = (btn) => popMenu(btn, "Filters", [...Object.entries(CFILTERS).map(([k, f]) => [f[0], () => { S.cXf = k; save(); render(); }]), null, ["Clear filter", () => { S.cXf = null; save(); render(); }]]);
function contactsCsv() {
  const q = (v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`, ids = [...document.querySelectorAll("main tr[data-contact]")].filter(r => r.style.display !== "none").map(r => r.dataset.contact);
  const lines = [["Last", "First", "Status", "Capacity", "Email", "Mobile", "Open opportunity"], ...ids.map(contactById).map(c => { const o = openOpp(c.id); return [c.last, c.first, c.ally ? "Ally" : c.status, c.capacity || "", c.email || "", c.mobile || "", o ? [o.fund, o.stage].filter(Boolean).join(" · ") : ""]; })];
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([lines.map(l => l.map(q).join(",")).join("\n")], { type: "text/csv" })); a.download = "contacts.csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const contactMore = (btn) => popMenu(btn, "More", [...Object.entries(CSORTS).map(([k, f]) => ["Sort by " + f[0], () => { S.cSort = k; save(); render(); }]), null, ["Export to CSV", contactsCsv]]);
/* a long list shows its 5 latest and a Show all (N) button that opens the rest in place (Carverhill, Dec 12: a scroll box inside a
   scrolling phone page is easy to get stuck in); the choice holds per record and list until the page reloads */
const SHOW_ALL = new Set(), LIST_MAX = 5;
const listKey = (title) => `${S.screen}:${S.sel[S.screen]}:${title}`;
const firstFew = (rows, title) => SHOW_ALL.has(listKey(title)) ? rows : rows.slice(0, LIST_MAX);
const showAllBtn = (rows, title) => rows.length <= LIST_MAX ? "" : `<button type="button" class="showall" data-act2="showall" data-v="${esc(listKey(title))}">${SHOW_ALL.has(listKey(title)) ? `Show the latest ${LIST_MAX}` : `Show all (${rows.length})`}</button>`;
function historyPanel(filter) {
  const h = S.history.filter(filter); if (!h.length) return "";
  return `<section class="panel"><div class="ph"><h2>History</h2><span class="meta">${h.length}</span></div>${firstFew(h, "History").map(x => `<div class="row"><div class="t" style="font-size:14px">${esc(x.text)}<div class="s">${new Date(x.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} · ${OFFICER}${x.hf ? " · hands-free" : x.via ? " · via voice" : ""}</div></div></div>`).join("")}${showAllBtn(h, "History")}</section>`;
}
// the giving tiles (Carverhill, Dec 11: the guide's tiles plus This year, calendar year to date)
function givingTiles(c) {
  const v = givingOf(c), li = lastInteraction(c);
  const tile = (k, val, sub) => `<div class="tile"><div class="k">${k}</div><div class="v">${val}</div>${sub ? `<div class="k" style="margin-top:2px">${sub}</div>` : ""}</div>`;
  return `<div class="tiles t5">${tile("Lifetime giving", money(v.lifetime), v.count ? `${v.count} gift${v.count === 1 ? "" : "s"}` : "No gifts yet")}${tile("This year", money(v.ytd), "since Jan 1")}
    ${tile("Last gift", v.last ? money(v.last.amount) : "None", v.last ? fmtDate(v.last.date) : "")}${tile("Open pledge balance", money(v.pledgeLeft), v.pledgeLeft ? "" : "No open pledge")}
    ${tile("Last interaction", li ? fmtDate(li.date) : "None", li ? esc(String(li.type).toLowerCase()) : "")}</div>`;
}
// Asks, pledges and gifts (guide v1.11): what is outstanding, then every ask, pledge and gift, with chips; the detail behind the tiles, on the Opportunities tab (Dec 11)
const APG_F = { all: ["All", () => true], ask: ["Asks", r => r.kind === "ask"], pledge: ["Pledges", r => r.kind === "pledge"], gift: ["Gifts", r => r.kind === "gift"] };
function apgPanel(c) {
  const opps = S.opps.filter(o => o.contactId === c.id), rows = [];
  opps.forEach(o => { (o.asks || []).filter(a => !unasked(a)).forEach(a => rows.push({ kind: "ask", date: a.askedOn || a.plannedDate || "", amount: a.amount, fund: a.fund, what: `Ask · ${esc(a.askType || "Outright")} · ${esc(a.status === "Made" ? "Awaiting response" : a.status)}`, opp: o }));
    if (o.pledge && !o.pledge.implied && !o.pledge.outright) rows.push({ kind: "pledge", date: o.pledge.firstDue || "", amount: o.pledge.amount, fund: o.pledge.fund, what: `Pledge · ${esc(o.pledge.status || "Current")}`, opp: o }); });
  (c.gifts || []).forEach(g => rows.push({ kind: "gift", date: g.date, amount: g.amount, fund: g.fund, what: `Gift${g.method ? " · " + esc(g.method) : ""}` }));
  rows.sort((x, y) => String(y.date).localeCompare(String(x.date)));
  const out = opps.filter(o => o.stage !== "Closed").map(o => ({ o, a: latestAsk(o) })).filter(x => x.a && x.a.status === "Made"), v = givingOf(c);
  const fk = APG_F[S.apgFilter] ? S.apgFilter : "all", shown = rows.filter(APG_F[fk][1]);
  return `<section class="panel apg"><div class="ph"><h2>Asks, pledges and gifts</h2><span class="meta">${rows.length}</span></div>
    ${out.length || v.pledgeLeft ? `<div class="apg-out"><b>Outstanding</b>${out.map(({ o, a }) => `<div class="row"><div class="t">${money(a.amount)} ask · ${esc(a.fund || "")} ${alertPill({ tone: "warn", text: "Awaiting response" })}<div class="s">${esc(o.name)}${a.askedOn ? " · asked " + fmtDate(a.askedOn) : ""}</div></div><button class="btn out" data-form="response" data-cid="${c.id}">Record the response</button></div>`).join("")}
      ${v.pledgeLeft ? `<div class="row"><div class="t">Open pledge · ${money(v.pledgeLeft)} to come<div class="s">from an earlier commitment</div></div></div>` : ""}</div>` : ""}
    ${chipRow(APG_F, fk, "apgfilt", rows, "all")}
    ${shown.length ? shown.map(r => `<div class="row"${r.opp ? ` data-opp="${r.opp.id}"` : ""}><div class="t">${money(r.amount)} · ${esc(r.fund || "")}<div class="s">${r.what}${r.date ? " · " + fmtDate(r.date) : ""}${r.opp ? " · " + esc(r.opp.name) : ""}</div></div></div>`).join("") : '<div class="empty">Nothing here yet.</div>'}</section>`;
}
/* ---------- phone calls: the phone app places the call; on return the app offers the call report ---------- */
const PHONE_P = '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>', PHONE_SVG = ICON(PHONE_P, 16);
const telOf = (c) => "tel:" + String(c.mobile || "").replace(/[^0-9+]/g, "");
// a meeting whose time has passed with no report: Needs notes (the proof of concept's stand-in for the guide's push and email ten minutes after it ends)
const needsNotes = (m) => !m.reported && (m.date < todayISO() || (m.date === todayISO() && (m.time || "23:59") < new Date().toTimeString().slice(0, 5)));
const notesBtn = (m, label) => `data-mnotes="${m.id}" aria-label="${esc(label)}"`;
function meetingsPanel(c) {
  const mine = (S.meetings || []).filter(x => x.contactId === c.id), late = mine.filter(needsNotes);
  const m = mine.filter(x => x.date >= todayISO() && !late.includes(x)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  if (!m.length && !late.length) return "";
  return `<section class="panel"><div class="ph"><h2>${late.length ? "Meetings" : "Upcoming meetings"}</h2><span class="meta">${m.length + late.length}</span></div>${late.map(x => `<div class="row"><div class="t"><span class="alert warn">Needs notes</span> ${esc(x.title)}<div class="s">${fmtDate(x.date)} · ${fmtTime(x.time)} · ${esc(x.type || "")}</div></div><button type="button" class="rowedit" ${notesBtn(x, "Add notes for " + x.title)}>Add notes</button></div>`).join("")}${m.map(x => `<div class="row"><div class="t">${esc(x.title)}<div class="s">${fmtDate(x.date)} · ${fmtTime(x.time)} · ${esc(x.duration || "")} · ${esc(x.type || "")}${x.location ? " · " + esc(x.location) : ""}</div></div><a class="chev" href="${esc(gcalLink(Object.assign({}, x, { meetingType: x.type }), c))}" target="_blank" aria-label="Open in Google Calendar">›</a></div>`).join("")}</section>`;
}
const onPhone = () => /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
function placeCall(id) {
  const c = contactById(id); if (!c) return;
  document.getElementById("modal").innerHTML = "";
  S.pendingCall = { contactId: id, at: Date.now() }; log(`Phone call to ${nameOf(c)} started from the app`, { contactId: id }, false); save();
  // A phone hides this page when the call starts (the visibility handler ends the conversation and offers the call report on return).
  // A computer may open FaceTime (the window loses focus) or do nothing at all; in that case say so instead of silently dropping the conversation.
  const w = G.callWatch = { id, blurred: false };
  const onBlur = () => { if (G.callWatch !== w) return; w.blurred = true; if (G.live) endCall(); };
  window.addEventListener("blur", onBlur, { once: true });
  setTimeout(() => { if (G.callWatch === w && !w.blurred && document.visibilityState === "visible") { window.removeEventListener("blur", onBlur); noCallModal(c); } }, 5000);
}
window.addEventListener("focus", () => {
  const w = G.callWatch; if (!w || !w.blurred || !S.pendingCall || document.visibilityState !== "visible") return;
  G.callWatch = null; setTimeout(callDoneModal, 400);
});
function noCallModal(c) {
  G.callWatch = null;
  const h = document.getElementById("modal");
  h.innerHTML = `<div class="scrim center"><div class="wmodal" role="dialog" aria-modal="true" aria-labelledby="ncTitle">
    <span class="wl-mic">${PHONE_SVG}</span>
    <h2 id="ncTitle">This ${onPhone() ? "device" : "computer"} didn't start the call</h2>
    <p>Calls start from a phone${onPhone() ? "" : ", or from a Mac set up to make iPhone calls through FaceTime"}. Dial ${esc(nameOf(c))} on your phone at <b>${esc(c.mobile)}</b>, then log it here.</p>
    <button class="btn blue" id="ncLog">${vmic(16)} Log the call</button><button class="btn quiet" id="ncX">Cancel</button></div></div>`;
  document.getElementById("ncLog").onclick = () => { if (G.live) endCall(); h.innerHTML = ""; callDoneModal(); setTimeout(() => { const b = document.getElementById("cdLog"); if (b) b.click(); }, 0); };
  document.getElementById("ncX").onclick = () => { delete S.pendingCall; save(); h.innerHTML = ""; };
  if (G.live) guide(`The computer couldn't place the call to ${nameOf(c)}. In one short sentence, say they can dial ${c.first} from their phone at the number on screen and tap Log the call afterwards.`);
}
function callDoneModal() {
  const pc = S.pendingCall, c = pc && contactById(pc.contactId);
  if (!c || Date.now() - pc.at > 3 * 3600e3) { if (pc) { delete S.pendingCall; save(); } return; }
  const h = document.getElementById("modal"), who = nameOf(c);
  h.innerHTML = `<div class="scrim center"><div class="wmodal" role="dialog" aria-modal="true" aria-labelledby="cdTitle">
    <span class="wl-mic">${PHONE_SVG}</span>
    <h2 id="cdTitle">How did the call with ${esc(c.first)} go?</h2>
    <p>Log it now. The Meeting or call form opens with Phone call and today's date${voiceOff() ? "" : ", and the assistant helps you write it up"}.</p>
    <button class="btn blue" id="cdLog">${vmic(16)} Log the call</button><button class="btn quiet" id="cdX">Not now</button></div></div>`;
  document.getElementById("cdLog").onclick = () => {
    delete S.pendingCall; save(); h.innerHTML = "";
    S.sel.contact = c.id; go("contact");
    const t = resolveTarget("interaction", who);
    V = { action: "interaction", target: t, data: prefill("interaction", { meetingType: "Phone call", date: todayISO() }, t), fromVoice: new Set(), typed: voiceOff() }; formEvent("FORM_OPEN"); renderOverlay();
    startCall(`The officer just finished a phone call with ${who}. The Interaction report is already on screen with Phone call and today's date. Ask how the call went, then fill in the report by calling show_interaction_draft for ${who} after each answer.`);
  };
  document.getElementById("cdX").onclick = () => { delete S.pendingCall; save(); h.innerHTML = ""; toast(`You can log it later from ${c.first}'s record.`); };
}
function callPromptModal(c) {
  const h = document.getElementById("modal");
  h.innerHTML = `<div class="scrim center"><div class="wmodal" role="dialog" aria-modal="true" aria-labelledby="cpTitle">
    <span class="wl-mic">${PHONE_SVG}</span>
    <h2 id="cpTitle">Call ${esc(nameOf(c))}?</h2>
    <p>${esc(c.mobile)}. ${onPhone() ? "Your phone places the call. When you come back, the app opens the call report." : "On a computer, the call goes through FaceTime if your Mac is set up for iPhone calls; otherwise dial it on your phone."}</p>
    <a class="btn blue" href="${telOf(c)}" data-call="${c.id}">${PHONE_SVG} Call</a><button class="btn quiet" id="cpX">Cancel</button></div></div>`;
  document.getElementById("cpX").onclick = () => { h.innerHTML = ""; };
}
/* notes (guide: Note, Add note) show among the activities as rows of their own kind */
const notesOf = (keep) => (S.notes || []).filter(keep).map(n => ({ id: n.id, contactId: n.contactId, date: n.date, type: "Note", summary: n.text, kind: "note", via: n.via }));
function interactionsPanel(list, always, title = "Interactions") {
  if (!list.length && !always) return "";
  const l = list.slice().sort((x, y) => String(y.date).localeCompare(String(x.date)));
  return `<section class="panel"><div class="ph"><h2>${title}</h2><span class="meta">${l.length}</span></div>
  ${l.length ? firstFew(l, title).map(i => `<div class="row tap" data-iopen="${i.id}" role="button" tabindex="0" aria-label="Open the ${esc(i.type)} of ${fmtDate(i.date)}"><div class="t">${i.subject ? `<b>${esc(i.subject)}</b> · ` : ""}${esc(i.type)} · ${fmtDate(i.date)} ${i.kind === "ask" ? '<span class="alert info">Ask made</span>' : ""} ${(i.via ?? !i.example) /* saved before Dec 12: no via, marked as before */ ? `<span class="via">${mic(11)} via voice</span>` : ""}<div class="s">${esc(i.summary)}</div></div><span class="chev">${CHEV}</span></div>`).join("") : `<div class="empty">No interactions yet.</div>`}${showAllBtn(l, title)}</section>`;
}
/* an interaction row opens on tap, with Edit inside (Carverhill, Dec 12: no Edit button on every row); a note or an ask made shows without Edit */
function interactionCard(id) {
  const i = S.interactions.find(x => x.id === id) || notesOf(n => n.id === id)[0]; if (!i) return;
  const c = contactById(i.contactId), kv = (k, v) => v ? `<dt>${k}</dt><dd>${v}</dd>` : "", canEdit = i.kind !== "ask" && i.kind !== "note";
  document.getElementById("modal").innerHTML = `<div class="scrim center" data-helpx="1"><div class="wmodal hmodal" role="dialog" aria-modal="true" aria-labelledby="icTitle">
    ${HELP_X}<h2 id="icTitle">${esc(i.subject || `${i.type} with ${c ? nameOf(c) : ""}`)}</h2>
    <dl class="kv">${kv("Type", esc(i.type))}${kv("Date", fmtDate(i.date))}${i.kind === "meeting" ? kv("Status", i.held === false ? "Not held" : "Held") : ""}${i.kind === "meeting" && i.held !== false ? kv("Substantive", i.substantive ? "Yes, advanced the relationship" : "No") : ""}${kv("Outcome", esc(i.outcome || ""))}${kv(i.kind === "note" ? "Note" : "Notes", esc(i.summary || ""))}${kv("Entered", (i.via ?? !i.example) ? "By voice" : "")}</dl>
    ${canEdit ? `<button type="button" class="btn blue" id="icEdit">Edit</button>` : ""}
    <button type="button" class="btn quiet" data-helpx="1">Close</button></div></div>`;
  const ed = document.getElementById("icEdit"); if (ed) ed.onclick = () => { document.getElementById("modal").innerHTML = ""; openForm("editInteraction", i.contactId, i.id); };
}
document.addEventListener("click", (e) => { const r = e.target.closest("[data-iopen]"); if (r) interactionCard(r.dataset.iopen); });
document.addEventListener("keydown", (e) => { const r = (e.key === "Enter" || e.key === " ") && e.target.closest && e.target.closest("[data-iopen]"); if (r) { e.preventDefault(); interactionCard(r.dataset.iopen); } });
// the Contact record (Carverhill, Dec 11: the guide's design with a stage bar and a This year tile): header with email, phone and Actions;
// on a computer the tabs Activities | Opportunities | Details | Files, on a phone the same as sections down one page
const OTABS = { fundraising: "Fundraising", activities: "Activities", files: "Files", history: "History" }; /* the Opportunity record's tabs (Carverhill, Dec 11: previous design) */
const CTABS = { activities: "Activities", opportunities: "Opportunities", details: "Details", files: "Files" };
/* a pledge's installments on the Opportunity (guide item 6.7): each Scheduled, Paid or Overdue */
const INST_PILL = { Paid: "ok", Overdue: "bad", Scheduled: "mute" };
const instRows = (rows, cls = "") => `<table${cls ? ` class="${cls}"` : ""}><thead><tr><th>#</th><th>Due</th><th class="r">Amount</th><th>Status</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r.n}</td><td>${r.due ? fmtDate(r.due) : "Choose the first due date"}</td><td class="r">${money(r.amount)}</td><td><span class="alert ${INST_PILL[r.status]}">${r.status}</span></td></tr>`).join("")}</tbody></table>`;
const instTable = (p) => instRows(installments(p), "sched");
const curTab = () => S.screen === "opp" ? (OTABS[S.oTab] ? S.oTab : "fundraising") : (CTABS[S.cTab] ? S.cTab : "activities"); /* the record tab on screen, an unknown one read as the first */
const tabRow = (T, tk, act) => `<div class="rtabs" role="tablist">${Object.entries(T).map(([k, l]) => `<button type="button" role="tab" aria-selected="${k === tk}" class="${k === tk ? "on" : ""}" data-act2="${act}" data-v="${k}">${l}</button>`).join("")}</div>`;
const MAIL_P = '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 6-10 7L2 6"/>', MAIL_SVG = ICON(MAIL_P, 16);
function contactScreen() {
  const c = contactById(S.sel.contact);
  if (!c) return contactsScreen();
  const flag = (on, label) => `<span class="flag ${on ? "yes" : "no"}">${on ? "✓" : "✕"} ${label}</span>`;
  const o = openOpp(c.id), ints = S.interactions.filter(i => i.contactId === c.id), who = nameOf(c);
  const checks = oppChecks(c), firstTodo = checks.findIndex(x => !x.ok);
  const cOpps = S.opps.filter(x => x.contactId === c.id).sort((x, y) => (x.stage === "Closed") - (y.stage === "Closed"));
  const nb = stepBtn((journeyNext(c, ints) || {}).btn);
  const head = `<section class="panel"><div class="hero"><div class="herotop otop"><h2>${esc(who)}</h2>${nb ? `<div class="sbtns">${nb}</div>` : ""}<div class="hbtns">
      <button type="button" class="iconbtn" data-cmail="${c.id}" aria-label="Email ${esc(who)}" aria-haspopup="menu">${MAIL_SVG}</button><button type="button" class="iconbtn" data-cphone="${c.id}" aria-label="Call ${esc(who)}">${PHONE_SVG}</button>
      <button type="button" class="editbtn" data-form="editContact" data-cid="${c.id}" aria-label="Edit ${esc(who)}">Edit</button><button type="button" class="actbtn" data-cactions="${c.id}" aria-haspopup="menu">Actions <span aria-hidden="true">▾</span></button></div></div>
    <div class="flags"><span class="pill">${c.ally ? "Ally" : esc(c.status)}</span><button type="button" class="pill rate" data-rate="${c.id}" aria-label="Capacity rating: ${c.capacity ? c.capacity : "not rated"}. Change">${c.capacity ? "Capacity " + c.capacity + " · " + CAPACITY[c.capacity] : "Capacity not rated"}<svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button><span class="hmeta">Gift officer ${esc(OFFICER)}</span></div>
    <div class="flags">${c.dnc ? '<span class="flag no dnc">✕ Do Not Contact</span>' : flag(c.permEmail, "Email") + flag(c.permCalls, "Calls") + flag(c.permText, "Texts")}${c.ally ? '<span class="flag no">✕ Do not solicit</span>' : ""}</div>
    ${c.permText && c.permSource ? `<div style="font-size:12.5px;color:var(--muted)">Texting permission source: ${esc(c.permSource)}</div>` : ""}
  </div>
  ${trackHTML(o ? STAGES.indexOf(o.stage) + 1 : 0, null, { ...dashTo(c, o), open: false } /* no deferred-Cultivation click on the contact */)}${nextBlock()}${givingTiles(c)}</section>`;
  const oppCard = o ? `<section class="panel"><div class="ph"><h2>Opportunities</h2><span class="meta">1 open</span></div><div class="row tap" data-opp="${o.id}"><div class="t"><span class="lnk">${esc(o.name)}</span>${awaitingReview(o) ? " " + alertPill({ tone: "warn", text: "Awaiting review" }) : ""}<div class="s">${esc(stageName(o))}${o.fund ? " · " + esc(o.fund) : ""}${o.potential ? " · potential " + money(o.potential) : ""}</div></div><span class="chev">${CHEV}</span></div></section>`
    : `<section class="panel"><div class="ph"><h2>Opportunities</h2><span class="meta">None open</span></div>${firstTodo < 0 ? `<div class="row"><div class="t">No open opportunity<div class="s">Create one to begin Qualification. You give it a name and an owning officer; the entity, campaign and amount are filled in later.</div></div><button class="btn blue" data-form="opportunity" data-cid="${c.id}">Create opportunity</button></div>`
      : `<div class="s" style="padding:10px 14px 0">To create an opportunity:</div><ul class="gate inpanel">${checks.map((x, i) => { const st = x.ok ? "yes" : i === firstTodo && !c.dnc && !c.ally ? "gnext" : "no"; return `<li class="${st}"><span class="gk" aria-hidden="true">${{ yes: "✓", gnext: "→", no: "!" }[st]}</span><span>${esc(x.need)}<small>${x.ok ? esc(x.now) : "To do: " + esc(x.todo)}</small></span></li>`; }).join("")}</ul>`}</section>`;
  const closed = cOpps.filter(x => x.stage === "Closed");
  const oppsTab = oppCard + apgPanel(c) + (closed.length ? `<section class="panel"><div class="ph"><h2>Closed opportunities</h2><span class="meta">${closed.length}</span></div>${closed.map(x => `<div class="row tap" data-opp="${x.id}"><div class="t"><span class="lnk">${esc(x.name)}</span><div class="s">${esc(stageName(x))}${x.gift ? " · gift " + money(x.gift.amount) : x.pledge ? " · pledged " + money(x.pledge.amount) : ""}</div></div><span class="chev">${CHEV}</span></div>`).join("")}</section>` : "");
  const actTab = tasksPanel(S.tasks.filter(t => t.contactId === c.id), "Next steps") + meetingsPanel(c) + interactionsPanel(ints.concat(notesOf(n => n.contactId === c.id)), true, "Past activities") + historyPanel(x => x.contactId === c.id);
  const kv = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
  /* every field and setting of the contact, set or not, from the contact form's own field list (Carverhill, Dec 13: Details always open, showing all the settings) */
  const details = `<dl class="kv">${ACTIONS.contact.fields.filter(f => f.k !== "first" && f.k !== "last").map(f => { const v = c[f.k];
    return kv(f.label, f.type === "bool" ? (c.dnc && f.k.startsWith("perm") ? "No (Do Not Contact)" : v ? "Yes" : "No") : f.fmt ? esc(f.fmt(v)) : esc((f.when && !c[f.when]) || !v ? "Not given" : v)) + (f.k === "capacity" ? kv("Gift officer", esc(OFFICER)) : ""); }).join("")}</dl>
    <div style="padding:0 14px 12px"><button class="btn out" data-form="editContact" data-cid="${c.id}">Edit details</button></div>`;
  const files = `<div class="empty">No files yet. Files added to ${esc(c.first)}'s record in the CRM show here.</div>`;
  if (wide()) {
    const tk = curTab();
    const body = tk === "activities" ? addBarHTML(c) + inlineFormHTML() + actTab : tk === "opportunities" ? oppsTab : tk === "details" ? `<section class="panel">${details}</section>` : `<section class="panel">${files}</section>`;
    return topbar("Contact") + `<main class="rec">${head}${tabRow(CTABS, tk, "ctab")}${body}</main>`;
  }
  return topbar("Contact") + `<main>${head}${oppsTab}${activitiesPanel(c, actTab)}
    <section class="panel"><div class="ph"><h2>Details</h2></div>${details}</section><section class="panel"><div class="ph"><h2>Files</h2></div>${files}</section></main>`;
}
// the Add bar of the Contact and the Opportunity (guide): Call places the call first, Meeting opens the Meeting or call form, Note the note form.
// Each button has a small icon and stays outlined, so the record's one stage button stays the main one. No Interaction report button: it opened
// the same form as Meeting, and "interaction" is the word for all of these (Carverhill, Dec 12)
const ADD_ICONS = { Call: PHONE_P, Meeting: CAL_ICON, Task: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m8 12 3 3 5-6"/>', Note: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>', Email: MAIL_P };
const addBarHTML = (c, o) => `<section class="addbar"><span class="lab">Add:</span>${[["Call", `data-cphone="${c.id}"`], ["Meeting", `data-form="interaction" data-type="In person" data-cid="${c.id}"`], ["Task", `data-form="task" data-cid="${c.id}"`],
    ["Note", `data-form="note" data-cid="${c.id}"${o ? ` data-item="${o.id}"` : ""}`], ["Email", `data-cmail="${c.id}"`]].map(([l, at]) => `<button type="button" class="btn out" ${at}>${ICON(ADD_ICONS[l], 16)}<span>${l}</span></button>`).join("")}</section>`;
/* on a phone, Activities is one headed panel holding the Add bar and the lists under it (Carverhill, Dec 12: it was a small grey label between panels) */
const activitiesPanel = (c, lists, o) => `<section class="panel actpanel"><div class="ph"><h2>Activities</h2></div>${addBarHTML(c, o)}${lists}</section>`;
/* a typed Meeting or call form on a computer, inside the record's Activities tab (drafts.js inlineForm) */
const inlineFormHTML = () => V && V.inline ? `<section class="panel inlineform" aria-label="${esc(ACTIONS[V.action].heading || ACTIONS[V.action].title)}">${draftHTML()}</section>` : "";
// the record header's menus: email (Write in Gmail or Copy, guide), phone (call), Actions (every record action)
function contactMail(btn, c = contactById(btn.dataset.cmail)) {
  if (!c) return;
  if (!c.email) return popMenu(btn, "Email", [["Add email", () => openForm("editContact", c.id)]]);
  const gm = "https://mail.google.com/mail/?view=cm&to=" + encodeURIComponent(c.email);
  popMenu(btn, c.email, [...(c.permEmail && !c.dnc ? [["Write in Gmail", () => window.open(gm, "_blank", "noopener")]] : []), ["Copy " + c.email, () => { navigator.clipboard && navigator.clipboard.writeText(c.email); toast("Email address copied"); }]]);
}
const contactPhone = (btn, c = contactById(btn.dataset.cphone)) => { if (!c) return; if (!c.mobile) return toast(`No phone number for ${c.first} yet. Add one with Edit details.`); if (c.dnc || !c.permCalls) return toast(`${c.first} is not to be called.`); callPromptModal(c); };
function contactActions(btn) {
  const c = contactById(btn.dataset.cactions); if (!c) return;
  const canOpp = oppReady(c);
  popMenu(btn, `Actions for ${nameOf(c)}`, [["Edit", () => openForm("editContact", c.id)], ...(canOpp ? [["Create opportunity", () => openForm("opportunity", c.id)]] : []), null,
    ...activityItems(btn, c), ["Schedule a meeting", () => openForm("meeting", c.id)]]);
}
/* the Add bar's items in the record's Actions menus, so both offer the same (Carverhill, Dec 12): Log call logs one already made; the Call button places it first */
function activityItems(btn, c, o, off = false) {
  const log = (type) => () => openForm("interaction", c.id, o && o.id, { meetingType: type });
  return [["Log call", log("Phone call"), off], ["Log meeting", log("In person"), off], ["Add task", () => openForm("task", c.id), off], ["Add note", () => openForm("note", c.id, o && o.id), o ? awaitingReview(o) : false], ["Send email", () => contactMail(btn, c), off]];
}
const STAGE_BTN = { Qualification: "Log interaction", Cultivation: "+ Add planned ask", "Ask Planning": "Record the ask", "Ask Made": "Record pledge", Commitment: "Record gift" };
const STAGE_SAY = { Qualification: "Log a meeting", Cultivation: "Plan an ask", "Ask Planning": "Record the ask", "Ask Made": "Record a pledge", Commitment: "Record a gift" };
const awaitingAnswer = (o, a) => o.stage === "Ask Made" && !!a && a.status === "Made"; // the ask is out and the investor hasn't answered
const stageName = (o) => o.stage === "Closed" ? "Closed " + (o.closed || "Won") : o.stage;
// the stage's main button: an outright ask that's out waits for a gift, not a pledge
function stageAction(o, a) {
  if (awaitingAnswer(o, a)) return { outright: false, label: "Record the response", sayIt: "Record the response" }; // the answer comes first (Oct 28); Record gift stays beside it
  const outright = o.stage === "Ask Made" && a && a.askType === "Outright";
  return { outright, label: outright ? "Record gift" : STAGE_BTN[o.stage], sayIt: outright ? "Record a gift" : STAGE_SAY[o.stage] };
}
// the one thing to do next on an opportunity: the same button its record shows
function oppPrimary(o) {
  if (!o || o.stage === "Closed" || awaitingReview(o)) return null; /* an assigned opportunity's one button is Accept (assignPanel) */
  if (readyForCultivation(o)) return { label: "Move to Cultivation", cult: o.id }; /* the panel's move, one tap (Carverhill, Dec 13: was Log interaction beside the panel) */
  const c = contactById(o.contactId), a = latestAsk(o);
  const { outright, label, sayIt } = stageAction(o, a);
  return label ? { label, form: FORM_FOR[sayIt] || "gift", cid: c.id, oppId: o.id } : null;
}
// the one next step on a contact's journey, from new contact to Closed Won. Its button is the Contact record's next-step button, in the place of
// the Opportunity's stage button (Carverhill, Dec 13): Log interaction, then Set capacity rating, then Create opportunity, skipping any step done;
// with an opportunity open, that opportunity's own stage button (Open opportunity while an assignment waits for Accept). Allies and Do Not Contact get none
const JOURNEY = ["Contact", ...STAGES];
function journeyNext(c, ints = S.interactions.filter(i => c && i.contactId === c.id)) {
  if (!c) return null;
  const o = openOpp(c.id);
  if (c.dnc) return { line: "nothing for now. They're marked Do Not Contact", btn: null };
  if (c.ally) return { line: "nothing to ask. They're an Ally - Do Not Solicit", btn: null };
  if (o) { const n = nextStep(o); return { line: n && n.line, warn: n && n.warn, btn: oppPrimary(o) || { label: "Open opportunity", open: o.id }, opp: o }; }
  if (!ints.length || !talkedSinceClose(c)) return { line: `log an interaction with ${c.first}`, btn: { label: "Log interaction", form: "interaction", cid: c.id } }; /* after a close, a substantive one first */
  if (!c.capacity) return { line: `set a capacity rating for ${c.first}`, btn: { label: "Set capacity rating", rate: c.id } };
  return { line: `create an opportunity for ${c.first}`, btn: { label: "Create opportunity", form: "opportunity", cid: c.id } };
}
/* a next-step or stage button from journeyNext or oppPrimary: opens a form, the rating picker or the opportunity, or moves it to Cultivation */
const stepBtn = (b) => b ? `<button type="button" class="btn blue" ${b.rate ? `data-rate="${b.rate}"` : b.open ? `data-opp="${b.open}"` : b.cult ? `data-act2="cultmove" data-oppid="${b.cult}"` : `data-form="${b.form}" data-cid="${b.cid}"`}>${b.label}</button>` : "";
/* the stage the blue button moves the record to, drawn dashed (Carverhill, Dec 13: "one tap away", for every stage move, not only Cultivation).
   None when the button doesn't move the stage (Log interaction before the criteria, Record the response). open: a deferred Cultivation, whose click brings the prompt back */
function dashTo(c, o) {
  if (!o) { const n = journeyNext(c); return n && n.btn && n.btn.form === "opportunity" ? { stage: "Qualification" } : null; }
  if (o.stage === "Qualification") return cultMissing(c).length ? null : { stage: "Cultivation", open: !readyForCultivation(o) };
  const pb = oppPrimary(o);
  return !pb || pb.form === "response" ? null : { stage: o.stage === "Ask Made" && pb.form === "gift" ? "Closed" : STAGES[STAGES.indexOf(o.stage) + 1] };
}
function trackHTML(idx, closed, dash) {
  return `<div class="track">${JOURNEY.map((s, i) => `<div class="${i < idx ? "done" : i === idx ? "on" : dash && dash.stage === s ? "avail" : ""}"${dash && dash.open && s === "Cultivation" ? ' data-act2="cultopen" role="button" tabindex="0" aria-label="Move to Cultivation?"' : ""}>${s === "Closed" && closed ? (closed === "Lost" ? "Lost" : "Won") : s.replace("Qualification", "Qualif.").replace("Cultivation", "Cultiv.").replace("Ask Planning", "Plan ask").replace("Commitment", "Commit")}</div>`).join("")}</div>`;
}
/* one row of the opportunity's Ask history (guide item 6.6, previous design): every ask kept, newest first, with its response.
   later is the next newer ask, earlier the next older: a counter's follow-on sits directly newer than it, and carries the terms */
const ASK_PILL = { Planned: "info", Made: "info", Accepted: "ok", Countered: "warn", Declined: "bad", "Not made": "mute" };
function askRow(o, x, later, earlier, outright) {
  const top = x === latestAsk(o), followOn = !!earlier && earlier.status === "Countered";
  const terms = x.status === "Countered" && later ? later.terms : followOn ? "" : x.terms; /* beside the countered ask, as in the previous design */
  const pill = x.status === "Made" ? "Awaiting response" : x.status === "Countered" && later ? `Countered → ${money(later.amount)}` : x.status;
  const sub = followOn ? "Follow-on to the countered ask" : unasked(x) ? `${x.status === "Planned" ? "Planned" : "Was planned"} for ${fmtDate(x.plannedDate)}` : [x.askType || "Outright", x.campaign].filter(Boolean).map(esc).join(" · ");
  const btn = x.status === "Planned" && top && o.stage !== "Closed" ? `<button type="button" class="rowedit" data-form="editPlan" data-cid="${o.contactId}" aria-label="Edit the planned ask">Edit</button>`
    : x.status === "Made" && top && awaitingAnswer(o, x) ? `<button type="button" class="rowedit" data-form="response" data-cid="${o.contactId}" aria-label="Record the response">Record the response</button>`
    : agreed(x) && top && o.stage === "Ask Made" && !outright ? `<button type="button" class="btn blue sm" data-form="pledge" data-cid="${o.contactId}">Record pledge</button>` : "";
  return `<div class="row askrow"><div class="ad">${fmtDate(x.askedOn || x.plannedDate)}</div><div class="t">${money(x.amount)} · ${esc(x.fund || "")}<div class="s">${sub}</div></div><div class="ao">${esc(OFFICER)}</div>
    <div class="ap">${alertPill({ tone: /Agreed/.test(x.status) ? "ok" : ASK_PILL[x.status] || "info", text: pill })}${x.status === "Planned" && x.review ? alertPill({ tone: "warn", text: "Review requested" }) : ""}${[terms, x.reason].filter(Boolean).map(t => `<span class="terms">${esc(t)}</span>`).join("")}</div><div class="ab">${btn}</div></div>`;
}
// after a save: what happened and the next form, one tap away (the screens' version of "take me to the next step")
const WN_ACTIONS = ["contact", "interaction", "opportunity", "plan", "ask", "response", "pledge", "gift", "payment", "cultivate"];
function setWhatNext(action, result, t) {
  G.whatNext = WN_ACTIONS.includes(action) ? { saved: (result && result.saved) || ACTIONS[action].saved, screen: S.screen } : null;
}
// the record's just-saved line, once, under the stage bar (the Next: line went with the previous design, Carverhill Dec 11)
function nextBlock() {
  const w = G.whatNext && G.whatNext.screen === S.screen ? G.whatNext : null;
  return w ? `<div class="nextblk flash"><div class="justsaved" role="status">✓ ${esc(w.saved)}</div></div>` : "";
}
/* Path B (keyboard trial, Carverhill Dec 12): an opportunity someone else assigned waits for Accept, or Decline with a reason, in a panel under the stage bar */
function assignPanel(o) {
  if (!awaitingReview(o)) return "";
  return `<div class="cultp" role="region" aria-label="Accept this opportunity?"><h3><span class="cq" aria-hidden="true">?</span>Accept this opportunity?</h3>
    <div class="cticks"><span class="ctick">Assigned to you by ${esc(o.assignedBy)}${o.assignedOn ? " on " + fmtDate(o.assignedOn) : ""}</span></div>
    ${G.asgOpp === o.id ? `<div class="cdefer"><label class="lbl" for="f_reason">Reason for declining<span class="req">*</span></label><textarea id="f_reason" rows="2"></textarea><div class="err" id="draftErr" hidden></div>
      <div class="cbtns"><button type="button" class="btn blue" data-act2="asgsave">Decline</button><button type="button" class="btn out" data-act2="asgcancel">Cancel</button></div></div>`
    : `<div class="cbtns"><button type="button" class="btn blue" data-act2="asgaccept">Accept</button><button type="button" class="btn out" data-act2="asgdecline">Decline…</button><span class="cnote">Declining sends it back to ${esc(o.assignedBy)} with your reason</span></div>`}</div>`;
}
/* Accept and Decline save through the forms' one save (drafts.js saveDraft, APPLY.assign): the same checks, History, undo and telling Ara as every form */
function assignAct(act) {
  const o = oppById(S.sel.opp); if (!o || !awaitingReview(o)) return;
  if (V) { toast("Save or close the open form first."); return; } /* the save below uses the one open-form slot */
  if (act === "asgdecline") { G.asgOpp = o.id; render(); const r = document.getElementById("f_reason"); if (r) r.focus(); return; }
  if (act === "asgcancel") { G.asgOpp = null; render(); return; }
  const t = { contact: contactById(o.contactId), opp: o }, open = G.asgOpp;
  V = { action: "assign", target: t, data: prefill("assign", { decision: act === "asgaccept" ? "Accept" : "Decline" }, t), fromVoice: new Set(), typed: true };
  G.asgOpp = null;
  if (!saveDraft()) { V = null; G.asgOpp = open; } /* not saved (no reason): the panel stays open with the note */
}
/* Move to Cultivation? (Carverhill, Dec 11: the previous design, guide Figure 26): a panel under the stage bar, not a pop-up.
   One click moves; Defer asks for a reason inside the panel on a computer, on its own form on a phone */
const histDate = (re, k, id) => { const h = S.history.find(x => x[k] === id && re.test(x.text)); return h ? fmtDate(h.at.slice(0, 10)) : ""; };
function cultPanel(o, c, met) {
  const ui = G.cultUI && G.cultUI.opp === o.id ? G.cultUI : null;
  if (!(readyForCultivation(o) || (ui && met))) return "";
  const first = S.interactions.filter(i => i.contactId === c.id && i.substantive).sort((a, b) => a.date < b.date ? -1 : 1)[0];
  const acc = histDate(/^Opportunity created|accepted/i, "oppId", o.id), rated = histDate(/^Capacity rated/, "contactId", c.id);
  const ticks = [`Accepted${acc ? " " + acc : ""}`, `Rated ${c.capacity}${rated ? " on " + rated : ""}`, `First substantive interaction: ${String(first.type || "meeting").toLowerCase()} on ${fmtDate(first.date)}`];
  const defer = ui && ui.defer && wide();
  return `<div class="cultp" role="region" aria-label="Move to Cultivation?"><h3><span class="cq" aria-hidden="true">?</span>Move to Cultivation?</h3>
    <div class="cticks">${ticks.map(t => `<span class="ctick">✓ ${esc(t)}</span>`).join("")}</div>
    ${defer ? `<div class="cdefer"><label class="lbl" for="cultReason">Reason<span class="req">*</span></label><textarea id="cultReason" rows="2">${esc(ui.reason || "")}</textarea>
      <label class="lbl" for="cultUntil">Reconsider on</label><input type="date" id="cultUntil" value="${esc(ui.until || "")}"><div class="err" id="cultErr" hidden></div>
      <div class="cbtns"><button type="button" class="btn blue" data-act2="cultdefersave">Save</button><button type="button" class="btn out" data-act2="cultdefercancel">Cancel</button></div></div>`
    : `<div class="cbtns"><button type="button" class="btn blue" data-act2="cultmove">Move to Cultivation</button><button type="button" class="btn out" data-act2="cultdefer">Defer…</button><span class="cnote">Deferring asks for a reason, which the Chief Gift Officer can see</span></div>`}</div>`;
}
function oppScreen() {
  const o = oppById(S.sel.opp);
  if (!o) return boardScreen();
  const c = contactById(o.contactId), idx = STAGES.indexOf(o.stage), a = latestAsk(o), asked = askedOf(o);
  let alert = "";
  const met = o.stage === "Qualification" && !cultMissing(c).length;
  if (met && o.defer && !readyForCultivation(o)) alert = `<span class="alert info">Deferred${o.defer.until ? " until " + fmtDate(o.defer.until) : ""}: ${esc(o.defer.reason)}</span>`;
  if (o.stage === "Ask Planning" && a) alert = `<span class="alert info">Ask planned for ${fmtDate(a.plannedDate)}</span>`;
  if (o.stage === "Ask Made" && a && a.status === "Made") { const days = daysAwaiting(a); alert = `<span class="alert ${days >= 14 ? "warn" : "info"}">Awaiting response · ${days} day${days === 1 ? "" : "s"}</span>`; }
  if (o.stage === "Closed") alert = o.closed === "Lost" ? `<span class="alert warn">Closed Lost${o.lostReason ? ": " + esc(o.lostReason) : ""}</span>` : `<span class="alert ok">Closed Won${o.gift ? " · gift of " + money(o.gift.amount) + " received" : o.pledge && o.pledge.implied ? " · implied commitment, gift received" : o.pledge && o.pledge.outright ? " · agreed gift received" : o.pledge && o.pledge.payments ? " · first gift on the pledge received" : ""}</span>`;
  if (o.stage === "Commitment" && o.pledge && !o.pledge.outright) alert = `<span class="alert ok">First payment of ${money(o.pledge.firstAmount)} due ${fmtDate(o.pledge.firstDue)}</span>`;
  if (o.stage === "Commitment" && o.pledge && o.pledge.outright) alert = `<span class="alert ok">Agreed, gift to follow · ${money(o.pledge.amount)}</span>`;
  if (backWaits(o)) alert += `${alert ? " " : ""}<span class="alert info">Move back to ${esc(o.stageBack.to)} waiting for the Chief Gift Officer's approval</span>`;
  const { outright } = stageAction(o, a);
  const pb = oppPrimary(o), btn = awaitingReview(o) ? `<button class="btn blue" data-act2="asgaccept">Accept</button>` : stepBtn(pb); /* one stage button (Carverhill, Dec 11): Record gift before a pledge is in Actions and the empty pledges panel */
  const p = o.pledge, received = o.gift ? o.gift.amount : p ? (p.payments || []).reduce((t, x) => t + (Number(x.amount) || 0), 0) : 0;
  const tile = (k, v, note) => `<div class="tile ${v ? "hl" : ""}"><div class="k">${k}</div><div class="v">${money(v)}</div>${note ? `<div class="tn">${note}</div>` : ""}</div>`;
  /* the tiles' notes (guide item 6.6, previous design): the first ask once countered, and the verbal amount until the pledge is recorded */
  const first = o.asks.findLast(x => x.status === "Countered"), verbal = o.stage === "Ask Made" && agreed(a) && !outright ? a.amount : 0;
  const head = `<section class="panel"><div class="hero"><div class="herotop otop"><h2>${esc(o.name)}</h2>${btn ? `<div class="sbtns">${btn}</div>` : ""}<div class="hbtns">
      <button type="button" class="actbtn" data-oppactions="${o.id}" aria-haspopup="menu">Actions <span aria-hidden="true">▾</span></button></div></div>
    <div style="color:var(--muted);font-size:13px"><span class="lnk" data-contact="${c.id}" role="button" tabindex="0">${esc(nameOf(c))}</span> · ${OFFICER}${o.fund ? " · " + esc(o.fund) + (o.campaign ? ", " + esc(o.campaign) + " campaign" : "") : ""}</div>${alert ? `<div>${alert}</div>` : ""}</div>
    ${trackHTML(idx + 1, o.closed, dashTo(c, o))}${nextBlock()}${assignPanel(o)}${cultPanel(o, c, met)}
    <div class="tiles t4">${tile("Potential", o.potential)}${tile("Asked", asked, first ? `first ask ${money(first.amount)} · countered` : "")}${tile("Committed", p ? p.amount : o.gift ? o.gift.amount : 0, verbal ? `${money(verbal)} verbal` : "")}${tile("Received", received)}</div></section>`;
  const paid = (pl) => pl.payments.map(x => `${money(x.amount)} on ${fmtDate(x.date)} (${esc(String(x.method).toLowerCase())})`).join("<br>");
  const commit = (p && p.implied ? `<section class="panel"><div class="ph"><h2>Commitment</h2></div><dl class="kv"><dt>Type</dt><dd>Implied commitment: the gift arrived while the ask was open, with no pledge</dd><dt>Amount</dt><dd>${money(p.amount)}</dd><dt>Entity</dt><dd>${esc(p.fund)}</dd><dt>Received</dt><dd>${paid(p)}</dd><dt>Status</dt><dd>${esc(p.status)}</dd></dl></section>`
  : p && p.outright ? `<section class="panel"><div class="ph"><h2>Commitment</h2></div><dl class="kv"><dt>Type</dt><dd>Outright gift agreed at the ask</dd><dt>Amount</dt><dd>${money(p.amount)}</dd><dt>Entity</dt><dd>${esc(p.fund)}</dd><dt>Agreed</dt><dd>${fmtDate(p.confirmedDate)}</dd>${(p.payments || []).length ? `<dt>Received</dt><dd>${paid(p)}</dd>` : ""}<dt>Status</dt><dd>${(p.payments || []).length ? esc(p.status) : "Waiting for the gift"}</dd></dl></section>`
  : p ? `<section class="panel"><div class="ph"><h2>Pledge and installments</h2></div><dl class="kv"><dt>Type</dt><dd>Pledge, confirmed by the investor</dd><dt>Amount</dt><dd>${money(p.amount)}</dd><dt>Schedule</dt><dd>${p.installments} ${esc(String(p.frequency || "").toLowerCase())} payment${p.installments > 1 ? "s" : ""}</dd><dt>Hard credit</dt><dd>${esc(nameOf(c))}</dd>${(p.softCredits || []).length ? `<dt>Soft credit</dt><dd>${p.softCredits.map(esc).join("<br>")}</dd>` : ""}<dt>Confirmed</dt><dd>${esc(p.confirmedBy)}, ${fmtDate(p.confirmedDate)}</dd><dt>Corrections</dt><dd>Only the Chief Gift Officer or an administrator</dd>${p.payments ? `<dt>Received</dt><dd>${paid(p)}</dd><dt>Status</dt><dd>${esc(p.status)}</dd>` : ""}</dl>${instTable(p)}</section>` : "")
  + (o.gift ? `<section class="panel"><div class="ph"><h2>Gift</h2></div><dl class="kv"><dt>Amount</dt><dd>${money(o.gift.amount)}</dd><dt>Entity</dt><dd>${esc(o.gift.fund)}</dd><dt>Received</dt><dd>${fmtDate(o.gift.date)} · ${esc(o.gift.method)}</dd></dl></section>` : "");
  const asks = o.asks.length ? `<section class="panel"><div class="ph"><h2>Ask history</h2><span class="meta">${o.asks.length} · newest first</span></div>${o.asks.map((x, i) => askRow(o, x, o.asks[i - 1], o.asks[i + 1], outright)).join("")}</section>` : "";
  const nopledge = o.stage === "Ask Made" && !p && !(V && V.inline && V.action === "pledge") ? `<section class="panel"><div class="ph"><h2>Pledges and installments</h2><span class="meta">None yet</span></div>
    <div class="empty askempty">Recording the pledge moves the opportunity to Commitment.${[["pledge", "Record pledge"], ["gift", "Record gift"]].filter(([f]) => f !== (pb && pb.form)).map(([f, l]) => `<button type="button" class="btn out" data-form="${f}" data-cid="${c.id}">${l}</button>`).join("")}</div></section>` : ""; /* the header's stage button isn't repeated here (Carverhill, Dec 12) */
  const kv = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
  const people = `<section class="panel"><div class="ph"><h2>People and details</h2><button type="button" class="linkbtn phbtn" data-act2="oppedit" aria-label="Edit ${esc(o.name)}">Edit</button></div><dl class="kv">${kv("Investor", `<span class="lnk" data-contact="${c.id}" role="button" tabindex="0">${esc(nameOf(c))}</span> (primary)`)}${kv("Gift officer", esc(OFFICER))}${kv("Participants", (o.participants || []).length ? o.participants.map(x => `${esc(x.name)} (${esc(x.role)})`).join("<br>") : "None yet")}
    ${kv("Entity", esc(o.fund || "Not chosen yet"))}${kv("Campaign", esc(o.campaign || "Not chosen yet"))}${kv("Potential", o.potential ? money(o.potential) : "Not given")}${kv("Notes", esc(o.notes || "None"))}</dl></section>`; /* every field shown, set or not (Carverhill, Dec 13) */
  const noAsk = o.stage === "Cultivation" && !o.asks.some(a => a.status === "Planned" || a.status === "Made") && !(V && V.inline) ? `<div class="empty askempty">No ask yet</div>` /* + Add planned ask is the header's stage button; one button, not two (Carverhill, Dec 12) */ : "";
  const giving = commit + noAsk + asks + nopledge, fund = giving + people;
  const acts = tasksPanel(S.tasks.filter(t => t.oppId === o.id), "Next steps") + meetingsPanel(c) + interactionsPanel(S.interactions.filter(i => i.oppId === o.id || (i.contactId === o.contactId && !i.oppId)).concat(notesOf(n => n.oppId === o.id || (n.contactId === o.contactId && !n.oppId))), true);
  const files = `<div class="empty">No files yet. Files added to this opportunity in the CRM show here.</div>`;
  const hist = historyPanel(x => x.oppId === o.id) || `<section class="panel"><div class="ph"><h2>History</h2></div><div class="empty">Nothing recorded yet.</div></section>`;
  if (wide()) { const tk = curTab(), body = { fundraising: inlineFormHTML() + fund, activities: addBarHTML(c, o) + inlineFormHTML() + acts, files: `<section class="panel">${files}</section>`, history: hist }[tk];
    return topbar("Opportunity") + `<main class="rec">${head}${tabRow(OTABS, tk, "otab")}${body}</main>`; }
  return topbar("Opportunity") + `<main>${head}${giving}${activitiesPanel(c, acts, o)}${people}<section class="panel"><div class="ph"><h2>Files</h2></div>${files}</section>${hist}</main>`;
}
// the guide's saved views for the Opportunities list
// Awaiting my review (guide v1.17): opportunities someone else assigned to the officer and not yet accepted (Path B). The review badge
// in the top row counts this view and opens it. The example data has one (Daniel Reyes, from Luis Ortega); Accept and Decline are in assignPanel.
const awaitingReview = (o) => o.stage !== "Closed" && !!o.assignedBy && !o.acceptedOn;
const quarterOf = (iso) => iso ? iso.slice(0, 4) + "Q" + Math.floor((Number(iso.slice(5, 7)) - 1) / 3) : "";
const OPP_F = {
  open: ["Open", o => o.stage !== "Closed", "My open opportunities"],
  attention: ["Needs attention", o => o.stage !== "Closed" && !!oppAlert(o), "Need attention"],
  review: ["Awaiting my review", awaitingReview, "Awaiting my review"],
  quarter: ["Asks this quarter", o => o.stage !== "Closed" && (o.asks || []).some(a => quarterOf(a.status === "Planned" ? a.plannedDate : a.askedOn || a.plannedDate) === quarterOf(todayISO())), "Asks this quarter"],
  pledges: ["Pledges to record", o => o.stage === "Ask Made" && agreed(latestAsk(o)), "Pledges to record"],
  closed: ["Closed this year", o => o.stage === "Closed" && String(o.closedOn || "").slice(0, 4) === todayISO().slice(0, 4), "Closed this year"],
};
const oppFk = () => OPP_F[S.oFilter] ? S.oFilter : "open";
const oppSearchText = (o) => { const c = contactById(o.contactId), a = latestAsk(o); return [nameOf(c), o.name, o.fund, a && a.fund, a && a.campaign].filter(Boolean).join(" ").toLowerCase(); };
const chipRow = (F, fk, act, list, first, label = "Show") => `<div class="cfilt" role="tablist" aria-label="${label}">${Object.entries(F).map(([k, f]) => `<button type="button" role="tab" aria-selected="${k === fk}" class="${k === fk ? "on" : ""}" data-act2="${act}" data-v="${k}">${f[0]}${k === first ? "" : ` <b>${list.filter(f[1]).length}</b>`}</button>`).join("")}</div>`;
function oppListHTML() {
  const show = S.opps.filter(OPP_F[oppFk()][1]);
  if (!show.length) return `<div class="empty">Nothing here right now.</div>`;
  return STAGES.map(st => { const os = show.filter(o => o.stage === st); if (!os.length) return "";
    return `<div class="lgroup">${st} <span>${os.length}</span></div>` + os.map(o => { const a = latestAsk(o), c = contactById(o.contactId);
      const amt = oppAmountText(o, a);
      return `<div class="row tap" data-opp="${o.id}" data-name="${esc(oppSearchText(o))}"><div class="t"><span class="lnk">${esc(nameOf(c))}</span><div class="s">${amt} · ${esc(o.fund || "")}</div>${nextStep(o) ? `<div class="nextline${nextStep(o).warn ? " warn" : ""}">Next: ${esc(nextStep(o).line)}</div>` : ""}${oppAlert(o) ? `<div style="margin-top:5px">${alertPill(oppAlert(o))}</div>` : ""}</div><span class="chev">${CHEV}</span></div>`; }).join(""); }).join("");
}
// a computer screen (768 px or wider, doc 2 v10) gets tabs in the top row and side-by-side layouts; a phone keeps the phone layout
const WIDE_MQ = window.matchMedia("(min-width: 768px)"), wide = () => WIDE_MQ.matches;
WIDE_MQ.addEventListener("change", () => { try { render(); } catch (e) {} });
function boardScreen() {
  const view = S.oppView || "list";
  const sw = `<div class="seg" role="tablist"><button class="${view === "list" ? "on" : ""}" data-act2="oppview" data-v="list">List</button><button class="${view === "board" ? "on" : ""}" data-act2="oppview" data-v="board">Board</button></div>`;
  const fk = oppFk(), F = OPP_F[fk], top = `<input id="oSearch" class="search" type="search" placeholder="Search opportunities" autocomplete="off">${chipRow(OPP_F, fk, "ofilt", S.opps, "")}`;
  if (view === "list") return topbar("Opportunities") + `<main>${top}<section class="panel"><div class="ph"><h2>${F[2]}</h2>${sw}</div>${oppListHTML()}</section></main>`;
  const show = S.opps.filter(F[1]);
  return topbar("Opportunities") + `<main>${top}
  <section class="panel"><div class="ph"><h2>${F[2]}</h2>${sw}</div>
  <div class="boardwrap"><div class="board">${(fk === "closed" ? ["Closed"] : STAGES.slice(0, 5)).map(s => {
    const os = show.filter(o => o.stage === s);
    return `<div class="col"><h3>${s} <span>${os.length}</span></h3><div style="display:flex;flex-direction:column;gap:6px">${os.map(o => { const a = latestAsk(o);
      const amt = oppAmountText(o, a);
      return `<div class="card ${o.example ? "" : "me"}" data-opp="${o.id}" data-name="${esc(oppSearchText(o))}"><button type="button" class="cmenu" data-cardmenu="${o.id}" aria-label="More for ${esc(o.name)}">•••</button><b>${esc(o.name)}</b><span class="amt">${amt}</span>${alertPill(oppAlert(o))}${(o.via ?? !o.example) ? `<span class="via">${mic(11)} added by voice</span>` : ""}</div>`; }).join("")}</div></div>`;
  }).join("")}</div></div>
  <div class="empty" style="font-size:12.5px">Cards move only when something is recorded. Swipe sideways to see every stage.</div></section></main>`;
}
// a short menu beside its button: the board card ••• menu (guide v1.14) and the opportunity's Actions menu (guide v1.13); items are [label, fn, greyed], null draws a line
const POP_W = 220; /* .cmpop width */
function popMenu(btn, label, items) {
  const h = document.getElementById("modal"), r = btn.getBoundingClientRect();
  h.innerHTML = `<div class="scrim cmscrim" data-helpx="1"><div class="cmpop" role="menu" aria-label="${esc(label)}" style="width:${POP_W}px;top:${Math.round(r.bottom + 4)}px;left:${Math.round(Math.max(8, Math.min(innerWidth - POP_W - 8, r.right - POP_W)))}px">
    ${items.map((it, i) => it ? `<button type="button" class="mitem" role="menuitem" data-pm="${i}"${it[2] ? " disabled" : ""}>${esc(it[0])}</button>` : "<hr>").join("")}</div></div>`;
  h.querySelectorAll("[data-pm]").forEach(b => b.onclick = () => { h.innerHTML = ""; items[b.dataset.pm][1](); });
}
const openOppFrom = (o) => { S.sel.opp = o.id; go("opp"); tellPicked("opp"); }; /* as tapping a board card does (guide.js) */
// money and stage actions stay on the record (guide v1.14); an assignment not yet accepted opens only
function cardMenu(btn) {
  const o = oppById(btn.dataset.cardmenu); if (!o) return; const wait = awaitingReview(o);
  popMenu(btn, o.name, [...activityItems(btn, contactById(o.contactId), o, wait).slice(0, 4) /* no Send email on a card */, null, ["Open opportunity", () => afterNet(null, () => openOppFrom(o))]]);
}
// the opportunity's Actions menu (Carverhill, Dec 11: the previous design's list, always the same items; one that doesn't fit the stage is greyed,
// one the proof of concept doesn't have yet says so). An assignment not yet accepted greys them all: Accept or Decline comes first (guide v1.17)
const backWaits = (o) => !!o.stageBack && o.stageBack.from === o.stage; /* a move back waits for approval until the stage changes another way */
const notYet = (what) => toast(`${what} is not in the proof of concept yet.`);
function oppActions(btn) {
  const o = oppById(btn.dataset.oppactions), c = o && contactById(o.contactId); if (!c) return;
  const wait = awaitingReview(o), open = o.stage !== "Closed" && !wait, fits = (act) => { const t = resolveTarget(act, nameOf(c), { noNameGuard: true }); return !t.error && !t.gate; };
  /* the forms work on the contact's open opportunity, so a closed record greys them all */
  const form = (label, act, ok = fits(act)) => [label, () => openForm(act, c.id, o.id), !(open && ok)], later = (label, ok) => [label, () => notYet(label.replace(/…$/, "")), !ok];
  popMenu(btn, `Actions for ${o.name}`, [form("Add ask", "plan"), form("Record pledge", "pledge"), form("Record gift", "gift"), null,
    ...activityItems(btn, c, o, !open) /* a note also goes on a closed opportunity */, form("Add participant", "participant", true), null,
    form("Move stage back…", "stageBack", STAGES.indexOf(o.stage) >= STAGES.indexOf("Ask Planning") && !backWaits(o)), form("Close as lost…", "closeLost", true),
    ["Reopen…", () => openForm("reopen", c.id, o.id), o.closed !== "Lost" || !!openOpp(c.id)] /* the same test as resolveTarget's reopen */, later("New opportunity from this one", o.stage === "Closed")]);
}
const taskWhere = (t) => { const o = t.oppId && oppById(t.oppId); return o ? o.name : nameOf(contactById(t.contactId)); };
/* ---------- task statuses: To do, In progress, Waiting, Done (SpiceCRM: Not Started, In Progress, Pending Input, Completed) ---------- */
const TSTAT = TASK_STATUS; /* lists.js */
const taskStatus = (t) => t.done ? "done" : (t.status || "todo");
function setTaskStatus(t, st, until) {
  const before = { done: t.done, status: t.status, due: t.due, doneOn: t.doneOn };
  t.done = st === "done"; t.status = st; t.doneOn = st === "done" ? todayISO() : null;
  if (st === "waiting" && until) t.due = until;
  save(); render(); return () => { Object.assign(t, before); save(); render(); };
}
const checkSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
// A task that opens a field on a record shows the field and its value now as a chip (Carverhill, Oct 28); the task text is plain and tappable too
const FORM_IC = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="2" y="2" width="9" height="12" rx="1.5"/><path d="M4.5 6h4M4.5 9h2.5"/><path d="M12.8 7.2l1.6 1.6L10 13.2H8.4v-1.6z"/></svg>';
const PEN = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M11.5 2.5l2 2L6 12H4v-2z"/><path d="M2 14h12"/></svg>';
function fieldChip(t) {
  const o = oppById(t.oppId), a = o && latestAsk(o), v = !a || a.status === "Made" ? "Awaiting" : a.status;
  return `<button type="button" class="fchip" data-form="response" data-cid="${t.contactId}" data-item="${t.oppId}" aria-label="Response: ${esc(v)}. Record the response">${FORM_IC}Response: <b>${esc(v)}</b> ${CHEV}</button>`;
}
const taskWhen = (t, st) => st === "done" ? "Done" + (t.doneOn ? " " + fmtDate(t.doneOn) : "") : st === "waiting" ? (t.due ? "Check back " + fmtDate(t.due) : "Waiting") : t.due ? "Due " + fmtDate(t.due) : "No due date";
const taskText = (t) => askCheckTask(t) ? `<span class="ftext" data-form="response" data-cid="${t.contactId}" data-item="${t.oppId}" role="button" tabindex="0">${esc(t.text)}</span>` : esc(t.text);
const taskKey = (t) => esc((t.text + " " + nameOf(contactById(t.contactId)) + " " + taskWhere(t)).toLowerCase());
const taskCheck = (t, st) => `<button type="button" class="tcheck${st === "done" ? " on" : ""}" data-tk-done="${t.id}" aria-label="${st === "done" ? "Mark not done" : "Mark done"}">${st === "done" ? checkSvg : ""}</button>`;
const taskStat = (t, st) => `<button type="button" class="tstat s-${st}" data-tk-stat="${t.id}" aria-label="Status: ${TSTAT[st]}. Change">${TSTAT[st]}<svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>`;
const taskPen = (t) => `<button type="button" class="rowedit inl pen" data-form="editTask" data-cid="${t.contactId}" data-item="${t.id}" aria-label="Edit task" title="Edit task">${PEN}</button>`;
// a computer: one table row per task (doc 2: lists as tables with columns)
function taskTr(t) {
  const st = taskStatus(t), al = taskAlert(t);
  return `<tr class="ttr${st === "done" ? " isdone" : ""}" data-tid="${t.id}" data-name="${taskKey(t)}"><td class="tc">${taskCheck(t, st)}</td><td><span class="ttext">${taskText(t)}</span>${askCheckTask(t) ? fieldChip(t) : ""}</td>
    <td>${esc(taskWhere(t))}</td><td>${al ? alertPill(al) + " " : ""}${taskWhen(t, st)}</td><td>${taskStat(t, st)}</td><td>${st === "done" ? "" : taskPen(t)}</td></tr>`;
}
function taskRow(t, showWhere) {
  const st = taskStatus(t), al = taskAlert(t);
  return `<div class="trow${st === "done" ? " isdone" : ""}" data-tid="${t.id}" data-name="${taskKey(t)}"><div class="tacts"><button type="button" class="ta-wait" data-tk-wait="${t.id}">Waiting</button><button type="button" class="ta-done" data-tk-done="${t.id}">Done</button></div>
    <div class="row tmain">${taskCheck(t, st)}
    <div class="t">${alertPill(al)}<div class="ttext${al ? " na-do" : ""}">${taskText(t)}</div>${askCheckTask(t) ? fieldChip(t) : ""}<div class="s">${taskWhen(t, st)}${showWhere ? " · " + esc(taskWhere(t)) : t.oppId ? " · on the opportunity" : ""}${st === "done" ? "" : " · " + taskPen(t)}</div></div>
    ${taskStat(t, st)}</div></div>`;
}
// Create opportunity tapped for a contact who isn't ready: list what must be true, ticked or not, and what's left to do
function oppGate(c) {
  const h = document.getElementById("modal"), ch = oppChecks(c), canRate = !c.capacity;
  h.innerHTML = `<div class="scrim center" data-helpx="1"><div class="wmodal hmodal" role="dialog" aria-modal="true" aria-labelledby="ogTitle">
    ${HELP_X}
    <h2 id="ogTitle">${esc(c.first)} isn't ready for an opportunity yet</h2>
    <p class="wl-hint">You can create an opportunity for a contact only when all of these are true:</p>
    <ul class="gate">${ch.map(x => `<li class="${x.ok ? "yes" : "no"}"><span class="gk" aria-hidden="true">${x.ok ? "✓" : "!"}</span><span>${esc(x.need)}<small>${x.ok ? esc(x.now) : "To do: " + esc(x.todo)}</small></span></li>`).join("")}</ul>
    ${canRate ? `<button type="button" class="btn blue" id="ogRate">Set capacity rating</button>` : ""}
    <button type="button" class="btn quiet" data-helpx="1">${canRate ? "Not now" : "Close"}</button></div></div>`;
  const b = document.getElementById("ogRate"); if (b) b.onclick = () => ratingPicker(c, true);
  if (G.live) guide(`The officer tapped Create opportunity for ${nameOf(c)}, but they aren't ready: ${ch.filter(x => !x.ok).map(x => x.todo).join(" ")} The screen lists what's needed. If they ask, explain it, and offer set_capacity_rating if the rating is what's missing.`);
}
function ratingPicker(c, thenOpp) {
  const h = document.getElementById("modal");
  h.innerHTML = `<div class="scrim center" data-helpx="1"><div class="wmodal hmodal" role="dialog" aria-modal="true" aria-labelledby="rtTitle">
    ${HELP_X}
    <h2 id="rtTitle">Capacity rating</h2><p class="wl-hint">How much could ${esc(nameOf(c))} give?</p>
    <div class="tsopts">${Object.entries(CAPACITY).map(([k, v]) => `<button type="button" class="tsopt${k === c.capacity ? " cur" : ""}" data-rt="${k}">${k} · ${esc(v)}${k === c.capacity ? '<span class="tscur">Current</span>' : ""}</button>`).join("")}</div></div></div>`;
  h.querySelectorAll("[data-rt]").forEach(b => b.onclick = () => {
    const k = b.dataset.rt; h.innerHTML = "";
    if (k !== c.capacity) { c.capacity = k; log(`Capacity rated ${k} (${CAPACITY[k]})`, { contactId: c.id }, false);
      const n = !thenOpp && S.screen === "contact" && !openOpp(c.id) && journeyNext(c); G.whatNext = n ? { saved: `Capacity rated ${k}`, screen: S.screen } : null;
      save(); render(); }
    toast(`${nameOf(c)}: capacity ${k} · ${CAPACITY[k]}`);
    if (thenOpp) openForm("opportunity", c.id);
  });
}
document.addEventListener("click", (e) => { const r = e.target.closest("[data-rate]"); if (!r) return; const c = contactById(r.dataset.rate); if (c) ratingPicker(c, false); });
function statusPicker(t, pickWaiting) {
  const h = document.getElementById("modal"), st = taskStatus(t), dflt = t.due && t.due > todayISO() && st === "waiting" ? t.due : addDays(todayISO(), 7);
  h.innerHTML = `<div class="scrim center" data-helpx="1"><div class="wmodal hmodal" role="dialog" aria-modal="true" aria-labelledby="tsTitle">
    ${HELP_X}
    <h2 id="tsTitle">Task status</h2><p class="wl-hint">${esc(t.text)}</p>
    <div class="tsopts">${Object.keys(TSTAT).map(k => `<button type="button" class="tsopt${k === st ? " cur" : ""}" data-ts="${k}"><span class="tdot s-${k}"></span>${TSTAT[k]}${k === st ? '<span class="tscur">Current</span>' : ""}</button>`).join("")}</div>
    <div class="tswait" ${pickWaiting ? "" : "hidden"}><label class="wl-name">Check back on<input type="date" id="tsUntil" value="${dflt}" min="${todayISO()}"></label><button type="button" class="btn blue" id="tsWaitGo">Save as Waiting</button></div></div></div>`;
  const set = (k, until) => { h.innerHTML = ""; afterNet(null, () => { const undo = setTaskStatus(t, k, until); toast(`${k === "waiting" ? "Waiting until " + fmtDate(until) : TSTAT[k]}: ${t.text}`, undo); }); };
  h.querySelectorAll("[data-ts]").forEach(b => b.onclick = () => { const k = b.dataset.ts; if (k === "waiting") { h.querySelector(".tswait").hidden = false; document.getElementById("tsUntil").focus(); return; } set(k); });
  document.getElementById("tsWaitGo").onclick = () => set("waiting", document.getElementById("tsUntil").value || addDays(todayISO(), 7));
}
document.addEventListener("click", (e) => {
  const d = e.target.closest("[data-tk-done]"), w = e.target.closest("[data-tk-wait]"), s2 = e.target.closest("[data-tk-stat]");
  const el = d || w || s2; if (!el) return; e.stopPropagation();
  const t = S.tasks.find(k => k.id === (el.dataset.tkDone || el.dataset.tkWait || el.dataset.tkStat)); if (!t) return;
  if (d) afterNet(d, () => { const was = taskStatus(t); const undo = setTaskStatus(t, was === "done" ? "todo" : "done"); toast(was === "done" ? "Back on your list" : "Done: " + t.text, undo); });
  else if (w) statusPicker(t, true); else statusPicker(t, false);
}, true);
// swipe left on a task to show Waiting and Done, as in Apple's Reminders
(() => { let row = null, x0 = 0, y0 = 0, dx = 0, sw = false;
  const close = (except) => document.querySelectorAll(".trow.open").forEach(r => { if (r !== except) { r.classList.remove("open"); r.querySelector(".tmain").style.transform = ""; } });
  document.addEventListener("touchstart", (e) => { const r = e.target.closest(".trow"); if (!r || e.target.closest(".tacts")) { if (!r) close(); return; } row = r; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; sw = false; close(r); }, { passive: true });
  document.addEventListener("touchmove", (e) => { if (!row) return; const mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
    if (!sw && Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(my)) sw = true; if (!sw) return;
    dx = Math.max(-170, Math.min(0, mx + (row.classList.contains("open") ? -160 : 0))); const m = row.querySelector(".tmain"); m.style.transition = "none"; m.style.transform = `translateX(${dx}px)`; }, { passive: true });
  document.addEventListener("touchend", () => { if (!row) return; const m = row.querySelector(".tmain"); m.style.transition = ""; if (sw) { const open = dx < -60; row.classList.toggle("open", open); m.style.transform = open ? "translateX(-160px)" : ""; } row = null; });
})();
function tasksPanel(list, label) {
  const open = list.filter(t => !t.done).sort((x, y) => (x.due || "9999").localeCompare(y.due || "9999"));
  return `<section class="panel"><div class="ph"><h2>${label}</h2><span class="meta">${open.length} open</span></div>${open.length ? open.map(t => taskRow(t, false)).join("") : `<div class="empty">No open tasks.</div>`}</section>`;
}
