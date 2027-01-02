// Over a full-screen panel the countdown goes into the title bar as one line, between the title and the X,
// instead of covering the panel's text; on a conversation or lock screen it keeps off names and words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { timerSpot, measureMinigame } = await import(join(root, 'public/break_escape/js/ui/hud-lanes.js'));

const B = (left, top, right, bottom) => ({ left, top, right, bottom });
const hit = (s, r) => s.left < r.right && r.left < s.left + s.width && s.top < r.bottom && r.top < s.top + s.height;
const screen = { vw: 1280, vh: 800, size: { width: 380, height: 84 }, home: { left: 450, top: 20 } };
const line = () => ({ width: 478, height: 24 });

test('a full-screen console: one line in the title bar, clear of the title and the X', () => {
  const title = B(38, 42, 357, 58);
  const x = B(1208, 35, 1245, 72);
  const s = timerSpot({ ...screen, frame: B(10, 10, 1270, 790), titles: [B(26, 26, 1254, 82), x], xs: [x],
    bars: [{ ...B(26, 26, 1254, 82), used: [title, x] }], lineAt: line });
  assert.equal(s.name, 'line');
  assert.ok(s.top >= 26 && s.top + s.height <= 82, 'inside the bar');
  assert.ok(!hit(s, title) && !hit(s, x));
});

test('a panel with room beside it keeps the full box (m02, phones)', () => {
  const s = timerSpot({ ...screen, frame: B(440, 0, 840, 800), titles: [B(440, 0, 840, 60)],
    bars: [{ ...B(440, 0, 840, 60), used: [] }], lineAt: line });
  assert.notEqual(s.name, 'line');
});

test('no title bar (a lock screen): the one line at the top, clear of the words', () => {
  const words = [B(347, 20, 874, 36), B(347, 57, 940, 100)];
  const button = B(341, 729, 939, 769);
  const s = timerSpot({ ...screen, frame: B(0, 0, 1280, 800), texts: words, controls: [button], lineAt: () => ({ width: 240, height: 40 }),
    xs: [B(1237, 17, 1263, 43)], titles: [B(1237, 17, 1263, 43), B(340, 776, 940, 800)] });
  for (const r of [...words, button, B(1237, 17, 1263, 43)]) {
    const box = { width: 380, height: 84, ...s };
    assert.ok(!hit(box, r), JSON.stringify(s));
  }
});

test('a conversation: beside the X when the top centre is over the name', () => {
  const name = B(16, 4, 300, 24);
  const x = B(800, 16, 828, 44);
  const s = timerSpot({ vw: 844, vh: 390, size: { width: 330, height: 20 }, home: { left: 257, top: 2 },
    frame: B(0, 0, 844, 390), titles: [x], xs: [x], texts: [name], controls: [B(16, 100, 506, 390)] });
  assert.equal(s.name, 'top');
  assert.ok(!hit({ ...s, width: 330, height: 20 }, name) && !hit({ ...s, width: 330, height: 20 }, x));
});

test('the one-line form is square-cornered with whole-pixel borders', () => {
  const css = readFileSync(join(root, 'public/break_escape/css/hud.css'), 'utf8');
  const rules = [...css.matchAll(/scenario-timer--line[^{]*\{([^}]*)\}/g)].map(m => m[1]).join(' ');
  assert.match(rules, /border-width:\s*2px/);
  assert.doesNotMatch(rules, /radius/);
});

// A minigame holding one line of words with the given class: what measureMinigame makes of it
function measured(cls, box) {
  const rect = { ...box, width: box.right - box.left, height: box.bottom - box.top };
  const el = { textContent: 'words', getBoundingClientRect: () => rect, closest: () => null };
  const mg = {
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 1280, bottom: 800, width: 1280, height: 800 }),
    querySelectorAll: (sel) => (sel.split(', ').includes(cls) ? [el] : []),
    querySelector: () => null, contains: () => false,
  };
  const doc = { querySelectorAll: (sel) => (sel === '.minigame-container' ? [mg] : []), querySelector: () => null, getElementById: () => null };
  return measureMinigame(doc, { innerWidth: 1280, innerHeight: 800 }).reading;
}

for (const [what, cls, box] of [
  ['a key lock status line', '.lockpick-feedback', B(340, 728, 940, 770)],
  ['a PC desktop observations line', '.pc-desktop-status', B(101, 58, 1180, 91)],
]) {
  test(`${what} is words the countdown keeps clear of`, () => {
    assert.deepEqual(measured(cls, box), [box]);
  });
}
