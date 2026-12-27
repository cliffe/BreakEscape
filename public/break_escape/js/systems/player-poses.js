/**
 * Player poses (docs/achitechture/NPC_POSES.md, "Player poses"): the same one-frame drink, use
 * and phone frames the NPCs show, played on the player when the player's atlas has them
 * (`pose_<name>_<compass>_frame_000`, which core/player.js turns into the animations
 * `pose_<name>_<compass>`). With no such frames nothing changes.
 *
 * Triggers (each a call on window.playerPoses, so the callers need no import):
 *   - drink: consumables.js useConsumable, for a drink (coffee, tea, energy drink ...), DRINK_MS
 *   - use: interactions.js handleObjectInteraction, a world object (not an inventory item),
 *     USE_MS, after the caller has turned the player to face it; never delays the interaction
 *   - phone lead-in: openWithPhoneLead(open) at the calls the player starts (interactions.js,
 *     npc-barks.js), phoneLead() where a wait already exists (ringer answer, scripted calls)
 *   - phone: minigame-manager.js, when a phone-style minigame opens (PHONE_SCENES: phone chat,
 *     its calls, and a person-chat video call) the phone pose shows and holds while it is open,
 *     then PHONE_CLOSE_MS after it closes
 * Skipped while seated, walking, knocked out, in a fight (a punch, jab, hit or death animation,
 * or an NPC chasing), or with `"officeVisuals": false`. Walking or any other animation ends a
 * pose at once; when it times out the idle for the current direction comes back.
 *
 * The revolver (fire(), called by player-gun.js): the use pose for FIRE_MS with a revolver picture at the
 * hand and a muzzle flash. The hand points come from assets/characters/gun_anchors.json
 * (tools/gun_anchors.py), fetched only for a scenario with social.deduction.shot. A look or direction
 * marked unsuitable, or with no pose, shows the idle and the flash only. A missing picture draws nothing.
 * A free pose, { hand, pose, gun, atlas }, borrows another direction's use pose (`pose`) and revolver frame
 * (`gun`); with `atlas` the pose is that gun-only atlas's frame, drawn over the hidden player (so the
 * look's own atlas, its everyday use pose and the HUD avatar stay as they are). The flash follows the gun
 * frame; the facing never changes, so the idle after the shot is the real one.
 *
 * The phone light (torchHold(), called by player-torch.js): in a dark room, standing still, the player holds the
 * phone out in the use pose at the revolver's hand point for the facing (gun_anchors.json: own or borrowed
 * pose; a gun-only atlas entry gets no hold, the light stays in the lowered hand). It holds with no time limit
 * and no breathing, and gives way to everything: walking, a use, a drink, the phone, the revolver, a minigame.
 *
 * Client only: nothing is synced or stored in player_state.
 * Breathing: a held pose breathes like an NPC's (systems/sprite-breath.js).
 *
 * One static import, sprite-breath.js (no imports of its own): a test harness that copies this
 * file must copy that one too. core/game.js imports this module dynamically.
 */

import { updateBreath, endBreath } from './sprite-breath.js';
import { isGone } from '../utils/phaser-alive.js';

export const USE_MS = 500;
/** The revolver's fire pose (player-gun.js). */
export const FIRE_MS = 400;
/** The revolver overlay's textures: `gun` has one frame per compass name (its pivot on the grip), `flash` is one image. */
export const FIRE_TEXTURES = Object.freeze({ gun: 'gun_revolver', flash: 'gun_muzzle_flash' });
export const FLASH_MS = 100;
export const DRINK_MS = 1600;
export const PHONE_CLOSE_MS = 600;
export const PHONE_LEAD_MS = 300;       // the phone pose shows this long before a player-opened phone minigame
const SCRIPTED_CALL_START_MS = 500;      // the wait the ringer and event calls already have before opening

