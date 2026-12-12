// t25_desk_walkin (ca12 r13): the walk-in reception desk of the defend twin (scenario ca12_visitor_tailgater_defend, defend.deskMode), replacing the old kiosk card queue (t11r, t12r) in the trailer.
// Shot "same_trick": the kiosk's Start has been pressed (off camera, in setup), Colette Marsh (the holder, "Morning, Lorna. Badging in.") walks in through the lobby door and Salma Khoury (v1) slips in behind her.
// Shot "choice": the learner talks to Salma; her line "Cheers, I'm with them." and the four desk answers show, the pointer passes over them. Nothing is picked until the hold is over (then "Sorry, can I see your pass?").
// Entry state: a fresh game of the defend twin; setup() opens the kiosk and presses through the brief to the desk start (ca12d_desk_started), then closes the kiosk. Recording starts at that close.
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca12_visitor_tailgater_defend t25_desk_walkin "" "--hide-hud --zoom-step 1"
// Marks: setup-state, desk-started, holder-visible, bubble-start/end (world barks), v1-visible, v1-there, interact:ca12d_v1, chat-opened, line-start/line-end (voice), choice-list-shown (choices), choice-rects,
//   hover:<label>, frame:holder-in, frame:v1-in, frame:chat-up, frame:choices, click:<label>, end.
import { sleep, prepare, interactRetry, watchBubbles } from './_ca12b.mjs';
import { watchVoice, awaitChoice, setPlayerName } from '../lib/lib.mjs';

const HOLDER = 'ca12d_holder', V1 = 'ca12d_v1';
const gv = (page, k) => page.evaluate((k) => window.gameState?.globalVariables?.[k], k);
const posOf = (page, id) => page.evaluate((nid) => {
  for (const rm of Object.values(window.rooms || {})) for (const s of rm.npcSprites || []) if (s.npcId === nid) return { x: Math.round(s.x), y: Math.round(s.y), visible: !!s.visible, room: s.roomId || null };
  return null;
}, id);

export async function setup(page, bridge, mark = () => {}) {
  await prepare(page, bridge);
  // open the kiosk and press through the brief until the desk has started
  await interactRetry(bridge, 'training_kiosk', mark);
  await sleep(800);
  for (let i = 0; i < 10 && !(await gv(page, 'ca12d_desk_started')); i++) {
    const b = await page.$('.epr-next, .epr-start, .tri-start');
    if (!b) { await sleep(500); continue; }
    await b.click({ timeout: 4000 }).catch(() => {}); await sleep(900);
  }
  if (!(await gv(page, 'ca12d_desk_started'))) throw new Error('ca12d_desk_started never became true; kiosk text: ' + (await page.evaluate(() => document.body.innerText.slice(0, 300))));
  mark('desk-started');
  for (let i = 0; i < 6; i++) { const s = await bridge.getState(); if (!s.activeMinigame && !s.dialogue && !s.blockingUi) break; await bridge.minigame.close().catch(() => {}); await sleep(500); }
  const st = await bridge.getState();
  mark('setup-state', { x: Math.round(st.player.x), y: Math.round(st.player.y), room: st.player.room, started: await gv(page, 'ca12d_desk_started') });
}

export default async (page, bridge, mark) => {
  await setPlayerName(page, mark);
  const vw = await watchVoice(page, mark);
  const bw = await watchBubbles(page, mark);
  mark('frame:holder-in');
  const t0 = Date.now(); let holderSeen = false, v1Seen = false, there = false;
  while (Date.now() - t0 < 90000) {
    await bw.drain();
    if (!holderSeen) { const h = await posOf(page, HOLDER); if (h && h.visible) { holderSeen = true; mark('holder-visible', h); } }
    if (!v1Seen) { const v = await posOf(page, V1); if (v && v.visible) { v1Seen = true; mark('v1-visible', v); mark('frame:v1-in'); } }
    if (await gv(page, 'ca12d_v1_there')) { there = true; mark('v1-there', await posOf(page, V1)); break; }
    await sleep(60);
  }
  if (!there) throw new Error('v1 never arrived; holder ' + JSON.stringify(await posOf(page, HOLDER)));
  // settle: let the holder's bark and the walk finish before the learner steps up
  await sleep(Number(process.env.BE_T25_SETTLE || 2500));
  mark('learner-start', await bridge.getState().then(s => ({ x: Math.round(s.player.x), y: Math.round(s.player.y) })));
  await interactRetry(bridge, V1, mark, 3);
  mark('chat-opened');
  const choice = await awaitChoice(bridge, 30000);
  if (!choice) throw new Error('no choice list from Salma');
  const labels = (choice.choices || []).map(c => String(c.text || c));
  mark('choice-list-shown', { choices: labels });
  mark('frame:chat-up');
  await sleep(600);
  // pointer passes over the answers: real mouse over the visible choice buttons
  const rects = await page.evaluate((labs) => {
    const out = [];
    for (const l of labs) {
      const els = [...document.querySelectorAll('button, [class*=choice]')].filter(e => e.offsetParent && (e.innerText || '').trim().replace(/^\d+\.\s*/, '') === l);
      const e = els[els.length - 1]; if (!e) continue; const r = e.getBoundingClientRect();
      out.push({ label: l, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) });
    }
    return out;
  }, labels);
  mark('choice-rects', { rects });
  mark('frame:choices');
  await page.mouse.move(40, 1040);
  await sleep(500);
  for (const r of rects) { await page.mouse.move(r.x + r.w / 2, r.y + r.h / 2, { steps: 12 }); mark('hover:' + r.label.slice(0, 30)); await sleep(750); }
  await sleep(900);
  const pick = /Sorry, can I see your pass/;
  const rc = await bridge.minigame.choose(pick);
  mark('click:Sorry, can I see your pass?', rc);
  await sleep(3500);
  await bw.stop(); await vw.stop();
  mark('end');
};
