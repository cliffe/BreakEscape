// t19_kettle_hook: beats 1 and 2 of the ca15 r11 trailer. Two staff at the kettle, Joanne says "The file share's crawling again." (erb :1583, kettle chatter,
// forced), then the room carries on silently. The player sprite is hidden. Joanne's speech bubble is the game's subtitle for beat 1: this take LOGS it (box, text
// height, whole-line, on-time, per aspect) and hides the bubble layer from share_line + 2.79 (beat 2's in-point).
// Entry state: a fresh game from the normal start (training_room). No globals set. PROTOTYPE (script r11 section 6: the useSeconds override is read from the code, not yet run).
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca15_shadow_it t19_kettle_hook "" "--hide-hud --zoom-step 1"
// setup() (off camera): load open_plan, walk the learner in to a spot ~130 px west of the kettle stand point, hide the sprite, set the kettle's affordance.useSeconds
//   to 40 on the live object (before either NPC uses it), seed Joanne's chatter bag so her next kettle line is index 2 (erb :1583).
// Body: force caffeine on Joanne and Niamh; wait until Joanne's getState().talking text is the line (reseed the bag while it has not been drawn); mark share_line;
//   log both NPCs' positions every 0.5 s to share_line + 10.0; frame checks at +0.5 (both face the kettle); chattiness 0 on every NPC in open_plan from +2.75; hide the
//   bubble layer from +2.79; assert no toast or spoiler wording; hold until share_line + 10.0. Throws on a wrong line, Niamh or anyone else speaking from -1.0 s.
// Marks: player-sprite, setup-spot, pair-formed, share_line, bubble-measure (per aspect fits), frame:share_line+0.5, bubble_gone, chat0, bubble-hidden, frame:share_line+2.79,
//   frame:share_line+8.8, positions (summary: max movement), end.
import { sleep, prepare, checkSprite, watchTts } from './_ca15.mjs';
import { J, N, ORIGIN, KETTLE_STAND, roomNpcs, setChattiness, needState, bubbleInfo, spriteBox, fitPerAspect, hideBubbleLayer, assertNoWording, hudNoise, npcPos } from './_kettle.mjs';
import { triggerNeed } from '../lib/camlib.mjs';

const LINE = "The file share's crawling again.";
const SPOT = { x: ORIGIN.x + 10.2 * 32, y: ORIGIN.y + 6.6 * 32 };
const pl = (page) => page.evaluate(() => [Math.round(window.player.x), Math.round(window.player.y)]);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

const seedBag = (page) => page.evaluate(([J]) => {
  const s = window.npcNeedsSystem, rec = s.world.getNpc(J) || {};
  const lines = ((rec.chatter && rec.chatter.ca15_kettle && rec.chatter.ca15_kettle.lines) || []).slice();
  const key = J + '|ca15_kettle'; const b = s._bags.get(key);
  const idx = lines.findIndex(l => /file share/i.test(l));
  if (b && b.sig === lines.join('\n') && b.order.length && b.order[0] === idx) return { seeded: false, ok: true, lines: lines.length, idx };
  s._bags.set(key, { sig: lines.join('\n'), order: [idx], round: 1, last: -1 });
  return { seeded: true, ok: idx >= 0, lines: lines.length, idx };
}, [J]);

export async function setup(page, bridge) {
  await prepare(page, bridge);
  const a = await bridge.enterRoom('open_plan', { timeoutMs: 20000 });
  if (!a || !a.ok) throw new Error('could not enter open_plan ' + JSON.stringify(a).slice(0, 200));
  await sleep(1200);
  const ov = await page.evaluate(() => { const s = window.npcNeedsSystem; const o = s.world.getObject('ca15_kettle'); if (!o || !o.affordance) return null; const was = o.affordance.useSeconds; o.affordance.useSeconds = 40; return { was, now: o.affordance.useSeconds, cap: o.affordance.capacity }; });
  if (!ov || ov.now !== 40) throw new Error('kettle useSeconds override failed ' + JSON.stringify(ov));
  const bag = await seedBag(page); if (!bag.ok) throw new Error('bag seed failed ' + JSON.stringify(bag));
  let m = await bridge.moveTo(SPOT.x, SPOT.y, { timeoutMs: 15000, pointer: false });
  for (let i = 0; i < 3; i++) { const q = await pl(page); if (Math.hypot(q[0] - SPOT.x, q[1] - (SPOT.y - 32)) < 24) break; m = await bridge.moveTo(SPOT.x, SPOT.y, { timeoutMs: 15000, pointer: false }); }
  await page.evaluate(() => { const p = window.player; p.setVisible(false); p.setAlpha(0); if (p.shadow) p.shadow.setVisible(false); });
  await sleep(600);
  console.log('SETUP', JSON.stringify({ ov, bag, player: await pl(page), jp: await npcPos(page, J), np: await npcPos(page, N) }));
}

