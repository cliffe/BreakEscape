// CA close card layout C (ca.only_pos "top"): geometry, lint and the ca.vo_caption opt-out. No render, no browser, no fonts.
// `est` stands in for the fonts: VT323 0.40 em, GNF 0.50 em, Press Start 2P 1.0 em per character (measured with PIL on public/fonts).
import test from 'node:test'; import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { closeLayoutC, closeMark, layoutC, minClearance, scaleGap, captionLinesAt, captionLinesDuring, LAYOUT_C } from '../src/closeLayout.js';
const here = path.dirname(fileURLToPath(import.meta.url)); const root = path.resolve(here, '..');
const est = (t, font, sz) => [...String(t)].length * sz * (font === 'gnf' ? 0.5 : font === 'pixel' ? 1 : 0.4);
const ASPECTS = { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080] };
// the ca20 close settings (docs/video/scripts/ca20_trailer_script_r7.md, "Close card")
const ca20 = () => ({
  name: 'Working away from the office', cta: 'Learn on Hacktivity.co.uk', wordmark: ['HACKTIVITY', 'CYBER AWARE'], layout: { '1:1': { mark_y: 0.14 } },
  only: ['The only security awareness', 'training where you play', 'the attacker first.'], only_pos: 'top',
  alsoInside: ['Screens read on trains', 'Calls overheard in queues', 'Lost work devices'],
  timing: { slide_end: 0.4, shrink_end: 0.8, text: 0.8, url: 0.9, tag: 1.0 }, stages: { split: 7.859 },
});
const fit = (a, cfg = ca20(), capLines = 0) => closeLayoutC({ w: ASPECTS[a][0], h: ASPECTS[a][1], cfg, measure: est, capLines });

