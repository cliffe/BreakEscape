// Combat rework Step 0 (R1 m8): the real NPCCombat on the real Phaser 3.60 build (the version show.html.erb loads from
// the CDN) lands exactly once per swing, including when a punch replaces the swing's animation with the hit animation.
// The engine modules are served from disk to a blank page; Phaser comes from the CDN. Skipped when Playwright, its
// Chromium or the CDN is not available.
// Run with: bin/test-js test/js/npc-combat-phaser360.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, extname } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
let browser = null;
let why = null;
try {
  const { chromium } = await import(pathToFileURL(join(root, 'node_modules/playwright/index.mjs')));
  browser = await chromium.launch();
} catch (e) { why = `no browser: ${String(e.message).split('\n')[0]}`; }
const skip = why || false;

const PHASER = 'https://cdn.jsdelivr.net/npm/phaser@3.60.0/dist/phaser.min.js';
const HTML = `<!doctype html><html><body><script src="${PHASER}"></script></body></html>`;

async function openPage() {
  const page = await browser.newPage();
  await page.route('http://be.test/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/index.html') return route.fulfill({ contentType: 'text/html', body: HTML });
    const file = join(js, path.replace(/^\/js\//, ''));
    if (!path.startsWith('/js/') || !existsSync(file)) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ contentType: extname(file) === '.js' ? 'text/javascript' : 'text/plain', body: readFileSync(file) });
  });
  await page.goto('http://be.test/index.html');
  const loaded = await page.evaluate(() => typeof window.Phaser !== 'undefined' && window.Phaser.VERSION);
  return { page, version: loaded };
}

// Runs inside the page: a real Phaser game, one NPC sprite with real attack, hit and idle animations, the real NPCCombat
const driver = async () => {
  const { NPCCombat } = await import('http://be.test/js/systems/npc-combat.js');
  const dmg = [];
  const scene = await new Promise((resolve) => {
    const game = new Phaser.Game({ type: Phaser.CANVAS, width: 200, height: 200, parent: document.body,
      scene: { create() { resolve(this); } } });
    window.__game = game;
  });
  const cv = document.createElement('canvas'); cv.width = 80; cv.height = 16;
  const tex = scene.textures.addCanvas('sheet', cv);
  for (let i = 0; i < 5; i++) tex.add(`f${i}`, 0, i * 16, 0, 16, 16);
  const frames = (n) => Array.from({ length: n }, (_, i) => ({ key: 'sheet', frame: `f${i}` }));
  scene.anims.create({ key: 'npc-n-attack-down', frames: frames(5), frameRate: 10 }); // 500 ms
  scene.anims.create({ key: 'npc-n-hit-down', frames: frames(3), frameRate: 10 });
  scene.anims.create({ key: 'npc-n-idle-down', frames: frames(1), frameRate: 1 });
  const sprite = scene.add.sprite(100, 100, 'sheet', 'f0');
  sprite.npcId = 'n';
  window.player = { x: 110, y: 100, lastDirection: 'left' };
  window.playerHealth = { damage: (a) => dmg.push(a), isKO: () => false, getHP: () => 100, getMaxHP: () => 100 };
  window.playerCombat = {};
  window.npcHostileSystem = { getState: () => state, isNPCKO: () => false };
  window.npcBehaviorManager = { getBehavior: () => ({ direction: 'down', config: { hostile: {} } }) };
  window.npcManager = { getNPC: () => ({ displayName: 'N' }) };
  window.rooms = {};
  const state = { isHostile: true, isKO: false, attackRange: 40, attackCooldown: 0, attackDamage: 10 };
  const combat = new NPCCombat(scene);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const out = {};

  // 1. a swing left alone lands once
  combat.performAttack('n', sprite, state);
  await wait(500 + 700); // wind-up 500 ms, swing 500 ms
  out.alone = { dmg: dmg.length, counters: combat.outcomesFor('n') };

  // 2. a punch replaces the swing mid-animation: the swing is called off and the hit animation's end lands nothing
  dmg.length = 0; combat.resetOutcomes();
  combat.performAttack('n', sprite, state);
  await wait(500 + 150);                       // into the swing
  out.inSwing = combat.isInSwing('n');
  sprite.play('npc-n-hit-down');
  combat.cancelSwingOnHit('n');
  await wait(900);
  out.replaced = { dmg: dmg.length, counters: combat.outcomesFor('n'), record: combat.attackRecord('n') };

  // 3. a second swing after the replaced one lands exactly once (the old double hit)
  dmg.length = 0; combat.resetOutcomes();
  combat.performAttack('n', sprite, state);
  await wait(500 + 150);
  sprite.play('npc-n-hit-down');
  combat.cancelSwingOnHit('n');
  combat.npcAttacking.delete('n');
  combat.performAttack('n', sprite, state);
  await wait(500 + 900);
  out.second = { dmg: dmg.length, counters: combat.outcomesFor('n') };
  out.version = Phaser.VERSION;
  window.__game.destroy(true);
  return out;
};

test('real Phaser 3.60: one landing per swing, none for a swing a punch replaced', { skip }, async () => {
  const { page, version } = await openPage();
  try {
    if (process.env.PH_DEBUG) console.error("PHASER", version);
    if (!version) return; // the CDN was unreachable: nothing to prove here
    assert.match(version, /^3\.60/);
    page.on('pageerror', (e) => { throw e; });
    const out = await page.evaluate(`(${driver.toString()})()`);
    assert.equal(out.alone.dmg, 1);
    assert.equal(out.alone.counters.landed, 1);
    assert.equal(out.inSwing, true);
    assert.equal(out.replaced.dmg, 0, 'the swing a punch replaced never lands');
    assert.equal(out.replaced.counters.cancelledByHit, 1);
    assert.equal(out.replaced.counters.landed, 0);
    assert.equal(out.replaced.record, null);
    assert.equal(out.second.dmg, 1, 'the next swing lands once');
    assert.equal(out.second.counters.landed, 1);
    assert.equal(out.second.counters.cancelledByHit, 1);
  } finally { await page.close(); }
});

test.after(async () => { await browser?.close(); });
