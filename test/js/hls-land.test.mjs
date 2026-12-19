// tools/hls-land.sh against throwaway HLS origin + clone repos.
// Run with: node test/js/hls-land.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
    mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, chmodSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SCRIPT = join(ROOT, 'tools/hls-land.sh');

function git(cwd, args, extraEnv = {}) {
    const r = spawnSync('git', args, {
        cwd,
        encoding: 'utf8',
        env: {
            ...process.env,
            GIT_AUTHOR_NAME: 'hls-test',
            GIT_AUTHOR_EMAIL: 'hls-test@example.test',
            GIT_COMMITTER_NAME: 'hls-test',
            GIT_COMMITTER_EMAIL: 'hls-test@example.test',
            ...extraEnv,
        },
    });
    if (r.status !== 0) {
        throw new Error(`git ${args.join(' ')} failed (${r.status}): ${r.stderr || r.stdout}`);
    }
    return r.stdout.trim();
}

function write(repo, rel, body) {
    const path = join(repo, rel);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, body);
}

const SHEET = `_labs/demo/alpha.md`;
const SHEET_BODY = `---
title: Alpha
---

# Alpha lab

## Learning outcomes

Keep this heading.

## Steps

Do the work.
`;

function makeOrigin() {
    const root = mkdtempSync(join(tmpdir(), 'hls-land-test-'));
    const bare = join(root, 'origin.git');
    const clone = join(root, 'clone');
    mkdirSync(bare);
    // init -b needs git 2.28+, and cloning an empty repo only follows its HEAD from 2.31; the bot VM has
    // 2.25, so point both HEADs at main by hand.
    git(root, ['init', '--bare', bare]);
    git(bare, ['symbolic-ref', 'HEAD', 'refs/heads/main']);
    git(root, ['clone', bare, clone]);
    git(clone, ['symbolic-ref', 'HEAD', 'refs/heads/main']);
    git(clone, ['config', 'user.name', 'hls-test']);
    git(clone, ['config', 'user.email', 'hls-test@example.test']);
    write(clone, SHEET, SHEET_BODY);
    write(clone, 'assets/images/demo/alpha/shot.png', 'png');
    write(clone, 'README.md', 'hls fixture\n');
    git(clone, ['add', '_labs', 'assets', 'README.md']);
    git(clone, ['commit', '-m', 'seed main']);
    git(clone, ['push', '-u', 'origin', 'main']);
    return { root, bare, clone };
}

function pushBranch(clone, name, editFn, message = `update ${name}`) {
    git(clone, ['checkout', '-b', name, 'main']);
    editFn(clone);
    git(clone, ['add', '-A']);
    git(clone, ['commit', '-m', message]);
    git(clone, ['push', '-u', 'origin', name]);
    git(clone, ['checkout', 'main']);
}

function runLand(clone, args, extraEnv = {}) {
    return spawnSync('bash', [SCRIPT, ...args], {
        cwd: ROOT,
        encoding: 'utf8',
        timeout: 30000,
        env: {
            ...process.env,
            HLS_DIR: clone,
            TMPDIR: tmpdir(),
            GIT_AUTHOR_NAME: 'hls-test',
            GIT_AUTHOR_EMAIL: 'hls-test@example.test',
            GIT_COMMITTER_NAME: 'hls-test',
            GIT_COMMITTER_EMAIL: 'hls-test@example.test',
            ...extraEnv,
        },
    });
}

function originSha(bare, ref = 'main') {
    return git(bare, ['rev-parse', ref]);
}

function originHasBranch(bare, name) {
    const r = spawnSync('git', ['rev-parse', '--verify', name], { cwd: bare, encoding: 'utf8' });
    return r.status === 0;
}

test('usage: no branches exits 2', () => {
    const r = spawnSync('bash', [SCRIPT], { cwd: ROOT, encoding: 'utf8' });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /usage:/);
});

test('usage: unknown option exits 2', () => {
    const r = spawnSync('bash', [SCRIPT, '--nope', 'sheet/x'], { cwd: ROOT, encoding: 'utf8' });
    assert.equal(r.status, 2);
});

