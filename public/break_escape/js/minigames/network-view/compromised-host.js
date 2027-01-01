/**
 * What "compromised" means for a machine, shared by the network map (minigames/network-view) and
 * the marks in the room (systems/compromise-marks.js), so the two agree.
 */
import { isTechniqueSession, rowFindings, workedOn } from './ops-model.js';
import { hostAction, downState } from './view-controls.js';

const plain = (list) => (Array.isArray(list) ? list : []).filter(r => r && typeof r === 'object' && r.id);

/** The map's blocks of a view: `[{ block, own, rows, down }]`. */
export function mapBlocks(view) {
    const own = view?.network?.id ?? null;
    const nets = (Array.isArray(view?.networks) ? view.networks : []).filter(b => b && typeof b === 'object' && b.id);
    const ownBlock = nets.find(b => b.id === own && b.route !== 'down') || null;
    const down = view?.responding === false;
    // The own network down with a session kept there: its greyed block says it, not "Nothing answers" as well
    const hosts = plain(view?.hosts);
    const ownDown = !down && !hosts.length && nets.some(b => b.id === own && b.route === 'down');
    const out = ownDown ? [] : [{ block: ownBlock, own: true, rows: hosts, down }];
    for (const b of nets) {
        if (b.id === own && b.route !== 'down') continue;
        out.push({ block: b, own: false, rows: plain(b.hosts), down: b.route === 'down' });
    }
    return out;
}

/**
 * Whether the map shows this row as Compromised. A saved sign-in alone is not enough; a session a
 * finding gave counts only while held (a fresh win, or the row's technique session), a record for good.
 */
export function rowCompromised(row, view = null, workedBy = null) {
    if (!row || downState(row).down) return false;
    if (isTechniqueSession(row.session)) return true;
    if (row.kind === 'pc' && hostAction(row) === 'open') return true;
    return rowFindings(row).some(f => {
        const w = workedOn(view, f, workedBy);
        return w?.grant === 'record' || (w?.grant === 'session' && !!w.fresh);
    });
}

// What worked on which finding, kept while the game page is open: the server says so only for some games
const WINS = new WeakMap();
export function rememberedWins() {
    const game = typeof window !== 'undefined' ? window.gameState : null;
    if (!game || typeof game !== 'object') return new Map();
    if (!WINS.has(game)) WINS.set(game, new Map());
    return WINS.get(game);
}
