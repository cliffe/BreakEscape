/**
 * Mythos reads unread mail on a machine or an account already broken into (POST mythos/read).
 * Only where the mission sets `networkView.assistant.people`; a host needs the role's machines side, an
 * account its people side (mythosUses), as the server checks.
 *
 *   quoteMail({ host } | { account })       Promise of { count, cost, messages, afford } or null when refused
 *                                            (or people off, or the wrong side: then nothing is sent)
 *   mailQuestion(quote, name, { account })  the yes/no question, or the "Nothing unread" line when count is 0
 *   runMail(source, quote, name, { onDone }) reads one message at a time in a strip in a fixed box on the page
 *                                            (it blocks nothing); resolves to the run's state, or null when it
 *                                            could not start (people off, wrong side, another run on)
 *   mailWaiting(host)                       unread messages on that machine, from what the page holds;
 *                                            at least 1, or what the last quote said, for a box not loaded yet.
 *                                            A PC the page knows nothing about (the server leaves a sign-in PC's
 *                                            contents out) is asked about in the background with the free quote:
 *                                            0 until it answers, then 'mythos-mail-known' fires on window.
 *                                            Ask only for a machine the player holds
 *   mailUnloaded(host)                      true when only the server can say what is unread there
 *   mailLookedByMythos()                    the Set of message ids Mythos has read in this game
 *   mythosBusy()                            true while any Mythos run is on (this one, a machine run, a person run)
 *
 * Every message is treated the same: the same price, pace and line whether or not it holds a clue. The page
 * never knows, stores or shows whether a note is right. Tokens go only on `charged: true`.
 */

import { assistantSettings, tokensText, fillLine } from '../minigames/network-view/mythos.js';
import { assistantWallet, closeFinishedMail } from '../minigames/network-view/hail-runner.js';
import { resolveAccounts } from '../minigames/mail-client/mail-data.js';
import { mythosUses, markRunning, clearRunning } from './mythos-run.js';
import { buildStrip, fileHearsayFacts, hearsayTaught, markHearsayTaught, possessive, PEOPLE_PACE, HEARSAY_TEACH } from './mythos-people.js';

export { closeFinishedMail };
export const MAIL_COSTS = Object.freeze({ message: 100, maxMessages: 8 });
/** The run's pace (tests set it to 0). lineMs: each line stays this long. The finished strip stays until the
 *  player presses its X or starts another Mythos run. The answer wait is PEOPLE_PACE.answerMs, as mythosClue's. */
export const MAILBOX_PACE = { lineMs: 1000, noneMs: 300000, refusedMs: 60000, askMs: 10000, retryMs: 30000 };
/**
 * host -> { ids, at, sig, none }: the last quote's message ids, for a machine whose mail the page does not hold.
 * `none`: the server refused (no mailbox there, or no session just now). `sig`: the accounts usable when it answered.
 */
const QUOTED = new Map();
/** Background quotes: the hosts being asked about, and host -> the earliest time to ask again. */
const ASKING = new Set();
const NEXT_ASK = new Map();
/** Message ids whose answer was lost twice -> their source; and those a later quote showed the server had read. */
const LOST = new Map();
const TAKEN = new Set();
/** Lines of the offer that mailQuestion does not word. {name} is the setting's name. */
export const MAIL_LINES = Object.freeze({
    busy: '{name} is still working. Stop it first, or wait.'
});

const win = () => (typeof window !== 'undefined' ? window : null);
const listOf = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const settings = () => assistantSettings(win()?.gameScenario?.networkView?.assistant);
const mailConfig = () => win()?.gameScenario?.social?.mailClient || {};
const globalsNow = () => win()?.gameState?.globalVariables || {};
const messagesWord = (n) => (n === 1 ? '1 message' : `${n} messages`);

const sourceKey = (s) => (s.host ? `h:${s.host}` : `a:${s.account}`);
/** { host } or { account }, exactly one, a short string; else null. */
function sourceOf(src) {
    if (!isObj(src)) return null;
    const ok = (v) => typeof v === 'string' && v.length > 0 && v.length <= 200;
    if (ok(src.host) && src.account === undefined) return { host: src.host };
    if (ok(src.account) && src.host === undefined) return { account: src.account };
    return null;
}

/** People on, and the role may cast at this side. */
function sideOk(src) {
    const s = sourceOf(src);
    if (!s || !settings()) return false;
    const uses = mythosUses();
    if (!uses) return false;
    return uses.includes(s.host ? 'machines' : 'people');
}

