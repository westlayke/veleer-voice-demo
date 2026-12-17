// What ran and the two headline counts besides asks, shared by the Patient Pat and Real Ara reports (Kip, Dec 16 2026, approved by Carverhill):
// every report opens with its inputs and commit, and headlines lines said twice and silent give-ups (the app stopped asking and nobody spoke)
const GIVE_UPS = [["where we were", /the app stops asking and says nothing/], ["after a nudge", /after one nudge \(.*\): waiting for the officer/]];
const giveUpRows = (texts) => texts.filter(t => GIVE_UPS.some(([, re]) => re.test(t)));
function giveUps(texts) { const by = {}; GIVE_UPS.forEach(([k, re]) => { by[k] = texts.filter(t => re.test(t)).length; }); return by; }
function runInputs(extra) {
  const e = process.env;
  return Object.assign({ scripted: e.SCRIPTED || "all", thinking: e.THINKING || "careful", page: e.PAGE || "preview-flow.html" }, extra,
    { commit: (e.GITHUB_SHA || "").slice(0, 7) || "local", run: e.GITHUB_RUN_ID ? `https://github.com/${e.GITHUB_REPOSITORY}/actions/runs/${e.GITHUB_RUN_ID}` : "" });
}
const inputsLine = (inp) => "Inputs: " + Object.entries(inp || {}).filter(([, v]) => v !== "" && v != null).map(([k, v]) => `${k} ${v}`).join(", ") + ".";
function headline(twice, by) {
  const n = Object.values(by).reduce((a, b) => a + b, 0);
  return `**Lines said twice: ${twice}. Silent give-ups: ${n}** (${Object.entries(by).map(([k, v]) => `${k} ${v}`).join(", ")}).`;
}
module.exports = { giveUpRows, giveUps, runInputs, inputsLine, headline };
