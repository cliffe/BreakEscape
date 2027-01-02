// Copying a file that reveals a fact: the real container window, the real addToInventory and
// the real clue code fit together. container-transfer-dialog.test.mjs stubs addToInventory and
// inventory-reveals-facts.test.mjs has no window; this joins the two.
// Real: container-minigame.js, pc-sessions.js, inventory.js, apply-actions.js, social-intel.js,
// global-writer.js. The server is faked at fetch level.
// Run with: node test/js/container-copy-clue.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'container-copy-clue-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));

// Stubs: modules that need Phaser, ink or the page
put('utils/helpers.js', 'export function makeDraggable() {}\n');
put('core/rooms.js', 'export const rooms = {};\n');
put('systems/ink/ink-engine.js', 'export default class InkEngine {}\n');
put('config.js', "export const CSRF_TOKEN = 'x';\n");
put('ui/info-label.js', 'export function setHudLabel() {} export function clearHudLabel() {}\n');

[
    'minigames/container/container-minigame.js',
    'minigames/container/container-item-image.js',
    'minigames/container/cached-accounts-panel.js',
    'minigames/framework/base-minigame.js',
    'minigames/network-view/ops-model.js',
    'minigames/network-view/attack-words.js',
    'minigames/network-view/attack-fit.js',
    'systems/inventory.js',
    'systems/forced-minigame-guard.js',
    'systems/consumables.js',
    'systems/found-note-sprite.js',
    'systems/notice-style.js',
    'systems/apply-actions.js',
    'systems/social-intel.js',
    'systems/global-writer.js',
    'systems/pc-sessions.js',
    'systems/mfa-client.js',
    'systems/helpdesk-client.js',
    'utils/display-dashes.js',
    'utils/escape-html.js',
    'utils/author-html.js',
    'utils/conditional-text.js',
    'utils/parse-literal.js',
    'utils/note-read-on-open.js',
    'utils/read-action.js',
    'utils/more-below.js',
    'utils/scroll-cue.js',
    'utils/computer-keywords.js',
    'utils/pc-monitor.js',
    'utils/npc-headshot.js',
    'utils/pc-taskbar.js',
    'utils/remote-host-text.js',
    'utils/compromise-bolt.js',
    'utils/sync-before-fetch.js',
    'utils/desktop-answer.js',
    'utils/container-read.js'
].forEach(copy);

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const { initializeInventory } = await imp('systems/inventory.js');
await imp('systems/apply-actions.js'); // sets window.applyActions
const { ContainerMinigame } = await imp('minigames/container/container-minigame.js');
const { PcSessions } = await imp('systems/pc-sessions.js');

const CLUE_FILE = { id: 'example_pet_memo', type: 'text_file', name: 'Pet memo.txt', takeable: true, transfer: 'copy', text: 'Made-up memo: the office cat is called Biscuit.', revealsFacts: ['examplePet'] };
const SECOND_CLUE_FILE = { ...CLUE_FILE, id: 'example_pet_email', name: 'Pet email.txt', text: 'Made-up email about Biscuit the cat.' };
const PLAIN_FILE = { id: 'example_rota', type: 'text_file', name: 'Tea rota.txt', takeable: true, transfer: 'copy', text: 'Made-up tea rota.' };

let said, alerts, notes, events, posts;
const settle = () => new Promise(r => setTimeout(r, 0));

