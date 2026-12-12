// Live check for ca/ca00-minors-1212 (ca00_first_play). Headless, own keyless game row, real taps from the front.
// Usage: node run.mjs <gameId> <port>   Writes shots and results.json beside this file.
import { writeFileSync } from 'node:fs';
import { open, dismiss, ev, dlg } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca00-minors/tools/playtest/m01-ol-lib.mjs';

const [gid, port] = process.argv.slice(2);
const OUT = '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/tmp/handover/ca0/ca00-minors-proof';
const norm = (s) => (s || '').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
const EXPECT_AIM = 'Get set for your first episode';
const EXPECT_SCOPE = 'Everything here is practice. Your results reach your organiser; nothing else you do leaves the game.';
const EXPECT_ANJALI = "Welcome. I'm Anjali, I look after security here. The kiosk has a quick brief, and the team here are friendly if you want to say hello first.";
const EXPECT_ANJALI_AGAIN = 'Take your time. The kiosk is ready when you are.';
const EXPECT_END = "Episode 1, Invoice fraud, is next in your episode list. Start whenever you're ready.";

const R = { gid, port, checks: {}, talks: {}, log: [] };
const note = (m) => { R.log.push(m); console.log(m); };

const h = await open(gid, port, { skipResume: true });
const { page } = h;
for (const ev_ of ['uncaughtException', 'unhandledRejection']) process.on(ev_, async (e) => { console.error('FATAL', e); try { await h.browser.close(); } catch {} process.exit(1); });
await page.setViewportSize({ width: 1400, height: 1000 });
await ev(h, () => window.__test.throttleFps?.(20));
await dismiss(h);
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png` });
const bodyText = () => ev(h, () => document.body.innerText || '').then(norm);
// The Escape in dismiss can open the pause menu (game-menu-overlay). Close it so taps reach the game.
async function closePause() {
  for (let i = 0; i < 4; i++) {
    const paused = await ev(h, () => { const o = document.getElementById('game-menu-overlay'); return !!(o && o.classList.contains('visible')); });
    if (!paused) return;
    note('pause menu open, pressing Escape to close it');
    await page.keyboard.press('Escape');
    await h.t(700);
  }
}
await closePause();

await h.t(1500);
await shot('01_start');
R.checks.aimTitle = { expected: EXPECT_AIM, found: (await bodyText()).includes(EXPECT_AIM) };

async function closeMenu() {
  for (let i = 0; i < 3; i++) {
    const open = await ev(h, () => { const o = document.getElementById('be-interaction-menu-overlay'); return !!(o && o.offsetParent !== null); });
    if (!open) return;
    note('interaction menu open, pressing Escape');
    await page.keyboard.press('Escape');
    await h.t(600);
  }
}
async function talk(id, label) {
  await closePause();
  const mv = await ev(h, (i) => window.__test.moveToNear(i, { timeoutMs: 40000 }), id);
  await h.t(600);
  const sp = await ev(h, (i) => { const s = window.npcBehaviorManager.getBehavior(i).sprite; return { x: Math.round(s.x), y: Math.round(s.y) }; }, id);
  const tap = await ev(h, ([x, y]) => window.__test.clickAt(x + 12, y), [sp.x, sp.y]);
  note(`${label}: moveToNear ${JSON.stringify(mv).slice(0, 120)} tap ${JSON.stringify(tap).slice(0, 160)}`);
  await h.t(600);
  const menuOpen = await ev(h, () => { const o = document.getElementById('be-interaction-menu-overlay'); return !!(o && o.offsetParent !== null); });
  if (menuOpen) {
    const picked = await page.evaluate((re) => {
      const rx = new RegExp(re, 'i');
      const el = [...document.querySelectorAll('#be-interaction-menu-overlay *')].find((e) => e.children.length < 3 && rx.test(e.textContent || '') && e.offsetParent !== null);
      if (el) { el.click(); return el.textContent.trim().slice(0, 60); }
      return null;
    }, label.replace(/\d+$/, ''));
    note(`${label} interaction menu was open, picked: ${picked}`);
    await h.t(1000);
  }
  await h.t(1200);
  const lines = [];
  const toastAt = {};
  for (let i = 0; i < 30; i++) {
    const d = await dlg(h);
    if (!d.active) break;
    const body = (d.text || '').split('\n').filter((x) => x.trim() && !/^(×|Skip)/.test(x.trim()) && !/^\d\./.test(x.trim()));
    const last = norm(body[body.length - 1] || '');
    const choice = d.controls.some((c) => /^\d\./.test(c));
    if (last && last !== lines[lines.length - 1]) {
      await h.t(2500);
      lines.push(last);
      toastAt[lines.length] = await ev(h, () => /Task Complete/.test(document.body.innerText));
      await shot(`${label}_line${String(lines.length).padStart(2, '0')}`);
      note(`${label} line ${lines.length}: ${last.slice(0, 160)} | choices: ${JSON.stringify(d.controls).slice(0, 200)}`);
    }
    if (choice) {
      const r = await ev(h, () => window.__test.minigame.chooseMatching('Thanks, Anjali|See you later'));
      note(`${label} picked choice: ${JSON.stringify(r).slice(0, 120)}`);
      await h.t(900);
      continue;
    }
    await page.keyboard.press('Space');
    await h.t(900);
  }
  await h.t(1200);
  const afterClose = await ev(h, () => /Task Complete/.test(document.body.innerText));
  await shot(`${label}_after_close`);
  R.talks[label] = { lines, toastAtLine: toastAt, taskCompleteVisibleAfterClose: afterClose };
  return lines;
}

// Check 3 part 1: Niamh first, so her closing line is the one a toast could cover.
const niamh = await talk('kit_niamh_doherty', 'niamh');
R.checks.niamhClosingLine = { line: niamh[niamh.length - 1] || null, taskCompleteOnClosingLine: R.talks.niamh.toastAtLine[niamh.length] ?? null, taskCompleteAfterClose: R.talks.niamh.taskCompleteVisibleAfterClose };

// Objectives panel after Niamh: say_hello should tick.
await h.t(800);
await shot('02_objectives_after_niamh');
R.checks.objectivesAfterNiamh = await ev(h, () => {
  const rows = [...document.querySelectorAll('*')].filter((e) => e.children.length === 0 && /say hello/i.test(e.textContent || ''));
  return rows.slice(0, 3).map((e) => { const row = e.closest('li, div, tr') || e; return { text: (row.innerText || row.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160), cls: (row.className || '').toString().slice(0, 160) }; });
});

const anjali1 = await talk('anjali_rao', 'anjali1');
R.checks.anjaliFirst = { expected: EXPECT_ANJALI, found: norm(anjali1.join(' ')).includes(EXPECT_ANJALI) };
const anjali2 = await talk('anjali_rao', 'anjali2');
R.checks.anjaliAgain = { expected: EXPECT_ANJALI_AGAIN, found: norm(anjali2.join(' ')).includes(EXPECT_ANJALI_AGAIN) };

const darren = await talk('kit_darren_price', 'darren');
R.checks.darrenLines = darren;

// Kiosk card 1 and the rest of the brief.
await closePause();
await closeMenu();
note('kiosk move ' + JSON.stringify(await ev(h, () => window.__test.moveToNear('training_kiosk', { timeoutMs: 40000 }))).slice(0, 160));
await h.t(600);
note('kiosk interact ' + JSON.stringify(await ev(h, () => window.__test.interact('training_kiosk'))).slice(0, 160));
await h.t(1500);
for (let i = 0; i < 4; i++) {
  const b = await page.$('.epr-brief-card .epr-start, .tri-start');
  if (!b || !(await b.isVisible().catch(() => false))) break;
  await b.click({ timeout: 4000 }).catch(() => {});
  await h.t(800);
}
await h.t(800);
const card1 = await bodyText();
R.checks.kioskCard1 = { expected: EXPECT_SCOPE, found: card1.includes(EXPECT_SCOPE) };
await shot('08_kiosk_card1');

let endFound = false;
for (let i = 0; i < 16; i++) {
  const t = await bodyText();
  if (t.includes('is next in your episode list')) { endFound = true; break; }
  const btns = await page.evaluate(() => [...document.querySelectorAll('button')]
    .filter((e) => e.offsetParent !== null && !e.disabled && /^(next|got it|continue|done|finish|ok)\b/i.test(e.textContent.trim()))
    .map((e) => e.textContent.trim()));
  note(`card loop ${i}: buttons ${JSON.stringify(btns)}`);
  if (!btns.length) break;
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((e) => e.offsetParent !== null && !e.disabled && /^(next|got it|continue|done|finish|ok)\b/i.test(e.textContent.trim()));
    if (b) b.click();
  });
  await h.t(900);
}
await h.t(800);
const endText = await bodyText();
R.checks.endScreen = { expected: EXPECT_END, found: endText.includes(EXPECT_END), seenEndBlock: endFound };
await shot('09_end_screen');

R.errs = h.errs;
writeFileSync(`${OUT}/results.json`, JSON.stringify(R, null, 2));
console.log('RESULTS_WRITTEN');
await h.browser.close();
process.exit(0);
