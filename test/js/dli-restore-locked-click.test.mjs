// The drug library's locked RESTORE button says why when clicked, and the count in the message
// comes from the verification sources (sis01 reading R2 m3). Real module, run against jsdom.
// Run with: node test/js/dli-restore-locked-click.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const { DrugLibraryIntegrityMinigame } = await import(pathToFileURL(join(js, 'minigames/drug-library-integrity/drug-library-integrity-minigame.js')).href);

function build(n) {
    document.body.innerHTML = '<div id="mg"></div>';
    window.MinigameFramework = { currentMinigame: null, endMinigame: () => {} };
    window.gameState = { globalVariables: {} };
    window.gameAlert = () => {};
    window.playUISound = () => {};
    const sources = Array.from({ length: n }, (_, i) => ({
        id: `src_${i}`, label: `Source ${i}`, requiresGlobal: `g_${i}`, lockedMessage: 'locked',
        content: { title: 't', drug: 'd', patient: 'p', dose: '1', note: 'n', prescriber: 'x', verified: 'v' }
    }));
    const el = document.getElementById('mg');
    const mg = new DrugLibraryIntegrityMinigame(el, { sprite: { scenarioData: { minigameData: {
        drugLibrary: [{ name: 'MORPHINE', concMgPerMl: 1, doseMin: 1, doseMax: 10, unit: 'mg', rateMaxMlHr: 5 }],
        tamperedEntry: { drug: 'MORPHINE', field: 'DOSE_MAX', tamperedValue: '20', correctValue: '10', modifiedAt: 't', backupDate: 'b' },
        verificationSources: sources
    } } } });
    mg.init();
    const panel = el.querySelector('#dli-panel');
    mg._phase = 'failed';
    mg._renderVerifyTab(panel);
    return panel;
}

for (const [n, text] of [[1, 'Read the source first.'], [2, 'Read both sources first.'], [3, 'Read all 3 sources first.']]) {
    test(`clicking locked RESTORE with ${n} source(s) says "${text}"`, () => {
        const panel = build(n);
        const btn = panel.querySelector('#dli-restore-btn');
        assert.equal(btn.getAttribute('aria-disabled'), 'true');
        btn.click();
        assert.equal(panel.querySelector('.dli-restore-hint').textContent, text);
    });
}

test('clicking a locked source button says why, using lockedClickMessage when set', () => {
    const panel = build(2);
    const btn = panel.querySelector('#dli-src-btn-src_0');
    assert.equal(btn.getAttribute('aria-disabled'), 'true');
    assert.equal(btn.disabled, false);
    btn.click();
    assert.equal(panel.querySelector('.dli-restore-hint').textContent, 'locked');
});

test('a locked source button prefers lockedClickMessage', () => {
    document.body.innerHTML = '<div id="mg"></div>';
    window.MinigameFramework = { currentMinigame: null, endMinigame: () => {} };
    window.gameState = { globalVariables: {} };
    window.gameAlert = () => {};
    window.playUISound = () => {};
    const el = document.getElementById('mg');
    const mg = new DrugLibraryIntegrityMinigame(el, { sprite: { scenarioData: { minigameData: {
        drugLibrary: [{ name: 'MORPHINE', concMgPerMl: 1, doseMin: 1, doseMax: 10, unit: 'mg', rateMaxMlHr: 5 }],
        tamperedEntry: { drug: 'MORPHINE', field: 'DOSE_MAX', tamperedValue: '20', correctValue: '10', modifiedAt: 't', backupDate: 'b' },
        verificationSources: [{ id: 's', label: 'S', requiresGlobal: 'g', lockedMessage: 'long text', lockedClickMessage: 'Read the binder first.', content: {} }]
    } } } });
    mg.init();
    const panel = el.querySelector('#dli-panel');
    mg._phase = 'failed';
    mg._renderVerifyTab(panel);
    panel.querySelector('#dli-src-btn-s').click();
    assert.equal(panel.querySelector('.dli-restore-hint').textContent, 'Read the binder first.');
});
