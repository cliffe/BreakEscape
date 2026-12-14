// ca04 end/debrief lines for the four combinations of its two defend outcomes: the boarding payment
// held (kit_key_caught) and the fake voicemail caught (kit_ca04_vm_caught), with the whole-inbox
// kit_caught false. Walks Thandiwe, Julian and Lorna on the attack-and-defend episode and on its
// defend twin, and asserts each expected line by exact text.
// Run with: node test/js/ca04-four-routes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = join(root, 'scripts/ink_runtime_check/ca04_routes');

const JULIAN_KEY_VM = "You held the payment itself, and that's what counts. Something else in that inbox still got through, so give the debrief another look.";
const JULIAN_KEY_ONLY = "You held the payment itself, and that's what counts. A voicemail in her voice still nearly got one through, so give the debrief another look.";
const JULIAN_MISS = "Finance are on to the bank about that retainer. Not a good morning.";
const LORNA_KEY_VM = "You stopped the big one. Something else in that inbox still got past you, so it's worth a second look in the debrief.";
const LORNA_KEY_ONLY = "You stopped the big one. A voicemail still slipped past, though, so it's worth a second look in the debrief.";
const LORNA_MISS = 'The partner came back knowing nothing about any payment. Awful moment.';
const THAN_HELD = ['You held the payment that mattered, so nothing left. A couple of the others are worth a second look in the debrief.',
    'A voice can be copied. Ring her back on a number you already hold before anything leaves the account.'];
const THAN_SENT = ['That payment went out on an email that only looked like hers, straight to an account the attacker holds.',
    'Check the address it came from, not just whose name is on it. Ring her back on a number you already hold before anything leaves the account.'];
const TWIN_HELD = ["You held that urgent payment in Catherine's name, so it never left for an account that wasn't hers.",
    "A voice can be copied. When a voicemail says don't ring back, ring her on the number you already hold."];
const TWIN_SENT = ["That urgent payment in Catherine's name, pushed through on a voicemail that sounded like her, was the one to stop.",
    "The sender wants the retainer in an account they control. Skipping Yasmin's approval is how it gets there, and the real Catherine never asked for it."];

// [route file, key held, voicemail caught, lines of [speaker, exact line]]
const combos = [
    ['r7_kit_key_vm', true, true, [['Julian Sallow', JULIAN_KEY_VM], ['Lorna Easton', LORNA_KEY_VM], ...THAN_HELD.map((l) => ['Thandiwe Moyo', l])]],
    ['r8_kit_key_only', true, false, [['Julian Sallow', JULIAN_KEY_ONLY], ['Lorna Easton', LORNA_KEY_ONLY], ...THAN_HELD.map((l) => ['Thandiwe Moyo', l])]],
    ['r9_kit_vm_only', false, true, [['Julian Sallow', JULIAN_MISS], ['Lorna Easton', LORNA_MISS], ...THAN_SENT.map((l) => ['Thandiwe Moyo', l])]],
    ['r10_kit_neither', false, false, [['Julian Sallow', JULIAN_MISS], ['Lorna Easton', LORNA_MISS], ...THAN_SENT.map((l) => ['Thandiwe Moyo', l])]],
];
const twins = [['r11_twin_kit_key_vm', TWIN_HELD], ['r12_twin_kit_key_only', TWIN_HELD], ['r13_twin_kit_vm_only', TWIN_SENT], ['r14_twin_kit_neither', TWIN_SENT]];

const walk = (name) => execFileSync('node', [join(dir, 'route.js'), join(dir, `${name}.json`)], { encoding: 'utf8', cwd: root });
const spoken = (out) => out.split('\n').map((l) => l.trim());

for (const [name, key, vm, lines] of combos) {
    test(`ca04 ${name}: payment ${key ? 'held' : 'sent'}, voicemail ${vm ? 'caught' : 'trusted'}`, () => {
        const route = JSON.parse(readFileSync(join(dir, `${name}.json`), 'utf8'));
        assert.equal(route.globals.kit_key_caught, key);
        assert.equal(route.globals.kit_ca04_vm_caught, vm);
        assert.equal(route.globals.kit_caught, false);
        const out = spoken(walk(name));
        for (const [who, line] of lines) assert.ok(out.includes(`${who}: ${line}`), `${who}: ${line}`);
        assert.ok(out.includes('[result] all expectations met'));
    });
}

test('ca04 the two held combinations differ only in the voicemail clause, and a missed payment ignores the voicemail', () => {
    assert.notEqual(JULIAN_KEY_VM, JULIAN_KEY_ONLY);
    assert.notEqual(LORNA_KEY_VM, LORNA_KEY_ONLY);
    const a = spoken(walk('r9_kit_vm_only')).filter((l) => /^(Julian|Lorna|Thandiwe)/.test(l));
    const b = spoken(walk('r10_kit_neither')).filter((l) => /^(Julian|Lorna|Thandiwe)/.test(l));
    assert.deepEqual(a, b);
});

for (const [name, lines] of twins) {
    test(`ca04 defend twin ${name}: Thandiwe's debrief and the kit NPCs match the main episode`, () => {
        const out = spoken(walk(name));
        for (const l of lines) assert.ok(out.includes(`Thandiwe Moyo: ${l}`), l);
        assert.ok(out.includes('[result] all expectations met'));
    });
}

const THAN_DIARY = 'Thandiwe Moyo: Your own email only asked Tomás for a diary, so there was nothing in it for him to pay. The emails that work mention her trip and ask for money.';
const THAN_SEAT = "Thandiwe Moyo: In Tomás's seat you checked the payment email before any money moved, so the account it named got nothing.";

test('ca04 r5_defend_caught says the new defend-seat line', () => {
    const out = spoken(walk('r5_defend_caught'));
    assert.ok(out.includes(THAN_SEAT));
    assert.ok(!out.some((l) => l.includes('You checked it before it moved')));
    assert.ok(out.includes('[result] all expectations met'));
});

test('ca04 r15_diary: a recorded diary send gets the diary line first', () => {
    const route = JSON.parse(readFileSync(join(dir, 'r15_diary.json'), 'utf8'));
    assert.equal(route.globals.ca04_sent_diary, true);
    const out = spoken(walk('r15_diary'));
    const i = out.indexOf(THAN_DIARY);
    assert.ok(i >= 0, 'diary line said');
    const others = out.map((l, k) => [l, k]).filter(([l]) => l.startsWith('Thandiwe Moyo:') && l !== THAN_DIARY);
    assert.ok(others.every(([, k]) => k > i), 'diary line comes before her other lines');
    assert.ok(out.includes('[result] all expectations met'));
});

test('ca04 r16_unrecorded: with all three sent globals false the diary line is not said', () => {
    const route = JSON.parse(readFileSync(join(dir, 'r16_unrecorded.json'), 'utf8'));
    assert.deepEqual([route.globals.ca04_sent_pay_now, route.globals.ca04_sent_pay_calm, route.globals.ca04_sent_diary], [false, false, false]);
    const out = spoken(walk('r16_unrecorded'));
    assert.ok(!out.includes(THAN_DIARY));
    assert.ok(out.includes('[result] all expectations met'));
});
