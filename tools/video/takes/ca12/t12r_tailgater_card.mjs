// NOTE (D2, 14 Dec): this take predates D2. The combined ca12 shell no longer opens the triage form this script drives (the
// defend half is now the reception desk). Re-write or retire it before any re-record; the ca12 take pack is not valid as is.
// t12r_tailgater_card (R2 retake spec, ca12 r10 "Takes"): the "Unknown visitor" (09:12) card in the defender's queue, in a 520 px column, with "0 of 6 sorted", the team badge
// ("Visitors reported or checked for the team: n") and the four verdict buttons hidden by visibility:hidden (nothing moves). Held 5.8 s, pointer parked off the panel, nothing pressed.
// Font sizes are NOT changed (CA0 ruling 27 Nov: under 16 px source is a game font-grid bug, not a take fix): the take logs the computed size of every visible text leaf in the card.
// Same entry state as t12 / t11:
//   tools/video/takes/run-take.sh ca12_visitor_tailgater t12r_tailgater_card "--set episode_e12_visitor_tailgater_state={\"done\":[\"brief\",\"osint\",\"write\",\"flip\"]}" "--hide-hud --zoom-step 1"
// Window: 4.771 s from in = frame:card-tailgater + 0.3 s, so the hold must be >= 5.171 s from the in; the take holds 5.8 s from frame:card-tailgater.
// Marks: panel-queue, click:Open the queue, frame:brief-screen, click:Start, frame:list, click:Unknown visitor, frame:card-tailgater, card-rect, text-leaves (computed font of each leaf),
//   font:heading, font:line1, font:line2, hidden (one per part), hide-check, hold-check, frame:card-clean, end.
import { sleep, pressButton, waitButton, clickEl, buttons, prepare, openKiosk } from './_ca12b.mjs';

const WINDOW_S = 4.771, IN_OFFSET_S = 0.3, HOLD_S = 5.8, NEED_S = IN_OFFSET_S + WINDOW_S + 0.1;
const COLUMN = `.mail-client, .triage-client { width: 520px !important; max-width: 520px !important; margin-left: auto !important; margin-right: auto !important; box-sizing: border-box !important; }
.mail-client *, .triage-client * { overflow-x: hidden !important; }`; // overflow-x: no thin scrollbar under the right pane (as ca20 t08n)

const hideText = (page, re) => page.evaluate(([src, fl]) => {
  const r = new RegExp(src, fl); const out = [];
  const els = [...document.querySelectorAll('body *')].filter(e => e.offsetParent && r.test((e.innerText || '').trim()) && ![...e.children].some(c => c.offsetParent && r.test((c.innerText || '').trim())));
  for (const e of els) { const b = e.getBoundingClientRect(); out.push({ tag: e.tagName, cls: String(e.className).slice(0, 50), text: (e.innerText || '').trim().slice(0, 40), x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }); e.style.visibility = 'hidden'; }
  return out;
}, [re.source, re.flags]);
const hideSel = (page, sel) => page.evaluate((s) => { const out = []; for (const e of document.querySelectorAll(s)) { if (!e.offsetParent) continue; const b = e.getBoundingClientRect(); out.push({ tag: e.tagName, cls: String(e.className).slice(0, 50), text: (e.innerText || '').trim().slice(0, 40), x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }); e.style.visibility = 'hidden'; } return out; }, sel);
/** Visible text leaves inside the triage client: text, box, computed font. */
const leaves = (page) => page.evaluate(() => {
  const root = document.querySelector('.triage-client') || document.body; const out = [];
  for (const e of root.querySelectorAll('*')) {
    if (!e.offsetParent || [...e.children].some(c => c.offsetParent && (c.innerText || '').trim())) continue;
    const t = (e.innerText || '').trim(); if (!t) continue;
    const b = e.getBoundingClientRect(), cs = getComputedStyle(e);
    out.push({ tag: e.tagName, cls: String(e.className).slice(0, 40), text: t.replace(/\s+/g, ' ').slice(0, 80), x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), fontSize: cs.fontSize, visibility: cs.visibility });
  }
  return out;
});

export async function setup(page, bridge) {
  await prepare(page, bridge);
  await openKiosk(page, bridge);
  if (await waitButton(page, /^Continue$/, 3000)) await pressButton(page, /^Continue$/); // the flip screen, if it shows
  if (!(await waitButton(page, /Open the queue/, 10000))) throw new Error('Take the calls panel never showed; check the --set state in the header');
  await page.addStyleTag({ content: COLUMN });
  await sleep(500);
}

export default async (page, bridge, mark) => {
  mark('panel-queue'); await sleep(1500);
  mark('click:Open the queue'); await pressButton(page, /Open the queue/);
  await waitButton(page, /^Start$/, 10000); await sleep(1200); mark('frame:brief-screen');
  mark('click:Start'); await pressButton(page, /^Start$/);
  await sleep(1500); mark('frame:list');
  const row = await clickEl(page, /Unknown visitor/);
  if (!row) throw new Error('Unknown visitor row not found; buttons: ' + JSON.stringify((await buttons(page)).slice(0, 10)));
  mark('click:' + row.replace(/\s+/g, ' ').slice(0, 30));
  await page.mouse.move(40, 1040);                     // pointer off the panel
  await sleep(900);
  const tIn = Date.now();
  mark('frame:card-tailgater');
  const lv = await leaves(page);
  mark('text-leaves', { n: lv.length, leaves: lv });
  const card = await page.evaluate(() => { const e = document.querySelector('.triage-client') || document.querySelector('.mail-client'); if (!e) return null; const r = e.getBoundingClientRect(); return { cls: String(e.className).slice(0, 40), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; });
  mark('card-rect', card);
  const px = (l) => l ? parseFloat(l.fontSize) : null;
  const prose = lv.filter(l => /slips in|Cheers|Unknown visitor|visitor|gate/i.test(l.text) && !/^(Let them in|Report|Turn away|Check first)/i.test(l.text));
  mark('font:heading', { text: prose[0]?.text, px: px(prose[0]), ok16: px(prose[0]) >= 16 });
  mark('font:line1', { text: prose[1]?.text, px: px(prose[1]), ok16: px(prose[1]) >= 16 });
  mark('font:line2', { text: prose[2]?.text, px: px(prose[2]), ok16: px(prose[2]) >= 16 });
  const hidden = {
    sorted: await hideText(page, /^\d+\s+of\s+\d+\s+sorted$/i),
    teamBadge: await hideText(page, /Visitors reported or checked for the team/i),
    verdictButtons: await hideSel(page, '.tri-verdict, .tri-verdicts button'),
  };
  for (const [k, v] of Object.entries(hidden)) mark('hidden', { what: k, found: v.length, items: v });
  mark('frame:card-clean');
  const shown = await page.evaluate(() => { const t = document.body.innerText || ''; return { sorted: /\d+\s+of\s+\d+\s+sorted/i.test(t), badge: /Visitors reported or checked/i.test(t), verdicts: /Let them in|Turn away|Check first/.test(t) }; });
  mark('hide-check', shown);
  while (Date.now() - tIn < HOLD_S * 1000) await sleep(50);
  const holdS = (Date.now() - tIn) / 1000;
  mark('hold-check', { holdFromCardMarkS: +holdS.toFixed(2), needS: +NEED_S.toFixed(3), note: 'in = frame:card-tailgater + 0.3; window 4.771; +0.1 margin', pass: holdS >= NEED_S });
  mark('end');
  if (Object.values(shown).some(Boolean)) throw new Error('a hidden part is still visible: ' + JSON.stringify(shown));
};
