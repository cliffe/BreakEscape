// Honest labels and a stated cause (KO and restart clarity).
//  - The KO screen's button is "Respawn" with a line saying progress is kept.
//  - PLAYER_KO carries the cause (attacker name) and the screen says "Knocked out by <name>.",
//    falling back to "You have been defeated". Set with textContent.
//  - The Resume overlay's "Start over" opens a confirm step; only its Start over POSTs /reset,
//    and X, Enter or Escape close it without a POST; there is no Keep button. The confirm
//    button is danger-styled under every theme (ui-themes.css rule test).
// Real sources against jsdom. Run with: bin/test-js test/js/ko-restart-clarity.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ko-restart-clarity-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const copy = (rel) => {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
};
['ui/game-over-screen.js', 'ui/session-restart-confirm.js', 'systems/player-health.js',
 'systems/player-damage-interrupt.js', 'events/combat-events.js', 'config/combat-config.js',
 'utils/desktop-app.js', 'core/respawn-checkpoint.js', 'core/resume-spawn.js'].forEach(copy);

const dom = new JSDOM('<!doctype html><body></body>');
const emitted = [];
const handlers = {};
globalThis.document = dom.window.document;
globalThis.window = {
    location: { href: 'http://localhost/games/1' },
    eventDispatcher: {
        emit: (name, data) => { emitted.push({ name, data }); (handlers[name] || []).forEach(f => f(data)); },
        on: (name, f) => { (handlers[name] = handlers[name] || []).push(f); }
    },
    addEventListener() {}
};
const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const { GameOverScreen, knockoutMessage, RESPAWN_LABEL, RESPAWN_NOTE, DEFEATED_TEXT, RESPAWN_NOTE_CHECKPOINT, respawnNote } = await imp('ui/game-over-screen.js');
const { initPlayerHealth, normaliseDamageSource } = await imp('systems/player-health.js');
const { installRestartConfirm } = await imp('ui/session-restart-confirm.js');
const { CombatEvents } = await imp('events/combat-events.js');
const log = console.log; console.log = () => {};

test('KO screen: Respawn button and a line that progress is kept', () => {
    const screen = new GameOverScreen();
    const btn = document.getElementById('game-over-respawn-btn');
    assert.equal(btn.textContent, 'Respawn');
    assert.equal(RESPAWN_LABEL, 'Respawn');
    assert.match(document.getElementById('game-over-respawn-note').textContent, /progress is kept/i);
    assert.match(RESPAWN_NOTE, /start/i);
    const labels = [...document.querySelectorAll('#game-over-screen button')].map(b => b.textContent);
    // the third button is the Story mode link (combat rework slice 1)
    assert.deepEqual(labels, ['Respawn', 'Main Menu', 'Fights too hard? Turn on Story mode (lighter enemy damage).']);
    assert.ok(!labels.includes('Restart'));
    assert.ok(screen.message);
});

test('the Story link is shown only where it can change something (R1 m6)', () => {
    const screen = new GameOverScreen();
    const shown = () => screen.storyLink.style.display !== 'none';
    const visit = (setup) => { screen.hide(); window.beStoryMode = false; window.npcHostileSystem = undefined; screen.lastCause = null; setup(); screen.show(); return shown(); };
    assert.equal(visit(() => { window.npcHostileSystem = { fightDifficulty: () => 'standard', getState: () => ({ bystander: false }) }; screen.lastCause = { npcId: 'guard' }; }), true, 'an authored fight at standard');
    assert.equal(visit(() => { window.npcHostileSystem = { fightDifficulty: () => 'hard', getState: () => ({ bystander: false }) }; }), true, 'hard');
    assert.equal(visit(() => { window.npcHostileSystem = { fightDifficulty: () => 'story' }; }), false, 'already story (m01, m02, labs)');
    assert.equal(visit(() => { window.beStoryMode = true; }), false, 'the toggle is on');
    assert.equal(visit(() => { window.npcHostileSystem = { fightDifficulty: () => 'standard', getState: () => ({ bystander: true }) }; screen.lastCause = { npcId: 'clerk' }; }), false, 'a bystander landed it');
    window.npcHostileSystem = undefined; window.beStoryMode = false;
    screen.hide();
});

