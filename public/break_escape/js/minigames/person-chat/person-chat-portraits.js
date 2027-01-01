/**
 * PersonChatPortraits - Portrait Rendering System
 * 
 * Renders character portraits using Phaser sprite frames at 4x zoom.
 * - Player portraits face right
 * - NPC portraits face left
 * 
 * @module person-chat-portraits
 */

import { ASSETS_PATH } from '../../config.js';
import { textToVisemes, scaleTimeline, holdTimeline, visemeAt, visemeLookupMs, pendingViseme, buildVisemeColumnMap, isBlinking, seedFrom } from './lip-sync.js';
import { influenceTintFilter } from '../../ui/pretext-chrome.js';
import { V2_USING_BASE_TALK } from '../../utils/player-avatar.js';
import { backgroundRect, portraitRect, canvasBackingSize, containFit } from './person-chat-camera.js';
import { startGesture, gestureFrameAt } from './gesture-timeline.js';
import { createChatBackgroundFx } from './chat-background-fx.js';

// `_v2` sprite keys redrawn without a talk sheet of their own; they use the original's `_talk.png`.
const BASE_TALK_SPRITES = new Set(V2_USING_BASE_TALK);
// Sprite sheets with no derivable portrait (e.g. prop sprites like hospital beds).
// Remembered after the first failed lookup so later conversations skip the 404s.
const spritesWithoutTalkImage = new Set();

// First-choice talk path -> the path that finally loaded (after the _v2_talk -> _talk -> _headshot
// fallbacks), or null when every candidate failed. Kept for the session so a portrait renderer
// built for each line or refresh asks the server for each candidate once, not every time.
const talkSrcOutcome = new Map();

// spriteVisemes path → loaded sheet ({ image, frameSize, columns }) or null when it failed.
// Pending loads live in visemeSheetLoads so speaker switches never fetch a sheet twice.
const visemeSheets = new Map();
const visemeSheetLoads = new Map();

/**
 * Resolve a scenario asset path ("assets/…" or relative) to a URL.
 * @param {string} path
 * @returns {string}
 */
function resolveAssetUrl(path) {
    if (path.startsWith('/') || path.startsWith('http')) return path;
    return path.startsWith('assets/') ? `/break_escape/${path}` : `${ASSETS_PATH}/${path}`;
}

/**
 * Load a lip-sync viseme sheet: `<key>_visemes.png` (one row of frameSize×frameSize cells)
 * plus `<key>_visemes.json` beside it naming each column. Resolves to null on any failure.
 * @param {string} path - spriteVisemes value
 * @returns {Promise<Object|null>}
 */
function loadVisemeSheet(path) {
    if (visemeSheetLoads.has(path)) return visemeSheetLoads.get(path);

    const imageLoad = new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('image failed to load'));
        img.src = resolveAssetUrl(path);
    });
    const metaLoad = fetch(resolveAssetUrl(path.replace(/\.png$/i, '.json')))
        .then(r => { if (!r.ok) throw new Error(`JSON HTTP ${r.status}`); return r.json(); });

    const load = Promise.all([imageLoad, metaLoad]).then(([image, meta]) => {
        const frameSize = meta.frameSize || 128;
        const names = Array.isArray(meta.visemes) ? meta.visemes : [];
        const columns = Math.min(names.length, Math.floor(image.width / frameSize));
        if (columns < 1 || image.height < frameSize) throw new Error('sheet does not match its JSON');
        const sheet = { image, frameSize, columns, columnFor: buildVisemeColumnMap(names.slice(0, columns)) };
        visemeSheets.set(path, sheet);
        return sheet;
    }).catch(error => {
        console.warn(`⚠️ Viseme sheet unavailable (${path}): ${error.message} — using spriteTalk`);
        visemeSheets.set(path, null);
        return null;
    });
    visemeSheetLoads.set(path, load);
    return load;
}

// spriteGestures path → loaded gesture sheet ({ image, frameSize, faceRect, gestures }) or null.
const gestureSheets = new Map();
const gestureSheetLoads = new Map();

/**
 * Load a gesture sheet: `<key>_gestures.png` (one row of frameSize cells, column 0 the rest pose)
 * plus `<key>_gestures.json` beside it: { frameSize, faceRect: [x, y, w, h], gestures: { give:
 * { frames, fps, hold } } }. Every gesture frame keeps the rest pose's head, so the live viseme
 * column drawn over faceRect keeps the mouth and blink moving mid-gesture
 * (tools/pixellab_gestures.py). Resolves to null on any failure.
 * @param {string} path - spriteGestures value
 * @returns {Promise<Object|null>}
 */
function loadGestureSheet(path) {
    if (gestureSheetLoads.has(path)) return gestureSheetLoads.get(path);
    const imageLoad = new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('image failed to load'));
        img.src = resolveAssetUrl(path);
    });
    const metaLoad = fetch(resolveAssetUrl(path.replace(/\.png$/i, '.json')))
        .then(r => { if (!r.ok) throw new Error(`JSON HTTP ${r.status}`); return r.json(); });
    const load = Promise.all([imageLoad, metaLoad]).then(([image, meta]) => {
        const frameSize = meta.frameSize || 128;
        const rect = Array.isArray(meta.faceRect) && meta.faceRect.length === 4 ? meta.faceRect.map(Number) : null;
        if (!rect || image.height < frameSize || !meta.gestures) throw new Error('sheet does not match its JSON');
        const sheet = { image, frameSize, faceRect: rect, gestures: meta.gestures };
        gestureSheets.set(path, sheet);
        return sheet;
    }).catch(error => {
        console.warn(`⚠️ Gesture sheet unavailable (${path}): ${error.message}`);
        gestureSheets.set(path, null);
        return null;
    });
    gestureSheetLoads.set(path, load);
    return load;
}

