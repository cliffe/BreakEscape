// Shared helpers for the ca15 kettle takes (t19_kettle_hook, t11b_drop): Joanne's speech bubble measures (M11), the people's union box,
// the room's NPC list, chattiness switches and the shared "no spoiler wording" assert. Nothing here sets a game global.
import { sleep } from './_ca15.mjs';
import { npcPos } from '../lib/camlib.mjs';

export const J = 'ca15_joanne_pell', N = 'ca15_niamh_doherty';
export const ORIGIN = { x: 320, y: 0 };                        // open_plan world origin
export const KETTLE_STAND = { x: ORIGIN.x + 14 * 32, y: ORIGIN.y + 6 * 32 };
export const FORBID = /authoris|exercise|audit|\btest\b|\bscope\b|red.team|pen.?test|booked|engagement|assessment|simulat/i;
// Source-pixel windows per aspect for the shots at output scale 2 (16:9 and 1:1) and 1.125 (9:16): 1920x1080 / 2, 1080 / 2, 1080 / 1.125 tall.
export const WIN = { '16:9': { w: 960, h: 540 }, '9:16': { w: 540, h: 960 }, '1:1': { w: 540, h: 540 } };

/** NPC ids whose sprite is in `room`. */
export const roomNpcs = (page, room) => page.evaluate((room) => {
  const s = window.npcNeedsSystem; if (!s) return [];
  return [...s.states.keys()].filter(id => { const p = s.world.npcPos && s.world.npcPos(id); return p && p.roomId === room; });
}, room);

/** Set chattiness on the NPC records (the needs system reads rec.chattiness each turn). Returns the ids changed. */
export const setChattiness = (page, ids, v) => page.evaluate(([ids, v]) => { const s = window.npcNeedsSystem; const out = []; for (const id of ids) { const r = s.world.getNpc(id); if (r) { r.chattiness = v; out.push(id); } } return out; }, [ids, v]);

/** needs-system state slice for an NPC: talking, using. */
export const needState = (page, id) => page.evaluate((id) => { const s = window.npcNeedsSystem; const st = s && s.getState(id); if (!st) return null; return { talking: st.talking || null, keys: Object.keys(st).slice(0, 40) }; }, id);

/** Screen-pixel boxes: Joanne's bubble (box bounds, text displayHeight times the camera zoom), the people's sprite bounds, the camera. */
export const bubbleInfo = (page, npcId) => page.evaluate((npcId) => {
  const nb = window.npcWorldBubbles; const sc = window.player && window.player.scene; if (!nb || !sc) return null;
  const cam = sc.cameras.main, z = cam.zoom, wv = cam.worldView;
  const scr = (b) => b && ({ x0: Math.round((b.x - wv.x) * z), y0: Math.round((b.y - wv.y) * z), x1: Math.round((b.x + b.width - wv.x) * z), y1: Math.round((b.y + b.height - wv.y) * z) });
  const say = nb.says.get(npcId) || null, bb = nb.bubbles.get(npcId) || null;
  let box = null, textH = null, textBox = null, vis = null, alpha = null;
  if (bb && bb.box) { try { box = scr(bb.box.getBounds()); } catch (_) {} vis = bb.box.visible; alpha = bb.box.alpha; if (bb.text) { try { textH = Math.round(bb.text.displayHeight * z * Math.abs(bb.box.scaleY || 1) * 10) / 10; textBox = scr(bb.text.getBounds()); } catch (_) {} } }
  const shown = bb && bb.text && typeof bb.text.text === 'string' ? bb.text.text : null; // nb.says is empty in the live game; the bubble's own text is the truth
  const on = !!shown && !!vis && alpha > 0;
  return { says: !!say || on, shown, page: say ? say.pages[say.page] : shown, pages: say ? say.pages.length : (shown ? 1 : 0), line: say ? say.line : shown, visible: vis, alpha, box, textBox, textH, zoom: z, canvas: (() => { const c = document.querySelector('canvas'); if (!c) return null; const r = c.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })() };
}, npcId);

