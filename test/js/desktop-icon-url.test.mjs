// Desktop and container icons: the scenario's "sprite" first, then the type, then the document glyph.
import test from 'node:test';
import assert from 'node:assert/strict';
import { objectIconUrl, onIconError, DOCUMENT_ICON } from '../../public/break_escape/js/minigames/container/container-item-image.js';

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
