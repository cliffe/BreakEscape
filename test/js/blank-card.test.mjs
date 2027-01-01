// EH1 blank cards: the card window, its starter registration and the capture client's repeat and
// flawed-card handling. Run with: bin/test-js test/js/blank-card.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'blank-card-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/blank-card/blank-card-minigame.js',
    'systems/minigame-registry.js', 'systems/exercise-station-starter.js', 'systems/global-writer.js',
    'systems/capture-client.js', 'systems/captures.js',
    'minigames/framework/minigame-manager.js', 'minigames/framework/base-minigame.js',
    'minigames/framework/social-overlay.js', 'utils/display-dashes.js', 'utils/scroll-cue.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js',
    'minigames/network-view/view-texts.js'
]) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {};
console.warn = () => {};
console.error = () => {};
window.eventDispatcher = { emit() {} };
window.pauseKeyboardInput = () => {};
window.resumeKeyboardInput = () => {};

const load = (rel) => import(pathToFileURL(join(dir, rel)).href);
const { MinigameFramework: FW } = await load('minigames/framework/minigame-manager.js');
const { BlankCardMinigame, applyMadeCard, blankCardTrayRule, TEXT } = await load('minigames/blank-card/blank-card-minigame.js');
const registry = await load('systems/minigame-registry.js');
const { installCaptureClient } = await load('systems/capture-client.js');
window.MinigameFramework = FW;
FW.init({ input: { mouse: { enabled: true }, keyboard: { enabled: true } } });
FW.registerScene('blank-card', BlankCardMinigame);

const VERSIONS = [{ id: 'a', label: 'Page A' }, { id: 'b', label: 'Page B' }, { id: 'c', label: 'Page C' }, { id: 'd', label: 'Page D' }];
const listing = (patch = {}) => ({
    success: true, blankHeld: 2, canPrint: false, canGive: false, versions: VERSIONS.slice(0, 3),
    members: [
        { id: 'm1', name: '<b>Ada</b>', state: 'ready' },
        { id: 'm2', name: 'Bea', state: 'held' },
        { id: 'm3', name: 'Cy', state: 'waiting' },
        { id: 'm4', name: 'Di', state: 'spent' },
        { id: 'm5', name: 'Ed', state: 'flawed', flaw: 'The address was wrong.' }
    ],
    ...patch
});

async function open(data, { mode, post } = {}) {
    document.body.innerHTML = '<div id="mg"></div>';
    const sent = [];
    const api = {
        get: async () => data,
        post: async (path, body) => { sent.push([path, body]); return post(body); }
    };
    const scene = new BlankCardMinigame(document.getElementById('mg'), { mode, deps: { api } });
    scene.init();
    scene.start();
    await scene.ready;
    return { scene, sent, c: document.getElementById('mg') };
}
const click = (node) => node.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const member = (scene, id) => scene.memberButtons.find((b) => b.dataset.id === id);
const page = (scene, id) => scene.versionButtons.find((b) => b.dataset.id === id);

test('the registry opens the window for a held blank', () => {
    assert.equal(registry.hasMinigameStarter('blank_card'), true);
    let got = null;
    window.startBlankCard = (obj, options) => { got = obj.scenarioData.type; };
    registry.startRegisteredMinigame('blank_card', {}, {});
    assert.equal(got, 'blank_card');
});

test('states are words, names are text, and only ready and flawed can be picked', async () => {
    const { scene, c } = await open(listing());
    assert.equal(c.querySelector('b'), null);
    assert.equal(member(scene, 'm1').textContent, '<b>Ada</b>');
    assert.equal(member(scene, 'm2').textContent, 'Beamade');
    assert.equal(member(scene, 'm3').textContent, 'Cyout');
    assert.equal(member(scene, 'm4').textContent, 'Discanned');
    assert.equal(member(scene, 'm5').textContent, 'EdflawedThe address was wrong.');
    assert.deepEqual(scene.memberButtons.map((b) => b.disabled), [false, true, true, true, false]);
});

test('the blank item\'s own name is used when there are none left, singular names made plural', async () => {
    const own = await open(listing({ blankHeld: 0, blankName: 'QR code scam', noBlankLine: 'Ask Sam.' }));
    assert.equal(own.scene.statusEl.textContent, 'You have no QR code scams left. Ask Sam.');
    const same = await open(listing({ blankHeld: 0, blankName: 'Blank Card' }));
    assert.equal(same.scene.statusEl.textContent, TEXT.noBlank);
    const { printCardsText, ownBlankPlural, PRINT_CARDS_TEXT } = await load('minigames/network-view/view-texts.js');
    assert.equal(printCardsText(undefined), PRINT_CARDS_TEXT);
    assert.equal(printCardsText('Blank card'), PRINT_CARDS_TEXT);
    assert.equal(printCardsText('Blank flyer'), 'You can print blank flyers at it.');
    assert.deepEqual(['Entry pass', 'Ticket stub box', 'Lucky penny'].map(ownBlankPlural), ['entry passes', 'ticket stub boxes', 'lucky pennies']);
});

