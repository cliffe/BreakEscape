// MODE=never|quiet|found|used. Own driver for the ca15 drop payoff proof. Sets no globals.
import { sleep, prepare, toWorldBeatPanel, pressButton, buttons, pressEl, watchBubbles } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca15-drop/tools/video/takes/ca15/_ca15.mjs';
import { pressSel } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca15-drop/tools/video/takes/_stepaway.mjs';
import { awaitChoice } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca15-drop/tools/video/takes/lib/lib.mjs';
import { npcPos, triggerNeed } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca15-drop/tools/video/takes/lib/camlib.mjs';
const MODE = process.env.MODE || 'never';
const J = 'ca15_joanne_pell', N = 'ca15_niamh_doherty';
const ORIGIN = { x: 320, y: 0 }, STAND = { x: ORIGIN.x + 12.4 * 32, y: ORIGIN.y + 6.3 * 32 };
const globals = async (b) => (await b.getState()).globals || {};
const txt = (page) => page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 1500));

export async function setup(page, bridge) {
  await prepare(page, bridge);
  if (MODE === 'used' || MODE === 'found' || MODE === 'quiet') {
    await bridge.enterRoom('open_plan', { timeoutMs: 20000 }); await sleep(800);
    await bridge.enterRoom('training_room', { timeoutMs: 20000 }); await sleep(500);
  }
  await page.evaluate(() => {
    window.__toastLog = [];
    setInterval(() => { for (const n of document.querySelectorAll('#notification-container .notification')) { const tx = n.innerText.trim().replace(/\s+/g, ' '); if (!window.__toastLog.some(a => a.tx === tx)) window.__toastLog.push({ tx, t: Date.now() }); } }, 100);
  });
  await toWorldBeatPanel(page, bridge);
}

