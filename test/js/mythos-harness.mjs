// The Mythos room modules copied to a temp tree with stubs for what they import.
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

export async function mythosTmp() {
    const root = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
    const dir = mkdtempSync(join(tmpdir(), 'mythos-'));
    process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
    const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
    put('package.json', '{"type":"module"}\n');
    put('ui/info-label.js', 'export function setHudLabel() {}\nexport function clearHudLabel() {}\n');
    for (const rel of ['ui/mythos-button.js', 'systems/mythos-cast.js', 'systems/mythos-cast-fx.js']) {
        if (existsSync(join(root, rel))) put(rel, readFileSync(join(root, rel), 'utf8'));
    }
    return { root, dir, imp: (rel) => import(pathToFileURL(join(dir, rel))) };
}
