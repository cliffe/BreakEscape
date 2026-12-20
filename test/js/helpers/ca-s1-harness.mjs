// Shared set-up for the CA S1 tests (ca-end-single-route, objectives-pill-ca): copies engine modules to a
// temp dir (so a static import resolves there) and loads them. BE_JS_ROOT points the copy at another
// checkout's public/break_escape/js, which is how these tests are run against main to see them fail.
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
export const repoRoot = join(here, '../../..');
export const jsRoot = process.env.BE_JS_ROOT || join(repoRoot, 'public/break_escape/js');

export const EPISODE_STARTER_DEPS = [
    'systems/episode-starter.js', 'minigames/episode-runner/episode-model.js', 'minigames/episode-runner/desk-mode.js', 'systems/global-writer.js',
    'minigames/landing-page-builder/landing-page-model.js', 'minigames/landing-page-builder/landing-page-render.js',
    'minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-scoring.js', 'minigames/inbox-triage/triage-result.js',
    'minigames/inbox-triage/triage-callback.js', 'minigames/inbox-triage/triage-flags.js', 'systems/phish-rules.js', 'utils/global-condition.js', 'utils/parse-literal.js',
    'minigames/episode-runner/role-swap.js', 'systems/awareness-measure.js', 'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'utils/escape-html.js', 'utils/author-html.js'];

/** Copy `rels` (paths under public/break_escape/js) to a fresh temp dir; returns an importer for them. */
export function copyJs(rels, label = 'ca-s1') {
    const dir = mkdtempSync(join(tmpdir(), `${label}-`));
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
    for (const rel of rels) {
        mkdirSync(dirname(join(dir, rel)), { recursive: true });
        writeFileSync(join(dir, rel), readFileSync(join(jsRoot, rel), 'utf8'));
    }
    return (rel) => import(pathToFileURL(join(dir, rel)));
}

/** A manual clock for deps.schedule / deps.clear: advance(ms) runs due callbacks in order. */
export function fakeClock() {
    let now = 0; let seq = 0; const q = new Map();
    const clock = {
        now: () => now,
        schedule(fn, ms = 0) { const id = ++seq; q.set(id, { at: now + ms, fn, id }); return id; },
        clear(id) { q.delete(id); },
        pending: () => q.size,
        async advance(ms, step = 50) {
            const end = now + ms;
            while (now < end) {
                now = Math.min(end, now + step);
                for (const e of [...q.values()].filter((x) => x.at <= now).sort((a, b) => a.at - b.at || a.id - b.id)) {
                    if (q.delete(e.id)) e.fn();
                }
                for (let i = 0; i < 5; i++) await Promise.resolve();
            }
        }
    };
    return clock;
}