/** Screen box of an NPC sprite (its getBounds in camera pixels). */
export const spriteBox = (page, npcId) => page.evaluate((id) => {
  const sc = window.player && window.player.scene; if (!sc) return null;
  const cam = sc.cameras.main, z = cam.zoom, wv = cam.worldView;
  let sp = null; for (const rid of Object.keys(window.rooms || {})) { const l = window.rooms[rid] && window.rooms[rid].npcSprites; if (!l) continue; for (const o of l) if (o && o.active && o.npcId === id) sp = o; }
  if (!sp || !sp.getBounds) return null;
  const b = sp.getBounds();
  return { x0: Math.round((b.x - wv.x) * z), y0: Math.round((b.y - wv.y) * z), x1: Math.round((b.x + b.width - wv.x) * z), y1: Math.round((b.y + b.height - wv.y) * z), anim: sp.anims && sp.anims.currentAnim ? sp.anims.currentAnim.key : null, wx: Math.round(sp.x), wy: Math.round(sp.y) };
}, npcId);

/** For each aspect, a window centred on the union of `boxes` (cy clamped to the 1080 frame), and whether `bub` and the union lie inside it. */
export function fitPerAspect(boxes, bub, textH) {
  const u = boxes.filter(Boolean).reduce((a, b) => a ? ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) }) : { ...b }, null);
  if (!u) return null;
  const out = { union: u, unionW: u.x1 - u.x0, unionH: u.y1 - u.y0 };
  const cx = (u.x0 + u.x1) / 2, cy = (u.y0 + u.y1) / 2;
  for (const [a, w] of Object.entries(WIN)) {
    const x0 = cx - w.w / 2, x1 = cx + w.w / 2; let y0 = cy - w.h / 2; y0 = Math.max(0, Math.min(1080 - w.h, y0)); const y1 = y0 + w.h;
    const inside = (b) => !!b && b.x0 >= x0 && b.x1 <= x1 && b.y0 >= y0 && b.y1 <= y1;
    out[a] = { window: { x0: Math.round(x0), y0: Math.round(y0), x1: Math.round(x1), y1: Math.round(y1) }, unionInside: inside(u), bubbleInside: inside(bub), bubbleOut: bub ? { left: Math.round(x0 - bub.x0), right: Math.round(bub.x1 - x1), top: Math.round(y0 - bub.y0), bottom: Math.round(bub.y1 - y1) } : null,
      printedTextPx: textH ? Math.round(textH * (a === '9:16' ? 1.125 : 2) * 10) / 10 : null };
  }
  return out;
}

/** Hide every speech bubble display object each frame after the bubble layer's own update (beat 2: the silent office). */
export const hideBubbleLayer = (page, on) => page.evaluate((on) => {
  const sc = window.player && window.player.scene; if (!sc) return false;
  window.__hideBub = on;
  if (!window.__hideBubHook) {
    window.__hideBubHook = () => { if (!window.__hideBub) return; const nb = window.npcWorldBubbles; if (nb) for (const bb of nb.bubbles.values()) if (bb.box) bb.box.setVisible(false); };
    sc.events.on('postupdate', window.__hideBubHook);
  }
  return true;
}, on);

/** Throws if any visible text matches the spoiler wording; returns the matched text otherwise null. */
export async function assertNoWording(page) {
  const m = await page.evaluate((src) => { const t = document.body.innerText || ''; const r = new RegExp(src, 'i'); const x = r.exec(t); return x ? t.slice(Math.max(0, x.index - 30), x.index + 40) : null; }, FORBID.source);
  if (m) throw new Error('shared assert: spoiler wording visible: ' + JSON.stringify(m));
  return null;
}

/** HUD noise check: any toast or objectives panel visible. */
export const hudNoise = (page) => page.evaluate(() => ({ toasts: [...document.querySelectorAll('#notification-container .notification')].filter(n => n.offsetParent).map(n => n.innerText.trim().slice(0, 50)),
  objectives: [...document.querySelectorAll('[id*=objective],[class*=objective]')].filter(n => n.offsetParent && n.getBoundingClientRect().width > 0).length }));

export { npcPos, sleep };
