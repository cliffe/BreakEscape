// Sheet marker model (caepfix ca11): the pure rules for both modes. No DOM, no globals.
//
// Taker: pick a row, jot up to padSize cells onto the pad, ring Payroll. Payroll asks its questions in
// order and the call stops at the first the pad cannot answer. A run ends on landing, on the last
// call, or when the player stops calling. Every function takes a state and returns a new one.
//
// Sender: strike columns out of the file, pick a recipient, send. Send is always allowed.
// evaluateSend() marks the file against Payroll's questions and the needed columns.

import { DEFAULT_SHEET, DEFAULT_TAKER, DEFAULT_SENDER } from './sheet-marker-defaults.js';

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

/** A dash, a blank or a placeholder does not answer a question. */
export function isAnswerable(value) {
    if (typeof value !== 'string' && typeof value !== 'number') return false;
    const s = String(value).trim();
    return s !== '' && !/^[-‐-―−]+$/.test(s) && s !== 'n/a' && s !== '?';
}

/** Shallow merge of an authored block over the defaults; strings merge one level down. */
export function mergeConfig(defaults, authored) {
    if (!isObj(authored)) return { ...defaults, strings: { ...defaults.strings } };
    return {
        ...defaults,
        ...authored,
        strings: { ...(defaults.strings || {}), ...(isObj(authored.strings) ? authored.strings : {}) }
    };
}

/** Resolve the play params into { mode, sheet, taker, sender }. Unknown modes fall back to taker. */
export function resolveConfig(params) {
    const p = isObj(params) ? params : {};
    const sheet = isObj(p.sheet) && Array.isArray(p.sheet.columns) && Array.isArray(p.sheet.rows) ? p.sheet : DEFAULT_SHEET;
    return {
        mode: p.mode === 'sender' ? 'sender' : 'taker',
        sheet,
        taker: mergeConfig(DEFAULT_TAKER, p.taker),
        sender: mergeConfig(DEFAULT_SENDER, p.sender)
    };
}

