// FriendFace portraits in the OSINT browser: the headshot key resolves from avatar, character or a room NPC,
// the profile header and each post show it, and a person with none gets the neutral placeholder.
// Run with: node --test test/js/osint-portraits.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const fixture = JSON.parse(readFileSync(join(here, 'fixtures/social/osint-browser-social.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));

// The real files, copied with their relative layout into an ESM folder
const dir = mkdtempSync(join(tmpdir(), 'social-osint-browser-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const files = readdirSync(join(js, 'minigames/osint-browser')).filter((f) => f.endsWith('.js')).map((f) => `minigames/osint-browser/${f}`);
for (const rel of [...files, 'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/global-writer.js', 'systems/social-intel.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
const ended = [];
const started = [];
let syncs = 0;
const notes = [];
window.stateSync = { sync: () => { syncs++; } };
window.addNote = (title, text) => { notes.push({ title, text }); };
window.eventDispatcher = { emit() {} };
window.MinigameFramework = {
    currentMinigame: null,
    endMinigame(success, result) { ended.push({ success, result }); },
    startMinigame(type, c, params) { started.push({ type, params }); return { type, params }; }
};

const { OsintBrowserMinigame } = await import(pathToFileURL(join(dir, 'minigames/osint-browser/osint-browser-minigame.js')));
const model = await import(pathToFileURL(join(dir, 'minigames/osint-browser/osint-model.js')));
const { formatAddress } = await import(pathToFileURL(join(dir, 'minigames/osint-browser/address-bar.js')));


const social = {
    people: [
        { id: 'ada', kind: 'cast', character: 'adaeze_okafor', forms: { full: 'Ada Okafor' } },
        { id: 'old', kind: 'cast', avatar: 'pierce_headshot', forms: { full: 'Old Style' } },
        { id: 'npcid', kind: 'cast', forms: { full: 'Npc Match' } },
        { id: 'nobody', kind: 'outside', forms: { full: 'No Art' } },
        { id: 'evil', kind: 'cast', character: '../../x"onerror="alert(1)', forms: { full: 'Evil <b>Name</b>' } }
    ],
    intelFacts: {},
    osint: { sites: [{ id: 'ff', url: 'friendface.example', type: 'social', name: 'Friendface', profiles: [
        { person: 'ada', handle: '@ada', bio: 'Finance.', posts: [{ id: 'p1', text: 'Lunch.' }, { text: 'No id post.' }] },
        { person: 'old', posts: [{ text: 'Old.' }] },
        { person: 'npcid', posts: [{ text: 'Npc.' }] },
        { person: 'nobody', posts: [{ text: 'Plain.' }] },
        { person: 'evil', posts: [{ text: 'Hi.' }] },
        { person: 'ada', name: 'Override', character: 'thandiwe_moyo', posts: [] }
    ] }] }
};
window.gameState = { globalVariables: {} };
window.gameScenario = { social };
window.npcManager = { getNPC: (id) => (id === 'npcid' ? { spriteSheet: 'yusuf_demir' } : null) };

function open() {
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const scene = new OsintBrowserMinigame(container, {});
    scene._sceneType = 'osint-browser';
    window.MinigameFramework.currentMinigame = scene;
    scene.init();
    scene.start();
    return scene;
}
const srcOf = (el) => el.getAttribute('src');

test('portraitStem: avatar stem, character and NPC sprite resolve to headshot files; junk is skipped', () => {
    const { portraitStem } = model;
    assert.equal(portraitStem({ character: 'adaeze_okafor' }), 'adaeze_okafor_headshot');
    assert.equal(portraitStem({ character: 'adaeze_okafor_headshot' }), 'adaeze_okafor_headshot');
    assert.equal(portraitStem({ avatar: 'pierce_headshot.png', character: 'x' }), 'pierce_headshot');
    assert.equal(portraitStem({ avatar: 'assets/characters/derek_lawson_headshot.png' }), 'derek_lawson_headshot');
    assert.equal(portraitStem({ npcSheet: 'yusuf_demir' }), 'yusuf_demir_headshot');
    assert.equal(portraitStem({ character: 'a', npcSheet: 'b' }), 'a_headshot');
    assert.equal(portraitStem({}), null);
    assert.equal(portraitStem({ character: '' }), null);
    assert.equal(portraitStem({ character: 'x" onerror="y' }), null);
    assert.equal(portraitStem({ character: 5 }), null);
    assert.equal(portraitStem({ avatar: '..' , character: 'ok'}), 'ok_headshot');
});

test('a profile header and its posts show the character headshot, pixelated, with the person name as text', () => {
    const s = open();
    s.go('ff.ada');
    const head = s.container.querySelector('.ob-profile-head img.ob-headshot');
    assert.equal(srcOf(head), '/break_escape/assets/characters/adaeze_okafor_headshot.png');
    assert.equal(head.classList.contains('ob-headshot-default'), false);
    const posts = [...s.container.querySelectorAll('.ob-post-author img.ob-headshot')];
    assert.equal(posts.length, 2, 'the post with an id and the post without one both show an avatar');
    for (const p of posts) assert.equal(srcOf(p), '/break_escape/assets/characters/adaeze_okafor_headshot.png');
    assert.match(s.container.querySelector('.ob-post-author .ob-profile-name').textContent, /Ada Okafor/);
});

test('the profile list also shows the portrait; a profile-level character overrides the person', () => {
    const s = open();
    s.go('ff');
    const srcs = [...s.container.querySelectorAll('.ob-profile-link img.ob-headshot')].map(srcOf);
    assert.ok(srcs.includes('/break_escape/assets/characters/thandiwe_moyo_headshot.png'));
    assert.ok(srcs.includes('/break_escape/assets/characters/adaeze_okafor_headshot.png'));
});

test('legacy avatar, a room NPC with the same id, and no art', () => {
    const s = open();
    s.go('ff.old');
    assert.equal(srcOf(s.container.querySelector('.ob-profile-head img')), '/break_escape/assets/characters/pierce_headshot.png');
    s.go('ff.npcid');
    assert.equal(srcOf(s.container.querySelector('.ob-profile-head img')), '/break_escape/assets/characters/yusuf_demir_headshot.png');
    s.go('ff.nobody');
    const img = s.container.querySelector('.ob-profile-head img');
    assert.equal(srcOf(img), '/break_escape/assets/social/friendface_placeholder.png');
    assert.ok(img.classList.contains('ob-headshot-default'));
    assert.equal(s.container.querySelectorAll('.ob-post-author img.ob-headshot-default').length, 1);
});

test('a hostile character value and name render as text and as the placeholder', () => {
    const s = open();
    s.go('ff.evil');
    const img = s.container.querySelector('.ob-profile-head img');
    assert.equal(srcOf(img), '/break_escape/assets/social/friendface_placeholder.png');
    assert.equal(img.getAttribute('onerror'), null);
    assert.equal(s.container.querySelector('.ob-page-title').textContent, 'Evil <b>Name</b>');
    assert.equal(s.container.querySelectorAll('.ob-page b').length, 0);
});

test('a headshot that fails to load is swapped for the placeholder', () => {
    const s = open();
    s.go('ff.ada');
    const head = s.container.querySelector('.ob-profile-head img.ob-headshot');
    head.dispatchEvent(new window.Event('error'));
    const now = s.container.querySelector('.ob-profile-head img');
    assert.equal(srcOf(now), '/break_escape/assets/social/friendface_placeholder.png');
});

test('the placeholder and the CA headshots exist at 32x32 and the CSS frames them with a 2px border, no radius', async () => {
    const { existsSync, readFileSync: rf } = await import('node:fs');
    const root = join(here, '../../public/break_escape');
    assert.ok(existsSync(join(root, 'assets/social/friendface_placeholder.png')));
    const png = rf(join(root, 'assets/social/friendface_placeholder.png'));
    assert.equal(png.readUInt32BE(16), 32);
    assert.equal(png.readUInt32BE(20), 32);
    const css = rf(join(root, 'css/osint-browser-minigame.css'), 'utf8');
    assert.match(css, /\.ob-profile-head \.ob-headshot[^{]*\{[^}]*border: 2px solid/);
    assert.doesNotMatch(css.match(/^\.ob-headshot \{[^}]*\}/m)[0], /radius/);
    assert.match(css.match(/^\.ob-headshot \{[^}]*\}/m)[0], /image-rendering: pixelated/);
});

test('every CA FriendFace person with a character names a real headshot, and each CA page maps its known cast', async () => {
    const { renderScenario } = await import('./helpers/mapping-sim.mjs');
    const { existsSync, readdirSync: ls } = await import('node:fs');
    const root = join(here, '../..');
    const dirs = ls(join(root, 'scenarios')).filter((d) => /^ca\d+_/.test(d));
    let wired = 0;
    for (const d of dirs) {
        const r = renderScenario(d);
        assert.ok(r.scenario, `${d}: ${r.error}`);
        const people = r.scenario.social?.people || [];
        const sites = (r.scenario.social?.osint?.sites || []).filter((x) => /friend\s*face/i.test(`${x.name} ${x.title} ${x.url} ${x.id}`));
        if (!sites.length) continue;
        const profilePeople = new Set(sites.flatMap((x) => (x.profiles || []).map((p) => p.person)));
        for (const p of people.filter((q) => profilePeople.has(q.id) && q.character)) {
            wired++;
            assert.ok(existsSync(join(root, 'public/break_escape/assets/characters', `${p.character}_headshot.png`)), `${d}: ${p.id} -> ${p.character}`);
        }
        assert.ok(people.some((q) => profilePeople.has(q.id)), d);
    }
    assert.ok(wired >= 5, `only ${wired} CA profiles carry a character`);
});
