// t21r_flip_tailgated (R2 retake spec, ca12 r10 "Takes"): the flip panel with the seeded `tailgated` outcome, heading "In behind a member of staff", the panel's second line
// ("The door held, so nobody had to say yes.") hidden, plus the tab strip ("5 Defend", "6 Debrief") and "Close with X" hidden, all with visibility:hidden so nothing moves. Recorded in a
// 520 px column (as ca13 t02c). Font sizes are NOT changed (CA0 ruling 27 Nov, ca13: under 16 px source is a game font-grid bug, not a take fix): the take logs the natural computed size.
// Window check: the edit window is the flip's 3.408 s from `frame:flip-up`; the take must hold the panel at least window + 0.1 s (3.508 s) from the in, and the take holds 6 s.
// Entry state (fresh game; the same seeds as t21_flip_r3 tailgated):
//   tools/video/takes/run-take.sh ca12_visitor_tailgater t21r_flip_tailgated "--set episode_e12_visitor_tailgater_state={\"done\":[\"brief\",\"osint\",\"write\"],\"sent\":{\"kind\":\"call\",\"callId\":\"merrin_front_desk\",\"outcome\":\"walked_away\"}} --set ca12_tailgated=true --set pretext_merrin_front_desk_outcome=walked_away" "--hide-hud --zoom-step 1"
// Marks: outcome, start-hold, interact:training_kiosk, frame:flip-up (heading and defender line both laid out, stable for two polls), rect:aw-heading (+ computed font-size), rect:aw-defender-line,
//   rect:aw-flip, hidden (one per hidden part: what, box, found), font:heading, font:body (computed sizes), hold-check (hold seconds from flip-up, window 3.408, needed 3.508), end.
import { sleep, prepare, interactRetry, buttons } from './_ca12b.mjs';

const WINDOW_S = 3.408, NEED_S = WINDOW_S + 0.1, HOLD_S = 6.0;
const COLUMN = `.aw-flip { width: 520px !important; max-width: 520px !important; margin-left: auto !important; margin-right: auto !important; box-sizing: border-box !important; }`;
const LEAD_CSS = '.aw-flip .aw-lead, .aw-flip .aw-flip-call, .aw-flip .aw-call-notes, .aw-flip .aw-tells { display: none !important }';

const seeded = (page) => page.evaluate(() => { const g = window.gameState?.globalVariables || {}; return { desk_pass: !!g.ca12_desk_pass, tailgated: !!g.ca12_tailgated, state: g.episode_e12_visitor_tailgater_state || null }; });
const rectOf = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e || !e.offsetParent) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), fontSize: cs.fontSize, lineHeight: cs.lineHeight, text: (e.innerText || '').trim().slice(0, 120) }; }, sel).catch(() => null);

/** Hide (visibility:hidden) the deepest visible element(s) whose own text matches `re`; returns what was hidden. */
const hideText = (page, re) => page.evaluate(([src, fl]) => {
  const r = new RegExp(src, fl); const out = [];
  const els = [...document.querySelectorAll('body *')].filter(e => e.offsetParent && r.test((e.innerText || '').trim()) && ![...e.children].some(c => c.offsetParent && r.test((c.innerText || '').trim())));
  for (const e of els) { const b = e.getBoundingClientRect(); out.push({ tag: e.tagName, cls: String(e.className).slice(0, 50), text: (e.innerText || '').trim().slice(0, 40), x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }); e.style.visibility = 'hidden'; }
  return out;
}, [re.source, re.flags]);

export async function setup(page, bridge) {
  await prepare(page, bridge);
  const s = await seeded(page);
  if (!s.tailgated || s.desk_pass) throw new Error('entry state wrong: ca12_tailgated must be set and ca12_desk_pass not (--set ...); got ' + JSON.stringify({ t: s.tailgated, d: s.desk_pass }));
  if (!s.state || !(s.state.done || []).includes('write') || (s.state.done || []).includes('flip')) throw new Error('episode state must be at the flip stage (done brief, osint, write), got ' + JSON.stringify(s.state));
  await page.addStyleTag({ content: COLUMN + LEAD_CSS });
  await sleep(300);
}

export default async (page, bridge, mark) => {
  mark('outcome', { outcome: 'tailgated' });
  mark('start-hold'); await sleep(1200);
  await interactRetry(bridge, 'training_kiosk', mark);
  const t0 = Date.now(); let h = null, l = null, prev = '';
  while (Date.now() - t0 < 15000) {
    h = await rectOf(page, '.aw-flip .aw-heading'); l = await rectOf(page, '.aw-flip .aw-defender-line');
    const key = JSON.stringify([h, l]);
    if (h && l && key === prev) break;
    prev = key; h = l = null; await sleep(100);
  }
  if (!h || !l) throw new Error('the flip panel never drew: buttons ' + JSON.stringify((await buttons(page)).slice(0, 8)));
  const tIn = Date.now();
  mark('frame:flip-up', { heading: h.text, line: l.text });
  mark('rect:aw-heading', h); mark('rect:aw-defender-line', l); mark('rect:aw-flip', await rectOf(page, '.aw-flip'));
  // Natural font sizes, taken before anything is hidden (no stylesheet font rule).
  mark('font:heading', { px: parseFloat(h.fontSize), ok16: parseFloat(h.fontSize) >= 16 });
  mark('font:body', { px: parseFloat(l.fontSize), ok16: parseFloat(l.fontSize) >= 16, note: 'the hidden second line; its size is logged for the record' });
  // Hide the second line, the tab strip and "Close with X" (visibility only, nothing moves).
  const hidden = {
    secondLine: await hideText(page, /The door held, so nobody had to say yes/),
    tabStrip: await page.evaluate(() => [...document.querySelectorAll('.aw-steps')].map(e => { const b = e.getBoundingClientRect(); e.style.visibility = 'hidden'; return { tag: e.tagName, cls: String(e.className).slice(0, 50), text: (e.innerText || '').trim().slice(0, 60), x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; })),
    closeX: await hideText(page, /Close with X/i),
  };
  for (const [k, v] of Object.entries(hidden)) mark('hidden', { what: k, found: v.length, items: v });
  mark('frame:flip-clean');
  const shown = await page.evaluate(() => { const t = document.body.innerText || ''; return { door: /door held/i.test(t), defend: /5\s*Defend/i.test(t), debrief: /6\s*Debrief/i.test(t), steps14: /[1-4]\s*(Brief|Research|Write|The call)/i.test(t), closeX: /Close with X/i.test(t) }; });
  // innerText excludes visibility:hidden text, so a true here means a part escaped the hide
  mark('hide-check', shown);
  while (Date.now() - tIn < HOLD_S * 1000) await sleep(50);
  const holdS = (Date.now() - tIn) / 1000;
  mark('hold-check', { holdS: +holdS.toFixed(2), windowS: WINDOW_S, needS: NEED_S, pass: holdS >= NEED_S });
  mark('end');
  if (Object.values(shown).some(Boolean)) throw new Error('a hidden part is still visible: ' + JSON.stringify(shown));
};
