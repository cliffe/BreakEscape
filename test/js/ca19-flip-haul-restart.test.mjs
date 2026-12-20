// ca19 flipHaul coverage: the haul is one unconditional attacker box about the machine that
// never finished its update, so it reads the same for every kit_ca19_restart_choice value and
// never names a target the player never picked. Real haulRows from the flip view, real ca19
// scenario. Run with: node --test test/js/ca19-flip-haul-restart.test.mjs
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
    'minigames/episode-runner/flip-view.js', 'utils/global-condition.js', 'utils/parse-literal.js',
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

// The box is unconditional, so every restart_choice value (including the 'asked' transient that
// becomes 'silent' before the haul) resolves to the same single row with no target-pick row.
for (const choice of ['', 'monday', 'now', 'tonight', 'silent']) {
    test(`restart_choice ${JSON.stringify(choice)}: exactly one unconditional attacker row, no target pick`, () => {
        const rows = haulRows(haul, { kit_ca19_restart_choice: choice });
        assert.equal(rows.length, 1, rows.map((r) => r.value).join(' | '));
        assert.equal(rows[0].label, "What the other side was waiting for");
        assert.doesNotMatch(rows[0].value, /target|Darren/i);
        assert.ok(rows[0].value.length > 20);
    });
}

test('the declared default for restart_choice is one of the covered values', () => {
    assert.ok(['', 'monday', 'now', 'tonight', 'silent'].includes(scenario.globalVariables.kit_ca19_restart_choice));
});
