/**
 * The Ask about menu inside a chat (ENGINE_PLAN_B.md 5.2): one adapter shared by person chat and phone chat.
 *
 * The chats load this with a dynamic import() the first time an `#ask_about` choice is clicked, so a scenario
 * without topic clues never loads it. The ink story is never advanced by the menu: Back at Who re-renders the
 * hub the chat already had, and every answer comes from the server (`deductionRuntime.ask`).
 *
 * io (the chat's side):
 *   render(items)     show the level's items as choices (the chat then marks its box data-ask-menu="1")
 *   menuShown()       true while the box still carries data-ask-menu="1": any other render clears it,
 *                     so a re-render by other code ends the menu cleanly
 *   restoreHub()      show the ink hub's choices again (no new rest, no story step)
 *   showQuestion(t)   the player's line
 *   hold(on)          buttons hidden while the server answers
 *   showAnswer(t)     the speaker's line
 *   nudge(t)          one greyed-style line under the menu ('' removes it)
 *   left(t)           optional: the cost and "will answer n more" line, above the first choice (else nudge)
 *   showNoted(el)     optional: draw the "Noted as hearsay" row under the answer; without it the row goes to the
 *                     open minigame's ui.showNoted (both chat UIs have one and drop the row at the next line)
 *   alive()           optional: false once the chat has closed (or moved to another contact), so a late
 *                     answer draws nothing
 *
 * The question and the answer go into the chat together, only once the server has answered: a refusal or a
 * failed call leaves no question behind (a phone thread saves its rows for good), just the nudge.
 * In person, any pending state (the room the player just walked into) is synced first, so the server judges
 * reach from where the player stands (ENGINE_REVIEW_R1_A major 2).
 */
import { AskMenu, askKey, askNoted } from './ask-menu.js';
import { gateContextFor, influenceShort, localAsked, refusalText } from './choice-gate.js';
import { influenceFor, costOf, costLine } from './influence-view.js';
import { makeCasebookPeekButton } from '../../ui/casebook-peek.js';
import { fillString } from '../../systems/deduction-strings.js';
import { syncBeforeFetch } from '../../utils/sync-before-fetch.js';

/** The live context the menu reads: the same view, names and asked keys the choice gate uses. */
export function askContextFor(npcId, win) {
    const w = win || (typeof window !== 'undefined' ? window : {});
    const c = gateContextFor(npcId, w);
    if (!c || !c.view || !c.speaker) return null;
    const v = c.view;
    // With influence there is no cap: the number by the name says what is left, and each question its cost
    const inf = influenceFor(v, c.speaker);
    const cap = inf ? NaN : Number(v.askCap);
    let capReached = !!inf && influenceShort(c) !== '';
    let leftLine = ''; // "Ash will answer 3 more." under the menu; '' with no cap or none left
    if (Number.isFinite(cap) && cap > 0) {
        // The count is derived from the asked keys (plan A 6.2); the view's askCount may lag a fresh answer
        const mine = [...c.asked].filter((k) => k.startsWith(`${c.speaker}/`)).length;
        const left = cap - Math.max(Number(v.askCount?.[c.speaker] || 0), mine);
        capReached = left <= 0;
        const template = left === 1 ? c.strings?.askLeftOne : c.strings?.askLeftMany;
        if (left > 0 && template) leftLine = fillString(template, { name: c.names?.[c.speaker] || c.speaker, n: left });
    }
    // asking costs threat (view.askCost): said first, with the threat's own name ("the Tide")
    const threat = String(w.gameScenario?.doom?.label || '').trim().replace(/^The /, 'the ');
    if (v.askCost === true && threat && c.strings?.askCostLine) {
        leftLine = [fillString(c.strings.askCostLine, { threat }), leftLine].filter(Boolean).join(' ');
    }
    return {
        speaker: c.speaker,
        suspects: c.suspects,
        names: c.names,
        asked: c.asked,
        questions: v.chat?.questions,
        strings: c.strings,
        tiles: v.tiles,
        known: v.known,
        capReached,
        shortFor: inf ? (about) => influenceShort(c, about) : null,
        costFor: inf ? (about) => costLine(costOf(inf, c.speaker, about), c.strings) : null,
        leftLine,
        gateCtx: c
    };
}

export class ChatAskMenu {
    /**
     * @param {{npcId: string, channel: 'person'|'phone', io: object, runtime?: object, win?: object}} opts
     *   runtime defaults to window.deductionRuntime, read at each ask (builder 2's ask may load later).
     */
    constructor({ npcId, channel, io, runtime = null, win = null, syncFirst = null }) {
        this.npcId = npcId;
        this.channel = channel;
        this.io = io;
        this._runtime = runtime;
        this._win = win;
        // In person the server checks reach from the synced room: send it first. A failed or slow sync never
        // blocks the ask (syncBeforeFetch gives up after its wait).
        this._syncFirst = syncFirst || (channel === 'person' ? () => syncBeforeFetch() : null);
        this.busy = false;
        const ctx = askContextFor(npcId, this._w());
        this.speaker = ctx?.speaker || null;
        this.menu = new AskMenu({ speaker: this.speaker, ctx: () => askContextFor(this.npcId, this._w()) || {} });
    }

    _w() { return this._win || (typeof window !== 'undefined' ? window : {}); }

