// The laptop's Notebook app (laptop-notebook.js): progress lines, hostile names kept as text,
// wrong and right picks, a mission with no questions (404), and the new-question badge.
// Run with: node test/js/laptop-notebook.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { JSDOM } = require('jsdom');
const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'notebook-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
const put = (rel, body) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), body); };
const copy = (rel) => put(rel, readFileSync(join(src, rel), 'utf8'));
['minigames/container/laptop-notebook.js', 'minigames/container/container-item-image.js', 'minigames/framework/base-minigame.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'systems/laptop-badges.js', 'utils/scroll-cue.js',
    'minigames/network-view/ops-model.js', 'minigames/network-view/attack-words.js', 'minigames/network-view/attack-fit.js'].forEach(copy);
// What the picture helper imports, copied as found
for (const rel of ['minigames/container/container-item-image.js']) {
    for (const m of readFileSync(join(src, rel), 'utf8').matchAll(/^import [^'"]*['"](\.[^'"]+)['"]/gm)) copy(join(dirname(rel), m[1]));
}
put('api-client.js', 'export const ApiClient = { get: (...a) => window.__api.get(...a), post: (...a) => window.__api.post(...a), network: () => window.__api.network() };');
put('minigames/framework/minigame-manager.js', `
export const MinigameFramework = { mainGameScene: {}, scenes: {}, registerScene(t, C) { this.scenes[t] = C; },
    startMinigame(type, _c, params) { this.started = { type, params }; } };`);

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const url = (rel) => pathToFileURL(join(dir, rel)).href;
const nb = await import(url('minigames/container/laptop-notebook.js'));
const badges = await import(url('systems/laptop-badges.js'));
const { MinigameFramework } = await import(url('minigames/framework/minigame-manager.js'));

const HOSTILE = '<img src=x onerror="window.pwned=1">';
const card = (key, extra = {}) => ({ scenarioData: { type: 'technique_card', id: `card_${key}`, technique_card: key, name: `Technique: ${key}`, observations: `About ${key}.`, ...extra } });
const notFound = () => Promise.reject(Object.assign(new Error('nf'), { status: 404 }));
const tick = () => new Promise((r) => setTimeout(r, 0));
let game = 0;

async function open({ items = [], techniques = {}, deductions = [], post } = {}) {
    nb.resetForTests(); badges.resetForTests();
    window.breakEscapeConfig = { gameId: ++game };
    Object.defineProperty(window, "localStorage", { value: undefined, configurable: true });
    window.inventory = { items: [...items] };
    window.applyInventoryDelta = ({ added }) => added.forEach((d) => window.inventory.items.push({ scenarioData: d }));
    window.sounds = [];
    window.playUISound = (s) => window.sounds.push(s);
    window.__api = {
        gets: 0,
        network: async () => ({ footholds: [], techniques }),
        get: async () => { window.__api.gets++; return typeof deductions === 'function' ? deductions() : { success: true, deductions }; },
        post
    };
    document.body.textContent = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const scene = new (MinigameFramework.scenes['laptop-notebook'])(container, {});
    scene.init(); scene.start();
    await tick(); await tick();
    return { scene, container, all: (s) => Array.from(container.querySelectorAll(s)).map((n) => n.textContent) };
}

test('progress lines say what the server sent', () => {
    const p = nb.progressText;
    assert.equal(p(null), null);
    assert.equal(p({ worksOn: { class: 'weak_auth' } }), null);
    assert.equal(p({ worksOn: { class: 'talk' }, knackAt: 2, machines: [] }), 'For talking to people');
    assert.equal(p({ knackAt: 2, machines: [], knack: false }), 'Not used on a network yet');
    assert.equal(p({ knackAt: 2, machines: [{}], knack: false }), "Worked on 1 machine. One more machine and you'll have the knack.");
    assert.equal(p({ knackAt: 4, machines: [{}, {}], knack: false }), "Worked on 2 machines. 2 more machines and you'll have the knack.");
    assert.equal(p({ knack: true, knackAt: 2 }), 'You have the knack: a check now settles what this fits.');
});

test('empty, then held cards with progress; no machine is named', async () => {
    const empty = await open();
    assert.deepEqual(empty.all('.nb-empty'), [nb.EMPTY_TEXT]);
    const v = await open({ items: [card('a'), card('a'), card('b')], techniques: {
        a: { name: 'Alpha', worksOn: { class: 'weak_auth' }, knackAt: 2, knack: false, machines: [{ hostId: 'h', name: 'Secret box' }] },
        b: { name: 'Beta', worksOn: { class: 'talk' } } } });
    assert.deepEqual(v.all('.nb-tech-name'), ['Alpha', 'Beta']);
    assert.deepEqual(v.all('.nb-tech-line'), ['About a.', 'About b.']);
    assert.equal(v.all('.nb-tech-progress')[1], 'For talking to people');
    assert.ok(!v.container.textContent.includes('Secret box'));
});

test('each technique shows its own picture; a talk technique has no counter', async () => {
    const v = await open({ items: [
        card('a', { sprite: 'tech_a' }), card('b', { sprite: 'tech_b' })], techniques: {
        a: { name: 'Alpha', worksOn: { class: 'weak_auth' }, knackAt: 2, knack: false, machines: [{ name: 'One' }] },
        b: { name: 'Beta', worksOn: { class: 'talk' }, knackAt: 2, knack: false, machines: [{ name: 'One' }] } } });
    const pics = Array.from(v.container.querySelectorAll('.nb-tech img')).map((n) => n.getAttribute('src'));
    assert.equal(pics.length, 2);
    assert.notEqual(pics[0], pics[1]);
    const lines = v.all('.nb-tech-progress');
    assert.match(lines[0], /1 machine/);
    assert.equal(lines[1], 'For talking to people');
});

test('hostile names and questions stay text', async () => {
    const v = await open({ items: [card('a', { name: HOSTILE, observations: HOSTILE })],
        deductions: [{ id: 'q', prompt: HOSTILE, solved: false, options: [{ id: 'o', label: HOSTILE }] }] });
    assert.equal(v.container.querySelectorAll('img[src="x"]').length, 0);
    assert.deepEqual(v.all('.nb-prompt'), [HOSTILE]);
    assert.ok(v.all('.nb-option')[0].includes(HOSTILE));
});

test('a wrong pick keeps the question open; the right one adds the card', async () => {
    const posts = [];
    const questions = [{ id: 'q', prompt: 'What?', solved: false, options: [{ id: 'no', label: 'No' }, { id: 'yes', label: 'Yes' }] },
        { id: 'done', prompt: 'Old', solved: true, options: [] }];
    let solved = false;
    const v = await open({ deductions: () => ({ deductions: solved ? [] : questions }), post: async (path, body) => {
        posts.push([path, body]);
        if (body.pick === 'no') throw Object.assign(new Error('x'), { status: 422, body: { reason: 'wrong_pick', error: "That doesn't fit what you've read." } });
        solved = true;
        return { success: true, known: false, added: [card('z').scenarioData] };
    } });
    assert.deepEqual(v.all('.nb-prompt'), ['What?']);
    v.container.querySelectorAll('.nb-option')[0].click();
    await tick(); await tick();
    assert.deepEqual(v.all('.nb-wrong span:last-child'), ["That doesn't fit what you've read."]);
    assert.equal(v.container.querySelectorAll('.nb-option:not(:disabled)').length, 2);
    v.container.querySelectorAll('.nb-option')[1].click();
    await tick(); await tick();
    assert.deepEqual(posts[1], ['/technique_deduction', { id: 'q', pick: 'yes' }]);
    assert.deepEqual(v.all('.nb-prompt'), []);
    assert.deepEqual(v.all('.nb-tech-name'), ['Technique: zNew']);
    assert.deepEqual(window.sounds, ['item']);
});

test('replies: a wrong one sits by the open question; the right one stays with the card until closed', async () => {
    const questions = [{ id: 'q', prompt: 'What?', solved: false, options: [{ id: 'no', label: 'No' }, { id: 'yes', label: 'Yes' }] }];
    let solved = false;
    const v = await open({ deductions: () => ({ deductions: solved ? [] : questions }), post: async (path, body) => {
        if (body.pick === 'no') throw Object.assign(new Error('x'), { status: 422, body: { error: 'No fit.', reply: HOSTILE } });
        solved = true;
        return { success: true, added: [card('z').scenarioData], reply: 'Because of the rota.' };
    } });
    v.container.querySelectorAll('.nb-option')[0].click();
    await tick(); await tick();
    assert.deepEqual(v.all('.nb-wrong span:last-child'), [HOSTILE]);
    assert.equal(v.container.querySelectorAll('img[src="x"]').length, 0);
    assert.deepEqual(v.all('.nb-prompt'), ['What?']);
    assert.equal(v.container.querySelector('.nb-learned'), null);
    v.container.querySelectorAll('.nb-option')[1].click();
    await tick(); await tick(); await tick();
    assert.deepEqual(v.all('.nb-prompt'), []);
    assert.deepEqual(v.all('.nb-learned-text span'), ['Technique: z', 'Because of the rota.']);
    v.scene.redraw();
    assert.equal(v.all('.nb-learned').length, 1);
    v.container.querySelector('.nb-learned-close').click();
    assert.equal(v.container.querySelector('.nb-learned'), null);
});

test('where to look again: its own line under a wrong reply, as text', async () => {
    const questions = [{ id: 'q', prompt: 'What?', solved: false, options: [{ id: 'no', label: 'No' }, { id: 'yes', label: 'Yes' }] }];
    let look = HOSTILE;
    let solved = false;
    const v = await open({ deductions: () => ({ deductions: solved ? [] : questions }), post: async (path, body) => {
        if (body.pick === 'no') throw Object.assign(new Error('x'), { status: 422, body: { error: 'No fit.', reply: 'Not that.', lookAgain: look } });
        solved = true;
        return { success: true, added: [card('z').scenarioData], lookAgain: 'Never shown' };
    } });
    const pick = async (i) => { v.container.querySelectorAll('.nb-option')[i].click(); await tick(); await tick(); await tick(); };
    assert.equal(v.container.querySelector('.nb-look'), null);
    await pick(0);
    assert.deepEqual(v.all('.nb-look'), [HOSTILE]);
    assert.equal(v.container.querySelector('.nb-look').parentNode.firstChild.textContent, 'Not that.');
    assert.equal(v.container.querySelectorAll('img[src="x"]').length, 0);
    look = '   ';
    await pick(0);
    assert.equal(v.container.querySelector('.nb-look'), null);
    await pick(1);
    assert.ok(!v.container.textContent.includes('Never shown'));
});

test('404: no section, no console error, asked once', async () => {
    const errors = [];
    const real = console.error;
    console.error = (...a) => errors.push(a);
    const v = await open({ deductions: notFound });
    assert.equal(v.container.querySelector('.nb-work'), null);
    assert.deepEqual(await nb.openQuestions(), []);
    assert.equal(window.__api.gets, 1);
    console.error = real;
    assert.deepEqual(errors, []);
});

test('available: false: no section, asked once', async () => {
    const v = await open({ deductions: () => Promise.resolve({ success: true, available: false, deductions: [] }) });
    assert.equal(v.container.querySelector('.nb-work'), null);
    assert.deepEqual(await nb.openQuestions(), []);
    assert.equal(window.__api.gets, 1);
});

test('a new question raises the badge once, only with a laptop desktop held', async () => {
    const v = await open({ deductions: [{ id: 'q', prompt: 'p', options: [] }] });
    v.scene.cleanup();
    window.laptopNotebook = { openQuestions: nb.openQuestions };
    assert.equal(await badges.noteQuestions(window), 0);
    window.inventory.items.push({ scenarioData: { type: 'laptop', laptopDesktop: true } });
    assert.equal(await badges.noteQuestions(window), 1);
    assert.equal(badges.count('techniques', window), 1);
    assert.ok(badges.newsFor('question', window).seq > badges.arrivedAt('techniques', window));
    assert.equal(await badges.noteQuestions(window), 0);
});

test('open() starts the scene', () => {
    assert.equal(nb.openNotebook(), true);
    assert.equal(MinigameFramework.started.type, 'laptop-notebook');
});

// Stage 3b: the branching Techniques page
const row = (cls, extra = {}) => ({ name: cls, summary: `Does ${cls}.`, worksOn: { class: cls }, knackAt: 2, knack: false, machines: [], ...extra });
const branches = (v) => v.all('.nb-branch-name');

test('techniques branch by what they work on: machines by class, people apart', async () => {
    const v = await open({ items: [card('a'), card('b'), card('c'), card('t')], techniques: {
        a: row('weak_auth'), b: row('default_creds'), c: row('weak_auth'), t: row('talk') } });
    assert.deepEqual(branches(v), ['On machines', 'With people']);
    const machines = v.container.querySelector('.nb-branch-machines');
    assert.deepEqual(Array.from(machines.querySelectorAll('.nb-class-name')).map((n) => n.textContent), ['Weak passwords allowed', 'Factory password still set']);
    assert.deepEqual(Array.from(machines.querySelectorAll('.nb-tech-name')).map((n) => n.textContent), ['weak_auth', 'weak_auth', 'default_creds']);
    const people = v.container.querySelector('.nb-branch-people');
    assert.deepEqual(Array.from(people.querySelectorAll('.nb-tech-name')).map((n) => n.textContent), ['talk']);
    // What each does, said once: the card's line, never the branch's words again
    assert.deepEqual(Array.from(people.querySelectorAll('.nb-tech-line')).map((n) => n.textContent), ['Does talk.']);
    assert.equal(v.all('.nb-tree-note').length, 1);
    assert.equal(v.all('.nb-tree-note')[0], nb.TREE_NOTE);
});

test('no empty branch: talk only, or machines only', async () => {
    const talk = await open({ items: [card('t'), card('u')], techniques: { t: row('talk'), u: row('talk') } });
    assert.deepEqual(branches(talk), ['With people']);
    assert.equal(talk.container.querySelector('.nb-key'), null);
    const mach = await open({ items: [card('a'), card('b')], techniques: { a: row('weak_auth'), b: row('unpatched') } });
    assert.deepEqual(branches(mach), ['On machines']);
    assert.ok(mach.container.querySelector('.nb-key'));
});

test('pips: one box per machine the knack needs, filled as worked; the star once the knack is had', async () => {
    const v = await open({ items: [card('a'), card('b'), card('t')], techniques: {
        a: row('weak_auth', { machines: [{ name: 'Secret box' }] }),
        b: row('unpatched', { knack: true, machines: [{}, {}] }),
        t: row('talk') } });
    const [a, b] = Array.from(v.container.querySelectorAll('.nb-pips'));
    assert.equal(a.querySelectorAll('.nb-pip').length, 2);
    assert.equal(a.querySelectorAll('.nb-pip.on').length, 1);
    assert.equal(a.querySelector('.nb-star'), null);
    assert.equal(a.getAttribute('aria-label'), nb.progressText(row('weak_auth', { machines: [{}] })));
    assert.equal(b.querySelectorAll('.nb-pip.on').length, 2);
    assert.ok(b.querySelector('.nb-star'));
    assert.equal(v.container.querySelector('.nb-branch-people .nb-pips'), null);
    assert.ok(!v.container.textContent.includes('Secret box'));
});

test('one technique: a single branch with no fork and no lone class twig', async () => {
    const v = await open({ items: [card('a')], techniques: { a: row('weak_auth') } });
    const tree = v.container.querySelector('.nb-tree');
    assert.ok(tree.classList.contains('nb-one-branch'));
    assert.deepEqual(branches(v), ['On machines']);
    assert.equal(v.container.querySelector('.nb-class-name'), null);
    assert.deepEqual(v.all('.nb-tech-name'), ['weak_auth']);
});

test('tabs: Techniques first; Working it out only when a question is open', async () => {
    const none = await open({ items: [card('a')], techniques: { a: row('weak_auth') } });
    assert.equal(none.container.querySelector('.nb-tab'), null);
    const v = await open({ items: [card('a')], techniques: { a: row('weak_auth') },
        deductions: [{ id: 'q', prompt: 'p', options: [{ id: 'o', label: 'l' }] }] });
    const tabs = Array.from(v.container.querySelectorAll('.nb-tab'));
    assert.deepEqual(tabs.map((t) => t.textContent), ['Techniques', 'Working it out (1)']);
    assert.equal(tabs[0].getAttribute('aria-selected'), 'true');
    assert.equal(v.container.querySelector('.nb-work').hidden, true);
    tabs[1].click();
    assert.equal(v.container.querySelector('.nb-work').hidden, false);
    assert.equal(v.container.querySelector('.nb-techniques').hidden, true);
});

test('opened from the HUD: Techniques page, no way back to the laptop armed', async () => {
    window.pendingContainerReturn = null;
    assert.equal(nb.openNotebook({ from: 'hud' }), true);
    assert.equal(MinigameFramework.started.params.from, 'hud');
    assert.equal(window.pendingContainerReturn, null);
    assert.equal(nb.openNotebook(), true);
    assert.equal(MinigameFramework.started.params.from, undefined);
});

test('heard-of techniques join their branch by name only, dim; the root and key count held cards', async () => {
    const list = [{ key: 'h1', name: 'Heard one', worksOn: { class: 'talk' }, heard: true },
        { key: 'h2', name: HOSTILE, worksOn: { class: 'weak_auth' }, heard: true }];
    window.heardTechniques = { list: () => list };
    const none = await open();
    assert.deepEqual(none.all('.nb-empty'), []);
    assert.deepEqual(none.all('.nb-root'), ['Techniques']);
    assert.deepEqual(none.all('.nb-branch-name'), ['On machines', 'With people']);
    assert.deepEqual(none.all('.nb-heard .nb-tech-line'), [nb.HEARD_TEXT, nb.HEARD_TEXT]);
    assert.deepEqual(none.all('.nb-heard .nb-tech-name'), [HOSTILE, 'Heard one']);
    assert.equal(none.container.querySelectorAll('img, .nb-pip, .nb-key').length, 0);
    const some = await open({ items: [card('a')], techniques: { a: { name: 'Alpha', worksOn: { class: 'talk' } } } });
    assert.deepEqual(some.all('.nb-root'), ['Your technique']);
    assert.deepEqual(some.all('.nb-branch-people .nb-tech-name'), ['Alpha', 'Heard one']);
    assert.equal(some.container.querySelectorAll('.nb-key').length, 0, 'a heard machine technique brings no key');
    list.length = 0;
    delete window.heardTechniques;
});

test('the key shows only what the page shows; dashed entries alone are headed "Techniques"', async () => {
    const bare = await open({ items: [card('a')], techniques: { a: { name: 'a', worksOn: { class: 'weak_auth' } } } });
    assert.equal(bare.container.querySelector('.nb-key'), null, 'no squares on the card, no key');
    const part = await open({ items: [card('a')], techniques: { a: row('weak_auth') } });
    assert.ok(part.container.querySelector('.nb-key .nb-pip'));
    assert.ok(part.container.querySelector('.nb-key .nb-star'), 'the knack is explained before it is earned');
    const had = await open({ items: [card('a')], techniques: { a: row('weak_auth', { knack: true }) } });
    assert.ok(had.container.querySelector('.nb-key .nb-star'));
    window.heardTechniques = { list: () => [{ key: 'h', name: 'Heard one', worksOn: { class: 'talk' }, heard: true }] };
    const only = await open({ items: [] });
    assert.deepEqual(only.all('.nb-root'), ['Techniques']);
    delete window.heardTechniques;
});

test('point 28: the page says what techniques are and where each branch is used, and no "does not" lines', async () => {
    const v = await open({ items: [card('a'), card('t')], techniques: { a: row('weak_auth'), t: row('talk') } });
    assert.match(v.all('.nb-tree-note')[0], /^Techniques are /);
    assert.deepEqual(Array.from(v.container.querySelectorAll('.nb-branch-sub')).map((n) => n.firstChild.textContent),
        [nb.MACHINES_SUB, nb.PEOPLE_SUB]);
    const words = [nb.TREE_NOTE, nb.MACHINES_SUB, nb.PEOPLE_SUB, nb.HEARD_TEXT, nb.EMPTY_TEXT, nb.KNACK_TEXT, nb.TALK_TEXT, nb.KNACK_KEY_TEXT];
    words.forEach((w) => assert.doesNotMatch(w, /n't|\bnot\b|\bnothing\b|unlock/i, w));
});

test('the machines line names a laptop only when one with Networks is held', async () => {
    const items = [card('a')];
    const techniques = { a: { name: 'Alpha', worksOn: { class: 'weak_auth' } } };
    const without = await open({ items, techniques });
    assert.ok(without.all('.nb-branch-sub')[0].startsWith(nb.MACHINES_SUB));
    assert.doesNotMatch(without.container.textContent, /laptop/i);
    const laptop = { scenarioData: { type: 'laptop', laptopDesktop: true, contents: [{ laptopApp: { kind: 'networks' } }] } };
    const held = await open({ items: [...items, laptop], techniques });
    assert.equal(held.all('.nb-branch-sub')[0], nb.MACHINES_LAPTOP_SUB);
});

test('titled as it was opened', () => {
    const C = MinigameFramework.scenes['laptop-notebook'];
    assert.equal(new C(document.createElement('div'), { from: 'hud' }).consoleTitle(), 'Techniques');
    assert.equal(new C(document.createElement('div'), {}).consoleTitle(), 'Notebook');
    nb.openNotebook({ from: 'hud' });
    assert.equal(MinigameFramework.started.params.title, 'Techniques');
});
