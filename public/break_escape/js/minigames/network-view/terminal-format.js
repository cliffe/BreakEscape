/**
 * TERMINAL FORMAT AND LOG (Ops S6 unit 13)
 * ========================================
 * The Terminal skin's log of a trip and the plain layouts for everything that has no generator:
 * `show`, Look, a refusal, a failed unplug and the local commands. Pure: no DOM, storage, clock
 * or random source, and no network. Request times come from terminal-clock.js and addresses from
 * the one book per view (terminal-addresses.js); both reach the generators through `env`. A line is an array of spans `{ text, cls? }`; `cls` is one
 * of prompt, head, ok, bad, note. Every sentence the Panels skin shows is its own span here.
 *
 * The logs live in a module map keyed by foothold id, so a log outlives the renderer that
 * draws it and a skin switch loses nothing. `logFor(id, { create })` finds or makes one (a new
 * log holds the opening line); `dropLog(id)` ends it, and a call that still holds the dropped
 * log writes nothing and makes no new one.
 */
import { markPaced, takeStopped, answered } from './cli-gen/reveal.js';
import {
    isHostRow, isOpsBlock, offersSweep, rowServices, rowFindings, findingClassWord, severityWord, statusWord,
    findingSummary, falseReason, findingNeeds, needLine, needMark, isFixed, FIXED_TEXT, sessionWho, isTechniqueSession,
    techniqueList, openWho, refusalLine, opensKind, kindLine, parseUseTarget, findFinding, refusalText, unplugNoticeText, masteryLines, workedOn, pendingKey
} from './ops-model.js';
import {
    REQUEST_FAILED_TEXT, STALE_TEXT, OWN_HEADING, SWEEP_HINT_TEXT, SHARE_LOCKED_TEXT, SHARE_LOCKED_LABEL, HOST_LOCKED_LABEL,
    COMPROMISED_TEXT, TECHNIQUES_HEADING, sessionKeptText, sessionGrantText, glanceText, WORKED_TAG_TEXT
} from './view-texts.js';
import { hostAction, resourceAction, downState, displayOrder } from './view-controls.js';
import { commandFor, helpFor, advisoryOf, findingText, GRAMMAR_TEXT, numberedSessions, tagBeside, accessWords } from './terminal-grammar.js';
import { generatorFor } from './cli-gen/registry.js';
import * as scanner from './cli-gen/scanner-output.js';
import { ownRangeLine } from './cli-gen/scanner-output.js';
import * as framework from './cli-gen/framework-console.js';
import { cleanText, clipField } from './cli-gen/clean-text.js';
import { helpPage } from './cli-gen/help-pages.js';
import { route } from './cli-gen/msf-route.js';
import { addressBook, answerBook, hostWord, networkOfWord } from './terminal-addresses.js';
import { nowMs } from './terminal-clock.js';

// ---------------------------------------------------------------------------------------------
// Texts only the Terminal prints
// ---------------------------------------------------------------------------------------------

export const OPENING_TEXT = 'Type help, or pick a command below.';
export const OPENING_TOUGH_TEXT = 'Type help to list the commands.';
export const FIRST_SWEEP_TEXT = 'Your laptop has already run a first sweep.';
// Shown above the log only where the page asks for it (breakEscapeConfig.practiceNote); never a log line
export const PRACTICE_TEXT = 'Practice console. The tool names are real; machines, products and results are made up.';
// The commands list's button: what a press does
export const STRIP_LABEL = 'Show commands';
export const STRIP_OPEN_LABEL = 'Hide commands';
// The change note names a command the prompt it lands at has: show at the plain shell, hosts at the
// framework prompt; inside a session's shell neither is there, so it says where the listing is.
export const CHANGE_LINE_TEXT = 'The network has changed. Type show to list it again.';
export const CHANGE_LINE_MSF_TEXT = 'The network has changed. Type hosts to list it again.';
// Networks alone came or went: `hosts` would list nothing new, so neither line sends the player there
export const CHANGE_LINE_NET_TEXT = 'A new network can be reached.';
export const CHANGE_LINE_NET_OTHER_TEXT = 'The network map has changed.';
export const CHANGE_LINE_SESSION_TEXT = 'The network has changed. It can be listed again from the framework prompt.';

/** The change note for where the player types now: in a session's shell, at the framework prompt, or at the shell. */
export function changeLineText(mode, inSession = false, change = 'hosts') {
    if (inSession) return CHANGE_LINE_SESSION_TEXT;
    if (!mode?.prompt || mode.prompt === 'shell') return CHANGE_LINE_TEXT;
    if (change === 'reached') return CHANGE_LINE_NET_TEXT;
    return change === 'networks' ? CHANGE_LINE_NET_OTHER_TEXT : CHANGE_LINE_MSF_TEXT;
}
export const PROMPT_LABEL = 'Type a command';
const SET_TEXT = '<name> => <value>';
const UNSET_TEXT = 'Unsetting <name>...';
// Printed by `use` on an exploit module; auxiliary modules print nothing. Nothing is sent to any machine.
const PAYLOAD_TEXT = '[*] No payload configured, defaulting to <payload>';
const DEFAULT_PAYLOAD = 'generic/console_shell';

const HOST_HEAD = ['HOST', 'NAME', 'STATUS'];
// The host table when some row of the run carries an address (served display text, as in the sweep report)
const HOST_ADDR_HEAD = ['HOST', 'NAME', 'ADDRESS', 'STATUS'];
const RESOURCE_HEAD = ['RESOURCE', 'KIND', 'HOST', 'STATUS'];
const SERVICE_HEAD = ['SERVICE', 'PORT', 'PRODUCT', 'VERSION'];
const TECHNIQUE_HEAD = ['TECHNIQUE', 'WORKS ON'];

