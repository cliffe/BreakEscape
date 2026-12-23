// Shared-desk scene (caepfix ca17): the attacker half of the acceptable-use episode.
// The player is an outsider whose "free converter" runs on a shared dispatch PC. They click round the
// desktop (every click says what the thing would get them and may add a "way in" to the tracker), then
// spend ONE send on a file, or log off with nothing. A summary says what the pick relied on, and its
// one button finishes the visit.
//
// Scene 'shared-desk' (params.mode 'week' builds the week scene instead, see shared-desk-week-minigame.js), launched by the episode runner's play stage (`play: { scene: 'shared-desk' }`).
//
// Params: { landedGlobal?: string      the block's play.landedGlobal
//           unsafeBeats: string[]|null the sandbox beats chosen unsafely (unused here)
//           write?: (name, value)      the global writer (default writeGlobal)
//           ...the look config of shared-desk-model.js (heading, intro, layers, items, prizes, leave,
//              summaryLast, summaryFooter, sendLabel, finishLabel, trackerLabel, pickLabel, leaveDone) }
// Result: { finished, landed }. X and Esc give finished:false and write nothing. Landing writes
// landedGlobal true (never false) in the step that finishes, then syncs. Every string is textContent.

import { SocialOverlayScene } from '../framework/social-overlay.js';
import { writeGlobal } from '../../systems/global-writer.js';
import { mountPcMonitor } from '../../utils/pc-monitor.js';
import {
    cleanLookConfig, createLookState, lookAt, canSend, sendFile, leaveEmpty,
    summaryLines, lookResult, trackerState
} from './shared-desk-model.js';
import { SharedDeskWeekMinigame } from './shared-desk-week-minigame.js';

const isStr = (v) => typeof v === 'string' && v.length > 0;

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

/** A class-safe tag from a scenario word (kinds are author text). */
const slug = (v) => String(v).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'file';

export class SharedDeskMinigame extends SocialOverlayScene {
    static framed = true;

    constructor(container, params) {
        // `params.mode: 'week'` is the practice step's "Your week at that desk": the week scene is built instead.
        if (params && params.mode === 'week') return new SharedDeskWeekMinigame(container, params);
        super(container, { title: 'Shared desk', ...(params || {}) });
        this.cfg = cleanLookConfig(this.params);
        this.look = this.cfg ? createLookState(this.cfg) : null;
        this.selected = null;
        this.finished = false;
        this.wrote = false;
    }

