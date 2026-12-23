// Runs scripts/room_gen/test_room_edit.py so CI covers room_edit.py (it runs no Python tests itself).
import { test } from 'node:test';
import assert from 'node:assert';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('room_edit.py unit tests pass', () => {
    const run = spawnSync('python3', ['-m', 'unittest', 'scripts/room_gen/test_room_edit.py'], {
        cwd: root, encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
    });
    assert.strictEqual(run.status, 0, run.stderr || String(run.error));
});