async function flush() {
    try { await win()?.stateSync?.syncConfirmed?.(); } catch (e) { /* the server reads what it has */ }
}

const api = () => win()?.ApiClient || win()?.APIClient || null;

// ── the fold marks (the mail program reads the same key: every message read is marked, clue or not) ──
const gameId = () => win()?.breakEscapeConfig?.gameId || '';
const lookedKey = () => `mythos-looked:${gameId()}:mail`;
function memorySet() {
    const w = win();
    if (!w) return new Set();
    if (!(w.__mythosMailLooked instanceof Set) || w.__mythosMailLookedKey !== lookedKey()) {
        w.__mythosMailLooked = new Set();
        w.__mythosMailLookedKey = lookedKey();
    }
    return w.__mythosMailLooked;
}

/** The ids of every message Mythos has read in this game (localStorage plus this page's copy). */
export function mailLookedByMythos() {
    const out = new Set(memorySet());
    try {
        const raw = gameId() ? win()?.localStorage?.getItem(lookedKey()) : null;
        const list = raw ? JSON.parse(raw) : [];
        if (Array.isArray(list)) for (const id of list) if (typeof id === 'string') out.add(id);
    } catch (e) { /* a bad or blocked store: this page's copy */ }
    return out;
}

function markLooked(message) {
    memorySet().add(message);
    const all = mailLookedByMythos();
    all.add(message);
    try { if (gameId()) win()?.localStorage?.setItem(lookedKey(), JSON.stringify([...all])); } catch (e) { /* storage full or blocked */ }
    try {
        const w = win();
        const Ev = w?.CustomEvent;
        if (typeof Ev === 'function') w.dispatchEvent(new Ev('mythos-mail-read', { detail: { message } }));
    } catch (e) { /* no listener needed */ }
}

// ── one Mythos run at a time ──
let RUNNING = false;

/** Is any Mythos run on now: a mail run, a machine run in the network view, or a person run's strip? */
export function mythosBusy() {
    if (RUNNING) return true;
    const w = win();
    const mg = w?.MinigameFramework?.currentMinigame;
    if (mg?.hail?.running || mg?.running === true) return true;
    const doc = w?.document;
    const strips = doc?.querySelectorAll ? [...doc.querySelectorAll('[data-mythos-strip]')] : [];
    // A strip still offering Stop is a run still going
    return strips.some((s) => s.isConnected && [...s.querySelectorAll('.ob-mythos-stop')].some((b) => !b.hidden));
}

// ── the quote and the question ──

/** Ask what reading this machine's or account's unread mail costs. Sends nothing when people is off or the side is wrong. */
export async function quoteMail(src) {
    const s = sourceOf(src);
    if (!s || !sideOk(s) || typeof api()?.mythosRead !== 'function') return null;
    await flush();
    const held = mailHeld();
    let res;
    try {
        res = await withTimeout((signal) => api().mythosRead(s, { signal }));
    } catch (e) {
        return null;
    }
    if (s.host && isObj(res) && res.read === false && unknownHost(s.host)) {
        QUOTED.set(s.host, { ids: [], at: Date.now(), sig: accountsSig(), none: true });
    }
    if (!isObj(res) || !Number.isInteger(res.count) || res.count < 0 || !Array.isArray(res.messages)) return null;
    const messages = res.messages.filter((m) => typeof m === 'string' && m).slice(0, MAIL_COSTS.maxMessages);
    const count = res.count;
    const cost = Number.isFinite(res.cost) ? res.cost : count * MAIL_COSTS.message;
    const left = assistantWallet(settings()).left();
    const afford = Math.max(0, Math.min(messages.length, Math.floor(left / MAIL_COSTS.message)));
    // The whole list is here and a lost message is not on it: the server did read it. It stops counting as
    // waiting, but it isn't marked as read by Mythos, because its answer never reached the casebook
    if (count <= messages.length) {
        for (const [id, from] of LOST) if (from === sourceKey(s) && !messages.includes(id)) { LOST.delete(id); TAKEN.add(id); }
    }
    if (s.host) QUOTED.set(s.host, { ids: messages, at: Date.now(), sig: accountsSig(), held, none: false });
    return { count, cost, messages, afford, ...s };
}