test('dry run of a clean branch changes nothing on origin', () => {
    const { bare, clone } = makeOrigin();
    pushBranch(clone, 'sheet/ok', (repo) => {
        write(repo, SHEET, SHEET_BODY.replace('Do the work.', 'Do the work carefully.'));
    });
    const beforeMain = originSha(bare);
    const beforeBranch = originSha(bare, 'sheet/ok');
    const r = runLand(clone, ['sheet/ok']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /dry run: nothing pushed/);
    assert.match(r.stdout, /ff-only sheet\/ok/);
    assert.equal(originSha(bare), beforeMain);
    assert.equal(originSha(bare, 'sheet/ok'), beforeBranch);
    assert.equal(git(clone, ['worktree', 'list']).split('\n').length, 1);
});

test('apply lands a fast-forward branch and deletes it on origin', () => {
    const { bare, clone } = makeOrigin();
    pushBranch(clone, 'sheet/ok', (repo) => {
        write(repo, SHEET, SHEET_BODY.replace('Do the work.', 'Do the work carefully.'));
        write(repo, 'assets/images/demo/alpha/shot.png', 'png2');
    });
    const r = runLand(clone, ['--apply', 'sheet/ok']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /pushed HEAD:main/);
    const log = git(bare, ['log', '--oneline', 'main']);
    assert.match(log, /update sheet\/ok/);
    assert.equal(originHasBranch(bare, 'sheet/ok'), false);
    const landed = git(bare, ['show', `main:${SHEET}`]);
    assert.match(landed, /Do the work carefully/);
    assert.match(landed, /## Learning outcomes/);
});

test('apply merges a second branch with --no-ff', () => {
    const { bare, clone } = makeOrigin();
    pushBranch(clone, 'sheet/one', (repo) => {
        write(repo, SHEET, SHEET_BODY.replace('Do the work.', 'First change.'));
    });
    pushBranch(clone, 'sheet/two', (repo) => {
        write(repo, '_labs/demo/beta.md', SHEET_BODY.replace('# Alpha lab', '# Beta lab'));
    });
    const r = runLand(clone, ['--apply', 'sheet/one', 'sheet/two']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /ff-only sheet\/one/);
    assert.match(r.stdout, /no-ff merge sheet\/two/);
    const subjects = git(bare, ['log', '--format=%s', 'main']);
    assert.match(subjects, /Merge sheet\/two/);
    assert.equal(originHasBranch(bare, 'sheet/one'), false);
    assert.equal(originHasBranch(bare, 'sheet/two'), false);
    assert.match(git(bare, ['show', 'main:_labs/demo/beta.md']), /# Beta lab/);
});

test('refuses a branch that is not on origin', () => {
    const { clone } = makeOrigin();
    const r = runLand(clone, ['sheet/missing']);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /does not exist on origin: sheet\/missing/);
});

test('refuses a branch with no commits beyond origin/main', () => {
    const { clone, bare } = makeOrigin();
    git(clone, ['push', 'origin', 'main:sheet/stale']);
    const r = runLand(clone, ['sheet/stale']);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /no commits not on origin\/main: sheet\/stale/);
    assert.equal(originHasBranch(bare, 'sheet/stale'), true);
});

test('refuses Co-authored-by trailers', () => {
    const { clone, bare } = makeOrigin();
    pushBranch(clone, 'sheet/co', (repo) => {
        write(repo, SHEET, SHEET_BODY.replace('Do the work.', 'Edited.'));
    }, 'update sheet\n\nCo-authored-by: Bot <bot@example.test>');
    const before = originSha(bare);
    const r = runLand(clone, ['--apply', 'sheet/co']);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /Co-authored-by/);
    assert.equal(originSha(bare), before);
    assert.equal(originHasBranch(bare, 'sheet/co'), true);
});

test('refuses Generated with lines', () => {
    const { clone, bare } = makeOrigin();
    pushBranch(clone, 'sheet/gen', (repo) => {
        write(repo, SHEET, SHEET_BODY.replace('Do the work.', 'Edited.'));
    }, 'update sheet\n\nGenerated with SomeTool');
    const before = originSha(bare);
    const r = runLand(clone, ['--apply', 'sheet/gen']);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /Generated with/);
    assert.equal(originSha(bare), before);
});

test('refuses a removed markdown heading and prints its text', () => {
    const { clone, bare } = makeOrigin();
    pushBranch(clone, 'sheet/head', (repo) => {
        write(repo, SHEET, SHEET_BODY.replace('## Learning outcomes\n\nKeep this heading.\n\n', ''));
    });
    const before = originSha(bare);
    const r = runLand(clone, ['--apply', 'sheet/head']);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout + r.stderr, /## Learning outcomes/);
    assert.equal(originSha(bare), before);
});

