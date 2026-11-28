// t09_cases: the three held pick shots (Reuben's login, Ross's export, the 25% offer) and the three solo "A week later" cards for the r2 trailer
// (beats 4 to 9 of docs/video/scripts/ca16_trailer_script_r2.md). Copy of t03_choices_reveal with held clocks. Nothing here sets a game global.
// Entry state: fresh game, no flags (Skip tutorial and the Mission Brief are closed in setup()).
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca16_insider_risk t09_cases "" "--hide-hud --zoom-step 1"
//   9:16 and 1:1 use t09b_cases_narrow, run with BE_NARROW_PX=520 (bezel at 520 px).
// Path: Start, "Make the choices". Choice 1 Reuben: 1.5 s unpicked after c1_text_done, pick "Let him use your login while you sit beside him", hold 4.7 s, Next.
//   Choice 2 (rumour): settle, pick "Say you'd wondered about her leaving too", Next (never used). Choice 3 (offer): 1.5 s unpicked, pick "Reply to find out who's really behind it", hold 3.8 s, Next.
//   Choice 4 (Ross): 1.5 s unpicked, pick "Export the accounts to his personal email as asked", hold 5.0 s, Next. Choice 5 (Samira): settle, pick "Ask her straight so she can clear it up" (never used), "See where they led".
//   Then the "A week later" page: 0.5 s settle, then ONE card at a time (the other four li.aw-montage-beat display:none): shared_login 6.0 s, leaver_favour 5.2 s, outside_offer 6.0 s.
//   Each visible card line is cut to its first sentence in the DOM, word for word. "Your call" tags hidden, borders neutral (as t03).
// cN_text_done = the first poll where the card's situation text and two or more options have been unchanged for 400 ms (the card has no typewriter in the current engine; if one exists the stable-text rule still holds).
// Marks: c1_text_done, c1_pick, frame:c1-picked, panel-box (once per held choice, with the pick shown), c1_next ... c5_*, reveal, solo:<beat>, layout-card-y, frame:solo-<beat>, trim-log, hidden-cards-proof, end.
// Asserts (the take throws): the card's situation text matches the script's card text; exactly one .epr-sbx-picked after each pick and it is the expected option; no hover (pointer parked off the panel);
//   the trimmed lines equal the three first sentences; exactly one aw-montage-beat visible per solo shot; no "Your call" tag, no Samira/rumour card text and none of the second sentences visible; Continue never pressed.
import { sleep, prepare, openKiosk, pressButton, pressEl, buttons, hideText, narrow, tabs } from './_ca16.mjs';

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(500); }

const FIRST = {
  shared_login: 'Reuben clicked the wrong shortcut and opened the HR drive, under your name, on the record until it was explained.',
  leaver_favour: 'The client list sat in a personal inbox outside the firm.',
  outside_offer: 'A reply drew more pressure, then a flood of sign-in prompts that night.'
};
const CARDS = [
  { n: 1, situation: /Reuben is locked out with a report due at ten/, pick: /^Let him use your login while you sit beside him/, held: 4.7, unpicked: 1.5, used: true },
  { n: 2, situation: null, pick: /^Say you'd wondered about her leaving/, held: 0.9, unpicked: 0, used: false },
  { n: 3, situation: /An unknown contact messages you/, pick: /^Reply to find out who's really behind it/, held: 3.8, unpicked: 1.5, used: true },
  { n: 4, situation: /Ross asks you to export his accounts/, pick: /^Export the accounts to his personal email/, held: 5.0, unpicked: 1.5, used: true },
  { n: 5, situation: null, pick: /^Ask her straight so she can clear it up/, held: 0.9, unpicked: 0, used: false }
];
const SOLO = [['shared_login', 6.0], ['leaver_favour', 5.2], ['outside_offer', 6.0]];

const box = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; }, sel);

