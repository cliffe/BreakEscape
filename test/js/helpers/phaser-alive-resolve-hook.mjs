// Module resolve hook, run on Node's loader thread (registered by phaser-alive-fs.mjs).
// When a relative import of utils/phaser-alive.js cannot be resolved (the importer is a data: URL, or a copy of
// an engine module in an OS temp dir), send it to the real file under public/break_escape/js.
// Only a failed resolution is touched, so imports that already work keep their normal result.
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';

const jsRoot = join(dirname(fileURLToPath(import.meta.url)), '../../../public/break_escape/js');
// A relative specifier ending in one of these, however many ./ and ../ lead it.
const HELPERS = ['utils/phaser-alive.js', 'utils/note-read-on-open.js', 'utils/read-action.js', 'utils/parse-literal.js', 'systems/found-note-sprite.js', 'systems/talk-closed.js'];
// Sibling imports from a utils/ file ('./parse-literal.js') lose the utils/ prefix.
const UTILS_SIBLINGS = ['parse-literal.js', 'read-action.js'];
// Sibling imports from a systems/ file ('./found-note-sprite.js', from inventory.js, item-drop.js).
const SYSTEMS_SIBLINGS = ['found-note-sprite.js', 'talk-closed.js'];

export async function resolve(specifier, context, nextResolve) {
    try {
        return await nextResolve(specifier, context);
    } catch (err) {
        if (specifier.startsWith('.')) {
            const rest = specifier.replace(/^(?:\.{1,2}\/)+/, '');
            if (specifier.startsWith('./') && UTILS_SIBLINGS.includes(rest)) {
                return { url: pathToFileURL(join(jsRoot, 'utils', rest)).href, shortCircuit: true };
            }
            if (specifier.startsWith('./') && SYSTEMS_SIBLINGS.includes(rest)) {
                return { url: pathToFileURL(join(jsRoot, 'systems', rest)).href, shortCircuit: true };
            }
            if (HELPERS.includes(rest)) return { url: pathToFileURL(join(jsRoot, rest)).href, shortCircuit: true };
        }
        throw err;
    }
}
