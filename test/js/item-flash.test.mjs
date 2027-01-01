// Item flash (ui/item-flash.js): the ink tag #show_item:<item> puts the item's icon over the conversation
// for a moment, then takes it away. Real source against jsdom, plus the chat-helpers tag case read from source
// and the validator check (scripts/validate_show_item.rb) through Ruby.
// Run with: node test/js/item-flash.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const F = await import(pathToFileURL(join(js, 'ui/item-flash.js')));

// The object images the game has loaded, as Phaser's texture manager gives them
const textures = (names) => ({ exists: (n) => names.includes(n), getBase64: (n) => `data:image/png;base64,${n}` });
const held = (scenarioData, src) => ({ scenarioData, src, getAttribute: () => src });

function setup({ items = [], reduced = false, chat = true, images = ['casebook', 'key'] } = {}) {
    const w = window;
    delete w.itemFlash;
    document.body.innerHTML = chat ? '<div class="person-chat-root"><div class="person-chat-portrait-section"></div></div>' : '';
    w.inventory = { items };
    w.game = { textures: textures(images) };
    w.matchMedia = () => ({ matches: reduced });
    const handlers = {};
    w.eventDispatcher = { on: (n, f) => { handlers[n] = f; } };
    // Timers run by hand
    const timers = [];
    w.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
    w.clearTimeout = (id) => { if (timers[id - 1]) timers[id - 1].fn = () => {}; };
    const run = (upTo) => timers.filter((t) => t.ms <= upTo && !t.done).forEach((t) => { t.done = true; t.fn(); });
    return { w, run, timers, handlers, flash: F.startItemFlash(document, w) };
}
const el = () => document.getElementById(F.ITEM_FLASH_ID);

test('a loaded image name shows over the portrait, then goes', () => {
    const { run, flash } = setup();
    assert.equal(flash.show('casebook'), true);
    assert.equal(el().parentNode.className, 'person-chat-portrait-section');
    assert.equal(el().querySelector('img').getAttribute('src'), 'data:image/png;base64,casebook');
    assert.equal(el().getAttribute('aria-label'), 'Casebook');
    run(20);
    assert.ok(el().classList.contains('item-flash--in'));
    run(20 + F.HOLD_MS);
    assert.ok(!el().classList.contains('item-flash--in'));
    run(20 + F.HOLD_MS + F.FADE_MS);
    assert.equal(el(), null);
});

test('a held item is matched by id, then type, and shows the bag picture and name', () => {
    const items = [held({ id: 'lodge_casebook', type: 'case-file', sprite: 'casebook', name: 'My casebook' }, '/o/casebook.png')];
    const { flash } = setup({ items });
    flash.show('lodge_casebook');
    assert.equal(el().querySelector('img').getAttribute('src'), '/o/casebook.png');
    assert.equal(el().getAttribute('aria-label'), 'My casebook');
    flash.show('case-file');
    assert.equal(document.querySelectorAll('.item-flash').length, 1, 'a second tag replaces the first');
    assert.equal(el().querySelector('img').getAttribute('src'), '/o/casebook.png');
});

test('an item not held, or a missing picture, shows nothing and asks for no file', () => {
    const broken = { ...held({ id: 'torn', type: 'x' }, '/o/x.png'), complete: true, naturalWidth: 0 };
    const { flash } = setup({ items: [broken] });
    for (const name of ['test_casebook', 'back_door_key', 'torn']) assert.equal(flash.show(name), false, name);
    assert.equal(document.querySelectorAll('.item-flash, img').length, 0);
});

test('a screen reader never hears a raw id', () => {
    assert.equal(F.itemLabel('vault_code_note', { inventory: { items: [] } }), 'Item');
});

test('reduced motion: calm class, longer hold', () => {
    const { run, flash } = setup({ reduced: true });
    flash.show('casebook');
    assert.ok(el().classList.contains('item-flash--calm'));
    run(20 + F.HOLD_MS);
    assert.ok(el().classList.contains('item-flash--in'), 'still held after the normal hold');
    run(20 + F.HOLD_MS + 600 + F.FADE_MS * 2);
    assert.equal(el(), null);
});

test('person chats only; a closed minigame removes it', () => {
    const page = setup({ chat: false });
    assert.equal(page.flash.show('casebook'), false);
    assert.equal(el(), null);
    const { flash, handlers } = setup();
    flash.show('casebook');
    handlers.minigame_ended();
    assert.equal(el(), null);
});