test('nothing is preselected and confirm needs a name and a page', async () => {
    const { scene } = await open(listing({ versions: VERSIONS }));
    assert.equal(scene.versionButtons.length, 3);
    assert.equal([...scene.memberButtons, ...scene.versionButtons].filter((b) => b.getAttribute('aria-pressed') === 'true').length, 0);
    assert.equal(scene.confirmButton.disabled, true);
    click(member(scene, 'm1'));
    assert.equal(scene.confirmButton.disabled, true);
    click(page(scene, 'b'));
    assert.equal(scene.confirmButton.disabled, false);
});

test('writing sends one request, shows the card and takes the last blank off the tray', async () => {
    const calls = [];
    const blank = { scenarioData: { id: 'blank1' } };
    window.inventory = { items: [blank] };
    window.showServerItem = (item) => calls.push(['add', item.id]);
    window.removeFromInventory = (item) => calls.push(['remove', item.scenarioData.id]);
    window.gameAlert = (msg) => calls.push(['alert', msg]);
    const { scene, sent } = await open(listing({ versions: [VERSIONS[0]] }), {
        post: () => ({ success: true, added: [{ id: 'card1' }], removed: ['blank1'], blanksLeft: 0 })
    });
    click(member(scene, 'm1'));
    click(scene.confirmButton);
    click(scene.confirmButton);
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(sent, [['/writable_cards', { mode: 'write', member: 'm1' }]]);
    assert.deepEqual(calls, [['add', 'card1'], ['remove', 'blank1'], ['alert', TEXT.done.replace('{name}', '<b>Ada</b>')]]);
});

test('the tray keeps the blank while the server still holds one, and an old copy is hidden', () => {
    const old = { scenarioData: { id: 'card1' }, active: true, setVisible(v) { this.visible = v; } };
    let removed = 0;
    applyMadeCard({ added: [{ id: 'card1' }], removed: ['blank1'], blanksLeft: 1 }, {
        rooms: { r: { objects: { x: old } } },
        inventory: { items: [{ scenarioData: { id: 'blank1' } }] },
        removeFromInventory: () => removed++
    });
    assert.equal(removed, 0);
    assert.equal(old.active, false);
    assert.equal(old.visible, false);
});

test('a refusal shows the server reason and confirm works again', async () => {
    const { scene } = await open(listing({ versions: [], canGive: true }), {
        mode: 'give',
        post: () => { const e = new Error('x'); e.body = { error: 'You still have a card you were given.' }; throw e; }
    });
    click(member(scene, 'm1'));
    await scene.make();
    assert.equal(scene.statusEl.textContent, 'You still have a card you were given.');
    assert.equal(scene.confirmButton.disabled, false);
});

test('give mode while a given card is held: says so up front and cannot confirm', async () => {
    const { scene } = await open(listing({ versions: [] }), { mode: 'give' });
    assert.match(scene.statusEl.textContent, /still have a card you were given/);
    click(member(scene, 'm1'));
    assert.equal(scene.confirmButton.disabled, true);
});

test('with no blank: print when a printer works, otherwise say so', async () => {
    const printing = await open(listing({ blankHeld: 0, canPrint: true }));
    assert.equal(printing.scene.mode, 'print');
    assert.equal(printing.scene.confirmButton.textContent, TEXT.confirm.print);
    const none = await open(listing({ blankHeld: 0 }));
    click(member(none.scene, 'm1'));
    click(page(none.scene, 'a'));
    assert.equal(none.scene.confirmButton.disabled, true);
    assert.equal(none.scene.statusEl.textContent, TEXT.noBlank);
    const where = await open(listing({ blankHeld: 0, noBlankLine: 'The desk keeps <b>spares</b>.' }));
    click(member(where.scene, 'm1'));
    assert.equal(where.scene.statusEl.textContent, `${TEXT.noBlank} The desk keeps <b>spares</b>.`);
});

