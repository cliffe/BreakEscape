// The eight check messages where a second sign also counts (Q3): the feedback names the sign the learner
// ticked, with a note of its own, and gives the others under "Also worth noticing". Marks don't change.
// Run with: node test/js/social-ca-separate-signs-named.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ca-separate-signs-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/helpers/step-stepper.js',
    'minigames/inbox-triage/inbox-triage-minigame.js', 'minigames/inbox-triage/triage-scoring.js', 'minigames/inbox-triage/triage-result.js',
    'minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-flags.js',
    'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js', 'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js', 'minigames/inbox-triage/triage-comparison.js',
    'minigames/inbox-triage/header-panel.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/scroll-cue.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/phish-rules.js',
    'systems/global-writer.js', 'systems/social-influence.js', 'ui/influence-bar.js',
    'utils/global-condition.js', 'utils/parse-literal.js','minigames/episode-runner/debrief-view.js', 'minigames/episode-runner/flip-view.js'
]) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {};
console.warn = () => {};
const ended = [];
window.MinigameFramework = { currentMinigame: null, endMinigame(success, result) { ended.push({ success, result }); } };
window.gameState = { globalVariables: {} };

const mod = (rel) => import(pathToFileURL(join(dir, rel)));
const { InboxTriageMinigame } = await mod('minigames/inbox-triage/inbox-triage-minigame.js');
const { chipLabel, groupSize } = await mod('minigames/inbox-triage/triage-flags.js');
const { renderDebrief } = await mod('minigames/episode-runner/debrief-view.js');

const AW = 'planning_notes/phishing_and_social_engineering/awareness';
const readJson = (rel) => JSON.parse(readFileSync(join(root, rel), 'utf8'));
const setsOf = (j) => (j.social || j).triageSets || [];
// Role -> source, and the messages with the sign that also counts (each a member of an either-tick group).
const ROLES = {
    hr: ['e2', { ha_passport_scans: ['secrecy_or_bypass'], hb_bank_details: ['secrecy_or_bypass'] }],
    helpdesk: ['e3', { ha_call_facilities: ['secrecy_or_bypass'], hb_coo_reset_bypass: ['vish_callback_pressure'] }],
    mobile: ['e6', {
        ma_colin_personal_number: ['secrecy_or_bypass', 'urgencyCalibrated'], ma_phone_bill_failed: ['lookalike_domain'],
        mb_fatima_vouchers: ['secrecy_or_bypass', 'urgencyCalibrated'], mb_parking_charge: ['lookalike_domain'],
    }],
};
const ROWS = Object.entries(ROLES).flatMap(([role, [src, ids]]) => ['pre', 'post'].flatMap((p) => ['ab', 'ba'].flatMap((o) => {
    const shell = `ca_${p}_${role}_${o}`;
    return setsOf(readJson(`scenarios/${shell}/scenario.json.erb`)).flatMap((set) => set.messages.filter((m) => ids[m.id])
        .map((m) => ({ name: `${shell} ${m.id}`, src, set, m, added: ids[m.id] })));
})));
const groupOf = ({ m }) => m.truth.flagAlternatives[0];
const flat = (n) => n.textContent.replace(/\s+/g, ' ');
const rows = (node, cls) => [...node.querySelectorAll('li')].filter((li) => li.classList.contains(cls)).map(flat);

let current = null;
function open(set) {
    current?.cleanup();
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const copy = { ...set, confirmPrompt: false };
    const scene = new InboxTriageMinigame(container, { set: copy, stage: set.stage, social: { triageSets: [copy] } });
    scene._sceneType = 'inbox-triage';
    window.MinigameFramework.currentMinigame = scene;
    scene.init();
    scene.start();
    current = scene;
    return scene;
}
const click = (node) => node.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));

