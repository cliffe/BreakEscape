// CA0 baseline fixes for ca11 (misdirected data):
//   B1  every ca11 bark fits one world-bubble page (Yusuf's 126-character printout bark was cut short)
//   B2  scoring.deleteCountsAsCaught:false leaves a deleted phish out of phishCaught (opt-in)
//   B3  neither variant carries the (removed) data-access request item or its wording
// Run with: bin/test-js test/js/social-ca11-scoring.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dom = new (await import('jsdom')).JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
window.gameState = { globalVariables: {} };
const inert = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : inert()), apply: () => inert(), set: () => true });
globalThis.AudioContext = window.AudioContext = function AudioContext() { return inert(); };
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const { scoreTriage } = await imp('minigames/inbox-triage/triage-scoring.js');
const { pageLine } = await imp('systems/npc-world-bubbles.js');

const VARIANTS = ['ca11_misdirected_data', 'ca11_misdirected_data_defend'];
const load = (d) => JSON.parse(readFileSync(join(root, 'scenarios', d, 'scenario.json.erb'), 'utf8'));
const setOf = (sc) => sc.social.triageSets.find((s) => s.id === 'e11_carrholme_desk');
const answers = (...pairs) => pairs.map(([id, verdict]) => ({ id, verdict }));

function strings(node, out = []) {
    if (Array.isArray(node)) node.forEach((n) => strings(n, out));
    else if (node && typeof node === 'object') {
        for (const [k, v] of Object.entries(node)) {
            if (/^(bark|barks|chatter|lines)$/.test(k)) {
                const walk = (x) => (typeof x === 'string' ? out.push(x) : Array.isArray(x) ? x.forEach(walk) : x && typeof x === 'object' ? Object.values(x).forEach(walk) : null);
                walk(v);
            } else strings(v, out);
        }
    }
    return out;
}

test('B1: every ca11 bark line fits one pageLine() page', () => {
    for (const d of VARIANTS) {
        const lines = strings(load(d).rooms);
        for (const line of lines) {
            assert.equal(pageLine(line).length, 1, `${d}: bark pages (${line.length} chars): ${line}`);
            assert.ok(line.length <= 72, `${d}: bark too long: ${line}`);
        }
    }
    const yusuf = strings(load(VARIANTS[0]).rooms);
    assert.ok(yusuf.some((l) => l.startsWith("There's a note in our tray")), 'the tray-note bark is still there, split');
});

test('B1: the split printout barks stay in order, none sets kit_ca11_done, and the barks stay one bubble page', () => {
    const yusuf = Object.values(load(VARIANTS[0]).rooms).flatMap((r) => r.npcs || []).find((n) => n.id === 'kit_yusuf_demir');
    const ms = yusuf.eventMappings;
    const barks = ms.filter((m) => m.bark && /kit_ca11_at_tray|kit_yusuf_demir/.test(m.eventPattern));
    assert.equal(barks.length, 4);
    // The tray choice now ends in Yusuf's ink (#set_global) or the 145 s fallback timer, so no bark may finish the task early.
    assert.ok(!ms.some((m) => m.setGlobal?.kit_ca11_done === true), 'no Yusuf mapping sets kit_ca11_done');
    const lastPrintout = Math.max(...ms.map((m, i) => (m.bark && /kit_ca11_at_tray|kit_yusuf_demir/.test(m.eventPattern) ? i : -1)));
    assert.equal(ms[lastPrintout].delayMs, 10500, 'the last printout bark is the 10500 ms one (server keys by index)');
    const tail = ms.slice(lastPrintout + 1);
    assert.equal(tail.length, 4, 'Yusuf\'s four episode barks are appended after it');
    assert.ok(tail.every((m) => m.bark && m.onceOnly === true), 'each appended bark fires once');
    const delays = barks.slice(1).map((m) => m.delayMs).sort((a, b) => a - b);
    assert.deepEqual(delays, [3500, 7000, 10500]);
    for (const m of ms.filter((x) => x.bark)) assert.ok(m.bark.length <= 72, `bark fits one bubble page (${m.bark.length}): ${m.bark}`);
});

