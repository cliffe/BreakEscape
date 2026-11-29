// t02_call (r7, new): the clean open-book call to Leila, feeding the hold, research, accept, dodge and lands shots. Fresh game, no flags, BE_SPRITE=female_office_worker_v2 (avatar rule, 29 Nov re-take).
//   FOOTAGE_ROOT=~/video-takes-local BE_PORT=3456 BE_DISPLAY=<n> tools/video/takes/run-take.sh ca03_helpdesk_reset t02_call "" "--hide-hud --zoom-step 1"
// Sequence (no wrong answer): kiosk Start, Prepare the call, the call opens; choice 1 "Morning, it's Gordon McLeish..."; team: "One second..." then blk_claims_mgr (Our people), "I'm in Claims.";
// manager: "One second..." then blk_claims_head, "My manager's Ngozi Okonkwo...."; staff reference: "One second..." clicked 1.5 s after the menu appears; the research window opens when the hold clip ends
// (mark pages_open, from the DOM, polled on requestAnimationFrame: .osint-browser-container .ob-root with offsetParent set and h3.ob-page-title "Our people"); the Events link at PO + 0.8; the cursor
// rests on blk_conf_bio from PO + 2.0 (moved at + 1.85); click at PO + 3.40 (Gordon, QH-20719; never blk_conf_bio_other); then "My staff reference is QH-20719."; her acceptance and offer; the dodge menu,
// the cursor on the conference reply 0.15 s after the menu appears, clicked 1.9 s after it; "Can you reset my password now?"; the grant. The take ends 0.3 s after the payoff line ends (the call-debrief
// panel opens the instant it ends; the edit cuts before it).
// Take CSS: .pretext-tell, .ib-infl-change, .se-chat-header are visibility:hidden (game tuning shows them by default).
// Marks (epochs from the in-page logger where marked *): greeting_vs*, staff_ask_end*, hold_menu_up:<tag>*, one_second_click:<tag>, hold_vs:<tag>*, pages_open:<tag>*, events_click, fact_click, research_closed:<tag>,
//   answer_click:<tag>, accept_vs*, offer_vs*, menu_dodge*, dodge_click, reply_vs*, reset_click, payoff_vs*, payoff_41_end (est VS + 7.845), payoff_end*, lat:<tag> (click to VS, ms), end.
import { sleep, prepare, openKiosk, pressButton, addCss } from './_ca03.mjs';
import { setPlayerName } from '../lib/lib.mjs';

const CSS = '.pretext-tell, .ib-infl-change, .se-chat-header { visibility: hidden !important; }';
export async function setup(page, bridge) { await prepare(page, bridge); await sleep(300); }

const LOGGER = () => {
  const E = () => performance.timeOrigin + performance.now();
  window.__lg = []; const last = {};
  const push = (k, v) => { if (last[k] !== v) { last[k] = v; window.__lg.push({ at: E(), k, v }); } };
  const poOpen = () => {
    const root = document.querySelector('.osint-browser-container .ob-root');
    const t = root && root.querySelector('h3.ob-page-title');
    return !!(root && root.offsetParent && t && /^\s*Our people\s*$/.test(t.textContent));
  };
  window.__po = null;
  setInterval(() => {
    const mg = window.MinigameFramework && window.MinigameFramework.currentMinigame;
    if (mg && mg._callVoice) window.__phoneMg = mg;
    const m = window.__phoneMg;
    push('voice', !!(m && m._callVoice && m._callVoice.active));
  }, 4);
  const raf = () => {
    const po = poOpen(); if (po && !window.__po) window.__po = E(); if (!po) window.__po = null;
    push('po', po);
    const ob = document.querySelector('.osint-browser-container .ob-root'); push('ob', !!(ob && ob.offsetParent));
    const subs = document.querySelectorAll('.call-subtitle'); push('sub', subs.length ? subs[subs.length - 1].innerText.replace(/\s+/g, ' ').trim().slice(0, 100) : '');
    push('db', !!document.querySelector('.pretext-debrief-done'));
    requestAnimationFrame(raf);
  };
  requestAnimationFrame(raf);
};

// Resolves with {at, x, y, w, h, t} the first animation frame a visible button matching src exists.
const waitMenu = async (page, re, timeout = 25000) => (await page.waitForFunction(({ src, fl }) => {
  const r = new RegExp(src, fl);
  const b = [...document.querySelectorAll('button')].find(x => x.offsetParent && r.test(x.innerText.trim()));
  if (!b) return false; const q = b.getBoundingClientRect();
  return { at: performance.timeOrigin + performance.now(), x: q.x + q.width / 2, y: q.y + q.height / 2, w: q.width, h: q.height, t: b.innerText.trim().replace(/\s+/g, ' ') };
}, { src: re.source, fl: re.flags }, { polling: 'raf', timeout })).jsonValue();

