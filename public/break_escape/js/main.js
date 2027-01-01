// The format guard wraps window.fetch and must run before any other module keeps a
// reference to fetch, so it is the first import (format-guard-sites.test.mjs enforces this).
import './format-guard.js';
import { GAME_CONFIG } from './utils/constants.js';
import { preload, create, update } from './core/game.js';
import { initializeNotifications } from './systems/notifications.js';
import { loadCanvasFonts } from './utils/canvas-fonts.js';
import { autoPixelScale } from './utils/pixel-scale.js';
import { installPhaserGameCleanup } from './utils/phaser-game-cleanup.js';
import { attachMoreBelowCue } from './utils/scroll-cue.js';
import { wireCodedCopy } from './utils/note-markdown.js';
// Bluetooth scanner is now handled as a minigame
// Biometrics is now handled as a minigame
import { startLockpickingMinigame } from './systems/minigame-starters.js';
import { settleHeldWorld, startStepAwayWatchFromState } from './systems/episode-starter.js';
import { initializeDebugSystem } from './systems/debug.js';
import { initializeUI } from './ui/panels.js';
import { initializeModals } from './ui/modals.js';

// Import character registry system
import './systems/character-registry.js';
// Publishes the strict evaluator for a scenario action's `condition` (apply-actions.js).
import './utils/global-condition.js';

// The read-only popup (gameDisplay, systems/notifications.js) takes its "MORE BELOW" cue from here
window.attachMoreBelowCue = attachMoreBelowCue;
window.wireCodedCopy = wireCodedCopy;

// Import minigame framework
import './minigames/index.js';

// Import NPC systems
import './systems/ink/ink-engine.js';
import NPCEventDispatcher from './systems/npc-events.js';
import NPCManager from './systems/npc-manager.js';
import NPCBarkSystem from './systems/npc-barks.js';
import NPCLazyLoader from './systems/npc-lazy-loader.js';
import { installPhoneRinger } from './minigames/phone-chat/phone-ringer-dom.js';
import './systems/npc-game-bridge.js'; // Bridge for NPCs to influence game state
// A lock's second step (S8c): configures lock-step.js and the pane, sets window.lockStep
import { wireLockStep } from './systems/lock-step-wiring.js';

// Import Objectives System
import { getObjectivesManager } from './systems/objectives-manager.js';
import { writeGlobal, installGlobalSyncSoon } from './systems/global-writer.js';
import { installSaveNotice } from './systems/save-notice.js';
// conclusionScreen type "success": sets window.showSuccessScreen for the objectives manager
import './ui/popup-keys.js';              // window.displayPopupKeys (the read-only popup's Tab and Enter)
import './ui/success-screen.js';
import './ui/case-outcome.js';
import './ui/end-choices.js';
// The warning before an ending that leaves optional objectives open: sets window.endingCheck
import './systems/ending-check.js';

// Import Tutorial System
import { getTutorialManager } from './systems/tutorial-manager.js';

// Import Room State Sync System
import './systems/room-state-sync.js';

// Import global state sync (persists gameState.globalVariables to server every 30s)
import { StateSync } from './state-sync.js';
import { installCaptureClient } from './systems/capture-client.js';
// Credential keyring K3a: window.keyring and its opened-file set exist from page start
import './systems/keyring.js';
import './systems/high-objects.js';    // window.highObjects (scenario `high`: reach only standing on a chair)
import './systems/door-styles.js';      // window.DoorStyles (door style catalogue, resolver, animations)
import './systems/color-grade.js';       // window.initColorGrade / setColorGrade (scenario colorGrade)
import './systems/outdoor-surround-layers.js'; // window.outdoorSurround (outdoor.surround scenery beyond open sides)
import './systems/prop-animations.js';   // window.applyPropAnimation etc. (animated candles; scenario propAnimations)
import './systems/art-sets.js';          // window.ArtSets (held room art and door styles, loaded only for scenarios that use them)
import './systems/atmosphere/index.js';   // window.atmosphere (EH2 effect registry; off unless the scenario opts in)
import './systems/wall-tops.js';          // window.WallTops (EH2 wall-top textures; a stub until slice B)
import './systems/door-caps.js';          // window.DoorCaps (the wall top carried over a flat door's white cap)
import './systems/candle-snuff.js';       // EH2 candle-out (a stub until slice C)

