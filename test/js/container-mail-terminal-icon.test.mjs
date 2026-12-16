// A mail_terminal item on a PC desktop must be an interactive icon (S8 playtest G1: the icon drew but a click did nothing).
// Run with: bin/test-js test/js/container-mail-terminal-icon.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../../public/break_escape/js/minigames/container/container-minigame.js'), 'utf8');
const body = src.slice(src.indexOf('isInteractiveItem(item) {'));
const end = body.indexOf('\n    }\n');

test('isInteractiveItem lists mail_terminal beside the other terminal types', () => {
    assert.ok(body.slice(0, end).includes("item.type === 'mail_terminal'"));
});

test('the lodge front-desk PC declares a mail_terminal on its desktop', () => {
    const erb = readFileSync(join(here, '../../scenarios/eh_lodge/scenario.json.erb'), 'utf8');
    assert.ok(erb.includes('"id": "lodge_front_desk_mail"'));
});