async function openDesktop() {
    said = []; alerts = []; notes = []; events = []; posts = [];
    document.body.innerHTML = '<div id="inventory-container"></div><div id="mg"></div>';
    window.breakEscapeConfig = { gameId: 7 };
    window.lockRef = item => item?.opens_lock || item?.key_id || null;
    window.gameState = { notes: [], globalVariables: {} };
    window.gameScenario = { social: { intelFacts: { examplePet: { label: 'A made-up pet name', text: 'The office cat is called Biscuit.' } } } };
    window.gameAlert = (...a) => alerts.push(a);
    window.addNote = (...a) => notes.push(a);
    window.playUISound = () => {};
    window.eventDispatcher = { emit: (n, d) => events.push([n, d]) };
    window.ApiClient = { login: async () => ({ success: true, npcId: 'sam', username: 'sexample', displayName: 'Sam Example', via: 'password' }) };
    // The server: the container listing, and success for everything else (the inventory add)
    window.fetch = globalThis.fetch = async (url, init) => {
        if (init?.method === 'POST') posts.push({ url: String(url), body: String(init.body) });
        const body = String(url).includes('/container/')
            ? { contents: [CLUE_FILE, SECOND_CLUE_FILE, PLAIN_FILE].map(c => ({ ...c })) }
            : { success: true };
        return { ok: true, status: 200, statusText: '200', json: async () => body };
    };
    initializeInventory();
    for (let i = 0; i < 3; i++) await settle();
    window.pcSessions = new PcSessions();
    await window.pcSessions.signIn('example_pc', 'sexample', 'x');
    window.MinigameFramework = { currentMinigame: null, endMinigame: () => {} };
    const containerItem = { scenarioData: { id: 'example_pc', type: 'pc', name: 'Example PC', locked: true, lockType: 'login' } };
    const mg = new ContainerMinigame(document.getElementById('mg'), { title: 'Example PC', containerItem, contents: null });
    window.MinigameFramework.currentMinigame = mg;
    await mg.init();
    const show = mg.showMessage.bind(mg);
    mg.showMessage = (text, kind) => { said.push(text); show(text, kind); };
    alerts.length = 0; events.length = 0; posts.length = 0;
    return mg;
}
const icon = (name) => [...document.querySelectorAll('.desktop-icon')].find(el => el.querySelector('.desktop-icon-label').textContent === name);
const buttons = () => [...document.querySelectorAll('.desktop-transfer-dialog [data-choice]')];
const choose = (label) => buttons().find(b => b.textContent === label).click();
async function copyFile(name) {
    icon(name).click();
    choose('Copy to inventory');
    for (let i = 0; i < 5; i++) await settle();
}
const collected = () => events.filter(([n]) => n === 'intel_collected').map(([, d]) => d.fact);
const held = () => window.inventory.items.map(i => i.scenarioData.id);

test('1. copying a clue file grants the fact through the real clue code and says so', async () => {
    const mg = await openDesktop();
    await copyFile('Pet memo.txt');
    assert.ok(held().includes('example_pet_memo'), 'the copy is in the inventory');
    assert.equal(posts.filter(p => p.url.includes('/inventory')).length, 1, 'one add sent to the server');
    assert.equal(window.gameState.globalVariables.se_intel_examplePet, true);
    assert.deepEqual(collected(), ['examplePet']);
    assert.equal(notes.filter(n => n[1] === 'The office cat is called Biscuit.').length, 1);
    assert.deepEqual(said, ['Copied Pet memo.txt. Noted in your case file.']);
    mg.cleanup();
});

test('2. copying an ordinary file: the plain message, no fact', async () => {
    const mg = await openDesktop();
    await copyFile('Tea rota.txt');
    assert.ok(held().includes('example_rota'));
    assert.deepEqual(said, ['Copied Tea rota.txt to inventory']);
    assert.deepEqual(collected(), []);
    assert.deepEqual(Object.keys(window.gameState.globalVariables).filter(k => k.startsWith('se_intel_')), []);
    mg.cleanup();
});

test('3a. the same clue file a second time: no Copy offered, and a repeat take claims no clue', async () => {
    const mg = await openDesktop();
    await copyFile('Pet memo.txt');
    said.length = 0; alerts.length = 0; events.length = 0; notes.length = 0; posts.length = 0;

    icon('Pet memo.txt').click();
    assert.deepEqual(buttons().map(b => b.textContent), ['Open', 'Cancel']);
    choose('Cancel');

    // Behind the dialog: a repeat take of the held file, as a stale second press would send it
    await mg.takeItem({ ...CLUE_FILE }, icon('Pet memo.txt'), 'copy');
    for (let i = 0; i < 5; i++) await settle();
    assert.deepEqual(said, ['Copied Pet memo.txt to inventory']);
    assert.deepEqual(alerts.map(a => a[0]), ['Already in inventory']);
    assert.deepEqual(collected(), []);
    assert.deepEqual(notes, []);
    assert.equal(posts.length, 0, 'nothing sent to the server');
    assert.equal(held().filter(id => id === 'example_pet_memo').length, 1);
    mg.cleanup();
});

test('3b. a different file holding the same clue: the plain message', async () => {
    const mg = await openDesktop();
    await copyFile('Pet memo.txt');
    said.length = 0; events.length = 0; notes.length = 0;
    await copyFile('Pet email.txt');
    assert.ok(held().includes('example_pet_email'));
    assert.deepEqual(said, ['Copied Pet email.txt to inventory']);
    assert.deepEqual(collected(), []);
    assert.deepEqual(notes, []);
    assert.equal(window.gameState.globalVariables.se_intel_examplePet, true);
    mg.cleanup();
});