const COMPASS = Object.freeze({
    right: 'east', left: 'west', up: 'north', down: 'south',
    'up-right': 'north-east', 'up-left': 'north-west', 'down-right': 'south-east', 'down-left': 'south-west'
});
const FIGHT_ANIM_RE = /(punch|jab|-hit|hit_|death)/;
const ANCHOR_FRAME = 80;   // the frame width the hand points are measured on
// The flash point when there is no anchor: the median hand (tools/gun_anchors.py MEDIAN), south moved to 32
const FALLBACK_HAND = Object.freeze({
    north: [53, 30], 'north-east': [58, 33], east: [58, 38], 'south-east': [60, 44],
    south: [32, 42], 'south-west': [19, 44], west: [21, 38], 'north-west': [21, 33]
});
// The flash's centre from the grip, in frame pixels: just past the barrel tip of each gun_revolver frame
const MUZZLE = Object.freeze({
    north: [1, -9], 'north-east': [9, -8], east: [12, -3], 'south-east': [12, -2],
    south: [1, -1], 'south-west': [-11, -2], west: [-11, -3], 'north-west': [-8, -8]
});

const COMPASS_NAMES = new Set(Object.values(COMPASS));

/**
 * The shot for one anchor entry at a facing: { hand, pose, gun, atlas } or null (no gun: unsuitable, none,
 * or a malformed entry). A plain [x, y] is the facing's own pose and gun frame.
 */
export function gunSpec(entry, compass) {
    const point = (v) => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite);
    if (point(entry)) return { hand: entry, pose: compass, gun: compass, atlas: null };
    if (!entry || typeof entry !== 'object' || !point(entry.hand)) return null;
    const pose = entry.pose ?? compass, gun = entry.gun ?? compass;
    if (!COMPASS_NAMES.has(pose) || !COMPASS_NAMES.has(gun)) return null;
    return { hand: entry.hand, pose, gun, atlas: typeof entry.atlas === 'string' ? entry.atlas : null };
}

const isWalking = (p) => {
    const v = p.body?.velocity;
    return !!(p.isMoving || (v && (Math.abs(v.x) > 1 || Math.abs(v.y) > 1)));
};

const win = () => (typeof window !== 'undefined' ? window : globalThis);

/** Is this minigame phone-style (the player holds a phone for it)? */
export function isPhoneScene(sceneType, params = {}) {
    if (sceneType === 'phone-chat') return true;                       // texts, voice calls, ringing calls
    if (sceneType === 'person-chat' && params?.videoCall === true) return true;   // a video call
    return false;
}

/** The player animation key for a pose at a player direction ('down', 'up-left', ...). */
export function playerPoseKey(name, direction) {
    return `pose_${name}_${COMPASS[direction] || 'south'}`;
}

export class PlayerPoses {
    constructor(scene) {
        this.scene = scene;
        this.cur = null;        // { name, key, until, hold, fire?, torch? }
        this.holder = {};       // sprite-breath.js holder
        this.phoneScene = null; // the open phone-style minigame instance
        this.phoneWanted = false; // a phone-style minigame is open: keep trying to show the phone
        this.phoneShown = false;  // the phone pose showed while it was open
        this.leadPending = false; // openWithPhoneLead is waiting to open
        this.leadOpen = null;     // the open it will run (the newest call's)
        this.leadId = 0;          // bumped on a reinstall: an older lead timer then does nothing
        this.dead = false;        // the scene shut down
        this.timer = (fn, ms) => setTimeout(fn, ms);
        this.log = [];          // [{ t, pose }] on and off, newest last (tests, debug)
        this.anchors = null;    // gun_anchors.json, once loadAnchors has it
        this.anchorsWanted = null;
        this.overlay = [];      // the revolver and flash images: { img, until }
        this.hidPlayer = null;  // the player hidden under a gun-only pose frame
    }

