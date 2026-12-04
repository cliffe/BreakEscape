// proof2 driver: ca07 clock, toasts, scammer address, banned copy. node driver.mjs <gid> <port> <out>
import fs from 'node:fs';
import { launch, sleep } from './_pl.mjs';
import * as T from './t02p.mjs';
const [gid, port, out] = process.argv.slice(2);
const T0 = Date.now(); const events = [];
const mark = (label, data = null) => { const e = { t: +((Date.now() - T0) / 1000).toFixed(1), label, data }; events.push(e); console.log(JSON.stringify(e).slice(0, 300)); };
const L = await launch(gid, port, out, { setup: async (page) => {
  await page.addInitScript(() => {
    window.__clk = []; window.__toasts = [];
    const fmt = () => { try { const c = window.gameClock; return c ? { clk: c.formatClock(c.elapsedMs(), true), el: Math.round(c.elapsedMs()) } : null; } catch (e) { return null; } };
    setInterval(() => { const f = fmt(); if (f) window.__clk.push({ real: Date.now(), ...f }); }, 1000);
    const seen = new WeakSet();
    const scan = () => { for (const e of document.querySelectorAll('*')) { if (e.children.length || seen.has(e)) continue; if (/Task Complete|Objective Complete/.test(e.textContent || '')) { seen.add(e); const box = e.closest('[class*=notif], [class*=toast], [class*=alert]') || e; const b = box.getBoundingClientRect(); const mg = document.querySelector('.minigame-container, .minigame-overlay'); window.__toasts.push({ real: Date.now(), clk: (fmt() || {}).clk, text: e.textContent.trim().slice(0, 80), cls: String(box.className).slice(0, 100), x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), vw: innerWidth, vh: innerHeight, kioskOpen: !!document.querySelector('.minigame-container, .minigame-overlay, [class*=episode]') }); } } };
    new MutationObserver(scan).observe(document, { childList: true, subtree: true, characterData: true });
  });
} });
const P = L.page; let shotN = 0;
const shot = async (n) => { shotN++; const f = `${String(shotN).padStart(2, '0')}_${n}`; await L.shot(f).catch(() => {}); return f; };
const bridge = {
  getState: (o) => P.evaluate((opt) => window.__test.getState(opt), o || {}),
  dismissBlockingUi: (l) => P.evaluate((x) => window.__test.dismissBlockingUi(x), l),
  interact: (id, o) => P.evaluate(([i, p]) => window.__test.interact(i, p), [id, o]),
  moveToNear: (id, o) => P.evaluate(([i, p]) => window.__test.moveToNear(i, p), [id, o]),
  walk: async (d, ms) => { const key = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' }[d]; await P.keyboard.down(key); await sleep(ms); await P.keyboard.up(key); },
  minigame: { close: () => P.evaluate(() => window.__test.minigame.close()) },
};
const BANNED = /break escape|red team|authori[sz]ed exercise|exercise|fictional firm/i;
const scan = async (tag) => { const r = await P.evaluate(() => { const t = document.body.innerText || ''; const h = document.body.textContent || ''; const m = (s) => s.match(/[^\n]{0,60}(break escape|red team|authori[sz]ed exercise|exercise|fictional firm)[^\n]{0,40}/gi) || []; return { banned: m(t), bannedHiddenToo: m(h), addr: [...new Set(t.match(/[a-z0-9._-]+@[a-z0-9.-]+/gi) || [])], times: [...new Set(t.match(/\b\d{2}:\d{2}(?::\d{2})?\b/g) || [])] }; }); mark('scan:' + tag, r); return r; };
const scans = [];
const snap = async (tag) => { scans.push({ tag, ...(await scan(tag)) }); };
const clk = () => P.evaluate(() => { const c = window.gameClock; return c ? c.formatClock(c.elapsedMs(), true) : null; });
const gv = () => P.evaluate(() => ({ kit: window.globalVars?.kit_attack_done, done: window.__test.getState?.() && null })).catch(() => ({}));
// clock after load
const res = { gid, T0: new Date(T0).toISOString() };
res.clkEarly = await P.evaluate(() => window.__clk.slice(0, 3)); mark('clk-early', res.clkEarly);
res.clkNow = await clk(); mark('clk-now', res.clkNow);
await shot('spawn');
// toast watcher: screenshot on new toast
let seenT = 0; const toastShots = [];
const watcher = setInterval(async () => { try { const n = await P.evaluate(() => window.__toasts.length); if (n > seenT) { seenT = n; const f = await shot('toast' + n); toastShots.push(f); } } catch (e) {} }, 400);
T.setHook(async (page, br, mk) => {
  await snap('after-send');
  mk('clk-after-send', await clk()); await shot('after_send');
  // wait for Tom's reply to appear (up to 15s) then scan + shot
  for (let i = 0; i < 30; i++) { await sleep(1000); const n = await page.evaluate(() => window.__toasts.length); if (i % 4 === 3) await shot('wait' + i); if (n > 0 && i > 3) break; }
  const obj = await page.evaluate(() => { const om = window.objectivesManager; const g = window.globalVars || {}; let aims = null; try { aims = JSON.stringify(om.aims || om.objectives || Object.keys(om)).slice(0, 900); } catch (e) { aims = String(e); } return { attempts: g.phish_ceo_voice_target_attempts, asked: g.kit_ca07_asked, kit: g.kit_attack_done, state: g.episode_e7_voice_ceo_state, aims }; }); mk('objectives', {...obj, aims: undefined}); mk('notif-container', await page.evaluate(() => { const c = document.getElementById('notification-container'); return c ? { html: c.innerText.slice(0, 200), n: c.children.length } : 'none'; }));
  await sleep(1500); await shot('tom_reply'); await snap('reply'); mk('clk-reply', await clk());
  // sent folder / inbox list: look for tabs
  const tabs = await page.evaluate(() => [...document.querySelectorAll('.mail-client button, .mail-client [role=tab]')].filter(b => b.offsetParent).map(b => (b.innerText || '').trim()).filter(Boolean));
  mk('mail-buttons', tabs);
  const sent = tabs.find(t => /^(sent|outbox|sent items)/i.test(t));
  if (sent) { await page.getByRole('button', { name: sent }).first().click().catch(() => {}); await sleep(1200); await shot('sent_folder'); await snap('sent-folder'); }
  await br.minigame.close(); mk('mail-closed'); await sleep(2000);
  await shot('after_mail_close');
  mk('clk-after-close', await clk());
});
let fail = null;
try {
  await T.setup(P, bridge);
  mark('kiosk-open-soon'); await shot('pre_kiosk'); 
  await T.default(P, bridge, (l, d) => { mark(l, d); if (/^(start|browser-open|mail-open|compose|send|slot2|landed)/.test(l)) shot(l); if (l === 'slot2') snap('slot2'); });
  res.clkAtAttackDone = await clk(); mark('attack-done', { clk: res.clkAtAttackDone });
  await snap('flip'); await shot('flip');
  res.kit = await P.evaluate(() => ({ kit: window.globalVars?.kit_attack_done, gv: Object.keys(window.globalVars || {}).filter(k => /kit|attack/.test(k)).map(k => [k, window.globalVars[k]]) }));
  mark('globals', res.kit);
  // advance flip: click Continue-like buttons up to 4
  for (let i = 0; i < 4; i++) { const b = await P.evaluate(() => [...document.querySelectorAll('button')].filter(x => x.offsetParent && !x.disabled).map(x => (x.innerText || '').replace(/\s+/g, ' ').trim()).filter(Boolean)); mark('btns', b); const pick = b.find(x => /^(continue|next|where it led|got it|carry on)/i.test(x)); if (!pick) break; await P.evaluate((p) => { const el = [...document.querySelectorAll('button')].find(x => x.offsetParent && (x.innerText || '').replace(/\s+/g, ' ').trim() === p); el && el.click(); }, pick); await sleep(1800); await shot('flip_adv' + i); }
  res.clkAfterFlip = await clk(); mark('clk-after-flip', res.clkAfterFlip);
  // Defend panel: kiosk should be open
  await sleep(1500); await shot('defend_panel'); await snap('defend-panel');
  const bs = await P.evaluate(() => [...document.querySelectorAll('button')].filter(x => x.offsetParent && !x.disabled).map(x => (x.innerText || '').replace(/\s+/g, ' ').trim()).filter(Boolean)); mark('defend-buttons', bs);
  const launchBtn = bs.find(b => /^Open the /i.test(b));
  if (launchBtn) {
    await P.getByRole('button', { name: launchBtn, exact: true }).first().click(); await sleep(1200);
    await P.getByRole('button', { name: /^Start$/ }).first().click({ timeout: 3000 }).catch(() => {}); await sleep(1500);
    await shot('triage'); await snap('triage-list');
    const n = await P.$$eval('.mail-row', els => els.filter(e => e.offsetParent).length); mark('triage-rows', n);
    for (let i = 0; i < n; i++) { await P.locator('.mail-row').filter({ visible: true }).nth(i).click({ timeout: 5000 }).catch(() => {}); await sleep(1100); await shot('row' + i); await snap('row' + i); }
  }
  res.clkEnd = await clk();
  for (let i = 0; i < 3; i++) { await P.evaluate(() => window.__test.minigame.close()).catch(() => {}); await sleep(1500); await shot('closeK' + i); mark('notif-after-close' + i, await P.evaluate(() => ({ toasts: window.__toasts.length, c: (document.getElementById('notification-container') || {}).innerText })));}
  await sleep(2500); await shot('after_close_final');
} catch (e) { fail = String(e).slice(0, 500); mark('ERROR', fail); await shot('error'); }
clearInterval(watcher);
res.fail = fail; res.scans = scans; res.events = events;
res.clkSamples = await P.evaluate(() => window.__clk); res.toasts = await P.evaluate(() => window.__toasts); res.toastShots = toastShots;
res.errs = L.errs.slice(0, 10);
fs.writeFileSync(`${out}/result.json`, JSON.stringify(res, null, 1));
await L.browser.close(); process.exit(0);