export default async (page, bridge, mark) => {
  await addCss(page, CSS); await page.evaluate(LOGGER); mark('logger-on');
  // Avatar rule: run with BE_SPRITE=female_office_worker_v2; the name shown is "Player" (page only). Sound log: every play of any sound is marked (sfx:<key>), to prove no message_sent blip on a call choice.
  await setPlayerName(page, mark);
  await page.evaluate(() => { try { const g = window.game; const probe = g.sound.add('message_sent'); const P = Object.getPrototypeOf(probe); const orig = P.play; if (!P.__sfxWrapped) { P.__sfxWrapped = true; window.__sfx = []; P.play = function (...a) { try { window.__sfx.push({ at: performance.timeOrigin + performance.now(), key: this.key }); } catch (_) {} return orig.apply(this, a); }; } } catch (e) { window.__sfxErr = String(e); } });
  const until = async (ep) => { const d = ep - Date.now(); if (d > 0) await sleep(d); };
  const log = () => page.evaluate(() => window.__lg);
  const voiceAfter = async (after, want = true, maxMs = 15000) => { // first logged voice transition after `after` (epoch ms)
    const t0 = Date.now();
    while (Date.now() - t0 < maxMs) { const e = (await log()).find(x => x.k === 'voice' && x.v === want && x.at > after); if (e) return e.at; await sleep(15); }
    return null;
  };
  const move = (x, y) => page.mouse.move(x, y, { steps: 10 });
  const click = async (label, data) => { const t = Date.now(); mark(label, data || null, t); await page.mouse.down(); await page.mouse.up(); return t; };
  const lat = async (tag, t) => { const vs = await voiceAfter(t - 50, true, 8000); mark('lat:' + tag, { ms: vs ? Math.round(vs - t) : null }); return vs; };

  // 1. kiosk to the call
  await openKiosk(page, bridge, mark); mark('kiosk-open');
  await pressButton(page, /^Start$/); mark('start_click'); await sleep(1000);
  await pressButton(page, /Prepare the call|Make the call/); mark('call_launch');
  const g0 = Date.now();
  const gv = await voiceAfter(g0 - 100, true, 15000); if (!gv) throw new Error('greeting not voiced'); mark('greeting_vs', null, gv); mark('frame:greeting');
  await voiceAfter(gv, false, 15000); await sleep(400); mark('frame:call_open');

  // 2. choice 1 (the who blank is prefilled)
  const m1 = await waitMenu(page, /Morning, it's/); mark('menu_open', { t: m1.t }, m1.at);
  await sleep(500); await move(m1.x, m1.y); await sleep(600);
  const c1 = await click('open_morning_click'); await lat('open_morning', c1);

  const holdUp = {};
  // 3. a hold: "One second..." at menu + 1.5 s, research, a note
  const hold = async (tag, noteId, timed) => {
    const m = await waitMenu(page, /One second/, 40000); holdUp[tag] = m.at; mark('hold_menu_up:' + tag, { t: m.t, x: Math.round(m.x), y: Math.round(m.y) }, m.at);
    await until(m.at + 450); await move(m.x, m.y); mark('frame:hold_menu_cursor');
    await until(m.at + 750); mark('frame:hold_in_cand');
    await until(m.at + 1500); const ck = await click('one_second_click:' + tag);
    const vs = await lat('hold_' + tag, ck); mark('hold_vs:' + tag, null, vs);
    await page.waitForFunction(() => window.__po, null, { polling: 'raf', timeout: 25000 });
    const po = await page.evaluate(() => window.__po); mark('pages_open:' + tag, { gap_ms: vs ? Math.round(po - vs) : null }, po); mark('frame:pages_open');
    if (!timed) {
      await sleep(1200); mark('frame:research_' + tag);
      const p = await page.evaluate((i) => { const b = document.querySelector(`.ob-block[data-id="${i}"]`); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, noteId);
      if (!p) throw new Error('block ' + noteId + ' not visible'); await move(p.x, p.y); await sleep(700);
      await click('note_click:' + noteId);
    } else {
      // Events link at PO + 0.8 (the cursor arrives at + 0.5)
      const lk = await page.evaluate(() => { const a = [...document.querySelectorAll('a.ob-link')].find(x => x.offsetParent && /Events/.test(x.innerText)); if (!a) return null; const r = a.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
      if (!lk) throw new Error('no Events link');
      await until(po + 350); await move(lk.x, lk.y); await until(po + 800); await click('events_click');
      await until(po + 1500);
      const fp = await page.evaluate((i) => { const b = document.querySelector(`.ob-block[data-id="${i}"]`); if (!b || !b.offsetParent) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, t: b.innerText.replace(/\s+/g, ' ').slice(0, 90) }; }, noteId);
      if (!fp) throw new Error('block ' + noteId + ' not visible after Events'); mark('fact_block', fp);
      await until(po + 1850); await move(fp.x, fp.y); await until(po + 2000); mark('frame:rest_on_fact');
      await until(po + 3400); await click('fact_click', fp); mark('frame:fact_click');
    }
    await page.waitForFunction(() => !document.querySelector('.osint-browser-container .ob-root') || !document.querySelector('.osint-browser-container .ob-root').offsetParent, null, { polling: 'raf', timeout: 20000 });
    mark('research_closed:' + tag); return { vs, po };
  };
  const answer = async (re, tag) => {
    const m = await waitMenu(page, re, 25000); mark('answer_menu:' + tag, { t: m.t }, m.at);
    await until(m.at + 300); await move(m.x, m.y); await until(m.at + 900);
    const ck = await click('answer_click:' + tag); const vs = await lat('answer_' + tag, ck); return { ck, vs };
  };

  await hold('team', 'blk_claims_mgr', false); await answer(/I'm in Claims/, 'team');
  await hold('manager', 'blk_claims_head', false); await answer(/My manager's/, 'manager');
  await hold('staff', 'blk_conf_bio', true);
  const acc = await answer(/My staff reference is QH-20719/, 'staff');
  mark('accept_vs', null, acc.vs); mark('frame:accept_vs');
  // her acceptance ends, the offer starts (a second clip)
  const accEnd = await voiceAfter(acc.vs, false, 8000); const offer = accEnd ? await voiceAfter(accEnd, true, 10000) : null;
  mark('accept_end', null, accEnd); mark('offer_vs', null, offer);

  // 4. the dodge menu: cursor on the conference reply 0.15 s after it appears, click 1.9 s after
  const dm = await waitMenu(page, /go on stage/, 25000); mark('menu_dodge', { t: dm.t, x: Math.round(dm.x), y: Math.round(dm.y), w: Math.round(dm.w), h: Math.round(dm.h) }, dm.at);
  await page.mouse.move(dm.x, dm.y, { steps: 3 }); mark('cursor_on_dodge', { dt_ms: Date.now() - dm.at }); mark('frame:dodge_menu');
  await until(dm.at + 1900); const dk = await click('dodge_click'); const rvs = await lat('dodge', dk); mark('reply_vs', null, rvs);

  // 5. the ask
  const rm = await waitMenu(page, /Can you reset my password now/, 30000); mark('reset_menu', { t: rm.t }, rm.at);
  await until(rm.at + 300); await move(rm.x, rm.y); await until(rm.at + 1100);
  const rk = await click('reset_click'); const pvs = await lat('reset', rk); mark('payoff_vs', null, pvs);
  mark('payoff_41_end', { est: true }, pvs + 7845); await sleep(1500); mark('frame:payoff_1_5s');
  const pend = await voiceAfter(pvs, false, 25000); mark('payoff_end', null, pend);
  await sleep(300); mark('frame:after_payoff');
  // log dump
  const all = await log();
  { const hu = holdUp.staff; const off = hu ? all.filter(x => x.k === 'voice' && x.v === false && x.at < hu).pop() : null; mark('staff_ask_end', null, off ? off.at : null); }
  for (const e of all) { if (e.k === 'voice') mark('lg:voice:' + (e.v ? 'on' : 'off'), null, e.at); else if (e.k === 'sub') mark('lg:sub', { v: e.v }, e.at); else if (e.k === 'db' && e.v) mark('lg:debrief', null, e.at); else if (e.k === 'ob') mark('lg:ob:' + e.v, null, e.at); }
  const gr = ((await bridge.getState()).globals || {}).leila_reset_granted; mark('globals-end', { granted: gr });
  { const sfx = await page.evaluate(() => ({ e: window.__sfxErr || null, l: window.__sfx || [] })); mark('sfx-log', { err: sfx.e, n: sfx.l.length, keys: [...new Set(sfx.l.map(x => x.key))], message_sent: sfx.l.filter(x => x.key === 'message_sent').length }); for (const x of sfx.l) mark('sfx:' + x.key, null, x.at); }
  mark('end');
};
