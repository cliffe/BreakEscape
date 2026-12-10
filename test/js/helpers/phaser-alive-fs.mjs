// Test harness shim for utils/phaser-alive.js. Many tests copy engine modules into a temp dir (or a data: URL)
// from a hand-listed slice, so a module's new `import { isGone } from '../utils/phaser-alive.js'` would not
// resolve there (ERR_MODULE_NOT_FOUND). Import this file FIRST in such a test: it makes fs.readFileSync, for a
// file under public/break_escape/js, point that one specifier at a data: URL carrying the real helper source.
// Why a shim and not a shared list: about 140 tests each carry their own hand-written copy list or loader
// (only 14 use helpers/engine-module-url.mjs, which resolves imports itself), so there is no single place to add
// utils/phaser-alive.js. This one-line import is the smallest safe route; remove it per test when that test moves
// to engineModuleUrl.
// Data URLs are absolute, so it works from any temp dir and any copy layout.
//   import './helpers/phaser-alive-fs.mjs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const require = createRequire(import.meta.url);
const fs = require('node:fs');
const jsRoot = join(dirname(fileURLToPath(import.meta.url)), '../../../public/break_escape/js');
const helperSrc = fs.readFileSync(join(jsRoot, 'utils/phaser-alive.js'), 'utf8');
export const PHASER_ALIVE_URL = 'data:text/javascript;base64,' + Buffer.from(helperSrc).toString('base64');
const SPEC = /(['"])(?:\.\.\/)+utils\/phaser-alive\.js\1/g;

/** Point the phaser-alive import in one module's source at the data: URL. */
export function withPhaserAlive(src) {
    return typeof src === 'string' && src.includes('utils/phaser-alive.js') ? src.replace(SPEC, (_m, q) => `${q}${PHASER_ALIVE_URL}${q}`) : src;
}

if (!fs.readFileSync.__phaserAlive) {
    const real = fs.readFileSync;
    const patched = function readFileSync(p, ...rest) {
        const out = real.call(this, p, ...rest);
        if (typeof out !== 'string') return out;
        let path = p;
        try { if (p instanceof URL) path = fileURLToPath(p); } catch (e) { return out; }
        return typeof path === 'string' && path.startsWith(jsRoot) ? withPhaserAlive(out) : out;
    };
    patched.__phaserAlive = true;
    fs.readFileSync = patched;
    require('node:module').syncBuiltinESMExports();
}