    /** Fetch the hand points, once, and only for a mission with a revolver. A failure is silent. */
    loadAnchors() {
        const w = win();
        if (!w.gameScenario?.social?.deduction?.shot) return null;
        if (this.anchorsWanted) return this.anchorsWanted;
        const url = `${w.breakEscapeConfig?.assetsPath || '/break_escape/assets'}/characters/gun_anchors.json`;
        this.anchorsWanted = Promise.resolve()
            .then(() => w.fetch(url))
            .then((r) => (r?.ok ? r.json() : null))
            .then((data) => { this.anchors = data; })
            .catch(() => { this.anchorsWanted = null; });
        return this.anchorsWanted;
    }

    clearOverlay() {
        const items = this.overlay;
        this.overlay = [];
        const hid = this.hidPlayer;
        this.hidPlayer = null;
        if (hid) hid.hiddenForPose = false;
        // Shown again unless seating hid it since (it hides the player for a seat of its own)
        if (hid && !isGone(hid) && hid.visible === false && !win().seating?.isSeated?.()) {
            try { hid.setVisible(true); } catch (e) { /* cosmetic */ }
        }
        for (const { img } of items) {
            try { img.destroy(); } catch (e) { /* the scene took it */ }
        }
    }

    /** One overlay image at a frame point of the player; nothing when the picture is not loaded. */
    _draw(p, [ax, ay], key, frame, above, until = Infinity) {
        try {
            const textures = this.scene?.textures;
            if (!textures?.exists?.(key) || (frame && !textures.get(key)?.has?.(frame))) return;
            const sx = p.scaleX ?? 1, sy = p.scaleY ?? 1;
            const x = p.x + (ax - (p.displayOriginX ?? ANCHOR_FRAME / 2)) * sx;
            const y = p.y + (ay - (p.displayOriginY ?? ANCHOR_FRAME / 2)) * sy;
            const img = this.scene.add.image(x, y, key, frame);
            img.setScale?.(sx, sy);
            img.setDepth?.((p.depth || 0) + above);
            this.overlay.push({ img, until });
        } catch (e) { /* cosmetic */ }
    }

    /** A gun-only pose frame drawn exactly over the player, who is hidden while it shows. False when it cannot. */
    _drawPose(p, key, frame) {
        try {
            const textures = this.scene?.textures;
            if (!textures?.exists?.(key) || !textures.get(key)?.has?.(frame)) return false;
            const img = this.scene.add.image(p.x, p.y, key, frame);
            img.setOrigin?.(p.originX ?? 0.5, p.originY ?? 0.5);
            img.setScale?.(p.scaleX ?? 1, p.scaleY ?? 1);
            img.setAlpha?.(p.alpha ?? 1);
            if (p.isTinted) img.setTint?.(p.tintTopLeft, p.tintTopRight, p.tintBottomLeft, p.tintBottomRight);
            img.setDepth?.(p.depth || 0);
            this.overlay.push({ img, until: Infinity });
            if (p.visible !== false) {
                p.setVisible(false);
                p.hiddenForPose = true;   // still on screen to atmosphere/shadows.js and lighting.js
                this.hidPlayer = p;
            }
            return true;
        } catch (e) { return false; }
    }

    /** Play key and hold it as the fire pose for ms. */
    _holdFire(p, key, name, ms) {
        this.clearOverlay();
        if (p.anims?.currentAnim?.key !== key) p.anims.play(key, true);
        this.cur = { name, key, until: this._now() + ms, hold: false, fire: true };
        this._note(name);
    }

    _now() {
        const t = this.scene?.time?.now;
        return Number.isFinite(t) ? t : Date.now();
    }

    _player() {
        const p = win().player;
        return p && !isGone(p) && p.active !== false ? p : null;
    }

    _note(pose) {
        this.log.push({ t: this._now(), pose });
        if (this.log.length > 100) this.log.shift();
    }

    /** Has the player's atlas this pose for the current direction? */
    has(name) {
        const p = this._player();
        if (!p) return false;
        const anims = this.scene?.anims || p.scene?.anims;
        return (anims?.get?.(playerPoseKey(name, p.direction || 'down'))?.frames?.length || 0) > 0;
    }

