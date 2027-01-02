// World influence pip (00 S13; plan packet P4-E).
//
// A small bar above a social character's walk sprite, drawn while their
// influence is not the start value, and hidden again when it returns.
// Skipped when the character has no sprite, no social.characters entry,
// or a resolved influence.display.pip of false. A hostile NPC keeps the
// combat health bar instead (ui/npc-health-bars.js); this pip is not drawn
// for them. Lab characters with no walk sprite never get one.
//
// core/game.js creates this beside window.npcHealthBars and calls update()
// beside that class, so the pip follows the sprite every frame.

import { COMBAT_CONFIG } from '../config/combat-config.js';
import { overlayDepth, overheadLift } from '../utils/constants.js';
import { healthBarColours, influenceBarColours } from './theme-colours.js';
import { readBarConfig } from './influence-bar.js';
import { resolveInfluenceDisplay } from '../systems/social-influence.js';
import { pixelText, placePixelText } from '../utils/pixel-text.js';

// The catch mark: a "-N" over the pip when a catch (an influence change with reason
// "caught") costs influence, so a toast that is dropped or covered still leaves the
// loss visible where the NPC is. It rises a few whole pixels and goes; with reduced
// motion it stays still for the same time.
export const CATCH_MARK_MS = 1500;
export const CATCH_MARK_RISE_PX = 8;
export const CATCH_MARK_COLOUR = 0xff4444;   // damage-numbers.js DAMAGE_COLOURS.damage: a loss

/** The mark's label for an npc_influence_changed event, or null (not a catch, or no loss). */
export function catchMarkLabel(data) {
    if (!data || data.reason !== 'caught' || data.silent === true) return null;
    const d = Number(data.delta);
    return Number.isFinite(d) && d < 0 ? String(Math.round(d)) : null;
}

/** Whole pixels the mark has risen at `elapsed` ms (0 under reduced motion), or null once gone. */
export function catchMarkRise(elapsed, reduced) {
    if (!(elapsed >= 0) || elapsed >= CATCH_MARK_MS) return null;
    return reduced ? 0 : Math.floor(CATCH_MARK_RISE_PX * elapsed / CATCH_MARK_MS);
}

function prefersReducedMotion() {
    try { return window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true; } catch (e) { return false; }
}

/** A topicClues suspect with an influence number of their own (shown by the chats). */
const hasNumber = (id) => !!(id && globalThis.window?.deductionRuntime?.influenceOf?.(id));

/**
 * Who should show a pip right now. Pure: the caller says whether each NPC
 * has a live sprite, whether they are combat-hostile and whether they have a topicClues influence number.
 *
 * @returns {Array<{ characterId, npcId, value, min, max, start }>}
 */
export function planPips(scenario, globals, probe = {}) {
    const characters = scenario?.social?.characters;
    if (!characters || typeof characters !== 'object') return [];
    const g = globals || {};
    const hasSprite = typeof probe.hasSprite === 'function' ? probe.hasSprite : () => false;
    const isHostile = typeof probe.isHostile === 'function' ? probe.isHostile : () => false;
    const hasNumber = typeof probe.hasNumber === 'function' ? probe.hasNumber : () => false;
    const out = [];
    for (const [id, raw] of Object.entries(characters)) {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
        if (!resolveInfluenceDisplay(scenario, id).pip) continue;
        const config = readBarConfig(scenario, id);
        if (!config) continue;
        const person = raw.channels && typeof raw.channels.person === 'string' ? raw.channels.person : null;
        let npcId = null;
        if (person && hasSprite(person)) npcId = person;
        else if (hasSprite(id)) npcId = id;
        if (!npcId || isHostile(npcId)) continue;
        if (hasNumber(id) || hasNumber(npcId)) continue; // one influence on screen: the number they spend, never this bar too
        const rawValue = g[config.global];
        const value = typeof rawValue === 'number' && Number.isFinite(rawValue) ? rawValue : config.start;
        if (value === config.start) continue;
        out.push({
            characterId: id,
            npcId,
            value,
            min: config.min,
            max: config.max,
            start: config.start
        });
    }
    return out;
}

