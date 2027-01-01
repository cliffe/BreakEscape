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

import { hailMaryRuns, stopReason } from './hail-mary.js';
import {
    findTechnique, rowFindings, isWrongPick, refusalText, rowServices, checkTarget, findingNeeds, needLine, isFixed, workedOn, maskKinds
} from './ops-model.js';
import { appendLine, logFor } from './terminal-format.js';
import { writeGlobal } from '../../systems/global-writer.js';
import {
    TOKEN_COSTS, attackCost, tokensLeft, afterCharge, largestCost, canStart, canAttack, consoleLine, vulnsWord, fitsWord, fillLine, outKey
} from './mythos.js';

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
const paidKey = (settings, hostId) => `mythos-looked:${(typeof window !== 'undefined' && window.breakEscapeConfig?.gameId) || ''}:${settings.name}:${hostId}`;
const stored = () => (typeof window !== 'undefined' && window.breakEscapeConfig?.gameId ? window.localStorage : null);
function lookedPaid(settings, hostId) {
    const k = paidKey(settings, hostId);
    try { return PAID.has(k) || stored()?.getItem(k) === '1'; } catch (e) { return false; }
}
function markPaid(settings, hostId) {
    const k = paidKey(settings, hostId);
    PAID.add(k);
    try { stored()?.setItem(k, '1'); } catch (e) { /* storage full or blocked: this page still knows */ }
}

// A sign-in (or record) taken from a vulnerability is remembered under the paid mark's key, so a Restart
// clears it too. The server answers success to any card on a used one, and a finding row only says it
// was used in missions that keep the knack.
const gotKey = (settings, hostId, findingId) => `${paidKey(settings, hostId)}:got:${findingId}`;
function hasGot(settings, hostId, findingId) {
    const k = gotKey(settings, hostId, findingId);
    try { return PAID.has(k) || stored()?.getItem(k) === '1'; } catch (e) { return false; }
}
function markGot(settings, hostId, findingId) {
    const k = gotKey(settings, hostId, findingId);
    PAID.add(k);
    try { stored()?.setItem(k, '1'); } catch (e) { /* storage full or blocked: this page still knows */ }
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
 * Whether something was taken from this machine and no attack is left to run on it. `view` and `row`
 * are the masked ones (seenMachine).
 */
export function nothingLeft(settings, view, row, workedBy = null, kindShown = null) {
    if (!settings || !row || !rowFindings(row).some(f => hasGot(settings, row.id, f.id))) return false;
    return !owesLooking(settings, row.id, row)
        && hailMaryRuns(view, row, { workedBy, kindShown }).every(r => hasGot(settings, row.id, r.findingId));
}

/** Whether a run on this machine would have the looking to pay: not paid before, and something left to look at. */
export function owesLooking(settings, hostId, row) {
    if (!settings || lookedPaid(settings, hostId)) return false;
    return !(row && row.scanned === true
        && rowServices(row).every(s => rowFindings(row, s.name).length)
        && rowFindings(row).every(f => f.status !== 'unconfirmed'));
}

/** For tests: forget the in-memory counts. */
export function forgetAssistantMemory() { MEMORY.clear(); PAID.clear(); TURNS.clear(); }

// A cast waiting for the view it opens: { footholdId, hostId }, taken once by the view's starter
let queuedCast = null;
export function queueCast(cast) { queuedCast = cast && typeof cast.hostId === 'string' ? { ...cast } : null; }
export function takeCast(footholdId) {
    const c = queuedCast;
    queuedCast = null;
    return c && (!c.footholdId || c.footholdId === footholdId) ? c : null;
}

// A machine not found yet has no name to show: its id is the mission's, and may say what it is
const machineName = (row) => row?.name || row?.hostname || 'that machine';

/** The scene's run is over when the screen is closing or no longer live. */
const goneFor = (scene) => () => !!(scene._reported || scene._ending || !scene.gameState?.isActive || scene.status !== 'ready');

/** The run's own moves carry `halted`: the scene turns away any other while a run is on. */
const own = (scene, h) => { const gone = goneFor(scene); return { halted: () => h.stopped || gone() }; };

/** A move that went wrong: the player's Stop, a link no longer ready, or a request that failed. */
const unreached = (scene, h) => (h.stopped ? 'stopped' : goneFor(scene)() ? 'inactive' : 'failed');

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
    el.textContent = fillLine('meter', { left: (scene.mythosWallet ??= assistantWallet(scene.assistant)).left() });
}

/** The token bar blinks when a run is refused for lack of tokens (ui/health-ui.js). */
const blink = () => { if (typeof window !== 'undefined') window.healthUI?.blinkTokens?.(); };

/** A line the assistant says, into this foothold's log (the console and the friendly view's log panel). */
function say(scene, key, vars = {}) {
    if (!scene.assistant || scene._reported || scene._ending) return;
    const turn = TURNS.get(key) ?? 0;
    TURNS.set(key, turn + 1);
    appendLine(logFor(scene.footholdId, { create: true }), [{ text: consoleLine(scene.assistant.name, key, vars, turn), cls: 'note' }]);
    scene.resyncTerminal?.();
    drawMeter(scene);
}

