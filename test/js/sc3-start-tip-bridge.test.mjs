// SC3 favour pull (FP-P live run, seq 139): the phone chat keeps the whole HaX transcript, so the
// "Where do I start" bridge check must read only the tip just asked for, not the older tip from the
// first visit. Runs the committed bridge eval against a stub transcript shaped like the live one.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const OLD = 'The key to the parcel book is behind the IT cupboard door.';
const NEW = "The reception drawer's open now. That's where the parcel book is kept.";

function evalFor(bridge) {
  const lines = fs.readFileSync(new URL(`../../tools/playtest/showcase/bridge-${bridge}.jsonl`, import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const row = lines.find((r) => r.cmd === 'eval' && /Where do I start/.test(r.fn));
  assert.ok(row, 'tip eval present in ' + bridge);
  return row.fn;
}

async function run(fn, finalTip) {
  const transcript = `HaX\nWhere do I start?\nThe floor plan first.\n${OLD}\nTalk later.\nWhere do I start?\n${finalTip}\n1. Where do I start?\n2. Talk later.`;
  const S = {
    closeAny: async () => {}, call: async () => true, hub: async () => true, pick: async () => true,
    lines: () => [transcript],
  };
  globalThis.window = { __s: S, __lines: [] };
  return await eval(`(${fn})`)();
}

for (const b of ['sc3-favours-checked', 'sc3-favours-late']) {
  test(`${b}: tip check passes on the new tip even with the old tip in the history`, async () => {
    assert.equal(await run(evalFor(b), NEW), true);
  });
  test(`${b}: tip check still fails when the new tip is the old one`, async () => {
    assert.equal(await run(evalFor(b), OLD), false);
  });
}
