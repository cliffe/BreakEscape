// The preferences modal's "More below" cue (phone sweep F4): set while the body goes on past its
// bottom edge, cleared at the bottom, reset on reopen, and no listeners left once the modal hides.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { watchModalMoreBelow } from '../../public/break_escape/js/ui/sprite-grid.js';

function setup() {
    const { window } = new JSDOM(`<div id="player-preferences-modal" style="display: none;">
        <div class="player-preferences-modal-body"><div class="form-group">x</div></div></div>`,
    { pretendToBeVisual: true });
    const doc = window.document;
    const modal = doc.getElementById('player-preferences-modal');
    const body = doc.querySelector('.player-preferences-modal-body');
    const size = { scrollHeight: 600, clientHeight: 200, scrollTop: 0 };
    for (const key of Object.keys(size)) Object.defineProperty(body, key, { get: () => size[key] });

    // count what is attached to the body and the window
    const live = [];
    for (const target of [body, window]) {
        const add = target.addEventListener.bind(target);
        const remove = target.removeEventListener.bind(target);
        target.addEventListener = (type, fn, opts) => { live.push(`${target === window ? 'window' : 'body'}:${type}`); add(type, fn, opts); };
        target.removeEventListener = (type, fn, opts) => { const i = live.indexOf(`${target === window ? 'window' : 'body'}:${type}`); if (i >= 0) live.splice(i, 1); remove(type, fn, opts); };
    }
    const tick = () => new Promise(r => window.setTimeout(r, 40));
    const open = async () => { watchModalMoreBelow(doc); modal.style.display = 'flex'; await tick(); };
    const close = async () => { modal.style.display = 'none'; await tick(); };
    const scrollTo = (top) => { size.scrollTop = top; body.dispatchEvent(new window.Event('scroll')); };
    return { modal, body, size, live, open, close, scrollTo };
}
const more = (body) => body.classList.contains('has-more-below');

test('the cue shows while there is more, and clears at the bottom', async () => {
    const t = setup();
    await t.open();
    assert.ok(more(t.body));
    assert.equal(t.body.lastElementChild.className, 'pp-more-below');
    assert.equal(t.body.lastElementChild.textContent, 'More below');
    t.scrollTo(400);
    assert.ok(!more(t.body));
    t.scrollTo(100);
    assert.ok(more(t.body));
    await t.close();
});

test('a body that fits has no cue', async () => {
    const t = setup();
    t.size.scrollHeight = 200;
    await t.open();
    assert.ok(!more(t.body));
    await t.close();
});

test('hiding the modal removes the listeners; reopening starts again with one cue', async () => {
    const t = setup();
    await t.open();
    // The count itself belongs to the shared tap helper; what matters is that it never grows
    const once = t.live.length;
    assert.ok(once > 0);
    await t.close();
    assert.equal(t.live.length, 0);
    assert.ok(!more(t.body));
    t.scrollTo(400);
    await t.open();
    assert.ok(!more(t.body), 'still at the bottom');
    t.scrollTo(0);
    assert.ok(more(t.body));
    await t.open(); // init called twice without a close
    assert.equal(t.live.length, once);
    assert.equal(t.body.querySelectorAll('.pp-more-below').length, 1);
    await t.close();
    assert.equal(t.live.length, 0);
});