export default async (page, bridge, mark) => {
  watchTts(page, mark);
  await checkSprite(page, mark);
  mark('setup-spot', { p: await pl(page), kettleStand: KETTLE_STAND, jp: await npcPos(page, J), np: await npcPos(page, N), ids: await roomNpcs(page, 'open_plan') });
  await sleep(800);
  // force the pair to the kettle
  const nj = await triggerNeed(page, J, 'caffeine', 10), nn = await triggerNeed(page, N, 'caffeine', 10);
  mark('needs_forced', { j: nj, n: nn });
  const t0 = Date.now(); let shareAt = 0, first = null; const others = []; const log = []; let seeds = 0;
  const talk = async () => { const [j, n] = [await needState(page, J), await needState(page, N)]; return { j: j && j.talking, n: n && n.talking }; };
  let formed = false;
  while (Date.now() - t0 < 120000) {
    const sd = await seedBag(page); if (sd.seeded) seeds++;
    const jp = await npcPos(page, J), np = await npcPos(page, N), pp = await pl(page);
    if (!formed && jp && np && dist(jp, { x: KETTLE_STAND.x, y: KETTLE_STAND.y + 32 }) < 60 && dist(np, { x: KETTLE_STAND.x, y: KETTLE_STAND.y + 32 }) < 60) { formed = true; mark('pair-formed', { jp, np, pp, dJ: Math.round(dist({ x: pp[0], y: pp[1] }, jp)), dN: Math.round(dist({ x: pp[0], y: pp[1] }, np)) }); }
    const tk = await talk();
    const txt = (t) => t ? String(t.text || t.line || t).replace(/\s+/g, ' ').trim() : null;
    const jt = txt(tk.j), nt = txt(tk.n);
    if (jt || nt) { if (!first) { first = { j: jt, n: nt, raw: tk, t: Date.now() }; mark('first-talk', { j: jt, n: nt, raw: tk }); } }
    if (jt === LINE) { shareAt = Date.now(); break; }
    if ((jt && jt !== LINE) || nt) { others.push({ j: jt, n: nt, t: (Date.now() - t0) / 1000 }); }
    await sleep(40);
  }
  if (!shareAt) throw new Error('Joanne never said the line; first talk ' + JSON.stringify(first) + ' others ' + JSON.stringify(others.slice(0, 4)));
  mark('share_line', { seeds, others: others.length, talking: await talk() }, shareAt);
  if (others.length) throw new Error('another line was spoken before share_line: ' + JSON.stringify(others.slice(0, 3)));
  const hn = await page.evaluate(([J]) => { const s = window.npcNeedsSystem; const t = s.getState(J); return { talking: t.talking, hears: s.playerHears(J), }; }, [J]);
  mark('heard-check', hn);
  // bubble measures, three samples while she speaks
  const samples = [];
  const share = (ms) => shareAt + ms;
  const waitTo = async (ms) => { const d = share(ms) - Date.now(); if (d > 0) await sleep(d); };
  let gone = null, gc = 0, posMax = { j: 0, n: 0 }; const p0 = { j: await npcPos(page, J), n: await npcPos(page, N) };
  let nextPos = 0, nextFrame = [500, 2790, 8800], chat0 = false, hid = false, bubGone = false, measured = false;
  const T_END = 10000;
  while (Date.now() - shareAt < T_END) {
    const el = Date.now() - shareAt;
    const bi = await bubbleInfo(page, J);
    if (bi && bi.says && bi.visible && !measured && el >= 120) {
      measured = true;
      const jb = await spriteBox(page, J), nb = await spriteBox(page, N);
      const fits = fitPerAspect([jb, nb], bi.box, bi.textH);
      mark('bubble-measure', { bubble: bi, joanne: jb, niamh: nb, fits, wholeLine: String(bi.page).replace(/\s+/g, ' ').trim() === LINE && bi.pages === 1, state: await talk() });
      mark('frame:share_line+0.15');
    }
    if (bi && measured && !bubGone && (!bi.says || !bi.visible)) { bubGone = true; mark('bubble_gone', { sinceShare: +(el / 1000).toFixed(2), says: bi.says, visible: bi.visible }); }
    if (el >= 2750 && !chat0) { chat0 = true; const ids = await roomNpcs(page, 'open_plan'); mark('chat0', { set: await setChattiness(page, ids, 0), sinceShare: +(el / 1000).toFixed(2) }); }
    if (el >= 2790 && !hid) { hid = true; await hideBubbleLayer(page, true); mark('bubble-hidden', { sinceShare: +(el / 1000).toFixed(2), bi: await bubbleInfo(page, J) }); }
    if (el >= nextPos) { nextPos += 500; const jp = await npcPos(page, J), np = await npcPos(page, N); if (jp && np) { posMax.j = Math.max(posMax.j, dist(jp, p0.j)); posMax.n = Math.max(posMax.n, dist(np, p0.n)); } log.push({ s: +(el / 1000).toFixed(1), jp, np }); }
    if (nextFrame.length && el >= nextFrame[0]) { const f = nextFrame.shift(); if (f === 500) { mark('frame:share_line+0.5', { j: await spriteBox(page, J), n: await spriteBox(page, N) }); } else if (f === 2790) { mark('frame:share_line+2.79'); } else { mark('frame:share_line+8.8'); } }
    if (el > 0 && el < 9500) { const nz = await assertNoWording(page); const hud = await hudNoise(page); if (hud.toasts.length || hud.objectives) throw new Error('toast/panel in frame ' + JSON.stringify(hud)); }
    // anyone else talking after the line: log (Niamh may answer); fail only if heard before the mark (checked above)
    const tk = await talk(); if (tk.n && el < 2750) { gc++; if (gc === 1) mark('niamh-talking', { n: tk.n, sinceShare: +(el / 1000).toFixed(2) }); }
    await sleep(60);
  }
  const bad = { jMoved: Math.round(posMax.j), nMoved: Math.round(posMax.n) };
  mark('positions', { ...bad, over4: posMax.j > 4 || posMax.n > 4, log });
  if (!measured) throw new Error('bubble never measured (not visible)');
  mark('end');
};