    init() {
        super.init();
        if (this.headerElement) this.headerElement.style.display = 'none';
        const name = this.cfg?.text.heading || 'Shared PC';
        this.pcMonitor = mountPcMonitor(this, { name });
        const root = el('div', 'shd-root');
        this.root = root;
        if (this.pcMonitor) {
            this.mountThemedCloseControl(this.pcMonitor.bezel, 'Close', 'pc-monitor-close');
        } else {
            const bar = el('div', 'shd-bar', name);
            this.mountCloseControl(bar, 'Close');
            root.appendChild(bar);
        }
        this.gameContainer.appendChild(root);
        if (!this.cfg) {
            root.appendChild(el('p', 'shd-error', 'This desk is not set up.'));
            return;
        }
        this.trackerEl = el('div', 'shd-tracker');
        this.trackerEl.setAttribute('aria-live', 'polite');
        root.appendChild(this.trackerEl);
        this.deskEl = el('div', 'shd-desk');
        this.iconsEl = el('div', 'shd-icons');
        this.noteEl = el('div', 'shd-notes');
        this.deskEl.append(this.iconsEl, this.noteEl);
        root.appendChild(this.deskEl);
        this.taskbarEl = el('div', 'shd-taskbar');
        root.appendChild(this.taskbarEl);
        this.panelEl = el('section', 'shd-panel');
        this.panelEl.setAttribute('aria-live', 'polite');
        root.appendChild(this.panelEl);
        this.itemButtons = new Map();
        for (const item of this.cfg.items) this._buildItem(item);
        this.render();
        // once the monitor has its size, the opening task line must not sit behind the pinned button row
        const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn) => setTimeout(fn, 0);
        raf(() => this._showIntro());
    }

    /** Phone sweep 3c (P67): on a short screen the task line opened behind the sticky Send / Log off row
     *  (.shd-look .shd-actions). If the row covers it, scroll the least distance that shows the line above
     *  the row. Where it is clear (a mouse at 1280x720, upright phones) nothing moves. */
    _showIntro() {
        if (this.selected || this.finished || !this.panelEl) return;
        const line = this.panelEl.querySelector('.shd-line');
        const row = this.panelEl.querySelector('.shd-actions');
        if (!line || !row || typeof line.scrollIntoView !== 'function') return;
        const a = line.getBoundingClientRect();
        const b = row.getBoundingClientRect();
        if (!(a.height > 0 && b.height > 0 && a.bottom > b.top + 1 && a.top < b.bottom)) return;
        line.style.scrollMarginBottom = `${Math.ceil(b.height) + 4}px`;
        try { line.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { /* nothing to scroll */ }
    }

    _buildItem(item) {
        const zone = item.zone;
        const btn = el('button', `shd-item shd-zone-${zone} shd-kind-${slug(item.kind)}`);
        btn.type = 'button';
        btn.dataset.itemId = item.id;
        btn.appendChild(el('span', 'shd-glyph', item.kind.slice(0, 3).toUpperCase()));
        btn.appendChild(el('span', 'shd-label', item.label));
        this.addEventListener(btn, 'click', (e) => { e.preventDefault?.(); this.pick(item.id); });
        this.itemButtons.set(item.id, btn);
        (zone === 'taskbar' ? this.taskbarEl : zone === 'note' ? this.noteEl : this.iconsEl).appendChild(btn);
    }

    /** Click an item: records the look and shows its line. */
    pick(id) {
        if (!this.look || this.finished) return;
        const item = lookAt(this.look, id);
        if (!item) return;
        this.selected = id;
        this.render();
    }

    send(id) {
        if (!this.look || !sendFile(this.look, id)) return;
        this.render();
    }

    leave() {
        if (!this.look || !leaveEmpty(this.look)) return;
        this.render();
    }

    render() {
        const st = this.look;
        const t = trackerState(st);
        this.trackerEl.replaceChildren();
        if (t.total > 0) {
            this.trackerEl.appendChild(el('span', 'shd-tracker-count', `${this.cfg.text.trackerLabel} ${t.found} of ${t.total}`));
            const pips = el('ul', 'shd-pips');
            for (const p of t.pips) {
                const li = el('li', `shd-pip${p.found ? ' shd-found' : ''}`, p.found ? p.label : '?');
                li.dataset.layer = p.id;
                pips.appendChild(li);
            }
            this.trackerEl.appendChild(pips);
        }
        const over = !!st.outcome;
        for (const [id, btn] of this.itemButtons) {
            btn.disabled = over;
            btn.classList.toggle('shd-looked', st.looked.includes(id));
            btn.classList.toggle('shd-selected', id === this.selected);
            if (id === this.selected) btn.setAttribute('aria-pressed', 'true'); else btn.removeAttribute('aria-pressed');
        }
        this.panelEl.replaceChildren();
        if (over) this._renderSummary(); else this._renderLook();
        // A new look line or the send summary sits below the desk icons, a scroll area's height or more
        // from the item just clicked, so a click appeared to do nothing (ca17 R1205 Major 1, as the week
        // scene's _showResults). Bring the panel into view with the least scroll, so the desk icons stay
        // visible for the next click (ca17 R1205 minor 4: 'start' put the panel at the top and hid them).
        // The first render (nothing picked, nothing sent) shows only the intro and is left where it is.
        // scrollIntoView moves every scrolling ancestor, the monitor frame included; test DOMs without it
        // just skip.
        if (over || this.selected) this._showPanel();
    }

    _showPanel() {
        const el = this.panelEl;
        if (!el || typeof el.scrollIntoView !== 'function') return;
        try { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { /* nothing to scroll */ }
    }

    _renderLook() {
        const st = this.look;
        const p = this.panelEl;
        p.className = 'shd-panel shd-look';
        const item = this.selected ? st.cfg.items.find((i) => i.id === this.selected) : null;
        if (item) {
            p.appendChild(el('p', 'shd-line', item.look));
        } else {
            p.appendChild(el('p', 'shd-line', this.cfg.text.intro));
            p.appendChild(el('p', 'shd-hint', this.cfg.text.pickLabel));
        }
        const row = el('div', 'shd-actions');
        if (item && canSend(st, item.id)) {
            const b = el('button', 'aw-button shd-send', this.cfg.text.sendLabel);
            b.type = 'button';
            this.addEventListener(b, 'click', (e) => { e.preventDefault?.(); this.send(item.id); });
            row.appendChild(b);
        }
        if (st.cfg.leave) {
            const b = el('button', 'aw-button shd-leave', st.cfg.leave.label);
            b.type = 'button';
            this.addEventListener(b, 'click', (e) => { e.preventDefault?.(); this.leave(); });
            row.appendChild(b);
        }
        if (row.childNodes.length) p.appendChild(row);
    }

    _renderSummary() {
        const st = this.look;
        const p = this.panelEl;
        p.className = `shd-panel shd-summary ${st.outcome.lands ? 'shd-landed' : 'shd-missed'}`;
        if (st.outcome.kind === 'leave') p.appendChild(el('p', 'shd-done', this.cfg.text.leaveDone));
        for (const line of summaryLines(st)) p.appendChild(el('p', 'shd-line', line));
        const row = el('div', 'shd-actions');
        const b = el('button', 'aw-button shd-finish', this.cfg.text.finishLabel);
        b.type = 'button';
        this.addEventListener(b, 'click', (e) => { e.preventDefault?.(); this.finish(); });
        row.appendChild(b);
        p.appendChild(row);
    }

    /** The finishing step: write the landed global (landing only), then report a finished visit. */
    finish() {
        if (!this.gameState.isActive || this.finished || !this.look?.outcome) return;
        this.finished = true;
        const name = this.params.landedGlobal;
        if (this.look.outcome.lands && isStr(name)) {
            try {
                if (typeof this.params.write === 'function') this.params.write(name, true);
                else writeGlobal(name, true, { openChat: false });
                this.wrote = true;
                if (typeof window !== 'undefined') window.stateSync?.sync?.();
            } catch (e) {
                console.error('[shared-desk] could not write the global:', e);
            }
        }
        this.close();
    }

    closeResult() {
        return this.look ? lookResult(this.look, this.finished) : { finished: false, landed: false };
    }

    getTestState() {
        const st = this.look;
        return {
            ...super.getTestState(),
            sharedDesk: st ? {
                looked: [...st.looked], found: [...st.found], selected: this.selected,
                outcome: st.outcome ? { kind: st.outcome.kind, item: st.outcome.item, lands: st.outcome.lands } : null,
                finished: this.finished, wrote: this.wrote
            } : null
        };
    }
}

export default SharedDeskMinigame;