export default class PersonChatPortraits {
    /**
     * Create portrait renderer
     * @param {Phaser.Game} game - Phaser game instance
     * @param {Object} npc - NPC data with sprite information
     * @param {HTMLElement} portraitContainer - Container for portrait canvas
     * @param {string} background - Optional background image path
     * @param {Object} options - Optional rendering tweaks
     * @param {boolean} options.noShift - Skip the 20% "look-away" horizontal shift (used for the
     *                                    small picture-in-picture self-view so the face stays centred)
     * @param {boolean} options.sizeToContainer - Size the canvas to THIS container instead of the
     *                                    full-screen #game-container (used for the PiP box)
     */
    constructor(game, npc, portraitContainer, background = null, options = {}) {
        this.game = game;
        this.npc = npc;
        this.portraitContainer = portraitContainer;
        this.backgroundPath = background; // Optional background image path
        this.noShift = !!options.noShift;             // PiP self-view: keep the face centred
        this.sizeToContainer = !!options.sizeToContainer; // PiP self-view: size to its own box
        this.fixedHeight = null;                      // phone: portrait height in canvas px (setFixedHeight)
        this.captionColumn = 0;                       // sideways phone: share of the width the caption column covers (setCaptionColumn)
        this._resizeHandler = null;                   // Stored so destroy() can remove it (no leak)
        
        // Portrait settings
        this.spriteSize = 64; // Base sprite size
        this.zoomLevel = 4; // 4x zoom
        this.portraitWidth = this.spriteSize * this.zoomLevel; // 256px
        this.portraitHeight = this.spriteSize * this.zoomLevel; // 256px
        
        // Canvas and context
        this.canvas = null;
        this.ctx = null;
        
        // Background image
        this.backgroundImage = null; // Loaded background image
        this._backgroundLoading = null; // The image whose load still counts; a late one is ignored
        this._fx = null; // Moving effects for a listed background (chat-background-fx.js)
        this.parallaxStartTime = Date.now(); // Track time for parallax animation
        this.animationFrameId = null; // Track animation frame for cleanup
        
        // Sprite info
        this.spriteSheet = null;
        this.frameIndex = null;
        this.spriteTalkImage = null; // Loaded *_talk.png (single frame OR 2×2 spritesheet)
        this.talkImageSrc = null; // Resolved path: explicit spriteTalk or derived from spriteSheet
        this.useSpriteTalk = false; // Whether to use spriteTalk instead of spriteSheet
        this.flipped = false; // Whether to flip the sprite horizontally
        this.view = null; // Camera shot for the speaker (person-chat-camera.js); null = by side
        this.facingDirection = npc.id === 'player' ? 'right' : 'left';

        // TTS mouth animation
        this.ttsManager = null; // Set via setTTSManager() from the minigame
        this._loadingSpriteTalkImage = false; // Guard against duplicate loads
        this._lastRenderedTalkFrame = -1;  // Sentinel – forces first render
        this._narratorMode = false; // When true, suppress mouth animation (narrator lines)
        this._characterHidden = false; // When true, draw the background only (a scene shot)
        this._holdingForContent = false; // Initial hold while the first line loads: draw nothing (black), so a normal chat doesn't flash the full-scene cover background before zooming to the NPC

        // Lip-sync mode (optional spriteVisemes sheet; replaces the 2×2 talk cycle when loaded)
        this.visemeSheet = null;      // Loaded sheet for the current speaker, or null
        this._visemesPending = false; // Sheet still loading: hold rendering so the talk image doesn't flash
        this._visemeTimeline = null;  // Cached timeline for the line now playing
        this._visemeTimelineKey = null;
        this._influenceBand = 0; // 0 calm, 1 wary, 2 refusing, 3 reported, 4 locked (06 N4 tint)
        
        console.log(`🖼️ Portrait renderer created for NPC: ${npc.id}${background ? ` with background: ${background}` : ''}`);
    }
    
    /**
     * Initialize portrait display in container
     * Creates canvas and renders sprite frame
     */
    init() {
        if (!this.portraitContainer) {
            console.warn('❌ Portrait container not found');
            return false;
        }
        
        try {
            // Create canvas
            this.canvas = document.createElement('canvas');
            
            this.canvas.className = 'person-chat-portrait';
            this.canvas.id = `portrait-${this.npc.id}`;
            this.ctx = this.canvas.getContext('2d');
            
            // Style canvas for pixel-art rendering
            this.canvas.style.imageRendering = 'pixelated';
            this.canvas.style.imageRendering = '-moz-crisp-edges';
            this.canvas.style.imageRendering = 'crisp-edges';
            this.canvas.style.display = 'block';
            this.canvas.style.width = '100%';
            this.canvas.style.height = '100%';
            
            // Add to container first so it has dimensions
            this.portraitContainer.innerHTML = '';
            this.portraitContainer.appendChild(this.canvas);
            
            // Get sprite sheet and frame
            this.setupSpriteInfo();
            
            // Load background image if provided
            if (this.backgroundPath) {
                this.loadBackgroundImage();
            }
            
            // Set canvas size after it's in the DOM (container now has dimensions)
            // Use a small delay to ensure container is fully laid out
            // (skipped when a ResizeObserver is set up below: its first callback sizes the
            // canvas from the exact device-pixel box, and this call would overwrite that)
            if (typeof ResizeObserver === 'undefined') {
                setTimeout(() => {
                    this.updateCanvasSize();
                    this.render();
                }, 0);
            }
            
            // Also set initial size immediately (in case container is already sized)
            this.updateCanvasSize();
            this.render();
            
            // Handle window resize (store the handler so destroy() can remove it — no leak)
            // The ResizeObserver also fires on a window resize, so the window listener is only
            // the fallback where there is no observer (one render per change, not two)
            if (typeof ResizeObserver !== 'undefined' && this.portraitContainer) {
                // The box can change without a window resize (caption, layout), so watch it
                this._resizeObserver = new ResizeObserver(entries => this.handleResize(entries[entries.length - 1]));
                try {
                    this._resizeObserver.observe(this.portraitContainer, { box: 'device-pixel-content-box' });
                } catch (e) {
                    this._resizeObserver.observe(this.portraitContainer); // older browsers: no device-pixel box
                }
            } else {
                this._resizeHandler = () => this.handleResize();
                window.addEventListener('resize', this._resizeHandler);
            }
            
            // Parallax animation will start automatically when background image loads
            
            console.log(`✅ Portrait initialized for ${this.npc.id} (${this.canvas.width}x${this.canvas.height})`);
            return true;
        } catch (error) {
            console.error('❌ Error initializing portrait:', error);
            return false;
        }
    }
    
    /**
     * Size the canvas backing store to its CSS box times devicePixelRatio, so the browser
     * shows it 1:1. (It used to be a fixed 640x360 multiple stretched to the box with
     * object-fit, a non-integer factor that made source pixels uneven widths.) The integer
     * scale the portrait is drawn at is chosen per draw from this size (person-chat-camera.js).
     * The backing store is only reset when its size changes, since resetting clears it.
     */
    updateCanvasSize(entry = null) {
        if (!this.canvas) return;

        // The browser's own device-pixel size of the box, when the observer gave it: exact
        // even for a fractional box or a fractional devicePixelRatio
        const dpb = entry && entry.devicePixelContentBoxSize && entry.devicePixelContentBoxSize[0];
        if (dpb && dpb.inlineSize > 0 && dpb.blockSize > 0) {
            const width = Math.max(1, Math.round(dpb.inlineSize));
            const height = Math.max(1, Math.round(dpb.blockSize));
            if (this.canvas.width !== width) this.canvas.width = width;
            if (this.canvas.height !== height) this.canvas.height = height;
            return;
        }

        // The canvas fills its container (CSS 100% x 100%)
        const box = this.portraitContainer;
        // getBoundingClientRect keeps the fractions that clientWidth/clientHeight round off
        const rect = box && typeof box.getBoundingClientRect === 'function' ? box.getBoundingClientRect() : null;
        let cssW = rect ? rect.width : (box ? box.clientWidth : 0);
        let cssH = rect ? rect.height : (box ? box.clientHeight : 0);
        if (!cssW || !cssH) {
            // Not laid out yet: the game container is the same full-screen box
            const gc = this.sizeToContainer ? null : document.getElementById('game-container');
            cssW = gc ? gc.clientWidth : 0;
            cssH = gc ? gc.clientHeight : 0;
        }
        if (!cssW || !cssH) { cssW = 640; cssH = 360; }

        const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
        const { width, height } = canvasBackingSize(cssW, cssH, dpr);
        if (this.canvas.width !== width) this.canvas.width = width;
        if (this.canvas.height !== height) this.canvas.height = height;
    }

