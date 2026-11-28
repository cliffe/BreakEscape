// Shared helpers for the ca13 (The AI assistant, Brightwell Foods) take scripts. Everything generic comes from ../ca07/_ca07.mjs
// (which re-exports ca05, ca01, ca15 and ca12b). Nothing here sets a game global; every action is a real click or select change.
import { sleep, buttons, clickText, pressButton, waitButton, prepare, openKiosk, interactRetry, waitNpcPortrait, clickEl, waitEl, hideText, visible, waitVisible, mouseClick,
  watchSubtitles, closeBeforeMenu, watchBubbles, watchVoice, checkSprite, css, watchTts, walkToNpc, talkTo, watchBarkAudio, NARROW_MAIL } from '../ca07/_ca07.mjs';
export { sleep, buttons, clickText, pressButton, waitButton, prepare, openKiosk, interactRetry, waitNpcPortrait, clickEl, waitEl, hideText, visible, waitVisible, mouseClick,
  watchSubtitles, closeBeforeMenu, watchBubbles, watchVoice, checkSprite, css, watchTts, walkToNpc, talkTo, watchBarkAudio, NARROW_MAIL };

/** Entry-state flags (run-take.sh new-game flags; --set JSON has no spaces or quotes). */
export const SEEDS = {
  flip: '--set episode_e13_ai_assistant_state={"done":["brief","write"]} --set phish_assist_reader_attempts=1 --set phish_assist_reader_landed=true',
  defend: '--set episode_e13_ai_assistant_state={"done":["brief","write","flip"]} --set phish_assist_reader_attempts=1',
  stepAway: '--set episode_e13_ai_assistant_state={"done":["brief","write","flip","defend"]} --set episode_e13_ai_assistant_defend_complete=true --set kit_defend_done=true --set kit_attack_done=true --set episode_e13_ai_assistant_defend_percent=60 --set kit_quiet=true',
};

/** Hidden in the attack run (CSS): the Red flags list and sub line (the counter stays), advisories, the flip body under the heading. */
export const ATTACK_HIDE = `
.mail-redflag-list, .mail-redflag-sub, .mail-redflag-advice, .mail-redflag-clean, .mail-checklist-advisory { display: none !important; }
.aw-flip > :not(h2.aw-heading) { display: none !important; }`;

/** Narrowed panel for the 9:16 and 1:1 cuts: the mail client (960 px) and the assistant window, to about 560 px. The assistant selector is set once measured. */
export const NARROW = NARROW_MAIL;

/** Source windows per aspect (script r8 "Framing per aspect"), viewport px of the 1920x1080 take. */
export const ASPECT_WINDOWS = {
  '16:9': { x0: 328, y0: 540, x1: 1288, y1: 1080 },   // hook/office crop, t06
  '9:16': { x0: 520, y0: 120, x1: 1060, y1: 1080 },
  '1:1': { x0: 520, y0: 540, x1: 1060, y1: 1080 },
};

/** Samples every NPC world bubble every 50 ms in the page (screen px of the 1920x1080 viewport): shown text, visibility, box and text bounds, camera zoom,
 *  the bubble's text scale. Read with bubbleReport(). Phaser containers are not DOM, so this goes through getBounds and the main camera. */
export async function startBubbleSampler(page) {
  await page.evaluate(() => {
    if (window.__bubSamp) return;
    const rows = window.__bubRows = [];
    window.__bubSamp = setInterval(() => {
      try {
        const nb = window.npcWorldBubbles; if (!nb || !nb.bubbles) return;
        const g = window.game; const scene = g && g.cameras && g.cameras.main ? g : (g && g.scene && g.scene.scenes && g.scene.scenes[0]);
        if (!scene) return; const cam = scene.cameras.main;
        const cv = document.querySelector('canvas'); const cr = cv.getBoundingClientRect(); const k = cr.width / cv.width;
        const sx = (wx) => cr.left + ((wx - cam.worldView.x) * cam.zoom + cam.x) * k, sy = (wy) => cr.top + ((wy - cam.worldView.y) * cam.zoom + cam.y) * k;
        const rect = (b) => ({ x0: Math.round(sx(b.x)), y0: Math.round(sy(b.y)), x1: Math.round(sx(b.x + b.width)), y1: Math.round(sy(b.y + b.height)) });
        const epoch = performance.timeOrigin + performance.now();
        for (const [id, bb] of nb.bubbles.entries()) {
          const box = bb.box; if (!box) continue;
          const vis = !!box.visible && box.alpha > 0 && (!box.parentContainer);
          const t = bb.text; const says = nb.says && nb.says.get(id);
          const row = { t: epoch, id, visible: !!box.visible, alpha: box.alpha, shown: t && typeof t.text === 'string' ? t.text : null, pages: says && says.pages ? says.pages.slice() : null,
            textScale: nb.textScale, camZoom: cam.zoom, canvasK: k };
          if (box.visible && box.alpha > 0) { try { row.box = rect(box.getBounds()); } catch (_) {} try { row.text = rect(t.getBounds()); } catch (_) {} }
          rows.push(row);
        }
      } catch (_) {}
    }, 50);
  });
}

/** Folds the sampler's rows into one record per (bubble, shown text): first and last epoch seen visible, the largest box and text bounds, then the per-aspect fit. */
export async function bubbleReport(page) {
  const rows = await page.evaluate(() => (window.__bubRows || []).slice());
  const out = new Map();
  for (const r of rows) {
    if (!r.visible || r.alpha <= 0 || !r.box) continue;
    const key = r.id + '|' + (r.shown || '');
    let o = out.get(key);
    if (!o) { o = { id: r.id, shown: r.shown, pages: r.pages, first: r.t, last: r.t, box: { ...r.box }, text: r.text ? { ...r.text } : null, textScale: r.textScale, camZoom: r.camZoom, canvasK: r.canvasK, samples: 0 }; out.set(key, o); }
    o.last = r.t; o.samples++;
    for (const [k, f] of [['x0', Math.min], ['y0', Math.min], ['x1', Math.max], ['y1', Math.max]]) { o.box[k] = f(o.box[k], r.box[k]); if (r.text && o.text) o.text[k] = f(o.text[k], r.text[k]); }
  }
  const fit = (b, w) => b && b.x0 >= w.x0 && b.x1 <= w.x1 && b.y0 >= w.y0 && b.y1 <= w.y1;
  return [...out.values()].map(o => ({ ...o,
    textHpx: o.text ? o.text.y1 - o.text.y0 : null, boxW: o.box.x1 - o.box.x0, boxH: o.box.y1 - o.box.y0,
    fits: Object.fromEntries(Object.entries(ASPECT_WINDOWS).map(([a, w]) => [a, fit(o.box, w)])),
    overshoot: Object.fromEntries(Object.entries(ASPECT_WINDOWS).map(([a, w]) => [a, { left: w.x0 - o.box.x0, right: o.box.x1 - w.x1, top: w.y0 - o.box.y0, bottom: o.box.y1 - w.y1 }])) }));
}
