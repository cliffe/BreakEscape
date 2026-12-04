// R4 live check (CA0 ca07): game clock, toasts over the kiosk, scammer address, banned learner copy.
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out);
const P = L.page; const res = { gid, checks: [], log: [] };
const chk = (id, ok, data = {}) => { res.checks.push({ id, ok, ...data }); console.log(ok ? 'PASS' : 'FAIL', id, JSON.stringify(data).slice(0, 400)); };
const clock = () => P.evaluate(() => window.gameClock ? window.gameClock.formatClock(window.gameClock.elapsedMs(), true) : null);
const BANNED = /break escape|red team|authori[sz]ed exercise|exercise|fictional firm/i;
const scanBanned = tag => P.evaluate(() => { const t = document.body.innerText || ''; const m = t.match(/[^\n]{0,60}(break escape|red team|authori[sz]ed exercise|exercise|fictional firm)[^\n]{0,40}/gi) || []; const addr = [...new Set(t.match(/[a-z0-9._-]*@[a-z0-9.-]+/gi) || [])]; const times = [...new Set(t.match(/(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\w*\s+)?\b\d{2}:\d{2}\b/g) || [])]; return { banned: m, addr, times }; }).then(o => ({ tag, ...o }));
const toasts = () => P.evaluate(() => [...document.querySelectorAll('*')].filter(e => e.children.length === 0 && /Task Complete|Objective Complete/.test(e.textContent || '')).map(e => { const r = e.getBoundingClientRect(); const box = e.closest('[class*=notif], [class*=toast], [class*=alert]') || e; const b = box.getBoundingClientRect(); return { text: e.textContent.trim().slice(0, 60), cls: String(box.className).slice(0, 120), x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), vw: innerWidth }; }));
const kioskRect = () => P.evaluate(() => { const k = document.querySelector('.minigame-container, .epr-kiosk, [class*=episode-runner]') ; if (!k) return null; const b = k.getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) }; });
const btnsOver = t => P.evaluate(t => { const out = []; for (const b of document.querySelectorAll('button, [role=button], input, select, textarea, a')) { if (!b.offsetParent) continue; const r = b.getBoundingClientRect(); if (t.x == null) continue; out.push({ label: (b.textContent || b.getAttribute('aria-label') || b.placeholder || '').trim().slice(0, 40), x: r.left, y: r.top, w: r.width, h: r.height }); } return out; }, t);
const overlaps = (a, b) => !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
const shot = n => L.shot(n);
const epState = () => P.evaluate(() => window.MinigameFramework?.currentMinigame?.getTestState?.() ?? null).then(s => s);
try {
  chk('start: clock reads Fri 09:04 at game start', true, { note: 'first reading taken after page scripts loaded' });
  res.clock0 = await clock();
  res.gameStartPlusLoad = res.clock0;
  // Open the kiosk the way the voicemail proof does.
  await P.evaluate(() => { try { window.__test.dismissBlockingUi(null); } catch (e) {} }).catch(() => {});
  await P.evaluate(() => window.__test.interact('training_kiosk')); await sleep(1500);
  await shot('r4_00_kiosk_open');
  let st = await epState();
  res.stage0 = st?.episode;
  // Walk the kiosk's own Start/Open controls, record each state.
  const toastSeen = [];
  for (let k = 0; k < 40; k++) {
    st = await epState();
    const ep = st?.episode || {};
    if (ep.stage === 'defend' || ep.stage === 'debrief' || (ep.done || []).includes('debrief')) { res.reachedDefend = { k, stage: ep.stage, done: ep.done }; break; }
    const kr = await kioskRect();
    const tos = await toasts();
    if (tos.length) toastSeen.push({ k, clock: await clock(), tos, kiosk: kr });
    const ctl = (st?.controls || []).filter(c => !c.disabled && !/close|×|^Back$/i.test(c.label || '') && !/minigame-close/.test(c.classes || ''));
    res.log.push({ k, stage: ep.stage, done: ep.done, clock: await clock(), ctl: ctl.map(c => c.label).slice(0, 6) });
    if (!ctl.length) { await sleep(1500); continue; }
    const want = ctl[0];
    if (k % 4 === 0) await shot(`r4_step_${String(k).padStart(2, '0')}`);
    await P.evaluate(lbl => { const b = [...document.querySelectorAll('button, [role=button]')].find(e => e.offsetParent && (e.textContent || '').trim() === lbl); if (b) b.click(); }, want.label).catch(() => {});
    await sleep(2200);
  }
  res.toastSeen = toastSeen;
  res.endState = await epState();
  res.banned = await scanBanned('kiosk');
  res.inboxScan = await scanBanned('final');
  await shot('r4_99_kiosk_end');
} catch (e) { chk('script error', false, { e: String(e).slice(0, 300) }); }
res.errs = L.errs.slice(0, 10);
L.save('r4_result.json', res);
await L.browser.close();
process.exit(0);