test('R1 fix: the three delayed tray barks play only while no tray choice is made (guard, no ||)', () => {
    const yusuf = Object.values(load(VARIANTS[0]).rooms).flatMap((r) => r.npcs || []).find((n) => n.id === 'kit_yusuf_demir');
    const tray = yusuf.eventMappings.filter((m) => m.bark && m.eventPattern === 'global_variable_changed:kit_ca11_at_tray' && m.delayMs);
    assert.deepEqual(tray.map((m) => m.delayMs).sort((a, b) => a - b), [3500, 7000, 10500]);
    for (const m of tray) {
        assert.ok(m.condition.includes("&& globalVars.kit_ca11_room_choice === ''"), `${m.delayMs} ms bark is guarded on the live choice: ${m.condition}`);
        assert.ok(!m.condition.includes('||'), 'the guard is a plain conjunction');
    }
});

test('B2: a deleted phish is not counted as caught when deleteCountsAsCaught is false', () => {
    const set = setOf(load(VARIANTS[0]));
    assert.equal(set.scoring.deleteCountsAsCaught, false);
    const phish = set.messages.filter((m) => m.truth?.isPhish);
    assert.ok(phish.length >= 2);
    const del = phish.map((m) => [m.id, 'delete']);
    const flagged = scoreTriage({ messages: set.messages, answers: answers(...del), scoring: set.scoring });
    assert.equal(flagged.phishCaught, 0);
    assert.equal(flagged.phishTotal, phish.length);
    const mixed = scoreTriage({ messages: set.messages, answers: answers([phish[0].id, 'delete'], [phish[1].id, 'report']), scoring: set.scoring });
    assert.equal(mixed.phishCaught, 1);
    const ver = scoreTriage({ messages: set.messages, answers: answers([phish[0].id, 'verify']), scoring: set.scoring });
    assert.equal(ver.phishCaught, 1);
    assert.match(set.labels.phishCaughtLabel, /reported or checked/);
    assert.doesNotMatch(set.labels.phishCaughtLabel, /deleted/);
});

test('B2: default unchanged: without the flag Delete still counts as caught', () => {
    const set = setOf(load(VARIANTS[0]));
    const phish = set.messages.filter((m) => m.truth?.isPhish);
    const del = answers(...phish.map((m) => [m.id, 'delete']));
    for (const scoring of [null, {}, { deleteCountsAsCaught: true }, { criticalPenalty: 5 }]) {
        assert.equal(scoreTriage({ messages: set.messages, answers: del, scoring }).phishCaught, phish.length);
    }
});

test('B2: both ca11 variants carry the flag and the validator accepts it', () => {
    for (const d of VARIANTS) assert.equal(setOf(load(d)).scoring.deleteCountsAsCaught, false, d);
    const rb = readFileSync(join(root, 'scripts/validate_social/triage.rb'), 'utf8');
    assert.match(rb, /deleteCountsAsCaught/);
    const schema = JSON.parse(readFileSync(join(root, 'scripts/scenario-schema.json'), 'utf8'));
    assert.ok(JSON.stringify(schema).includes('"deleteCountsAsCaught"'));
});

test('B3: neither variant carries the data-access item or text about requests (caepfix ca11-4 removed it from both)', () => {
    for (const d of VARIANTS) {
        const sc = load(d);
        const set = setOf(sc);
        assert.ok(!set.messages.some((x) => x.id === 'e11_sar_everything'), `${d}: the item is gone`);
        assert.ok(!JSON.stringify(set).includes('data_rights_request'), `${d}: no dead data_rights_request entries`);
        const text = readFileSync(join(root, 'scenarios', d, 'scenario.json.erb'), 'utf8');
        assert.ok(!/send me everything you hold on me/.test(text), `${d}: no data-request example left in the intro or Monday card`);
        assert.ok(!/request to see or delete/.test(text), `${d}: no data-request wording left`);
    }
});

