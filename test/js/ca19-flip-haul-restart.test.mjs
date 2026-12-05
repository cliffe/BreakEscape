// ca19 flipHaul coverage: for every kit_ca19_restart_choice value exactly one outcome row
// (the rows after the "target you'd picked" row) resolves, so the haul never reads as
// "picked a target, nothing happened". Real haulRows from the flip view, real ca19 scenario.
// Run with: node --test test/js/ca19-flip-haul-restart.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ca19-haul-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/episode-runner/flip-view.js', 'utils/global-condition.js',
    'minigames/inbox-triage/triage-flags.js', 'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js',
    'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js', 'minigames/inbox-triage/triage-scoring.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js', 'utils/display-dashes.js', 'ui/influence-bar.js',
    'systems/social-influence.js', 'systems/phish-rules.js', 'systems/global-writer.js', 'utils/escape-html.js', 'utils/author-html.js'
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
window.gameState = { globalVariables: {} };
const { haulRows } = await import(pathToFileURL(join(dir, 'minigames/episode-runner/flip-view.js')));

const scenario = JSON.parse(readFileSync(join(root, 'scenarios/ca19_malware_and_updates/scenario.json.erb'), 'utf8'));
const haul = scenario.social.awarenessEpisode.flipHaul;

// 'asked' is deliberately not covered: two eventMappings and the kit_ca19_t_tail timer turn it into
// 'silent' before the haul, so no outcome row is conditioned on it.
for (const choice of ['', 'monday', 'now', 'tonight', 'silent']) {
    test(`restart_choice ${JSON.stringify(choice)}: the target row plus exactly one outcome row`, () => {
        const rows = haulRows(haul, { kit_ca19_restart_choice: choice });
        assert.equal(rows[0].label, "The target you'd picked");
        const outcomes = rows.slice(1);
        assert.equal(outcomes.length, 1, outcomes.map((r) => r.value).join(' | '));
        assert.ok(outcomes[0].value.length > 20);
    });
}

test('the declared default for restart_choice is one of the covered values', () => {
    assert.ok(['', 'monday', 'now', 'tonight', 'silent'].includes(scenario.globalVariables.kit_ca19_restart_choice));
});
