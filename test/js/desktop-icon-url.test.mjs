// Desktop and container icons: the scenario's "sprite" first, then the type, then the document glyph.
import test from 'node:test';
import assert from 'node:assert/strict';
import { objectIconUrl, objectIconChain, onIconError, DOCUMENT_ICON } from '../../public/break_escape/js/minigames/container/container-item-image.js';

test('icon: the type names the picture when there is no sprite', () => {
    assert.equal(objectIconUrl({ type: 'text_file' }), '/break_escape/assets/objects/text_file.png');
});

test('icon: an authored sprite wins over a type that has no picture (the Mail link log)', () => {
    assert.equal(objectIconUrl({ type: 'capture_log', sprite: 'text_file' }), '/break_escape/assets/objects/text_file.png');
});

test('icon: a helpdesk form keeps the document glyph; a non-string sprite is ignored', () => {
    assert.equal(objectIconUrl({ type: 'helpdesk_form', sprite: 'laptop1' }), DOCUMENT_ICON);
    assert.equal(objectIconUrl({ type: 'notes', sprite: 5 }), '/break_escape/assets/objects/notes.png');
});

test('icon: a picture that fails to load falls back to the document glyph once', () => {
    let handler;
    const img = { src: '/break_escape/assets/objects/nothing.png', addEventListener: (_, h) => { handler = h; } };
    onIconError(img);
    handler();
    assert.equal(img.src, DOCUMENT_ICON);
    img.src = 'x/other.png';
    handler();
    assert.equal(img.src, 'x/other.png', 'only once');
});

test('icon R1 m5: a wrong sprite falls to the type picture, then the document glyph, one step per failure', () => {
    const item = { type: 'notes', sprite: 'no_such_picture' };
    assert.deepEqual(objectIconChain(item), [
        '/break_escape/assets/objects/no_such_picture.png',
        '/break_escape/assets/objects/notes.png',
        DOCUMENT_ICON
    ]);
    let handler;
    const img = { src: objectIconUrl(item), addEventListener: (_, h) => { handler = h; } };
    onIconError(img, item);
    handler();
    assert.equal(img.src, '/break_escape/assets/objects/notes.png', 'the type picture first');
    handler();
    assert.equal(img.src, DOCUMENT_ICON, 'then the glyph');
    img.src = 'x/other.png';
    handler();
    assert.equal(img.src, 'x/other.png', 'then it stops');
});

test('icon R1 m5: the chain has no repeats and a bare item ends at the glyph', () => {
    assert.deepEqual(objectIconChain({ type: 'text_file' }), [DOCUMENT_ICON]);
    assert.deepEqual(objectIconChain({ type: 'x', sprite: 'x' }), ['/break_escape/assets/objects/x.png', DOCUMENT_ICON]);
    assert.deepEqual(objectIconChain({}), [DOCUMENT_ICON]);
});
