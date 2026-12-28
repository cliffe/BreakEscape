// Live fault 9 (LIVEFIX1_BRIEF.md): picking a profile line in test_topic_clues said "Noted: Ash lists one interest on
// the club page.", the sentence just read, and never named the interest. The cell is withheld: the page has no entry
// for it until the server answers the claim, so the browser fell back to the block's own text. Now the line says
// "Noted." at once and names the clue when the server's entry lands (intel_collected from the real grantFact).
// Same harness as osint-dealt-texts.test.mjs (real files in jsdom); the runtime's claim is answered as the server does.
// Run with: bin/test-js test/js/osint-noted-names-clue.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'osint-noted-names-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const files = readdirSync(join(js, 'minigames/osint-browser')).filter((f) => f.endsWith('.js')).map((f) => `minigames/osint-browser/${f}`);
for (const rel of [...files, 'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/global-writer.js', 'systems/social-intel.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
window.stateSync = { sync() {} };
window.addNote = () => {};
const handlers = {};
window.eventDispatcher = {
    on(name, fn) { (handlers[name] ||= []).push(fn); },
    off(name, fn) { handlers[name] = (handlers[name] || []).filter((f) => f !== fn); },
    emit(name, data) { for (const fn of handlers[name] || []) fn(data); }
};
window.MinigameFramework = { currentMinigame: null, endMinigame() {}, startMinigame() { return null; } };
window.ApiClient = { get: async () => ({ texts: { ash_profile: 'Interests: wreck diving.' } }) };

const { OsintBrowserMinigame } = await import(pathToFileURL(join(dir, 'minigames/osint-browser/osint-browser-minigame.js')));
const { grantFact } = await import(pathToFileURL(join(dir, 'systems/social-intel.js')));
const model = await import(pathToFileURL(join(dir, 'minigames/osint-browser/osint-model.js')));

const CELL = 'tc_ash_interests_0';
// The shape test_topic_clues ships: a profile block whose text the server fills, its cell withheld (skeleton only)
function setup() {
    const social = {
        people: [{ id: 'ash', name: 'Ash' }],
        intelFacts: {},
        deduction: { skeleton: { [CELL]: { suspect: 'ash', topic: 'interests' } } },
        osint: {
            title: 'Case pack',
            sites: [{ id: 'coastclub', name: 'Coast Club', url: 'coastclub.example', type: 'social',
                profiles: [{ person: 'ash', name: 'Ash', handle: '@ash_coastclub',
                    blocks: [{ id: 'ash_profile', text: '', dealtText: true, fact: CELL }], posts: [] }] }]
        }
    };
    window.gameState = { globalVariables: { [model.STATE_KEY]: { visited: ['coastclub', 'coastclub.ash'], at: 'coastclub.ash' } } };
    window.gameScenario = { social };
    const claims = [];
    window.deductionRuntime = {
        claimFor: () => ({ via: 'osint', id: 'ash_profile' }),
        claimCell: (id) => { claims.push(id); }
    };
    return { social, claims };
}

// What the runtime does when the server earns the cell: store the entry, then grant through the real grantFact
function land(social, entry) {
    social.intelFacts[CELL] = entry;
    return grantFact(CELL, { scenario: window.gameScenario, source: 'osint' });
}

const settle = () => new Promise((r) => setTimeout(r, 0));
function open() {
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const scene = new OsintBrowserMinigame(container, { launcherId: 'laptop_app_my_osint' });
    scene._sceneType = 'osint-browser';
    window.MinigameFramework.currentMinigame = scene;
    scene.init();
    scene.start();
    return scene;
}

test('a withheld cell: "Noted" at once, then the clue by name when the server answers', async () => {
    const { social, claims } = setup();
    const s = open();
    await settle();
    s.go?.('coastclub.ash');
    await settle();
    const btn = s.container.querySelector('.ob-block[data-id="ash_profile"]');
    assert.ok(btn, `profile block is selectable: ${s.container.textContent}`);
    assert.ok(btn.textContent.includes('wreck diving'), 'the page names the interest');
    btn.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
    assert.deepEqual(claims, [CELL]);
    const line = () => s.live.textContent;
    assert.ok(!line().includes('Interests: wreck diving'), `not the block's own sentence: ${line()}`);
    assert.ok(line().startsWith('Noted'), line());

    assert.equal(land(social, { subject: 'ash', label: 'Wreck diving', text: 'Dives on old wrecks.' }).granted, true);
    assert.equal(line(), 'Noted: Ash: Dives on old wrecks.');
    assert.ok(s.container.textContent.includes('Noted: Ash: Dives on old wrecks.'), 'the inline line under the block too');
});

test('a fact already on the page reads as before', async () => {
    const { social } = setup();
    social.intelFacts.plain = { subject: 'ash', text: 'Ash keeps a boat.' };
    social.osint.sites[0].profiles[0].blocks.push({ id: 'ash_boat', text: 'Boat for sale.', fact: 'plain' });
    const s = open();
    await settle();
    s.selectBlock({ id: 'ash_boat', text: 'Boat for sale.', fact: 'plain' });
    assert.equal(s.live.textContent, 'Noted: Ash keeps a boat.');
});

test('case pack: noting a line opens the next person with one, says "Noted" once, then the list', async () => {
    const { social } = setup();
    social.deduction.topicClues = {};
    const profile = (id) => ({ person: id, name: id, blocks: [{ id: `${id}_profile`, text: `About ${id}.`, fact: `tc_${id}_interests_0` }], posts: [] });
    social.osint.sites[0].profiles = ['ash', 'bram', 'cole'].map(profile);
    for (const id of ['bram', 'cole']) social.deduction.skeleton[`tc_${id}_interests_0`] = { suspect: id, topic: 'interests' };
    window.gameState.globalVariables[model.STATE_KEY] = { visited: ['coastclub', 'coastclub.bram'], at: 'coastclub.bram' };
    const scene = open();
    await settle();
    const lines = () => [...scene.main.querySelectorAll('.ob-feedback-text')].map((e) => e.textContent);
    const tap = (id) => scene.main.querySelector(`.ob-block[data-id="${id}_profile"]`).click();

    tap('bram');
    assert.equal(model.keyOf(scene.place), 'coastclub.cole');
    assert.equal(lines().length, 1);
    assert.match(lines()[0], /^Noted/);

    tap('cole');
    assert.equal(model.keyOf(scene.place), 'coastclub.ash', 'wraps to the person still to note');
    tap('ash');
    assert.equal(model.keyOf(scene.place), 'coastclub', 'back to the list after the last');
    assert.equal(lines().length, 1);

    scene.go('coastclub.bram');
    assert.equal(model.keyOf(scene.place), 'coastclub.bram', 'any person still opens by hand');
    assert.equal(scene.main.querySelector('.ob-carried'), null);
});
