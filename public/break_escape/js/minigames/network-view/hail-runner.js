/**
 * THE RUNNER: every matching attack on one machine, one at a time
 * ================================================================
 *
 * One runner for both views (the friendly view's button and the full console opened by a cast),
 * so there are never two copies. Each step goes through the scene's own `dispatch`, the path of
 * the player's own presses: requests, costs, noise and rewards are those of doing it by hand.
 * One run at a time per scene; it stops on a press of Stop, on closing, on a switch of view, on
 * unplugging, on a refusal, on a failed request and on a win (hail-mary.js stopReason).
 *
 * With the mission's assistant (mythos.js) it does the whole job first, each step a request the
 * player could send by hand: sweep, scan, check each service with nothing on it yet, confirm each
 * untested finding. Then the attacks. It spends tokens and says its fixed lines into the console's
 * log. A machine that turns out not to be there, or is already broken into, costs nothing.
 */

import { hailMaryRuns, stopReason, LEAVE_OUT } from './hail-mary.js';
import {
    findTechnique, rowFindings, isWrongPick, refusalText, rowServices, checkTarget, parseCheckTarget, findingNeeds, needLine, isFixed, workedOn, maskKinds, techniqueList
} from './ops-model.js';
import { onPeople } from './attack-order.js';
import { advisoryTag } from './advisory-tag.js';
import { appendLine, logFor } from './terminal-format.js';
import { writeGlobal } from '../../systems/global-writer.js';
import {
    TOKEN_COSTS, attackCost, tokensLeft, afterCharge, largestCost, canStart, canAttack, consoleLine, vulnsWord, fitsWord, fillLine, outKey, outLine, withTopUps, priceQuestion, tokensText
} from './mythos.js';
import { cardFindings, stepUpFindings, stepUpRuns, stepUpLeft, stepUpNoAttack, stepUpNeedsTest } from './mythos-step-up.js';

// Tokens of an assistant with no global to keep them in: this page only, by name
const MEMORY = new Map();

/** The assistant's tokens: read now, spent after use, kept in its global (saved with the game) or in memory. */
export function assistantWallet(settings) {
    const globals = () => (typeof window !== 'undefined' ? window.gameState?.globalVariables : null) || null;
    const left = () => {
        if (!settings) return 0;
        if (settings.tokensGlobal) return tokensLeft(settings, globals());
        return MEMORY.has(settings.name) ? MEMORY.get(settings.name) : settings.tokens;
    };
    return {
        left,
        charge(cost) {
            const now = afterCharge(left(), cost);
            if (settings?.tokensGlobal && globals()) writeGlobal(settings.tokensGlobal, now);
            else if (settings) MEMORY.set(settings.name, now);
            return now;
        }
    };
}

// Machines whose looking has been paid for, kept for this game in this browser (and in memory)
const PAID = new Set();
// How often each line has been said, so its wordings are taken in turn
const TURNS = new Map();
// Goes up whenever a paid, got or looked mark is added or the memory is cleared, so work read from them can be kept until then
let STAMP = 0;
/** A number that changes whenever the assistant's paid, got or looked marks change. */
export const assistantStamp = () => STAMP;
const paidKey = (settings, hostId) => `mythos-looked:${(typeof window !== 'undefined' && window.breakEscapeConfig?.gameId) || ''}:${settings.name}:${hostId}`;
const stored = () => (typeof window !== 'undefined' && window.breakEscapeConfig?.gameId ? window.localStorage : null);
function lookedPaid(settings, hostId) {
    const k = paidKey(settings, hostId);
    try { return PAID.has(k) || stored()?.getItem(k) === '1'; } catch (e) { return false; }
}
function markPaid(settings, hostId) {
    const k = paidKey(settings, hostId);
    PAID.add(k);
    STAMP += 1;
    try { stored()?.setItem(k, '1'); } catch (e) { /* storage full or blocked: this page still knows */ }
}

// A sign-in (or record) taken from a vulnerability, and a service looked at, are remembered under the
// paid mark's key (its own suffix each), so a Restart clears them too (ui/session-restart-confirm.js).
// The server answers success again only to a card that fits a used one; the finding row says it was used
// (workedWith/workedGrant) only once the view is fetched again, so the got mark covers the time between.
const gotKey = (settings, hostId, findingId) => `${paidKey(settings, hostId)}:got:${findingId}`;
function hasGot(settings, hostId, findingId) {
    const k = gotKey(settings, hostId, findingId);
    try { return PAID.has(k) || stored()?.getItem(k) === '1'; } catch (e) { return false; }
}
function markGot(settings, hostId, findingId) {
    const k = gotKey(settings, hostId, findingId);
    PAID.add(k);
    STAMP += 1;
    try { stored()?.setItem(k, '1'); } catch (e) { /* storage full or blocked: this page still knows */ }
}

