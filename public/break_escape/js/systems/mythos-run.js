/**
 * THE ASSISTANT FROM THE ROOM: settings, reach and opening the console at a machine
 * =================================================================================
 *
 * What a cast in the room needs from the network side (the room's own code draws the button,
 * the outline, the walk and the signal). Three calls:
 *
 *   mythosConfig()                 null when the mission has no `networkView.assistant`, else
 *                                  { name, cry, tokens, more? } (tokens: left now; more: that tokens can be had)
 *   mythosReach(hostId)            Promise of { ok: true, footholdId, price } (`taken: true` for a machine
 *                                  with nothing more to gain, as the glow; add `unseen: true` when the
 *                                  machine is not seen yet on a network the player holds and can
 *                                  sweep; `price` is hail-runner.js runPrice, null when the run would
 *                                  cost nothing), or { ok: false, reason: 'no_route' | 'no_tokens' | 'slow' }
 *                                  ('slow': no answer in time, so nothing is known yet).
 *                                  Spends nothing; reads each held link's view (GET /network).
 *                                  A refusal for a machine seen only on a network that is down says
 *                                  which (`network`: its name as the player's view shows it), unless
 *                                  a link has not answered or has a network still to sweep.
 *   mythosFetch()                  fetches the view of each held link that has none yet (for the glow)
 *   mythosGlance(hostId)           'reach' | 'taken' | 'maybe' | 'none', at once, from the views
 *                                  already fetched: what the room's outline shows (no request).
 *   mythosAsk({ machine, price, unseen }) Promise of true to go on: asks once what the run can cost
 *                                  (the reach's `price`) through the game's yes/no; false on a no.
 *                                  `unseen` (the reach's) asks in the words for a machine not on the map yet.
 *   mythosOpen({ hostId, footholdId })  opens the network view in the full console at that machine
 *                                  and starts the run; resolves true once the view is open. The
 *                                  player's saved choice of view is not changed.
 *
 * hostId is the room object's `networkHost`, else its own id for a sign-in PC. Everything the
 * assistant says is a fixed line (minigames/network-view/mythos.js MYTHOS_LINES).
 */

import { assistantSettings, canStart, largestCost, MYTHOS_LINES } from '../minigames/network-view/mythos.js';
import { assistantWallet, assistantStamp, queueCast, owesLooking, seenMachine, runPrice, askPrice, withHeld } from '../minigames/network-view/hail-runner.js';
import { mythosOffer } from '../minigames/network-view/network-view-map.js';

const win = () => (typeof window !== 'undefined' ? window : {});
const settings = () => assistantSettings(win().gameScenario?.networkView?.assistant);

/** The mission's assistant, or null: `{ name, cry, tokens }` with the tokens left now. */
export function mythosConfig() {
    const s = settings();
    if (!s) return null;
    return { name: s.name, cry: s.cry, tokens: assistantWallet(s).left(), ...(s.topUps ? { more: MYTHOS_LINES.topUps } : {}) };
}

// The mission's starting number: the player's role's, else the declared global's, else the
// assistant's own. The bar is that long, or longer while the player holds more
function startCount(s, left) {
    const scenario = win().gameScenario;
    const name = s.tokensGlobal;
    const roleId = win().gameState?.globalVariables?.player_role;
    const role = (Array.isArray(scenario?.playerRoles) ? scenario.playerRoles : []).find(r => r?.id === roleId);
    const set = name ? role?.startGlobals?.[name] ?? scenario?.globalVariables?.[name] : null;
    return Math.max(Number.isFinite(set) && set > 0 ? set : s.tokens, left);
}

/** What the token bar draws, or null: `{ name, left, start, perJob }` (a typical job is two attacks). */
export function mythosMeter() {
    const s = settings();
    if (!s) return null;
    const left = assistantWallet(s).left();
    return { name: s.name, left, start: startCount(s, left), perJob: largestCost(2) };
}