test('gaps: mark to only 24, only to name at least 48, name to next 32 at 1080 high, scaled by height', () => {
  for (const a of Object.keys(ASPECTS)) {
    const h = ASPECTS[a][1], r = fit(a); assert.ok(r.ok, `${a}: ${r.reason}`);
    assert.equal(r.onlyTop - r.mark.markBottom, scaleGap(24, h), `${a} mark to only`);
    assert.ok(r.nameTop - (r.onlyTop + r.onlyH) >= scaleGap(48, h), `${a} only to name`);
    assert.equal(r.labelTop - r.nameBottom, scaleGap(32, h), `${a} name to Also inside`);
    assert.ok(r.g1 < r.g2, `${a}: the mark's gap is smaller than the name's, so the line reads as the mark's`);
  }
  assert.deepEqual([24, 48, 32].map((g) => scaleGap(g, 1920)), [43, 85, 57]); // the script's 9:16 numbers
  assert.deepEqual([24, 48, 32].map((g) => scaleGap(g, 1080)), [24, 48, 32]);
});
test('the name is at least 1.25 times the only lines', () => {
  for (const a of Object.keys(ASPECTS)) { const r = fit(a); assert.ok(r.sizes.nameFit >= 1.25 * r.sz - 1e-9, `${a}: name ${r.sizes.nameFit} vs only ${r.sz}`); }
  const r = fit('9:16'); assert.equal(r.sizes.nameFit, 56); assert.ok(r.sz <= 44); // 56 / 1.25 = 44.8: 40 is the biggest size that keeps the ratio
});
test('16 px clearance between every pair of elements at 16:9, 9:16 and 1:1, and the 1:1 text stays at 32 px', () => {
  for (const a of Object.keys(ASPECTS)) {
    const r = fit(a); assert.ok(minClearance(r.elements) >= LAYOUT_C.minClear, `${a}: ${minClearance(r.elements)}`);
    assert.ok(r.bottom <= r.blockBottom, `${a}: ends ${r.bottom}, limit ${r.blockBottom}`);
    assert.ok(r.cGap >= 16, `${a}: chip gap ${r.cGap}`);
  }
  assert.equal(fit('1:1').sz, 32); assert.deepEqual(fit('1:1').warnings, []);
  assert.equal(fit('16:9').sz, 56); assert.equal(fit('9:16').sz, 40);
});
test('elements run mark, only, name, label, chips in that order, nothing overlapping', () => {
  const r = fit('1:1'), ids = r.elements.map((e) => e.id);
  assert.deepEqual(ids, ['mark', 'only', 'name', 'label', 'chip1', 'chip2', 'chip3']);
  for (let i = 1; i < r.elements.length; i++) assert.ok(r.elements[i].top >= r.elements[i - 1].bottom + 16);
});
test('the name y is the same before and after the split (the layout never reads the stage)', () => {
  for (const a of Object.keys(ASPECTS)) {
    const base = fit(a), early = fit(a, { ...ca20(), stages: { split: 3 } }), late = fit(a, { ...ca20(), stages: { split_frames: 9999 } });
    assert.equal(early.nameTop, base.nameTop); assert.equal(late.nameTop, base.nameTop); assert.equal(early.nameBottom, base.nameBottom);
  }
  // CaClose positions the name from LC.nameTop only, not from the frame or stage
  const src = fs.readFileSync(path.join(root, 'src/components/CaClose.tsx'), 'utf8');
  assert.match(src, /top: LC \? LC\.nameTop : belowY/); const nameLine = src.split('\n').find((l) => l.includes('LC.nameTop')); assert.doesNotMatch(nameLine, /stage1|hackIn|stage|\bf\b/);
});
test('layout C never falls back to option A: an impossible block is ok:false with a reason, and only_pos absent is not layout C', () => {
  const tight = { ...ca20(), layout: { '1:1': { mark_y: 0.6 } } };
  const r = fit('1:1', tight); assert.equal(r.ok, false); assert.match(r.reason, /does not fit 1080x1080/);
  assert.equal(fit('16:9', { ...ca20(), only_pos: undefined }).ok, false);
  assert.equal(fit('16:9', { ...ca20(), only: undefined }).ok, false);
  assert.equal(fit('16:9', { ...ca20(), name: undefined }).ok, false);
  assert.match(fs.readFileSync(path.join(root, 'src/components/CaClose.tsx'), 'utf8'), /throw new Error\(`\[CaClose\] \$\{r\.reason\}/);
});
test('a 3-line caption over the close at 1:1 does not fit: it fails loudly instead of overlapping (M13: hide the cue)', () => {
  const r = fit('1:1', ca20(), 3); assert.equal(r.ok, false); assert.match(r.reason, /limit 779/);
  assert.ok(fit('1:1', ca20(), 0).ok);
});
test('shrinks below 32 with a loud warning rather than overlapping', () => {
  const r = fit('1:1', { ...ca20(), layout: { '1:1': { mark_y: 0.16 } } });
  assert.ok(r.ok); assert.ok(r.sz < 32); assert.match(r.warnings[0], /under 32 px/); assert.ok(minClearance(r.elements) >= 16);
});
test('closeMark keeps the old inline numbers (option A edits render unchanged)', () => {
  const m = closeMark({ w: 1080, h: 1080, cfg: ca20(), measure: est });
  assert.deepEqual([m.mS, m.off, m.gw, m.gy, m.logoH, m.ty, m.markBottom], [118, 65, 183, 151, 165, 393, 558]);
  const d = closeMark({ w: 1920, h: 1080, cfg: { name: 'x' }, measure: est }); // default wordmark, no logo: text beside the squares
  assert.equal(d.logo, null); assert.equal(d.gy, Math.round(1080 * 0.27)); assert.equal(d.wmH, d.textFont);
});
test('wide only lines re-wrap before shrinking', () => {
  const r = layoutC({ w: 400, h: 1080, markBottom: 100, onlyLines: ['The only security awareness', 'training'], nameFit: 80, chipTexts: [], blockBottom: 1000, measure: est });
  assert.ok(r.ok); assert.ok(r.lines.length > 2); assert.ok(r.lines.every((l) => est(l, 'vt', r.sz) <= 400 * 0.9));
});

test('ca.vo_caption false reserves no caption room; cues with onCard hide never do', () => {
  const vo = [{ start: 61.45, end: 66, text: 'The only security awareness training', caption: 'a\nb\nc' }, { start: 70, end: 71, text: 'hidden', onCard: 'hide' }];
  assert.equal(captionLinesAt({ vo_caption: false }, vo, 62), 0);
  assert.equal(captionLinesAt({}, vo, 62), 3); assert.equal(captionLinesAt({}, vo, 70.5), 0); assert.equal(captionLinesAt({}, vo, 80), 0);
  assert.equal(captionLinesDuring({ vo_caption: false }, vo, 60, 80), 0); assert.equal(captionLinesDuring({}, vo, 60, 80), 3);
  const withCap = fit('1:1', { ...ca20(), vo_caption: false }, captionLinesDuring({ vo_caption: false }, vo, 60, 80));
  assert.deepEqual([withCap.sz, withCap.blockBottom], [fit('1:1').sz, fit('1:1').blockBottom]); // identical to a close with no caption
  const src = fs.readFileSync(path.join(root, 'src/components/CaClose.tsx'), 'utf8');
  assert.match(src, /captionLinesAt\(cfg, vo,/); assert.match(src, /captionLinesDuring\(cfg, vo,/);
});

// lint
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ca-close-c-')); let n = 0;
const base = () => JSON.parse(fs.readFileSync(path.join(here, 'fixtures/ca_theme_demo.json'), 'utf8'));
const lint = (edit) => { const f = path.join(tmp, `e${n++}.json`); fs.writeFileSync(f, JSON.stringify(edit)); const r = spawnSync('node', [path.join(root, 'scripts/lint-edit.mjs'), f, '--takes-dir', path.join(tmp, 'none')], { encoding: 'utf8' }); return { code: r.status, out: r.stdout + r.stderr }; };
const withClose = (ca) => { const e = base(); const c = e.shots.find((s) => s.type === 'ca_close' || s.preset === 'ca-close'); c.duration = 9.5; c.ca = ca; return e; };
test('lint accepts ca.only_pos "top" with the ca20 close', () => { const r = lint(withClose(ca20())); assert.equal(r.code, 0, r.out); });
test('lint rejects other only_pos values, and "top" without only lines or a name', () => {
  assert.match(lint(withClose({ ...ca20(), only_pos: 'bottom' })).out, /only_pos must be "top"/);
  assert.match(lint(withClose({ ...ca20(), only: undefined })).out, /needs ca\.only lines/);
  assert.match(lint(withClose({ ...ca20(), name: undefined })).out, /needs ca\.name/);
});
test('lint fails loudly when layout C cannot fit (no fall back to option A)', () => {
  const r = lint(withClose({ ...ca20(), layout: { '1:1': { mark_y: 0.6 } } })); assert.equal(r.code, 1); assert.match(r.out, /does not fit at 1:1/); assert.match(r.out, /does not fall back to option A/);
});
test('lint warns when layout C shrinks the 1:1 text under 32 px', () => { const r = lint(withClose({ ...ca20(), layout: { '1:1': { mark_y: 0.16 } } })); assert.equal(r.code, 0, r.out); assert.match(r.out, /under 32 px/); });
test('lint: option A (no only_pos) is unchanged and still accepted', () => { const c = ca20(); delete c.only_pos; assert.equal(lint(withClose(c)).code, 0); });
test('only_pos is for ca_close only', () => { const e = base(); const o = e.shots.find((s) => s.type === 'ca_open' || s.preset === 'ca-open'); o.ca = { ...(o.ca || {}), only_pos: 'top' }; const r = lint(e); assert.equal(r.code, 1); assert.match(r.out, /only_pos is for ca_close only/); });
