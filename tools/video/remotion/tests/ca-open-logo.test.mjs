// ca_open logo card geometry (ca.logo): docs/video/scripts/ca_product_trailer_script.md, "Title card".
// Run: npm test (from tools/video/remotion; no render, no browser)
import test from 'node:test'; import assert from 'node:assert/strict';
import { logoCardLayout, LOGO_W_DEFAULT, LOGO_RATIO } from '../src/openLayout.js';

const cfg = { logo: 'brand/hacktivity-cyber-aware-logo-light-nav.svg' };
const L = (w, h, aspect, c = cfg) => logoCardLayout({ w, h, cfg: c, aspect });

test('defaults: logo 778 px at 1080, ratio 3.773', () => { assert.equal(LOGO_W_DEFAULT, 778); assert.equal(LOGO_RATIO, 3.773); });
test('16:9 (1920x1080): card 1114 x 270 at 403,405; logo 778 x 206 at 576,440', () => {
  const r = L(1920, 1080, '16:9');
  assert.deepEqual([r.u, r.cardW, r.cardH, r.cardX, r.cardY], [2, 1114, 270, 403, 405]);
  assert.deepEqual([r.logoW, r.logoH, r.logoLeft, r.logoTop], [778, 206, 576, 440]);
});
test('9:16 (1080x1920): card 929 x 270 at 76,825; logo left 144, top 860', () => {
  const r = L(1080, 1920, '9:16');
  assert.deepEqual([r.cardW, r.cardH, r.cardX, r.cardY], [929, 270, 76, 825]);
  assert.deepEqual([r.logoW, r.logoH, r.logoLeft, r.logoTop], [778, 206, 144, 860]);
});
test('1:1 (1080x1080): card 929 x 270 at 76,405; logo left 144, top 440', () => {
  const r = L(1080, 1080, '1:1');
  assert.deepEqual([r.cardW, r.cardH, r.cardX, r.cardY], [929, 270, 76, 405]);
  assert.deepEqual([r.logoW, r.logoH, r.logoLeft, r.logoTop], [778, 206, 144, 440]);
});
test('logo left sits on the 16 px grid in every aspect; logo_w scales with the frame and the card height follows it', () => {
  for (const [w, h, a] of [[1920, 1080, '16:9'], [1080, 1920, '9:16'], [1080, 1080, '1:1'], [1280, 720, '16:9']]) assert.equal(L(w, h, a).logoLeft % 16, 0, a);
  const small = L(960, 540, '16:9'); // half scale: u = 1, logo 389
  assert.equal(small.logoW, 389); assert.equal(small.cardH, 16 + small.logoH + 10 + 6);
  const wide = L(1920, 1080, '16:9', { ...cfg, logo_w: 540 }); // narrower logo, shorter card
  assert.equal(wide.logoW, 540); assert.equal(wide.logoH, Math.round(540 / 3.773)); assert.equal(wide.cardH, 32 + wide.logoH + 20 + 12);
});
test('card_w override per aspect is honoured', () => {
  const r = L(1920, 1080, '16:9', { ...cfg, layout: { '16:9': { card_w: 0.7 } } }); assert.equal(r.cardW, 1344);
});