test('Payroll notice: Verify is an accepted catch, with part marks, and the full objective counts six', () => {
    const sc = load('ca11_misdirected_data');
    const set = setOf(sc);
    assert.deepEqual(set.outcome.messageCaughtVerdicts.e11_payroll_notice, ['report', 'verify']);
    assert.equal(set.outcome.messageGlobals.e11_payroll_notice, 'kit_ca11_payroll_caught');
    const m = set.messages.find((x) => x.id === 'e11_payroll_notice');
    const pts = (verdict) => scoreTriage({ messages: [m], answers: answers([m.id, verdict]), scoring: set.scoring }).perMessage[0].verdictPoints;
    assert.equal(pts('verify'), 30);
    assert.ok(pts('report') > pts('verify'));
    assert.match(set.messages.find((x) => x.id === 'e11_wrong_sam_breach').truth.ifTrusted, /someone reported or checked the Payroll notice/);
    assert.equal(set.messages.length, 6);
    assert.match(sc.objectives[0].description, /six items/);
});

test('B4: the full ca11 scenario carries the play stage, practice, landed global and no exercise wording', () => {
    const raw = readFileSync(join(root, 'scenarios/ca11_misdirected_data/scenario.json.erb'), 'utf8');
    assert.ok(!/authorised/i.test(raw), 'no "authorised" left');
    const d = JSON.parse(raw);
    const ep = d.social.awarenessEpisode;
    assert.deepEqual(ep.stages, ['brief', 'play', 'flip', 'defend', 'debrief']);
    assert.equal(ep.play.scene, 'sheet-marker');
    assert.equal(ep.play.params.mode, 'taker');
    assert.equal(ep.play.landedGlobal, 'kit_ca11_landed');
    assert.equal(d.globalVariables.kit_ca11_landed, false);
    assert.equal(ep.defend.practice.params.mode, 'sender');
    assert.equal(ep.mistake, undefined);
    assert.equal(ep.flip, undefined);
    assert.ok(ep.strings.flipPlay.landed && ep.strings.flipPlay.missed);
    const ids = d.social.triageSets[0].messages.map((m) => m.id);
    assert.deepEqual(ids, ['e11_wrong_sam_breach', 'e11_payroll_notice', 'e11_payroll_lookalike', 'e11_wychbourne_inbound', 'e11_cardigan_update', 'e11_rota_sent']);
});

test('ca11 notepad UX: the covering email, the speakers and the call lines are scenario data; the Payroll clerk is a cast sprite not already in ca11', () => {
    const raw = readFileSync(join(root, 'scenarios/ca11_misdirected_data/scenario.json.erb'), 'utf8');
    const d = JSON.parse(raw);
    const taker = d.social.awarenessEpisode.play.params.taker;
    assert.equal(taker.email.subject, "Overtime for Friday's run");
    assert.match(taker.email.from, /Yusuf Demir <yusuf\.demir@/);
    assert.match(taker.email.to, /^Sam W </);
    assert.ok(!/Covering email/.test(raw), 'the quoted "Covering email:" prefix is gone');
    assert.equal(taker.strings.pickRow, undefined);
    assert.equal(taker.strings.briefing, undefined);
    assert.equal(taker.strings.title, "Sam W's overtime sheet", 'the scene title is scenario data; the engine default is generic');
    assert.match(taker.plan, /^Ring Payroll as one of these people/);
    assert.equal(taker.speakers.you, undefined, 'the player face is the learner avatar');
    assert.ok(taker.strings.hint1 && taker.strings.hint2 && taker.strings.step1 && taker.strings.step2 && taker.strings.step3, 'steps and nudges are scenario data');
    assert.ok(!/give up/i.test(taker.strings.stopButton));
    const clerk = taker.speakers.payroll.spriteSheet;
    const inScenario = JSON.stringify(d.rooms);
    assert.ok(!inScenario.includes(`"${clerk}"`), 'the clerk is not on screen in ca11');
    assert.ok(readFileSync(join(root, `public/break_escape/assets/characters/${clerk}_headshot.png`)).length > 0, 'the clerk has a headshot file');
    assert.equal(d.social.awarenessEpisode.stepLabels.play, 'The notepad', 'stage name unchanged');
    for (const k of ['opener', 'securityLine', 'doneLine', 'ringing']) assert.ok(taker.strings[k], k);
});
