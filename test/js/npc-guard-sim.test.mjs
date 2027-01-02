// NPC blocking on Normal, measured by the fight simulation (helpers/npc-guard-sim.mjs, real engine). The bounds are
// loose, so small tuning passes; they fail when guarding stops mattering or a guarding fighter becomes too hard.
// Run with: node test/js/npc-guard-sim.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fight, cell } from './helpers/npc-guard-sim.mjs';

const RUNS = 24;
const PLAYER_HP = 100;
const fights = (policy, style) => Array.from({ length: RUNS }, (_, i) => fight({ policy, style, seed: i + 1 }));

test('against a brawler a masher is at least 40% slower than a good player and loses at least 25 health more', () => {
  const mash = cell({ policy: 'mash', style: 'brawler' }, RUNS);
  const good = cell({ policy: 'good', style: 'brawler' }, RUNS);
  assert.ok(mash.allKO && good.allKO);
  assert.ok(mash.timeS >= good.timeS * 1.4, `time: masher ${mash.timeS} s, good ${good.timeS} s`);
  assert.ok(mash.lost >= good.lost + 25, `health lost: masher ${mash.lost}, good ${good.lost}`);
});

test('the average player always beats the brawler and the guarded fighter', () => {
  for (const style of ['brawler', 'guarded']) {
    fights('average', style).forEach((r, i) => {
      assert.ok(r.ko, `${style} seed ${i + 1}: knocked out`);
      assert.ok(r.lost < PLAYER_HP, `${style} seed ${i + 1}: player lost ${r.lost}`);
    });
  }
});

test('a masher sees at least one cover-up in every fight with a brawler', () => {
  fights('mash', 'brawler').forEach((r, i) => assert.ok(r.guardsRaised >= 1, `seed ${i + 1}: ${r.guardsRaised}`));
});
