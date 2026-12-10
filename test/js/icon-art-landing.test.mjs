// Landing guard for the deduction icon art: every glyph PNG must be ICON_ART_PX (48) square (tools/check-icon-art.mjs).
// 52 of 56 icons are still 32 px until the 48 px art batch lands, so this only WARNS normally and FAILS with MERGE_BATCH=1
// (the BE0 train), which keeps the branch from landing without the art.
// Run with: node test/js/icon-art-landing.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

test('every deduction glyph PNG is ICON_ART_PX square (warns only, unless MERGE_BATCH=1)', () => {
    const r = spawnSync(process.execPath, [join(root, 'tools/check-icon-art.mjs')], { encoding: 'utf8' });
    if (r.status === 0) return;
    const msg = `the 48 px icon art batch is not in:\n${r.stderr}`;
    if (process.env.MERGE_BATCH === '1') assert.fail(msg);
    console.warn(`WARNING (fails with MERGE_BATCH=1): ${msg.split('\n').slice(0, 3).join('\n')}`);
});
