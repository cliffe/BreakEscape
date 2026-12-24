// The PINNED awareness shells (ca_pre_*, ca_post_*, ca_annual_*) must render the checked-by-another-route
// strings without slice C's opt-in "checked first" wording. For every triage set in those shells
// this renders, from fixed answers: the result card numbers (grid line and row label), the team badge
// title, caughtHow, the genuine-feedback text, the team line and the debrief summary line, and compares the
// lot with test/js/fixtures/ca-pinned-render-golden.json.
// Run with: node --test test/js/ca-pinned-render-unchanged.test.mjs
// Regenerate the golden ONLY from a JS tree known to be good (the commit before a wording change):
//   PINNED_RENDER_DUMP=<file> node test/js/ca-pinned-render-unchanged.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, cpSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ca-pinned-render-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
cpSync(js, dir, { recursive: true });
test.after(() => rmSync(dir, { recursive: true, force: true }));

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {};
console.warn = () => {};
window.MinigameFramework = { currentMinigame: null, endMinigame() {} };
window.gameState = { globalVariables: {} };
const mod = (rel) => import(pathToFileURL(join(dir, rel)));
const scoring = await mod('minigames/inbox-triage/triage-scoring.js');
const { scoreTriage, caughtHow, genuineFeedback, genuineFeedbackText } = scoring;
const { buildTriageMessages } = await mod('minigames/inbox-triage/triage-messages.js');
const { renderDebrief, teamLine } = await mod('minigames/episode-runner/debrief-view.js');
const { InboxTriageMinigame } = await mod('minigames/inbox-triage/inbox-triage-minigame.js');
const { kindOf, verdictVerbOverride } = await mod('minigames/inbox-triage/triage-kinds.js');

const PINNED = /^(ca_pre_|ca_post_|ca_annual_|room_aw_)/;
const shells = {};
const unparsed = [];
for (const d of readdirSync(join(root, 'scenarios')).sort()) {
    if (!PINNED.test(d)) continue;
    const f = join(root, 'scenarios', d, 'scenario.json.erb');
    if (!existsSync(f)) continue;
    try { shells[d] = JSON.parse(readFileSync(f, 'utf8')); } catch (e) { unparsed.push(`${d}: ${e.message}`); }
}

// Rounds: A every phish checked (Verify) and every real one trusted; B every phish reported, every real
// one checked; C the first phish checked, the rest reported, real ones trusted. A set without Verify
// takes Report for a check.
function rounds(set, messages) {
    const check = set.verifyVerdict === true ? 'verify' : 'report';
    const phish = (m) => m.truth?.isPhish === true;
    const mk = (fn) => messages.map((m) => ({ id: m.id, verdict: fn(m, messages.filter(phish).indexOf(m)), flags: [] }));
    return {
        A: mk((m) => (phish(m) ? check : 'trust')),
        B: mk((m) => (phish(m) ? 'report' : check)),
        C: mk((m, i) => (phish(m) ? (i === 0 ? check : 'report') : 'trust'))
    };
}
function resultFor(set, messages, answers) {
    const s = scoreTriage({
        messages, answers, profile: set.scoringProfile === 'analyst' ? 'analyst' : 'awareness', bands: set.bands, scoring: set.scoring || null,
        caughtVerdicts: set.outcome?.messageCaughtVerdicts
    });
    const { perMessage, ...rest } = s;
    return { ...rest, answers: perMessage.map((pm) => ({ id: pm.id, verdict: pm.verdict, flags: [], score: pm.score, isPhish: pm.isPhish === true, ...(pm.notCaught === true ? { notCaught: true } : {}) })) };
}
const text = (n) => (n ? n.textContent : null);

