// An ask that names a helpdesk only opens the desk's request form. Its tell reads ASK OPENED
// until the desk answers "granted" (row.sent === true); then ASK OK plus the accepted sentence.
//
// Run with: node test/js/pretext-ask-opened.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>');
globalThis.document = dom.window.document;
const { formatPretextTells } = await import('../../public/break_escape/js/ui/pretext-chrome.js');

const spec = {
    asks: { reset: { floor: 10 } },
    tells: { ask: { accepted: 'The desk put the form through.', refused: 'The desk said no.', pending: 'Waiting on the desk.' } }
};
const line = (row) => formatPretextTells({ log: [{ kind: 'ask', id: 'reset', ...row }] }, spec, 20)[0];

test('helpdesk ask, form not sent: ASK OPENED, no tail sentence', () => {
    for (const result of [1, 'granted']) {
        assert.equal(line({ result, helpdesk: 'it_desk', sent: false }), 'ASK OPENED  needs influence 10 or higher, now at 20.');
        assert.equal(line({ result, helpdesk: 'it_desk' }), 'ASK OPENED  needs influence 10 or higher, now at 20.');
    }
});

test('helpdesk ask, answered: ASK OK plus the accepted sentence', () => {
    assert.equal(line({ result: 1, helpdesk: 'it_desk', sent: true }), 'ASK OK  needs influence 10 or higher, now at 20. The desk put the form through.');
});

test('non-helpdesk granted ask: ASK OK plus the sentence', () => {
    assert.equal(line({ result: 1 }), 'ASK OK  needs influence 10 or higher, now at 20. The desk put the form through.');
});

test('refused and pending asks are unchanged, helpdesk or not', () => {
    assert.match(line({ result: 0 }), /^ASK REFUSED /);
    assert.match(line({ result: 2 }), /^ASK PENDING /);
    assert.equal(line({ result: 0, helpdesk: 'it_desk', sent: false }), line({ result: 0 }));
    assert.equal(line({ result: 'pending', helpdesk: 'it_desk', sent: false }), line({ result: 2 }));
    assert.equal(line({ result: 0 }), 'ASK REFUSED  needs influence 10 or higher, now at 20. The desk said no.');
});
