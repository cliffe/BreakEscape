// CA0 re-gate live proof for ca06 (branch fix/ca06-regate). Headless, keyless.
// Usage: node ca06_regate_driver.mjs <gameId> <port> <outDir>
// Drives the real kiosk path: brief, research, write, flip, defend (triage), debrief, then the step-away cue.
import fs from 'node:fs';
import { launch, sleep } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca06-regate/tools/playtest/ca0_proofs/_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out);
const log = [];
const note = (k, v) => { const e = { k, v }; log.push(e); console.log(k, JSON.stringify(v).slice(0, 700)); };
const snap = () => L.page.evaluate(() => {
  const mg = document.querySelector('.minigame-container, .minigame-overlay, #minigame-container');
  const text = (mg?.innerText || document.body.innerText || '').replace(/\n+/g, ' | ').slice(0, 1400);
  const btns = [...document.querySelectorAll('button')].filter(b => b.getClientRects().length)
    .map(b => ({ c: (b.className || '').toString().split(' ')[0], t: (b.innerText || '').trim().slice(0, 80) })).filter(b => b.t);
  return { text, btns, tri: !!document.querySelector('.tri-verdict') };
});
const tstate = () => L.page.evaluate(() => window.MinigameFramework?.currentMinigame?.getTestState?.() ?? null).catch(() => null);
const clickText = t => L.page.evaluate(x => window.__test.minigame.clickText(x), t).catch(e => ({ ok: false, error: String(e).slice(0, 200) }));
const clickBtn = (re, excl = /^(close|skip|back|cancel|×)/i) => L.page.evaluate(([r, e]) => {
  const rx = new RegExp(r, 'i'), ex = new RegExp(e, 'i');
  const b = [...document.querySelectorAll('button')].find(b => b.getClientRects().length && rx.test((b.innerText || '').trim()) && !ex.test((b.innerText || '').trim()));
  if (b) { b.click(); return (b.innerText || '').trim(); } return null;
}, [re.source, excl.source]);
const sleepMs = sleep;
const rep = [];

// Triage: one verdict per item. Dermot's text (e6_chat_new_number) gets Report plus the new-number tick; the parking permit gets Report.
async function doTriage() {
  await L.page.click('.tri-start', { timeout: 8000 }).catch(() => {}); await sleepMs(1200);
  const t0 = await tstate();
  const msgs = (t0?.triage?.messages ?? []);
  note('triage-items', msgs.map(m => ({ id: m.id, subject: m.subject ?? null, from: m.from ?? m.sender ?? null })));
  for (const m of msgs) {
    const isDermot = m.id === 'e6_chat_new_number';
    const sub = await clickText(m.subject ?? m.id); await sleepMs(700);
    const shotName = isDermot ? 'a_01_dermot_open' : `tri_${m.id}_open`;
    await L.shot(shotName);
    const before = await snap();
    await L.page.click('.tri-verdict[data-verdict="report"]', { timeout: 4000 }).catch(e => note('verdict-fail', String(e).slice(0, 120)));
    await sleepMs(800);
    const chipInfo = await L.page.evaluate(() => {
      const chips = [...document.querySelectorAll('.tri-chips label, .tri-chips input[type=checkbox]')];
      return { n: chips.length, labels: [...document.querySelectorAll('.tri-chips')].map(c => c.innerText.replace(/\n+/g, ' | ')).slice(0, 2),
        choices: [...document.querySelectorAll('.tri-choice-option')].map(c => (c.innerText || '').trim()).slice(0, 8) };
    });
    rep.push({ id: m.id, sub: sub?.ok ?? sub, chipInfo });
    note('after-report-' + m.id, chipInfo);
    if (isDermot) {
      await L.shot('a_02_dermot_tick_sheet');
      const ticked = await L.page.evaluate(() => {
        const lab = [...document.querySelectorAll('.tri-chips label, .tri-chips *')].find(e => /texting from a number I haven.t saved/i.test(e.innerText || e.textContent || ''));
        const input = lab?.querySelector?.('input') || (lab?.tagName === 'INPUT' ? lab : null) || lab?.closest?.('label')?.querySelector?.('input');
        if (input) { input.click(); return 'input'; }
        if (lab) { lab.click(); return 'label'; }
        return null;
      });
      note('a-tick-clicked', ticked);
      await sleepMs(500); await L.shot('a_03_dermot_ticked');
    } else {
      const c = await L.page.evaluate(() => { const i = document.querySelector('.tri-chips input[type=checkbox]'); if (i) { i.click(); return true; } return false; });
      if (c) await sleepMs(300);
    }
    for (let i = 0; i < 3 && await L.page.$('.tri-confirm'); i++) { await L.page.click('.tri-confirm').catch(() => {}); await sleepMs(800); }
    const after = ((await tstate())?.triage?.messages ?? []).find(x => x.id === m.id);
    note('answered-' + m.id, { verdict: after?.verdict ?? null, keys: Object.keys(after || {}) });
    if (await L.page.$('.tri-next')) { await L.page.click('.tri-next').catch(() => {}); await sleepMs(600); }
  }
}

// Brief and attacker stages: advance with the first sensible button, pick the first option in a choice list.
const r0 = await L.page.evaluate(() => window.__test.interact('training_kiosk')); await sleepMs(1500);
note('interact', { ok: r0?.ok ?? null });
let triageDone = false, lastText = '';
for (let i = 0; i < 260; i++) {
  const s = await snap();
  if (s.tri && !triageDone) { await L.shot('stage_triage_start'); await doTriage(); triageDone = true; await sleepMs(1200); await L.shot('stage_after_triage'); continue; }
  if (triageDone && /When a code is trusted|parking notice|west wall|Read the parking/i.test(s.text)) { note('post-triage-screen', { text: s.text.slice(0, 900) }); break; }
  if (s.text !== lastText) { lastText = s.text; if (i % 5 === 0) note('step-' + i, { text: s.text.slice(0, 220), btns: s.btns.slice(0, 8) }); }
  const adv = await clickBtn(/^(start|begin|next|continue|carry on|done|finish|send|look up|ok|got it|ring|launch|open|look|read|skip the)/i);
  if (adv) { await sleepMs(900); continue; }
  const choice = await L.page.evaluate(() => { const c = [...document.querySelectorAll('.epr-choice, .epr-option, [data-choice], .choice-option, .epr-pick')].find(e => e.getClientRects().length); if (c) { c.click(); return (c.innerText || '').slice(0, 60); } return null; });
  if (choice) { note('pick', choice); await sleepMs(900); continue; }
  await L.page.keyboard.press('Space'); await sleepMs(700);
}
await L.shot('stage_end_loop');
note('triage-reports', rep);
fs.writeFileSync(`${out}/driver_log.json`, JSON.stringify(log, null, 1));
await L.browser.close();