/** The question for the game's yes/no, or the "Nothing unread" line for a count of 0. `name`: the machine, or the person for an account. */
export function mailQuestion(quote, name) {
    const nm = typeof name === 'string' && name.trim() ? name.trim().slice(0, 60) : 'it';
    const account = typeof quote?.account === 'string';
    const count = Number.isInteger(quote?.count) ? quote.count : 0;
    if (count === 0) return account ? `Nothing unread in ${possessive(nm)} mail. Nothing spent.` : `Nothing unread on ${nm}. Nothing spent.`;
    const cost = `${tokensText(Number.isFinite(quote.cost) ? quote.cost : count * MAIL_COSTS.message)} tokens`;
    const head = account ? `Read ${possessive(nm)} unread mail?` : `Read the unread mail on ${nm}?`;
    const afford = Number.isInteger(quote.afford) ? quote.afford : count;
    // None affordable is said as a line, with no answer to pick, so it isn't worded as a question
    if (afford === 0) return `Not enough tokens to read the unread mail ${account ? `in ${possessive(nm)} mailbox` : `on ${nm}`}. Each message costs ${tokensText(MAIL_COSTS.message)}. Nothing spent.`;
    const short = afford < count ? ` You can afford ${afford === 0 ? 'none' : afford}.` : '';
    return `${head} ${messagesWord(count)}, ${cost}.${short}`;
}

// ── the count for the button and the glow, from the page alone ──

const allObjects = () => Object.values(win()?.rooms || {}).flatMap((r) => Object.values(r?.objects || {}))
    .map((o) => o?.scenarioData).filter(isObj);

const objectOf = (host) => allObjects().find((o) => o.networkHost === host) || allObjects().find((o) => o.id === host);

/** The mailboxes a machine's mail devices give now, as the server works them out. */
function mailboxesOn(host) {
    const d = objectOf(host);
    if (!d) return [];
    const config = mailConfig();
    const g = globalsNow();
    if (typeof d.mythosReads === 'string' && d.mythosReads) {
        return resolveAccounts(config, null, g).some((a) => a.mailbox === d.mythosReads) ? [d.mythosReads] : [];
    }
    const devices = [d, ...listOf(d.contents)].filter((x) => x.type === 'mail_terminal' || x.laptopApp?.kind === 'mail');
    const boxes = new Set();
    for (const dev of devices) {
        const ids = dev.minigameData?.accountIds;
        // A device that lists no account gives Mythos nothing on the server (resolveAccounts would give all)
        if (!Array.isArray(ids) || !ids.length) continue;
        for (const a of resolveAccounts(config, ids, g)) boxes.add(a.mailbox);
    }
    return [...boxes];
}

// ── a PC whose mail devices the page does not hold: the free quote says ──

/** The page finds no mailbox on it and can't rule one out: its room isn't loaded, or it is a sign-in PC (sent without contents). */
function unknownHost(host) {
    if (mailboxesOn(host).length) return false;
    const d = objectOf(host);
    return !d || d.lockType === 'login';
}

/** The accounts usable now: one opening may put mail on a PC that had none. */
const accountsSig = () => resolveAccounts(mailConfig(), null, globalsNow()).map((a) => a.id).join('|');

/** How many messages the page holds: a delivery since a "nothing unread" answer makes that answer old. */
const mailHeld = () => Object.values(win()?.mailState?.mailboxes || {}).reduce((n, b) => n + listOf(b?.messages).length, 0);

/** The quoted messages still unread: not read by Mythos since, nor by the player. */
function quotedLeft(quoted) {
    const looked = mailLookedByMythos();
    const boxes = Object.values(win()?.mailState?.mailboxes || {});
    const opened = (id) => boxes.some((b) => listOf(b?.messages).some((m) => m.id === id && m.read === true));
    return quoted.ids.filter((id) => !looked.has(id) && !TAKEN.has(id) && !opened(id)).length;
}

/** The last answer for an unknown host while it still holds, or null. */
function knownAnswer(host) {
    const q = QUOTED.get(host);
    if (!q || q.sig !== accountsSig() || Date.now() - q.at >= (q.none ? MAILBOX_PACE.refusedMs : MAILBOX_PACE.noneMs)) return null;
    if (!q.none && !q.ids.length && q.held !== mailHeld()) return null;
    // Every quoted message done: there may be more than one quote holds
    return q.ids.length && !quotedLeft(q) ? null : q;
}

