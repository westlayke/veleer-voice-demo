// Voice fix plan v1.5.2 (Kip's gate AB1 on 3d5a6f0, Dec 17 2026 8:35 PM ET): a yes that says the read-back's own words back is a yes, in both modes;
// a yes with a change word or words the read-back doesn't have is still a change.
module.exports = ({ test, ok, signIn }) => {
  test("v1.5.2 (Kip AB1): \"Yes, move him to Cultivation.\" over the Cultivation read-back is a yes; changes stay changes", async (p) => {
    await signIn(p);
    const r = await p.evaluate(() => { G.forced = null; G.lastLine = null;
      G.lastBot = "Move James to Cultivation? That means you, as the gift officer, believe they're ready to be pursued for a gift. Yes to save, or no to change something?";
      const a = ["Yes, move him to Cultivation.", "Yes, move James to cultivation please.", "Yes, change something.", "Yes, defer him instead.", "Yes, but move him next month.", "Yes, move him to Ask Planning."].map(t => readTurn(t));
      G.lastBot = "Task for Ruth Abernathy: Send the agenda, due Dec 30. Yes to save, or no to change something?";
      const b = ["Yes, send the agenda.", "Yes, change the date to Friday."].map(t => readTurn(t));
      G.lastBot = "The amount is $5,000. Yes to save, or no to change something?"; const c = readTurn("Yes, the amount is 6000."); G.lastBot = "Move James from Cultivation to Stewardship? Yes to save, or no to change something?"; const d = readTurn("Yes, move him to Cultivation.");
      return a.concat(b, [c, d]).join(); });
    ok(r === "yes,yes,no,correction,correction,correction,yes,correction,correction,correction", "readings: " + r);
  });
};
