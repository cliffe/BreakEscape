// A minigame's own Phaser game takes its page listeners with it when it is destroyed.
// Run with: node test/js/phaser-page-listeners.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EventEmitter } from 'node:events';
import { releasePageListenersOnDestroy } from '../../public/break_escape/js/utils/phaser-page-listeners.js';

const js = (rel) => readFileSync(new URL(`../../public/break_escape/js/${rel}`, import.meta.url), 'utf8');

function page() {
    const listeners = [];
    const proto = {
        addEventListener(type, fn) { listeners.push({ type, fn }); },
        removeEventListener(type, fn) {
            const i = listeners.findIndex(l => l.type === type && l.fn === fn);
            if (i >= 0) listeners.splice(i, 1);
        }
    };
    globalThis.document = Object.create(proto);
    globalThis.window = { onblur: () => 'main blur', onfocus: () => 'main focus' };
    return listeners;
}

// Phaser 3.60's order: postBoot, the loop, VisibilityHandler (core/Game.js start)
function boot(config) {
    const game = { events: new EventEmitter() };
    config.callbacks.postBoot(game);
    document.addEventListener('visibilitychange', () => game, false);
    window.onblur = () => game;
    window.onfocus = () => game;
    game.destroy = () => { game.events.emit('destroy'); game.events.removeAllListeners(); };
    return game;
}
const turn = () => new Promise(r => setTimeout(r));

test('destroy takes the listener off and gives the main game its handlers back', async () => {
    const listeners = page();
    const { onblur, onfocus } = window;
    for (let i = 0; i < 3; i += 1) {
        const game = boot(releasePageListenersOnDestroy({}));
        await turn();
        assert.equal(listeners.length, 1);
        assert.notEqual(window.onblur, onblur);
        game.destroy();
        assert.equal(listeners.length, 0);
        assert.equal(window.onblur, onblur);
        assert.equal(window.onfocus, onfocus);
    }
    assert.ok(!Object.hasOwn(document, 'addEventListener'), 'the document is left as it was');
});

test('a second game up before the first goes (pick to key): the main handlers still come back', async () => {
    const listeners = page();
    const { onblur } = window;
    const first = boot(releasePageListenersOnDestroy({}));
    await turn();
    const second = boot(releasePageListenersOnDestroy({}));
    const taken = window.onblur;
    first.destroy();
    assert.equal(window.onblur, taken, 'the newer game keeps them');
    second.destroy();
    assert.equal(window.onblur, onblur);
    assert.equal(listeners.length, 0);
});

test('other listeners pass through, other page handlers set later stay, and a config keeps its own postBoot', async () => {
    const listeners = page();
    let ran = null;
    const config = releasePageListenersOnDestroy({ width: 5, callbacks: { postBoot: (g) => { ran = g; document.addEventListener('keydown', ran); } } });
    const game = boot(config);
    await turn();
    assert.equal(ran, game);
    assert.equal(config.width, 5);
    const later = () => 'later';
    window.onblur = later;
    game.destroy();
    assert.equal(window.onblur, later);
    assert.deepEqual(listeners.map(l => l.type), ['keydown']);
});

test('a browser with no visibility event: the document is put back at the end of the turn', async () => {
    page();
    releasePageListenersOnDestroy({}).callbacks.postBoot({ events: new EventEmitter() });
    await turn();
    assert.ok(!Object.hasOwn(document, 'addEventListener'));
});

test('every minigame that makes a Phaser game uses it', () => {
    for (const f of ['minigames/lockpicking/lockpicking-game-phaser.js', 'minigames/infusion-pump/infusion-pump-minigame.js']) {
        const src = js(f);
        assert.equal(src.match(/new Phaser\.Game\(/g).length, src.match(/new Phaser\.Game\(releasePageListenersOnDestroy\(/g)?.length, f);
    }
});
