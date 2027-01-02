// A listed plain opener told in talk ("she trusts you"): the browser does not hold the fact, so the ink's #grant_fact is
// claimed, and the answer's serverGlobals (tc_open_<s>) opens the "Ask about..." choice with no reload.
// Real path here: social-intel grantFact, deduction-runtime claim, StateSync.applyServerWrites, the global writer,
// apply-actions, then gateContextFor/gateOf. Only the server's answer is a stub.
// Run with: node test/js/topic-clue-talk-claim-opener.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
/** A data URL of the module at `p`, with each `'<specifier>'` in `imports` pointed at its URL. */
const moduleUrl = (p, imports = {}) => dataUrl(Object.entries(imports)
    .reduce((src, [spec, url]) => src.split(`'${spec}'`).join(`'${url}'`), readFileSync(join(js, p), 'utf8')));
const { createRouteStub } = await import('./fixtures/social_deduction/route-stub.mjs');

for (const k of ['log', 'info', 'debug']) console[k] = () => {};
globalThis.window = { breakEscapeConfig: { gameId: 1, apiBasePath: '/games/1', csrfToken: 't' } };

const writerUrl = moduleUrl('systems/global-writer.js');
const stringsUrl = moduleUrl('systems/deduction-strings.js');
const intelUrl = moduleUrl('systems/social-intel.js', { './global-writer.js': writerUrl });
const parseUrl = moduleUrl('utils/parse-literal.js');
const escapeUrl = moduleUrl('utils/escape-html.js');
const dashesUrl = moduleUrl('utils/display-dashes.js');
const configUrl = moduleUrl('config.js');
const apiUrl = moduleUrl('api-client.js', { './config.js': configUrl });

const RT = await import(moduleUrl('systems/deduction-runtime.js', {
    './body-search.js': moduleUrl('systems/body-search.js'),
    './social-deduction.js': moduleUrl('systems/social-deduction.js'),
    './deduction-strings.js': stringsUrl,
    './player-idle.js': moduleUrl('systems/player-idle.js'),
    './global-writer.js': writerUrl,
    './social-intel.js': intelUrl
}));
const { applyActions } = await import(moduleUrl('systems/apply-actions.js', {
    '../utils/display-dashes.js': dashesUrl,
    '../utils/author-html.js': moduleUrl('utils/author-html.js', { './escape-html.js': escapeUrl, './display-dashes.js': dashesUrl }),
    '../utils/conditional-text.js': moduleUrl('utils/conditional-text.js', { './parse-literal.js': parseUrl }),
    './global-writer.js': writerUrl,
    './social-intel.js': intelUrl
}));
const { StateSync } = await import(moduleUrl('state-sync.js', { './api-client.js': apiUrl, './config.js': configUrl }));
const { writeGlobal } = await import(writerUrl);
const intel = await import(intelUrl);
const G = await import(moduleUrl('minigames/helpers/choice-gate.js', {
    '../../systems/deduction-strings.js': stringsUrl,
    './influence-view.js': moduleUrl('minigames/helpers/influence-view.js', { '../../systems/deduction-strings.js': stringsUrl })
}));
const { default: Dispatcher } = await import(moduleUrl('systems/npc-events.js'));

const settle = async (n = 8) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

const FACT = 'ash_trusts_you';
const ENTRY = { text: 'Ash will talk to you now.', label: 'Ash trusts you' };

/** A topic case just loaded: nothing earned about Ash, so the view and tc_open_ash both say shut. */
function setup(serverGlobals) {
    G.localAsked.clear();
    const dispatcher = new Dispatcher();
    const scenario = {
        social: {
            people: [{ id: 'ash', name: 'Ash' }, { id: 'bram', name: 'Bram' }],
            intelFacts: {}, // the listed plain fact is withheld until earned
            deduction: {
                suspects: ['ash', 'bram'],
                hearsayClaims: true,
                topicClues: { openers: { ash: false, bram: false }, asked: [], askCap: 3, askCount: {}, tiles: { location: 1, interests: 2, belongings: 2 } }
            }
        }
    };
    Object.assign(globalThis.window, {
        gameState: { globalVariables: { tc_open_ash: false, tc_open_bram: false } },
        gameScenario: scenario,
        eventDispatcher: dispatcher,
        npcConversationStateManager: { isGlobalVariable: () => true, broadcastGlobalVariableChange() {} },
        gameAlert() {},
        addNote: () => ({ id: 1 }),
        applyActions,
        addEventListener() {},
        removeEventListener() {}
    });
    const sync = new StateSync();
    sync.writeGlobal = writeGlobal;
    sync.sync = () => {}; // no server to sync to: only the claim's answer matters here
    sync.syncConfirmed = async () => true;
    window.stateSync = sync;
    const stub = createRouteStub({
        suspects: ['ash', 'bram'],
        cells: { [FACT]: ENTRY },
        writes: serverGlobals ? { fact: { serverGlobals } } : {}
    });
    const log = [];
    const api = {
        async post(endpoint, body) {
            log.push({ endpoint, body });
            return stub.handle(endpoint.split('/').pop(), body).body;
        }
    };
    const rt = RT.installDeductionRuntime({ scenario, dispatcher, api });
    return { rt, log };
}

const askAsh = () => G.gateOf(['ask_about'], G.gateContextFor('ash'));
const say = () => intel.grantFact(FACT, { source: 'ink', npcId: 'ash' }); // the #grant_fact Ash's ink runs

test('the claim answer carries tc_open_ash: Ask about opens without a reload', async () => {
    const t = setup({ tc_open_ash: true });
    assert.match(askAsh().reason || '', /Find out something about Ash first/, 'greyed before the talk');
    assert.deepEqual(say(), { granted: false, pending: true, id: FACT });
    await settle();
    assert.deepEqual(t.log.map((l) => l.body), [{ fact: FACT, via: 'npc', id: 'ash' }]);
    assert.deepEqual(window.gameScenario.social.intelFacts[FACT], ENTRY, 'the fact is held');
    assert.equal(window.gameState.globalVariables.tc_open_ash, true);
    assert.equal(window.gameScenario.social.deduction.topicClues.openers.ash, false, 'the load-time view is not rebuilt');
    assert.deepEqual(askAsh(), { askAbout: true });
    assert.ok(G.gateOf(['ask_about'], G.gateContextFor('bram')).reason, 'Bram stays greyed');
    t.rt.uninstall();
});

test('control: the same claim with no serverGlobals in the answer leaves Ask about greyed', async () => {
    const t = setup(null);
    say();
    await settle();
    assert.equal(t.log.length, 1);
    assert.deepEqual(window.gameScenario.social.intelFacts[FACT], ENTRY, 'the fact is still held');
    assert.match(askAsh().reason || '', /Find out something about Ash first/);
    t.rt.uninstall();
});
