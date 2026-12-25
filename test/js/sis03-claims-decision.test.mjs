// sis03: once the recommendation is submitted, the claims screen reports it (header, claim
// position, Trent Water scope, each warranty mark), straight away and after a reload.
// Plain true/false checks only: failures name the check and print nothing from the scenario.
// Run with: node test/js/sis03-claims-decision.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const pub = join(root, 'public/break_escape');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const base = dataUrl('export class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } init() {} start() {} }');
const globalCondition = dataUrl(readFileSync(join(pub, 'js/utils/global-condition.js'), 'utf8')
    .split(`'./parse-literal.js'`).join(`'${dataUrl(readFileSync(join(pub, 'js/utils/parse-literal.js'), 'utf8'))}'`));
const src = readFileSync(join(pub, 'js/minigames/claims-management-system/claims-management-system-minigame.js'), 'utf8')
    .split(`'../framework/base-minigame.js'`).join(`'${base}'`)
    .split(`'../../utils/display-dashes.js'`).join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split(`'../../utils/global-condition.js'`).join(`'${globalCondition}'`);
const Claims = Object.values(await import(dataUrl(src))).find(v => typeof v === 'function' && v.consoleWindow);

// The sis03 scenario file, rendered just enough to parse (same loader as forensic-data-platform-tabs).
// A parse error is replaced by a plain one so no scenario text reaches the output.
function sis03Scenario() {
    const erb = readFileSync(join(root, 'scenarios/sis03_cyber_insurance/scenario.json.erb'), 'utf8');
    const json = erb
        .replace(/<%#[\s\S]*?%>/g, '')
        .replace(/<%=[\s\S]*?%>/g, '0000')
        .replace(/<%[\s\S]*?%>/g, '')
        .split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
    try {
        return JSON.parse(json);
    } catch {
        throw new Error('sis03 scenario does not parse as JSON');
    }
}

const scenario = sis03Scenario();
let cmsData = null;
for (const room of Object.values(scenario.rooms || {})) {
    for (const obj of room.objects || []) if (obj.id === 'claims_management_system') cmsData = obj.minigameData;
}

// A fresh window holding the scenario defaults and the given live globals, as after a reload.
function freshWindow(live) {
    globalThis.window = {
        gameScenario: { globalVariables: { ...(scenario.globalVariables || {}) } },
        gameState: { globalVariables: { ...live } }
    };
}
function screen() {
    const m = new Claims({}, { lockable: { id: 'claims_management_system', scenarioData: { minigameData: cmsData } } });
    m.gameContainer = { innerHTML: '', querySelectorAll: () => [], querySelector: () => null };
    m.start();
    return m;
}
function view(m, sectionId) {
    m.setActiveSection(sectionId);
    return m.gameContainer.innerHTML;
}
const unescape = (s) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const header = (html) => unescape((html.match(/cms-header-right cms-header-right-[\w-]+">(.*?)</) || [])[1] || '');
const status = (html) => unescape((html.match(/cms-content-status">(.*?)</) || [])[1] || '');
const relevance = (html) => unescape((html.match(/<h4>Evidence Relevance<\/h4>\s*<p>(.*?)<\/p>/) || [])[1] || '');
const lines = (html) => {
    const ul = html.match(/<ul class="cms-content-list">([\s\S]*?)<\/ul>/);
    return ul ? [...ul[1].matchAll(/<li>(.*?)<\/li>/g)].map(x => unescape(x[1])) : [];
};
const highlights = (html) => {
    const ul = html.match(/<ul class="cms-context-highlights">([\s\S]*?)<\/ul>/);
    return ul ? [...ul[1].matchAll(/<li>(.*?)<\/li>/g)].map(x => unescape(x[1])) : [];
};
const CHECKLIST = 'Record your view on the warranty checklist.';
const ON_HOLD = 'Coverage determination remains on hold pending warranty review.';
const PAUSED = 'Claims correspondence notes coverage determination remains paused pending forensic and warranty review.';
const cards = (html) => [...html.matchAll(/cms-summary-label">(.*?)<\/span><span class="cms-summary-value">(.*?)</g)]
    .map(x => [unescape(x[1]), unescape(x[2])]);
const card = (html, label) => (cards(html).find(([l]) => l === label) || [])[1] || '';

const PENDING = 'Pending: claims team assessment';
const POSITION = { A1: 'pay the full claim, £8.2M', A2: 'settle at about £6.1M', A3: 'decline the claim' };
const TRENT = { kept: 'kept in the initial scope', out: 'referred out, outside this determination' };
// One mark from a final, one from a verdict when the final is empty, one with neither, one where the final wins.
const MARKS = { w03_final: 'compliant', w07_final: '', w07_verdict: 'arguable', w09_final: '', w09_verdict: '', w12_final: 'breached', w12_verdict: 'compliant' };

test('the claims object is in sis03', () => {
    assert.ok(cmsData && Array.isArray(cmsData.sections), 'claims object found with sections');
});

test('before submitting, every text is the pre-decision text', () => {
    freshWindow({ ...MARKS, coverage_decision_made: false, coverage_decision: 'A2', trent_water_in_scope: true });
    const m = screen();
    const claim = view(m, 'claim');
    assert.ok(header(claim).startsWith('Status: ') && !header(claim).includes('Submitted'), 'before: header is the computed status');
    assert.ok(status(claim) === 'Open - Pending Review', 'before: claim status unchanged');
    assert.ok(!lines(claim).some(l => l.startsWith('Position submitted')), 'before: no position line');
    assert.ok(!lines(claim).some(l => l.includes('£400K')), 'before: no Trent Water line');
    const w = view(m, 'warranty');
    assert.ok(status(w) === 'Pending Investigation', 'before: warranty status unchanged');
    assert.ok(relevance(w) === 'Nobody has assessed these four yet.', 'before: warranty relevance unchanged');
    assert.ok(card(w, 'W-03') === PENDING && card(w, 'W-07') === PENDING, 'before: warranty cards pending');
    const wl = lines(w);
    assert.ok(wl.length === 4 && wl.every(l => l.endsWith(`${PENDING}.`)), 'before: four pending warranty lines');
    assert.ok(highlights(w).includes(CHECKLIST), 'before: checklist highlight shown');
    assert.ok(lines(view(m, 'policy')).includes(ON_HOLD), 'before: policy on-hold line shown');
    assert.ok(lines(view(m, 'correspondence')).includes(PAUSED), 'before: correspondence paused line shown');
});

function checkSubmitted(m, code, trentKey, label) {
    const claim = view(m, 'claim');
    assert.ok(header(claim) === 'Status: Recommendation Submitted', `${label}: header says submitted`);
    assert.ok(status(claim) === 'Recommendation Submitted', `${label}: claim status says submitted`);
    const positions = lines(claim).filter(l => l.startsWith('Position submitted'));
    assert.ok(positions.length === 1, `${label}: exactly one position line`);
    assert.ok(positions[0] === `Position submitted: ${POSITION[code]}.`, `${label}: position shown`);
    const trent = lines(claim).filter(l => l.includes('£400K'));
    assert.ok(trent.length === 1 && trent[0] === `Trent Water's £400K: ${TRENT[trentKey]}.`, `${label}: Trent Water shown`);
    const w = view(m, 'warranty');
    assert.ok(status(w) === 'Assessments Submitted', `${label}: warranty status says submitted`);
    assert.ok(relevance(w) === 'Your assessments of these four, sent with your recommendation.', `${label}: warranty relevance says submitted`);
    assert.ok(card(w, 'W-03') === 'Assessed compliant', `${label}: W-03 card from final`);
    assert.ok(card(w, 'W-07') === 'Assessed arguable', `${label}: W-07 card from verdict`);
    const wl = lines(w);
    assert.ok(wl.length === 4, `${label}: four warranty lines`);
    assert.ok(wl[0] === 'W-03 Patch Management: assessed compliant.', `${label}: W-03 line from final`);
    assert.ok(wl[1] === 'W-07 IT/OT Segmentation: assessed arguable.', `${label}: W-07 line from verdict`);
    assert.ok(wl[2] === 'W-09 Access Control: not assessed.', `${label}: W-09 line not assessed`);
    assert.ok(wl[3] === 'W-12 MSP Security: assessed breached.', `${label}: W-12 line final wins over verdict`);
    assert.ok(!wl.some(l => l.includes(PENDING)), `${label}: no pending warranty text left`);
    const wh = highlights(w);
    assert.ok(!wh.includes(CHECKLIST), `${label}: checklist highlight left out`);
    assert.ok(wh.length > 0 && wh.every(h => h.trim() !== ''), `${label}: no empty highlight drawn`);
    const policy = lines(view(m, 'policy'));
    assert.ok(!policy.includes(ON_HOLD) && policy.includes('A coverage recommendation has been submitted.'), `${label}: policy line says submitted`);
    const corr = lines(view(m, 'correspondence'));
    assert.ok(!corr.includes(PAUSED) && corr.includes('The determination was paused until the recommendation was submitted.'), `${label}: correspondence line says submitted`);
}

test('a highlight list that resolves to nothing draws no list box', () => {
    freshWindow({ coverage_decision_made: true });
    const data = { sections: [{ id: 'only', label: 'Only', relevanceHighlights: [cmsData.sections.find(s => s.id === 'warranty').relevanceHighlights.find(h => typeof h === 'object')] }] };
    const m = new Claims({}, { lockable: { id: 'cms', scenarioData: { minigameData: data } } });
    m.gameContainer = { innerHTML: '', querySelectorAll: () => [], querySelector: () => null };
    m.start();
    const html = m.gameContainer.innerHTML;
    assert.ok(!html.includes('cms-context-highlights'), 'only highlight left out: no list box');
    assert.ok(!html.includes('<li></li>'), 'only highlight left out: no empty item');
    assert.ok(relevance(html).length > 0, 'only highlight left out: relevance text still under its heading');
});

for (const code of ['A1', 'A2', 'A3']) {
    for (const [trentKey, inScope] of [['kept', true], ['out', false]]) {
        test(`after submitting ${code}, Trent Water ${trentKey}`, () => {
            const live = { ...MARKS, coverage_decision_made: true, coverage_decision: code, trent_water_in_scope: inScope };
            freshWindow(live);
            checkSubmitted(screen(), code, trentKey, `${code}/${trentKey}`);
        });
    }
}

test('straight away on the open screen, and after a reload from the globals only', () => {
    freshWindow({ ...MARKS, coverage_decision_made: false });
    const m = screen();
    assert.ok(status(view(m, 'claim')) === 'Open - Pending Review', 'open: pending before submitting');
    Object.assign(window.gameState.globalVariables, { coverage_decision_made: true, coverage_decision: 'A3', trent_water_in_scope: false });
    checkSubmitted(m, 'A3', 'out', 'same screen');
    const saved = { ...window.gameState.globalVariables };
    freshWindow(saved);
    checkSubmitted(screen(), 'A3', 'out', 'reload');
});
