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
 */
import { AskMenu, askKey } from './ask-menu.js';
import { gateContextFor, localAsked, refusalText } from './choice-gate.js';

/** The live context the menu reads: the same view, names and asked keys the choice gate uses. */
export function askContextFor(npcId, win) {
    const c = gateContextFor(npcId, win);
    if (!c || !c.view || !c.speaker) return null;
    const v = c.view;
    const cap = Number(v.askCap);
    let capReached = false;
    if (Number.isFinite(cap) && cap > 0) {
        // The count is derived from the asked keys (plan A 6.2); the view's askCount may lag a fresh answer
        const mine = [...c.asked].filter((k) => k.startsWith(`${c.speaker}/`)).length;
        capReached = Math.max(Number(v.askCount?.[c.speaker] || 0), mine) >= cap;
    }
    return {
        speaker: c.speaker,
        suspects: c.suspects,
        names: c.names,
        asked: c.asked,
        questions: v.chat?.questions,
        strings: c.strings,
        tiles: v.tiles,
        capReached,
        gateCtx: c
    };
}

export class ChatAskMenu {
    /**
     * @param {{npcId: string, channel: 'person'|'phone', io: object, runtime?: object, win?: object}} opts
     *   runtime defaults to window.deductionRuntime, read at each ask (builder 2's ask may load later).
     */
    constructor({ npcId, channel, io, runtime = null, win = null }) {
        this.npcId = npcId;
        this.channel = channel;
        this.io = io;
        this._runtime = runtime;
        this._win = win;
        this.busy = false;
        const ctx = askContextFor(npcId, this._w());
        this.speaker = ctx?.speaker || null;
        this.menu = new AskMenu({ speaker: this.speaker, ctx: () => askContextFor(this.npcId, this._w()) || {} });
    }

    _w() { return this._win || (typeof window !== 'undefined' ? window : {}); }

    _rt() { return this._runtime || this._w().deductionRuntime || null; }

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
        this.io.render(items);
        return true;
    }

    /** A pick on the current level, by the index of the button. */
    async choose(i) {
        if (this.busy) return;
        const r = this.menu.choose(i);
        if (r.type === 'none') return;
        this.io.nudge('');
        if (r.type === 'level') { this.io.render(this.menu.items()); return; }
        if (r.type === 'hub') { this.io.restoreHub(); return; }

        // r.type === 'ask'
        this.busy = true;
        this.io.showQuestion(r.question);
        this.io.hold(true);
        let res;
        try {
            const rt = this._rt();
            res = typeof rt?.ask === 'function'
                ? await rt.ask({ speaker: r.speaker, about: r.about, topic: r.topic, channel: this.channel })
                : { ok: false, reason: 'request' };
        } catch (e) {
            res = { ok: false, reason: 'request' };
        }
        this.busy = false;
        this.io.hold(false);
        if (res && res.ok) {
            localAsked.add(askKey(r.speaker, r.about, r.topic));
            if (typeof res.line === 'string' && res.line.trim()) this.io.showAnswer(res.line);
            const next = this.menu.afterAnswer(r.about);
            if (next.type === 'level') this.io.render(this.menu.items());
            else this.io.restoreHub();
            return;
        }
        // A refusal: its reason as the nudge, and the same level again (plan B 5.2)
        const ctx = askContextFor(this.npcId, this._w());
        this.io.render(this.menu.items());
        this.io.nudge(refusalText(res?.reason, ctx?.gateCtx) || '');
    }
}
