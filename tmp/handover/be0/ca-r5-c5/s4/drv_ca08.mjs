// ca08: noBlame opener above the seat replay, Darren bark and on-topic chat. Usage: BRANCH=caught|other node drv_ca08.mjs <gid> <port> <out>
import { launch, sleep } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-r5-c5/tools/playtest/ca0_proofs/_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const BRANCH = process.env.BRANCH || 'caught';
const L = await launch(gid, port, out);
await L.page.evaluate(() => { window.__barkSeen = []; const seen = new Set(); const scan = (n) => { const t = (n.textContent || ''); const m = t.match(/My screen's locked me out[^\n]{0,80}/); if (m && !seen.has(m[0])) { seen.add(m[0]); window.__barkSeen.push({ t: Date.now(), text: m[0], cls: (n.className || n.parentElement?.className || '').toString().slice(0, 60) }); } }; new MutationObserver((ms) => { for (const m of ms) { m.addedNodes.forEach((n) => scan(n.nodeType === 1 ? n : n.parentElement || document.body)); if (m.type === 'characterData') scan(m.target.parentElement || document.body); } }).observe(document.body, { childList: true, subtree: true, characterData: true }); });
await L.page.evaluate(() => { window.__barkCalls = []; const bs = window.barkSystem; if (bs && !bs.__wrapped) { bs.__wrapped = true; const o = bs.showBark.bind(bs); bs.showBark = (pl = {}) => { const r = o(pl); window.__barkCalls.push({ t: Date.now(), npc: pl.npcId, msg: String(pl.message ?? pl.text ?? '').slice(0, 120), route: bs.lastRoute?.route ?? null }); return r; }; } });
const res = { branch: BRANCH, steps: [] };
const step = (n, o = {}) => { res.steps.push({ n, ...o }); console.log(n, JSON.stringify(o).slice(0, 700)); };
const btns = () => L.page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => (b.innerText || '').trim()).filter(Boolean).slice(0, 30));
const txt = () => L.page.evaluate(() => (document.querySelector('.minigame-container, .minigame-overlay, #minigame-container')?.innerText || document.body.innerText).replace(/\n+/g, ' | ').slice(0, 1200));
const click = async (sel) => { await L.page.waitForSelector(sel, { timeout: 8000 }); await L.page.click(sel); await sleep(500); };
const openKiosk = async () => { const r = await L.page.evaluate(() => window.__test.interact('training_kiosk')); await sleep(1500); if (!r?.ok) step('interact-failed', r); };
const pressText = (re) => L.page.evaluate((r) => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && new RegExp(r, 'i').test((b.innerText || '').trim())); if (!b) return false; b.click(); return true; }, re);
const G = () => L.page.evaluate(() => Object.fromEntries(Object.entries(window.gameState?.globalVariables ?? {}).filter(([k]) => /kit_|ca08/.test(k))));
if (!process.env.CHATONLY) {
// brief
if (!process.env.RESUME) for (let i = 0; i < 4; i++) { if (!(await pressText('^(continue|open the first hour)$'))) break; await sleep(900); }
if (!process.env.RESUME) {
await openKiosk();
await L.page.getByRole('button', { name: /^open the first hour$/i }).first().click({ timeout: 8000 }).catch(() => {}); await sleep(3500);
await L.page.locator('.epr-start').first().click({ timeout: 3000 }).catch(() => {});
await L.page.locator('.epr-launch').first().click({ timeout: 3000 }).catch(() => {}); await sleep(800);
for (const id of ['read', 'rule', 'copy', 'reply', 'reset', 'phone']) { await click(`[data-action="${id}"]`); }
await click('.epr-tc-take'); await sleep(800);
const nb = () => L.page.evaluate(() => { const p = document.querySelector('.epr-tc-noblame'); const seat = document.querySelector('.epr-tc-seat'); const kids = seat ? [...seat.children].map(c => c.className) : []; return { text: p?.textContent ?? null, order: kids }; });
step('seat-opening', await nb()); await L.shot('01_seat_opening_noblame');
await click('[data-mode="tell"]'); await sleep(1800);
step('seat-after-pick', await nb()); await L.shot('02_seat_after_pick_noblame');
await click('.epr-tc-continue'); await sleep(1800);
step('after-continue', { g: await G(), text: (await txt()).slice(0, 300) });
}
// defend
const PLAN = { "I think I've sent something to the wrong client": 'report', 'Sign-in prompt': BRANCH === 'caught' ? 'report' : 'trust', 'Your settlement payment': 'report', 'Your claims system password was reset': 'report', 'Your files are locked': 'report', 'Planned maintenance on the claims system, Saturday 08:00 to 12:00': 'report' };
const selectSubject = (s) => L.page.evaluate((subj) => { const all = [...document.querySelectorAll('body *')].filter(e => e.offsetParent); let el = all.find(e => e.children.length === 0 && (e.textContent || '').trim() === subj); if (!el) el = all.filter(e => (e.textContent || '').includes(subj) && (e.textContent || '').length < subj.length + 120).sort((a, b) => a.textContent.length - b.textContent.length)[0]; if (!el) return false; el.click(); return true; }, s);
const verdict = (v) => L.page.evaluate((vv) => { const b = document.querySelector(`.tri-verdict.verdict-${vv}`); if (!b || !b.offsetParent) return false; b.click(); return true; }, v);
const confirmSheets = async () => { for (let i = 0; i < 3; i++) { const open = await L.page.evaluate(() => !!document.querySelector('.tri-sheet')); if (!open) return; await L.page.evaluate(() => document.querySelector('.tri-confirm')?.click()); await sleep(700); } };
await openKiosk(); await sleep(800);
if (await pressText('^skip this part$')) { step('skipped-say-it'); await sleep(1500); }
for (let i = 0; i < 6; i++) { const ok = (await pressText('^continue$')) || (await pressText('^open the inbox$')) || (await pressText('^start$')); if (!ok) break; await sleep(1200); }
step('inbox', { text: (await txt()).slice(0, 300) });
for (const [s, v] of Object.entries(PLAN)) { const sel = await selectSubject(s); await sleep(500); const ok = sel && await verdict(v); await sleep(500); await confirmSheets(); await sleep(500); step('answer ' + s, { sel, ok, v }); }
await L.page.evaluate(() => document.querySelector('.tri-finish')?.click()); await sleep(1500);
// advance until the step-away panel offers "Check the workstation"
let went = false;
for (let i = 0; i < 40 && !went; i++) {
  if (await pressText('^check the workstation$')) { went = true; break; }
  const st = await L.page.evaluate(() => { const s = window.__test.getState?.() ?? {}; return { mg: window.MinigameFramework?.currentMinigame?.constructor?.name ?? null, dlg: s.dialogue ? { choices: (s.dialogue.choices ?? []).map(c => c.text ?? c.label ?? String(c)) } : null }; }).catch(() => ({}));
  if (st.dlg?.choices?.length) await L.page.evaluate((c) => window.__test.minigame.clickText(c), st.dlg.choices[0]).catch(() => null);
  else if (st.dlg) await L.page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {});
  else if (!(await pressText('^(see result|see the result|next|continue|finish)$')) && !st.mg) await openKiosk();
  if (i % 4 === 0) step('adv' + i, { mg: st.mg, text: (await txt()).slice(0, 200), btns: await btns() });
  await sleep(1300);
}
step('step-away-clicked', { went, g: await G() }); await L.shot('03_stepaway_panel_done');
await sleep(800);
await L.page.evaluate(() => window.MinigameFramework?.currentMinigame?.requestClose?.()).catch(() => {}); await sleep(500);
// Darren arrives and barks
let bark = null;
for (let i = 0; i < 60 && !bark; i++) {
  const c = await L.page.evaluate(() => window.__barkCalls.find(x => /locked me out/.test(x.msg)) ?? null);
  if (c) { bark = c.msg; step('bark-call', c); await L.shot('04a_darren_bark_bubble'); await sleep(600); await L.shot('04b_darren_bark_bubble'); break; }
  await sleep(500);
}
for (let i = 0; i < 0 && !bark; i++) {
  bark = await L.page.evaluate(() => { if (window.__barkSeen?.length) return window.__barkSeen[0].text; const t = document.body.innerText; const m = t.match(/My screen's locked me out[^\n]*/); return m ? m[0] : null; });
  if (!bark) await sleep(1000);
}
step('bark', { seen: await L.page.evaluate(() => window.__barkSeen), bark, g: await G() }); await L.shot('04_darren_bark');
const bt = await L.page.evaluate(() => { const e = [...document.querySelectorAll('[class*="bark"]')].map(n => (n.innerText || '').trim()).filter(Boolean); return e.slice(0, 5); }); step('bark-elements', { bt });
}
// chat
await L.page.evaluate(() => { const c = document.querySelector('.npc-bark-clear-all'); c?.click(); });
const r = await L.page.evaluate(() => window.__test.interact('kit_darren_price')); step('interact-darren', { ok: r?.ok, via: r?.via, opened: r?.opened });
await sleep(1500);
const dlg = () => L.page.evaluate(() => { const d = window.__test.getState?.()?.dialogue ?? null; return d ? { speaker: d.speaker ?? null, text: String(d.text ?? d.currentText ?? '').slice(0, 300), choices: (d.choices ?? []).map(c => c.text ?? c.label ?? String(c)) } : null; });
for (let i = 0; i < 6; i++) { const d = await dlg(); step('chat' + i, d ?? {}); if (i === 0 || i === 1) await L.shot(`05_darren_chat_${i}`); if (!d) break; if (d.choices?.length) await L.page.evaluate((t) => window.__test.minigame.clickText(t), d.choices[0]).catch(() => {}); else await L.page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {}); await sleep(1200); }
step('end', { g: await G() });
L.save('driver_result.json', { ...res, errs: L.errs });
await L.browser.close();
