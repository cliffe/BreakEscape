// The playtest session's difficulty and role pages
// (.claude/skills/playtest-scenario/scripts/start-pages.js), with a stub page: no browser.
// Run with: bin/test-js test/js/playtest-start-pages.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(import.meta.url);
const scripts = join(root, '.claude/skills/playtest-scenario/scripts');
const { startPageKind, parseStartOptions, passStartPages } = require(join(scripts, 'start-pages.js'));

const BASE = 'http://127.0.0.1:3000/break_escape';
const PLAY = `${BASE}/games/7?skip_resume=1`;

const radio = (value, label, checked = false) => ({
    value, checked, disabled: false, dispatchEvent() {},
    closest: () => ({ querySelector: () => ({ textContent: ` ${label} ` }) }),
});
const difficulty = () => ({ url: `${BASE}/games/7/difficulty`, input: 'difficulty', submit: '#difficulty-next',
    radios: [radio('easy', 'Easy'), radio('normal', 'Normal', true), radio('tough', 'Tough')] });
const role = () => ({ url: `${BASE}/games/7/role`, input: 'roleId', submit: '#role-pick-confirm',
    radios: [radio('lock_smith', 'Locksmith', true), radio('talker', 'Smooth Talker')] });

// A Playwright page over a queue of start pages: submitting moves to the next, then to the game.
function stubPage(screens) {
    const calls = { click: [], goto: [], sent: [] };
    let url = screens[0]?.url ?? PLAY;
    const page = {
        url: () => url,
        evaluate: async (fn, arg) => {
            const screen = screens[0];
            globalThis.document = { querySelectorAll: sel => (sel === `input[name="${screen.input}"]` ? screen.radios : []) };
            try { return fn(arg); } finally { delete globalThis.document; }
        },
        waitForURL: async () => {},
        click: async sel => {
            const screen = screens.shift();
            assert.equal(sel, screen.submit);
            calls.click.push(sel);
            calls.sent.push(screen.radios.filter(r => r.checked).at(-1).value);
            url = screens[0]?.url ?? `${BASE}/games/7`;
        },
        goto: async u => { calls.goto.push(u); url = u; },
    };
    // a real radio group unchecks the others
    for (const s of screens) {
        for (const r of s.radios) {
            r.dispatchEvent = () => s.radios.forEach(o => { if (o !== r) o.checked = false; });
        }
    }
    return { page, calls };
}

const run = async (screens, options) => {
    const { page, calls } = stubPage(screens);
    const lines = [];
    const passed = await passStartPages({ page, gotoUrl: PLAY, options, emit: l => lines.push(l) });
    return { passed, calls, lines };
};

test('option parsing', () => {
    assert.deepEqual(parseStartOptions({}), {});
    assert.deepEqual(parseStartOptions({ difficulty: 'Tough', role: 'Smooth Talker' }), { difficulty: 'Tough', role: 'Smooth Talker' });
    assert.throws(() => parseStartOptions({ role: true }), /--role needs a name/);
    assert.throws(() => parseStartOptions({ difficulty: ' ' }), /--difficulty needs a name/);
});

test('only the difficulty and role pages are start pages', () => {
    assert.equal(startPageKind(`${BASE}/games/7/difficulty`), 'difficulty');
    assert.equal(startPageKind(`${BASE}/games/7/role?x=1`), 'role');
    assert.equal(startPageKind(PLAY), null);
    assert.equal(startPageKind(`${BASE}/configuration?game_id=7`), null);
    assert.equal(startPageKind('https://host/hacktivities/1/play/mission/7'), null);
});

test('no options: both pages take their default, one line each, then back to the play URL', async () => {
    const { passed, calls, lines } = await run([difficulty(), role()], {});
    assert.deepEqual(passed, ['difficulty', 'role']);
    assert.deepEqual(calls.sent, ['normal', 'lock_smith']);
    assert.deepEqual(calls.goto, [PLAY]);
    assert.deepEqual(lines.map(l => [l.page, l.chosen, l.by]), [['difficulty', 'Normal', 'page default'], ['role', 'Locksmith', 'page default']]);
});

test('named by id or shown name, any case', async () => {
    assert.deepEqual((await run([difficulty(), role()], { difficulty: 'TOUGH', role: 'smooth talker' })).calls.sent, ['tough', 'talker']);
    assert.deepEqual((await run([role()], { role: 'talker' })).calls.sent, ['talker']);
});

test('an unknown name is an error listing those offered, and nothing is submitted', async () => {
    const { page, calls } = stubPage([role()]);
    await assert.rejects(passStartPages({ page, gotoUrl: PLAY, options: { role: 'hacker' } }),
        /--role "hacker" is not on the role page; offered: Locksmith \(lock_smith\), Smooth Talker \(talker\)/);
    assert.deepEqual(calls.click, []);
});

test('a mission without these pages is untouched', async () => {
    const { passed, calls, lines } = await run([], {});
    assert.deepEqual([passed, calls.click, calls.goto, lines], [[], [], [], []]);
    const named = await run([], { role: 'talker' });
    assert.equal(named.lines[0].event, 'start-page-option-unused');
});

test('a page with no choice (not the player) says so', async () => {
    const { page } = stubPage([{ ...role(), radios: [] }]);
    await assert.rejects(passStartPages({ page, gotoUrl: PLAY }), /role page has no choice/);
});

test('a difficulty prefilled from an earlier game is said on its one line', async () => {
    const screen = difficulty();
    screen.radios.forEach(r => { r.checked = r.value === 'tough'; });
    const { lines } = await run([screen], {});
    assert.equal(lines.length, 1);
    assert.match(lines[0].by, /prefilled from an earlier game/);
    assert.equal((await run([difficulty()], {})).lines[0].by, 'page default');
});

test('a role preselected below the first card is said to be from an earlier game', async () => {
    const screen = role();
    screen.radios.forEach(r => { r.checked = r.value === 'talker'; });
    assert.match((await run([screen], {})).lines[0].by, /prefilled from an earlier game/);
    assert.equal((await run([role()], {})).lines[0].by, 'page default');
});