// Panels sentences the scene holds inline (and not in view-texts.js), mirrored so both skins say the same
const NOTHING_ANSWERS_TEXT = 'Nothing answers on this network.';
const NOTHING_MORE_TEXT = 'Nothing more to see from here.';
const OTHER_GROUP = 'Other devices';
// A row in a block with no route is drawn as the kind the scene has an icon for, else as a computer
const ICON_KINDS = Object.freeze(['pc', 'file_share', 'printer', 'phone']);
// The scene's kind tables (it owns them; a scene may pass its own as `scene.groups` and `scene.labels`)
const KIND_LABELS = Object.freeze({ file_share: 'File share', printer: 'Printer', pc: 'Computer', phone: 'Phone' });
const KIND_GROUPS = Object.freeze({
    pc: 'Computers', device: 'Devices', file_share: 'File shares', printer: 'Printers and devices', phone: 'Phones'
});

// nmap's page is longer than the screen: this much of it, then how to read the rest
const NMAP_HELP_SHOWN = 21;
const NMAP_HELP_MORE = '(more: nmap -h | less)';

/** Everything the Terminal prints that Panels never shows. Shared texts (aliases, state words, results) are not here. */
export const TERMINAL_ONLY_TEXT = Object.freeze([
    OPENING_TEXT, PRACTICE_TEXT, STRIP_LABEL, STRIP_OPEN_LABEL, CHANGE_LINE_TEXT, CHANGE_LINE_MSF_TEXT, CHANGE_LINE_NET_TEXT, CHANGE_LINE_NET_OTHER_TEXT, CHANGE_LINE_SESSION_TEXT,
    PROMPT_LABEL, SET_TEXT, UNSET_TEXT, PAYLOAD_TEXT,
    '$', 'msf >', 'msf <type>(<module>) >', ...framework.BANNER_SHOWN,
    ...HOST_HEAD, ...HOST_ADDR_HEAD, ...RESOURCE_HEAD, ...SERVICE_HEAD, ...TECHNIQUE_HEAD,
    ...scanner.TEMPLATES, ...framework.TEMPLATES, ...GRAMMAR_TEXT, NMAP_HELP_MORE
]);

// ---------------------------------------------------------------------------------------------
// Spans and the log
// ---------------------------------------------------------------------------------------------

// The five colours, and the two layout marks the tables carry: a row's chosen second line (msf-table.js BREAK_CLASS)
// and a reference id kept whole (framework-console.js ID_CLASS). Any other class is dropped.
const CLASSES = Object.freeze(['prompt', 'head', 'ok', 'bad', 'note', 'network-term-break', 'note network-term-id']);
export const LOG_CAP = 300;
// The newest command is kept whole past LOG_CAP, but never past this: the oldest lines go whatever they are
export const LOG_HARD_CAP = LOG_CAP * 4;

/** The widest a table column may be, in characters (a span's `w`). */
export const MAX_CELL_WIDTH = 80;
const span = (text, cls) => (cls ? { text: String(text), cls } : { text: String(text) });
const note = (text) => [span(text, 'note')];
/** A parser message printed after a command's own lines, in the same classes as a message of its own. */
const messageLines = (m) => (!m ? [] : [
    ...(m.notes || []).map(n => note(str(n))),
    ...(m.lines || []).map(l => [span(str(l), str(l).startsWith('[-] ') ? 'bad' : undefined)]),
    ...(m.after || []).map(n => note(str(n)))
]);
const str = (v) => String(v ?? '');
// The shell prompt has only these; the rest are the framework console's own pages
const SHELL_PAGES = Object.freeze(['nmap', 'db_nmap', 'msfconsole']);
/** The real tool's help page for `help [verb]`, or null where only the grammar's own sentences do. */
function helpPageFor(verb, mode) {
    if (verb === 'help') return null;
    if (mode?.prompt === 'msf') return helpPage(verb || 'help');
    return SHELL_PAGES.includes(verb) ? helpPage(verb) : null;
}
const isObj = (o) => o !== null && typeof o === 'object';

const LOGS = new Map();
const WATCHERS = new Map();

/** Call `fn` after a foothold's log gains a line or is dropped. Returns the function that stops it. */
export function onLogChange(footholdId, fn) {
    let set = WATCHERS.get(footholdId);
    if (!set) WATCHERS.set(footholdId, set = new Set());
    set.add(fn);
    return () => {
        set.delete(fn);
        if (!set.size && WATCHERS.get(footholdId) === set) WATCHERS.delete(footholdId);
    };
}

// A watcher that throws must not stop the console writing its own log
function changed(footholdId) {
    for (const fn of [...(WATCHERS.get(footholdId) || [])]) {
        try { fn(); } catch (e) { console.error('network log watcher failed', e); }
    }
}

/** Whether this game is on Tough, where the Console suggests no commands. */
export function onTough() {
    return typeof window !== 'undefined' && window.breakEscapeConfig?.difficulty === 'tough';
}

/** The log for a foothold, or null; with `create` a missing one is made, holding the opening line. */
export function logFor(footholdId, { create = false } = {}) {
    if (typeof footholdId !== 'string' || footholdId === '') return null;
    let log = LOGS.get(footholdId);
    if (!log && create) {
        log = { footholdId, lines: [], dropped: false };
        LOGS.set(footholdId, log);
        appendLine(log, note(onTough() ? OPENING_TOUGH_TEXT : OPENING_TEXT));
    }
    return log || null;
}

/** End a foothold's log. A holder of that log object can no longer write to it. */
export function dropLog(footholdId) {
    const log = LOGS.get(footholdId);
    if (log) { log.dropped = true; LOGS.delete(footholdId); changed(footholdId); }
}

// What each log's reader has last been shown: the machines and networks in view, for the change line
const LISTED = new WeakMap();

function listingKeys(view) {
    const keys = new Set();
    const hosts = (rows) => { for (const r of rows || []) if (isHostRow(r)) keys.add(`host:${r.id}`); };
    hosts(view.hosts);
    for (const b of view.networks || []) {
        keys.add(`net:${b.id}`);
        if (!b.via?.locked) keys.add(`open:${b.id}`);
        hosts(b.hosts);
    }
    return keys;
}

/** The view has just been listed (`show`). */
export function markListed(log, view) {
    if (log && view) LISTED.set(log, listingKeys(view));
}

/** The player's own network is up and its machines are listed already, with no sweep left to run on it. */
function firstSweepDone(view) {
    const own = (view?.networks || []).find(b => b?.id === view?.network?.id);
    return !!own && own.route !== 'down' && own.swept !== false && (view.hosts || []).some(isHostRow);
}