    /**
     * Handle canvas resize on window resize
     */
    handleResize(entry = null) {
        if (!this.canvas) return;
        
        try {
            this.updateCanvasSize(entry);
            this.render();
        } catch (error) {
            console.error('❌ Error resizing portrait:', error);
        }
    }
    
    /**
     * Start the animation loop (handles both parallax and TTS mouth animation).
     */
    startParallaxAnimation() {
        if (this.animationFrameId) {
            return; // Already running
        }
        this._runAnimationLoop();
    }

    /**
     * Unified animation loop handling both background parallax and TTS mouth animation.
     *
     * Parallax: re-renders for 2 s after speaker change.
     * Mouth:    re-renders only when the active talk-sheet frame index changes
     *           (~10 fps while speaking, one final render when speech stops).
     *
     * The loop polls cheaply at 60 fps while ttsManager is registered so it
     * reacts immediately when TTS starts, without requiring an external trigger.
     * @private
     */
    _runAnimationLoop() {
        const PARALLAX_DURATION = 2.0; // seconds

        const animate = () => {
            if (!this.canvas) {
                this.animationFrameId = null;
                return;
            }

            const elapsed = (Date.now() - this.parallaxStartTime) / 1000;
            const parallaxActive = !!this.backgroundImage && elapsed < PARALLAX_DURATION;

            // Mouth animation: only re-render when the frame index actually changes
            // (talk sheet ~5 fps while speaking, lip-sync once per viseme step;
            // once back to the rest frame when it stops)
            const currentFrame = this.visemeSheet
                ? `${this._getCurrentVisemeColumn()}|${this._getCurrentGestureColumn()}`
                : this._getCurrentTalkFrame();
            const frameChanged = (this.visemeSheet || this._isTalkSheet()) &&
                                 currentFrame !== this._lastRenderedTalkFrame;

            if (parallaxActive || frameChanged) {
                this.render();
                this._lastRenderedTalkFrame = currentFrame;
            }

            // Keep loop alive while ttsManager is set (cheap boolean poll) or parallax runs
            if (this.ttsManager || parallaxActive || this._gesture) {
                this.animationFrameId = requestAnimationFrame(animate);
            } else {
                this.animationFrameId = null;
            }
        };

        this.animationFrameId = requestAnimationFrame(animate);
    }
    
    /**
     * Stop parallax animation loop
     */
    stopParallaxAnimation() {
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
    }
    
    /**
     * Reset and restart parallax animation (called when speaker changes)
     */
    resetParallaxAnimation() {
        // Stop current animation if running
        this.stopParallaxAnimation();
        
        // Reset start time to begin new animation
        this.parallaxStartTime = Date.now();
        
        // Restart animation if background is loaded
        if (this.backgroundImage) {
            this.startParallaxAnimation();
        }
    }
    
    /**
     * Resolve the talk portrait path for the current speaker.
     * Uses the explicit spriteTalk when set, otherwise derives it from the
     * spriteSheet using the {spriteSheet}_talk.png convention.
     * @returns {string|null} Path to try, or null when there is nothing to derive from
     * @private
     */
    _resolveTalkImageSrc() {
        let candidate = this.npc.spriteTalk;
        if (!candidate) {
            const sprite = this.npc.spriteSheet;
            if (!sprite || spritesWithoutTalkImage.has(sprite)) return null;

            // Legacy sprites use hyphen naming; all others follow {sprite}_talk.png
            const legacyMap = {
                'hacker': 'assets/characters/hacker-talk.png',
                'hacker-red': 'assets/characters/hacker-red-talk.png'
            };
            // A `<key>_v2` sprite redrawn without a talk sheet of its own shows the original's
            // `<key>_talk.png`: go there directly instead of 404ing on `<key>_v2_talk.png` first
            // (the keys in V2_USING_BASE_TALK). player-avatar-talk.test.mjs checks the list.
            candidate = legacyMap[sprite]
                || (BASE_TALK_SPRITES.has(sprite)
                    ? `assets/characters/${sprite.replace(/_v2$/, '')}_talk.png`
                    : `assets/characters/${sprite}_talk.png`);
        }
        this._talkCandidate = candidate;
        // Already tried this session: go straight to what worked (or to the sprite when nothing did)
        if (talkSrcOutcome.has(candidate)) return talkSrcOutcome.get(candidate);
        return candidate;
    }

    /**
     * Set up sprite sheet and frame information
     */
    setupSpriteInfo() {
        console.log(`🔍 setupSpriteInfo - this.npc.id: ${this.npc.id}, this.npc.spriteTalk: ${this.npc.spriteTalk}`);
        console.log(`🔍 setupSpriteInfo - full NPC object:`, this.npc);

        this._setupVisemeSheet();

        // Check for a talk portrait: explicit spriteTalk, or derived from spriteSheet
        const talkImageSrc = this._resolveTalkImageSrc();
        if (talkImageSrc) {
            console.log(`📸 Using talk image: ${talkImageSrc}${this.npc.spriteTalk ? '' : ' (derived from spriteSheet)'}`);
            this.talkImageSrc = talkImageSrc;
            this.useSpriteTalk = true;
            // Clear spriteTalkImage on speaker change to ensure correct dimensions are calculated
            // This ensures background scale is recalculated for each speaker's sprite size
            this.spriteTalkImage = null; // Will be loaded lazily on first render
            this._loadingSpriteTalkImage = false; // Reset lazy-load flag
            this._lastRenderedTalkFrame = -1;  // Force re-render after load
            this._headshotFallbackAttempted = false; // Reset fallback flag for new speaker
            this._baseTalkFallbackAttempted = false;
            // For NPCs with spriteTalk, flip the image to face right
            this.flipped = this.npc.id !== 'player';
            return;
        }
        
        // Otherwise use spriteSheet with frame
        console.log(`🔍 No talk image available, using spriteSheet`);
        this.useSpriteTalk = false;
        // Clear spriteTalkImage when switching to spriteSheet
        this.spriteTalkImage = null;
        this.talkImageSrc = null;
        
        if (this.npc.id === 'player') {
            // Player uses their sprite
            this.spriteSheet = 'hacker'; // Default player sprite
            // Use diagonal down-right frame (facing right/down)
            this.frameIndex = 20; // Diagonal down-right idle frame
            this.flipped = false; // Player not flipped
        } else {
            // NPC uses their configured sprite
            this.spriteSheet = this.npc.spriteSheet || 'hacker';
            // Use diagonal down-left frame (same frame as player's down-right, but flipped)
            this.frameIndex = 20; // Diagonal down idle frame
            this.flipped = true; // NPC is flipped to face left
        }
    }
    