/** Whether a move's request reached the server (a refusal did; a press turned away or a request with no answer did not). */
const reached = (out) => !!out?.sent && out.answer !== null && out.answer !== undefined;

/** The wait between two steps, cut short by Stop. */
function pause(scene, h) {
    if (h.stopped) return Promise.resolve();
    return new Promise(resolve => {
        const timer = setTimeout(resolve, scene.hailGapMs);
        h.wake = () => { clearTimeout(timer); resolve(); };
    });
}

/** The button: start on this machine, or stop the one running. */
export function hailPress(scene, rowId) {
    if (scene.hail?.running) { stopHail(scene); return; }
    runHail(scene, rowId);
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

/** Before an assistant's run: sweep until the machine shows, then scan it. Resolves the row, or a reason to stop. */
async function findAndScan(scene, rowId, h, spend) {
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
        if (rowNow()) spend.start();
        await pause(scene, h);
    }
    const row = rowNow();
    if (row.session) { say(scene, 'already', { machine: machineName(row) }); return { why: 'already' }; }
    const scan = scene.currentOffers().find(o => o.action === 'scan' && o.target === rowId);
    if (scan && row.scanned !== true) {
        if (h.stopped || gone()) return { why: 'stopped' };
        say(scene, 'scan', { machine: machineName(row) });
        const out = h.last = await scene.dispatch(scan, undefined, own(scene, h));
        if (!reached(out)) return { why: unreached(scene, h) };
        spend.start();
        if (out.answer?.success === false) return { why: 'refused' };
        await pause(scene, h);
    }
    return { row: rowNow() };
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
        if (out.answer?.success === false) return 'refused';
        await pause(scene, h);
        return null;
    };
    const row = rowNow();
    if (!row) return 'failed';
    const machine = machineName(row);
    for (const service of rowServices(row)) {
        if (rowFindings(rowNow(), service.name).length) continue;
        const why = await send('check', checkTarget(rowId, service.name), 'check', { service: service.label, machine });
        if (why) return why;
    }
    for (const f of rowFindings(rowNow())) {
        if (f.status !== 'unconfirmed') continue;
        const why = await send('confirm', f.id, 'confirm', { finding: f.alias ?? 'the finding' });
        if (why) return why;
    }
    return h.stopped || gone() ? 'stopped' : null;
}

/** Why each finding that gets no attack is left out, one line each. */
function saySkipped(scene, row, queue) {
    const a = scene.assistant;
    for (const f of rowFindings(row)) {
        if (queue.some(r => r.findingId === f.id)) continue;
        const finding = f.alias ?? 'One finding';
        const unmet = findingNeeds(f).find(n => n.met !== true);
        if (f.status === 'false') say(scene, 'falseFinding', { finding });
        else if (isFixed(f)) say(scene, 'fixedFinding', { finding });
        else if (unmet) say(scene, 'needs', { finding, need: needLine(unmet) });
        else if (hasGot(a, row.id, f.id) || workedOn(scene.view, f, scene.workedBy)) say(scene, 'used', { finding });
        else say(scene, 'noAttack', { finding });
    }
}

/**
 * Every matching attack on one machine, one at a time, each through the Run button's own path
 * (`dispatch`). Resolves the reason it ended: 'won', 'stopped', 'failed', 'refused', 'end',
 * 'out' (no tokens left), 'absent' (not on a network held), 'already', 'none' (nothing to attack).
 */
