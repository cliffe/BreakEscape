// What a renderer may import and name (Ops S6 unit 04). The Panels renderer and the pure modules of
// the network view reach no server: they import only each other and the shared helpers, and name
// no fetch, API client, link registry or opener. Every `data-action` the renderer draws is a
// control the control list knows or a local pick, none is both, and the unplug button's hook is
// written once. The scene no longer draws the unplug button or its notice itself.
// Run with: node test/js/network-skin-imports.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = join(js, 'minigames/network-view');
const read = (name) => readFileSync(join(dir, name), 'utf8');

// The modules copied into a temporary folder (the repository's own folder is not an ES module
// package), so the two exports the tests read can be imported
const tmp = mkdtempSync(join(tmpdir(), 'network-skin-imports-'));
process.on('exit', () => rmSync(tmp, { recursive: true, force: true }));
writeFileSync(join(tmp, 'package.json'), '{"type":"module"}\n');
for (const rel of ['utils/escape-html.js', 'utils/compromise-bolt.js', 'minigames/network-view/ops-model.js', 'minigames/network-view/attack-words.js', 'minigames/network-view/attack-fit.js', 'minigames/network-view/attack-order.js',
    'minigames/network-view/view-texts.js', 'minigames/network-view/view-controls.js',
    'minigames/network-view/network-view-panels.js', 'minigames/network-view/cli-gen/local-look.js',
    'minigames/network-view/advisory-tag.js', 'minigames/network-view/cli-gen/defaults.js', 'minigames/network-view/realism/advisory.js',
    'minigames/network-view/terminal-addresses.js', 'minigames/network-view/terminal-clock.js', 'minigames/network-view/cli-gen/host-address.js']) {
    mkdirSync(dirname(join(tmp, rel)), { recursive: true });
    writeFileSync(join(tmp, rel), readFileSync(join(js, rel), 'utf8'));
}
const load = (name) => import(pathToFileURL(join(tmp, 'minigames/network-view', name)).href);

// Each file and the modules it may import (the escape helper and the bolt canvas are the helpers
// the scene's drawing already used)
const ALLOWED = Object.freeze({
    'ops-model.js': ['./attack-words.js'],
    'attack-words.js': [],
    'attack-fit.js': ['./ops-model.js'],
    'view-texts.js': [],
    'view-controls.js': ['./ops-model.js', './view-texts.js'],
    'network-view-panels.js': [
        '../../utils/escape-html.js', '../../utils/compromise-bolt.js',
        './ops-model.js', './view-texts.js', './view-controls.js', './attack-fit.js', './attack-words.js',
        './cli-gen/local-look.js', './advisory-tag.js'
    ],
    'advisory-tag.js': ['./cli-gen/defaults.js', './terminal-addresses.js']
});

