/**
 * The doom bar's pure model (doom contract section 5, DOOM_BAR_DESIGN.md).
 *
 * Pure: no imports, no DOM, no clock of its own, no side effects at load. The browser runtime and the
 * view read it; lib/break_escape/doom_model.rb is its Ruby twin and both run the same vectors
 * (test/fixtures/doom/vectors.json). A change goes through doom/CONTRACT.md first.
 *
 * config: { start, max, drift: { perMinute, until, from, fromDefault } | null,
 *           sources: { id: { amount, repeat, reason, quiet? } | [amount, repeat, reason, quiet?] },
 *           thresholds: [[id, at]] ascending, serverOnly: [id] }
 *           (a missing `repeat` is 1; `quiet: true` copies onto the `recent` entry so the toast is skipped)
 * state:  { added, applied, recent, activeMs, lastTickAt, driftFromMs, crossed } (mutated in place)
 */

export const GRACE_MS = 90000;
export const SANITY_MS = 300000;

// The threshold action that opens the rite screen (personal quests S6c), and the one threshold id that may hold it.
// Twin of DoomModel::RITE_ACTION and RITE_THRESHOLD; the validator's DB22 enforces where it may stand.
export const RITE_ACTION = 'open_rite';
export const RITE_THRESHOLD = 'rite';

export function freshState() {
    return { added: 0, applied: {}, recent: [], activeMs: 0, lastTickAt: null, driftFromMs: null, crossed: [] };
}

function num(v, d) { return typeof v === 'number' && Number.isFinite(v) ? v : d; }

/** drift's own contribution to the level (0 without drift). */
export function driftOf(config, state) {
    const drift = config.drift;
    if (!drift) return 0;
    let fromMs = 0;
    if (drift.from != null && drift.from !== '') {
        if (state.driftFromMs == null) return 0;
        fromMs = state.driftFromMs;
    }
    const driftMs = Math.max(0, num(state.activeMs, 0) - fromMs);
    const until = num(drift.until, config.max);
    return Math.min(Math.floor((drift.perMinute * driftMs) / 60000), until - config.start);
}

export function levelOf(config, state) {
    return Math.min(config.max, Math.max(0, config.start + num(state.added, 0) + driftOf(config, state)));
}

function sourceParts(src) {
    if (Array.isArray(src)) {
        return { amount: src[0], repeat: src[1] == null ? 1 : src[1], reason: src[2] == null ? null : src[2], quiet: src[3] === true };
    }
    return { amount: src.amount, repeat: src.repeat == null ? 1 : src.repeat, reason: src.reason == null ? null : src.reason, quiet: src.quiet === true };
}

/** Append the ids of thresholds now at or below the level, in `at` order; returns them. */
export function crossings(config, state) {
    const level = levelOf(config, state);
    const out = [];
    for (const [id, at] of config.thresholds || []) {
        if (at <= level && !state.crossed.includes(id)) { state.crossed.push(id); out.push(id); }
    }
    return out;
}

/**
 * Apply a source. n is the browser's send count (omit for a server-run apply).
 * Returns { applied, reason?, newlyCrossed }.
 */
export function applySource(config, state, sourceId, n) {
    const src = config.sources && Object.prototype.hasOwnProperty.call(config.sources, sourceId)
        ? sourceParts(config.sources[sourceId]) : null;
    const browser = n !== undefined && n !== null;
    const none = (reason) => ({ applied: false, reason, newlyCrossed: [] });
    if (!src) return none('unknown');
    const done = state.applied[sourceId] || 0;
    if (browser) {
        if ((config.serverOnly || []).includes(sourceId)) return none('server');
        if (n <= done) return none('done');
    }
    if (done >= src.repeat) return none('used');
    // Clamp the level (drift included), so a fall under drift is never lost: added = clamp(level + amount) - start - drift.
    const lvl = levelOf(config, state);
    state.added = Math.min(config.max, Math.max(0, lvl + src.amount)) - config.start - driftOf(config, state);
    state.applied[sourceId] = done + 1;
    const entry = { source: sourceId, amount: src.amount, reason: src.reason, level: levelOf(config, state) };
    if (src.quiet) entry.quiet = true;
    state.recent.push(entry);
    while (state.recent.length > 3) state.recent.shift();
    return { applied: true, newlyCrossed: crossings(config, state) };
}

