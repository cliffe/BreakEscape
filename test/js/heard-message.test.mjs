// "Heard of: <name>": once, when a technique is first named; the bag's message slot says it.
// Run with: node test/js/heard-message.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../../public/break_escape/js/${p}`, import.meta.url), 'utf8');
const { startHeardTechniques } = await import(`data:text/javascript,${encodeURIComponent(read('systems/heard-techniques.js'))}`);

function page(store) {
    const said = [];
    const w = {
        breakEscapeConfig: { gameId: 1 },
        localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
        ApiClient: { get: async () => ({ heardTechniques: { tailgate: { name: 'Tailgating', worksOn: { class: 'talk' } } } }) },
        inventoryBag: { heard: (list) => said.push(...list) },
    };
    return { heard: startHeardTechniques(w), said };
}

test('said on the first hearing only, and not again after a reload', async () => {
    const store = new Map();
    const a = page(store);
    await a.heard.add('tailgate');
    await a.heard.add('tailgate');
    assert.deepEqual(a.said, [{ key: 'tailgate', name: 'Tailgating' }]);
    const again = page(store);
    await again.heard.add('tailgate');
    assert.deepEqual(again.said, []);
});

test('the bag waits for chats and notes, skips a held card, and a tap opens the page', () => {
    const bag = read('ui/inventory-bag.js');
    assert.match(bag, /if \(chatOpen\(\) \|\| bagBusy\(win\) \|\| pending\.length/);
    assert.match(bag, /heardPending\.filter\(t => !held\.has\(t\.key\)\)/);
    assert.match(bag, /heardUp\.length\) \{ hideToast\(\); win\.techniquesButton\?\.open\(\)/);
});
