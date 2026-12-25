// The read-only Captures view of the landing-page-builder overlay (params.view === 'captures').
// Run with: node --test test/js/social-captures-view.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'social-captures-view-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/helpers/step-stepper.js',
    'minigames/landing-page-builder/landing-page-builder-minigame.js',
    'minigames/landing-page-builder/landing-page-model.js',
    'minigames/landing-page-builder/landing-page-render.js',
    'minigames/landing-page-builder/landing-page-inspect.js',
    'minigames/capture-log/capture-rows.js', 'utils/more-below.js', 'utils/scroll-cue.js',
    'minigames/osint-browser/concept-card.js',
    'minigames/framework/base-minigame.js',
    'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js',
    'ui/modal-stack.js',
    'systems/global-writer.js',
    'systems/se-landing-page-client.js',
    'systems/captures.js'
]) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);

const ended = [];
let syncs = 0;
window.stateSync = { sync: () => { syncs++; } };
window.eventDispatcher = { emit() {} };
window.MinigameFramework = {
    currentMinigame: null,
    endMinigame(success, result) { ended.push({ success, result }); },
    startMinigame(type, c, params) { return { type, params }; }
};

const { LandingPageBuilderMinigame } =
    await import(pathToFileURL(join(dir, 'minigames/landing-page-builder/landing-page-builder-minigame.js')));

const SEED = () => ({
    lord: { targetId: 'lord', roleLabel: 'Finance intern', address: 'intern@corp.example', kind: 'credential', secret: 'Spring2024!', at: 1 },
    ops: { targetId: 'ops', roleLabel: 'Ops analyst', address: 'ops@corp.example', kind: 'foothold', host: 'WS-014', note: 'macro document opened', at: 2 }
});

let current = null;
function open(globals, social = {}) {
    current?.cleanup();
    ended.length = 0; syncs = 0;
    window.gameState = { globalVariables: globals };
    window.gameScenario = { social };
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const scene = new LandingPageBuilderMinigame(container, { social, view: 'captures' });
    scene._sceneType = 'landing-page-builder';
    window.MinigameFramework.currentMinigame = scene;
    scene.init();
    scene.start();
    current = scene;
    return scene;
}
const rows = (s) => [...s.container.querySelectorAll('.lpb-captures-row')];

test('renders one role-only row per capture, oldest first', () => {
    const s = open({ se_captures: SEED() });
    const r = rows(s);
    assert.equal(r.length, 2);
    assert.match(r[0].textContent, /Finance intern/);
    assert.match(r[0].textContent, /intern@corp\.example/);
    assert.match(r[1].textContent, /Ops analyst/);
    assert.doesNotMatch(s.container.textContent, /\blord\b/i);
    assert.equal(s.container.querySelectorAll('form, a, input, textarea').length, 0);
});

test('credential secret is masked unless revealSecret is true', () => {
    let s = open({ se_captures: SEED() }, {});
    assert.equal(s.container.querySelector('.lpb-captures-secret').textContent, '••••••••');
    assert.doesNotMatch(s.container.textContent, /Spring2024!/);
    assert.match(s.container.querySelector('.lpb-captures-banner').textContent, /this training does not record it\.$/);
    assert.doesNotMatch(s.container.querySelector('.lpb-captures-banner').textContent, /cracked/);

    s = open({ se_captures: SEED() }, { captures: { revealSecret: true } });
    assert.equal(s.container.querySelector('.lpb-captures-secret').textContent, 'Spring2024!');
    assert.match(s.container.querySelector('.lpb-captures-banner').textContent, /shown in full here and masked in the report/);
});

test('a credential with no stored secret is masked until the served reveal arrives', () => {
    // A fresh capture carries no secret (the bootstrap strips it); the row masks until
    // _applyCaptureSecrets fills it in from the /capture_secrets map.
    const seed = { lord: { targetId: 'lord', roleLabel: 'Finance intern', address: 'intern@corp.example', kind: 'credential', at: 1 } };
    const s = open({ se_captures: seed }, { captures: { revealSecret: true } });
    assert.equal(s.container.querySelector('.lpb-captures-secret').textContent, 'Loading...', 'a revealing row waiting for its value reads Loading..., not bullets');
    assert.doesNotMatch(s.container.textContent, /Sofia2026!/);
    s._applyCaptureSecrets({ lord: 'Sofia2026!' });
    assert.equal(s.container.querySelector('.lpb-captures-secret').textContent, 'Sofia2026!', 'revealed after the fetch');
});

test('a served secret is ignored when the scenario does not reveal', () => {
    const seed = { lord: { targetId: 'lord', roleLabel: 'Finance intern', address: 'intern@corp.example', kind: 'credential', at: 1 } };
    const s = open({ se_captures: seed }, {});
    s._applyCaptureSecrets({ lord: 'Sofia2026!' });
    assert.equal(s.container.querySelector('.lpb-captures-secret').textContent, '••••••••', 'reveal off: still masked');
    assert.doesNotMatch(s.container.textContent, /Sofia2026!/);
});

test('foothold row shows host and note and no secret', () => {
    const s = open({ se_captures: SEED() }, { captures: { revealSecret: true } });
    const foot = rows(s)[1];
    assert.equal(foot.querySelector('.lpb-captures-foothold').textContent, 'Foothold on WS-014: macro document opened');
    assert.ok(foot.querySelector('.lpb-captures-secret') === null);
});

test('empty state renders', () => {
    const s = open({});
    assert.equal(rows(s).length, 0);
    assert.equal(s.container.querySelector('.lpb-captures-empty').textContent, 'No captures yet.');
});

