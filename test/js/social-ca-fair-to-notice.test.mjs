// truth.fairToNotice on the real Cyber Aware check rows: the "Fair to notice:" line on the review card and
// in the result screen's sign list, and the data behind it (24 entries, the plainer greeting label).
// Run with: node test/js/social-ca-fair-to-notice.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ca-fair-notice-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/helpers/step-stepper.js',
    'minigames/inbox-triage/inbox-triage-minigame.js', 'minigames/inbox-triage/triage-scoring.js', 'minigames/inbox-triage/triage-result.js',
    'minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-flags.js',
    'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js', 'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js', 'minigames/inbox-triage/triage-comparison.js',
    'minigames/inbox-triage/header-panel.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/phish-rules.js',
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
const F = await mod('minigames/inbox-triage/triage-flags.js');

const AW = 'planning_notes/phishing_and_social_engineering/awareness';
const SOURCES = ['checks_v2/general_v2', 'checks_v2/data_conduct', 'e1/defend', 'e2/defend', 'e3/defend', 'e4/defend', 'e6/defend'];
const ROLES = ['general_v2', 'data_conduct', 'finance', 'hr', 'helpdesk', 'executive', 'mobile'];
const SHELLS = ROLES.flatMap((r) => ['pre', 'post'].flatMap((p) => ['ab', 'ba'].map((o) => `ca_${p}_${r}_${o}`)));
const readJson = (rel) => JSON.parse(readFileSync(join(root, rel), 'utf8'));
const setsOf = (j) => (j.social || j).triageSets || [];
const shells = Object.fromEntries(SHELLS.map((n) => [n, setsOf(readJson(`scenarios/${n}/scenario.json.erb`))]));
const sourceSets = new Map(SOURCES.flatMap((s) => setsOf(readJson(`${AW}/${s}.json`))).filter((s) => /_form_[ab]$/.test(s.id)).map((s) => [s.id, s]));

// One row per message that carries the map, taken from the pre shells (which hold both forms).
const ROWS = SHELLS.filter((n) => n.startsWith('ca_pre_')).flatMap((n) => shells[n].flatMap((set) =>
    set.messages.filter((m) => m.truth.fairToNotice).map((m) => ({ shell: n, set, m }))));
const ENTRIES = ROWS.flatMap((r) => Object.entries(r.m.truth.fairToNotice).map(([id, line]) => ({ ...r, id, line })));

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

// Every sentence of every text leaf; a sentence that comes up twice was printed twice.
function repeated(node) {
    const leaves = [...node.querySelectorAll('*')].filter((n) => !n.children.length);
    const sentences = leaves.flatMap((n) => n.textContent.split(/(?<=[.!?])\s+/)).map((t) => t.trim()).filter((t) => t.length > 25);
    return sentences.filter((t, i) => sentences.indexOf(t) !== i);
}
const count = (node, text) => node.textContent.split(text).length - 1;

test('the pre shells carry 24 entries on 21 messages', () => {
    assert.equal(ENTRIES.length, 24);
    assert.equal(ROWS.length, 21);
});

for (const verdict of ['report', 'verify', 'delete']) {
    test(`each entry, on ${verdict}: "Fair to notice:" and its line once on the card and once in the sign list`, () => {
        // Only the sets with the Verify choice offer it (general_v2 and HR do not).
        const entries = ENTRIES.filter((e) => verdict !== 'verify' || e.set.verifyVerdict);
        assert.ok(entries.length >= (verdict === 'verify' ? 15 : 24), `${entries.length} entries`);
        for (const e of entries) {
            const at = `${e.m.id}.${e.id} ${verdict}`;
            const { card, item } = play(e, [e.id], verdict);
            for (const [where, node, sel] of [['card', card, '.tri-false-flags'], ['result', item, '.tri-item-signs']]) {
                const li = node.querySelector(`${sel} .tri-false-flag[data-flag="${e.id}"]`);
                assert.ok(li, `${where} row ${at}`);
                assert.ok(li.classList.contains('tri-fair-notice'), `${where} class ${at}`);
                assert.equal(li.querySelector('.tri-flag-word').textContent, 'Fair to notice:', `${where} ${at}`);
                assert.equal(li.querySelector('.tri-flag-text').textContent, e.line, `${where} ${at}`);
                assert.equal(count(node, e.line), 1, `${where} once ${at}`);
                assert.equal(count(node, 'Fair to notice'), 1, `${where} one lead ${at}`);
                assert.deepEqual(repeated(node), [], `${where} repeats ${at}`);
            }
        }
    });
}

test('both reasons ticked together on a message with two entries: each line once', () => {
    for (const r of ROWS.filter((x) => Object.keys(x.m.truth.fairToNotice).length > 1)) {
        const { card, item } = play(r, Object.keys(r.m.truth.fairToNotice));
        for (const line of Object.values(r.m.truth.fairToNotice)) {
            assert.equal(count(card, line), 1, r.m.id);
            assert.equal(count(item, line), 1, r.m.id);
        }
        assert.deepEqual([...repeated(card), ...repeated(item)], [], r.m.id);
    }
});

