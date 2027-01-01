// action-menu.js: a tap on a PC with a fitting place beside it (a lead whose
// affordance.busyBlocksFitting.of names the PC) offers "Use the PC" with "Fit the <item>" or
// "Take the <item> back", each running the object's own normal interaction.
// Run with: node test/js/pc-fit-menu.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
globalThis.window = {};
const { objectActions, maybeShowObjectActionMenu } = await import(
    pathToFileURL(join(here, '../../public/break_escape/js/systems/action-menu.js')).href);

const pcSprite = (extra = {}) => ({ objectId: 'r_pc', scenarioData: { id: 'desk_pc', type: 'pc', name: 'Desk PC', lockType: 'login', ...extra } });
const leadSprite = (extra = {}, data = {}) => ({ objectId: 'r_lead', ...extra, scenarioData: {
    id: 'desk_lead', type: 'cable', name: 'Keyboard lead', requiresItem: 'keylogger',
    affordance: { busyBlocksFitting: { of: 'desk_pc' } }, ...data } });
const logger = (name = 'Keylogger', id = 'kit_logger') => ({ scenarioData: { id, type: 'keylogger', name } });

let handled, shown;
function setup({ items = [], objects, fitted = {}, names = {}, globals = {} } = {}) {
    handled = []; shown = null;
    const pc = pcSprite();
    const lead = leadSprite();
    const list = objects ? objects(pc, lead) : { pc, lead };
    globalThis.window = {
        currentPlayerRoom: 'office',
        rooms: { office: { objects: list } },
        inventory: { items },
        gameState: { globalVariables: globals },
        takeBack: { fittedItemFor: id => fitted[id] || null, names: new Map(Object.entries(names)) },
        showInteractionMenu: actions => { shown = actions; },
        handleObjectInteraction: s => handled.push({ sprite: s, bypass: s._beActionMenuBypass === true })
    };
    return { pc, lead };
}
const labels = s => objectActions(s).map(a => a.label);

test('a held item: Use the PC and Fit, each running its own object', () => {
    const { pc, lead } = setup({ items: [logger()] });
    assert.deepEqual(labels(pc), ['Use the PC', 'Fit the keylogger']);
    assert.equal(maybeShowObjectActionMenu(pc), true);
    shown[0].onSelect();
    shown[1].onSelect();
    assert.deepEqual(handled, [{ sprite: pc, bypass: true }, { sprite: lead, bypass: true }]);
    assert.equal(lead._beActionMenuBypass, undefined);
});

test('a fitted device comes first: Take it back runs the lead', () => {
    const { pc, lead } = setup({ items: [logger('Spare logger', 'spare')], fitted: { desk_lead: 'kit_logger' }, names: { kit_logger: 'Keylogger' } });
    assert.deepEqual(labels(pc), ['Use the PC', 'Take the keylogger back']);
    objectActions(pc)[1].onSelect();
    assert.equal(handled[0].sprite, lead);
});

test('an owned name keeps its capital and takes no article', () => {
    const { pc } = setup({ fitted: { desk_lead: 'x' }, names: { x: "Mira's keyboard lead" } });
    assert.equal(labels(pc)[1], "Take Mira's keyboard lead back");
});

test('nothing held and nothing fitted: no menu', () => {
    const { pc } = setup({ items: [{ scenarioData: { type: 'key' } }] });
    assert.deepEqual(labels(pc), []);
    assert.equal(maybeShowObjectActionMenu(pc), false);
});

test('requiresItem matches by id or name, and an array', () => {
    for (const requiresItem of ['kit_logger', 'Keylogger', ['nothing', 'kit_logger']]) {
        const { pc } = setup({ items: [logger()], objects: (pc) => ({ pc, lead: leadSprite({}, { requiresItem }) }) });
        assert.equal(labels(pc).length, 2, String(requiresItem));
    }
});

test('several keyloggers held: one Fit entry, named after the first', () => {
    const { pc } = setup({ items: [logger('USB keylogger', 'a'), logger('Spare logger', 'b')] });
    assert.deepEqual(labels(pc), ['Use the PC', 'Fit the USB keylogger']);
});

test('a hidden lead or one awaiting its reveal: no menu; revealed: menu', () => {
    for (const lead of [leadSprite({ visible: false }), leadSprite({ active: false }), leadSprite({}, { revealOnGlobal: 'seen' })]) {
        const { pc } = setup({ items: [logger()], objects: pc => ({ pc, lead }) });
        assert.deepEqual(labels(pc), []);
    }
    const { pc } = setup({ items: [logger()], globals: { seen: true }, objects: pc => ({ pc, lead: leadSprite({}, { revealOnGlobal: 'seen' }) }) });
    assert.equal(labels(pc).length, 2);
});

test('a lead in another room, a PC outside the room, or a lead with no requiresItem: no menu', () => {
    let { pc } = setup({ items: [logger()], objects: pc => ({ pc }) });
    globalThis.window.rooms.hall = { objects: { lead: leadSprite() } };
    assert.deepEqual(labels(pc), []);
    setup({ items: [logger()] });
    assert.deepEqual(labels(pcSprite()), []);
    ({ pc } = setup({ items: [logger()], objects: pc => ({ pc, lead: leadSprite({}, { requiresItem: undefined }) }) }));
    assert.deepEqual(labels(pc), []);
});

test('the lead itself, a plant point, gets no menu', () => {
    const { lead } = setup({ items: [logger()] });
    assert.deepEqual(labels(lead), []);
});

test('a non-PC says Use the <name>', () => {
    const router = { scenarioData: { id: 'desk_pc', type: 'router', name: 'Router' } };
    setup({ items: [logger()], objects: (pc, lead) => ({ router, lead }) });
    assert.equal(labels(router)[0], 'Use the router');
});

test('an object with its own actions gains a normal entry and Fit', () => {
    const { pc } = setup({ items: [logger()] });
    pc.scenarioData.actions = [{ label: 'Wipe it', do: [] }];
    assert.deepEqual(labels(pc), ['Use the PC', 'Wipe it', 'Fit the keylogger']);
    pc.scenarioData.actions = [{ label: 'Open it', default: true }];
    assert.deepEqual(labels(pc), ['Open it', 'Fit the keylogger']);
});

test('the re-entry from Use the PC opens no second menu', () => {
    const { pc } = setup({ items: [logger()] });
    pc._beActionMenuBypass = true;
    assert.equal(maybeShowObjectActionMenu(pc), false);
});
