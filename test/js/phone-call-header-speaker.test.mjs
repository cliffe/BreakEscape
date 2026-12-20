// The call header follows a third-party speaker: when Agent HaX cuts in on the Recruiter's
// call, the header shows HaX's headshot and name with "(on the line)"; the caller's own line
// puts the caller back; player and Narrator lines leave it alone.
// Run with: node --test test/js/phone-call-header-speaker.test.mjs

import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js/minigames/phone-chat');
const dir = mkdtempSync(join(tmpdir(), 'phone-call-header-test-'));
for (const f of ['phone-call-ui', 'phone-chat-speaker']) {
    writeFileSync(join(dir, `${f}.mjs`), readFileSync(join(js, `${f}.js`), 'utf8'));
}
const { callHeaderState, applyCallHeader, ON_THE_LINE_TEXT, callSubtitle } =
    await import(pathToFileURL(join(dir, 'phone-call-ui.mjs')).href);
const { otherSpeaker, displayPhoneLine } =
    await import(pathToFileURL(join(dir, 'phone-chat-speaker.mjs')).href);

const recruiter = { id: 'recruiter', displayName: 'The Recruiter', avatar: 'assets/npc/avatars/recruiter.png' };
const hax = { id: 'agent_hax', displayName: 'Agent HaX', avatar: 'assets/npc/avatars/hax.png' };
const mute = { id: 'mute_tech', displayName: 'Mute Tech' };   // registered, no headshot
const npcs = [recruiter, hax, mute];
const knownNames = npcs.map(n => n.displayName);
const knownIds = new Map(npcs.map(n => [n.id, n.displayName]));
const resolve = a => `/break_escape/${a}`;

function header() {
    const dom = new JSDOM(`<div class="conversation-info">
        <img class="conversation-avatar" src="/break_escape/assets/npc/avatars/recruiter.png" alt="The Recruiter">
        <span class="npc-name">The Recruiter</span></div>`);
    return dom.window.document.querySelector('.conversation-info');
}

/** Feed one raw call line through the real speaker code and apply it to the header. */
function line(info, rawType, rawText) {
    const shown = displayPhoneLine(rawType, rawText, recruiter);
    const other = shown.type === 'npc' ? otherSpeaker(shown.text, recruiter, knownNames, knownIds) : null;
    const speakerNpc = other ? npcs.find(n => n.displayName === other.name) : null;
    const state = callHeaderState(shown.type, other, speakerNpc);
    applyCallHeader(info, state, resolve);
    return state;
}

const nameOf = info => info.querySelector('.npc-name').textContent;
const srcOf = info => info.querySelector('.conversation-avatar').getAttribute('src');
const tagOf = info => info.querySelector('.npc-on-line')?.textContent ?? null;

test('a caller line keeps the caller header', () => {
    const info = header();
    assert.deepEqual(line(info, 'npc', 'We need to talk.'), { kind: 'caller' });
    assert.equal(nameOf(info), 'The Recruiter');
    assert.equal(srcOf(info), '/break_escape/assets/npc/avatars/recruiter.png');
    assert.equal(tagOf(info), null);
});

test('a third-party line shows their headshot, name and (on the line)', () => {
    const info = header();
    line(info, 'npc', 'Agent HaX: Do not sign that.');
    assert.equal(nameOf(info), 'Agent HaX');
    assert.equal(srcOf(info), '/break_escape/assets/npc/avatars/hax.png');
    assert.equal(info.querySelector('.conversation-avatar').getAttribute('alt'), 'Agent HaX');
    assert.equal(tagOf(info), ON_THE_LINE_TEXT);
    assert.equal(ON_THE_LINE_TEXT, '(on the line)');
    assert.equal(info.querySelectorAll('.npc-on-line').length, 1);
});

test('a second third-party line does not stack a second tag', () => {
    const info = header();
    line(info, 'npc', 'Agent HaX: Do not sign that.');
    line(info, 'npc', 'Agent HaX: I mean it.');
    assert.equal(info.querySelectorAll('.npc-on-line').length, 1);
});

test('when the caller speaks again the header goes back to the caller', () => {
    const info = header();
    line(info, 'npc', 'Agent HaX: Do not sign that.');
    line(info, 'npc', 'Where did you get this line?');
    assert.equal(nameOf(info), 'The Recruiter');
    assert.equal(srcOf(info), '/break_escape/assets/npc/avatars/recruiter.png');
    assert.equal(info.querySelector('.conversation-avatar').getAttribute('alt'), 'The Recruiter');
    assert.equal(tagOf(info), null);
    assert.equal(info.dataset.onTheLine, undefined);
});

test('the caller prefixing their own name still counts as the caller', () => {
    const info = header();
    line(info, 'npc', 'Agent HaX: Do not sign that.');
    line(info, 'npc', 'The Recruiter: Ignore that.');
    assert.equal(nameOf(info), 'The Recruiter');
    assert.equal(tagOf(info), null);
});

test('player and Narrator lines leave the header unchanged', () => {
    const info = header();
    assert.equal(line(info, 'npc', 'You: I will think about it.'), null);
    assert.equal(line(info, 'npc', 'Narrator: The line hisses.'), null);
    assert.equal(nameOf(info), 'The Recruiter');
    line(info, 'npc', 'Agent HaX: Do not sign that.');
    assert.equal(line(info, 'npc', 'You: Who is this?'), null);
    assert.equal(line(info, 'player', 'Who is this?'), null);
    assert.equal(line(info, 'npc', 'Narrator: Static.'), null);
    assert.equal(nameOf(info), 'Agent HaX');
    assert.equal(srcOf(info), '/break_escape/assets/npc/avatars/hax.png');
    assert.equal(tagOf(info), ON_THE_LINE_TEXT);
});

test('a speaker with no headshot keeps the caller portrait but shows their name and (on the line)', () => {
    const info = header();
    line(info, 'npc', 'Mute Tech: Patched in.');
    assert.equal(nameOf(info), 'Mute Tech');
    assert.equal(srcOf(info), '/break_escape/assets/npc/avatars/recruiter.png');
    assert.equal(tagOf(info), ON_THE_LINE_TEXT);
    line(info, 'npc', 'Back with me.');
    assert.equal(nameOf(info), 'The Recruiter');
    assert.equal(tagOf(info), null);
});

test('an unknown speaker prefix is the caller speaking: the header stays on the caller', () => {
    const info = header();
    const state = line(info, 'npc', 'Stranger: I know your name.');
    assert.deepEqual(state, { kind: 'caller' });
    assert.equal(nameOf(info), 'The Recruiter');
    assert.equal(tagOf(info), null);
    // and the subtitle keeps the whole line under the caller's name
    assert.deepEqual(callSubtitle('npc', 'Stranger: I know your name.', recruiter, null),
        { speaker: 'The Recruiter', text: 'Stranger: I know your name.' });
});

test('the speaker name goes in as text, never markup', () => {
    const info = header();
    applyCallHeader(info, { kind: 'other', name: '<img src=x onerror=alert(1)>', avatar: null }, resolve);
    assert.equal(nameOf(info), '<img src=x onerror=alert(1)>');
    assert.equal(info.querySelectorAll('img').length, 1);
});

test('no header or no state is a no-op', () => {
    assert.doesNotThrow(() => applyCallHeader(null, { kind: 'caller' }, resolve));
    const info = header();
    applyCallHeader(info, null, resolve);
    assert.equal(nameOf(info), 'The Recruiter');
});