    /**
     * Pick up the current speaker's spriteVisemes sheet (lip-sync mode), loading it if needed.
     * The player portrait is always static, so it never uses lip-sync.
     * @private
     */
    _setupVisemeSheet() {
        const path = this.npc.id !== 'player' ? this.npc.spriteVisemes : null;
        this._visemeTimeline = null;
        this._visemeTimelineKey = null;
        this.visemeSheet = null;
        this._visemesPending = false;
        this._setupGestureSheet();
        if (!path) return;

        if (visemeSheets.has(path)) {
            this.visemeSheet = visemeSheets.get(path); // null when it failed before
            return;
        }

        this._visemesPending = true;
        loadVisemeSheet(path).then(sheet => {
            if (this.npc.spriteVisemes !== path || this.npc.id === 'player') return; // speaker changed meanwhile
            this.visemeSheet = sheet;
            this._visemesPending = false;
            this._lastRenderedTalkFrame = -1;
            this.render();
        });
    }

    /**
     * Pick up the current speaker's spriteGestures sheet. A speaker change ends any gesture.
     * @private
     */
    _setupGestureSheet() {
        const path = this.npc.id !== 'player' ? this.npc.spriteGestures : null;
        // setupSpriteInfo runs on every line: the same speaker's next line keeps a running gesture
        if (path && path === this._gesturePath) return;
        this._gesturePath = path;
        this._gesture = null;
        this._gestureQueued = null;
        this.gestureSheet = path && gestureSheets.has(path) ? gestureSheets.get(path) : null;
        if (!path || gestureSheets.has(path)) return;
        loadGestureSheet(path).then(sheet => {
            if (this.npc.spriteGestures !== path || this.npc.id === 'player') return;
            this.gestureSheet = sheet;
            if (this._gestureQueued) this.playGesture(this._gestureQueued);
        });
    }

    /**
     * Play a named gesture on the current speaker (`# gesture:<name>` on the ink line). It holds
     * while the line is voiced, then returns to rest. Ignored (logged) when the speaker has no
     * gesture sheet or no such gesture, so a tag never breaks a conversation.
     * @param {string} name
     * @returns {boolean} true when it started (or will once the sheet loads)
     */
    playGesture(name) {
        if (!name || this.npc?.id === 'player' || !this.npc?.spriteGestures) {
            console.log(`ℹ️ gesture:${name} — speaker has no spriteGestures, skipped`);
            return false;
        }
        if (!this.gestureSheet) {
            // still loading (or failed: _setupGestureSheet leaves it null and the queue unused)
            this._gestureQueued = gestureSheets.has(this.npc.spriteGestures) ? null : name;
            return !!this._gestureQueued;
        }
        this._gestureQueued = null;
        const g = this.gestureSheet.gestures?.[name];
        if (!g) {
            console.log(`ℹ️ gesture:${name} — not in ${this.npc.spriteGestures}, skipped`);
            return false;
        }
        this._gesture = startGesture(g, Date.now());
        this._lastRenderedTalkFrame = -1;
        if (this.canvas && !this.animationFrameId) this._runAnimationLoop();
        return !!this._gesture;
    }

    /**
     * The gesture sheet column to show this render cycle, or null with no gesture running.
     * The hold lasts while TTS is playing the line.
     * @private
     */
    _getCurrentGestureColumn() {
        if (!this._gesture || !this.gestureSheet) return null;
        const col = gestureFrameAt(this._gesture, Date.now(), !!this.ttsManager?.isPlaying?.());
        if (col === null) this._gesture = null;
        return col;
    }

    /**
     * Returns which column of the viseme sheet to display this render cycle.
     * While TTS plays, the line's text is turned into a viseme timeline fitted to the audio's
     * loudness (tts.lipSync, see alignToEnvelope); before that is ready it is stretched over
     * the audio's duration and gated by the live level. The timeline is indexed by the audio
     * element's playback position. Reading the position each frame, rather than scheduling
     * timers, keeps it in step with pauses and skips and leaves nothing to clean up.
     * The lookup reads ahead by the audio output latency (tts.lipSyncLeadMs) so the mouth
     * matches the sound as heard. While the line's audio is still decoding, the mouth follows
     * the live level (pendingViseme) instead of the stretched text timeline.
     * Shows "rest" when silent. Whenever the mouth is at rest (silent, or a pause in the
     * line) and the sheet has a "blink" column, the eyes shut briefly every few seconds.
     * @private
     */
    _getCurrentVisemeColumn() {
        const sheet = this.visemeSheet;
        if (!sheet) return 0; // sheet still loading for this speaker
        const rest = sheet.columnFor.rest;
        const blink = sheet.columnFor.blink;
        const restOrBlink = () =>
            (blink !== undefined && isBlinking(Date.now(), seedFrom(this.npc?.id)) ? blink : rest);
        const tts = this.ttsManager;
        if (this._narratorMode || !tts?.isPlaying() || !tts.currentText) return restOrBlink();

        const audio = tts.audio;
        const duration = audio && Number.isFinite(audio.duration) ? audio.duration * 1000 : null;
        // Prefer shapes fitted to the audio (TTSManager decodes each line); until that lands,
        // or if it failed, spread the text over the line and close the mouth in quiet moments.
        const aligned = tts.lipSync?.text === tts.currentText ? tts.lipSync.timeline : null;
        const key = `${duration}|${tts.currentText}|${aligned ? 'audio' : 'text'}`;
        if (key !== this._visemeTimelineKey) {
            this._visemeTimelineKey = key;
            this._visemeTimeline = aligned ||
                holdTimeline(scaleTimeline(textToVisemes(tts.currentText), duration));
        }
        // Read ahead by the output latency so the shape matches what is heard (lookup only).
        const at = visemeLookupMs(audio?.currentTime || 0, tts.lipSyncLeadMs?.() ?? 0);
        let viseme;
        if (!aligned && tts.lipSyncPending === tts.currentText && tts._analyser) {
            // Decode still running: follow the live level rather than the stretched text timeline
            viseme = pendingViseme(tts.isSpeaking());
        } else {
            viseme = visemeAt(this._visemeTimeline, at);
            if (!aligned && tts._analyser && !tts.isSpeaking()) viseme = 'rest';
        }
        const col = sheet.columnFor[viseme] ?? rest;
        return col === rest ? restOrBlink() : col;
    }

    /**
     * Register the TTSManager so mouth animation can be driven by real audio amplitude.
     * Call this after portrait initialisation from the parent minigame.
     * @param {TTSManager} manager
     */
    setTTSManager(manager) {
        this.ttsManager = manager;
        // Ensure the animation loop is running so it can pick up TTS starts
        if (this.canvas && !this.animationFrameId) {
            this._runAnimationLoop();
        }
    }

