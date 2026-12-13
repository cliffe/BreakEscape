// t20_briefing_full: the opening arrival briefing (Sarah Mitchell, arrival_briefing timedConversation) played IN FULL, every voiced line heard to its end (conference cut: the owner talks over it).
// Entry state: FRESH game, no flags:  tools/video/takes/run-take.sh sis01 t20_briefing_full "" "--hide-hud --zoom-step 1"
// Lines play in order (Narrator x3 over the exterior, then Sarah). For each new text: wait for ITS voice start, wait for ITS end, then let the engine auto-advance (no Space on voiced lines).
// The keycard toast is hidden by CHAT_CSS. After the last line the take holds 3 s on whatever opens next (the Mission Brief notes panel is expected; checked by frames before use).
// Marks: sprite, line-start:/line-end: (every voiced line), beat:N (text of each beat), after-brief (activeMinigame + text), end.
import { sleep, watchVoice, sprite, watchTts, CHAT_CSS } from './_sis01.mjs';

export default async (page, bridge, mark) => {
  await page.addStyleTag({ content: CHAT_CSS }).catch(() => {});
  watchTts(page, mark);
  page.on('console', (m) => { try { const t = m.text(); if (/\[TTS\]|auto-advance|Auto-continuing/.test(t)) mark('console', { text: t.slice(0, 160) }); } catch (_) {} });
  await sprite(page, mark);
  const vw = await watchVoice(page, mark);
  let seen = false, lastText = '', n = 0, lastAdv = Date.now();
  const t0 = Date.now();
  while (Date.now() - t0 < 150000) {
    const d = (await bridge.getState()).dialogue;
    if (!d) { if (seen) break; await sleep(150); continue; }
    seen = true;
    const last = (d.text || '').split('\n').filter(Boolean).pop() || '';
    if (last && last !== lastText) {
      lastText = last; n++; mark('beat:' + n, { text: last.slice(0, 90) });
      // A line is voiced if a start event for THIS text exists (before or after we noticed the text). Never press Space after a voiced
      // line: the engine advances 500 ms after the clip ends (CUTSCENE_ADVANCE_DIAG.md). continue_() only for a line that was never voiced.
      const norm = (x) => String(x || '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 25);
      const hit = (type) => page.evaluate(([ty, key]) => (window.__voiceEvents || []).some((e) => e.type === ty && String(e.text || '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 25) === key), [type, norm(last)]);
      let started = false; const ts = Date.now();
      while (Date.now() - ts < 2500) { if (await hit('start')) { started = true; break; } await sleep(40); }
      if (started) { const te = Date.now(); while (Date.now() - te < 25000) { if (await hit('end')) break; await sleep(50); } await vw.drain(); }
      else { await sleep(1500); const dd0 = await bridge.getState(); if (dd0.dialogue && dd0.dialogue.canContinue) await bridge.minigame.continue_().catch(() => {}); }
      lastAdv = Date.now();
    }
    if (Date.now() - lastAdv > 45000) { lastAdv = Date.now(); await bridge.minigame.continue_().catch(() => {}); }
    await sleep(120);
  }
  await vw.drain();
  await sleep(600);
  const s = await bridge.getState();
  mark('after-brief', { mg: s.activeMinigame || null, text: await page.evaluate(() => (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 300)) });
  await sleep(3000);
  await vw.stop(); mark('end');
};
