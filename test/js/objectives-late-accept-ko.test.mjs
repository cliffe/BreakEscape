// lostWhenKO on a favour accepted late: a favour aim for one person (optional aim, a "take the piece"
// task, and a job task that stays locked until the favour is accepted). The player declines, accepts
// later, then knocks the person out: every open row must read "No longer needed" and the aim close,
// exactly as for a favour accepted first time. Made-up data (a gardener and a key), real manager and
// panel. Covers the knockout arriving mid-chat (before the chat closes), a reload, and a decline that
// skipped the job task instead of leaving it locked.
// Run with: node test/js/objectives-late-accept-ko.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { shimAim } from './helpers/aim-shim.mjs';
import { makeHarness, OK, tick } from './helpers/objectives-retry-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const panelSrc = shimAim(readFileSync(join(js, 'ui/objectives-panel.js'), 'utf8'))
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'./modal-stack.js'").join(`'${dataUrl('export const openModalCount = () => 0;')}'`)
    .split("'./hud-lanes.js'").join(`'${dataUrl(readFileSync(join(js, 'ui/hud-lanes.js'), 'utf8'))}'`);
const { ObjectivesPanel } = await import(dataUrl(panelSrc));

// One favour aim per person, the same shape for both
const favour = (who) => ({
    aimId: `fav_${who}`, title: `A favour for the ${who}`, status: 'active', order: who === 'gardener' ? 1 : 2, optional: true,
    tasks: [
        { taskId: `fav_${who}_piece`, title: `Get the key from the ${who}`, status: 'active', type: 'manual', lostWhenKO: who },
        { taskId: `fav_${who}_job`, title: `Do the ${who}'s job`, status: 'locked', type: 'manual', optional: true, lostWhenKO: who },
    ],
});
const main = { aimId: 'main', title: 'Find the ledger', status: 'active', order: 0,
    tasks: [{ taskId: 'find_ledger', title: 'Find the ledger', status: 'active', type: 'manual' }] };

function setup({ restore = null, scenarioKO = [] } = {}) {
    const h = makeHarness(() => OK, { aims: [main, favour('gardener'), favour('porter')] });
    const ko = new Set();
    h.win.npcHostileSystem = { isNPCKO: (id) => ko.has(id) };
    h.win.gameScenario = { knockedOutNpcs: [...scenarioKO] };
    if (restore) { h.win.gameState.objectives = restore; h.m.restoreState(); }
    // The panel as the game wires it: the manager's listener and the redraw on npc_ko
    const panel = Object.create(ObjectivesPanel.prototype);
    Object.assign(panel, { content: { innerHTML: '', querySelector: () => null }, aimCollapsed: {}, aimStatus: {}, manager: h.m });
    panel.escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    panel.updatePill = () => {};
    panel.updateMoreBelow = () => {};
    h.m.addListener((aims) => panel.render(aims));
    panel.render(h.m.getActiveAims());
    // What npc-hostile.js does at a KO: isKO first, then npc_ko
    const knockOut = (id) => { ko.add(id); h.emit('npc_ko', { npcId: id }); };
    return { h, panel, knockOut };
}
const row = (html, id) => (html.match(new RegExp(`<div class="objective-task[^"]*" data-task-id="${id}">[\\s\\S]*?</div>`)) || [''])[0];
const aimHtml = (html, id) => (html.match(new RegExp(`data-aim-id="${id}"[\\s\\S]*?(?=data-aim-id=|$)`)) || [''])[0];
const lost = (html, id) => /task-lost/.test(row(html, id)) && /No longer needed/.test(row(html, id));

