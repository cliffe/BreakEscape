/**
 * PersonChatMinigame - Main Person-Chat Minigame Controller (Single Speaker Layout)
 * 
 * Extends MinigameScene to provide cinematic in-person conversation interface.
 * Orchestrates:
 * - Portrait rendering (single speaker at a time)
 * - Dialogue display
 * - Continue button for story progression
 * - Choice selection
 * - Ink story progression
 * 
 * @module person-chat-minigame
 */

import { MinigameScene } from '../framework/base-minigame.js';
import PersonChatUI from './person-chat-ui.js';
import PhoneChatConversation from '../phone-chat/phone-chat-conversation.js'; // Reuse phone-chat conversation logic
import InkEngine from '../../systems/ink/ink-engine.js';
import { attachPretext } from './person-chat-pretext.js';
import { processGameActionTags, questTagPending, pushSetGlobalsToStory, isVerdictTag, pushDeductionGlobalsToStory, determineSpeaker as determineSpeakerFromTags, choiceAsksEnding, choiceAsksEndingEarly, confirmEndingBeforeChoice, holdChoicesWhileAsking, guardChoiceTaps } from '../helpers/chat-helpers.js';
import { splitReplyTags, partitionSlowTags, tagAction } from './person-chat-pending-reply.js';
import npcConversationStateManager from '../../systems/npc-conversation-state.js';
import { ensureHearsayStances } from '../../systems/hearsay-stances.js';
import TTSManager from '../../systems/tts-manager.js';
import { deliveryFromTags, speakerHasVoice } from '../../systems/tts-delivery.js';
import { rememberNpcLine, getRememberedNpcLine, rememberShownText, rememberPlayerChoice, markClosedByExit, isExitTag, drainReopenEcho, reopenContextLine, refreshHubAfterMidKnotReopen, refreshReopenedChoices, closedByExit, resumedStoryHadOnlyTheEnd, resumedStoryEndedEmpty, restoredStoryShouldRestart, pendingKnotOnReopen, seededContextLine, choiceEchoMatcher, spentBarkFor, storeRestLine, readRestLine, noteChatLeft, freshVisitForStaleRest, staleEndOnReopen } from './person-chat-reopen.js';
import { safeEvaluateCondition } from '../../systems/npc-manager.js';
import { startEventConversation } from './person-chat-event-start.js';
import { personChatBackgroundFor, storyBackground } from './person-chat-background.js';
import { advanceDelayMs, readingTimeMs, hasSkipStopTag } from './dialogue-pacing.js';
import { isSessionOverlayShowing, onSessionOverlayClosed, whenSessionOverlayClosed } from '../../utils/session-overlay-pause.js';
import { displayDashes } from '../../utils/display-dashes.js';
import { getDisplaySettings, textAdvanceMode } from '../../ui/display-settings.js';

// The note while a hand-in's answer is out (plain text, not overridable)
const QUEST_WAIT_NOTE = Object.freeze({
    first: 'Waiting for an answer...',
    later: 'Still no answer. You can leave and come back.',
});

/** The one end-of-conversation prompt, for every path that ends a chat (touch first, keyboard second). */
export const END_PROMPT = 'Tap Close or press Space.';
/** The end prompt on touch: a phone player is never told to press a key (same test as the title screen's hint). */
export const END_PROMPT_TOUCH = 'Tap Close.';
export function endPromptFor(win = globalThis.window) {
    const is = (q) => !!win?.matchMedia?.(q)?.matches;
    return is('(pointer: coarse)') || is('(hover: none)') ? END_PROMPT_TOUCH : END_PROMPT;
}

// Auto-advance timing: readingTimeMs()/advanceDelayMs() in dialogue-pacing.js; this is only the scheduleDialogueAdvance default
const DIALOGUE_AUTO_ADVANCE_DELAY = 5000; // Default delay in milliseconds for new dialogue text (5 seconds)
const SKIP_ALL_LINE_CAP = 200; // Skip all stops after this many lines (an ink text loop must not freeze the tab)
const LINE_PRESS_GUARD_MS = 280; // A Skip/Space this soon after a line appears is ignored (it was for the line before)
const PANEL_HOLD_FAILSAFE_MS = 1500; // A panel held for its first display (spentBark NPCs) shows by then whatever happens
const DIALOGUE_END_DELAY = 1000; // Delay in milliseconds for ending conversations (1 second)

export class PersonChatMinigame extends MinigameScene {
    // Newest lines are last, so getState().text keeps the tail when it must cut.
    static keepsTextTail = true;

    // No End Conversation button (UX q100): the X and Esc end a conversation. All three
    // always took the same path (closeByPlayer -> complete(false) -> cleanup), so the ink
    // state save, the conversation-closed events and the music hand-back run as before.
    static keepsCancelButton = false;

    /**
     * Create a PersonChatMinigame instance
     * @param {HTMLElement} container - Container element
     * @param {Object} params - Configuration parameters
     */
    constructor(container, params) {
        super(container, params);
        
        // Get required globals
        if (!window.game || !window.npcManager) {
            throw new Error('PersonChatMinigame requires window.game and window.npcManager');
        }
        
        this.game = window.game;
        this.npcManager = window.npcManager;
        this.player = window.player;
        
        // Get scenario data for player and NPC sprites
        this.scenario = window.gameScenario || {};
        
        // Create InkEngine instance for this conversation
        this.inkEngine = new InkEngine(`person-chat-${params.npcId}`);
        
        // Parameters
        this.npcId = params.npcId;
        this.title = params.title || 'Conversation';
        // Explicit background (timed conversation, event mapping), else the room's chatBackground
        this.background = personChatBackgroundFor(params);
        this.startKnot = params.startKnot; // Optional knot to jump to (used for event-triggered conversations)
        this.videoCall = params.videoCall || false; // Render as a framed video call with a player self-view PiP
        this.videoLabel = params.videoLabel || null;       // ENG-07: meeting-tool label on the video-call bar
        this.participantTag = params.participantTag || null; // ENG-07: participant tag (e.g. "External")

        // Verify NPC exists
        const npc = this.npcManager.getNPC(this.npcId);
        if (!npc) {
            throw new Error(`NPC not found: ${this.npcId}`);
        }
        this.npc = npc;
        
        // Get player config from scenario, with the character registry's player on top: the
        // registry holds the chosen avatar and its portrait, so the video-call self-view shows
        // the learner's own avatar, not a talk image the scenario named for someone else (aw9).
        const registryPlayer = window.characterRegistry?.player || null;
        this.playerData = (this.scenario.player || registryPlayer)
            ? { ...(this.scenario.player || {}), ...(registryPlayer || {}) }
            : { id: 'player', displayName: 'Agent 0x00', spriteSheet: 'hacker' };
        
        // Build character index for multi-character support
        this.characters = this.buildCharacterIndex();
        
        // Modules
        this.ui = null;
        this.conversation = null;
        
        // State
        this.isConversationActive = false;
        this.currentSpeaker = null; // Track current speaker ID ('player' or NPC id)
        this.lastResult = null; // Store last continue() result for choice handling
        this.isClickThroughMode = false; // Tap to continue (display setting textAdvance): a line waits for a press (setTextAdvanceMode)
        this.pendingContinueCallback = null; // Callback waiting for player click in click-through mode
        this._lineSeq = 0; // One per line shown by displayDialogueBlocksSequentially
        this._awaitingAdvanceSeq = null; // The line that is shown but not yet scheduled to advance
        this._skipQueuedFor = null; // A Skip pressed on that line before it was scheduled
        this._lineShownAt = 0; // When that line went up: a press this soon after is for the line before it
        this._skipWake = null; // Resolves the line's voice wait when a Skip is queued against it
        this._conversationOverAt = 0; // When the final "Conversation ended" line went up (0 = not up)
        this._skipBlock = false; // Skip all: lines go by unvoiced until the next choice or stop (skipToNextChoice)
        this._skipCount = 0; // Lines skipped by the current Skip all (SKIP_ALL_LINE_CAP)
        this._heldStep = null; // A no-text stop-tag step read ahead by Skip all: runs after the last line is voiced
        this.isProcessingDialogue = false; // PHASE 0: State locking to prevent race conditions during dialogue advancement
        this.pendingKnotJump = null; // Knot to jump to after current dialogue sequence completes
        this.isResumedConversation = false; // Saved story state restored this session (a reopen)
        this._reopenSavedJson = null; // A reopen resting on saved choices: the story as restored (refreshReopenedChoices)
        this._reopenResult = null; // What the refresh made of it: new lines to show, or a display-only line
        this._reopenRefreshed = false; // The refresh ran: showCurrentDialogue must not re-enter the knot
        this._reopenResumed = false; // The reopen resumed the saved position (entered no knot): staleEndOnReopen
        // Settled snapshots (MI2 npcstate, PLAN section 2): only a state whose tags have all run
        // and whose lines are all on screen goes to the server
        this._tagsInFlight = 0; // processGameActionTags batches not yet finished (_trackTags)
        this._tagGeneration = 0; // Bumped by cleanup: a batch from before it no longer counts
        this._settleWanted = null; // { sync, rest } held while tags are in flight or a reply is pending
        this._restId = null; // The current choice rest's id (nextRestId), null off a rest
        this._atChoiceRest = false; // Choices are on screen and no click has been made from them
        this._restUnsettled = false; // That rest was named with settle: false (its state tags have not run)
        this._clickRestId = null; // The rest id the last click was made from (revertToSettled)
        this._revertAfterCleanupSave = false; // Cleanup dropped a reply with an unrun #ending_check
        this._questHolds = new Map(); // suspect -> #quest batches still running (the hand-in's answer not in)
        this._closeCtl = null; // AbortController aborted at cleanup: the quest popup's close signal (_closeSignal)
        this._seededContext = null; // The line a server-seeded position rested on (one display only)

        // TTS Manager for voice synthesis
        this.ttsManager = new TTSManager();

        // Optional voice FX for this NPC (e.g. Ghost's masked encrypted-comms voice).
        // Driven by the scenario NPC's "voice": { ..., "fx": "voice-distortion" | {custom} } config.
        // Narrator/player lines are unaffected (they play under different speaker ids).
        if (this.npc?.voice?.fx) {
            this.ttsManager.setVoiceFX(this.npcId, this.npc.voice.fx);
        }

        console.log(`🎭 PersonChatMinigame created for NPC: ${this.npcId}`);
    }
    
    /**
     * Add the speakers an NPC's ink response names (its `speakerRoster`: id, displayName, header art
     * keys, voiced) to this.characters, so a prefix naming an NPC whose room has not loaded shows that
     * NPC's header and is voiced as them. Only ids not already known: a loaded NPC always wins. Only
     * string fields are copied, and the name reaches the page through textContent.
     * @param {Array|undefined} roster - the story JSON's speakerRoster
     */
    addStorySpeakerRoster(roster) {
        if (!Array.isArray(roster) || !this.characters) return;
        const keys = ['displayName', 'spriteSheet', 'spriteTalk', 'spriteVisemes', 'spriteGestures'];
        roster.forEach(def => {
            if (!def || typeof def !== 'object' || typeof def.id !== 'string' || !def.id) return;
            if (Object.prototype.hasOwnProperty.call(this.characters, def.id)) return;
            const entry = { id: def.id };
            keys.forEach(key => { if (typeof def[key] === 'string' && def[key]) entry[key] = def[key]; });
            if (def.voiced === true) entry.voiced = true;
            this.characters[def.id] = entry;
        });
    }

    /**
     * Build index of all available characters (player + NPCs)
     * Uses global character registry populated as NPCs are registered
     * @returns {Object} Map of character ID to character data
     */
    buildCharacterIndex() {
        // Use global character registry if available
        if (window.characterRegistry) {
            const allCharacters = window.characterRegistry.getAllCharacters();
            // NPCs register when their room loads, so after a reload a speaker from an unvisited room
            // (m04's debrief: "Robert Vance:" lines, his room not loaded) did not resolve: the prefix
            // showed under the conversation NPC's name and the line was voiced as that NPC (403).
            // Scenario NPCs not registered yet are added after the registered ones, so a registered
            // NPC still wins a display-name tie.
            const rooms = this.scenario?.rooms || window.gameScenario?.rooms || {};
            const addDef = def => {
                if (def && typeof def === 'object' && def.id && !allCharacters[def.id]) allCharacters[def.id] = def;
            };
            Object.values(rooms).forEach(room => (room?.npcs || []).forEach(addDef));
            // Speakers in no room (phone-only contacts, legacy root-level scenario.npcs, anyone
            // npcManager already holds) resolve too, after the room NPCs.
            const rootNpcs = this.scenario?.npcs || window.gameScenario?.npcs;
            if (Array.isArray(rootNpcs)) rootNpcs.forEach(addDef);
            const managed = window.npcManager?.npcs;
            if (managed && typeof managed.values === 'function') Array.from(managed.values()).forEach(addDef);
            console.log(`👥 Using global character registry with ${Object.keys(allCharacters).length} characters:`, Object.keys(allCharacters));
            return allCharacters;
        }
        
        // Fallback to legacy local building if registry not available
        const characters = {};
        
        // Add player
        characters['player'] = this.playerData;
        
        // Add main NPC
        characters[this.npc.id] = this.npc;
        
        // Add other NPCs from current room (NPCs are now per-room, not at scenario root)
        // Use npc.roomId first, fallback to window.currentRoom
        const currentRoom = this.npc.roomId || window.currentRoom;
        if (currentRoom && this.scenario.rooms && this.scenario.rooms[currentRoom]) {
            const roomNPCs = this.scenario.rooms[currentRoom].npcs || [];
            roomNPCs.forEach(npc => {
                if (npc.id !== this.npc.id) {
                    // Look up NPC data from npcManager for complete displayName and other properties
                    const npcData = window.npcManager?.getNPC(npc.id) || npc;
                    characters[npc.id] = npcData;
                }
            });
        }
        
        // Fallback to legacy root-level NPCs for backward compatibility
        if (Object.keys(characters).length <= 2 && this.scenario.npcs && Array.isArray(this.scenario.npcs)) {
            this.scenario.npcs.forEach(npc => {
                if (npc.id !== this.npc.id && !characters[npc.id]) {
                    characters[npc.id] = npc;
                }
            });
        }
        
        console.log(`👥 Built character index with ${Object.keys(characters).length} characters:`, Object.keys(characters));
        return characters;
    }
    
    /**
     * Get character data by ID
     * @param {string} characterId - Character ID (player, npc_id, etc.)
     * @returns {Object} Character data
     */
    getCharacterById(characterId) {
        if (!characterId) return this.npc; // Fallback to main NPC
        
        // Handle legacy speaker values
        if (characterId === 'npc') {
            return this.npc;
        }
        if (characterId === 'player') {
            return this.playerData;
        }
        
        // Look up by ID
        return this.characters[characterId] || this.npc;
    }
    
    /**
     * The story named a shownName phone contact (NPCManager, on its `until` global): a video call
     * open on it shows the real name in the header now; speaker names follow at the next line.
     * @param {string[]} ids - the contacts just named
     */
    refreshShownName(ids) {
        if (!this.npc?.id || !Array.isArray(ids) || !ids.includes(this.npc.id)) return;
        // A timed video call's title is the contact's name too
        const h3 = this.headerElement?.querySelector?.('h3');
        const hidden = this.npc.shownName?.name?.trim?.();
        if (h3 && hidden && h3.textContent === displayDashes(`🎭 ${hidden}`)) {
            this.title = this.npcManager?.contactShownName ? this.npcManager.contactShownName(this.npc) : this.npc.displayName;
            h3.textContent = displayDashes(`🎭 ${this.title}`);
            if (this.params?.title === hidden) this.params.title = this.title;
        }
        const p = this.headerElement?.querySelector?.('p');
        const name = this.npcManager?.contactShownName ? this.npcManager.contactShownName(this.npc) : this.npc.displayName;
        if (p) p.textContent = displayDashes(`Speaking with ${name}`);
        const label = this.ui?.elements?.portraitLabel;
        if (label && label.textContent === hidden) label.textContent = name;
        const peer = this.ui?.elements?.root?.querySelector('.person-chat-vc-peer');
        if (peer && peer.textContent === hidden) peer.textContent = name;
    }

    /**
     * Initialize the minigame UI and components
     */
    init() {
        // Set up basic minigame structure (header, container, etc.)
        super.init();
        
        // Initialize timer for auto-advance
        this.autoAdvanceTimer = null;
        
        // Customize header
        // The title and the NPC name are plain text (scenario data): set as text, never HTML
        this.headerElement.innerHTML = '<h3></h3><p></p>';
        this.headerElement.querySelector('h3').textContent = displayDashes(`🎭 ${this.title}`);
        const shownNpc = this.npc?.shownName && this.npcManager?.contactShownName ? this.npcManager.contactShownName(this.npc) : this.npc.displayName;
        this.headerElement.querySelector('p').textContent = displayDashes(`Speaking with ${shownNpc}`);
        
        // Create UI, passing both NPC and player data
        this.ui = new PersonChatUI(this.gameContainer, {
            game: this.game,
            npc: this.npc,
            playerSprite: this.player,
            playerData: this.playerData,
            characters: this.characters,  // Pass multi-character support
            background: this.background,  // Optional background image path
            videoCall: this.videoCall,    // Render as a framed video call with a self-view PiP
            videoLabel: this.videoLabel,       // ENG-07: meeting-tool label (default SECURE VIDEO LINK)
            participantTag: this.participantTag // ENG-07: participant tag (e.g. External)
        }, this.npcManager);

        this.ui.render();
        this.ui.mountInfluenceBar(this.npcId);

        // Pass TTSManager to the portrait renderer so mouth animation can be
        // driven by real audio amplitude (noise gate on TTS audio only –
        // Phaser game sounds are routed through a separate system and unaffected).
        if (this.ui.portraitRenderer) {
            this.ui.portraitRenderer.setTTSManager(this.ttsManager);
        }

        // Set up event listeners
        this.setupEventListeners();
        
        console.log('✅ PersonChatMinigame initialized');
    }
    
    /**
     * Test bridge state (see MinigameScene.getTestState).
     *
     * Adds a `dialogue` block, which the main bridge lifts to the top level of
     * getState() because it is the single most acted-on thing in the game.
     * Choices are reported with the same 1-based numbers as their on-screen
     * labels, so __test.minigame.choose(n) matches what a watcher sees.
     */
    getTestState() {
        const base = super.getTestState();

        const choiceButtons = this.ui?.getChoiceButtons?.() || [];
        // Ink choice tags, where the author has added them, are the one handle
        // that survives a dialogue rewrite. Currently rare in the scenarios,
        // but pass them through so traces can prefer them when present.
        const inkChoices = this.conversation?.currentChoices || [];
        // textContent, not innerText: while the ending question holds the menu (visibility:hidden,
        // chat-helpers.js holdChoicesWhileAsking) innerText is empty, and the bridge reported the
        // choices as blank "1. ", "2. " (m10 live run, PR #379). A button holds only its label.
        // An open Ask about level is engine-built: its items are not ink choices, so it reports no ink tags
        const askOpen = this.ui?.elements?.choicesContainer?.dataset?.askMenu === '1';
        const choices = choiceButtons.map((btn, i) => {
            const at = Number(btn.dataset.index);
            const row = {
                number: i + 1,
                index: i,
                text: (btn.textContent || '').trim().replace(/^\s*\d+[\.)]\s*/, '').slice(0, 300),
                tags: !askOpen && Array.isArray(inkChoices[at]?.tags) ? inkChoices[at].tags.slice(0, 8) : []
            };
            if (btn.dataset.greyed === 'true') row.greyed = true;
            if (btn.hidden) row.hidden = true;
            return row;
        });
        // Held: the choices are hidden under the ending question until it is answered
        const choicesHeld = !!this.ui?.elements?.choicesContainer?.classList?.contains('ending-asking');