test('the tray counts a stack of blanks and marks a written card with its member initial', () => {
    const blank = { scenarioData: { id: 'b', type: 'blank_card' } };
    const w = { gameScenario: { playerInventory: [{ id: 'b' }, { id: 'b' }, { id: 'other' }] } };
    assert.deepEqual(blankCardTrayRule(blank, w), { badge: 2 });
    applyMadeCard({ added: [], removed: ['b'], blanksLeft: 1 }, w);
    assert.equal(blankCardTrayRule(blank, w), null, 'one blank needs no count');
    assert.deepEqual(blankCardTrayRule({ scenarioData: { id: 'c', type: 'qr_card', writtenFor: 'ada' } }, w), { mark: 'A' });
    assert.equal(blankCardTrayRule({ scenarioData: { id: 'c', type: 'qr_card' } }, w), null);
});

test('extra blanks: the tray counts each id, and a used extra leaves while other blanks stay', () => {
    const main = { scenarioData: { id: 'b', type: 'blank_card' } };
    const extra = { scenarioData: { id: 'x1', type: 'blank_card' } };
    const gone = [];
    const w = {
        inventory: { items: [main, extra] },
        removeFromInventory: (i) => gone.push(i.scenarioData.id),
        refreshInventoryTray: () => {}
    };
    applyMadeCard({ added: [], removed: ['b'], blanksLeft: 3, blankCounts: { b: 2, x1: 1 } }, w);
    assert.deepEqual(gone, [], 'the main stack still holds two');
    assert.deepEqual(blankCardTrayRule(main, w), { badge: 2 }, 'the main stack counts its own id only');
    assert.equal(blankCardTrayRule(extra, w), null, 'one extra needs no count');
    applyMadeCard({ added: [], removed: ['x1'], blanksLeft: 2, blankCounts: { b: 2 } }, w);
    assert.deepEqual(gone, ['x1'], 'the used extra leaves the tray although blanks remain');
});

test('a repeat capture is sent only for a scenario that asks, and a flawed card is a notice', () => {
    let part;
    let syncs = 0;
    const alerts = [];
    window.gameState = { globalVariables: {} };
    window.gameAlert = (...args) => alerts.push(args);
    const client = installCaptureClient({ sync: () => syncs++, registerPart: (n, p) => { part = p; } });
    const input = { targetId: 't1', kind: 'credential', address: 'a.test' };

    window.gameScenario = {};
    assert.equal(client.submitCapture(input), true);
    part.onAnswer({ captures: { t1: { ...input, at: 1 } } });
    assert.equal(client.submitCapture(input), false);
    assert.equal(part.build(), undefined);

    window.gameScenario = { captureRecheck: true };
    assert.equal(client.submitCapture(input), false);
    assert.equal(part.build().length, 1);
    assert.equal(syncs, 2);
    const kept = JSON.stringify(window.gameState.globalVariables);
    part.onAnswer({ capturesRefused: { t1: 'no_card' } });
    assert.equal(JSON.stringify(window.gameState.globalVariables), kept);

    window.blankCardsHeld = 2;
    client.submitCapture(input);
    part.onAnswer({ capturesFlawed: { t1: 'The address was wrong.' } });
    assert.equal(alerts.length, 1);
    assert.match(alerts[0][0], /card was at fault.*make another/);
    assert.equal(alerts[0][1], 'info');
    assert.equal(part.build(), undefined);

    // No blanks left: the notice doesn't offer a card the player can't make
    window.blankCardsHeld = 0;
    client.submitCapture(input);
    part.onAnswer({ capturesFlawed: { t1: 'The address was wrong.' } });
    assert.match(alerts[1][0], /need another blank/);
    assert.doesNotMatch(alerts[1][0], /can make another/);
});

test('Catches holds a row only for a card that worked, and capture_confirmed waits for the server', () => {
    let part;
    const events = [];
    window.gameState = { globalVariables: {} };
    window.gameScenario = { captureRecheck: true };
    window.gameAlert = () => {};
    window.eventDispatcher = { emit: (name) => { if (name.startsWith('capture_confirmed:')) events.push(name); } };
    const client = installCaptureClient({ sync: () => {}, registerPart: (n, p) => { part = p; } });
    const input = { targetId: 't1', kind: 'credential', address: 'a.test' };
    const rows = () => Object.keys(window.gameState.globalVariables.se_captures || {});
    const entry = { ...input, at: 1 };

    client.submitCapture(input);
    assert.deepEqual(events, [], 'nothing before the answer');
    part.onAnswer({ captures: { t1: entry }, capturesFlawed: { t1: 'The address was wrong.' } });
    assert.deepEqual(rows(), []);
    assert.deepEqual(events, []);
    assert.equal(part.build(), undefined);

    assert.equal(client.submitCapture(input), true);
    part.onAnswer({ captures: { t1: entry } });
    assert.deepEqual(rows(), ['t1']);
    assert.deepEqual(events, ['capture_confirmed:t1']);
    part.onAnswer({ captures: { t1: entry } });
    assert.equal(events.length, 1, 'an answer already taken is not announced again');

    client.submitCapture({ ...input, targetId: 't2' });
    part.onAnswer({ capturesRefused: { t2: 'no_card' } });
    assert.deepEqual(rows(), ['t1']);
    assert.equal(events.length, 1);
    delete window.eventDispatcher;
});

