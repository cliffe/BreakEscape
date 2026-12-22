// Shared-desk WEEK scene (caepfix ca17 `defend.practice`): "Your week at that desk".
// Same PC-monitor frame as the look-round. Five calls, set in any order; nothing is marked until
// "Run the lunchtimes". A Run plays two visits against the strip, shows the desk's replies and the three
// finds. "Carry on" shows after any completed Run and returns { finished: true }; "Change my answers and run
// again" takes the player back up to the calls (their picks are kept) to change some and Run again. X part-way returns { finished: false }, and the next open starts from Monday.
//
// Launched by SharedDeskMinigame when params.mode === 'week' (the practice slot gets params, variant,
// playLanded and unsafeBeats; only { finished } leaves). Strip, runs and ticks live here only.
// Every string is textContent.

import { SocialOverlayScene } from '../framework/social-overlay.js';
import { mountPcMonitor } from '../../utils/pc-monitor.js';
import { writeGlobal, emitHeldGlobalEvents } from '../../systems/global-writer.js';
import {
    cleanWeekConfig, countText, createWeekState, setOption, optionOf, allSet, runWeek, canCarryOn, offerComparison, carryHintFor, weekResult, heldKey
} from './shared-desk-week-model.js';

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

export class SharedDeskWeekMinigame extends SocialOverlayScene {
    static framed = true;

    constructor(container, params) {
        super(container, { title: 'Shared desk', ...(params || {}) });
        this.cfg = cleanWeekConfig(this.params);
        this.week = this.cfg ? createWeekState(this.cfg) : null;
        this.selected = this.cfg ? this.cfg.week[0].id : null;
        this.finished = false;
        this.shownKey = null;
    }

    init() {
        super.init();
        if (this.headerElement) this.headerElement.style.display = 'none';
        const name = this.cfg?.text.heading || 'Shared PC';
        this.pcMonitor = mountPcMonitor(this, { name });
        const root = el('div', 'shd-root shd-week');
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
        root.appendChild(el('p', 'shd-hint shd-intro', this.cfg.text.intro));
        this.cardEl = el('section', 'shd-panel shd-callcard');
        this.cardEl.setAttribute('aria-live', 'polite');
        root.appendChild(this.cardEl);
        const strip = el('div', 'shd-stripwrap');
        // the strip is one short row of day chips; its label is for screen readers only, to keep the dock low
        this.stripEl = el('ul', 'shd-strip');
        this.stripEl.setAttribute('aria-label', this.cfg.text.stripLabel);
        strip.appendChild(this.stripEl);
        // the strip and Run sit in a dock stuck to the bottom of the screen, so they stay in reach
        // however tall the call card or the results are (CA0 R3 17-2)
        const dock = el('div', 'shd-dock');
        this.dockEl = dock;
        dock.appendChild(strip);
        root.appendChild(dock);
        this.actionsEl = el('div', 'shd-actions shd-runrow');
        this.runBtn = el('button', 'aw-button shd-run', this.cfg.text.runLabel);
        this.runBtn.type = 'button';
        this.addEventListener(this.runBtn, 'click', (e) => { e.preventDefault?.(); this.run(); });
        this.runHint = el('span', 'shd-hint shd-runhint', this.cfg.text.runHint);
        this.actionsEl.append(this.runBtn, this.runHint);
        dock.appendChild(this.actionsEl);
        this.resultsEl = el('section', 'shd-panel shd-results');
        this.resultsEl.setAttribute('aria-live', 'polite');
        this.resultsEl.hidden = true;
        root.appendChild(this.resultsEl);
        this.renderCall();
        // bring the first call's answers above the dock on first view (a frame too short for intro + card + dock)
        this._afterLayout(() => this._showCard());
    }