export class NPCInfluencePips {
    constructor(scene, hooks = {}) {
        this.scene = scene;
        this.hooks = hooks;
        this.pips = new Map(); // characterId -> { graphics, sprite, drawn, plan }
        this.marks = new Map(); // characterId -> { label, start, text }
        this.colours = healthBarColours();
        this._onTheme = () => {
            this.colours = healthBarColours();
            this.pips.forEach((pip) => { pip.drawn = null; });
        };
        if (typeof window !== 'undefined' && window.addEventListener) {
            window.addEventListener('be:display-settings-changed', this._onTheme);
        }
        this._dispatcher = hooks.dispatcher || (typeof window !== 'undefined' ? window.eventDispatcher : null);
        this._onInfluence = (data) => { this._noteMark(data); this.update(); };
        if (this._dispatcher && typeof this._dispatcher.on === 'function') {
            this._dispatcher.on('npc_influence_changed', this._onInfluence);
        }
    }

    _now() {
        return typeof this.hooks.now === 'function' ? this.hooks.now() : Date.now();
    }

    _reduced() {
        return typeof this.hooks.reducedMotion === 'function' ? this.hooks.reducedMotion() === true : prefersReducedMotion();
    }

    /** A panel (minigame or chat) is open over the canvas: the mark would be drawn under it. */
    _covered() {
        if (typeof this.hooks.covered === 'function') return this.hooks.covered() === true;
        if (typeof window === 'undefined') return false;
        return !!(window.MinigameFramework?.currentMinigame || window.currentConversationNPCId);
    }

    /**
     * A catch that cost influence: one mark per character (a newer catch replaces the older, so
     * they never queue). Its clock starts once no panel covers the canvas.
     */
    _noteMark(data) {
        const label = catchMarkLabel(data);
        // a topicClues suspect has an influence number, and a second one beside it would mislead (ui/influence-notice.js speaks)
        if (!label || typeof data.character !== 'string' || hasNumber(data.character) || hasNumber(data.npcId)) return;
        this._dropMark(data.character);
        this.marks.set(data.character, { label, start: null, npcId: data.npcId || data.character, text: null });
    }

    _dropMark(characterId) {
        const mark = this.marks.get(characterId);
        if (!mark) return;
        try { mark.text?.destroy?.(); } catch (e) { /* scene already shut down */ }
        this.marks.delete(characterId);
    }

    /** Where a mark goes: above its pip, or above its NPC when influence is back at its start (no pip). */
    _markAnchor(characterId, mark) {
        const h = COMBAT_CONFIG.ui.healthBarHeight;
        const pip = this.pips.get(characterId);
        let at = pip?.at;
        if (!at) {
            const scenario = this.hooks.getScenario?.() ?? (typeof window !== 'undefined' ? window.gameScenario : null);
            const person = scenario?.social?.characters?.[characterId]?.channels?.person;
            const sprite = this._spriteFor(mark.npcId) || (typeof person === 'string' ? this._spriteFor(person) : null);
            if (!sprite || sprite.active === false || sprite.visible === false) return null;
            at = { x: Math.round(sprite.x), y: Math.round(sprite.y + COMBAT_CONFIG.ui.healthBarOffsetY - overheadLift(sprite)) };
        }
        return { x: at.x, y: at.y - Math.round(h / 2) - 4 };
    }

    /** Place each live mark above its NPC; one with no NPC or past its time goes; under a panel it waits. */
    _drawMarks() {
        const reduced = this._reduced();
        const covered = this.marks.size > 0 && this._covered();
        for (const [id, mark] of [...this.marks]) {
            if (covered) {
                mark.start = null;
                if (mark.text) { try { mark.text.destroy?.(); } catch (e) { /* scene gone */ } mark.text = null; }
                continue;
            }
            if (mark.start === null) mark.start = this._now();
            const rise = catchMarkRise(this._now() - mark.start, reduced);
            const anchor = rise === null ? null : this._markAnchor(id, mark);
            if (!anchor) { this._dropMark(id); continue; }
            const x = anchor.x;
            const y = anchor.y - rise;
            if (!mark.text) {
                if (!this.scene?.add) { this._dropMark(id); continue; }
                mark.text = pixelText(this.scene, x, y, mark.label, { color: CATCH_MARK_COLOUR, outline: true, origin: [0.5, 1], depth: overlayDepth(851) });
            } else {
                placePixelText(mark.text, x, y);
            }
        }
    }

    _findSprite(npcId) {
        const rooms = (typeof window !== 'undefined' && window.rooms) || {};
        for (const room of Object.values(rooms)) {
            const sprite = (room?.npcSprites || []).find((s) => s && s.npcId === npcId);
            if (sprite) return sprite;
        }
        return null;
    }

    _hostile(npcId) {
        const state = (typeof window !== 'undefined') ? window.npcHostileSystem?.getState?.(npcId) : null;
        return !!(state && state.isHostile && !state.isKO);
    }

