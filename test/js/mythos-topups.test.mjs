// A mission that has more tokens to be had says so in the help and when a step can't be paid for; no other does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount, loadFixture, settle, imp } from './support/network-view-harness.mjs';

const { assistantSettings, outLine, withTopUps, MYTHOS_LINES } = await imp('minigames/network-view/mythos.js');
const { forgetAssistantMemory } = await imp('minigames/network-view/hail-runner.js');
const { nextStep } = await imp('minigames/network-view/network-view-map.js');
const MORE = 'You can find or earn more tokens as you play.';
test.beforeEach(() => forgetAssistantMemory());
test.afterEach(() => { window.MinigameFramework?.endMinigame?.(false, null); });

test('only topUps: true turns the words on', () => {
    for (const raw of [true, {}, { topUps: false }, { topUps: 'yes' }, { topUps: 1 }]) {
        const s = assistantSettings(raw);
        assert.ok(!('topUps' in s));
        assert.equal(withTopUps(s, 'Words.'), 'Words.');
        assert.ok(!outLine(s, { left: 5, need: 1200 }).includes(MORE));
    }
    const s = assistantSettings({ topUps: true });
    assert.equal(outLine(s, { left: 5, need: 1200 }), `Not enough Mythos tokens for this: 5 left, 1,200 needed. You can still attack it yourself. ${MORE}`);
    assert.ok(outLine(s, { left: 0, need: 1200 }).startsWith('Out of Mythos tokens'));
    assert.equal(withTopUps(s, ''), '', 'nothing said: nothing added');
});

for (const topUps of [true, false]) {
    test(`the panel with topUps ${topUps}: the help and the too-few line`, async () => {
        const h = await mount(loadFixture('techniques'), { hold: true, params: { assistant: { tokens: 5, topUps }, hailGapMs: 0 } });
        await settle();
        const el = (s) => h.view().container.querySelector(`[data-panel-host="web"] ${s}`);
        assert.equal(el('.nv-hail-status').textContent.endsWith(MORE), topUps);
        assert.equal(el('[data-assistant-about]').textContent, topUps ? `${MYTHOS_LINES.help} ${MORE}` : MYTHOS_LINES.help);
    });
}

test('a compromised machine with more open is not told to read on as if nothing had been won', () => {
    const f = (id, extra = {}) => ({ id, hostId: 'h', service: 'a', status: 'confirmed', needs: [], ...extra });
    const row = { id: 'h', kind: 'device', name: 'Printer', services: [{ name: 'a' }], findings: [f('one'), f('two')] };
    const view = { hosts: [row], techniques: { t: { name: 'T', itemId: 'c' } } };
    const checked = () => true;
    assert.match(nextStep(view, row, null, { checked }), /^Next: read about the vulnerability/);
    const workedBy = new Map([['one', { grant: 'record', techniqueId: 't' }]]);
    const line = nextStep(view, row, null, { checked, workedBy });
    assert.equal(line, 'Next: try what is still open here, or choose another machine.');
});

test('the room is handed the same words, from the mission setting alone', async () => {
    const { mythosConfig } = await imp('systems/mythos-run.js');
    const was = window.gameScenario;
    try {
        window.gameScenario = { networkView: { assistant: { topUps: true } } };
        assert.equal(mythosConfig().more, MORE);
        window.gameScenario = { networkView: { assistant: {} } };
        assert.ok(!('more' in mythosConfig()));
    } finally { window.gameScenario = was; }
});
