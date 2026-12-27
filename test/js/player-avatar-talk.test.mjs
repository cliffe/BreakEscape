// Console noise: female_office_worker_v2_talk.png (and eleven more) 404ed on every page load because
// the player's talk path was derived as <sprite>_talk.png for a redrawn sprite with no sheet of its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const chars = join(root, 'public/break_escape/assets/characters');
const { playerTalkPath, V2_USING_BASE_TALK } =
    await import(pathToFileURL(join(root, 'public/break_escape/js/utils/player-avatar.js')));
const has = (rel) => existsSync(join(root, 'public/break_escape', rel));

// gun_pose_<sprite> sheets are the player's pistol poses, not characters who talk.
test('the list matches the assets: every _v2 atlas without its own talk sheet, and only those', () => {
    const expected = readdirSync(chars).filter(f => /_v2\.json$/.test(f) && !f.startsWith('gun_pose_')).map(f => f.replace(/\.json$/, ''))
        .filter(k => !existsSync(join(chars, `${k}_talk.png`))).sort();
    assert.deepEqual([...V2_USING_BASE_TALK].sort(), expected);
});

test('female_office_worker_v2 asks for the sheet that exists', () => {
    assert.equal(playerTalkPath('female_office_worker_v2'), 'assets/characters/female_office_worker_talk.png');
    assert.equal(playerTalkPath('female_hacker_hood_v2'), 'assets/characters/female_hacker_hood_v2_talk.png');
    assert.equal(playerTalkPath('hacker'), 'assets/characters/hacker-talk.png');
});

test('every avatar-menu sprite gets a talk path that is a real file', () => {
    const rb = readFileSync(join(root, 'app/models/break_escape/player_preference.rb'), 'utf8');
    const list = rb.match(/AVAILABLE_SPRITES = %w\[([\s\S]*?)\]/)[1].trim().split(/\s+/);
    assert.ok(list.length >= 14);
    for (const key of list) assert.ok(has(playerTalkPath(key)), `${key}: ${playerTalkPath(key)} missing`);
});

test('a configured talk path for the same character still wins', () => {
    assert.equal(playerTalkPath('female_office_worker_v2', 'assets/characters/female_office_worker_talk.png'),
        'assets/characters/female_office_worker_talk.png');
});
