# Voice fix plan v1.6.8: Kay's three bugs from the Jacqueline preview sessions (Dec 19, 2026)

Status: plan only, not built. After v1.6.7. Sessions f9f545d1-mxtfst04 and f9f545d1-mxtfzb2f (Dec 18, 3:24-3:31 PM ET, None mode).

## 1. Capacity E -> B silently dropped (mxtfst04, 20:26:01-20:26:14Z)
- "E" filled capacity; the app asked "Save it, or add the optional details first?". "I meant E." -> Ara: "Yes, E is what's there." Then "No, I meant B as in boy." -> Ara called optional_fields step start (said "Updating to B."), the app took it as "add the details" and asked for the mobile. The rating stayed E and was saved as E.
- Cause: at the save-or-details question (saveOrOptAnswer, voiceforms.js:153) and in optional-field answers, the officer's words are read only as save / details / move-on. A correction of a field already on the form ("I meant B", "change it to B", "no, B") is not looked for, and Ara's claim "Updating to B." is not checked against the form.
- Fix (shared, voiceforms.js; behind window.__fixSaid, off by default): before the save-or-details and optional-answer rules, a correction lead (I meant / no, it's / change it to / make it) with a value that a filled field's own matcher takes (fieldEvidence: capacity via capFromWords, amounts, dates, names) updates that field on the draft, and the app re-asks the open question ("Rating B is on the form. Save it, or add the optional details first?"). Same rule in every form, not capacity alone.
- Check: "No, I meant B as in boy." at the save-or-details question -> capacity B, question asked again; "No, just save it" still saves; "I meant E" with E on the form changes nothing.

## 2. Stale read-back after Save task + iOS mic reconnect (mxtfst04, 20:28:46-20:29:02Z)
- "Yes" saved the task (20:28:51); the save line "Task added for Kimberly..." was handed to Ara (None) but the phone had paused the mic, the line went quiet and reconnected (20:28:55). Ara was asked to say where we were from her last heard line, which was the task read-back: she said "New task for Kimberly Florence... Yes to save, or no to change something?" for a task already saved.
- Cause: the reconnect (voiceline.js:433) only treats G.pendingForce as "the line the old line never started". In None the save line is handed (G.handed), not forced, so it is missed, and lastQuestion() falls back to the last heard line.
- Fix (shared, voiceline.js reconnect; behind the same toggle as the scripted path would be: window.__handedBack, off by default): a handed line still unsaid (handedFresh()) counts as the line the old line never started, so the reconnect brings back the save line ("Task added for Kimberly...") and never a read-back of a saved form. Also: lastQuestion() never offers a read-back of a form saved since.
- Check: None, save by yes, line drops before the handed save line is said -> the reconnect guidance carries "Task added", not "Yes to save".

## 3. Leaked FAQ guidance ("It isn't covered in this proof of concept and offer to pass it to team", mxtfzb2f 20:30:50Z)
- Cause: the FAQ tool's say text (aratools.js:129-130) is guidance written as a sentence fragment ("say it isn't covered ... and offer to pass it to the project team"); Ara read part of it aloud.
- Already built as half of __toolSay (6a, NOT_COVERED_SAY "in your own words..."), which Kip kept OFF on Dec 18 only because its other half (show_list stageOnly note) overstated "ready to move to Ask Planning".
- Fix: split the FAQ wording out of __toolSay into its own toggle window.__faqSay (off by default); __toolSay keeps only the show_list part. No new wording.
- Check: 40-v162 commit 6 split into the two toggles.

## A/B (one change, one path each, separate commits)
- Bug 1: a flow that corrects a filled field at the save-or-details question (Kip's contact flow with "No, I meant B"), 3 OFF vs 3 ON.
- Bug 2: None save by yes with a line drop before the save line (harness drop), 3 OFF vs 3 ON.
- Bug 3: an uncovered FAQ question, 3 OFF vs 3 ON.