/** Ask about an unknown host in the background: one request at a time each, spaced out, never during a run. */
function askLater(host) {
    if (RUNNING || ASKING.has(host) || Date.now() < (NEXT_ASK.get(host) || 0)) return;
    ASKING.add(host);
    NEXT_ASK.set(host, Date.now() + MAILBOX_PACE.askMs);
    quoteMail({ host }).then(() => {
        ASKING.delete(host);
        if (!knownAnswer(host)) { NEXT_ASK.set(host, Date.now() + MAILBOX_PACE.retryMs); return; }
        const w = win();
        if (typeof w?.CustomEvent === 'function') w.dispatchEvent(new w.CustomEvent('mythos-mail-known', { detail: { host } }));
    }).catch(() => { ASKING.delete(host); });
}

/**
 * The machine's mailboxes whose mail is not on the page: a found account with no seed yet. The same test as
 * the mail program's _loadFoundMail (it fetches them when it opens). An account still locked is not listed.
 */
function notLoaded(boxes) {
    const config = mailConfig();
    const seeds = listOf(config.seededMessages);
    return listOf(config.accounts).filter((a) => a.kind === 'found' && typeof a.unlockedBy === 'string' && a.unlockedBy
        && boxes.has(a.mailbox || a.id) && !seeds.some((m) => m.mailbox === (a.mailbox || a.id)));
}

/** True when what this machine holds unread can only be learnt from the server. No request. */
export function mailUnloaded(host) {
    if (!sideOk({ host })) return false;
    if (unknownHost(host)) return !knownAnswer(host);
    return notLoaded(new Set(mailboxesOn(host))).length > 0;
}

function recordOf(box, id) {
    const msgs = win()?.mailState?.mailboxes?.[box]?.messages;
    return Array.isArray(msgs) ? msgs.find((m) => m?.id === id) || null : null;
}

/** True when the machine is known to have a mail device giving a usable account now (people on, machines side). No request. */
export function mailDevice(host) {
    if (!sideOk({ host })) return false;
    if (unknownHost(host)) return knownAnswer(host)?.none === false;
    return mailboxesOn(host).length > 0;
}

/** Unread messages on a machine by the mail program's own rule, less those Mythos read. 0 where people is off or the side is wrong. */
export function mailWaiting(host) {
    if (!sideOk({ host })) return 0;
    if (unknownHost(host)) {
        if (!knownAnswer(host)) askLater(host);
        const q = QUOTED.get(host);
        return q ? quotedLeft(q) : 0;
    }
    const boxes = new Set(mailboxesOn(host));
    if (!boxes.size) return 0;
    const looked = mailLookedByMythos();
    let n = 0;
    for (const seed of listOf(mailConfig().seededMessages)) {
        if (!boxes.has(seed.mailbox) || seed.folder === 'sent' || typeof seed.id !== 'string') continue;
        const rec = recordOf(seed.mailbox, seed.id);
        if (seed.deliverAt && !rec) continue;
        const read = rec ? rec.read === true : seed.unread !== true;
        if (!read && !looked.has(seed.id) && !TAKEN.has(seed.id)) n += 1;
    }
    if (!notLoaded(boxes).length) return n;
    // A box the page does not hold: go by the last quote's ids that are not on the page
    const quoted = QUOTED.get(host);
    if (!quoted) return Math.max(n, 1);
    const seeded = new Set(listOf(mailConfig().seededMessages).map((m) => m.id));
    const extra = quoted.ids.filter((id) => !seeded.has(id) && !looked.has(id)).length;
    if (extra) return n + extra;
    // "None" holds for a short while only: timed mail may arrive
    return quoted.held === mailHeld() && Date.now() - quoted.at < MAILBOX_PACE.noneMs ? n : Math.max(n, 1);
}

/** The subject the page holds for a message, or null. */
function subjectOf(id) {
    for (const box of Object.values(win()?.mailState?.mailboxes || {})) {
        const m = listOf(box?.messages).find((x) => x.id === id);
        if (typeof m?.subject === 'string' && m.subject.trim()) return m.subject.trim().slice(0, 120);
    }
    const seed = listOf(mailConfig().seededMessages).find((x) => x.id === id);
    if (typeof seed?.subject === 'string' && seed.subject.trim()) return seed.subject.trim().slice(0, 120);
    return null;
}

// ── the run ──

