import { MinigameScene } from './base-minigame.js';

// ---- Opening-tap guard ---------------------------------------------------------------
// The second tap of a double tap on a world object lands on the screen the first tap
// opened: on a locked station it typed a digit on the keypad that had just appeared under
// the finger, and a stray digit can cost an attempt (m07). The same happens with a mouse
// double click. While a screen is open, a pointer press inside its container is ignored,
// with the mouse/touch events and the click that follow it, when it
//   - comes within OPEN_TAP_MS of the press that opened the screen AND within OPEN_TAP_PX
//     of it (the leftover tap; a deliberate press elsewhere works at once), or
//   - carries on a run of such taps: within OPEN_TAP_CHAIN_MS of the last ignored one, still
//     within that distance of the opening spot, up to OPEN_TAP_CHAIN_MAX_MS after the screen opened (a triple tap), or
//   - is the release of a press that began before the screen was shown (its click).
// A screen closed by a press on it (a tap on X) leaves the same guard behind for the whole page,
// so the second tap of that double tap does not press what lay underneath.
// Keyboard input is never touched, nor a click with detail 0 (Enter or Space on a button,
// element.click() from tests and assistive technology), nor any script-made (untrusted) event.
// pointerup, touchend and the mouseup of a press the game did see always pass, so Phaser's
// pointer state stays right.
// Same time and touch distance as the chat's ChoiceTapGuard and the More below strip (helpers/chat-helpers.js).
// A scene opts out with the static openTapGuard = false or params.openTapGuard === false.
export const OPEN_TAP_MS = 500;
export const OPEN_TAP_PX = 48;
// A mouse double click hardly moves, so a mouse press a little way off is a deliberate one
export const OPEN_TAP_MOUSE_PX = 12;
export const OPEN_TAP_CHAIN_MS = 350;
export const OPEN_TAP_CHAIN_MAX_MS = 1500;
// A click this long after a guarded press's release still belongs to that press
const OPEN_TAP_CLICK_MS = 1000;
// A pointerdown and a touchstart this close in time and place are one press
const SAME_PRESS_MS = 50;
const SAME_PRESS_PX = 10;
const OPEN_TAP_EVENTS = ['pointerdown', 'pointerup', 'pointercancel', 'mousedown', 'mouseup', 'touchstart', 'click', 'dblclick'];

