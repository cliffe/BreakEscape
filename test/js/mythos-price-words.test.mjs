// The price question's words: each step's price comes from the prices a run charges by, a step already
// paid for is left out, and a balance too small for the looking and a first attack is never asked at all.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { priceQuestion, assistantSettings, largestCost, TOKEN_COSTS } from '../../public/break_escape/js/minigames/network-view/mythos.js';
import { runPrice, askPrice } from '../../public/break_escape/js/minigames/network-view/hail-runner.js';

const base = { name: 'Mythos', machine: 'Raffle printer', most: 6000, left: 6000 };

test('each step has its price, and a changed price changes the words', () => {
    assert.equal(priceQuestion({ ...base, looking: true }).text,
        'Use Mythos on Raffle printer? 400 tokens to look it over, 800 for the first attack, then 200 for each one after. It stops as soon as one works. You have 6,000.');
    for (const unseen of [false, true]) {
        const { text } = priceQuestion({ ...base, looking: true, unseen, costs: { look: 1410, firstAttack: 1820, furtherAttack: 230 } });
        assert.match(text, /1,410 tokens to look it over, 1,820 for the first attack, then 230 for each one after\./);
        assert.doesNotMatch(text, /\b(400|800|200)\b/);
        assert.doesNotMatch(text, /[{}]/);
    }
});

test('looking already paid for: its price is left out', () => {
    const { text } = priceQuestion(base);
    assert.equal(text, 'Use Mythos on Raffle printer? 800 tokens for the first attack, then 200 for each one after. It stops as soon as one works. You have 6,000.');
});

test('a total known and below the balance is still one figure', () => {
    assert.equal(priceQuestion({ ...base, most: 1800, left: 4800 }).text, 'Use Mythos on Raffle printer? Up to 1,800 tokens. You have 4,800.');
});

test('runPrice says when the looking is owed, and askPrice passes it on', async () => {
    const s = assistantSettings({ tokens: 6000 });
    const price = runPrice(s, null, null, 'words_a');
    assert.deepEqual(price, { most: 6000, left: 6000, looking: true });
    let text = '';
    await askPrice(s, { machine: 'Raffle printer', price, w: { gameConfirm: async (t) => { text = t; return false; } } });
    assert.match(text, new RegExp(`\\? ${TOKEN_COSTS.look} tokens to look it over`));
});

test('too few tokens for the looking and a first attack: no price, so no question', () => {
    const need = largestCost(1);
    assert.equal(runPrice(assistantSettings({ tokens: need - 1 }), null, null, 'words_b'), null);
    assert.equal(runPrice(assistantSettings({ tokens: need }), null, null, 'words_b').most, need);
});
