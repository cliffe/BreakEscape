#!/usr/bin/env node
// CA text budgets (slice B1): how many words a learner reads for each item, rendered.
//
// The validator (scripts/validate_social/awareness.rb, text_budget_checks) counts each authored
// feedback string against its own budget. This tool counts what the engine actually puts on screen:
// the feedback panel after each verdict on each item, and the debrief, using the real
// InboxTriageMinigame and renderDebrief in jsdom. It prints a ranked list per shell. WARN only:
// it always exits 0 (unless it cannot run at all).
//
// Usage:
//   node tools/ca_text_budget.mjs [scenario_dir_or_name ...] [--twins] [--json] [--top N]
//   With no scenario: every combined ca??_* shell. --twins adds the *_defend twins.
//   Needs ruby (to render the erb, as the validator does) and jsdom.
//
// What is rendered
//   Item panel: one fresh round per (item, verdict). The item is picked, the verdict pressed, the
//   item's authored tells ticked (the right ticks, so no "nothing ticked" nudge), Confirm pressed.
//   The words are the text of the review card. A panel is counted for every verdict the set offers
//   (trust, report, delete, plus verify when the set allows it). The "worst" figure per item is the
//   longest of those; the budget applies to that.
//   Debrief: the debrief view with the shell's `strings`, for two played rounds (every item read the
//   right way, and every item trusted). The words are the debrief's text minus the per-item cards
//   (the item list), so it counts the shell's own lines: heading, concept panels, Monday card,
//   no-blame line, team line, habit line. The figure is the longer of the two rounds.
//
// Rendered budgets (words), set from the first full run over the 19 combined shells with a defend
// set (every ca??_* shell but ca00, no twins) on 13 Dec 2026, p90 rounded up to 10:
//   ITEM_PANEL_BUDGET = 180  one panel; first run n 404 (item x verdict), median 111, p90 175, max 260
//   DEBRIEF_BUDGET    = 480  first run n 19, median 344, p90 471, max 701
// Both are WARN thresholds only. The item panel includes every tick's tell line, so a careful
// player's panel is the long case; it is not a measure of the shortest route through an item.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve, basename } from 'node:path';

export const ITEM_PANEL_BUDGET = 180;
export const DEBRIEF_BUDGET = 480;

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const js = join(root, 'public/break_escape/js');

export const wordCount = (text) => String(text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean).length;