    /** Why no pose may start now (a string), or null. `fire` (the revolver) skips the walking and chase refusals. */
    blocked({ fire = false } = {}) {
        const w = win();
        const p = this._player();
        if (!p) return 'no player';
        if (w.gameScenario?.officeVisuals === false) return 'office visuals off';
        if (w.seating?.isSeated?.()) return 'seated';
        if (!fire && isWalking(p)) return 'walking';
        if (w.playerIsKnockedOut?.() || w.playerHealth?.isKO?.()) return 'knocked out';
        const cur = p.anims?.currentAnim?.key || '';
        if (FIGHT_ANIM_RE.test(cur) && p.anims?.isPlaying) return 'fighting';
        if (fire) return null;
        // The same chase test as the combat hold (player-damage-interrupt.js): one place decides
        if (typeof w.playerHasChaser === 'function') {
            if (w.playerHasChaser()) return 'fighting';
        } else {
            const behaviours = w.npcBehaviorManager?.behaviors;
            if (behaviours instanceof Map) {
                for (const b of behaviours.values()) if (b?.currentState === 'chase') return 'fighting';
            }
        }
        return null;
    }

    /** Show a pose for ms (hold: until released). Returns true when it shows. */
    show(name, ms, { hold = false, fire = false } = {}) {
        const p = this._player();
        if (!p || this.blocked({ fire }) || !this.has(name)) return false;
        const key = playerPoseKey(name, p.direction || 'down');
        this.clearOverlay();
        if (p.anims?.currentAnim?.key !== key) p.anims.play(key, true);
        this.cur = { name, key, until: this._now() + ms, hold, fire };
        this._note(name);
        return true;
    }

    /** Drop the pose: back to the idle when the player still shows it. */
    release() {
        const cur = this.cur;
        if (!cur) return;
        this.cur = null;
        this.clearOverlay();
        const p = this._player();
        endBreath(this.holder, p);
        this._note(null);
        if (p && p.anims?.currentAnim?.key === cur.key) p.anims.play(`idle-${p.direction || 'down'}`, true);
    }

    drink() { return this.show('drink', DRINK_MS); }

    /**
     * The revolver's shot (player-gun.js): the use pose for FIRE_MS, past the walking and chase refusals (the gun
     * stops the walk itself), with the revolver at the hand and the muzzle flash. Returns true when it shows.
     */
    fire(ms = FIRE_MS) {
        if (win().MinigameFramework?.currentMinigame || (this.cur?.hold && !this.cur.torch)) return false;
        const p = this._player();
        if (!p || this.blocked({ fire: true })) return false;
        const direction = p.direction || 'down';
        const compass = COMPASS[direction] || 'south';
        const spec = gunSpec(this.anchors?.[p.texture?.key]?.[compass], compass);
        endBreath(this.holder, p);
        const flashUntil = this._now() + FLASH_MS;
        const anims = this.scene?.anims || p.scene?.anims;
        const gunAt = () => {
            const [mx, my] = MUZZLE[spec.gun];
            this._draw(p, spec.hand, FIRE_TEXTURES.gun, spec.gun, 0.5);
            this._draw(p, [spec.hand[0] + mx, spec.hand[1] + my], FIRE_TEXTURES.flash, undefined, 0.6, flashUntil);
        };
        if (spec?.atlas) {
            // A gun-only frame over the hidden player, who holds the idle of the real facing underneath
            const textures = this.scene?.textures;
            if (textures?.exists?.(spec.atlas) && textures.get(spec.atlas)?.has?.(spec.pose)) {
                this._holdFire(p, `idle-${direction}`, 'fire', ms);
                if (this._drawPose(p, spec.atlas, spec.pose)) {
                    gunAt();
                    return true;
                }
            }
        } else if (spec && spec.pose !== compass) {
            // Another direction's use pose: the facing stays, so the idle after is the real one
            const key = `pose_use_${spec.pose}`;
            if ((anims?.get?.(key)?.frames?.length || 0) > 0) {
                this._holdFire(p, key, 'use', ms);
                gunAt();
                return true;
            }
        } else if (this.has('use') && (!this.anchors || spec)) {
            // With the hand points loaded, a look or direction without one has no pose to hold a gun in
            if (!this.show('use', ms, { fire: true })) return false;
            if (spec) gunAt();
            return true;
        }
        if (!this.anchors) return false;
        const key = `idle-${direction}`;
        this._holdFire(p, key, 'fire', ms);
        const k = (p.frame?.width || ANCHOR_FRAME) / ANCHOR_FRAME;
        const [fx, fy] = FALLBACK_HAND[compass];
        this._draw(p, [fx * k, fy * k], FIRE_TEXTURES.flash, undefined, 0.6, flashUntil);
        return true;
    }