const importsOf = (src) => [...src.matchAll(/^\s*(?:import|export)\s[^;]*?from\s+'([^']+)'/gm)].map(m => m[1])
    .concat([...src.matchAll(/^\s*import\s+'([^']+)'/gm)].map(m => m[1]));

for (const [name, allowed] of Object.entries(ALLOWED)) {
    test(`${name}: imports only ${allowed.length ? allowed.join(', ') : 'nothing'}`, () => {
        const found = importsOf(read(name));
        for (const f of found) assert.ok(allowed.includes(f), `${name} imports ${f}`);
        assert.doesNotMatch(read(name), /\bimport\s*\(/, 'no dynamic import');
    });

    test(`${name}: names no request, link registry, opener or storage`, () => {
        const src = read(name);
        assert.doesNotMatch(src, /fetch\(/);
        assert.doesNotMatch(src, /ApiClient|APIClient/);
        assert.doesNotMatch(src, /networkLinks/);
        assert.doesNotMatch(src, /window\.open/);
        assert.doesNotMatch(src, /window\.start/);
        assert.doesNotMatch(src, /localStorage|window\.location/);
    });
}

test('the Panels renderer emits no game event', () => {
    const src = read('network-view-panels.js');
    assert.doesNotMatch(src, /eventDispatcher|\._emit\(|\.emit\(/);
});

// Sent to the scene, which handles it itself: no CONTROLS entry, as there is no verb or console command
const SCENE_ACTIONS = ['look-round', 'read-settings', 'look-test'];

test('every data-action the Panels renderer draws is a control or a local pick, and none is both', async () => {
    const { CONTROLS, LOCAL_ACTIONS } = await load('view-controls.js');
    const controls = Object.keys(CONTROLS);
    for (const a of LOCAL_ACTIONS) assert.ok(!controls.includes(a), `${a} is a control and a local pick`);
    const literals = [...read('network-view-panels.js').matchAll(/data-action="([^"]+)"/g)].map(m => m[1]);
    assert.ok(literals.length > 0, 'the renderer draws controls');
    for (const lit of new Set(literals)) {
        assert.ok(controls.includes(lit) || LOCAL_ACTIONS.includes(lit) || SCENE_ACTIONS.includes(lit), `data-action="${lit}" is in neither list`);
    }
});

test('the unplug hook is written once in the renderer', () => {
    assert.equal(read('network-view-panels.js').split('data-unplug').length - 1, 1);
});

test('the scene holds no unplug button work: no unplug lookup and no unplug-notice setter', () => {
    const src = read('network-view-minigame.js');
    assert.ok(!src.includes("querySelector('[data-unplug]')"));
    assert.ok(!src.includes('setUnplugNotice'));
});

test('the Panels renderer lists the drag events it listens for, in order', async () => {
    const { DRAG_EVENTS } = await load('network-view-panels.js');
    assert.deepEqual(DRAG_EVENTS, ['dragstart', 'dragend', 'dragover', 'drop']);
});

// ---------------------------------------------------------------------------------------------
// The Terminal side (Ops S6 unit 15): what the Terminal renderer, the grammar, the format module and the
// generators may import and name
// ---------------------------------------------------------------------------------------------

const GENERATORS = ['cli-gen/defaults.js', 'cli-gen/scanner-output.js', 'cli-gen/scanner-errors.js', 'cli-gen/framework-console.js', 'cli-gen/registry.js', 'cli-gen/msf-table.js', 'cli-gen/msf-banner.js', 'cli-gen/help-pages.js', 'cli-gen/host-address.js',
    'cli-gen/session-fs.js', 'cli-gen/session-machine.js', 'cli-gen/session-shell.js', 'cli-gen/session-tools.js', 'cli-gen/clean-text.js', 'cli-gen/pivot.js', 'cli-gen/msf-route.js',
    'cli-gen/session-desktop.js', 'cli-gen/local-look.js', 'cli-gen/run-lands.js'];
const TERMINAL_ALLOWED = Object.freeze({
    'cli-gen/defaults.js': ['../ops-model.js', '../realism/advisory.js'],
    'cli-gen/scanner-output.js': ['../ops-model.js', '../view-texts.js', './defaults.js', './host-address.js', './scanner-errors.js'],
    'cli-gen/scanner-errors.js': [],
    'cli-gen/framework-console.js': ['../ops-model.js', '../view-texts.js', './defaults.js', '../terminal-grammar.js', '../attack-fit.js', '../attack-words.js',
        '../realism/index.js', '../realism/failures.js', './msf-table.js', './msf-banner.js', './session-fs.js', './run-lands.js'],
    'cli-gen/registry.js': ['./scanner-output.js', './framework-console.js'],
    'cli-gen/session-fs.js': ['./clean-text.js', './defaults.js', '../realism/fill.js', './host-address.js', './session-machine.js', './session-desktop.js', './pivot.js', './local-look.js'],
    'cli-gen/session-desktop.js': ['./clean-text.js', '../../container/container-item-image.js'],
    'cli-gen/session-machine.js': ['./clean-text.js', './defaults.js'],
    'cli-gen/session-shell.js': ['./clean-text.js', '../terminal-grammar.js', './session-fs.js', './host-address.js', './session-tools.js', './pivot.js', './session-desktop.js', './local-look.js'],
    'cli-gen/session-tools.js': ['./session-fs.js', './host-address.js', './pivot.js', './session-desktop.js', './local-look.js'],
    'cli-gen/local-look.js': [],
    'cli-gen/pivot.js': ['./host-address.js'],
    'cli-gen/msf-route.js': ['./host-address.js', '../terminal-grammar.js', './clean-text.js', './help-pages.js'],
    'cli-gen/host-address.js': ['../ops-model.js', './defaults.js'],
    'cli-gen/clean-text.js': [],
    'cli-gen/msf-table.js': ['./clean-text.js'],
    'cli-gen/msf-banner.js': [],
    'cli-gen/help-pages.js': ['./msf-table.js'],
    'cli-gen/run-lands.js': [],
    'terminal-grammar.js': ['./ops-model.js', './view-texts.js', './view-controls.js', './cli-gen/defaults.js', './attack-fit.js', './attack-order.js', './attack-words.js',
        './realism/index.js', './terminal-addresses.js', './cli-gen/session-tools.js'],
    'terminal-format.js': ['./ops-model.js', './view-texts.js', './view-controls.js', './terminal-grammar.js',
        './cli-gen/registry.js', './cli-gen/scanner-output.js', './cli-gen/framework-console.js',
        './cli-gen/clean-text.js', './cli-gen/help-pages.js', './cli-gen/msf-route.js', './terminal-addresses.js', './terminal-clock.js', './cli-gen/reveal.js'],
    'terminal-suggest.js': ['./ops-model.js', './terminal-grammar.js'],
    'network-view-terminal.js': ['./ops-model.js', './view-texts.js', './view-controls.js', './terminal-grammar.js',
        './terminal-format.js', './cli-gen/framework-console.js', './terminal-suggest.js', './terminal-log-lines.js',
        './cli-gen/session-shell.js', './cli-gen/session-fs.js', './cli-gen/host-address.js', './terminal-clock.js', './cli-gen/reveal.js', './cli-gen/range-scan.js', './cli-gen/run-lands.js',
        // The desktop list and its read: the fetch lives in the util, the terminal itself names none
        './cli-gen/session-desktop.js', './attack-order.js', '../../utils/desktop-answer.js', '../../utils/container-read.js',
        // Looking round: the local findings' moves, and the note a look prints
        './local-console.js', './cli-gen/local-look.js',
        // The $ prompt's john and its file reading
        './cracker-run.js'],
    'terminal-log-lines.js': ['./cli-gen/explain.js', './explain-hint.js'],
    'terminal-log-panel.js': ['./terminal-format.js', './terminal-log-lines.js']
});

// Code with its comments taken out, so a name in a comment is not a use
const code = (name) => read(name).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/([^:'"`])\/\/.*$/gm, '$1');

for (const [name, allowed] of Object.entries(TERMINAL_ALLOWED)) {
    test(`${name}: imports only ${allowed.join(', ')}`, () => {
        const found = importsOf(read(name));
        for (const f of found) assert.ok(allowed.includes(f), `${name} imports ${f}`);
        assert.doesNotMatch(read(name), /\bimport\s*\(/, 'no dynamic import');
    });

    test(`${name}: reaches no server, link registry, opener or storage`, () => {
        const src = code(name);
        assert.doesNotMatch(src, /fetch\(/);
        assert.doesNotMatch(src, /ApiClient|APIClient/);
        assert.doesNotMatch(src, /networkLinks/);
        assert.doesNotMatch(src, /window\.open|window\.start/);
        assert.doesNotMatch(src, /localStorage|window\.location/);
    });
}

for (const name of Object.keys(TERMINAL_ALLOWED).concat(['network-view-terminal.js'])) {
    test(`${name}: names none of the unsafe drawing calls`, () => {
        const src = code(name);
        assert.doesNotMatch(src, /\b(?:innerHTML|outerHTML|insertAdjacentHTML)\b/);
        assert.doesNotMatch(src, /document\.write/);
        assert.doesNotMatch(src, /\beval\s*\(/);
        assert.doesNotMatch(src, /new\s+Function\b/);
        assert.doesNotMatch(src, /\bset(?:Timeout|Interval)\s*\(\s*['"`]/);
    });
}

// The one module that keeps the address record (memory and localStorage, per game): it reads only the book builder,
// the pure advisory helpers and, for the game's start day, the clock module
test('terminal-addresses.js imports only cli-gen/host-address.js, realism/advisory.js and terminal-clock.js and reaches no server', () => {
    const found = importsOf(read('terminal-addresses.js'));
    assert.deepEqual(found, ['./cli-gen/host-address.js', './realism/advisory.js', './terminal-clock.js']);
    const src = code('terminal-addresses.js');
    assert.doesNotMatch(src, /fetch\(|ApiClient|APIClient|networkLinks|window\.location/);
    assert.doesNotMatch(src, /\bdocument\b|Math\.random|\bDate\b/);
});

// The one module that reads the clock (request start and length): nothing else, and it imports nothing
test('terminal-clock.js imports nothing and reads only the clock', () => {
    assert.deepEqual(importsOf(read('terminal-clock.js')), []);
    const src = code('terminal-clock.js');
    // It reads the page only for the game id (no game, no clock)
    assert.doesNotMatch(src, /fetch\(|localStorage|\bdocument\b|window\.location|Math\.random/);
});

for (const name of GENERATORS) {
    test(`${name}: pure (no clock, no randomness, no storage, no DOM)`, () => {
        const src = code(name);
        // The clock, not the word: a column head in a quoted string ("Disclosure Date") is text
        assert.doesNotMatch(src.replace(/'(?:[^'\\\n]|\\.)*'/g, "''"), /\bDate\b/);
        assert.doesNotMatch(src, /performance\.now/);
        assert.doesNotMatch(src, /Math\.random/);
        assert.doesNotMatch(src, /\bcrypto\b/);
        assert.doesNotMatch(src, /localStorage/);
        assert.doesNotMatch(src, /\bdocument\b/);
        assert.doesNotMatch(src, /\bwindow\b/);
    });
}

test('the scene imports the Terminal side and nothing new outside the folder', () => {
    const found = importsOf(read('network-view-minigame.js'));
    const wanted = ['./skin-choice.js', './network-view-terminal.js', './terminal-format.js', './terminal-grammar.js'];
    for (const w of wanted) assert.ok(found.includes(w), `the scene imports ${w}`);
    for (const f of found) assert.ok(f.startsWith('./') || ['../framework/base-minigame.js', '../../utils/escape-html.js', '../../utils/more-below.js', '../../utils/scroll-cue.js'].includes(f), f);
});

// Slice D will have the registry import the session shell. A scratch copy of the folder with that one
// line added (the real registry stays as it is), entered through each session module first: an import
// cycle would throw on a constant read before it exists.
for (const first of ['session-fs.js', 'session-shell.js']) {
    test(`with the registry importing the shell, ${first} still loads first`, async () => {
        const scratch = join(tmp, `cycle-${first}`);
        cpSync(dir, scratch, { recursive: true });
        // session-desktop.js takes shareLabelParts from the container folder beside this one
        mkdirSync(join(tmp, 'container'), { recursive: true });
        writeFileSync(join(tmp, 'container/container-item-image.js'), readFileSync(join(js, 'minigames/container/container-item-image.js'), 'utf8'));
        const registry = join(scratch, 'cli-gen/registry.js');
        writeFileSync(registry, `${readFileSync(registry, 'utf8')}\nimport * as shell from './session-shell.js';\nexport const SHELL_ID = shell.id;\n`);
        await import(pathToFileURL(join(scratch, 'cli-gen', first)).href);
        const reg = await import(pathToFileURL(join(scratch, 'cli-gen/registry.js')).href);
        await import(pathToFileURL(join(scratch, 'terminal-format.js')).href);
        assert.equal(reg.SHELL_ID, 'session-shell');
    });
}