// Import Music Controller and Widget
import MusicController from './music/music-controller.js';
import { wirePhaserGameSoundToBreakEscape } from './music/phaser-audio-bus.js';
import { createMusicWidget } from './music/music-widget.js';
import { createVmControlsWidget } from './ui/vm-controls-widget.js';
import { initVmContextPause } from './systems/vm-context-pause.js';
import { getDisplaySettings, applyTheme } from './ui/display-settings.js';
import { createGameMenu } from './ui/game-menu.js';
import { respawnMayAutoContinue } from './core/respawn-checkpoint.js';
import { shouldShowTitleScreen, concludedReplayAim, willReplayCredits, removeCreditsLoadingCover } from './ui/load-gates.js';

// Global game variables
window.game = null;
window.gameScenario = null;
window.player = null;
window.cursors = null;
window.rooms = {};
window.currentRoom = null;
window.inventory = {
    items: [],
    container: null
};
window.objectsGroup = null;
window.wallsLayer = null;
window.discoveredRooms = new Set();
window.currentPath = [];
window.isMoving = false;
window.targetPoint = null;
window.lastPathUpdateTime = 0;
window.stuckTimer = 0;
window.lastPosition = null;
window.stuckTime = 0;
window.currentPlayerRoom = null;
window.lastPlayerPosition = { x: 0, y: 0 };
window.gameState = {
    biometricSamples: [],
    biometricUnlocks: [],
    bluetoothDevices: [],
    notes: [],
    startTime: null,
    submittedFlags: []  // CTF flags that have been submitted
};
window.lastBluetoothScan = 0;

