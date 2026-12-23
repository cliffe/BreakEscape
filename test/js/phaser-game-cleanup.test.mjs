// A second Phaser game (lock, infusion pump) gives back what Phaser 3.60's VisibilityHandler took.
// The fake Game follows phaser.js 3.60: start() runs the handler, runDestroy() emits 'destroy'.
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const src = readFileSync(join(root, 'utils/phaser-game-cleanup.js'), 'utf8');
const { installPhaserGameCleanup } = await import('data:text/javascript,' + encodeURIComponent(src));

let n = 0, failed = 0;
const test = (name, fn) => {
    n++;
    try { fn(); console.log(`ok ${n} - ${name}`); } catch (e) { failed++; console.log(`not ok ${n} - ${name}\n  ${e.stack}`); }
};

function page() {
    class FakeDocument extends EventTarget {}
    const doc = new FakeDocument();
    const live = new Set();
    const add = EventTarget.prototype.addEventListener, remove = EventTarget.prototype.removeEventListener;
    FakeDocument.prototype.addEventListener = function (t, f, o) { live.add(f); return add.call(this, t, f, o); };
    FakeDocument.prototype.removeEventListener = function (t, f, o) { live.delete(f); return remove.call(this, t, f, o); };
    const win = { onblur: null, onfocus: null };
    class Game {
        constructor(name) { this.name = name; this.events = new EventEmitter(); this.heard = []; ['blur', 'focus', 'hidden'].forEach(e => this.events.on(e, () => this.heard.push(e))); }
        start() {
            doc.addEventListener('visibilitychange', () => this.events.emit('hidden'), false);
            win.onblur = () => this.events.emit('blur');
            win.onfocus = () => this.events.emit('focus');
        }
        destroy() { this.events.emit('destroy'); this.events.removeAllListeners(); }
    }
    const Phaser = { Game };
    const open = name => { const g = new Game(name); g.start(); return g; };
    return { win, doc, live, Phaser, open };
}

test('without the cleanup a closed lock keeps the window from the main game', () => {
    const p = page();
    const main = p.open('main'), lock = p.open('lock');
    lock.destroy();
    p.win.onblur();
    assert.deepEqual(main.heard, []);
    assert.equal(p.live.size, 2);
});

test('after a lock closes the main game hears blur and focus, and the lock leaves no listener', () => {
    const p = page();
    assert.equal(installPhaserGameCleanup(p.Phaser, p.win, p.doc), true);
    const main = p.open('main');
    for (let i = 0; i < 3; i++) p.open('lock').destroy();
    p.win.onblur(); p.win.onfocus();
    p.doc.dispatchEvent(new Event('visibilitychange'));
    assert.deepEqual(main.heard, ['blur', 'focus', 'hidden']);
    assert.equal(p.live.size, 1);
});

test('while a lock is open both games hear the window, once each', () => {
    const p = page();
    installPhaserGameCleanup(p.Phaser, p.win, p.doc);
    const main = p.open('main'), lock = p.open('lock');
    p.win.onblur();
    assert.deepEqual([main.heard, lock.heard], [['blur'], ['blur']]);
});

test('closing out of order (a lock replaced by another) keeps the open ones', () => {
    const p = page();
    installPhaserGameCleanup(p.Phaser, p.win, p.doc);
    const main = p.open('main'), a = p.open('a'), b = p.open('b');
    a.destroy();
    p.win.onblur();
    assert.deepEqual([main.heard, a.heard, b.heard], [['blur'], [], ['blur']]);
    b.destroy();
    p.win.onfocus();
    assert.deepEqual([main.heard, b.heard], [['blur', 'focus'], ['blur']]);
    assert.equal(p.live.size, 1);
});

test('installed once; document.addEventListener is the page\'s own again after a start, even one that throws', () => {
    const p = page();
    installPhaserGameCleanup(p.Phaser, p.win, p.doc);
    assert.equal(installPhaserGameCleanup(p.Phaser, p.win, p.doc), false);
    p.open('main');
    assert.equal(Object.hasOwn(p.doc, 'addEventListener'), false);
    const q = page();
    q.Phaser.Game.prototype.start = () => { throw new Error('no renderer'); };
    installPhaserGameCleanup(q.Phaser, q.win, q.doc);
    assert.throws(() => q.open('x'), /no renderer/);
    assert.equal(Object.hasOwn(q.doc, 'addEventListener'), false);
});

test('main.js installs it before it makes the main game', () => {
    const main = readFileSync(join(root, 'main.js'), 'utf8');
    const at = main.indexOf('installPhaserGameCleanup(Phaser)');
    assert.ok(at > 0 && at < main.indexOf('window.game = new Phaser.Game('));
});

console.log(`# tests ${n}\n# fail ${failed}`);
process.exit(failed ? 1 : 0);
