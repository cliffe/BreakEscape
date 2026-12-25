// A swipe that starts on a "More below" label outside its list often ends with no click (the
// browser sees a drag). The next real tap on the label must still scroll.
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { scrollOnWhenTapped } from '../../public/break_escape/js/utils/scroll-cue.js';

function setup() {
    const dom = new JSDOM('<div id="root"><div id="list"></div><div id="more">More below</div></div>');
    const doc = dom.window.document;
    const list = doc.getElementById('list');
    const more = doc.getElementById('more');
    Object.defineProperty(list, 'clientHeight', { value: 200 });
    Object.defineProperty(list, 'scrollHeight', { value: 1000 });
    const steps = [];
    list.scrollBy = (o) => steps.push(o.top);
    scrollOnWhenTapped(list, more, { root: doc.getElementById('root') });
    const fire = (type, y) => {
        const e = new dom.window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: 50, clientY: y });
        Object.defineProperty(e, 'pointerType', { value: 'touch' });
        Object.defineProperty(e, 'pointerId', { value: 1 });
        more.dispatchEvent(e);
    };
    return { list, steps, fire };
}
const swipe = (t) => { t.fire('pointerdown', 210); t.fire('pointermove', 150); t.fire('pointerup', 150); };

test('a swipe with no click after it does not cost the next tap', () => {
    const t = setup();
    swipe(t);
    assert.equal(t.list.scrollTop, 60, 'the swipe scrolled the list');
    t.fire('pointerdown', 210); t.fire('pointerup', 210); t.fire('click', 210);
    assert.equal(t.steps.length, 1);
});

test('the click a swipe does send is not a tap', () => {
    const t = setup();
    swipe(t);
    t.fire('click', 150);
    assert.equal(t.steps.length, 0);
});