    /**
     * Returns true when the loaded spriteTalk image is a 2×2 spritesheet
     * (256×256 or any larger even-square image).  Single-frame images (128×128
     * or smaller) are treated as a static portrait without mouth animation.
     * @private
     */
    _isTalkSheet() {
        return !!this.spriteTalkImage &&
               this.spriteTalkImage.width >= 256 &&
               this.spriteTalkImage.width === this.spriteTalkImage.height &&
               this.spriteTalkImage.width % 2 === 0;
    }

    /**
     * Returns the logical frame size of the spriteTalk image.
     * For a 2×2 sheet this is half the image width; for a single frame it is the full width.
     * @private
     */
    _getTalkFrameSize() {
        if (this.visemeSheet) return this.visemeSheet.frameSize;
        if (!this.spriteTalkImage) return 0;
        return this._isTalkSheet()
            ? this.spriteTalkImage.width / 2
            : this.spriteTalkImage.width;
    }

    /**
     * Returns which frame of the 2×2 talk sheet to display this render cycle.
     *   Frame 0 – closed mouth  (top-left)     → shown when silent
     *   Frame 1 – open pose A   (top-right)     ┐
     *   Frame 2 – open pose B   (bottom-left)   ├ cycle while speaking (~10 fps)
     *   Frame 3 – open pose C   (bottom-right)  ┘
     * @private
     */
    _getCurrentTalkFrame() {
        if (!this._isTalkSheet()) return 0;
        if (this._narratorMode) return 0;
        if (this.npc.id === 'player') return 0; // player portrait is always static
        if (this.ttsManager?.isSpeaking()) {
            return (Math.floor(Date.now() / 200) % 3) + 1; // 1 → 2 → 3 → 1 …
        }
        return 0;
    }

    /**
     * Enable or disable narrator mode.
     * In narrator mode the portrait stays visible but mouth animation is suppressed.
     * @param {boolean} enabled
     */
    setCharacterHidden(hidden) {
        hidden = !!hidden;
        if (this._characterHidden === hidden) return;
        this._characterHidden = hidden;
        this.render();
    }

    setNarratorMode(enabled) {
        this._narratorMode = !!enabled;
    }

    /**
     * Load background image if path is provided
     */
    loadBackgroundImage() {
        if (!this.backgroundPath) return;
        
        const img = new Image();
        img.crossOrigin = 'anonymous';
        
        this._backgroundLoading = img;

        img.onload = () => {
            // The background changed, or the chat closed, while this one loaded
            if (this._backgroundLoading !== img) return;
            this.backgroundImage = img;
            console.log(`✅ Background image loaded: ${this.backgroundPath}`);
            this._destroyBackgroundFx();
            this._fx = createChatBackgroundFx({ path: this.backgroundPath, image: img, onFrame: () => this.render() });
            // Re-render when background loads
            this.render();
            // Start parallax animation now that background is loaded
            this.startParallaxAnimation();
        };
        
        img.onerror = () => {
            if (this._backgroundLoading !== img) return;
            console.error(`❌ Failed to load background image: ${this.backgroundPath}`);
            this.backgroundImage = null;
        };
        
        // Resolve path to full URL if relative
        let bgSrc = this.backgroundPath;
        if (!bgSrc.startsWith('/') && !bgSrc.startsWith('http')) {
            // Relative path - prepend appropriate base
            if (bgSrc.startsWith('assets/')) {
                bgSrc = `/break_escape/${bgSrc}`;
            } else {
                bgSrc = `${ASSETS_PATH}/${bgSrc}`;
            }
        }
        img.src = bgSrc;
    }

    /** Stop the background's moving effects: their timer, listeners and layer. */
    _destroyBackgroundFx() {
        this._fx?.destroy();
        this._fx = null;
    }
    
    /**
     * PHASE 4.5: Change background to a new image
     * @param {string} newBackgroundPath - Path to new background image
     */
    setBackground(newBackgroundPath) {
        if (!newBackgroundPath) {
            console.warn('⚠️ setBackground: No background path provided');
            return;
        }

        // Background[none]: back to a plain black frame (e.g. after an exterior
        // scene-setter, when the conversation itself has no background)
        if (newBackgroundPath.trim().toLowerCase() === 'none') {
            this.backgroundPath = null;
            this.backgroundImage = null;
            this._backgroundLoading = null;
            this._destroyBackgroundFx();
            this.render();
            return;
        }

        this.backgroundPath = newBackgroundPath;
        this.backgroundImage = null; // Clear old image
        this._backgroundLoading = null;
        this._destroyBackgroundFx();
        console.log(`🎨 Setting new background: ${newBackgroundPath}`);
        this.loadBackgroundImage();
    }
    
    /**
     * Draw background image at same pixel scale as character sprite
     * Fills the canvas while maintaining sprite's pixel scale (may extend beyond canvas if larger)
     * Framed by the speaker's camera shot (this.view); without one, right edge for NPCs
     * (flipped) and left edge for the player
     * @param {number} spriteScale - The sprite's contain fit (canvas size over frame size); the background snaps it to the same integer scale as the sprite
     */
    drawBackground(spriteScale, sceneShot = false) {
        if (!this.backgroundImage || !this.ctx || !this.canvas || !spriteScale) return;
        
        const canvasWidth = this.canvas.width;
        const canvasHeight = this.canvas.height;
        const imgWidth = this.backgroundImage.width;
        const imgHeight = this.backgroundImage.height;
        
        // The speaker's camera shot: the player sees the left of the room, the first
        // NPC the right, and later NPCs a pushed-in middle shot (person-chat-camera.js).
        // Scene shots and the PiP ignore it and keep the side-aligned framing.
        const view = this._cameraView() || { pan: this.flipped ? 1 : 0, zoom: 1 };
        let { x, y, w: scaledWidth, h: scaledHeight } =
            backgroundRect(view, spriteScale, imgWidth, imgHeight, canvasWidth, canvasHeight, sceneShot,
                sceneShot ? 0 : (this.fixedHeight || 0));

        // Calculate subtle parallax effect - move background towards sprite once and stop
        const elapsed = (Date.now() - this.parallaxStartTime) / 1000; // Time in seconds
        const parallaxDuration = 1.0; // Duration of movement in seconds
        const maxParallaxAmount = 10; // Maximum parallax offset in pixels
        
        // Calculate parallax amount: moves from 0 to maxParallaxAmount over duration, then stops
        let parallaxAmount = 0;
        if (elapsed < parallaxDuration) {
            // Ease-out animation: starts fast, slows down as it approaches target
            const progress = elapsed / parallaxDuration; // 0 to 1
            const easedProgress = 1 - Math.pow(1 - progress, 3); // Ease-out cubic
            parallaxAmount = easedProgress * maxParallaxAmount;
        } else {
            // Movement complete, stay at max position
            parallaxAmount = maxParallaxAmount;
        }
        
        // Move background towards sprite (towards center)
        // NPC on right: move left (negative), Player on left: move right (positive)
        const parallaxOffset = this.flipped ? parallaxAmount : -parallaxAmount;
        x += Math.round(parallaxOffset); // whole canvas pixels, so the background stays on the pixel grid
        
        // Draw background image at same pixel scale as sprite
        // Note: Canvas will clip anything outside its bounds, but background may extend beyond
        this.ctx.imageSmoothingEnabled = false; // Pixel-perfect rendering
        this.ctx.drawImage(
            this.backgroundImage,
            x, y, // Destination position (with parallax offset)
            scaledWidth, scaledHeight // Destination size (scaled to match sprite scale exactly)
        );
        // Moving effects go over the picture, on its own rectangle, and under the portrait
        this._fx?.draw(this.ctx, x, y, scaledWidth, scaledHeight);
    }
    
