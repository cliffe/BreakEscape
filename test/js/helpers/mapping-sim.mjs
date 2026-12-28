// Drives a scenario's rendered eventMappings against the real ObjectivesManager, so a test can
// replay the globals and events a kiosk run writes and read back task states. It covers the
// mapping features the Look-up routes use: pattern match, onceOnly, conditions made of
// value / data.* / globalVars.* terms joined by &&, setGlobal (which re-fires
// global_variable_changed), completeTask, skipTask, unlockAim and unlockTask. Anything else in a condition throws.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

export const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const js = join(root, 'public/break_escape/js');

export function renderScenario(dir) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      d, _ = render_erb_to_json(${JSON.stringify(join(root, 'scenarios', dir, 'scenario.json.erb'))}, {}, include_rendered: true)
      puts JSON.generate(d)`;
    const r = spawnSync('ruby', ['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 1 << 28 });
    if (r.status !== 0) return { error: r.stderr };
    return { scenario: JSON.parse(r.stdout.trim().split('\n').pop()) };
}

/**
 * A topicClues scenario rendered and dealt as the server deals it at game creation (lib/break_escape/topic_clues.rb with
 * the seed): each dealt cell's intel fact gets its clue, text and label, as DeductionDeal#rewrite_dealt_cells! writes them.
 * Returns { scenario, deal } or { error }. No database: the dealer is plain Ruby.
 */
export function dealtTopicScenario(dir, seed = 7) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      require ${JSON.stringify(join(root, 'lib/break_escape/topic_clues.rb'))}
      d, _ = render_erb_to_json(${JSON.stringify(join(root, 'scenarios', dir, 'scenario.json.erb'))}, {}, include_rendered: true)
      deal = BreakEscape::TopicClues.deal(d, seed: ${Number(seed)})
      texts = d.dig('social', 'deduction', 'topicClues', 'clues') || {}
      clues = d.dig('social', 'deduction', 'clues') || {}
      deal['tiles'].each do |s, by_topic|
        by_topic.each do |t, list|
          list.each_with_index do |c, i|
            e = d.dig('social', 'intelFacts', BreakEscape::TopicClues.cell_id(s, t, i))
            next unless e.is_a?(Hash) && e['deduction'].is_a?(Hash)
            e['deduction']['clue'] = c
            e['text'] = texts.dig(c, 'text')
            e['label'] = clues.dig(c, 'label')
          end
        end
      end
      puts JSON.generate({ 'scenario' => d, 'deal' => deal })`;
    const r = spawnSync('ruby', ['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 1 << 28 });
    if (r.status !== 0) return { error: r.stderr };
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

export function npcsOf(scenario) {
    return Object.values(scenario.rooms || {}).flatMap((r) => r.npcs || []);
}

function lit(s) {
    s = s.trim();
    if (s === 'true') return true;
    if (s === 'false') return false;
    if (s === 'null') return null;
    if (/^'.*'$/.test(s) || /^".*"$/.test(s)) return s.slice(1, -1);
    if (!Number.isNaN(Number(s))) return Number(s);
    throw new Error(`unsupported literal ${s}`);
}

function term(t, ctx) {
    t = t.trim();
    if (t === 'true' || t === 'false') return t === 'true';   // a row retired in place has the condition "false"
    const read = (path) => {
        const parts = path.split('.');
        let v = parts[0] === 'value' ? ctx.data.value : parts[0] === 'globalVars' ? ctx.globals : ctx[parts[0]];
        for (const p of parts.slice(1)) v = v == null ? undefined : v[p];
        return v;
    };
    let m = t.match(/^((?:value|data|globalVars)(?:\.\w+)*)\.includes\('([^']*)'\)$/);
    if (m) { const v = read(m[1]); return Array.isArray(v) || typeof v === 'string' ? v.includes(m[2]) : false; }
    m = t.match(/^!\s*((?:value|data|globalVars)(?:\.\w+)*)$/);
    if (m) return !read(m[1]);
    m = t.match(/^((?:value|data|globalVars)(?:\.\w+)*)$/);
    if (m) return !!read(m[1]);
    m = t.match(/^((?:value|data|globalVars)(?:\.\w+)*)\s*(===|!==)\s*(.+)$/);
    if (m) {
        const rhs = /^(?:data|globalVars)\./.test(m[3].trim()) ? read(m[3].trim()) : lit(m[3]);
        return m[2] === '===' ? read(m[1]) === rhs : read(m[1]) !== rhs;
    }
    m = t.match(/^((?:value|data|globalVars)(?:\.\w+)*)\s*(>=|<=|>|<)\s*(-?\d+(?:\.\d+)?)$/);
    if (m) {
        const l = Number(read(m[1])), r = Number(m[3]);
        return m[2] === '>=' ? l >= r : m[2] === '<=' ? l <= r : m[2] === '>' ? l > r : l < r;
    }
    throw new Error(`mapping-sim: unsupported condition term "${t}"`);
}

export function holds(cond, ctx) {
    if (!cond) return true;
    if (cond.includes('||')) throw new Error('mapping-sim: || not supported');
    return cond.split('&&').every((t) => term(t, ctx));
}

// opts.unloaded: NPC ids whose mappings are not listening (their room has not loaded since a reload).
// opts.delays: a mapping with delayMs waits in sim.pending until sim.tick(), which re-checks its condition (as the engine does).
export async function makeSim(scenario, opts = {}) {
    const dir = mkdtempSync(join(tmpdir(), 'mapsim-'));
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
    for (const rel of ['systems/ending-check.js', 'utils/display-dashes.js', 'utils/aim-closed-by-skip.js', 'utils/desktop-app.js', 'systems/objectives-manager.js',
        'ui/objectives-panel.js', 'ui/hud-lanes.js', 'ui/modal-stack.js', 'utils/room-display-name.js', 'utils/global-condition.js', 'utils/portrait-variants.js',
        'systems/combat-input.js', 'minigames/helpers/chat-helpers.js']) {
        mkdirSync(dirname(join(dir, rel)), { recursive: true });
        writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
    }
    const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
    globalThis.window = dom.window;
    globalThis.document = dom.window.document;
    ['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
    const globals = JSON.parse(JSON.stringify(scenario.globalVariables || {}));
    window.gameState = { globalVariables: globals };
    window.NPCGameBridge = {};
    const imp = (rel) => import(pathToFileURL(join(dir, rel)));
    const E = await imp('systems/ending-check.js');
    const { ObjectivesManager } = await imp('systems/objectives-manager.js');
    const mgr = new ObjectivesManager({ on() {}, emit() {} });
    mgr.initialize(JSON.parse(JSON.stringify(scenario.objectives || [])));

    const lists = npcsOf(scenario).filter((n) => !(opts.unloaded || []).includes(n.id)).map((n) => (n.eventMappings || []).map((m, i) => ({ npc: n.id, i, m })));
    const used = new Set();
    const sim = {
        globals, mgr, fired: [], pending: [],
        open: () => E.openOptionalObjectives(mgr).map((o) => o.taskId),
        status: (id) => mgr.taskIndex[id]?.status,
        async set(key, value) {
            const prev = globals[key];
            globals[key] = value;
            if (prev !== value) await sim.fire(`global_variable_changed:${key}`, { value, name: key, oldValue: prev });
        },
        async apply(id, m) {
            if (m.onceOnly || m.once) used.add(id);
            sim.fired.push(id);
            for (const [k, v] of Object.entries(m.setGlobal || {})) await sim.set(k, v);
            // The engine reveals the task before the aim (npc-manager), so the aim is not announced twice.
            for (const t of [].concat(m.unlockTask || [])) mgr.unlockTask(t);
            for (const a of [].concat(m.unlockAim || [])) mgr.unlockAim(a);
            for (const t of [].concat(m.completeTask || [])) await mgr.completeTask(t);
            for (const t of [].concat(m.skipTask || [])) await mgr.skipTask(t);
        },
        // The delays are up: each waiting mapping checks its condition again, then fires.
        async tick() {
            const due = sim.pending.splice(0);
            for (const p of due) {
                if ((p.m.onceOnly || p.m.once) && used.has(p.id)) continue;
                if (holds(p.m.condition, { data: p.data, globals })) await sim.apply(p.id, p.m);
            }
        },
        async fire(pattern, data = {}) {
            for (const list of lists) {
                for (const { npc, i, m } of list) {
                    if (m.eventPattern !== pattern) continue;
                    const id = `${npc}#${i}`;
                    if ((m.onceOnly || m.once) && used.has(id)) continue;
                    if (!holds(m.condition, { data, globals })) continue;
                    if (opts.delays && m.delayMs > 0) { sim.pending.push({ id, npc, i, m, data }); continue; }
                    await sim.apply(id, m);
                }
            }
        },
    };
    return sim;
}