/**
 * What the rite screen lists as "why the tide is here": one line per source already applied (in the stored
 * hash's order, which jsonb does not keep as the order they happened), from `applied` and the sources' amount and reason, plus the drift, and any starting amount above 0, as their own
 * figures. A source never applied has no line. Twin of DoomModel.rite_view.
 */
export function riteView(config, state) {
    const causes = [];
    for (const [id, count] of Object.entries(state.applied || {})) {
        const raw = config.sources && Object.prototype.hasOwnProperty.call(config.sources, id) ? config.sources[id] : null;
        const n = Number(count) | 0;
        if (!raw || n <= 0) continue;
        const src = sourceParts(raw);
        causes.push({ amount: src.amount * n, reason: String(src.reason ?? ''), count: n });
    }
    const view = { level: levelOf(config, state), max: config.max, drift: driftOf(config, state), causes };
    if (config.start > 0) view.start = config.start;
    return view;
}

/**
 * One tick at server time `now` (ms). ctx: { elapsedMs (saved scenarioClock; omit for no cap), globals }.
 * Returns { newlyCrossed }.
 */
export function tick(config, state, now, ctx = {}) {
    let gap = state.lastTickAt != null ? now - state.lastTickAt : 0;
    if (!(gap >= 1 && gap <= GRACE_MS) || ctx.resume) gap = 0; // resume (H-m2): a pause just ended
    state.lastTickAt = now;
    let next = state.activeMs + gap;
    if (ctx.elapsedMs != null) next = Math.min(next, ctx.elapsedMs + SANITY_MS);
    state.activeMs = Math.max(state.activeMs, next);
    const drift = config.drift;
    if (drift && drift.from != null && drift.from !== '' && state.driftFromMs == null) {
        const globals = ctx.globals || {};
        let v = Object.prototype.hasOwnProperty.call(globals, drift.from) ? globals[drift.from] : drift.fromDefault;
        if (v !== undefined && v !== null && v !== false && v !== 0 && v !== '') state.driftFromMs = state.activeMs;
    }
    return { newlyCrossed: crossings(config, state) };
}

/** The mission's readout text for a level. display: { format, scale, unit, decimals, bands }. */
export function readout(display, level, max) {
    const d = display || {};
    switch (d.format) {
        case 'value': return String(level);
        case 'unit': {
            const dec = num(d.decimals, 0); const scale = num(d.scale, 1);
            let v = (level * scale).toFixed(dec);
            // One short of the end never reads as the end: 99 of 100 is "4.9 ft", not "5.0 ft"
            if (level < max && v === (max * scale).toFixed(dec)) v = (Math.floor(level * scale * 10 ** dec) / 10 ** dec).toFixed(dec);
            return `${v}${d.unit ? ' ' + d.unit : ''}`;
        }
        case 'band': {
            let label = '';
            for (const b of d.bands || []) if (b.from <= level) label = b.label;
            return label;
        }
        default: return `${Math.round((level * 100) / max)}%`;
    }
}

/** The first threshold above the level, as { id, at, label } from the public thresholds list, or null. */
export function nextMark(thresholds, level) {
    for (const t of thresholds || []) if (t.at > level) return t;
    return null;
}

const NEXT_DEFAULT = 'Next: {threshold} at {at}';

function fill(tpl, vars) { return tpl.replace(/\{(\w+)\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m)); }

/** aria-valuetext: "Tide: 2 ft. Next: the circle stirs at 3 ft." (nothing after the stop when none is left). */
export function ariaValueText(view, level, strings) {
    const read = readout(view.display, level, view.max);
    const head = `${view.label}: ${read}`;
    const t = nextMark(view.thresholds, level);
    if (!t) return head;
    const tpl = (strings && strings.cardNext) || NEXT_DEFAULT;
    // hideLabelsUntilNear: the bar shows "?" until the level is within 15 % of max, so the aria text must not name it either.
    const hidden = view.hideLabelsUntilNear && t.at - level > 0.15 * view.max;
    return `${head}. ${fill(tpl, { threshold: hidden ? '?' : t.label, at: readout(view.display, t.at, view.max) })}.`;
}