// A service looked at: a check on it answered (the player's, typed or pressed, or the assistant's). A
// refused or unanswered check sets nothing. With no mark (another device, storage cleared) the service
// counts as not looked at, so the assistant never says there is nothing left when there may be.
const lookedKey = (settings, hostId, service) => `${paidKey(settings, hostId)}:seen:${service}`;
export function lookedAt(settings, hostId, service) {
    if (!settings || typeof hostId !== 'string' || typeof service !== 'string' || !service) return false;
    const k = lookedKey(settings, hostId, service);
    try { return PAID.has(k) || stored()?.getItem(k) === '1'; } catch (e) { return false; }
}
export function markLooked(settings, hostId, service) {
    if (!settings || typeof hostId !== 'string' || !hostId || typeof service !== 'string' || !service) return;
    const k = lookedKey(settings, hostId, service);
    if (PAID.has(k)) return;
    PAID.add(k);
    STAMP += 1;
    try { stored()?.setItem(k, '1'); } catch (e) { /* storage full or blocked: this page still knows */ }
}

/** After any answered check (`target` is check's "host/service"): mark that service looked at. */
export function noteChecked(settings, target, answer) {
    if (!settings || !answer || answer.success === false || !Array.isArray(answer.findings)) return;
    const t = parseCheckTarget(target);
    if (t) markLooked(settings, t.hostId, t.service);
}

/**
 * One machine as the player's screen has it: `{ view, row }`, both from the masked view (ops-model.js
 * maskKinds). Every order of attacks the assistant works out starts here, never from the raw view.
 */
export function seenMachine(view, hostId, kindShown = null) {
    const seen = maskKinds(view, kindShown);
    const blocks = Array.isArray(seen?.networks) ? seen.networks : [];
    const rows = [seen, ...blocks].flatMap(b => (Array.isArray(b?.hosts) ? b.hosts : []));
    return { view: seen, row: rows.find(r => r?.id === hostId) || null };
}

/**
 * What the screen does not show yet about a machine: 'scan' (not scanned), 'service' (a service with
 * no finding listed: never checked, or checked and clean, which the screen cannot tell apart),
 * 'untested' (a finding not confirmed yet), or null when all of it is known. `checked(service)` says a
 * service with no finding was looked at (whatLeft passes the saved looked marks).
 */
export function stillUnknown(row, checked = null) {
    if (!row || row.scanned !== true) return 'scan';
    const looked = (s) => rowFindings(row, s.name).length || (typeof checked === 'function' && checked(s.name) === true);
    if (!rowServices(row).every(looked)) return 'service';
    if (rowFindings(row).some(f => f.status === 'unconfirmed')) return 'untested';
    return null;
}

/**
 * What is left for the assistant on this machine: the one answer behind the panel's button and line,
 * the room's glow, the tap's reply, the price and the run's opening. `{ state, unknown, open }`:
 *   'session'   a session is held: nothing to buy ("Already in"), whatever else is open there;
 *               `noAttack: true` where a mistake the player tested there has no attack held for it;
 *               `needsTest: true` where it waits for the player to test one (the same on a clean PC)
 *   'stepup'    a session is held as an ordinary user, and a mistake the player has tested there has
 *               an attack held (mythos-step-up.js); `runs` counts the tries
 *   'scan', 'service', 'untested'   something not known yet (stillUnknown, with the looked marks)
 *   'open'      a vulnerability still open with an attack held, nothing taken from it yet
 *   'nothing'   all known, and nothing open with an attack held: no button, no glow, no question
 *   'waits'     as 'nothing', but a confirmed vulnerability with an attack held waits on an unmet
 *               need; `need` is that need's line as the panel shows it, '' when it has no text
 * `unknown` is the first of those three, or null; `open` counts the confirmed vulnerabilities in
 * 'open'. `view` and `row` are the masked ones (seenMachine); a null row is a machine not seen yet.
 * No win is needed for 'nothing', and an attack learnt later (a new view) brings the machine back.
 */
export function whatLeft(settings, view, row, { workedBy = null, kindShown = null } = {}) {
    if (row?.session) {
        const opts = { workedBy, kindShown };
        return stepUpLeft(settings, view, row, opts)
            ?? { state: 'session', unknown: null, open: 0, ...(settings && stepUpNoAttack(view, row, opts) ? { noAttack: true } : {}),
                ...(settings && stepUpNeedsTest(view, row, opts) ? { needsTest: true } : {}) };
    }
    const unknown = unknownOn(settings, row);
    const ids = settings && row ? openLeftIds(settings, view, row, { workedBy, kindShown }) : [];
    const open = ids.filter(id => rowFindings(row).find(f => f.id === id)?.status === 'confirmed').length;
    const state = unknown || (ids.length ? 'open' : 'nothing');
    const need = state === 'nothing' ? waitingNeed(settings, view, row, { workedBy, kindShown }) : null;
    return need === null ? { state, unknown, open } : { state: 'waits', unknown, open, need };
}

/** The first unmet need holding back a vulnerability that would be open with it met (openLeftIds), else null. */
function waitingNeed(settings, view, row, opts) {
    const unmet = (f) => findingNeeds(f).find(n => n.met !== true);
    const held = rowFindings(row).filter(unmet);
    if (!settings || !held.length) return null;
    const met = { ...row, findings: rowFindings(row).map(f => (unmet(f) ? { ...f, needs: [] } : f)) };
    const ids = openLeftIds(settings, view, met, opts);
    const first = held.find(f => ids.includes(f.id));
    if (!first) return null;
    const need = unmet(first);
    return need.label.trim() ? needLine(need) : '';
}