// Play one real row: answer it, ticking `ticks`, then read the review card and the result screen. It is
// played on its own unless `others` adds rows (answered Report with nothing ticked).
function play({ set, m }, ticks, verdict = 'report', message = m, others = []) {
    const s = open({ ...set, messages: [message, ...others] });
    const q = (sel) => s.container.querySelector(sel);
    const answer = (id, v, chips) => {
        click(q(`.mail-row[data-id="${id}"]`));
        // The header ticks are offered only once the learner has opened the sender details.
        const details = q('.mail-details-toggle[aria-expanded="false"]');
        if (details) click(details);
        // By verdict, so a call's own buttons (Comply, Refuse, ...) are covered too.
        click(q(`.tri-verdict[data-verdict="${v}"]`));
        for (const c of chips) {
            const box = q(`input[data-chip="${c}"]`);
            assert.ok(box, `${id} offers ${c}`);
            box.checked = true;
            box.dispatchEvent(new window.Event('change', { bubbles: true }));
        }
        click(q('.tri-confirm'));
    };
    click(q('.tri-start'));
    answer(m.id, verdict, ticks);
    for (const o of others) answer(o.id, 'report', []);
    const card = q(`.tri-review-card[data-message-id="${m.id}"]`).cloneNode(true);
    click(q('.tri-review .tri-next'));
    return {
        card,
        item: q(`.tri-item[data-message-id="${m.id}"]`),
        wrongTicks: [...s.container.querySelectorAll('.tri-wrong-tick')].map((n) => n.textContent),
    };
}


test('eight messages, each in one pre and one post shell, word for word as in the source', () => {
    assert.equal(ROWS.length, 16);
    assert.equal(new Set(ROWS.map((r) => r.m.id)).size, 8);
    for (const r of ROWS) {
        const src = setsOf(readJson(`${AW}/${r.src}/defend.json`)).flatMap((s) => s.messages).find((m) => m.id === r.m.id);
        assert.deepEqual(r.m.truth, src.truth, r.name);
    }
});

test('every sign in the group has its own note, and no two say the same', () => {
    for (const r of ROWS) {
        assert.equal(r.m.truth.alternativesAreSeparateSigns, true, r.name);
        const notes = groupOf(r).map((id) => r.m.truth.perFlagNote[id]);
        assert.ok(notes.every((n) => typeof n === 'string' && n.trim()), r.name);
        assert.equal(new Set(notes).size, notes.length, r.name);
        for (const id of r.added) assert.ok(groupOf(r).includes(id), `${r.name} ${id}`);
    }
});

test('ticking the added sign names that sign with its own note, on the card and in the results', () => {
    for (const r of ROWS) for (const id of r.added) {
        const note = r.m.truth.perFlagNote[id].replace(/\s+/g, ' ');
        // After a right call the card has a "Caught:" row; after a wrong one the results list has it too.
        const named = (node, where) => {
            const li = [...node.querySelectorAll('li.tri-flag.caught')].filter((n) => !n.classList.contains('tri-flag-also'));
            assert.deepEqual(li.map((n) => n.dataset.flag), [id], `${r.name} ${id}: ${where}`);
            assert.ok(flat(li[0]).includes(note), `${r.name} ${id}: ${where}: ${flat(li[0])}`);
        };
        named(play(r, [id], 'report').card, 'card');
        named(play(r, [id], 'trust').item, 'results');
    }
});