export async function runHail(scene, rowId) {
    const gone = goneFor(scene);
    const assistant = scene.assistant || null;
    // One run at a time, and none while another request is still out
    if (!(assistant || scene.hailMary) || scene.hail?.running || scene.pending?.size || scene.running || gone()) return null;
    const wallet = assistant ? (scene.mythosWallet ??= assistantWallet(assistant)) : null;
    let spent = 0;
    let made = 0; // attacks charged in this run: the first costs more than the rest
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
    // Vulnerabilities refused for a need the view did not yet show
    const skip = new Set();
    const seenNow = () => seenMachine(scene.terminalView(), rowId, scene.kindShown);
    const runsNow = () => {
        const { view, row } = seenNow();
        if (!row || !scene.allRows().some(r => r.id === rowId)) return [];
        return hailMaryRuns(view, row, { workedBy: scene.workedBy, kindShown: scene.kindShown })
            .filter(r => !skip.has(r.findingId) && !(assistant && hasGot(assistant, rowId, r.findingId)));
    };
    const key = (r) => JSON.stringify([r.findingId, r.attackId]);
    // Already in comes before the tokens: there is nothing to buy
    const start = assistant && !rowAtStart?.session ? seenNow() : null;
    const taken = !!start && nothingLeft(assistant, start.view, start.row, scene.workedBy, scene.kindShown);
    if (assistant && (rowAtStart?.session || taken)) {
        const vars = { machine: machineName(rowAtStart) };
        const said = taken ? 'taken' : 'already';
        scene.hail = { rowId, running: false, stopped: false, tried: 0, total: 0, name: '', message: fillLine(said, vars) };
        say(scene, said, vars);
        scene.redraw();
        return 'already';
    }
    const looking = !!assistant && owesLooking(assistant, rowId, rowAtStart);
    if (assistant && !canStart(wallet.left(), { looking })) {
        const short = { left: wallet.left(), need: largestCost(1, { started: !looking }) };
        scene.hail = { rowId, running: false, stopped: false, tried: 0, total: 0, name: '', message: fillLine(outKey(short.left), { name: assistant.name, ...short }) };
        say(scene, outKey(short.left), short);
        blink();
        scene.redraw();
        return 'out';
    }
    let queue = runsNow();
    // Without the assistant, the button only starts on a machine with something to run
    if (!assistant && !queue.length) return null;
    const h = scene.hail = { rowId, running: true, stopped: false, tried: 0, total: queue.length, name: '', message: '' };
    scene.redraw();
    drawMeter(scene);
    let why = null;
    let need = 0;   // what the attack the tokens would not pay for costs
    let wonOn = null;
    let grant = null;
    let ending = '';
    // A machine that leaves the view once it has been listed ends the run
    const listed = () => scene.allRows().some(r => r.id === rowId);
    let seen = !!rowAtStart;
    try {
        if (assistant) {
            const found = await findAndScan(scene, rowId, h, spend);
            seen ||= listed();
            why = found.why || await lookOver(scene, rowId, h, spend);
            if (!why) {
                queue = runsNow();
                h.total = queue.length;
                const row = scene.allRows().find(r => r.id === rowId);
                const findings = rowFindings(row);
                saySkipped(scene, row, queue);
                if (!queue.length && findings.some(f => hasGot(assistant, rowId, f.id))) {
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
                    say(scene, 'plan', { vulns: vulnsWord(open), fits: fitsWord(queue.length) });
                    // What the looking has already cost this run, and the most the attacks can add
                    say(scene, 'largest', { tokens: spent + largestCost(queue.length, { started: true }) });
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
            const offer = scene.currentOffers().find(o => o.action === 'use'
                && o.ids?.findingId === next.findingId && o.ids?.techniqueId === next.attackId);
            if (!offer) continue;
            h.total = h.tried + 1 + queue.length;
            h.tried += 1;
            h.name = findTechnique(scene.view, next.attackId)?.name ?? '';
            if (assistant) say(scene, 'trying', { attack: h.name || next.attackId });
            scene.redraw();
            const out = h.last = await scene.dispatch(offer, undefined, own(scene, h));
            if (!out?.sent) h.tried -= 1;
            // Taken before: the server says so, and it costs nothing
            const again = !!assistant && out?.answer?.already === true && out.answer.grant !== 'session';
            if (assistant && reached(out) && !again) spend.attack();
            if (out?.answer?.reason === 'need_unmet') skip.add(next.findingId);
            why = stopReason(out, { stopped: h.stopped, last: !queue.length });
            if (why === 'won') {
                wonOn = next.findingId;
                grant = out.answer.grant;
                if (assistant && out.answer.grant !== 'session') markGot(assistant, rowId, next.findingId);
                if (again) {
                    why = 'already';
                    ending = fillLine('taken', { machine: machineName(scene.allRows().find(r => r.id === rowId)) });
                    say(scene, 'taken', { machine: machineName(scene.allRows().find(r => r.id === rowId)) });
                }
            }
            if (!why && assistant && isWrongPick(out?.answer)) say(scene, 'wrongPick');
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
    if (assistant) {
        const row = scene.allRows().find(r => r.id === rowId);
        const tried = h.tried;
        const won = grant === 'credential' ? 'wonSignIn' : grant === 'record' ? 'wonRecord' : 'won';
        const line = { won, end: 'nothing', stopped: 'stopped', refused: 'refused', failed: 'failed', out: wallet.left() > 0 ? 'short' : 'out' }[why];
        if (line) say(scene, why === 'stopped' && !tried ? 'stoppedLooking' : line, { machine: machineName(row), tried, left: wallet.left(), need });
        if (spent) say(scene, why === 'won' ? 'spentWon' : 'spent', { spent, left: wallet.left() });
    }
    if (scene.hail !== h) return why;
    const tried = `Tried ${h.tried} ${h.tried === 1 ? 'attack' : 'attacks'}.`;
    // "Stopped." is the player's own Stop; any other ending says what happened
    const last = h.last;
    const said = why === 'end' ? 'Not compromised.'
        : why === 'stopped' ? 'Stopped.'
        : why === 'refused' ? refusalText(last?.answer?.reason)
        : why === 'failed' ? (last?.sent && !last.answer ? refusalText('no_answer') : h.tried || !assistant ? 'The attack could not be sent.' : 'The request could not be sent.')
        : 'The link is not ready.';
    h.message = why === 'out' ? fillLine(outKey(wallet.left()), { name: assistant.name, left: wallet.left(), need })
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
