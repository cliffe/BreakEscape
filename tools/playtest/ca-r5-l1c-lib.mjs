// Shared helpers for the CA R5 L1c live proofs (E2, E2b, E2c, haul). Fresh games only; scenario data is patched IN MEMORY
// (window.gameScenario), never in a file or a game row.
import { open, dismiss, ev } from './m01-ol-lib.mjs';
export { open, dismiss, ev };

export async function start(gid, port, viewport = { width: 1400, height: 1000 }) {
  const h = await open(gid, port);
  await h.page.setViewportSize(viewport);
  await ev(h, () => window.__test.throttleFps?.(20));
  await dismiss(h);
  return h;
}
export const wg = (h, n, v) => ev(h, ([n, v]) => window.stateSync.writeGlobal(n, v), [n, v]);
export const episode = (h) => ev(h, () => { const e = window.gameScenario.social.awarenessEpisode; return { id: e.id, stages: e.stages }; });
/** Seed the saved stage state so the kiosk opens at `stage` (the reload path). */
export async function seedStage(h, stage, extra = {}) {
  const e = await episode(h);
  const at = e.stages.indexOf(stage);
  await wg(h, `episode_${e.id}_state`, { v: 1, done: e.stages.slice(0, at), stage, ...extra });
  await h.t(400);
  return e;
}
export async function openKiosk(h) {
  await ev(h, () => window.__test.interact('training_kiosk'));
  await h.t(1500);
  for (let i = 0; i < 4; i++) {
    const b = await h.page.$('.epr-brief-card .epr-start, .tri-start');
    if (!b || !(await b.isVisible().catch(() => false))) break;
    await b.click({ timeout: 4000 }).catch(() => {});
    await h.t(800);
  }
}
export const shot = (h, out, name) => h.page.screenshot({ path: `${out}/${name}.png` });
/** The bottom edge of an element within the viewport, or null. */
export const rectOf = (h, sel) => h.page.evaluate((sel) => {
  const el = document.querySelector(sel);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: window.innerHeight, inView: r.top >= 0 && r.bottom <= window.innerHeight + 1 };
}, sel);
export const clickText = async (h, re, sel = 'button') => {
  const ok = await h.page.evaluate(([src, sel]) => {
    const rx = new RegExp(src, 'i');
    const b = [...document.querySelectorAll(sel)].find((e) => rx.test(e.textContent || '') && e.offsetParent !== null && !e.disabled);
    if (b) { b.click(); return true; }
    return false;
  }, [re.source, sel]);
  await h.t(700);
  return ok;
};