/** The first view a log sees is what later changes are measured from. It says so when the sweep is already done. */
export function startListed(log, view) {
    if (!log || LISTED.has(log)) return;
    markListed(log, view);
    if (firstSweepDone(view)) appendLine(log, note(FIRST_SWEEP_TEXT));
}

/** A sweep's output has named these machines, before the view that holds them arrives. */
export function addSwept(log, answer) {
    const keys = log && LISTED.get(log);
    if (keys) for (const h of answer?.network?.hosts || []) keys.add(`host:${h.id}`);
}

/**
 * What has come or gone since the last listing: 'hosts' (a machine, which `hosts` lists), 'reached' (only networks, one
 * of them newly open), 'networks' (only networks), or false. The view then counts as listed.
 */
export function listingChanged(log, view) {
    const was = log && LISTED.get(log);
    if (!was || !view) return false;
    const now = listingKeys(view);
    if (now.size === was.size && [...now].every(k => was.has(k))) return false;
    LISTED.set(log, now);
    const moved = [...now].filter(k => !was.has(k));
    if ([...moved, ...[...was].filter(k => !now.has(k))].some(k => k.startsWith('host:'))) return 'hosts';
    return moved.some(k => k.startsWith('open:')) ? 'reached' : 'networks';
}

const alive = (log) => isObj(log) && log.dropped !== true && Array.isArray(log.lines);

/** The one cleaning function (cli-gen/clean-text.js), for the renderer and others that already import it here. */
export { cleanText };

/** Keep the hosts and services rows the view shows now, so `hosts` and `services` still list them once they go (both skins call it). */
export function rememberListed(view) {
    try { framework.rememberListed(view, listedGame()); } catch (e) { /* memory only */ }
}

/** This page's game id, which keeps one game's hosts and services apart from another's; none outside a game. */
export function listedGame() {
    try {
        const id = globalThis.window?.breakEscapeConfig?.gameId;
        return id !== undefined && id !== null && String(id) !== '' ? String(id) : null;
    } catch (e) { return null; }
}

/** A tab as a terminal shows it: spaces to the next multiple of eight, counted from `col`, the column the text starts at. */
function untab(text, col) {
    if (!text.includes('\t')) return text;
    let out = '';
    text.split('\t').forEach((part, i) => { out += (i ? ' '.repeat(8 - ((col + out.length) % 8)) : '') + part; });
    return out;
}

/** A span with its tabs as spaces, its control characters replaced and a class kept only when it is one of CLASSES. */
function cleanSpan(s, col = 0) {
    const out = { text: cleanText(untab(String((isObj(s) ? s.text : s) ?? ''), col)) };
    if (isObj(s) && CLASSES.includes(s.cls)) out.cls = s.cls;
    if (isObj(s) && Number.isInteger(s.w) && s.w >= 1 && s.w <= MAX_CELL_WIDTH) out.w = s.w;
    return out;
}

/** Add one line (an array of spans) to a log: cleaned, and the oldest lines dropped past the cap. */
export function appendLine(log, spans) {
    if (!alive(log) || !Array.isArray(spans)) return false;
    let col = 0;
    const line = spans.map(s => {
        const out = cleanSpan(s, col);
        col += Math.max(out.text.length, out.w || 0);
        return out;
    });
    log.lines.push(line);
    // An echo (a line that starts with the prompt mark) is where the newest command begins
    if (line[0] && line[0].cls === 'prompt') log.lastEcho = line;
    // Whole commands: the cap never cuts into the newest command, so its echo and its output stay together
    while (log.lines.length > LOG_CAP && log.lines[0] !== log.lastEcho) log.lines.shift();
    while (log.lines.length > LOG_HARD_CAP) log.lines.shift();
    changed(log.footholdId);
    return true;
}

const appendLines = (log, lines) => { for (const l of lines) appendLine(log, l); };

// ---------------------------------------------------------------------------------------------
// recordSent and recordResult
// ---------------------------------------------------------------------------------------------

// `msf >`, `msf exploit(multi/x) >`, and the older `msf (exploit/x) >` and `msf6` forms a pasted line may carry
const PROMPT_AT_START = /^(\$|msf6?(?:\s*[a-z]*\(.*?\))?\s*>)(?:\s+|$)/i;

/** The echoed line: its own prompt mark (the framework's lines carry one), else the shell's. */
function echoLine(text) {
    const m = PROMPT_AT_START.exec(text);
    if (m) return [span(`${m[1]} `, 'prompt'), span(text.slice(m[0].length))];
    return [span('$ ', 'prompt'), span(text)];
}

// ---------------------------------------------------------------------------------------------
// Request times and the network a line reached a host on (the generators' `env`)
// ---------------------------------------------------------------------------------------------

// Per log, per action and target: when the request went out and the network its line named
const SENT = new WeakMap();
const sentKey = (offer) => pendingKey(offer?.action, offer?.target);

// What the typed scanner line asked the scanner to print (`-p`, versions), for the one request being sent now
let TYPED = null;

/** `typed` from a grammar offer ({ ports, versions }): what the scanner prints, for the request `fn` sends. */
export function withTyped(offer, typed, fn) {
    TYPED = isObj(typed) ? {
        key: sentKey(offer),
        ports: typeof typed.ports === 'string' && typed.ports !== '' ? typed.ports : null,
        versions: typed.versions !== false,
        range: typed.range === true
    } : null;
    try { return fn(); } finally { TYPED = null; }
}

const pad = (n) => String(n).padStart(2, '0');
/** `YYYY-MM-DD HH:MM UTC`, as nmap's start line prints it. */
function utcWhen(ms) {
    const d = new Date(ms);
    if (!Number.isFinite(d.getTime())) return '';
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
}

/** `YYYY-MM-DD HH:MM:SS` (UTC), for the console's session line; '' with no clock. */
function utcStamp(ms) {
    const d = new Date(ms);
    return Number.isFinite(d.getTime()) ? d.toISOString().slice(0, 19).replace('T', ' ') : '';
}

