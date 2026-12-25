// The claims screen's state-dependent text: a field may be a plain string (unchanged) or
// { default, when: [{ if, value }] }, resolved on every draw against the globals.
// Run with: node test/js/claims-management-system-variants.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const pub = join(root, 'public/break_escape');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const base = dataUrl('export class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } init() {} start() {} }');
// The real evaluator, with its one relative import inlined (a data: module cannot resolve it)
const globalCondition = dataUrl(readFileSync(join(pub, 'js/utils/global-condition.js'), 'utf8')
    .split(`'./parse-literal.js'`).join(`'${dataUrl(readFileSync(join(pub, 'js/utils/parse-literal.js'), 'utf8'))}'`));
const src = readFileSync(join(pub, 'js/minigames/claims-management-system/claims-management-system-minigame.js'), 'utf8')
    .split(`'../framework/base-minigame.js'`).join(`'${base}'`)
    .split(`'../../utils/display-dashes.js'`).join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split(`'../../utils/global-condition.js'`).join(`'${globalCondition}'`);
const Claims = Object.values(await import(dataUrl(src))).find(v => typeof v === 'function' && v.consoleWindow);

// Built from scenario data only, as the game does (params.lockable.scenarioData.minigameData)
function open(minigameData) {
    const m = new Claims({}, { lockable: { id: 'cms', scenarioData: { minigameData } } });
    m.gameContainer = { innerHTML: '', querySelectorAll: () => [], querySelector: () => null };
    m.start();
    return m.gameContainer.innerHTML;
}
const reset = (live = {}, scenario = undefined) => {
    globalThis.window = { gameState: { globalVariables: { ...live } } };
    if (scenario) window.gameScenario = { globalVariables: { ...scenario } };
};
const v = (dflt, ...when) => ({ default: dflt, when: when.map(([cond, value]) => ({ if: cond, value })) });
const items = (html, cls) => [...html.matchAll(new RegExp(`<${cls}>(.*?)</`, 'g'))].map(m => m[1]);
const listOf = (html, ulClass) => {
    const ul = html.match(new RegExp(`<ul class="${ulClass}">([\\s\\S]*?)</ul>`));
    return ul ? [...ul[1].matchAll(/<li>(.*?)<\/li>/g)].map(m => m[1]) : [];
};
const statusOf = (html) => html.match(/cms-content-status">(.*?)</)[1];
const relevanceOf = (html) => html.match(/<h4>Evidence Relevance<\/h4>\s*<p>(.*?)<\/p>/)[1];
const headerOf = (html) => html.match(/cms-header-right cms-header-right-([\w-]+)">(.*?)</).slice(1);
const summaryOf = (html) => [...html.matchAll(/cms-summary-label">(.*?)<\/span><span class="cms-summary-value">(.*?)</g)]
    .map(m => [m[1], m[2]]);

test('plain strings render exactly as before', () => {
    reset();
    const html = open({ sections: [{
        id: 'claim', label: 'Claim', status: 'Ready for Determination', relevance: 'Why it matters',
        relevanceHighlights: ['h1', '', 'h3'], summary: [{ label: 'Insured', value: '' }, { label: 'Loss', value: '£4m' }],
        content: ['line one', '', 'line three']
    }] });
    assert.equal(statusOf(html), 'Ready for Determination');
    assert.equal(relevanceOf(html), 'Why it matters');
    assert.deepEqual(listOf(html, 'cms-context-highlights'), ['h1', '', 'h3'], 'a plain empty highlight still draws');
    assert.deepEqual(listOf(html, 'cms-content-list'), ['line one', '', 'line three'], 'a plain empty line still draws');
    assert.deepEqual(summaryOf(html), [['Insured', 'Unavailable'], ['Loss', '£4m']], 'a plain empty value keeps its fallback');
    assert.deepEqual(headerOf(html), ['ready', 'Status: Ready for Determination'], 'one section, read on opening');
    // Missing fields keep their fallbacks
    reset();
    const bare = open({ sections: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }] });
    assert.equal(statusOf(bare), 'Review Pending');
    assert.equal(relevanceOf(bare), 'No additional guidance for this section.');
    assert.deepEqual(headerOf(bare), ['in-progress', 'Status: In Progress']);
});

test('a variant with no matching condition shows its default', () => {
    reset({ decided: false });
    const html = open({ sections: [{
        id: 'claim', label: 'Claim',
        status: v('Pending', ['globalVars.decided', 'Covered']),
        relevance: v('Default relevance', ['globalVars.decided', 'Decided relevance']),
        relevanceHighlights: [v('hl default', ['globalVars.decided', 'hl decided'])],
        summary: [{ label: v('Decision'), value: v('Pending', ['globalVars.decided', 'Made']) }],
        content: [v('content default', ['globalVars.decided', 'content decided'])]
    }] });
    assert.equal(statusOf(html), 'Pending');
    assert.equal(relevanceOf(html), 'Default relevance');
    assert.deepEqual(listOf(html, 'cms-context-highlights'), ['hl default']);
    assert.deepEqual(summaryOf(html), [['Decision', 'Pending']]);
    assert.deepEqual(listOf(html, 'cms-content-list'), ['content default']);
});

test('the first matching entry wins, live state over scenario defaults', () => {
    reset({ decision: 'partial' }, { decision: 'none', submitted: true });
    const status = v('Pending',
        ["globalVars.decision === 'none'", 'Not decided'],
        ['globalVars.submitted', 'Submitted'],
        ["globalVars.decision === 'partial'", 'Partial cover']);
    assert.equal(statusOf(open({ sections: [{ id: 'a', label: 'A', status }] })), 'Submitted',
        'the scenario default (none) is overlaid by live state, and the earlier match wins over the later one');
    reset({ decision: 'partial', submitted: false }, { submitted: true });
    assert.equal(statusOf(open({ sections: [{ id: 'a', label: 'A', status }] })), 'Partial cover', 'live false beats a scenario true');
});

test('a variant that resolves to empty leaves its line, highlight or summary row out', () => {
    reset({ decided: true });
    const html = open({ sections: [{
        id: 'claim', label: 'Claim',
        status: v('Pending', ['globalVars.decided', '']),
        relevance: v('', ['globalVars.nothing', 'x']),
        relevanceHighlights: ['keep', v('drop me', ['globalVars.decided', '']), v('', ['globalVars.decided', 'shown'])],
        summary: [
            { label: 'Hidden', value: v('', ['globalVars.nothing', 'x']) },
            { label: v('', []), value: 'Hidden too' },
            { label: 'First', value: v('no', ['globalVars.decided', 'yes']) },
            { label: 'Second', value: 'plain' },
            { label: 'Third', value: 'past the two-card cap' }
        ],
        content: ['plain', v('gone', ['globalVars.decided', '']), { default: 7 }, v('', ['globalVars.decided', 'after'])]
    }] });
    assert.equal(statusOf(html), 'Review Pending', 'an empty status falls back to the usual text');
    assert.equal(relevanceOf(html), 'No additional guidance for this section.');
    assert.deepEqual(listOf(html, 'cms-context-highlights'), ['keep', 'shown']);
    assert.deepEqual(summaryOf(html), [['First', 'yes'], ['Second', 'plain']], 'left-out rows do not take a card slot');
    assert.deepEqual(listOf(html, 'cms-content-list'), ['plain', 'after'], 'a non-string default counts as empty');
});

test('every variant left out shows the usual fallbacks', () => {
    reset();
    const html = open({ sections: [{
        id: 'a', label: 'A',
        relevanceHighlights: [v('')], summary: [{ label: 'X', value: v('') }]
    }] });
    assert.doesNotMatch(html, /cms-context-highlights/, 'no empty highlight list');
    assert.deepEqual(summaryOf(html), [['Section', 'A'], ['Review State', 'Viewed']], 'the default summary cards');
});

test('headerStatus replaces the computed text only when it resolves to text', () => {
    const sections = [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }];
    reset();
    assert.deepEqual(headerOf(open({ sections })), ['in-progress', 'Status: In Progress'], 'absent: unchanged');
    reset();
    assert.deepEqual(headerOf(open({ sections, headerStatus: 'Status: Closed' })), ['submitted', 'Status: Closed'], 'a plain string, submitted colour');
    const headerStatus = v('', ["globalVars.coverage_decision === 'deny'", 'Status: Declined'],
        ['globalVars.coverage_decision', 'Status: Determined']);
    reset();
    assert.deepEqual(headerOf(open({ sections, headerStatus })), ['in-progress', 'Status: In Progress'], 'resolves empty: computed text and colour');
    reset({ coverage_decision: 'deny' });
    assert.deepEqual(headerOf(open({ sections, headerStatus })), ['submitted', 'Status: Declined']);
    reset({ coverage_decision: 'pay' });
    assert.deepEqual(headerOf(open({ sections, headerStatus })), ['submitted', 'Status: Determined']);
    // All sections read: computed stays "ready"; a resolved headerStatus still takes the submitted colour
    reset();
    const one = [{ id: 'a', label: 'A' }];
    assert.deepEqual(headerOf(open({ sections: one })), ['ready', 'Status: Ready for Determination']);
    assert.deepEqual(headerOf(open({ sections: one, headerStatus: 'Status: Sent' })), ['submitted', 'Status: Sent']);
    reset();
    assert.deepEqual(headerOf(open({ sections, headerStatus: '   ' })), ['in-progress', 'Status: In Progress'], 'blank text: computed');
});

test('a broken condition falls back to the default and does not break the screen', () => {
    reset({ a: true });
    const status = { default: 'Default', when: [
        { if: 'globalVars.a ===', value: 'half a comparison' },
        { if: '(((', value: 'nonsense' },
        { if: 42, value: 'not a string' },
        { value: 'no condition' },
        null,
        'a bare string',
        { if: 'globalVars.a', value: 99 }
    ] };
    const html = open({ sections: [{ id: 'a', label: 'A', status, content: [{ default: 'line', when: 'not a list' }] }] });
    assert.equal(statusOf(html), 'Review Pending', 'the holding entry has a non-string value, so the text is empty and the usual fallback shows');
    reset({ a: false });
    const html2 = open({ sections: [{ id: 'a', label: 'A', status, content: [{ default: 'line', when: 'not a list' }] }] });
    assert.equal(statusOf(html2), 'Default', 'malformed entries are skipped, none holds, so the default shows');
    assert.deepEqual(listOf(html2, 'cms-content-list'), ['line'], 'a non-list when is ignored');
});

test('a misspelt variant object shows its string default or nothing, with one warning naming the keys only', () => {
    const warn = console.warn; const warnings = []; console.warn = (...a) => { warnings.push(a.join(' ')); };
    try {
        reset({ decided: true });
        const html = open({ sections: [{
            id: 'a', label: 'A',
            status: { defualt: 'secret status text', When: [] },
            relevance: { default: 'kept default', When: [{ if: 'globalVars.decided', value: 'never' }] },
            summary: [{ label: 'Row', value: { defualt: 'secret value text' } }, { label: 'Next', value: 'plain' }],
            content: ['plain', { defualt: 'secret line text' }]
        }] });
        assert.doesNotMatch(html, /\[object Object\]/, 'no [object Object]');
        assert.doesNotMatch(html, /secret/, 'a misspelt default is not shown');
        assert.equal(statusOf(html), 'Review Pending', 'no usable text: the usual fallback');
        assert.equal(relevanceOf(html), 'kept default', 'a correct default still shows');
        assert.deepEqual(summaryOf(html), [['Next', 'plain']], 'the empty row is left out');
        assert.deepEqual(listOf(html, 'cms-content-list'), ['plain'], 'the empty line is left out');
        assert.ok(warnings.length >= 1, 'warned');
        assert.ok(warnings.every(w => !/secret|never/.test(w)), 'warnings name keys only, never values');
        assert.ok(warnings.some(w => /defualt/.test(w)) && warnings.some(w => /When/.test(w)), 'warnings name the unexpected keys');
        const count = warnings.length;
        open({ sections: [{ id: 'a', label: 'A', status: { defualt: 'x', When: [] } }] });
        assert.equal(warnings.length, count, 'the same keys warn once');
    } finally { console.warn = warn; }
});

test('hostile text is shown as text, resolved values included', () => {
    reset({ hostile: true });
    const evil = '<img src=x onerror="alert(1)">&\'';
    const html = open({
        headerStatus: v('', ['globalVars.hostile', evil]),
        sections: [{
            id: 'a', label: 'A',
            status: v('', ['globalVars.hostile', evil]),
            relevance: v(evil),
            relevanceHighlights: [v('', ['globalVars.hostile', evil])],
            summary: [{ label: v(evil), value: v('', ['globalVars.hostile', evil]) }],
            content: [v('', ['globalVars.hostile', evil])]
        }]
    });
    assert.doesNotMatch(html, /<img/);
    const escaped = '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;&amp;&#39;';
    assert.equal(statusOf(html), escaped);
    assert.equal(relevanceOf(html), escaped);
    assert.equal(headerOf(html)[1], escaped);
    assert.deepEqual(listOf(html, 'cms-context-highlights'), [escaped]);
    assert.deepEqual(listOf(html, 'cms-content-list'), [escaped]);
    assert.deepEqual(summaryOf(html), [[escaped, escaped]]);
});

test('text is resolved on each draw, and a new instance after a reload reads only the globals', () => {
    const data = {
        headerStatus: v('', ['globalVars.coverage_submitted', 'Status: Determination Issued']),
        sections: [
            { id: 'claim', label: 'Claim', status: v('Ready for Determination', ['globalVars.coverage_submitted', 'Determined: covered']) },
            { id: 'notes', label: 'Notes' }
        ]
    };
    reset();
    const m = new Claims({}, { lockable: { id: 'cms', scenarioData: { minigameData: data } } });
    m.gameContainer = { innerHTML: '', querySelectorAll: () => [], querySelector: () => null };
    m.start();
    assert.equal(statusOf(m.gameContainer.innerHTML), 'Ready for Determination');
    // A global changes while the screen is open: the next draw (a tab tap) shows it
    window.gameState.globalVariables.coverage_submitted = true;
    m.setActiveSection('claim');
    assert.equal(statusOf(m.gameContainer.innerHTML), 'Determined: covered');
    assert.equal(headerOf(m.gameContainer.innerHTML)[1], 'Status: Determination Issued');
    // Reload: a fresh window holding only the saved globals, and a new instance
    reset({ coverage_submitted: true });
    const html = open(data);
    assert.equal(statusOf(html), 'Determined: covered');
    assert.equal(headerOf(html)[1], 'Status: Determination Issued');
});

test('the header comment and the schema document the variant shape', () => {
    const file = readFileSync(join(pub, 'js/minigames/claims-management-system/claims-management-system-minigame.js'), 'utf8');
    assert.match(file.slice(0, 2500), /"default": "X", "when": \[ \{ "if": "<global condition>", "value": "Y" \}/);
    const schema = JSON.parse(readFileSync(join(root, 'scripts/minigame-data-schemas.json'), 'utf8'));
    assert.ok(schema.claims_management_system.optional.includes('headerStatus'));
    assert.match(schema.claims_management_system._comment, /"default"/);
});