/** What is not known yet about a machine, reading the saved looked marks (stillUnknown). */
function unknownOn(settings, row) {
    return stillUnknown(row, settings && row ? (svc) => lookedAt(settings, row.id, svc) : null);
}

/** Whether a whatLeft state leaves the assistant nothing to do now. */
const idle = (state) => state === 'nothing' || state === 'waits';

/** The console line for a 'waits' state's need. */
const waitsKey = (need) => (need ? 'waits' : 'waitsBare');

/** Whether there is nothing the assistant can do on this machine now (whatLeft's 'nothing' or 'waits'). */
export function nothingLeft(settings, view, row, workedBy = null, kindShown = null) {
    return !!settings && !!row && idle(whatLeft(settings, view, row, { workedBy, kindShown }).state);
}

/**
 * How many vulnerabilities on this machine the assistant could still run an attack on: those still
 * open with an attack held for them, less any it has already taken something from. `view` and `row`
 * are the masked ones (seenMachine).
 */
export function openLeft(settings, view, row, opts = {}) {
    return openLeftIds(settings, view, row, opts).length;
}

/** The ids openLeft counts, each once. */
export function openLeftIds(settings, view, row, { workedBy = null, kindShown = null } = {}) {
    if (!settings || !row) return [];
    const open = new Set(hailMaryRuns(view, row, { workedBy, kindShown }).map(r => r.findingId));
    return [...open].filter(id => !hasGot(settings, row.id, id));
}

/**
 * What pressing for a run on this machine can cost: null when the press costs nothing (a session
 * open, nothing left to take, too few tokens to begin, or no looking owed and no attack to run),
 * else `{ most, left }`, with `looking: true` while the looking is still to be paid. `row` is the masked one (seenMachine), or null for a machine not seen yet.
 *
 * `most` is a ceiling that holds for the whole run. With the looking still owed, the scan and checks
 * may turn up any number of vulnerabilities, and every attack held may be tried on each, so no count
 * known now bounds it: the balance does, since a run never starts an attack it cannot pay for. The
 * same holds while any service is unchecked or any finding untested. Once all of it is known the runs
 * are those the panel already counts, so the ceiling is their price (never above the balance).
 */
export function runPrice(settings, view, row, hostId, { workedBy = null, kindShown = null } = {}) {
    if (!settings) return null;
    const left = assistantWallet(settings).left();
    const now = whatLeft(settings, view, row, { workedBy, kindShown });
    if (now.state === 'session' || idle(now.state)) return null;
    const looking = owesLooking(settings, hostId, row, view, { workedBy, kindShown });
    if (!canStart(left, { looking })) return null;
    if (now.state === 'stepup') return { most: Math.min(left, largestCost(now.runs, { started: !looking })), left, ...(looking ? { looking: true } : {}) };
    if (now.unknown) return { most: left, left, ...(looking ? { looking: true } : {}) };
    const runs = hailMaryRuns(view, row, { workedBy, kindShown }).filter(r => !hasGot(settings, hostId, r.findingId)).length;
    if (!runs) return null;
    return { most: Math.min(left, largestCost(runs, { started: true })), left };
}

/**
 * Whether a run on this machine would have the looking to pay: not paid before, and something not known
 * yet (whatLeft). A step up has none: the player has already tested what it works on.
 */
export function owesLooking(settings, hostId, row, view = null, opts = {}) {
    if (!settings || lookedPaid(settings, hostId)) return false;
    if (stepUpFindings(row, { view, workedBy: opts.workedBy }).length) return false;
    return unknownOn(settings, row) !== null;
}

/** For tests: forget the in-memory counts. */
export function forgetAssistantMemory() { MEMORY.clear(); PAID.clear(); TURNS.clear(); STAMP += 1; }

// A cast waiting for the view it opens: { footholdId, hostId }, taken once by the view's starter
let queuedCast = null;
export function queueCast(cast) { queuedCast = cast && typeof cast.hostId === 'string' ? { ...cast } : null; }
export function takeCast(footholdId) {
    const c = queuedCast;
    queuedCast = null;
    return c && (!c.footholdId || c.footholdId === footholdId) ? c : null;
}

// A machine not found yet has no name to show: its id is the mission's, and may say what it is
export const machineName = (row) => row?.name || row?.hostname || 'that machine';

/** The scene's run is over when the screen is closing or no longer live. */
export const goneFor = (scene) => () => !!(scene._reported || scene._ending || !scene.gameState?.isActive || scene.status !== 'ready');

/** The run's own moves carry `halted`: the scene turns away any other while a run is on. */
export const own = (scene, h) => { const gone = goneFor(scene); return { halted: () => h.stopped || gone() }; };

/** A move that went wrong: the player's Stop, a link no longer ready, or a request that failed. */
export const unreached = (scene, h) => (h.stopped ? 'stopped' : goneFor(scene)() ? 'inactive' : 'failed');