/** The network a request reaches its host on: the offer's, else the one the typed address is on, else the player's own. */
function networkFor(book, offer, view, echo) {
    const ids = isObj(offer?.ids) ? offer.ids : {};
    if (typeof ids.networkId === 'string' && ids.networkId) return ids.networkId;
    if (typeof ids.hostId === 'string' && typeof echo === 'string') {
        for (const word of echo.split(/[\s;]+/)) {
            const net = networkOfWord(book, ids.hostId, word);
            if (net) return net;
        }
    }
    return typeof view?.network?.id === 'string' ? view.network.id : null;
}

/** The line a sent offer leaves (the echo), then what the generator prints while the request is out. */
export function recordSent(log, offer, echo, view, mode = null) {
    if (!alive(log)) return;
    const text = echo ?? commandFor(offer, view);
    if (typeof text === 'string' && text !== '') appendLine(log, echoLine(text));
    const now = nowMs();
    let book = null;
    try { book = addressBook(view); } catch (e) { book = null; }
    const networkId = networkFor(book, offer, view, text);
    const typed = TYPED && TYPED.key === sentKey(offer) ? TYPED : null;
    if (isObj(log)) {
        if (!SENT.has(log)) SENT.set(log, new Map());
        SENT.get(log).set(sentKey(offer), { at: now, networkId, ports: typed?.ports ?? null, versions: typed ? typed.versions : true, range: typed?.range === true });
    }
    const gen = generatorFor(offer?.action);
    if (gen && !typed?.range) appendLines(log, gen.started(offer, view, mode, { book, when: utcWhen(now), networkId }));
}

function plainResult(offer, answer, view) {
    const action = offer?.action;
    if (action === 'observe') {
        const id = offer?.ids?.resourceId ?? offer?.target;
        return lookLines(allRows(view).find(r => r.id === id) || null);
    }
    if (action === 'unplug') {
        // the real answer of unplugFromView carries `action`, never `success`; the scene closes on the same two
        const done = isObj(answer) && (answer.action === 'unplugged' || answer.action === 'not_planted');
        return done ? [] : [[span(unplugNoticeText(answer), 'bad')]];
    }
    if (answer === undefined) return [];
    if (answer === null || !isObj(answer)) return [[span(REQUEST_FAILED_TEXT, 'bad')]];
    if (answer.success === false) {
        // The line may quote the finding's own words, which take the number rule (cli-gen/defaults.js)
        const aimed = parseUseTarget(offer?.target);
        const finding = aimed ? findFinding(view, aimed.finding)?.finding : null;
        return [[span(findingText(finding, refusalLine(answer, view, offer?.target), advisoryOf(view)), 'bad')]];
    }
    return [];
}

// Per log: the hosts whose scan the server answered `not_needed` (they run no services), for this game
const EMPTY = new WeakMap();