test('opening and closing writes nothing and leaves se_captures unchanged', () => {
    const globals = { se_captures: SEED() };
    const before = JSON.stringify(globals);
    const s = open(globals);
    s.container.querySelector('.se-overlay-close').dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
    assert.equal(JSON.stringify(window.gameState.globalVariables), before);
    assert.equal(syncs, 0);
    assert.equal(ended.length, 1);
    assert.equal(ended[0].success, true);
});

test('a revealing row reads Loading..., then the value, and Could not load when the fetch ends without it', async () => {
    LandingPageBuilderMinigame.secretRetryMs = 2;
    const seed = { lord: { targetId: 'lord', roleLabel: 'Finance intern', address: 'intern@corp.example', kind: 'credential', at: 1 } };
    const node = (s) => s.container.querySelector('.lpb-captures-secret');
    // The served map lacks the capture twice, then has it (its state sync was still on the way)
    let n = 0;
    window.ApiClient = null;
    const s = open({ se_captures: seed }, { captures: { revealSecret: true } });
    assert.equal(node(s).textContent, 'Loading...');
    assert.equal(node(s).dataset.secretState, 'loading');
    const { watchCaptureSecrets } = await import(pathToFileURL(join(dir, 'minigames/capture-log/capture-rows.js')));
    const rowsFor = [{ targetId: 'lord', node: node(s) }];
    const api = { get: async () => (++n < 3 ? { secrets: {} } : { secrets: { lord: 'Sofia2026!' } }) };
    await watchCaptureSecrets(rowsFor, { retryMs: 2, deps: { ApiClient: api, stateSync: null } });
    assert.equal(node(s).textContent, 'Sofia2026!');
    assert.equal(n, 3, 'asked again until served');
    // A fetch that keeps failing says so
    const s2 = open({ se_captures: seed }, { captures: { revealSecret: true } });
    const warn = console.warn; console.warn = () => {};
    await watchCaptureSecrets([{ targetId: 'lord', node: node(s2) }], { retryMs: 2, deps: { ApiClient: { get: async () => { throw new Error('boom'); } }, stateSync: null } });
    console.warn = warn;
    assert.equal(node(s2).textContent, 'Could not load');
    assert.doesNotMatch(s2.container.textContent, /•/);
    LandingPageBuilderMinigame.secretRetryMs = 1500;
});

test('credentials come before footholds, each group oldest first, and the row classes stay', () => {
    const seed = {
        early: { targetId: 'early', roleLabel: 'Reception', kind: 'foothold', host: 'Desk', note: 'a long finding', at: 1 },
        lord: { targetId: 'lord', roleLabel: 'Finance intern', address: 'intern@corp.example', kind: 'credential', secret: 'Spring2024!', at: 2 },
        late: { targetId: 'late', roleLabel: 'Records', kind: 'foothold', host: 'Archive', note: 'another', at: 3 },
        pin: { targetId: 'pin', roleLabel: 'Door PIN', kind: 'pin', secret: '1234', at: 4 }
    };
    const s = open({ se_captures: seed }, { captures: { revealSecret: true } });
    const rows = [...s.container.querySelectorAll('.lpb-captures-row')];
    assert.deepEqual(rows.map((r) => r.dataset.targetId), ['lord', 'pin', 'early', 'late']);
    assert.ok(s.container.querySelector('.lpb-captures-secret'), '.lpb-captures-secret stays');
});

test('the captures list gets a More below cue while it overflows, and it clears at the end', () => {
    const s = open({ se_captures: SEED() }, { captures: { revealSecret: true } });
    const list = s.container.querySelector('.lpb-captures-list');
    const cue = s.container.querySelector('.lpb-captures-more');
    assert.ok(cue, 'the cue is in the view');
    assert.ok(list.classList.contains('pixel-scroll'), 'the themed scrollbar class is on the list');
    assert.equal(cue.textContent, 'More below');
    const size = (scrollHeight, clientHeight, scrollTop) => {
        Object.defineProperty(list, 'scrollHeight', { value: scrollHeight, configurable: true });
        Object.defineProperty(list, 'clientHeight', { value: clientHeight, configurable: true });
        list.scrollTop = scrollTop;
        list.dispatchEvent(new window.Event('scroll'));
    };
    size(600, 200, 0);
    assert.equal(cue.hidden, false, 'content runs past the bottom edge');
    size(600, 200, 400);
    assert.equal(cue.hidden, true, 'scrolled to the end');
    size(150, 200, 0);
    assert.equal(cue.hidden, true, 'nothing to scroll');
});

test('a foothold won on someone whose sign-in was captured first is listed too, and nothing is stored', () => {
    const social = { phishTargets: [{ id: 'lord', role: 'Finance intern', foothold: { host: 'LW-1', note: 'ran the program', earnedBy: 'lord_foothold' } }] };
    const seed = { lord: SEED().lord };
    let s = open({ se_captures: seed }, social);
    assert.equal(rows(s).length, 1, 'not listed before it is won');
    const globals = { se_captures: seed, lord_foothold: true };
    const before = JSON.stringify(globals);
    s = open(globals, social);
    assert.deepEqual(rows(s).map((r) => r.dataset.kind), ['credential', 'foothold']);
    assert.equal(rows(s)[1].querySelector('.lpb-captures-foothold').textContent, 'Foothold on LW-1: ran the program');
    assert.equal(JSON.stringify(globals), before);
    assert.equal(syncs, 0);
});
