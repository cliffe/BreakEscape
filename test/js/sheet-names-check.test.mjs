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

// One fixture per false-alarm class, and one per way a real stale name looked
// close to a false one. Every line of STALE must be reported, nothing in FINE.
const FINE = [
    '1. ==action: Find Pat Guide at the desk==.',
    'Now **Confronting Pat Guide** is the next step. **Read the Field Manual**.',
    '**Take the attacker\'s own keys** if they are offered.',
    '![Confronting The Stale Relic](img/x.png)',
    '<summary>Who Zed Day answers to</summary>',
    'Nothing here: ENTROPY\'s Critical Mass cell, and **Ask Dr Halloran**.',
    'Stop Jesse Tran before the count ends.',
    'Say hello to Dr. Halloran and meet Dr Halloran.',
    '**Read the Deployment Log** and then check the Ransom Proposal.',
    'You work for Viral Orchard Media. A clock reads **WARD 9 PUMP**.',
    'The file is **dead_drop_file**.',
    'In the Server Hall Pat walks by: Server Hall Pat.',
    'See **The Badge and the Ledger** in Concepts, or [The Badge and the Ledger](#ledger).',
    '### The Badge and the Ledger {#ledger}',
    '### The Emergency Store Safe',
    '### Server Room Safe',
];
const STALE = [
    ['1. ==action: Open the Fixture Field Console==.', 'Fixture Field Console'],
    ['| The Emergency Store Safe rejects a code | try again |', 'The Emergency Store Safe'],
    ['Then take Relay\'s Level 2 card.', 'Relay\'s Level 2'],
    ['Pick up the **Staging Sign-in Card**.', 'Staging Sign-in Card'],
    // A heading with the same words does not excuse the body.
    ['Open the **Server Room Safe**.', 'Server Room Safe'],
    // Nobody called Phantom: the owner must exist.
    ['**Take Phantom\'s Deployment Log**.', 'Take Phantom\'s Deployment Log'],
    // "Evening" is not an instruction.
    ['Use the **Evening Shift Rota**.', 'Evening Shift Rota'],
    ['**Pick up the staging sign-in card**.', 'Pick up the staging sign-in card'],
    ['<summary>Recipe: the Cellar Cabinet Key</summary>', 'Cellar Cabinet Key'],
];

function makeClassTree() {
    const root = makeTree();
    const dir = join(root, 'scenarios', 'm98_classes');
    mkdirSync(join(dir, 'ink'), { recursive: true });
    const object = (name) => ({ name });
    writeFileSync(join(dir, 'scenario.json.erb'), JSON.stringify({
        brief: 'ENTROPY. Viral Orchard Media. The Emergency Store Safe holds Relay\'s Level 2 card.',
        rooms: {
            server_hall: {
                door_sign: 'Server Hall',
                npcs: [
                    { id: 'pat', displayName: 'Pat Guide' },
                    { id: 'halloran', displayName: 'Dr Ruth Halloran' },
                    { id: 'tran', displayName: 'JESSE TRAN' },
                    { id: 'agent', displayName: 'Voltage (Critical Mass)' },
                ],
                objects: [
                    'Field Manual', 'Fixture Field Kit', 'Emergency Store', 'Workshop Card Level 2',
                    'Deployment Log and Invoice', 'Ransom Proposal', 'Schedule Copy Sign-in Card',
                    'Server Hall Safe', 'Shift Rota Night', 'Cellar Store Key',
                ].map(object).concat([{ id: 'clock', label: 'WARD 9 PUMP' }]),
            },
        },
    }));
    writeFileSync(join(dir, 'ink', 'a.ink'), 'Look for dead_drop_file.\n// Fixture Field Console\n');
    const sheet = join(root, 'hls', '_labs', 'safetynet', 'm98_classes.md');
    writeFileSync(sheet, [...FINE, ...STALE.map(([line]) => line), ''].join('\n\n'));
    return { root, sheet };
}

test('false-alarm classes are quiet and stale names are still reported', () => {
    const { root, sheet } = makeClassTree();
    try {
        const r = run(['--root', root, '--hls', join(root, 'hls'), sheet]);
        assert.equal(r.status, 0, r.stderr + r.stdout);
        const reported = r.stdout.trim().split('\n').map((l) => l.split(', ')[1]).sort();
        assert.deepEqual(reported, STALE.map(([, name]) => name).sort());
    } finally {
        retire(root);
    }
});

test('--mission takes a unique short id and explains a bad one', () => {
    const { root } = makeClassTree();
    try {
        const base = ['--root', root, '--hls', join(root, 'hls'), '--mission'];
        const short = run([...base, 'm98']);
        assert.equal(short.status, 0, short.stderr);
        assert.match(short.stdout, /Fixture Field Console/);
        const unknown = run([...base, 'm97']);
        assert.equal(unknown.status, 2);
        assert.match(unknown.stderr, /no scenario matches --mission m97/);
        mkdirSync(join(root, 'scenarios', 'm98_other'));
        const ambiguous = run([...base, 'm98']);
        assert.equal(ambiguous.status, 2);
        assert.match(ambiguous.stderr, /ambiguous \(m98_classes, m98_other\)/);
    } finally {
        retire(root);
    }
});
