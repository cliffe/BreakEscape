// A member stopped early on proof: the answer's doom block carries who and why for the threat's fall toast.
// Run with: node test/js/topic-clues-stopped-on-proof.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (p) => readFileSync(join(js, p), 'utf8');
const FIX = JSON.parse(readFileSync(join(here, 'fixtures/social_deduction/runtime-core.json'), 'utf8'));
const writerUrl = dataUrl(read('systems/global-writer.js'));
const evalUrl = dataUrl(read('systems/social-deduction.js'));
const stringsUrl = dataUrl(read('systems/deduction-strings.js'));
const idleUrl = dataUrl(read('systems/player-idle.js'));
const intelUrl = dataUrl(read('systems/social-intel.js').split("'./global-writer.js'").join(`'${writerUrl}'`));
const RT = await import(dataUrl(read('systems/deduction-runtime.js')
    .split("'./body-search.js'").join(`'${dataUrl(read('systems/body-search.js'))}'`)
    .split("'./social-deduction.js'").join(`'${evalUrl}'`)
    .split("'./deduction-strings.js'").join(`'${stringsUrl}'`)
    .split("'./player-idle.js'").join(`'${idleUrl}'`)
    .split("'./global-writer.js'").join(`'${writerUrl}'`)
    .split("'./social-intel.js'").join(`'${intelUrl}'`)));
const { default: Dispatcher } = await import(dataUrl(read('systems/npc-events.js')));

const clone = (v) => JSON.parse(JSON.stringify(v));

async function fallReason({ topic = true, earlyCatch = 'Proved and stopped: the tide falls back.' } = {}) {
    const social = clone(FIX.social);
    social.people = [{ id: 'ded_x', name: 'Dara' }];
    social.deduction.quests = { ded_x: { title: 'T', room: 'r' } };
    if (topic) social.deduction.topicClues = {}; else delete social.deduction.topicClues;
    const scenario = { social, doom: { max: 100 } };
    const written = [];
    globalThis.document = { body: { appendChild() {} }, createElement: () => ({ attrs: {}, style: {}, setAttribute() {}, remove() {} }) };
    globalThis.window = {
        gameState: { globalVariables: {} }, gameScenario: scenario, eventDispatcher: new Dispatcher(),
        gameAlert() {}, MinigameFramework: { currentMinigame: null }, addEventListener() {}, removeEventListener() {},
        stateSync: { nextClientTs() { return 1; }, applyServerWrites(a) { written.push(clone(a)); }, async sync() {}, async syncConfirmed() { return true; } }
    };
    const answer = { ok: true, doom: { level: 40 }, ...(earlyCatch ? { earlyCatch } : {}) };
    const rt = RT.installDeductionRuntime({ scenario, dispatcher: window.eventDispatcher, api: { async post() { return clone(answer); } } });
    await rt.doSettle('ded_x');
    rt.uninstall();
    return written[0]?.doom?.fallReason;
}

test('the settle that stops a member early names them', async () => {
    assert.equal(await fallReason(), 'Dara was stopped on proof.');
});

test('no early catch, or no topic clues: nothing is added', async () => {
    assert.equal(await fallReason({ earlyCatch: null }), undefined);
    assert.equal(await fallReason({ topic: false }), undefined);
});

async function noProofToasts({ noProof = true, label = 'Tide', strings } = {}) {
    const social = clone(FIX.social);
    social.people = [{ id: 'ded_x', name: 'Dara' }];
    social.deduction.quests = { ded_x: { title: 'T', room: 'r' } };
    social.deduction.topicClues = {};
    if (strings) social.deduction.strings = strings;
    const scenario = { social, doom: { max: 100, label } };
    const said = [];
    globalThis.document = { body: { appendChild() {} }, createElement: () => ({ attrs: {}, style: {}, setAttribute() {}, remove() {} }) };
    globalThis.window = {
        gameState: { globalVariables: {} }, gameScenario: scenario, eventDispatcher: new Dispatcher(),
        gameAlert(text, type, title) { said.push([title, text]); }, MinigameFramework: { currentMinigame: null }, addEventListener() {}, removeEventListener() {},
        stateSync: { nextClientTs() { return 1; }, applyServerWrites() {}, async sync() {}, async syncConfirmed() { return true; } }
    };
    const rt = RT.installDeductionRuntime({ scenario, dispatcher: window.eventDispatcher, api: { async post() { return { ok: true, settled: true, ...(noProof ? { noProof: true } : {}) }; } } });
    await rt.doSettle('ded_x');
    await rt.doSettle('ded_x');
    rt.uninstall();
    return said.filter(([, text]) => /proof/i.test(text));
}

test('a member beaten without proof is told once why the threat stays', async () => {
    assert.deepEqual(await noProofToasts(), [['Tide', 'You had no proof on Dara, so the Tide stays.']]);
    assert.deepEqual(await noProofToasts({ label: 'The Dark', strings: { stayedNoProof: 'No proof, <name>: <threat>.' } }), [['Dark', 'No proof, Dara: the Dark.']]);
    assert.deepEqual(await noProofToasts({ noProof: false }), []);
});