test('KO note says "nearby" when a respawnCheckpoint applies, "at the start" otherwise', () => {
    const rooms = { start: {}, undercroft: {} };
    const cp = { room: 'undercroft', x: 5, y: 6 };
    assert.equal(respawnNote({ rooms }, {}), RESPAWN_NOTE);
    assert.equal(respawnNote({ rooms, combat: { respawnCheckpoint: cp } }, {}), RESPAWN_NOTE_CHECKPOINT);
    assert.match(RESPAWN_NOTE_CHECKPOINT, /nearby/);
    const gated = { rooms, combat: { respawnCheckpoint: { ...cp, whenGlobal: 'finale_started' } } };
    assert.equal(respawnNote(gated, {}), RESPAWN_NOTE);
    assert.equal(respawnNote(gated, { finale_started: true }), RESPAWN_NOTE_CHECKPOINT);
    // show() writes it
    window.gameScenario = { rooms, combat: { respawnCheckpoint: cp } };
    const screen = new GameOverScreen();
    screen.show();
    assert.match(screen.overlay.querySelector('#game-over-respawn-note').textContent, /nearby/);
    window.gameScenario = undefined;
});

test('KO note: the nearby argument (the KO wake) gives "nearby" with no checkpoint; show() asks window.koRespawn.preview()', () => {
    const rooms = { start: {}, hall: {} };
    assert.equal(respawnNote({ rooms }, {}, false), RESPAWN_NOTE);
    assert.equal(respawnNote({ rooms }, {}, true), RESPAWN_NOTE_CHECKPOINT);
    assert.equal(respawnNote({ rooms }, {}), RESPAWN_NOTE, 'the default keeps the old meaning');
    window.gameScenario = { rooms };
    window.koRespawn = { preview: () => true };
    const screen = new GameOverScreen();
    screen.show();
    assert.match(screen.overlay.querySelector('#game-over-respawn-note').textContent, /nearby/);
    screen.hide();
    window.koRespawn = { preview: () => false };
    screen.show();
    assert.match(screen.overlay.querySelector('#game-over-respawn-note').textContent, /at the start/);
    screen.hide();
    window.koRespawn = { preview: () => { throw new Error('boom'); } };
    const w = console.warn; console.warn = () => {};
    try { screen.show(); } finally { console.warn = w; }
    assert.match(screen.overlay.querySelector('#game-over-respawn-note').textContent, /at the start/, 'a throwing preview still shows the card, saying "at the start"');
    assert.equal(screen.isShowing, true);
    screen.hide();
    window.koRespawn = undefined; window.gameScenario = undefined;
});

test('KO screen names the running scenario clocks, and hides the line when none run', () => {
    const screen = new GameOverScreen();
    const note = () => screen.overlay.querySelector('#game-over-clock-note');
    window.scenarioTimerUI = { runningClockLines: () => ['STERLING LEAVING 03:21'] };
    screen.hide(); screen.show();
    assert.match(note().textContent, /^The clock keeps running: STERLING LEAVING 03:21\.$/);
    assert.notEqual(note().style.display, 'none');
    window.scenarioTimerUI = { runningClockLines: () => [] };
    screen.hide(); screen.show();
    assert.equal(note().style.display, 'none');
    window.scenarioTimerUI = undefined;
    screen.hide(); screen.show();
    assert.equal(note().style.display, 'none');
    screen.hide();
});

test('KO screen clock note follows the clock every 500 ms while up, and stops when hidden', async () => {
    const screen = new GameOverScreen();
    const note = () => screen.overlay.querySelector('#game-over-clock-note');
    let left = '00:12';
    window.scenarioTimerUI = { runningClockLines: () => [`STERLING LEAVING ${left}`] };
    screen.hide(); screen.show();
    assert.match(note().textContent, /00:12/);
    left = '00:11';
    await new Promise((r) => setTimeout(r, 700));
    assert.match(note().textContent, /00:11/, 'refreshed while the screen is up');
    screen.hide();
    left = '00:09';
    await new Promise((r) => setTimeout(r, 700));
    assert.match(note().textContent, /00:11/, 'no refresh after hide');
    assert.equal(screen.clockNoteTimer, null);
    window.scenarioTimerUI = undefined;
});

test('knockoutMessage: names the cause, else the old text', () => {
    assert.equal(knockoutMessage({ npcId: 'park', name: 'Dr Park' }), 'Knocked out by Dr Park.');
    assert.equal(knockoutMessage(null), DEFEATED_TEXT);
    assert.equal(knockoutMessage({}), 'You have been defeated');
    assert.equal(knockoutMessage({ name: '   ' }), 'You have been defeated');
    // a role label reads mid-sentence; a person's name is left alone
    assert.equal(knockoutMessage({ name: 'One of the circle' }), 'Knocked out by one of the circle.');
    assert.equal(knockoutMessage({ name: 'The Dreamer' }), 'Knocked out by the Dreamer.');
    assert.equal(knockoutMessage({ name: 'Theo Grant' }), 'Knocked out by Theo Grant.');
    assert.equal(knockoutMessage({ name: 'Anna Price' }), 'Knocked out by Anna Price.');
    // S4-L3: a person called An or A keeps the capital unless the NPC is flagged roleLabel
    assert.equal(knockoutMessage({ npcId: 'an', name: 'An Nguyen' }), 'Knocked out by An Nguyen.');
    assert.equal(knockoutMessage({ name: 'A Lin' }), 'Knocked out by A Lin.');
    assert.equal(knockoutMessage({ name: 'One Direction' }), 'Knocked out by One Direction.');
    assert.equal(knockoutMessage({ name: 'An informant', roleLabel: true }), 'Knocked out by an informant.');
    assert.equal(knockoutMessage({ name: 'A guard', roleLabel: true }), 'Knocked out by a guard.');
    assert.equal(knockoutMessage({ name: 'An Nguyen', roleLabel: false }), 'Knocked out by An Nguyen.');
});

