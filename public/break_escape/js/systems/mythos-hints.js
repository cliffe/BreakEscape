/**
 * Mythos hints at a locked door or object (tmp/handover/hack1/MYTHOS_HINTS.md; the server's answer is
 * app/models/break_escape/mythos_hints.rb, its contract in tmp/handover/hack1/REPORT_HINTS_1.md).
 * The player casts Mythos at a lock; this asks the server for a free quote, asks the player once when
 * it costs (the game's yes/no with its 300 ms arm), buys, takes HINT from the wallet only when the
 * server says `charged`, shows the line and files it in the Notebook under a key, so asking again at
 * the same lock replaces the entry. mythos-run.js loads this on demand (mythosHint).
 * Everything the server sends is shown as text: gameAlert and the Notebook never read it as markup.
 */
import { HINT, tokensText, withTopUps } from '../minigames/network-view/mythos.js';
import { assistantWallet } from '../minigames/network-view/hail-runner.js';
import { currentClockText } from './game-clock.js';

/** Every fixed line this module shows. {name} is the assistant's name. */
export const HINT_LINES = Object.freeze({
    question: 'Ask {name} about {thing}? {cost} tokens, {left} left.',
    yes: 'Ask',
    no: 'Not now',
    tooFew: 'Not enough {name} tokens for a hint: {left} left, {need} needed. Nothing spent.',
    failed: "{name} couldn't get an answer just now. Nothing spent. Try again.",
    nothingSpent: 'Nothing spent.',
    noteTitle: '{name} on {thing}',
    noteText: 'When I looked ({when}), {name} said: {line}'
});

const fill = (key, vars) => Object.entries(vars)
    .reduce((text, [k, v]) => text.split(`{${k}}`).join(String(v)), HINT_LINES[key]);

/** The Notebook key of the hint at one lock: asking again there replaces the entry. */
export const hintNoteKey = (kind, id) => `mythos-hint:${kind}:${id}`;

/** A free answer says nothing was spent, once. */
export const freeLine = (line) => (/Nothing spent\.?\s*$/.test(line) ? line : `${line} ${HINT_LINES.nothingSpent}`);

let busy = null;
// The last message shown here (gameAlert's handle): the next one takes it down, or the newer answer waits
// cut off under it. Nothing is lost, each answer is in the Notebook.
let shown = null;
/** A hint is under way: a second press does nothing until it ends. */
export const hintBusy = () => busy !== null;

/**
 * One hint, start to end. Resolves to { status } for the tests and the cast:
 * 'off' (no assistant, nothing sent), 'busy', 'failed', 'free', 'few', 'declined', 'left', 'bought'.
 * @param {object} o
 * @param {object} o.settings - assistantSettings(...) of the mission, or null (then nothing is sent)
 * @param {'door'|'object'} o.kind
 * @param {string} o.id - the locked room's id for a door, the object's id otherwise
 * @param {string} [o.thing] - how the question names it ('this door', 'the filing cabinet')
 * @param {function} [o.here] - false once the player has left the room the ask started in
 * @param {function} [o.now] - the time shown in the Notebook entry: the game's own clock text (currentClockText)
 */
export async function askHint({ settings, kind, id, thing = 'this lock', here = () => true, w = window, client = w?.ApiClient, now = currentClockText } = {}) {
    if (!settings?.name || (kind !== 'door' && kind !== 'object') || typeof id !== 'string' || !id) return { status: 'off' };
    if (busy) return { status: 'busy' };
    const mine = {};
    busy = mine;
    try {
        return await run({ settings, kind, id, thing: String(thing), here, w, client, now });
    } finally {
        if (busy === mine) busy = null;
    }
}

async function run({ settings, kind, id, thing, here, w, client, now }) {
    const name = settings.name;
    const say = (text, whole = false) => {
        if (shown) w.removeNotification?.(shown);
        shown = w.gameAlert?.(String(text), 'info', name, whole ? 8000 : 6000, whole ? { whole: true } : {}) || null;
    };
    const failed = () => { say(fill('failed', { name })); return { status: 'failed' }; };
    const post = async (buy) => {
        try {
            const a = await client.mythosHint(kind, id, { buy });
            return a && a.success === true ? a : null;
        } catch (e) {
            return null;
        }
    };
    const file = (line) => {
        const when = String(now());
        w.addNote?.(fill('noteTitle', { name, thing }), fill('noteText', { when, name, line }), false, null, { key: hintNoteKey(kind, id) });
    };
    const show = (line, free) => {
        say(free ? freeLine(line) : line, true);
        file(line);
    };

    if (typeof client?.mythosHint !== 'function' || w.navigator?.onLine === false) return failed();
    const quote = await post(false);
    if (!quote) return failed();
    if (!here()) return { status: 'left' };
    if (!(Number(quote.cost) > 0)) {
        if (typeof quote.line !== 'string' || !quote.line) return failed();
        show(quote.line, true);
        return { status: 'free' };
    }

    const wallet = assistantWallet(settings);
    const left = wallet.left();
    if (!(left >= HINT)) {
        w.healthUI?.blinkTokens?.();
        say(withTopUps(settings, fill('tooFew', { name, left: tokensText(left), need: tokensText(HINT) })), true);
        return { status: 'few' };
    }
    // No yes/no on the page: nothing is bought unasked
    if (typeof w.gameConfirm !== 'function') return { status: 'declined' };
    let yes = false;
    try {
        yes = (await w.gameConfirm(fill('question', { name, thing, cost: tokensText(HINT), left: tokensText(left) }), HINT_LINES.yes, HINT_LINES.no, { armMs: 300 })) === true;
    } catch (e) { yes = false; }
    if (!yes) return { status: 'declined' };
    if (!here()) return { status: 'left' };

    const bought = await post(true);
    if (!bought || typeof bought.line !== 'string' || !bought.line) return failed();
    if (bought.charged === true) wallet.charge(HINT);
    show(bought.line, bought.charged !== true);
    return { status: 'bought', charged: bought.charged === true };
}