    _afterLayout(fn) {
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => { if (!this.finished) fn(); });
        else fn();
    }

    /**
     * M1: the call card's answer buttons must never sit under the sticky dock. Scroll the card into view with
     * the least movement, leaving the dock's height clear below it (scrollIntoView ignores a sticky overlay,
     * so the card carries a scroll margin as tall as the dock). Test DOMs without scrollIntoView skip it.
     */
    _showCard() {
        const card = this.cardEl;
        if (!card || typeof card.scrollIntoView !== 'function') return;
        card.style.scrollMarginBottom = `${(this.dockEl?.offsetHeight || 0) + 8}px`;
        try { card.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { /* nothing to scroll */ }
    }

    /** Select a call's card (a tile press). */
    select(callId) {
        if (!this.week || this.finished || !this.cfg.week.some((c) => c.id === callId)) return;
        this.selected = callId;
        this.renderCall();
        this._showCard();
    }

    /** Set a call. The card then moves on to the next call not yet set, in day order. Nothing is marked. */
    choose(callId, optionId) {
        if (!this.week || this.finished || !setOption(this.week, callId, optionId)) return;
        const calls = this.cfg.week;
        const from = calls.findIndex((c) => c.id === callId);
        const next = [...calls.slice(from + 1), ...calls.slice(0, from)].find((c) => !optionOf(this.week, c.id));
        this.selected = next ? next.id : callId;
        this.renderCall();
        this._showCard();
    }

    /**
     * M2: after a Run, the player can go back to the calls and change some. Their picks stay as they were;
     * the card goes to the first call and the page to the top. Nothing is written: picks and runs live here only.
     */
    changeAnswers() {
        if (!this.week || this.finished || !this.week.runs.length) return;
        this.selected = this.cfg.week[0].id;
        this.renderCall();
        const top = this.root?.querySelector?.('.shd-intro');
        if (top && typeof top.scrollIntoView === 'function') { try { top.scrollIntoView({ block: 'start', inline: 'nearest' }); } catch (e) { /* nothing to scroll */ } }
        this._showCard();
        this.cardEl.querySelector?.('.shd-opt')?.focus?.({ preventScroll: true });
    }

    run() {
        if (!this.week || this.finished || !allSet(this.week)) return;
        const result = runWeek(this.week);
        if (!result) return;
        this.shownKey = this._stripKey();
        this.renderCall();
        this.renderResults(result);
        this._showResults();
    }

    /**
     * CA0 R2 17-1: the results sit below the strip, which can be a scroll area's height or more away
     * from the Run button, so a click appeared to do nothing. Bring the results to the top of the
     * scroll area (scrollIntoView moves every scrolling ancestor, the monitor frame included).
     * Reduced motion and test DOMs without scrollIntoView just skip it. The results stay at the top (m1, R1209:
     * scrolling on to Carry on hid the lines the player had just asked for); Carry on is at the end of the list.
     */
    _showResults() {
        const el = this.resultsEl;
        if (!el || el.hidden || typeof el.scrollIntoView !== 'function') return;
        try { el.scrollIntoView({ block: 'start', inline: 'nearest' }); } catch (e) { /* nothing to scroll */ }
    }

    /** Carry on: once the model says the minimum Runs have happened (any strip, clean or not). */
    carryOn() {
        if (!this.week || this.finished || !canCarryOn(this.week)) return;
        this.finished = true;
        this.writePickGlobals();
        this.close();
    }

    /**
     * ca17 B3: on Carry on, write the picks of the first Run of the sitting in which Carry on is
     * pressed to the globals named by params.pickGlobals ({ callId: globalName }), so the debrief can
     * recap them. One short option id per declared global, written once (a finished practice is never
     * reopened), and a value already equal is not rewritten. X writes nothing and the next sitting starts a
     * fresh run list, so a learner who closed with X and came back is recapped on the first Run of that later
     * sitting (recording the first-ever Run would need episode state and a sync cost). No pickGlobals, no writes.
     */
    writePickGlobals() {
        const map = this.params?.pickGlobals;
        const first = this.week?.runs?.[0]?.strip;
        if (!map || typeof map !== 'object' || !first) return;
        // Written first, announced after: jsonb sorts the keys.
        const events = [];
        for (const [callId, name] of Object.entries(map)) {
            const value = first[callId];
            if (typeof name !== 'string' || typeof value !== 'string' || !value) continue;
            events.push(...writeGlobal(name, value, { openChat: false, deferEmit: true }).events);
        }
        emitHeldGlobalEvents(events);
    }

    _stripKey() {
        return this.cfg.week.map((c) => `${c.id}=${this.week.strip[c.id] || ''}`).join('|');
    }

    renderCall() {
        const w = this.week;
        const call = this.cfg.week.find((c) => c.id === this.selected);
        this.cardEl.replaceChildren();
        this.cardEl.appendChild(el('p', 'shd-day', call.day));
        this.cardEl.appendChild(el('p', 'shd-line', call.prompt));
        const row = el('div', 'shd-options');
        for (const o of call.options) {
            const b = el('button', 'shd-opt', o.label);
            b.type = 'button';
            b.dataset.optionId = o.id;
            const on = w.strip[call.id] === o.id;
            b.classList.toggle('shd-chosen', on);
            if (on) b.setAttribute('aria-pressed', 'true'); else b.setAttribute('aria-pressed', 'false');
            this.addEventListener(b, 'click', (e) => { e.preventDefault?.(); this.choose(call.id, o.id); });
            row.appendChild(b);
        }
        this.cardEl.appendChild(row);
        this.stripEl.replaceChildren();
        for (const c of this.cfg.week) {
            const opt = optionOf(w, c.id);
            const li = el('li', 'shd-tilecell');
            const b = el('button', `shd-tile${c.id === this.selected ? ' shd-selected' : ''}${opt ? ' shd-set' : ''}`);
            b.type = 'button';
            b.dataset.callId = c.id;
            if (c.id === this.selected) b.setAttribute('aria-current', 'true');
            // a chip: the day and the pick in a word or two (the option's `short`), so touch screens show the week at a glance
            b.title = `${c.day}: ${opt ? opt.label : this.cfg.text.unsetLabel}`;
            b.setAttribute('aria-label', b.title);
            b.appendChild(el('span', 'shd-tileday', c.day.slice(0, 3)));
            b.appendChild(el('span', 'shd-tilecall', opt ? (opt.short || this.cfg.text.chipSetLabel) : this.cfg.text.chipUnsetLabel));
            this.addEventListener(b, 'click', (e) => { e.preventDefault?.(); this.select(c.id); });
            li.appendChild(b);
            this.stripEl.appendChild(li);
        }
        const ready = allSet(w);
        this.runBtn.disabled = !ready;
        this.runHint.hidden = ready;
        if (this.resultsEl && !this.resultsEl.hidden) this.resultsEl.classList.toggle('shd-stale', this._stripKey() !== this.shownKey);
    }

    renderResults(r) {
        const cfg = this.cfg;
        const t = cfg.text;
        const p = this.resultsEl;
        p.hidden = false;
        p.classList.remove('shd-stale');
        p.replaceChildren();
        if (r.replies.length) {
            const box = el('div', 'shd-replies');
            box.appendChild(el('p', 'shd-sub', t.repliesLabel));
            for (const rep of r.replies) {
                const line = el('p', `shd-line shd-reply ${rep.held ? 'shd-replyheld' : 'shd-replyslip'}`);
                // a text cue as well as the colour: Held / Slipped before the day (R1209 m6)
                line.append(el('span', 'shd-replytag', `${rep.held ? t.replyHeldTag : t.replySlipTag} `), el('span', 'shd-replyday', `${rep.day}: `), document.createTextNode(rep.text));
                box.appendChild(line);
            }
            p.appendChild(box);
        }
        p.appendChild(el('p', 'shd-sub', t.visitsLabel));
        for (const v of r.visits) {
            const box = el('div', `shd-visit ${v.through ? 'shd-got' : 'shd-held'}`);
            box.dataset.visitId = v.id;
            box.appendChild(el('p', 'shd-visittitle', v.title));
            if (v.intro) box.appendChild(el('p', 'shd-hint', v.intro));
            for (const row of v.rows) {
                const line = el('p', `shd-row shd-${row.state}`);
                line.dataset.state = row.state;
                const tag = row.state === 'open' ? t.stateOpen : row.state === 'stopped' ? t.stateStopped : t.statePassed;
                line.append(el('span', 'shd-state', `${tag}: `), document.createTextNode(row.text));
                box.appendChild(line);
                if (row.still.length) box.appendChild(el('p', 'shd-still', `${t.stillLabel} ${row.still.join(', ')}.`));
            }
            if (v.through) {
                box.appendChild(el('p', 'shd-line shd-throughline', v.throughText));
                if (v.earliest) {
                    box.appendChild(el('p', 'shd-hint shd-earliest', t.earliestLabel.replace('{day}', v.earliest.day).replace('{name}', v.earliest.name)));
                }
            }
            p.appendChild(box);
        }
        p.appendChild(el('p', 'shd-sub', t.findsLabel));
        const list = el('ul', 'shd-finds');
        for (const f of cfg.finds) {
            const fr = r.finds.find((x) => x.id === f.id);
            const li = el('li', `shd-find${fr?.ticked ? ' shd-ticked' : ''}`);
            li.dataset.findId = f.id;
            // plain words, not [x] / [ ]: each line says whether this was shown and what the run did show (R1209 M2)
            li.appendChild(el('span', 'shd-tick', `${fr?.ticked ? t.findShownLabel : t.findNotShownLabel}:`));
            li.appendChild(el('span', 'shd-ask', ` ${f.ask}`));
            const fill = (text) => countText(text, r.slips).replace(/\{held\}/g, String(r.held)).replace(/\{slips\}/g, String(r.slips));
            if (fr?.ticked) li.appendChild(el('p', 'shd-line shd-shown', f.shown));
            else if (fr?.outcome === 'near' && f.near) li.appendChild(el('p', 'shd-line shd-near', fill(f.near)));
            else if (f.none) li.appendChild(el('p', 'shd-line shd-near', fill(f.none)));
            list.appendChild(li);
        }
        p.appendChild(list);
        if (cfg.points.length) {
            p.appendChild(el('p', 'shd-sub', t.pointsLabel));
            for (const pt of cfg.points) p.appendChild(el('p', 'shd-line shd-point', pt));
        }
        const row = el('div', 'shd-actions');
        const again = el('button', 'aw-button shd-rerun', t.rerunLabel);
        again.type = 'button';
        this.addEventListener(again, 'click', (e) => { e.preventDefault?.(); this.changeAnswers(); });
        row.appendChild(again);
        if (canCarryOn(this.week)) {
            const b = el('button', 'aw-button shd-carry', t.carryLabel);
            b.type = 'button';
            this.addEventListener(b, 'click', (e) => { e.preventDefault?.(); this.carryOn(); });
            row.appendChild(b);
            if (offerComparison(this.week)) row.appendChild(el('span', 'shd-hint shd-carryhint', carryHintFor(this.week)));
        }
        p.appendChild(row);
    }

    closeResult() {
        return this.week ? weekResult(this.week, this.finished) : { finished: false };
    }

    getTestState() {
        const w = this.week;
        return {
            ...super.getTestState(),
            sharedDeskWeek: w ? {
                strip: { ...w.strip }, selected: this.selected, runs: w.runs.length, heldKey: heldKey(w),
                ticks: Object.keys(w.ticks), carryOn: canCarryOn(w), finished: this.finished
            } : null
        };
    }
}

export default SharedDeskWeekMinigame;
