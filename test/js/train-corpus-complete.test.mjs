// train-check.sh's corpus step: a run where xargs or its subshell dies part way leaves scenarios
// with no result and no FAIL line, so the step checks completeness (corpus_complete). Runs the real
// corpus_scenarios and corpus_complete functions, lifted from the script, over a stand-in scenarios
// directory; nothing else of the train starts.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { trainEnv } from './helpers/train-env.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '..', '..', 'tools', 'playtest', 'train-check.sh'), 'utf8');
const fn = (name) => {
    const m = src.match(new RegExp(`^${name}\\(\\) \\{[^\\n]*\\n(?:(?!^\\}).*\\n)*?^\\}|^${name}\\(\\) \\{.*\\}$`, 'm'));
    assert.ok(m, `${name} not found in train-check.sh`);
    return m[0];
};
const DIRS = ['m01_a', 'm02_b', 'lab_c'];
let root;
before(() => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'corpus-complete-')));
    for (const d of DIRS) { mkdirSync(join(root, 'scenarios', d), { recursive: true }); writeFileSync(join(root, 'scenarios', d, 'scenario.json.erb'), '{}'); }
});
after(() => { rmSync(root, { recursive: true, force: true }); });

// Writes v_<dir>.txt for each dir: finished with the validator's Result line, or cut off without it.
function verdict(name, finished, cut = []) {
    const out = join(root, name); mkdirSync(out, { recursive: true });
    for (const d of finished) writeFileSync(join(out, `v_${d}.txt`), 'checks\nResult: 0 errors (0 known), 3 warnings\n');
    for (const d of cut) writeFileSync(join(out, `v_${d}.txt`), 'checks, then killed mid-run\n');
    const script = `${fn('corpus_scenarios')}\n${fn('corpus_complete')}\nSUM="$1/summary.txt"; RED=()\ncorpus_complete "$1"\n` +
        'if [ "${#RED[@]}" -eq 0 ]; then echo GREEN >> "$SUM"; else echo "RED: ${RED[*]}" >> "$SUM"; fi\n';
    const r = spawnSync('bash', ['-c', script, '_', out], { cwd: root, encoding: 'utf8', env: trainEnv() });
    assert.equal(r.status, 0, r.stderr);
    return readFileSync(join(out, 'summary.txt'), 'utf8');
}

test('a corpus with a result for every scenario is GREEN', () => {
    assert.equal(verdict('full', DIRS), 'GREEN\n');
});

test('a truncated corpus (missing and cut-off results) is RED with "corpus incomplete: X of Y"', () => {
    const sum = verdict('part', ['m01_a'], ['m02_b']);
    assert.match(sum, /^corpus incomplete: 1 of 3 scenarios validated \(possible infra failure, e\.g\. OOM; re-run before blaming the PR\)$/m);
    assert.match(sum, /^RED: corpus incomplete: 1 of 3/m);
    assert.doesNotMatch(sum, /GREEN/);
});

test('the step calls corpus_complete after the FAIL-line verdict, and run_corpus lists scenarios with the shared function', () => {
    assert.match(src, /RED\+=\("corpus fails \$cf"\)\n\s*corpus_complete "\$OUT"/);
    assert.match(src, /corpus_scenarios \| xargs/);
});
