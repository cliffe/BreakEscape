// The phone UI's side of "a tall arrival starts at its beginning" (bl1 hold_tall): a call
// and the player's reply pin to the end, a chat's lines follow, a typing line is live, and
// pretext-chrome leaves a following thread's scroll alone.
// Run with: node test/js/phone-chat-hold-tall-wiring.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const src = readFileSync(join(js, 'minigames/phone-chat/phone-chat-ui.js'), 'utf8');
let pass = 0;
function check(name, fn) {
    try { fn(); pass++; console.log('ok   ' + name); }
    catch (e) { console.error('FAIL ' + name + '\n  ' + e.message); process.exitCode = 1; }
}
function lift(name) {
    const at = src.search(new RegExp(`^    ${name}\\(`, 'm'));
    assert.ok(at >= 0, 'method ' + name);
    return src.slice(at, src.indexOf('\n    }\n', at) + 6);
}
const { scrollToBottom } = new Function(`return { ${lift('scrollToBottom')} };`)();
const run = (ui, ...args) => {
    const log = [];
    const pin = { pin: (s, o) => log.push(['pin', s, o]), follow: (s, o) => log.push(['follow', s, o]) };
    scrollToBottom.call({ elements: { messagesContainer: {} }, _bottomPin: pin, ...ui }, ...args);
    return log[0];
};

check('scrollToBottom: a call pins to the end, whatever asked', () => {
    assert.deepEqual(run({ isCallMode: true }, false), ['pin', false, undefined]);
    assert.deepEqual(run({ isCallMode: true }, true, 'reply'), ['pin', true, undefined]);
});
check('scrollToBottom: in a chat the reply pins and follows, a line follows, a typing line is live', () => {
    assert.deepEqual(run({}, true, 'reply'), ['pin', true, { follow: true }]);
    assert.deepEqual(run({}), ['follow', true, { live: false }]);
    assert.deepEqual(run({}, false, 'live'), ['follow', false, { live: true }]);
});
check('scrollToBottom: a voiced thread pins every line to the end, as a call does', () => {
    assert.deepEqual(run({ params: { voiced: true } }), ['pin', true, undefined]);
    assert.deepEqual(run({ params: { voiced: true } }, false, 'live'), ['pin', false, undefined]);
    assert.deepEqual(run({ params: { voiced: true } }, true, 'reply'), ['pin', true, undefined]);
});
check('addMessage: the player\'s bubble asks for the reply pin; a draw without scroll marks history read', () => {
    const body = lift('addMessage');
    assert.match(body, /this\.scrollToBottom\(true, type === 'player' \? 'reply' : null\)/);
    assert.match(body, /if \(!scrollToBottom && !this\.isCallMode\) this\._bottomPin\?\.markRead\?\.\(\)/);
});
check('a "(Close.)" choice posts no bubble but still asks for the reply pin', () => {
    const chat = readFileSync(join(js, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
    const at = chat.indexOf('if (!silentChoice) {');
    assert.match(chat.slice(at, chat.indexOf('// Clear choices', at)), /\} else \{\s*this\.ui\.scrollToBottom\?\.\(true, 'reply'\);/);
});
check('_typewriterMessage: every typing tick and the finish are live', () => {
    const body = lift('_typewriterMessage');
    assert.equal((body.match(/this\.scrollToBottom\(false, 'live'\)/g) || []).length, 2);
    assert.doesNotMatch(body, /this\.scrollToBottom\(false\)/);
});

globalThis.document = { createElement: () => { const el = { children: [], dataset: {}, style: {}, appendChild(c) { el.children.push(c); return c; }, setAttribute() {} }; return el; } };
const { appendTellBubbles } = await import(join(js, 'ui/pretext-chrome.js'));
check('appendTellBubbles: a following phone chat places the card itself; other threads still go to the end', () => {
    const thread = (dataset) => { const c = { tells: 0, scrollTop: 5, scrollHeight: 500, dataset, querySelectorAll: () => ({ length: c.tells }), appendChild() { c.tells++; } }; return c; };
    const following = thread({ pinFollow: '' });
    appendTellBubbles(following, ['one']);
    assert.equal(following.tells, 1);
    assert.equal(following.scrollTop, 5);
    const call = thread({});
    appendTellBubbles(call, ['one']);
    assert.equal(call.scrollTop, 500);
});

console.log(`${pass} passed`);