    /** A world object interaction (not an inventory item, NPC, seat or container sprite): a short use. */
    use(sprite) {
        const w = win();
        if (!sprite || (w.inventory?.items || []).includes(sprite) || sprite.inInventory) return false;
        if (sprite._isNPC || sprite.isSwivelChair) return false;
        if (w.seating?.isSeat?.(sprite)) return false;
        if (String(sprite.objectId || '').startsWith('temp_')) return false;   // a container's temporary sprite
        if (w.MinigameFramework?.currentMinigame) return false;
        if (this.cur?.hold && !this.cur.torch) return false;   // a phone minigame is open (the phone light gives way)
        return this.show('use', USE_MS);
    }

    /**
     * The phone light held out (player-torch.js), standing still in a dark room: the use pose at the facing's
     * gun_anchors.json entry, own or borrowed. Refused while another pose shows, a minigame is open, a pose is
     * blocked (walking, seated, KO, a fight), and for a gun-only atlas entry. Returns true when it shows.
     */
    torchHold(entry) {
        if (this.cur || win().MinigameFramework?.currentMinigame) return false;
        const p = this._player();
        if (!p || this.blocked()) return false;
        const direction = p.direction || 'down';
        const compass = COMPASS[direction] || 'south';
        const spec = gunSpec(entry, compass);
        if (!spec || spec.atlas) return false;
        const key = `pose_use_${spec.pose}`;
        const anims = this.scene?.anims || p.scene?.anims;
        if ((anims?.get?.(key)?.frames?.length || 0) === 0) return false;
        this.clearOverlay();
        endBreath(this.holder, p);
        if (p.anims?.currentAnim?.key !== key) p.anims.play(key, true);
        this.cur = { name: 'torch', key, until: Infinity, hold: true, torch: true, hand: spec.hand, compass: spec.gun };
        this._note('torch');
        return true;
    }

    /**
     * Open a phone-style minigame the player started: the phone pose shows, then `open` runs
     * PHONE_LEAD_MS later. A second call during the lead replaces the pending open (the newest
     * wins, one open at the original time; returns true). The open is dropped when another
     * minigame opened during the lead, the player was knocked out or the scene went. With a
     * minigame already open at the call, no pose frames, or a pose blocked now, `open` runs at
     * once and its result is returned.
     */
    openWithPhoneLead(open) {
        if (this.leadPending) { this.leadOpen = open; return true; }
        if (win().MinigameFramework?.currentMinigame) return open();
        if (!this.show('phone', PHONE_LEAD_MS + 500)) return open();
        this.leadPending = true;
        this.leadOpen = open;
        const id = ++this.leadId;
        this.timer(() => {
            if (id !== this.leadId) return;   // a reinstall made this timer stale
            this.leadPending = false;
            const run = this.leadOpen;
            this.leadOpen = null;
            if (!run) return;
            const w = win();
            if (this.dead || w.playerPoses !== this || !this._player()) return;
            if (w.MinigameFramework?.currentMinigame) return;
            if (w.playerIsKnockedOut?.() || w.playerHealth?.isKO?.()) return;
            try { run(); } catch (e) { console.error('phone lead-in open failed', e); }
        }, PHONE_LEAD_MS);
        return true;
    }

