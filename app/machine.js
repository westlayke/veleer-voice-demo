// The voice core's one state machine (Carverhill, Oct 31 2026: "Go for phase 1"; Nov 1: phases 2 to 4 on a second page beside the old flags, then,
// on his "Go" to step 3, the app's one truth on the main page). Loaded after the app's own files, it keeps one picture in five parallel parts: the
// line, the officer, Ara, the form and the one check waiting on Ara; and, since Dec 13 (Carverhill's "Yes" to one state for who has the floor and
// what is still unanswered), the floor and the open question.
// The app sends every event itself (smSend: a line opened, ended, went down, a line test; a reply asked for, started, sounding, done, played out;
// the officer's speech started, stopped, words in; a form opened, closed, saved, read back, its optional questions; a check started or ended), and
// reads the picture only through the readers this file sets: lineState(), araState(), downAt(), officerState(), formState(), checkNow() (voiceline.js).
// The check part also ends a check by itself when the officer speaks (the kinds CHECK_RULES says), the form changes, the line drops, the call ends or
// Ara has used the worded replies CHECK_RULES allows (the app's own forced lines, dropped doubles and cancelled replies don't count): the app
// sees it through checkNow(), with the reason logged. window.__sm carries the events, the transitions and the checks it ended, for the harnesses.
(function () {
  if (typeof XState === "undefined") throw new Error("preview/vendor/xstate-5.33.3.umd.min.js didn't load: the voice core can't run without its state machine");
  const { createMachine, createActor, assign } = XState;
  const SM = window.__sm = { ended: {}, transitions: 0, log: [], events: [] }; /* ended: checks the machine ended itself, by kind and reason */ /* events: the last 200 the app sent, for the harnesses */
  /* the facts the parts read: the officer's last words and when their speech started, when the line went down, the replies started */
  const facts = SM.facts = { lastWords: null, speechAt: 0, downAt: 0, respN: 0, fate: {}, heardResp: 0, cutAgain: null }; /* respN: replies started, so a check armed mid-reply doesn't count that reply */
  /* fate: what became of each reply (by G.respSeq): "app" the app's own line, "over" Ara's reply over it (held, then dropped unless it is the app's line);
     heardResp: the last reply whose sound played (only such a reply moves the talk on); cutAgain: the words of the cut-off app line already said again */
  const END_WHY = { SPEECH_START: "the officer spoke", LINE_DROP: "the line dropped", CALL_END: "the call ended", FORM_OPEN: "the form changed", FORM_CLOSED: "the form closed", FORM_SAVED: "the form was saved", ARA_DONE: "Ara's replies were used up" }; /* why the machine ended a check, by the event */
  const FLOOR_HOLD_MS = 30000; /* the longest a moment the app answers itself holds the floor */
  const TICK_MS = 250, ASKED_MAX_MS = 10000, REFUSED_MS = 6000, NEXT_STEP_MS = 120000, NO_LIMIT_MS = 24 * 3600e3; /* NO_LIMIT_MS: a check kind with no time limit in CHECK_RULES */

  /* ---------- the machine ---------- */
  const countsReply = ({ context, event }) => !!event.words && !!context.check && context.check.respN !== facts.respN;
  const machine = createMachine({
    id: "voice", type: "parallel",
    context: { check: null, question: null, floor: null }, /* floor: why the app holds it ({ why, at }: "line", its own line, while it plays; else a moment it answers itself, "undo" or "ending") */
    states: {
      /* the line: the call's first line is "opening"; a line that ended leaves "reconnecting" until a new one opens; "down" once the phone has said so */
      line: { initial: "ended", states: {
        ended: { on: { CALL_START: "opening" } },
        opening: { on: { LINE_UP: "connected", LINE_DROP: "reconnecting", CALL_END: "ended" } },
        reconnecting: { on: { LINE_UP: "connected", LINE_DOWN: "down", CALL_END: "ended" } },
        connected: { on: { LINE_DROP: "reconnecting", TEST_START: "testing", CALL_END: "ended" } },
        testing: { on: { TEST_END: "connected", LINE_DROP: "reconnecting", CALL_END: "ended" } },
        down: { entry: () => { facts.downAt = Date.now(); }, exit: () => { facts.downAt = 0; }, on: { LINE_UP: "connected", CALL_END: "ended" } } } },
      officer: { initial: "silent", states: {
        silent: { on: { SPEECH_START: "speaking", WORDS: "said" } },
        /* words can arrive while the officer is still talking (real Grok sends growing transcripts): they stay "speaking" until the speech stops */
        speaking: { on: { SPEECH_STOP: [{ target: "said", guard: () => facts.lastWords && facts.lastWords.at >= facts.speechAt }, { target: "silent" }], LINE_DROP: "uncertain", CALL_END: "silent" } },
        said: { on: { SPEECH_START: "speaking", ARA_STARTED: "silent", ARA_ASKED: "silent", CALL_END: "silent" } },
        uncertain: { on: { SPEECH_START: "speaking", WORDS: "said", ARA_STARTED: "silent", CALL_END: "silent" } } } },
      /* Ara: a reply is open from response.created to response.done ("generating", then "playing" once its sound arrives); "draining" is a finished
         reply whose sound is still playing on the phone; "asked" is a request not yet answered, given up after ASKED_MAX_MS; "busy" is the service refusing a
         request because a reply the app never saw start is running, taken as over after REFUSED_MS. A drop or the end of the call clears her */
      ara: { initial: "idle", states: {
        idle: { on: { ARA_ASKED: "asked", ARA_STARTED: "generating", ARA_SOUND: "playing", ARA_REFUSED: "busy" } },
        asked: { after: { [ASKED_MAX_MS]: "idle" }, on: { ARA_STARTED: "generating", ARA_SOUND: "playing", ARA_DONE: "idle", ARA_REFUSED: "busy", LINE_DROP: "idle", CALL_END: "idle" } },
        busy: { after: { [REFUSED_MS]: "idle" }, on: { ARA_STARTED: "generating", ARA_SOUND: "playing", ARA_DONE: "idle", LINE_DROP: "idle", CALL_END: "idle" } },
        generating: { on: { ARA_SOUND: "playing", ARA_DONE: [{ target: "draining", guard: "audioLeft" }, { target: "idle" }], LINE_DROP: "idle", CALL_END: "idle" } },
        playing: { on: { ARA_DONE: [{ target: "draining", guard: "audioLeft" }, { target: "idle" }], LINE_DROP: "idle", CALL_END: "idle" } },
        draining: { on: { ARA_PLAYED: "idle", ARA_STARTED: "generating", ARA_ASKED: "asked", ARA_REFUSED: "busy", LINE_DROP: "idle", CALL_END: "idle" } } } },
      form: { initial: "none", states: {
        none: { on: { FORM_OPEN: "asking", FORM_READBACK: "readback" } },
        asking: { on: { FORM_READBACK: "readback", FORM_OPTIONAL: "optional", FORM_SAVED: "saved", FORM_CLOSED: "none", FORM_OPEN: "asking" } },
        optional: { on: { FORM_READBACK: "readback", FORM_ASKING: "asking", FORM_SAVED: "saved", FORM_CLOSED: "none", FORM_OPEN: "asking" } },
        readback: { on: { FORM_ASKING: "asking", FORM_OPTIONAL: "optional", FORM_SAVED: "saved", FORM_CLOSED: "none", FORM_OPEN: "asking" } },
        saved: { after: { [NEXT_STEP_MS]: "none" }, on: { FORM_OPEN: "asking", FORM_READBACK: "readback", FORM_CLOSED: "none" } } } }, /* a saved form's next-step offer is over two minutes after the save */
      check: { initial: "none", states: {
        none: { on: { CHECK_START: { target: "waiting", actions: "startCheck" } } },
        /* one check at a time: a new one replaces the old; it ends when the officer speaks, the form changes, the line drops, its kind's time
           limit passes (restarted by the app's nudge), or Ara has replied as often as that kind allows (the app's own pass/fail decides earlier, through CHECK_END) */
        waiting: { after: { stale: { target: "none", actions: ["machineEnd", "endCheck"] } }, on: {
          CHECK_START: { target: "waiting", reenter: true, actions: "startCheck" }, CHECK_END: { target: "none", actions: "endCheck" }, CHECK_NUDGED: { target: "waiting", reenter: true },
          SPEECH_START: { target: "none", actions: ["machineEnd", "endCheck"], guard: "spokenEnds" }, LINE_DROP: { target: "none", actions: ["machineEnd", "endCheck"] }, CALL_END: { target: "none", actions: ["machineEnd", "endCheck"] },
          FORM_OPEN: { target: "none", actions: ["machineEnd", "endCheck"], guard: "formChanged" }, FORM_CLOSED: { target: "none", actions: ["machineEnd", "endCheck"], guard: "formChanged" }, FORM_SAVED: { target: "none", actions: ["machineEnd", "endCheck"], guard: "formChanged" },
          ARA_DONE: [{ target: "none", actions: ["machineEnd", "endCheck"], guard: "repliesUsed" }, { actions: "countReply", guard: "countsReply" }] } } } },
      /* the floor (one voice at a time, Dec 13; one owner, Dec 16 plan v1.1 item 3): the app's own line holds it from the moment it is confirmed as the app's (APP_LINE) until the officer
         speaks, a line of Ara's is heard after it (FLOOR_FREE) or the call ends (a soundless line's hold lasts over a drop). heard.js floorHeld adds how long it holds: while its
         sound plays, or a soundless line until it is judged */
      floor: { initial: "free", states: {
        free: { entry: "freeFloor", on: { APP_LINE: { target: "app", actions: "holdFloor" }, FLOOR_OWN: { target: "app", actions: "holdFloor" } } },
        app: { after: { [FLOOR_HOLD_MS]: "free" }, on: { APP_LINE: { target: "app", reenter: true, actions: "holdFloor" }, FLOOR_OWN: { target: "app", reenter: true, actions: "holdFloor" },
          FLOOR_FREE: { target: "free", guard: ({ context }) => !context.floor || context.floor.why === "line" }, /* Ara's own line doesn't end a moment the app owns */
          SPEECH_START: { target: "free", guard: ({ context }) => !context.floor || context.floor.why !== "ending" }, /* after the goodbye nothing more is said (v1.2 item 4) */
          CALL_END: "free", CALL_START: "free",
          ...Object.fromEntries(["FORM_SAVED", "FORM_CLOSED", "WORDS"].map(e => [e, { target: "free", guard: ({ context }) => !!context.floor && context.floor.why === "question" && (e !== "WORDS" || speechAt() >= context.floor.at || Date.now() - context.floor.at > 2000) /* words heard after the hold began, not the late transcript of the request it answers */ }])) } } } }, /* a form question's hold ends with its form */
      /* the question still waiting on the officer's yes or no (heard.js: talked over, or heard to its end with no form open): it ends when answered or
         given up (Q_CLOSE), when a form opens, closes or is saved (a form came since it was asked: tap saves that open no form too), after OPEN_Q_MAX_MS or with the call */
      question: { initial: "none", states: {
        none: { on: { Q_OPEN: { target: "open", actions: "openQuestion" } } },
        open: { after: { [OPEN_Q_MAX_MS]: { target: "none", actions: "closeQuestion" } }, on: {
          Q_OPEN: { target: "open", reenter: true, actions: "openQuestion" }, Q_HEARD: { actions: "questionHeard" }, Q_ASKED: { actions: "questionAsked" },
          Q_CLOSE: { target: "none", actions: "closeQuestion" }, FORM_OPEN: { target: "none", actions: "closeQuestion" },
          FORM_CLOSED: { target: "none", actions: "closeQuestion" }, FORM_SAVED: { target: "none", actions: "closeQuestion" },
          CALL_END: { target: "none", actions: "closeQuestion" }, CALL_START: { target: "none", actions: "closeQuestion" } } } } }
    },
  }, {
    actions: {
      startCheck: assign({ check: ({ event }) => ({ kind: event.kind, data: event.data || null, at: Date.now(), replies: 0, form: event.form, respN: facts.respN }) }),
      endCheck: assign({ check: null }),
      /* the machine ended the check itself, with the reason logged: a stand-down for the officer's speech or a form change in the app's own
         wording (the reports count "stands down"), a drop or the call's end in the voice log only; a check the app ends first (its pass or fail,
         through CHECK_END) never gets here */
      machineEnd: ({ context, event }) => { const c = context.check; if (!c) return; const why = END_WHY[event.type] || (/^xstate\.after/.test(event.type) ? "its time limit passed" : event.type), k = `${c.kind}: ${why}`; SM.ended[k] = (SM.ended[k] || 0) + 1;
        if (event.type === "LINE_DROP" || event.type === "CALL_END") { vlog(`check ${c.kind} ended: ${why}`); return; }
        const standDown = event.type === "SPEECH_START" ? "The officer spoke" : c.kind === "ctxWatch" && /^FORM_/.test(event.type) ? why.charAt(0).toUpperCase() + why.slice(1) : "";
        act("step", standDown ? `${standDown}: the ask for ${c.kind === "nudge" ? "the tool call" : "where we were"} stands down` : `check ${c.kind} ended by the machine: ${why}`); },
      countReply: assign({ check: ({ context }) => context.check ? Object.assign({}, context.check, { replies: context.check.replies + 1 }) : null }),
      openQuestion: assign({ question: ({ event }) => Object.assign({ at: Date.now(), asks: 0, askedAt: 0, heard: false }, event.q) }),
      closeQuestion: assign({ question: null }),
      holdFloor: assign({ floor: ({ context, event }) => { const f = context.floor; return event.type === "APP_LINE" && f && f.why !== "line" ? f : { why: event.why || "line", at: Date.now() }; } }), /* the app's own line inside a moment it owns keeps the moment's hold */
      freeFloor: assign({ floor: null }),
      questionHeard: assign({ question: ({ context }) => context.question && Object.assign({}, context.question, { heard: true }) }),
      questionAsked: assign({ question: ({ context }) => context.question && Object.assign({}, context.question, { asks: context.question.asks + 1, askedAt: Date.now() }) })
    },
    delays: { stale: ({ context }) => context.check && checkRule(context.check.kind).maxMs || NO_LIMIT_MS },
    guards: {
      formChanged: ({ context, event }) => !!context.check && (event.form || "") !== context.check.form,
      spokenEnds: ({ context }) => !!context.check && checkRule(context.check.kind).onSpeech, /* a yes/no or say check waits for the officer's words, not the sound */
      countsReply, /* a worded reply, not the one the check was armed in (the app skips it too) */
      repliesUsed: (a) => countsReply(a) && a.context.check.replies >= checkRule(a.context.check.kind).asks, /* this reply is one past the app's own asks: the app decides, this is the net */
      audioLeft: () => playingLeft() > 0
    }
  });
  const actor = createActor(machine); actor.start();
  let last = JSON.stringify(actor.getSnapshot().value);
  actor.subscribe(s => { const v = JSON.stringify(s.value); if (v !== last) { SM.transitions++; last = v; } });
  const send = (type, extra) => { SM.events.push(Date.now() + " " + type); if (SM.events.length > 200) SM.events.shift();
    if (type === "SPEECH_START") facts.speechAt = Date.now(); else if (type === "ARA_STARTED") facts.respN++; else if (type === "WORDS") facts.lastWords = { text: extra && extra.text || "", at: Date.now() };
    else if (type === "REPLY_FATE") { facts.fate[extra.seq] = extra.fate; delete facts.fate[extra.seq - 50]; } else if (type === "REPLY_HEARD") facts.heardResp = extra.seq;
    else if (type === "CUT_SAID") facts.cutAgain = extra.line; else if (type === "CALL_START") { facts.fate = {}; facts.heardResp = 0; facts.cutAgain = null; }
    try { actor.send(Object.assign({ type }, extra || {})); } catch (e) { note("send failed: " + e.message); } };
  const state = () => actor.getSnapshot().value;
  SM.state = state; SM.send = send; SM.machine = machine;
  function note(text) { SM.log.push(Date.now() + " " + text); if (SM.log.length > 400) SM.log.shift(); }

  /* ---------- the readers the app uses (declared in voiceline.js) ---------- */
  smSend = send;
  lineState = () => state().line;
  araState = () => state().ara;
  downAt = () => facts.downAt;
  officerState = () => state().officer;
  formState = () => state().form;
  floorState = () => state().floor;
  floorWhy = () => state().floor === "app" ? actor.getSnapshot().context.floor : null;
  questionNow = () => actor.getSnapshot().context.question;
  replyFate = (n) => facts.fate[n == null ? G.respSeq : n] || "";
  heardResp = () => facts.heardResp;
  cutSaid = () => facts.cutAgain;
  checkNow = (kind) => { const c = actor.getSnapshot().context.check; return state().check !== "none" && c && (!kind || c.kind === kind) ? c.data : null; };
  /* a source whose onended never fires: the drain is over when nothing is left to play */
  setInterval(() => { try { if (state().ara === "draining" && !(playingLeft() > 0)) send("ARA_PLAYED"); } catch (e) { note("tick failed: " + e.message); } }, TICK_MS);
  note("state machine started (XState " + (XState.VERSION || "5.33.3") + ")");
})();