// Initialize the game
function initializeGame() {
    // Initialise music controller before Phaser so it owns the AudioContext
    MusicController.init();

    // Set up game configuration with scene functions.
    // Pass the shared AudioContext so Phaser SFX flows through the same audio graph.
    const config = {
        ...GAME_CONFIG,
        audio: {
            context: MusicController.context
        },
        scene: {
            preload: preload,
            create: create,
            update: update
        },
        inventory: {
            items: [],
            display: null
        }
    };

    // Fetch the canvas web fonts now, before the first room draws its icons (review R1 m5)
    loadCanvasFonts();

    // Before any game is made: a lock or pump that closes gives the window's focus handlers back
    installPhaserGameCleanup(Phaser);

    // Create the Phaser game instance
    window.game = new Phaser.Game(config);

    // Route Phaser Web Audio output through MusicController.sfxGain (SFX slider)
    const wireMainGameAudio = () => wirePhaserGameSoundToBreakEscape(window.game);
    window.game.events.once('ready', wireMainGameAudio);
    requestAnimationFrame(wireMainGameAudio);

    // Prevent default context menu on right-click
    window.game.canvas.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        return false;
    });

    // Initialize all systems
    initializeNotifications();
    // Bluetooth scanner and biometrics are now handled as minigames

    // Initialize NPC systems
    console.log('🎭 Initializing NPC systems...');
    window.eventDispatcher = new NPCEventDispatcher();

    // Show the title screen after eventDispatcher is created so that start()
    // can register the game_loaded listener directly — avoiding the fallback timer.
    // A concluded mission reloads straight to its credits: no title card under them (ui/load-gates.js).
    if (window.startTitleScreenMinigame && shouldShowTitleScreen(window.breakEscapeConfig)) {
        // After a KO Respawn that boots into a combat.respawnCheckpoint the player has already chosen to go
        // on: no "Continue?" click, the card closes once the world is built. Every other load keeps the
        // click (it is the autoplay-policy gesture). The scenario is not loaded yet, so the card asks at
        // game_loaded (game.js sets window.loadFollowsRespawn only when the checkpoint applies).
        window.startTitleScreenMinigame({ autoCloseTimeout: 0, disableGameInput: false,
            autoContinueWhen: respawnMayAutoContinue });
        console.log('🎬 Title screen started');
    }
    window.barkSystem = new NPCBarkSystem();
    window.npcManager = new NPCManager(window.eventDispatcher, window.barkSystem);
    // Incoming phone calls: the ringer and its banner (phone calls plan 2.2)
    installPhoneRinger(window);
    window.npcLazyLoader = new NPCLazyLoader(window.npcManager);
    console.log('✅ NPC lazy loader initialized');
    
    // Start timed message system
    window.npcManager.startTimedMessages();

    // Start periodic global state sync (saves globalVariables to server every 30s)
    window.stateSync = new StateSync(30000);
    // Globals the server writes during a sync or unlock (serverGlobals) reach ink and listeners too
    window.stateSync.writeGlobal = writeGlobal;
    // Any global_variable_changed:<name> (minigame direct writes, timers, onRead) asks for a soon delta sync
    installGlobalSyncSoon(window.eventDispatcher);
    // Capture client (sync deltas R2, 6a): registers the `captures` sync part and sets
    // window.submitSECapture / window.mirrorSECapture, before any game code captures.
    installCaptureClient(window.stateSync);
    window.stateSync.start();
    // After a sustained run of failed saves, a small notice asks the player to keep the page open
    // (systems/save-notice.js); it listens for the sync events and clears on the next save
    installSaveNotice(window, document);
    // Second step on a lock (S8c): needs window.stateSync, window.mfaClient (pc-sessions.js) and
    // window.ApiClient, all in place by here; ApiClient.unlock hands a gate answer to window.lockStep.run
    wireLockStep(window);
    
    console.log('✅ NPC systems initialized');
    
    // Initialize Objectives System (manager only - data comes later in game.js)
    console.log('📋 Initializing objectives manager...');
    window.objectivesManager = getObjectivesManager(window.eventDispatcher);
    console.log('✅ Objectives manager initialized');

    // Reload handler: a held ending (the player chose "Keep going" at the point of no return)
    // must survive a reload, or the mission soft-locks. Restore it on game_loaded, before the
    // scenario's own reload backstops run (those register when the start room's NPCs load, during
    // game.js create, after this). Restored first, a sibling or backstop re-emit stands down
    // (hasHeld) instead of asking again. The rebuilders are registered by each subsystem's
    // constructor/init above, so they are ready by the time game_loaded fires.
    if (window.eventDispatcher) {
        window.eventDispatcher.once('game_loaded', () => {
            window.endingCheck?.restoreHeld?.({
                manager: window.objectivesManager,
                config: window.breakEscapeConfig
            });
            window.endingCheck?.restoreCaHold?.({ config: window.breakEscapeConfig });
        });
    }

    // Reload handler: re-drive the phish routes once the bootstrap has applied (phish evidence
    // plan section 11; chunk A review minor 3). The in-memory re-post queues do not survive a
    // reload, but the durable globalVariables.se_landing_pages keeps the stored build choices and
    // the victim.submitted marker, so a reload re-posts each built page's build (and, where the
    // victim submitted, its send) through the idempotent, first-wins routes. Dynamically imported
    // so the phish network module stays off the main bundle's static graph and harness copy lists.
    if (window.eventDispatcher) {
        window.eventDispatcher.once('game_loaded', () => {
            const globals = window.gameState?.globalVariables;
            if (!globals || !globals.se_landing_pages) return;
            import('./systems/se-phish-send-client.js')
                .then((mod) => mod.redrivePhishEvidence(window.gameScenario, globals))
                .catch((err) => console.warn('[BreakEscape] phish re-drive failed:', err));
        });
    }

    // Reload handler (E2): a world hold left open by a reload ends here. Its cap clock is page
    // memory, so without this the hold global stays false (and the beat's mappings armed) until
    // the learner next opens the kiosk. systems/episode-starter.js exports settleHeldWorld.
    if (window.eventDispatcher) {
        window.eventDispatcher.once('game_loaded', () => {
            try { settleHeldWorld(window); } catch (err) { console.warn('[BreakEscape] hold settle failed:', err); }
        });
        // E3: a step-away beat with resumeOnDone whose Look up was picked before the reload gets its
        // watcher back (a pure function of the saved episode state; see startStepAwayWatchFromState).
        window.eventDispatcher.once('game_loaded', () => {
            startStepAwayWatchFromState(window).catch((err) => console.warn('[BreakEscape] step-away watch restart failed:', err));
        });
    }

    // Reload handler: if this game was already concluded, replay the conclusion screen
    // once the scene is fully loaded and objectives are available.
    // The same pieces decide whether the credits replay (ui/load-gates.js willReplayCredits).
    if (window.breakEscapeConfig?.missionConcludedAt) {
        window.eventDispatcher.once('game_loaded', () => {
            const conclusionAim = concludedReplayAim(window.breakEscapeConfig, window.gameScenario);
            try {
                if (!conclusionAim || !window.objectivesManager) {
                    // The gates stood aside for credits that cannot open: say so, and drop the loading cover.
                    if (willReplayCredits(window.breakEscapeConfig, window.gameScenario)) {
                        console.warn('[BreakEscape] credits replay skipped: no conclusion aim or objectives manager');
                    }
                    return;
                }
                console.log('🔁 Replaying mission conclusion screen on reload');
                window.objectivesManager.handleMissionConcluded(conclusionAim, { replay: true });
            } finally {
                // The credits have opened (or will not): the "Loading credits" cover (games/show.html.erb) goes either way.
                removeCreditsLoadingCover();
            }
        });
    } else {
        // Not concluded when the page was served. A reload in the mission's last seconds can miss the
        // conclusion: ask once, after every other game_loaded listener (a closing scene to resume goes first).
        window.eventDispatcher.once('game_loaded', () => setTimeout(() => {
            window.objectivesManager?.recheckMissedConclusion?.()
                ?.catch?.((err) => console.warn('[BreakEscape] missed-conclusion check failed:', err));
        }, 0));
    }
    
    // Make lockpicking function available globally
    window.startLockpickingMinigame = startLockpickingMinigame;
    
    initializeDebugSystem();

    // Dev-only test bridge (window.__test) for Playwright/agent-driven playtests.
    // Dynamically imported so production builds never fetch or parse it.
    if (window.breakEscapeConfig?.testBridge) {
        import('./systems/test-bridge/index.js')
            .then(({ installTestBridge }) => installTestBridge())
            .catch(err => console.warn('[BreakEscape] test bridge failed to load:', err));
    }

    initializeUI();
    initializeModals();

    // Mount music widget — retries internally until #player-hud-buttons is ready
    window.musicWidget = createMusicWidget();

    // Player's theme override (Display settings) over the mission's theme
    applyTheme();

    // Pause menu: Esc or the menu button in the top-right corner
    window.gameMenu = createGameMenu();

    // Mount VM controls widget — only renders when vmSetPanelUrl is set (VM-backed missions)
    window.vmControlsWidget = createVmControlsWidget();

    // R13: NPCs hold still while the player is on the VM (launcher, VM Controls
    // overlay, console in another tab or window)
    initVmContextPause();

    // Activate VM set on game start/resume — POST directly to Hacktivity's
    // activate_and_start endpoint (same action the VM controls panel uses).
    // Fire-and-forget: quota failures and errors are non-fatal; the VM controls
    // widget shows current state and the player can activate manually via the HUD.
    // A released set (D144) is never activated: the server also sends no URL for it, this is the
    // second guard, so no refusal flash is left for the next Hacktivity page.
    const activateUrl = window.breakEscapeConfig?.hacktivityMode
        && window.breakEscapeConfig?.vmSetState !== 'released'
        && window.breakEscapeConfig?.vmSetActivateUrl;
    if (activateUrl) {
        fetch(activateUrl, {
            method: 'POST',
            headers: { 'X-CSRF-Token': window.breakEscapeConfig.csrfToken },
            redirect: 'follow'
        }).catch(err => console.warn('[BreakEscape] VM set activate_and_start failed:', err));
    }

    // Pixel-perfect scaling. Each game pixel must cover a whole number of *device*
    // pixels, otherwise nearest-neighbour upscaling gives some columns one more
    // device pixel than their neighbours and, as the camera scrolls, those columns
    // shift: pixels look squashed or doubled. So pick an integer device-pixel scale,
    // size the game to cover the container at that scale (the visible world flexes a
    // little with the window rather than being stretched), and lay the canvas out on
    // device-pixel boundaries.
    const applyPixelPerfectScale = () => {
        const container = document.getElementById('game-container');
        // core/game.js later sets window.game to the main scene; its .game is the
        // Phaser.Game, which owns the canvas. Without this every resize after
        // load returned here and the scale never changed.
        const game = window.game?.game || window.game;
        if (!game?.scale || !game.canvas || !container) return;

        const dpr = window.devicePixelRatio || 1;
        const deviceWidth = Math.round(container.clientWidth * dpr);
        const deviceHeight = Math.round(container.clientHeight * dpr);
        if (!deviceWidth || !deviceHeight) return;

        // Integer scale closest to fitting a 640x480 view, never below round(dpr) on
        // a touch screen (utils/pixel-scale.js says why). The player can step it up or down in the
        // menu's Display page.
        const { zoomStep, hudStep } = getDisplaySettings();
        const autoScale = autoPixelScale({ deviceWidth, deviceHeight, dpr, touch: !!window.matchMedia?.('(pointer: coarse)').matches });
        const scale = Math.max(1, autoScale + zoomStep);
        const gameWidth = Math.ceil(deviceWidth / scale);
        const gameHeight = Math.ceil(deviceHeight / scale);

        // Centre the (slightly oversized) canvas by a whole number of device pixels;
        // the container's overflow:hidden crops the remainder.
        const canvas = game.canvas;
        canvas.style.position = 'absolute';
        canvas.style.left = `${-Math.floor((gameWidth * scale - deviceWidth) / 2) / dpr}px`;
        canvas.style.top = `${-Math.floor((gameHeight * scale - deviceHeight) / 2) / dpr}px`;
        canvas.style.imageRendering = 'pixelated';

        if (game.scale.width !== gameWidth || game.scale.height !== gameHeight) {
            game.scale.resize(gameWidth, gameHeight);
        }
        // CSS size = gameSize * zoom = exactly gameSize * scale device pixels.
        // setZoom also refreshes the input bounds for the new canvas rect.
        game.scale.setZoom(scale / dpr);

        // The HUD's pixel art is drawn at 2x, the game's scale at 1080p. Zoom it so
        // one art pixel covers as many device pixels as one game pixel (a whole
        // number, so it stays crisp), keeping UI and world pixels the same size.
        // The HUD size setting steps that up or down; it never shrinks unasked.
        const hudDevicePixels = Math.max(1, scale + hudStep);
        const hudZoom = Math.max(hudStep < 0 ? 1 / dpr : 1, hudDevicePixels / 2 / dpr);
        document.documentElement.style.setProperty('--hud-zoom', hudZoom);

        // Canvas text that has to stay readable (speech bubbles) picks its own whole-number scale
        // from this (q105 R1 M2); the bubble system reads it on install and is told of changes
        window.pixelDisplay = { scale, dpr, hudStep, viewWidth: gameWidth };
        try { window.npcWorldBubbles?.setDisplayScale?.(window.pixelDisplay); } catch (e) { /* bubbles keep their scale */ }

        console.log(`Pixel scale ${scale}x (dpr ${dpr}): game ${gameWidth}x${gameHeight}`);

        // The strip's "more" cue and gutter cover are placed in screen px, and the tray measured
        // before this zoom applied: place them again (inventory.js; it never rescales the game)
        window.updateTrayOverflow?.();
    };

    let resizeTimer = null;
    const handleResize = () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(applyPixelPerfectScale, 50);
    };
    // Browser zoom and moving between monitors change devicePixelRatio without
    // always firing 'resize' on the container's size.
    const watchDevicePixelRatio = () => {
        const mq = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
        mq.addEventListener?.('change', () => {
            handleResize();
            watchDevicePixelRatio();
        }, { once: true });
    };
    watchDevicePixelRatio();
    const handleOrientationChange = handleResize;

    // Add event listeners
    window.addEventListener('resize', handleResize);
    window.addEventListener('be:display-settings-changed', handleResize);
    window.addEventListener('orientationchange', handleOrientationChange);
    document.addEventListener('fullscreenchange', handleOrientationChange);
    // The container can change size with no window 'resize': on touch devices
    // show.html.erb makes the body 1px taller than the viewport for 700 ms (to
    // retract the URL bar), which shows a root scrollbar where scrollbars are
    // classic. A canvas sized in that window stayed 15px short and left a #333
    // band down the right edge once the scrollbar went (UX slice 4 finish).
    if (typeof ResizeObserver === 'function') {
        const containerEl = document.getElementById('game-container');
        if (containerEl) new ResizeObserver(handleResize).observe(containerEl);
    }

    // Check for LOS visualization debug flag
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('debug-los') || urlParams.has('los')) {
        // Delay to ensure scene is ready
        setTimeout(() => {
            const mainScene = window.game?.scene?.scenes?.[0];
            if (mainScene && window.npcManager) {
                console.log('🔍 Enabling LOS visualization (from URL parameter)');
                window.npcManager.setLOSVisualization(true, mainScene);
            }
        }, 1000);
    }
    
    // Add console helper
    window.enableLOS = function() {
        console.log('🔍 enableLOS() called');
        console.log('   game:', !!window.game);
        console.log('   game.scene:', !!window.game?.scene);
        console.log('   scenes:', window.game?.scene?.scenes?.length ?? 0);
        
        const mainScene = window.game?.scene?.scenes?.[0];
        console.log('   mainScene:', !!mainScene, mainScene?.key);
        console.log('   npcManager:', !!window.npcManager);
        
        if (!mainScene) {
            console.error('❌ Could not get main scene');
            // Try to find any active scene
            if (window.game?.scene?.scenes) {
                for (let i = 0; i < window.game.scene.scenes.length; i++) {
                    console.log(`   Available scene[${i}]:`, window.game.scene.scenes[i].key, 'isActive:', window.game.scene.scenes[i].isActive());
                }
            }
            return;
        }
        
        if (!window.npcManager) {
            console.error('❌ npcManager not available');
            return;
        }
        
        console.log('🎯 Setting LOS visualization with scene:', mainScene.key);
        window.npcManager.setLOSVisualization(true, mainScene);
        console.log('✅ LOS visualization enabled');
    };
    
    window.disableLOS = function() {
        if (window.npcManager) {
            window.npcManager.setLOSVisualization(false);
            console.log('✅ LOS visualization disabled');
        } else {
            console.error('❌ npcManager not available');
        }
    };
    
    // Test graphics rendering
    window.testGraphics = function() {
        console.log('🧪 Testing graphics rendering...');
        const scene = window.game?.scene?.scenes?.[0];
        if (!scene) {
            console.error('❌ No scene found');
            return;
        }
        
        console.log('📊 Scene:', scene.key, 'Active:', scene.isActive());
        
        const test = scene.add.graphics();
        console.log('✅ Created graphics object:', {
            exists: !!test,
            hasScene: !!test.scene,
            depth: test.depth,
            alpha: test.alpha,
            visible: test.visible
        });
        
        test.fillStyle(0xff0000, 0.5);
        test.fillRect(100, 100, 50, 50);
        console.log('✅ Drew red square at (100, 100)');
        console.log('   If you see a RED SQUARE on screen, graphics rendering is working!');
        console.log('   If NOT, check browser console for errors');
        
        // Clean up after 5 seconds
        setTimeout(() => {
            test.destroy();
            console.log('🧹 Test graphics cleaned up');
        }, 5000);
    };
    
    // Get detailed LOS status
    window.losStatus = function() {
        console.log('📡 LOS System Status:');
        console.log('   Enabled:', window.npcManager?.losVisualizationEnabled ?? 'N/A');
        console.log('   NPCs loaded:', window.npcManager?.npcs?.size ?? 0);
        console.log('   Graphics objects:', window.npcManager?.losVisualizations?.size ?? 0);
        
        if (window.npcManager?.npcs?.size > 0) {
            for (const npc of window.npcManager.npcs.values()) {
                console.log(`   NPC: "${npc.id}"`);
                console.log(`      LOS enabled: ${npc.los?.enabled ?? false}`);
                console.log(`      Position: (${npc.sprite?.x.toFixed(0) ?? 'N/A'}, ${npc.sprite?.y.toFixed(0) ?? 'N/A'})`);
                console.log(`      Facing: ${npc.facingDirection ?? npc.direction ?? 'N/A'}°`);
            }
        }
    };
    
    // Initial setup
    applyPixelPerfectScale();
    setTimeout(applyPixelPerfectScale, 100);
}

// Guard: do not initialise the game when this page is loaded inside an iframe.
// This can happen if the vm_panel redirect chain accidentally loads the game's own
// show page into the vm-launcher's iframe, causing a second Phaser instance to start
// inside the overlay. Skipping here prevents that silent double-init.
if (window.self !== window.top) {
    console.warn('[BreakEscape] Game page loaded inside an iframe — skipping initialisation.');
} else {
    // Initialize when DOM is ready
    document.addEventListener('DOMContentLoaded', initializeGame);

    // Export for global access
    window.initializeGame = initializeGame;
}