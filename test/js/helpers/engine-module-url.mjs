// Builds a data: URL for an engine module with every relative import resolved
// the same way, recursively, so a test no longer needs a hand-written chain of
// .split("'./x.js'").join(...) swaps that breaks whenever the module gains an import.
//
//   const url = engineModuleUrl('systems/player-combat.js', {
//       stubs: { 'utils/knockback.js': 'export function applyKnockback() {}' }
//   });
//   const { PlayerCombat } = await import(url);
//
// `rel` and the stub keys are paths under public/break_escape/js. A stub value is
// module source text; a module with a stub is not read from disk. Anything else
// is read from disk and processed the same way. Identical source gives an
// identical data URL, so two modules that import the same file share one instance.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, posix } from 'node:path';

const jsRoot = join(dirname(fileURLToPath(import.meta.url)), '../../../public/break_escape/js');

export const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

// static `from './x'`, bare `import './x'` and `export ... from './x'`; relative specifiers only
const SPEC = /(\bfrom\s*|\bimport\s*)(['"])(\.{1,2}\/[^'"]+)\2/g;

export function engineModuleUrl(rel, { stubs = {}, transform = null } = {}) {
    const cache = new Map();
    const stack = [];
    const build = (relPath) => {
        if (cache.has(relPath)) return cache.get(relPath);
        if (stack.includes(relPath)) throw new Error(`engineModuleUrl: import cycle ${[...stack, relPath].join(' -> ')}`);
        stack.push(relPath);
        let src;
        if (Object.prototype.hasOwnProperty.call(stubs, relPath)) {
            src = stubs[relPath];
        } else {
            const file = join(jsRoot, relPath);
            if (!existsSync(file)) throw new Error(`engineModuleUrl: no file ${relPath}`);
            src = readFileSync(file, 'utf8');
            if (transform) src = transform(relPath, src);
            src = src.replace(SPEC, (_m, kw, q, spec) =>
                `${kw}${q}${build(posix.normalize(posix.join(posix.dirname(relPath), spec)))}${q}`);
        }
        stack.pop();
        const url = dataUrl(src);
        cache.set(relPath, url);
        return url;
    };
    return build(rel);
}

export const STUB_KNOCKBACK = 'export function applyKnockback() {} export function punchKnockbackFor() { return null; }';
export const STUB_OVERHEAD = 'export const overheadLift = () => 0;';
export const STUB_NPC_SPRITES = 'export const getNPCDirection = () => "down";';