        const continueBtn = this.ui?.elements?.continueButton;
        const continueVisible = !!continueBtn && continueBtn.style.display !== 'none';

        return {
            ...base,
            npcId: this.npcId || null,
            npcName: this.npc?.name || null,
            dialogue: {
                npcId: this.npcId || null,
                speaker: (this.ui?.elements?.speakerName?.innerText || '').trim() || null,
                text: (this.ui?.elements?.dialogueText?.innerText || '').trim(),
                choices,
                choicesHeld,
                // When choices are showing, choose(n). When only continue is
                // showing, continue(). Both are key dispatches.
                canContinue: continueVisible && choices.length === 0,
                // Skip all (Shift+Space, or the button beside Skip): on to the next choice
                canSkipAll: continueVisible && choices.length === 0 && !!this.ui?.elements?.skipAllButton
                    && this.ui.elements.skipAllButton.style.display !== 'none',
                skippingBlock: !!this._skipBlock,
                awaitingChoice: choices.length > 0,
                ended: !!this.conversation?.storyEnded
            },
            se: this.ui?.socialHeaderState?.() || null
        };
    }

    /** After a mouse click inside the chat, blur a focused chat button so a later Space cannot press it again (PQ S8 U2). */
    blurChatButtonAfterPointer(e) {
        if (!(e && e.detail > 0)) return;
        const el = document.activeElement;
        if (el && el.tagName === 'BUTTON' && this.container && this.container.contains(el)) el.blur();
    }

    /** Spacebar (continue; never acts on visible choices) and number keys (choices). */
    onChatKeydown(e) {
            // Only handle keyboard input when minigame is active
            if (!this.gameState.isActive) {
                return;
            }
            
            // Don't trigger if user is typing in an input field
            // (or on a select, such as the menu's Dialogue row: its Space opens the list)
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') {
                return;
            }

            // A held Enter is one press, like a held Space: the browser clicks a focused button again on
            // every repeat, which ran through unread lines and closed the chat
            if (e.key === 'Enter' && e.repeat) {
                e.preventDefault();
                e.stopPropagation();
                return;
            }
            
            // Handle spacebar for continue button
            if (e.key === ' ' || e.code === 'Space') {
                // (not on the Skip all button: its own click must still fire)
                if (e.target && e.target === this.ui.elements?.skipAllButton) { e.stopPropagation(); return; }
                e.preventDefault();
                e.stopPropagation();
                // A held Space is one press: it must not close the chat, nor reach player.js and jump
                if (e.repeat) return;
                // With choices on screen (a confirm, a hand-in) Space picks nothing and closes nothing:
                // a choice is a click or a number key. It still cuts a voice line short (PQ S8 U2)
                if (this.ui.getChoiceButtons().length > 0) {
                    if (this.ttsManager) this.ttsManager.stop();
                    return;
                }
                // Shift+Space skips the whole reply to the next choice; plain Space is one line
                if (e.shiftKey) this.skipToNextChoice();
                else this.handleContinueButtonClick();
                return;
            }
            
            // Handle number keys (1-9) for choice selection
            // Only allow if choices are actually visible in the UI (not just pending in lastResult)
            const visibleChoiceButtons = this.ui.getChoiceButtons();
            if (visibleChoiceButtons.length > 0) {
                const key = e.key;
                const numKey = parseInt(key);

                // Check if it's a valid number key (1-9) and within the visible choices range
                if (!isNaN(numKey) && numKey >= 1 && numKey <= 9 && numKey <= visibleChoiceButtons.length) {
                    e.preventDefault();
                    e.stopPropagation();
                    if (e.repeat) return;   // a held key is one pick, not one from every menu that follows

                    // numKey is 1-based, but choice index is 0-based
                    const choiceIndex = numKey - 1;
                    console.log(`🔢 Number key ${numKey} pressed, selecting choice ${choiceIndex}`);
                    this.handleChoice(choiceIndex);
                }
            }
    }

    /**
     * Set up event listeners for UI interactions
     */
    setupEventListeners() {
        guardChoiceTaps(this, this.ui.elements.choicesContainer, '.person-chat-choice-button', this.ui.elements.skipRow);

        // Choice button clicks
        this.addEventListener(this.ui.elements.choicesContainer, 'click', (e) => {
            const choiceButton = e.target.closest('.person-chat-choice-button');
            if (choiceButton) {
                const choiceIndex = parseInt(choiceButton.dataset.index);
                this.handleChoice(choiceIndex);
            }
        });

        // Continue button click handler
        if (this.ui.elements.continueButton) {
            this.addEventListener(this.ui.elements.continueButton, 'click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.handleContinueButtonClick();
            });
        }

        // Skip all: to the next choice (or stop point) in one press
        if (this.ui.elements.skipAllButton) {
            this.addEventListener(this.ui.elements.skipAllButton, 'click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                // Pressed from the keyboard, the button keeps focus and the next plain Space would skip again
                if (document.activeElement === this.ui.elements.skipAllButton) this.ui.elements.skipAllButton.blur();
                this.skipToNextChoice();
            });
        }

        // Keyboard handler for spacebar (continue) and number keys (choices)
        this.addEventListener(window, 'keydown', (e) => this.onChatKeydown(e));

        // A mouse click leaves the clicked button focused, and a later Space would click it again (the X, a choice):
        // drop that focus. A keyboard user who Tabbed to a control keeps the normal Space behaviour (click detail 0).
        // Capture phase: the Continue and choice handlers stop propagation, so a bubbling listener would miss their clicks
        this.addEventListener(this.container, 'click', (e) => this.blurChatButtonAfterPointer(e), { capture: true });

        // Listen for conversation end event from the conversation handler
        this.addEventListener(window, 'npc-conversation-ended', (e) => {
            console.log(`👋 Received npc-conversation-ended event for ${e.detail.npcId}`);

            // Verify this event is for our current conversation
            if (e.detail.npcId === this.npcId) {
                console.log(`✅ Ending minigame - conversation state preserved at mission_hub`);

                // Save state before exiting
                if (this.inkEngine && this.inkEngine.story) {
                    npcConversationStateManager.saveNPCState(this.npcId, this.inkEngine.story);
                    this._settle({ sync: true });
                }

                // End the minigame and return to game
                if (window.MinigameFramework) {
                    window.MinigameFramework.endMinigame(true, { conversationEnded: true });
                }
            }
        });
    }
    
    /**
     * Handle continue button click — skip current line and advance immediately.
     * Auto-advance (audio-based timing) remains active for subsequent lines.
     */
    handleContinueButtonClick() {
        // On the final line there is nothing to advance: Space, Continue or a tap closes,
        // after a beat so a held or fast-skipping Space cannot close it unseen.
        if (this._conversationOverAt && !this.pendingContinueCallback && this.ui.getChoiceButtons().length === 0) {
            if (Date.now() - this._conversationOverAt < 400) return;
            if (this.params.disableClose === true) {
                if (this.gameState.isActive) this.complete(true);
            } else {
                this.closeByPlayer();
            }
            return;
        }

        // A press this soon after a line appeared was meant for the line before it (a double
        // tap, or a press landing as the auto-advance fired): it must not skip a line unseen
        if (Date.now() - this._lineShownAt < LINE_PRESS_GUARD_MS) return;

        // A plain Skip is one line: it ends a Skip all that is still running
        this._skipBlock = false;
        this._advanceNow();
    }

    /**
     * Skip all: show the rest of the reply without voicing it, as far as the next choice, the end
     * of the conversation, or a line that hands something over or opens something (SKIP_STOP_TAGS),
     * which is shown and voiced as if reached by hand. Every tag on the skipped lines still runs, in
     * order (displayAccumulatedDialogue). Never acts on choices. Anything but a plain line advance
     * (a minigame about to open, the exit close) is left to an ordinary Skip.
     */
    skipToNextChoice() {
        if (!this.gameState?.isActive || this._cleanedUp) return;
        if (this.ui.getChoiceButtons().length > 0) return;
        // The final line: the plain button closes, Skip all does nothing
        if (this._conversationOverAt && !this.pendingContinueCallback) return;
        if (Date.now() - this._lineShownAt < LINE_PRESS_GUARD_MS) return;
        const onLine = this.pendingContinueCallback?.isLineAdvance === true
            || (this._awaitingAdvanceSeq != null && this._awaitingAdvanceSeq === this._lineSeq);
        if (!onLine) { this.handleContinueButtonClick(); return; }
        this._skipBlock = true;
        this._skipCount = 0;
        this._advanceNow();
    }

    /** Cut the voice, cancel the timer and run (or queue) the current line's advance. */
    _advanceNow() {
        // Stop TTS for the current line
        if (this.ttsManager) this.ttsManager.stop();

        // Cancel any pending auto-advance timer
        if (this.autoAdvanceTimer) {
            clearTimeout(this.autoAdvanceTimer);
            this.autoAdvanceTimer = null;
        }

        // Execute the pending callback immediately (advance to next line)
        if (this.pendingContinueCallback && typeof this.pendingContinueCallback === 'function') {
            const callback = this.pendingContinueCallback;
            this.pendingContinueCallback = null;
            callback();
        } else if (this._awaitingAdvanceSeq != null && this._awaitingAdvanceSeq === this._lineSeq) {
            // The line is up but its advance is not scheduled yet (voice still loading):
            // remember the Skip for scheduleDialogueAdvance.
            this._skipQueuedFor = this._lineSeq;
            // End the voice wait now; the voice itself is dropped through play()'s cancelled check
            const wake = this._skipWake;
            this._skipWake = null;
            if (wake) wake();
        }
    }

    /**
     * Auto or tap to continue (the display setting textAdvance). Read when the conversation starts and
     * followed while it is open. Tap mode holds each line that is left for the player to read until a
     * press; everything else (a minigame opening, a queued flush, the close after an exit) stays timed.
     * A switch mid-line neither skips nor repeats it: to tap, the line's timer is cancelled and the line
     * stays; to auto, the held line's own delay starts from now.
     * @param {string} mode - 'auto' or 'tap'; anything else is 'auto'
     */
    setTextAdvanceMode(mode) {
        const tap = textAdvanceMode(mode) === 'tap';
        if (this.ui && !this._conversationOverAt) this.ui.setContinueLabel(tap ? 'Continue' : 'Skip');
        if (this.ui) this.ui.advanceLabel = tap ? 'Continue' : 'Skip';
        if (tap === this.isClickThroughMode) return;
        this.isClickThroughMode = tap;
        const pending = this.pendingContinueCallback;
        if (this._cleanedUp || typeof pending !== 'function' || !this._waitsForTap(pending)) return;
        if (tap) {
            // Keep the callback: the next press runs it
            if (this.autoAdvanceTimer) {
                clearTimeout(this.autoAdvanceTimer);
                this.autoAdvanceTimer = null;
            }
            this._releaseOverlayHold?.();
            this._releaseOverlayHold = null;
        } else if (!this.autoAdvanceTimer && !this._releaseOverlayHold) {
            // Schedule the held line again, now in auto mode: its own delay runs from here
            this.scheduleDialogueAdvance(pending, pending._advanceDelay ?? DIALOGUE_AUTO_ADVANCE_DELAY);
        }
    }

    /** A step that leaves a line on screen for the player to read: in tap mode it waits for a press. */
    _waitsForTap(callback) {
        return callback?.timedInTap !== true && (callback?.isLineAdvance === true || callback?.waitsForTap === true);
    }

    /**
     * Schedule the next dialogue advancement, respecting click-through mode
     * @param {Function} callback - Function to call to advance dialogue
     * @param {number} delay - Delay in milliseconds (ignored in click-through mode)
     */
    scheduleDialogueAdvance(callback, delay = DIALOGUE_AUTO_ADVANCE_DELAY) {
        // A Skip pressed while this line was waiting for its voice runs the advance at once
        const skipNow = this._skipQueuedFor != null && this._skipQueuedFor === this._lineSeq
            && this._awaitingAdvanceSeq === this._lineSeq;
        this._skipQueuedFor = null;
        this._awaitingAdvanceSeq = null;

        // Anything scheduled here is a stop for Skip all (the skip's own line advances never come
        // through here), except the queued press that started it
        if (!skipNow) this._skipBlock = false;

        // Always store the callback function itself
        this.pendingContinueCallback = callback;

        if (skipNow) {
            if (this.autoAdvanceTimer) {
                clearTimeout(this.autoAdvanceTimer);
                this.autoAdvanceTimer = null;
            }
            this.pendingContinueCallback = null;
            callback();
            return;
        }

        // Kept for a switch from tap back to auto while this step is held (setTextAdvanceMode)
        callback._advanceDelay = delay;
        // A line left for the player to read (see _waitsForTap; inline, as tests lift this method alone)
        const holdForTap = () => this.isClickThroughMode && callback?.timedInTap !== true
            && (callback?.isLineAdvance === true || callback?.waitsForTap === true);

        if (holdForTap()) {
            // Tap to continue: the line stays until a press (handleContinueButtonClick runs the callback)
            if (this.autoAdvanceTimer) {
                clearTimeout(this.autoAdvanceTimer);
                this.autoAdvanceTimer = null;
            }
            this._releaseOverlayHold?.();
            this._releaseOverlayHold = null;
            console.log(`⏱️ scheduleDialogueAdvance: holding the line for a press (tap to continue)`);
        } else {
            // In automatic mode, and for every step that is not a line to read, schedule execution after delay
            console.log(`⏱️ scheduleDialogueAdvance: Will auto-advance after ${delay}ms`);
            // Clear any existing timeout
            if (this.autoAdvanceTimer) {
                clearTimeout(this.autoAdvanceTimer);
            }
            this._releaseOverlayHold?.();
            this._releaseOverlayHold = null;
            // Held while the session-resume overlay is up (a reload mid-cutscene): the line
            // stays on screen, and its full delay starts when Resume closes the overlay.
            const arm = () => {
                this.autoAdvanceTimer = setTimeout(() => {
                    this.autoAdvanceTimer = null;
                    if (isSessionOverlayShowing()) { hold(); return; }
                    if (this.pendingContinueCallback && typeof this.pendingContinueCallback === 'function') {
                        const pending = this.pendingContinueCallback;
                        this.pendingContinueCallback = null;
                        pending();
                    }
                }, delay);
            };
            const hold = () => {
                this._releaseOverlayHold = onSessionOverlayClosed(() => {
                    this._releaseOverlayHold = null;
                    // Skipped if the line was moved on meanwhile (a jump, choices, cleanup), or is
                    // now held for a press (switched to tap to continue under the overlay)
                    if (this.pendingContinueCallback === callback && !holdForTap()) arm();
                });
            };
            if (isSessionOverlayShowing()) hold(); else arm();
        }
    }

    /**
     * Start the minigame
     * Initializes conversation flow
     */
    start() {
        super.start();
        this._started = true;
        // The final debrief chat (systems/ending-check.js D3): scenario timers freeze while it is open
        try { window.endingCheck?.noteChatOpened?.(this.npcId); } catch (e) { /* timers carry on */ }
        
        console.log('🎭 PersonChatMinigame started');
        
        // Track NPC context for tag processing and minigame return flow
        window.currentConversationNPCId = this.npcId;
        window.currentConversationMinigameType = 'person-chat';
        
        // A one-shot NPC with a spentBark may answer a re-talk with the bark alone: keep the
        // panel hidden until the first display decides, so a spent re-talk shows no empty
        // panel before it closes (engine-sweep F, m01 Derek after a lost fight).
        this._holdPanelForFirstDisplay();

        // Auto or tap to continue: the player's display setting, followed while the chat is open
        // (the base class removes the listener on cleanup)
        this.setTextAdvanceMode(getDisplaySettings().textAdvance);
        this.addEventListener(window, 'be:display-settings-changed', (e) => {
            this.setTextAdvanceMode((e?.detail || getDisplaySettings()).textAdvance);
        });

        // Start conversation with Ink
        this.startConversation();
    }

    /** Hide the panel (visibility only, layout kept) when this NPC has a spentBark; failsafe reveal. */
    _holdPanelForFirstDisplay() {
        const npc = this.npc || {};
        // spentBarkFor only ever barks for a one-shot NPC: hold only those
        const hasSpent = npc.restartOnRetalk === false && ((typeof npc.spentBark === 'string' && npc.spentBark.trim() !== '') ||
            (Array.isArray(npc.spentBarks) && npc.spentBarks.length > 0));
        if (!hasSpent || !this.container?.classList) return;
        this.container.classList.add('pc-await-first-display');
        this._panelHoldTimer = setTimeout(() => this._revealPanel(), this._panelHoldFailsafeMs ?? PANEL_HOLD_FAILSAFE_MS);
    }

    /** Show a panel held by _holdPanelForFirstDisplay. Idempotent. */
    _revealPanel() {
        if (this._panelHoldTimer) { clearTimeout(this._panelHoldTimer); this._panelHoldTimer = null; }
        this.container?.classList?.remove?.('pc-await-first-display');
    }
    
    /**
     * Start conversation with NPC
     * Loads Ink story and shows initial dialogue
     */
    async startConversation() {
        this._firstDisplayDone = false;
        this._spentBarkSent = false; // one spentBark per chat, even if this instance runs another
        this._closingSpent = false;
        try {
            // Create conversation manager using PhoneChatConversation (reused logic)
            this.conversation = new PhoneChatConversation(this.npcId, this.npcManager, this.inkEngine);
            
            // Load story from NPC's storyJSON (pre-cached) or via Rails API
            let storySource = this.npc.storyJSON;
            
            // If no pre-cached JSON but storyPath exists, use Rails API endpoint
            if (!storySource && this.npc.storyPath) {
                const gameId = window.breakEscapeConfig?.gameId;
                if (gameId) {
                    storySource = `/break_escape/games/${gameId}/ink?npc=${this.npcId}`;
                    console.log(`📖 Using Rails API for story: ${storySource}`);
                } else {
                    console.warn('⚠️  No gameId available, story loading may fail');
                }
            }
            
            // A quest giver's hand-in choice reads pq_<npc>_ready (steps ticked and item held): set it before the story loads
            // Await only when there is a runtime: a bare await would yield a tick before loadStory for every chat
            const syncQuestReady = window.deductionRuntime?.syncQuestReady;
            // With their hand-in already sent there is nothing to offer, and this would only queue behind that answer
            // with the chat still blank; _awaitQuestAnswerOnReopen waits for it with a note on screen.
            const handInSent = window.deductionRuntime?.questHandInSent?.(this.npcId) === true;
            if (typeof syncQuestReady === 'function' && !handInSent) {
                try { await syncQuestReady(this.npcId); } catch (e) { /* the refusal branch still answers */ }
            }
            const loaded = await this.conversation.loadStory(storySource);
            // Closed while the story was loading, or ended by another minigame opening
            // over it (cleanup() without complete(), F25): the UI is torn down and the
            // social run already ended, so there is nothing to start or show
            if (this._cleanedUp || !this.gameState.isActive) return;
            
            if (!loaded) {
                console.error('❌ Failed to load conversation story');
                this.showError('Failed to load conversation');
                return;
            }
            this._markSettlingStory();

            // The ink file's own background (`# chat_background:`), before the first line shows
            this.storyBackground = this.videoCall ? null : storyBackground(this.inkEngine?.story);
            if (this.storyBackground) this.ui?.portraitRenderer?.setBackground(this.storyBackground);

            // Speakers the reply names (after the teardown check: cleanup clears the conversation)
            this.addStorySpeakerRoster(this.conversation?.storyJson?.speakerRoster);

            // Begin the per-run influence ledger before any choice is made or the
            // story is restored, so pretext_say / pretext_ask / se_influence are
            // idempotent under a reload replay (00 §8; no-op for a non-social NPC).
            this._beginSocialRun();

            // If a startKnot was provided (event-triggered conversation or video call), restore
            // the NPC's saved story state first (ink-local VARs, visit counts, once-only choice
            // history), then go to the event's knot. Jumping in a fresh story reset them (D2).
            if (this.startKnot) {
                console.log(`⚡ Event-triggered conversation: restoring saved state, then knot: ${this.startKnot}`);
                const eventStart = () => startEventConversation({
                    npcId: this.npcId,
                    story: this.inkEngine.story,
                    conversation: this.conversation,
                    startKnot: this.startKnot,
                    stateManager: npcConversationStateManager
                });
                // A seeded position that failed its real load: rebuild the story, then restore
                // (variables only now) and jump, as startEventConversation does for any other result
                if (eventStart() === 'load-failed') {
                    await this._rebuildStory();
                    if (this._cleanedUp || !this.gameState.isActive) return;
                    eventStart();
                }
                // The event's knot replaces the seeded position's knots and line; only its exit flag counts
                const seeded = npcConversationStateManager.consumeSeededRestore?.(this.npcId);
                if (seeded?.x === true) markClosedByExit(this.npcId);
            } else {
                // Otherwise, restore previous conversation state if it exists.
                // Read first: a state seeded from the server on load has no position.
                const seededFromSave = npcConversationStateManager.getNPCState(this.npcId)?.seededFromSave === true;
                let stateRestored = npcConversationStateManager.restoreNPCState(
                    this.npcId, 
                    this.inkEngine.story
                );
                // A seeded position whose real load threw after the probe passed: the story may be
                // half loaded. Rebuild it and restore again (the position has been dropped, so this
                // is variables only or nothing). Checked before the truthy test: it is a string.
                if (stateRestored === 'load-failed') {
                    await this._rebuildStory();
                    if (this._cleanedUp || !this.gameState.isActive) return;
                    stateRestored = npcConversationStateManager.restoreNPCState(this.npcId, this.inkEngine.story);
                }
                // The first restore of a position seeded from the server: its exit flag, knots
                // and the line it rested on (PLAN section 6). Before the closedByExit check below.
                if (stateRestored === true) this._applySeededRestore();
                
                if (stateRestored) {
                    // A reopen: if the resumed story prints nothing before its choices,
                    // showCurrentDialogue re-displays the NPC's last line (person-chat-reopen.js).
                    this.isResumedConversation = true;
                    // If we restored state, reset the story ended flag in case it was marked as ended before
                    this.conversation.storyEnded = false;
                    // A story that ran to DONE/END has no position: restoring it (full state) or only
                    // its variables leaves nothing to show but "(End of conversation)". Restart at the
                    // NPC's start knot instead (see PhoneChatConversation.restartAfterEnd).
                    const restoredStory = this.inkEngine.story;
                    // NPC config "restartOnRetalk": false opts out, for one-shot scenes (e.g. a final
                    // choice with rewards) that must not replay once resolved, except for state
                    // seeded from the server after a reload: it has no position to resume, so it
                    // always restarts and the NPC's ink guards its own replay (person-chat-reopen.js).
                    const storyIsFinished = restoredStoryShouldRestart({
                        stateRestored, seededFromSave, restartOnRetalk: this.npc.restartOnRetalk, story: restoredStory
                    });
                    // A knot set on the NPC since its last visit (a bark's targetKnot) wins over
                    // resuming the old choices, as it does for a finished story (person-chat-reopen.js)
                    const pendingKnot = storyIsFinished ? null
                        : pendingKnotOnReopen({ stateRestored, npc: this.npc, story: restoredStory, restartOnRetalk: this.npc.restartOnRetalk });
                    if (storyIsFinished && this.conversation.restartAfterEnd()) {
                        console.log(`🔁 Previous conversation had ended - restarting ${this.npcId} at knot: ${this.npc.currentKnot}`);
                    } else if (pendingKnot && this.conversation.goToKnot(pendingKnot)) {
                        console.log(`📍 ${this.npcId}: knot "${pendingKnot}" set since the last visit - entering it instead of resuming`);
                    } else {
                        console.log(`🔄 Continuing previous conversation with ${this.npcId}`);
                        this._reopenResumed = true; // no knot entered on this open (staleEndOnReopen)
                        // Saved part-way through a knot (closed on its last line): read by the
                        // opt-in hub refresh in showCurrentDialogue (person-chat-reopen.js, D9)
                        this._resumedMidKnot = stateRestored === true && restoredStory.canContinue &&
                            !(restoredStory.currentChoices?.length > 0);
                        // Resting on saved choices after a close that was not an exit: a reopen, not a
                        // visit. Re-evaluate the choices without replaying the knot top (see below).
                        if (stateRestored === true && restoredStory.currentChoices?.length > 0 && !closedByExit(this.npcId)) {
                            try { this._reopenSavedJson = restoredStory.state.ToJson(); }
                            catch (e) { this._reopenSavedJson = null; }
                        }
                    }
                } else {
                    // First time conversation - navigate to start knot (or the NPC's entry
                    // knot, when a deploy has removed the one the game's scenario names)
                    const startKnot = this.npc.currentKnot || 'start';
                    this.conversation.goToKnotOrEntry(startKnot);
                    console.log(`🆕 Starting new conversation with ${this.npcId}`);
                }
            }
            
            // Always sync global variables to ensure they're up to date
            // This is important because other NPCs may have changed global variables
            if (this.inkEngine && this.inkEngine.story) {
                npcConversationStateManager.syncGlobalVariablesToStory(this.inkEngine.story);
                // Also sync inventory-based variables on initial load
                npcConversationStateManager.syncInventoryVariablesToStory(this.inkEngine.story, this.npc);
                
                // CRITICAL: Restored state includes snapshotted choices evaluated with OLD global
                // variable values. Re-navigate to the same knot so Ink re-evaluates all conditionals
                // with the current synced globals. Detect the knot from the first choice's sourcePath
                // (e.g. "hub.c-0" → "hub", "warn_kevin_direct.0.c-0" → "warn_kevin_direct").
                // currentPathString is null at choice points so we can't use that.
                // A reopen resting on saved choices (this._reopenSavedJson) is refreshed by
                // refreshReopenedChoices just before the first display instead: re-running the knot
                // top here would write its `~` lines and fire its tags again. Only a fresh visit that
                // rests on choices (a chat closed by exit) re-navigates.
                const story = this.inkEngine.story;
                // Choices resting inside a tunnel (depth > 1) stay as they are: ChoosePathString
                // empties the call stack, and the pick then fails at its `->->`.
                if (!this._reopenSavedJson && story.currentChoices && story.currentChoices.length > 0 &&
                    !((story.state.callStack?.depth ?? 1) > 1)) {
                    const firstChoice = story.currentChoices[0];
                    const sourcePath = firstChoice.sourcePath || (firstChoice._sourcePath && firstChoice._sourcePath.toString());
                    const currentKnot = sourcePath ? sourcePath.split('.')[0] : null;
                    if (currentKnot) {
                        try {
                            console.log(`🔄 Re-navigating to current knot "${currentKnot}" to re-evaluate choices with updated globals`);
                            story.ChoosePathString(currentKnot);
                        } catch (e) {
                            console.warn(`⚠️ Could not re-navigate to "${currentKnot}":`, e.message);
                        }
                    } else {
                        console.warn(`⚠️ Could not detect current knot from choices — stale choices may be shown`);
                    }
                }
            }

            
            // Re-sync global variables right before showing dialogue to ensure conditionals are evaluated with current values
            // This is critical because Ink evaluates conditionals when continue() is called
            if (this.inkEngine && this.inkEngine.story) {
                npcConversationStateManager.syncGlobalVariablesToStory(this.inkEngine.story);
                // Also sync inventory-based variables (has_keycard, has_rfid_cloner, card protocols, etc.)
                npcConversationStateManager.syncInventoryVariablesToStory(this.inkEngine.story, this.npc);
                console.log('🔄 Re-synced global and inventory variables before showing dialogue');
            }

            // Hearsay deal: a story fetched before this NPC was met (a room shown before it
            // was opened, a cached JSON) has no stances yet. Fetch them once (bounded by a
            // timeout; on failure the ink's hearsay_dealt fallback keeps the topic open).
            // Awaited only when pending, so other chats gain no tick.
            if (this.inkEngine?.story?.__beHearsayPending === true) {
                await ensureHearsayStances(this.npcId, this.inkEngine.story);
                if (this._cleanedUp || !this.gameState.isActive) return;
            }

            // Engine-written VARs (00 S7) go in last: after the restore and both syncs,
            // so neither can overwrite them, and before the first Continue reads them
            if (this.inkEngine && this.inkEngine.story) {
                npcConversationStateManager.applyEngineVariables(this.npcId, this.inkEngine.story, { channel: 'person-chat' });
            }

            // A pretext call (06): bind pretext_say / pretext_ask and se_influence,
            // restore or start the session, fill the card VARs and arm the debrief —
            // after restore, sync and the engine VARs, before the first Continue.
            if (this.params?.pretextCallId) {
                try { await attachPretext(this, { chat: 'person' }); }
                catch (e) { console.warn('⚠️ pretext attach failed:', e.message); }
                if (this._cleanedUp || !this.gameState.isActive) return;
            }

            this.isConversationActive = true;

            // A reopen resting on saved choices: re-evaluate them against the current globals in
            // silent dry runs. Nothing the player already caused is written again; a line a changed
            // global now prints comes back as _reopenResult. After restore, both syncs, the engine
            // VARs and the pretext attach, so every one of them has settled.
            if (this._reopenSavedJson) {
                const savedJson = this._reopenSavedJson;
                this._reopenSavedJson = null;
                try {
                    const mgr = npcConversationStateManager;
                    const refresh = refreshReopenedChoices({
                        npcId: this.npcId, story: this.inkEngine.story, engine: this.inkEngine, savedJson,
                        isGlobal: name => mgr.isGlobalVariable(name),
                        isReadOnly: name => (typeof mgr.isReadOnlyGlobal === 'function' ? mgr.isReadOnlyGlobal(name) : false)
                    });
                    this._reopenResult = refresh.result;
                    this._reopenRefreshed = true;
                    // Left at its choices, and a task done since: the old line above them is stale.
                    // Show what a fresh visit would say, display only, above the same choices; nothing
                    // is re-entered, so nothing pays out twice. Not when the refresh has new lines to play.
                    if (!(refresh.result && !refresh.result.displayOnly)) {
                        const greeting = freshVisitForStaleRest({
                            npcId: this.npcId, npc: this.npc, story: this.inkEngine.story, engine: this.inkEngine,
                            startKnot: this.conversation.restartKnot?.() || 'start'
                        });
                        if (greeting) {
                            console.log(`🔄 ${this.npcId}: a task was done since this chat was left - its greeting, not the old line`);
                            this._reopenResult = greeting;
                        }
                    }
                    console.log(`🔄 ${this.npcId}: reopen at saved choices - ${refresh.mode}${refresh.reason ? ` (${refresh.reason})` : ''}${refresh.genuineGlobals?.length ? `, wrote ${refresh.genuineGlobals.join(', ')}` : ''}`);
                } catch (e) {
                    console.warn('⚠️ Reopen refresh failed; showing the saved choices as they are:', e.message);
                    this._reopenRefreshed = true;
                }
            }

            // Clear any stale choices from a previous conversation before showing new dialogue
            this.ui.hideChoices();

            // Left after a hand-in's yes with the answer still out: the saved story is past the #quest line, so
            // wait for the real outcome (gift or refusal) before the next line reads it
            if (!(await this._awaitQuestAnswerOnReopen())) return;

            // Show initial dialogue
            this.showCurrentDialogue();
            
            console.log('✅ Conversation started');
        } catch (error) {
            console.error('❌ Error starting conversation:', error);
            this.showError('An error occurred during conversation');
        }
    }
    
    /**
     * Display current dialogue (without advancing yet)
     */
    showCurrentDialogue() {
        if (!this.conversation) return;
        // Only the chat's opening display may answer with a spentBark: an END reached later
        // (an auto-advance, a knot jump) is the end of a real conversation.
        const firstDisplay = !this._firstDisplayDone;
        this._firstDisplayDone = true;
        // The server-seeded position, for this first display only: taken now, so no early return keeps it
        const seededContext = this._seededContext;
        this._seededContext = null;

        try {
            // Get current content without advancing
            // Re-entering the knot on a reopen replays lines the player has just seen and heard.
            // Run it forward in silence first: if it is only those lines, keep the choices, drop the
            // replay (and its tags, which already ran) and let the recap below show the last line
            // once, display only. Anything new in it plays as normal (person-chat-reopen.js).
            let result = null;
            const refreshedReopen = this._reopenRefreshed === true;
            this._reopenRefreshed = false;
            if (this._reopenResult) {
                // The refresh already ran the dry runs: new lines (a changed global) or a display-only line
                result = this._reopenResult;
                this._reopenResult = null;
                if (result.displayOnly) {
                    this.isResumedConversation = false;
                    this._resumedMidKnot = false;
                    this.lastResult = result;
                    this.currentSpeaker = this.determineSpeaker(result);
                    this._showDisplayOnly({ text: result.text, tags: result.tags }, result.choices);
                    return;
                }
            } else if (this.isResumedConversation && !refreshedReopen) {
                result = drainReopenEcho({ npcId: this.npcId, engine: this.inkEngine, story: this.inkEngine?.story, step: () => this.conversation.continue() });
                if (result) console.log(`🔇 ${this.npcId}: reopen would replay lines already shown - showing choices with a recap`);
            }
            if (!result) result = this.conversation.continue();
            // Only the first display after a reopen may need the context line
            const isReopen = this.isResumedConversation;
            this.isResumedConversation = false;
            const resumedMidKnot = isReopen && this._resumedMidKnot === true;
            this._resumedMidKnot = false;
            const reopenResumed = this._reopenResumed === true;
            this._reopenResumed = false;

            // Opt-in (NPC "reopenRefreshesHub": true, lab D9): a reopen that resumed mid-knot
            // and reached the hub's choices saying nothing re-enters the hub once, so it
            // shows the hub's current line rather than the old topic line. Off by default.
            const hubDisplay = isReopen ? refreshHubAfterMidKnotReopen({
                optedIn: this.npc?.reopenRefreshesHub,
                resumedMidKnot,
                result,
                story: this.inkEngine?.story,
                engine: this.inkEngine
            }) : null;
            if (hubDisplay) {
                // Display only (a look-ahead, no second real hub entry): the hub's line for where
                // the player is now, its presentation tags, and the idempotent complete_task re-check.
                // The hub's other state tags fire on the next real hub pass.
                // The topic's own tail tags (a give_item after its last line) ran nowhere else and the
                // story is past them, so they run here too, each once with the hub's re-check.
                const tailTags = splitReplyTags(result.tags).state;
                hubDisplay.actionTags = [...new Set([...tailTags, ...hubDisplay.actionTags])];
                console.log(`🔄 ${this.npcId}: resumed mid-knot at a silent hub, showing its current line (reopenRefreshesHub)`);
                this.lastResult = result;
                this.currentSpeaker = this.determineSpeaker({ text: hubDisplay.text, tags: hubDisplay.tags });
                this._showDisplayOnly(hubDisplay, result.choices);
                return;
            }

            // Store result for later use
            this.lastResult = result;

            // Check if story has ended
            if (result.hasEnded) {
                // A reopen whose saved story had only the divert to DONE left (closed before the
                // `#exit_conversation` line was read) is a finished story with unread tags.
                // The empty result's state tags never ran (the save sits before them), so run
                // them once, whatever restartOnRetalk says (a one-shot scene such as m01 Derek
                // still needs its `#set_global`), and save past them so a second reload does
                // not run them again. A close that did flush them saved past them already.
                // Then restart the knot, unless the NPC opted out with restartOnRetalk:false.
                const spentOnReopen = resumedStoryEndedEmpty({ isReopen, result });
                if (spentOnReopen && result.tags && result.tags.length > 0) {
                    this._pendingReply = { tags: result.tags };
                    this._flushPendingReply();
                    npcConversationStateManager.saveNPCState(this.npcId, this.inkEngine.story);
                    this._settle();
                    // A one-shot scene (restartOnRetalk:false) whose spent tags included an exit has
                    // nothing more to say: close, rather than show the end message. The close waits
                    // for the tags just flushed, so their settle reaches the server first.
                    if (this.npc?.restartOnRetalk === false && result.tags.some(isExitTag)) {
                        console.log('🚪 Spent reopen carried #exit_conversation - closing minigame');
                        // No first-display gate needed: this branch runs only on a reopen's first call.
                        this._sayBarkAfterClose();
                        this._closingSpent = true; // closes either way: a held panel stays hidden
                        this._closeAfterTags();
                        return;
                    }
                }
                if (spentOnReopen && resumedStoryHadOnlyTheEnd({ isReopen, result, restartOnRetalk: this.npc?.restartOnRetalk }) &&
                    this.conversation.restartAfterEnd()) {
                    console.log(`🔁 Resumed ${this.npcId} had only the end left - restarting at knot: ${this.npc?.currentKnot}`);
                    this._resumedMidKnot = false;
                    this._firstDisplayDone = false; // nothing shown yet: the restarted pass is still the opening
                    return this.showCurrentDialogue();
                }

                // Check if this is a graceful conversation end (with #end_conversation tag)
                const hasEndConversationTag = result.tags?.some(tag =>
                    tag.trim().toLowerCase() === 'end_conversation'
                );

                if (hasEndConversationTag) {
                    // Graceful end - the npc-conversation-ended event will handle closing
                    console.log('👋 Graceful conversation end detected - waiting for event handler');
                    return;
                }

                // A reopen that entered a left-over knot and got a line already shown, then the end:
                // skip it and restart, as the player's second tap would (person-chat-reopen.js).
                // No loop: the restarted pass is not a reopen.
                if (staleEndOnReopen({ isReopen, result, npcId: this.npcId, restartOnRetalk: this.npc?.restartOnRetalk,
                    enteredKnot: reopenResumed ? null : this.npc?.lastEnteredKnot,
                    nextKnot: this.conversation.restartKnot?.() ?? null }) && this.conversation.restartAfterEnd()) {
                    console.log(`🔁 ${this.npcId}: reopen gave only a line already shown, then the end - restarting at knot: ${this.npc?.currentKnot}`);
                    this._firstDisplayDone = false;
                    return this.showCurrentDialogue();
                }

                // The opening continue() printed a line and ended (a one-line knot then `-> END` or
                // `-> DONE`, e.g. eh_lodge's doorman). Show it through the normal block display, which
                // runs its tags, voices it and then closes on #exit_conversation or shows the end
                // message; going straight to the message dropped the line.
                if (result.text && result.text.trim()) {
                    console.log('🏁 Story ends after this line - showing it before the end message');
                    this.displayAccumulatedDialogue(result);
                    return;
                }

                // Tags alone, then the end (`#set_global:x:true #exit_conversation` / `-> DONE`): the
                // tags never ran, and the chat showed the end message even for an exit tag. Run them
                // once through the display path (a reopen whose story was spent flushed them above),
                // which closes on #exit_conversation and otherwise shows the end message.
                if (!spentOnReopen && result.tags && result.tags.length > 0) {
                    console.log('🏁 Story ends on tags alone - running them before the end');
                    this.displayAccumulatedDialogue(result);
                    return;
                }

                // Otherwise, it's an unexpected END - save state and show manual exit message
                // Player should press ESC to exit and return to hub
                if (this.inkEngine && this.inkEngine.story) {
                    npcConversationStateManager.saveNPCState(this.npcId, this.inkEngine.story);
                    this._settle({ sync: true });
                }
                // Via the helper so a disableClose scene (no Esc, no x) still closes itself.
                // Reached on re-talk to a restartOnRetalk:false NPC whose story had ended in
                // this session, or whose restarted ink ends at once (a guard on a synced
                // global, e.g. m01 Derek after the confrontation, once reloaded).
                // A one-shot NPC with a spentBark answers with it and closes: no end screen to tap.
                if (firstDisplay && this._sayBarkAfterClose()) {
                    this._closingSpent = true; // the held panel stays hidden through the close
                    this._closeAfterTags();
                    return;
                }
                this.showConversationOverMessage(END_PROMPT);
                console.log('🏁 Story has reached an end point');
                return;
            }
            
            // Determine who is speaking based on tags
            const speaker = this.determineSpeaker(result);
            this.currentSpeaker = speaker;
            
            console.log(`🗣️ showCurrentDialogue - result.text: "${result.text?.substring(0, 50)}..." (${result.text?.length || 0} chars)`);
            console.log(`🗣️ showCurrentDialogue - result.canContinue: ${result.canContinue}`);
            console.log(`🗣️ showCurrentDialogue - result.hasEnded: ${result.hasEnded}`);
            console.log(`🗣️ showCurrentDialogue - result.choices.length: ${result.choices?.length || 0}`);
            console.log(`🗣️ showCurrentDialogue - this.ui exists:`, !!this.ui);
            console.log(`🗣️ showCurrentDialogue - this.ui.showDialogue exists:`, typeof this.ui?.showDialogue);
            
            // Display choices if available (check this first, before text)
            if (result.choices && result.choices.length > 0) {
                console.log(`📋 ${result.choices.length} choices available`);
                
                // A step that hands something over, ticks a task or sets something must go through
                // block display: the two quick displays below run no tags, and the ink is already past
                // its once-flag, so the item or task would be lost for good. It gets here with one
                // trimmed line, or none, when a chat left at its choices is opened again after a global
                // changed (refreshReopenedChoices). Ink's own lines end in a newline and count as several.
                const hasStateTags = splitReplyTags(result.tags).state.length > 0;

                // Check if we have accompanying text
                if (result.text && result.text.trim()) {
                    // Check if we have multiple lines/speakers (accumulated dialogue)
                    const hasMultipleLines = result.text.includes('\n');
                    const hasMultipleSpeakers = result.tags && result.tags.filter(t => t.includes('speaker:')).length > 1;
                    
                    if (hasMultipleLines || hasMultipleSpeakers || hasStateTags) {
                        // Multiple dialogue lines - display them sequentially, choices shown at end
                        console.log(`🗣️ Initial dialogue has multiple lines/speakers or state tags - using block display`);
                        this.displayAccumulatedDialogue(result);
                    } else {
                        // Single line - display immediately with choices
                        console.log(`🗣️ Single line dialogue - showing with choices immediately`);
                        this.ui.showChoices(result.choices);
                        this._showParsedLine(result.text, speaker);
                        rememberShownText(this.npcId, result.text, result.tags);
                        this._choiceRestReached({ settle: true });
                    }
                } else {
                    // No text, just choices - show them immediately
                    if (!hasStateTags) this.ui.showChoices(result.choices);
                    // Reopened at a hub: continuing printed nothing, so show the NPC's last
                    // line again rather than a blank box. Display only: no tags, no TTS.
                    // After a reload nothing is remembered: use the line the seeded position
                    // rested on (seededContextLine), else, when that step had no text, the
                    // line stored above these choices (readRestLine). _showParsedLine remembers it for the next talk.
                    const context = reopenContextLine({
                        isReopen,
                        result,
                        remembered: getRememberedNpcLine(this.npcId) ||
                            seededContextLine({ seeded: seededContext, choices: result.choices }) ||
                            (seededContext ? readRestLine({ gameId: window.breakEscapeConfig?.gameId,
                                npcId: this.npcId, choices: result.choices }) : null)
                    });
                    if (context) {
                        this._showParsedLine(context.text, context.speaker);
                        console.log(`📋 Reopened at a choice point - re-showing last line from ${context.speaker}`);
                    } else {
                        console.log(`📋 No text, just showing choices`);
                    }
                    if (hasStateTags) {
                        this.displayAccumulatedDialogue(result); // runs the tags, then shows the choices
                    } else {
                        this._choiceRestReached();
                    }
                }
            } else if (result.text && result.text.trim()) {
                // Have text but no choices - use displayAccumulatedDialogue for proper speaker parsing
                // This ensures line prefix format (Speaker: text) is handled correctly
                console.log(`🗣️ Single line dialogue without choices - using block display for speaker parsing`);
                this.displayAccumulatedDialogue(result);
            } else {
                // No text and no choices - story has ended
                console.log('🏁 No text and no choices - story ended');
                this.endConversation();
            }
        } catch (error) {
            console.error('❌ Error showing dialogue:', error);
            this.showError('An error occurred during conversation');
        } finally {
            if (firstDisplay && !this._closingSpent) this._revealPanel();
        }
    }
    
    /**
     * Show choices and one NPC line without running anything: no TTS, no history, no state tags.
     * Only the idempotent complete_task tags in `display.actionTags` go through the normal tag path.
     * Used by a reopen's refresh (person-chat-reopen.js): a hub line for where the player is now.
     */
    _showDisplayOnly(display, choices) {
        const speaker = this.determineSpeaker({ text: display.text, tags: display.tags || [] });
        this.currentSpeaker = speaker;
        this.ui.showChoices(choices || []);
        if (display.text && display.text.trim()) {
            this._showParsedLine(display.text, speaker);
        }
        if (display.actionTags && display.actionTags.length > 0) {
            try {
                const run = processGameActionTags(display.actionTags, this.ui, this._tagOptions());
                if (run && typeof run.catch === 'function') run.catch(e => console.warn('⚠️ reopen hub tag failed:', e.message));
            } catch (e) { console.warn('⚠️ reopen hub tag failed:', e.message); }
        }
        this._choiceRestReached();
    }

    /**
     * Show one NPC line the way a fresh line is shown: a "Name:", id, You: or Narrator:
     * prefix is parsed off and picks the speaker (parseDialogueLine), so the label never
     * doubles into the text. Used for every single-line display that does not go through
     * the block display: the opening line with choices, a reopen's recap, a seeded
     * restore's context line, a display-only hub line. Remembers the parsed line.
     */
    _showParsedLine(text, speaker, preserveChoices = true) {
        let parsed = null;
        if (typeof text === 'string' && text.trim()) {
            const trimmed = text.trim();
            if (!trimmed.includes('\n')) {
                parsed = this.parseDialogueLine(trimmed);
            } else {
                // Several lines (a display-only knot that prints more than one): parse each as the
                // block display does and show the last block, with its own speaker.
                const tags = speaker === 'player' ? ['speaker:player']
                    : (speaker && speaker !== this.npc?.id ? [`speaker:npc:${speaker}`] : []);
                const blocks = this.createDialogueBlocks(trimmed.split('\n').filter(l => l.trim()), tags, { tags })
                    .filter(b => b.speaker !== null && b.text);
                const last = blocks[blocks.length - 1];
                if (last) parsed = { speaker: last.speaker, text: last.text, isNarrator: last.isNarrator, narratorCharacter: last.narratorCharacter };
            }
        }
        const shownText = parsed ? parsed.text : text;
        const shownSpeaker = parsed ? parsed.speaker : speaker;
        if (parsed) this.currentSpeaker = shownSpeaker;
        if (parsed && parsed.isNarrator) {
            this.ui.showDialogue(shownText, shownSpeaker, preserveChoices, true, parsed.narratorCharacter || null);
            return;
        }
        this.ui.showDialogue(shownText, shownSpeaker, preserveChoices);
        rememberNpcLine(this.npcId, { text: shownText, speaker: shownSpeaker });
    }

    /**
     * Determine who is speaking based on Ink tags
     * 
     * SPEAKER TAG FORMATS:
     * - # speaker:player          → Player is speaking
     * - # speaker:npc             → Main NPC being talked to
     * - # speaker:npc:sprite_id   → Specific character (multi-character conversations)
     * 
     * If no speaker tag is present, dialogue DEFAULTS to the main NPC
     * This allows simple single-NPC conversations to omit the tag
     * 
     * @param {Object} result - Result from conversation.continue()
     * @returns {string} Character ID of speaker (player, npc_id, or main NPC id)
     */
    determineSpeaker(result) {
        if (!result.tags || result.tags.length === 0) {
            return this.npc.id; // Default to main NPC
        }
        
        // Check tags in reverse order to find the last speaker tag (current speaker)
        for (let i = result.tags.length - 1; i >= 0; i--) {
            const tag = result.tags[i].trim().toLowerCase();
            
            // Handle multi-part speaker tags like "speaker:npc:test_npc_back"
            if (tag.startsWith('speaker:')) {
                const parts = tag.split(':');
                
                if (parts.length === 2) {
                    // Simple speaker tag: speaker:player or speaker:npc
                    const speaker = parts[1];
                    if (speaker === 'player') return 'player';
                    if (speaker === 'npc') return this.npc.id; // Default NPC
                } else if (parts.length === 3) {
                    // Specific character tag: speaker:npc:character_id
                    const characterId = parts[2];
                    return this.characters[characterId] ? characterId : this.npc.id;
                } else if (parts.length > 3) {
                    // Handle IDs with colons like speaker:npc:test_npc_back
                    const characterId = parts.slice(2).join(':');
                    return this.characters[characterId] ? characterId : this.npc.id;
                }
            }
            
            // Fallback for non-speaker: tags
            if (tag === 'player') return 'player';
            if (tag === 'npc') return this.npc.id;
        }
        
        // No speaker tag found - default to main NPC
        return this.npc.id;
    }
    
    /**
     * PHASE 1: Parse a dialogue line for speaker prefix format
     * 
     * Validates that dialogue text is not empty (ignores "Speaker: " lines)
     * Case-insensitive speaker IDs ("Player:", "player:", "PLAYER:" all work)
     * First colon is delimiter ("Speaker: Text: with: colons" → speaker="Speaker", text="Text: with: colons")
     * Rejects prefixes where speaker ID doesn't exist in character index
     * Handles Narrator[character_id]: syntax for narrator with character portrait
     * 
     * @param {string} line - Dialogue line to parse
     * @returns {Object|null} Object with {speaker, text, isNarrator, narratorCharacter} or null if no prefix
     */
    parseDialogueLine(line) {
        if (!line || typeof line !== 'string') {
            return null;
        }
        
        line = line.trim();
        if (!line) {
            return null;
        }
        
        // Check for Narrator[character]: pattern first (highest priority)
        const narratorMatch = line.match(/^Narrator\s*\[\s*([^\]]*)\s*\]\s*:\s*(.+)$/i);
        if (narratorMatch) {
            const characterId = narratorMatch[1].trim();
            const text = narratorMatch[2].trim();
            
            // Must have non-empty text
            if (!text) {
                return null;
            }
            
            // Narrator[none]: no character, the background alone
            if (characterId.toLowerCase() === 'none') {
                return { speaker: 'narrator', text, isNarrator: true, narratorCharacter: 'none' };
            }

            // If character ID is provided, validate it exists
            if (characterId && !this.characters[characterId]) {
                console.warn(`⚠️ parseDialogueLine: Unknown character in Narrator[${characterId}], treating as unprefixed`);
                return null;
            }
            
            return {
                speaker: 'narrator',
                text: text,
                isNarrator: true,
                narratorCharacter: characterId || null
            };
        }
        
        // Check for basic Narrator: pattern
        const basicNarratorMatch = line.match(/^Narrator\s*:\s*(.+)$/i);
        if (basicNarratorMatch) {
            const text = basicNarratorMatch[1].trim();
            
            // Must have non-empty text
            if (!text) {
                return null;
            }
            
            return {
                speaker: 'narrator',
                text: text,
                isNarrator: true,
                narratorCharacter: null
            };
        }
        
        // Check for regular Speaker: pattern
        const colonIndex = line.indexOf(':');
        if (colonIndex === -1) {
            // No colon - not a prefixed line
            return null;
        }
        
        const speakerId = line.substring(0, colonIndex).trim();
        const text = line.substring(colonIndex + 1).trim();
        
        // Speaker ID must not be empty
        if (!speakerId) {
            return null;
        }
        
        // Text must not be empty (reject lines like "Speaker: ")
        if (!text) {
            return null;
        }
        
        // Validate speaker exists in characters
        const normalizedSpeaker = this.normalizeSpeakerId(speakerId);
        if (!normalizedSpeaker) {
            // Speaker not found - treat as unprefixed line
            return null;
        }
        
        return {
            speaker: normalizedSpeaker,
            text: text,
            isNarrator: false,
            narratorCharacter: null
        };
    }
    
    /**
     * Options for processGameActionTags: this conversation's NPC and its engine, so a
     * social tag (#influence, #report, 00 S5) is attributed without relying on
     * window.currentConversationNPCId (P0-R R-04). Only the social tag path reads
     * them; non-social tags behave exactly as before.
     */
    _tagOptions() {
        const opts = { npcId: this.npcId || this.npc?.id || null, engine: this.inkEngine?.story ? this.inkEngine : null };
        // Only the #quest tag reads it: the chat's close, which cancels a hand-over popup with no answer
        const closedSignal = this._closeSignal?.();
        if (closedSignal) opts.closedSignal = closedSignal;
        // The per-run ledger id, so an #influence / #report tag is deduped under the
        // same run as the pretext externals (00 §8 "Idempotency"). Set only for a
        // social conversation; absent for every other NPC, which reads nothing of it.
        if (this._socialRunId) opts.runId = this._socialRunId;
        return opts;
    }

    /** This chat's close signal (aborted in cleanup), made on first use. */
    _closeSignal() {
        if (!this._closeCtl && typeof AbortController === 'function') this._closeCtl = new AbortController();
        return this._closeCtl ? this._closeCtl.signal : null;
    }

    /** True while a #quest batch of this chat is still running (its hand-in's answer not in yet). */
    _questHeld() {
        return !!this._questHolds && this._questHolds.size > 0;
    }

    /**
     * Hold the suspects of a batch's #quest tags until the batch finishes. While held, nothing this chat settles
     * goes to the server: the story is past a hand-in line with no answer (a reload replays from the click's rest).
     */
    _holdQuestTags(run, tags) {
        const ids = (Array.isArray(tags) ? tags : []).filter(t => tagAction(t) === 'quest').map((t) => {
            const at = String(t).indexOf(':');
            return (at >= 0 ? String(t).slice(at + 1).trim() : '') || this.npcId;
        });
        if (ids.length === 0) return;
        if (!this._questHolds) this._questHolds = new Map();
        const holds = this._questHolds;
        for (const id of ids) holds.set(id, (holds.get(id) || 0) + 1);
        const story = this.inkEngine?.story; // kept: the answer may land after the chat has closed
        const clear = () => {
            for (const id of ids) {
                const n = (holds.get(id) || 0) - 1;
                if (n > 0) holds.set(id, n); else holds.delete(id);
            }
            if (holds.size === 0) this._settleLandedHandIn(ids, story);
        };
        Promise.resolve(run).then(clear, clear);
    }

    /**
     * A hand-in landed and the story has not moved past its #quest line: send that position to the server, so a
     * reload before the thanks are all read still plays them. The next rest replaces it, so they play once.
     */
    _settleLandedHandIn(ids, story) {
        const g = window.gameState?.globalVariables;
        if (!story?.canContinue || !ids.some(id => g?.[`pq_${id}_handed`] === true && !g[`pq_${id}_refused`])) return;
        // Still open: the usual settle, which waits for a reply or a later tag batch
        if (!this._cleanedUp) { this._settle({ sync: true }); return; }
        // A later chat with this person holds the newer position: never save this one over it
        const open = window.MinigameFramework?.currentMinigame;
        if (open?.npcId === this.npcId || open?.currentNPCId === this.npcId) return;
        const stored = npcConversationStateManager.getNPCState?.(this.npcId);
        if (this._left && (stored !== this._left.entry || stored?.settled !== this._left.settled)) return;
        pushDeductionGlobalsToStory(story);
        try {
            npcConversationStateManager.settleNPCState(this.npcId, story, {
                k: this.npc?.lastEnteredKnot, c: this.npc?.currentKnot, x: closedByExit(this.npcId), sync: true
            });
        } catch (e) {
            console.warn(`⚠️ Could not settle ${this.npcId}'s story after the hand-in:`, e.message);
        }
    }

    /**
     * Show a short waiting note in the chat while `promise` is out: after firstMs, then the later text after laterMs.
     * While a popup is open the wait is the player's, not the answer's: the note goes, and both are counted again
     * from the popup's close. It goes when the promise settles.
     * @returns {Promise} the same promise
     */
    _waitNote(promise, { firstMs = 2000, laterMs = 20000 } = {}) {
        const p = Promise.resolve(promise);
        let el = null;
        let done = false;
        let stage = 0;
        const timers = new Set();
        const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); };
        const confirmOpen = () => { try { return window.gameConfirmOpen?.() === true; } catch (e) { return false; } };
        const hide = () => { stage = 0; if (el) { el.remove(); el = null; } };
        const put = (n) => {
            if (this._cleanedUp || n <= stage) return;
            const host = this.ui?.elements?.dialogueBox || this.ui?.elements?.root;
            if (!host || typeof document === 'undefined') return;
            stage = n;
            if (!el) {
                el = document.createElement('div');
                el.className = 'person-chat-wait-note';
                el.setAttribute('role', 'status');
                host.appendChild(el);
            }
            el.textContent = n === 1 ? QUEST_WAIT_NOTE.first : QUEST_WAIT_NOTE.later;
        };
        let from = Date.now();
        const tick = () => {
            if (done) return;
            if (confirmOpen()) {
                from = Date.now();
                hide();
            } else {
                const waited = Date.now() - from;
                if (waited >= laterMs) put(2); else if (waited >= firstMs) put(1);
            }
            later(tick, Math.min(250, firstMs));
        };
        const clear = () => {
            done = true;
            for (const id of timers) clearTimeout(id);
            timers.clear();
            hide();
            this._waitNoteClears?.delete(clear);
        };
        (this._waitNoteClears = this._waitNoteClears || new Set()).add(clear);
        tick();
        p.then(clear, clear);
        return p;
    }

    /**
     * At a reopen: when this NPC's hand-in request went (the yes) and its tag has not finished, wait for it with
     * the note, then copy the answer's globals into the story. Resolves false when the chat closed meanwhile.
     */
    async _awaitQuestAnswerOnReopen() {
        let pending = null;
        try {
            if (window.deductionRuntime?.questHandInSent?.(this.npcId) === true) pending = questTagPending(this.npcId);
        } catch (e) { pending = null; }
        if (!pending) return true;
        console.log(`⏳ ${this.npcId}: a hand-in answer is still out; waiting before the next line`);
        // Held like the chat that sent it: leaving again during the wait must not settle past the hand-in line
        this._holdQuestTags(pending, [`quest:${this.npcId}`]);
        // The portrait holds black until the first line, which is behind this wait: show the background now
        // Background only: the opening may be a scene shot, and the first line brings the person in
        const portrait = this.ui?.portraitRenderer;
        if (portrait) {
            portrait._holdingForContent = false;
            portrait.render?.();
        }
        // Nothing else is on screen yet, so the note comes almost at once
        await this._waitNote(Promise.resolve(pending).catch(() => {}), { firstMs: 200 });
        if (this._cleanedUp) return false;
        this._questTagLine = this._lineSeq; // no line of the answer shown yet (quest_reveal reads it)
        pushDeductionGlobalsToStory(this.inkEngine?.story);
        return true;
    }

    /**
     * Begin the per-run influence ledger for a social conversation (00 §8; P4-B).
     * A run is one open conversation: beginRun gives it a fresh turn counter and
     * trackTurns advances that counter on each ChooseChoiceIndex, so pretext_say,
     * pretext_ask and se_influence are idempotent under a reload replay. A chat
     * with a non-social NPC (every m01 to m08 NPC) does nothing here, because no
     * social-influence service is installed for those missions.
     */
    _beginSocialRun() {
        const influence = (typeof window !== 'undefined') ? window.socialInfluence : null;
        const npcId = this.npcId || this.npc?.id || null;
        if (this._socialRunId || !npcId || !influence?.isSocialCharacter?.(npcId) || !this.inkEngine?.story) return;
        this._socialRunId = `chat:${npcId}:${Date.now()}`;
        influence.beginRun?.(this._socialRunId);
        this._undoTrackTurns = influence.trackTurns?.(this.inkEngine, this._socialRunId) || null;
        // se_influence in an ordinary chat (a pretext call binds it through attachPretext)
        if (!this.params?.pretextCallId) {
            try {
                influence.bindInfluenceExternals?.(this.inkEngine, {
                    npcId, characterId: influence.resolveCharacter?.(npcId)?.characterId, channel: 'person', runId: this._socialRunId
                });
            } catch (e) { console.warn('[person-chat] bindInfluenceExternals failed:', e.message); }
        }
    }

    /** End the influence ledger run and unwrap ChooseChoiceIndex. */
    _endSocialRun() {
        const influence = (typeof window !== 'undefined') ? window.socialInfluence : null;
        if (this._undoTrackTurns) { try { this._undoTrackTurns(); } catch (e) { /* unwrap best-effort */ } this._undoTrackTurns = null; }
        if (influence && this._socialRunId) influence.endRun?.(this._socialRunId);
        this._socialRunId = null;
        if (this._pretext?.teardown) { try { this._pretext.teardown(); } catch (e) { /* ignore */ } this._pretext = null; }
    }

    /**
     * PHASE 1: Normalize speaker ID for consistent lookup
     * 
     * Converts raw speaker ID to canonical form and validates existence
     * Returns null if speaker ID doesn't exist in character index
     * 
     * @param {string} speakerId - Raw speaker ID from dialogue line
     * @returns {string|null} Normalized speaker ID or null if invalid
     */
    normalizeSpeakerId(speakerId) {
        if (!speakerId || typeof speakerId !== 'string') {
            return null;
        }
        
        const normalized = speakerId.toLowerCase().trim();
        
        if (!normalized) {
            return null;
        }
        
        // Handle special cases
        if (normalized === 'player') {
            return this.characters['player'] ? 'player' : null;
        }
        
        if (normalized === 'npc') {
            return this.npc.id;
        }
        
        // Look up by ID or displayName (case-insensitive). NPCManager.resolveSpeakerId
        // does the same scan; when two characters share a display name, the tie goes to
        // this conversation's own NPC (e.g. m05 patricia_morgan vs patricia_phone).
        const resolveSpeakerId = this.npcManager?.constructor?.resolveSpeakerId;
        if (typeof resolveSpeakerId === 'function') {
            const preferOwn = !!this.npc?.id;
            const resolved = resolveSpeakerId(this.characters, speakerId, this.npc?.id, { preferOwn });
            if (resolved) return resolved;
        } else for (const [id, character] of Object.entries(this.characters)) {
            if (id.toLowerCase() === normalized) {
                return id; // Return original casing
            }
            if (id !== 'player' && character.displayName && character.displayName.toLowerCase() === normalized) {
                return id;
            }
        }

        // "You:" is the documented way to write a player-spoken line (see
        // README_ink_best_practices.md), and it is used several hundred times across
        // the shipped scenarios. Without this alias the prefix fails to resolve, the
        // line is treated as unprefixed, and the literal text "You: ..." gets appended
        // to whichever NPC spoke last — i.e. the player's words appear inside the NPC's
        // speech bubble. Resolved AFTER the exact id/displayName scan so an NPC
        // genuinely named "You" would still win.
        if (normalized === 'you') {
            return this.characters['player'] ? 'player' : null;
        }

        // Not found
        return null;
    }
    
    /**
     * PHASE 4.5: Parse a background change line
     * 
     * Background syntax: Background[filename]: optional text after (ignored)
     * Example: "Background[scary-room.png]: The room transforms..."
     * 
     * @param {string} line - Dialogue line to parse
     * @returns {string|null} Background filename if valid, null otherwise
     */
    parseBackgroundLine(line) {
        if (!line || typeof line !== 'string') {
            return null;
        }
        
        line = line.trim();
        if (!line) {
            return null;
        }
        
        // Match Background[filename]: optional text pattern
        const bgMatch = line.match(/^Background\s*\[\s*([^\]]+)\s*\]\s*(?::\s*(.*))?$/i);
        if (!bgMatch) {
            return null;
        }
        
        const filename = bgMatch[1].trim();
        
        // Background filename must not be empty
        if (!filename) {
            return null;
        }
        
        console.log(`🎨 PHASE 4.5: Parsed background change to: ${filename}`);
        return filename;
    }
    
    /**
     * The end-of-mission check for a choice tagged #ending_check inside its brackets, asked
     * before the choice is taken (chat-helpers.js confirmEndingBeforeChoice). Returns true when
     * it has taken over the click: the question is up (or already was), and handleChoice is
     * called again only on "End the mission now". "Keep going" takes nothing, so ink does not
     * move and the same choices stay on screen. Returns false when there is nothing to ask.
     */
    _askEndingBeforeChoice(choiceIndex) {
        if (this._endingAsking) {
            // The question is up: point the player back at it rather than eat the click silently.
            // If it is gone without an answer (isAsking clears a lost overlay), drop the stale
            // flag and ask again, so no click can be swallowed for good (m10 blind part 3).
            if (window.endingCheck?.isAsking?.()) {
                window.endingCheck.nudge?.();
                return true;
            }
            this._endingAsking = false;
        }
        const asked = this.lastResult?.choices?.[choiceIndex];
        if (!choiceAsksEnding(asked?.tags)) return false;
        if (!window.endingCheck?.needsAnswer?.()) {
            // Nothing to ask: the choice goes ahead, so the ending is committed (hostiles stand
            // down) before ink moves. The tag is choice-only, so processGameActionTags never sees it.
            // An early ask (#ending_check:early) is not the ending: nothing is committed.
            if (!choiceAsksEndingEarly(asked?.tags)) window.endingCheck?.commitIfNoQuestion?.('choice');
            return false;
        }
        this._endingAsking = true;
        // The menu is held (hidden, inert) while the question is up, and comes back as it was on
        // "Keep going": nothing was taken, so no line is replayed (R2-m5).
        this._holdChoicesWhileAsking?.(true);
        const lastResult = this.lastResult;
        confirmEndingBeforeChoice(asked.tags, undefined, (this._endingVisit ||= new Set())).then((endNow) => {
            this._endingAsking = false;
            this._holdChoicesWhileAsking?.(false);
            // The chat closed, or moved on, while the question was up
            if (!endNow || !this.conversation || this.lastResult !== lastResult) return;
            this.handleChoice(choiceIndex, { endingAnswered: true });
        }).catch((e) => {
            this._endingAsking = false;
            this._holdChoicesWhileAsking?.(false);
            console.error('❌ Ending check before a choice failed:', e);
        });
        return true;
    }

    /**
     * Topic clues' Ask about menu (plan B 5.2): loaded on first use, so scenarios without it never fetch it.
     * The ink story never moves: Back at Who re-renders the hub this chat already has.
     */
    async _openAskMenu() {
        if (this._askOpening) return;
        this._askOpening = true;
        try {
            if (!this._askMenu) {
                const { ChatAskMenu } = await import('../helpers/ask-chat.js');
                const box = () => this.ui?.elements?.choicesContainer;
                this._askMenu = new ChatAskMenu({
                    npcId: this.npcId,
                    channel: 'person',
                    io: {
                        alive: () => !this._cleanedUp && !!this.gameState?.isActive,
                        render: (items) => { this.ui.showChoices(items); const b = box(); if (b) b.dataset.askMenu = '1'; },
                        menuShown: () => box()?.dataset?.askMenu === '1',
                        box: () => box(),
                        peekClass: 'person-chat-casebook-button',
                        restoreHub: () => this.ui.showChoices(this.lastResult?.choices || []),
                        showQuestion: (q) => this.ui.showDialogue(q, 'player', true),
                        hold: (on) => this._holdChoicesWhileAsking(on),
                        showAnswer: (line) => this.ui.showDialogue(line, this.npcId, true),
                        nudge: (t) => this.ui.showChoiceNudge(t),
                        left: (t) => this.ui.showAskLeft(t)
                    }
                });
            }
            if (!this._askMenu.open()) {
                // Nothing to show (the cap was reached since the hub was drawn): say so, stay on the hub
                const { askContextFor } = await import('../helpers/ask-chat.js');
                const { refusalText } = await import('../helpers/choice-gate.js');
                const ctx = askContextFor(this.npcId);
                if (ctx?.capReached) this.ui.showChoiceNudge(refusalText('cap_reached', ctx.gateCtx));
            }
        } catch (e) {
            console.error('❌ Ask about menu failed:', e);
        } finally {
            this._askOpening = false;
        }
    }

    /** Hide and disable the choice buttons while the ending question is up (chat-helpers.js holdChoicesWhileAsking). */
    _holdChoicesWhileAsking(on) {
        holdChoicesWhileAsking(this.ui?.elements?.choicesContainer, on);
    }

    /**
     * Handle choice selection
     * @param {number} choiceIndex - Index of selected choice
     * @param {{endingAnswered?: boolean}} [opts] - the end-of-mission question was answered
     */
    handleChoice(choiceIndex, { endingAnswered = false } = {}) {
        if (!this.conversation || !this.lastResult) return;
        // An open Ask about level owns the buttons (its levels can be longer than the hub): never ink
        if (this._askMenu?.active) { this._askMenu.choose(choiceIndex); return; }
        if (!this.lastResult.choices || choiceIndex >= this.lastResult.choices.length) {
            console.warn(`⚠️ Choice ${choiceIndex} out of range (${this.lastResult.choices?.length ?? 0} available) — ignoring stale click`);
            return;
        }
        // A greyed choice says where to look and runs nothing; `#ask_about` opens the engine's menu (choice-gate.js)
        const gate = this.ui.choiceGateAt?.(choiceIndex);
        if (gate?.hidden) return;
        if (gate?.reason) { if (!gate.inline) this.ui.showChoiceNudge(gate.reason); return; }
        if (gate?.askAbout) { this._openAskMenu(); return; }
        if (!endingAnswered && this._askEndingBeforeChoice?.(choiceIndex)) return;
        // A choice taken in the final debrief chat: noted in memory, saved once the chat moves on (ending-check.js D3)
        try { window.endingCheck?.noteChatChoice?.(this.npcId); } catch (e) { /* timers carry on */ }

        try {
            console.log(`📝 Choice selected: ${choiceIndex}`);
            
            // Get the choice object to check for tags
            const choice = this.lastResult.choices[choiceIndex];
            const choiceText = choice?.text || '';
            
            // Clear choice buttons immediately
            this.ui.hideChoices();

            // The rest this click leaves (revertToSettled compares the settled snapshot's rest)
            this._clickRestId = this._atChoiceRest ? this._restId : null;
            this._atChoiceRest = false;
            this._restUnsettled = false;
            // A want held for that rest (a timed-out tag batch) is moot once the story moves on
            this._settleWanted = null;

            // A choice breaks the shown-line log: a reopen echo can never span it
            rememberPlayerChoice(this.npcId);

            // Make choice in conversation (this also calls continue() internally)
            const result = this.conversation.makeChoice(choiceIndex);
            
            // Sync global variables from story to window.gameState after choice
            // This ensures variable changes (like player_joined_organization) are captured
            if (this.inkEngine && this.inkEngine.story) {
                const changed = npcConversationStateManager.syncGlobalVariablesFromStory(this.inkEngine.story);
                if (changed.length > 0) {
                    console.log(`🌐 Synced ${changed.length} global variable(s) after choice:`, changed);
                    // Broadcast changes to other loaded stories
                    changed.forEach(({ name, value }) => {
                        npcConversationStateManager.broadcastGlobalVariableChange(name, value, this.npcId);
                    });
                }
            }
            
            // Save state immediately after making a choice
            // This ensures variables (favour, items earned, etc.) are persisted
            if (this.inkEngine && this.inkEngine.story) {
                npcConversationStateManager.saveNPCState(this.npcId, this.inkEngine.story);
            }
            
            // First, display the player's choice as dialogue
            if (choiceText) {
                this.ui.showDialogue(choiceText, 'player');
            }
            
            // Check if the story output contains the exit_conversation tag
            // This tag appears in the story response AFTER making the choice
            const shouldExit = result?.tags?.some(tag => tag.includes('exit_conversation'));
            
            // If this was an exit choice, show the NPC's response then close.
            // displayAccumulatedDialogue (via displayDialogueBlocksSequentially) detects
            // the exit_conversation tag and calls complete(true) after showing the text.
            if (shouldExit) {
                console.log('🚪 Exit conversation tag detected - showing response then closing minigame');
                this._deferReply(result);
                return;
            }
            
            // Normal dialogue flow: display the result (dialogue blocks) after a small delay
            console.log(`🎯 After choice: scheduling displayAccumulatedDialogue with result.text length: ${result?.text?.length || 0}`);
            this._deferReply(result);

        } catch (error) {
            console.error('❌ Error handling choice:', error);
            this.showError('An error occurred when processing your choice');
        }
    }
    
    /**
     * Show choices: a choice rest. Every site that rests on choices goes through here.
     * @param {Array} choices
     */
    _showChoices(choices) {
        this._skipBlock = false;
        this.ui.showChoices(choices);
        // Past the player's first answer, a further set of choices: the final debrief has begun (ending-check.js D3)
        if (choices?.length) { try { window.endingCheck?.noteChatChoicesShown?.(this.npcId); } catch (e) { /* timers stay held */ } }
        this._choiceRestReached();
    }

    /**
     * Choices are on screen with their lines: a new rest id, and a settle that asks for a sync.
     * @param {{settle?: boolean}} [opts] - settle: false names the rest without settling it
     */
    _choiceRestReached({ settle = true } = {}) {
        const next = npcConversationStateManager.nextRestId;
        this._restId = typeof next === 'function' ? next.call(npcConversationStateManager) : null;
        this._atChoiceRest = true;
        this._restUnsettled = !settle;
        // The line above these choices, for after a reload
        storeRestLine({ gameId: window.breakEscapeConfig?.gameId, npcId: this.npcId,
            line: getRememberedNpcLine(this.npcId), choices: this.inkEngine?.story?.currentChoices });
        if (settle) this._settle({ sync: true });
    }

    /**
     * Ask for a settled snapshot of this NPC's story (PLAN section 2). Called only where every
     * line read is on screen. Held while a tag batch is running or a reply is waiting to show:
     * the last batch to finish runs it (_trackTags), or the next settle site does.
     * @param {{sync?: boolean}} [opts] - ask state-sync to send it soon
     */
    _settle({ sync = false } = {}) {
        if (!this.inkEngine?.story) return;
        const rest = this._atChoiceRest ? this._restId : null;
        if (this._tagsInFlight > 0 || this._pendingReply) {
            this._settleWanted = { sync: !!(this._settleWanted?.sync || sync), rest };
            return;
        }
        this._settleNow({ sync: !!(this._settleWanted?.sync || sync), rest });
    }

    /** Store the snapshot now (the checks are the caller's). */
    _settleNow({ sync = false, rest = null } = {}) {
        this._settleWanted = null;
        const mgr = npcConversationStateManager;
        if (typeof mgr.settleNPCState !== 'function' || !this.inkEngine?.story) return;
        try {
            mgr.settleNPCState(this.npcId, this.inkEngine.story, {
                k: this.npc?.lastEnteredKnot,
                c: this.npc?.currentKnot,
                x: closedByExit(this.npcId),
                rest: Number.isInteger(rest) ? rest : undefined,
                sync
            });
        } catch (e) {
            console.warn(`⚠️ Could not settle ${this.npcId}'s story:`, e.message);
        }
    }

    /** Wake whoever waits for the running tag batches to finish (_closeAfterTags). */
    _wakeTagWaiters() {
        const waiters = this._tagWaiters;
        this._tagWaiters = null;
        if (waiters) waiters.forEach(fn => fn());
    }

    /**
     * A spent one-shot NPC's answer to a re-talk (scenario `spentBarks` / `spentBark`, see spentBarkFor): hand it
     * to the bark system, which holds it while this chat is open and shows it once the chat has
     * closed, voiced for a voiced person like an event bark. Once per chat.
     * @returns {boolean} true when a bark was sent
     */
    _sayBarkAfterClose() {
        if (this._spentBarkSent) return false;
        const text = spentBarkFor(this.npc, (c) => safeEvaluateCondition(c, {}));
        const barks = window.barkSystem || window.npcManager?.barkSystem;
        if (!text || typeof barks?.showBark !== 'function') return false;
        this._spentBarkSent = true;
        const npcId = this.npc.id;
        barks.showBark({
            npcId: this.npc.id,
            npcName: this.npc.displayName,
            message: text,
            avatar: this.npc.avatar,
            useTTS: this.npc?.npcType === 'person' && !!this.npc?.voice,
            // A held bark can come due after the NPC was knocked out; event barks drop then too.
            stillValid: () => !window.npcHostileSystem?.isNPCKO?.(npcId),
        });
        return true;
    }

    /**
     * Close the chat from a path that has nothing left to show (a silent exit step, a spent
     * one-shot reopen): let the step's own tag run finish, send the settled snapshot with
     * sync (cleanup would skip it while tags are in flight, and the server would keep the
     * pre-click rest), then complete. With no tag running it closes in the same tick. Waits
     * for the session-resume overlay the way scheduleDialogueAdvance does.
     */
    _closeAfterTags() {
        if (this._closingAfterTags) return;
        this._closingAfterTags = true;
        const finish = () => {
            if (this._cleanedUp) return;
            if (this.inkEngine?.story) {
                this._settleNow({ sync: true, rest: this._atChoiceRest ? this._restId : null });
            }
            onSessionOverlayClosed(() => { if (!this._cleanedUp) this.complete(true); });
        };
        if (this._tagsInFlight > 0) {
            (this._tagWaiters = this._tagWaiters || []).push(finish);
        } else {
            finish();
        }
    }

    /**
     * Count a processGameActionTags batch until it finishes (resolved or rejected). Any batch
     * also stops counting after 15 s (a hung network tag, slow or fast, must not hold settles
     * for the rest of the chat), leaving the settle wanted for a late finish of the batch or
     * the next rest; one with #ending_check never times out (it waits for the player). When
     * the count reaches zero a held settle runs, but only while the chat is open, no reply is
     * pending, no step is being shown and the chat is still at the rest it was wanted for: a
     * batch can finish after a later click, and the story is then past lines not yet on screen.
     * @param {*} run - what processGameActionTags returned
     * @param {Array<string>} tags - the batch
     * @returns {*} run, unchanged
     */
    _trackTags(run, tags) {
        if (!run || typeof run.then !== 'function') return run;
        const generation = this._tagGeneration;
        // (|| 0: a minigame built without the constructor, as the tests do, must still count)
        this._tagsInFlight = (this._tagsInFlight || 0) + 1;
        let released = false;
        let timedOut = false;
        let timer = null;
        const trySettle = () => {
            const w = this._settleWanted;
            // (the wanted rest must still be the current one: a late finish after a click
            // would otherwise store a later story under the old rest id)
            if (this._tagsInFlight === 0 && w && !this._cleanedUp && !(this._questHeld?.() === true) &&
                !this._displayInFlight && !this._pendingReply &&
                w.rest === (this._atChoiceRest ? this._restId : null)) {
                this._settleNow(w);
            }
        };
        const release = (why) => {
            if (released) {
                // A batch that already timed out finished after all: the rest it deferred is
                // still wanted, so settle it under the same guards
                if (why === 'done' && timedOut && generation === this._tagGeneration) trySettle();
                return;
            }
            released = true;
            if (timer) clearTimeout(timer);
            if (generation !== this._tagGeneration) return;
            this._tagsInFlight = Math.max(0, this._tagsInFlight - 1);
            if (this._tagsInFlight === 0) this._wakeTagWaiters();
            if (why === 'timeout') {
                timedOut = true;
                console.warn(`⚠️ ${this.npcId}: a tag batch took over 15 s; a late finish or the next rest settles`);
                return;
            }
            trySettle();
        };
        const list = Array.isArray(tags) ? tags : [];
        // before release's handler below, so the hold is gone when a finished batch settles
        this._holdQuestTags?.(run, list);
        const asksEnding = list.some(t => tagAction(t) === 'ending_check');
        if (!asksEnding) {
            // (_slowTagTimeoutMs: tests that chain several replies behind one held give)
            timer = setTimeout(() => release('timeout'), this._slowTagTimeoutMs || 15000);
        }
        Promise.resolve(run).then(() => release('done'), () => release('done'));
        return run;
    }

    /**
     * Mark the story this chat settles: only its global changes go into the click delta `d`
     * (npc-conversation-state.js _recordDelta), not those of a bark or phone story with the same id.
     */
    _markSettlingStory() {
        const story = this.inkEngine?.story;
        if (story) story.__beSettles = true;
    }

    /**
     * Rebuild the story after a seeded position failed its real load (restoreNPCState
     * returned 'load-failed'): the one shared rebind. The same inline story JSON (no fetch),
     * so the externals, items listener and global observer are bound afresh.
     * @returns {Promise<boolean>} whether the story loaded
     */
    async _rebuildStory() {
        const conv = this.conversation;
        if (!conv) return false;
        if (window.eventDispatcher && conv._itemsChangedListener) {
            window.eventDispatcher.off('npc_items_changed', conv._itemsChangedListener);
            conv._itemsChangedListener = null;
        }
        this._endSocialRun();
        const ok = await conv.loadStory(conv.storyJson);
        this._markSettlingStory();
        this._beginSocialRun();
        return ok;
    }

    /**
     * The first restore of a position seeded from the server (PLAN section 6): its exit flag
     * (before the closedByExit check), its knots for a pending-knot check, and the line it
     * rested on, the context for the first display (seededContextLine; the compiled story
     * tells it which untagged lines are the player's own choice text).
     */
    _applySeededRestore() {
        const seeded = npcConversationStateManager.consumeSeededRestore?.(this.npcId);
        if (!seeded) return;
        if (seeded.x === true) markClosedByExit(this.npcId);
        const npc = this.npc;
        if (npc && npc.lastEnteredKnot === undefined && typeof seeded.k === 'string') {
            npc.lastEnteredKnot = seeded.k;
            // A knot a mapping set before the reload, unless something has moved it since
            // (homeKnot: the scenario's own, kept by registerNPC; the client's scenario copy lists no room NPCs)
            const unmoved = npc.homeKnot !== undefined && (npc.currentKnot || 'start') === npc.homeKnot;
            if (typeof seeded.c === 'string' && unmoved) {
                npc.currentKnot = seeded.c;
            }
        }
        const story = this.inkEngine?.story;
        const state = story?.state;
        this._seededContext = state ? { text: state.currentText, tags: state.currentTags || [],
            parseLine: line => this.parseDialogueLine(line),
            speakerFromTags: tags => this.determineSpeaker({ text: '', tags }),
            isChoiceEcho: choiceEchoMatcher(() => story.__beSource) } : null;
    }

    /**
     * Show a choice's reply after the usual 1.5 s (or on the next click), keeping its
     * state tags safe meanwhile.
     *
     * handleChoice has already saved the story past this reply, but the reply's tags
     * only run when displayAccumulatedDialogue does. A close (Esc, x, a scene change)
     * or a page reload in that gap lost them (R8 m3: the m09 hatch bin choice) while
     * the saved position said they had run. cleanup() and a pagehide now flush the
     * reply's state tags (_flushPendingReply). We flush on close/hide rather than
     * applying tags at choice time because normal play must not change: #hostile,
     * #give_item and the like still land when their line appears, not 1.5 s before it
     * (and #exit_conversation keeps its show-then-close handling). A hard reload is
     * covered by a beforeunload / pagehide flush, which runs ahead of state-sync's own
     * pagehide sync so the globals it sends include the flushed tags. Server writes
     * that need a round trip (give_item) are best-effort there.
     * @param {Object} result - the makeChoice() result holding the reply and its tags
     */
    _deferReply(result) {
        this._pendingReply = result;
        if (this._cleanedUp) {
            // Already closed (an #end_conversation ended the chat inside makeChoice):
            // nothing will display this reply, so apply its state tags now and stop.
            this._flushPendingReply();
            return;
        }
        if (!this._onPageHide) {
            this._onPageHide = () => this._flushPendingReply({ keepPending: true });
            // beforeunload as well as pagehide: state-sync's own pagehide listener
            // (state-sync.js start()) is registered first and runs first, and its
            // keepalive request sends the globals as they are at that moment. Found in
            // the browser: a pagehide-only flush ran after it and the tags never
            // reached the server. beforeunload fires earlier in the same unload.
            window.addEventListener('beforeunload', this._onPageHide);
            window.addEventListener('pagehide', this._onPageHide);
        }
        const showReply = () => {
            this._pendingReply = null;
            this._dropPageHideHook();
            this.displayAccumulatedDialogue(result);
        };
        showReply.isLineAdvance = true; // Skip all may run it (skipToNextChoice)
        showReply.timedInTap = true; // the player wrote the echoed choice: the pause stays timed in tap mode (a press skips it)
        this.scheduleDialogueAdvance(showReply, 1500);
    }

    /**
     * Closed while a reply's lines were still being shown. The ink often has one more
     * step that is only tags (`line / #set_global:x:true / #exit_conversation / -> DONE`),
     * which the display would read after the last line. Run it now, once, so a close at
     * the reply keeps its tags and the save that follows is past them. Only a tags-only
     * (or ended) step counts: a step with text or choices belongs to a line the player
     * has not reached, so the story is put back exactly as it was.
     */
    _flushTrailingTags() {
        const shown = this._displayInFlight;
        this._displayInFlight = null;
        // Skip all read the step ahead and holds it behind the last line: run its tags now, once
        const held = this._heldStep;
        this._heldStep = null;
        if (held) {
            if ((held.tags || []).some(t => String(t).includes('exit_conversation'))) markClosedByExit(this.npcId);
            if (held.tags && held.tags.length > 0) {
                this._pendingReply = { tags: held.tags };
                this._flushPendingReply();
            }
            return;
        }
        if (!shown || shown.hasEnded || (shown.choices && shown.choices.length > 0)) return;
        if ((shown.tags || []).some(t => String(t).includes('exit_conversation'))) return;
        const story = this.conversation?.engine?.story;
        if (!story || !story.canContinue || story.currentChoices?.length > 0) return;
        let saved;
        try {
            // Look ahead with the global observer detached and the story put back after,
            // so a `~ g = g + 1` in a step the player never reached writes nothing to
            // gameState and fires no event. Only a tags-only step is then run for real.
            saved = story.state.ToJson();
            const vs = story.variablesState;
            const hadOwn = Object.prototype.hasOwnProperty.call(vs, 'variableChangedEvent');
            const observer = hadOwn ? vs.variableChangedEvent : undefined;
            let probe;
            vs.variableChangedEvent = null;
            try {
                // Effectful externals (se_influence, pretext_*) are stubbed for the look-ahead
                // too: they run for real at the step the player reaches, not before.
                probe = this.conversation.engine.withEffectfulExternalsStubbed(
                    () => this.conversation.engine.continue());
            } finally {
                story.state.LoadJson(saved);
                if (hadOwn) vs.variableChangedEvent = observer;
                else delete vs.variableChangedEvent;
            }
            const tagsOnly = probe && !(probe.text && probe.text.trim()) && !(probe.choices && probe.choices.length > 0);
            if (!tagsOnly) return;
            // #ending_check pops a confirm dialog and "Keep going" skips the rest of its
            // tags: it cannot be answered during teardown, so that step stays unread.
            if ((probe.tags || []).some(t => tagAction(t) === 'ending_check')) return;
            const step = this.conversation.continue();
            if (step && (step.tags || []).some(t => String(t).includes('exit_conversation'))) markClosedByExit(this.npcId);
            if (step && step.tags && step.tags.length > 0) {
                this._pendingReply = { tags: step.tags };
                this._flushPendingReply();
            }
        } catch (error) {
            console.error('❌ Error flushing trailing tags:', error);
            if (saved) { try { story.state.LoadJson(saved); } catch (e) { /* keep the story as it is */ } }
        }
    }

    /** Stop listening for the page going away (the reply has shown, or the chat closed). */
    _dropPageHideHook() {
        if (!this._onPageHide) return;
        window.removeEventListener('beforeunload', this._onPageHide);
        window.removeEventListener('pagehide', this._onPageHide);
        this._onPageHide = null;
    }

    /**
     * Apply the pending reply's state tags once. Presentation tags (portrait, lighting,
     * exit) are left to the display path. With keepPending (pagehide, which may be a
     * bfcache stash rather than a close) the reply still displays later, minus the
     * tags already applied; otherwise (cleanup) the reply is dropped and its timer cleared.
     * @param {{keepPending?: boolean}} [opts]
     */
    _flushPendingReply({ keepPending = false } = {}) {
        const reply = this._pendingReply;
        if (!keepPending) {
            this._pendingReply = null;
            if (this.autoAdvanceTimer) {
                clearTimeout(this.autoAdvanceTimer);
                this.autoAdvanceTimer = null;
            }
            this.pendingContinueCallback = null;
        }
        // Closed during the reply delay after a goodbye: the farewell is never displayed, so
        // mark the exit here or the next visit would take its hub greeting for an echo.
        // (Not on pagehide: the reply may still display.)
        if (reply && !keepPending && (reply.tags || []).some(isExitTag)) markClosedByExit(this.npcId);
        if (!reply || reply._stateTagsApplied) return;
        const { state } = splitReplyTags(reply.tags);
        // A debrief gate (#ending_check) asks the player to confirm and, on "Keep going",
        // drops the tags after it. It cannot be asked while closing, so none of them run
        // here (and the display path keeps them, should the chat go on).
        if (state.some(t => tagAction(t) === 'ending_check')) {
            // Closed with that reply unshown: the in-memory story is past the click and the
            // ending is lost. Cleanup puts it back to the rest the click was made from, after
            // its own save (revertToSettled, PLAN section 2)
            if (!keepPending && this._cleanedUp) this._revertAfterCleanupSave = true;
            return;
        }
        reply._stateTagsApplied = true;
        if (state.length === 0) return;
        console.log('🏷️ Flushing pending reply state tags:', state);
        // processGameActionTags reads the NPC from this global (give_item, hostile...)
        const prevNpcId = window.currentConversationNPCId;
        window.currentConversationNPCId = this.npcId;
        // Order differs from the display path, which runs the tags in ink order in one
        // call. processGameActionTags awaits a server round trip on give_item /
        // remove_npc and runs the tags after it a tick later, and on a reload that tick
        // may never come (found in the browser: cage_bin set, bin_chosen lost). So the
        // tags that never wait run first, in one call that finishes synchronously.
        const { slow, fast } = partitionSlowTags(state);
        const run = (batch) => {
            // give_item / remove_npc read the NPC from this global, and cleanup() nulls
            // it while an earlier tag is still awaiting; set it again for every call
            window.currentConversationNPCId = this.npcId;
            const done = this._trackTags(processGameActionTags(batch, this.ui, this._tagOptions()), batch);
            pushSetGlobalsToStory(batch, this.inkEngine?.story);
            return done;
        };
        const onError = err => console.error('❌ Error flushing pending reply tags:', err);
        try {
            if (fast.length > 0) Promise.resolve(run(fast)).catch(onError);
        } catch (err) { onError(err); }
        window.currentConversationNPCId = prevNpcId;
        // Slow tags one at a time: each one's NPC context is set just before its own
        // call, and two give_items never overlap (the SQLite busy case chat-helpers avoids)
        let chain = Promise.resolve();
        for (const tag of slow) {
            chain = chain.then(() => run([tag])).catch(onError);
        }
        if (slow.length > 0) {
            chain.then(() => {
                // Leave the global as the close left it
                if (this._cleanedUp && window.currentConversationNPCId === this.npcId) {
                    window.currentConversationNPCId = null;
                }
            });
        }
    }

    /**
     * True when these tags queued a minigame that waits for its line to be shown
     * (#trigger_minigame, #clone_keycard: systems/ink-minigame-launch.js). A tag that failed
     * (no cloner, an unknown type) queued nothing, and the conversation carries on as usual.
     * @param {Array<string>} tags
     */
    _inkLaunchWaiting(tags) {
        const launcher = window.inkMinigameLaunch;
        if (!launcher || !tags || tags.length === 0) return false;
        const isDeferred = launcher.isDeferredTag || launcher.isTriggerTag;
        if (!tags.some(t => isDeferred(t))) return false;
        return typeof launcher.hasPending === 'function' ? launcher.hasPending() : true;
    }

    /**
     * Run `fn` (which calls conversation.continue()) once any pending #verdict answer is
     * in the story. Runs at once, synchronously, when nothing is pending. Skipped if the
     * minigame closed during the wait.
     */
    _continueAfterVerdict(fn) {
        if (!this._verdictWait) return fn();
        const wait = this._verdictWait;
        this._verdictWait = null;
        return wait.then(() => { if (!this._cleanedUp) return fn(); }).catch((err) => {
            console.error('[person-chat] continue after #verdict failed:', err);
        });
    }

    /**
     * Display accumulated dialogue by splitting into individual speaker blocks
     * @param {Object} result - Result with potentially multiple lines and tags
     */
    displayAccumulatedDialogue(result) {
        // PHASE 0: State locking to prevent race conditions during rapid dialogue advancement
        if (this.isProcessingDialogue) {
            console.log('⏳ Already processing dialogue, ignoring call');
            return;
        }
        this.isProcessingDialogue = true;
        // Remembered only for a call that is not ignored, with its tags (reopen echo test)
        rememberShownText(this.npcId, result?.text, result?.tags);
        // The _lineSeq the #quest line will have when shown: quest_reveal reads it to tell whether the
        // player saw anything after it before closing
        if (result?.tags?.some(t => /^\s*quest\s*(:|$)/.test(t))) {
            this._questTagLine = this._lineSeq + (result.text?.trim() ? 1 : 0);
        }
        // Skip all stops on a step that hands something over or opens something: its lines are
        // shown, voiced and paced as if reached by hand
        if (this._skipBlock && hasSkipStopTag(result?.tags)) this._skipBlock = false;
        
        try {
            // Process any game action tags (give_item, unlock_door, exit_conversation, etc.) FIRST
            // This ensures tags are processed even if there's no visible text
            if (result.tags && result.tags.length > 0) {
                console.log('🏷️ Processing action tags from accumulated dialogue:', result.tags);
                // State tags already flushed by _flushPendingReply must not run twice
                // Tags that never wait run first, in ink order, in one call that finishes
                // synchronously; give_item / remove_npc (a server round trip each) follow,
                // in ink order. A reload during that round trip used to lose every tag
                // listed after the give_item (R10 m2). No scenario relies on a give_item
                // landing before a later tag in the same reply (checked against every
                // item_picked_up mapping that reads a global).
                const { fast, slow } = partitionSlowTags(
                    result._stateTagsApplied ? splitReplyTags(result.tags).presentation : result.tags);
                if (fast.length > 0) {
                    const run = this._trackTags(processGameActionTags(fast, this.ui, this._tagOptions()), fast);
                    // Person-chat holds toasts until close; this flush is a no-op while the chat is open
                    Promise.resolve(run).then(() => { if (!this._cleanedUp) window.flushHeldNotifications?.(); }, () => {});
                    // A #verdict's answer must be in the story before the next line is read (the call beat)
                    if (fast.some(isVerdictTag)) {
                        const wait = Promise.resolve(run).catch(() => {});
                        // a hand-in (#quest) says it is waiting after about 2 s; other server tags wait as before
                        const held = fast.some(t => /^\s*quest\s*(:|$)/i.test(t)) && this._waitNote ? this._waitNote(wait) : wait;
                        this._verdictWait = held.then(() => pushDeductionGlobalsToStory(this.inkEngine?.story));
                    }
                }
                pushSetGlobalsToStory(fast, this.inkEngine?.story);
                if (slow.length > 0) this._trackTags(processGameActionTags(slow, this.ui, this._tagOptions()), slow);
                
                // Check for exit_conversation tag
                const shouldExit = result.tags.some(tag => tag.includes('exit_conversation'));
                if (shouldExit && (!result.text || !result.text.trim())) {
                    // No text — just the exit tag. Close immediately.
                    console.log('🚪 Exit conversation tag with no text — closing minigame');
                    if (this.inkEngine && this.inkEngine.story) {
                        npcConversationStateManager.saveNPCState(this.npcId, this.inkEngine.story);
                    }
                    // Nothing on screen to read, so no hold (and no click-through wait on an empty chat).
                    // The step's tags may still be running: the settle goes out once they finish.
                    this._closeAfterTags();
                    return;
                }
                // If there IS text alongside the exit tag, fall through to display it.
                // displayDialogueBlocksSequentially will detect the tag and close after showing the text.

                // #trigger_minigame or #clone_keycard with no text of its own: open it now
                // (with text, it opens once the blocks have been shown:
                // displayDialogueBlocksSequentially)
                if (!shouldExit && this._inkLaunchWaiting(result.tags) && (!result.text || !result.text.trim())) {
                    if (this.inkEngine && this.inkEngine.story) {
                        npcConversationStateManager.saveNPCState(this.npcId, this.inkEngine.story);
                        this._settle({ sync: true });
                    }
                    this.scheduleDialogueAdvance(() => { window.inkMinigameLaunch?.flush(); }, 300);
                    return;
                }
            }
            
            if (!result.text) {
                // No text content to display
                if (result.hasEnded) {
                    // Story ended - save state and show message
                    if (this.inkEngine && this.inkEngine.story) {
                        npcConversationStateManager.saveNPCState(this.npcId, this.inkEngine.story);
                        this._settle({ sync: true });
                    }
                    this.showConversationOverMessage(END_PROMPT);
                    console.log('🏁 Story has reached an end point');
                } else if (result.canContinue) {
                    // No text but more content available - get next line
                    console.log('📖 No text in result, getting next line...');
                    this._continueAfterVerdict(() => {
                        const nextLine = this.conversation.continue();
                        this.lastResult = nextLine;
                        this.displayAccumulatedDialogue(nextLine);
                    });
                } else if (result.choices && result.choices.length > 0) {
                    // Choices available with no preceding text (e.g. a conditional that
                    // produced an empty string on first visit, like {hub > 1: ...})
                    console.log(`📋 No text, showing ${result.choices.length} choices`);
                    this._showChoices(result.choices);
                    this.lastResult = result;
                }
                return;
            }
            
            // Split text into lines
            const lines = result.text.split('\n').filter(line => line.trim());
            
            // We have lines and tags - pair them up
            // Each tag corresponds to a line (or group of lines before the next tag)
            if (lines.length === 0) {
                // Text was only whitespace - tags already processed above
                if (result.hasEnded) {
                    // Story ended - save state and show message
                    if (this.inkEngine && this.inkEngine.story) {
                        npcConversationStateManager.saveNPCState(this.npcId, this.inkEngine.story);
                        this._settle({ sync: true });
                    }
                    this.showConversationOverMessage(END_PROMPT);
                    console.log('🏁 Story has reached an end point');
                } else if (result.canContinue) {
                    // No visible text but more content available - get next line
                    console.log('📖 No visible lines, getting next line...');
                    this._continueAfterVerdict(() => {
                        const nextLine = this.conversation.continue();
                        this.lastResult = nextLine;
                        this.displayAccumulatedDialogue(nextLine);
                    });
                } else if (result.choices && result.choices.length > 0) {
                    // Choices available
                    console.log(`📋 No visible lines, showing ${result.choices.length} choices`);
                    this._showChoices(result.choices);
                }
                return;
            }
            
            // Create dialogue blocks: each block is one or more consecutive lines with the same speaker
            // PHASE 0: Pass result object so createDialogueBlocks can use determineSpeaker() for tag-based fallback
            const dialogueBlocks = this.createDialogueBlocks(lines, result.tags, result);
            
            // Display blocks sequentially with delays
            this.displayDialogueBlocksSequentially(dialogueBlocks, result, 0);
        } finally {
            // PHASE 0: Unlock state on all exit paths (including errors)
            this.isProcessingDialogue = false;
        }
    }
    
    /**
     * Create dialogue blocks from lines and speaker tags
     * 
     * PHASE 3: Enhanced to support line prefix format
     * PHASE 4.5: Enhanced to detect and extract background changes
     * - First checks if line is background change (Background[...])
     * - Then tries to parse line prefix format using parseDialogueLine()
     * - Falls back to tag-based grouping if no prefix found
     * - Handles speaker changes mid-dialogue
     * - Groups consecutive lines from same speaker into single block
     * 
     * @param {Array<string>} lines - Text lines
     * @param {Array<string>} tags - Speaker tags (for fallback)
     * @param {Object} result - Result object for tag-based fallback
     * @returns {Array<Object>} Array of {speaker, text, isNarrator, narratorCharacter, backgroundChange} blocks
     */
    createDialogueBlocks(lines, tags, result) {
        const blocks = [];
        let currentSpeaker = null;
        let currentText = '';
        let currentIsNarrator = false;
        let currentNarratorCharacter = null;
        let currentBackgroundChange = null;
        
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            
            // PHASE 4.5: Check for background change first
            const bgChange = this.parseBackgroundLine(line);
            if (bgChange) {
                // Save current block if we have one
                if (currentSpeaker !== null && currentText.trim()) {
                    blocks.push({
                        speaker: currentSpeaker,
                        text: currentText.trim(),
                        isNarrator: currentIsNarrator,
                        narratorCharacter: currentNarratorCharacter,
                        backgroundChange: currentBackgroundChange
                    });
                }
                
                // Create background-only block
                blocks.push({
                    speaker: null,
                    text: '',
                    isNarrator: false,
                    narratorCharacter: null,
                    backgroundChange: bgChange
                });
                
                // Reset for next speaker
                currentSpeaker = null;
                currentText = '';
                currentIsNarrator = false;
                currentNarratorCharacter = null;
                currentBackgroundChange = null;
                continue;
            }
            
            // Try to parse line prefix format
            const parsed = this.parseDialogueLine(line);
            console.log(`🔍 parseDialogueLine("${line.substring(0, 50)}...") =>`, parsed);
            
            if (parsed) {
                // This line has a prefix - speaker changed!
                // First, save current block if we have one
                if (currentSpeaker !== null && currentText.trim()) {
                    blocks.push({
                        speaker: currentSpeaker,
                        text: currentText.trim(),
                        isNarrator: currentIsNarrator,
                        narratorCharacter: currentNarratorCharacter,
                        backgroundChange: currentBackgroundChange
                    });
                }
                
                // Start new block with parsed line
                currentSpeaker = parsed.speaker;
                currentText = parsed.text;
                currentIsNarrator = parsed.isNarrator;
                currentNarratorCharacter = parsed.narratorCharacter;
                currentBackgroundChange = null;
            } else {
                // No prefix - continues current speaker
                if (currentSpeaker === null) {
                    // First line without prefix - use tag-based or default speaker
                    currentSpeaker = this.determineSpeaker(result);
                    currentIsNarrator = false;
                    currentNarratorCharacter = null;
                    currentBackgroundChange = null;
                }
                
                // Add to current text (newline-separated)
                currentText += (currentText ? '\n' : '') + line;
            }
        }
        
        // Don't forget the last block!
        if (currentSpeaker !== null && currentText.trim()) {
            blocks.push({
                speaker: currentSpeaker,
                text: currentText.trim(),
                isNarrator: currentIsNarrator,
                narratorCharacter: currentNarratorCharacter,
                backgroundChange: currentBackgroundChange
            });
        }
        
        console.log(`📝 PHASE 3: createDialogueBlocks created ${blocks.length} blocks from ${lines.length} lines`);
        return blocks;
    }
    
    /**
     * Skip all reached a tag-only stop step after the last spoken line: end the skip, hold the step,
     * and show the last line again so it is voiced and read for its normal time; the block-end path
     * then runs the held step. False when there is no text line to show (the step runs at once).
     */
    _reshowLastLine(blocks, originalResult, step) {
        const bi = blocks.length - 1;
        const block = blocks[bi];
        if (!block || block.backgroundChange || !block.text || !block.text.trim()) return false;
        const lines = block.text.split('\n').filter(l => l.trim());
        if (lines.length === 0) return false;
        this._skipBlock = false;
        this._heldStep = step;
        this.displayDialogueBlocksSequentially(blocks, originalResult, bi, lines.length - 1, lines.slice(0, -1).join('\n'));
        return true;
    }

    /**
     * Display dialogue blocks sequentially
     * @param {Array<Object>} blocks - Array of dialogue blocks
     * @param {Object} originalResult - Original result from Ink
     * @param {number} blockIndex - Current block index
     * @param {number} lineIndex - Current line index within the block (default 0)
     * @param {string} accumulatedText - Text accumulated so far for current speaker
     */
    async displayDialogueBlocksSequentially(blocks, originalResult, blockIndex, lineIndex = 0, accumulatedText = '') {
        // A closed chat never continues: cleanup() has already run the trailing tags once
        // (_flushTrailingTags), so a late continue() here would fire them again.
        if (this._cleanedUp) return;
        // The result whose lines are on screen; cleanup() looks one step past it
        this._displayInFlight = blockIndex >= blocks.length ? null : originalResult;
        // Person-chat holds a toast a line's tag raised until the chat closes, so the player
        // can read it once the portrait is gone. This flush is a no-op while the chat is open.
        if (blockIndex < blocks.length) window.flushHeldNotifications?.();
        if (blockIndex >= blocks.length) {
            // Every line of this step is on screen: settle here (deferred while its tags run)
            // (a held step is not past yet: its branch below settles once its tags have run)
            if (!this._heldStep) this._settle();
            // If a jumpToKnot was deferred while dialogue was in progress, execute it now.
            if (this.pendingKnotJump) {
                const knotName = this.pendingKnotJump;
                this.pendingKnotJump = null;
                console.log(`🎯 Executing deferred knot jump: ${knotName}`);
                this.jumpToKnot(knotName);
                return;
            }

            // #trigger_minigame or #clone_keycard: the line has been read, so open the minigame
            // now. The chat is paused, not ended; a normal close of the minigame reopens it
            // (ink-minigame-launch.js; the card reader through window.pendingConversationReturn).
            if (this._inkLaunchWaiting(originalResult.tags)) {
                console.log('🎮 trigger_minigame / clone_keycard: all blocks shown, opening the minigame');
                if (this.inkEngine && this.inkEngine.story) {
                    npcConversationStateManager.saveNPCState(this.npcId, this.inkEngine.story);
                    this._settle({ sync: true });
                }
                this.scheduleDialogueAdvance(() => { window.inkMinigameLaunch?.flush(); }, 1000);
                return;
            }

            // All blocks displayed. Check for exit_conversation first — NPC said farewell, now close.
            const hasExitTag = originalResult.tags && originalResult.tags.some(t => t.includes('exit_conversation'));
            if (hasExitTag) {
                console.log('🚪 exit_conversation: all blocks shown, closing minigame');
                if (this.inkEngine && this.inkEngine.story) {
                    npcConversationStateManager.saveNPCState(this.npcId, this.inkEngine.story);
                    this._settle({ sync: true });
                }
                this.scheduleDialogueAdvance(() => {
                    this.complete(true);
                }, 1000);
                return;
            }

            // All blocks displayed, check if story has ended or if there are choices
            if (originalResult.hasEnded) {
                // Story ended - save state and show message
                this.scheduleDialogueAdvance(() => {
                    if (this.inkEngine && this.inkEngine.story) {
                        npcConversationStateManager.saveNPCState(this.npcId, this.inkEngine.story);
                        this._settle({ sync: true });
                    }
                    this.showConversationOverMessage(END_PROMPT);
                    console.log('🏁 Story has reached an end point');
                }, 1000);
            } else if (originalResult.choices && originalResult.choices.length > 0) {
                // Choices available - show them directly without needing another click
                console.log(`📋 All dialogue blocks done, showing ${originalResult.choices.length} choices`);
                // Cancel any pending auto-advance timer — we're waiting for user input now,
                // and letting it fire would call continue() and consume the choices state.
                if (this.autoAdvanceTimer) {
                    clearTimeout(this.autoAdvanceTimer);
                    this.autoAdvanceTimer = null;
                }
                this.pendingContinueCallback = null;
                // Update lastResult so choice handler has the correct choices
                this.lastResult = originalResult;
                this._showChoices(originalResult.choices);
            } else {
                // More dialogue available - get next line immediately (no extra click needed)
                // The user already clicked to see the last line of current block
                console.log('⏸️ Blocks finished, getting next line immediately...');
                if (this._verdictWait) { const wait = this._verdictWait; this._verdictWait = null; await wait; if (this._cleanedUp) return; }
                let nextLine = this._heldStep;
                this._heldStep = null;
                if (!nextLine) {
                    nextLine = this.conversation.continue();
                    // Skip all met a tag-only step that hands something over or ends the chat (the
                    // pattern `line / #give_item / -> END`): the last line goes up again, voiced, and
                    // the step runs after it, once, as by hand
                    // (#ending_check opens a confirm that cannot be answered in teardown: never held)
                    if ((nextLine.tags || []).some(t => tagAction(t) === 'ending_check')) this._skipBlock = false;
                    if (this._skipBlock && !(nextLine.text && nextLine.text.trim()) && hasSkipStopTag(nextLine.tags)
                        && this._reshowLastLine(blocks, originalResult, nextLine)) return;
                }
                
                // Store for choice handling
                this.lastResult = nextLine;
                
                // An exit step with no line of its own closes here. One with a line goes to
                // displayAccumulatedDialogue below, which shows and voices it, runs its tags
                // once and then closes (it used to close here with the line never shown).
                if (nextLine.tags && nextLine.tags.some(tag => tag.includes('exit_conversation'))
                    && !(nextLine.text && nextLine.text.trim())) {
                    console.log('🚪 Exit conversation tag detected after blocks - closing minigame');
                    markClosedByExit(this.npcId);
                    // Process game action tags (set_global, give_item, remove_npc, etc.) before closing.
                    // This close skips displayAccumulatedDialogue, so the step's tags run here.
                    // (PhoneChatConversation.processTags() handles only end_conversation, not exit.)
                    // Set the NPC context for them in case it was already cleared.
                    if (nextLine.tags.length > 0) {
                        const prevNpcId = window.currentConversationNPCId;
                        window.currentConversationNPCId = this.npcId;
                        await this._trackTags(processGameActionTags(nextLine.tags, this.ui, this._tagOptions()), nextLine.tags);
                        pushSetGlobalsToStory(nextLine.tags, this.inkEngine?.story);
                        window.currentConversationNPCId = prevNpcId;
                    }
                    if (this.inkEngine && this.inkEngine.story) {
                        npcConversationStateManager.saveNPCState(this.npcId, this.inkEngine.story);
                        this._settle({ sync: true });
                    }
                    this.scheduleDialogueAdvance(() => {
                        this.complete(true);
                    }, 1000);
                } else if (nextLine.text && nextLine.text.trim()) {
                    this.displayAccumulatedDialogue(nextLine);
                } else if (nextLine.choices && nextLine.choices.length > 0) {
                    // Back to choices - display them. Tags written after a knot's last
                    // line (give_item, complete_task...) arrive here with no text, and
                    // displayAccumulatedDialogue never sees them, so run them first.
                    if (nextLine.tags && nextLine.tags.length > 0) {
                        await this._trackTags(processGameActionTags(nextLine.tags, this.ui, this._tagOptions()), nextLine.tags);
                        pushSetGlobalsToStory(nextLine.tags, this.inkEngine?.story);
                    }
                    // A #clone_keycard / #trigger_minigame written after the knot's last line:
                    // every line has been shown, so open it now; the chat reopens at these choices
                    if (this._inkLaunchWaiting(nextLine.tags)) {
                        if (this.inkEngine && this.inkEngine.story) {
                            npcConversationStateManager.saveNPCState(this.npcId, this.inkEngine.story);
                            this._settle({ sync: true });
                        }
                        this._skipBlock = false;
                        if (window.inkMinigameLaunch.flush()) return;
                    }
                    console.log(`📋 Back to choices: ${nextLine.choices.length} options available`);
                    this._showChoices(nextLine.choices);
                } else if (nextLine.hasEnded) {
                    if (nextLine.tags && nextLine.tags.length > 0) {
                        await this._trackTags(processGameActionTags(nextLine.tags, this.ui, this._tagOptions()), nextLine.tags);
                        pushSetGlobalsToStory(nextLine.tags, this.inkEngine?.story);
                    }
                    // Story ended - save state and show message
                    if (this.inkEngine && this.inkEngine.story) {
                        npcConversationStateManager.saveNPCState(this.npcId, this.inkEngine.story);
                        this._settle({ sync: true });
                    }
                    this.showConversationOverMessage(END_PROMPT);
                    console.log('🏁 Story has reached an end point');
                    if (this._inkLaunchWaiting(nextLine.tags)) window.inkMinigameLaunch.flush();
                }
            }
            return;
        }
        
        // Display current block's lines one at a time with accumulation
        const block = blocks[blockIndex];
        
        // PHASE 4.5: Handle background changes before displaying dialogue
        if (block.backgroundChange) {
            console.log(`🎨 Background change block detected: ${block.backgroundChange}`);
            
            // Change background and go straight on to the next block. Waiting for a click
            // left the previous speaker's caption up over the new scene with nobody in
            // frame. Deferred, not called directly: this runs inside
            // displayAccumulatedDialogue, and if the background was the last block the
            // next ink line would be fetched while isProcessingDialogue is still set and
            // dropped (the conversation then stuck on the bare background).
            this.changeBackground(block.backgroundChange);
            setTimeout(() => {
                if (!this.ui) return;
                this.displayDialogueBlocksSequentially(blocks, originalResult, blockIndex + 1, 0, '');
            }, 0);
            return;
        }
        
        // Skip empty dialogue blocks
        if (!block.text || !block.text.trim()) {
            this.displayDialogueBlocksSequentially(blocks, originalResult, blockIndex + 1, 0, '');
            return;
        }
        
        const lines = block.text.split('\n').filter(line => line.trim());
        
        if (lineIndex >= lines.length) {
            // All lines in this block displayed, move to next block with reset accumulation
            this.displayDialogueBlocksSequentially(blocks, originalResult, blockIndex + 1, 0, '');
            return;
        }
        
        // Add current line to accumulated text
        const line = lines[lineIndex];
        const newAccumulatedText = accumulatedText ? accumulatedText + '\n' + line : line;
        
        console.log(`📋 Displaying line ${lineIndex + 1}/${lines.length} from block ${blockIndex + 1}/${blocks.length}: ${block.speaker}`);
        
        // PHASE 4: Show accumulated text with narrator support
        this.ui.showDialogue(
            newAccumulatedText,
            block.speaker,
            false, // preserveChoices
            block.isNarrator || false, // isNarrator
            block.narratorCharacter || null // narratorCharacter
        );
        this._lineSeq++;
        const mySeq = this._lineSeq;
        this._lineShownAt = Date.now();
        this._awaitingAdvanceSeq = mySeq;
        this._conversationOverAt = 0;
        rememberNpcLine(this.npcId, { text: line, speaker: block.speaker, isNarrator: block.isNarrator });

        // Auto-advance delay: TTS audio duration if there is audio, else a reading-time
        // estimate for the line (set again below once TTS has answered).
        let advanceDelay = readingTimeMs(line);
        const advance = () => {
            this.displayDialogueBlocksSequentially(blocks, originalResult, blockIndex, lineIndex + 1, newAccumulatedText);
        };
        advance.isLineAdvance = true; // Skip all may run it (skipToNextChoice)

        if (this._skipBlock && ++this._skipCount > SKIP_ALL_LINE_CAP) this._skipBlock = false; // stop as at a stop tag
        if (this._skipBlock) {
            // Skip all: the line is shown (and in the record) but not voiced; the next one follows
            // in a microtask, after displayAccumulatedDialogue has released its lock
            this._awaitingAdvanceSeq = null;
            this.pendingContinueCallback = advance;
            Promise.resolve().then(() => {
                if (this._cleanedUp || this._lineSeq !== mySeq || this.pendingContinueCallback !== advance) return;
                if (this._skipBlock) { this.pendingContinueCallback = null; advance(); }
                else this.scheduleDialogueAdvance(advance, advanceDelay);
            });
            return;
        }

        // Play TTS for NPC speakers (not player, not system)
        if (this.ttsManager && block.speaker && block.speaker !== 'player' && block.speaker !== 'system') {
            // Strip any "Character Name: " prefix — Ink lines may retain display-name prefixes
            // when parseDialogueLine couldn't match the speaker ID.
            // Require at least two capitalised words so single words like "Two:" or "Note:"
            // are not mistaken for speaker names (all NPC names here are multi-word).
            const stripSpeakerPrefix = s => /^(?:[A-Z][a-z]+ ){1,2}[A-Z][a-z]+:\s/.test(s) ? s.replace(/^[^:]+:\s*/, '') : s;
            const ttsText = stripSpeakerPrefix(line);
            // Narrator lines use the 'narrator' voice. Other lines normally use the
            // conversation's own NPC — but a multi-NPC conversation (line-prefix format,
            // several registered speakers in one ink) must voice each speaker in their
            // own voice. A registered speaker with no voice keeps its own id, so the check
            // before play() sends nothing: its words are never read in the host's voice. A
            // speaker nobody registered falls back to the trigger NPC.
            // Two NPCs can share a display name (m05: Patricia in person and her phone
            // contact). A prefix parsed to the other one would be sent with the wrong id
            // and the server would refuse the text, so prefer the conversation's own NPC.
            const parsedSpeaker = this.characters[block.speaker];
            const isOwnNpcByName = parsedSpeaker && this.npc?.displayName &&
                parsedSpeaker.displayName === this.npc.displayName;
            const ttsSpeakerId = block.isNarrator
                ? 'narrator'
                : (block.speaker && block.speaker !== 'player' && !isOwnNpcByName && parsedSpeaker
                    ? block.speaker
                    : this.npcId);
            // The line's #delivery: note goes to the voice, never on screen. One ink line
            // per continue(), so the result's tags are this line's (TtsLineExtractor agrees).
            const delivery = deliveryFromTags(originalResult?.tags);
            // Voice starts when the session-resume overlay closes, not under it
            // Every await below ends with a check that this flow still owns the line: a knot jump
            // or a newer display leaves it stale, and it must not use up a skip or run its callback
            let wasSkipped = false; // set by this line's own Skip; never cleared, so a late-loading clip stays silent
            const skipped = new Promise(resolve => { this._skipWake = () => { wasSkipped = true; resolve(); }; });
            await whenSessionOverlayClosed();
            if (this._cleanedUp || !this.ttsManager || this._lineSeq !== mySeq) return;
            // A Skip queued while the voice loads or plays ends the wait at once; cancelled() drops
            // the clip if it is still loading, and the press already stopped one that was playing
            const audioDuration = await Promise.race([
                // A speaker with no voice is refused by the server: ask nothing, use the estimate
                speakerHasVoice(ttsSpeakerId, this.npc, this.characters)
                    ? this.ttsManager.play(ttsSpeakerId, ttsText, {
                        delivery,
                        cancelled: () => this._cleanedUp || this._lineSeq !== mySeq || this._skipQueuedFor === mySeq || wasSkipped
                    })
                    : Promise.resolve(null),
                skipped.then(() => null)
            ]);
            // Closed while the line was playing: nothing may advance from here
            if (this._cleanedUp || this._lineSeq !== mySeq) return;
            this._skipWake = null;
            // Audio length + buffer; null (no key, fetch or load failure) uses the estimate
            advanceDelay = advanceDelayMs(line, audioDuration);

            // Preload the next line while this one plays. Every line of a block is one speaker's
            // and is played under ttsSpeakerId, so it is preloaded under the same id.
            const nextLineIndex = lineIndex + 1;
            if (nextLineIndex < lines.length && speakerHasVoice(ttsSpeakerId, this.npc, this.characters)) {
                // No note: the next line's tags aren't known here, and this line's note is not
                // its note (a wrong note would miss the later play()'s preload entry).
                this.ttsManager.preload(ttsSpeakerId, stripSpeakerPrefix(lines[nextLineIndex]), { delivery: null });
            }
        }

        // Display next line after delay
        this.scheduleDialogueAdvance(advance, advanceDelay);
    }
    
    /**
     * Display dialogue from a result object (without calling continue() again)
     * @param {Object} result - Story result from conversation.continue()
     */
    displayDialogueResult(result) {
        try {
            // Check if story has ended
            if (result.hasEnded) {
                // Story ended - save state and show message
                if (this.inkEngine && this.inkEngine.story) {
                    npcConversationStateManager.saveNPCState(this.npcId, this.inkEngine.story);
                    this._settle({ sync: true });
                }
                this.showConversationOverMessage(END_PROMPT);
                console.log('🏁 Story has reached an end point');
                return;
            }
            
            // Process any game action tags (give_item, unlock_door, etc.)
            if (result.tags && result.tags.length > 0) {
                console.log('🏷️ Processing tags from story:', result.tags);
                this._trackTags(processGameActionTags(result.tags, this.ui, this._tagOptions()), result.tags);
                pushSetGlobalsToStory(result.tags, this.inkEngine?.story);
            }
            
            // Determine who is speaking based on tags
            const speaker = this.determineSpeaker(result);
            this.currentSpeaker = speaker;
            
            console.log(`🗣️ displayDialogueResult - result.text: "${result.text?.substring(0, 50)}..." (${result.text?.length || 0} chars)`);
            console.log(`🗣️ displayDialogueResult - result.canContinue: ${result.canContinue}`);
            console.log(`🗣️ displayDialogueResult - result.choices.length: ${result.choices?.length || 0}`);
            
            // Display dialogue text with speaker (only if there's actual text)
            if (result.text && result.text.trim()) {
                console.log(`🗣️ Calling showDialogue with speaker: ${speaker}`);
                this._showParsedLine(result.text, speaker, false);
                rememberShownText(this.npcId, result.text, result.tags);
            } else {
                console.log(`⚠️ Skipping showDialogue - no text or text is empty`);
            }
            
            // Display choices if available
            if (result.choices && result.choices.length > 0) {
                this._showChoices(result.choices);
                console.log(`📋 ${result.choices.length} choices available`);
            } else if (result.canContinue) {
                // No choices but can continue - auto-advance after delay
                const holdMs = readingTimeMs(result.text);
                console.log(`⏳ Auto-continuing in ${holdMs / 1000} seconds...`);
                const next = () => this.showCurrentDialogue();
                next.waitsForTap = !!(result.text && result.text.trim()); // a line is up: tap mode holds it
                this.scheduleDialogueAdvance(next, holdMs);
            } else {
                // No choices and can't continue - check if there's more content
                // Try to continue anyway (for linear scripted conversations)
                console.log('⏸️ No more choices, attempting to continue for next line...');
                const next = () => this._continueAfterVerdict(() => {
                    const nextLine = this.conversation.continue();
                    if (nextLine.text && nextLine.text.trim()) {
                        // There's more dialogue to show
                        this.displayDialogueResult(nextLine);
                    } else if (nextLine.hasEnded) {
                        // Story reached an end - save state and show message
                        if (this.inkEngine && this.inkEngine.story) {
                            npcConversationStateManager.saveNPCState(this.npcId, this.inkEngine.story);
                            this._settle({ sync: true });
                        }
                        this.showConversationOverMessage(END_PROMPT);
                        console.log('🏁 Story has reached an end point');
                    } else {
                        // No text but story isn't ended - wait a bit and show message
                        console.log('✓ No more dialogue - conversation paused');
                        if (this.inkEngine && this.inkEngine.story) {
                            npcConversationStateManager.saveNPCState(this.npcId, this.inkEngine.story);
                            this._settle({ sync: true });
                        }
                        this.showConversationOverMessage(END_PROMPT);
                    }
                });
                next.waitsForTap = !!(result.text && result.text.trim()); // a line is up: tap mode holds it
                this.scheduleDialogueAdvance(next, readingTimeMs(result.text));
            }
        } catch (error) {
            console.error('❌ Error displaying dialogue:', error);
            this.showError('An error occurred during conversation');
        }
    }
    
    /**
     * Show the "conversation over" line. Normally the player closes with Esc, the x or End
     * Conversation, but disableClose removes all three, so a story that ends without
     * #exit_conversation would trap the player; close it for them after the message is read.
     * @param {string} message - Text to show
     */
    showConversationOverMessage(message) {
        this._skipBlock = false;
        // A pretext call finalises here: outcome, debrief, session closed (06 §6).
        // The "press ESC" line is for an ordinary conversation, and so is the 2 s
        // auto-close below: a finished pretext must never reach either (the card may still
        // be waiting for the last spoken line).
        if (this._pretext) {
            if (!this._pretext.finished) this._pretext.finish();
            return;
        }
        this.ui.showDialogue(message === END_PROMPT ? endPromptFor() : message, 'system');
        // On a phone the button is the way out: it already closes on this line
        this.ui.setContinueLabel('Close');
        this.ui.setSkipAllVisible(false); // nothing left to skip
        this._conversationOverAt = Date.now();
        if (this.params.disableClose === true) {
            // Not under the session-resume overlay: the closing line stays up until Resume
            whenSessionOverlayClosed().then(() => setTimeout(() => {
                if (this.gameState.isActive) this.complete(true);
            }, 2000));
        }
    }
    
    /**
     * End conversation and clean up
     */
    endConversation() {
        console.log('🎭 Conversation ended');
        
        this.isConversationActive = false;
        
        // Save the conversation state before ending
        // The state manager intelligently saves:
        // - Full state if conversation is still active
        // - Variables only if story has ended (so next conversation restarts fresh)
        if (this.inkEngine && this.inkEngine.story) {
            npcConversationStateManager.saveNPCState(this.npcId, this.inkEngine.story);
            this._settle({ sync: true });
        }
        
        // Show completion message
        if (this.ui.elements.dialogueText) {
            this.ui.elements.dialogueText.textContent = 'Conversation ended.';
        }
        
        // Hide controls
        this.ui.reset();
        
        // Close minigame after a delay
        this.scheduleDialogueAdvance(() => {
            this.complete(true);
        }, 1000);
    }
    
    /**
     * Jump to a specific knot in the conversation while keeping the minigame active
     * Called when an event (like lockpicking) is detected during an active conversation
     * @param {string} knotName - Name of the knot to jump to
     */
    jumpToKnot(knotName) {
        if (!knotName) {
            console.warn('jumpToKnot: No knot name provided');
            return false;
        }

        if (!this.conversation || !this.conversation.engine || !this.conversation.engine.story) {
            console.warn('jumpToKnot: Conversation engine not initialized', {
                hasConversation: !!this.conversation,
                hasEngine: !!this.conversation?.engine,
                hasStory: !!this.conversation?.engine?.story
            });
            return false;
        }

        // If we're currently displaying dialogue, defer the jump to avoid advancing the
        // story's internal state while a result's choices are still being shown.
        if (this.isProcessingDialogue) {
            console.log(`⏳ jumpToKnot deferred (dialogue in progress): ${knotName}`);
            this.pendingKnotJump = knotName;
            return true;
        }

        try {
            console.log(`🎯 PersonChatMinigame.jumpToKnot() - Starting jump to: ${knotName}`);
            console.log(`   Current NPC: ${this.npcId}`);
            console.log(`   Current knot before jump: ${this.conversation.engine.story.state?.currentPathString}`);
            
            // Use the conversation's goToKnot method instead of directly calling inkEngine
            // This ensures NPC state is updated properly
            const jumpSuccess = this.conversation.goToKnot(knotName);
            
            if (!jumpSuccess) {
                console.error(`❌ conversation.goToKnot() returned false for knot: ${knotName}`);
                return false;
            }
            
            console.log(`   Knot after jump: ${this.conversation.engine.story.state?.currentPathString}`);
            
            // A choice's reply still waiting to show would be dropped by the clears below:
            // apply its state tags first (see _deferReply)
            this._flushPendingReply();
            this._skipBlock = false;

            // Clear any pending callbacks since we're changing the story
            if (this.autoAdvanceTimer) {
                clearTimeout(this.autoAdvanceTimer);
                this.autoAdvanceTimer = null;
                console.log(`   Cleared auto-advance timer`);
            }
            this.pendingContinueCallback = null;
            
            // Clear the UI before showing new content
            this.ui.hideChoices();
            console.log(`   Hidden choice buttons`);
            
            console.log(`🎯 About to call showCurrentDialogue() to fetch new content...`);
            
            // Show the new dialogue at the target knot
            // This will call conversation.continue() to get the content at the new knot
            this.showCurrentDialogue();
            
            console.log(`✅ Successfully jumped to knot: ${knotName}`);
            return true;
        } catch (error) {
            console.error(`❌ Error jumping to knot ${knotName}:`, error);
            return false;
        }
    }
    
    /**
     * Override cleanup to ensure conversation state is saved
     * This is called by the base class before the minigame is removed
     */
    cleanup() {
        // Drop an auto-advance held for the session-resume overlay
        this._releaseOverlayHold?.();
        this._releaseOverlayHold = null;
        if (this._panelHoldTimer) { clearTimeout(this._panelHoldTimer); this._panelHoldTimer = null; }
        this._cleanedUp = true;
        this._skipBlock = false;
        // Closed under its own ending question: answer it "Keep going", or a later "End the mission
        // now" commits an ending whose choice this chat can no longer take (as phone chat's cleanup).
        if (this._endingAsking) {
            try { window.endingCheck?.dismissQuestion?.(); } catch (e) { /* best effort */ }
            this._endingAsking = false;
        }
        window.inkMinigameLaunch?.dropPending(); // a #trigger_minigame still waiting on this chat's line

        // At rest (choices up, or an exit or end reached, with no reply pending or being
        // shown and no tags still running): read before the flushes below clear the markers
        const closedAtRest = !this._pendingReply && !this._displayInFlight && this._tagsInFlight === 0;

        // A reply still waiting to be shown: apply its state tags now (the story is
        // already saved past it), then stop its timer so nothing fires after the close.
        this._flushPendingReply();
        this._flushTrailingTags();
        this._dropPageHideHook();

        // The chat is gone: a hand-over popup still up (or not yet open) closes with no answer. After the flush,
        // so a #quest it ran sees the close too. With a hand-in still out: before its yes, the story goes back
        // to the rest the click came from (the offer is there at the next talk); after it, the position past
        // the line stays in memory only, and the next talk waits for the answer.
        try { this._closeCtl?.abort(); } catch (e) { /* best effort */ }
        for (const clear of [...(this._waitNoteClears || [])]) clear();
        const questHeld = this._questHeld?.() === true;
        if (questHeld) {
            const sent = [...this._questHolds.keys()].some((id) => {
                try { return window.deductionRuntime?.questHandInSent?.(id) === true; } catch (e) { return false; }
            });
            if (!sent) this._revertAfterCleanupSave = true;
        }

        // End the influence ledger run and unwrap ChooseChoiceIndex / the pretext
        // close interceptor (no-op for a non-social or non-pretext conversation).
        this._endSocialRun();

        // Stop and destroy TTS
        if (this.ttsManager) {
            this.ttsManager.stop();
            this.ttsManager.destroy();
            this.ttsManager = null;
        }

        // Save conversation state before cleanup
        // The state manager intelligently handles:
        // - Saving full state for in-progress conversations
        // - Saving variables only for ended conversations
        if (this.isConversationActive && this.inkEngine && this.inkEngine.story) {
            console.log(`💾 Saving NPC state on cleanup for ${this.npcId}`);
            npcConversationStateManager.saveNPCState(this.npcId, this.inkEngine.story);
        }
        // Tag batches still running no longer hold a settle: nothing settles after the close
        this._tagGeneration = (this._tagGeneration || 0) + 1;
        this._tagsInFlight = 0;
        this._settleWanted = null;
        // Not at a rest deliberately left unsettled (state tags that path does not run)
        const unsettledRest = this._atChoiceRest && this._restUnsettled;
        if (closedAtRest && !unsettledRest && !questHeld && this.isConversationActive && this.inkEngine && this.inkEngine.story) {
            this._settleNow({ sync: true, rest: this._atChoiceRest ? this._restId : null });
        }
        // A reply with an unrun #ending_check was dropped: put the in-memory story back to
        // the rest its click was made from. After the save above, which would overwrite it.
        if (this._revertAfterCleanupSave) {
            this._revertAfterCleanupSave = false;
            npcConversationStateManager.revertToSettled?.(this.npcId, this._clickRestId);
        }
        // What this chat leaves stored: a hand-in landing later may only settle over that
        const left = npcConversationStateManager.getNPCState?.(this.npcId);
        this._left = { entry: left, settled: left?.settled };

        // Emit event when conversation closes (for triggering timed messages or other events)
        // cleanup() can be reached from more than one teardown path; emit once per instance.
        // A chat whose start() never ran (init threw) was never seen, so mappings such as
        // m04 Vance's conversation_closed:robert_vance must not fire. complete() clears
        // isActive before cleanup, so the flag set in start() is the one that counts.
        if (window.eventDispatcher && !this._conversationClosedEmitted && this._started === true) {
            this._conversationClosedEmitted = true;
            noteChatLeft(this.npcId); // tasks done at the close: a later one makes the old line stale
            // D3 back-out: closed before a choice, or ink's own exit with the task still open (ending-check.js)
            try { window.endingCheck?.noteChatClosed?.(this.npcId, { byExit: closedByExit(this.npcId) }); } catch (e) { /* stays frozen */ }
            const eventName = `conversation_closed:${this.npcId}`;
            window.eventDispatcher.emit(eventName, {
                npcId: this.npcId,
                timestamp: Date.now()
            });
            console.log(`📢 Emitted event: ${eventName}`);
        }

        // Tear down UI renderers/timers (portrait + video-call PiP) so their resize listeners
        // and animation loops are released.
        if (this.ui && typeof this.ui.destroy === 'function') {
            this.ui.destroy();
        }

        // Clear NPC context
        window.currentConversationNPCId = null;
        window.currentConversationMinigameType = null;

        // Ended without complete() (another minigame opened over this one): a
        // startConversation() still awaiting its story must see the chat as closed
        this.gameState.isActive = false;

        // Play any barks that were deferred while the conversation was open
        if (window.barkSystem) {
            window.barkSystem.drainDeferredBarks();
        }

        // Call parent cleanup
        super.cleanup();
    }
    
    /**
     * PHASE 4.5: Change background image for current portrait
     * 
     * Updates the portrait renderer's background image and re-renders
     * 
     * @param {string} backgroundFilename - Filename of new background image
     * @returns {Promise<void>}
     */
    async changeBackground(backgroundFilename) {
        if (!backgroundFilename || !this.ui || !this.ui.portraitRenderer) {
            console.warn(`⚠️ changeBackground: Invalid background or portrait renderer`);
            return;
        }
        
        try {
            console.log(`🎨 Changing background to: ${backgroundFilename}`);
            
            // A new background is a scene shot: the old speaker leaves with the old
            // scene, and the next speaker (or Narrator[character]) brings a portrait back
            this.ui.portraitRenderer.setCharacterHidden(true);
            // An opening Background[...] is the first content: nothing to reveal.
            // End the initial black hold so the (cover) scene shot can draw.
            this.ui.awaitingFirstContent = false;
            this.ui.portraitRenderer._holdingForContent = false;
            // Background[room]: this conversation's own background (the NPC's or its room's
            // chatBackground), e.g. to cut back inside after an exterior establishing shot
            if (backgroundFilename.trim().toLowerCase() === 'room') {
                backgroundFilename = this.storyBackground || personChatBackgroundFor({ npcId: this.npcId, videoCall: this.videoCall }) || 'none';
            }
            // Call setBackground to load and render the new background
            this.ui.portraitRenderer.setBackground(backgroundFilename);
            
            console.log(`✅ Background changed successfully`);
        } catch (error) {
            console.error(`❌ Error changing background: ${error.message}`);
        }
    }
    
    /**
     * Show error message
     * @param {string} message - Error message to display
     */
    showError(message) {
        console.error(`❌ ${message}`);
        this._revealPanel?.(); // optional: showError is also borrowed by tests with a bare this
        
        if (this.ui.elements.dialogueText) {
            // The message can name an NPC id or carry error text: plain text after the label
            const label = document.createElement('span');
            label.style.color = '#ff6b6b';
            label.textContent = '⚠️ Error';
            this.ui.elements.dialogueText.replaceChildren(label, document.createElement('br'), String(message ?? ''));
        }
    }
}

// Register this minigame
if (window.MinigameFramework) {
    window.MinigameFramework.registerScene('person-chat-minigame', PersonChatMinigame);
    console.log('✅ PersonChatMinigame registered');
}

export default PersonChatMinigame;