function render(name, social) {
    // The live game reads social.awareness from window.gameScenario (the team-line wording flag).
    window.gameScenario = { social };
    const out = {};
    for (const set of social.triageSets || []) {
        if (!Array.isArray(set.messages)) continue;
        const { messages } = buildTriageMessages(set, { globals: {} });
        const byId = (id) => messages.find((m) => m.id === id);
        const one = {};
        for (const [r, answers] of Object.entries(rounds(set, messages))) {
            const result = resultFor(set, messages, answers);
            const row = { how: caughtHow(result, (id) => kindOf(byId(id)), verdictVerbOverride(set.labels)) };
            // The reopened and live result card: grid line and row labels.
            document.body.textContent = '';
            const box = document.createElement('div'); document.body.appendChild(box);
            const scene = new InboxTriageMinigame(box, { set, social, skin: 'awareness' });
            scene._sceneType = 'inbox-triage';
            window.MinigameFramework.currentMinigame = scene;
            scene.init(); scene.start();
            for (const a of answers) scene.answers.set(a.id, { id: a.id, verdict: a.verdict, flags: [] });
            scene.step = 'result';
            scene._renderResult();
            row.numbers = [...scene.resultEl.querySelectorAll('.tri-numbers dt, .tri-numbers dd')].map((n) => `${n.dataset.number || ''}|${n.textContent}`);
            if (scene.teamEl) { scene._renderTeamTally(false); row.badgeTitle = scene.teamEl.title; row.badge = scene.teamEl.textContent; }
            scene.cleanup?.();
            // The debrief summary, team line and genuine feedback.
            const h = document.createElement('div'); document.body.textContent = ''; document.body.appendChild(h);
            renderDebrief(h, { result, set, strings: {}, teamSize: 40, onFinish() {} });
            row.debriefSummary = text(h.querySelector('.aw-summary'));
            row.debriefTeam = text(h.querySelector('.aw-team'));
            row.debriefGenuine = text(h.querySelector('.aw-genuine-trusted'));
            const fb = genuineFeedback({ messages, answers, profile: set.scoringProfile === 'analyst' ? 'analyst' : 'awareness',
                titleOf: (m) => m.subject || m.title || m.id, scoring: set.scoring || null });
            row.genuine = genuineFeedbackText(fb, { detail: false, strings: set.genuineCopy });
            row.genuineDetail = genuineFeedbackText(fb, { detail: true, strings: set.genuineCopy });
            one[r] = row;
        }
        out[set.id] = one;
    }
    out.teamLines = [teamLine(1, 40), teamLine(3, 40), teamLine(1, null), teamLine(3, null)];
    return out;
}

function dump() {
    const all = {};
    for (const [name, sc] of Object.entries(shells)) all[name] = render(name, sc.social || {});
    return all;
}

if (process.env.PINNED_RENDER_DUMP) {
    writeFileSync(process.env.PINNED_RENDER_DUMP, JSON.stringify(dump(), null, 1) + '\n');
    rmSync(dir, { recursive: true, force: true });
    process.exit(0);
}

const golden = JSON.parse(readFileSync(join(here, 'fixtures/ca-pinned-render-golden.json'), 'utf8'));

test('every pinned scenario file parses and the golden covers exactly them', () => {
    assert.deepEqual(unparsed, []);
    assert.ok(Object.keys(shells).length >= 29, 'the pre, post and annual shells are found');
    assert.deepEqual(Object.keys(golden).sort(), Object.keys(shells).sort());
});

test('the golden holds the approved wording (a regenerated golden must still say "another route")', () => {
    const s = JSON.stringify(golden);
    assert.match(s, /checked by another route/);
    assert.match(s, /You reported or checked (one phish|\d+ phish) this round\. Reporting warns IT and helps protect the 40 people on your team\./);
    assert.doesNotMatch(JSON.stringify(Object.values(golden).map((g) => Object.values(g).map((set) => (Array.isArray(set) ? [] : Object.values(set).map((r) => r.debriefTeam))))), /away from the/);
    assert.doesNotMatch(s, /checked first/i);
});

for (const name of Object.keys(shells)) {
    test(`${name}: renders as before`, () => {
        assert.deepEqual(render(name, shells[name].social || {}), golden[name]);
    });
}
