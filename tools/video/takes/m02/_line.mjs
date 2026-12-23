// Shared by the Dec 22 trailer takes (m02 t01b/t17b/t28b, m08 t10b..t14b). A target line plays in full and then STAYS on screen:
// holdOnLine() cancels the chat's auto-advance timer (page only) while the on-screen line matches, so the next line or menu never follows it.
// playTo() drives a conversation to the target line: scripted choices only, no continue click unless a line sits for 12 s.
import { sleep } from '../lib/lib.mjs';

export async function holdOnLine(page, re) {
  await page.evaluate((src) => {
    const re = new RegExp(src, 'i');
    clearInterval(window.__holdLine);
    window.__holdLine = setInterval(() => {
      try {
        const mg = window.MinigameFramework && window.MinigameFramework.currentMinigame;
        if (!mg || !mg.autoAdvanceTimer || !mg.getTestState) return;
        const d = mg.getTestState().dialogue;
        const last = ((d && d.text) || '').split('\n').filter(Boolean).pop() || '';
        if (re.test(last)) { clearTimeout(mg.autoAdvanceTimer); mg.autoAdvanceTimer = null; }
      } catch (_) {}
    }, 20);
  }, re.source);
}

export async function playTo(page, bridge, mark, vw, { re, name, steps = [], holdMs = 1200, timeoutMs = 120000, forbid = null }) {
  let ci = 0, seen = '', since = Date.now(); const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const d = (await bridge.getState()).dialogue;
    if (!d) { await sleep(150); continue; }
    if (forbid && forbid.test(d.text || '')) throw new Error('forbidden text on screen');
    const last = (d.text || '').split('\n').filter(Boolean).pop() || '';
    if (last !== seen) { seen = last; since = Date.now(); mark('line', { text: last.slice(0, 160), speaker: d.speaker }); }
    if (re.test(last)) {
      const l = await vw.waitForLine(re, 25000);
      if (!l) throw new Error(name + ' never played (no voice start)');
      mark(name + '-done', { durMs: l.durMs, menu: !!(await bridge.getState()).dialogue?.awaitingChoice });
      await sleep(holdMs);
      mark('hold-end');
      await vw.stop();
      return;
    }
    if (d.awaitingChoice) {
      if (ci >= steps.length) throw new Error('unplanned choice menu before the target line');
      mark('choices-shown', { choices: d.choices.map(c => c.text) });
      await sleep(1000);
      const ch = await bridge.minigame.choose(steps[ci]);
      if (!ch || !ch.ok) throw new Error('choose failed ' + steps[ci]);
      mark('choice:' + ch.chose); ci++; since = Date.now(); await sleep(400); continue;
    }
    if (d.canContinue && Date.now() - since > 12000) { mark('forced-continue'); await bridge.minigame.continue_().catch(() => {}); since = Date.now(); }
    await sleep(100);
  }
  throw new Error(name + ' not reached; last=' + seen.slice(0, 80));
}