    _rt() { return this._runtime || this._w().deductionRuntime || null; }

    _alive() {
        if (typeof this.io.alive !== 'function') return true;
        try { return !!this.io.alive(); } catch (e) { return false; }
    }

    /** True while a level is up and still on screen (or an answer is on its way). */
    get active() {
        if (this.busy) return true;
        if (!this.menu.isOpen) return false;
        let shown = false;
        try { shown = !!this.io.menuShown(); } catch (e) { shown = false; }
        if (!shown) this.menu.close();
        return shown;
    }

    /** Opens on Who. False (nothing shown) when the speaker is not a suspect or nothing is left to ask. */
    open() {
        if (!this.speaker) return false;
        const items = this.menu.open();
        if (!items.length) return false;
        this.io.nudge('');
        this._render(items);
        this._showLeft();
        return true;
    }

    /** A level's items as choices, with the Casebook button after them (owner point 15): the casebook opens over
     *  this level and closing it comes back to the same choices, nothing asked. No button without a casebook. */
    _render(items) {
        this.io.render(items);
        const box = typeof this.io.box === 'function' ? this.io.box() : null;
        if (!box || typeof box.appendChild !== 'function') return;
        const win = this._w();
        const btn = makeCasebookPeekButton({ doc: win.document || document, w: win, className: this.io.peekClass || '' });
        if (btn) box.appendChild(btn);
    }

    /** The count of questions this speaker will still answer, under a level (the cap is one for person and phone). */
    _showLeft() {
        const line = askContextFor(this.npcId, this._w())?.leftLine;
        // above the first choice (seen without scrolling on a phone); a refusal's nudge is a second line, so
        // nothing above the choices changes height under the pointer
        if (line) (this.io.left || this.io.nudge)(line);
    }

    /** The row under an answer: the clue that went into the casebook. No row when the answer names none. */
    _showNoted({ speaker, about, topic }) {
        const win = this._w();
        const ctx = askContextFor(this.npcId, win);
        const note = askNoted({
            heard: this._rt()?.case?.heard, speaker, about, topic,
            names: ctx?.names, clues: win.gameScenario?.social?.deduction?.clues, strings: ctx?.gateCtx?.strings
        });
        if (!note) return;
        const doc = win.document || document;
        const el = (tag, cls) => { const n = doc.createElement(tag); n.className = cls; return n; };
        const row = el('div', 'ask-noted');
        row.setAttribute('role', 'status');
        if (note.icon) {
            const art = el('span', 'ask-noted-art');
            art.setAttribute('aria-hidden', 'true');
            const img = el('img', 'ask-noted-icon');
            img.src = `/break_escape/assets/icons/deduction/${note.icon}.png`;
            img.alt = '';
            art.appendChild(img);
            row.appendChild(art);
        }
        const text = el('span', 'ask-noted-text');
        text.textContent = note.text;
        row.appendChild(text);
        if (typeof this.io.showNoted === 'function') this.io.showNoted(row);
        else win.MinigameFramework?.currentMinigame?.ui?.showNoted?.(row);
    }

    /** Influence changed while a level is up (ui/influence-notice.js): the same level again, greyed or opened. */
    refresh() {
        if (this.busy || !this.active) return; // an answer on its way draws the next level itself
        const items = this.menu.items();
        if (!items.length) return;
        this._render(items);
        this._showLeft();
    }

    /** A pick on the current level, by the index of the button. */
    async choose(i) {
        if (this.busy) return;
        const r = this.menu.choose(i);
        if (r.type === 'none') return;
        this.io.nudge('');
        if (r.type === 'level') { this._render(this.menu.items()); this._showLeft(); return; }
        if (r.type === 'hub') { this.io.restoreHub(); return; }

        // r.type === 'ask'. busy is set before the first await, so a second quick tap does nothing.
        this.busy = true;
        this.io.hold(true);
        let res;
        try {
            if (this._syncFirst) { try { await this._syncFirst(); } catch (e) { /* the ask goes anyway */ } }
            const rt = this._rt();
            res = typeof rt?.ask === 'function'
                ? await rt.ask({ speaker: r.speaker, about: r.about, topic: r.topic, channel: this.channel })
                : { ok: false, reason: 'request' };
        } catch (e) {
            res = { ok: false, reason: 'request' };
        }
        this.busy = false;
        if (res && res.ok) localAsked.add(askKey(r.speaker, r.about, r.topic));
        try { this.io.hold(false); } catch (e) { /* a closed chat may have no buttons left */ }
        if (!this._alive()) { this.menu.close(); return; }
        if (res && res.ok) {
            this.io.showQuestion(r.question);
            if (typeof res.line === 'string' && res.line.trim()) {
                this.io.showAnswer(res.line);
                this._showNoted(r);
            }
            const next = this.menu.afterAnswer(r.about);
            if (next.type === 'level') { this._render(this.menu.items()); this._showLeft(); }
            else this.io.restoreHub();
            return;
        }
        // A refusal: its reason as the nudge, and the same level again (plan B 5.2)
        const ctx = askContextFor(this.npcId, this._w());
        this._render(this.menu.items());
        this._showLeft();
        this.io.nudge(refusalText(res?.reason, ctx?.gateCtx && { ...ctx.gateCtx, about: r.about }, res) || refusalText('request', ctx?.gateCtx));
    }
}
