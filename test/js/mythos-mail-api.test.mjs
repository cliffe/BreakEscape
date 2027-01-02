// mythos-run.js's mail calls, the ones the room and the people hooks use: nothing where people is off, a
// machine counted only while held, and which of a person's opened accounts is offered.
// Run with: node test/js/mythos-mail-api.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, statSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'mythos-mail-api-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
const copyFolder = (rel) => {
    for (const name of readdirSync(join(js, rel))) {
        const sub = `${rel}/${name}`;
        if (statSync(join(js, sub)).isDirectory()) copyFolder(sub);
        else if (name.endsWith('.js')) copy(sub);
    }
};
// The copy list: as mythos-people-feed's, plus the mailbox run
copyFolder('minigames/network-view');
copyFolder('minigames/osint-browser');
for (const f of ['systems/mythos-mailbox.js', 'systems/mythos-people.js', 'systems/mythos-mail-plan.js', 'systems/mythos-mail-options.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/global-writer.js',
    'systems/social-intel.js', 'utils/more-below.js', 'utils/scroll-cue.js', 'utils/conditional-text.js', 'utils/parse-literal.js',
    'utils/remote-host-text.js', 'utils/sync-before-fetch.js', 'systems/network-links.js', 'utils/compromise-bolt.js',
    'systems/mythos-run.js', 'systems/apply-actions.js', 'utils/desktop-answer.js', 'utils/container-read.js', 'utils/read-action.js', 'minigames/container/container-item-image.js',
    'minigames/mail-client/mail-data.js']) copy(f);

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
window.eventDispatcher = { emit() {}, on() {}, off() {} };
window.MinigameFramework = { currentMinigame: null };


const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const R = await imp('systems/mythos-run.js');
const mb = await imp('systems/mythos-mailbox.js');
const { forgetAssistantMemory } = await imp('minigames/network-view/hail-runner.js');

let calls; // every mythosRead body
let counts; // account or host -> unread count the server quotes
let said; // every alert and every question

function setup({ people = true } = {}) {
    forgetAssistantMemory();
    mb.forgetMailboxMemory();
    window.localStorage.clear();
    calls = []; said = []; counts = {};
    window.breakEscapeConfig = { gameId: 'g1' };
    window.gameScenario = {
        networkView: { assistant: { tokens: 6400, ...(people ? { people: true } : {}) } },
        social: {
            people: [{ id: 'ravi', name: 'Ravi Shah' }],
            osint: { sites: [{ id: 's1', profiles: [{ id: 'p1', npc: 'npc_ravi', person: 'ravi' }, { id: 'p2', npc: 'npc_jo', person: 'jo' }] }] },
            mailClient: {
                accounts: ['a1', 'a2', 'a3'].map((id) => ({ id, kind: 'found', person: 'ravi', address: `${id}@example.test`, displayName: 'Ravi', mailbox: `box_${id}`, unlockedBy: `open_${id}` })),
                seededMessages: [{ id: 'm1', mailbox: 'box_pc', subject: 'Lunch', unread: true }]
            }
        }
    };
    window.gameState = { globalVariables: { open_a1: true, open_a2: true } };
    window.mailState = { mailboxes: {} };
    window.rooms = {};
    window.networkLinks = null;
    window.stateSync = { syncConfirmed: async () => {} };
    window.gameAlert = (text) => { said.push(text); };
    window.gameConfirm = async (text) => { said.push(text); return false; };
    window.ApiClient = { async mythosRead(body) { calls.push(body); const n = counts[body.account ?? body.host] ?? 0; return { count: n, cost: n * 100, messages: Array.from({ length: n }, (_, i) => `x${i}`) }; } };
}

test('people off: nothing waiting, no device, no offer, and the module answers nothing', async () => {
    setup({ people: false });
    assert.equal(R.mythosMailWaiting('h', { held: true }), 0);
    assert.equal(R.mythosMailDevice('h'), false);
    assert.equal(await R.mythosOfferMail({ host: 'h' }, 'PC'), 'none');
    assert.equal(await R.mythosPersonMail('npc_ravi'), 'none');
    assert.equal(R.mythosPersonMailOpen('npc_ravi'), false);
    assert.equal(R.mythosBusyNow(), false);
    assert.deepEqual([calls, said], [[], []]);
});

test('a machine counts only by hand or when a held link shows a session on it', async () => {
    setup();
    await R.mythosOfferMail({ host: 'none' }, 'PC'); // loads the module
    calls.length = 0;
    window.rooms = { office: { objects: { pc: { scenarioData: { id: 'pc1', type: 'pc', networkHost: 'host1',
        contents: [{ id: 'mt', type: 'mail_terminal', minigameData: { accountIds: ['a1'] } }] } } } } };
    window.gameScenario.social.mailClient.seededMessages = [{ id: 'm1', mailbox: 'box_a1', subject: 'Lunch', unread: true }];
    R.mythosMailWaiting('host1'); // first ask
    assert.equal(R.mythosMailWaiting('host1', { held: true }), 1);
    assert.equal(R.mythosMailWaiting('host1'), 0);
    const view = (session) => ({ list: () => [{ id: 'wifi' }], lastView: () => ({ networks: [{ hosts: [{ id: 'host1', session }] }] }) });
    window.networkLinks = view(null);
    assert.equal(R.mythosMailWaiting('host1'), 0);
    window.networkLinks = view({ displayName: 'Sam' });
    assert.equal(R.mythosMailWaiting('host1'), 1);
    assert.equal(calls.length, 0);
});

test('a person: the first opened account that quotes more than none is offered', async () => {
    setup();
    counts = { a1: 0, a2: 2, a3: 5 };
    assert.equal(await R.mythosPersonMail('npc_ravi'), 'no');
    assert.deepEqual(calls.map((c) => c.account), ['a1', 'a2']); // a3 is not opened
    assert.match(said.join(), /Ravi Shah/);
});

test('a person with every opened account at none: one line', async () => {
    setup();
    assert.equal(await R.mythosPersonMail('npc_ravi'), 'empty');
    assert.equal(calls.length, 2);
    assert.equal(said.length, 1);
    assert.match(said[0], /^Nothing unread/);
});

test('a person with no opened account: no request, no line', async () => {
    setup();
    assert.equal(await R.mythosPersonMail('npc_jo'), 'none');
    window.gameState.globalVariables = {};
    assert.equal(await R.mythosPersonMail('npc_ravi'), 'none');
    assert.deepEqual([calls, said], [[], []]);
});
