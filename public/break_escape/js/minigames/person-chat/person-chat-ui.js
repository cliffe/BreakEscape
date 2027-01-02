/**
 * PersonChatUI - UI Component for Person-Chat Minigame (Background Portrait Layout)
 * 
 * Handles rendering of conversation interface with:
 * - Portrait filling background
 * - Dialogue as caption subtitle at bottom 1/3
 * - Choices displayed below dialogue
 * - Continue button
 * - Pixel-art styling
 * 
 * @module person-chat-ui
 */

import PersonChatPortraits from './person-chat-portraits.js';
import { displayDashes } from '../../utils/display-dashes.js';
import { menuHasKinds, fillKindButton } from '../helpers/choice-kinds.js';
import { choicesNeedGate, gateContextFor, gateOf, applyGate, regate, showNudge, showAskLeft } from '../helpers/choice-gate.js';
import { labelFor, applyCost, syncInfluenceLabel } from '../helpers/influence-view.js';
import { portraitFor } from '../../utils/portrait-variants.js';
import { cameraViewFor, phonePortraitSize, PHONE_FRAME_PX } from './person-chat-camera.js';
import { ChatInfluence } from '../../ui/pretext-chrome.js';
import { MoreBelowTapGuard, scrollCaptionOn, forwardStripScroll, stripOverlapPx, hiddenBelowPx, MORE_LINE_PX } from './more-below.js';
import { prefersReducedMotion } from '../../systems/sprite-breath.js';

export const MORE_BELOW_TEXT = 'More below';

const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

export default class PersonChatUI {
    /**
     * Create UI component
     * @param {HTMLElement} container - Container for UI
     * @param {Object} params - Configuration (game, npc, playerSprite, characters)
     * @param {NPCManager} npcManager - NPC manager for sprite access
     */
    constructor(container, params, npcManager) {
        this.container = container;
        this.params = params;
        this.npcManager = npcManager;
        this.game = params.game;
        this.npc = params.npc;
        this.playerSprite = params.playerSprite;
        this.playerData = params.playerData || {};
        this.characters = params.characters || {}; // Multi-character support
        this.background = params.background; // Optional background image path
        this.videoCall = params.videoCall || false; // Render as a framed video call with a self-view PiP
        // ENG-07: the (scenario-authored) meeting-tool label and participant tag on the video-call
        // bar. Absent, the label stays "SECURE VIDEO LINK" and no tag shows (m02 unchanged).
        this.videoLabel = (typeof params.videoLabel === 'string' && params.videoLabel.length) ? params.videoLabel : null;
        this.participantTag = (typeof params.participantTag === 'string' && params.participantTag.length) ? params.participantTag : null;

        // UI elements
        this.elements = {
            root: null,
            mainContent: null,
            portraitSection: null,
            portraitContainer: null,
            portraitLabel: null,
            captionArea: null,
            speakerName: null,
            dialogueBox: null,
            dialogueText: null,
            choicesContainer: null,
            continueButton: null,
            skipAllButton: null,
            skipRow: null
        };
        
        // Portrait renderer
        this.portraitRenderer = null;

        // Video-call extras (only used when this.videoCall is true)
        this.pipRenderer = null;        // Second portrait renderer showing the player's self-view
        this.callTimerInterval = null;  // Interval driving the mm:ss call timer in the status bar
        this.callStartTime = null;
        
        // State
        this.currentSpeaker = null; // Character ID
        this.hasContinued = false; // Track if user has clicked continue

        // Notification stack container (created on first use)
        this._notificationContainer = null;
        this.charactersWithParallax = new Set(); // Track which characters have already had parallax animation
        // NPCs in the order they first spoke: picks each one's camera shot (person-chat-camera.js)
        this.npcCameraSlots = new Map();
        // `# portrait:<name>` choices for this conversation, by NPC id (utils/portrait-variants.js)
        this.portraitOverrides = new Map();
        // The portrait opens hidden while the story loads, so a conversation that
        // opens on a scene shot (Background[...] / Narrator[none]) doesn't flash the
        // NPC first. The first line or choices bring the character in (revealPortrait).
        this.awaitingFirstContent = true;
        
        console.log('📱 PersonChatUI created');
    }
    
    /**
     * Render the complete UI structure
     */
    render() {
        try {
            this.container.innerHTML = '';
            
            // Create root container
            this.elements.root = document.createElement('div');
            this.elements.root.className = 'person-chat-root' + (this.videoCall ? ' video-call-mode' : '');

            // Create main content area (portrait fills background + caption at bottom)
            this.createMainContent();

            // Add to container
            this.container.appendChild(this.elements.root);

            // Size the phone portrait now the box is attached and has a height (the observer path
            // also runs, but browsers without ResizeObserver would otherwise wait for a resize)
            this.updatePortraitHeight();

            // Initialize portrait renderer
            this.initializePortrait();

            // Video-call framing: status bar + self-view picture-in-picture
            if (this.videoCall) {
                this.initVideoCallOverlay();
            }

            console.log('✅ PersonChatUI rendered');
        } catch (error) {
            console.error('❌ Error rendering UI:', error);
        }
    }
    
