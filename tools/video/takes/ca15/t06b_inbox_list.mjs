// t06b_inbox_list: beat 11 of the ca15 r11 trailer. The six-row inbox list, held, the padded-envelope row highlighted (keyboard focus, not selection), no message
// opened. Same entry state and off-camera setup() as t06_inbox_list (re-exported). Verb row, advice text and the "0 of 6 sorted" counter and bar are hidden by CSS before
// the list appears. Edit window: in = list_shown + 0.10, out + 4.42 (the take holds 6.2 s).
//   BE_SPRITE=female_office_worker_v2 run-take.sh ca15_shadow_it t06b_inbox_list \
//     "--set episode_e15_shadow_it_state={\"done\":[\"brief\",\"mistake\",\"flip\"]}" "--hide-hud --zoom-step 1"
// Row choice: the padded-envelope row (subject "A padded envelope came in for you, marked from the client"), found by its subject text. The Expo row is used only if the
// envelope's subject is cut off before "came in for you" (mark `row-choice` says which). Asserts: the focused row is document.activeElement, the reading pane still reads
// "Select a message to read it.", none of the hidden parts is visible, the file-share row's subject contains "Client files for Monday", no \bpack\b in any subject.
// M18 measures (mark `m18`): the row rectangle, its subject/sender/time font sizes, the panel (.triage-client and .mail-list-pane) rectangle and height, the focus outline.
// Marks: list_shown, row-choice, m18, frame:list_shown+0.1, frame:list_shown+3.0, hidden-check, end.
import { sleep, pressButton, hideText, hideCss } from './_ca15.mjs';
import { assertNoWording } from './_kettle.mjs';
export { setup } from './t06_inbox_list.mjs';

