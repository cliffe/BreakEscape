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
 *                                  sweep), or { ok: false, reason: 'no_route' | 'no_tokens' }.
 *                                  Spends nothing; reads each held link's view (GET /network).
 *   mythosOpen({ hostId, footholdId })  opens the network view in the full console at that machine
 *                                  and starts the run; resolves true once the view is open. The
 *                                  player's saved choice of view is not changed.
 *
 * hostId is the room object's `networkHost`, else its own id for a sign-in PC. Everything the
 * assistant says is a fixed line (minigames/network-view/mythos.js MYTHOS_LINES).
 */

import { assistantSettings, canStart } from '../minigames/network-view/mythos.js';
import { assistantWallet, queueCast } from '../minigames/network-view/hail-runner.js';

const win = () => (typeof window !== 'undefined' ? window : {});
const settings = () => assistantSettings(win().gameScenario?.networkView?.assistant);

/** The mission's assistant, or null: `{ name, cry, tokens }` with the tokens left now. */
export function mythosConfig() {
    const s = settings();
    if (!s) return null;
    return { name: s.name, cry: s.cry, tokens: assistantWallet(s).left() };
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

/** Whether the player can reach this machine through a link they hold. Spends nothing. */
export async function mythosReach(hostId) {
    const s = settings();
    const links = win().networkLinks;
    if (!s || typeof hostId !== 'string' || !hostId || typeof links?.list !== 'function' || typeof links.view !== 'function') {
        return { ok: false, reason: 'no_route' };
    }
    const enough = () => canStart(assistantWallet(s).left());
    let unseenAt = null;
    for (const f of links.list()) {
        let answer = null;
        try { answer = await links.view(f.id); } catch (e) { answer = null; }
        if (!answer?.ok) continue;
        const row = viewRows(answer.view).find(r => r.id === hostId);
        if (row) {
            // A machine already broken into opens as usual and costs nothing, so tokens do not matter
            if (row.session || enough()) return { ok: true, footholdId: f.id };
            return { ok: false, reason: 'no_tokens' };
        }
        if (!unseenAt && canSweep(answer.view)) unseenAt = f.id;
    }
    if (!unseenAt) return { ok: false, reason: 'no_route' };
    return enough() ? { ok: true, footholdId: unseenAt, unseen: true } : { ok: false, reason: 'no_tokens' };
}

/** Open the network view in the full console at this machine, and start the run there. */
export async function mythosOpen({ hostId, footholdId } = {}) {
    const links = win().networkLinks;
    if (!settings() || typeof hostId !== 'string' || !hostId || typeof footholdId !== 'string' || !footholdId) return false;
    if (typeof links?.open !== 'function' || !links.get?.(footholdId)) return false;
    queueCast({ footholdId, hostId });
    links.open(footholdId);
    // A view that did not open leaves no cast waiting for the next one
    queueCast(null);
    const open = win().MinigameFramework?.currentMinigame;
    return !!open && open.footholdId === footholdId;
}
