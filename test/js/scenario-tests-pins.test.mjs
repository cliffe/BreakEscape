// tools/playtest/scenario-tests.rb --pins (TO1 R2): a test that loads a helper by folder and a shared file
// name (join(dir, 'index.js')) reaches it through no key the pick follows, so --pins reports it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../..');

function repoWith(testText) {
    const root = mkdtempSync(join(tmpdir(), 'st-pins-'));
    const put = (p, s) => { mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), s); };
    mkdirSync(join(root, 'tools/playtest'), { recursive: true });
    copyFileSync(join(REPO, 'tools/playtest/scenario-tests.rb'), join(root, 'tools/playtest/scenario-tests.rb'));
    put('scripts/kit_x/index.js', "// plays scenarios/alpha_one\n");
    put('scripts/kit_x/other.js', '// helper\n');
    put('scripts/kit_y/index.js', '// another kit\n');
    put('test/js/k.test.mjs', testText);
    execFileSync('git', ['init', '-q'], { cwd: root });
    execFileSync('git', ['add', '-A'], { cwd: root });
    return root;
}
const pins = (root) => spawnSync('ruby', ['tools/playtest/scenario-tests.rb', '--pins'], { cwd: root, encoding: 'utf8' });

test('--pins reports a test that loads a helper by folder and a shared file name', () => {
    const r = pins(repoWith("const dir = 'scripts/kit_x';\nimport(join(dir, 'index.js'));\n"));
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /^folder load the pick cannot follow: test\/js\/k\.test\.mjs -> scripts\/kit_x\/index\.js$/m);
});

test('--pins is quiet about a folder load that names the full path', () => {
    const r = pins(repoWith("import('scripts/kit_x/index.js');\n"));
    // REVIEWED pins name files this throwaway repo lacks, so the exit code says nothing here: read the lines.
    assert.doesNotMatch(r.stdout, /folder load the pick cannot follow/, r.stdout + r.stderr);
});