    /** The phone pose for a minigame that already waits before it opens (a ringing call, a scripted call). */
    phoneLead() { return this.show('phone', SCRIPTED_CALL_START_MS + 500); }

    _wantPhone() {
        if (this.phoneWanted && (!this.cur || this.cur.torch) && this.has('phone') && !this.blocked()) {
            this.phoneShown = this.show('phone', 0, { hold: true }) || this.phoneShown;
        }
    }

    onMinigameStart(sceneType, params, instance) {
        if (!isPhoneScene(sceneType, params)) {
            // A use or drink pose does not stay up behind another minigame; a held phone does
            if (this.cur && (!this.cur.hold || this.cur.torch)) this.release();
            return false;
        }
        this.phoneScene = instance || true;
        // Decided per frame by _wantPhone (has() is one animation lookup, checked before
        // anything dearer), so a direction without frames only skips that frame
        this.phoneWanted = true;
        this.phoneShown = this.show('phone', 0, { hold: true });
        return this.phoneShown;
    }

    onMinigameEnd(instance) {
        if (!this.phoneScene || (instance && this.phoneScene !== true && instance !== this.phoneScene)) return false;
        this.phoneScene = null;
        this.phoneWanted = false;
        const shown = this.phoneShown;
        this.phoneShown = false;
        if (this.cur?.name === 'phone') {
            this.cur.hold = false;
            this.cur.until = this._now() + PHONE_CLOSE_MS;
            return true;
        }
        return shown ? this.show('phone', PHONE_CLOSE_MS) : false;
    }

    /** Per frame (postupdate). */
    update() {
        const cur = this.cur;
        if (!cur) { this._wantPhone(); return; }
        const p = this._player();
        if (!p) { this.cur = null; this.clearOverlay(); return; }
        // Replaced (walking, a turn, a fight, sitting): the pose is over, the new animation stays
        if (p.anims?.currentAnim?.key !== cur.key || this.blocked({ fire: !!cur.fire }) || (cur.fire && isWalking(p))) {
            this.cur = null;
            this.clearOverlay();
            endBreath(this.holder, p);
            this._note(null);
            if (p.anims?.currentAnim?.key === cur.key && !p.isMoving) p.anims.play(`idle-${p.direction || 'down'}`, true);
            return;
        }
        if (!cur.hold && this._now() >= cur.until) {
            this.release();
            this._wantPhone();   // a drink during a phone chat: the phone comes back
            return;
        }
        if (cur.torch) return;   // no breathing: the light at the hand does not move with it
        if (cur.fire) {   // no breathing: the pictures at the hand do not move with it
            const now = this._now();
            this.overlay = this.overlay.filter((o) => {
                if (now < o.until) return true;
                try { o.img.destroy(); } catch (e) { /* the scene took it */ }
                return false;
            });
            return;
        }
        updateBreath(this.holder, p, true);
    }
}

/** Install once per scene (core/game.js, after the player). Returns the instance. */
export function installPlayerPoses(scene) {
    const w = win();
    const live = (inst) => {
        scene?.events?.once?.('shutdown', () => { inst.dead = true; inst.clearOverlay(); });
        inst.loadAnchors();
    };
    if (w.playerPoses?.scene === scene) {
        // A restart of the same scene: the instance lives on, so undo what the shutdown marked
        const same = w.playerPoses;
        if (same.dead) {
            same.dead = false;
            same.leadPending = false;
            same.leadOpen = null;
            same.leadId++;   // a lead timer queued before the restart must not fire
            same.cur = null;
            same.clearOverlay();
            same.phoneScene = null;
            same.phoneWanted = false;
            same.phoneShown = false;
            same.holder = {};   // a breath crop from the old sprite must not carry over
            live(same);
        }
        return same;
    }
    const inst = new PlayerPoses(scene);
    w.playerPoses = inst;
    live(inst);
    scene?.events?.on?.('postupdate', () => { try { inst.update(); } catch (e) { /* never break a frame */ } });
    return inst;
}