export class OpenTapGuard {
    constructor({ now } = {}) {
        this.now = now || (() => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()));
        this.lastPress = null;     // the newest trusted press anywhere: { x, y, t, id, ghost }
        this.down = new Set();     // pointer ids now pressed
        this.armed = null;         // the open screen: { container, openedAt, openPress, staleIds, ghostIds, ... }
        this.mouseGhost = false;   // the last mousedown was ignored, so its mouseup is too
        this.swallowed = 0;        // events ignored so far (live proofs read it)
        // Which events are the player's own (jsdom tests replace it: their events are never trusted)
        this.trusts = (e) => e.isTrusted === true;
        this._handler = null;
        this._doc = null;
    }

    /** Listen on the document, in the capture phase, ahead of every scene. Once. */
    install(doc) {
        if (this._handler || !doc || typeof doc.addEventListener !== 'function') return;
        this._doc = doc;
        this._handler = (e) => { this.handle(e); };
        for (const type of OPEN_TAP_EVENTS) {
            try { doc.addEventListener(type, this._handler, true); } catch (e) { /* a test document without this event */ }
        }
        // A finger lifted while the page was hidden never reports its release
        doc.addEventListener('visibilitychange', () => { if (doc.hidden) this.down.clear(); });
    }

    /** A screen has just been shown in `container`. */
    arm(container) {
        if (!container) { this.armed = null; return; }
        this.armed = {
            container,
            openedAt: this.now(),
            openPress: this.lastPress,
            staleIds: new Set(this.down),   // presses begun before the screen was shown
            chainPress: null,               // the last ignored press: the next tap of a run is timed from it
            ghostIds: new Set(),            // presses being ignored now
            freeIds: new Set(),             // pointers whose newest press was let through
            released: new Map(),            // guarded pointer id -> until when its click is ignored
            clickUntil: 0,                  // the same for an event that does not say which pointer made it
        };
    }

    /** The screen in `container` has closed (any screen when none is given). */
    disarm(container) {
        if (!this.armed) return;
        if (!container || this.armed.container === container) this.armed = null;
    }

    /**
     * The screen in `container` has just closed. When the newest press was on that screen a moment
     * ago, guard its spot across the page, so a double tap on X does not press what lies under it.
     */
    closed(container) {
        const last = this.lastPress;
        const t = this.now();
        if (!container || this.armed?.container !== container || !last?.inside || !(t - last.t < OPEN_TAP_MS)) {
            this.disarm(container);
            return;
        }
        this.arm(container);
        Object.assign(this.armed, {
            openedAt: t,
            openPress: last,
            staleIds: new Set(this.down.has(last.id) ? [last.id] : []),
            // Other fingers still held keep their clicks
            freeIds: new Set([...this.down].filter((id) => id !== last.id)),
            anywhere: true,
        });
    }

    _inside(target) {
        if (this.armed?.anywhere) return true;
        const c = this.armed?.container;
        if (!c || !target || typeof c.contains !== 'function') return false;
        try { return c === target || c.contains(target); } catch (e) { return false; }
    }

    _swallow(e) {
        this.swallowed += 1;
        // A document touchstart listener is passive in Chrome, so no preventDefault there (it
        // would only warn); stopping it is enough, and the click is caught on its own
        if (e.type !== 'touchstart') { try { e.preventDefault?.(); } catch (err) { /* passive listener */ } }
        try { e.stopImmediatePropagation?.(); } catch (err) { /* old event */ }
        try { e.stopPropagation?.(); } catch (err) { /* old event */ }
        return true;
    }

    /** Is a press at x/y, time t the leftover tap of the one that opened the screen? */
    isLeftoverTap(x, y, t, pointerType) {
        const a = this.armed;
        const op = a?.openPress;
        if (!op || !(op.t <= a.openedAt)) return false;
        const px = pointerType === 'mouse' ? OPEN_TAP_MOUSE_PX : OPEN_TAP_PX;
        // Always measured from the opening spot, so a run of taps cannot drift across the screen
        if (!(t >= op.t && Math.hypot(x - op.x, y - op.y) <= px)) return false;   // NaN is never near
        if (t - op.t < OPEN_TAP_MS) return true;
        return !!a.chainPress && t - a.openedAt < OPEN_TAP_CHAIN_MAX_MS && t - a.chainPress.t < OPEN_TAP_CHAIN_MS;
    }

    /** Note a press as the newest one. Returns true when it is a leftover tap to ignore. */
    _notePress(target, x, y, t, id, pointerType) {
        const covered = this._inside(target);
        const ghost = covered && this.isLeftoverTap(x, y, t, pointerType);
        // Was this press on an open screen? Not when the record is a closed screen's: none is open
        const inside = covered && !this.armed?.anywhere;
        this.lastPress = { x, y, t, id, ghost, inside };
        if (ghost) this.armed.chainPress = this.lastPress;
        return ghost;
    }

    /** One document event. Returns true when it was ignored. */
    handle(e) {
        // Only the browser's own input: script-made events (tests, the test bridge) always pass
        if (!e || !this.trusts(e)) return false;
        const t = this.now();
        const a = this.armed;
        const id = e.pointerId ?? 'mouse';
        switch (e.type) {
        case 'pointerdown': {
            this.down.add(id);
            const ghost = this._notePress(e.target, e.clientX, e.clientY, t, id, e.pointerType);
            if (!a) return false;
            a.staleIds.delete(id);   // this pointer has started a new press
            a.released.delete(id);
            a.clickUntil = 0;        // a new press owns whatever unnamed click comes next
            if (!ghost) { a.freeIds.add(id); return false; }
            a.freeIds.delete(id);
            a.ghostIds.add(id);
            return this._swallow(e);
        }
        case 'pointerup':
        case 'pointercancel': {
            this.down.delete(id);
            if (!a) return false;
            const wasGhost = a.ghostIds.delete(id);
            const wasStale = a.staleIds.delete(id);
            if ((wasGhost || wasStale) && e.type === 'pointerup') {
                a.clickUntil = t + OPEN_TAP_CLICK_MS;
                a.released.set(id, a.clickUntil);
            }
            return false;
        }
        case 'touchstart': {
            // Normally the pointerdown came just before and has decided. A browser that sends
            // touchstart first gets the same check here, and its pointerdown follows suit.
            const p = e.changedTouches?.[0] || e;
            const last = this.lastPress;
            const same = last && t - last.t < SAME_PRESS_MS
                && Math.hypot(p.clientX - last.x, p.clientY - last.y) <= SAME_PRESS_PX;
            const ghost = same ? last.ghost : this._notePress(e.target, p.clientX, p.clientY, t, null, 'touch');
            return ghost && this._inside(e.target) ? this._swallow(e) : false;
        }
        case 'mousedown': {
            // Mouse events belong to the newest press; a touch makes them after its release
            const last = this.lastPress;
            this.mouseGhost = !!(a && last?.ghost && this._inside(e.target)
                && (a.ghostIds.has(last.id) || t < (a.released.get(last.id) ?? 0)));
            return this.mouseGhost ? this._swallow(e) : false;
        }
        case 'mouseup': {
            // Only with its own mousedown: a release the game is waiting for always gets through
            const ghost = this.mouseGhost;
            this.mouseGhost = false;
            return ghost && this._inside(e.target) ? this._swallow(e) : false;
        }
        case 'click':
        case 'dblclick': {
            // detail 0: a keyboard or script click, never a leftover tap
            if (!a || !(e.detail > 0) || !this._inside(e.target)) return false;
            // A click that names its pointer is judged by that pointer's own press
            if (a.freeIds.has(e.pointerId)) return false;
            const until = a.released.get(e.pointerId) ?? a.clickUntil;
            return t < until ? this._swallow(e) : false;
        }
        default:
            return false;
        }
    }
}

