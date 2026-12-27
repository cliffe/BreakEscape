/**
 * Every need the lodge's people have gets a picture over their head: none falls
 * to the engine's "•" fallback.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { pickIconEntry } from '../../public/break_escape/js/systems/npc-action-icons.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), env: plainRubyEnv(), encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
const sc = JSON.parse(r.stdout);

test('no need in the lodge shows the fallback dot, at any object that meets it', () => {
    const rooms = Object.values(sc.rooms);
    const needs = new Set(rooms.flatMap((r) => r.npcs || []).flatMap((n) => Object.keys(n.needs || {})));
    const objects = rooms.flatMap((r) => r.objects || []).filter((o) => o.affordance);
    assert.ok(needs.has('fresh_air') && needs.has('tea'));
    for (const need of needs) {
        const targets = objects.filter((o) => [].concat(o.affordance.satisfies).includes(need));
        for (const o of [null, ...targets]) {
            const target = o && { id: o.id, type: o.type, satisfies: [].concat(o.affordance.satisfies)[0] };
            const icon = pickIconEntry({ kind: 'use', need }, sc.actionIcons, target);
            assert.notEqual(icon.key, 'fallback', `${need} at ${o?.id}`);
        }
    }
});
