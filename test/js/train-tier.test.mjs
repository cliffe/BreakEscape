// train-tier.sh sorts a train's changed files into light, tts, ink or full, and train-check.sh's light path
// runs without the lock, server or suites. Runs both real scripts against a throwaway git repo.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync, realpathSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const tools = join(here, '..', '..', 'tools', 'playtest');
// The nested trains below must sort themselves: settings exported for the outer train (TRAIN_CHECK_TIER=full,
// or TRAIN_TIER_BASE, which points the nested diff at a ref its throwaway repo lacks) would otherwise force
// them to full. node --test's NODE_TEST_CONTEXT (binary output from a nested bin/test-js) stays out too, and so
// do the bot's TRAIN_CHECK_SKIP_* flags, which would make the nested trains skip the steps under test.
const { TRAIN_CHECK_TIER: _t, TRAIN_TIER_BASE: _b, MAPDRIFT_BASE: _m, SHELL_X: _s, NODE_TEST_CONTEXT: _c,
    TRAIN_CHECK_SKIP_RAILS: _sr, TRAIN_CHECK_SKIP_JS: _sj, TRAIN_CHECK_SKIP_CORPUS: _sc, TRAIN_TIER_GATE: _g, TRAIN_TIER_GATE_MAX_AGE: _ga, ...cleanEnv } = process.env;
let root, repo, wt;

function git(cwd, ...args) {
    const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args], { cwd, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
}
function put(dir, rel, body = 'x') {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), body);
}
function tier(...files) {
    const r = spawnSync('bash', [join(repo, 'tools/playtest/train-tier.sh')], { cwd: repo, input: files.join('\n') + '\n', encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
}

before(() => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'train-tier-')));
    repo = join(root, 'repo');
    mkdirSync(repo);
    // git init -b needs git 2.28+; init + symbolic-ref works on older git (2.25 on some dev boxes).
    git(repo, 'init', '-q');
    git(repo, 'symbolic-ref', 'HEAD', 'refs/heads/main');
    for (const s of ['train-tier.sh', 'train-check.sh']) put(repo, `tools/playtest/${s}`, readFileSync(join(tools, s), 'utf8'));
    // mentioned() skips this file in the real repo; copy it so the throwaway repo matches that.
    put(repo, 'test/js/train-tier.test.mjs', readFileSync(join(here, 'train-tier.test.mjs'), 'utf8'));
    put(repo, 'test/unit/reads_doc_test.rb', "File.read('docs/read_by_test.md')\nFile.join(ROOT, 'docs', 'deep', 'UNIQUE_PLAN.md')\n# see SKILL.md\n");
    for (const f of ['docs/notes.md', 'docs/read_by_test.md', 'docs/deep/UNIQUE_PLAN.md', 'docs/a/SKILL.md', 'docs/b/SKILL.md']) put(repo, f);
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'base');
});
after(() => { rmSync(root, { recursive: true, force: true }); });

test('markdown nobody reads and video tool files are light', () => {
    assert.match(tier('docs/notes.md'), /^light 1 files: 0 video tool, 0 handover, 1 markdown$/);
    assert.match(tier('tools/video/edits/x.json', 'docs/notes.md'), /^light 2 files: 1 video tool, 0 handover, 1 markdown$/);
});

test('handover files are light unless a test names the file', () => {
    assert.match(tier('tmp/handover/zz_example/artifacts/zz_build.py', 'tmp/handover/zz_example/zz_r8.json', 'tools/video/edits/y.json'), /^light 3 files: 1 video tool, 2 handover, 0 markdown$/);
    assert.match(tier('tmp/handover/x/read_by_test.json'), /^light /);
    put(repo, 'test/unit/handover_reader_test.rb', "File.read('tmp/handover/x/really_read.json')\n");
    git(repo, 'add', '-A'); git(repo, 'commit', '-q', '-m', 'reader');
    assert.match(tier('tmp/handover/x/really_read.json'), /^full tmp\/handover\/x\/really_read\.json is named/);
});

test('voice audio with light files is tts', () => {
    assert.match(tier('tts_cache/m01/a.mp3', 'tts_cache/m01/a.json', 'docs/notes.md'), /^tts 3 files: 2 voice audio, 0 video tool, 0 handover, 1 markdown$/);
});

