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
const JULIAN_MISS = "The real supplier's chasing money that went to the wrong account. Messy.";
const LORNA_KEY_VM = "You stopped the big one. Something else in that inbox still got past you, so it's worth a second look in the debrief.";
const LORNA_KEY_ONLY = "You stopped the big one. A voicemail still slipped past, though, so it's worth a second look in the debrief.";
const LORNA_MISS = 'The partner came back knowing nothing about any payment. Awful moment.';
const THAN_HELD = ['You held the payment that mattered, so nothing left. A couple of the others are worth a second look in the debrief.',
    'A voice can be copied. Ring her back on a number you already hold before anything leaves the account.'];
const THAN_SENT = ['That payment went out on an email that only looked like hers, straight to an account the attacker holds.',
    'A name can be copied as easily as a voice. Ring her back on a number you already hold before anything leaves the account.'];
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
