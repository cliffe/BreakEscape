// probe_first_hour: DRY PROBE (not a take) for the ca08 r2 script's t02_first_hour. Entry state: fresh game, --set episode_e8_after_the_click_state={"done":["brief"]}.
// Opens the kiosk, presses "Open the first hour", measures the panel, then walks read, rule, reply, copy, phone, reset and logs each screen (strings, clock, log rows,
// Hana's status/line, pips, action buttons, scroll sizes) with a screenshot. Nothing is pressed after the end panel.
import { sleep, prepare, openKiosk, pressButton, buttons, waitVisible } from './_ca08.mjs';
export async function setup(page, bridge) { await prepare(page, bridge); await sleep(400); }

const snap = (page) => page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
  const root = q('.epr-tc-root'); const body = q('.epr-tc-body');
  const anc = []; for (let e = root && root.parentElement; e && e !== document.body; e = e.parentElement) anc.push({ cls: String(e.className).slice(0, 50), ...box(e), sh: e.scrollHeight, ch: e.clientHeight, ov: getComputedStyle(e).overflowY });
  const txt = (s) => { const e = q(s); return e ? (e.innerText || '').replace(/\s+/g, ' ').trim() : null; };
  return {
    root: root && { ...box(root), sh: root.scrollHeight, ch: root.clientHeight, scrollTop: root.scrollTop, overflowY: getComputedStyle(root).overflowY },
    body: box(body), anc,
    phase: body && body.dataset.phase,
    title: txt('.epr-tc-title'), time: txt('.epr-tc-time'), left: txt('.epr-tc-left'), fill: q('.epr-tc-fill') && q('.epr-tc-fill').style.width,
    hanaName: txt('.epr-tc-hana-name'), status: txt('.epr-tc-hana-status'), line: txt('.epr-tc-hana-line'),
    pips: q('.epr-tc-pips') ? q('.epr-tc-pips').dataset.pips : null,
    hanaBox: box(q('.epr-tc-hana')), clockBox: box(q('.epr-tc-clock')), logBox: box(q('.epr-tc-log')), actionsBox: box(q('.epr-tc-actions')),
    logRows: [...document.querySelectorAll('.epr-tc-row')].map(r => (r.innerText || '').replace(/\s+/g, ' ').trim()),
    actions: [...document.querySelectorAll('.epr-tc-action')].map(b => ({ id: b.dataset.action, text: (b.innerText || '').replace(/\s+/g, ' ').trim(), disabled: b.disabled, box: box(b) })),
    end: q('.epr-tc-end') ? { heading: txt('.epr-tc-end-heading'), count: [...document.querySelectorAll('.epr-tc-count-row')].map(r => (r.innerText || '').replace(/\s+/g, ' ').trim()), real: txt('.epr-tc-real'), buttons: [...document.querySelectorAll('.epr-tc-controls button')].map(b => b.innerText.trim()), endBox: box(q('.epr-tc-end')), headingBox: box(q('.epr-tc-end-heading')), countBox: box(q('.epr-tc-count')) } : null,
    closeBtn: box(q('.minigame-close-button, #minigame-close, .se-overlay-close')),
  };
});

export default async (page, bridge, mark) => {
  await openKiosk(page, bridge, mark);
  mark('kiosk-buttons', { b: await buttons(page), t: await page.evaluate(() => (document.querySelector('.minigame-container')?.innerText || '').replace(/\n{2,}/g, '\n').slice(0, 900)) });
  mark('frame:kiosk');
  const tClick = Date.now(); await pressButton(page, /Open the first hour/);
  await waitVisible(page, '.epr-tc-root');
  mark('hour-up', { msAfterClick: Date.now() - tClick });
  await page.mouse.move(1700, 1000); await sleep(1000);
  mark('snap-hour-up', await snap(page)); mark('frame:hour-up');
  // is the panel scrollable? try scrolling root by 400 and see.
  mark('scroll-test', await page.evaluate(() => { const r = document.querySelector('.epr-tc-root'); const b = r.scrollTop; r.scrollTop = 400; const a = r.scrollTop; r.scrollTop = 0; return { before: b, after: a, scrollHeight: r.scrollHeight, clientHeight: r.clientHeight }; }));
  const steps = [['read', /Read her recent mail/], ['rule', /Add a mailbox rule/], ['reply', /Reply in the settlement thread/], ['copy', /Copy the claims folder/], ['phone', /Add your own phone/], ['reset', /forgot password/]];
  for (const [id, re] of steps) {
    const pt = await page.evaluate((src) => { const b = [...document.querySelectorAll('.epr-tc-action')].find(x => new RegExp(src, 'i').test(x.innerText)); if (!b) return null; b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, dis: b.disabled }; }, re.source);
    if (!pt) { mark('missing-' + id, await snap(page)); throw new Error('no action ' + id); }
    mark('before-' + id, { pt, snap: await snap(page) });
    await page.mouse.move(pt.x, pt.y, { steps: 10 }); await sleep(500);
    const t0 = Date.now(); await page.mouse.click(pt.x, pt.y); mark('act-' + id);
    // poll until the clock changes or end panel appears; record ms
    const first = await page.evaluate(() => (document.querySelector('.epr-tc-time') || {}).innerText || (document.querySelector('.epr-tc-end') ? 'END' : null));
    let seenMs = null;
    for (let i = 0; i < 100; i++) { const now = await page.evaluate(() => (document.querySelector('.epr-tc-time') || {}).innerText || (document.querySelector('.epr-tc-end') ? 'END' : null)); if (now !== first) { seenMs = Date.now() - t0; break; } await sleep(20); }
    await sleep(800);
    mark('after-' + id, { changedAfterMs: seenMs, snap: await snap(page) }); mark('frame:after-' + id);
  }
  await page.mouse.move(1700, 1000); await sleep(1500);
  mark('snap-end', await snap(page)); mark('frame:end');
  mark('globals', await page.evaluate(() => { try { const g = window.__test.getState().globals || {}; return Object.fromEntries(Object.entries(g).filter(([k]) => /kit_|e8_|phish/.test(k))); } catch (e) { return String(e); } }));
  mark('end');
};