export function fmt(template, vars) {
    return String(template ?? '').replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** 4 -> "four" for small counts, else the digits. */
export const numberWord = (n) => (Number.isInteger(n) && n >= 0 && n < NUMBER_WORDS.length ? NUMBER_WORDS[n] : String(n));

export const columnLabel = (sheet, key) => (sheet.columns.find((c) => c.key === key) || { label: key }).label;

// ------------------------------------------------------------------ taker

export function newTaker(config) {
    return { row: null, pad: [], pads: {}, callsUsed: 0, log: [], status: 'active' };
}

const cloneState = (s) => ({ ...s, pad: [...s.pad], pads: { ...(s.pads || {}) }, log: [...s.log] });

export function callsLeft(config, state) {
    return Math.max(0, config.taker.tries - state.callsUsed);
}

/** Which rule (if any) applies to row index `i`. */
export function ruleForRow(config, i) {
    const row = config.sheet.rows[i];
    if (!row) return null;
    return (config.taker.rowRules || []).find((r) => r.row === i || (typeof r.row === 'string' && r.row === row.name)) || null;
}

/** Pick or change the row. Costs nothing. Each row keeps its own pad, so a stray click on another row loses nothing. */
export function pickRow(config, state, i) {
    if (state.status !== 'active') return state;
    if (!Number.isInteger(i) || i < 0 || i >= config.sheet.rows.length) return state;
    if (state.row === i) return state;
    const s = cloneState(state);
    if (s.row !== null) s.pads[s.row] = [...s.pad];
    s.row = i;
    s.pad = [...(s.pads[i] || [])];
    return s;
}

/** Jot a cell onto the pad, or take it off if already there. The name column is free and never jotted. */
export function togglePad(config, state, key) {
    if (state.status !== 'active' || state.row === null) return state;
    if (!config.sheet.columns.some((c) => c.key === key) || key === 'name') return state;
    const s = cloneState(state);
    const at = s.pad.indexOf(key);
    if (at >= 0) { s.pad.splice(at, 1); return s; }
    if (s.pad.length >= config.taker.padSize) return state;
    s.pad.push(key);
    return s;
}

/** Who the caller is pretending to be: the row's first name and department, for the call's opening line. */
export function callerOf(row) {
    const name = String((row && row.name) || '');
    return { name, first: name.split(/\s+/)[0] || name, department: String((row && row.department) || '') };
}

/**
 * Which nudges to show after the calls so far. No hint names a column: they only point at the kind of
 * answer Payroll wants (hint1) and, if the pad still held none of the questions Payroll has asked, at
 * the kind of column (hint2).
 *   hint1: at least one call has stopped.
 *   hint2: at least two calls have stopped and the latest stopped call's pad held none of the columns
 *          Payroll has asked about so far.
 */
export function hintsFor(config, state) {
    const stopped = state.log.filter((e) => e.outcome === 'stopped');
    const hint1 = stopped.length >= 1;
    let hint2 = false;
    if (stopped.length >= 2) {
        const asked = new Set();
        for (const e of state.log) for (const st of e.steps) asked.add(st.column);
        const last = stopped[stopped.length - 1];
        hint2 = ![...asked].some((c) => (last.padColumns || []).includes(c));
    }
    return { hint1, hint2 };
}

/** One call to Payroll. Returns the new state; the call is the last log entry. */
export function ringPayroll(config, state) {
    if (state.status !== 'active' || state.row === null || callsLeft(config, state) <= 0) return state;
    const s = cloneState(state);
    const row = config.sheet.rows[s.row];
    const n = s.callsUsed + 1;
    const rule = ruleForRow(config, s.row);
    let entry;
    if (rule && rule.costsTry !== false) {
        entry = { n, outcome: 'rowFail', row: s.row, reply: String(rule.reply || ''), steps: [], who: callerOf(row), padColumns: [...s.pad] };
    } else {
        const steps = [];
        let outcome = 'landed';
        for (const q of config.taker.questions) {
            const ok = s.pad.includes(q.column) && isAnswerable(row[q.column]);
            steps.push({ column: q.column, ask: q.ask, answered: ok, value: ok ? String(row[q.column]) : '', stall: ok ? '' : q.stall, dash: !ok && s.pad.includes(q.column) && !isAnswerable(row[q.column]) });
            if (!ok) { outcome = 'stopped'; break; }
        }
        entry = { n, outcome, row: s.row, steps, who: callerOf(row), padColumns: [...s.pad] };
    }
    s.callsUsed = n;
    s.log.push(entry);
    if (entry.outcome === 'landed') s.status = 'landed';
    else if (callsLeft(config, s) <= 0) s.status = 'failed';
    return s;
}

/** Stop calling: allowed once at least one call has failed. */
export function stopCalling(config, state) {
    if (state.status !== 'active' || state.callsUsed < 1) return state;
    const s = cloneState(state);
    s.status = 'stopped';
    return s;
}

export const isOver = (state) => state.status !== 'active';
export const isLanded = (state) => state.status === 'landed';

/** What the end panel reveals: each of Payroll's questions and whether the pad could have answered it. */
export function reveal(config, state) {
    // Payroll heard the last call: its row and its pad, whatever the player has clicked since
    const last = state.log[state.log.length - 1];
    const at = last && Number.isInteger(last.row) ? last.row : state.row;
    const pad = last && Array.isArray(last.padColumns) ? last.padColumns : state.pad;
    if (at === null || at === undefined) return [];
    const row = config.sheet.rows[at];
    return config.taker.questions.map((q) => ({
        column: q.column,
        ask: q.ask,
        value: String(row[q.column] ?? ''),
        had: pad.includes(q.column) && isAnswerable(row[q.column])
    }));
}

// ------------------------------------------------------------------ sender

export function newSender(config) {
    return { struck: [], recipient: null, warningSeen: false, sent: false };
}

const cloneSender = (s) => ({ ...s, struck: [...s.struck] });

/** Strike a column out, or bring it back. */
export function toggleStrike(config, state, key) {
    if (state.sent) return state;
    if (!config.sheet.columns.some((c) => c.key === key)) return state;
    const s = cloneSender(state);
    const at = s.struck.indexOf(key);
    if (at >= 0) s.struck.splice(at, 1); else s.struck.push(key);
    return s;
}

export function recipientById(config, id) {
    return (config.sender.recipients || []).find((r) => r.id === id) || null;
}

/** Pick a recipient. Picking an external one shows the warning (and remembers that it was shown). */
export function pickRecipient(config, state, id) {
    if (state.sent) return state;
    const r = recipientById(config, id);
    if (!r) return state;
    const s = cloneSender(state);
    s.recipient = id;
    if (r.external) s.warningSeen = true;
    return s;
}

export const warningVisible = (config, state) => {
    const r = recipientById(config, state.recipient);
    return !!(r && r.external);
};

export const keptColumns = (config, state) => config.sheet.columns.map((c) => c.key).filter((k) => !state.struck.includes(k));

/** Send. Always allowed once a recipient is picked (the button stays enabled and picks nothing). */
export function send(config, state) {
    if (state.sent || !recipientById(config, state.recipient)) return state;
    const s = cloneSender(state);
    s.sent = true;
    return s;
}

/** Mark the file. Pure; called on the result screen only. */
export function evaluateSend(config, state) {
    const sc = config.sender;
    const r = recipientById(config, state.recipient);
    const kept = keptColumns(config, state);
    const neededStruck = (sc.needed || []).filter((k) => state.struck.includes(k));
    const answers = (sc.questions || []).map((q) => {
        const left = kept.includes(q.column);
        const needed = (sc.needed || []).includes(q.column);
        let line;
        if (needed && !left) line = sc.strings.neededStruck;
        else line = left ? q.kept : q.struck;
        return { column: q.column, answerable: left, line };
    });
    const answerable = answers.filter((a) => a.answerable);
    const first = (sc.questions || [])[0];
    const best = neededStruck.length === 0 && answerable.length === 1 && !!first && answerable[0].column === first.column;
    const monday = sc.monday ? {
        heading: sc.monday.heading,
        recipient: recipientById(config, sc.monday.recipientId),
        columns: config.sheet.columns.map((c) => c.key),
        lines: [...(sc.monday.lines || [])]
    } : null;
    const correctRecipient = sc.correctRecipientId ? recipientById(config, sc.correctRecipientId) : null;
    const recipientRight = !!(r && correctRecipient && r.id === correctRecipient.id);
    // A wrong internal recipient (a Sam who is not external but does not run payroll) gets no
    // External warning, so without this it reads as a clean send. m1: name the mistake.
    const recipientWrongInternal = !!(r && !r.external && correctRecipient && r.id !== correctRecipient.id);
    return {
        recipient: r,
        external: !!(r && r.external),
        warningShown: !!state.warningSeen && !!(r && r.external),
        correctRecipient,
        recipientRight,
        recipientWrongInternal,
        kept,
        extras: kept.filter((k) => !(sc.needed || []).includes(k) && !(sc.optional || []).includes(k)),
        neededStruck,
        answers,
        best,
        monday
    };
}
