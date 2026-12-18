// Citizens VCRM demo: audio measurements for call reviews (Carverhill, Dec 16 2026, borrowed from the Grok "debug-voice" skill).
// One module that the mic and the speaker both feed. It logs one row per line Ara says (time to first sound, how long it played, the largest
// gap between chunks, underruns and drain), with the officer's mic levels since her last line, and a row when talking over her drops audio.
// Every hook is wrapped: a measurement never throws into the voice path. Rows read "Audio: ..." in the activity log.
const UNDERRUN_MIN_MS = 40;               // the speaker ran dry for at least this long in the middle of a line
const BARGE_LOG_MIN_S = 0.3;              // talking over Ara is logged when at least this much of her audio was dropped
const audioSafe = (fn) => (...a) => { try { return fn(...a); } catch (e) { vlog("audio stats: " + (e && e.message)); } };
// the officer's mic: level of each chunk heard while Ara is quiet (voice.js onPcm), folded into one loudest and average per turn, never logged per chunk
const statMic = audioSafe((lvl) => { const t = G.micTurn = G.micTurn || { max: 0, sum: 0, n: 0 }; t.max = Math.max(t.max, lvl); if (lvl > SPEAK_RMS) { t.sum += lvl; t.n++; } }); /* the average is over speech only, so silence doesn't hide it */
// one reply of Ara's: started (response.created), each audio chunk as it is queued (voice.js playPcm), finished (response.done)
const statReplyStart = audioSafe(() => { const speechStop = G.lastSpeechStop || 0; G.lastSpeechStop = 0; /* only the first reply after the officer spoke is timed from it */
  G.replyStat = { created: Date.now(), speechStop, chunks: 0, samples: 0, first: 0, lastAt: 0, maxGap: 0, underruns: 0, drainMax: 0 }; });
const statChunk = audioSafe((queuedAfter, samples) => {
  const r = G.replyStat; if (!r) return; const now = Date.now();
  if (r.chunks && queuedAfter < 0 && G.playHead) { const dry = -queuedAfter * 1000; if (dry >= UNDERRUN_MIN_MS) { r.underruns++; r.drainMax = Math.max(r.drainMax, dry); } } /* the queue had run out before this chunk came */
  if (r.chunks) r.maxGap = Math.max(r.maxGap, now - r.lastAt); else r.first = now;
  r.chunks++; r.samples += samples || 0; r.lastAt = now;
});
// logged a moment after response.done, so a held line the app then plays (overDecide) is counted too
const statReplyDone = () => { const r = G.replyStat; setTimeout(() => statLog(r), 0); };
const statLog = audioSafe((r) => {
  if (G.replyStat === r) G.replyStat = null; if (!r || !r.chunks) return;
  const m = G.micTurn, s = (ms) => (ms / 1000).toFixed(1) + " s";
  const mic = m ? ` Your mic before it: loudest ${m.max.toFixed(3)}, average while speaking ${m.n ? (m.sum / m.n).toFixed(3) : "none (no speech heard)"}.` : "";
  G.micTurn = null;
  act("step", `Audio: Ara's line: first sound ${s(r.first - r.created)} after her reply started${r.speechStop && r.speechStop <= r.created ? `, ${s(r.first - r.speechStop)} after you stopped speaking` : ""}; ${s(r.samples / 24)} of audio over ${s(Date.now() - r.created)}; largest gap ${r.maxGap} ms; ${r.underruns} underrun${r.underruns === 1 ? "" : "s"}${r.underruns ? `, longest ${Math.round(r.drainMax)} ms` : ""}.${mic}`);
});
// the officer talked over Ara (input_audio_buffer.speech_started while her audio was still queued)
const statBargeIn = audioSafe((leftS) => { if (leftS >= BARGE_LOG_MIN_S) act("step", `Audio: talking over Ara dropped ${leftS.toFixed(1)} s of her audio`); });