test('warns on paths outside _labs and sheet assets, but does not refuse', () => {
    const { clone } = makeOrigin();
    pushBranch(clone, 'sheet/readme', (repo) => {
        write(repo, SHEET, SHEET_BODY.replace('Do the work.', 'Edited.'));
        write(repo, 'README.md', 'changed readme\n');
    });
    const r = runLand(clone, ['sheet/readme']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /warning: path outside _labs\/ or sheet assets: README.md/);
});

test('refuses a merge conflict and leaves origin/main unchanged', () => {
    const { clone, bare } = makeOrigin();
    pushBranch(clone, 'sheet/conflict', (repo) => {
        write(repo, SHEET, SHEET_BODY.replace('Do the work.', 'Branch side.'));
    });
    write(clone, SHEET, SHEET_BODY.replace('Do the work.', 'Main side.'));
    git(clone, ['add', SHEET]);
    git(clone, ['commit', '-m', 'main moves']);
    git(clone, ['push', 'origin', 'main']);
    const before = originSha(bare);
    const r = runLand(clone, ['--apply', 'sheet/conflict']);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /merge conflict|merge failure|fast-forward/);
    assert.equal(originSha(bare), before);
    assert.equal(originHasBranch(bare, 'sheet/conflict'), true);
});

test('refuses the whole batch if any branch fails a check', () => {
    const { clone, bare } = makeOrigin();
    pushBranch(clone, 'sheet/good', (repo) => {
        write(repo, SHEET, SHEET_BODY.replace('Do the work.', 'Good edit.'));
    });
    pushBranch(clone, 'sheet/bad', (repo) => {
        write(repo, '_labs/demo/beta.md', '# Beta\n');
    }, 'bad\n\nCo-authored-by: Bot <bot@example.test>');
    const before = originSha(bare);
    const r = runLand(clone, ['--apply', 'sheet/good', 'sheet/bad']);
    assert.equal(r.status, 1);
    assert.equal(originSha(bare), before);
    assert.equal(originHasBranch(bare, 'sheet/good'), true);
});

test('missing HLS_DIR target fails with a clear message', () => {
    const r = spawnSync('bash', [SCRIPT, 'sheet/ok'], {
        cwd: ROOT,
        encoding: 'utf8',
        env: { ...process.env, HLS_DIR: join(tmpdir(), 'no-such-hls-clone') },
    });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /HLS_DIR is set but is not a git repo/);
});

test('sheet-names-check.rb runs when present and does not block', () => {
    const checker = join(ROOT, 'tools/sheet-names-check.rb');
    const created = !existsSync(checker);
    if (created) {
        writeFileSync(checker, `#!/usr/bin/env ruby
# frozen_string_literal: true
warn "sheet-names-check stub: #{ARGV.join(' ')}"
puts "WARN stub names"
exit 0
`);
        chmodSync(checker, 0o755);
    }
    try {
        const { clone } = makeOrigin();
        pushBranch(clone, 'sheet/ok', (repo) => {
            write(repo, SHEET, SHEET_BODY.replace('Do the work.', 'Edited.'));
        });
        const r = runLand(clone, ['sheet/ok']);
        assert.equal(r.status, 0, r.stdout + r.stderr);
        assert.match(r.stdout, /sheet-names-check/);
        if (created) assert.match(r.stdout + r.stderr, /WARN stub names|sheet-names-check stub/);
    } finally {
        if (created && existsSync(checker)) {
            const park = join(ROOT, 'tmp/delete');
            mkdirSync(park, { recursive: true });
            spawnSync('mv', [checker, join(park, `sheet-names-check.rb.hls-land-test-${process.pid}`)]);
        }
    }
});

test('gh unauthenticated skips GitHub listing with a warning', () => {
    const { clone } = makeOrigin();
    pushBranch(clone, 'sheet/ok', (repo) => {
        write(repo, SHEET, SHEET_BODY.replace('Do the work.', 'Edited.'));
    });
    const fakeBin = mkdtempSync(join(tmpdir(), 'hls-land-gh-'));
    writeFileSync(join(fakeBin, 'gh'), '#!/usr/bin/env bash\nexit 1\n');
    chmodSync(join(fakeBin, 'gh'), 0o755);
    const r = runLand(clone, ['sheet/ok'], { PATH: `${fakeBin}:${process.env.PATH}` });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /gh missing or unauthenticated/);
});