export default async (page, bridge, mark) => {
  await watchBubbles(page, mark);
  const dump = async (l) => { mark('text:' + l, { body: await txt(page), glob: Object.fromEntries(Object.entries(await globals(bridge)).filter(([k]) => /ca15_drop|stick_choice/.test(k))) }); };
  mark('frame:panel'); await dump('panel');
  await pressSel(page, '.epr-look-up'); await sleep(2500);
  // read Nilesh lines by clicking through; capture the chat text
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    const s = await bridge.getState();
    const t = await page.evaluate(() => (document.querySelector('.person-chat-container, .person-chat') || document.body).innerText.replace(/\s+/g, ' ').slice(0, 600));
    if (!seen.has(t)) { seen.add(t); mark('chat:' + i, { t }); }
    const ch = await page.evaluate(() => [...document.querySelectorAll('.person-chat-choices-container button, .person-chat-choices-container li, .person-chat-choices-container div')].map(e => e.innerText.trim()).filter(Boolean).slice(0, 6));
    if (ch.some(c => /^On it/.test(c))) { mark('frame:nilesh_lines'); break; }
    await sleep(900);
  }
  const c = await bridge.minigame.choose(/^On it/); mark('chosen_on_it', { ok: c && c.ok });
  await sleep(1500);
  for (let i = 0; i < 8; i++) { const s = await bridge.getState(); if (!s.dialogue && !s.activeMinigame) break; await bridge.minigame.close().catch(() => {}); await sleep(600); }
  let g = await globals(bridge); if (g.ca15_drop_given !== true) throw new Error('drop_given not set');
  await dump('after_on_it');
  const toasts = () => page.evaluate(() => window.__toastLog.map(a => a.tx));

  if (MODE === 'never') {
    // lost property box text
    const r = await bridge.interact('kit_ca15_lost_property', { timeoutMs: 8000 }).catch(e => ({ err: String(e) }));
    await sleep(1200); mark('frame:lost_property'); mark('lost_prop', { r, body: await txt(page) });
    for (let i = 0; i < 6; i++) { const s = await bridge.getState(); if (!s.dialogue && !s.activeMinigame && !s.blockingUi) break; await bridge.minigame.close().catch(() => {}); await bridge.dismissBlockingUi?.().catch(() => {}); await sleep(500); }
    // inventory item observation
    // wait for the nudge toast (60 s)
    const t0 = Date.now(); let got = null;
    while (Date.now() - t0 < 90000) { const t = (await toasts()).find(x => /still in your bag/i.test(x)); if (t) { got = t; break; } await sleep(500); }
    mark('frame:nudge_toast'); mark('nudge', { got, afterS: (Date.now() - t0) / 1000 });
    if (!got) throw new Error('nudge toast never seen: ' + JSON.stringify(await toasts()));
    await sleep(1000);
    // back to the kiosk, press "I'm done with the drop"
    await bridge.interact('training_kiosk', { timeoutMs: 15000 }).catch(() => {}); await sleep(1500);
    mark('buttons1', { b: await buttons(page) }); mark('frame:kiosk_waiting');
    await pressButton(page, /done with the drop/i); await sleep(2500);
    const t1 = Date.now();
    while (Date.now() - t1 < 5000) { if ((await toasts()).some(x => /not left out/i.test(x))) break; await sleep(200); }
    mark('globs_after_done', { g: Object.fromEntries(Object.entries(await globals(bridge)).filter(([k]) => /ca15_drop/.test(k))) });
    mark('kiosk_text', { body: await txt(page) });
    await bridge.minigame.close().catch(() => {}); await sleep(3500);
    mark('frame:kept_toast_x'); mark('kept_toast', { toasts: await toasts(), inv: ((await bridge.getState()).inventory || []).map(i => i.id) });
    await bridge.interact('training_kiosk', { timeoutMs: 15000 }).catch(() => {}); await sleep(1500);
    mark('finished', { ok: await finish(page, bridge, mark, MODE) });
    return;
  }

  // drop in open_plan
  if (MODE === 'used') { await triggerNeed(page, J, 'caffeine', 10); await triggerNeed(page, N, 'caffeine', 10); }
  if (MODE === 'found') { await triggerNeed(page, N, 'caffeine', 10); }
  const e = await bridge.enterRoom('open_plan', { timeoutMs: 20000 }); if (!e || !e.ok) throw new Error('enter open_plan');
  let spot = STAND;
  if (MODE === 'quiet') {
    const r = await page.evaluate(() => { const rm = window.rooms.open_plan; return { pos: rm.position, w: rm.width || null, h: rm.height || null, keys: Object.keys(rm).slice(0, 20) }; });
    const jp = await npcPos(page, J), np = await npcPos(page, N); mark('room', { r, jp, np });
    const cands = [[2,2],[2,10],[18,2],[18,10],[2,6],[10,2],[10,10]].map(([tx,ty]) => ({ x: ORIGIN.x + tx*32, y: ORIGIN.y + ty*32 }));
    cands.sort((a, c) => Math.min(Math.hypot(c.x-jp.x,c.y-jp.y), Math.hypot(c.x-np.x,c.y-np.y)) - Math.min(Math.hypot(a.x-jp.x,a.y-jp.y), Math.hypot(a.x-np.x,a.y-np.y)));
    spot = cands[0]; mark('spot', spot);
  }
  await bridge.moveTo(spot.x, spot.y, { timeoutMs: 20000, pointer: false }); await sleep(500); mark('stood', { p: await page.evaluate(() => [Math.round(window.player.x), Math.round(window.player.y)]) });
  await bridge.openInventoryItem('ca15_red_stick').then(r => { if (!r || !r.ok || !r.menu) throw new Error('menu'); });
  await sleep(500); mark('frame:menu');
  await page.evaluate(() => { const b = [...document.querySelectorAll('#be-interaction-menu .be-im-item')].find(x => /drop here/i.test(x.innerText)); b && b.click(); });
  const dt0 = Date.now(); while (Date.now() - dt0 < 6000) { g = await globals(bridge); if (g.ca15_drop_dropped) break; await sleep(100); }
  if (!g.ca15_drop_dropped) throw new Error('not dropped'); mark('dropped'); mark('frame:dropped');
  const t0 = Date.now(); let lastFound = false, lastUsed = false, lastDone = false, shots = 0;
  while (Date.now() - t0 < 150000) {
    g = await globals(bridge);
    if (g.ca15_drop_found && !lastFound) { lastFound = true; mark('found', { s: (Date.now() - t0) / 1000 }); mark('frame:found'); }
    if (g.ca15_drop_used && !lastUsed) { lastUsed = true; mark('used', { s: (Date.now() - t0) / 1000 }); mark('frame:used'); }
    if (g.ca15_drop_done && !lastDone) { lastDone = true; mark('done', { s: (Date.now() - t0) / 1000, g: { f: g.ca15_drop_found, u: g.ca15_drop_used, to: g.ca15_drop_timeout } }); break; }
    await sleep(250);
  }
  await sleep(2500); mark('frame:end_toast');
  mark('toasts', { toasts: await toasts() });
  const inv = ((await bridge.getState()).inventory || []).map(i => i.id); mark('inv', { inv });
  mark('barks', { b: await page.evaluate(() => window.__bubbleEvents ? window.__bubbleEvents.filter(e => e.type === 'start').map(e => e.text) : null) });
  await sleep(6000);
  mark('buttons_after', { b: await buttons(page), body: await txt(page) }); mark('frame:after');
  mark('finished', { ok: await finish(page, bridge, mark, MODE) });
};