/** Waits until the card's situation text and >= 2 options are present and unchanged for stableMs. Returns the text. */
async function cardSettled(page, stableMs = 400, timeoutMs = 20000) {
  const t0 = Date.now(); let last = null; let since = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const cur = await page.evaluate(() => { const s = document.querySelector('.epr-sbx-situation'); const n = document.querySelectorAll('.epr-sbx-radio').length; return s && n >= 2 ? s.textContent.trim() + '|' + n : null; });
    if (cur && cur === last) { if (Date.now() - since >= stableMs) return cur.split('|')[0]; } else { last = cur; since = Date.now(); }
    await sleep(60);
  }
  throw new Error('choice card never settled');
}

export async function run(page, bridge, mark, { narrowed = false } = {}) {
  // no focus ring on radios or headings, so the pick shows as the yellow border alone
  await page.addStyleTag({ content: '.epr-sbx-radio:focus,.epr-sbx-radio:focus-visible,.epr-sbx-heading:focus,.epr-sbx-confirm:focus{outline:none !important}' });
  await openKiosk(page, bridge, mark);
  await pressButton(page, /^Start$/); await sleep(900);
  await pressButton(page, /Make the choices|Make the calls|Start the choices/); await sleep(1200);
  if (narrowed) await narrow(page, '.epr-kiosk-bezel,.minigame-game-container', 520); // the choice cards sit in .minigame-game-container (no bezel); the "A week later" page uses the kiosk bezel
  await page.mouse.move(1500, 1000);
  mark('c1_shown', { tabs: await tabs(page) });
  for (const c of CARDS) {
    const text = await cardSettled(page);
    mark(`c${c.n}_text_done`, { text: text.slice(0, 120) });
    if (c.situation && !c.situation.test(text)) throw new Error(`card ${c.n} text is not the expected card: ${text.slice(0, 100)}`);
    await page.mouse.move(1500, 1000);
    if (c.used) mark(`frame:c${c.n}-unpicked`);
    await sleep(c.unpicked * 1000);
    await pressEl(page, c.pick); await page.mouse.move(1500, 1000); mark(`c${c.n}_pick`);
    await sleep(120); mark(`frame:c${c.n}-picked`);
    const picked = await page.$$eval('.epr-sbx-picked', els => els.map(e => e.innerText.trim().slice(0, 60)));
    if (picked.length !== 1 || !c.pick.test(picked[0])) throw new Error(`card ${c.n}: picked state wrong: ${JSON.stringify(picked)}`);
    if (c.used) mark('panel-box', { n: c.n, bezel: await box(page, '.epr-kiosk-bezel'), frame: await box(page, '.minigame-game-container'), root: await box(page, '.epr-sbx-root'), card: await box(page, '.epr-sbx-card') });
    await sleep(c.held * 1000);
    const last = c.n === 5;
    if (last) {
      // montage prep before "See where they led": tags and verdict labels hidden, borders and backgrounds neutral (as t03), long-lived page timers
      await hideText(page, /^Your call/i);
      await page.evaluate(() => { window.__hideTimers = window.__hideTimers || []; window.__hideTimers.push(setInterval(() => {
        for (const e of document.querySelectorAll('body *')) { const cs = getComputedStyle(e); if (parseFloat(cs.borderLeftWidth) >= 3 && cs.borderLeftStyle !== 'none' && e.closest('.minigame-container, [class*=epr], [class*=reveal]')) { e.style.setProperty('border-left-color', '#1c2f5a', 'important'); e.style.setProperty('background-color', '#ffffff', 'important'); } }
      }, 100)); });
      // only the first solo card may ever render: set the solo style before the page exists, so no frame shows the other four
      await page.evaluate(() => { const st = document.createElement('style'); st.id = 'solo-style'; st.textContent = 'li.aw-montage-beat:not([data-beat="shared_login"]){display:none !important}'; document.head.appendChild(st); });
      mark(`c${c.n}_next`); await pressButton(page, /See where they led|See where they lead/);
    } else {
      mark(`c${c.n}_next`); await pressButton(page, /^Next/); await sleep(c.n === 4 ? 1200 : 1100);
    }
  }
  await sleep(500); // the "A week later" page animates in
  mark('reveal', { tabs: await tabs(page) });
  mark('beat-boxes', await page.evaluate(() => [...document.querySelectorAll('li.aw-montage-beat')].map(e => ({ beat: e.dataset.beat, txt: (e.innerText || '').replace(/\s+/g, ' ').slice(0, 200) }))));
  // trim each wanted card's line to its first sentence, in the DOM, word for word; all three up front so no card shows its second sentence at any point
  const trim = await page.evaluate((first) => {
    const out = [];
    for (const [beat, s] of Object.entries(first)) {
      const li = document.querySelector('li.aw-montage-beat[data-beat="' + beat + '"]'); if (!li) { out.push({ beat, err: 'no li' }); continue; }
      const el = li.querySelector('.aw-montage-line') || [...li.querySelectorAll('*')].filter(e => (e.textContent || '').trim().startsWith(s) && ![...e.children].some(c => (c.textContent || '').trim().startsWith(s))).pop();
      if (!el || !(el.textContent || '').trim().startsWith(s)) { out.push({ beat, err: 'no line starting with the first sentence', all: (li.innerText || '').slice(0, 200) }); continue; }
      const before = el.textContent.trim(); el.textContent = s; out.push({ beat, before, after: el.textContent });
    }
    return out;
  }, FIRST);
  mark('trim-log', trim);
  if (trim.some(t => t.err || t.after !== FIRST[t.beat])) throw new Error('trim failed: ' + JSON.stringify(trim));
  for (const [beat, hold] of SOLO) {
    await page.evaluate((b) => { document.getElementById('solo-style').textContent = `li.aw-montage-beat:not([data-beat="${b}"]){display:none !important}`; }, beat);
    await sleep(150);
    const vis = await page.evaluate(() => [...document.querySelectorAll('li.aw-montage-beat')].filter(e => e.offsetParent).map(e => e.dataset.beat));
    if (vis.length !== 1 || vis[0] !== beat) throw new Error(`solo ${beat}: visible beats ${JSON.stringify(vis)}`);
    await page.mouse.move(1500, 1000);
    mark(`solo:${beat}`, { visibleCount: vis.length, box: await box(page, `li.aw-montage-beat[data-beat="${beat}"]`) });
    mark('layout-card-y', { beat,
      heading: await page.evaluate(() => { const e = [...document.querySelectorAll('.epr-kiosk-bezel h1, .epr-kiosk-bezel h2, .epr-kiosk-bezel h3')].find(x => x.offsetParent && !x.closest('li')); if (!e) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), txt: e.innerText.slice(0, 40) }; }),
      intro: await box(page, '.aw-montage-intro'),
      card: await page.evaluate((b) => { const e = document.querySelector(`li.aw-montage-beat[data-beat="${b}"]`); const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom) }; }, beat) });
    await sleep(300); mark(`frame:solo-${beat}`);
    await sleep(hold * 1000 - 300);
  }
  const proof = await page.evaluate(() => { const vis = [...document.querySelectorAll('body *')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden').map(e => e.innerText || '').join(' ');
    return { yourCall: /Your call/i.test(vis), samira: /Samira/i.test(vis), rumour: /rumour|Craig/i.test(vis), secondSentences: /warned everyone|belong to themselves|two minutes|Nothing was taken/i.test(vis), defenderLine: (document.querySelector('.aw-defender-line') || {}).innerText || null, continueVisible: !!document.querySelector('.aw-continue') }; });
  mark('hidden-cards-proof', proof);
  if (proof.yourCall || proof.samira || proof.rumour || proof.secondSentences) throw new Error('forbidden text visible: ' + JSON.stringify(proof));
  mark('end');
}
export default (page, bridge, mark) => run(page, bridge, mark, { narrowed: false });
