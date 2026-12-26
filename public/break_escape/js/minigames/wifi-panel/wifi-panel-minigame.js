// The Wi-Fi panel (ca20 plan E1): a list of the access points in range, drawn with the triage
// sort's wifiRow, in the shared device frame. Picking a row hands over to window.wifiPanel.pick,
// which closes this panel and does what a click on the access point does. The same scene also
// draws a network's portal page (renderLandingPage, inert boxes) with one pixel-UI button and X.
// Every authored string goes in with textContent. X and Esc close; there is no Cancel.
import { MinigameScene } from '../framework/base-minigame.js';
import { MinigameFramework } from '../framework/minigame-manager.js';
import { wifiRow } from '../inbox-triage/triage-kinds.js';
import { renderLandingPage } from '../landing-page-builder/landing-page-render.js';
import { attachMoreBelowCue } from '../../utils/scroll-cue.js';

export const SCENE_TYPE = 'wifi-panel';
export const EMPTY_TEXT = 'No networks in range.';
const LABELS = { secured: 'Secured (password needed)', open: 'Open (no password)' };

const win = () => (typeof window !== 'undefined' ? window : {});

function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
}

export class WifiPanelMinigame extends MinigameScene {
    static closeInsideFrame = true;

    constructor(container, params) {
        super(container, { title: 'Wi-Fi', ...params });
        this.extraRows = Array.isArray(params?.extraRows) ? params.extraRows : [];
        this.portal = params?.portal || null;
        this.gameResult = { closed: true };
    }

    closeAnchor() { return this.frame || this.gameContainer; }

    init() {
        super.init();
        this.container.classList?.add('wifi-panel-minigame');
        this.frame = el('div', 'device-frame wifi-panel');
        const title = el('div', 'device-frame-title wifi-panel-title');
        title.appendChild(el('h2', 'wifi-panel-title-text', this.portal ? 'Network sign-in' : 'Wi-Fi'));
        this.frame.appendChild(title);
        this.pane = el('div', 'wifi-panel-pane pixel-scroll');
        this.frame.appendChild(this.pane);
        this.gameContainer.appendChild(this.frame);
        if (this.portal) this.renderPortal(); else this.renderList();
        win().wifiPanel?.setOpen?.(true);
    }

    cleanup() {
        win().wifiPanel?.setOpen?.(false);
        this.moreBelow?.destroy();
        super.cleanup?.();
    }

    renderList() {
        this.pane.textContent = '';
        const rows = win().wifiPanel?.rows?.(this.extraRows) || [];
        const view = el('div', 'tri-browser-view tri-wifi');
        const list = el('ul', 'tri-wifi-list');
        list.setAttribute('aria-label', 'Networks in range');
        for (const r of rows) {
            const li = wifiRow({ ssid: r.label, secured: r.secured, signal: r.signal, note: r.joined ? 'Joined' : (r.extra ? null : undefined) }, LABELS);
            if (r.extra && r.joined) li.classList.add('wifi-panel-row-joined');
            li.classList.add('wifi-panel-row');
            li.dataset.apId = r.apId || '';
            if (r.extraId) li.dataset.extraId = r.extraId;
            li.setAttribute('role', 'button');
            li.tabIndex = 0;
            const go = (e) => { e.preventDefault?.(); this.choose(r); };
            this.addEventListener(li, 'click', go);
            this.addEventListener(li, 'keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') go(e); });
            list.appendChild(li);
        }
        if (!rows.length) list.appendChild(el('li', 'wifi-panel-empty', EMPTY_TEXT));
        view.appendChild(list);
        this.pane.appendChild(view);
        // Phone on its side: the last row and its "Joined" mark can sit under the fold, so say so.
        this.moreBelow?.destroy();
        this.moreBelow = attachMoreBelowCue(this.pane);
    }

    choose(row) {
        if (row.extra) {
            win().wifiPanel?.pickExtra?.(row.extraId);
            // The rows read the module's current network, so the hotspot row now shows "Joined" (and keeps it on reopen).
            this.renderList();
            return;
        }
        // pick() closes this scene first, then runs the access point's own click flow
        win().wifiPanel?.pick?.(row.apId);
    }

    renderPortal() {
        this.pane.textContent = '';
        const { root } = renderLandingPage({ pageDef: this.portal.page, choices: this.portal.page?.choices || {}, mode: 'build', doc: document });
        this.pane.appendChild(root);
        const isSignIn = /sign/i.test(String(this.portal.button || ''));
        const btn = el('button', 'wifi-panel-button', this.portal.button || 'Accept and connect');
        btn.type = 'button';
        this.addEventListener(btn, 'click', (e) => {
            e.preventDefault();
            if (isSignIn) this.fillBoxes(root);
            win().wifiPanel?.answerPortal?.(this.portal, true);
            this.answered = true;
            this.gameResult = { submitted: true };
            this.complete(true);
        });
        this.pane.appendChild(btn);
    }

    /** "Sign in" fills the inert boxes with a canned address and dots; nothing is typed or sent. */
    fillBoxes(root) {
        const boxes = root.querySelectorAll('input, [data-field], .lpb-field');
        let n = 0;
        for (const b of boxes) {
            const text = n++ === 0 ? 'you@work.example' : '••••••••';
            if ('value' in b) b.value = text; else b.textContent = text;
        }
    }

    closeByPlayer() {
        if (this.portal && !this.answered) win().wifiPanel?.answerPortal?.(this.portal, false);
        this.gameResult = this.answered ? this.gameResult : { closed: true };
        const backToList = !!this.portal && !this.answered;
        this.complete(!!this.answered);
        // X on a sign-in page steps back to the Wi-Fi list it came from, not out of the panel
        if (backToList) win().wifiPanel?.reopenList?.();
    }

    getTestState() {
        return {
            ...super.getTestState?.(),
            wifiPanel: {
                mode: this.portal ? 'portal' : 'list',
                rows: [...this.frame.querySelectorAll('.wifi-panel-row')].map((n) => ({
                    apId: n.dataset.apId || null, extraId: n.dataset.extraId || null,
                    label: n.querySelector('.tri-wifi-ssid')?.textContent || ''
                }))
            }
        };
    }
}

MinigameFramework.registerScene(SCENE_TYPE, WifiPanelMinigame);
