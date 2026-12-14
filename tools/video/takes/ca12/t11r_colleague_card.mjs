// NOTE (D2, 14 Dec): this take predates D2. The combined ca12 shell no longer opens the triage form this script drives (the
// defend half is now the reception desk). Re-write or retire it before any re-record; the ca12 take pack is not valid as is.
// t11r_colleague_card (r10 retake): as t11_defend_queue, but only the "Colleague back from leave" card. 520 px column, tally and team badge hidden (visibility), transcript lines collapsed
// (display none) so the heading sits over the four buttons, nothing pressed. Pointer from the card's in (frame:card3 + 0.3): "Let them in" at 0.5 s, "Turn away" at 1.3 s, "Check first" by 2.7 s, rest there. Hold 4.5 s.
// Font sizes are logged, not changed. Entry state as t11:
//   tools/video/takes/run-take.sh ca12_visitor_tailgater t11r_colleague_card "--set episode_e12_visitor_tailgater_state={\"done\":[\"brief\",\"osint\",\"write\",\"flip\"]}" "--hide-hud --zoom-step 1"
// Marks: panel-queue, click:Open the queue, frame:brief-screen, click:Start, frame:list, click:<row>, frame:card3, card-rect, buttons-rect, text-leaves, font:*, hidden, collapsed, hide-check, hover:<label>, hold-check, frame:card-clean, end.
import { sleep, pressButton, waitButton, clickEl, buttons, prepare, openKiosk } from './_ca12b.mjs';

// CA0 spec: a 520 px column. The 27/28 Nov dry run showed it breaks this card (the verdict buttons squeeze to 48 px wide with one word per line), so the default is the game's own width; BE_T11R_COL=520 forces the column.
const COL = Number(process.env.BE_T11R_COL || 0);
const COLUMN = COL ? `.mail-client, .triage-client { width: ${COL}px !important; max-width: ${COL}px !important; margin-left: auto !important; margin-right: auto !important; box-sizing: border-box !important; }` : '';
const HOLD_S = 4.5, IN_OFFSET_S = 0.3, WINDOW_S = 3.408;
const hideText = (page, re) => page.evaluate(([src, fl]) => {
  const r = new RegExp(src, fl); const out = [];
  const els = [...document.querySelectorAll('body *')].filter(e => e.offsetParent && r.test((e.innerText || '').trim()) && ![...e.children].some(c => c.offsetParent && r.test((c.innerText || '').trim())));
  for (const e of els) { const b = e.getBoundingClientRect(); out.push({ tag: e.tagName, cls: String(e.className).slice(0, 50), text: (e.innerText || '').trim().slice(0, 40), x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }); e.style.visibility = 'hidden'; }
  return out;
}, [re.source, re.flags]);
const leaves = (page) => page.evaluate(() => {
  const root = document.querySelector('.triage-client') || document.body; const out = [];
  for (const e of root.querySelectorAll('*')) {
    if (!e.offsetParent || [...e.children].some(c => c.offsetParent && (c.innerText || '').trim())) continue;
    const t = (e.innerText || '').trim(); if (!t) continue;
    const b = e.getBoundingClientRect(), cs = getComputedStyle(e);
    out.push({ tag: e.tagName, cls: String(e.className).slice(0, 40), text: t.replace(/\s+/g, ' ').slice(0, 80), x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), fontSize: cs.fontSize });
  }
  return out;
});

export async function setup(page, bridge) {
  await prepare(page, bridge);
  await openKiosk(page, bridge);
  if (await waitButton(page, /^Continue$/, 3000)) await pressButton(page, /^Continue$/);
  if (!(await waitButton(page, /Open the queue/, 10000))) throw new Error('Take the calls panel never showed; check the --set state in the header');
  if (COLUMN) await page.addStyleTag({ content: COLUMN });
  await sleep(500);
}

const VERDICTS = /^(Let them in|Report|Turn away|Check first)/i;
const btnBoxes = (page) => page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent && /^(Let them in|Report|Turn away|Check first)/i.test((b.innerText || '').trim())).map(b => { const r = b.getBoundingClientRect(); return { label: b.innerText.trim().split('\n')[0].slice(0, 20), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; }));