    /**
     * Render the portrait using Phaser texture or spriteTalk image, scaled to fill canvas
     */
    render() {
        if (!this.canvas || !this.ctx) return;
        
        try {
            // console.log(`🎨 render() called - useSpriteTalk: ${this.useSpriteTalk}, spriteSheet: ${this.spriteSheet}`);
            
            // Clear canvas
            this.ctx.fillStyle = '#000';
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

            // Initial hold while the first line loads: stay black until we know whether
            // the opening is a scene shot (cover background) or a line (zoomed NPC), so a
            // normal chat never flashes the full-scene background before zooming in.
            if (this._holdingForContent) { this._noteFigure(null); return; }

            // Scene shot (after a Background[...] line, or Narrator[none]): no character
            if (this._characterHidden) {
                this._noteFigure(null);
                if (this.backgroundImage) {
                    // Establishing shots: cover the frame rather than zoom to the
                    // character's pixel scale, so the whole width of the scene shows
                    // (the small margin hides the parallax drift at the edge). There is no
                    // animated sprite here, so the exact cover scale is fine: parallax moves
                    // the image by whole pixels and nothing changes size between frames.
                    const img = this.backgroundImage;
                    this.drawBackground(Math.max((this.canvas.width + 24) / img.width, this.canvas.height / img.height), true);
                }
                return;
            }
            
            // Lip-sync mode: draw the current viseme column
            if (this.visemeSheet) {
                const scale = this.calculateSpriteTalkScale();
                if (this.backgroundImage && scale) {
                    this.drawBackground(scale);
                }
                const size = this.visemeSheet.frameSize;
                const gestureCol = this._getCurrentGestureColumn();
                const gs = this.gestureSheet;
                if (gestureCol !== null && gs && gs.frameSize === size) {
                    // Body from the gesture frame, face (mouth, chin, lids) from the live viseme column
                    this.drawPortraitFrame(gs.image, gestureCol * size, 0, size, size);
                    this.drawPortraitFrame(this.visemeSheet.image,
                        this._getCurrentVisemeColumn() * size, 0, size, size, gs.faceRect);
                } else {
                    this.drawPortraitFrame(this.visemeSheet.image,
                        this._getCurrentVisemeColumn() * size, 0, size, size);
                }
                return;
            }
            // Viseme sheet still loading: keep the frame empty rather than flash the talk image
            if (this._visemesPending) {
                return;
            }

            // If using spriteTalk image, render that instead
            if (this.useSpriteTalk) {
                // console.log(`🎨 Rendering spriteTalk image path`);
                // Calculate sprite scale for spriteTalk
                const spriteTalkScale = this.calculateSpriteTalkScale();
                // Draw background with sprite scale if loaded
                if (this.backgroundImage && spriteTalkScale) {
                    this.drawBackground(spriteTalkScale);
                }
                this.renderSpriteTalkImage();
                return;
            }
            
            // Get Phaser texture
            const texture = this.game.textures.get(this.spriteSheet);
            if (!texture || texture.key === '__MISSING') {
                console.warn(`⚠️ Texture not found: ${this.spriteSheet}`);
                this.renderPlaceholder();
                return;
            }
            
            // Get the frame
            const frame = texture.get(this.frameIndex);
            if (!frame) {
                console.warn(`⚠️ Frame ${this.frameIndex} not found in ${this.spriteSheet}`);
                this.renderPlaceholder();
                return;
            }
            
            // Get the source image
            const source = frame.source.image;
            
            // Calculate scaling to fit sprite within canvas while maintaining aspect ratio
            // Use Math.min to ensure full sprite is visible (contain style, not cover)
            const spriteWidth = frame.cutWidth;
            const spriteHeight = frame.cutHeight;
            const canvasWidth = this.canvas.width;
            const canvasHeight = this.canvas.height;
            
            const scale = this._fixedFit(spriteHeight) || containFit(canvasWidth, canvasHeight, spriteWidth, spriteHeight); // contain fit; both the sprite and background snap it to one integer scale
            
            // Draw background with sprite scale if loaded
            if (this.backgroundImage) {
                this.drawBackground(scale);
            }
            
            // Centre the sprite (zoomed with the background in a close-up), then shift it
            // away from the way it faces. Shifting left works for both flipped and
            // non-flipped due to coordinate transform: NPCs (flipped) appear on the right.
            const { x, y, w: scaledWidth, h: scaledHeight } = portraitRect(this._cameraView(),
                spriteWidth, spriteHeight, canvasWidth, canvasHeight, this._lookAwayShift(),
                spriteWidth, spriteHeight, this._fixedFit(spriteHeight));
            
            // Draw the sprite frame scaled to fill canvas with optional flip
            this.ctx.imageSmoothingEnabled = false;
            this._setBandFilter();
            
            if (this._facesLeft()) {
                // Save current state, flip horizontally, draw, restore
                this.ctx.save();
                this.ctx.translate(canvasWidth, 0);
                this.ctx.scale(-1, 1);
                this.ctx.drawImage(
                    source,
                    frame.cutX, frame.cutY, // Source position
                    frame.cutWidth, frame.cutHeight, // Source size
                    x, y, // Destination position (x is already the mirrored left edge)
                    scaledWidth, scaledHeight // Destination size (scaled)
                );
                this.ctx.restore();
            } else {
                // Draw normally
                this.ctx.drawImage(
                    source,
                    frame.cutX, frame.cutY, // Source position
                    frame.cutWidth, frame.cutHeight, // Source size
                    x, y, // Destination position
                    scaledWidth, scaledHeight // Destination size (scaled)
                );
            }
            this._clearBandFilter();
            this._noteFigure(x, y, scaledWidth, scaledHeight);
            
        } catch (error) {
            this._clearBandFilter();
            console.error('❌ Error rendering portrait:', error);
            this.renderPlaceholder();
        }
    }
    
    /**
     * Render the spriteTalk portrait, selecting the correct frame from the 2×2
     * spritesheet based on current TTS amplitude (noise-gate).
     *
     * If the loaded image is a 2×2 sheet (≥256×256 square):
     *   - Frame 0 (top-left)  → closed mouth  – shown when TTS is silent
     *   - Frames 1-3 cycle    → talking poses  – shown while TTS amplitude > threshold
     * If the image is a single frame (< 256px), it is rendered as before.
     */
    renderSpriteTalkImage() {
        if (!this.ctx || !this.canvas) return;

        if (!this.spriteTalkImage) {
            this._startLoadingSpriteTalkImage();
            return;
        }

        this.drawSpriteTalkImage(this.spriteTalkImage, this._getCurrentTalkFrame());
    }