function assertClosed(panel, who) {
    const html = panel.content.innerHTML;
    assert.ok(lost(html, `fav_${who}_piece`), `piece row reads No longer needed: ${row(html, `fav_${who}_piece`)}`);
    assert.ok(lost(html, `fav_${who}_job`), `job row reads No longer needed: ${row(html, `fav_${who}_job`)}`);
    assert.match(aimHtml(html, `fav_${who}`), /aim-icon">–</, 'the aim is shown closed');
}

test('accepted first time, then knocked out: both rows No longer needed, aim closed', async (t) => {
    const { h, panel, knockOut } = setup();
    t.after(h.stop);
    h.m.unlockTask('fav_porter_job');
    assert.equal(h.m.getTask('fav_porter_job').status, 'active');
    knockOut('porter');
    assertClosed(panel, 'porter');
});

test('declined (job left locked), accepted later, then knocked out: same as accepted first time', async (t) => {
    const { h, panel, knockOut } = setup();
    t.after(h.stop);
    // decline: nothing moves; the job row stays hidden
    assert.equal(row(panel.content.innerHTML, 'fav_gardener_job'), '');
    // some other play in between
    await h.m.completeTask('find_ledger');
    // late accept
    h.m.unlockTask('fav_gardener_job');
    assert.equal(h.m.getTask('fav_gardener_job').status, 'active');
    assert.match(row(panel.content.innerHTML, 'fav_gardener_job'), /task-active/);
    knockOut('gardener');
    assertClosed(panel, 'gardener');
});

test('late accept, knockout arrives before the chat closes (no manager notify after it)', async (t) => {
    const { h, panel, knockOut } = setup();
    t.after(h.stop);
    h.m.unlockTask('fav_gardener_job');
    knockOut('gardener');           // only the npc_ko redraw runs
    assertClosed(panel, 'gardener');
    h.m.notifyListeners();          // the chat closing redraws again: still closed
    assertClosed(panel, 'gardener');
});

test('late accept, then a reload after the knockout (KO known only from GET /scenario)', async (t) => {
    const restore = { aims: { fav_gardener: { status: 'active' } },
        tasks: { fav_gardener_piece: { status: 'active' }, fav_gardener_job: { status: 'active' } } };
    const { h, panel } = setup({ restore, scenarioKO: ['gardener'] });
    t.after(h.stop);
    assertClosed(panel, 'gardener');
});

test('the late unlock must reach the server: a reload that lost it shows the job locked, the piece still closed', async (t) => {
    const restore = { aims: { fav_gardener: { status: 'active' } }, tasks: { fav_gardener_piece: { status: 'active' } } };
    const { h, panel } = setup({ restore, scenarioKO: ['gardener'] });
    t.after(h.stop);
    const html = panel.content.innerHTML;
    assert.ok(lost(html, 'fav_gardener_piece'));
    assert.equal(row(html, 'fav_gardener_job'), '', 'a locked job is not shown');
    assert.match(aimHtml(html, 'fav_gardener'), /aim-icon">–</);
});

test('declined by skipping the job: a late unlockTask cannot reopen it (recorded, not a fault of the KO rule)', async (t) => {
    const { h, panel, knockOut } = setup();
    t.after(h.stop);
    await h.m.skipTask('fav_gardener_job');
    await tick();
    h.m.unlockTask('fav_gardener_job');
    assert.equal(h.m.getTask('fav_gardener_job').status, 'skipped', 'unlockTask only moves a locked task');
    knockOut('gardener');
    const html = panel.content.innerHTML;
    assert.ok(lost(html, 'fav_gardener_piece'));
    assert.match(aimHtml(html, 'fav_gardener'), /aim-icon">–</);
});

// A favour called off by a global (set before the knockout, so the global's phrase is the one shown)
for (const [phrase, shown, closed] of [['No longer needed', 'No longer needed', true], ['', 'Too late', false]]) {
    test(`called off by a global (phrase '${phrase}'), then knocked out: rows read ${shown}, aim ${closed ? 'closed' : 'not closed'}`, async (t) => {
        const { h, panel, knockOut } = setup();
        t.after(h.stop);
        h.m.unlockTask('fav_gardener_job');
        const ids = ['fav_gardener_piece', 'fav_gardener_job'];
        for (const id of ids) h.m.getTask(id).lostWhenGlobal = { fav_gardener_off: phrase };
        h.win.gameState.globalVariables = { ...h.win.gameState.globalVariables, fav_gardener_off: true };
        knockOut('gardener');
        const html = panel.content.innerHTML;
        for (const id of ids) {
            assert.match(row(html, id), /task-lost/);
            assert.ok(row(html, id).includes(shown), `${id} reads ${shown}: ${row(html, id)}`);
        }
        const icon = closed ? /aim-icon">–</ : /aim-icon">◆</;
        assert.match(aimHtml(html, 'fav_gardener'), icon);
    });
}
