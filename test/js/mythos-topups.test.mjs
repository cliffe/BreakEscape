// A mission that has more tokens to be had says so in the help and when a step can't be paid for; no other does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount, loadFixture, settle, imp } from './support/network-view-harness.mjs';

const { assistantSettings, roleTokens, usesLine, outLine, withTopUps, MYTHOS_LINES } = await imp('minigames/network-view/mythos.js');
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
        assert.equal(el('[data-assistant-about]').textContent, topUps ? `${MYTHOS_LINES.help} ${MYTHOS_LINES.helpHints} ${MORE}` : `${MYTHOS_LINES.help} ${MYTHOS_LINES.helpHints}`);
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

const PEOPLE = { tokens: 3200, tokensGlobal: 'mythos_tokens', people: true };
const ROLES = [{ id: 'con', assistantUses: ['people'], startGlobals: { mythos_tokens: 6400 } }, { id: 'other' }];

test('the role\'s start and uses: the role\'s value, else the global\'s, else tokens', () => {
    const s = assistantSettings(PEOPLE);
    const scenario = { playerRoles: ROLES, globalVariables: { mythos_tokens: 4000 } };
    assert.deepEqual(roleTokens(s, scenario, 'con'), { start: 6400, uses: ['people'] });
    assert.deepEqual(roleTokens(s, scenario, 'other'), { start: 4000, uses: ['machines', 'people'] });
    assert.deepEqual(roleTokens(s, {}, undefined), { start: 3200, uses: ['machines', 'people'] });
});

test('a role that starts on 0 tokens shows 0; an unset or invalid value shows the default', () => {
    const s = assistantSettings(PEOPLE);
    const withStart = (v) => ({ playerRoles: [{ id: 'r', startGlobals: { mythos_tokens: v } }] });
    assert.equal(roleTokens(s, withStart(0), 'r').start, 0);
    assert.equal(roleTokens(s, { playerRoles: [{ id: 'r' }], globalVariables: { mythos_tokens: 0 } }, 'r').start, 0);
    for (const bad of [-5, 'x', NaN, Infinity, null, undefined]) assert.equal(roleTokens(s, withStart(bad), 'r').start, 3200, `invalid: ${bad}`);
});

for (const people of [true, false]) {
    test(`the help with people ${people}`, async () => {
        // mount() empties gameState, so no role here: the global's start reaches the help
        window.gameScenario = { playerRoles: ROLES, globalVariables: { mythos_tokens: 6400 } };
        const h = await mount(loadFixture('techniques'), { hold: true, params: { assistant: { ...PEOPLE, people }, hailGapMs: 0 } });
        await settle();
        const about = h.view().container.querySelector('[data-panel-host="web"] [data-assistant-about]').textContent;
        const line = usesLine({ name: 'Mythos', start: 6400, uses: ['machines', 'people'] });
        assert.equal(about, people ? `${MYTHOS_LINES.help} ${MYTHOS_LINES.helpPeople} ${line} ${MYTHOS_LINES.helpHints}` : `${MYTHOS_LINES.help} ${MYTHOS_LINES.helpHints}`);
        delete window.gameScenario;
    });
}

for (const [id, button] of [['con', false], ['hack', true], ['other', true]]) {
    test(`the map for the role '${id}': ${button ? 'the button is there' : 'no button, a line saying why, and no run'}`, async () => {
        const was = [window.gameScenario, window.gameState];
        try {
            window.gameScenario = { playerRoles: [...ROLES, { id: 'hack', assistantUses: ['machines'] }], globalVariables: { mythos_tokens: 6400 } };
            const h = await mount(loadFixture('techniques'), { hold: true, params: { assistant: PEOPLE, hailGapMs: 0 } });
            await settle();
            window.gameState.globalVariables = { player_role: id, mythos_tokens: 6400 }; // mount clears them
            h.view().redraw();
            const panel = h.view().container.querySelector('[data-panel-host="web"]');
            assert.equal(!!panel.querySelector('[data-hail]'), button);
            const why = 'Your Mythos only works on people. You can still hack it yourself.';
            assert.equal(panel.textContent.includes(why), !button);
            if (!button) {
                assert.equal(await h.view().runHail('web'), null, 'a cast from the room starts nothing');
                h.view().hailPress('web');
                await settle();
                assert.ok(!h.view().hail?.running && !h.view()._askingPrice);
            }
        } finally { [window.gameScenario, window.gameState] = was; }
    });
}
