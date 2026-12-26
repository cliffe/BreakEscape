// ca20 "Later that day", Lorna's call left unfinished: nobody chose it, so the flip card and the
// debrief recap carry the option's `unfinished` marker instead of wording it as the learner's call.
// Run with: node test/js/ca20-unfinished-call.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderScenario } from './helpers/mapping-sim.mjs';
import { cleanRecapList, montageProps, worldSandboxRecap } from '../../public/break_escape/js/minigames/episode-runner/episode-model.js';

const { scenario, error } = renderScenario('ca20_remote_and_mobile_working');
const skip = error || false;
const ep = scenario?.social?.awarenessEpisode;
const card = (pick) => montageProps(ep, null, { ca20_call_pick: pick }).beats.find((b) => b.id === 'cafe_call');
const recap = (pick) => worldSandboxRecap(ep, { ca20_call_pick: pick }).find((r) => r.beat === 'cafe_call');

test('an unfinished call is marked unfinished on the card and in the recap', { skip }, () => {
    assert.equal(card('unfinished').unfinished, true);
    assert.equal(card('unfinished').taken, true);
    assert.equal(recap('unfinished').unfinished, true);
});

test('a call the learner did make carries no marker', { skip }, () => {
    for (const pick of ['read_it_out', 'rang_back_cafe', 'call_back']) assert.equal(card(pick).unfinished, undefined);
    assert.equal(recap('read_it_out').unfinished, undefined);
});

// The debrief reads the saved recap, not worldSandboxRecap's own output, so go the same way.
test('the saved recap keeps the marker and the debrief does not say "You chose"', { skip }, async () => {
    const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
    globalThis.window = dom.window;
    globalThis.document = dom.window.document;
    globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
    window.gameState = { globalVariables: {} };
    const { renderDebrief } = await import('../../public/break_escape/js/minigames/episode-runner/debrief-view.js');
    const draw = (pick) => {
        document.body.textContent = '';
        const root = document.createElement('div');
        document.body.append(root);
        const sandboxRecap = cleanRecapList(worldSandboxRecap(ep, { ca20_call_pick: pick }));
        renderDebrief(root, { result: { answers: [], score: 0, total: 0 }, set: { messages: [] }, strings: ep.strings, globals: {}, sandboxRecap, onFinish() {} });
        return root.querySelector('.aw-sandbox-recap-move')?.textContent ?? '';
    };
    const unfinished = draw('unfinished');
    assert.match(unfinished, /^Left unfinished\. The safer move was /);
    assert.doesNotMatch(unfinished, /You chose/);
    assert.match(draw('read_it_out'), /^You chose /);
});