test('PLAYER_KO carries the attacker and the screen shows it via textContent', () => {
    const health = initPlayerHealth();
    health.damage(9999, { npcId: 'hollis', name: '<img src=x onerror=alert(1)>Hollis' });
    const ko = emitted.filter(e => e.name === CombatEvents.PLAYER_KO).pop();
    assert.equal(ko.data.cause.npcId, 'hollis');
    const msg = document.querySelector('#game-over-screen p');
    assert.equal(msg.textContent, 'Knocked out by <img src=x onerror=alert(1)>Hollis.');
    assert.ok(msg.querySelector('img') === null, 'never parsed as HTML');
});

test('PLAYER_KO without a cause keeps "You have been defeated"', () => {
    const health = initPlayerHealth();
    health.damage(9999);
    const ko = emitted.filter(e => e.name === CombatEvents.PLAYER_KO).pop();
    assert.equal(ko.data.cause, null);
    assert.equal(document.querySelector('#game-over-screen p').textContent, 'You have been defeated');
    // an unnamed source is also no cause
    assert.equal(normaliseDamageSource({ npcId: 'x' }), null);
    assert.equal(normaliseDamageSource({ npcId: 'x', name: ' A  B ' }).name, 'A B');
    assert.equal(normaliseDamageSource({ name: 'x'.repeat(200) }).name.length, 60);
});

test('NPC combat passes the attacker (display name) to the health system', () => {
    const src = readFileSync(join(js, 'systems/npc-combat.js'), 'utf8');
    assert.equal((src.match(/playerHealth\.damage\([a-z]+, attackerSource\(npcId\)\)/g) || []).length, 2);
    assert.match(src, /npc\?\.displayName/);
});

// The Resume overlay -----------------------------------------------------------------

function overlay(opts = {}) {
    const d = new JSDOM(`<!doctype html><body>
      <div id="session-main-row" style="display:flex">
        <button id="session-resume-btn">Resume</button>
        <button id="session-restart-btn">Start over</button>
        <button id="session-new-btn">New Session</button>
      </div>
      <div id="session-restart-confirm" style="display:none">
        <button id="session-restart-close-btn" aria-label="Close">X</button>
        <button id="session-restart-confirm-btn">Start over</button>
      </div>
      <p id="session-restart-status" style="display:none"></p></body>`).window.document;
    const calls = []; let reloads = 0;
    const ctl = installRestartConfirm({
        doc: d, apiBasePath: '/break_escape/games/7', csrfToken: 'tok',
        fetchFn: opts.fetchFn || ((url, o) => { calls.push({ url, opts: o }); return Promise.resolve({ json: () => Promise.resolve({ success: true }) }); }),
        reload: opts.reload || (() => { reloads++; })
    });
    return { d, calls, ctl, reloads: () => reloads };
}
const shown = (el) => el.style.display !== 'none';
const tick = () => new Promise(r => setTimeout(r, 0));

test('overlay: Start over opens the confirm step and sends nothing', () => {
    const { d, calls } = overlay();
    d.getElementById('session-restart-btn').click();
    assert.ok(shown(d.getElementById('session-restart-confirm')));
    assert.ok(!shown(d.getElementById('session-main-row')));
    assert.equal(calls.length, 0);
});

test('overlay: confirm Start over POSTs /reset then reloads', async () => {
    const { d, calls, reloads } = overlay();
    d.getElementById('session-restart-btn').click();
    d.getElementById('session-restart-confirm-btn').click();
    await tick(); await tick(); await tick();
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, '/break_escape/games/7/reset');
    assert.equal(calls[0].opts.method, 'POST');
    assert.equal(calls[0].opts.headers['X-CSRF-Token'], 'tok');
    assert.equal(reloads(), 1);
});

