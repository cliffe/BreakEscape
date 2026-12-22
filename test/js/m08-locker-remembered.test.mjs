// m08 PX lift, live run 4b: Nightshade's bench conversation remembers the locker scene,
// and the credits and the two observation lines still hold after it.
// Run with: node test/js/m08-locker-remembered.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const inkjs = require(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || (inkjs.default && inkjs.default.Story);
const dir = join(root, 'scenarios/m08_the_mole');
const ink = readFileSync(join(dir, 'ink/m08_suspect_nightshade.json'), 'utf8').replace(/^\uFEFF/, '');
const erb = readFileSync(join(dir, 'scenario.json.erb'), 'utf8');

function bench(vars = {}) {
    const s = new Story(ink);
    const set = (v) => { for (const [k, x] of Object.entries(v)) s.variablesState[k] = x; };
    const run = () => { const out = []; const tags = []; while (s.canContinue) { out.push(s.Continue().trim()); tags.push(...(s.currentTags || [])); } return { text: out.join('\n'), tags }; };
    set(vars);
    return {
        set,
        open: (knot) => { s.ChoosePathString(knot); return run(); },
        choices: () => s.currentChoices.map((c) => c.text),
        pick: (t) => { const i = s.currentChoices.findIndex((c) => c.text.startsWith(t)); assert.ok(i >= 0, t); s.ChooseChoiceIndex(i); return run(); },
    };
}
const LINE = { stopped: /You saw a man pack a bag\. That isn't evidence\./, let: /You could have stopped me\. You didn't\./ };
const KEY = { stopped: /seen me put everything back/, let: /less in it than there was/ };
const met = { nightshade_interviewed: true, asked_audit: true, found_badge_audit: true };

for (const how of ['stopped', 'let']) {
    test(`${how}: the first talk afterwards mentions the locker, once`, () => {
        const b = bench(met);
        assert.match(b.open('hub').text, /Back so soon/);
        b.set({ clearout_outcome: how });
        const first = b.open('hub').text;
        assert.match(first, LINE[how]);
        assert.doesNotMatch(first, /Back so soon|Still here/);
        const again = b.open('hub').text;
        assert.match(again, /Still here, as promised/);
        assert.doesNotMatch(again, LINE[how]);
    });

    test(`${how}: a first interview after the locker scene does not greet as if nothing had happened`, () => {
        const b = bench({ clearout_outcome: how, found_badge_audit: true });
        const { text } = b.open('start');
        assert.match(text, LINE[how]);
        assert.doesNotMatch(text, /There you are|Still here|Back so soon/);
        assert.ok(b.choices().length > 2);
        assert.match(b.open('start').text, /Still here, as promised/);
    });

    test(`${how}: asking for the key fits what was seen, and still gives it once`, () => {
        const b = bench({ ...met, clearout_outcome: how });
        b.open('hub');
        assert.ok(!b.choices().some((c) => /I want to see inside it/.test(c)));
        const r = b.pick('Your locker. I want the key.');
        assert.match(r.text, KEY[how]);
        assert.ok(r.tags.includes('give_item:key:nightshade_locker_key'));
        assert.ok(!b.choices().some((c) => c.startsWith('Your locker')));
        for (const g of ['found_go_bag', 'found_architect_comms_local', 'found_deep_state_manual']) {
            const o = bench({ ...met, clearout_outcome: how, [g]: true });
            o.open('hub');
            assert.ok(!o.choices().some((c) => c.startsWith('Your locker')), g);
        }
    });
}

test('before the locker scene the original question and reply stand', () => {
    const b = bench(met);
    b.open('hub');
    assert.ok(!b.choices().includes('Your locker. I want the key.'));
    const r = b.pick('Your locker in the break room.');
    assert.match(r.text, /It takes him a second longer than it should/);
    assert.ok(r.tags.includes('give_item:key:nightshade_locker_key'));
});

test('before the locker scene, the question goes once the locker has been opened', () => {
    const b = bench({ ...met, found_go_bag: true });
    b.open('hub');
    assert.ok(!b.choices().some((c) => c.startsWith('Your locker')));
});

test('one go-bag credit per outcome, and no observation the scene makes stale', () => {
    assert.match(erb, /GO-BAG: Packed nine days ago[^\n]*clearout_outcome === ''"/);
    assert.doesNotMatch(erb, /with the door open\."|One of them did this\. She keeps/);
});