test('a doc a test names, by path or by its unique file name, is full', () => {
    assert.match(tier('docs/notes.md', 'docs/read_by_test.md'), /^full docs\/read_by_test\.md is named/);
    assert.match(tier('docs/deep/UNIQUE_PLAN.md'), /^full docs\/deep\/UNIQUE_PLAN\.md is named/);
});

test('a shared file name mentioned in a test does not make a doc full', () => {
    assert.match(tier('docs/a/SKILL.md'), /^light /);
});

test('code, markdown in code folders and an empty list are full', () => {
    assert.match(tier('docs/notes.md', 'app/models/game.rb'), /^full app\/models\/game\.rb needs the full check$/);
    assert.match(tier('scenarios/m01/README.md'), /^full scenarios\/m01\/README\.md is markdown in a code folder$/);
    assert.match(tier('public/break_escape/js/notes.md'), /^full .* code folder$/);
    assert.match(tier(), /^full no changed files/);
});

test('allowlisted per-scenario prose docs are light', () => {
    assert.match(tier('scenarios/m02_ransomed_trust/STORY_FACTS.md'), /^light 1 files: 0 video tool, 0 handover, 1 markdown$/);
    assert.match(tier('scenarios/m02_ransomed_trust/STORY_FACTS.md', 'scenarios/sis02_energy/information_pack.md'), /^light 2 files: 0 video tool, 0 handover, 2 markdown$/);
});

test('a non-allowlisted scenarios/*.md stays full', () => {
    assert.match(tier('scenarios/m01/README.md'), /^full scenarios\/m01\/README\.md is markdown in a code folder$/);
    assert.match(tier('scenarios/m02_ransomed_trust/dungeon_graph.md'), /^full scenarios\/m02_ransomed_trust\/dungeon_graph\.md is markdown in a code folder$/);
    assert.match(tier('scenarios/m02_ransomed_trust/LIGHTING_PLAN.md'), /^full scenarios\/m02_ransomed_trust\/LIGHTING_PLAN\.md is markdown in a code folder$/);
    assert.match(tier('scenarios/m09_digital_archaeology/CONTRACT.md'), /^full scenarios\/m09_digital_archaeology\/CONTRACT\.md is markdown in a code folder$/);
    assert.match(tier('scenarios/m02_ransomed_trust/office_life/STORY_FACTS.md'), /^full scenarios\/m02_ransomed_trust\/office_life\/STORY_FACTS\.md is markdown in a code folder$/);
});

test('an allowlisted doc together with a code file stays full', () => {
    assert.match(tier('scenarios/m02_ransomed_trust/STORY_FACTS.md', 'app/models/game.rb'), /^full app\/models\/game\.rb needs the full check$/);
});

test('an allowlisted doc together with tts_cache audio gives tts', () => {
    assert.match(tier('tts_cache/m01/a.mp3', 'scenarios/m02_ransomed_trust/STORY_FACTS.md'), /^tts 2 files: 1 voice audio, 0 video tool, 0 handover, 1 markdown$/);
});

test('an allowlisted doc a test names by exact path is still full', () => {
    put(repo, 'test/unit/story_facts_reader_test.rb', "File.read('scenarios/m02_ransomed_trust/STORY_FACTS.md')\n");
    git(repo, 'add', '-A'); git(repo, 'commit', '-q', '-m', 'story facts reader');
    assert.match(tier('scenarios/m02_ransomed_trust/STORY_FACTS.md'), /^full scenarios\/m02_ransomed_trust\/STORY_FACTS\.md is named/);
});

test('ink-only, ink with light files, and ink with tts_cache are ink', () => {
    assert.match(tier('scenarios/m02_ransomed_trust/ink/m02_opening_briefing.ink'), /^ink 1 files: 1 ink, 0 voice audio, 0 video tool, 0 handover, 0 markdown$/);
    assert.match(tier('scenarios/m02_ransomed_trust/ink/m02_opening_briefing.json'), /^ink 1 files: 1 ink,/);
    assert.match(tier('scenarios/m02_ransomed_trust/ink/m02_opening_briefing.ink', 'docs/notes.md'), /^ink 2 files: 1 ink, 0 voice audio, 0 video tool, 0 handover, 1 markdown$/);
    assert.match(tier('scenarios/m02_ransomed_trust/ink/m02_opening_briefing.ink', 'tts_cache/m02/a.mp3'), /^ink 2 files: 1 ink, 1 voice audio, 0 video tool, 0 handover, 0 markdown$/);
});

