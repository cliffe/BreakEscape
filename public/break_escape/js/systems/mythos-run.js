/**
 * THE ASSISTANT FROM THE ROOM: settings, reach and opening the console at a machine
 * =================================================================================
 *
 * What a cast in the room needs from the network side (the room's own code draws the button,
 * the outline, the walk and the signal). Three calls:
 *
 *   mythosConfig()                 null when the mission has no `networkView.assistant`, else
 *                                  { name, cry, tokens } (tokens: left now)
 *   mythosReach(hostId)            Promise of { ok: true, footholdId } (add `unseen: true` when the
 *                                  machine is not seen yet on a network the player holds and can
 *                                  sweep), or { ok: false, reason: 'no_route' | 'no_tokens' | 'slow' }
 *                                  ('slow': no answer in time, so nothing is known yet).
 *                                  Spends nothing; reads each held link's view (GET /network).
 *   mythosOpen({ hostId, footholdId })  opens the network view in the full console at that machine
 *                                  and starts the run; resolves true once the view is open. The
 *                                  player's saved choice of view is not changed.
 *
 * hostId is the room object's `networkHost`, else its own id for a sign-in PC. Everything the
 * assistant says is a fixed line (minigames/network-view/mythos.js MYTHOS_LINES).
 */

import { assistantSettings, canStart, largestCost } from '../minigames/network-view/mythos.js';
import { assistantWallet, queueCast, owesLooking, nothingLeft, seenMachine } from '../minigames/network-view/hail-runner.js';

const win = () => (typeof window !== 'undefined' ? window : {});
const settings = () => assistantSettings(win().gameScenario?.networkView?.assistant);

/** The mission's assistant, or null: `{ name, cry, tokens }` with the tokens left now. */
export function mythosConfig() {
    const s = settings();
    if (!s) return null;
    return { name: s.name, cry: s.cry, tokens: assistantWallet(s).left() };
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
    for (const { id, answer } of answers) {
        if (answer === LATE) slow.push(id);
        if (!answer?.ok) continue;
        const row = viewRows(answer.view).find(r => r.id === hostId);
        if (row) {
            // A machine already broken into opens as usual and costs nothing, so tokens do not matter
            if (row.session) return { ok: true, footholdId: id, session: true };
            const seen = seenMachine(answer.view, hostId);
            if (nothingLeft(s, seen.view, seen.row)) return { ok: true, footholdId: id };
            return enough(row) ? { ok: true, footholdId: id } : tooFew(row);
        }
        if (canSweep(answer.view)) unseen.push(id);
    }
    if (!unseen.length) return { ok: false, reason: slow.length || synced === LATE ? 'slow' : 'no_route' };
    // A link that has not answered may still hold it: the run goes on to it after the others
    const [footholdId, ...others] = [...unseen, ...slow];
    return enough(null) ? { ok: true, footholdId, unseen: true, ...(others.length ? { others } : {}) } : tooFew(null);
}

/** Open the network view in the full console at this machine, and start the run there. */
export async function mythosOpen({ hostId, footholdId, others = [] } = {}) {
    const links = win().networkLinks;
    if (!settings() || typeof hostId !== 'string' || !hostId || typeof footholdId !== 'string' || !footholdId) return false;
    if (typeof links?.open !== 'function' || !links.get?.(footholdId)) return false;
    queueCast({ footholdId, hostId, others });
    links.open(footholdId);
    // A view that did not open leaves no cast waiting for the next one
    queueCast(null);
    const open = win().MinigameFramework?.currentMinigame;
    return !!open && open.footholdId === footholdId;
}
