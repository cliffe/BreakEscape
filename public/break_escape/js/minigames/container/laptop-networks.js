/**
 * The laptop's Networks app (EH1 laptop plan s3): one list of the networks joined (Wi-Fi and
 * planted devices) and the access points nearby (the player's room). A joined one opens its
 * machines (window.networkLinks.open); a nearby one goes to the same join as a click on the
 * access point (networkLinks.interactWifiAp), then on to its machines. X on the machines comes
 * back to the list, X on the list goes back to the laptop.
 *
 * Uses only what the browser already holds: no request of its own, and no key is ever listed.
 * Names are scenario text: textContent only. Opened by laptop-apps.js kind 'networks' through
 * window.laptopNetworks.
 */
import { MinigameScene } from '../framework/base-minigame.js';
import { MinigameFramework } from '../framework/minigame-manager.js';

export const SCENE_TYPE = 'laptop-networks';
export const EMPTY_TEXT = 'No networks here. Try near an access point, or plug something into a wall socket.';
/** How long to wait for a join's own screens to close before giving up on following them. */
const IDLE_TRIES = 300;
const IDLE_STEP_MS = 16;

const win = () => (typeof window !== 'undefined' ? window : {});

function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
}

/** Networks held now. `view` is false for one with no machines to look at (a venue's Wi-Fi). */
export function joinedRows(w = win()) {
    const links = w.networkLinks;
    let list = [];
    try { list = links?.list?.() || []; } catch (e) { list = []; }
    return list.filter((f) => f && f.id).map((f) => ({
        footholdId: f.id,
        name: String(f.network?.name || f.name || 'Network'),
        wireless: f.via === 'wifi',
        view: !(links._noLinkItem?.(f) ?? f.wifiLinkItem === false)
    }));
}

/** Access points in the player's room with no link held through them. */
export function nearbyRows(w = win()) {
    let rows = [];
    try { rows = w.wifiPanel?.rows?.() || []; } catch (e) { rows = []; }
    return rows.filter((r) => r.apId && !w.networkLinks?.heldAt?.(r.apId))
        .map((r) => ({ apId: r.apId, name: String(r.label), secured: r.secured }));
}

export function isEmpty(w = win()) {
    return !joinedRows(w).length && !nearbyRows(w).length;
}

export const joinedLine = (r) => `${r.wireless ? 'Wireless' : 'Wired, through your planted device'}. Joined.${r.view ? '' : ' No machines to look at.'}`;