// Minigame Framework Manager
export const MinigameFramework = {
    mainGameScene: null,
    currentMinigame: null,
    registeredScenes: {},
    MinigameScene: MinigameScene, // Export the base class
    // Ignores the leftover tap of a double tap on the screen it opened (see OpenTapGuard)
    openTapGuard: new OpenTapGuard(),
    
    init(gameScene) {
        this.mainGameScene = gameScene;
        // Listening from the start, so the press that opens the first screen is seen
        this._installOpenTapGuard();
        console.log("MinigameFramework initialized with main game scene:", gameScene);
    },
    
    /**
     * Start a minigame. Besides each scene's own params, two framework params
     * handle nested overlays (SE contract 00 S12):
     *
     *   returnTo: { sceneType, params } - when this minigame ends on a normal
     *     exit (success true, result not { aborted: true }), the framework
     *     starts returnTo.sceneType after onComplete. If the running minigame
     *     this call displaces is a suspended parent of that same sceneType, the
     *     reopened parent gets the parent's original params with
     *     returnTo.params merged over them and suspended cleared, so its
     *     onComplete, requiresKeyboardInput and disableClose survive the trip.
     *   suspended: true - set by a parent on its OWN params just before it
     *     launches a child. When startMinigame ends it to make room, its
     *     onComplete is skipped (it is paused, not finished), and a parent that
     *     paused the world keys keeps them paused for the child. The flag is
     *     cleared again if the child fails to start.
     *
     * When the child ends and the parent is NOT reopened (a failure close, an
     * aborted result, a forced close, or a reopen that fails to start), the
     * parent's own onComplete runs once, as onComplete(false, { aborted: true,
     * viaChild: true, childSuccess, childResult }), so a starter's close work
     * (persist, emit, re-enable) is not skipped (P0-R R-05). It is not called
     * when the child's onComplete opened another minigame itself: that starter
     * has taken over the flow, as before.
     *
     * Without either param every minigame behaves as before.
     */
    startMinigame(sceneType, container, params) {
        if (!this.registeredScenes[sceneType]) {
            console.error(`Minigame scene '${sceneType}' not registered`);
            this._clearSuspend();
            return null;
        }

        // Nothing opens while the player is knocked out: it would sit under the
        // KNOCKED OUT screen (player-damage-interrupt.js; m04 confirmation R2 N1)
        if (window.playerIsKnockedOut?.()) {
            console.log(`Not starting minigame '${sceneType}': the player is knocked out`);
            this._clearSuspend();
            return null;
        }

        // A tap or key menu left open would sit over the minigame
        window.closeInteractionMenu?.();

        // Where focus was before any minigame took it, so the close can give it back.
        // Only the first minigame of a chain notes it: a chained one opens while focus is
        // already inside the previous panel (or on a stale element).
        const notedOpener = !this.currentMinigame;
        if (notedOpener) this._noteFocusOpener();

        // If there's already a minigame running, end it first
        // (a minigame already mid-end, i.e. we were called from its onComplete, is
        // finished: ending it again would re-run cleanup and its callback)
        let suspendedParent = null;
        if (this.currentMinigame && !this.currentMinigame._ending) {
            const running = this.currentMinigame;
            if (running.params?.suspended === true) {
                // A parent handing over to a child (S12): ended without its onComplete
                running._suspendedForChild = true;
                suspendedParent = { sceneType: running._sceneType, params: running.params };
            }
            console.log('Ending current minigame before starting new one');
            this._displacing = true;
            try {
            this.endMinigame(false, null);
            // N-02 (Phase 0 round 2): ending the displaced minigame can run a
            // chain of onCompletes — a child's returnTo releasing a suspended
            // parent (_releaseParent), and that parent's own onComplete opening
            // its own minigame. Any minigame now running was opened during that
            // teardown, and installing this interrupting scene below would
            // overwrite currentMinigame and orphan it (its container left in the
            // DOM, cleanup never called, input disabled). End it too first. This
            // never fires for a clean S12 suspend (that path ends with no
            // minigame running); the guard bounds a pathological onComplete loop.
            let strayGuard = 0;
            while (this.currentMinigame && !this.currentMinigame._ending && strayGuard++ < 8) {
                const stray = this.currentMinigame;
                console.log('Ending a minigame opened during teardown before the interrupt (N-02)');
                this.endMinigame(false, null);
                if (this.currentMinigame === stray) { this.currentMinigame = null; break; }
            }
            } finally {
                this._displacing = false;
            }
        }

        // The child's returnTo remembers the parent's full params, so the parent
        // reopens as it was started (a copy: the caller's object is not changed)
        if (suspendedParent && params?.returnTo && params.returnTo.sceneType === suspendedParent.sceneType) {
            params = { ...params, returnTo: { ...params.returnTo, _parentParams: suspendedParent.params } };
        }

        // Check if this minigame requires keyboard input
        // (a child of a parent that paused the world keys keeps them paused,
        // unless the child says requiresKeyboardInput: false)
        const requiresKeyboardInput = params?.requiresKeyboardInput ||
            (suspendedParent?.params?.requiresKeyboardInput === true && params?.requiresKeyboardInput !== false) ||
            false;
        
        console.log('🎮 Starting minigame:', sceneType, 'requiresKeyboardInput:', requiresKeyboardInput);
        
        // Pause keyboard input for game controls if minigame needs keyboard
        if (requiresKeyboardInput) {
            console.log('🔍 Checking for window.pauseKeyboardInput...');
            // Try to access player module functions from window first (already loaded)
            if (window.pauseKeyboardInput) {
                console.log('✅ Found window.pauseKeyboardInput, calling it now...');
                window.pauseKeyboardInput();
                console.log('✅ Paused keyboard input for minigame that requires text input');
            } else {
                console.warn('⚠️ window.pauseKeyboardInput not found, trying dynamic import...');
                // Fallback to dynamic import if not available on window
                import('../../../js/core/player.js').then(module => {
                    if (module.pauseKeyboardInput) {
                        module.pauseKeyboardInput();
                        console.log('Paused keyboard input for minigame that requires text input (via import)');
                    }
                });
            }
        }
        
        // Disable main game input if we have a main game scene
        // (unless the minigame explicitly allows game input via disableGameInput: false)
        if (this.mainGameScene && this.mainGameScene.input) {
            const shouldDisableInput = params ? (params.disableGameInput !== false) : true;
            if (shouldDisableInput) {
                this.mainGameScene.input.mouse.enabled = false;
                this.mainGameScene.input.keyboard.enabled = false;
                this.gameInputDisabled = true;
                console.log('Disabled main game input for minigame', {
                    sceneType: sceneType,
                    mainGameScene: this.mainGameScene,
                    inputDisabled: true
                });
            } else {
                this.gameInputDisabled = false;
                console.log('Keeping main game input enabled for minigame', {
                    sceneType: sceneType,
                    mainGameScene: this.mainGameScene,
                    inputDisabled: false
                });
            }
        } else {
            console.warn('Cannot disable main game input - no main game scene or input available', {
                sceneType: sceneType,
                mainGameScene: this.mainGameScene,
                hasInput: this.mainGameScene ? !!this.mainGameScene.input : false
            });
        }
        
        // Stop the player from walking when a minigame opens
        if (window.cancelClickToMove) {
            window.cancelClickToMove();
        }

        // Use provided container or create one
        if (!container) {
            container = document.createElement('div');
            container.className = 'minigame-container';
            document.body.appendChild(container);
            // When the panel opened, for the toast lanes (ui/hud-lanes.js stampPopupOpen): stamped here, before
            // the minigame's init, so a toast from its own init never counts as up before it and waits for the close
            container._hudOpenedAt = Date.now();
        }
        // Lets the UI themes (css/ui-themes.css) frame the generic tool windows
        container.dataset.minigame = sceneType;

        // Create and start the minigame
        const MinigameClass = this.registeredScenes[sceneType];
        try {
            this.currentMinigame = new MinigameClass(container, params);
        } catch (err) {
            // Constructor threw: input is already locked and the auto-created panel is in the
            // DOM, but nothing will close. Restore the world the same way a close would.
            this._abandonFailedStart(null, { container, notedOpener, params, sceneType });
            throw err;
        }
        this.currentMinigame._sceneType = sceneType;
        // From now a leftover tap of the press that opened this screen does nothing
        this._armOpenTapGuard(this.currentMinigame, container, params);
        // Whether a fight is on as it opens: a phone opened in peace closes on the first hit (player-damage-interrupt.js)
        try { window.noteMinigameOpened?.(this.currentMinigame); } catch (e) { /* the hit close then treats it as opened in peace */ }
        // The player's phone pose for a phone-style minigame (systems/player-poses.js)
        try { window.playerPoses?.onMinigameStart?.(sceneType, params, this.currentMinigame); } catch (e) { /* cosmetic */ }
        // Any minigame holsters the revolver (player-gun.js, social.deduction.shot only)
        try { window.playerGun?.onMinigameStart?.(); } catch (e) { /* no gun */ }
        this._updateBarkLayer();
        this._installFocusTrap();
        // A task or pickup toast raised just before this opened waits for it to close
        // (notifications.js; m07 confirmation N1)
        window.holdRecentNotifications?.();
        // Warnings and errors over the panel are placed clear of its title, X and controls
        // (ui/hud-lanes.js placeNotifyBlock, toast plan 2.8)
        try { window.hudLanesRelayout?.(); } catch (e) { /* the lanes re-place on their own frame */ }
        // The panel the toasts were waiting for is here: it holds them from now on
        window.clearExpectedPanel?.();
        try {
            this.currentMinigame.init();
            this.currentMinigame.start();
            // An own-room door with gate.knock armed its Knock for this lock screen (npc-own-rooms.js)
            try { window.npcOwnRooms?.offerKnockTo?.(this.currentMinigame, sceneType); } catch (e) { console.warn('[minigame] knock offer', e); }
        } catch (err) {
            // A throw in init/start used to leave the half-built scene as currentMinigame,
            // so the panel never ran and nothing would close it (clone resume, 19 Dec).
            this._abandonFailedStart(this.currentMinigame, { container, notedOpener, params, sceneType });
            throw err;
        }
        // The ringer re-checks after this swap has finished (phone calls plan 2.9)
        try { window.phoneRinger?.onMinigameStarted?.(sceneType, params); } catch (e) { console.error('phoneRinger start hook failed', e); }
        // An app opened from the attack laptop wears the laptop's frame (laptop-home.js)
        try { window.laptopHome?.frameApp?.(this.currentMinigame, sceneType); } catch (e) { console.error('laptop frame failed', e); }
        
        console.log(`Started minigame: ${sceneType}`);
        return this.currentMinigame;
    },
    
    /**
     * True while a minigame that barks would cover is open. Barks are then held and
     * played when it closes (npc-barks.js), and any already showing drop behind it:
     * they sat on top and hid minigame panels (D5). Phone chat keeps barks on top,
     * since a bark there is a notification for another thread.
     */
    holdsBarks() {
        const m = this.currentMinigame;
        if (!m || m._ending) return false;
        return m._sceneType !== 'phone-chat';
    },

    /**
     * True while the open scene also covers a countdown phone text already on screen (one
     * marked overMinigame): a person-chat, the title screen or a forced scene. New ones are
     * held there by npc-barks.js _shouldDefer; this keeps one that was already up under it.
     */
    coversTexts() {
        if (!this.holdsBarks()) return false;
        const m = this.currentMinigame;
        return m._sceneType === 'person-chat' || m._sceneType === 'title-screen' || m.params?.disableClose === true;
    },

    /**
     * True while a minigame of this type is open and not already closing.
     * @param {string} sceneType - registered scene name, e.g. 'rfid'
     */
    isOpen(sceneType) {
        const m = this.currentMinigame;
        return !!m && !m._ending && m._sceneType === sceneType;
    },

    _installOpenTapGuard() {
        if (typeof document === 'undefined') return;
        try { this.openTapGuard.install(document); } catch (e) { /* no document events here */ }
    },

    /** Arm the opening-tap guard for a scene just made, unless it or its starter opts out. */
    _armOpenTapGuard(scene, container, params) {
        this._installOpenTapGuard();
        const optOut = params?.openTapGuard === false || scene?.constructor?.openTapGuard === false;
        if (optOut) { this.openTapGuard.disarm(); return; }
        this.openTapGuard.arm(scene?.container || container);
    },

    /**
     * The open screen has just swapped one view for another under the finger (the phone's list and a
     * thread): the second tap of a double tap must not press what came up there, so guard it as a new screen.
     */
    viewSwapped(scene) {
        if (!scene || scene !== this.currentMinigame) return;
        this._armOpenTapGuard(scene, scene.container, scene.params);
    },

    // ---- Focus trap (UI sweep) -------------------------------------------------------
    // While a modal minigame is open, Tab and Shift+Tab cycle inside its container and never
    // reach the HUD behind it. One capture-phase listener serves every minigame: the
    // focusable set is recomputed on each Tab because panels change their content. It steps
    // aside for a higher modal (the ending confirm, gameConfirm, the game menu), for an
    // element inside a modal or listbox that runs its own Tab cycle, and for an embedded
    // container (data-external) or a scene that opts out with params.focusTrap === false.
    // An inner panel opts in to stepping aside by carrying data-own-tab-cycle (it must handle
    // Tab itself); a listbox always does. Any other inner aria-modal or role=dialog becomes
    // the trap's scope (_innerDialog). Limit: Tab pressed inside an iframe (the VM console) is
    // delivered to the iframe's document, so this listener never sees it; focus stays in the
    // frame until the browser's Tab leaves it, and the next Tab out here lands back in the trap.
    // The ring banner joins the cycle only while no inner dialog is open: an open inner dialog
    // is modal and holds Tab to itself, so a call waits behind it (intended).
    // Gap: role="alertdialog" is not treated as a dialog here. Nothing in the game uses one today;
    // the phone-chat-ui ring panel would be the first to be caught by adding it.

    FOCUSABLE_SELECTOR: 'a[href], button, input, select, textarea, summary, iframe, object, embed, audio[controls], video[controls], [tabindex], [contenteditable]:not([contenteditable="false"])',

    _installFocusTrap() {
        if (this._trapHandler || typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
        this._trapHandler = (e) => this._onTrapKeyDown(e);
        document.addEventListener('keydown', this._trapHandler, true);
    },

    _removeFocusTrap() {
        if (!this._trapHandler) return;
        try { document.removeEventListener('keydown', this._trapHandler, true); } catch (e) { /* torn down */ }
        this._trapHandler = null;
    },

    /**
     * True when the element is rendered: no display:none, hidden, inert or closed <details>
     * on it or an ancestor. Uses checkVisibility where the browser has it; jsdom does not,
     * so the ancestor walk (up to `root`'s parent, or the document) stands in.
     */
    _isRendered(el, root = null) {
        if (!el) return false;
        if (typeof el.checkVisibility === 'function') {
            try { if (!el.checkVisibility({ checkVisibilityCSS: true })) return false; } catch (e) { /* older signature */ }
            for (let n = el; n; n = n.parentElement) if (n.hasAttribute?.('inert')) return false;
            return true;
        }
        const gcs = typeof window !== 'undefined' ? window.getComputedStyle : null;
        const stop = root ? root.parentNode : null;
        for (let n = el; n && n !== stop; n = n.parentElement) {
            if (n.hidden || n.hasAttribute?.('inert')) return false;
            if (n.tagName === 'DETAILS' && !n.open && n !== el && !(el.tagName === 'SUMMARY' && el.parentElement === n)) return false;
            const cs = gcs ? gcs.call(window, n) : null;
            if (cs && (cs.display === 'none' || (n === el && cs.visibility === 'hidden'))) return false;
        }
        return true;
    },

    /** True when the element can take focus by Tab: enabled, shown, not inert. */
    _isTabbable(el, root) {
        if (!el || el.disabled || el.hidden) return false;
        try { if (typeof el.matches === 'function' && el.matches(':disabled')) return false; } catch (e) { /* selector unsupported */ }
        const ti = el.getAttribute?.('tabindex');
        if (ti !== null && ti !== undefined && Number.isFinite(parseInt(ti, 10)) && parseInt(ti, 10) < 0) return false;
        if (el.tagName === 'INPUT' && el.type === 'hidden') return false;
        if (el.getAttribute?.('aria-hidden') === 'true') return false;
        return this._isRendered(el, root);
    },

    /** Keep one radio per name group (the checked one, else the first), as the browser's Tab does. */
    _collapseRadios(items) {
        const chosen = new Map();
        for (const el of items) {
            if (el.tagName !== 'INPUT' || el.type !== 'radio' || !el.name) continue;
            const key = `${el.form ? 'f' : ''}|${el.name}`;
            const cur = chosen.get(key);
            if (!cur || (el.checked && !cur.checked)) chosen.set(key, el);
        }
        return items.filter((el) => !(el.tagName === 'INPUT' && el.type === 'radio' && el.name)
            || chosen.get(`${el.form ? 'f' : ''}|${el.name}`) === el);
    },

    /**
     * The tabbable elements, in DOM order, then those of any [data-focus-trap-include]
     * element outside the root (the incoming-call banner rings over a minigame).
     */
    _trapFocusables(root, withIncluded = false) {
        const own = Array.from(root.querySelectorAll(this.FOCUSABLE_SELECTOR)).filter((el) => this._isTabbable(el, root));
        let all = own;
        if (withIncluded && typeof document !== 'undefined') {
            for (const host of document.querySelectorAll('[data-focus-trap-include]')) {
                if (root.contains(host) || !this._isRendered(host)) continue;
                const extra = Array.from(host.querySelectorAll(this.FOCUSABLE_SELECTOR)).filter((el) => this._isTabbable(el, host));
                if (host.matches?.(this.FOCUSABLE_SELECTOR) && this._isTabbable(host, host)) extra.unshift(host);
                all = all.concat(extra);
            }
        }
        return this._collapseRadios(all);
    },

    /** A rendered modal above the minigame, with its own keys: the trap leaves Tab to it. */
    _higherModalOpen(root) {
        if (window.gameConfirmOpen?.()) return true;
        if ((window.openModalCount?.() || 0) > 0) return true;
        const above = document.querySelectorAll('[aria-modal="true"], .game-confirm-overlay');
        for (const m of above) {
            if (!root.contains(m) && this._isRendered(m)) return true;
        }
        return false;
    },

    /**
     * A rendered dialog inside the minigame (the last one), or null. A dialog that is the
     * scene itself (the only child of the game container, or the minigame's own root element) is
     * the minigame, not an inner panel, so it does not count.
     */
    _innerDialog(root) {
        const m = this.currentMinigame;
        const sceneRoots = [root, m?.gameContainer, m?.rootElement, m?.root, m?.element];
        const isSceneRoot = (el) => el.parentElement === root || (m?.gameContainer && el.parentElement === m.gameContainer && m.gameContainer.children.length === 1) || sceneRoots.includes(el);
        const found = Array.from(root.querySelectorAll('[aria-modal="true"], [role="dialog"]'))
            .filter((el) => !isSceneRoot(el) && this._isRendered(el, root));
        return found.length ? found[found.length - 1] : null;
    },

    _onTrapKeyDown(e) {
        if (!e || e.key !== 'Tab' || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return;
        const m = this.currentMinigame;
        if (!m || m._ending) return;
        const root = m.container;
        if (!root || root.isConnected === false || typeof root.querySelectorAll !== 'function') return;
        if (m.params?.focusTrap === false || root.hasAttribute?.('data-external')) return;
        if (this._higherModalOpen(root)) return;
        const active = document.activeElement;
        // A modal or listbox inside the minigame that cycles Tab itself keeps it
        if (active && root.contains(active) && active.closest?.('[role="listbox"], [data-own-tab-cycle]')) return;

        // A visible inner dialog is the trap root even before focus has moved into it
        const dialog = this._innerDialog(root);
        const scope = dialog || root;
        const items = this._trapFocusables(scope, !dialog);
        e.preventDefault();
        if (!items.length) {
            if (scope.getAttribute('tabindex') === null) scope.setAttribute('tabindex', '-1');
            try { scope.focus({ preventScroll: true }); } catch (err) { /* no focus in this environment */ }
            return;
        }
        const i = active ? items.indexOf(active) : -1;
        let next;
        if (i === -1) next = e.shiftKey ? items[items.length - 1] : items[0];
        else next = items[(i + (e.shiftKey ? -1 : 1) + items.length) % items.length];
        try {
            next.focus();
            // Panels that scroll keep the focused control on screen
            next.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
        } catch (err) { /* no focus in this environment */ }
    },

    /** Remember the element that had focus when the first minigame of a chain opened. */
    _noteFocusOpener() {
        if (typeof document === 'undefined') return;
        const a = document.activeElement;
        if (!a || a === document.body || a === document.documentElement) return;
        if (a.closest?.('.minigame-container')) return;
        this._focusOpener = a;
        let kb = false;
        try { kb = !!a.matches?.(':focus-visible'); } catch (err) { /* selector unsupported */ }
        this._focusOpenerKeyboard = kb;
    },

    /** Give focus back once the whole chain has closed, if nothing else took it. */
    _restoreFocusOpener() {
        const el = this._focusOpener;
        const viaKeyboard = this._focusOpenerKeyboard === true;
        this._focusOpener = null;
        this._focusOpenerKeyboard = false;
        if (!el || typeof document === 'undefined' || el.isConnected === false) return;
        if (!this._isRendered(el)) return;
        // A button focused by mouse or E stays off: a focused button makes WASD/E/Space count as UI keys
        const isControl = el.matches?.('button, input, select, textarea, a[href]');
        if (isControl && !viaKeyboard) return;
        const now = document.activeElement;
        if (now && now !== document.body && now !== document.documentElement) return;
        try { el.focus({ preventScroll: true }); } catch (err) { /* no focus in this environment */ }
    },

    _updateBarkLayer() {
        if (typeof document === 'undefined' || !document.body) return;
        document.body.classList.toggle('minigame-holds-barks', this.holdsBarks());
        document.body.classList.toggle('minigame-covers-texts', this.coversTexts());
    },

    /**
     * A child opened from a chat (the NPC's inventory, the card reader) leaves a pending return
     * to that chat. If the child ends any way but complete() handing back to it (force close,
     * displaced by another scene), nothing would ever clear the record and the NPC would stay
     * "in chat" for the session (POSE_FIXES_REVIEW_R3 M1).
     */
    _dropStrandedChatReturn(ending) {
        if (typeof window === 'undefined' || !window.pendingConversationReturn) return;
        const isChild = ending.mode === 'npc' || ending._sceneType === 'rfid';
        if (isChild && ending._returnsToChat !== true) window.pendingConversationReturn = null;
    },

    /**
     * The one clearing point for a pending chat return that nothing will resume
     * (POSE_FIXES_REVIEW_R4 M1). A note, file or other item opened from the NPC's inventory
     * hands the chat on to a reader; if the reader is closed by a hit, a knockout, a
     * conversation or a room change, or the item never returns to a container, no later end
     * names the record. So every minigame end that leaves a record behind queues one check a
     * moment later (long enough for the 100 ms container reopen): the record stays only while
     * the chat is coming back (`returning`), the NPC inventory or card reader is open, or a
     * reader started from the inventory is still open (pendingContainerReturn). Otherwise it
     * names nobody and is dropped.
     */
    CHAT_RETURN_SETTLE_MS: 400,

    _queueChatReturnSettle() {
        if (typeof window === 'undefined') return;
        const rec = window.pendingConversationReturn;
        if (!rec || rec.returning === true) return;
        setTimeout(() => this._settleChatReturn(rec), this.CHAT_RETURN_SETTLE_MS);
    },

    _settleChatReturn(rec) {
        if (typeof window === 'undefined' || window.pendingConversationReturn !== rec) return;
        if (rec.returning === true) return;
        const cur = this.currentMinigame;
        const open = !!cur && !cur._ending;
        // The inventory itself, or the clone reader this chat started (not a door reader)
        if (open && (cur.mode === 'npc' || (cur._sceneType === 'rfid' && cur.params?.mode === 'clone'))) return;
        // A reader started from THIS NPC's inventory; a stale return from any other container
        // does not count
        const fromInventory = rec.npcId != null
            && window.pendingContainerReturn?.npcOptions?.npcId === rec.npcId;
        if (open && fromInventory) return;
        // An interactionWarning confirm for an inventory item is a dialog, not a minigame:
        // look again once it is answered
        if (!open && fromInventory && window.gameConfirmOpen?.()) {
            setTimeout(() => this._settleChatReturn(rec), this.CHAT_RETURN_SETTLE_MS);
            return;
        }
        window.pendingConversationReturn = null;
    },

    endMinigame(success, result) {
        console.log('endMinigame called with success:', success, 'result:', result);
        if (this.currentMinigame && this.currentMinigame._ending) {
            console.log('Minigame is already ending, ignoring re-entrant endMinigame');
            return;
        }
        if (this.currentMinigame) {
            const ending = this.currentMinigame;
            // Stamp the close: the scene drops a world press right after it (core/world-click-guard.js)
            try { globalThis.__minigameClosedAt = (typeof performance !== 'undefined' ? performance.now() : Date.now()); } catch (e) { /* no clock */ }
            // A success already decided and shown, closed during its hold by X, Esc, a click
            // outside or a forced end, still counts: the unlock must not be lost
            if (!success && ending._successPending === true) {
                success = true;
                if (result == null) result = ending.gameResult;
            }
            ending._ending = true;
            this.openTapGuard.closed(ending.container);
            this._dropStrandedChatReturn(ending);
            console.log('Cleaning up current minigame');
            // The end hook runs from the finally below, so a throwing cleanup or onComplete
            // cannot skip it (phone calls plan 2.9, review R2 M2).
            try {
            ending.cleanup();
            
            // Remove minigame container only if it was auto-created
            // (remove THIS minigame's container, not whichever comes first in the DOM)
            const container = ending.container || document.querySelector('.minigame-container');
            if (container && !container.hasAttribute('data-external')) {
                console.log('Removing minigame container');
                container.remove();
            }

            this._restoreAfterClose(ending);

            // Call completion callback
            // onComplete may start another minigame (cloner save -> return to the
            // conversation); that one is now currentMinigame and must not be
            // cleared here, or its container is orphaned with input disabled.
            // A suspended parent ended to make room for its child (S12) is paused,
            // not finished: no onComplete, and no return-to of its own.
            const suspendedForChild = ending._suspendedForChild === true;
            try {
                if (!suspendedForChild && ending.params && ending.params.onComplete) {
                    console.log('Calling onComplete callback');
                    ending.params.onComplete(success, result);
                }
            } finally {
                if (this.currentMinigame === ending) {
                    this.currentMinigame = null;
                }
            }
            // Return-to (S12): reopen the parent after onComplete, on a normal exit
            // only, and only if onComplete did not already open something
            if (!suspendedForChild && ending.params?.returnTo) {
                // A panel opened over a call (returnTo.onOwnClose) comes back on the player's own X / Esc,
                // which is a failure close; a hit or a knock-out is not the player's own and releases
                const ownClose = ending.params.returnTo.onOwnClose === true
                    && ending.closedByPlayer === true && !(result && result.aborted === true && result.viaChild);
                const reopened = this._startReturnTo(ending.params.returnTo, success || ownClose, result);
                if (!reopened && !this.currentMinigame) {
                    this._releaseParent(ending.params.returnTo, success, result);
                }
            }
            // The child is about to start in the same call: leave its container
            // and the held barks alone until it is open
            if (suspendedForChild) {
                console.log(`Suspended minigame for a child (success: ${success})`);
                return;
            }
            // The settle window counts from now, after the close work (cleanup, onComplete),
            // which can take longer than the window under load
            if (!this.currentMinigame) window.settleAfterPanelClose?.();
            // Nothing is running now, so any auto-created container still in the
            // DOM is an orphan (it would sit over the canvas swallowing clicks).
            if (!this.currentMinigame) {
                document.querySelectorAll('.minigame-container:not([data-external])').forEach(el => el.remove());
            }
            // Barks held back while the minigame was open play now (D5)
            this._updateBarkLayer();
            if (!this.currentMinigame) {
                this._removeFocusTrap();
                // A minigame displaced by another keeps the chain's opener for the new one
                if (!this._displacing) this._restoreFocusOpener();
                window.barkSystem?.drainDeferredBarks?.();
            }
            console.log(`Ended minigame with success: ${success}`);
            } finally {
                // A parent handing over to a child does not end for the ringer's purposes (2.9).
                // The hook gets the ending minigame: it reads params.ringerCall, _endedByCall and
                // _callFinished off it.
                if (ending._suspendedForChild !== true) {
                    try { window.phoneRinger?.onMinigameEnded?.(ending); } catch (e) { console.error('phoneRinger end hook failed', e); }
                }
                // Again here, so a throwing cleanup or onComplete cannot leave the bark classes on the body
                if (ending._suspendedForChild !== true) {
                    try { this._updateBarkLayer(); } catch (e) { /* the next start or close sets them */ }
                }
                // Toasts placed over the panel go back to the lane; waiting ones show (toast plan 2.8)
                try { window.hudLanesRelayout?.(); } catch (e) { /* the lanes re-place on their own frame */ }
                // Keyring Connect's returnTo listens for this (K3b R3 t1); a parent paused for a
                // child has not ended, so it sends nothing
                // The chat-return record is queued here so a throwing cleanup or onComplete cannot skip it;
                // a parent handing over to a child leaves it to the child (POSE_FIXES_REVIEW_R5 m3)
                if (ending._suspendedForChild !== true) {
                    try { // The detail says why it ended, so a listener can tell the player's own close or a finished
                    // conversation from a displacement (another minigame took over) or a forced end:
                    // npcId (a chat), closedByPlayer (X / Esc), conversationEnded (the last line), displaced.
                    window.eventDispatcher?.emit?.('minigame_ended', {
                        success: !!success,
                        npcId: typeof ending.npcId === 'string' ? ending.npcId : null,
                        closedByPlayer: ending.closedByPlayer === true,
                        conversationEnded: !!(result && result.conversationEnded === true),
                        displaced: this._displacing === true
                    }); } catch (e) { console.warn('minigame_ended listeners threw', e); }
                    try { this._queueChatReturnSettle(); } catch (e) { console.error('chat return settle failed', e); }
                }
            }
        } else {
            console.log('No current minigame to end');
        }
    },
    
    /**
     * S12 normal exit: the minigame finished (success true) and did not mark
     * its result as aborted. Failure closes (Cancel, a hit, the KO screen, a
     * forced conversation) and an aborted Esc do not reopen the parent.
     */
    isNormalExit(success, result) {
        return success === true && !(result && result.aborted === true);
    },

    _startReturnTo(returnTo, success, result) {
        if (!this.isNormalExit(success, result)) {
            console.log('returnTo skipped: not a normal exit');
            return null;
        }
        if (this.currentMinigame) {
            console.log('returnTo skipped: onComplete already opened', this.currentMinigame._sceneType);
            return null;
        }
        if (!returnTo || typeof returnTo.sceneType !== 'string') {
            console.warn('returnTo ignored: no sceneType', returnTo);
            return null;
        }
        const base = returnTo._parentParams || {};
        const params = { ...base, ...(returnTo.params || {}), suspended: false };
        try {
            return this.startMinigame(returnTo.sceneType, null, params);
        } catch (err) {
            console.error(`returnTo failed to reopen '${returnTo.sceneType}':`, err);
            return null;
        }
    },

    // The suspended parent will not come back: run its own onComplete once,
    // marked as an abnormal close through its child (R-05)
    _releaseParent(returnTo, success, result) {
        const parentParams = returnTo?._parentParams;
        if (!parentParams || typeof parentParams.onComplete !== 'function') return;
        if (this._releasedParents.has(parentParams)) return;
        this._releasedParents.add(parentParams);
        try {
            parentParams.onComplete(false, { aborted: true, viaChild: true, childSuccess: success, childResult: result ?? null });
        } catch (err) {
            console.error('Suspended parent onComplete failed:', err);
        }
    },

    _releasedParents: new WeakSet(),

    // A launch that never started must not leave the running parent marked
    // suspended, or a later close would skip its onComplete
    _clearSuspend() {
        const m = this.currentMinigame;
        if (m && !m._ending && m.params?.suspended === true) {
            m.params.suspended = false;
        }
    },

    /**
     * Put the world back after a minigame closes or fails to start: phone pose, held
     * toasts, keyboard, main-scene input, held touch pointers. Shared by endMinigame
     * and the startMinigame catch so a throw cannot leave the player boxed in.
     * Input is left locked when another minigame is already current (a mapping that
     * opened during cleanup).
     */
    _restoreAfterClose(ending) {
        try { window.playerPoses?.onMinigameEnd?.(ending); } catch (e) { /* cosmetic */ }
        // Held toasts wait a moment: a panel reopened a tick after this one closes would
        // otherwise pull them back and show them twice (notifications.js PANEL_SETTLE_MS)
        window.settleAfterPanelClose?.();
        const otherOpen = this.currentMinigame && this.currentMinigame !== ending && !this.currentMinigame._ending;
        if (!otherOpen) {
            if (window.resumeKeyboardInput) {
                window.resumeKeyboardInput();
                console.log('Resumed keyboard input after minigame ended');
            } else {
                import('../../../js/core/player.js').then(module => {
                    if (module.resumeKeyboardInput) {
                        module.resumeKeyboardInput();
                        console.log('Resumed keyboard input after minigame ended (via import)');
                    }
                });
            }
        }
        if (!otherOpen && this.mainGameScene && this.mainGameScene.input && this.gameInputDisabled) {
            this.mainGameScene.input.mouse.enabled = true;
            this.mainGameScene.input.keyboard.enabled = true;
            this.gameInputDisabled = false;
            console.log('Re-enabled main game input');
        }
        // A minigame that cancels touch events can leave the main game's touch pointers
        // held down (Phaser drops a cancelled touchend), and then the world ignores every
        // later touch (slice 7 R4 B1): let go of any still held
        if (!otherOpen) this.releaseHeldTouchPointers();
    },

    /**
     * Tear down a minigame whose constructor, init or start threw, then restore the
     * world. A clone reader that never opened hands back to the chat, as a cancel would.
     */
    _abandonFailedStart(failed, { container, notedOpener, params, sceneType }) {
        this.openTapGuard.disarm(failed?.container || container);
        if (failed) {
            failed._ending = true;
            try { failed.cleanup(); } catch (e) { console.error('cleanup after a failed minigame start threw', e); }
            const failedContainer = failed.container || container;
            if (failedContainer && !failedContainer.hasAttribute?.('data-external')) {
                try { failedContainer.remove(); } catch (e) { /* already gone */ }
            }
            if (this.currentMinigame === failed) this.currentMinigame = null;
        } else if (container && !container.hasAttribute?.('data-external')) {
            try { container.remove(); } catch (e) { /* already gone */ }
        }
        this._restoreAfterClose(failed);
        // No minigame_ended here: the scene never ran, and mappings on that event would
        // fire for a panel the player never saw (R1 m3). Held barks and clue cards
        // still play now, as after a normal close (R2 m1).
        if (!this.currentMinigame) {
            this._removeFocusTrap();
            this._updateBarkLayer();
            try { window.hudLanesRelayout?.(); } catch (e) { /* the lanes re-place on their own frame */ }
            if (notedOpener) this._restoreFocusOpener();
            try { window.barkSystem?.drainDeferredBarks?.(); } catch (e) { console.warn('bark drain after a failed start threw', e); }
        }
        if (params?.returnTo?._parentParams) {
            this._releaseParent(params.returnTo, false, { aborted: true, startFailed: true });
        }
        if (sceneType === 'rfid' && params?.mode === 'clone' && typeof window !== 'undefined'
            && window.pendingConversationReturn) {
            if (failed) failed._returnsToChat = true;
            window.pendingConversationReturn.returning = true;
            const resume = window.returnToConversationAfterRFID;
            if (typeof resume === 'function') setTimeout(() => resume(), 100);
        }
    },

    registerScene(sceneType, SceneClass) {
        this.registeredScenes[sceneType] = SceneClass;
        console.log(`Registered minigame scene: ${sceneType}`);
    },
    
    // Force restart the current minigame
    restartCurrentMinigame() {
        if (this.currentMinigame) {
            console.log('Force restarting current minigame');
            const currentParams = this.currentMinigame.params;
            const currentSceneType = this.currentMinigame.constructor.name.toLowerCase().replace('minigame', '');
            
            // End the current minigame
            this.endMinigame(false, null);
            
            // Restart with the same parameters
            if (currentParams) {
                setTimeout(() => {
                    this.startMinigame(currentSceneType, null, currentParams);
                }, 100); // Small delay to ensure cleanup is complete
            }
        } else {
            console.log('No current minigame to restart');
        }
    },
    
    /**
     * Release the main game's touch pointers that are still marked down or active. Phaser
     * 3.60 has a fixed number of touch pointers and gives a new touch only a free one, so a
     * pointer whose touchend it never saw blocks touch input until a reload. The mouse
     * pointer is left alone. Returns how many pointers were released.
     */
    releaseHeldTouchPointers() {
        // The main scene, or failing that window.game: the main scene once its create() ran,
        // or the Phaser.Game before then, whose `input` is the manager itself (slice 7 R5 m2)
        const src = this.mainGameScene || (typeof window !== 'undefined' ? window.game : null);
        const manager = src?.input?.manager || (Array.isArray(src?.input?.pointers) ? src.input : null);
        const pointers = Array.isArray(manager?.pointers) ? manager.pointers : [];
        let released = 0;
        for (const p of pointers) {
            if (!p || p === manager.mousePointer) continue;
            if (!p.isDown && !p.active) continue;
            p.isDown = false;
            p.primaryDown = false;
            p.buttons = 0;
            p.active = false;
            p.wasCanceled = true;
            p.identifier = -1;
            p.pointerId = null;
            released += 1;
        }
        if (released) console.log(`Released ${released} held main-game touch pointer(s)`);
        return released;
    },

    // Force close any running minigame
    forceCloseMinigame() {
        if (this.currentMinigame) {
            console.log('Force closing current minigame');
            this.endMinigame(false, null);
        } else {
            console.log('No current minigame to close');
        }
    }
}; 