test('overlay: X closes the step without a POST and returns focus to Start over', async () => {
    const { d, calls, ctl, reloads } = overlay();
    d.getElementById('session-restart-btn').click();
    assert.equal(ctl.isConfirming(), true);
    assert.equal(d.activeElement.id, 'session-restart-close-btn');
    d.getElementById('session-restart-close-btn').click();
    await tick();
    assert.equal(ctl.isConfirming(), false);
    assert.ok(shown(d.getElementById('session-main-row')));
    assert.ok(!shown(d.getElementById('session-restart-confirm')));
    assert.equal(d.activeElement.id, 'session-restart-btn');
    assert.equal(calls.length, 0);
    assert.equal(reloads(), 0);
    assert.ok(d.getElementById('session-restart-keep-btn') === null);
});

test('overlay: Enter and Escape close the step only while it is open', () => {
    for (const key of ['handleEnter', 'handleEscape']) {
        const { d, calls, ctl } = overlay();
        assert.equal(ctl[key](), false, key + ' is a no-op on the main row');
        assert.ok(shown(d.getElementById('session-main-row')));
        d.getElementById('session-restart-btn').click();
        assert.equal(ctl[key](), true);
        assert.equal(ctl.isConfirming(), false);
        assert.ok(shown(d.getElementById('session-main-row')));
        assert.equal(d.activeElement.id, 'session-restart-btn');
        assert.equal(calls.length, 0);
    }
});

test('overlay: a stale status line is hidden when the step opens', () => {
    const { d } = overlay();
    const st = d.getElementById('session-restart-status');
    st.textContent = 'Error: boom'; st.style.display = 'block';
    d.getElementById('session-restart-btn').click();
    assert.ok(!shown(st));
});

test('overlay: a failed reset shows the error and re-enables the buttons', async () => {
    const { d } = overlay({
        fetchFn: () => Promise.resolve({ json: () => Promise.resolve({ success: false, error: 'No' }) }),
        reload() { throw new Error('no reload'); }
    });
    d.getElementById('session-restart-btn').click();
    d.getElementById('session-restart-confirm-btn').click();
    await tick(); await tick(); await tick();
    assert.equal(d.getElementById('session-restart-status').textContent, 'Error: No');
    assert.equal(d.getElementById('session-restart-confirm-btn').disabled, false);
});

test('the view labels the button Start over and loads the confirm module', () => {
    const erb = readFileSync(join(here, '../../app/views/break_escape/games/show.html.erb'), 'utf8');
    assert.match(erb, /id="session-restart-btn"[^>]*>Start over<\/button>/);
    assert.match(erb, /session-restart-confirm\.js/);
    assert.match(erb, /aria-label="Close"[^>]*>X<\/button>/);
    assert.doesNotMatch(erb, /Keep my progress|session-restart-keep-btn/);
    assert.match(erb, /role="dialog" aria-modal="true"/);
    assert.match(erb, /if \(window\.BreakEscapeSessionRestartConfirm\)|window\.BreakEscapeSessionRestartConfirm\s*\?/);
    assert.match(erb, /onEscape:/);
    assert.doesNotMatch(erb, />Restart<\/button>/);
});

test('themes: the confirm Start over has a danger rule that beats the shared button skin', () => {
    const css = readFileSync(join(here, '../../public/break_escape/css/ui-themes.css'), 'utf8');
    const m = css.match(/\[data-ui-theme\] #session-resume-overlay #session-restart-confirm-btn\s*\{([^}]*)\}/);
    assert.ok(m, 'rule with attribute + id + id specificity');
    assert.match(m[1], /border:\s*2px solid var\(--ui-danger\) !important/);
    assert.match(m[1], /border-image:\s*none !important/);
    assert.match(m[1], /color:\s*var\(--ui-danger\) !important/);
    assert.match(m[1], /background:[^;]*var\(--ui-danger\)[^;]*!important/);
    assert.doesNotMatch(m[1], /radius/);
    // Resume's accent uses the same id + id form, so it is not overridden either.
    assert.match(css, /\[data-ui-theme\] #session-resume-overlay #session-resume-btn\s*\{[^}]*var\(--ui-accent\) !important/);
});

test('the test bridge lists the step X, and bootstrap restart clicks Start over', () => {
    const st = readFileSync(join(js, 'systems/test-bridge/state.js'), 'utf8');
    assert.match(st, /'session-restart-close-btn'/);
    assert.doesNotMatch(st, /keep-btn/);
    for (const f of ['../../.claude/skills/playtest-scenario/scripts/playtest-session.js', '../../tools/phone_calls/ps.js']) {
        const src = readFileSync(join(here, f), 'utf8');
        const m = src.match(/restart: (\/[^,]+\/i)/);
        const re = new RegExp(m[1].slice(1, -2), 'i');
        assert.ok(re.test('Start over') && re.test('Restart') && !re.test('Resume'), f);
    }
});
