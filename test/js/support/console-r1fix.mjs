// Shared setup for the console-r1fix tests: the parser on a fixture view, and the real line runner (the renderer)
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadFixture } from './network-view-harness.mjs';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../../public/break_escape/js');
const tmp = mkdtempSync(join(tmpdir(), 'console-r1fix-'));
process.on('exit', () => rmSync(tmp, { recursive: true, force: true }));
writeFileSync(join(tmp, 'package.json'), '{"type":"module"}\n');
const copyFolder = (rel) => {
    for (const name of readdirSync(join(js, rel))) {
        const sub = `${rel}/${name}`;
        if (statSync(join(js, sub)).isDirectory()) copyFolder(sub);
        else if (name.endsWith('.js')) { mkdirSync(dirname(join(tmp, sub)), { recursive: true }); writeFileSync(join(tmp, sub), readFileSync(join(js, sub), 'utf8')); }
    }
};
copyFolder('minigames/network-view');
// The terminal's desktop helpers (and what they import) sit outside the folder
for (const f of ['utils/desktop-answer.js', 'utils/sync-before-fetch.js', 'utils/conditional-text.js', 'utils/parse-literal.js',
    'utils/container-read.js', 'utils/read-action.js', 'minigames/ops-cracker/ops-cracker-model.js', 'minigames/container/container-item-image.js']) {
    mkdirSync(dirname(join(tmp, f)), { recursive: true });
    writeFileSync(join(tmp, f), readFileSync(join(js, f), 'utf8'));
}
const load = (f) => import(pathToFileURL(join(tmp, 'minigames/network-view', f)).href);
export const G = await load('terminal-grammar.js');
export const C = await load('view-controls.js');
export const F = await load('terminal-format.js');
const { TerminalRenderer } = await load('network-view-terminal.js');

export const clone = (v) => JSON.parse(JSON.stringify(v));
export const viewOf = (name) => {
    const d = loadFixture(name);
    return clone({ ...d.footholds[0], techniques: d.techniques || loadFixture('techniques').techniques });
};
export const SHELL = Object.freeze({ prompt: 'shell', module: null, technique: null });
export const MSF = Object.freeze({ prompt: 'msf', module: null, technique: null });
export const parser = (view, offers = C.offers(view, {})) => (line, mode = SHELL) => G.parse(line, offers, view, mode);
/** Every sentence a result carries, whichever class it prints in. */
export const said = (r) => [...(r.notes || []), ...(r.lines || []), ...(r.after || [])].join('\n');

let n = 0;
/** A mounted Terminal: what is typed goes through the same code as the game's. */
export function setup(view) {
    document.body.innerHTML = '';
    const root = document.createElement('div');
    document.body.appendChild(root);
    window.pauseKeyboardInput = () => {};
    const t = { calls: [], view, root };
    const footholdId = `r1fix_${(n += 1)}`;
    t.log = F.logFor(footholdId, { create: true });
    t.r = new TerminalRenderer();
    t.r.mount(root, { perform: (...args) => { t.calls.push(args); }, requestClose() {}, requestSkin: () => false });
    t.offers = () => C.offers(t.view, {}).map(o => ({ ...o, command: G.commandFor(o, t.view) }));
    t.draw = () => t.r.render(t.view, t.offers(), { footholdId });
    t.draw();
    const input = root.querySelector('input');
    t.enter = (text) => {
        input.value = text;
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
        input.form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    };
    t.lines = () => t.log.lines.map(l => l.map(s => s.text).join('').trimEnd());
    t.chips = () => [...root.querySelectorAll('button.network-term-chip')].map(b => b.textContent);
    return t;
}
