// Side quests: a task's reward line, lostWhenKO ("No longer needed"), and the notice for an item's
// addGlobal (the server counts it once; the client adds the same and says so for assistant tokens).
// Run with: node test/js/side-quest-rewards.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';
import { shimAim } from './helpers/aim-shim.mjs';

for (const k of ['log', 'info', 'debug']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

const dom = new JSDOM('<!doctype html><div id="inventory-container"></div>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;

const panelSrc = shimAim(readFileSync(join(js, 'ui/objectives-panel.js'), 'utf8'))
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'./modal-stack.js'").join(`'${dataUrl('export const openModalCount = () => 0;')}'`)
    .split("'./hud-lanes.js'").join(`'${dataUrl(readFileSync(join(js, 'ui/hud-lanes.js'), 'utf8'))}'`);
const { ObjectivesPanel } = await import(dataUrl(panelSrc));
const { taskRewardText, taskLostPhrase, REWARD_MAX, KO_LOST_PHRASE } =
    await import(pathToFileURL(join(js, 'utils/aim-closed-by-skip.js')).href);
const E = await import(pathToFileURL(join(js, 'systems/ending-check.js')).href);
const { ObjectivesManager } = await import(dataUrl(shimAim(readFileSync(join(js, 'systems/objectives-manager.js'), 'utf8'))
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)));

// inventory.js with its imports stubbed, for applyAddedGlobals
const dir = mkdtempSync(join(tmpdir(), 'side-quest-rewards-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const put = (out, code) => writeFileSync(join(dir, out), code);
put('rooms-stub.mjs', 'export const rooms = {};');
put('ink-stub.mjs', 'export default class InkEngine {}');
put('config-stub.mjs', "export const CSRF_TOKEN = 'x';");
put('info-label-stub.mjs', 'export function setHudLabel() {} export function clearHudLabel() {}');
put('forced-minigame-guard.mjs', readFileSync(join(js, 'systems/forced-minigame-guard.js'), 'utf8'));
put('consumables.mjs', readFileSync(join(js, 'systems/consumables.js'), 'utf8'));
let inventorySrc = readFileSync(join(js, 'systems/inventory.js'), 'utf8');
for (const [a, b] of [["'../core/rooms.js'", "'./rooms-stub.mjs'"], ["'./ink/ink-engine.js'", "'./ink-stub.mjs'"],
    ["'../config.js'", "'./config-stub.mjs'"], ["'../ui/info-label.js'", "'./info-label-stub.mjs'"],
    ["'./forced-minigame-guard.js'", "'./forced-minigame-guard.mjs'"], ["'./consumables.js'", "'./consumables.mjs'"]]) {
    inventorySrc = inventorySrc.replace(a, b);
}
put('inventory.mjs', inventorySrc);
const { applyAddedGlobals } = await import(pathToFileURL(join(dir, 'inventory.mjs')).href);

const aims = (over = {}) => [{ aimId: 'a', title: 'Favours', status: 'active', order: 0, tasks: [
    { taskId: 'main', title: 'Find the leak', status: 'active', type: 'manual' },
    { taskId: 'quest', title: 'Fetch the ledger', status: 'active', type: 'manual', optional: true,
      reward: 'Lab pass', lostWhenKO: 'mara', ...over },
] }];

function world(koed = new Set()) {
    const handlers = {};
    window.gameState = { globalVariables: {} };
    window.npcHostileSystem = { isNPCKO: (id) => koed.has(id) };
    window.eventDispatcher = { on: (n, f) => { (handlers[n] ||= []).push(f); }, off() {}, emit() {} };
    const panel = Object.create(ObjectivesPanel.prototype);
    Object.assign(panel, { content: { innerHTML: '', querySelector: () => null }, aimCollapsed: {}, aimStatus: {} });
    return { panel, handlers, koed };
}
const drawnRow = (html, id) => new JSDOM(html).window.document.querySelector(`[data-task-id="${id}"]`);

test('the reward text: spaces collapsed, cut at 60, nothing for a missing or odd value', () => {
    assert.equal(REWARD_MAX, 60);
    assert.equal(taskRewardText({ reward: '  Lab \n  pass ' }), 'Reward: Lab pass');
    assert.equal(taskRewardText({ reward: 'x'.repeat(90) }), `Reward: ${'x'.repeat(60)}`);
    for (const reward of [undefined, '', '   ', 5, {}]) assert.equal(taskRewardText({ reward }), '');
});

test('the panel shows the reward under an open task only, as text', () => {
    const { panel } = world();
    const hostile = '<img src=x onerror=alert(1)> & "pass"';
    panel.manager = { getActiveAims: () => aims() };
    panel.render(aims({ reward: hostile }));
    const row = drawnRow(panel.content.innerHTML, 'quest');
    assert.equal(row.querySelector('img'), null);
    assert.equal(row.querySelector('.task-reward-line').textContent, `Reward: ${hostile}`);
    assert.equal(drawnRow(panel.content.innerHTML, 'main').querySelector('.task-reward-line'), null);

    panel.render(aims({ status: 'completed' }));
    assert.equal(drawnRow(panel.content.innerHTML, 'quest').querySelector('.task-reward-line'), null);
});

test('the New Task toast names the reward on a second line', () => {
    world();
    window.gameScenario = {};
    const m = new ObjectivesManager({ on() {}, off() {}, emit() {} });
    assert.equal(m._unlockToastMember(aims()[0].tasks[1]).line, 'New Task: Fetch the ledger\nReward: Lab pass');
    assert.equal(m._unlockToastMember(aims()[0].tasks[0]).line, 'New Task: Find the leak');
});

test('the person knocked out: the task reads "No longer needed" and is no longer open', () => {
    const { panel, handlers, koed } = world();
    const list = aims();
    const said = [];
    panel.manager = { getActiveAims: () => list, showTaskLostNotification: (t, p) => said.push([t.taskId, p]) };
    window.gameLoadedAt = Date.now() - 60000;
    panel.render(list);
    assert.equal(drawnRow(panel.content.innerHTML, 'quest').className.includes('task-lost'), false);
    assert.equal(handlers.npc_ko?.length, 1, 'the panel watches knock-outs');

    koed.add('mara');
    handlers.npc_ko[0]({ npcId: 'mara' });
    const row = drawnRow(panel.content.innerHTML, 'quest');
    assert.match(row.className, /task-lost/);
    assert.equal(row.querySelector('.task-skipped-label').textContent, KO_LOST_PHRASE);
    assert.equal(row.querySelector('.task-reward-line'), null);
    assert.deepEqual(said, [['quest', 'No longer needed']]);
    assert.equal(list[0].tasks[1].status, 'active', 'display only');
    assert.equal(ObjectivesPanel.nextTaskTitle(list), 'Find the leak');
    assert.deepEqual(ObjectivesPanel.pillSummary(list), { title: 'Favours', done: 0, total: 1 });
    assert.deepEqual(E.openOptionalObjectives({ getActiveAims: () => list }).map((o) => o.taskId), [],
        'the ending warning does not list it as open');
});

test('after a reload with the person already down it is drawn closed; a finished quest keeps its tick', () => {
    const { panel } = world(new Set(['mara']));
    panel.manager = { getActiveAims: () => aims() };
    panel.render(aims());
    assert.match(drawnRow(panel.content.innerHTML, 'quest').textContent, /No longer needed/);
    panel.render(aims({ status: 'completed' }));
    assert.match(drawnRow(panel.content.innerHTML, 'quest').className, /task-completed/);
    assert.doesNotMatch(drawnRow(panel.content.innerHTML, 'quest').textContent, /No longer needed/);
});

test('someone else knocked out, or a required task: nothing is closed; panel and warning agree', () => {
    for (const [down, over] of [[['bo'], {}], [['mara'], { optional: false }], [['mara'], {}], [[], {}]]) {
        world(new Set(down));
        const list = aims(over);
        for (const t of list[0].tasks) assert.equal(E.lostTaskPhrase(t, list[0]), taskLostPhrase(t, list[0]));
        assert.equal(taskLostPhrase(list[0].tasks[1], list[0]),
            down.includes('mara') && over.optional !== false ? 'No longer needed' : '');
    }
});

function counted(added, assistant = { name: 'Mythos', tokensGlobal: 'tm_tokens' }) {
    const alerts = [], writes = [];
    const w = { gameScenario: { networkView: { assistant } }, gameAlert: (...a) => alerts.push(a),
        objectivesManager: { applyGlobalWrites: (x) => writes.push(x) } };
    return { text: applyAddedGlobals(added, w), alerts, writes };
}

test('a token top-up is added to the client copy and announced', () => {
    const r = counted({ success: true, addedGlobals: { tm_tokens: 1400 } });
    assert.deepEqual(r.writes, [{ addGlobal: { tm_tokens: 1400 } }]);
    assert.equal(r.text, '+1,400 Mythos tokens');
    assert.equal(r.alerts.length, 1);
    assert.equal(r.alerts[0][0], '+1,400 Mythos tokens');
});

test('another global is added quietly; an answer with none does nothing', () => {
    const other = counted({ addedGlobals: { tide: 2 } });
    assert.deepEqual(other.writes, [{ addGlobal: { tide: 2 } }]);
    assert.deepEqual([other.text, other.alerts.length], [null, 0]);
    for (const answer of [{ success: true }, null, { addedGlobals: [] }, { addedGlobals: { tm_tokens: 'lots' } }]) {
        const r = counted(answer);
        assert.deepEqual([r.text, r.writes.length, r.alerts.length], [null, 0, 0], JSON.stringify(answer));
    }
});

// One page: the globals as the load gave them, and the credit ids the load named
function page(tokens, itemGlobalsCredited) {
    const w = { gameScenario: { itemGlobalsCredited }, gameState: { globalVariables: { tm_tokens: tokens } } };
    w.objectivesManager = { applyGlobalWrites: ({ addGlobal }) => {
        w.gameState.globalVariables.tm_tokens += addGlobal.tm_tokens;
    } };
    return w;
}
const credit = { success: true, addedGlobals: { tm_tokens: 1400 }, creditId: 'file' };
const total = (w) => w.gameState.globalVariables.tm_tokens;

test('a lost answer then a retry gives the credit exactly once', () => {
    const w = page(600);
    // The first answer never arrives; the player spends, then takes the file again
    w.gameState.globalVariables.tm_tokens -= 400;
    applyAddedGlobals({ ...credit, already: true }, w);
    assert.equal(total(w), 1600);
});

test('an ordinary re-take adds nothing', () => {
    const w = page(600);
    applyAddedGlobals(credit, w);
    applyAddedGlobals({ ...credit, already: true }, w);
    assert.equal(total(w), 2000);
});

test('after a reload the saved total already holds the credit, so it is not added again', () => {
    const w = page(2000, ['file']);
    applyAddedGlobals({ ...credit, already: true }, w);
    assert.equal(total(w), 2000);
});

test('the manager adds the amount to the held total and announces the global', () => {
    const events = [];
    window.gameScenario = {};
    window.gameState = { globalVariables: { tm_tokens: 600 } };
    window.eventDispatcher = { on() {}, off() {}, emit: (n) => events.push(n) };
    const m = new ObjectivesManager(window.eventDispatcher);
    m.applyGlobalWrites({ addGlobal: { tm_tokens: 1400 } });
    assert.equal(window.gameState.globalVariables.tm_tokens, 2000);
    assert.ok(events.includes('global_variable_changed:tm_tokens'), events.join());
});

// The toast for an aim that opens: a favour accepted with unlockAim raises no "New Task" of its own
async function opened(run, { compact = false } = {}) {
    world();
    window.gameScenario = {};
    window.gameState = { globalVariables: {} };
    window.objectivesPanel = compact ? { foldToast: () => true } : null;
    const said = [];
    window.gameAlert = (text) => said.push(text);
    const m = new ObjectivesManager({ on() {}, off() {}, emit() {} });
    m.persistUnlock = () => {};
    const aim = { aimId: 'f', title: 'A favour', status: 'locked', tasks: [
        { aimId: 'f', taskId: 'q1', title: 'Fetch the ledger', status: 'locked', type: 'manual', reward: 'Lab pass' },
        { aimId: 'f', taskId: 'q2', title: 'Return it', status: 'locked', type: 'manual', reward: 'Cake' },
    ] };
    m.aimIndex = { f: aim };
    m.taskIndex = { q1: aim.tasks[0], q2: aim.tasks[1] };
    run(m);
    await new Promise((r) => setTimeout(r, 20));
    window.objectivesPanel = null;
    return said.join('\n');
}

test('an opened objective names the reward of its first open task', async () => {
    assert.equal(await opened((m) => m.unlockAim('f')), 'New Objective: A favour\nReward: Lab pass');
});

test('the reward is said once when the task announces itself', async () => {
    const said = await opened((m) => m.unlockTask('q1'));
    assert.match(said, /New Objective: A favour/);
    assert.match(said, /New Task: Fetch the ledger/);
    assert.equal(said.split('Reward: Lab pass').length - 1, 1);
});

// jsdom does no layout, so this holds the two things that make the tag wrap: the wrapper and its rule
test('a tag that does not fit beside its title goes under it', () => {
    const { panel, koed } = world();
    koed.add('mara');
    panel.manager = { getActiveAims: () => aims() };
    panel.render(aims());
    const row = drawnRow(panel.content.innerHTML, 'quest');
    const body = row.querySelector(':scope > .task-body');
    assert.deepEqual([...(body?.children || [])].map((c) => c.className), ['task-title', 'task-skipped-label']);
    const css = readFileSync(join(here, '../../public/break_escape/css/objectives.css'), 'utf8');
    assert.match(css, /\.task-body\s*\{[^}]*flex-wrap:\s*wrap/);
});

const lostAim = (over = {}) => ({ aimId: 'fav', title: 'Favours', status: 'active', order: 0, tasks: [
    { taskId: 'got', title: 'Ask about it', status: 'completed', type: 'manual', optional: true },
    { taskId: 'quest', title: 'Fetch the ledger', status: 'active', type: 'manual', optional: true, lostWhenKO: 'mara' },
    { taskId: 'back', title: 'Take it back', status: 'locked', type: 'manual', optional: true, lostWhenKO: 'mara' },
], ...over });
const nextAim = { aimId: 'next', title: 'Move on', status: 'active', order: 1, tasks: [
    { taskId: 'n', title: 'Next thing', status: 'active', type: 'manual', optional: true }] };
const drawnAim = (html, id) => new JSDOM(html).window.document.querySelector(`[data-aim-id="${id}"]`);

test('an objective with only no-longer-needed tasks left looks closed, not completed, and the pill moves on', () => {
    const { panel } = world(new Set(['mara']));
    const list = [lostAim(), nextAim];
    panel.manager = { getActiveAims: () => list };
    panel.render(list);
    const el = drawnAim(panel.content.innerHTML, 'fav');
    assert.match(el.className, /aim-skipped/);
    assert.doesNotMatch(el.className, /aim-completed|aim-active/);
    assert.equal(el.querySelector('.aim-icon').textContent, '–');
    assert.equal(el.querySelector('.aim-header .task-skipped-label').textContent, KO_LOST_PHRASE);
    assert.equal(list[0].status, 'active', 'display only');
    assert.equal(ObjectivesPanel.pillSummary(list).title, 'Move on');
    assert.equal(ObjectivesPanel.nextTaskTitle(list), 'Next thing');
    assert.equal(ObjectivesPanel.pillSummary([lostAim()]), null, 'nothing else open: no active objectives');
    assert.equal(ObjectivesPanel.focusRule([{ condition: 'x', aimId: 'fav' }], list, {}, () => true), null);
});

test('an objective with a doable task stays open, and so does one nobody was knocked out for', () => {
    const doable = (extra) => { const a = lostAim(); a.tasks.push({ taskId: 'x', title: 'Other', type: 'manual', optional: true, ...extra }); return a; };
    for (const [koed, aim] of [[['mara'], doable({ status: 'active' })], [['mara'], doable({ status: 'locked' })], [[], lostAim()]]) {
        const { panel } = world(new Set(koed));
        panel.manager = { getActiveAims: () => [aim] };
        panel.render([aim]);
        const el = drawnAim(panel.content.innerHTML, 'fav');
        assert.match(el.className, /aim-active/);
        assert.equal(el.querySelector('.aim-header .task-skipped-label'), null);
        assert.equal(ObjectivesPanel.pillSummary([aim]).title, 'Favours');
    }
});

test('after a reload the server list closes it before that person\'s room has loaded', () => {
    const { panel } = world();
    window.gameScenario = { knockedOutNpcs: ['mara'] };
    panel.manager = { getActiveAims: () => [lostAim()] };
    panel.render([lostAim()]);
    assert.match(drawnAim(panel.content.innerHTML, 'fav').className, /aim-skipped/);
    assert.equal(ObjectivesPanel.pillSummary([lostAim()]), null);
    window.gameScenario = {};
});

test('after a reload the warning before you finish leaves out a favour for someone already down', () => {
    world();
    window.gameScenario = { knockedOutNpcs: ['mara'] };
    const list = [lostAim()];
    assert.deepEqual(E.openOptionalObjectives({ getActiveAims: () => list }), []);
    assert.equal(E.lostTaskPhrase, taskLostPhrase, 'one rule, not a copy');
    window.gameScenario = {};
});

test('an opened objective whose first open task has no reward shows none', async () => {
    const said = await opened((m) => { delete m.taskIndex.q1.reward; m.taskIndex.q2.status = 'active'; m.unlockAim('f'); });
    assert.equal(said, 'New Objective: A favour');
});

// A favour's task unlocked while its objective stays hidden (story-gated), the objective opening later
async function laterAim(taskIds, { compact = false, episode = false } = {}) {
    return opened(async (m) => {
        if (episode) window.gameScenario = { social: { awarenessEpisode: {} } };
        m.isStoryGated = () => true;
        for (const id of taskIds) m.unlockTask(id);
        await new Promise((r) => setTimeout(r, 5));
        window.objectivesPanel = null;
        m.unlockAim('f');
    }, { compact });
}

test('a "New Task" message that was shown with its reward is not repeated by the objective', async () => {
    const said = await laterAim(['q1']);
    assert.equal(said, 'New Task: Fetch the ledger\nReward: Lab pass\nNew Objective: A favour');
});

test('a "New Task" message that never showed the reward leaves it to the objective', async () => {
    for (const [ids, how] of [[['q1'], { compact: true }], [['q1', 'q2'], { episode: true }], [['q1', 'q2'], {}]]) {
        const said = await laterAim(ids, how);
        assert.match(said, /New Objective: A favour\nReward: Lab pass/, `${ids} ${JSON.stringify(how)}: ${said}`);
    }
});

test('in an episode the reward is still said once when the task and its objective open together', async () => {
    const said = await opened((m) => { window.gameScenario = { social: { awarenessEpisode: {} } }; m.unlockTask('q1'); });
    assert.equal(said.split('Reward: Lab pass').length - 1, 1, said);
    assert.match(said, /New Task: Fetch the ledger/);
});
