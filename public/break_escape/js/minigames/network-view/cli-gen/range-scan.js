/**
 * RANGE VERSION SCAN (H8)
 * =======================
 * `nmap -sV <range>`: the existing scan request for each host the sweep already found, one after another, in
 * address order, printed as one nmap report with one closing line. A host no sweep has listed is never asked about
 * and never named. The Terminal runs the steps (network-view-terminal.js), one as each answer lands.
 */
import { isHostRow } from '../ops-model.js';
import { hostAddress } from '../terminal-grammar.js';
import { nowMs } from '../terminal-clock.js';
import { startedNow, scannedEmpty, scanEmpty, scanListed } from '../terminal-format.js';
import { rangeSize } from './defaults.js';
import { ownRangeLine, SERVICE_DETECTION } from './scanner-output.js';

const NOTHING_SWEPT = 'No host is listed on <range> yet. Run nmap -sn <range> first.';
const STILL_OUT = 'The earlier scan of <address> has not answered yet, so it is not in this report.';

/** An address as a number to order by; a host with none goes last. */
const order = (address) => /^\d{1,3}(\.\d{1,3}){3}$/.test(address || '')
    ? address.split('.').reduce((n, part) => n * 256 + Number(part), 0)
    : Number.MAX_SAFE_INTEGER;

/** The listed hosts of one network, swept and answering, in address order. */
function hostsIn(view, networkId) {
    const block = (view?.networks || []).find(b => b?.id === networkId) ?? null;
    if (block && (block.swept === false || block.route === 'down')) return null;
    const rows = (block ? block.hosts : view?.hosts) || [];
    return rows.filter(r => r && isHostRow(r) && r.responding !== false)
        .map(r => ({ id: r.id, at: order(hostAddress(view, r)) }))
        .sort((a, b) => a.at - b.at || String(a.id).localeCompare(String(b.id)))
        .map(h => h.id);
}

/**
 * `{ note }` when nothing can be scanned, else `{ lines, steps }`: the start line, and the items the Terminal works
 * through. `args`: `{ networkId, range, ports }` (terminal-grammar.js doNmap).
 */
export function planRange(view, args) {
    const range = args?.range || args?.networkId;
    const hosts = hostsIn(view, args?.networkId);
    const size = rangeSize(args?.range) || 256;
    // Swept, and nothing listed answers: nmap's own report of that, not the advice to sweep
    const swept = !!hosts && (view?.networks || []).find(b => b?.id === args?.networkId)?.swept === true;
    if (swept && !hosts.length) return { lines: [...startedNow(view), ...rangeDone({ size, at: nowMs() }, [])] };
    if (!hosts?.length) return { note: NOTHING_SWEPT.replace(/<range>/g, () => String(range)) };
    const typed = { ports: args?.ports ?? null, versions: true };
    return {
        lines: startedNow(view),
        steps: [
            ...hosts.map((hostId, i) => ({ hostId, typed, before: i, of: hosts.length })),
            { done: { size, at: nowMs() } }
        ]
    };
}

/**
 * What one host's step does, decided when its turn comes: `{ offer }` to send, `{ lines }` to print from the view
 * (a host scanned before), or nothing.
 */
export function rangeStep(step, view, offers, log) {
    const { hostId, typed } = step;
    const row = hostsRow(view, hostId);
    if (!row) return {};
    const args = { hostId, word: hostAddress(view, row) || hostId, ...typed };
    const repeat = (lines) => ({ lines: lines.filter(ownRangeLine) });
    if (scannedEmpty(log, hostId, view)) return repeat(scanEmpty(args, view));
    const offer = (offers || []).find(o => o?.action === 'scan' && (o.ids?.hostId ?? o.target) === hostId);
    // Still out from before (stopped with Ctrl+C, or sent from the map): say so, never send it twice
    if (offer) return offer.pending ? { lines: [[{ text: STILL_OUT.replace('<address>', () => args.word), cls: 'note' }]] } : { offer };
    return row.scanned === true ? repeat(scanListed(args, view)) : {};
}

function hostsRow(view, hostId) {
    const rows = [...(view?.networks || []).flatMap(b => b?.hosts || []), ...(view?.hosts || [])];
    return rows.find(r => r?.id === hostId) ?? null;
}

const textOf = (line) => line.map(s => s.text).join('');

/** The closing lines, counting the host reports printed since the range began (`lines`: the log's lines, from there). */
export function rangeDone(done, lines) {
    const up = lines.filter(l => textOf(l).startsWith('Nmap scan report for ')).length;
    const seconds = Math.max(0.2, (nowMs() - done.at) / 1000) || 0.2;
    const closing = up ? [[{ text: SERVICE_DETECTION, cls: 'note' }]] : [];
    return [...closing, [{ text: `Nmap done: ${done.size} IP address${done.size === 1 ? '' : 'es'} (${up} host${up === 1 ? '' : 's'} up) scanned in ${seconds.toFixed(2)} seconds` }]];
}