export default async (page, bridge, mark) => {
  await hideText(page, /Risky shortcuts stopped/i);
  await hideText(page, /^\s*\d+ of \d+ sorted\s*$/i);
  await hideCss(page, '.tri-actions, .tri-verdicts, .tri-progress, .tri-live, [class*="tri-advice"], [class*="tri-hint"], [class*="progress-bar"], [class*="tri-bar"], .aw-team-tally { visibility: hidden !important; }');
  await pressButton(page, /Open the inbox/); await sleep(900);
  await pressButton(page, /^Start$/); await sleep(1200);
  const rows = await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).length);
  if (rows !== 6) throw new Error('expected 6 inbox rows, saw ' + rows);
  // choose the row, focus it
  const pick = await page.evaluate(() => {
    const all = [...document.querySelectorAll('.mail-row')].filter(e => e.offsetParent);
    const subj = (r) => r.querySelector('.mail-row-subject');
    const cut = (r) => { const s = subj(r); return s ? s.scrollWidth > s.clientWidth + 1 : null; };
    const env = all.find(r => /padded envelope came in for you/i.test(r.innerText)); const exp = all.find(r => /Great to meet you at the Expo/i.test(r.innerText));
    const fs = all.find(r => /Client files for Monday/i.test(r.innerText));
    const subjects = all.map(r => (subj(r) ? subj(r).innerText : r.innerText).trim());
    return { envFound: !!env, envCut: env ? cut(env) : null, expFound: !!exp, fsFound: !!fs, subjects, packSubj: subjects.some(s => /\bpack\b/i.test(s)) };
  });
  if (!pick.envFound) throw new Error('padded envelope row not found: ' + JSON.stringify(pick.subjects));
  if (!pick.fsFound) throw new Error('file-share row ("Client files for Monday") not found');
  if (pick.packSubj) throw new Error('\\bpack\\b in a subject: ' + JSON.stringify(pick.subjects));
  const useExpo = pick.envCut === true && pick.expFound;
  const rx = useExpo ? 'Great to meet you at the Expo' : 'padded envelope came in for you';
  await page.evaluate((rx) => { const r = [...document.querySelectorAll('.mail-row')].find(e => e.offsetParent && new RegExp(rx, 'i').test(e.innerText)); r.focus(); }, rx);
  await sleep(150);
  mark('list_shown', { rows });
  mark('row-choice', { used: useExpo ? 'expo' : 'envelope', envCut: pick.envCut, subjects: pick.subjects });
  const m18 = await page.evaluate((rx) => {
    const r2 = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { x0: Math.round(r.left), y0: Math.round(r.top), x1: Math.round(r.right), y1: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
    const row = [...document.querySelectorAll('.mail-row')].find(e => e.offsetParent && new RegExp(rx, 'i').test(e.innerText));
    const fs = (e) => e ? getComputedStyle(e).fontSize : null;
    const cs = getComputedStyle(row);
    const ae = document.activeElement;
    const ph = document.querySelector('.mail-placeholder');
    const sub = row.querySelector('.mail-row-subject'), who = row.querySelector('.mail-row-who'), time = row.querySelector('.mail-row-time');
    const clientEl = document.querySelector('.triage-client'), listPane = document.querySelector('.mail-list-pane'), stage = document.querySelector('.tri-stage'), sortEl = document.querySelector('.tri-sort');
    const win = [...document.querySelectorAll('.minigame-container, .minigame-modal, .minigame-window, #minigame-container')].filter(e => e.offsetParent).map(e => ({ cls: e.className, r: r2(e) }));
    return { activeIsRow: ae === row, activeTag: ae && ae.className, row: r2(row), subject: r2(sub), subjectFont: fs(sub), whoFont: fs(who), timeFont: fs(time), rowFont: fs(row),
      outline: { style: cs.outlineStyle, width: cs.outlineWidth, color: cs.outlineColor, offset: cs.outlineOffset, boxShadow: cs.boxShadow }, subjectCut: sub ? sub.scrollWidth > sub.clientWidth + 1 : null,
      panel: { client: r2(clientEl), stage: r2(stage), sort: r2(sortEl), list: r2(listPane), windows: win }, placeholder: ph ? { text: ph.innerText.trim(), vis: !!ph.offsetParent } : null,
      allRows: [...document.querySelectorAll('.mail-row')].map(e => ({ sub: (e.querySelector('.mail-row-subject') || e).innerText.trim().slice(0, 70), r: r2(e) })) };
  }, rx);
  mark('m18', m18);
  if (!m18.activeIsRow) throw new Error('focus is not on the chosen row: ' + m18.activeTag);
  if (!m18.placeholder || !m18.placeholder.vis || !/Select a message to read it/.test(m18.placeholder.text)) throw new Error('reading pane changed: ' + JSON.stringify(m18.placeholder));
  const hidden = await page.evaluate(() => {
    const vis = (e) => { if (!e.offsetParent) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && e.getBoundingClientRect().width > 0; };
    const bad = [];
    for (const e of document.querySelectorAll('.tri-actions, .tri-verdicts, .tri-progress, .tri-live, [class*="tri-advice"], [class*="tri-hint"], .aw-team-tally')) if (vis(e) && (e.innerText || '').trim()) bad.push({ cls: String(e.className), text: (e.innerText || '').trim().slice(0, 60) });
    for (const e of document.querySelectorAll('body *')) { const t = (e.innerText || '').trim(); if (t && t.length < 60 && /\d+ of \d+ sorted/i.test(t) && vis(e) && ![...e.children].some(c => /sorted/i.test(c.innerText || ''))) bad.push({ cls: String(e.className), text: t }); }
    const verbs = [...document.querySelectorAll('button')].filter(b => vis(b) && /^(Report|Delete|Reply|Ignore|Open|Click|Hand|Plug|Leave|Check)/i.test((b.innerText || '').trim())).map(b => (b.innerText || '').trim().slice(0, 40));
    const intro = /Open the inbox|Start$/m.test(document.body.innerText) && [...document.querySelectorAll('button')].some(b => vis(b) && /^Start$/.test((b.innerText || '').trim()));
    return { bad, verbs, introButtonVisible: intro, bodyText: document.body.innerText.replace(/\s+/g, ' ').slice(0, 600) };
  });
  mark('hidden-check', hidden);
  if (hidden.bad.length) throw new Error('a hidden part shows: ' + JSON.stringify(hidden.bad));
  await assertNoWording(page).catch(e => mark('wording-note', { msg: String(e.message).slice(0, 160) }));
  await sleep(100); mark('frame:list_shown+0.1');
  await sleep(2900); mark('frame:list_shown+3.0');
  await sleep(3200);
  const still = await page.evaluate(() => ({ active: document.activeElement && document.activeElement.className, pane: (document.querySelector('.mail-placeholder') || {}).innerText || null }));
  mark('end', still);
};
