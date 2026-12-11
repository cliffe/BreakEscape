// t20_briefing_full: the opening arrival briefing (Sarah Mitchell, arrival_briefing timedConversation) played IN FULL, every voiced line heard to its end (conference cut: the owner talks over it).
// Entry state: FRESH game, no flags:  tools/video/takes/run-take.sh sis01 t20_briefing_full "" "--hide-hud --zoom-step 1"
// Lines play in order (Narrator x3 over the exterior, then Sarah). For each new text: wait for the voice to start (2 s grace), wait for its end, dwell 0.45 s, continue.
// The keycard toast is hidden by CHAT_CSS. After the last line the take holds 3 s on whatever opens next (the Mission Brief notes panel is expected; checked by frames before use).
// Marks: sprite, line-start:/line-end: (every voiced line), beat:N (text of each beat), after-brief (activeMinigame + text), end.
import { sleep, watchVoice, sprite, watchTts, CHAT_CSS } from './_sis01.mjs';

export default async (page, bridge, mark) => {
  await page.addStyleTag({ content: CHAT_CSS }).catch(() => {});
  watchTts(page, mark);
  page.on('console', (m) => { try { const t = m.text(); if (/\[TTS\]|auto-advance|Auto-continuing/.test(t)) mark('console', { text: t.slice(0, 160) }); } catch (_) {} });
  await sprite(page, mark);
  const vw = await watchVoice(page, mark);
  let seen = false, lastText = '', n = 0, ends = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < 150000) {
    const d = (await bridge.getState()).dialogue;
    if (!d) { if (seen) break; await sleep(150); continue; }
    seen = true;
    const last = (d.text || '').split('\n').filter(Boolean).pop() || '';
    if (last && last !== lastText) {
      lastText = last; n++; mark('beat:' + n, { text: last.slice(0, 90) });
      const ev0 = await page.evaluate(() => (window.__voiceEvents || []).length);
      let started = false; const ts = Date.now();
      while (Date.now() - ts < 2200) { const k = await page.evaluate(() => (window.__voiceEvents || []).length); if (k > ev0) { started = true; break; } await sleep(40); }
      if (started) { const te = Date.now(); while (Date.now() - te < 25000) { await vw.drain(); if (vw.lines.length > ends) { ends = vw.lines.length; break; } await sleep(50); } }
      else await sleep(1500);
      await sleep(450);
    }
    const dd = (await bridge.getState()).dialogue;
    if (dd && dd.canContinue) await bridge.minigame.continue_().catch(() => {});
    await sleep(120);
  }
  await vw.drain();
  await sleep(600);
  const s = await bridge.getState();
  mark('after-brief', { mg: s.activeMinigame || null, text: await page.evaluate(() => (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 300)) });
  await sleep(3000);
  await vw.stop(); mark('end');
};