test('the signs not ticked are "Also worth noticing", once each, never "Missed"', () => {
    for (const r of ROWS) for (const id of r.added) {
        const others = groupOf(r).filter((g) => g !== id);
        for (const node of Object.values(play(r, [id], 'report')).filter((n) => n?.querySelectorAll)) {
            const also = rows(node, 'tri-flag-separate');
            assert.equal(also.length, others.length, `${r.name} ${id}: ${also}`);
            for (const o of others) {
                const row = also.find((t) => t.includes(r.m.truth.perFlagNote[o].replace(/\s+/g, ' ')));
                assert.match(row || '', /Also worth noticing:/, `${r.name} ${o}`);
                if (groupSize(r.m.truth, id) <= 2) assert.ok(row.endsWith(`You only need one of the two: this or '${chipLabel(r.set, id)}'.`), `${r.name}: ${row}`);
            }
            // Said once, on the last row, after a full stop.
            const said = also.map((t) => t.includes('You only need one of'));
            assert.deepEqual(said, also.map((_, i) => i === also.length - 1), `${r.name}: ${also}`);
            assert.match(also.at(-1), /[.!?]['")]? You only need one of/, r.name);
            if (groupSize(r.m.truth, id) > 2) assert.match(also.at(-1), /You only need one of these signs\.$/, r.name);
        }
    }
});

test('two of three ticked: the "one was enough" sentence prints once', () => {
    const threes = ROWS.filter((r) => groupOf(r).length > 2);
    assert.ok(threes.length > 0);
    for (const r of threes) {
        const { card } = play(r, groupOf(r).slice(0, 2), 'report');
        assert.equal((flat(card).match(/You only need one of|was enough/g) || []).length, 1, `${r.name}: ${flat(card)}`);
    }
});

test('the row for the call-back sign on an email does not speak of a caller', () => {
    const r = ROWS.find((x) => x.m.id === 'hb_coo_reset_bypass');
    const row = play(r, ['vish_callback_pressure'], 'report').card.querySelector('li[data-flag="vish_callback_pressure"]');
    assert.match(flat(row), /The email puts you off ringing to check/);
    assert.doesNotMatch(flat(row), /Caller/);
});

test('ticking the whole group: the extra ones are acknowledged with the right count', () => {
    for (const r of ROWS) {
        const also = rows(play(r, groupOf(r), 'trust').card, 'tri-flag-also');
        assert.equal(also.length, groupOf(r).length - 1, `${r.name}: ${also}`);
        const end = groupOf(r).length > 2 ? /Any one of these signs was enough\.$/ : /Either one of these two was enough\.$/;
        assert.match(also.at(-1), end, r.name);
        assert.match(also.at(-1), /[.!?]['")]? (Any|Either) one of these/, r.name);
        for (const t of also.slice(0, -1)) assert.doesNotMatch(t, /was enough/, r.name);
    }
});

test('the mark is the same whichever sign of the group is ticked', () => {
    const score = (r, ticks) => play(r, ticks, 'report').card.querySelector('.tri-card-score')?.textContent;
    for (const r of ROWS) {
        const main = score(r, [groupOf(r)[0]]);
        assert.ok(main, r.name);
        for (const id of groupOf(r)) assert.equal(score(r, [id]), main, `${r.name} ${id}`);
    }
});

test('the episode debrief names the ticked sign too; an ordinary group keeps its main sign', () => {
    const debrief = (r, id, truth = r.m.truth) => {
        const host = document.createElement('div');
        const answer = { id: r.m.id, verdict: 'trust', flags: [id], score: 0 };
        renderDebrief(host, { result: { answers: [answer], percent: 0 }, set: { ...r.set, messages: [{ ...r.m, truth }] }, onFinish() {}, episodeTrims: true });
        return [...host.querySelectorAll('.aw-flag-caught')].map((li) => [li.dataset.flag, flat(li)]);
    };
    for (const r of ROWS) for (const id of r.added) {
        const [[flag, text], ...rest] = debrief(r, id);
        assert.equal(rest.length, 0, r.name);
        assert.equal(flag, id, r.name);
        assert.ok(text.includes(r.m.truth.perFlagNote[id].replace(/\s+/g, ' ')), `${r.name}: ${text}`);
        if (!r.m.truth.flags.includes(id)) {
            const { alternativesAreSeparateSigns, ...ordinary } = r.m.truth;
            assert.notEqual(debrief(r, id, ordinary)[0][0], id, r.name);
        }
    }
});