test('each page shows its own address and lines as text', async () => {
    const versions = [{ id: 'a', label: 'Page 1', address: 'a.example', lines: ['Name', '<i>Password</i>'] }, { id: 'b', label: 'Page 2' }];
    const { scene } = await open(listing({ versions }));
    const [one, two] = scene.versionButtons;
    assert.equal(one.querySelector('.bc-address').textContent, 'a.example');
    assert.deepEqual([...one.querySelectorAll('.bc-line')].map((n) => n.textContent), ['Name', '<i>Password</i>']);
    assert.equal(one.querySelector('i'), null);
    assert.equal(two.querySelector('.bc-line'), null);
});

test('a grey button says why: name, then page, then nothing', async () => {
    const { scene } = await open(listing());
    assert.equal(scene.statusEl.textContent, TEXT.chooseName);
    click(member(scene, 'm1'));
    assert.equal(scene.statusEl.textContent, TEXT.choosePage);
    click(page(scene, 'a'));
    assert.equal(scene.statusEl.textContent, '');
    assert.equal(scene.confirmButton.disabled, false);
});

test('print with no working printer says the laptop has none', async () => {
    const { scene } = await open(listing({ blankHeld: 0 }), { mode: 'print' });
    assert.equal(scene.statusEl.textContent, 'Your laptop has no printer it can use.');
    click(member(scene, 'm1'));
    click(page(scene, 'a'));
    assert.equal(scene.confirmButton.disabled, true);
});

test('a short screen: MORE BELOW while pages are out of view, the pages inside the scroller', async () => {
    window.matchMedia = () => ({ matches: true });
    const proto = window.HTMLElement.prototype;
    Object.defineProperty(proto, 'scrollHeight', { configurable: true, get() { return this.classList.contains('bc-stage') ? 506 : 0; } });
    Object.defineProperty(proto, 'clientHeight', { configurable: true, get() { return this.classList.contains('bc-stage') ? 180 : 0; } });
    try {
        const { scene } = await open(listing());
        const cue = scene.stageEl.querySelector(':scope > .scroll-cue-below');
        assert.equal(cue?.style.display, 'block');
        assert.equal(cue.style.visibility, 'visible');
        assert.ok(scene.stageEl.querySelector('.bc-lists > .bc-pages'));
    } finally {
        delete proto.scrollHeight;
        delete proto.clientHeight;
        delete window.matchMedia;
    }
});

// The lodge's Page maker is an app of kind 'blank-card'
for (const kind of ['page-builder', 'blank-card']) test(`a held blank offers the laptop page maker (${kind}); pressing it opens the laptop at that app`, async () => {
    const BUILDER = { id: 'app_pages', name: 'Page maker', laptopApp: { kind } };
    const laptop = { scenarioData: { id: 'lap', laptopDesktop: true, contents: [BUILDER] } };
    const starts = [];
    window.inventory = { items: [laptop] };
    window.laptopApps = { visible: (app) => app.id === 'app_pages' };
    window.startContainerMinigame = (...a) => starts.push(a);
    try {
        // No member met yet: the plain reason stays, the button sits beside it
        const { scene, c } = await open(listing({ members: [] }));
        assert.equal(scene.statusEl.textContent, TEXT.noNames);
        const button = c.querySelector('.bc-page-maker');
        assert.equal(button?.textContent, 'Open the page maker');
        click(button);
        assert.equal(starts.length, 1);
        assert.equal(starts[0][0], laptop);
        assert.equal(starts[0][3], true, 'as a desktop');
        assert.deepEqual(starts[0][5], { openApp: 'app_pages' });
        // Not shown when the app is not on the desktop yet, with no laptop, or outside write mode
        window.laptopApps.visible = () => false;
        assert.equal((await open(listing())).c.querySelector('.bc-page-maker'), null);
        window.laptopApps.visible = () => true;
        window.inventory = { items: [] };
        assert.equal((await open(listing())).c.querySelector('.bc-page-maker'), null);
        window.inventory = { items: [laptop] };
        assert.equal((await open(listing(), { mode: 'give' })).c.querySelector('.bc-page-maker'), null);
    } finally {
        delete window.inventory;
        delete window.laptopApps;
        delete window.startContainerMinigame;
    }
});