test('wrong-tick list: a fair tick on a phish is left out, one on a genuine message stays factual', () => {
    for (const e of ENTRIES) {
        // A phish beside it: the result screen draws its skill rows and wrong ticks only when some
        // message in the round has a scored sign.
        const partner = e.set.messages.find((x) => x.id !== e.m.id && x.truth.isPhish && !x.truth.fairToNotice && x.kind !== 'choice');
        const { wrongTicks } = play(e, [e.id], 'report', e.m, [partner]);
        const label = F.chipLabel(e.set, e.id);
        if (e.m.truth.isPhish) assert.deepEqual(wrongTicks.filter((t) => t.includes(label)), [], `${e.m.id}.${e.id}`);
        else {
            const hit = wrongTicks.filter((t) => t.includes(label));
            assert.equal(hit.length, 1, `${e.m.id}.${e.id}`);
            assert.match(hit[0], /^Ticked on a genuine /);
        }
    }
});

test('the same rows without the map render as before', () => {
    for (const e of ENTRIES) {
        const bare = structuredClone(e.m);
        delete bare.truth.fairToNotice;
        const { card, item } = play(e, [e.id], 'report', bare);
        const li = card.querySelector(`.tri-false-flag[data-flag="${e.id}"]`);
        const why = bare.truth.whyFine?.[e.id];
        assert.equal(card.querySelector('.tri-fair-notice'), null, e.m.id);
        assert.equal(li.querySelector('.tri-flag-word').textContent, 'Not a warning sign here:', e.m.id);
        const text = li.querySelector('.tri-flag-text').textContent;
        if (why) assert.equal(text, why, e.m.id);
        else assert.match(text, /^It wasn't one of this .+'s warning signs\.$/, e.m.id);
        // In the sign list only an authored whyFine entry shows, and not one already printed above it.
        const row = item.querySelector(`.tri-item-signs .tri-false-flag[data-flag="${e.id}"]`);
        if (!why) assert.equal(row, null, e.m.id);
        else if (row) assert.equal(row.querySelector('.tri-flag-text').textContent, why, e.m.id);
        assert.equal(item.querySelector('.tri-fair-notice'), null, e.m.id);
    }
});

test('the 24 entries in all 28 shells equal the planning sources', () => {
    const seen = new Set();
    for (const name of SHELLS) {
        for (const set of shells[name]) {
            const src = sourceSets.get(set.id);
            assert.ok(src, `${name}: no source set ${set.id}`);
            assert.equal(set.messages.length, src.messages.length, name);
            for (const sm of src.messages) {
                const m = set.messages.find((x) => x.id === sm.id);
                assert.ok(m, `${name} ${sm.id}`);
                assert.deepEqual(m.truth.fairToNotice, sm.truth.fairToNotice, `${name} ${sm.id}`);
                for (const id of Object.keys(m.truth.fairToNotice || {})) seen.add(`${m.id}.${id}`);
            }
        }
    }
    assert.equal(seen.size, 24);
});

test('no entry is for a scored sign', () => {
    for (const e of ENTRIES) {
        assert.ok(!e.m.truth.flags.includes(e.id), `${e.m.id}.${e.id}`);
        assert.ok(!(e.m.truth.flagAlternatives || []).flat().includes(e.id), `${e.m.id}.${e.id}`);
    }
});

const NAMED = 'It opens with \'Dear Sir or Madam\' or similar, not my name or team';
const NAMED_HR = 'No name and no details: it could have gone to anyone';

test('all 28 checks carry the new greeting label; the built-in labels are unchanged', () => {
    for (const name of SHELLS) {
        for (const set of shells[name]) assert.equal(set.flagChips.addressedTo, name.includes('_hr_') ? NAMED_HR : NAMED, name);
    }
    assert.equal(F.chipLabel({}, 'addressedTo'), "It doesn't use my name");
    assert.equal(F.chipLabel({ chipStyle: 'technical' }, 'addressedTo'), 'Generic greeting, not addressed to me');
});

test('no caNN game has the map', () => {
    const games = readdirSync(join(root, 'scenarios')).filter((n) => /^ca\d\d_/.test(n));
    assert.ok(games.length >= 30, `${games.length} games`);
    for (const g of games) assert.ok(!readFileSync(join(root, 'scenarios', g, 'scenario.json.erb'), 'utf8').includes('fairToNotice'), g);
});

// The change as committed, against its base. Both revisions are fixed, so later edits to the checks do
// not trip this; it skips where the history is not there (a shallow clone).
const BASE = '27b17c4d0f';
const AFTER = '3a3b1a8fff';
const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] });
let history = true;
try { for (const r of [BASE, AFTER]) git('cat-file', '-e', `${r}^{commit}`); } catch { history = false; }

test('against the base, the shells differ only by the map and the greeting label', { skip: !history && 'base revisions not in this clone' }, () => {
    const at = (rev, name) => JSON.parse(git('show', `${rev}:scenarios/${name}/scenario.json.erb`));
    const strip = (j) => {
        for (const set of setsOf(j)) {
            if (set.flagChips) { delete set.flagChips.addressedTo; if (!Object.keys(set.flagChips).length) delete set.flagChips; }
            for (const m of set.messages) delete m.truth.fairToNotice;
        }
        return j;
    };
    for (const name of SHELLS) assert.deepStrictEqual(strip(at(AFTER, name)), strip(at(BASE, name)), name);
});
