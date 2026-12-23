// The scenario countdown HUD must show over a person-chat or phone-chat (.minigame-container) and
// stay under the overlays that must be on top. The tutorial stays under chats. The stack is read from the CSS files.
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

// The base rule (a selector that starts a rule), not the phone exception below
const timer = z('hud.css', /(?:^|\})\s*#scenario-timer-display/);
const chat = z('minigames-framework.css', /\.minigame-container/);
const tutorial = z('tutorial.css', /\.tutorial-prompt-overlay/);
const tutorialPanel = z('tutorial.css', /\.tutorial-overlay/);
const menu = z('game-menu.css', /\.game-menu-overlay/);
const modal = z('modals.css', /\.modal-overlay/);
const confirm = z('notifications.css', /\.game-confirm-overlay/);
const ending = z('notifications.css', /\.game-confirm-overlay\.ending-check-overlay/);

// Stack pinned: tutorial < minigame (chat) < timer < pause menu, modals, confirm, ending check.
test('tutorial is below the chat container, so an open chat covers it', () => {
    assert.ok(tutorial < chat, `${tutorial} < ${chat}`);
    assert.ok(tutorialPanel < chat, `${tutorialPanel} < ${chat}`);
});
test('timer is above the chat container', () => assert.ok(timer > chat, `${timer} > ${chat}`));
test('timer is below the pause menu, modals, confirm dialogs and the ending check', () => {
    for (const [n, v] of Object.entries({ menu, modal, confirm, ending })) assert.ok(timer < v, `${n} ${v}`);
});

// Phones only (m02 pump confirm, shot 54): while a confirm (not a sign or note, not the ending check) is open, the
// clock is drawn above that confirm so the player can see it while deciding; still under the ending check.
test('phones: the timer rises over an open confirm, never over the ending check', () => {
    const lift = z('hud.css', /body:has\(\.game-confirm-overlay:not\(\.game-display-overlay\):not\(\.ending-check-overlay\)\) #scenario-timer-display/);
    assert.ok(lift > confirm && lift < ending, `${confirm} < ${lift} < ${ending}`);
    assert.match(css('hud.css'), /@media \(max-width: 899\.98px\), \(max-height: 500px\) \{\s*body:has\(\.game-confirm-overlay:not\(\.game-display-overlay\):not\(\.ending-check-overlay\)\) #scenario-timer-display/);
});