    /**
     * Create main content area with portrait background and dialogue caption
     */
    createMainContent() {
        const mainContent = document.createElement('div');
        mainContent.className = 'person-chat-main-content';
        
        // Portrait section - fills background
        const portraitSection = document.createElement('div');
        portraitSection.className = 'person-chat-portrait-section';
        
        const portraitLabel = document.createElement('div');
        portraitLabel.className = 'person-chat-portrait-label';
        portraitLabel.textContent = this._shownName(this.npc) || 'NPC';
        
        const portraitContainer = document.createElement('div');
        portraitContainer.className = 'person-chat-portrait-canvas-container';
        portraitContainer.id = 'portrait-container';
        
        portraitSection.appendChild(portraitLabel);
        portraitSection.appendChild(portraitContainer);
        
        // Caption area - positioned at bottom with dialogue and choices
        const captionArea = document.createElement('div');
        captionArea.className = 'person-chat-caption-area';
        
        // Inner content wrapper - constrained to max-width
        const captionContent = document.createElement('div');
        captionContent.className = 'person-chat-caption-content';
        
        // Talk right area - speaker name + dialogue
        const talkRightArea = document.createElement('div');
        talkRightArea.className = 'person-chat-talk-right';
        
        const speakerName = document.createElement('div');
        speakerName.className = 'person-chat-speaker-name';
        
        // Dialogue box (spans full width below header)
        const dialogueBox = document.createElement('div');
        dialogueBox.className = 'person-chat-dialogue-box';
        
        const dialogueText = document.createElement('p');
        dialogueText.className = 'person-chat-dialogue-text';
        dialogueText.id = 'dialogue-text';
        
        dialogueBox.appendChild(dialogueText);
        
        // Assemble talk-right area
        talkRightArea.appendChild(speakerName);
        talkRightArea.appendChild(dialogueBox);
        
        // Controls area - continue button + choices
        const controlsArea = document.createElement('div');
        controlsArea.className = 'person-chat-controls-area';
        
        // Continue button
        const continueButton = document.createElement('button');
        continueButton.className = 'person-chat-continue-button';
        continueButton.innerHTML = `
          <span class="person-chat-continue-label">Skip</span>
          <span class="person-chat-continue-hint">[SPACE]</span>
        `;
        continueButton.id = 'continue-button';
        // The key stays reachable where the narrow lane hides the hint
        continueButton.title = 'Space';
        continueButton.setAttribute('aria-keyshortcuts', 'Space');
        continueButton.style.display = 'inline-block'; // Always visible (hidden only when choices shown)

        // Skip all: the rest of the reply in one press, up to the next choice (skipToNextChoice).
        // Beside Skip, so a plain tap on Skip stays one line.
        const skipAllButton = document.createElement('button');
        skipAllButton.type = 'button';
        skipAllButton.className = 'person-chat-skipall-button';
        skipAllButton.id = 'skip-all-button';
        skipAllButton.setAttribute('aria-label', 'Skip to the next choice');
        skipAllButton.title = 'Skip to the next choice (Shift+Space)';
        skipAllButton.setAttribute('aria-keyshortcuts', 'Shift+Space');
        skipAllButton.innerHTML = `
          <span class="person-chat-continue-label">Skip all</span>
          <span class="person-chat-continue-hint">[SHIFT+SPACE]</span>
        `;

        // Skip, Skip all, Continue and Close live in the lane (below), outside the scrolling caption,
        // so a line that moves on by itself as the player taps Skip never puts a reply under the tap
        const skipRow = document.createElement('div');
        skipRow.className = 'person-chat-skip-row';
        skipRow.appendChild(continueButton);
        skipRow.appendChild(skipAllButton);
        
        // Choices container (in controls area)
        const choicesContainer = document.createElement('div');
        choicesContainer.className = 'person-chat-choices-container';
        choicesContainer.id = 'choices-container';
        choicesContainer.style.display = 'none';
        
        controlsArea.appendChild(choicesContainer);
        
        // Assemble caption content: talk-right, controls
        captionContent.appendChild(talkRightArea);
        captionContent.appendChild(controlsArea);
        
        // Add content wrapper to caption area
        captionArea.appendChild(captionContent);
        
        // The caption scrolls when a long line and its choices outgrow it (R1 m11): a pixel-art
        // scrollbar, and a "More below" strip while the choices run on (R2 m4). updateScrollCue
        // toggles [hidden] at any width; CSS lays the strip over the foot (in flow on a phone).
        // The strip is a button (BL1): a tap scrolls the caption on and never reaches the choice
        // under it. Out of the tab order and hidden from screen readers, which reach every choice
        // already; a mouse press does not take focus from a Tab-focused choice.
        captionArea.classList.add('pixel-scroll');
        const moreBelow = document.createElement('button');
        moreBelow.type = 'button';
        moreBelow.className = 'person-chat-more';
        moreBelow.hidden = true;
        moreBelow.tabIndex = -1;
        moreBelow.setAttribute('aria-hidden', 'true');
        moreBelow.innerHTML = `<span class="person-chat-more-arrow"></span><span class="person-chat-more-label">${MORE_BELOW_TEXT}</span>`;
        this._moreTaps = new MoreBelowTapGuard();
        moreBelow.addEventListener('mousedown', (e) => e.preventDefault());
        moreBelow.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.detail > 0 && this._stripScroll.wasDrag()) return;
            this.scrollMoreBelow();
            if (e.detail > 0) this._moreTaps.tapped(e.clientX, e.clientY, now());
        });
        // Wheel and swipe begun on the strip scroll the caption. A short drag can reach the end and
        // hide the strip while the browser still calls it a tap: that must not pick either.
        this._stripScroll = forwardStripScroll(moreBelow, captionArea, {
            onDragEnd: (x, y) => { if (!this.updateScrollCue()) this._moreTaps.tapped(x, y, now()); },
        });
        // The second tap of a double tap lands where the strip was once the caption reaches its
        // end: the choice that scrolled into that place was never seen, so the tap is dropped.
        captionArea.addEventListener('click', (e) => {
            if (!(e.detail > 0) || !e.target?.closest?.('.person-chat-choice-button')) return;
            if (!this._moreTaps.isFollowOn(e.clientX, e.clientY, now())) return;
            e.preventDefault();
            e.stopPropagation();
        }, { capture: true });

        // The lane: a fixed place for Skip, Skip all, Continue and Close that no reply ever takes.
        // It is never hidden (its buttons are, by display, which the test bridge reads), so with
        // replies up it stays empty in its place, and a late tap there lands on nothing. The CSS puts
        // it under the caption band (desktop, upright phone, with "More below" laid over its left
        // part) or beside the caption column at the bottom right (phone on its side).
        const lane = document.createElement('div');
        lane.className = 'person-chat-lane';
        lane.appendChild(skipRow);
        lane.addEventListener('click', (e) => {
            if (!e.target?.closest?.('button')) e.stopPropagation();
        });

        // Assemble main content: caption, More strip, lane (the CSS's + and ~ rules need this order)
        mainContent.appendChild(portraitSection);
        mainContent.appendChild(captionArea);
        mainContent.appendChild(moreBelow);
        mainContent.appendChild(lane);
        this.elements.moreBelow = moreBelow;
        this.elements.lane = lane;
        this._onCaptionChange = () => this.updateScrollCue();
        // On a phone the portrait's height comes from the box, not the caption (see updatePortraitHeight)
        this._onBoxChange = () => this.updatePortraitHeight();
        // The ResizeObserver below covers the box; the window listener is only the fallback without one.
        if (typeof ResizeObserver !== 'function' && typeof window !== 'undefined' && window.addEventListener) window.addEventListener('resize', this._onBoxChange);
        captionArea.addEventListener('scroll', this._onCaptionChange);
        if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('resize', this._onCaptionChange);
        if (typeof ResizeObserver === 'function') {
            this._captionObserver = new ResizeObserver(this._onCaptionChange);
            this._captionObserver.observe(captionContent);
            this._captionObserver.observe(captionArea);
            this._boxObserver = new ResizeObserver(this._onBoxChange);
            this._boxObserver.observe(mainContent);
        }
        this.elements.mainContent = mainContent;
        this.elements.portraitSection = portraitSection;
        this.elements.portraitContainer = portraitContainer;
        this.elements.portraitLabel = portraitLabel;
        this.elements.captionArea = captionArea;
        this.elements.talkRightArea = talkRightArea;
        this.elements.speakerName = speakerName;
        this.elements.dialogueBox = dialogueBox;
        this.elements.dialogueText = dialogueText;
        this.elements.controlsArea = controlsArea;
        this.elements.continueButton = continueButton;
        this.elements.skipAllButton = skipAllButton;
        this.elements.skipRow = skipRow;
        this.elements.choicesContainer = choicesContainer;
        
        this.elements.root.appendChild(mainContent);
    }
    
    /**
     * Initialize portrait renderer
     */
    initializePortrait() {
        try {
            if (!this.game || !this.npc) {
                console.warn('⚠️ Missing game or NPC, skipping portrait initialization');
                return;
            }
            
            // Pass the actual NPC object so it has all properties including spriteTalk
            this.portraitRenderer = new PersonChatPortraits(
                this.game,
                this.resolvePortraitCharacter(this.npc),
                this.elements.portraitContainer,
                this.background // Optional background image path
            );
            // Hidden until the first content (see awaitingFirstContent). Set before
            // init() so its first deferred render draws nothing (black): we don't yet
            // know whether the opening is a scene shot (cover background) or a line
            // (zoomed NPC), so holding on black avoids flashing the full-scene
            // background before the view zooms to the NPC.
            this.portraitRenderer._characterHidden = true;
            this.portraitRenderer._holdingForContent = true;
            this.applyPhoneScale();
            this.portraitRenderer.init();
            
            console.log('✅ Portrait initialized');
        } catch (error) {
            console.error('❌ Error initializing portrait:', error);
        }
    }

    /**
     * The name the player sees for a character: a phone contact's shownName until the story
     * names it (a video call), else displayName exactly as before. A character with no
     * displayName gives undefined, so each caller keeps its own fallback.
     */
    _shownName(character) {
        if (!character) return undefined;
        const m = this.npcManager || (typeof window !== 'undefined' ? window.npcManager : null);
        if (character.shownName && typeof m?.contactShownName === 'function') return m.contactShownName(character);
        return character.displayName;
    }

    /**
     * Build the video-call chrome: a framed border, a top status bar (LIVE dot, secure-link
     * label, NPC name, running call timer) and a picture-in-picture self-view of the player.
     *
     * The self-view is a second PersonChatPortraits bound to the player's talk sprite. It has no
     * TTS wired to it, so it renders the first frame (mouth closed) statically — a "camera" of the
     * player listening. Placed TOP-LEFT: NPC portraits render shifted to the right of the canvas,
     * so the left corner is clear, and the caption owns the bottom third.
     */
    initVideoCallOverlay() {
        try {
            const npcName = this._shownName(this.npc) || 'CONTACT';

            // --- Status bar ---
            const statusBar = document.createElement('div');
            statusBar.className = 'person-chat-vc-statusbar';
            statusBar.innerHTML = `
                <span class="person-chat-vc-live"><span class="person-chat-vc-dot"></span>LIVE</span>
                <span class="person-chat-vc-link"></span>
                <span class="person-chat-vc-peer"></span>
                <span class="person-chat-vc-tag" hidden></span>
                <span class="person-chat-vc-timer" id="vc-timer">00:00</span>
            `;
            // Set the (scenario-authored) label, peer name and tag via textContent so a value
            // containing <, & or " can't break out of the markup. ENG-07: videoLabel replaces the
            // default "SECURE VIDEO LINK" and participantTag shows an External-style tag; both are
            // absent for m02, which keeps the default and no tag.
            statusBar.querySelector('.person-chat-vc-link').textContent = this.videoLabel || 'SECURE VIDEO LINK';
            statusBar.querySelector('.person-chat-vc-peer').textContent = npcName;
            if (this.participantTag) {
                const tagEl = statusBar.querySelector('.person-chat-vc-tag');
                tagEl.textContent = this.participantTag;
                tagEl.hidden = false;
            }
            this.elements.root.appendChild(statusBar);
            this.elements.vcStatusBar = statusBar;
            this.elements.vcTimer = statusBar.querySelector('#vc-timer');

            // --- Picture-in-picture self-view (player) ---
            const pip = document.createElement('div');
            pip.className = 'person-chat-pip';

            const pipCanvasContainer = document.createElement('div');
            pipCanvasContainer.className = 'person-chat-pip-canvas';

            const pipLabel = document.createElement('div');
            pipLabel.className = 'person-chat-pip-label';
            pipLabel.textContent = 'YOU';

            pip.appendChild(pipCanvasContainer);
            pip.appendChild(pipLabel);
            this.elements.root.appendChild(pip);
            this.elements.pip = pip;

            // Player self-view renderer. Build a player-shaped NPC object for the renderer so it
            // resolves the player's talk sprite and stays static (frame 0) with the face centred.
            const playerNpc = {
                id: 'player',
                displayName: this.playerData.displayName || 'You',
                spriteSheet: this.playerData.spriteSheet || 'hacker',
                spriteTalk: this.playerData.spriteTalk || null,
                spriteConfig: this.playerData.spriteConfig || {}
            };
            this.pipRenderer = new PersonChatPortraits(
                this.game,
                playerNpc,
                pipCanvasContainer,
                null,                                  // no background in the PiP
                { noShift: true, sizeToContainer: true } // centre the face; size to the small box
            );
            this.pipRenderer.init();

            // --- Call timer ---
            this.callStartTime = Date.now();
            const tick = () => {
                if (!this.elements.vcTimer) return;
                const s = Math.floor((Date.now() - this.callStartTime) / 1000);
                const mm = String(Math.floor(s / 60)).padStart(2, '0');
                const ss = String(s % 60).padStart(2, '0');
                this.elements.vcTimer.textContent = `${mm}:${ss}`;
            };
            tick();
            this.callTimerInterval = setInterval(tick, 1000);

            console.log('📹 Video-call overlay initialised');
        } catch (error) {
            console.error('❌ Error initializing video-call overlay:', error);
        }
    }

    /**
     * Display dialogue text with speaker
     * @param {string} text - Dialogue text to display
     * @param {string} characterId - Character ID ('player', 'npc', or specific NPC ID)
     * @param {boolean} preserveChoices - If true, don't hide existing choices
     * @param {boolean} isNarrator - PHASE 4: If true, display as narrator mode (centered, no speaker name)
     * @param {string} narratorCharacter - PHASE 4: For Narrator[character]: format, character to show portrait of
     */
    showDialogue(text, characterId = 'npc', preserveChoices = false, isNarrator = false, narratorCharacter = null) {
        this.currentSpeaker = characterId;
        this.clearNoted();

        // An opening Narrator[none] keeps the scene shot; anything else brings the NPC in
        if (!(isNarrator && narratorCharacter === 'none')) {
            this.revealPortrait();
        } else {
            // Opening on a scene shot: end the black hold and draw the (cover) background.
            this.awaitingFirstContent = false;
            if (this.portraitRenderer) {
                this.portraitRenderer._holdingForContent = false;
                this.portraitRenderer.render();
            }
        }
        
        console.log(`📝 showDialogue called with character: ${characterId}, text length: ${text?.length || 0}, narrator: ${isNarrator}`);
        
        // PHASE 4: Handle narrator mode
        if (isNarrator) {
            // Narrator mode - centered text, no speaker name
            this.elements.portraitSection.className = 'person-chat-portrait-section narrator-mode';
            this.elements.speakerName.className = 'person-chat-speaker-name narrator-speaker';
            this.elements.portraitLabel.textContent = ''; // No label in narrator mode
            this.elements.speakerName.textContent = 'Narrator'; // Hidden by CSS but available

            // Suppress mouth animation on current portrait
            if (this.portraitRenderer) {
                this.portraitRenderer.setNarratorMode(true);
            }

            // Narrator[none]: the background alone. Otherwise, if narratorCharacter
            // is specified, switch to that character's portrait
            if (narratorCharacter === 'none') {
                this.portraitRenderer?.setCharacterHidden(true);
            } else if (narratorCharacter) {
                const character = this.characters[narratorCharacter];
                if (character) {
                    this.updatePortraitForSpeaker(narratorCharacter, character);
                }
            }
            // Otherwise keep whatever is showing (a scene shot stays a scene shot)

            console.log(`📝 Narrator mode: character=${narratorCharacter}, portrait preserved=${!narratorCharacter}`);
        } else {
            // Normal dialogue mode — ensure narrator mode is cleared
            if (this.portraitRenderer) {
                this.portraitRenderer.setNarratorMode(false);
            }

            // Get character data
            let character = this.characters[characterId];
            if (!character) {
                // Fallback for legacy speaker values or main NPC ID
                if (characterId === 'player') {
                    character = this.playerData;
                } else if (characterId === 'npc' || !characterId) {
                    character = this.npc;
                } else if (characterId === this.npc?.id) {
                    // Main NPC passed by ID - use main NPC data
                    character = this.npc;
                }
            }
            
            // Determine display name
            // If no character found, use the character ID itself formatted as display name
            const displayName = this._shownName(character) || (characterId === 'player' ? 'You' : 
                characterId === 'npc' ? 'NPC' : 
                // Format character ID: convert snake_case or camelCase to Title Case
                characterId.replace(/[_-]/g, ' ').replace(/\b\w/g, l => l.toUpperCase()));
            
            const speakerType = characterId === 'player' ? 'player' : 'npc';
            
            this.elements.portraitLabel.textContent = displayName;
            this.elements.speakerName.textContent = displayName;
            
            console.log(`📝 Set speaker name to: ${displayName}`);
            
            // Update speaker styling
            this.elements.portraitSection.className = `person-chat-portrait-section speaker-${speakerType}`;
            this.elements.speakerName.className = `person-chat-speaker-name ${speakerType}-speaker`;
            this._influenceShown = speakerType === 'npc' && (!characterId || characterId === 'npc' || characterId === this.npc?.id);
            this.syncInfluence();
            
            // Reset portrait for new speaker
            this.updatePortraitForSpeaker(characterId, character);
            if (this._queuedGesture && speakerType === 'npc' && this.portraitRenderer) {
                this.portraitRenderer.playGesture(this._queuedGesture);
                this._queuedGesture = null;
            }
        }
        
        // Update dialogue text
        // " -- " shows as an en dash; the caller's text (and TTS input) is unchanged
        this.elements.dialogueText.textContent = displayDashes(text);
        
        console.log(`📝 Set dialogue text, element content: "${this.elements.dialogueText.textContent}"`);
        
        // Hide choices only if not preserving them (i.e., when transitioning from choices back to text)
        if (!preserveChoices) {
            this.hideChoices();
        }
        
        // Reset continue button state
        this.hasContinued = false;
        // "Continue" in tap-to-continue mode (set by PersonChatMinigame.setTextAdvanceMode)
        this.setContinueLabel(this.advanceLabel || 'Skip');
        this.setSkipAllVisible(true);
    }

    /** The "Noted as hearsay" row (ask-chat.js), under the answer and above the choices until the next line. */
    showNoted(row) {
        this.clearNoted();
        const box = this.elements?.dialogueText?.parentNode;
        if (!box?.parentNode) return;
        box.after(row);
        this._noted = row;
    }

    clearNoted() {
        this._noted?.remove();
        this._noted = null;
    }

    /**
     * Relabel the bottom button ("Skip" on a line, "Close" on the conversation-over line).
     * @param {string} text - New label
     */
    setContinueLabel(text) {
        const label = this.elements.continueButton?.querySelector('.person-chat-continue-label');
        if (label) label.textContent = text;
    }

    /** Show or hide Skip all. The caller decides (the "Close" line hides it); the label text does not. */
    setSkipAllVisible(visible) {
        if (this.elements.skipAllButton) this.elements.skipAllButton.style.display = visible ? '' : 'none';
    }

    /** Show or hide the Skip / Skip all row. Hidden while choices are up; the lane keeps its place. */
    setSkipRowVisible(visible) {
        if (this.elements.skipRow) this.elements.skipRow.style.display = visible ? '' : 'none';
    }
    
    /**
     * Show the character held back while the conversation loaded. Only acts
     * once, on the first content; after that scene shots are driven by the ink.
     */
    revealPortrait() {
        if (!this.awaitingFirstContent) return;
        this.awaitingFirstContent = false;
        if (this.portraitRenderer) {
            // End the black hold before revealing, so the single render draws the
            // zoomed NPC directly rather than the full-scene cover background first.
            this.portraitRenderer._holdingForContent = false;
            this.portraitRenderer.setCharacterHidden(false);
        }
    }

    /**
     * Update portrait for the current speaker
     * @param {string} characterId - Character ID
     * @param {Object} character - Character data
     */
    /**
     * Queue a `# gesture:<name>` tag: it plays when the next NPC line is shown (the tags of a
     * line are processed before its text appears).
     * @param {string} name
     */
    queueGesture(name) {
        this._queuedGesture = name || null;
    }

    updatePortraitForSpeaker(characterId, character) {
        try {
            if (!this.portraitRenderer || !character) {
                return;
            }

            // A speaker brings a character back after a scene shot
            this.portraitRenderer.setCharacterHidden(false);

            // Video-call mode: the player never takes over the main frame — they live in the PiP
            // self-view. Keep the remote party (NPC) on-screen even while the player's line shows,
            // which is how a real video call looks and avoids two copies of the player's avatar.
            if (this.videoCall && (characterId === 'player' || character.id === 'player')) {
                return;
            }

            // Update sprite data for current speaker
            if (characterId === 'player' || character.id === 'player') {
                // Create player object for portrait rendering
                this.portraitRenderer.npc = {
                    id: 'player',
                    displayName: character.displayName || 'Agent 0x00',
                    spriteSheet: character.spriteSheet || 'hacker',
                    spriteTalk: character.spriteTalk || null,
                    spriteConfig: character.spriteConfig || {}
                };
            } else {
                // Use NPC character object, with any portraitVariants that hold now
                this.portraitRenderer.npc = this.resolvePortraitCharacter(character);
            }
            
            this.portraitRenderer.setupSpriteInfo();
            this.portraitRenderer.view = this.cameraViewForSpeaker(
                characterId === 'player' ? 'player' : (character.id || characterId));
            
            // Reset parallax animation only for characters we haven't seen before
            const speakerId = characterId || character.id;
            if (this.portraitRenderer.backgroundImage && !this.charactersWithParallax.has(speakerId)) {
                this.portraitRenderer.resetParallaxAnimation();
                this.charactersWithParallax.add(speakerId);
            }
            
            this.portraitRenderer.render();
        } catch (error) {
            console.error('❌ Error updating portrait:', error);
        }
    }
    
    /**
     * The camera shot for a speaker: the player on the left of the room, the first NPC
     * to speak on the right, and each later NPC in a middle shot of its own.
     * @param {string} speakerId
     * @returns {{pan:number, zoom:number, shift:number}}
     */
    cameraViewForSpeaker(speakerId) {
        if (speakerId === 'player') return cameraViewFor(true);
        if (!this.npcCameraSlots.has(speakerId)) {
            this.npcCameraSlots.set(speakerId, this.npcCameraSlots.size);
        }
        return cameraViewFor(false, this.npcCameraSlots.get(speakerId));
    }

    /**
     * The NPC as its portrait should look now: the first of its portraitVariants whose
     * condition / KO gate holds, or the one a `# portrait:` tag picked, laid over its
     * spriteTalk / spriteVisemes / avatar (utils/portrait-variants.js).
     * @param {Object} character - NPC data
     * @returns {Object} the same object, or a shallow copy with the variant's fields
     */
    resolvePortraitCharacter(character) {
        if (!character || character.id === 'player') return character;
        try {
            return portraitFor(character, this.portraitOverrides.get(character.id) ?? null);
        } catch (error) {
            console.warn('⚠️ portraitVariants failed, using the base portrait:', error);
            return character;
        }
    }

    /**
     * `# portrait:<name>` / `# portrait:<npc_id>:<name>`: use that variant for the rest of
     * this conversation ('base' = the NPC's own fields). Redraws at once if that NPC is showing.
     * @param {string|null} npcId - null for the conversation's NPC
     * @param {string} name
     */
    setPortraitVariant(npcId, name) {
        const id = npcId || this.npc?.id;
        if (!id || !name) return;
        this.portraitOverrides.set(id, name);
        const shown = this.portraitRenderer?.npc;
        if (!shown || shown.id !== id) return;
        const base = this.characters[id] || (id === this.npc?.id ? this.npc : null);
        if (!base) return;
        this.portraitRenderer.npc = this.resolvePortraitCharacter(base);
        this.portraitRenderer.setupSpriteInfo();
        this.portraitRenderer.render();
    }

    /**
     * Display choice buttons
     * @param {Array} choices - Array of choice objects {text, index}
     */
    showChoices(choices) {
        if (!this.elements.choicesContainer || !this.elements.continueButton) {
            return;
        }

        // A conversation that opens straight on choices still shows the NPC
        this.revealPortrait();
        
        // Clear existing choices; any render ends an open Ask about level (ask-chat.js reads the mark)
        this.elements.choicesContainer.innerHTML = '';
        delete this.elements.choicesContainer.dataset.askMenu;
        this._gates = [];
        this._gatedTags = null;
        
        if (!choices || choices.length === 0) {
            this.elements.choicesContainer.style.display = 'none';
            this.elements.continueButton.style.display = 'inline-block';
            this.setSkipRowVisible(true);
            return;
        }
        
        // Hide continue button and show choices
        this.elements.continueButton.style.display = 'none';
        this.setSkipRowVisible(false);
        this.elements.choicesContainer.style.display = 'flex';
        
        // A `#kind:<name>` tag inside a choice's brackets puts a kind icon beside it (choice-kinds.js);
        // a menu with no tagged choice renders exactly as before
        const withKinds = menuHasKinds(choices);
        // `#ask_about` and `#needs:` choices are greyed or hidden (choice-gate.js); a menu with neither renders as before
        const gateCtx = choicesNeedGate(choices) ? gateContextFor(this.npc?.id) : undefined;
        this._gatedTags = gateCtx !== undefined ? choices.map((c) => c.tags) : null;

        // Create button for each choice (up to 9 choices can have number shortcuts)
        choices.forEach((choice, idx) => {
            const choiceButton = document.createElement('button');
            choiceButton.className = 'person-chat-choice-button';
            choiceButton.dataset.index = idx;
            
            // Add number prefix for choices 1-9
            const text = idx < 9 ? `${idx + 1}. ${displayDashes(choice.text)}` : displayDashes(choice.text);
            if (withKinds) fillKindButton(choiceButton, text, choice.tags);
            else choiceButton.textContent = text;
            
            if (gateCtx !== undefined) {
                this._gates[idx] = gateOf(choice.tags, gateCtx);
                applyGate(choiceButton, this._gates[idx]);
            }
            // An Ask about row (ask-menu.js) brings its own: greyed when it costs more influence than is held, else its cost
            if (choice.gate) applyGate(choiceButton, choice.gate);
            else if (choice.cost) applyCost(choiceButton, choice.cost);
            
            this.elements.choicesContainer.appendChild(choiceButton);
        });
        // The ResizeObserver also catches this; a browser without one still gets the cue.
        this.updateScrollCue();
        this.syncInfluence();

        console.log(`✅ Displayed ${choices.length} choices`);
    }
    
    /** The gate of the choice at `i` in the last rendered menu: null, {askAbout}, {hidden} or {reason}. */
    choiceGateAt(i) {
        return (this._gates && this._gates[i]) || null;
    }

    /** One nudge line under the choices (a greyed choice's reason); '' removes it. Replaced, never stacked. */
    showAskLeft(text) {
        return showAskLeft(this.elements?.choicesContainer, text);
    }

    showChoiceNudge(text) {
        const box = this.elements.choicesContainer;
        if (!box) return null;
        return showNudge(box, text);
    }

    /**
     * Hide choices and restore continue button
     */
    hideChoices() {
        if (this.elements.choicesContainer && this.elements.continueButton) {
            this.elements.choicesContainer.innerHTML = '';
            this.elements.choicesContainer.style.display = 'none';
            this.elements.continueButton.style.display = 'inline-block';
            this.setSkipRowVisible(true);
        }
    }
    
    /**
     * Get choice button elements for event binding
     * @returns {Array} Array of choice button elements
     */
    getChoiceButtons() {
        return Array.from(this.elements.choicesContainer?.querySelectorAll('.person-chat-choice-button') || []);
    }
    
    /**
     * Clear dialogue and reset UI
     */
    /**
     * Show the continue button to indicate player can advance
     * @param {Function} onContinueClick - Callback when continue button is clicked
     */
    showContinueButton(onContinueClick) {
        if (!this.elements.continueButton) {
            return;
        }
        
        this.elements.continueButton.style.display = 'inline-block';
        this.setSkipRowVisible(true);
        
        // Remove any existing listeners
        const newButton = this.elements.continueButton.cloneNode(true);
        this.elements.continueButton.parentNode.replaceChild(newButton, this.elements.continueButton);
        this.elements.continueButton = newButton;
        
        // Add click listener
        if (onContinueClick) {
            this.elements.continueButton.addEventListener('click', onContinueClick);
        }
    }
    
    /**
     * Hide the continue button
     */
    hideContinueButton() {
        if (this.elements.continueButton) {
            this.elements.continueButton.style.display = 'none';
        }
        this.setSkipRowVisible(false);
    }
    
    reset() {
        this.currentSpeaker = null;
        this.hasContinued = false;
        
        if (this.elements.dialogueText) {
            this.elements.dialogueText.textContent = '';
        }
        if (this.elements.choicesContainer) {
            this.elements.choicesContainer.innerHTML = '';
            this.elements.choicesContainer.style.display = 'none';
        }
    }
    
    /**
     * Tear down renderers, timers and listeners. Called from the minigame's cleanup() so the
     * portrait renderers (including the video-call PiP) release their resize listeners / rAF loops.
     */
    /** Show "More below" while the caption runs past its bottom edge; hide it at the end. */
    /**
     * Phone width: set --pc-portrait-h, the portrait section's height, from the chat box and
     * the device pixel ratio (phonePortraitSize), so the pixel scale is one for the whole
     * conversation and changes only when the viewport does. Wider screens leave it unset.
     */
    updatePortraitHeight() {
        const main = this.elements && this.elements.mainContent;
        const sec = this.elements && this.elements.portraitSection;
        if (!main || !sec) return;
        this.placeInfluenceHeader();
        const phone = typeof window !== 'undefined' && window.innerWidth <= 600;
        const h = main.getBoundingClientRect().height;
        if (!phone || !(h > 0)) {
            main.style.removeProperty('--pc-portrait-h');
            this._phoneFrameCanvasPx = null;
            this.applyPhoneScale();
            return;
        }
        const dpr = window.devicePixelRatio || 1;
        const { scale, cssHeight } = phonePortraitSize(h, dpr);
        // On the main box so the portrait section (its min-height) and the caption (its
        // max-height) both read it
        main.style.setProperty('--pc-portrait-h', cssHeight + 'px');
        this._phoneFrameCanvasPx = scale * PHONE_FRAME_PX;
        this.applyPhoneScale();
    }

    /**
     * Share of the chat's width the caption column takes on a sideways phone, from the CSS
     * (--pc-caption-col, set only in that layout), or 0 where the caption is a band.
     */
    captionColumnShare() {
        const root = this.elements && this.elements.root;
        if (!root || typeof getComputedStyle !== 'function') return 0;
        const value = getComputedStyle(root).getPropertyValue('--pc-caption-col') || '';
        return value.trim().endsWith('%') ? (parseFloat(value) || 0) / 100 : 0;
    }

    /** Hand the viewport's portrait height (canvas px) and the caption column to the portrait renderer, or clear them. */
    applyPhoneScale() {
        if (this.portraitRenderer && typeof this.portraitRenderer.setFixedHeight === 'function') {
            this.portraitRenderer.setFixedHeight(this._phoneFrameCanvasPx || null);
        }
        if (this.portraitRenderer && typeof this.portraitRenderer.setCaptionColumn === 'function') {
            this.portraitRenderer.setCaptionColumn(this.captionColumnShare());
        }
    }

    updateScrollCue() {
        const area = this.elements?.captionArea;
        const more = this.elements?.moreBelow;
        if (!area || !more) return false;
        // Padding is not "more": only a whole line or more under the edge is
        const below = hiddenBelowPx(area) >= MORE_LINE_PX;
        if (more.hidden === below) more.hidden = !below;
        return below;
    }

    /** One "More below" step: only the part of the strip that lies over the caption counts as covered
     * (in the lane, or under a lifted caption column, it covers nothing). */
    scrollMoreBelow() {
        const area = this.elements?.captionArea;
        const more = this.elements?.moreBelow;
        if (!area) return 0;
        let coverPx = 0;
        try {
            if (more && !more.hidden) coverPx = stripOverlapPx(area.getBoundingClientRect(), more.getBoundingClientRect());
        } catch (e) { /* no layout (tests): nothing covered */ }
        return scrollCaptionOn(area, { coverPx, reduced: prefersReducedMotion() });
    }

    destroy() {
        this._stripScroll?.detach();
        this._stripScroll = null;
        if (this._boxObserver) { this._boxObserver.disconnect(); this._boxObserver = null; }
        if (this._onBoxChange && typeof window !== 'undefined' && window.removeEventListener) window.removeEventListener('resize', this._onBoxChange);
        if (this._captionObserver) {
            this._captionObserver.disconnect();
            this._captionObserver = null;
        }
        if (this._onCaptionChange) {
            if (typeof window !== 'undefined' && window.removeEventListener) window.removeEventListener('resize', this._onCaptionChange);
            this.elements?.captionArea?.removeEventListener?.('scroll', this._onCaptionChange);
            this._onCaptionChange = null;
        }
        if (this.callTimerInterval) {
            clearInterval(this.callTimerInterval);
            this.callTimerInterval = null;
        }
        if (this.pipRenderer) {
            this.pipRenderer.destroy();
            this.pipRenderer = null;
        }
        if (this.portraitRenderer) {
            this.portraitRenderer.destroy();
            this.portraitRenderer = null;
        }
        this._chatInfluence?.destroy();
        this._chatInfluence = null;
    }

    /**
     * Influence bar and tells for a social character (06 N4, P4-E).
     * A non-social NPC, which is every m01 to m08 conversation, mounts nothing.
     */
    _social() {
        if (!this._chatInfluence) {
            this._chatInfluence = new ChatInfluence({
                parent: () => this.elements?.talkRightArea || null,
                mount: 'person-chat',
                place: 'start',
                headerClass: 'person-chat-header',
                onBand: (band) => this.portraitRenderer?.setInfluenceBand?.(band)
            });
        }
        return this._chatInfluence;
    }

    /** "Influence 2" beside the person's name, while the name on screen is theirs (influence-view.js). */
    syncInfluence() {
        syncInfluenceLabel(this.elements?.speakerName, this._influenceShown ? labelFor(gateContextFor(this.npc?.id)) : '');
    }

    /** Influence changed while the chat is open (ui/influence-notice.js): the number, and "Ask about..." greyed or not. */
    refreshInfluence() {
        this.syncInfluence();
        this._gates = regate(this.elements?.choicesContainer, this._gatedTags, this.npc?.id) || this._gates;
    }

    mountInfluenceBar(npcId) {
        // One influence on screen: a person with the number to spend shows that, never the older bar as well
        if (labelFor(gateContextFor(npcId))) return null;
        this.placeInfluenceHeader(false);   // a remount looks for its header above the speaker name
        const bar = this._social().mountBar(npcId);
        this.placeInfluenceHeader();
        return bar;
    }
    mountPretext(opts) {
        this.placeInfluenceHeader(false);
        const out = this._social().mountPretext(opts);
        this.placeInfluenceHeader();
        return out;
    }

    /**
     * On an upright phone the influence bar lies over the foot of the portrait, which never scrolls:
     * inside the caption it went out of view with the later choices. Everywhere else, and on a pretext
     * call (its list of tells is too tall for the portrait), it sits above the speaker's name.
     */
    placeInfluenceHeader(phone = typeof window !== 'undefined' && window.innerWidth <= 600) {
        const header = this._chatInfluence?.header;
        const { portraitSection, talkRightArea } = this.elements || {};
        if (!header || !portraitSection || !talkRightArea) return;
        const target = phone && !this._chatInfluence.session ? portraitSection : talkRightArea;
        if (header.parentElement === target) return;
        target.insertBefore(header, target === talkRightArea ? target.firstChild : null);
    }

    refreshPretext() { return this._social().refresh(); }
    socialHeaderState() { return this._chatInfluence ? this._chatInfluence.state() : null; }

    /**
     * Show a notification message with auto-fade
     * @param {string} message - Message to display
     * @param {string} type - Type of notification: 'info', 'success', 'warning', 'error'
     * @param {number} duration - Duration to show message (ms)
     */
    showNotification(message, type = 'info', duration = 2000) {
        // Create the shared stack container on first use
        if (!this._notificationContainer) {
            this._notificationContainer = document.createElement('div');
            this._notificationContainer.style.cssText = `
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translateX(-50%);
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 8px;
                z-index: 10000;
                pointer-events: none;
            `;
            document.body.appendChild(this._notificationContainer);
        }

        const borderColor = type === 'success' ? '#27ae60'
                          : type === 'warning'  ? '#f39c12'
                          : type === 'error'    ? '#e74c3c'
                          : '#2980b9';

        const notification = document.createElement('div');
        notification.className = `person-chat-notification ${type}`;
        notification.textContent = message;
        notification.style.cssText = `
            padding: 20px 40px;
            background: rgba(0, 0, 0, 0.9);
            color: ${borderColor};
            border: 2px solid ${borderColor};
            border-radius: 4px;
            font-family: 'VT323', monospace;
            font-size: 18px;
            text-align: center;
            max-width: 80vw;
            word-wrap: break-word;
            opacity: 0;
            transition: opacity 0.2s ease-in;
        `;

        // Prepend so new messages appear at the top, pushing older ones down
        this._notificationContainer.prepend(notification);

        // Fade in
        requestAnimationFrame(() => { notification.style.opacity = '1'; });

        setTimeout(() => {
            notification.style.transition = 'opacity 0.3s ease-out';
            notification.style.opacity = '0';
            setTimeout(() => {
                notification.remove();
                if (this._notificationContainer.children.length === 0) {
                    this._notificationContainer.remove();
                    this._notificationContainer = null;
                }
            }, 300);
        }, duration);
    }
}

