// t04c_concern_facts: the r2 trailer's `concern` shot (beat 12). The concern form's Build step showing the heading and TWO fact groups only, What happened and Where, with the offer's fact
// picked in each, one after the other. Never on screen: the When and Who groups, both colleague chips, the three conclusion chips, the report box, "Check my report", the guidance, the launch paragraph.
// So the four correct chips are never on screen together. Nothing is checked or finished. HARD DEPENDENCY of the cut: no fallback exists (the shot and v27 are cut if this cannot be recorded).
// Entry state (kiosk opens on the Defend launch panel; as t04):
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca16_insider_risk t04c_concern_facts \
//     "--set episode_e16_insider_risk_state={\"done\":[\"brief\",\"mistake\",\"flip\",\"play\"]}" "--hide-hud --zoom-step 1"
//   9:16 and 1:1: t04d_concern_facts_narrow (same, .epr-kiosk-bezel and .cf-root capped at 560 px as t04b).
// ONE injected stylesheet (page.addStyleTag), never per-element styles: every pick calls _toggle -> _showStep('build') and rebuilds the whole form, so element styles are lost at the first pick.
// Hidden: .cf-group[data-kind="when"], .cf-group[data-kind="who"], .cf-conclusions, [data-chip="fc_care_what"], .cf-report, .cf-check (all display:none). Kept from t04: the focus-outline rule, .cf-guidance and the launch paragraph hidden.
// Timeline: hold starts at the 'form-open' mark. fc_offer_what picked 0.9 s into the hold, fc_offer_where 2.5 s in, hold 6.0 s in all (the shot is 4.5 s starting 0.5 s into the hold).
// Marks: kiosk-open, launch-end, hidden-before (chips-visible before the picks, for comparison), pick-what, pick-where, frame:one-picked (1.2 s in, between the picks), chips-visible (after the last pick: count 2),
//   hidden (report, check, When group, Who group, conclusions, colleague chip all absent), cf-root, heading-top, last-group-bottom, group-boxes, frame:both-picked, end.
// Asserts: before the picks 2 visible fact chips; after the last pick exactly [fc_offer_what, fc_offer_where] visible, both with cf-on; no conclusion chip, no .cf-report/.cf-check/When/Who/colleague element rendered (offsetParent null);
//   the form has not been checked ("Check my report" never pressed, no .cf-feedback).
import { sleep, prepare, openKiosk, pressButton, waitButton, buttons, narrow, tabs } from './_ca16.mjs';

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(400); }

const box = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e || !e.offsetParent) return null; const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; }, sel);
const CSS = '.epr-kiosk-bezel p.epr-text{visibility:hidden !important} .cf-guidance{visibility:hidden !important}'
  + ' .cf-group[data-kind="when"],.cf-group[data-kind="who"],.cf-conclusions,[data-chip="fc_care_what"],.cf-report,.cf-check{display:none !important}'
  + ' .cf-chip:focus,.cf-chip:focus-visible{outline:none !important}';
const visibleChips = (page) => page.$$eval('.cf-chip', els => els.filter(e => e.offsetParent).map(e => ({ id: e.dataset.chip, on: e.classList.contains('cf-on'), role: /conclusion/.test(e.className) ? 'conclusion' : 'fact' })));
const present = (page) => page.evaluate(() => { const q = (s) => [...document.querySelectorAll(s)].filter(e => e.offsetParent).length; return { report: q('.cf-report'), check: q('.cf-check'), when: q('.cf-group[data-kind="when"]'), who: q('.cf-group[data-kind="who"]'), conclusions: q('.cf-conclusions'), colleagueChip: q('[data-chip="fc_care_what"]'), feedback: q('.cf-feedback'), groups: q('.cf-group') }; });
const clickChip = (page, id) => page.evaluate((i) => { const b = document.querySelector(`.cf-chip[data-chip="${i}"]`); if (!b) return false; b.click(); return true; }, id);

