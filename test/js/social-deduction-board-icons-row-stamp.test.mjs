// The quests casebook's rows in a real browser engine: a row stamp ("In the circle") must never run under the full row's
// padlock. The real minigame, view module and CSS, served from disk (no game server). The case is made here: four slots
// with three supply icons each, so the columns are as tight as the lodge's. Skipped when Chromium is not installed.
// Run with: tools/heavy-slot.sh --pool browser bin/test-js test/js/social-deduction-board-icons-row-stamp.test.mjs
// DED_ROW_DUMP=1 prints each size's measurements.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, extname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const pub = join(root, 'public');
let browser = null;
let why = null;
try {
  const { chromium } = await import(pathToFileURL(join(root, 'node_modules/playwright/index.mjs')));
  browser = await chromium.launch();
} catch (e) { why = `no browser: ${String(e.message).split('\n')[0]}`; }
const skip = why || false;

// ---- the case ----
const SLOTS = ['one', 'two', 'three', 'four'];
const PEOPLE = [ // the last has no stamp; the names are the case's longest
  ['m_quayle', 'Prof. Harriet Quayle', { beaten: true }], // In the circle + Beaten
  ['m_hargreaves', 'Mei Lin Hargreaves', { revealed: true }], // In the circle
  ['m_menon', 'Ravi Menon', { handed: true }], // Helped
  ['m_wrona', 'Tomasz Wrona', { wronged: true }], // Wronged
  ['m_oduya', 'Delphine Oduya', {}]
];
function scene() {
  const clues = {}; const skeleton = {}; const intelFacts = {}; const globals = {};
  for (const y of SLOTS) for (const n of [1, 2, 3]) clues[`${y}_${n}`] = { slot: y, label: `Clue ${y} ${n}`, clause: 'x', count: 2, icon: 'ic-none' };
  for (const [s, , acts] of PEOPLE) {
    for (const y of SLOTS) {
      const id = `${s}_${y}`;
      skeleton[id] = { suspect: s, slot: y };
      intelFacts[id] = { label: id, text: id, subject: s, deduction: { suspect: s, clue: `${y}_1`, routes: [{ via: 'trigger', id: `t_${id}`, place: 'a place' }] } };
      globals[`se_intel_${id}`] = true; // every row full, so every row has the padlock
    }
    globals[`pq_${s}_taken`] = true;
    for (const k of Object.keys(acts)) globals[`pq_${s}_${k}`] = true;
  }
  const deduction = {
    title: 'Rows', boardView: 'icons', suspects: PEOPLE.map((p) => p[0]),
    slots: SLOTS.map((id) => ({ id, label: `Slot ${id}`, short: id, icon: 'slot-none', perSuspect: 'exactlyOne' })),
    clues, skeleton, profiles: [{ id: 'p1', label: 'Line', text: 'Line', rule: { has: 'one_1' } }], verdicts: {}, favours: [],
    quests: Object.fromEntries(PEOPLE.map(([s]) => [s, { title: s, want: 'x' }])), strings: {}
  };
  return { social: { deduction, people: PEOPLE.map(([id, name]) => ({ id, name, role: '' })), intelFacts }, globals };
}

// ---- the page ----
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const head = ['fonts', 'main', 'utilities', 'modals', 'minigames-framework', 'intel-board-minigame'].map((f) => `<link rel="stylesheet" href="/break_escape/css/${f}.css">`).join('');
const HTML = `<!doctype html><html><head><meta name="viewport" content="width=device-width">${head}</head><body></body></html>`;

