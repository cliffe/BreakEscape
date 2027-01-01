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
    put('utils/pixel-text.js', 'export function pixelText() { return {}; }\nexport function pixelTextBox() { return { width: 40, height: 10 }; }\n');
    put('ui/info-label.js', 'export function setHudLabel(text, opts) { (globalThis.__hudLabels ||= []).push({ text, opts }); }\nexport function clearHudLabel() {}\n');
    for (const rel of ['ui/mythos-button.js', 'systems/mythos-cast.js', 'systems/mythos-cast-fx.js']) {
        if (existsSync(join(root, rel))) put(rel, readFileSync(join(root, rel), 'utf8'));
    }
    return { root, dir, imp: (rel) => import(pathToFileURL(join(dir, rel))) };
}

// A clickable thing in the room, as the game's sprites look to mythos-cast.js
export function thing(id, data = {}, extra = {}) {
    const added = [];
    return {
        x: 100, y: 100, active: true, visible: true, alpha: 1, interactable: true,
        scenarioData: { id, ...data },
        postFX: { addGlow: () => { const g = { id }; added.push(g); return g; }, remove: (g) => added.splice(added.indexOf(g), 1) },
        glows: added,
        getBounds: () => ({ left: 84, right: 116, top: 84, bottom: 116 }),
        ...extra
    };
}
