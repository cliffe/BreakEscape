// Heard-of techniques (systems/heard-techniques.js): ids kept per game, named by GET /network?heard=.
// Run with: node test/js/heard-techniques.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../../public/break_escape/js/systems/heard-techniques.js', import.meta.url), 'utf8');
const { startHeardTechniques } = await import(`data:text/javascript,${encodeURIComponent(source)}`);

const REGISTRY = { tailgate: { name: 'Tailgating', worksOn: { class: 'talk' } } };

function page({ gameId = 1, store = new Map(), storage, fail = false } = {}) {
    const asked = [];
    const events = [];
    const w = {
        breakEscapeConfig: { gameId },
        localStorage: storage || { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
        eventDispatcher: { emit: (name) => events.push(name) },
        ApiClient: {
            get: async (url) => {
                asked.push(url);
                if (w.fail) throw new Error('offline');
                const ids = url.split('heard=')[1].split(',');
                return { heardTechniques: Object.fromEntries(ids.filter((i) => REGISTRY[i]).map((i) => [i, REGISTRY[i]])) };
            }
        },
        fail
    };
    startHeardTechniques(w);
    return { w, heard: w.heardTechniques, store, asked, events };
}
const TAILGATE = { key: 'tailgate', name: 'Tailgating', worksOn: { class: 'talk' }, heard: true };

test('a heard id is named by the server, kept over a reload, and announced', async () => {
    const a = page();
    await a.heard.add('tailgate');
    assert.deepEqual(a.heard.list(), [TAILGATE]);
    assert.deepEqual(a.events, ['techniques_heard']);
    const again = page({ store: a.store });
    assert.deepEqual(again.heard.list(), [TAILGATE]);
    await again.heard.resolve();
    assert.deepEqual(again.asked, []);
});

test('two games stay apart', async () => {
    const a = page();
    await a.heard.add('tailgate');
    assert.deepEqual(page({ gameId: 2, store: a.store }).heard.list(), []);
});

test('unknown ids are dropped and malformed ones never sent', async () => {
    const a = page();
    await a.heard.add(['nope', 'Bad-Id', '<b>', '../x', 'a&b=1', 7, null, 'tailgate']);
    assert.deepEqual(a.asked, ['/network?heard=nope,tailgate']);
    assert.deepEqual(a.heard.list(), [TAILGATE]);
    assert.deepEqual(Object.keys(JSON.parse(a.store.get('be-heard-techniques:1'))), ['tailgate']);
});

test('a held card wins', async () => {
    const a = page();
    await a.heard.add('tailgate');
    assert.deepEqual(a.heard.list(['tailgate']), []);
});

test('a failed request keeps the id for next time', async () => {
    const a = page({ fail: true });
    await a.heard.add('tailgate');
    assert.deepEqual(a.heard.list(), []);
    const again = page({ store: a.store });
    await again.heard.resolve();
    assert.deepEqual(again.heard.list(), [TAILGATE]);
});

test('blocked or broken storage does not throw', async () => {
    const blocked = () => { throw new Error('SecurityError'); };
    const a = page({ storage: { getItem: blocked, setItem: blocked } });
    await a.heard.add('tailgate');
    assert.deepEqual(a.heard.list(), [TAILGATE]);
    const broken = page({ store: new Map([['be-heard-techniques:1', '{not json']]) });
    assert.deepEqual(broken.heard.list(), []);
});

test('something opened adds its mentionsTechniques; anything else adds nothing', async () => {
    const a = page();
    a.heard.mentioned(undefined);
    a.heard.mentioned({ mentionsTechniques: 'tailgate' });
    a.heard.mentioned({ mentionsTechniques: [] });
    assert.deepEqual(a.asked, []);
    a.heard.mentioned({ mentionsTechniques: ['tailgate'] });
    await a.heard.resolve();
    assert.deepEqual(a.heard.list(), [TAILGATE]);
});

// The three readers call it where the thing is opened, and the game-start brief does not
test('the notes viewer, the file reader and a profile report what was opened', () => {
    const read = (p) => readFileSync(new URL(`../../public/break_escape/js/minigames/${p}`, import.meta.url), 'utf8');
    assert.match(read('notes/notes-minigame.js'), /missionBrief !== true\) window\.heardTechniques\?\.mentioned/);
    assert.match(read('text-file/text-file-minigame.js'), /heardTechniques\?\.mentioned\(this\.params\?\.lockable\?\.scenarioData\)/);
    // A post on show is reported; one that hideIf or showIf keeps off the page isn't
    const browser = read('osint-browser/osint-browser-minigame.js');
    assert.match(browser, /profile\.posts \|\| \[\]\) \{ heardIfShown\(post\)/);
    assert.match(browser, /heardIfShown = \(b\) => \{ if \(entryShown\(b, this\.globals\)\) heard\(b\); \}/);
});
