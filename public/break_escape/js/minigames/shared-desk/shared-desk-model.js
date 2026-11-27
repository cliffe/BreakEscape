// Shared-desk model (caepfix ca17). Pure: no DOM. The look-round half of the shared dispatch PC.
//
// The player is an outsider whose "free converter" runs on a shared PC. They click round the desktop
// (each click answers "what does this get me?"), then spend ONE send on a file, or log off with
// nothing. A summary then says what the pick relied on. The visit is finished when the summary's one
// button is pressed (the scene does that; the model only says what the result is).
//
// Config (the play block's params):
//   {
//     heading?, intro?,                       the screen's first line
//     layers: [{ id, label }]                 the "ways in" the tracker shows, found by looking
//     items:  [{ id, kind, label, look, zone?, finds?: [layerId], send?: true }]
//                                             zone: 'desktop' (default) | 'taskbar' | 'note'
//                                             `look` is the outsider's line; `send` puts a Send button on it
//     prizes: [{ item, lands, summary }]      one per sendable item; `lands` true sets the landed global
//     leave:  { label, summary }              log off with nothing
//     summaryLast?, summaryFooter?,           the lines every summary ends with
//     sendLabel?, finishLabel?, trackerLabel?
//   }
// Every string is shown with textContent by the scene.

const isStr = (v) => typeof v === 'string' && v.length > 0;
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export const DEFAULT_LOOK_TEXT = Object.freeze({
    heading: 'The shared dispatch PC',
    intro: 'Your converter is running. You have one file to get out. Click round and choose.',
    sendLabel: 'Send this one',
    finishLabel: 'See what happened',
    trackerLabel: 'Ways in found',
    pickLabel: 'Pick one thing to take',
    leaveDone: 'Logged off'
});

export const ZONES = Object.freeze(['desktop', 'taskbar', 'note']);

/** Clean a raw config. Returns null when it cannot run (no items, no prize). */
export function cleanLookConfig(raw) {
    if (!isObj(raw)) return null;
    const layers = (Array.isArray(raw.layers) ? raw.layers : [])
        .filter((l) => isObj(l) && isStr(l.id) && isStr(l.label))
        .map((l) => ({ id: l.id, label: l.label }));
    const layerIds = new Set(layers.map((l) => l.id));
    const seen = new Set();
    const items = [];
    for (const it of Array.isArray(raw.items) ? raw.items : []) {
        if (!isObj(it) || !isStr(it.id) || !isStr(it.label) || !isStr(it.look) || seen.has(it.id)) continue;
        seen.add(it.id);
        items.push({
            id: it.id,
            kind: isStr(it.kind) ? it.kind : 'file',
            label: it.label,
            look: it.look,
            zone: ZONES.includes(it.zone) ? it.zone : 'desktop',
            finds: (Array.isArray(it.finds) ? it.finds : []).filter((f) => layerIds.has(f)),
            send: it.send === true
        });
    }
    const prizes = (Array.isArray(raw.prizes) ? raw.prizes : [])
        .filter((p) => isObj(p) && seen.has(p.item) && isStr(p.summary))
        .map((p) => ({ item: p.item, lands: p.lands === true, summary: p.summary }));
    const leave = isObj(raw.leave) && isStr(raw.leave.label) && isStr(raw.leave.summary)
        ? { label: raw.leave.label, summary: raw.leave.summary } : null;
    if (!items.length || !prizes.length) return null;
    const text = {};
    for (const k of Object.keys(DEFAULT_LOOK_TEXT)) text[k] = isStr(raw[k]) ? raw[k] : DEFAULT_LOOK_TEXT[k];
    return {
        text, layers, items, prizes, leave,
        summaryLast: isStr(raw.summaryLast) ? raw.summaryLast : null,
        summaryFooter: isStr(raw.summaryFooter) ? raw.summaryFooter : null
    };
}

/** A fresh visit. */
export function createLookState(cfg) {
    return { cfg, looked: [], found: [], outcome: null };
}

export function itemById(state, id) {
    return state.cfg.items.find((i) => i.id === id) || null;
}

/** Click an item: records the look, adds the layers it finds. Returns the item (null if unknown or the visit is over). */
export function lookAt(state, id) {
    if (state.outcome) return null;
    const item = itemById(state, id);
    if (!item) return null;
    if (!state.looked.includes(id)) state.looked.push(id);
    for (const f of item.finds) if (!state.found.includes(f)) state.found.push(f);
    return item;
}

/** Whether the Send button shows on an item: sendable, looked at, and the visit still open. */
export function canSend(state, id) {
    const item = itemById(state, id);
    return !!item && item.send && !state.outcome && state.looked.includes(id)
        && state.cfg.prizes.some((p) => p.item === id);
}

/** Spend the one send. Returns the outcome, or null when it cannot be sent. */
export function sendFile(state, id) {
    if (!canSend(state, id)) return null;
    const prize = state.cfg.prizes.find((p) => p.item === id);
    state.outcome = { kind: 'send', item: id, lands: prize.lands, summary: prize.summary };
    return state.outcome;
}

/** Log off with nothing. Null when the config has no leave control or the visit is over. */
export function leaveEmpty(state) {
    if (state.outcome || !state.cfg.leave) return null;
    state.outcome = { kind: 'leave', item: null, lands: false, summary: state.cfg.leave.summary };
    return state.outcome;
}

/** The tracker strip: "Ways in found n of N", with one pip per layer (labelled once found). */
export function trackerState(state) {
    const layers = state.cfg.layers;
    const pips = layers.map((l) => ({ id: l.id, label: l.label, found: state.found.includes(l.id) }));
    return { found: pips.filter((p) => p.found).length, total: layers.length, pips };
}

/** The summary panel's lines: the pick's summary, then the shared last line and footer. */
export function summaryLines(state) {
    if (!state.outcome) return [];
    const out = [state.outcome.summary];
    if (state.cfg.summaryLast) out.push(state.cfg.summaryLast);
    if (state.cfg.summaryFooter) out.push(state.cfg.summaryFooter);
    return out;
}

/** The result a finished visit reports: lands only for a real prize. */
export function lookResult(state, finished) {
    return { finished: finished === true && !!state.outcome, landed: !!state.outcome?.lands };
}
