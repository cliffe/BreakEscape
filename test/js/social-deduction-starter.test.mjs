// The case-file starter through the launch routes (deduction plan 5.12, S24; T4's starter case; P10-W).
// The starter is cut out of systems/minigame-starters.js (the file pulls in the Phaser side) and run
// through the real registry with a stub MinigameFramework, so each route reaches it as in the game.
// Run with: bin/test-js test/js/social-deduction-starter.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const read = (p) => readFileSync(join(js, p), 'utf8');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const cut = (src, head) => {
    const start = src.indexOf(head);
    assert.ok(start >= 0, `found ${head}`);
    return src.slice(start, src.indexOf('\n}\n', start) + 3).replace(/^export /, '');
};

const overlaySrc = cut(read('minigames/framework/social-overlay.js'), 'export function socialOverlayParams');
const starterSrc = cut(read('systems/minigame-starters.js'), 'export function startIntelBoardMinigame');
const startIntelBoardMinigame = new Function(`${overlaySrc}\n${starterSrc}\nreturn startIntelBoardMinigame;`)();

// The starter as it was before S24 (T4: a launch without the new inputs passes these params).
const startBefore = new Function(`${overlaySrc}
function startIntelBoardMinigame(sprite, options = {}) {
    const data = sprite?.scenarioData?.minigameData || {};
    window.MinigameFramework.startMinigame('intel-board', null, socialOverlayParams({
        title: sprite?.scenarioData?.name || 'Case File',
        mode: data.mode || 'recon',
        returnTo: options.returnTo,
        onComplete: (success, result) => {
            if (typeof options.onComplete === 'function') options.onComplete(success, result);
        }
    }));
}
return startIntelBoardMinigame;`)();

const registry = await import(dataUrl(read('systems/minigame-registry.js')
    .replace("'./exercise-station-starter.js'", `'${dataUrl('export function startExerciseStation() {}')}'`)));

function stubWindow(starter = startIntelBoardMinigame) {
    const calls = [];
    globalThis.window = {
        MinigameFramework: { mainGameScene: {}, startMinigame: (type, scene, params) => calls.push({ type, scene, params }) },
        gameAlert: () => {},
        startIntelBoardMinigame: starter
    };
    return calls;
}
// Params without the function-valued onComplete, which is compared by calling it
const plain = (p) => Object.fromEntries(Object.entries(p).filter(([, v]) => typeof v !== 'function'));
const placed = (minigameData, extra = {}) => ({ objectId: 'office_case_file', scenarioData: { type: 'case-file', name: 'Case notes', minigameData }, ...extra });
const launch = (obj, options, starter) => {
    const calls = stubWindow(starter);
    assert.equal(registry.startRegisteredMinigame('case-file', obj, options), true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].type, 'intel-board');
    return calls[0].params;
};

test('T4: a launch without mode, view or returnTo passes the same params as before', () => {
    const cases = [
        [placed({}), {}],
        [placed({ mode: 'recon' }), {}],
        [placed({ mode: '' }), {}],
        [placed({ mode: 'deduction' }), {}],
        [{ minigameData: { mode: 'recon' } }, {}],
        [{ name: 'Board' }, { returnTo: 'person-chat' }],
        [null, {}],
        [placed({ mode: 'recon' }), { returnTo: 'phone-chat' }]
    ];
    for (const [obj, options] of cases) {
        const now = launch(obj, options);
        const before = launch(obj, options, startBefore);
        assert.deepEqual(plain(now), plain(before), JSON.stringify(obj));
        assert.deepEqual(Object.keys(now).sort(), Object.keys(before).sort());
        assert.ok(!('view' in now) && !('allowSubmit' in now));
    }
    assert.equal(launch(placed({ mode: '' }), {}).mode, 'recon', 'an empty mode opens recon');
});

test('a placed object with allowSubmit passes it; the tag and mapping wrapper pass false', () => {
    assert.equal(launch(placed({ mode: 'deduction', allowSubmit: true }), {}).allowSubmit, true);
    // The ink tag and the openMinigame mapping hand a bare { minigameData } that asObjectLike wraps
    const wrapped = launch({ minigameData: { mode: 'deduction', allowSubmit: true } }, { returnTo: 'person-chat' });
    assert.equal(wrapped.allowSubmit, false);
    assert.equal(wrapped.mode, 'deduction');
    // An objectId authored inside the bare object lands in scenarioData, not on the object
    assert.equal(launch({ objectId: 'x', minigameData: { mode: 'deduction', allowSubmit: true } }, {}).allowSubmit, false);
    assert.ok(!('allowSubmit' in launch(placed({ mode: 'deduction', allowSubmit: false }), {})));
});

test('a carried casebook (inventory_ objectId) never gets allowSubmit, even when authored true', () => {
    const held = launch(placed({ mode: 'deduction', allowSubmit: true }, { objectId: 'inventory_lodge_casebook' }), {});
    assert.equal(held.allowSubmit, false);
    assert.equal(launch(placed({ mode: 'deduction', allowSubmit: true }), {}).allowSubmit, true, 'a placed one still gets it');
});

test('options.mode and options.view win over minigameData; returnTo passes through', () => {
    const p = launch(placed({ mode: 'recon', view: 'retry' }), { mode: 'deduction', view: 'debrief', returnTo: 'person-chat' });
    assert.equal(p.mode, 'deduction');
    assert.equal(p.view, 'debrief');
    assert.equal(p.returnTo, 'person-chat');
    assert.ok(!('view' in launch(placed({ mode: 'deduction', view: 'retry' }), {})), 'view comes only from options');
});

test('null as the object with { mode, view } opens the debrief (the runtime route)', () => {
    const p = launch(null, { mode: 'deduction', view: 'debrief' });
    assert.equal(p.mode, 'deduction');
    assert.equal(p.view, 'debrief');
    assert.equal(p.title, 'Case File');
    assert.ok(!('allowSubmit' in p));
    assert.equal(p.disableClose, true);
});

test('onComplete reaches the caller', () => {
    const seen = [];
    const p = launch(placed({}), { onComplete: (ok, r) => seen.push([ok, r]) });
    p.onComplete(true, { a: 1 });
    assert.deepEqual(seen, [[true, { a: 1 }]]);
});

test('openKey: only a real true reaches the board params', () => {
    const wrapped = (openKey) => launch({ minigameData: { mode: 'deduction', openKey } }, {});
    assert.equal(wrapped(true).openKey, true);
    assert.equal(launch(placed({ mode: 'deduction', openKey: true }), {}).openKey, true);
    for (const off of ['true', 'false', false, undefined]) assert.ok(!('openKey' in wrapped(off)), String(off));
});

test('openKey: the ink tag parses it to a boolean', async () => {
    const tag = await import(dataUrl(read('systems/ink-minigame-launch.js')
        .replace("'./minigame-registry.js'", `'${dataUrl('export function hasMinigameStarter() {} export function startRegisteredMinigame() {}')}'`)));
    assert.equal(tag.parseMinigameTag('case-file mode=deduction openKey=true').minigameData.openKey, true);
    assert.equal(tag.parseMinigameTag('case-file mode=deduction openKey=false').minigameData.openKey, false);
});
