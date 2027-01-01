// The clue card's hold (3.5 s, 2.5 s with a card waiting) and the look of a clue the player was only told.
// Run with: node test/js/clue-popup-hold-told.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape');
const dir = mkdtempSync(join(tmpdir(), 'clue-hold-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
for (const rel of ['utils/npc-headshot.js', 'ui/clue-popup.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(root, 'js', rel), 'utf8'));
}
const P = await import(pathToFileURL(join(dir, 'ui/clue-popup.js')));

function setup() {
    const dom = new JSDOM('<!doctype html><body><div id="inventory-container"></div></body>');
    const w = dom.window;
    let now = 0, id = 0;
    const jobs = new Map();
    const timers = { set: (fn, ms) => { jobs.set(++id, { at: now + ms, fn }); return id; }, clear: (i) => jobs.delete(i) };
    const run = (to) => {
        for (;;) {
            const due = [...jobs].filter(([, j]) => j.at <= to).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
            if (!due) break;
            jobs.delete(due[0]);
            now = due[1].at;
            due[1].fn();
        }
        now = to;
    };
    const api = P.startCluePopup(w.document, w, { timers, reducedMotion: () => false });
    const names = () => [...w.document.querySelectorAll('.clue-popup-title')].map((n) => n.textContent).join();
    return { w, api, run, names };
}
const card = (s, title, extra = {}) => ({ kind: 'cell', suspect: s, name: s, title, total: 1, of: 3, icon: 'key', ...extra });

test('a lone card is up 3.5 s', () => {
    const { api, run, names } = setup();
    api.show(card('a', 'A'));
    run(3499);
    assert.equal(names(), 'A');
    run(3501);
    assert.equal(names(), '');
});

test('with a card waiting it is up 2.5 s, and the last one keeps 3.5 s', () => {
    const { api, run, names } = setup();
    api.show(card('a', 'A'));
    api.show(card('b', 'B'));
    run(2499);
    assert.equal(names(), 'A');
    run(2501);
    assert.equal(names(), 'B');
    run(5999);
    assert.equal(names(), 'B');
    run(6001);
    assert.equal(names(), '');
});

test('a card queued after 2.5 s sends the one on screen off at once', () => {
    const { api, run, names } = setup();
    api.show(card('a', 'A'));
    run(2800);
    api.show(card('b', 'B'));
    run(3201);
    assert.equal(names(), 'B');
});

test('a told clue says HEARD and is pencilled; a found one is not; a merge follows the newest', () => {
    const { w, api } = setup();
    api.show(card('a', 'A', { told: true }));
    const el = api.current();
    const head = () => el.querySelector('.clue-popup-kind').textContent;
    assert.equal(head(), 'HEARD');
    assert.ok(el.classList.contains('clue-popup-told'));
    assert.match(el.querySelector('.clue-popup-pencil').src, /casebook_pencil\.png$/);
    api.show(card('a', 'A2', { total: 2 }));
    assert.equal(head(), 'NEW CLUE');
    assert.ok(!el.classList.contains('clue-popup-told'));
    assert.equal(w.document.querySelector('.clue-popup-pencil'), null);
    assert.equal(P.headingOf({ kind: 'hearsay' }), 'HEARD');
});

test('the told look is the casebook\'s: pencil frame and faded picture', () => {
    const css = readFileSync(join(root, 'css/hud.css'), 'utf8');
    assert.match(css, /\.clue-popup-told \.clue-popup-pic::after[^}]*casebook_frame_pencil\.png/);
    assert.match(css, /\.clue-popup-told \.clue-popup-pic-img \{ filter: saturate\(0\.35\); \}/);
});
