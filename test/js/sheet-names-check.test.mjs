// tools/sheet-names-check.rb against a throwaway git repo with a fixture
// scenario and lab sheets. Prints names only; the fixture secret must never
// appear in the checker output.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '..', '..');
const SCRIPT = join(repo, 'tools', 'sheet-names-check.rb');
const SECRET = 'fixture-secret-never-print-zz9';

function git(cwd, ...args) {
    const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args], {
        cwd, encoding: 'utf8',
    });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
}

function makeTree() {
    const root = join(repo, 'tmp', `sheet-names-check-${process.pid}-${Date.now()}`);
    mkdirSync(join(root, 'scenarios', 'm99_fixture'), { recursive: true });
    mkdirSync(join(root, 'hls', '_labs', 'safetynet'), { recursive: true });
    git(root, 'init');
    writeFileSync(join(root, 'scenarios', 'm99_fixture', 'mission.json'), JSON.stringify({
        display_name: 'Fixture Mission',
        lab_sheet_url: 'https://example.invalid/labs/safetynet/m99-fixture/',
    }, null, 2));
    writeFileSync(join(root, 'scenarios', 'm99_fixture', 'scenario.json.erb'), `<% pin = '${SECRET}' %>
{
  "startRoom": "lobby",
  "player": { "id": "player", "displayName": "Agent 0x00" },
  "startItemsInInventory": [
    { "id": "phone", "name": "Your Phone", "takeable": true }
  ],
  "rooms": {
    "lobby": {
      "door_sign": "Lobby",
      "objects": [],
      "npcs": [
        { "id": "pat_guide", "displayName": "Pat Guide" }
      ]
    },
    "server_hall": {
      "door_sign": "Server Hall -- Restricted",
      "objects": [
        { "id": "signin_card", "name": "Schedule Copy Sign-in Card", "takeable": true,
          "lockCode": "<%= pin %>" }
      ],
      "npcs": []
    }
  }
}
`);
    writeFileSync(join(root, 'hls', '_labs', 'safetynet', 'm99_fixture.md'), `---
title: "Fixture"
source: "https://github.com/example/BreakEscape/tree/main/scenarios/m99_fixture"
---

# Fixture sheet

Pick up the **Schedule Copy Sign-in Card** in the **server hall**. Talk to **Pat Guide**.
The code span \`server room\` and \`staging sign-in card\` must be ignored.
`);
    writeFileSync(join(root, 'hls', '_labs', 'safetynet', 'm99-fixture-vm-technical-steps.md'), `---
title: "Fixture VM"
source: "https://github.com/example/BreakEscape/tree/main/scenarios/m99_fixture"
---

Look in the **server room** for the **staging sign-in card**.
Title Case drift: Server Room still holds the Staging Sign-in Card.
`);
    return root;
}

function snapshot(dir) {
    const out = [];
    const walk = (d) => {
        for (const name of readdirSync(d)) {
            if (name === '.git') continue;
            const p = join(d, name);
            const st = statSync(p);
            if (st.isDirectory()) walk(p);
            else out.push(`${p}:${st.mtimeMs}:${st.size}:${readFileSync(p, 'utf8')}`);
        }
    };
    walk(dir);
    return out.sort().join('\n');
}

function run(args, extraEnv = {}) {
    return rubySync([SCRIPT, ...args], {
        cwd: repo,
        encoding: 'utf8',
        env: { ...process.env, ...extraEnv },
    });
}

function retire(dir) {
    const destRoot = join(repo, 'tmp', 'delete', 'sheet-names-check');
    mkdirSync(destRoot, { recursive: true });
    spawnSync('mv', [dir, join(destRoot, `${Date.now()}-${process.pid}`)]);
}