async function open(width, height, { oldColumn = false } = {}) {
  const p = await browser.newPage({ viewport: { width, height } });
  await p.route('http://board.test/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/') return route.fulfill({ contentType: 'text/html', body: HTML });
    const file = join(pub, path);
    if (!path.startsWith('/break_escape/') || !existsSync(file)) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ contentType: TYPES[extname(file)] || 'application/octet-stream', body: readFileSync(file) });
  });
  await p.goto('http://board.test/');
  if (width < 600 || height < 500) await p.evaluate(() => document.body.classList.add('hud-compact'));
  await p.evaluate(async ({ social, globals }) => {
    window.gameState = { globalVariables: globals };
    window.gameScenario = { social };
    window.stateSync = { sync: () => {} };
    window.MinigameFramework = { currentMinigame: null, endMinigame() {} };
    const caseView = {};
    const runtime = {
      verdicts: {}, caseView, setMark: () => ({ ok: true }), markDeducedSeen: () => false, markSeen() {}, markTipSeen: () => false,
      finishDebrief: () => Promise.resolve(), lastVerdict: () => null, getState: () => ({ case: caseView, truth: null, held: [], decidable: {} })
    };
    const { IntelBoardMinigame } = await import('/break_escape/js/minigames/intel-board/intel-board-minigame.js');
    const el = document.createElement('div');
    el.className = 'minigame-container';
    document.body.appendChild(el);
    const game = new IntelBoardMinigame(el, { mode: 'deduction', runtime });
    game._sceneType = 'intel-board';
    window.MinigameFramework.currentMinigame = game;
    game.init();
    game.start();
    await game.deductionReady;
    await document.fonts.ready;
  }, scene());
  await p.waitForFunction(() => document.querySelector('.ded-qstamp') && [...document.styleSheets].some((s) => (s.href || '').endsWith('intel-board-deduction-icons.css')));
  if (oldColumn) await p.addStyleTag({ content: '.ded-root { --ded-mark-col: max-content; }' });
  await p.waitForTimeout(200); // the board re-fits on a ResizeObserver
  return p;
}

const measure = (p) => p.evaluate(() => {
  const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
  return {
    narrow: document.querySelector('.ded-icons').classList.contains('ded-narrow'),
    rows: [...document.querySelectorAll('.ded-card')].map((c) => ({
      lock: box(c.querySelector('.ded-rowfull')),
      card: box(c),
      name: box(c.querySelector('.ded-name')),
      tiles: [...c.querySelectorAll('.ded-tile')].map(box),
      stamps: [...c.querySelectorAll('.ded-qstamp')].map((s) => ({ word: s.textContent, ...box(s), clipped: s.scrollWidth > s.clientWidth + 1 }))
    }))
  };
});

const overlaps = (a, b) => a.r > b.l + 0.5 && b.r > a.l + 0.5 && a.b > b.t + 0.5 && b.b > a.t + 0.5;
const SIZES = [[1280, 800], [1024, 768], [844, 390], [390, 844]];

for (const [w, h] of SIZES) {
  test(`${w}x${h}: every row stamp is clear of the padlock and of the tiles, and inside its row`, { skip }, async () => {
    const p = await open(w, h);
    try {
      const m = await measure(p);
      if (process.env.DED_ROW_SHOT) await p.screenshot({ path: `${process.env.DED_ROW_SHOT}/${w}x${h}.png` });
      if (process.env.DED_ROW_DUMP) process.stdout.write(`${w}x${h} narrow=${m.narrow} ${JSON.stringify(m.rows.map((r) => ({ lockL: r.lock.l, stamps: r.stamps.map((s) => `${s.word} ${Math.round(s.l)}-${Math.round(s.r)} h${Math.round(s.h)}`) })))}\n`);
      assert.deepEqual(m.rows.flatMap((r) => r.stamps.map((s) => s.word)), ['In the circle', 'Beaten', 'In the circle', 'Helped', 'Wronged']);
      for (const r of m.rows) {
        assert.ok(!overlaps(r.name, r.lock), `name ${JSON.stringify(r.name)} under the padlock ${JSON.stringify(r.lock)}`);
        for (const s of r.stamps) {
          assert.ok(!overlaps(s, r.lock), `"${s.word}" (${s.l}-${s.r}) is under the padlock (${r.lock.l}-${r.lock.r})`);
          assert.ok(!r.tiles.some((t) => overlaps(s, t)), `"${s.word}" covers a tile`);
          assert.ok(s.l >= r.card.l - 0.5 && s.r <= r.card.r + 0.5, `"${s.word}" leaves its row`);
          assert.ok(!s.clipped, `"${s.word}" is clipped`);
        }
      }
    } finally { await p.close(); }
  });

  test(`${w}x${h}: a row with no stamp is laid out as it was with the max-content column`, { skip }, async () => {
    const shape = (m) => { const r = m.rows.at(-1); assert.equal(r.stamps.length, 0); return [r.card.w, r.card.h, r.name.l - r.card.l, r.name.w, ...r.tiles.flatMap((t) => [t.l - r.card.l, t.t - r.card.t, t.w])].map(Math.round); };
    const now = await open(w, h);
    const before = await open(w, h, { oldColumn: true });
    try {
      assert.deepEqual(shape(await measure(now)), shape(await measure(before)));
    } finally { await now.close(); await before.close(); }
  });
}

test.after(async () => { if (browser) await browser.close(); });
