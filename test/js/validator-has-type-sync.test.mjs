// F-049: person-chat syncs every declared has_<type> VAR from the NPC's itemsHeld, so the validator's "VAR read but
// never set" warning must not fire for a has_<type> whose type the NPC holds, and must still fire when they hold none.
// It uses its own small scenario and ink (test/fixtures/has_type_sync), so an edit to a mission can't break it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const skip = rubySync(['-v']).status !== 0;
const WARN = /keeper\.ink': VAR has_key is read but never set/;

function run(itemType) {
  const path = join(mkdtempSync(join(tmpdir(), 'has-type-')), 'scenario.json.erb');
  writeFileSync(path, JSON.stringify({
    scenario_brief: 'Fixture', startRoom: 'lobby',
    rooms: {
      lobby: {
        type: 'room_reception', connections: {}, objects: [],
        npcs: [{
          id: 'keeper', displayName: 'Keeper', npcType: 'person', position: { x: 4, y: 4 }, spriteSheet: 'female_office_worker',
          storyPath: 'test/fixtures/has_type_sync/keeper.json', currentKnot: 'start',
          itemsHeld: [{ type: itemType, id: 'keeper_key', name: 'Spare', takeable: true, observations: 'A spare.' }]
        }]
      }
    }
  }));
  const r = rubySync([join(root, 'scripts/validate_scenario.rb'), path, '--no-graph'], { encoding: 'utf8', cwd: root, maxBuffer: 64 << 20 });
  return `${r.stdout}\n${r.stderr}`;
}

test('F-049: has_key is synced for an NPC holding a key; it still warns when the NPC holds none', { skip, timeout: 240000 }, () => {
  assert.doesNotMatch(run('key'), WARN, 'the keeper holds a key');
  assert.match(run('lockpick'), WARN, 'no key held: still a dead VAR');
});