const LATE = Symbol('late');
async function withTimeout(call) {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    let timer = null;
    const late = new Promise((resolve) => { timer = setTimeout(() => { controller?.abort(); resolve(LATE); }, PEOPLE_PACE.answerMs); });
    try {
        const res = await Promise.race([call(controller?.signal), late]);
        if (res === LATE) throw Object.assign(new Error('late'), { late: true });
        return res;
    } finally {
        clearTimeout(timer);
    }
}

/** One read: { res } | { lost } (no answer: ask once more) | { gone } (410) | { res: null } (refused). */
async function askRead(src, id) {
    try {
        return { res: await withTimeout((signal) => api().mythosRead({ ...src, message: id }, { signal })) };
    } catch (e) {
        if (e?.status === 410) return { gone: true };
        if (Number.isInteger(e?.status)) return { res: null };
        return { lost: true };
    }
}

const BOX_TOP = 'calc(8px + env(safe-area-inset-top, 0px))';
/** Controls at the top of the screen the box must not cover: a minigame's X, the network view's Unplug and Console, music, VM, menu, objectives pill. */
const TOP_CONTROLS = '#minigame-close, .nv-title-unplug, .network-view-skin-switch, #music-widget-btn-anchor, .vm-controls-hud-btn, #hud-menu-button, #objectives-panel';
/** The network view's way back on an upright phone ("Back to map"): the box always starts below it, cap or no cap. */
const WAY_BACK = '.nv-back';

/** 8px under the lowest control the box would overlap, never lower than 30% of the screen (the way back apart). Unmeasured: BOX_TOP. */
function placeBox(doc, box) {
    const w = doc.defaultView;
    if (!w) return;
    const width = w.innerWidth;
    const limit = w.innerHeight * 0.3;
    const own = box.getBoundingClientRect();
    const left = own.width > 0 ? own.left : Math.max(8, (width - 640) / 2);
    const right = own.width > 0 ? own.right : width - left;
    const lowest = (selector, maxTop) => {
        let low = 0;
        for (const el of doc.querySelectorAll(selector)) {
            const r = el.getBoundingClientRect();
            if (!(r.width > 0 && r.height > 0) || r.top >= maxTop || r.right <= left || r.left >= right) continue;
            if (w.getComputedStyle(el).visibility === 'hidden') continue;
            low = Math.max(low, r.bottom);
        }
        return low;
    };
    const low = lowest(TOP_CONTROLS, limit);
    const back = lowest(WAY_BACK, w.innerHeight / 2);
    const top = Math.max(low ? Math.min(low + 8, limit) : 0, back ? back + 4 : 0);
    box.style.top = top ? `${Math.round(top)}px` : BOX_TOP;
    w.hudLanesRelayout?.(); // messages start under the box (ui/hud-lanes.js measures it)
}

/**
 * The fixed box the strip sits in: near the top of the page, below its controls, narrow on a phone either way
 * up. Its layout is in osint-browser-minigame.css: a long line scrolls by itself, the buttons never do.
 * box.__place() measures again; box.__gone() takes it and its listeners away.
 */
function mountBox(doc) {
    const box = doc.createElement('div');
    box.className = 'mythos-mailbox-box';
    box.setAttribute('data-mythos-mailbox', '');
    Object.assign(box.style, {
        position: 'fixed',
        top: BOX_TOP,
        left: 'calc(8px + env(safe-area-inset-left, 0px))',
        right: 'calc(8px + env(safe-area-inset-right, 0px))',
        margin: '0 auto',
        maxWidth: '640px',
        zIndex: '2000', // over minigames (1500), under toasts (2001)
        background: '#1a1a22',
        border: '2px solid #ffcc44',
        borderRadius: '0',
        boxSizing: 'border-box',
        fontFamily: "'GNF', monospace",
        fontSize: '16px',
        color: '#ffffff'
    });
    doc.body.appendChild(box);
    const w = doc.defaultView;
    box.__place = () => { try { placeBox(doc, box); } catch (e) { /* the box stays where it was */ } };
    const events = ['resize', 'orientationchange'];
    for (const type of events) w?.addEventListener(type, box.__place);
    // A press can bring the way back up or take it away (a machine chosen, or left): measure again once it has drawn
    const pressed = () => w?.setTimeout(() => { if (box.isConnected) box.__place(); }, 50);
    doc.addEventListener('click', pressed, true);
    box.__gone = () => {
        for (const type of events) w?.removeEventListener(type, box.__place);
        doc.removeEventListener('click', pressed, true);
        box.remove();
        w?.hudLanesRelayout?.();
    };
    box.__place();
    return box;
}

