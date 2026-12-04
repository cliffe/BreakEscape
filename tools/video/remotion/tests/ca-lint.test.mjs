// Cyber Aware theme tests: lint rules for theme "ca", timeline join handling, Chromium lookup.
// Run: npm test   (from tools/video/remotion; no render, no browser)
import test from 'node:test'; import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildTimeline, effectAt, isCardLike, JOIN_FRAMES } from '../src/timeline.js';
import { loadEdit } from '../scripts/load-edit.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const fixture = path.join(here, 'fixtures/ca_theme_demo.json');
const base = () => JSON.parse(fs.readFileSync(fixture, 'utf8'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ca-lint-'));
let n = 0;
/** Lints an edit object; returns { code, out }. Takes are not needed (a missing take is only a warning). */
function lint(edit, extra = []) {
  const f = path.join(tmp, `e${n++}.json`); fs.writeFileSync(f, JSON.stringify(edit));
  const r = spawnSync('node', [path.join(root, 'scripts/lint-edit.mjs'), f, '--takes-dir', path.join(tmp, 'none'), ...extra], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout + r.stderr };
}
const shot = (e, id) => e.shots.find((s) => s.id === id);

test('the demo edit lints clean', () => { const r = lint(base()); assert.equal(r.code, 0, r.out); assert.match(r.out, /0 error/); });
test('a CA edit must open with ca-open', () => {
  const e = base(); e.shots.splice(1, 1); // drop the ca-open
  const r = lint(e); assert.equal(r.code, 1); assert.match(r.out, /exactly one ca_open/);
});
test('ca_open may follow one short cold-open shot but not two', () => {
  const e = base(); e.shots.splice(1, 0, structuredClone(shot(e, 'research'))); e.shots[1].id = 'extra'; e.shots[1].join = { type: 'cut' };
  const r = lint(e); assert.equal(r.code, 1); assert.match(r.out, /ca_open must be the first shot/);
});
test('ca_open may follow a cold-open shot plus a hold of the same source (5 s combined), not a hold of another source or a longer pair', () => {
  const mk = () => { const e = base(); const a = e.shots[0]; a.duration = 3; a.join = { type: 'cut' };
    const h = structuredClone(a); h.id = 'hook_hold'; h.duration = 0.6; h.freezeAt = h.source.in; e.shots.splice(1, 0, h); return e; };
  const ok = lint(mk()); assert.doesNotMatch(ok.out, /ca_open must be the first shot/, ok.out);
  const e2 = mk(); shot(e2, 'hook_hold').source = { ...shot(e2, 'hook_hold').source, file: 'other.mkv' };
  assert.match(lint(e2).out, /ca_open must be the first shot/);
  const e3 = mk(); shot(e3, 'hook_hold').duration = 2.5; assert.match(lint(e3).out, /ca_open must be the first shot/);
  const e4 = mk(); delete shot(e4, 'hook_hold').freezeAt; assert.match(lint(e4).out, /ca_open must be the first shot/);
});
test('a CA edit must close with ca-close', () => {
  const e = base(); e.shots.pop();
  const r = lint(e); assert.equal(r.code, 1); assert.match(r.out, /exactly one ca_close/);
  const e2 = base(); e2.shots.push(structuredClone(shot(e2, 'tool'))); e2.shots[e2.shots.length - 1].id = 'after';
  const r2 = lint(e2); assert.equal(r2.code, 1); assert.match(r2.out, /ca_close must be the last shot/);
});
test('SAFETYNET presets are rejected in a CA edit', () => {
  for (const preset of ['safetynet-open', 'hacktivity-close']) {
    const e = base(); e.shots.splice(3, 0, { preset, id: 'sn' });
    const r = lint(e); assert.equal(r.code, 1, preset); assert.match(r.out, /not a Cyber Aware preset/);
  }
});
test('glitch and blur joins are rejected in a CA edit', () => {
  for (const type of ['glitch', 'blur']) {
    const e = base(); shot(e, 'spot').join = { type };
    const r = lint(e); assert.equal(r.code, 1, type); assert.match(r.out, new RegExp(`join '${type}' is not allowed in a CA edit`));
  }
  const e = base(); e.effects = { cardJoin: 'glitch' };
  assert.equal(lint(e).code, 1);
});
test('hit glitch FX, title and cta shots are rejected in a CA edit', () => {
  const e = base(); shot(e, 'research').hit = { frames: 3 };
  assert.match(lint(e).out, /hit \(glitch FX\) is not allowed/);
  const e2 = base(); e2.shots.push({ id: 'cta', type: 'cta', duration: 1, spoiler: shot(e2, 'tool').spoiler });
  assert.match(lint(e2).out, /cta is a SAFETYNET shot type/);
});
test('at most one flip', () => {
  const e = base(); shot(e, 'research').join = { type: 'flip' }; // a second flip (the first is on "defend")
  const r = lint(e); assert.equal(r.code, 1); assert.match(r.out, /at most one flip/);
});
test('flip is gameplay-to-gameplay only; seam between two gameplay shots is rejected', () => {
  const e = base(); shot(e, 'defend').join = { type: 'seam' };
  assert.match(lint(e).out, /seam between two gameplay shots/);
  const e2 = base(); shot(e2, 'tool').join = { type: 'flip' };
  assert.match(lint(e2).out, /flip is a gameplay-to-gameplay join/);
});
test('join frame ranges: seam 6-8, flip 12-16', () => {
  assert.deepEqual([JOIN_FRAMES.seam.min, JOIN_FRAMES.seam.max, JOIN_FRAMES.flip.min, JOIN_FRAMES.flip.max], [6, 8, 12, 16]);
  const e = base(); shot(e, 'defend').join = { type: 'flip', frames: 8 };
  assert.match(lint(e).out, /flip frames must be 12-16/);
  const e2 = base(); shot(e2, 'tool').join = { type: 'seam', frames: 12 };
  assert.match(lint(e2).out, /seam frames must be 6-8/);
});
test('seam and flip are for CA edits only', () => {
  const e = base(); delete e.theme;
  const r = lint(e); assert.equal(r.code, 1); assert.match(r.out, /for Cyber Aware edits only/);
});
test('seat values, chips and masks are validated', () => {
  const e = base(); shot(e, 'research').seat = { seat: 'middle' };
  assert.match(lint(e).out, /seat must be attack\|defend\|full/);
  const e2 = base(); shot(e2, 'research').seat.chip = 'lower case';
  assert.match(lint(e2).out, /seat\.chip must be an upper-case/);
  const e3 = base(); shot(e3, 'build').masks = [{ x: 1, y: 1, w: 0, h: 5 }];
  assert.match(lint(e3).out, /masks\[0\] needs numeric/);
  const e4 = base(); shot(e4, 'build').masks = [{ x: 1, y: 1, w: 5, h: 5, from: 2, to: 1 }];
  assert.match(lint(e4).out, /masks\[0\]: to must be > from/);
});
test('a card in a CA edit needs style ca and banned words are rejected', () => {
  const e = base(); delete shot(e, 'spot').style;
  assert.match(lint(e).out, /needs "style": "ca"/);
  const e2 = base(); shot(e2, 'spot').body = ['A robust habit'];
  const r = lint(e2); assert.equal(r.code, 1); assert.match(r.out, /banned word/);
  const e3 = base(); shot(e3, 'spot').body = ['Check the colour of the badge'];
  assert.equal(lint(e3).code, 0);
  const e4 = base(); shot(e4, 'spot').body = ['Check the color of the badge'];
  assert.match(lint(e4).out, /US spelling/);
});
test('a first-shot seam is rejected (nothing to wipe away)', () => {
  const e = base(); shot(e, 'hook').join = { type: 'seam' };
  assert.match(lint(e).out, /seam needs an outgoing shot/);
});
test('SAFETYNET edits are unchanged: glitch joins still lint, seam is rejected there', () => {
  for (const f of ['m01_trailer60.json', 'm02_trailer60.json']) {
    // final-footage clips (placeholder: false) live outside the repo; stand-in files keep this a join-rules test
    const clips = fs.mkdtempSync(path.join(tmp, 'clips-'));
    for (const s of JSON.parse(fs.readFileSync(path.join(root, '../edits', f), 'utf8')).shots) if (s.source?.type === 'clip') fs.writeFileSync(path.join(clips, s.source.file), '');
    const r = spawnSync('node', [path.join(root, 'scripts/lint-edit.mjs'), path.join(root, '../edits', f), '--takes-dir', path.join(tmp, 'none')], { encoding: 'utf8', env: { ...process.env, BE_CLIPS_DIR: clips } });
    assert.equal(r.status, 0, r.stdout);
  }
});
const chap = (id, chapter, body = ['One line', 'Another line']) => ({ id, type: 'card', style: 'ca', chapter, duration: 3, join: { type: 'seam' }, text: ['A heading'], body, spoiler: { reviewed: true, shows_code: false, shows_identity: false, shows_ending: false, keypad_partial: null, note: 'chapter test' } });
test('chapter cards: one attack then one defend lints clean', () => {
  const e = base(); e.shots.splice(2, 0, chap('red', 'attack')); e.shots.splice(shot(e, 'spot') ? e.shots.indexOf(shot(e, 'spot')) : 5, 0, chap('blue', 'defend'));
  const r = lint(e); assert.equal(r.code, 0, r.out);
});
test('chapter cards: a second attack or defend chapter, or defend before attack, is an error', () => {
  const e = base(); e.shots.splice(2, 0, chap('red', 'attack'), chap('red2', 'attack'));
  assert.match(lint(e).out, /at most one attack chapter/);
  const e2 = base(); e2.shots.splice(2, 0, chap('blue', 'defend'), chap('blue2', 'defend'));
  assert.match(lint(e2).out, /at most one defend chapter/);
  const e3 = base(); e3.shots.splice(2, 0, chap('blue', 'defend'), chap('red', 'attack'));
  assert.match(lint(e3).out, /attack chapter card must come before/);
});
test('chapter cards: a defend card marked lesson is not a second defend opener', () => {
  const e = base(); e.shots.splice(2, 0, chap('red', 'attack'), chap('blue', 'defend'), { ...chap('lesson', 'defend'), lesson: true });
  assert.doesNotMatch(lint(e).out, /at most one defend chapter/);
});
test('chapter cards: bullets, heading, kind and banned words are checked', () => {
  const e = base(); e.shots.splice(2, 0, chap('red', 'attack', ['a', 'b', 'c', 'd']));
  assert.match(lint(e).out, /at most three bullet lines/);
  const e2 = base(); e2.shots.splice(2, 0, chap('red', 'sideways'));
  assert.match(lint(e2).out, /chapter must be attack\|defend/);
  const e3 = base(); e3.shots.splice(2, 0, chap('red', 'attack', ['A crucial step', 'Fine'])); 
  const r3 = lint(e3); assert.equal(r3.code, 1); assert.match(r3.out, /banned word/);
  const e4 = base(); e4.shots.splice(2, 0, chap('red', 'attack')); e4.shots[2].text = ['One', 'Two'];
  assert.match(lint(e4).out, /exactly one text/);
  const e5 = base(); e5.shots.splice(2, 0, chap('red', 'attack')); e5.shots[2].tab = 'X';
  assert.match(lint(e5).out, /sets its own tab/);
});
test('the round-2 ca12 edit lints with no errors and has both chapter cards in order', () => {
  const f = path.join(root, '../edits/ca12_trailer_r2.json');
  const r = spawnSync('node', [path.join(root, 'scripts/lint-edit.mjs'), f, '--takes-dir', path.join(tmp, 'none')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout);
  const e = loadEdit(f); const i = (c) => e.shots.findIndex((s) => s.chapter === c);
  assert.ok(i('attack') > 0 && i('defend') > i('attack'));
});
test('timeline: seam and flip are dissolve-like (whole window after the boundary); ca card join defaults to seam', () => {
  const tl = buildTimeline(loadEdit(fixture));
  const j = tl.joins.find((x) => x && x.type === 'flip');
  assert.equal(j.pre, 0); assert.equal(j.post, j.frames); assert.ok(j.frames >= 12 && j.frames <= 16);
  const s = tl.joins.find((x) => x && x.type === 'seam'); assert.equal(s.pre, 0);
  const fx = effectAt(tl, j.boundary + 2); assert.equal(fx.type, 'flip'); assert.equal(fx.k, 2);
  const e = base(); e.shots[2].join = { type: 'card' }; e.effects = { cardJoin: 'dissolve' };
  assert.equal(buildTimeline(e).shots[2].joinType, 'seam'); // cardJoin never repoints a CA join
  for (const s2 of ['ca_open', 'ca_close']) assert.ok(isCardLike({ type: s2 }));
});
test('presets resolve and keep their types', () => {
  const e = loadEdit(fixture);
  assert.equal(e.shots[1].type, 'ca_open'); assert.equal(e.shots[1].ca.title, 'Visitors and tailgating');
  assert.equal(e.shots.at(-1).type, 'ca_close');
});
test('findChromium order: BE_CHROMIUM first, then the Playwright cache, then chromium-browser', async () => {
  const fakeHome = fs.mkdtempSync(path.join(tmp, 'home-'));
  const mk = (rel) => { const p = path.join(fakeHome, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, ''); return p; };
  const old1 = mk('.cache/ms-playwright/chromium-1200/chrome-linux/chrome'), new1 = mk('.cache/ms-playwright/chromium-1248/chrome-linux64/chrome'); mk('.cache/ms-playwright/chromium_headless_shell-1300/chrome-linux/headless_shell');
  const code = `import('${path.join(root, 'scripts/bundle-lib.mjs')}').then((m) => console.log(m.browserExecutable))`;
  const run = (env) => spawnSync('node', ['-e', code], { encoding: 'utf8', cwd: root, env: { PATH: process.env.PATH, HOME: fakeHome, ...env } }).stdout.trim();
  const own = mk('own/chrome');
  assert.equal(run({ BE_CHROMIUM: own }), own);
  const r = run({});
  if (!fs.existsSync('/opt/pw-browsers/chromium-1243/chrome-linux64/chrome')) assert.equal(r, new1); // newest cache build, never the headless shell
  assert.notEqual(r, old1);
});

// Product trailer additions (docs/video/scripts/ca_product_trailer_script.md)
test('kind "product": one ca_open allowed, first shot only; two or a late one refused; still needs the ca_close', () => {
  const first = () => { const e = base(); e.kind = 'product'; const o = e.shots.splice(1, 1)[0]; o.join = { type: 'cut' }; e.shots.unshift(o); e.shots[2].join = { type: 'cut' }; return e; };
  const r = lint(first()); assert.equal(r.code, 0, r.out); assert.doesNotMatch(r.out, /ca_open/);
  const e1 = base(); e1.kind = 'product'; e1.shots.splice(1, 1); e1.shots[1].join = { type: 'cut' }; // no ca_open at all is fine too
  assert.equal(lint(e1).code, 0);
  const e2 = base(); e2.kind = 'product'; // ca-open kept at index 1: not the first shot
  const r2 = lint(e2); assert.equal(r2.code, 1); assert.match(r2.out, /ca_open only as the first shot/);
  const e5 = first(); const extra = structuredClone(e5.shots[0]); extra.id = 'open2'; e5.shots.splice(2, 0, extra); // a second ca_open
  const r5 = lint(e5); assert.equal(r5.code, 1); assert.match(r5.out, /at most one ca_open shot, found 2/);
  const e3 = first(); e3.shots.pop();
  assert.match(lint(e3).out, /exactly one ca_close/);
  const e4 = base(); e4.shots.splice(1, 1); // a normal CA edit still needs its ca_open
  assert.match(lint(e4).out, /exactly one ca_open/);
});
test('ca_open needs ca.title or ca.logo (logo file must exist)', () => {
  const e = base(); shot(e, 'open').ca = { company: '' };
  const r = lint(e); assert.equal(r.code, 1); assert.match(r.out, /ca_open needs ca\.title or ca\.logo/);
  const e2 = base(); shot(e2, 'open').ca = { logo: 'brand/hacktivity-cyber-aware-logo-light-nav.svg' };
  const r2 = lint(e2); assert.equal(r2.code, 0, r2.out); assert.doesNotMatch(r2.out, /ca_open needs/);
  const e3 = base(); shot(e3, 'open').ca = { logo: 'brand/not-there.svg' };
  assert.match(lint(e3).out, /ca\.logo not found/);
  const e4 = base(); shot(e4, 'open').ca = { logo: 'brand/hacktivity-cyber-aware-logo-light-nav.svg', logo_w: -3 };
  assert.match(lint(e4).out, /ca\.logo_w must be a positive number/);
});
test('kind "product": a defend chapter card without an attack one is not warned about; other CA edits still are', () => {
  const mk = (kind) => { const e = base(); if (kind) e.kind = kind; e.shots.splice(1, 1); e.shots[1].join = { type: 'cut' }; e.shots.splice(2, 0, chap('flip_card', 'defend')); return e; };
  assert.doesNotMatch(lint(mk('product')).out, /defend chapter card without an attack/);
  assert.match(lint(mk(null)).out, /defend chapter card without an attack/);
});
test('owner sprite lint: a range that starts before a cliffe_schreuders sprite mark (plus 0.1 s) fails', () => {
  const dir = fs.mkdtempSync(path.join(tmp, 'takes-'));
  const real = fs.mkdtempSync(path.join(tmp, 'real-'));
  const e = base(); e.shots.find((s) => s.id === 'research').source = { file: 'own.trimmed.mkv', in: 4.4, out: 7.4 };
  fs.writeFileSync(path.join(dir, 'own.trimmed.mkv'), '');
  const mk = (markers) => fs.writeFileSync(path.join(dir, 'own.trimmed.markers.json'), JSON.stringify({ markers }));
  const run = () => { const f = path.join(tmp, `e${n++}.json`); fs.writeFileSync(f, JSON.stringify(e)); const r = spawnSync('node', [path.join(root, 'scripts/lint-edit.mjs'), f, '--takes-dir', dir], { encoding: 'utf8' }); return { code: r.status, out: r.stdout + r.stderr }; };
  mk([{ tMs: 4450, label: 'frame:sprite-changed', data: { from: 'cliffe_schreuders', to: 'x' } }]); // 4.45 + 0.1 > 4.4
  let r = run(); assert.equal(r.code, 1, r.out); assert.match(r.out, /owner's sprite \(cliffe_schreuders\) is on screen until 4\.450/);
  mk([{ tMs: 4300, label: 'frame:sprite-changed', data: { from: 'cliffe_schreuders', to: 'x' } }]); // 4.3 + 0.1 = 4.4: clear
  r = run(); assert.doesNotMatch(r.out, /owner's sprite/);
  mk([{ tMs: 572, label: 'player-sprite', data: { key: 'cliffe_schreuders' } }, { tMs: 9000, label: 'player-sprite', data: { key: 'cliffe_schreuders' } }]);
  r = run(); assert.equal(r.code, 1, r.out); assert.match(r.out, /player-sprite at 9\.000/);
  mk([{ tMs: 5000, label: 'frame:sprite-changed', data: { from: 'female_office_worker_v2', to: 'male_telecom_v2' } }, { tMs: 100, label: 'player-sprite', data: { key: 'female_office_worker_v2' } }]);
  r = run(); assert.doesNotMatch(r.out, /owner's sprite/); // other sprites are fine
  // stricter: sprite still cliffe_schreuders at the range start with no later move to another key
  mk([{ tMs: 572, label: 'player-sprite', data: { key: 'cliffe_schreuders' } }]);
  r = run(); assert.equal(r.code, 1, r.out); assert.match(r.out, /still cliffe_schreuders \(set at 0\.572/);
  mk([{ tMs: 572, label: 'player-sprite', data: { key: 'cliffe_schreuders' } }, { tMs: 2000, label: 'frame:sprite-changed', data: { from: 'cliffe_schreuders', to: 'male_telecom_v2' } }]);
  r = run(); assert.doesNotMatch(r.out, /owner's sprite|still cliffe_schreuders/);
  mk([{ tMs: 572, label: 'player-sprite', data: { key: 'cliffe_schreuders' } }, { tMs: 6000, label: 'frame:sprite-changed', data: { from: 'cliffe_schreuders', to: 'x' } }]);
  r = run(); assert.equal(r.code, 1, r.out); // change comes after the range start
  // markers beside a symlink target are found too (takes dir holds only the link)
  fs.rmSync(path.join(dir, 'own.trimmed.mkv')); fs.writeFileSync(path.join(real, 'own.trimmed.mkv'), ''); fs.symlinkSync(path.join(real, 'own.trimmed.mkv'), path.join(dir, 'own.trimmed.mkv'));
  fs.rmSync(path.join(dir, 'own.trimmed.markers.json'));
  fs.writeFileSync(path.join(real, 'own.trimmed.markers.json'), JSON.stringify({ markers: [{ tMs: 6000, label: 'frame:sprite-changed', data: { from: 'cliffe_schreuders', to: 'x' } }] }));
  r = run(); assert.equal(r.code, 1, r.out); assert.match(r.out, /on screen until 6\.000/);
});
test('seat.chip allows up to 28 characters, not 29', () => {
  const e = base(); shot(e, 'research').seat.chip = 'THE ASSISTANT PASSES IT ON'; assert.doesNotMatch(lint(e).out, /seat\.chip must be/);
  const e2 = base(); shot(e2, 'research').seat.chip = 'A'.repeat(29); assert.match(lint(e2).out, /at most 28 characters/);
});
test('title_plate: text required, window inside the shot, no Break Escape', () => {
  const e = base(); shot(e, 'research').title_plate = { text: 'Hacktivity Cyber Aware', sub: 'Security awareness training you can play' };
  const r = lint(e); assert.equal(r.code, 0, r.out);
  const e2 = base(); shot(e2, 'research').title_plate = { text: '  ' }; assert.match(lint(e2).out, /title_plate\.text must be a non-empty string/);
  const e3 = base(); shot(e3, 'research').title_plate = { text: 'X', from: 0, to: 99 }; assert.match(lint(e3).out, /title_plate from\/to must satisfy/);
  const e4 = base(); shot(e4, 'research').title_plate = { text: 'Break Escape' }; assert.match(lint(e4).out, /must not name Break Escape/);
});

// close card: "Also inside:" chips, "The only..." lines, two-stage close
const closeOf = (e) => e.shots.find((s) => s.type === 'ca_close' || s.preset === 'ca-close');
test('close card: chips and stages lint clean', () => {
  const e = base(); const c = closeOf(e); c.duration = 6; c.ca = { ...(c.ca || {}), cta: 'Learn on Hacktivity.co.uk', alsoInside: ['Fake fire inspectors', 'Unlocked screens', 'Unescorted visitors'], only: ['The only security awareness', 'training where you play', 'the attacker first.'], stages: { split: 4 }, timing: { slide_end: 0.4, shrink_end: 0.8, text: 0.8, url: 0.9, tag: 1.0 } };
  const r = lint(e); assert.equal(r.code, 0, r.out);
});
test('close card: a chip over 28 characters fails, as do four chips and a late split', () => {
  const e = base(); closeOf(e).ca = { ...(closeOf(e).ca || {}), alsoInside: ['x'.repeat(29)] };
  let r = lint(e); assert.equal(r.code, 1); assert.match(r.out, /29 characters; the limit is 28/);
  const e2 = base(); closeOf(e2).ca = { ...(closeOf(e2).ca || {}), alsoInside: ['a', 'b', 'c', 'd'] };
  r = lint(e2); assert.equal(r.code, 1); assert.match(r.out, /1 to 3/);
  const e3 = base(); closeOf(e3).ca = { ...(closeOf(e3).ca || {}), stages: { split: 99 }, timing: { slide_end: 0.4, shrink_end: 0.8, text: 0.8, url: 0.9, tag: 1.0 } };
  r = lint(e3); assert.equal(r.code, 1); assert.match(r.out, /not before the end/);
});
test('closeStages: seconds or frames, none by default', async () => {
  const { closeStages } = await import('../src/timeline.js');
  assert.equal(closeStages(undefined, 30), null); assert.deepEqual(closeStages({ split: 3.2 }, 30), { split: 96 }); assert.deepEqual(closeStages({ split_frames: 80, split: 1 }, 30), { split: 80 });
});
test('close card: a tagline line over 28 characters fails; the default two-line split passes', () => {
  const e = base(); closeOf(e).ca = { ...(closeOf(e).ca || {}), tagline: 'Play the attack · Learn to stop it' };
  let r = lint(e); assert.equal(r.code, 0, r.out);
  const e2 = base(); closeOf(e2).ca = { ...(closeOf(e2).ca || {}), tagline: 'Play the attacker first, then learn to stop it' };
  r = lint(e2); assert.equal(r.code, 1); assert.match(r.out, /tagline line/);
});

test('M5: a narrator caption line over 28 characters is an error in a CA edit', () => {
  const mk = (cue) => { const e = base(); e.vo = [{ id: 'v1', start: 0.5, end: 3.5, ...cue }]; return e; };
  const long = 'Nobody checks the sender address twice';
  let r = lint(mk({ text: long })); assert.equal(r.code, 1, r.out); assert.match(r.out, /caption line 1 .* is 38 characters; the limit is 28/);
  r = lint(mk({ text: long, caption: 'Nobody checks the sender\naddress twice' })); assert.ok(!/the limit is 28/.test(r.out), r.out);
  r = lint(mk({ text: long, caption: 'Short line\nNobody checks the sender address' })); assert.match(r.out, /caption line 2/);
  r = lint(mk({ text: long, caption: false })); assert.ok(!/the limit is 28/.test(r.out), r.out);
});
test('M5 is for CA edits only', () => {
  const e = base(); delete e.theme; e.vo = [{ id: 'v1', start: 0.5, end: 3.5, text: 'Nobody checks the sender address twice' }];
  assert.ok(!/the limit is 28/.test(lint(e).out));
});

// M13 close card checks
const T13 = { slide_end: 0.4, shrink_end: 0.8, text: 0.8, url: 0.9, tag: 1.0 };
const close13 = (ca) => { const e = base(); const c = closeOf(e); c.duration = 6; c.ca = { ...(c.ca || {}), cta: 'Learn on Hacktivity.co.uk', alsoInside: ['Fake fire inspectors', 'Unlocked screens'], only: ['The only security awareness', 'training where you play', 'the attacker first.'], ...ca }; return e; };
test('M13: stages.split without ca.timing is an error; with timing it passes', () => {
  let r = lint(close13({ stages: { split: 4 } })); assert.equal(r.code, 1); assert.match(r.out, /split without ca\.timing/);
  r = lint(close13({ stages: { split: 4 }, timing: T13 })); assert.equal(r.code, 0, r.out);
});
test('M13: a split at or before the tag time is an error', () => {
  const r = lint(close13({ stages: { split: 0.9 }, timing: T13 })); assert.equal(r.code, 1); assert.match(r.out, /stage 1 never shows/);
});
test('M13: a visible caption over stage 1 with chips is an error; onCard hide, caption false, vo_caption false or no chips pass', () => {
  const mk = (ca, cue) => { const e = close13({ stages: { split: 4 }, timing: T13, ...ca }); const c = closeOf(e), i = e.shots.indexOf(c); const start = e.shots.slice(0, i).reduce((a, s) => a + (s.duration || 0), 0); e.vo = [{ id: 'v1', start: start + 1.5, end: start + 3.5, text: 'The only training', ...cue }]; return e; };
  const r = lint(mk({}, {})); assert.equal(r.code, 1, r.out); assert.match(r.out, /M13: use ca\.only and onCard "hide"/);
  for (const [ca, cue] of [[{}, { onCard: 'hide' }], [{}, { caption: false }], [{ vo_caption: false }, {}], [{ alsoInside: undefined }, {}]]) { const r2 = lint(mk(ca, cue)); assert.ok(!/covers them at 1:1/.test(r2.out), JSON.stringify([ca, cue]) + r2.out); }
});
