// ca19 train B live proof. node ca19-proofb.mjs <gid> <port> <outDir> <route: monday|now|ignore>
// Runs the whole kiosk (five-beat reveal, flip, defend, inbox), steps away, times Niamh's walk and Darren's restart
// ask, takes the route, then reads the debrief montage and Anjali's follow-up. Records /tts responses.
import fs from 'node:fs';
import { chromium } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/node_modules/playwright/index.mjs';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const [gid, port, out, route] = process.argv.slice(2);
const tag = route;
const choices = { restart_prompt: { monday: 'postpone_again', now: 'restart_now', ignore: 'restart_tonight' }[route], fake_update: 'close_check', enable_content: 'reply_ask', security_alert: 'allow_it', save_location: 'move_to_drive' };
const res = { gid, route, steps: [], errs: [], tts: [], timeline: [], barks: [], beats: [] };
const step = (name, pass, ev = {}) => { res.steps.push({ name, pass, ...ev }); console.log(name, pass === null ? 'INFO' : pass ? 'PASS' : 'FAIL', JSON.stringify(ev).slice(0, 700)); };
const EXEC = '/home/cliffe/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
fs.mkdirSync(out, { recursive: true });
let browser, page;
const save = () => fs.writeFileSync(`${out}/${tag}_result.json`, JSON.stringify(res, null, 1));
const boot = async () => {
  browser = await chromium.launch({ headless: true, executablePath: EXEC });
  page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  page.on('pageerror', e => res.errs.push(String(e).slice(0, 300)));
  page.on('response', async r => {
    if (!/\/tts/.test(r.url()) || r.request().method() !== 'POST') return;
    let body = ''; try { body = (r.request().postData() || '').slice(0, 200); } catch (_) {}
    res.tts.push({ t: Date.now(), status: r.status(), ct: r.headers()['content-type'] || null, len: r.headers()['content-length'] || null, body });
  });
  await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
  await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    await sleep(3000);
    if (i % 4 === 3) await page.keyboard.press('Space').catch(() => {});
    ready = await page.evaluate(() => !!(window.gameScenario && window.rooms && window.__test && window.player?.body)).catch(() => false);
  }
  if (!ready) throw new Error('not ready');
  await sleep(2500);
  for (let i = 0; i < 6; i++) {
    const st = await page.evaluate(() => window.__test.getState?.() ?? null).catch(() => null);
    await page.evaluate(() => { try { window.phoneRinger?.close?.(); } catch (_) {} });
    if (st?.blockingUi) { await page.evaluate(b => window.__test.dismissBlockingUi(/tutorial/i.test((b.classes || '') + b.text) ? 'figure it out' : null), st.blockingUi).catch(() => {}); await sleep(700); continue; }
    if (st?.activeMinigame) { await page.evaluate(() => window.__test.minigame.close()).catch(() => {}); await sleep(700); continue; }
    break;
  }
  await page.evaluate(() => { const o = document.getElementById('game-menu-overlay'); if (o?.classList.contains('visible')) o.querySelector('button')?.click(); });
  await sleep(500);
  await page.evaluate(f => window.__test.throttleFps(f), 20);
  await closeBrief();
  await page.evaluate(() => { if (window.__barks) return; window.__barks = []; const bs = window.barkSystem, orig = bs.showBark.bind(bs); bs.showBark = (p) => { window.__barks.push({ t: Date.now(), npc: p?.npcId, text: (p?.message || p?.text || '').slice(0, 120), cont: !!p?.continuation }); return orig(p); }; }).catch(() => {});
};
const shot = async n => { try { await page.screenshot({ path: `${out}/${tag}_${n}.png` }); } catch (e) {} };
const which = () => page.evaluate(() => { const w = window.__test.minigame.which?.() ?? null; return w && typeof w === 'object' ? w.id : w; }).catch(() => null);
const tstate = () => page.evaluate(() => window.MinigameFramework?.currentMinigame?.getTestState?.() ?? null).catch(() => null);
const sbx = async () => (await tstate())?.sandbox ?? null;
const bodyText = () => page.evaluate(() => document.body.innerText.replace(/\n+/g, ' | ')).catch(() => '');
const txt = sel => page.evaluate(s => [...document.querySelectorAll(s)].map(e => e.innerText.replace(/\n+/g, ' | ')).join(' || '), sel).catch(() => '');
const click = (s, t = 4000) => page.click(s, { timeout: t }).then(() => true, e => String(e).slice(0, 120));
const globals = () => page.evaluate(() => { const g = window.gameState?.globalVariables ?? {}; const o = {}; for (const [k, v] of Object.entries(g)) if (/^kit_ca19|^kit_(quiet|defend_done|caught|attack_done)/.test(k)) o[k] = v; return o; }).catch(() => ({}));
const npcPos = id => page.evaluate(i => { const s = Object.entries(window.rooms || {}).flatMap(([rid, r]) => (r.npcSprites || []).map(sp => [rid, sp])).find(([, sp]) => sp?.npcId === i); return s ? { x: Math.round(s[1].x), y: Math.round(s[1].y), room: s[0] } : null; }, id).catch(() => null);
const playerPos = () => page.evaluate(() => ({ x: Math.round(window.player?.x ?? 0), y: Math.round(window.player?.y ?? 0), room: window.currentPlayerRoom })).catch(() => null);
const barksNow = () => page.evaluate(() => (window.__barks || []).filter(b => !b.cont)).catch(() => []);
const dialogue = () => page.evaluate(() => window.__test.getState?.()?.dialogue ?? null).catch(() => null);
const closeBrief = async () => {
  for (let i = 0; i < 6; i++) {
    const w = await which();
    const st = await page.evaluate(() => window.__test.getState?.() ?? null).catch(() => null);
    if (!w && !st?.blockingUi) return true;
    if (w && /note/i.test(String(w))) {
      const c = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => x.offsetParent !== null && /^continue$/i.test(x.innerText.trim())); if (b) { b.click(); return true; } return false; }).catch(() => false);
      if (!c) await page.evaluate(() => window.__test.minigame.close()).catch(() => {});
    } else if (st?.blockingUi) await page.evaluate(() => window.__test.dismissBlockingUi(null)).catch(() => {});
    else await page.evaluate(() => window.__test.minigame.close()).catch(() => {});
    await sleep(900);
  }
  return !(await which());
};
const closeAll = async () => { for (let i = 0; i < 6 && (await which()); i++) { await page.evaluate(() => window.__test.minigame.close()).catch(() => {}); await sleep(900); } };
const openKiosk = async () => { await page.evaluate(() => window.__test.interact('training_kiosk')).catch(() => {}); await sleep(1500); };
const clickBtnRe = re => page.evaluate(r => { const b = [...document.querySelectorAll('button')].find(x => x.offsetParent !== null && !x.disabled && new RegExp(r, 'i').test(x.innerText.trim())); if (b) { b.click(); return b.innerText.trim(); } return null; }, re).catch(() => null);
const btns = () => page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.innerText.trim()).filter(Boolean)).catch(() => []);

