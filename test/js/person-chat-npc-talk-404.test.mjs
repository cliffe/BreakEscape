// NPC talk portraits: an NPC without a declared spriteTalk is asked for <key>_talk.png. A redrawn
// <key>_v2 sprite with no talk sheet of its own used to ask for
// <key>_v2_talk.png first, a 404 on every page load. It now goes straight to <key>_talk.png.
// A sprite with no sheet at all is asked for once per URL and never logs console.error.
// Run with: node test/js/person-chat-npc-talk-404.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'npc-talk404-'));
mkdirSync(join(dir, 'minigames/person-chat'), { recursive: true });
mkdirSync(join(dir, 'ui'), { recursive: true });
mkdirSync(join(dir, 'utils'), { recursive: true });
copyFileSync(join(js, 'config.js'), join(dir, 'config.js'));
copyFileSync(join(js, 'utils/player-avatar.js'), join(dir, 'utils/player-avatar.js'));
for (const f of ['person-chat-portraits.js', 'lip-sync.js', 'person-chat-camera.js', 'gesture-timeline.js', 'chat-background-fx.js', 'chat-background-fx-catalogue.js']) {
    copyFileSync(join(js, 'minigames/person-chat', f), join(dir, 'minigames/person-chat', f));
}
writeFileSync(join(dir, 'ui/pretext-chrome.js'), 'export function influenceTintFilter() { return ""; }\n');

const C = '/break_escape/assets/characters/';
const requests = [];
const exists = new Set([C + 'male_office_worker_talk.png', C + 'kevin_park_talk.png', C + 'declared_talk.png', C + 'female_hacker_hood_v2_talk.png', C + 'hacker-talk.png', C + 'hacker-red-talk.png']);
globalThis.window = globalThis;
globalThis.document = { querySelector: () => null };
globalThis.Image = class {
    set src(v) {
        requests.push(v);
        queueMicrotask(() => (exists.has(v) ? this.onload?.() : this.onerror?.()));
    }
};
const errors = [];
console.log = () => {}; console.warn = () => {}; console.error = (...a) => errors.push(a);

const Portraits = (await import(pathToFileURL(join(dir, 'minigames/person-chat/person-chat-portraits.js')))).default;
const tick = () => new Promise(r => setTimeout(r, 0));
async function render(npc) {
    const p = new Portraits({}, npc, {}, null);
    p.ctx = {}; p.canvas = { width: 400, height: 400 };
    p.render = () => {}; p._setupVisemeSheet = () => {};
    p.setupSpriteInfo();
    p.renderSpriteTalkImage();
    await tick(); await tick(); await tick();
    return p;
}
const count = (s) => requests.filter(r => r.endsWith(s)).length;

test('a v2 NPC with only a base talk sheet never requests the _v2_talk path', async () => {
    requests.length = 0;
    for (let i = 0; i < 3; i++) {
        const p = await render({ id: 'guard', spriteSheet: 'male_office_worker_v2' });
        assert.ok(p.spriteTalkImage, 'the base talk portrait is used');
    }
    assert.equal(count('/male_office_worker_v2_talk.png'), 0);
    assert.equal(count('/male_office_worker_talk.png'), 3);
    assert.equal(count('_headshot.png'), 0);
});

test('a talk sheet that exists under the implicit name is used', async () => {
    requests.length = 0;
    const p = await render({ id: 'kevin', spriteSheet: 'kevin_park' });
    assert.ok(p.spriteTalkImage);
    assert.deepEqual(requests, [C + 'kevin_park_talk.png']);
});

test('a missing talk sheet costs at most one request per URL and no console.error', async () => {
    requests.length = 0; errors.length = 0;
    for (let i = 0; i < 5; i++) {
        const p = await render({ id: 'prop', spriteSheet: 'no_such_sprite' });
        assert.equal(p.useSpriteTalk, false, 'falls back to the sprite');
    }
    assert.equal(count('/no_such_sprite_talk.png'), 1);
    assert.equal(count('/no_such_sprite_headshot.png'), 1);
    assert.equal(requests.length, 2, 'nothing is retried after the first miss');
    assert.deepEqual(errors, []);
});

test('a declared spriteTalk is always the path asked for', async () => {
    requests.length = 0;
    const p = await render({ id: 'd', spriteSheet: 'male_office_worker_v2', spriteTalk: 'assets/characters/declared_talk.png' });
    assert.ok(p.spriteTalkImage);
    assert.deepEqual(requests, [C + 'declared_talk.png']);
});

test('an unlisted _v2 key with its own talk sheet asks for its own _v2_talk.png once', async () => {
    requests.length = 0;
    const p = await render({ id: 'h', spriteSheet: 'female_hacker_hood_v2' });
    assert.ok(p.spriteTalkImage);
    assert.deepEqual(requests, [C + 'female_hacker_hood_v2_talk.png']);
});

test('the legacy hyphen files for hacker and hacker-red resolve with one request each', async () => {
    for (const key of ['hacker', 'hacker-red']) {
        requests.length = 0;
        const p = await render({ id: key, spriteSheet: key });
        assert.ok(p.spriteTalkImage);
        assert.deepEqual(requests, [C + key + '-talk.png']);
    }
});