    /**
     * Begin loading the mouth-closed spriteTalk image (idempotent).
     * Called lazily the first time it is needed.
     * @private
     */
    _startLoadingSpriteTalkImage() {
        if (this._loadingSpriteTalkImage) return; // already in flight
        this._loadingSpriteTalkImage = true;

        const img = new Image();
        img.crossOrigin = 'anonymous';
        // The speaker can change while this loads; a late answer must not repaint them.
        const requested = this.talkImageSrc;

        img.onload = () => {
            if (this.talkImageSrc !== requested) return;
            if (this._talkCandidate) talkSrcOutcome.set(this._talkCandidate, this.talkImageSrc);
            this.spriteTalkImage = img;
            this._loadingSpriteTalkImage = false;
            this._lastRenderedTalkFrame = -1; // force next loop tick to re-render
            // Trigger an immediate render so the portrait appears without waiting
            // for the next animation loop tick
            this.render();
        };

        img.onerror = () => {
            if (this.talkImageSrc !== requested) return;
            this._loadingSpriteTalkImage = false;
            // A redrawn <key>_v2 sprite without a talk sheet of its own uses the original
            // <key>_talk.png, as scenarios do explicitly for v2 NPCs (female_nurse1_v2)
            if (!this._baseTalkFallbackAttempted && this.talkImageSrc && /_v2_talk\.\w+$/.test(this.talkImageSrc)) {
                this._baseTalkFallbackAttempted = true;
                this.talkImageSrc = this.talkImageSrc.replace(/_v2_talk(\.\w+)$/, '_talk$1');
                this._startLoadingSpriteTalkImage();
                return;
            }
            // If _talk.png failed, try the _headshot.png equivalent before giving up
            if (!this._headshotFallbackAttempted && this.talkImageSrc && /[_-]talk\.\w+$/.test(this.talkImageSrc)) {
                this._headshotFallbackAttempted = true;
                this.talkImageSrc = this.talkImageSrc.replace(/[_-]talk(\.\w+)$/, '_headshot$1');
                this._startLoadingSpriteTalkImage();
                return;
            }
            if (this._talkCandidate) talkSrcOutcome.set(this._talkCandidate, null);
            console.warn(`⚠️ No talk image found for ${this.npc.id} (${this.talkImageSrc}), falling back to sprite`);
            // Only remember derived misses — an explicit spriteTalk is the author's call
            if (!this.npc.spriteTalk && this.npc.spriteSheet) {
                spritesWithoutTalkImage.add(this.npc.spriteSheet);
            }
            this.useSpriteTalk = false;
            this.spriteSheet = this.npc.spriteSheet || (this.npc.id === 'player' ? 'hacker' : 'hacker');
            this.frameIndex = 20;
            this.flipped = this.npc.id !== 'player';
            this.render();
        };

        let imageSrc = this.talkImageSrc;
        if (!imageSrc) {
            this._loadingSpriteTalkImage = false;
            this.useSpriteTalk = false;
            return;
        }
        if (!imageSrc.startsWith('/') && !imageSrc.startsWith('http')) {
            imageSrc = imageSrc.startsWith('assets/')
                ? `/break_escape/${imageSrc}`
                : `${ASSETS_PATH}/${imageSrc}`;
        }
        img.src = imageSrc;
    }
    
    /**
     * Side of the largest frame this speaker can show (viseme column, talk sheet cell or
     * single talk image). The portrait's integer scale comes from this one size, so the
     * idle, talk and viseme frames are all drawn at the same scale even if their sources differ.
     * @returns {number} 0 when nothing is loaded yet
     * @private
     */
    _speakerRefSize() {
        const talk = this.spriteTalkImage
            ? (this._isTalkSheet() ? this.spriteTalkImage.width / 2 : this.spriteTalkImage.width)
            : 0;
        const vis = this.visemeSheet ? this.visemeSheet.frameSize : 0;
        return Math.max(talk, vis);
    }

    /**
     * Pin the portrait's size (phone layout) to a height in canvas pixels, or pass 0/null to
     * work it out from the canvas again. The phone canvas grows and shrinks with the dialogue
     * band, so its height cannot decide the scale; the viewport does (phonePortraitSize). The
     * scale is that height over the speaker's frame height, so a smaller bust still gets a
     * whole number and a constant one.
     * @param {number|null} heightPx - device pixels
     */
    setFixedHeight(heightPx) {
        const next = heightPx > 0 ? heightPx : null;
        if (next === this.fixedHeight) return;
        this.fixedHeight = next;
        if (this.canvas) this.render();
    }

    /**
     * Tell the portrait how much of its left side the caption covers (the sideways phone layout,
     * where the caption is a left column). Every speaker, player included, then stands in the
     * middle of what is left, facing the caption. Pass 0 when the caption is a band along the foot.
     * @param {number} share - 0 to 1 of the canvas width
     */
    setCaptionColumn(share) {
        const next = share > 0 && share < 1 ? share : 0;
        if (next === this.captionColumn) return;
        this.captionColumn = next;
        if (this.canvas) this.render();
    }

    /** The viewport-decided contain fit for a frame of height refH, or null on wider screens. @private */
    _fixedFit(refH) {
        return this.fixedHeight > 0 && refH > 0 ? this.fixedHeight / refH : null;
    }

    /**
     * Calculate contain-fit scale for the active talk frame against the canvas.
     * For a 2×2 spritesheet the scale is based on the per-frame size (half width/height),
     * keeping the rendered character the same size regardless of sheet dimensions.
     * @returns {number|null}
     */
    calculateSpriteTalkScale() {
        const frameSize = this._speakerRefSize();
        if (!frameSize || !this.canvas) return null;
        return this._fixedFit(frameSize) || containFit(this.canvas.width, this.canvas.height, frameSize, frameSize);
    }

    /**
     * Draw one frame of the spriteTalk image (or the whole image for single-frame portraits).
     *
     * For a 2×2 spritesheet the frame layout is:
     *   col 0, row 0  →  frame 0 (top-left)
     *   col 1, row 0  →  frame 1 (top-right)
     *   col 0, row 1  →  frame 2 (bottom-left)
     *   col 1, row 1  →  frame 3 (bottom-right)
     *
     * @param {HTMLImageElement} img        - The loaded spriteTalk image
     * @param {number}           frameIndex - 0-3 for sheet; ignored for single-frame
     */
    drawSpriteTalkImage(img, frameIndex = 0) {
        // Determine source crop rectangle
        let srcX, srcY, srcW, srcH;
        if (this._isTalkSheet()) {
            srcW = img.width / 2;
            srcH = img.height / 2;
            srcX = (frameIndex % 2) * srcW;         // col 0 or 1
            srcY = Math.floor(frameIndex / 2) * srcH; // row 0 or 1
        } else {
            // Single-frame – use the whole image
            srcX = 0; srcY = 0; srcW = img.width; srcH = img.height;
        }
        this.drawPortraitFrame(img, srcX, srcY, srcW, srcH);
    }