    _spriteFor(npcId) {
        if (typeof this.hooks.spriteFor === 'function') return this.hooks.spriteFor(npcId);
        return this._findSprite(npcId);
    }

    update() {
        const win = typeof window !== 'undefined' ? window : {};
        const scenario = this.hooks.getScenario?.() ?? win.gameScenario;
        const globals = this.hooks.getGlobals?.() ?? win.gameState?.globalVariables;
        const planned = planPips(scenario, globals, {
            hasSprite: (id) => {
                if (typeof this.hooks.hasSprite === 'function') return this.hooks.hasSprite(id);
                const sprite = this._spriteFor(id);
                return !!(sprite && sprite.active !== false && sprite.visible !== false);
            },
            hasNumber,
            isHostile: (id) => (typeof this.hooks.isHostile === 'function' ? this.hooks.isHostile(id) : this._hostile(id))
        });
        const wanted = new Set(planned.map((p) => p.characterId));
        for (const id of [...this.pips.keys()]) {
            if (!wanted.has(id)) this._remove(id);
        }
        const offset = COMBAT_CONFIG.ui.healthBarOffsetY;
        for (const plan of planned) {
            const sprite = this._spriteFor(plan.npcId);
            if (!sprite || sprite.active === false || sprite.visible === false) {
                this._remove(plan.characterId);
                continue;
            }
            let pip = this.pips.get(plan.characterId);
            if (!pip) {
                const graphics = this.scene?.add?.graphics?.();
                if (!graphics) continue;
                graphics.setDepth?.(overlayDepth(850));
                pip = { graphics, sprite, drawn: null, plan };
                this.pips.set(plan.characterId, pip);
            }
            pip.sprite = sprite;
            pip.plan = plan;
            pip.at = { x: Math.round(sprite.x), y: Math.round(sprite.y + offset - overheadLift(sprite)) };
            pip.graphics.setPosition?.(pip.at.x, pip.at.y);
            const above = plan.value > plan.start;
            const drawn = `${plan.value}:${above}`; // crossing the start recolours the fill
            if (pip.drawn !== drawn) {
                pip.drawn = drawn;
                NPCInfluencePips.drawGauge(pip.graphics, plan, { ...this.colours, ...influenceBarColours(above) });
            }
        }
        this._drawMarks();
    }

    /**
     * The gauge, drawn around (0, 0) like the health bar. The fill is this
     * character's influence on its own scale; update() passes the conversation
     * bar's colour for it, so it does not read as health.
     */
    static drawGauge(g, plan, c) {
        if (!g || typeof g.clear !== 'function') return;
        const w = COMBAT_CONFIG.ui.healthBarWidth;
        const h = COMBAT_CONFIG.ui.healthBarHeight;
        const x0 = -Math.round(w / 2) - 2;
        const y0 = -Math.round(h / 2) - 2;
        const W = w + 4;
        const H = h + 4;
        const span = plan.max - plan.min;
        const pct = span > 0 ? Math.max(0, Math.min(1, (plan.value - plan.min) / span)) : 0;

        g.clear();
        g.fillStyle?.(c.outline, 1);
        g.fillRect?.(x0 + 1, y0, W - 2, H);
        g.fillRect?.(x0, y0 + 1, W, H - 2);
        g.fillStyle?.(c.frame, 1);
        g.fillRect?.(x0 + 1, y0 + 1, W - 2, H - 2);
        g.fillStyle?.(c.track, 1);
        g.fillRect?.(x0 + 2, y0 + 2, w, h);
        const fillW = Math.round(w * pct);
        if (fillW > 0) {
            g.fillStyle?.(c.fill, 1);
            g.fillRect?.(x0 + 2, y0 + 2, fillW, h);
            g.fillStyle?.(c.fillHi, 1);
            g.fillRect?.(x0 + 2, y0 + 2, fillW, 1);
        }
    }

    _remove(characterId) {
        const pip = this.pips.get(characterId);
        if (!pip) return;
        try { pip.graphics?.destroy?.(); } catch (e) { /* scene already shut down */ }
        this.pips.delete(characterId);
    }

    destroy() {
        if (typeof window !== 'undefined' && window.removeEventListener) {
            window.removeEventListener('be:display-settings-changed', this._onTheme);
        }
        if (this._dispatcher && typeof this._dispatcher.off === 'function') {
            this._dispatcher.off('npc_influence_changed', this._onInfluence);
        }
        for (const id of [...this.pips.keys()]) this._remove(id);
        for (const id of [...this.marks.keys()]) this._dropMark(id);
    }
}

export default NPCInfluencePips;