test('happy path: matching names produce no warnings and exit 0', () => {
    const root = makeTree();
    try {
        const sheet = join(root, 'hls', '_labs', 'safetynet', 'm99_fixture.md');
        const r = run(['--root', root, '--hls', join(root, 'hls'), sheet]);
        assert.equal(r.status, 0, r.stderr + r.stdout);
        assert.equal(r.stdout.trim(), '');
        assert.doesNotMatch(r.stdout + r.stderr, new RegExp(SECRET));
    } finally {
        retire(root);
    }
});

test('drift fixture flags server room and staging sign-in card', () => {
    const root = makeTree();
    try {
        const sheet = join(root, 'hls', '_labs', 'safetynet', 'm99-fixture-vm-technical-steps.md');
        const r = run(['--root', root, '--hls', join(root, 'hls'), sheet]);
        assert.equal(r.status, 0, r.stderr + r.stdout);
        assert.match(r.stdout, /server room/i);
        assert.match(r.stdout, /staging sign-in card/i);
        assert.match(r.stdout, /Server Hall/i);
        assert.match(r.stdout, /Schedule Copy Sign-in Card/);
        assert.doesNotMatch(r.stdout + r.stderr, new RegExp(SECRET));
    } finally {
        retire(root);
    }
});

test('dry run changes nothing on disk', () => {
    const root = makeTree();
    try {
        const before = snapshot(root);
        const sheet = join(root, 'hls', '_labs', 'safetynet', 'm99_fixture.md');
        const r = run(['--root', root, '--hls', join(root, 'hls'), sheet]);
        assert.equal(r.status, 0, r.stderr);
        assert.equal(snapshot(root), before);
    } finally {
        retire(root);
    }
});

test('--strict exits 1 when unmatched names are found', () => {
    const root = makeTree();
    try {
        const sheet = join(root, 'hls', '_labs', 'safetynet', 'm99-fixture-vm-technical-steps.md');
        const r = run(['--root', root, '--hls', join(root, 'hls'), '--strict', sheet]);
        assert.equal(r.status, 1, r.stderr + r.stdout);
        assert.match(r.stdout, /staging sign-in card/i);
    } finally {
        retire(root);
    }
});

test('--mission checks every sheet for that id', () => {
    const root = makeTree();
    try {
        const r = run(['--root', root, '--hls', join(root, 'hls'), '--mission', 'm99_fixture']);
        assert.equal(r.status, 0, r.stderr + r.stdout);
        assert.match(r.stdout, /server room/i);
        assert.doesNotMatch(r.stdout, /m99_fixture\.md:/);
    } finally {
        retire(root);
    }
});

test('usage errors exit 2', () => {
    assert.equal(run([]).status, 2);
    assert.equal(run(['--bogus']).status, 2);
});

test('missing HLS_DIR exits 2 with a clear message', () => {
    const r = run(['--mission', 'm99_fixture'], { HLS_DIR: join(repo, 'tmp', 'no-such-hls-dir') });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /HacktivityLabSheets not found/);
});

test('explicit --hls that does not exist exits 2', () => {
    const r = run(['--hls', join(repo, 'tmp', 'no-such-hls-dir'), '--mission', 'm99_fixture']);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /HacktivityLabSheets not found/);
});

test('code spans on the happy-path sheet are not candidates', () => {
    const root = makeTree();
    try {
        const sheet = join(root, 'hls', '_labs', 'safetynet', 'm99_fixture.md');
        const text = readFileSync(sheet, 'utf8');
        assert.match(text, /`server room`/);
        const r = run(['--root', root, '--hls', join(root, 'hls'), sheet]);
        assert.equal(r.status, 0);
        assert.equal(r.stdout.trim(), '');
    } finally {
        retire(root);
    }
});

test('unreadable mapping exits 2', () => {
    const root = makeTree();
    try {
        const stray = join(root, ' stray.md'.trim());
        writeFileSync(stray, '# no mission\n\nHello **Unknown Relic**.\n');
        const r = run(['--root', root, '--hls', join(root, 'hls'), stray]);
        assert.equal(r.status, 2);
        assert.match(r.stderr, /cannot map/);
    } finally {
        retire(root);
    }
});
