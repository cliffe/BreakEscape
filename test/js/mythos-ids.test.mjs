// No internal id in anything the console prints or echoes, where the mission has an assistant:
// the network and the machine go by their range, address or display name.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount, loadFixture, settle, imp } from './support/network-view-harness.mjs';

const { logFor } = await imp('minigames/network-view/terminal-format.js');
const { forgetAssistantMemory } = await imp('minigames/network-view/hail-runner.js');
const { commandFor, parse, modulesOf } = await imp('minigames/network-view/terminal-grammar.js');
const framework = await imp('minigames/network-view/cli-gen/framework-console.js');
const scanner = await imp('minigames/network-view/cli-gen/scanner-output.js');
const { nameHosts } = await imp('minigames/network-view/cli-gen/defaults.js');

const tick = () => new Promise(r => setTimeout(r, 10));
const step = async (h, answer) => { await h.release(answer); await tick(); await settle(); };
const printed = (h) => (logFor(h.view().footholdId)?.lines || []).map(l => l.map(s => s.text).join(''));

const lab = () => ({
    network: { id: 'tm_wifi', name: 'Office Wi-Fi' },
    networks: [{ id: 'tm_lab', name: 'Lab network', route: 'direct', swept: false, hosts: [] }],
    hosts: []
});
const pc = { id: 'tm_pc_lab', host: 'LAB01', name: 'Lab PC', kind: 'pc', services: [{ name: 'remote_desk', label: 'Remote desktop', port: 3389 }] };

test('the sweep line, a scan report and the line after a session name things, not ids', () => {
    nameHosts(true);
    const sweep = { action: 'sweep', target: 'tm_lab', ids: { networkId: 'tm_lab' } };
    // A network goes by its range, which the map shows beside it; never its id
    const range = commandFor(sweep, lab()).replace(/^nmap -sn /, '');
    assert.match(range, /^\d+\.\d+\.\d+\.\d+\/\d+$/);
    const started = scanner.started(sweep, lab()).map(l => l.map(x => x.text).join('')).join('\n');
    assert.ok(!/tm_|Lab.network/.test(started), started);
    const view = lab();
    view.networks[0].hosts = [pc];
    const scan = scanner.result({ action: 'scan', ids: { hostId: pc.id } }, { success: true, host: pc }, view);
    const text = scan.map(l => l.map(s => s.text).join('')).join('\n');
    assert.ok(!/tm_|remote_desk/.test(text), text);
    // A machine goes by its DNS name and address, never its row id
    const shown = framework.hostName(pc, view);
    assert.ok(shown && !shown.includes('_'), shown);
    // The word typed back is the one shown
    const open = commandFor({ action: 'open', ids: { hostId: pc.id } }, view);
    assert.ok(!open.includes('_') && shown.includes(open.replace(/^open /, '')), `${open} / ${shown}`);
    nameHosts(false);
    assert.ok(!commandFor(sweep, lab()).includes('tm_lab'), 'a mission with no assistant shows no id either');
});

test('a cast on a machine behind an unswept network prints no id at all', async () => {
    const b = loadFixture('techniques');
    b.techniques = { a1: { name: 'Attack 1', summary: '', itemId: 'card_1' } };
    delete b.techniqueHints;
    const entry = b.footholds[0];
    // The fixture's further network, given ids and names the way a mission writes them
    const text = JSON.stringify(b).replaceAll(/"(id|hostId|pcId)":"web"/g, '"$1":"tm_pc_web"');
    const made = JSON.parse(text);
    const e = made.footholds[0];
    const host = [...e.hosts, ...e.networks.flatMap(x => x.hosts)].find(x => x.id === 'tm_pc_web');
    for (const f of host.findings) Object.assign(f, { status: 'confirmed', needs: [] });
    delete host.address;
    // Behind an unswept network: the map has not named that network, so neither may the console
    for (const n of e.networks) n.swept = false;
    assert.ok(entry);
    forgetAssistantMemory();
    const h = await mount(made, { hold: true, params: { assistant: { tokens: 12000 }, hailGapMs: 0, skin: 'cli' } });
    h.view().castTarget = 'tm_pc_web';
    h.view().startCast();
    await settle();
    await step(h, { success: true, grant: 'session', session: { pcId: 'tm_pc_web', username: 'sam' }, finding: null });
    const all = printed(h).join('\n');
    assert.ok(/Type open \S+ to use it\./.test(all), all);
    for (const hidden of ['tm_pc_web', 'lab_net', 'Lab network']) assert.ok(!all.includes(hidden), `${hidden}: ${all}`);
    h.end();
});

test("a default module path is built from the attack's name, not the mission's own id", async () => {
    const b = loadFixture('techniques');
    b.techniques = { a1: { name: 'Attack 1', summary: '', itemId: 'card_1' } };
    delete b.techniqueHints;
    const made = JSON.parse(JSON.stringify(b).replaceAll(/"a1"/g, '"tm_a1"'));
    forgetAssistantMemory();
    const h = await mount(made, { params: { assistant: { tokens: 12000 }, skin: 'cli' } });
    await settle();
    const view = h.view().terminalView();
    try {
        const modules = modulesOf(view).filter(m => m.attackId === 'tm_a1');
        assert.ok(modules.length, 'the fixture has a module for the attack');
        for (const m of modules) assert.ok(/_attack_1$/.test(m.module), m.module);
        // The printed path is the one `use` takes back
        const typed = parse(`use ${modules[0].module}`, [], view, { prompt: 'msf' });
        assert.ok(JSON.stringify(typed).includes(modules[0].module), JSON.stringify(typed));
    } finally {
        h.end();
    }
});