/** The tokens left, in the console's title bar while a run goes (the friendly view has its own). */
function drawMeter(scene) {
    const bar = scene.container?.querySelector?.('.console-titlebar');
    if (!bar) return;
    let el = bar.querySelector('[data-console-meter]');
    if (!scene.assistant || !scene.hail?.running || scene.mounted !== 'cli') { el?.remove(); return; }
    if (!el) {
        el = bar.ownerDocument.createElement('span');
        el.className = 'nv-console-meter';
        el.setAttribute('data-console-meter', '');
        bar.insertBefore(el, bar.querySelector('.minigame-close-button'));
    }
    el.textContent = fillLine('meter', { left: tokensText((scene.mythosWallet ??= assistantWallet(scene.assistant)).left()) });
}

/** The token bar blinks when a run is refused for lack of tokens (ui/health-ui.js). */
const blink = () => { if (typeof window !== 'undefined') window.healthUI?.blinkTokens?.(); };

/** The next of a line's wordings, in turn (MYTHOS_VARIANTS). */
function turnOf(key) {
    const turn = TURNS.get(key) ?? 0;
    TURNS.set(key, turn + 1);
    return turn;
}

/**
 * A line the assistant says, into this foothold's log (the console and the friendly view's log panel).
 * `tail`: another line's key and vars, said in the same line (the ending and what it cost).
 */
export function say(scene, key, vars = {}, tail = null) {
    if (!scene.assistant || scene._reported || scene._ending) return;
    const more = tail ? ` ${fillLine(tail.key, { name: scene.assistant.name, ...tail.vars }, turnOf(tail.key))}` : '';
    // A line that names the assistant itself is printed without the name in front
    const line = (key === 'wonAdmin' ? fillLine(key, { name: scene.assistant.name, ...vars }) : consoleLine(scene.assistant.name, key, vars, turnOf(key))) + more;
    appendLine(logFor(scene.footholdId, { create: true }), [{ text: key === 'short' || key === 'out' ? withTopUps(scene.assistant, line) : line, cls: 'note' }]);
    scene.resyncTerminal?.();
    drawMeter(scene);
}

/**
 * The service a finding is on, as the player's own scan shows it: product and version when the scan
 * showed them, else its label; '' when the scan showed nothing (rowServices lists only a scanned row's).
 */
function serviceShown(row, findingId) {
    const f = rowFindings(row).find(x => x.id === findingId);
    const s = f ? rowServices(row).find(x => x.name === f.service) : null;
    if (!s) return '';
    return s.product ? [s.product, s.version].filter(Boolean).join(' ') : s.label;
}

/** Whether a move's request reached the server (a refusal did; a press turned away or a request with no answer did not). */
export const reached = (out) => !!out?.sent && out.answer !== null && out.answer !== undefined;

/** The wait between two steps, cut short by Stop. */
export function pause(scene, h) {
    if (h.stopped) return Promise.resolve();
    return new Promise(resolve => {
        const timer = setTimeout(resolve, scene.hailGapMs);
        h.wake = () => { clearTimeout(timer); resolve(); };
    });
}

/**
 * Ask once what a run on this machine can cost, through the game's own yes/no (window.gameConfirm,
 * focus on the safe answer). Resolves true to go on: at once when the press costs nothing, and on a
 * page with no such dialog (the test pages); false on a no. Nothing is sent or spent before it.
 */
export async function askPrice(settings, { machine, price, unseen = false, w = (typeof window !== 'undefined' ? window : {}) } = {}) {
    if (!settings || !price || typeof w.gameConfirm !== 'function') return true;
    const q = priceQuestion({ name: settings.name, machine, most: price.most, left: price.left, held: price.held, looking: price.looking === true, unseen: unseen === true });
    try { return (await w.gameConfirm(q.text, q.yes, q.no, { armMs: 300 })) === true; } catch (e) { return false; }
}

/**
 * How many attacks for machines the player holds (cards only for people left out): what the price
 * question counts when it says what trying each once comes to. Never how many fit this machine.
 */
export const machineAttacksHeld = (view) => techniqueList(view).filter(t => !onPeople(view, t.id)).length;

/** A price (runPrice) with the count of machine attacks held, for the question (askPrice). */
export const withHeld = (price, view) => (price ? { ...price, held: machineAttacksHeld(view) } : price);

/** The price of pressing for a run on this scene's machine (runPrice), from what the screen shows. */
export function scenePrice(scene, rowId) {
    if (!scene.assistant) return null;
    const { view, row } = seenMachine(scene.terminalView(), rowId, scene.kindShown);
    return withHeld(runPrice(scene.assistant, view, row, rowId, { workedBy: scene.workedBy, kindShown: scene.kindShown }), view);
}

/**
 * The button: start on this machine, or stop the one running. `cap` is the most the player agreed to
 * spend (askPrice's figure), or null when nothing was asked.
 */
export function hailPress(scene, rowId, { cap = null } = {}) {
    if (scene.hail?.running) { stopHail(scene); return; }
    runHail(scene, rowId, { cap });
}

/** No run after this one. The one already out still gets its answer. */
export function stopHail(scene) {
    const h = scene.hail;
    if (!h?.running || h.stopped) return;
    h.stopped = true;
    h.wake?.();
    scene.redraw();
}

/** Forget the line the last run left. */
export function hailClear(scene) { if (!scene.hail?.running) scene.hail = null; }

/** Scanned, with no service and no finding: the scan found nothing listening there. */
export const listensNothing = (row) => row?.scanned === true && !row.session
    && Array.isArray(row.services) && !row.services.length && !rowFindings(row).length;