export function nearbyLine(r) {
    const lock = r.secured === true ? ' Needs a key.' : (r.secured === false ? ' Open, no key.' : '');
    return `Wireless. Not joined.${lock}`;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** True once no minigame is open. */
async function idle(w) {
    for (let i = 0; i < IDLE_TRIES && w.MinigameFramework?.currentMinigame; i++) await sleep(IDLE_STEP_MS);
    return !w.MinigameFramework?.currentMinigame;
}

/** The machines of a joined network; `then` runs when the player leaves them. */
function openMachines(footholdId, then, w) {
    w.networkLinks.open(footholdId, { returnTo: () => then() });
}

function showList(back, w) {
    const mg = w.MinigameFramework;
    if (!mg?.startMinigame || mg.currentMinigame) return null;
    if (!mg.mainGameScene && w.game) mg.init(w.game);
    return mg.startMinigame(SCENE_TYPE, null, { title: 'Networks', onBack: back, requiresKeyboardInput: true });
}

/**
 * Open the app. `back` returns to the laptop. With one joined network to look at and nothing
 * else nearby, its machines open straight away (their X still comes to the list).
 */
export function open(back = null, w = win()) {
    const joined = joinedRows(w);
    if (joined.length === 1 && joined[0].view && !nearbyRows(w).length) {
        openMachines(joined[0].footholdId, () => showList(back, w), w);
        return true;
    }
    return !!showList(back, w);
}

let dropWatch = null;

/**
 * Join an access point as a click on it would, and follow it: joined, on to its machines (or
 * the list where it has none); the player's own close of the key prompt, back to the list.
 */
export async function join(apId, back, w = win()) {
    dropWatch?.();
    const sprite = w.wifiPanel?.inRange?.(w).find((s) => s.scenarioData.id === apId);
    const toList = () => showList(back, w);
    if (!sprite || !w.networkLinks?.interactWifiAp) return toList();

    const d = w.eventDispatcher;
    let done = false;
    const stop = () => {
        done = true;
        d?.off?.('network_joined', joined);
        d?.off?.('minigame_completed', ended);
        d?.off?.('minigame_failed', ended);
        if (dropWatch === stop) dropWatch = null;
    };
    function joined(data) {
        if (data?.apId !== apId) return;
        stop();
        // One tick on: networkLinks.join opens a first join's view itself, after this event
        setTimeout(async () => {
            const trip = w.networkLinks.trip;
            if (trip && trip.footholdId === data.footholdId) {
                if (!trip.returnTo) trip.returnTo = () => toList();
                return;
            }
            if (!(await idle(w))) return;
            const row = joinedRows(w).find((r) => r.footholdId === data.footholdId);
            if (row?.view) openMachines(row.footholdId, toList, w);
            else toList();
        }, 0);
    }
    function ended() {
        const byPlayer = w.MinigameFramework?.currentMinigame?.closedByPlayer === true;
        setTimeout(() => {
            if (done || w.MinigameFramework?.currentMinigame) return;
            stop();
            if (byPlayer) toList();
        }, 0);
    }
    d?.on?.('network_joined', joined);
    d?.on?.('minigame_completed', ended);
    d?.on?.('minigame_failed', ended);
    dropWatch = stop;

    let result;
    try { result = await w.networkLinks.interactWifiAp(sprite); } catch (e) { result = { action: 'error' }; }
    if (['joined', 'already', 'prompt'].includes(result?.action)) return result;
    stop();
    toList();
    return result;
}

export class LaptopNetworksMinigame extends MinigameScene {
    static closeInsideFrame = true;

    constructor(container, params) {
        super(container, { title: 'Networks', ...params });
        this.gameResult = { closed: true };
    }

    closeAnchor() { return this.frame || this.gameContainer; }

    init() {
        super.init();
        this.container.classList?.add('laptop-networks-minigame');
        this.frame = el('div', 'device-frame laptop-networks');
        const title = el('div', 'device-frame-title laptop-networks-title');
        title.appendChild(el('h2', 'laptop-networks-title-text', 'Networks'));
        this.frame.appendChild(title);
        this.pane = el('div', 'laptop-networks-pane pixel-scroll');
        this.frame.appendChild(this.pane);
        this.gameContainer.appendChild(this.frame);
        this.render();
    }

    render() {
        const w = win();
        this.pane.textContent = '';
        const joined = joinedRows(w);
        const nearby = nearbyRows(w);
        if (!joined.length && !nearby.length) {
            this.pane.appendChild(el('p', 'laptop-networks-empty', EMPTY_TEXT));
            return;
        }
        let first = null;
        const section = (heading, rows, make) => {
            if (!rows.length) return;
            this.pane.appendChild(el('h3', 'laptop-networks-heading', `${heading} (${rows.length})`));
            const list = el('ul', 'laptop-networks-list');
            rows.forEach((r) => {
                const li = el('li');
                const row = make(r);
                li.appendChild(row);
                list.appendChild(li);
                if (!first && row.type === 'button') first = row;
            });
            this.pane.appendChild(list);
        };
        section('Joined', joined, (r) => this.row(r.name, joinedLine(r), 'joined',
            r.view ? () => this.leaveFor((back) => openMachines(r.footholdId, () => showList(back, w), w)) : null));
        section('Nearby', nearby, (r) => this.row(r.name, nearbyLine(r), 'nearby',
            () => this.leaveFor((back) => join(r.apId, back, w))));
        first?.focus?.();
    }

    /** One network: a button when it leads somewhere, else plain text. */
    row(name, line, state, go) {
        const node = el(go ? 'button' : 'div', `laptop-networks-row laptop-networks-${state}`);
        // A shape beside the words, so the two states differ by more than colour
        const mark = el('span', 'laptop-networks-mark', state === 'joined' ? '\u25A0' : '\u25A1');
        mark.setAttribute('aria-hidden', 'true');
        node.appendChild(mark);
        const text = el('span', 'laptop-networks-text');
        text.appendChild(el('span', 'laptop-networks-name', name));
        text.appendChild(el('span', 'laptop-networks-state', line));
        node.appendChild(text);
        if (!go) return node;
        node.type = 'button';
        const more = el('span', 'laptop-networks-more', '>');
        more.setAttribute('aria-hidden', 'true');
        node.appendChild(more);
        this.addEventListener(node, 'click', (e) => { e.preventDefault?.(); go(); });
        return node;
    }

    /** Close the list (not a player close), then go on once the framework is free. */
    leaveFor(next) {
        if (this.leaving) return;
        this.leaving = true;
        const back = this.params.onBack || null;
        this.complete(false);
        idle(win()).then((free) => { if (free) next(back); });
    }

    closeByPlayer() {
        if (this.leaving) return;
        this.leaving = true;
        const back = this.params.onBack || null;
        this.closedByPlayer = true;
        this.complete(false);
        idle(win()).then((free) => { if (free) back?.(); });
    }

    getTestState() {
        return {
            ...super.getTestState?.(),
            networks: [...this.frame.querySelectorAll('.laptop-networks-row')].map((n) => ({
                name: n.querySelector('.laptop-networks-name')?.textContent || '',
                state: n.querySelector('.laptop-networks-state')?.textContent || ''
            }))
        };
    }
}

export const laptopNetworks = { open, join, isEmpty, joinedRows, nearbyRows, EMPTY_TEXT };

if (typeof window !== 'undefined') window.laptopNetworks = laptopNetworks;

MinigameFramework.registerScene(SCENE_TYPE, LaptopNetworksMinigame);