/** The rows a link's view reaches: its own hosts and every further network that is not down. */
function viewRows(view) {
    const rows = Array.isArray(view?.hosts) ? [...view.hosts] : [];
    for (const b of Array.isArray(view?.networks) ? view.networks : []) {
        if (b && b.route !== 'down' && Array.isArray(b.hosts)) rows.push(...b.hosts);
    }
    return rows.filter(r => r && typeof r === 'object');
}

/** A network on this view the player could sweep (up, and not swept yet). */
const canSweep = (view) => (Array.isArray(view?.networks) ? view.networks : [])
    .some(b => b && b.route !== 'down' && b.swept === false);

/**
 * The name of the network, down from this view, that shows this machine, or null. Only a network the
 * player's view draws is named, so a refusal never names one they have not found.
 */
function downNetwork(view, hostId) {
    const b = (Array.isArray(view?.networks) ? view.networks : [])
        .find(n => n && n.route === 'down' && Array.isArray(n.hosts) && n.hosts.some(r => r?.id === hostId));
    return typeof b?.name === 'string' && b.name ? b.name : null;
}

/**
 * What the room's outline shows for a machine, from the views already fetched (no request, so it can
 * be asked every tick and follows the links as the views are refetched):
 *   'reach'  seen on a network a held link reaches, with something for Mythos to do
 *   'taken'  seen there, and nothing left for Mythos (hail-runner.js whatLeft, through mythosOffer)
 *   'maybe'  not seen, but a held link has a network still to sweep
 *   'none'   no held link reaches it, or it is not seen and a held link has no view fetched yet
 * The tap still asks the server (mythosReach), so a stale view never costs anything. Each view's
 * answer is kept (glanceIn) until that view is replaced or the assistant's paid, got or looked marks change.
 */
export function mythosGlance(hostId) {
    const s = settings();
    const links = win().networkLinks;
    if (!s || typeof hostId !== 'string' || !hostId || typeof links?.list !== 'function') return 'none';
    let maybe = false;
    let unknown = false;
    for (const f of links.list()) {
        const view = typeof links.lastView === 'function' ? links.lastView(f.id) : null;
        if (!view) { unknown = true; continue; }
        const seen = glanceIn(s, view, hostId);
        if (seen) return seen;
        if (canSweep(view)) maybe = true;
    }
    return maybe && !unknown ? 'maybe' : 'none';
}

let fetching = null;
/** Fetch the view of each held link that has none yet, once (the tap's own fetch). A failure leaves none. */
export function mythosFetch() {
    const links = win().networkLinks;
    if (!settings() || typeof links?.list !== 'function' || typeof links.view !== 'function') return Promise.resolve();
    const missing = links.list().filter(f => !links.lastView?.(f.id));
    if (!missing.length) return Promise.resolve();
    fetching ??= (async () => {
        try {
            await links.sync?.();
            await Promise.all(missing.map(f => links.view(f.id, { sync: false })));
        } catch (e) {
            console.warn('[mythos] view fetch failed', e);
        } finally {
            fetching = null;
        }
    })();
    return fetching;
}

// Per view object: { stamp, hosts: Map(hostId -> 'reach' | 'taken' | null) }, dropped with the view
const GLANCES = new WeakMap();

/** 'reach' or 'taken' for a machine this view shows (mythosOffer), null when it does not show it. */
function glanceIn(s, view, hostId) {
    const stamp = `${assistantStamp()}\n${s.name}`;
    let kept = GLANCES.get(view);
    if (!kept || kept.stamp !== stamp) { kept = { stamp, hosts: new Map() }; GLANCES.set(view, kept); }
    if (!kept.hosts.has(hostId)) {
        const row = viewRows(view).find(r => r.id === hostId);
        kept.hosts.set(hostId, row ? (mythosOffer(s, view, row, seenMachine(view, hostId)).offer ? 'reach' : 'taken') : null);
    }
    return kept.hosts.get(hostId);
}

/** The design's limit on working out the reach: after this the cast says there was no answer yet. */
export const REACH_LIMIT_MS = 1500;

