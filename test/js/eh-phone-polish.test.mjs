// Eldritch Hacker phone-size polish. (1) The time under a phone message reaches 4.5:1 on both bubbles in the eldritch
// theme. (2) On a narrow screen, phone texts and speech lines go behind the rite screen instead of covering it.
// Reads the CSS text. Run with: node test/js/eh-phone-polish.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const css = (f) => readFileSync(join(root, 'public/break_escape/css', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const THEMES = css('ui-themes.css');
const PHONE = css('phone-chat-minigame.css');
const HUD = css('hud.css');
const BARKS = css('npc-barks.css');

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (c) => { const [r, g, b] = c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const over = ([r, g, b, a], bg) => [r, g, b].map((v, i) => Math.round(v * a + bg[i] * (1 - a)));

// Declarations of the first rule whose selector list holds exactly `sel`, or null
function rule(text, sel) {
    const re = /([^{}]+)\{([^{}]*)\}/g;
    let m;
    while ((m = re.exec(text))) if (m[1].split(',').map((s) => s.trim()).includes(sel)) return m[2];
    return null;
}
const decl = (body, prop) => (body.match(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`)) || [])[1]?.trim();
const rgba = (v) => v.match(/rgba\(([^)]+)\)/)[1].split(',').map(Number);

const screen = rgb(decl(rule(PHONE, '.phone-screen'), 'background'));
const BUBBLES = ['.message-bubble.npc', '.message-bubble.npc.other-speaker', '.message-bubble.player']
    .map((sel) => [sel, over(rgba(decl(rule(PHONE, sel), 'background')), screen)]);

test('the old time colour was under 4.5:1 on the bubbles', () => {
    for (const [sel, bg] of BUBBLES) {
        const r = ratio(over(rgba(decl(rule(PHONE, '.message-time'), 'color')), bg), bg);
        assert.ok(r < 4.5, `${sel}: ${r.toFixed(2)}`);
    }
});

test('eldritch: the time token is at least 4.5:1 on every bubble and the bare screen', () => {
    const time = rgb(decl(rule(THEMES, '[data-ui-theme="eldritch"]'), '--ui-phone-time'));
    const body = rule(THEMES, '[data-ui-theme="eldritch"] .phone-messages-container:not(.phone-social-theme) .message-time');
    assert.equal(decl(body, 'color'), 'var(--ui-phone-time)');
    for (const [sel, bg] of [...BUBBLES, ['screen', screen]]) {
        const r = ratio(time, bg);
        console.log(`  ${sel}: ${r.toFixed(2)}:1`);
        assert.ok(r >= 4.5, `${sel}: ${r.toFixed(2)}`);
    }
});

test('no other theme defines or uses the token', () => {
    assert.equal(THEMES.match(/--ui-phone-time\s*:/g).length, 1);
    assert.equal(THEMES.match(/var\(--ui-phone-time\)/g).length, 1);
});

test('every size: texts, speech lines and system toasts sit below the rite screen', () => {
    const rite = Number(decl(rule(HUD, '.rite-overlay'), 'z-index'));
    const at = HUD.indexOf('html body:has(> .rite-overlay) #npc-bark-container[id]');
    assert.ok(at > 0);
    // Not only narrow screens: at 1280x720 a member's line covered GO BELOW (rite-holds-barks.test.mjs)
    const before = HUD.slice(0, at).replace(/\/\*[\s\S]*?\*\//g, '');
    assert.equal((before.match(/\{/g) || []).length - (before.match(/\}/g) || []).length, 0, 'top level, in no @media');
    for (const id of ['#npc-bark-container', '#npc-speech-container']) {
        const body = rule(HUD, `html body:has(> .rite-overlay) ${id}[id]`);
        const z = decl(body, 'z-index');
        assert.match(z, /!important$/, 'beats the !important z-index in npc-barks.css');
        assert.ok(parseInt(z, 10) < rite);
        assert.match(decl(rule(BARKS, id), 'z-index'), /!important$/);
    }
    assert.ok(Number(decl(rule(css('notifications.css'), '#notification-container'), 'z-index')) < rite);
});