test('a late picture error removes only its own flash', () => {
    const { flash } = setup();
    flash.show('casebook');
    const first = el().querySelector('img');
    flash.show('key');
    first.dispatchEvent(new window.Event('error'));
    assert.ok(el(), 'the second flash stays');
    el().querySelector('img').dispatchEvent(new window.Event('error'));
    assert.equal(el(), null);
});

test('scaled to the space above the caption; skipped when 1x will not fit', () => {
    assert.equal(F.fitScale(28, 23, Infinity), 3);
    assert.equal(F.fitScale(28, 23, 72), 2);
    assert.equal(F.fitScale(28, 23, 43), 1);
    assert.equal(F.fitScale(28, 23, 42), 0);
    for (const [top, height] of [[120, '46px'], [60, null]]) {
        const { flash } = setup();
        const caption = document.createElement('div');
        caption.className = 'person-chat-caption-area';
        caption.getBoundingClientRect = () => ({ top, height: 200 });
        document.querySelector('.person-chat-root').appendChild(caption);
        flash.show('casebook');
        el().getBoundingClientRect = () => ({ top: 48 });
        const img = el().querySelector('img');
        Object.defineProperty(img, 'naturalWidth', { value: 28 });
        Object.defineProperty(img, 'naturalHeight', { value: 23 });
        img.dispatchEvent(new window.Event('load'));
        assert.equal(el()?.querySelector('img').style.height ?? null, height);
    }
});

test('in a video call it sits clear of the webcam box', () => {
    const css = (f) => readFileSync(join(root, 'public/break_escape/css', f), 'utf8');
    const px = (text, selector, prop) => Number(text.match(new RegExp(`\\n${selector} \\{[^}]*?\\s${prop}: (\\d+)px`))[1]);
    const chat = css('person-chat-minigame.css');
    const pipRight = px(chat, '\\.person-chat-pip', 'left') + px(chat, '\\.person-chat-pip', 'width');
    assert.ok(px(css('hud.css'), '\\.video-call-mode \\.item-flash', 'left') > pipRight);
});

test('whole-number scale up to 96px', () => {
    assert.equal(F.flashScale(28, 23), 3);
    assert.equal(F.flashScale(22, 22), 4);
    assert.equal(F.flashScale(200, 10), 1);
    assert.equal(F.flashScale(0, 0), 1);
});

test('chat-helpers routes #show_item to window.itemFlash', () => {
    const src = readFileSync(join(js, 'minigames/helpers/chat-helpers.js'), 'utf8');
    assert.match(src, /case 'show_item': \{[\s\S]*?window\.itemFlash\?\.show\?\.\(param\)/);
    const hud = readFileSync(join(js, 'ui/hud.js'), 'utf8');
    assert.match(hud, /import\('\.\/item-flash\.js'\)[\s\S]*?startItemFlash\(document, window\)/);
});

const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
function check(lines, data) {
    const script = `require 'json'; require ${JSON.stringify(join(root, 'scripts/validate_show_item.rb'))}
      d = JSON.parse(STDIN.read); puts JSON.generate(check_ink_show_item_tags(d['lines'], 'a.ink', d['data']))`;
    const r = rubySync(['-e', script], { input: JSON.stringify({ lines, data }), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

const START = { startItemsInInventory: [{ id: 'lodge_casebook', type: 'case-file', sprite: 'casebook' }] };

test('validator: a loaded image, a held item and commented tags are clean', { skip }, () => {
    assert.deepEqual(check(['In your casebook. #show_item:casebook\n', 'Look. #show_item:lodge_casebook\n',
        '// #show_item:nothing_here\n', '/* #show_item:nothing_here\n', '#show_item:nor_this */\n'], START), []);
    assert.deepEqual(check(['#show_item:casebook\n'], {}), []);
});

test('validator: no name, a bad name and a picture the browser cannot load are errors', { skip }, () => {
    const out = check(['A #show_item\n', 'B #show_item:a/b\n', 'C #show_item:no_such_picture_xyz\n'], {});
    assert.equal(out.length, 3);
    assert.match(out[0], /line 1.*names no item/);
    assert.match(out[1], /line 2.*letters, digits/);
    assert.match(out[2], /ERROR.*line 3.*no picture the browser can load/);
});

test('validator: an item that may not be held yet is a warning', { skip }, () => {
    const data = { startItemsInInventory: [{ id: 'note', type: 'notes' }],
        rooms: { a: { objects: [{ id: 'back_door_key', type: 'key' }] } } };
    const out = check(['#show_item:back_door_key\n', '#show_item:note\n'], data);
    assert.equal(out.length, 2);
    for (const line of out) assert.match(line, /WARNING.*unless the player holds the item/);
});
