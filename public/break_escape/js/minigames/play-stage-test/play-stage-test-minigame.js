// Play-stage test scene (caepfix). A tiny stand-in for the per-episode attacker scenes (reply board,
// sheet marker, shared desk, takeover clock), used only by the test_play_stage fixtures and the unit
// tests. It also shows a new scene the contract it must meet; see PLAY_STAGE_SCENE_API in the runner's
// header comment.
//
// Scene 'play-stage-test', launched by the episode runner's play stage through launchChild.
//
// Params: { landedGlobal?: string   the block's play.landedGlobal (the runner adds it when authored),
//           unsafeBeats: string[] | null   the sandbox beats chosen unsafely ([] none, null unknown),
//           write?: (name, value) => void  the global writer (default writeGlobal),
//           heading?, text? }
// Buttons: "Land it" writes landedGlobal true, then finishes. "Miss it" finishes without writing.
// Result: { finished: boolean }. The X closes with finished false and writes nothing.
// Every string goes in with textContent.

import { SocialOverlayScene } from '../framework/social-overlay.js';
import { writeGlobal } from '../../systems/global-writer.js';

const isStr = (v) => typeof v === 'string' && v.length > 0;

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

export class PlayStageTestMinigame extends SocialOverlayScene {
    static framed = true;

    constructor(container, params) {
        super(container, { title: 'Play stage test', ...(params || {}) });
        this.finished = false;
        this.landed = false;
    }

    init() {
        super.init();
        if (this.headerElement) this.headerElement.style.display = 'none';
        const root = el('div', 'epr-pst-root');
        const bar = el('div', 'epr-pst-bar');
        bar.appendChild(el('span', 'epr-pst-title', isStr(this.params.heading) ? this.params.heading : 'Play stage test'));
        this.mountCloseControl(bar, 'Close');
        root.appendChild(bar);
        const card = el('section', 'epr-pst-card');
        card.appendChild(el('p', 'epr-pst-text', isStr(this.params.text) ? this.params.text : 'A stand-in attacker scene.'));
        const beats = Array.isArray(this.params.unsafeBeats) ? this.params.unsafeBeats.join(',')
            : (this.params.unsafeBeats === null ? 'unknown' : 'none');
        const note = el('p', 'epr-pst-beats', `Unsafe beats: ${beats}`);
        note.dataset.beats = beats;
        card.appendChild(note);
        const row = el('div', 'epr-pst-controls');
        for (const [cls, label, landed] of [['epr-pst-land', 'Land it', true], ['epr-pst-miss', 'Miss it', false]]) {
            const b = el('button', `aw-button ${cls}`, label);
            b.type = 'button';
            this.addEventListener(b, 'click', (e) => { e.preventDefault?.(); this._finish(landed); });
            row.appendChild(b);
        }
        card.appendChild(row);
        root.appendChild(card);
        this.root = root;
        this.gameContainer.appendChild(root);
    }

    /** The finishing step: write the landed global (landing only), then report a finished result. */
    _finish(landed) {
        if (!this.gameState.isActive || this.finished) return;
        this.finished = true;
        this.landed = landed;
        const name = this.params.landedGlobal;
        if (landed && isStr(name)) {
            try {
                if (typeof this.params.write === 'function') this.params.write(name, true);
                else writeGlobal(name, true, { openChat: false });
                if (typeof window !== 'undefined') window.stateSync?.sync?.();
            } catch (e) {
                console.error('[play-stage-test] could not write the global:', e);
            }
        }
        this.close();
    }

    closeResult() {
        return { finished: this.finished };
    }

    getTestState() {
        return { ...super.getTestState(), playStageTest: { finished: this.finished, landed: this.landed, unsafeBeats: this.params.unsafeBeats ?? null } };
    }
}

export default PlayStageTestMinigame;