const runBeats = async () => {
  for (let b = 0; b < 5; b++) {
    const s0 = await sbx();
    if (!s0) { step(`beat${b + 1}-open`, false, { which: await which() }); return; }
    const beatId = s0.beat; const pick = choices[beatId];
    await click(`.epr-sbx-radio[value="${pick}"]`); await sleep(400);
    await click('.epr-sbx-check'); await sleep(900);
    const s1 = await sbx();
    const rec = { beat: beatId, pick, phase: s1?.phase, mark: s1?.mark, better: s1?.better, chip: await txt('.epr-sbx-chip'), why: await txt('.epr-sbx-why'), betterLine: await txt('.epr-sbx-better'), tally: await txt('.epr-sbx-tally') };
    if (b === 0 || b === 4) await shot(`beat${b + 1}_checked`);
    const betterOk = s1?.mark === 'shut' ? (!s1?.better && !rec.betterLine) : (!!s1?.better && rec.betterLine.includes('Better:') && rec.betterLine.includes(s1.better));
    step(`reveal-beat${b + 1}-${beatId}`, s1?.phase === 'reveal' && !!rec.chip && !!rec.why && betterOk && (b < 4 ? !rec.tally : !!rec.tally), rec);
    res.beats.push(rec);
    await click('.epr-sbx-next'); await sleep(900);
  }
};
const toSandbox = async () => {
  for (let i = 0; i < 40; i++) {
    if (await page.$('.epr-sbx-radio')) return true;
    for (const s of ['.epr-start', '.epr-launch', '.aw-continue']) { if (await page.$(s)) { await page.click(s).catch(() => {}); await sleep(900); break; } }
    await sleep(600);
  }
  return !!(await page.$('.epr-sbx-radio'));
};


await boot();
res.pre = { which: await which(), blocking: (await page.evaluate(() => window.__test.getState?.()?.blockingUi ?? null)), g: await globals() };
for (const id of ['kit_niamh_doherty']) {
  const mv = await page.evaluate(i => window.__test.moveToNear(i), id).catch(e => String(e).slice(0, 100));
  const it = await page.evaluate(i => window.__test.interact(i), id).catch(e => String(e).slice(0, 100));
  await sleep(1500);
  const lines = [];
  for (let k = 0; k < 20; k++) {
    const d = await dialogue(); if (!d) break;
    if (d.text) { lines.push(String(d.text).slice(0, 300)); await shot('niamh_line' + k); }
    if (d.awaitingChoice) { const o = (d.choices || []).map(c => String(c.text ?? c.label ?? c)); lines.push({ options: o }); const lab = o[0].replace(/^\d+\.\s*/, ''); await page.evaluate(p => window.__test.minigame.choose(p), '^' + lab.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 30)).catch(() => {}); await sleep(900); }
    else { await page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {}); await sleep(700); }
  }
  res.niamh = { mv: typeof mv === 'object' ? mv?.ok : mv, it: typeof it === 'object' ? it?.ok : it, lines };
}
console.log(JSON.stringify(res.pre), JSON.stringify(res.niamh).slice(0, 1500));
console.log('tts', JSON.stringify(res.tts.map(t => [t.status, t.body.slice(0, 90)])));
save(); await browser.close();