    /**
     * Share of the canvas width the portrait moves away from the way it faces:
     * 0.2 normally, 0 for a middle shot (person-chat-camera.js) and the PiP self-view.
     * Beside a caption column it is whatever centres the portrait in the space to the right
     * (every portrait is flipped there, and a flipped one moves right for a positive shift).
     * @private
     */
    _lookAwayShift() {
        if (this.noShift) return 0;
        if (this.captionColumn > 0) return this.captionColumn / 2;
        return this.view?.shift ?? 0.2;
    }

    /**
     * Whether the portrait is drawn mirrored: NPCs always, and the player too when they stand to
     * the right of a caption column, so they face their words. The background keeps to this.flipped.
     * @private
     */
    _facesLeft() {
        return this.flipped || (this.captionColumn > 0 && !this.noShift);
    }

    /**
     * The speaker's camera shot, or null for a scene shot (no character) and the default framing.
     * @private
     */
    _cameraView() {
        return this._characterHidden ? null : this.view;
    }

    /**
     * Draw a source rectangle of a portrait image (talk sheet frame or viseme column)
     * contain-fitted to the canvas, shifted and flipped for the speaker's side.
     * @param {HTMLImageElement} img
     * @param {number} srcX
     * @param {number} srcY
     * @param {number} srcW
     * @param {number} srcH
     * @param {number[]|null}  [clip] - [x, y, w, h] in frame pixels: draw only that part, in place
     */
    drawPortraitFrame(img, srcX, srcY, srcW, srcH, clip = null) {
        if (!this.ctx || !this.canvas) return;

        try {
            const canvasWidth = this.canvas.width;
            const canvasHeight = this.canvas.height;

            // Fit the frame to the canvas (zoomed with the background in a close-up),
            // centre it, then shift it away from the way the character faces
            // (skipped for the PiP self-view so the face stays centred in its small box)
            const ref = this._speakerRefSize() || srcW;
            const { x, y, w: scaledWidth, h: scaledHeight } = portraitRect(this._cameraView(),
                srcW, srcH, canvasWidth, canvasHeight, this._lookAwayShift(),
                Math.max(ref, srcW), Math.max(ref, srcH), this._fixedFit(Math.max(ref, srcH)));

            this.ctx.imageSmoothingEnabled = false;
            this._setBandFilter();

            // clip [cx, cy, cw, ch] (frame pixels): draw only that part of the frame, in place
            // (the face over a gesture frame). Same scale and origin as the whole frame.
            const sx = scaledWidth / srcW, sy = scaledHeight / srcH;
            const [cx, cy, cw, ch] = clip || [0, 0, srcW, srcH];
            const draw = () => this.ctx.drawImage(img,
                srcX + cx, srcY + cy, cw, ch,                           // source crop
                x + cx * sx, y + cy * sy, cw * sx, ch * sy);            // dest
            if (this._facesLeft()) {
                this.ctx.save();
                this.ctx.translate(canvasWidth, 0);
                this.ctx.scale(-1, 1);
                draw();                                                 // x is the mirrored left edge
                this.ctx.restore();
            } else {
                draw();
            }
            this._clearBandFilter();
            this._noteFigure(x, y, scaledWidth, scaledHeight);
        } catch (error) {
            this._clearBandFilter();
            console.error('❌ Error drawing spriteTalk image:', error);
            this.renderPlaceholder();
        }
    }

    /**
     * Record on the canvas where the speaker was drawn (data-figure="x,y,w,h", canvas pixels
     * as seen on screen), so the call banner can keep off them (ui/hud-lanes.js measureMinigame).
     * The canvas fills the screen; the frame has clear margins either side of the character, so
     * only its middle 60% is noted. null: nobody is drawn.
     * @private
     */
    _noteFigure(x, y, w, h) {
        const data = this.canvas?.dataset;
        if (!data) return;
        if (x === null) { if (data.figure !== undefined) delete data.figure; return; }
        const left = this._facesLeft() ? this.canvas.width - x - w : x;
        const value = [left + w * 0.2, y, w * 0.6, h].map(Math.round).join(',');
        if (data.figure !== value) data.figure = value;
    }

    /**
     * Influence band tint (06 N4). Calm and the player portrait are left as drawn.
     * The filter applies only to the drawImage that follows, not the room background.
     */
    setInfluenceBand(band) {
        const next = (typeof band === 'number' && band > 0) ? band : 0;
        if (this._influenceBand === next) return;
        this._influenceBand = next;
        if (this.canvas) this.render();
    }

    _setBandFilter() {
        if (!this.ctx) return;
        try {
            this.ctx.filter = influenceTintFilter(this._influenceBand, this.npc?.id === 'player');
        } catch (e) { /* a canvas without filter support draws untinted */ }
    }

    _clearBandFilter() {
        if (!this.ctx) return;
        try { this.ctx.filter = 'none'; } catch (e) { /* ignore */ }
    }
    
    /**
     * Render a placeholder when sprite unavailable
     */
    renderPlaceholder() {
        if (!this.ctx || !this.canvas) return;
        
        // Draw colored rectangle
        this.ctx.fillStyle = this.npc.id === 'player' ? '#2d5a8f' : '#8f2d2d';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Draw label
        this.ctx.fillStyle = '#ffffff';
        this.ctx.font = 'bold 48px monospace';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(
            (this.npc.shownName && globalThis.window?.npcManager?.contactShownName?.(this.npc)) || this.npc.displayName || this.npc.id,
            this.canvas.width / 2,
            this.canvas.height / 2
        );
    }
    
    /**
     * PHASE 4: Clear the portrait canvas (for narrator mode without portrait)
     */
    clearPortrait() {
        if (!this.canvas || !this.ctx) return;
        
        // Clear canvas to black
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Draw placeholder text
        this.ctx.fillStyle = '#666';
        this.ctx.font = '16px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(
            'Narrator',
            this.canvas.width / 2,
            this.canvas.height / 2
        );
        
        console.log('🖼️ Portrait cleared for narrator mode');
    }
    
    /**
     * Destroy portrait and cleanup
     */
    destroy() {
        // Stop parallax / mouth animation loop
        this.stopParallaxAnimation();

        // Background effects, and any background still loading
        this._backgroundLoading = null;
        this._destroyBackgroundFx();

        // Remove the resize listener registered in init() (otherwise it leaks per conversation)
        if (this._resizeHandler) {
            window.removeEventListener('resize', this._resizeHandler);
            this._resizeHandler = null;
        }
        if (this._resizeObserver) {
            this._resizeObserver.disconnect();
            this._resizeObserver = null;
        }

        // Drop the ttsManager reference so the animation loop's keep-alive check goes false
        this.ttsManager = null;

        if (this.canvas && this.canvas.parentNode) {
            this.canvas.parentNode.removeChild(this.canvas);
        }
        this.canvas = null;
        this.ctx = null;
        console.log(`✅ Portrait destroyed for ${this.npc.id}`);
    }
}
