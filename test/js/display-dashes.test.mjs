// "--" in authored prose shows as an en dash; in a command it is typed as it stands.
// Run: node test/js/display-dashes.test.mjs
import assert from 'node:assert/strict';
import { displayDashes } from '../../public/break_escape/js/utils/display-dashes.js';

let passed = 0;
const check = (name, input, expected) => {
    assert.equal(displayDashes(input), expected, name);
    passed++;
    console.log(`  ok - ${name}`);
};

// Prose
check('spaced', 'locked -- or was', 'locked – or was');
check('between words', 'isolated--no network', 'isolated – no network');
check('broken off at the end', 'I was--', 'I was –');
check('broken off before a closing quote', '"I was--"', '"I was –"');
check('three hyphens left alone', 'a --- b', 'a --- b');
check('single hyphens left alone', 'ls -la well-known', 'ls -la well-known');

// Commands
check('in backticks', 'Run `tool -- arg` now', 'Run `tool -- arg` now');
check('in backticks at the end', 'Run `tool --`', 'Run `tool --`');
check('long option in backticks', '`tool --help`', '`tool --help`');
check('prose around a command still changes', 'Wait -- run `tool -- arg` -- then stop',
    'Wait – run `tool -- arg` – then stop');
check('unpaired backtick quotes nothing', 'a ` b -- c', 'a ` b – c');
check('backticks do not pair across lines', 'a ` b -- c\nd ` e', 'a ` b – c\nd ` e');
check('before an absolute path', 'cat -- /etc/hosts', 'cat -- /etc/hosts');
check('before a home path', 'cat -- ~/notes', 'cat -- ~/notes');
check('before a relative path', 'cat -- ./notes', 'cat -- ./notes');
check('before a parent path', 'cat -- ../notes', 'cat -- ../notes');
check('in a fence', 'x -- y\n```\ncat -- notes.txt\n```\nx -- y', 'x – y\n```\ncat -- notes.txt\n```\nx – y');
check('in <code>', 'a -- b <code>sudo -- sh</code>', 'a – b <code>sudo -- sh</code>');
check('before "about" is prose', 'the server -- ~40 of them', 'the server – ~40 of them');
check('before an ellipsis is prose', 'well -- ...maybe', 'well – ...maybe');

// Not text
check('null', null, null);
check('number', 5, 5);
check('empty', '', '');

console.log(`${passed} passed, 0 failed`);