export default async (page, bridge, mark) => {
  mark('panel-queue'); await sleep(1500);
  mark('click:Open the queue'); await pressButton(page, /Open the queue/);
  await waitButton(page, /^Start$/, 10000); await sleep(1200); mark('frame:brief-screen');
  mark('click:Start'); await pressButton(page, /^Start$/);
  await sleep(1500); mark('frame:list');
  const row = await clickEl(page, /Colleague back from/);
  if (!row) throw new Error('Colleague row not found; buttons: ' + JSON.stringify((await buttons(page)).slice(0, 10)));
  mark('click:' + row.replace(/\s+/g, ' ').slice(0, 30));
  await page.mouse.move(40, 1040);                     // pointer off the panel until the in
  await sleep(900);
  const tIn = Date.now();
  mark('frame:card3');
  const lv0 = await leaves(page);
  mark('text-leaves-before', { n: lv0.length, leaves: lv0 });
  // hide the tally and team badge (visibility), collapse the transcript lines (display none)
  const hidden = { sorted: await hideText(page, /^\d+\s+of\s+\d+\s+sorted$/i), teamBadge: await hideText(page, /Visitors reported or checked for the team/i) };
  for (const [k, v] of Object.entries(hidden)) mark('hidden', { what: k, found: v.length, items: v });
  const collapsed = await page.evaluate(() => {
    const out = [];
    for (const e of document.querySelectorAll('.tri-line-who, .tri-line-text')) {   // the transcript rows (who + text): collapse the row, keep the heading and the call meta
      const row = e.parentElement; if (!row || row.__col) continue; row.__col = true;
      const b = row.getBoundingClientRect(); out.push({ cls: String(row.className).slice(0, 40), text: (row.innerText || '').replace(/\s+/g, ' ').slice(0, 60), h: Math.round(b.height) }); row.style.setProperty('display', 'none', 'important');
    }
    return out;
  });
  mark('collapsed', { n: collapsed.length, items: collapsed });
  const lv = await leaves(page);
  mark('text-leaves', { n: lv.length, leaves: lv });
  const card = await page.evaluate(() => { const e = document.querySelector('.triage-client') || document.querySelector('.mail-client'); if (!e) return null; const r = e.getBoundingClientRect(); return { cls: String(e.className).slice(0, 40), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; });
  mark('card-rect', card);
  const boxes = await btnBoxes(page);
  mark('buttons-rect', boxes);
  mark('panes-rect', await page.evaluate(() => { const g = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; }; return { list: g('.mail-list, .tri-list'), card: g('.mail-subject'), meta: g('.tri-call-meta'), heading: g('.tri-kind-title') }; }));
  const px = (l) => l ? parseFloat(l.fontSize) : null;
  const prose = lv.filter(l => /tri-kind-title|mail-subject/.test(l.cls));
  mark('font:heading', { text: prose[0]?.text, px: px(prose[0]), ok16: px(prose[0]) >= 16 });
  for (const b of lv.filter(l => VERDICTS.test(l.text))) mark('font:button', { text: b.text, px: px(b), ok16: px(b) >= 16 });
  mark('frame:card-clean');
  const shown = await page.evaluate(() => { const t = document.body.innerText || ''; return { sorted: /\d+\s+of\s+\d+\s+sorted/i.test(t), badge: /Visitors reported or checked/i.test(t) }; });
  mark('hide-check', shown);
  // pointer, timed from the in (frame:card3 + 0.3): Let them in 0.5, Turn away 1.3, Check first by 2.7, rest to the end. Nothing pressed.
  const at = (s) => { const d = IN_OFFSET_S * 1000 + s * 1000 - (Date.now() - tIn); return d > 0 ? sleep(d) : Promise.resolve(); };
  const by = (re) => boxes.find(b => re.test(b.label));
  await at(0.35);
  for (const [re, t] of [[/Let them in/i, 0.5], [/Turn away/i, 1.3], [/Check first/i, 2.5]]) {
    const b = by(re); if (!b) { mark('hover-missing', { label: String(re) }); continue; }
    await page.mouse.move(b.x + b.w / 2, b.y + b.h / 2, { steps: 10 });
    mark('hover:' + b.label, { arrivedAtInS: +((Date.now() - tIn) / 1000 - IN_OFFSET_S).toFixed(2), target: t });
    await at(t + 0.6);
  }
  while (Date.now() - tIn < HOLD_S * 1000 + IN_OFFSET_S * 1000) await sleep(50);
  const holdS = (Date.now() - tIn) / 1000;
  mark('hold-check', { holdFromCard3S: +holdS.toFixed(2), windowEndsS: +(IN_OFFSET_S + WINDOW_S).toFixed(3), pass: holdS >= IN_OFFSET_S + WINDOW_S + 0.1 });
  mark('end');
  if (Object.values(shown).some(Boolean)) throw new Error('a hidden part is still visible: ' + JSON.stringify(shown));
};
