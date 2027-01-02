// scenarios/test_report_repair: Dev's REAL compiled ink under inkjs, and the scenario's wiring.
// Run with: bundle exec node test/js/test-report-repair-scenario.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { consumableHealAmount } from '../../public/break_escape/js/systems/consumables.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const dir = join(root, 'scenarios/test_report_repair');
const sc = JSON.parse(readFileSync(join(dir, 'scenario.json.erb'), 'utf8'));
const dev = sc.rooms.office.npcs.find((n) => n.id === 'dev');
const coffee = sc.rooms.kitchen.objects.find((o) => o.id === 'kitchen_coffee');

const TELL = "The coffee machine's broken.";
const CHASE = 'Any luck with the coffee machine?';

function talk(globals) {
    const story = new Story(readFileSync(join(dir, 'ink/dev.json'), 'utf8'));
    story.ContinueMaximally();
    for (const [k, v] of Object.entries(globals)) story.variablesState[k] = v;
    // Choices are built when the hub is entered, so enter it after the sync.
    story.ChoosePathString('hub');
    story.ContinueMaximally();
    const texts = () => story.currentChoices.map((c) => c.text);
    const choose = (text) => {
        story.ChooseChoiceIndex(texts().indexOf(text));
        return story.ContinueMaximally();
    };
    return { story, texts, choose };
}

test('not broken: no report choice', () => {
    const { texts } = talk({ kitchen_coffee_spoiled: false, kitchen_coffee_reported: false });
    assert.ok(!texts().includes(TELL));
    assert.ok(!texts().includes(CHASE));
});

test('broken, not reported: telling Dev sets the report and gets an answer', () => {
    const { story, texts, choose } = talk({ kitchen_coffee_spoiled: true, kitchen_coffee_reported: false });
    assert.ok(texts().includes(TELL));
    assert.ok(!texts().includes(CHASE));
    assert.match(choose(TELL), /Right\. I'll go and look\./);
    assert.equal(story.variablesState.kitchen_coffee_reported, true);
    assert.ok(texts().includes(CHASE), 'the choice moves on to the chase');
    assert.ok(!texts().includes(TELL));
});

test('already reported: Dev says they are on it', () => {
    const { texts, choose } = talk({ kitchen_coffee_spoiled: true, kitchen_coffee_reported: true });
    assert.ok(!texts().includes(TELL));
    assert.match(choose(CHASE), /I'm on it\./);
});

test('globals are declared false', () => {
    assert.equal(sc.globalVariables.kitchen_coffee_spoiled, false);
    assert.equal(sc.globalVariables.kitchen_coffee_reported, false);
});

test('wiring: maintenance mends, Dev has the need, attacks are allowed', () => {
    assert.equal(coffee.affordance.breakable.mend.by, 'maintenance');
    assert.ok(dev.needs.maintenance);
    assert.notEqual(sc.disableAttacks, true);
});

test('the report bark is last, and skips a report made in talk or by Dev', () => {
    const m = dev.eventMappings.at(-1);
    assert.equal(m.eventPattern, 'object_reported:kitchen_coffee');
    const fires = (by) => new Function('data', `return (${m.condition});`)({ objectId: 'kitchen_coffee', by });
    assert.equal(fires('priya'), true);
    assert.equal(fires('script'), false);
    assert.equal(fires('dev'), false);
    assert.ok(m.bark);
});

test('the salt is not something the player can drink from the bag', () => {
    const salt = sc.rooms.office.objects.find((o) => o.id === 'salt');
    assert.equal(salt.consumable, false);
    assert.equal(consumableHealAmount(salt, { inInventory: true }), 0);
    assert.equal(coffee.affordance.breakable.spoil.needsItem, salt.id);
});

test('the cabinet has a second way in', () => {
    const cabinet = sc.rooms.office.objects.find((o) => o.id === 'dev_cabinet');
    const key = sc.rooms.kitchen.objects.find((o) => o.id === 'dev_spare_key');
    assert.equal(key.opens_lock, cabinet.requires);
    assert.deepEqual(key.keyPins, cabinet.keyPins);
});