/**
 * Read the quoted messages one at a time. `src`: { host } or { account }; `quote`: quoteMail's answer; `name`:
 * the machine's name, or the person's for an account. Resolves to { read, notes, spent, passed, ended, line }.
 */
export async function runMail(src, quote, name, { onDone } = {}) {
    const s = sourceOf(src);
    const w = win();
    if (!s || !sideOk(s) || !isObj(quote) || !w?.document?.body || typeof api()?.mythosRead !== 'function') return null;
    if (mythosBusy()) return null;
    closeFinishedMail(w.document);
    RUNNING = true;
    const st = settings();
    const wallet = assistantWallet(st);
    const nm = typeof name === 'string' && name.trim() ? name.trim().slice(0, 60) : 'it';
    const where = s.account ? `in ${possessive(nm)} mail` : `on ${nm}`;
    const ids = (Array.isArray(quote.messages) ? quote.messages : []).filter((m) => typeof m === 'string' && m).slice(0, MAIL_COSTS.maxMessages);
    const total = Number.isInteger(quote.count) ? Math.max(quote.count, ids.length) : ids.length;
    const state = { read: 0, notes: 0, spent: 0, passed: 0, ended: null, line: '', skipped: false };

    let stopped = false;
    let skipping = false;
    const doc = w.document;
    const box = mountBox(doc);
    const strip = buildStrip(doc, st, {
        onStop: () => { stopped = true; },
        onSkip: () => { skipping = true; state.skipped = true; }
    });
    box.appendChild(strip.root);
    const lineEl = strip.root.querySelector('.ob-mythos-line');
    const show = (text) => { state.line = text; strip.say(text); strip.money(state.spent, wallet.left()); lineEl.scrollTop = 0; box.__place(); };
    const wait = async (ms) => {
        const until = Date.now() + ms;
        while (!stopped && !skipping && Date.now() < until) {
            await new Promise((r) => setTimeout(r, Math.min(PEOPLE_PACE.sliceMs || 50, Math.max(0, until - Date.now()))));
        }
    };
    let teach = false;
    const close = () => { box.__gone(); };
    const finish = (ended, text) => {
        state.ended = ended;
        if (text !== null) {
            show(teach ? `${text} ${HEARSAY_TEACH}` : text);
            if (teach) markHearsayTaught(st);
        }
        strip.done();
        RUNNING = false;
        clearRunning(st);
        if (text === null) close();
        else {
            const x = doc.createElement('button');
            x.type = 'button';
            x.className = 'minigame-close-button mythos-mailbox-close'; // the small square X other windows use
            x.textContent = '\u00d7';
            x.setAttribute('aria-label', 'Close');
            x.addEventListener('click', (e) => { e.preventDefault?.(); close(); });
            strip.root.querySelector('.ob-mythos-buttons')?.appendChild(x);
            box.classList.add('mythos-mailbox-box--done'); // the X goes top right
            box.__place(); // Skip and Stop have gone and X has come: another height
        }
        try { onDone?.(state); } catch (e) { /* the caller's own trouble */ }
        return state;
    };
    const unreadLeft = () => Math.max(0, total - state.read);
    const leftTail = () => (unreadLeft() ? ` ${messagesWord(unreadLeft())} left unread.` : '');

    markRunning(st, 'mailbox', nm);
    show(`Reading the unread mail ${where}.`);
    try {
        for (const id of ids) {
            if (stopped) break;
            await flush();
            if (wallet.left() < MAIL_COSTS.message) {
                return finish('tokens', `Not enough tokens for the next message (${tokensText(MAIL_COSTS.message)} tokens). Read ${messagesWord(state.read)} ${where}.${leftTail()}`);
            }
            const subject = subjectOf(id);
            show(subject ? `Reading: ${subject}` : 'Reading a message.');
            if (!skipping) await wait(MAILBOX_PACE.lineMs);
            if (stopped) break; // not asked for: not charged
            let got = await askRead(s, id);
            if (got.lost && !stopped) got = await askRead(s, id);
            // Lost twice: the server may have read it, so what was quoted can no longer be trusted
            if (got.lost) LOST.set(id, sourceKey(s));
            if (got.lost && s.host) { QUOTED.delete(s.host); NEXT_ASK.delete(s.host); }
            if (got.gone) return finish('gone', null);
            const res = got.res;
            if (!isObj(res) || res.read !== true || res.message !== id) { state.passed += 1; continue; }
            if (res.charged === true) { wallet.charge(MAIL_COSTS.message); state.spent += MAIL_COSTS.message; }
            state.read += 1;
            markLooked(id);
            const note = await fileHearsayFacts(w, res.facts);
            if (note) {
                // Those the line names: a filing that threw part-way names fewer
                state.notes += Object.values(res.facts).filter((e) => note.includes(e.text)).length;
                if (!hearsayTaught(st)) teach = true;
                if (teach && !skipping && !stopped) {
                    show(`${note} ${HEARSAY_TEACH}`);
                    await wait(PEOPLE_PACE.teachMs ?? MAILBOX_PACE.lineMs);
                    if (!stopped && !skipping) { markHearsayTaught(st); teach = false; }
                } else show(note);
            } else show('Nothing for the case in that one.');
            if (!skipping) await wait(MAILBOX_PACE.lineMs);
        }
        if (stopped) return finish('stopped', `Stopped. Read ${messagesWord(state.read)} ${where}.${leftTail()}`);
        const notes = state.notes === 1 ? '1 note for the casebook.' : state.notes ? `${state.notes} notes for the casebook.` : 'Nothing for the case.';
        const them = state.passed === 1 ? 'it' : 'them';
        const passed = state.passed ? ` ${st.name} could not read ${messagesWord(state.passed)}: nothing spent on ${them}.` : '';
        return finish('done', `Read ${messagesWord(state.read)} ${where}. ${notes}${passed}${leftTail()}`);
    } catch (e) {
        console.warn('Mythos: the mail run stopped', e);
        return finish('failed', `Stopped. Read ${messagesWord(state.read)} ${where}.${leftTail()}`);
    }
}

