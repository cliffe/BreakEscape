// Live proof of eh-avatars, O2: "TypeError: reading 'json'" at some avatar changes. The avatar menu
// rebuilds its preview game on every open while its radios stay, and the earlier opens' listeners
// loaded atlases into destroyed games. One change must reach the current preview only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');

const radio = new EventTarget();
radio.value = 'vivian_ashby';
globalThis.document = {
    getElementById: (id) => id === 'preference-form' ? { querySelectorAll: () => [radio] } : null
};

const loads = [];
let games = 0;
globalThis.Phaser = {
    AUTO: 0, Scale: { NONE: 0 },
    Scene: class {},
    Game: class {
        constructor(config) {
            const n = ++games;
            this.destroyed = false;
            this.scene = new config.scene[0]();
            this.scene.textures = { exists: () => false };
            this.scene.load = {
                atlas: (key) => {
                    if (this.destroyed) throw new TypeError("Cannot read properties of null (reading 'json')");
                    loads.push([n, key]);
                },
                once() {}, start() {}
            };
            this.scene.create();
        }
        destroy() { this.destroyed = true; }
    }
};
console.log = () => {};

const { initializeSpritePreview } = await import(pathToFileURL(join(js, 'ui/sprite-grid.js')).href);

test('after re-opening the menu, a radio change loads into the current preview only', () => {
    for (let i = 0; i < 3; i++) initializeSpritePreview(['vivian_ashby'], null);
    const errors = [];
    process.on('uncaughtException', (e) => errors.push(e));
    radio.dispatchEvent(new Event('change'));
    assert.deepEqual(loads, [[3, 'vivian_ashby']]);
    return new Promise((done) => setImmediate(() => { assert.deepEqual(errors, []); done(); }));
});
