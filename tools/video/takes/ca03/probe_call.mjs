// probe_call: DRY PROBE (not a take) for the ca03 r2 script's t02_call. Fresh game, no flags. Plays the clean open-book call (no wrong
// answer) with real mouse clicks and logs, per step: the visible buttons and text, panel boxes (CSS px at 1920x1080), scroll, click
// -> /tts response -> voice start latencies, where the subtitle bar sits, and what technique/tell text is visible.
//   PROBE_STOP=kiosk|call_open|team|manager|staff|offer|dodge (default: full run to the payoff)
import { sleep, prepare, openKiosk, pressButton, waitButton, buttons, waitCallLine, watchTts2, addCss } from './_ca03.mjs';

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(300); }
const STOP = process.env.PROBE_STOP || '';
const box = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].filter(e => e.offsetParent || getComputedStyle(e).position === 'fixed').map(e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { sel: s, cls: String(e.className).slice(0, 50), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), sh: e.scrollHeight, ch: e.clientHeight, sw: e.scrollWidth, cw: e.clientWidth, ovY: cs.overflowY, vis: cs.visibility, disp: cs.display, text: (e.innerText || '').replace(/\s+/g, ' ').slice(0, 160) }; }), sel);
const panelText = (page) => page.evaluate(() => (document.querySelector('.minigame-container')?.innerText || '').replace(/\n{2,}/g, '\n').slice(0, 1200));
const choiceBtns = (page) => page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent && /choice|person-chat|phone/i.test(String(b.className) + (b.parentElement?.className || '')) ).map(b => { const r = b.getBoundingClientRect(); return { t: b.innerText.trim().replace(/\s+/g, ' '), cls: String(b.className).slice(0, 40), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; }));
async function realClick(page, re, mark, tag, { dwell = 400 } = {}) {
  const pos = await page.evaluate(([src, fl]) => { const r = new RegExp(src, fl); const b = [...document.querySelectorAll('button')].find(x => x.offsetParent && r.test(x.innerText.trim())); if (!b) return null; const q = b.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2, t: b.innerText.trim() }; }, [re.source, re.flags]);
  if (!pos) throw new Error('no button ' + re + ' ; have ' + JSON.stringify((await buttons(page)).slice(0, 14)));
  await page.mouse.move(pos.x, pos.y, { steps: 12 }); await sleep(dwell);
  mark('click:' + tag, { t: pos.t }); await page.mouse.down(); await page.mouse.up(); return pos.t;
}
export default async (page, bridge, mark) => {
  const tts = watchTts2(page, mark);
  const probeCss = async (tag) => mark('visibility:' + tag, {
    tells: await box(page, '.pretext-tell'), infl: await box(page, '.ib-infl-change'), subtitle: await box(page, '.call-subtitle'), caption: await box(page, '.call-caption'),
    hdr: await box(page, '.se-chat-header'), cbox: await box(page, '[class*=choices]'), choices: await choiceBtns(page), buttons: (await buttons(page)).slice(0, 14),
  });
  const layout = async (tag) => mark('layout:' + tag, { mg: await box(page, '.minigame-container'), gc: await box(page, '.minigame-game-container'), phone: await box(page, '.phone-chat-container, .phone-container, .phone-messages-container, #conversation-view'), ob: await box(page, '.ob-root'), pin: await box(page, '.ob-live, .ob-pin, .ob-question') });
  // background poller: .ob-root present/absent, the call debrief, and the subtitle text, each with an epoch ms
  await page.evaluate(() => { window.__pv = []; let last = {}; setInterval(() => { const now = performance.timeOrigin + performance.now(); const ob = !!document.querySelector('.ob-root'); const db = !!document.querySelector('.pretext-debrief-done'); const subs = document.querySelectorAll('.call-subtitle'); const st = subs.length ? subs[subs.length - 1].innerText.replace(/\s+/g, ' ').trim() : ''; const o = { ob, db, st }; for (const k of Object.keys(o)) if (o[k] !== last[k]) { window.__pv.push({ at: now, k, v: o[k] }); last[k] = o[k]; } }, 40); });
  // 1. kiosk to the call
  mark('kiosk-buttons', { b: await openKiosk(page, bridge, mark), t: await panelText(page) }); mark('frame:kiosk');
  for (let i = 0; i < 6; i++) {
    const bs = await buttons(page);
    const b = bs.find(x => /^Start$|Ring|Make the call|Open the phone|Continue|Call/i.test(x));
    if (!b) break;
    mark('kiosk-step:' + i, { b: bs, t: await panelText(page) });
    await realClick(page, new RegExp('^' + b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'), mark, 'kiosk:' + b); await sleep(1500);
    const w = await page.evaluate(() => window.MinigameFramework?.currentMinigame?.constructor?.name || null);
    mark('after-kiosk-click', { w }); if (/phone|chat/i.test(String(w))) break;
  }
  if (STOP === 'kiosk') return;
  // 2. greeting
  const clickT0 = Date.now();
  await waitCallLine(page, mark, 'greeting', { startMs: 12000 }); mark('greeting-done');
  if (process.env.HIDE === '1') await page.addStyleTag({ content: '.pretext-tell, .ib-infl-change, .se-chat-header { visibility: hidden !important; }' });
  await sleep(600); await layout('call_open'); await probeCss('call_open'); mark('frame:call_open');
  mark('state-who', { globals: Object.fromEntries(Object.entries((await bridge.getState()).globals || {}).filter(([k]) => /pretext|se_intel|leila/.test(k))).who });
  if (STOP === 'call_open') return;
  const hold = async (tag, q) => {
    await waitButton(page, /One second/, 15000); await sleep(900); await probeCss('menu_' + tag); mark('frame:menu_' + tag);
    await realClick(page, /One second/, mark, 'one_second_' + tag, { dwell: 500 });
    await waitCallLine(page, mark, 'hold_' + tag, { startMs: 6000 });
    await page.waitForSelector('.ob-root', { timeout: 20000 }).catch(() => {}); await sleep(900);
    await layout('research_' + tag); mark('frame:research_' + tag, { t: await panelText(page) });
  };
  const note = async (id, linkRe, tag) => {
    if (linkRe) { await page.evaluate((s) => { const a = [...document.querySelectorAll('a.ob-link')].find(x => new RegExp(s).test(x.innerText)); if (a) a.click(); }, linkRe.source); await sleep(900); }
    mark('blocks:' + tag, await page.$$eval('.ob-block', es => es.filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return { id: e.dataset.id, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), t: e.innerText.replace(/\s+/g, ' ').slice(0, 120) }; })));
    mark('frame:page_' + tag);
    const pos = await page.evaluate((i) => { const b = document.querySelector(`.ob-block[data-id="${i}"]`); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, id);
    if (!pos) throw new Error('block ' + id + ' not visible'); await page.mouse.move(pos.x, pos.y, { steps: 12 }); await sleep(600);
    mark('click:note_' + tag); await page.mouse.down(); await page.mouse.up(); await sleep(900); mark('frame:noted_' + tag, { live: await box(page, '.ob-live,.ob-answer') });
  };
  const backToCall = async (tag) => { await page.waitForFunction(() => !document.querySelector('.ob-root') || !document.querySelector('.ob-root').offsetParent, null, { timeout: 20000 }).catch(() => {}); mark('research-closed:' + tag); await sleep(500); };
  const answer = async (re, tag, after) => { await waitButton(page, re, 15000); await sleep(900); await probeCss('menu_answer_' + tag); mark('frame:menu_answer_' + tag); await realClick(page, re, mark, 'answer_' + tag, { dwell: 500 }); await waitCallLine(page, mark, 'reply_' + tag, { startMs: 8000 }); await sleep(300); };
  // team
  await waitCallLine(page, mark, 'x', { startMs: 100 });
  await realClick(page, /Morning, it's/, mark, 'open_morning', { dwell: 500 }); await waitCallLine(page, mark, 'sorry', { startMs: 8000 }); await waitCallLine(page, mark, 'team_q', { startMs: 8000 }).catch(() => {});
  await hold('team'); await note('blk_claims_mgr', null, 'team'); await backToCall('team'); await answer(/I'm in Claims/, 'team');
  if (STOP === 'team') return;
  await waitCallLine(page, mark, 'mgr_q', { startMs: 8000 });
  await hold('manager'); await note('blk_claims_head', null, 'manager'); await backToCall('manager'); await answer(/My manager's/, 'manager');
  if (STOP === 'manager') return;
  await waitCallLine(page, mark, 'staff_q', { startMs: 8000 });
  await hold('staff'); await note('blk_conf_bio', /Events/, 'staff'); await backToCall('staff'); await answer(/My staff reference/, 'staff');
  if (STOP === 'staff') return;
  await waitCallLine(page, mark, 'offer', { startMs: 8000 }); await sleep(900);
  await probeCss('dodge_menu'); await layout('dodge_menu'); mark('frame:dodge_menu');
  await realClick(page, /going on stage|about to go on stage/, mark, 'dodge', { dwell: 700 }); await waitCallLine(page, mark, 'dodge_reply', { startMs: 8000 }); await sleep(300);
  if (STOP === 'dodge') return;
  await waitButton(page, /Can you reset my password now/, 15000); await sleep(900); await probeCss('reset_menu'); mark('frame:reset_menu');
  await realClick(page, /Can you reset my password now/, mark, 'reset', { dwell: 500 });
  await sleep(1050 + 3000); mark('frame:payoff_3s'); await sleep(5100); mark('frame:payoff_8s');
  await waitCallLine(page, mark, 'payoff', { startMs: 100, maxMs: 25000 }); await sleep(800); mark('frame:payoff');
  mark('globals-end', { granted: ((await bridge.getState()).globals || {}).leila_reset_granted });
  for (const e of await page.evaluate(() => window.__pv)) mark('pv:' + e.k, { v: String(e.v).slice(0, 140) }, e.at);
  tts.stop(); mark('end');
};