/** The busy line, said in the game's usual way. True when a run is on (the line was said). */
export function sayBusy() {
    if (!mythosBusy()) return false;
    const w = win();
    const name = settings()?.name;
    if (name) w?.gameAlert?.(MAIL_LINES.busy.split('{name}').join(name), 'info', name, 4000);
    return true;
}

/**
 * The one offer every hook uses: quote, ask through the game's yes/no, run. `source`: { host } or { account };
 * `name`: the machine's, or the person's for an account. `quote`: one already asked for (skips the request);
 * `onDone(state)`: called when a started run ends.
 * Resolves 'none' (people off, wrong side, refused, no answer: nothing said), 'empty' (count 0, its line said),
 * 'no' (the player said no, or can afford none: said as a line and the tokens blink),
 * 'started' (the run is on) or 'busy' (another run is on: its line said).
 */
export async function offerMail(source, name, { quote = null, onDone } = {}) {
    const s = sourceOf(source);
    const w = win();
    if (!s || !sideOk(s)) return 'none';
    if (sayBusy()) return 'busy';
    const q = isObj(quote) ? quote : await quoteMail(s);
    if (!q) return 'none';
    const st = settings();
    const line = mailQuestion(q, name);
    const sayLine = () => w?.gameAlert?.(line, 'info', st?.name, 6000);
    if (q.count === 0) { sayLine(); return 'empty'; }
    if (q.afford === 0) { w?.healthUI?.blinkTokens?.(); sayLine(); return 'no'; }
    if (typeof w?.gameConfirm === 'function') {
        const text = `${line} You have ${tokensText(assistantWallet(st).left())}.`;
        let yes = false;
        try { yes = (await w.gameConfirm(text, fillLine('askYes', { name: st.name }), fillLine('askNo', { name: st.name }), { armMs: 300 })) === true; } catch (e) { yes = false; }
        if (!yes) return 'no';
    }
    if (sayBusy()) return 'busy';
    const run = runMail(s, q, name, { onDone });
    if (!RUNNING) { await run; return 'none'; }
    return 'started';
}

/** Tests: forget this page's marks and the run lock, as a reload does. */
export function forgetMailboxMemory() {
    RUNNING = false;
    QUOTED.clear();
    ASKING.clear();
    NEXT_ASK.clear();
    LOST.clear();
    TAKEN.clear();
    const w = win();
    if (w) { w.__mythosMailLooked = null; w.__mythosMailLookedKey = null; }
}