/**
 * Before an assistant's run: sweep until the machine shows, then scan it. Resolves the row, or a reason to stop.
 * A sweep that finds it owes the looking, charged once the scan has answered: never where nothing listens there.
 */
async function findAndScan(scene, rowId, h, spend) {
    const looked = { owed: false, empty: false };
    try {
        return await findThenScan(scene, rowId, h, spend, looked);
    } finally {
        if (looked.owed && !looked.empty) spend.start();
    }
}

async function findThenScan(scene, rowId, h, spend, looked) {
    const gone = goneFor(scene);
    const rowNow = () => scene.allRows().find(r => r.id === rowId) || null;
    const tried = new Set();
    while (!rowNow()) {
        if (h.stopped || gone()) return { why: 'stopped' };
        const sweep = scene.currentOffers().find(o => o.action === 'sweep' && !tried.has(o.target));
        if (!sweep) {
            if (scene.castOthers?.length) say(scene, 'elsewhere');
            else say(scene, 'notFound', { machine: 'That machine' });
            return { why: 'absent' };
        }
        tried.add(sweep.target);
        const block = scene.networkBlocks?.().find(b => b.id === sweep.target);
        say(scene, 'sweep', { network: block?.name || scene.view?.network?.name || sweep.target });
        const out = h.last = await scene.dispatch(sweep, undefined, own(scene, h));
        if (!reached(out)) return { why: unreached(scene, h) };
        if (rowNow()) looked.owed = true;
        await pause(scene, h);
    }
    const row = rowNow();
    if (row.session) { say(scene, 'already', { machine: machineName(row) }); return { why: 'already' }; }
    const nothing = () => { looked.empty = true; say(scene, 'nothingListening', { machine: machineName(row) }); return { why: 'empty' }; };
    if (listensNothing(row)) return nothing();
    const scan = scene.currentOffers().find(o => o.action === 'scan' && o.target === rowId);
    if (scan && row.scanned !== true) {
        if (h.stopped || gone()) return { why: 'stopped' };
        say(scene, 'scan', { machine: machineName(row) });
        const out = h.last = await scene.dispatch(scan, undefined, own(scene, h));
        if (!reached(out)) return { why: unreached(scene, h) };
        if (out.answer?.success === false && out.answer.reason === 'not_needed') return nothing();
        spend.start();
        if (out.answer?.success === false) return { why: 'refused' };
        await pause(scene, h);
    }
    return { row: rowNow() };
}

/**
 * A finding's name in Mythos's lines: its alias, with its advisory number where the screen shows one.
 * Read from the masked view, taken once for the machine.
 */
function namer(scene, rowId) {
    const { view, row } = seenMachine(scene.terminalView(), rowId, scene.kindShown);
    return (f, fallback) => {
        const name = f.alias ?? fallback;
        const tag = advisoryTag(view, rowFindings(row).find(x => x.id === f.id));
        return tag ? `${name} (${tag})` : name;
    };
}

/**
 * Check each service that holds no finding yet, then confirm each untested finding: the player's
 * own Check and Confirm. Resolves a reason to stop, or null.
 */
async function lookOver(scene, rowId, h, spend) {
    const gone = goneFor(scene);
    const rowNow = () => scene.allRows().find(r => r.id === rowId) || null;
    const send = async (action, target, key, vars) => {
        if (h.stopped || gone()) return 'stopped';
        const offer = scene.currentOffers().find(o => o.action === action && o.target === target);
        if (!offer) return null;
        say(scene, key, vars);
        scene.redraw();
        const out = h.last = await scene.dispatch(offer, undefined, own(scene, h));
        if (!reached(out)) return unreached(scene, h);
        spend.start();
        if (action === 'check') noteChecked(scene.assistant, target, out.answer);
        if (out.answer?.success === false) return 'refused';
        await pause(scene, h);
        return null;
    };
    const row = rowNow();
    if (!row) return 'failed';
    const machine = machineName(row);
    for (const service of rowServices(row)) {
        // A service already looked at, by anyone, is not checked (or paid for) again
        if (rowFindings(rowNow(), service.name).length || lookedAt(scene.assistant, rowId, service.name)) continue;
        const why = await send('check', checkTarget(rowId, service.name), 'check', { service: service.label, machine });
        if (why) return why;
    }
    for (const f of rowFindings(rowNow())) {
        if (f.status !== 'unconfirmed') continue;
        const on = serviceShown(rowNow(), f.id);
        const why = await send('confirm', f.id, 'confirm', { finding: namer(scene, rowId)(f, 'the finding'), on: on ? ` on ${on}` : '' });
        if (why) return why;
    }
    return h.stopped || gone() ? 'stopped' : null;
}

// The button's own words for a run that found nothing listening
const EMPTY_TEXT = 'Nothing on it is listening.';