/** What was known about a host when its scan found nothing: its row, and the network the console was looking at. */
function hostFacts(view, hostId) {
    const sorted = (k, v) => (isObj(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v);
    return JSON.stringify([allRows(view).find(r => r.id === hostId) ?? null, view?.network ?? null,
        furtherBlocks(view).map(b => [b.id ?? null, b.route ?? null])], sorted);
}

/**
 * Whether this log's console has seen a scan of `hostId` answered `not_needed`. With `view`, a host whose facts have
 * changed since is forgotten, so it can be scanned again.
 */
export function scannedEmpty(log, hostId, view = null) {
    if (!isObj(log) || typeof hostId !== 'string') return false;
    const facts = EMPTY.get(log)?.get(hostId);
    if (facts === undefined) return false;
    if (view && hostFacts(view, hostId) !== facts) {
        EMPTY.get(log).delete(hostId);
        return false;
    }
    return true;
}

/**
 * A parse result that would send a Scan of a host the console already knows runs nothing: the same report again as
 * a local line, nothing sent. Any other result comes back as it was.
 */
export function emptyScanRepeat(log, result, word = '', view = null) {
    const offer = result?.kind === 'offer' ? result.offer : null;
    const hostId = offer?.action === 'scan' ? offer.ids?.hostId ?? offer.target : null;
    if (!scannedEmpty(log, hostId, view)) return result;
    const typed = isObj(result.typed) ? result.typed : {};
    // What the rest of the line printed, listed and set still happens
    return { kind: 'local', name: 'scan.empty', notes: Array.isArray(result.notes) ? result.notes.slice() : [],
        before: result.before, mode: result.mode,
        args: { hostId, word: str(word), ports: typed.ports ?? null, versions: typed.versions !== false } };
}

/** What a finished move writes: the generator's lines, or the plain layout for an action with none. */
export function recordResult(log, offer, answer, view, options = {}) {
    if (!alive(log)) return;
    const last = log.lines[log.lines.length - 1];
    const inRange = isObj(log) && SENT.get(log)?.get(sentKey(offer))?.range === true;
    writeResult(log, offer, answer, view, options);
    answered(log, offer);
    // One host of a range scan: its report without its own closing lines
    if (inRange) { const from = log.lines.indexOf(last) + 1; log.lines.splice(from, Infinity, ...log.lines.slice(from).filter(ownRangeLine)); }
    // Ctrl+C was pressed while this request was out: nothing of its answer is drawn
    if (takeStopped(log, offer)) { log.lines.splice(log.lines.indexOf(last) + 1); return; }
    // A scanner answer the server gave is paced on screen (cli-gen/reveal.js); a refusal or no reply shows at once
    if (answer && answer.success !== false) markPaced(log, log.lines.slice(log.lines.indexOf(last) + 1), offer);
}

function writeResult(log, offer, answer, view, { askMode = false, mode = null, noneFit = false } = {}) {
    const action = offer?.action;
    const gen = generatorFor(action);
    const sent = isObj(log) ? SENT.get(log)?.get(sentKey(offer)) : null;
    if (sent) SENT.get(log).delete(sentKey(offer));
    let book = null;
    try { book = answerBook(view, offer, answer); } catch (e) { book = null; }
    const at = sent?.at ?? nowMs();
    const env = {
        book, when: utcWhen(at), stamp: utcStamp(nowMs()),
        // Only a measured request has a length: nothing sent, or no clock, prints none
        seconds: sent && Number.isFinite(sent.at) && Number.isFinite(nowMs()) ? Math.max(0, (nowMs() - sent.at) / 1000) : undefined,
        networkId: sent?.networkId ?? networkFor(book, offer, view, null),
        // What the typed line asked for: its -p list, and versions (a chip or game verb always lists them)
        ports: sent?.ports ?? null,
        versions: sent ? sent.versions !== false : true,
        noneFit
    };
    const lines = gen ? gen.result(offer, answer, view, mode, env) : plainResult(offer, answer, view);
    // No reply: say what the Panels say (their notice, "The link did not answer. Try again."), from the same text constant.
    // A sweep or scan keeps its second sentence on its row in Panels: the log holds both, and `show` draws it too (the scene's `rowNotice`)
    if (answer === null && ['sweep', 'scan', 'check', 'confirm', 'use'].includes(action)) {
        const said = [[span(refusalText('no_answer'), 'bad')]];
        appendLines(log, action === 'sweep' || action === 'scan' ? [...lines, ...said] : said);
        return;
    }
    appendLines(log, lines);
    // A host the server says runs nothing: the console remembers it, so a repeat prints the report and sends nothing
    if (action === 'scan' && isObj(answer) && answer.success === false && answer.reason === 'not_needed') {
        const hostId = offer?.ids?.hostId ?? offer?.target;
        if (typeof hostId === 'string' && hostId && isObj(log)) {
            if (!EMPTY.has(log)) EMPTY.set(log, new Map());
            EMPTY.get(log).set(hostId, hostFacts(view, hostId));
        }
    }
    // Ask mode: when the server says a wrong pick has opened the finding's kind, it is said here too
    if (action === 'use' && askMode && opensKind(view, answer)) {
        const kind = kindLine(findFinding(view, parseUseTarget(offer.target)?.finding)?.finding);
        if (kind) appendLine(log, note(kind));
    }
    if (action === 'check' && Array.isArray(answer?.knackChecked)) {
        for (const id of answer.knackChecked) appendLine(log, note(glanceText(answer.knackBy?.[id])));
    }
}

// ---------------------------------------------------------------------------------------------
// Reading the view (the same reads the Panels drawing makes)
// ---------------------------------------------------------------------------------------------

const plainRows = (list) => (Array.isArray(list) ? list : []).filter(r => isObj(r) && r.id);
const ownIdOf = (v) => v?.network?.id ?? null;
const networksOf = (v) => (Array.isArray(v?.networks) ? v.networks : []).filter(isObj);
const furtherBlocks = (v) => networksOf(v).filter(b => b.id && (b.id !== ownIdOf(v) || b.route === 'down'));
const ownOpsBlock = (v) => {
    const b = networksOf(v).find(x => x.id === ownIdOf(v) && x.route !== 'down');
    return b && isOpsBlock(b) ? b : null;
};
const ownDownBlock = (v) => furtherBlocks(v).find(b => b.id === ownIdOf(v) && b.route === 'down') || null;

function allRows(view) {
    const out = [...plainRows(view?.hosts)];
    for (const b of furtherBlocks(view)) if (b.route !== 'down') out.push(...plainRows(b.hosts));
    return out;
}

// ---------------------------------------------------------------------------------------------
// Tables
// ---------------------------------------------------------------------------------------------

const cellSpans = (c) => (Array.isArray(c) ? c : [span(c)]);
const cellWidth = (c) => cellSpans(c).reduce((n, s) => n + s.text.length, 0);

/** Spans joined by one space, each its own span. */
function joinSpans(list) {
    const out = [];
    for (const s of list) {
        if (!s || s.text === '') continue;
        if (out.length) out.push(span(' '));
        out.push(s);
    }
    return out;
}

/** A table as lines: a head line, then a line per row; a cell is a string or a list of spans.
 *  Every cell but the last is one span (its value and one space) with `w`, the column's width. */
function tableLines(head, rows, indent = '') {
    const widths = head.map((h, i) => Math.max(h.length, ...rows.map(r => cellWidth(r[i] ?? ''))));
    const build = (cells, cls) => {
        const out = indent ? [{ text: ' ', w: indent.length }] : [];
        cells.forEach((c, i) => {
            if (i < cells.length - 1) {
                const text = cellSpans(c).map(s => s.text).join('');
                const cell = cls ? span(`${text} `, cls) : span(`${text} `, cellSpans(c)[0]?.cls);
                cell.w = Math.min(MAX_CELL_WIDTH, widths[i] + 2);
                out.push(cell);
            } else {
                out.push(...(cls ? [span(c, cls)] : cellSpans(c)));
            }
        });
        const kept = out.filter(s => s.text !== '');
        while (kept.length && kept[kept.length - 1].text.trim() === '') kept.pop();
        // A row whose last cell is empty must not end in the padding of the cell before it.
        if (kept.length) {
            const last = kept[kept.length - 1];
            const trimmed = last.text.replace(/\s+$/, '');
            if (trimmed !== last.text) kept[kept.length - 1] = { ...last, text: trimmed };
        }
        return kept;
    };
    return [build(head, 'head'), ...rows.map(r => build(r))];
}

// ---------------------------------------------------------------------------------------------
// Finding and service layouts
// ---------------------------------------------------------------------------------------------

/** One need as spans: its mark, then the sentence Panels show for it. */
function needSpans(need) {
    return [span(needMark(need), need.met ? 'ok' : 'bad'), span(' '), span(needLine(need), need.met ? 'ok' : undefined)];
}

/** The detail of a settled finding: the summary, its needs and the reason it is false. */
export function findingDetail(f, indent = '      ', worked = false, advisory = null) {
    const out = [];
    const summary = findingText(f, findingSummary(f), advisory);
    if (summary) out.push([span(indent), span(summary)]);
    for (const need of findingNeeds(f)) if (needLine(need) && !(need.met && worked)) out.push([span(indent), ...needSpans(need)]);
    const why = findingText(f, falseReason(f), advisory);
    if (why) out.push([span(indent), span(why, 'note')]);
    return out;
}

/** The findings list of one service: a line per finding (alias, class unless hidden, severity, status), then its detail. */
export function findingList(row, serviceName, indent = '    ', keep = () => true, view = null, shown = null, workedBy = null, tagWorked = false) {
    const out = [];
    for (const f of rowFindings(row, serviceName).filter(x => keep(x))) {
        const status = f.status === 'confirmed' || f.status === 'false' ? f.status : 'unconfirmed';
        const classText = findingClassWord(view, f, shown);
        out.push([span(indent), ...joinSpans([
            span(str(f.alias ?? ''), 'head'), classText ? span(classText) : null, f.severity ? span(severityWord(f.severity)) : null,
            span(statusWord(status), status === 'confirmed' ? 'ok' : (status === 'false' ? 'bad' : undefined)),
            isFixed(f) ? span(FIXED_TEXT, 'note') : null,
            tagWorked && workedOn(view, f, workedBy) ? span(WORKED_TAG_TEXT, 'ok') : null
        ])]);
        out.push(...findingDetail(f, `${indent}  `, !!workedOn(view, f, workedBy), view ? advisoryOf(view) : null));
    }
    return out;
}

/** What a row with no name is printed as: its address, never its row id. */
const unnamed = (view, row) => hostWord(addressBook(view || {}), view || {}, row);

/** The service table of a scanned host, with each service's findings (those `keep` takes) under the table. */
function serviceLines(row, keep = () => true, view = null, shown = null, workedBy = null, tagWorked = false) {
    const services = rowServices(row);
    if (!services.length) return [];
    const out = [[span(`  ${str(row.host || row.name || unnamed(view, row))}`, 'head')]];
    out.push(...tableLines(SERVICE_HEAD, services.map(s => [clipField(s.label), str(s.port ?? ''), clipField(s.product), clipField(s.version)]), '    '));
    for (const s of services) out.push(...findingList(row, s.name, '    ', keep, view, shown, workedBy, tagWorked));
    return out;
}

// ---------------------------------------------------------------------------------------------
// show
// ---------------------------------------------------------------------------------------------

function hostStatus(row, ds) {
    const list = [];
    if (ds.tag) list.push(span(ds.tag, 'bad'));
    if (ds.reason) list.push(span(ds.reason, 'bad'));
    if (ds.kept) list.push(span(sessionKeptText(ds.kept), 'note'));
    if (isTechniqueSession(row.session)) list.push(span(COMPROMISED_TEXT, 'bad'));
    if (row.kind === 'pc') {
        const action = hostAction(row);
        if (action === 'locked') list.push(span(HOST_LOCKED_LABEL, 'bad'));
        if (action === 'open') {
            list.push(span(openWho(row.session), 'ok'));
            const tag = tagBeside(sessionWho(row.session), row.session);
            if (tag) list.push(span(tag, 'ok'));
        }
    }
    return joinSpans(list);
}

function hostCells(row, down, withAddress = false, view = null) {
    const ds = downState(row, { inDownBlock: down });
    const label = row.kind === 'pc' || down ? (row.host || unnamed(view, row)) : (row.name || unnamed(view, row));
    const name = row.kind === 'pc' || down ? (row.name || '') : '';
    return withAddress ? [str(label), name, str(row.address ?? ''), hostStatus(row, ds)] : [str(label), name, hostStatus(row, ds)];
}

/** The range a block serves (`cli.range`), as a note span led by a space, or no span. */
function rangeSpan(block) {
    const range = str(block?.cli?.range ?? '');
    return range ? [span(` (${range})`, 'note')] : [];
}

function resourceCells(row, labels, view = null) {
    const status = resourceAction(row) === 'locked'
        ? joinSpans([span(SHARE_LOCKED_LABEL, 'bad'), span(SHARE_LOCKED_TEXT, 'note')]) : [];
    return [str(row.name || unnamed(view, row)), str(labels[row.kind] || 'Device'), str(row.host || ''), status];
}

/** The rows of one block: a heading wherever the kind changes, then a table for that run of rows. */
function rowLines(rows, down, kinds) {
    const groups = kinds.groups;
    const groupOf = (r) => groups[down ? (ICON_KINDS.includes(r.kind) ? r.kind : 'pc') : r.kind] || OTHER_GROUP;
    const ordered = displayOrder(rows);
    const out = [];
    let i = 0;
    while (i < ordered.length) {
        const group = groupOf(ordered[i]);
        let j = i;
        while (j < ordered.length && groupOf(ordered[j]) === group) j += 1;
        const run = ordered.slice(i, j);
        out.push([span(group, 'head')]);
        if (down || isHostRow(run[0])) {
            const withAddress = !down && run.some(r => str(r.address ?? '') !== '');
            out.push(...tableLines(withAddress ? HOST_ADDR_HEAD : HOST_HEAD, run.map(r => hostCells(r, down, withAddress, kinds.view)), '  '));
            for (const r of run) if (!down) out.push(...serviceLines(r, undefined, kinds.view, kinds.shown, kinds.workedBy));
        } else {
            out.push(...tableLines(RESOURCE_HEAD, run.map(r => resourceCells(r, kinds.labels, kinds.view)), '  '));
        }
        i = j;
    }
    return out;
}

function blockHeading(block) {
    const name = str(block.name || 'Network');
    if (block.route === 'down') {
        const tag = downState(block).tag;
        return joinSpans([span(name, 'head'), tag ? span(tag, 'bad') : null]);
    }
    const via = block.via;
    if (!via) return [span(name, 'head'), ...rangeSpan(block)];
    return [
        span(name, 'head'), ...rangeSpan(block), span(', through ', 'note'), span(str(via.host || via.hostId || '')),
        ...(via.locked ? [span(` (${HOST_LOCKED_LABEL})`, 'bad')] : [])
    ];
}

function blockLines(block, kinds) {
    const out = [blockHeading(block)];
    if (block.route === 'down') {
        out.push(...rowLines(plainRows(block.hosts), true, kinds));
        return out;
    }
    const rows = plainRows(block.hosts);
    if (rows.length) out.push(...rowLines(rows, false, kinds));
    else out.push(note(offersSweep(block) ? SWEEP_HINT_TEXT : NOTHING_ANSWERS_TEXT));
    return out;
}

function techniqueLines(view, scene) {
    const cards = techniqueList(view);
    if (!cards.length) return [];
    const out = [[span(TECHNIQUES_HEADING, 'head')]];
    out.push(...tableLines(TECHNIQUE_HEAD, cards.map(t => [t.name, t.worksOn]), '  '));
    for (const t of cards) {
        out.push([span(`  ${t.name}: `, 'note'), ...(t.summary ? [span(`${t.summary} `)] : []), span(`Type: use ${t.name} on <finding>`)]);
        out.push(...masteryLines(view, t.id).map(l => [span(`    ${l}`, 'note')]));
    }
    const g = scene?.lastGrant;
    if (g) out.push(joinSpans([sessionGrantText(g.host, g.who), ...accessWords(tagBeside(g.who, { access: g.access }))].map(t => span(t, 'ok'))));
    return out;
}

/**
 * The `show` listing: link lines, then the own network and each further one with its hosts,
 * services, findings and shares, then the held techniques. `scene` is the scene's own state
 * (`status`, `message`, `stale`, `hint`, `notice`, `lastGrant`, and optionally the kind tables
 * `groups` and `labels`); each is drawn only when set.
 */
export function formatListing(view, scene = {}) {
    const v = isObj(view) ? view : {};
    const s = isObj(scene) ? scene : {};
    const kinds = { groups: s.groups || KIND_GROUPS, labels: s.labels || KIND_LABELS, view: v, shown: s.kindShown, workedBy: s.workedBy };
    const out = [];
    if (s.status) out.push(note(s.status));
    if (s.message) out.push(note(s.message));
    if (v.responding === false) out.push([span(downState(v).reason || '', 'bad')]);
    if (s.stale) out.push(note(STALE_TEXT));
    if (s.hint) out.push(note(s.hint));
    const rows = plainRows(v.hosts);
    if (v.responding !== false && !(rows.length === 0 && ownDownBlock(v))) {
        const ownOps = ownOpsBlock(v);
        out.push([span(OWN_HEADING, 'head'), ...rangeSpan(ownOps)]);
        if (rows.length) out.push(...rowLines(rows, false, kinds));
        else out.push(note(offersSweep(ownOps) ? SWEEP_HINT_TEXT : NOTHING_ANSWERS_TEXT));
    }
    for (const b of furtherBlocks(v)) out.push(...blockLines(b, kinds));
    out.push(...techniqueLines(v, s));
    if (s.notice) out.push(note(s.notice));
    if (s.rowNotice) out.push(note(s.rowNotice));
    if (s.unplugNotice) out.push(note(s.unplugNotice));
    return out;
}

export const EARLIER_TEXT = 'Earlier output: what you had already found before this console.';
// After the earlier output, only when sessions are open (a reload keeps them): how many, and where to see them
export const SESSIONS_OPEN_TEXT = 'Sessions still open: <n>. In msfconsole, sessions lists them.';

// The log key to the number of the session whose shell a console on that log is in (network-view-terminal.js says so on
// entering and leaving), for the life of the page: a console that reopens straight into a shell is told here
const SHELL_OF_LOG = new Map();

/** Which session's shell a console on log `key` is in: a whole number, or null when it is at a prompt. */
export function markShell(key, number) {
    if (typeof key !== 'string') return;
    if (Number.isInteger(number)) SHELL_OF_LOG.set(key, number);
    else SHELL_OF_LOG.delete(key);
}

/**
 * A console that has said nothing yet gets what the player already knows: the scanned hosts and their confirmed
 * findings, under a line marking it as earlier. Does nothing once the log holds anything but the opening line.
 * A finding that worked (this window's `workedBy`, else the view's) carries the panel's WORKED tag.
 * The open sessions are counted unless the console reopens straight into the shell of the only one.
 */
export function recordEarlier(log, view, workedBy = null) {
    if (!alive(log) || log.lines.length !== 1) return;
    const v = isObj(view) ? view : {};
    const rows = [...plainRows(v.hosts), ...furtherBlocks(v).flatMap(b => plainRows(b.hosts))];
    const lines = rows.flatMap(row => serviceLines(row, f => f.status === 'confirmed', v, null, workedBy, true));
    if (lines.length) appendLines(log, [note(EARLIER_TEXT), ...lines]);
    let sessions = [];
    try { sessions = numberedSessions(v); } catch (e) { sessions = []; }
    const open = sessions.length;
    const inShell = SHELL_OF_LOG.get(log.footholdId);
    const onlyOneInShell = open === 1 && sessions[0].number === inShell && !sessions[0].kept;
    if (open > 0 && !onlyOneInShell) appendLines(log, [note(SESSIONS_OPEN_TEXT.replace('<n>', () => String(open)))]);
}

/** The Look layout: the resource's name, then its observations (or the notice the scene holds). */
export function lookLines(row, notice = '') {
    const text = notice || (typeof row?.observations === 'string' && row.observations ? row.observations : NOTHING_MORE_TEXT);
    const out = [];
    if (row?.name) out.push([span(str(row.name), 'head')]);
    out.push(note(text));
    return out;
}

// ---------------------------------------------------------------------------------------------
// Repeats: a sweep, scan or check of what the view already holds is printed again from it, nothing sent
// ---------------------------------------------------------------------------------------------

/** How long a repeat "took": the scanner always prints a time, and a repeat has no request to measure. */
function repeatSeconds() {
    const now = nowMs();
    return Number.isFinite(now) ? 0.2 + (Math.abs(Math.floor(now)) % 41) / 100 : undefined;
}

/** The scanner's start line, timed now (a range scan's one). */
export function startedNow(view) {
    return scanner.started(null, view, null, { when: utcWhen(nowMs()) });
}

/** The start line and the report for a repeat, built as recordSent and recordResult build the first one. */
function repeatLines(offer, answer, view, word, typed = {}) {
    let book = null;
    try { book = answerBook(view, offer, answer); } catch (e) { book = null; }
    const env = {
        book, when: utcWhen(nowMs()), seconds: repeatSeconds(), networkId: networkFor(book, offer, view, word),
        ports: typeof typed.ports === 'string' && typed.ports !== '' ? typed.ports : null, versions: typed.versions !== false
    };
    return [...scanner.started(offer, view, null, env), ...scanner.result(offer, answer, view, null, env)];
}

/** A sweep listing for a block already swept (`sweep <network>` with no Sweep on offer): the sweep's own report again. */
export function sweepListed(block, view) {
    const b = isObj(block) ? block : {};
    const inner = isObj(b.block) ? b.block : b;
    const networkId = b.networkId ?? inner.id;
    const rows = Array.isArray(b.rows) ? b.rows : plainRows(inner.hosts);
    const offer = { action: 'sweep', target: networkId, ids: { networkId } };
    return repeatLines(offer, { success: true, network: { id: networkId, swept: true, hosts: rows } }, view, null);
}

/** A scanned host scanned again: its scan report from the row, with the typed -p list and version choice. */
export function scanListed(args, view) {
    const a = isObj(args) ? args : {};
    const row = allRows(view).find(r => r.id === a.hostId);
    if (!row) return [[span(REQUEST_FAILED_TEXT, 'bad')]];
    const offer = { action: 'scan', target: row.id, ids: { hostId: row.id } };
    return repeatLines(offer, { success: true, host: row }, view, str(a.word), a);
}

/** A host known to run nothing, scanned again: the all-closed report and our note, as the first time. */
export function scanEmpty(args, view) {
    const a = isObj(args) ? args : {};
    if (typeof a.hostId !== 'string' || !a.hostId) return [[span(REQUEST_FAILED_TEXT, 'bad')]];
    const offer = { action: 'scan', target: a.hostId, ids: { hostId: a.hostId } };
    return repeatLines(offer, { success: false, reason: 'not_needed' }, view, str(a.word), a);
}

/** The lines a grammar `local` result prints: `result` is `{ name, args }`; `mode` the mode after the line. */
export function localLines(result, view, mode, scene = {}) {
    // An option that was dropped says so above what the command prints
    const notes = (Array.isArray(result?.notes) ? result.notes : []).map(n => [span(n, 'note')]);
    const lines = commandLines(result, view, mode, scene);
    return notes.length && result.kind === 'local' ? [...notes, ...lines] : lines;
}

function commandLines(result, view, mode, scene) {
    const name = result?.name;
    const args = isObj(result?.args) ? result.args : {};
    const inMode = { ...(isObj(mode) ? mode : {}), module: args.findingId ?? mode?.module ?? null, technique: args.attackId ?? mode?.technique ?? null };
    switch (name) {
        case 'help': {
            const page = helpPageFor(args.verb ?? null, mode);
            if (page && /^(db_)?nmap$/.test(args.verb ?? '') && !args.full) return [...page.slice(0, NMAP_HELP_SHOWN), note(NMAP_HELP_MORE)];
            if (page) return page;
            const lines = helpFor(args.verb ?? null, mode);
            return lines.map((t, i) => (i === 0 && !args.verb ? [span(t, 'head')] : [span(t)]));
        }
        case 'show': return formatListing(view, scene);
        case 'msfconsole': return args.quiet ? [] : framework.banner(view);
        case 'echo': return [[span(typeof args.text === 'string' ? args.text : '')]];
        case 'msf.search': return framework.search(view, args.word ?? '');
        case 'msf.use': return [
            ...(str(args.module).startsWith('exploit/') ? [[span(PAYLOAD_TEXT.replace('<payload>', () => DEFAULT_PAYLOAD))]] : []),
            ...messageLines(args.then)
        ];
        case 'msf.jobs': return framework.jobs();
        case 'msf.version': return framework.version();
        // `info <n>` on a module other than the selected one: its own defaults, not the selected module's settings
        // (a shared path's: RHOSTS unset, as `use <n>` loads it)
        case 'msf.info': return framework.info(view, args.other ? { ...inMode, opts: args.unset ? { RHOSTS: '' } : {}, session: null } : inMode);
        case 'msf.options': return framework.showOptions(view, inMode);
        case 'msf.sessions': return framework.sessions(view);
        case 'msf.route': return route(view, args.words);
        case 'msf.hosts': return framework.hosts(view, { ...args, game: listedGame() });
        case 'msf.services': return framework.services(view, { ...args, game: listedGame() });
        case 'msf.vulns': return framework.vulns(view);
        // The store is read by the renderer (network-view-terminal.js); this is the line while it is out
        case 'msf.creds': return framework.credsLoading();
        case 'msf.set': return [[span(SET_TEXT.replace('<name>', () => str(args.name)).replace('<value>', () => str(args.value)))], ...messageLines(args.then)];
        case 'msf.unset': return [[span(UNSET_TEXT.replace('<name>', () => str(args.name)))], ...(args.note ? [note(str(args.note))] : [])];
        case 'msf.setUnused': return [
            ...(args.warning ? [[span(str(args.warning))]] : []),
            [span(SET_TEXT.replace('<name>', () => str(args.name)).replace('<value>', () => str(args.value)))],
            ...(args.note ? [note(str(args.note))] : [])
        ];
        case 'sweep.listed': return sweepListed(args, view);
        case 'scan.listed': return scanListed(args, view);
        case 'scan.empty': return scanEmpty(args, view);
        // A finding checked again: the answer the view already holds, in the first check's words (nothing sent)
        case 'check.again': return typeof args.findingId === 'string' && args.findingId
            ? framework.result({ action: 'confirm', ids: { findingId: args.findingId } }, { success: true }, view, mode, { workedBy: scene?.workedBy ?? null })
            : [[span(REQUEST_FAILED_TEXT, 'bad')]];
        // nmap's own refusal of a line it can't run (nothing sent), with the start and done times a real run prints
        case 'nmap.error': return scanner.refusedLine(str(args.kind), args, { when: utcWhen(nowMs()), seconds: repeatSeconds() });
        case 'nmap.exec': return [[span(`[*] exec: ${str(args.line)}`)], [span('')]];
        default: return [];
    }
}