// ---- render the erb the way the validator does --------------------------------------------------
export function renderShell(dirOrName) {
    const dir = existsSync(dirOrName) ? resolve(dirOrName) : join(root, 'scenarios', dirOrName);
    const erb = join(dir, 'scenario.json.erb');
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(render_erb_to_json(${JSON.stringify(erb)}))`;
    const r = spawnSync('ruby', ['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 256 << 20, cwd: root });
    if (r.status !== 0) throw new Error(`could not render ${erb}: ${(r.stderr || '').split('\n').slice(0, 3).join(' ')}`);
    return { name: basename(dir), json: JSON.parse(r.stdout.trim().split('\n').pop()) };
}

// ---- the engine in jsdom ------------------------------------------------------------------------
// Copy the engine modules the entry points import, found by following their relative imports, into
// a scratch folder with a module package.json (the public folder has none).
function copyClosure(entries, dest) {
    const seen = new Set();
    const visit = (rel) => {
        if (seen.has(rel)) return;
        seen.add(rel);
        const src = readFileSync(join(js, rel), 'utf8');
        mkdirSync(dirname(join(dest, rel)), { recursive: true });
        writeFileSync(join(dest, rel), src);
        const re = /(?:from\s+|import\s*\(\s*|import\s+)['"](\.{1,2}\/[^'"]+)['"]/g;
        for (const m of src.matchAll(re)) visit(join(dirname(rel), m[1]).replace(/\\/g, '/'));
    };
    entries.forEach(visit);
}

export async function loadEngine() {
    const { JSDOM } = await import('jsdom');
    const dir = mkdtempSync(join(tmpdir(), 'ca-text-budget-'));
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
    copyClosure(['minigames/inbox-triage/inbox-triage-minigame.js', 'minigames/episode-runner/debrief-view.js'], dir);
    const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
    globalThis.window = dom.window;
    globalThis.document = dom.window.document;
    globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
    const quiet = { log: console.log, warn: console.warn, error: console.error };
    console.log = () => {}; console.warn = () => {}; console.error = () => {};
    window.MinigameFramework = { currentMinigame: null, endMinigame() {} };
    window.gameState = { globalVariables: {} };
    const { InboxTriageMinigame } = await import(pathToFileURL(join(dir, 'minigames/inbox-triage/inbox-triage-minigame.js')));
    const { renderDebrief } = await import(pathToFileURL(join(dir, 'minigames/episode-runner/debrief-view.js')));
    return { InboxTriageMinigame, renderDebrief, quiet };
}

const click = (node) => node.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));

function openRound(engine, set, social, extra = {}) {
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const s = { ...set, confirmPrompt: false };
    const scene = new engine.InboxTriageMinigame(container, {
        set: s, social: { ...social, triageSets: [s] }, skin: 'awareness', episodeTrims: true, debriefFollows: true, globals: {}, ...extra
    });
    scene._sceneType = 'inbox-triage';
    window.MinigameFramework.currentMinigame = scene;
    scene.init();
    scene.start();
    const start = container.querySelector('.tri-start');
    if (start) click(start);
    return { scene, container };
}

function tick(container, flags) {
    for (const f of flags) {
        const input = container.querySelector(`input[data-chip="${f}"]`);
        if (!input) continue;
        input.checked = true;
        input.dispatchEvent(new window.Event('change', { bubbles: true }));
    }
}

// One panel: a fresh round, one item, one verdict. Returns the review card's text, or null if the
// verdict is not offered for the item (a kind with other actions).
function panelText(engine, set, social, msg, verdict) {
    const { scene, container } = openRound(engine, set, social);
    try {
        const row = container.querySelector(`.mail-row[data-id="${msg.id}"]`);
        if (!row) return null;
        click(row);
        const button = container.querySelector(`.tri-verdict[data-verdict="${verdict}"], [data-verdict="${verdict}"]`);
        if (!button) return null;
        click(button);
        tick(container, msg.truth?.isPhish ? (msg.truth.flags || []) : []);
        const confirm = container.querySelector('.tri-confirm');
        if (confirm) click(confirm);
        const card = container.querySelector('.tri-review-card');
        return card ? card.textContent : null;
    } finally {
        scene.cleanup?.();
    }
}

// A played round with a fixed policy; returns the engine's result object.
function playRound(engine, set, social, policy) {
    const { scene, container } = openRound(engine, set, social);
    try {
        for (const msg of set.messages || []) {
            const verdict = policy(msg);
            const row = container.querySelector(`.mail-row[data-id="${msg.id}"]`);
            if (!row) continue;
            click(row);
            const button = container.querySelector(`.tri-verdict[data-verdict="${verdict}"]`);
            if (!button) continue;
            click(button);
            tick(container, verdict === 'report' && msg.truth?.isPhish ? (msg.truth.flags || []) : []);
            const confirm = container.querySelector('.tri-confirm');
            if (confirm) click(confirm);
        }
        return scene._buildResult();
    } finally {
        scene.cleanup?.();
    }
}

function debriefWords(engine, set, social, ep, result) {
    document.body.innerHTML = '';
    const host = document.createElement('div');
    document.body.appendChild(host);
    engine.renderDebrief(host, {
        result, set, strings: ep.strings || {}, variant: ep.variant === 'defendOnly' ? 'defendOnly' : 'full',
        globals: {}, showScore: true, onFinish() {}
    });
    // Everything but the item list: the per-item cards sit in the cards container.
    const clone = host.cloneNode(true);
    clone.querySelectorAll('.aw-cards, .aw-card, .aw-items, .aw-item').forEach((n) => n.remove());
    return { total: wordCount(host.textContent), withoutItems: wordCount(clone.textContent) };
}

// ---- measure one shell ---------------------------------------------------------------------------
export function measureShell(engine, shell) {
    const social = shell.json.social || {};
    const ep = social.awarenessEpisode || {};
    const setId = ep.defend?.setId;
    const set = (social.triageSets || []).find((s) => s.id === setId);
    const out = { shell: shell.name, items: [], debrief: null, notes: [] };
    if (!set) { out.notes.push('no defend set'); return out; }
    const verdicts = ['trust', 'report', 'delete', ...(set.verifyVerdict ? ['verify'] : [])];
    for (const msg of set.messages || []) {
        const panels = {};
        for (const v of verdicts) {
            const text = panelText(engine, set, social, msg, v);
            if (text != null) panels[v] = wordCount(text);
        }
        const worst = Math.max(0, ...Object.values(panels));
        out.items.push({ id: msg.id, panels, worst });
    }
    const right = playRound(engine, set, social, (m) => (m.truth?.isPhish ? 'report' : 'trust'));
    const wrong = playRound(engine, set, social, () => 'trust');
    const rounds = [right, wrong].filter(Boolean).map((r) => debriefWords(engine, set, social, ep, r));
    if (rounds.length) out.debrief = { words: Math.max(...rounds.map((r) => r.withoutItems)), total: Math.max(...rounds.map((r) => r.total)) };
    else out.notes.push('no result captured for the debrief');
    return out;
}

// ---- report --------------------------------------------------------------------------------------
export function renderReport(results, { top = 5 } = {}) {
    const lines = [];
    let warns = 0;
    for (const r of results) {
        lines.push(`== ${r.shell}${r.notes.length ? ` (${r.notes.join('; ')})` : ''}`);
        const ranked = [...r.items].sort((a, b) => b.worst - a.worst);
        for (const it of ranked.slice(0, top)) {
            const flag = it.worst > ITEM_PANEL_BUDGET ? 'WARN' : '    ';
            if (it.worst > ITEM_PANEL_BUDGET) warns += 1;
            const per = Object.entries(it.panels).map(([v, n]) => `${v}:${n}`).join(' ');
            lines.push(`  ${flag} panel ${String(it.worst).padStart(3)} words  ${it.id}  (${per})`);
        }
        for (const it of ranked.slice(top)) if (it.worst > ITEM_PANEL_BUDGET) { warns += 1; lines.push(`  WARN panel ${String(it.worst).padStart(3)} words  ${it.id}`); }
        if (r.debrief) {
            const flag = r.debrief.words > DEBRIEF_BUDGET ? 'WARN' : '    ';
            if (r.debrief.words > DEBRIEF_BUDGET) warns += 1;
            lines.push(`  ${flag} debrief ${String(r.debrief.words).padStart(3)} words (without the item list; ${r.debrief.total} with it)`);
        }
    }
    lines.push('');
    lines.push(`${warns} WARN (item panel budget ${ITEM_PANEL_BUDGET}, debrief budget ${DEBRIEF_BUDGET}); exit 0 either way`);
    return lines.join('\n');
}

export function listShells({ twins = false } = {}) {
    return readdirSync(join(root, 'scenarios'))
        .filter((n) => /^ca\d\d_/.test(n) && (twins || !n.endsWith('_defend')) && existsSync(join(root, 'scenarios', n, 'scenario.json.erb')))
        .sort();
}

async function main() {
    const args = process.argv.slice(2);
    const flags = new Set(args.filter((a) => a.startsWith('--')));
    const topIdx = args.indexOf('--top');
    const top = topIdx >= 0 ? Number(args[topIdx + 1]) || 5 : 5;
    const names = args.filter((a, i) => !a.startsWith('--') && !(topIdx >= 0 && i === topIdx + 1));
    const shells = names.length ? names : listShells({ twins: flags.has('--twins') });
    const engine = await loadEngine();
    const results = [];
    for (const n of shells) {
        try {
            results.push(measureShell(engine, renderShell(n)));
        } catch (e) {
            results.push({ shell: basename(n), items: [], debrief: null, notes: [`error: ${e.message.split('\n')[0]}`] });
        }
    }
    const text = flags.has('--json') ? JSON.stringify(results, null, 1) : renderReport(results, { top });
    engine.quiet.log(text);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    main().then(() => process.exit(0), (e) => { process.stderr.write(`${e.stack || e}\n`); process.exit(1); });
}