/** Why each finding that gets no attack is left out, one line each. */
function saySkipped(scene, row, queue) {
    const a = scene.assistant;
    const name = namer(scene, row.id);
    for (const f of rowFindings(row)) {
        if (queue.some(r => r.findingId === f.id)) continue;
        const finding = name(f, 'One finding');
        const unmet = findingNeeds(f).find(n => n.met !== true);
        if (f.status === 'false') say(scene, 'falseFinding', { finding });
        else if (isFixed(f)) say(scene, 'fixedFinding', { finding });
        else if (unmet) say(scene, 'needs', { finding, need: needLine(unmet) });
        else if (hasGot(a, row.id, f.id) || workedOn(scene.view, f, scene.workedBy)) say(scene, 'used', { finding });
        else say(scene, 'noAttack', { finding });
    }
}

/**
 * Take away any finished mail strip still showing (another Mythos run is starting: mythos-mailbox.js puts
 * the strip up). A run still going is left. Here because every kind of run already imports this module.
 */
export function closeFinishedMail(doc = typeof document === 'undefined' ? null : document) {
    if (!doc?.querySelectorAll) return;
    for (const b of doc.querySelectorAll('[data-mythos-mailbox]')) {
        if ([...b.querySelectorAll('.ob-mythos-stop')].some((x) => !x.hidden)) continue;
        if (b.__gone) b.__gone(); else b.remove();
    }
}

/**
 * Every matching attack on one machine, one at a time, each through the Run button's own path
 * (`dispatch`). Resolves the reason it ended: 'won', 'stopped', 'failed', 'refused', 'end',
 * 'out' (no tokens left, or the next attack would go past `cap`), 'absent' (not on a network held),
 * 'already', 'none' (nothing to attack), 'empty' (nothing listening there: never charged). `cap`, when set, is the most the player agreed to spend: no
 * attack starts that would take the run's spending past it.
 */