/** Whether the player can reach this machine through a link they hold. Spends nothing. */
export async function mythosReach(hostId) {
    const s = settings();
    const links = win().networkLinks;
    if (!s || typeof hostId !== 'string' || !hostId || typeof links?.list !== 'function' || typeof links.view !== 'function') {
        return { ok: false, reason: 'no_route' };
    }
    const enough = (row) => canStart(assistantWallet(s).left(), { looking: owesLooking(s, hostId, row) });
    // The refusal says what is left and what beginning on this machine takes
    const tooFew = (row) => ({ ok: false, reason: 'no_tokens', left: assistantWallet(s).left(), need: largestCost(1, { started: !owesLooking(s, hostId, row) }) });
    let timer = null;
    const LATE = Symbol('late');
    const late = new Promise(resolve => { timer = setTimeout(() => resolve(LATE), links.reachLimitMs ?? REACH_LIMIT_MS); });
    const within = (p) => Promise.race([Promise.resolve(p).catch(() => null), late]);
    let answers;
    let synced;
    try {
        // One sync for them all, then every link's view together
        synced = await within(links.sync?.());
        const held = links.list();
        answers = await Promise.all(held.map(async f => ({ id: f.id, answer: await within(links.view(f.id, { sync: false })) })));
    } finally {
        clearTimeout(timer);
    }
    const unseen = [];
    const slow = [];
    let downAt = null;
    for (const { id, answer } of answers) {
        if (answer === LATE) slow.push(id);
        if (!answer?.ok) continue;
        const row = viewRows(answer.view).find(r => r.id === hostId);
        if (row) {
            // A machine already broken into opens as usual and costs nothing, so tokens do not matter
            if (row.session) return { ok: true, footholdId: id, session: true };
            // Nothing left (the glow's own rule, mythosOffer): nothing to buy, and nothing opens
            const seen = seenMachine(answer.view, hostId);
            const offer = mythosOffer(s, answer.view, row, seen);
            if (!offer.offer) return { ok: true, footholdId: id, taken: true, price: null, ...(typeof offer.waits === 'string' ? { waits: offer.waits } : {}) };
            return enough(row) ? { ok: true, footholdId: id, price: withHeld(runPrice(s, seen.view, seen.row, hostId), answer.view) } : tooFew(row);
        }
        if (canSweep(answer.view)) unseen.push(id);
        downAt ??= downNetwork(answer.view, hostId);
    }
    if (!unseen.length) {
        if (slow.length || synced === LATE) return { ok: false, reason: 'slow' };
        return { ok: false, reason: 'no_route', ...(downAt ? { network: downAt } : {}) };
    }
    // The attacks held are the player's, the same on every link: any link's view counts them
    const heldView = answers.find(a => a.answer?.ok)?.answer.view ?? null;
    // A link that has not answered may still hold it: the run goes on to it after the others
    const [footholdId, ...others] = [...unseen, ...slow];
    // A machine drawn on a down network is on the map: it is not asked about as one that is not
    return enough(null) ? { ok: true, footholdId, ...(downAt ? {} : { unseen: true }), price: withHeld(runPrice(s, null, null, hostId), heldView), ...(others.length ? { others } : {}) } : tooFew(null);
}

/** Ask once what a run can cost: `price` from mythosReach. Sends and spends nothing. */
export function mythosAsk({ machine, price, unseen = false } = {}) {
    return askPrice(settings(), { machine, price, unseen, w: win() });
}

/**
 * Open the network view in the full console at this machine, and start the run there. `cap` is the
 * most the player agreed to spend (the asked price's figure): the run stops before going past it.
 */
export async function mythosOpen({ hostId, footholdId, others = [], cap = null } = {}) {
    const links = win().networkLinks;
    if (!settings() || typeof hostId !== 'string' || !hostId || typeof footholdId !== 'string' || !footholdId) return false;
    if (typeof links?.open !== 'function' || !links.get?.(footholdId)) return false;
    queueCast({ footholdId, hostId, others, ...(Number.isFinite(cap) ? { cap } : {}) });
    links.open(footholdId);
    // A view that did not open leaves no cast waiting for the next one
    queueCast(null);
    const open = win().MinigameFramework?.currentMinigame;
    return !!open && open.footholdId === footholdId;
}
