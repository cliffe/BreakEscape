// torch_anchors.json (tools/torch_anchors.py) against the starter looks: every look, direction, walk and idle
// frame has a point inside the 80 x 80 frame, and the walk light is steady (owner rule: facing south or north at
// most 1 px between frames and 2 px over the cycle; other facings 1 px and 3 px).
// Run with: node test/js/torch-anchors-contract.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const chars = join(root, 'public/break_escape/assets/characters');
const anchors = JSON.parse(readFileSync(join(chars, 'torch_anchors.json'), 'utf8'));
const pref = readFileSync(join(root, 'app/models/break_escape/player_preference.rb'), 'utf8');
const starters = /AVAILABLE_SPRITES = %w\[([^\]]+)\]/.exec(pref)[1].trim().split(/\s+/);
const DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

test('every starter look has anchors', () => {
    assert.ok(starters.length >= 14, `starters found: ${starters.length}`);
    for (const look of starters) assert.ok(anchors[look], look);
});

test('every walk and idle frame of every direction has a point inside the frame', () => {
    for (const look of starters) {
        const frames = Object.keys(JSON.parse(readFileSync(join(chars, `${look}.json`), 'utf8')).frames);
        for (const d of DIRS) {
            const names = frames.filter(n => n.startsWith(`walk_${d}_frame_`) || n.startsWith(`breathing-idle_${d}_frame_`));
            assert.ok(names.length >= 6, `${look} ${d}`);
            for (const n of names) {
                const p = anchors[look][n];
                assert.ok(p === 'hidden' || (Array.isArray(p) && p.length === 2 && p.every(v => Number.isInteger(v) && v >= 0 && v < 80)), `${look} ${n}: ${JSON.stringify(p)}`);
            }
        }
    }
});

test('the walk light is steady: 1 px a step, spread 2 px (S, N) or 3 px (others)', () => {
    for (const look of starters) {
        for (const d of DIRS) {
            const ys = [0, 1, 2, 3, 4, 5].map(i => anchors[look][`walk_${d}_frame_00${i}`]).filter(Array.isArray).map(p => p[1]);
            if (ys.length < 2) continue;
            for (let i = 0; i < ys.length; i++) {
                assert.ok(Math.abs(ys[i] - ys[(i + ys.length - 1) % ys.length]) <= 1, `${look} ${d} step at ${i}: ${ys}`);
            }
            const spread = Math.max(...ys) - Math.min(...ys);
            assert.ok(spread <= (d === 'south' || d === 'north' ? 2 : 3), `${look} ${d} spread ${spread}: ${ys}`);
        }
    }
});
