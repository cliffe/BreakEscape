// The scenario countdown HUD must show over a person-chat or phone-chat (.minigame-container) and
// stay under the overlays that must be on top. The stack is read from the CSS files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const css = f => readFileSync(join(root, 'public/break_escape/css', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const z = (file, selectorRe) => {
    const m = css(file).match(new RegExp(selectorRe.source + '\\s*\\{[^}]*?z-index:\\s*(\\d+)'));
    assert.ok(m, `${file}: z-index for ${selectorRe} not found`);
    return Number(m[1]);
};

const timer = z('hud.css', /#scenario-timer-display/);
const chat = z('minigames-framework.css', /\.minigame-container/);
const tutorial = z('tutorial.css', /\.tutorial-prompt-overlay/);
const tutorialPanel = z('tutorial.css', /\.tutorial-overlay/);
const menu = z('game-menu.css', /\.game-menu-overlay/);
const modal = z('modals.css', /\.modal-overlay/);
const confirm = z('notifications.css', /\.game-confirm-overlay/);
const ending = z('notifications.css', /\.game-confirm-overlay\.ending-check-overlay/);

test('timer is above the chat container', () => assert.ok(timer > chat, `${timer} > ${chat}`));
test('timer is below the tutorial', () => {
    assert.ok(timer < tutorial);
    assert.ok(timer < tutorialPanel);
});
test('timer is below the pause menu, modals, confirm dialogs and the ending check', () => {
    for (const [n, v] of Object.entries({ menu, modal, confirm, ending })) assert.ok(timer < v, `${n} ${v}`);
});
