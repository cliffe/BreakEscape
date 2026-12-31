// EH1 "What do you bring?" (public/break_escape/js/ui/role-pick.js): only the id is sent, the
// server's redirect is followed only when it is a local path, and a refusal that is not the
// player's mistake offers the game. Run: node test/js/role-pick.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initRolePick, messageFor, markSelected } from '../../public/break_escape/js/ui/role-pick.js';

globalThis.document = { querySelector: () => ({ getAttribute: () => 'tok' }) };

function card(checked) {
    const classes = new Set();
    const radio = { checked };
    return {
        radio,
        classes,
        querySelector: () => radio,
        classList: { toggle: (name, on) => { if (on) classes.add(name); else classes.delete(name); } }
    };
}

function makeForm() {
    const message = { textContent: '' };
    const confirm = { disabled: false, hidden: false };
    const cont = { hidden: true };
    const final = { hidden: false };
    const cards = [card(true), card(false)];
    cards[0].radio.value = 'examiner';
    cards[1].radio.value = 'technician';
    const listeners = {};
    return {
        message, confirm, cont, final, cards, listeners,
        dataset: { url: '/games/1/role' },
        addEventListener: (name, fn) => { listeners[name] = fn; },
        querySelectorAll: sel => sel === 'button.ss-tech' ? [] : cards,
        querySelector: sel => {
            if (sel === '#role-pick-message') return message;
            if (sel === '#role-pick-confirm') return confirm;
            if (sel === '#role-pick-continue') return cont;
            if (sel === '#role-pick-final') return final;
            return cards.map(c => c.radio).find(r => r.checked) || null;
        }
    };
}

async function run(answer) {
    const form = makeForm();
    const sent = [];
    const went = [];
    const pick = initRolePick(form, {
        fetchImpl: async (url, opts) => {
            sent.push({ url, opts });
            if (answer === 'offline') throw new Error('offline');
            return { ok: answer.status === 200, json: async () => answer.body };
        },
        go: url => went.push(url)
    });
    await pick.submit({ preventDefault() {} });
    return { form, sent, went, pick };
}

let r = await run({ status: 200, body: { success: true, redirect_url: '/games/1' } });
assert.equal(r.sent.length, 1);
assert.equal(r.sent[0].url, '/games/1/role');
assert.deepEqual(JSON.parse(r.sent[0].opts.body), { roleId: 'examiner' });
assert.equal(r.sent[0].opts.headers['X-CSRF-Token'], 'tok');
assert.deepEqual(r.went, ['/games/1']);
await r.pick.submit();
assert.equal(r.sent.length, 1, 'no second send while the first one stands');

for (const url of ['https://evil.example/', '//evil.example/', 'javascript:alert(1)']) {
    r = await run({ status: 200, body: { success: true, redirect_url: url } });
    assert.deepEqual(r.went, [], url);
    assert.equal(r.form.message.textContent, messageFor('other'));
}

for (const reason of ['already_chosen', 'started']) {
    r = await run({ status: 409, body: { success: false, reason } });
    assert.equal(r.form.message.textContent, messageFor(reason));
    assert.equal(r.form.cont.hidden, false);
    assert.equal(r.form.confirm.hidden, true);
    assert.equal(r.form.final.hidden, true);
}

r = await run({ status: 422, body: { success: false, reason: 'bad_role', error: '<b>x</b>' } });
assert.equal(r.form.message.textContent, messageFor('other'), 'server text is not shown');
assert.equal(r.form.confirm.disabled, false, 'the player can try again');
assert.equal(r.form.cont.hidden, true);

r = await run('offline');
assert.equal(r.form.message.textContent, messageFor('network'));
assert.equal(r.form.confirm.disabled, false);

const form = makeForm();
markSelected(form);
assert.ok(form.cards[0].classes.has('selected') && !form.cards[1].classes.has('selected'));
form.cards[0].radio.checked = false;
form.cards[1].radio.checked = true;
markSelected(form);
assert.ok(!form.cards[0].classes.has('selected') && form.cards[1].classes.has('selected'));
assert.equal(initRolePick(null), null);

// The link's and line's display rules must not beat the hidden attribute.
const css = readFileSync(new URL('../../public/break_escape/css/player_preferences.css', import.meta.url), 'utf8');
assert.match(css, /\.role-pick-bar \[hidden\]\s*\{\s*display:\s*none;\s*\}/);

console.log('role-pick: all passed');