export async function runHail(scene, rowId, { cap = null } = {}) {
    const gone = goneFor(scene);
    const assistant = scene.assistant || null;
    // One run at a time, and none while another request is still out
    if (!(assistant || scene.hailMary) || scene.hail?.running || scene.pending?.size || scene.running || gone()) return null;
    const wallet = assistant ? (scene.mythosWallet ??= assistantWallet(assistant)) : null;
    let spent = 0;
    let made = 0; // attacks charged in this run: the first costs more than the rest
    let missed = null; // the attack just tried, when it was the wrong kind: said with the next one
    const rowAtStart = scene.allRows().find(r => r.id === rowId) || null;
    const spend = {
        // The looking, once per machine: called only after a looking request reached the server
        start() {
            if (!wallet || lookedPaid(assistant, rowId)) return;
            markPaid(assistant, rowId);
            spent += TOKEN_COSTS.look;
            wallet.charge(TOKEN_COSTS.look);
            drawMeter(scene);
        },
        attack() {
            if (!wallet) return;
            const price = attackCost(++made);
            spent += price;
            wallet.charge(price);
            drawMeter(scene);
        }
    };
    // Vulnerabilities left out: refused for a need the view did not yet show, or with nothing to use
    const skip = new Set();
    // A held machine with a step up on offer: its found mistakes alone (mythos-step-up.js), read from
    // the view that keeps them (the Terminal's view takes them out), masked the same way
    const held = assistant && rowAtStart?.session ? seenMachine(scene.view, rowId, scene.kindShown) : null;
    const heldLeft = held?.row ? whatLeft(assistant, held.view, held.row, { workedBy: scene.workedBy, kindShown: scene.kindShown }) : null;
    const stepping = heldLeft?.state === 'stepup';
    const seenNow = () => seenMachine(stepping ? scene.view : scene.terminalView(), rowId, scene.kindShown);
    const runsNow = () => {
        const { view, row } = seenNow();
        if (!row || !scene.allRows().some(r => r.id === rowId)) return [];
        const runs = stepping ? stepUpRuns(view, row, { workedBy: scene.workedBy, kindShown: scene.kindShown })
            : hailMaryRuns(view, row, { workedBy: scene.workedBy, kindShown: scene.kindShown });
        return runs.filter(r => !skip.has(r.findingId) && !(assistant && hasGot(assistant, rowId, r.findingId)));
    };
    const key = (r) => JSON.stringify([r.findingId, r.attackId]);
    // Known to have nothing listening: the same ending again, free, with nothing sent
    if (assistant && listensNothing(rowAtStart)) {
        scene.hail = { rowId, running: false, stopped: false, tried: 0, total: 0, name: '', message: EMPTY_TEXT };
        say(scene, 'nothingListening', { machine: machineName(rowAtStart) });
        scene.redraw();
        return 'empty';
    }
    // Already in, or nothing left (whatLeft), comes before the tokens: there is nothing to buy
    const start = assistant && !rowAtStart?.session ? seenNow() : null;
    const before = start?.row ? whatLeft(assistant, start.view, start.row, { workedBy: scene.workedBy, kindShown: scene.kindShown }) : null;
    const taken = !!before && idle(before.state);
    if (assistant && ((rowAtStart?.session && !stepping) || taken)) {
        const vars = { machine: machineName(rowAtStart), need: before?.need };
        // A mistake found there with no attack held for it: said plainly, never which attack would do
        const said = !taken ? (heldLeft?.noAttack ? 'alreadyNoAttack' : heldLeft?.needsTest ? 'alreadyNeedsTest' : 'already') : before.state === 'waits' ? waitsKey(before.need) : 'taken';
        scene.hail = { rowId, running: false, stopped: false, tried: 0, total: 0, name: '', message: fillLine(said, vars), ...(said === 'alreadyNeedsTest' ? { needsTest: true } : {}) };
        say(scene, said, vars);
        scene.redraw();
        return 'already';
    }
    const looking = !!assistant && owesLooking(assistant, rowId, held?.row || rowAtStart, held?.view, { workedBy: scene.workedBy, kindShown: scene.kindShown });
    if (assistant && !canStart(wallet.left(), { looking })) {
        const short = { left: wallet.left(), need: largestCost(1, { started: !looking }) };
        scene.hail = { rowId, running: false, stopped: false, tried: 0, total: 0, name: '', message: outLine(assistant, short) };
        say(scene, outKey(short.left), short);
        blink();
        scene.redraw();
        return 'out';
    }
    let queue = runsNow();
    // Without the assistant, the button only starts on a machine with something to run
    if (!assistant && !queue.length) return null;
    const h = scene.hail = { rowId, running: true, stopped: false, tried: 0, total: queue.length, name: '', message: '' };
    if (assistant) closeFinishedMail();
    scene.redraw();
    drawMeter(scene);
    let why = null;
    let need = 0;   // what the attack the tokens would not pay for costs
    let capped = false;   // the run ended at the figure the player agreed to
    let wonOn = null;
    let grant = null;
    let ending = '';
    // A machine that leaves the view once it has been listed ends the run
    const listed = () => scene.allRows().some(r => r.id === rowId);
    let seen = !!rowAtStart;
    try {
        if (stepping) {
            // Only what the player has tested is attacked, so there is no looking to do first
            saySkipped(scene, { id: rowId, findings: cardFindings(scene.allRows().find(r => r.id === rowId)).filter(f => f.status === 'confirmed') }, queue);
            const open = new Set(queue.map(r => r.findingId)).size;
            if (open) say(scene, 'plan', { vulns: vulnsWord(open), fits: fitsWord(queue.length), tokens: tokensText(largestCost(queue.length, { started: true })) });
        } else if (assistant) {
            const found = await findAndScan(scene, rowId, h, spend);
            seen ||= listed();
            why = found.why || await lookOver(scene, rowId, h, spend);
            if (!why) {
                queue = runsNow();
                h.total = queue.length;
                const row = scene.allRows().find(r => r.id === rowId);
                const findings = rowFindings(row);
                saySkipped(scene, row, queue);
                // "Nothing spent" is only said when this run spent nothing
                const after = !queue.length && !spent ? whatLeft(assistant, seenNow().view, seenNow().row, { workedBy: scene.workedBy, kindShown: scene.kindShown }) : null;
                if (after?.state === 'waits') {
                    const key = waitsKey(after.need);
                    say(scene, key, { need: after.need });
                    ending = fillLine(key, { need: after.need });
                    why = 'already';
                } else if (!queue.length && !spent && findings.some(f => hasGot(assistant, rowId, f.id))) {
                    const vars = { machine: machineName(row) };
                    say(scene, 'taken', vars);
                    ending = fillLine('taken', vars);
                    why = 'already';
                } else if (!queue.length) {
                    const key = findings.length ? 'noneLeft' : 'nothingFound';
                    const services = rowServices(row).map(s => s.label).join(', ') || 'the services';
                    const vars = { services, machine: machineName(row), findings: `${findings.length} ${findings.length === 1 ? 'finding' : 'findings'}` };
                    say(scene, key, vars);
                    ending = fillLine(key, vars);
                    why = 'none';
                } else {
                    const open = findings.filter(f => queue.some(r => r.findingId === f.id)).length;
                    // With what the looking has already cost this run, and the most the attacks can add
                    say(scene, 'plan', { vulns: vulnsWord(open), fits: fitsWord(queue.length), tokens: tokensText(spent + largestCost(queue.length, { started: true })) });
                }
            }
        }
        while (!why) {
            if (h.stopped || gone()) { why = h.stopped ? 'stopped' : 'inactive'; break; }
            if (!listed()) { why = 'gone'; break; }
            const open = new Set(runsNow().map(key));
            queue = queue.filter(r => open.has(key(r)));
            const next = queue.shift();
            if (!next) { why = 'end'; break; }
            if (assistant && !canAttack(wallet.left(), { made })) { why = 'out'; need = attackCost(made + 1); blink(); break; }
            if (assistant && Number.isFinite(cap) && spent + attackCost(made + 1) > cap) { why = 'out'; capped = true; break; }
            const offer = scene.currentOffers().find(o => o.action === 'use'
                && o.ids?.findingId === next.findingId && o.ids?.techniqueId === next.attackId);
            if (!offer) continue;
            h.total = h.tried + 1 + queue.length;
            h.tried += 1;
            h.name = findTechnique(scene.view, next.attackId)?.name ?? '';
            if (assistant) {
                const on = serviceShown(scene.allRows().find(r => r.id === rowId), next.findingId);
                const vars = { attack: h.name || next.attackId, on: on ? ` on ${on}` : '' };
                // After a wrong attack, one line says so and moves on
                if (missed) say(scene, 'retry', { ...vars, last: missed });
                else say(scene, 'trying', vars);
                missed = null;
            }
            scene.redraw();
            const out = h.last = await scene.dispatch(offer, undefined, own(scene, h));
            if (!out?.sent) h.tried -= 1;
            // Taken before: the server says so, and it costs nothing
            const again = !!assistant && out?.answer?.already === true && out.answer.grant !== 'session';
            if (assistant && reached(out) && !again) spend.attack();
            if (LEAVE_OUT.has(out?.answer?.reason)) skip.add(next.findingId);
            why = stopReason(out, { stopped: h.stopped, last: !queue.length });
            if (why === 'won') {
                wonOn = next.findingId;
                grant = out.answer.grant;
                if (assistant && out.answer.grant !== 'session') markGot(assistant, rowId, next.findingId);
                if (again) {
                    why = 'already';
                    // "Nothing spent" only when this run spent nothing (its looking may have cost tokens)
                    const row = scene.allRows().find(r => r.id === rowId);
                    const got = rowFindings(row).find(f => f.id === next.findingId);
                    const finding = got ? namer(scene, rowId)(got, 'That vulnerability') : 'That vulnerability';
                    const [k, vars] = spent ? ['used', { finding }] : ['taken', { machine: machineName(row) }];
                    ending = fillLine(k, vars);
                    say(scene, k, vars);
                }
            }
            // Said with the next attack's line; after the last, the ending says nothing got in
            missed = !why && assistant && isWrongPick(out?.answer) ? (h.name || next.attackId) : null;
            if (!why && !h.stopped && !gone()) {
                await pause(scene, h);
            }
        }
    } catch (e) {
        console.warn('[network-view] the runner threw', e);
        why = 'failed';
    }
    h.running = false;
    h.wake = null;
    drawMeter(scene);
    // Something taken from this machine before (a record, a sign-in, a session since lost): an ending
    // with no win then says nothing more got in, never that nothing did
    const rowAtEnd = scene.allRows().find(r => r.id === rowId) || rowAtStart;
    const hadBefore = rowFindings(rowAtEnd).some(f => (assistant && hasGot(assistant, rowId, f.id)) || workedOn(scene.view, f, scene.workedBy));
    if (assistant) {
        const row = rowAtEnd;
        const tried = h.tried;
        const won = grant === 'credential' ? 'wonSignIn' : grant === 'record' ? 'wonRecord'
            : stepping && h.last?.answer?.session?.access === 'admin' ? 'wonAdmin' : 'won';
        const line = { won, end: hadBefore || stepping ? 'nothingMore' : 'nothing', stopped: 'stopped', refused: 'refused', failed: 'failed', out: capped ? 'capped' : wallet.left() > 0 ? 'short' : 'out' }[why];
        // The ending and what the run cost, in one line; a line that already says what is left stands alone
        const cost = spent ? { key: why === 'won' ? 'spentWon' : 'spent', vars: { spent: tokensText(spent), left: tokensText(wallet.left()) } } : null;
        const alone = line === 'short' || line === 'out';
        if (line) say(scene, why === 'stopped' && !tried ? 'stoppedLooking' : line, { machine: machineName(row), tried, left: tokensText(wallet.left()), need: tokensText(need), most: tokensText(cap) }, alone ? null : cost);
        if (cost && (alone || !line)) say(scene, cost.key, cost.vars);
    }
    if (scene.hail !== h) return why;
    const tried = `Tried ${h.tried} ${h.tried === 1 ? 'attack' : 'attacks'}.`;
    // "Stopped." is the player's own Stop; any other ending says what happened
    const last = h.last;
    // A held machine is already compromised: a step up that fails says only that nothing more got in
    const said = why === 'end' ? (hadBefore || stepping ? 'Nothing more got in.' : 'Not compromised.')
        : why === 'stopped' ? 'Stopped.'
        : why === 'refused' ? refusalText(last?.answer?.reason)
        : why === 'failed' ? (last?.sent && !last.answer ? refusalText('no_answer') : h.tried || !assistant ? 'The attack could not be sent.' : 'The request could not be sent.')
        : 'The link is not ready.';
    h.message = why === 'empty' ? EMPTY_TEXT
        : why === 'out' ? (capped ? fillLine('capped', { most: tokensText(cap) }) : outLine(assistant, { left: wallet.left(), need }))
        : why === 'absent' || why === 'already' || why === 'none' ? ending
            : `${said} ${tried}`;
    // With no assistant to say it in the log, a run stopped from the console ends with the button's words there
    if (!assistant && h.fromConsole && h.message) { appendLine(logFor(scene.footholdId, { create: true }), [{ text: h.message, cls: 'note' }]); scene.resyncTerminal?.(); }
    // A win says itself in its own box; a machine with nothing to run leaves no line
    if (why === 'won' || !h.message) scene.hail = null;
    if (scene._reported || scene._ending) return why;
    // The machine's panel has gone with it: the view's own notice says so
    const lost = seen && why !== 'won' && !listed();
    if (lost) scene.hail = null;
    scene.redraw();
    if (lost) scene.showNotice?.(`That machine is no longer listed. ${tried}`);
    if (wonOn && scene.mounted === 'gui') scene.renderer.focusWin?.(wonOn);
    return why;
}