export async function run(page, bridge, mark, { narrowed = false } = {}) {
  await page.addStyleTag({ content: CSS });
  if (narrowed) await narrow(page, '.epr-kiosk-bezel', 560);
  await openKiosk(page, bridge, mark); await sleep(900);
  await page.mouse.move(1500, 1000);
  const bt = await buttons(page);
  if (!bt.some(b => /Open the form/.test(b))) throw new Error('Open the form not shown; buttons: ' + JSON.stringify(bt));
  mark('kiosk-open', { b: bt, tabs: await tabs(page) });
  await sleep(600); mark('launch-end'); await pressButton(page, /Open the form/); await sleep(1000);
  if (narrowed) await narrow(page, '.cf-root', 560);
  if (!(await waitButton(page, /^Start$/, 8000))) throw new Error('form Start not shown');
  await sleep(500); await pressButton(page, /^Start$/); await sleep(1100);
  await page.mouse.move(1500, 1000);
  const before = await visibleChips(page);
  mark('hidden-before', { chips: before, present: await present(page) });
  if (before.filter(c => c.role === 'fact').length !== 2 || before.some(c => c.role === 'conclusion')) throw new Error('stylesheet did not hold before the picks: ' + JSON.stringify(before));
  mark('form-open'); // hold clock starts here
  await sleep(900); if (!(await clickChip(page, 'fc_offer_what'))) throw new Error('fc_offer_what chip not found'); await page.mouse.move(1500, 1000); mark('pick-what');
  await sleep(300); mark('frame:one-picked');
  const mid = await visibleChips(page);
  if (mid.filter(c => c.on).map(c => c.id).join() !== 'fc_offer_what') throw new Error('after the first pick expected only fc_offer_what picked: ' + JSON.stringify(mid));
  await sleep(1300); if (!(await clickChip(page, 'fc_offer_where'))) throw new Error('fc_offer_where chip not found'); await page.mouse.move(1500, 1000); mark('pick-where');
  await sleep(300); mark('frame:both-picked');
  // marks AFTER the last pick: the form has rebuilt for the second time
  const chips = await visibleChips(page); const pr = await present(page);
  mark('chips-visible', { count: chips.length, chips });
  mark('hidden', pr);
  if (chips.length !== 2 || chips.map(c => c.id).sort().join() !== 'fc_offer_what,fc_offer_where' || chips.some(c => !c.on)) throw new Error('after the picks expected exactly fc_offer_what and fc_offer_where, both picked: ' + JSON.stringify(chips));
  if (pr.report || pr.check || pr.when || pr.who || pr.conclusions || pr.colleagueChip || pr.feedback || pr.groups !== 2) throw new Error('hidden elements are rendered: ' + JSON.stringify(pr));
  const lastBottom = await page.evaluate(() => { const g = [...document.querySelectorAll('.cf-group')].filter(e => e.offsetParent); const r = g[g.length - 1].getBoundingClientRect(); return Math.round(r.bottom); });
  const headTop = await page.evaluate(() => { const h = document.querySelector('.cf-heading'); return h && h.offsetParent ? Math.round(h.getBoundingClientRect().top) : null; });
  mark('cf-root', { box: await box(page, '.cf-root'), contentHeightNote: 'if cf-root height is much larger than last-group-bottom minus heading-top it is a fixed-height box: do not centre on it' });
  mark('heading-top', { y: headTop, box: await box(page, '.cf-heading') });
  mark('last-group-bottom', { y: lastBottom, midpoint: headTop == null ? null : Math.round((headTop + lastBottom) / 2) });
  mark('group-boxes', await page.$$eval('.cf-group', els => els.filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return { kind: e.dataset.kind, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })));
  await sleep(3000); // total hold 0.9 + 1.3 + 0.3 + 3.0 + the post-pick marks = about 6 s
  mark('end');
}
export default (page, bridge, mark) => run(page, bridge, mark, { narrowed: false });