test('ink with a scenario .erb, a nested ink path, or an .ink outside ink/ is full', () => {
    assert.match(tier('scenarios/m02_ransomed_trust/ink/m02_opening_briefing.ink', 'scenarios/m02_ransomed_trust/scenario.json.erb'), /^full scenarios\/m02_ransomed_trust\/scenario\.json\.erb (is deleted or renamed|.*names m02_ransomed_trust)$|^full scenario source and ink in one train$/);
    assert.match(tier('scenarios/x/ink/sub/a.ink'), /^full scenarios\/x\/ink\/sub\/a\.ink needs the full check$/);
    assert.match(tier('scenarios/x/a.ink'), /^full scenarios\/x\/a\.ink needs the full check$/);
});

test('an ink file named by a test still sorts as ink', () => {
    put(repo, 'test/unit/ink_reader_test.rb', "File.read('scenarios/m02_ransomed_trust/ink/named_by_test.ink')\n");
    git(repo, 'add', '-A'); git(repo, 'commit', '-q', '-m', 'ink reader');
    assert.match(tier('scenarios/m02_ransomed_trust/ink/named_by_test.ink'), /^ink /);
});

test('an early full verdict reads all input, so a long list under pipefail does not fail', () => {
    // About 90 KB: more than a pipe buffer (64 KB), less than one environment string (128 KB).
    const list = ['lib/break_escape/game_helper.rb', ...Array.from({ length: 3500 }, (_, i) => `docs/zz_example_${i}.md`)].join('\n');
    const r = spawnSync('bash', ['-c', 'set -o pipefail; printf "%s\\n" "$LIST" | bash tools/playtest/train-tier.sh'],
        { cwd: repo, encoding: 'utf8', env: { ...cleanEnv, LIST: list } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout.trim(), /^full lib\/break_escape\/game_helper\.rb needs the full check$/);
});

test('train-tier.sh refuses arguments', () => {
    const r = spawnSync('bash', [join(repo, 'tools/playtest/train-tier.sh'), 'x'], { cwd: repo, encoding: 'utf8' });
    assert.equal(r.status, 2);
});

test('train-check.sh: a light train is GREEN with no lock, server or suite', () => {
    wt = join(root, 'wt');
    git(repo, 'worktree', 'add', '-q', '-b', 'train/1', wt);
    put(wt, 'docs/notes.md', 'changed');
    git(wt, 'commit', '-q', '-am', 'doc');
    const out = join(root, 'out');
    const lock = join(root, 'never.lock');
    const e = { ...cleanEnv, TESTS_LOCK: lock };
    const r = spawnSync('bash', [join(wt, 'tools/playtest/train-check.sh'), wt, out, '3998'], { encoding: 'utf8', env: e });
    const sum = readFileSync(join(out, 'summary.txt'), 'utf8');
    assert.equal(r.status, 0, sum + r.stderr);
    assert.match(sum, /^tier light: 1 files: 0 video tool, 0 handover, 1 markdown$/m);
    assert.match(sum, /\nGREEN\n$/);
    assert.doesNotMatch(sum, /server pid|rails exit|js exit|corpus/);
    assert.equal(existsSync(lock), false, 'a light train never opens the test lock');
    assert.doesNotMatch(r.stderr, /WARNING: TESTS_LOCK=none/);
});

test('train-check.sh: a dirty tree still turns a light train RED', () => {
    put(wt, 'stray.txt', 'left behind');
    const out = join(root, 'out2');
    const r = spawnSync('bash', [join(wt, 'tools/playtest/train-check.sh'), wt, out, '3998'], { encoding: 'utf8', env: { ...cleanEnv, TESTS_LOCK: join(root, 'never.lock') } });
    assert.equal(r.status, 1);
    assert.match(readFileSync(join(out, 'summary.txt'), 'utf8'), /RED: git status not clean/);
    rmSync(join(wt, 'stray.txt'));
});

test('train-check.sh: TRAIN_CHECK_TIER takes only auto or full', () => {
    const r = spawnSync('bash', [join(wt, 'tools/playtest/train-check.sh'), wt, join(root, 'out3'), '3998'], { encoding: 'utf8', env: { ...cleanEnv, TRAIN_CHECK_TIER: 'light' } });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /TRAIN_CHECK_TIER must be auto or full/);
});