export async function finish(page, bridge, mark, tag) {
  const seenHead = new Set();
  for (let i = 0; i < 160; i++) {
    const bs = await buttons(page);
    const body = await page.evaluate(() => { const m = document.querySelector('.minigame-container, .epr-root, .minigame-overlay') || document.body; return m.innerText.replace(/\s+/g, ' '); });
    const key = bs.join('|') + body.slice(0, 120);
    if (!seenHead.has(key)) { seenHead.add(key); mark('fin:' + i, { bs, body: body.slice(0, 300) }); }
    if (/Debrief/.test(body) && /Nilesh's USB drop|The habit to keep|Done$/.test(body) && bs.some(b => /Continue|Finish|Done|End/.test(b)) === false) { }
    let did = false;
    for (const re of [/^See result/, /^Open the Swap Shop/, /^Open the inbox/, /^Start$/, /^See where/, /^Look up/, /Straight to the debrief/]) { if (false) {} const b = bs.find(x => re.test(x)); if (b) { if (/Straight to the debrief/.test(b) && process.env.STRAIGHT !== '1') continue; if (/^Look up/.test(b) && process.env.STRAIGHT === '1') continue; await pressButton(page, new RegExp('^' + b.replace(/[^\w ]/g, '.'))); did = true; break; } }
    if (!did) {
      const clicked = await page.evaluate(() => { const b = [...document.querySelectorAll('.sd-bin-btn')].find(e => e.offsetParent && !e.disabled); if (!b) return false; b.click(); return true; });
      if (clicked) did = true;
    }
    if (!did) {
      // inbox: row n, Report, Confirm (a row already answered stays clickable, so go by index)
      const nrows = await page.evaluate(() => [...document.querySelectorAll('.mail-row')].filter(e => e.offsetParent).length);
      if (nrows) {
        globalThis.__ri = (globalThis.__ri || 0);
        if (globalThis.__ri < nrows) {
          const ri = globalThis.__ri++;
          await page.evaluate((i) => [...document.querySelectorAll('.mail-row')].filter(e => e.offsetParent)[i].click(), ri); await sleep(600);
          const rep = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(e => e.offsetParent && /^Report$/.test(e.innerText.trim())); if (b) b.click(); return !!b; }); await sleep(600);
          const conf = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(e => e.offsetParent && /^Confirm$/.test(e.innerText.trim()) && !e.disabled); if (b) b.click(); return !!b; }); await sleep(900);
          await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(e => e.offsetParent && /^Confirm$/.test(e.innerText.trim()) && !e.disabled); if (b) b.click(); }); await sleep(900);
          mark('inbox_row', { ri, rep, conf, bs: await buttons(page) }); did = true;
        }
      }
    }
    if (!did) { const nxt = bs.find(b => /^(Next|Continue|Done|Finish|Close|Skip)/i.test(b)); if (nxt) { await pressButton(page, new RegExp('^' + nxt.replace(/[^\w ]/g, '.'))); did = true; } }
    if (/Debrief/.test(body) && /habit to keep|Nilesh's USB drop:/.test(body)) { mark('frame:' + tag + '_debrief'); mark('debrief_text', { body }); return true; }
    await sleep(900);
    const st = await bridge.getState(); if (!st.activeMinigame && !st.blockingUi && i > 5) { await bridge.interact('training_kiosk', { timeoutMs: 15000 }).catch(() => {}); await sleep(1500); }
  }
  return false;
}
