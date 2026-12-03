// ca20 E3: mistake beats played in the world (world.optionGlobal): left out of the card
// sandbox, read from globals for the montage, recapped once at the flip.
// Run with: bin/test-js test/js/episode-model-world-beats.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mistakeBeats, montageProps, worldChoices, worldSandboxRecap, sandboxRecap, cleanRecapList } from '../../public/break_escape/js/minigames/episode-runner/episode-model.js';

const opt = (id, safe) => ({ id, label: id.replace(/_/g, ' '), safe });
const episode = {
    id: 'e20',
    mistake: {
        flipBeat: 'cafe_wifi',
        beats: [
            { id: 'card_a', situation: 'Card A', options: [opt('a_safe', true), opt('a_bad', false)] },
            { id: 'cafe_wifi', situation: 'Wi-Fi', world: { optionGlobal: 'ca20_wifi_pick' }, options: [opt('check_it', true), opt('join_it', false)] },
            { id: 'cafe_laptop', situation: 'Laptop', world: { optionGlobal: 'ca20_laptop_pick' }, options: [opt('take_it', true), opt('leave_it', false)] },
            { id: 'cafe_call', situation: 'Call', world: { optionGlobal: 'ca20_call_pick' }, options: [opt('call_back', true), opt('read_it_out', false)] }
        ]
    },
    strings: { flipMontageByChoice: {
        card_a: { a_bad: 'A went badly.' },
        cafe_wifi: { join_it: 'Wi-Fi went badly.', check_it: 'Wi-Fi ok.' },
        cafe_laptop: { leave_it: 'Laptop read.' },
        cafe_call: { read_it_out: 'Code overheard.', call_back: 'Call ok.' }
    } }
};

test('mistakeBeats keeps the option global only for a world beat', () => {
    const beats = mistakeBeats(episode);
    assert.equal(beats[0].optionGlobal, undefined);
    assert.equal(beats[1].optionGlobal, 'ca20_wifi_pick');
});

test('worldChoices reads valid option ids and treats anything else as unplayed', () => {
    const got = worldChoices(episode, { ca20_wifi_pick: 'join_it', ca20_laptop_pick: 'nonsense', ca20_call_pick: '' });
    assert.deepEqual(got, { cafe_wifi: 'join_it' });
    assert.deepEqual(worldChoices(episode, null), {});
});

test('montage merges card choices and world globals; an unplayed world beat shows the unsafe line, untaken', () => {
    const m = montageProps(episode, { card_a: 'a_bad' }, { ca20_wifi_pick: 'check_it', ca20_call_pick: 'read_it_out' });
    const by = Object.fromEntries(m.beats.map((b) => [b.id, b]));
    assert.equal(by.card_a.line, 'A went badly.');
    assert.equal(by.cafe_wifi.safe, true);
    assert.equal(by.cafe_wifi.taken, true);
    assert.equal(by.cafe_call.line, 'Code overheard.');
    assert.equal(by.cafe_laptop.taken, false);
    assert.equal(by.cafe_laptop.line, 'Laptop read.');
    assert.equal(m.flipBeat, 'cafe_wifi');
});

test('montageProps without globals behaves as before', () => {
    const m = montageProps(episode, { card_a: 'a_bad' });
    assert.equal(m.beats.filter((b) => b.taken).length, 1);
});

test('the recap over world beats lists only wrong choices, at most five', () => {
    const r = worldSandboxRecap(episode, { ca20_wifi_pick: 'join_it', ca20_laptop_pick: 'take_it', ca20_call_pick: 'read_it_out' });
    assert.deepEqual(r.map((x) => x.beat), ['cafe_wifi', 'cafe_call']);
    assert.equal(r[0].reason, 'Wi-Fi went badly.');
    // survives the cleaner the state saves through, as it would after a reload
    assert.equal(cleanRecapList(r).length, 2);
    assert.deepEqual(worldSandboxRecap(episode, {}), []);
    // the card recap is unchanged and ignores world beats
    assert.deepEqual(sandboxRecap(episode, { card_a: 'a_bad' }).map((x) => x.beat), ['card_a']);
});

test('the card sandbox leaves world beats out', async () => {
    const src = (await import('node:fs')).readFileSync(new URL('../../public/break_escape/js/minigames/episode-runner/consequence-sandbox.js', import.meta.url), 'utf8');
    assert.match(src, /\.filter\(\(b\) => !b\.optionGlobal\)/);
});

test('an unplayed world beat with flipMontageUnplayed says so plainly, untagged as the learner\'s call', () => {
    const ep = { ...episode, strings: { ...episode.strings, flipMontageUnplayed: { cafe_wifi: 'You never chose a network.' } } };
    const m = montageProps(ep, { card_a: 'a_bad' }, { ca20_wifi_pick: '', ca20_laptop_pick: 'take_it', ca20_call_pick: '' });
    const by = Object.fromEntries(m.beats.map((b) => [b.id, b]));
    assert.equal(by.cafe_wifi.unplayed, true);
    assert.equal(by.cafe_wifi.taken, false);
    assert.equal(by.cafe_wifi.line, 'You never chose a network.');
    assert.equal(by.cafe_wifi.situation, '');
    // no unplayed text authored for the call: the old stand-in stays, not flagged
    assert.equal(by.cafe_call.unplayed, undefined);
    // a played beat and a card beat are untouched
    assert.equal(by.cafe_laptop.unplayed, undefined);
    assert.equal(by.card_a.unplayed, undefined);
    // a played world beat keeps its own line
    const played = montageProps(ep, null, { ca20_wifi_pick: 'join_it' });
    assert.equal(played.beats.find((b) => b.id === 'cafe_wifi').line, 'Wi-Fi went badly.');
});
