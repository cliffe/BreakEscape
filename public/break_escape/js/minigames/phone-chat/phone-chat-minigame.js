/**
 * PhoneChatMinigame - Main Controller
 * 
 * Extends MinigameScene to provide Phaser-based phone chat functionality.
 * Orchestrates UI, conversation, and history management for NPC interactions.
 * 
 * @module phone-chat-minigame
 */

import { MinigameScene } from '../framework/base-minigame.js';
import PhoneChatUI from './phone-chat-ui.js';
import PhoneChatConversation from './phone-chat-conversation.js';
import PhoneChatHistory from './phone-chat-history.js';
import InkEngine from '../../systems/ink/ink-engine.js';
import { attachPretext } from '../person-chat/person-chat-pretext.js';
import { processGameActionTags, pushSetGlobalsToStory, isVerdictTag, pushDeductionGlobalsToStory, choiceAsksEnding, confirmEndingBeforeChoice, holdChoicesWhileAsking, guardChoiceTaps } from '../helpers/chat-helpers.js';
import { partitionSlowTags } from '../person-chat/person-chat-pending-reply.js';
import { classifyPhoneLine, displayPhoneLine, phoneStepLines } from './phone-chat-speaker.js';
import { choiceIndexFromKey, menuShouldLapse, isKeepOpenTag, isHomeStubMenu } from './phone-chat-choices.js';
import { whenSessionOverlayClosed } from '../../utils/session-overlay-pause.js';
import { openModalCount } from '../../ui/modal-stack.js';
import { displayDashes } from '../../utils/display-dashes.js';
import { escapeHtml } from '../../utils/escape-html.js';
import { phoneCloseLocked, phoneEscapeAction, FORCED_CALL_END_CLOSE_MS, TERMINAL_CALL_END_READ_MS } from './phone-call-lock.js';
import { isVoicedCall, threadSpeaks, phoneLineVoice, outcomeLineVoice, PhoneCallVoice, stepDeliveries, voicedCallKnots, callUnfinished, callStartKnots, callHomeKnot, savedCallPositionFinished } from './phone-call-voice.js';
import TTSManager from '../../systems/tts-manager.js';
import { deliveryFromTags } from '../../systems/tts-delivery.js';
import { resolvePhoneApp, npcDmFields, profileLaunch } from './phone-app.js';
import { placeCallFromTags } from './phone-ring-config.js';
import { startRingback, DIAL_MS, RING_OUT_MS, NO_ANSWER_BEAT_MS } from './phone-dial.js';
import { ANSWER_BEAT_MS, BUSY_RING_MS, SEEN_BEAT_MS, bannerEdge, screenFractionOf, openRingView, seenText, READ_VIEW_MS, messageSeenText, noAnswerText, fightingText, angryText, angryForGoodText, isOnScreen } from './phone-ring-view.js';
import { startSightFlash, FLASH_MS } from '../../systems/callee-sight-flash.js';

// (kept in this file, not phone-ring-config: the phone tests rebuild this file with a fixed import list)
/**
 * `# lookup:<blank>|<question>` among a step's tags (ca03 open-book call): the call puts the
 * caller on hold and opens the research browser to find `blank`. The question is optional and
 * may contain colons (the pipe, not the colon, ends the blank id). `{ found, blank, question }`.
 */
export function lookupFromTags(tags) {
    for (const raw of (Array.isArray(tags) ? tags : [])) {
        const t = String(raw ?? '').trim();
        const m = t.match(/^lookup\s*:\s*([A-Za-z0-9_]+)\s*(?:\|\s*([\s\S]*))?$/i);
        if (m) return { found: true, blank: m[1], question: (m[2] || '').trim() };
    }
    return { found: false, blank: null, question: '' };
}


/** How long a ringer call's screen holds on "Call ended m:ss" before it closes (plan 2.5). */
const CALL_ENDED_BEAT_MS = 900;
// A call that ends itself keeps the phone open this long so the last line can be read (F1).
const CALL_LAST_LINE_HOLD_MS = 1500;
/** The hold re-armed on coming back from the Notepad or the Casebook is never shorter than this (the first hold keeps its own timing). */
export const RETURN_HOLD_MIN_MS = 3000;
/**
 * Read floor for a call that ends on #exit_conversation after an NPC line (EH1, 20 Dec). Each line
 * gets 50 ms a character from the moment it has typed out (20 characters a second, about 200 words a
 * minute: an unhurried read of a line the player did not choose), never less than the 1.5 s hold above
 * and never more than 6 s, since a tap closes it anyway. Exported for the tests.
 */
export const EXIT_READ_MS_PER_CHAR = 50;
export const EXIT_READ_MAX_MS = 6000;
/** A text thread closing itself waits this long at most while its last lines are still below the fold. */
export const EXIT_UNSEEN_MAX_MS = 30000;
const EXIT_UNSEEN_POLL_MS = 250;
export function exitLineReadMs(chars) {
    const n = Math.max(0, Number(chars) || 0);
    return Math.min(EXIT_READ_MAX_MS, Math.max(CALL_LAST_LINE_HOLD_MS, n * EXIT_READ_MS_PER_CHAR));
}
/**
 * How long a self-closing call holds before it closes: at least `floorMs` (today's beat), longer while
 * the batch's last line still needs reading. `mark` is { deadline } from _markLineTyped, or null.
 */
export function exitHoldMs(mark, now, floorMs) {
    const left = mark && Number.isFinite(mark.deadline) ? mark.deadline - now : 0;
    return Math.round(Math.min(Math.max(floorMs, left), Math.max(floorMs, EXIT_READ_MAX_MS)));
}
/** Index of a batch's last non-blank line (the exit line whose clip a press hangs up), or -1. */
export function lastSpokenIndex(messages) {
    for (let i = (messages?.length || 0) - 1; i >= 0; i--) if (String(messages[i] ?? '').trim()) return i;
    return -1;
}
/** Sweep item 10: while a terminal-look call's last clip is still playing, poll this often, up to the cap. */
const TERMINAL_CLIP_POLL_MS = 200;
const TERMINAL_CLIP_WAIT_CAP_MS = 8000;

/** Busy retries (300 ms apart) before a pending choice refresh gives up: about 20 s */
const CHOICE_RETRY_LIMIT = 66;

/** The npcIds of the carried phone(s) with this phoneId; null when there is none, or one lists nobody (show all). */
export function deviceContactIds(items, phoneId) {
    const lists = (items || []).map(item => item?.scenarioData)
        .filter(data => data?.type === 'phone' && data.phoneId === phoneId)
        .map(data => data.npcIds);
    if (!lists.length || lists.some(ids => !Array.isArray(ids) || !ids.length)) return null;
    return [...new Set(lists.flat())];
}

// A saved phone story asks for an early sync (BL1), at most one requestSoon() per gap;
// a save inside the gap sends one trailing request when it ends.
export const PHONE_SYNC_GAP_MS = 5000;
let phoneSyncLastAt = -Infinity;
let phoneSyncTrailing = null;
export function requestPhoneSync(now = Date.now()) {
    const sync = (typeof window !== 'undefined') ? window.stateSync : null;
    if (!sync?.requestSoon) return;
    if (phoneSyncTrailing) return;
    const wait = phoneSyncLastAt + PHONE_SYNC_GAP_MS - now;
    if (wait <= 0) {
        phoneSyncLastAt = now;
        sync.requestSoon();
        return;
    }
    phoneSyncTrailing = setTimeout(() => {
        phoneSyncTrailing = null;
        phoneSyncLastAt = Date.now();
        window.stateSync?.requestSoon?.();
    }, wait);
    phoneSyncTrailing.unref?.();
}
// Tests: forget the last request and any pending trailing one.
export function resetPhoneSyncThrottle() {
    if (phoneSyncTrailing) clearTimeout(phoneSyncTrailing);
    phoneSyncTrailing = null;
    phoneSyncLastAt = -Infinity;
}

export class PhoneChatMinigame extends MinigameScene {
    // Newest lines are last, so getState().text keeps the tail when it must cut.
    static keepsTextTail = true;

    /**
     * Create a PhoneChatMinigame instance
     * @param {HTMLElement} container - Container element
     * @param {Object} params - Configuration parameters
     */
    constructor(container, params) {
        super(container, params);
        
        // Debug logging
        console.log('📱 PhoneChatMinigame constructor called with:', { container, params });
        console.log('📱 this.params after super():', this.params);
        
        // Ensure params exists (use this.params from parent)
        const safeParams = this.params || {};
        console.log('📱 safeParams:', safeParams);
        
        // Validate required params
        if (!safeParams.npcId && !safeParams.phoneId) {
            console.error('❌ Missing required params. npcId:', safeParams.npcId, 'phoneId:', safeParams.phoneId);
            throw new Error('PhoneChatMinigame requires either npcId or phoneId');
        }
        
        // Get NPC manager from window (set up by main.js)
        if (!window.npcManager) {
            throw new Error('NPCManager not found. Ensure main.js has initialized it.');
        }
        
        this.npcManager = window.npcManager;
        this.inkEngine = new InkEngine();
        
        // Initialize modules (will be set up in init())
        this.ui = null;
        this.conversation = null;
        this.history = null;
        
        // State
        this.currentNPCId = safeParams.npcId || null;
        this.phoneId = safeParams.phoneId || 'player_phone';
        // Filter contacts to these NPCs. A toast tap or a ringer call opens the phone without the list,
        // so it comes from the device itself: a contact outside npcIds stays unlisted until it has a thread
        this.allowedNpcIds = safeParams.npcIds || deviceContactIds(window.inventory?.items, this.phoneId);
        this.isConversationActive = false;
        this._menuHoldChose = false;
        this._outgoingConnected = false;   // set by _connectOutgoing once someone answers
        
        console.log('📱 PhoneChatMinigame created', {
            npcId: this.currentNPCId,
            phoneId: this.phoneId,
            allowedNpcIds: this.allowedNpcIds
        });
    }
    
    /**
     * Initialize the minigame UI and components
     */    /** Test bridge state (see MinigameScene.getTestState). */
    getTestState() {
        const base = super.getTestState();
        // The rendered buttons carry the plain '.choice-button' class (see
        // phone-chat-ui.js) — not '.phone-chat-choice-button'/'.person-chat-choice-button',
        // which never exist in the DOM and previously left choiceButtons always
        // empty, so awaitingChoice was always false and choose()/clickText()
        // could never select a phone conversation option.
        const choiceButtons = Array.from(
            this.container?.querySelectorAll('.choice-button') || []
        ).filter(el => el.offsetParent !== null);
        // The contact list is a separate stage before any dialogue exists: until
        // a contact is opened there are no choices and no text, so a test driver
        // sees an empty conversation and concludes the phone is broken. Expose
        // the list as selectable controls so it can open one.
        const contacts = Array.from(
            this.container?.querySelectorAll('.contact-item') || []
        ).filter(el => el.offsetParent !== null).map((el, i) => ({
            index: i,
            npcId: el.dataset.npcId || null,
            label: (el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 200)
        }));
        return {
            ...base,
            npcId: this.currentNPCId || null,
            phoneId: this.phoneId,
            contacts,
            awaitingContactSelection: contacts.length > 0 && !this.isConversationActive,
            conversationActive: !!this.isConversationActive,
            dialogue: {
                npcId: this.currentNPCId || null,
                text: (this.container?.querySelector('.phone-chat-dialogue-text, .person-chat-dialogue-text')?.innerText || '').trim(),
                choices: choiceButtons.map((btn, i) => ({
                    number: i + 1,
                    index: i,
                    text: (btn.dataset.text ?? btn.innerText ?? '').trim().slice(0, 300)
                })),
                awaitingChoice: choiceButtons.length > 0,
                ended: !!this.conversation?.storyEnded
            },
            se: this.ui?.socialHeaderState?.() || null
        };
    }


    init() {
        // Set cancelText to "Close" before calling parent init
        if (!this.params.cancelText) {
            this.params.cancelText = 'Close';
        }
        // A ringer call (phone calls plan 2.5) has no Cancel: End call is the way out
        if (this.params.ringerCall) this.params.showCancel = false;
        
        // Call parent init to set up basic structure
        super.init();
        
        // Ensure params exists
        const safeParams = this.params || {};
        
        // The device's look: its `app` block, else the contacts' phoneTheme (unchanged for
        // every phone without an app). Written back to the params so a chat reopened after
        // a profile or a minigame keeps it.
        const firstNpcId = safeParams.npcId || (Array.isArray(this.allowedNpcIds) ? this.allowedNpcIds[0] : null);
        const resolved = resolvePhoneApp({
            params: safeParams,
            npc: firstNpcId ? this.npcManager.getNPC(firstNpcId) : null
        });
        if (resolved.app) safeParams.app = resolved.app;
        if (resolved.theme) safeParams.theme = resolved.theme;
        this.appTheme = resolved.theme || null;

        // Customize header
        // The app title and params.title are plain text (scenario data): escaped before HTML
        const esc = (v) => escapeHtml(displayDashes(String(v)));
        if (resolved.app?.title) {
            this.headerElement.innerHTML = `
            <h3>${esc(resolved.app.title)}</h3>
            <p>Direct messages</p>
        `;
        } else {
            this.headerElement.innerHTML = `
            <h3>${esc(safeParams.title || 'Phone')}</h3>
            <p>Messages and conversations</p>
        `;
        }
        
        // Initialize UI
        this.ui = new PhoneChatUI(this.gameContainer, safeParams, this.npcManager, this.allowedNpcIds);
        this.ui.render();
        
        // C-PH2: the notepad action belongs to the phone, not the framework controls row below it
        // (that row overlapped the HUD on small screens). Anchor it on the device — the status bar
        // when the phone has one, else the contact-list header, else the screen. Not on a ringer
        // call: startNotesMinigame would replace the call (row 32) and the phone would reopen as a
        // plain thread carrying a stale ringerCall (A2a_NOTES, R3 M2).
        if (!this.params.ringerCall) {
            const notebookBtn = document.createElement('button');
            notebookBtn.type = 'button';
            notebookBtn.className = 'phone-notepad-btn';
            notebookBtn.id = 'minigame-notebook';
            notebookBtn.setAttribute('aria-label', 'Add to Notepad');
            notebookBtn.setAttribute('title', 'Add to Notepad');
            notebookBtn.innerHTML = '<img src="/break_escape/assets/icons/notes.png" alt="" class="icon-small notepad-btn-icon"> Notepad';
            const host = this.gameContainer.querySelector('.phone-header')
                || this.gameContainer.querySelector('.contact-list-header')
                || this.gameContainer.querySelector('.phone-screen');
            if (host) host.appendChild(notebookBtn);
        }
        
        // Set up event listeners
        this.setupEventListeners();

        // The player's phone registers with the ringer, so a call rings inside it (row 10)
        this._registerWithRinger();
        
        console.log('✅ PhoneChatMinigame initialized');
        
        // Call onInit callback if provided (used for returning from notes)
        if (safeParams.onInit && typeof safeParams.onInit === 'function') {
            safeParams.onInit(this);
        }
    }
    
    /**
     * Set up event listeners for UI interactions
     */
    setupEventListeners() {
        // Terminal theme and call screen: the Skip button in its fixed slot, or Space/Enter, skips. A tap
        // on the thread no longer skips (a late one could pick a reply that took its place); it lights the
        // Skip button for a moment instead, and does nothing else.
        if (this.ui.isTerminalTheme || this.ui.isCallMode) {
            this.ui.onSkipPress = () => this._onSkipButton();
            this.addEventListener(this.ui.elements.messagesContainer, 'click', (e) => this.ui.nudgeSkipButton?.(e));
            this.addEventListener(document, 'keydown', (e) => this._onSkipKey(e));
        }
        // Contact list item clicks
        this.addEventListener(this.ui.elements.contactList, 'click', (e) => {
            const contactItem = e.target.closest('.contact-item');
            if (contactItem) {
                const npcId = contactItem.dataset.npcId;
                if (this.openJudgedContact(npcId)) return;
                this.openConversation(npcId);
                // "Call to talk" can come up where the row was: a double tap must not ring
                window.MinigameFramework?.viewSwapped?.(this);
            }
        });

        // "View profile" under a contact's handle: opens the OSINT browser at that person
        this.addEventListener(this.ui.elements.conversationHeader, 'click', (e) => {
            const link = e.target.closest?.('.npc-profile-link');
            if (!link) return;
            e.preventDefault?.();
            this.openContactProfile(this.currentNPCId);
        });
        
        // Back button (return to contact list). A forced call has none: leaving the
        // thread for the list was a way out of it.
        if (phoneCloseLocked(this.params) && this.ui.elements.backButton) {
            this.ui.elements.backButton.style.display = 'none';
        }
        this.addEventListener(this.ui.elements.backButton, 'click', () => {
            if (phoneCloseLocked(this.params)) return;
            this.closeConversation();
        });
        // A call screen's end-call button does what the back arrow does, and a forced
        // call has none either
        if (this.ui.elements.callEndButton) {
            if (phoneCloseLocked(this.params)) this.ui.elements.callEndButton.style.display = 'none';
            this.addEventListener(this.ui.elements.callEndButton, 'click', () => {
                if (phoneCloseLocked(this.params)) return;
                this.closeConversation();
            });
        }
        
        // A ringer call can look at the Notepad or the Casebook and come back to the same choice
        if (this.params.ringerCall) {
            const { callNotesButton, callCasebookButton } = this.ui.elements;
            // The buttons follow the call's state (phone-chat-ui syncPanelButtons): live only while it rests on its choices
            this.ui.panelState = () => this._panelState();
            this.ui.casebookHeld = () => !!this._heldCasebook();
            this.ui.syncPanelButtons();
            if (callNotesButton) this.addEventListener(callNotesButton, 'click', (e) => { e.stopPropagation(); this._openPanelOverCall('notes'); });
            if (callCasebookButton) this.addEventListener(callCasebookButton, 'click', (e) => { e.stopPropagation(); this._openPanelOverCall('casebook'); });
        } else {
            this.ui.elements.callNotesButton?.remove();
            this.ui.elements.callCasebookButton?.remove();
        }

        // A ringer call: the × is End call (row 25), never complete(false) / minigame_failed
        if (this.params.ringerCall && !phoneCloseLocked(this.params)) {
            const closeBtn = this.container?.querySelector('#minigame-close');
            if (closeBtn) {
                const endBtn = closeBtn.cloneNode(true);   // drops the base complete(false) listener
                endBtn.setAttribute('aria-label', 'End call');
                endBtn.setAttribute('title', 'End call');
                closeBtn.replaceWith(endBtn);
                this.addEventListener(endBtn, 'click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    this.closeConversation();
                });
            }
        }

        // Notepad button (context-aware: saves contact list or conversation)
        const notebookBtn = document.getElementById('minigame-notebook');
        if (notebookBtn) {
            this.addEventListener(notebookBtn, 'click', () => {
                // Check which view is currently active
                const currentView = this.ui.getCurrentView();
                if (currentView === 'conversation' && this.currentNPCId) {
                    this.saveConversationToNotepad();
                } else {
                    this.saveContactListToNotepad();
                }
            });
        }
        
        guardChoiceTaps(this, this.ui.elements.choicesContainer, '.choice-button');

        // Choice button clicks
        this.addEventListener(this.ui.elements.choicesContainer, 'click', (e) => {
            const choiceButton = e.target.closest('.choice-button');
            if (choiceButton) {
                const choiceIndex = parseInt(choiceButton.dataset.index);
                // The "message sent" sound plays in handleChoice, once the choice is taken
                this._chooseOnce(choiceIndex);
            }
        });
        
        // Keyboard shortcuts
        this.addEventListener(document, 'keydown', (e) => {
            this.handleKeyPress(e);
        });
    }
    
    /**
     * Phone calls row 10: a text phone-chat (not a call, a voiced or forced chat, a pretext
     * call or a cutscene) registers with the ringer while it is open. The ringer decides, per
     * caller, whether this is the caller's own phone.
     */
    _registerWithRinger() {
        const p = this.params || {};
        if (p.ringerCall || p.voiced === true || p.disableClose === true || p.pretextCallId || p.cutscene === true) return;
        window.phoneRinger?.registerPhone?.(this);
    }

    /** What the ringer needs to reopen this phone after a call: its params and the thread it was on (null: the list). */
    callReopenState() {
        const params = { ...this.params };
        delete params._closingForCall;
        return { params, thread: this.currentNPCId || null };
    }

    /** An incoming call rings inside the phone (row 10): see PhoneChatUI.showIncomingCall. */
    showIncomingCall(view) {
        // A full (non-held) panel is a new ring or Connecting: the next hold starts unchosen.
        if (!view?.menuHold) this._menuHoldChose = false;
        this.ui?.showIncomingCall?.(view);
    }
    hideIncomingCall() {
        // Hang up, decline, or the panel coming down: a later call must not inherit the choice.
        this._menuHoldChose = false;
        this.ui?.hideIncomingCall?.();
    }

    /**
     * True while a choice menu is showing or a line is still typing (or a choice is in flight).
     * The ringer reads this so an incoming call does not take over mid-choice on another contact.
     */
    incomingCallShouldWait() {
        if (!this.currentNPCId) return false;
        if (this.ui?._choicesUp?.()) return true;
        return this.incomingCallReplyBusy();
    }

    /**
     * True while a line is still typing or a chosen reply is in flight. After the player picks
     * a reply during a menu hold, the ringer waits only for this, then opens even if a new menu
     * is showing (HaX's hub).
     */
    incomingCallReplyBusy() {
        if (!this.currentNPCId) return false;
        const ui = this.ui;
        if (ui?.isTypewriting?.()) return true;
        if (this._paceWake || ui?._paceActive) return true;
        if (this._handlingChoice || this._textExitHold) return true;
        const ind = ui?.elements?.typingIndicator;
        if (ind && ind.style && ind.style.display && ind.style.display !== 'none') return true;
        return false;
    }

    /** True once the player has picked a reply while a held call's strip was showing. */
    incomingCallHoldChose() { return this._menuHoldChose === true; }

    /**
     * Handle keyboard input
     * @param {KeyboardEvent} event - Keyboard event
     */
    handleKeyPress(event) {
        if (!this.gameState.isActive) return;
        // The full call panel covers the phone: a number key must not pick a reply nobody can see.
        // The held strip leaves the choices visible, so number keys still pick a reply.
        if (this.ui?.incomingCallShowing?.() && !this.ui?.incomingCallCollapsed?.() && /^[0-9]$/.test(event.key)) {
            event.preventDefault();
            return;
        }
        
        // The next menu takes the focus after a keyboard pick, so a held Enter would click through it
        if (event.repeat && (event.key === 'Enter' || event.key === ' ')
            && event.target?.closest?.('.choice-button')) {
            event.preventDefault();
            return;
        }

        switch(event.key) {
            case 'Escape': {
                // A forced call (disableClose) ignores Esc, as person-chat does
                const action = this._escapeActionFor(event);
                if (this.params?.ringerCall && action !== 'none') {
                    // Esc on a ringer call is End call (row 25), never complete(false)
                    event.preventDefault();
                    this.closeConversation();
                } else if (action === 'back') {
                    // Go back to contact list
                    event.preventDefault();
                    this.closeConversation();
                } else if (action === 'close') {
                    // Close minigame
                    this.complete(false);
                } else {
                    event.preventDefault();
                }
                break;
            }
                
            default: {
                // Quick choice selection: number keys 1-9
                if (this.ui.getCurrentView() !== 'conversation') break;
                const choices = this.ui.elements.choicesContainer.querySelectorAll('.choice-button');
                const choiceIndex = choiceIndexFromKey(event.key, choices.length);
                if (choiceIndex >= 0) {
                    event.preventDefault();
                    if (event.repeat) break;   // a held key is one pick, not one from every menu that follows
                    this._chooseOnce(choiceIndex);
                }
                break;
            }
        }
    }
    
    /**
     * What this Esc keydown does, decided once per event. Two document listeners see the
     * same keydown (handleKeyPress and the base Esc-to-close handler) and closeConversation
     * switches the view, so a second look would see the list and close the phone.
     */
    _escapeActionFor(event) {
        if (!this._escapeDecisions) this._escapeDecisions = new WeakMap();
        let action = event && typeof event === 'object' ? this._escapeDecisions.get(event) : undefined;
        if (!action) {
            // A held key repeats keydown: the first press goes back, a repeat must not then close the phone
            action = event && event.repeat ? 'none' : phoneEscapeAction(this.ui?.getCurrentView?.(), this.params);
            if (event && typeof event === 'object') this._escapeDecisions.set(event, action);
        }
        return action;
    }

    /**
     * The base Esc handler asks first: Esc that goes back (thread) or is ignored (forced
     * call) is ours, so the base handler must not close the phone. Only the list closes it.
     */
    handleEscapeKey(event) {
        return this._escapeActionFor(event) !== 'close';
    }

    /**
     * Esc on a ringer call is End call (handleKeyPress); the base Esc handler would
     * complete(false), so it is not kept, whatever the listener order (A2b R1 m1).
     */
    _dropBaseEscOnRingerCall() {
        if (!this.params?.ringerCall || !this._fallbackCloseHandler) return;
        document.removeEventListener('keydown', this._fallbackCloseHandler);
        this._fallbackCloseHandler = null;
    }

    /**
     * Start the minigame
     */
    async start() {
        super.start();
        this._dropBaseEscOnRingerCall?.();

        // Preload intro messages for NPCs without history. A ringer call already
        // names its contact, so it skips the whole-phone preload and opens at once.
        if (!(this.params?.ringerCall && this.currentNPCId)) {
            await this.preloadIntroMessages();
        }

        // Closed while the intros were preloading (open and close in quick succession),
        // or ended by another minigame opening over it (no complete(), so isActive was
        // still true: m10 R3 M-1, two calls 150 ms apart): the UI is torn down
        // (elements = {}), so there is no thread or list to show
        if (!this.gameState.isActive || this._ending) return;
        
        // If NPC ID provided, open that conversation directly
        if (this.currentNPCId) {
            // Track NPC context for tag processing and minigame return flow
            window.currentConversationNPCId = this.currentNPCId;
            window.currentConversationMinigameType = 'phone-chat';
            // A connected call reopened after a panel docks again (one still to dial docks when answered)
            if (!this.params?.dial) this._dock?.();
            // An outgoing call dials first: it opens the story only once someone answers
            if (this.params?.ringerCall?.direction === 'outgoing' && this.params.dial) {
                this._runDial();
            } else {
                this.openConversation(this.currentNPCId)
                    ?.then?.(() => this.endLostCall?.()); // a call reopened after a panel: its person may be gone
            }
        } else {
            // Show contact list for this phone
            window.currentConversationMinigameType = 'phone-chat';
            this.ui.showContactList(this.phoneId);
        }
        
        console.log('✅ PhoneChatMinigame started');
    }
    
    /**
     * Preload intro messages for NPCs that have no conversation history
     * This makes it look like messages exist before opening the conversation
     * 
     * UPDATED: Now reads lines until choices appear, not just one line.
     */
    async preloadIntroMessages() {
        // Get all NPCs for this phone
        let npcs = this.phoneId 
            ? this.npcManager.getNPCsByPhone(this.phoneId)
            : Array.from(this.npcManager.npcs.values());
        // The all-contacts list leaves out people in a previewed room (they have not met the player)
        if (!this.phoneId && !(this.allowedNpcIds && this.allowedNpcIds.length > 0)) {
            npcs = npcs.filter(n => !window.roomDormancy?.isNpcDormant?.(n.id));
        }
        
        // Filter to only allowed NPCs if npcIds was specified
        if (this.allowedNpcIds && this.allowedNpcIds.length > 0) {
            console.log(`🔍 Filtering NPCs for preload: allowed = ${this.allowedNpcIds.join(', ')}`);
            npcs = npcs.filter(npc => this.allowedNpcIds.includes(npc.id));
        }
        
        console.log('📱 Preloading intro messages for phone:', this.phoneId);
        console.log('📱 Found NPCs:', npcs.length, npcs.map(n => n.displayName));
        console.log('📱 All registered NPCs:', Array.from(this.npcManager.npcs.values()).map(n => ({ id: n.id, phoneId: n.phoneId, displayName: n.displayName })));
        
        for (const npc of npcs) {
            try {
                // Shared with the inventory's preload (PhoneChatConversation.preloadOpening)
                await PhoneChatConversation.preloadOpening(npc, this.npcManager, this.inkEngine);
            } catch (error) {
                console.warn(`⚠️ Could not preload intro for ${npc.id}:`, error);
            }
        }
        
        // Update phone badge after preloading messages
        if (window.updatePhoneBadge && this.phoneId) {
            window.updatePhoneBadge(this.phoneId);
        }
    }
    
    /**
     * Open a conversation with an NPC
     * @param {string} npcId - NPC identifier
     */
    /**
     * A contact that carries a pretext `callId` (a judged DM, such as a gatekeeper) is
     * reached through the same pretext card as a desk phone: prepare, then chat. Returns
     * true when it took the click. A chat already running that call (pretextCallId) and a
     * contact with no callId fall through to the plain open.
     */
    openJudgedContact(npcId) {
        const npc = this.npcManager.getNPC(npcId);
        if (!npc?.callId || this.params?.pretextCallId) return false;
        if (typeof window.startPretextCall !== 'function') return false;
        // Carry this DM list's device app frame into the judged chat (item 1): the
        // runtime gameScenario holds no device definitions, so the judged chat cannot
        // resolve the app by phoneId the way it would from a device in hand.
        window.startPretextCall(npc.callId, { npcId, channel: 'phone', app: this.params?.app || null });
        return true;
    }

    /**
     * Open the OSINT browser at this contact's profile through the minigame starter
     * registry (the `# trigger_minigame` route). The chat is paused, not ended: closing
     * the browser normally reopens the same thread.
     */
    openContactProfile(npcId) {
        const { profile } = npcDmFields(this.npcManager.getNPC(npcId));
        const launcher = window.inkMinigameLaunch;
        if (!profile || typeof launcher?.launchFromChat !== 'function') return false;
        return launcher.launchFromChat(this, 'osint-workstation', profileLaunch(profile));
    }

    async openConversation(npcId) {
        // A panel return is read once, here, so no path below can leave it for a later form return
        this._panelReturn = this.params?.panelReturn === true;
        if (this.params) this.params.panelReturn = false;
        this._resetSkip();   // a skip pressed in the last thread must not carry into this one
        this._ringerFirstLineShown = false;
        this._messageSent = false;   // the first message of each opening shrinks the phone (someone in the building)
        this._endingVisit = null;   // each thread or connected call is one visit: a "Keep going" elsewhere does not carry
        // The phone was closed before this ran (a deferred reopen, e.g. back from notes)
        if (!this.gameState.isActive) return;
        const npc = this.npcManager.getNPC(npcId);
        if (!npc) {
            console.error(`❌ NPC not found: ${npcId}`);
            this.ui.showNotification('Contact not found', 'error');
            // C-PH4: fall back to the contact list so the player sees the list (or its empty
            // state) instead of a blank screen behind the toast.
            this._undock?.();
            this.ui.showContactList(this.phoneId);
            return;
        }
        
        // A scene closes talk (systems/talk-closed.js, window.talkClosed): a listed contact's thread refuses; calls are left alone
        const closed = window.talkClosed;
        if (!this.params?.ringerCall && !this._outgoingConnected && closed?.phoneTalkClosed?.(npcId) === true) {
            this.ui.showNotification(closed.talkClosedLine?.() || 'Not now.', 'info', 4000);
            this._undock?.();
            this.ui.showContactList(this.phoneId);
            return;
        }
        console.log(`💬 Opening conversation with ${npc.displayName || npcId}`);
        // Opened from the contact list, where toasts paint: the thread is now a chat (chatOpen), so
        // a toast just painted is pulled back and the waiting and deferred ones go into the hold,
        // shown spaced once the thread closes (toast plan P, M1)
        const fromList = this.ui?.getCurrentView?.() === 'contact-list';
        
        // Update current NPC
        this.currentNPCId = npcId;
        if (fromList) window.holdRecentNotifications?.();
        this._menuHoldChose = false;
        
        // Track NPC context for tag processing and minigame return flow
        window.currentConversationNPCId = npcId;
        window.currentConversationMinigameType = 'phone-chat';
        
        // Initialize conversation modules
        this.history = new PhoneChatHistory(npcId, this.npcManager);
        const conversation = new PhoneChatConversation(npcId, this.npcManager, this.inkEngine);
        this.conversation = conversation;
        // After each await: the phone may have closed (cleanup() nulls this.conversation)
        // or the player opened another contact. Either way this open is stale.
        const stale = () => this.conversation !== conversation;
        
        // Show conversation view
        this.ui.showConversation(npcId);
        this._refreshCallButton?.(npcId);
        
        // A preload of this contact's opening may still be running (the inventory starts
        // one when the phone is picked up); let it finish so its lines are in the thread
        await PhoneChatConversation.waitForPreload(npc);
        if (stale()) return;

        // Load conversation history
        const history = this.history.loadHistory();
        
        // Determine target knot (needed before clearing history)
        const safeParams = this.params || {};
        // An explicit knot (an event-driven call, a text that names its knot) applies once,
        // to the NPC it was given for. Going back to the contact list and reopening the
        // thread, or opening another contact, is an ordinary reopen.
        let explicitStartKnot = null;
        if (safeParams.startKnot && !this._startKnotUsed &&
            (!safeParams.npcId || safeParams.npcId === npcId)) {
            explicitStartKnot = safeParams.startKnot;
            this._startKnotUsed = true;
        }
        let targetKnot = explicitStartKnot || npc.currentKnot || 'start';
        
        // An explicit knot (an event-driven call, a text naming its knot) adds to the
        // thread; it doesn't wipe it. This used to drop every line that wasn't a timed
        // text or bark, so the hub greeting and every earlier exchange vanished once a
        // scripted call landed (m03 pass-4 playtest). The thread is a log: what the
        // player has seen stays, and the call's lines are appended after it.
        
        // Filter out bark-only and timed messages to check if there's real conversation history
        // (timed messages are just notifications, not actual Ink dialogue)
        const conversationHistory = history.filter(msg => !msg.isBark && !msg.timed && msg.type !== 'call');
        const hasConversationHistory = conversationHistory.length > 0;

        // The explicit knot is the one whose opening was preloaded, and the player hasn't
        // opened the thread since: that opening is already the thread, so this is a first
        // open, not a new call. Playing the knot again showed the intro twice (E1: a phone
        // picked up with a pickup mapping's targetKnot or its currentKnot).
        let wasPreloadedFirstOpen = false;
        if (PhoneChatConversation.isPreloadedOpening(npc, explicitStartKnot, conversationHistory)) {
            console.log(`📱 ${npcId}: opening at ${explicitStartKnot} was preloaded; showing it once`);
            explicitStartKnot = null;
            wasPreloadedFirstOpen = true;
        }

        // Show all history (including barks) in the UI. A terminal contact's first open
        // (its opening was preloaded, nothing answered yet) types its lines out like a live
        // terminal rather than dumping them at once; genuine returning-visit history, and
        // every non-terminal contact, still draws instantly (see addMessages).
        // A call screen shows only this call's lines: old texts and earlier calls stay in
        // the thread. A ringer call, and a voiced mapping that starts a new knot, type the
        // opening live, so a first open draws nothing from history. A restore that will
        // speak the preloaded opening (_speakPreloadedOpening) draws that trailing run.
        // A resumed forced call (resume, startKnot null) already has this call's lines in
        // the thread: start after the last type:'call' row so those lines, including the
        // last question, come back. A hit close writes no call row; missed and ended rows
        // are written only when the call is over, so they are not this call's start.
        // params.callViewFrom is the history index of this call's first row, kept across a
        // form or panel return so the lines already spoken come back. Hang-up clears it
        // so the next open is not drawn from a stale index. An ordinary reopen of the same
        // voiced contact (startKnot already used) shows the thread if the player has spoken.
        // The terminal look used to keep drawing the whole thread (A2b); a live call then
        // opened on old voicemail rows.
        const callScreenOnly = !!safeParams.ringerCall
            || (isVoicedCall(safeParams) && safeParams.theme !== 'terminal');
        if (callScreenOnly && this.params && this.params.callViewFrom == null) {
            if (safeParams.ringerCall || explicitStartKnot) {
                if (safeParams.resume === true && !explicitStartKnot) {
                    let from = 0;
                    for (let i = history.length - 1; i >= 0; i--) {
                        if (history[i] && history[i].type === 'call') {
                            from = i + 1;
                            break;
                        }
                    }
                    this.params.callViewFrom = from;
                } else {
                    this.params.callViewFrom = history.length;
                }
            } else {
                let from = history.length;
                while (from > 0 && history[from - 1]?.preloaded === true) from--;
                // Ordinary reopen after hang-up: startKnot has already been used, so this
                // is not a new call. If the player has spoken, the trailing-preload scan
                // lands at history.length and would draw an empty call screen. Show the
                // thread, as a text reopen would.
                if (from === history.length && history.some(m => m && m.preloaded !== true && m.type !== 'call' && !m.isBark && !m.timed)) {
                    from = 0;
                }
                this.params.callViewFrom = from;
            }
        }
        if (history.length > 0) {
            this._drawOpenedHistory(history, { conversationHistory, wasPreloadedFirstOpen, explicitStartKnot, callScreenOnly, conversation });
        }
        // The history (every stored row, including a text that arrived meanwhile) is drawn
        if (this.ui) this.ui.historyDrawn = true;
        // A toast from this contact, or repeating a line now drawn here, is done with
        // (m06 confirmation R4 M2: HaX's fight text barked before the phone opened)
        window.barkSystem?.dismissBarksForOpenThread?.();

        // Back from a panel opened during an ended call's read hold: the call is over and its story
        // rests on the home knot, so rebuild the ended screen instead of loading the story
        if (this.params?.exitHoldReturn && this.params?.ringerCall) {
            this._resumeExitHold(conversationHistory);
            return;
        }

        // Load and start Ink story
        // Prefer Rails API endpoint if storyPath exists (ensures fresh story after path changes)
        console.log(`📱 openConversation - npc.storyJSON exists: ${!!npc.storyJSON}, npc.storyPath: ${npc.storyPath}, npc.inkStoryPath: ${npc.inkStoryPath}`);
        let storySource = null;
        
        // If storyPath exists, use Rails API endpoint (ensures fresh load after story path changes)
        if (npc.storyPath) {
            const gameId = window.breakEscapeConfig?.gameId;
            if (gameId) {
                storySource = `/break_escape/games/${gameId}/ink?npc=${npcId}`;
                console.log(`📖 Using Rails API for story: ${storySource}`);
            }
        }
        
        // Fallback to storyJSON or inkStoryPath
        if (!storySource) {
            storySource = npc.storyJSON || npc.inkStoryPath;
        }
        
        if (!storySource) {
            console.error(`❌ No story source found for ${npcId}`);
            this.ui.showNotification('No conversation available', 'error');
            return;
        }
        
        const loaded = await this.conversation.loadStory(storySource);
        if (stale()) return;
        if (!loaded) {
            this.ui.showNotification('Failed to load conversation', 'error');
            return;
        }
        // A voiced call speaks only its own knots, up to the contact's home knot (F20)
        if (isVoicedCall(this.params)) {
            this.conversation.callKnots = voicedCallKnots(this.conversation.storyJson, callStartKnots(npc), callHomeKnot(npc));
        }
        
        // Set conversation as active
        this.isConversationActive = true;
        this._watchChoiceGlobals?.();   // ?. : harnesses that build the open path from stubs lack it

        // Begin the per-run influence ledger and, for a pretext call, bind the two
        // call externals and se_influence before the first Continue (00 §8, S1, S5;
        // P4-B). The card VARs are re-asserted after each restore below. No-op for a
        // non-social contact and a non-pretext call.
        this._beginSocialRun(npcId);
        if (this.params?.pretextCallId) {
            try { this._pretext = await attachPretext(this, { chat: 'phone' }); }
            catch (e) { console.warn('⚠️ pretext attach failed:', e.message); }
            if (stale()) return;
        }

        // Saved ink flags for this contact (from before a reload). A restored
        // npc.storyState below carries its own, newer values and overrides these.
        window.npcConversationStateManager?.applySavedInkVariables?.(npcId, this.conversation.engine?.story);
        // The saved has_<item> values may be stale (saved before a give, or before the VARs
        // existed): bring them back in line with what the NPC holds
        this.conversation.syncItemsToInk?.();
        
        // Check if we have saved story state to restore
        // BUT: if startKnot was explicitly provided (e.g., from timed message),
        // navigate to that knot instead of restoring old state.
        // A saved state that no longer loads (the ink changed since it was saved)
        // falls through to a fresh start at the NPC's knot.
        let restored = false;
        // A resumed call (resume: true) restores the saved story, unless that story is parked on
        // the end of a call that already finished (every choice only hangs up): the new call then
        // opens at its own knot, as a first call would. The old call's saved position would
        // otherwise swallow it (m10 Ghost's second call opened on "(Put the handset down.)").
        if (!explicitStartKnot && !this._startKnotUsed && this.params?.resume === true && this.params.resumeKnot
            && (!this.params.npcId || this.params.npcId === npcId) && npc.storyState && savedCallPositionFinished(npc.storyState, this.conversation.storyJson)) {
            explicitStartKnot = this.params.resumeKnot;
            this._startKnotUsed = true;
            targetKnot = explicitStartKnot;
            console.log(`📱 ${npcId}: the saved story is a finished call's end; opening at ${explicitStartKnot}`);
        }
        // An explicit knot (event call, a text naming its knot) still starts from the saved
        // story, so ink-local VARs and visit counts (once-only choices) carry over; it then
        // jumps to the knot below. A fresh story reset them (D2).
        let restoredForKnot = false;
        if (explicitStartKnot && npc.storyState) {
            restoredForKnot = this.conversation.restoreState(npc.storyState);
            if (restoredForKnot) {
                // The saved state holds the globals and has_* as they were; bring them up to
                // date (items first, globals second: a global always wins)
                this.conversation.syncItemsToInk();
                window.npcConversationStateManager?.syncGlobalVariablesToStory(this.conversation.engine?.story);
            } else {
                console.warn(`⚠️ Saved story state for ${npcId} could not be restored before knot ${explicitStartKnot}`);
            }
        }
        // A save that loads but can no longer be read (a deploy renamed the stitch it was in:
        // its first Continue throws) is dropped like one that does not load, and the story goes
        // back to how it was before the load (saved ink flags and has_* applied).
        let restoreDropped = false;
        if (hasConversationHistory && npc.storyState && !explicitStartKnot) {
            const beforeRestore = this.conversation.engine?.story?.state?.ToJson?.();
            restored = this.conversation.restoreState(npc.storyState);
            if (restored && this.conversation.restoredStoryRuns?.() === false) {
                if (beforeRestore) this.conversation.restoreState(beforeRestore);
                restored = false;
            }
            if (!restored) {
                console.warn(`⚠️ Saved story state for ${npcId} could not be restored; starting at its knot`);
                npc.storyState = null;
                restoreDropped = true;
            }
        }

        if (restored) {
            // Restore previous story state (only if no explicit knot override)
            console.log('📚 Restoring story state from previous conversation');

            // Globals the preloaded intro assigned (~ x = true) were held back until the
            // player opened the thread. Apply them first: the restored story already
            // holds them, so syncing the older values over it read as a change and
            // re-ran the intro knot, showing its opening a second time (E1, m02 Ghost).
            // A deferred global is applied only if nothing has set it since the preload.
            if (npc.deferredGlobals) {
                PhoneChatConversation.applyDeferredGlobals(npc);
            }

            // Sync current globals into the restored story. If that changed a global the
            // saved story held, re-run the knot that owns the saved choices so Ink
            // re-evaluates them (resting knots re-check state at the top and divert).
            // The re-run shows only output the player hasn't seen: the knot's leading
            // text and tags, already in the thread, are not replayed (E10/E13; see
            // PhoneChatConversation.reopenWithCurrentGlobals).
            // Engine-written VARs (00 S7) are set after the sync, before any re-run reads them
            // A fresh pretext call's opening was preloaded with the card VARs empty, so its
            // saved choices read "I'm helping , your new starter in ." (M2 / lab F1). Those
            // VARs are story-local, so the re-run below is normally gated on a GLOBAL change
            // and never fires for them; force it for a fresh call so the choices re-bake with
            // the filled VARs. A mid-call reload (resuming) saved its choices with the VARs
            // already filled, so it needs no force.
            // A look-up return (params.lookupReturn, set by the browser's returnTo) forces it too:
            // the knot's choices read the blank the look-up just wrote. Off for every other call.
            const forcePretextRebake = !!(this._pretext && !this._pretext.resuming)
                || (this.params?.lookupReturn === true && !!this._pretext);
            if (this.params?.lookupReturn === true) this._holdTone(false);
            const reopen = this.conversation.reopenWithCurrentGlobals(story => {
                window.npcConversationStateManager?.syncGlobalVariablesToStory(story);
                window.npcConversationStateManager?.applyEngineVariables?.(npcId, story, { channel: 'phone-chat' });
                // Re-assert the pretext card VARs: the restore (LoadJson) above replaced
                // the story-local VARs, so set them before the re-run reads a choice.
                this._pretext?.fillVars?.();
            }, { force: forcePretextRebake, homeKnot: String(npc.homeKnot || 'start').split('.')[0] });

            this._showRestoredThread(npc, npcId, conversationHistory, reopen);
            // A call back from the Notepad or the Casebook: show the line it was on again (a subtitle
            // only, nothing is spoken), so the player sees what they were answering
            // (only on a panel return, and only on the call screen: a form return, or the terminal look
            // that draws the thread from history, would show the line twice)
            this._replayLastLineAfterPanel(conversationHistory, reopen);

            // Process any game action tags that were collected during preload but deferred
            // until the player actually opens the conversation (e.g. complete_task, set_global)
            // (E5: a voiced opening keeps the presentation ones for _speakPreloadedOpening, which runs each after its line)
            this._runOpeningTags(npc, npcId,
                conversationHistory.every(msg => msg.preloaded) && npc.voiced === true && isVoicedCall(this.params) && !this._pretext?.resuming);

            // The player has now opened the thread: record its position and ink flags
            // (first_contact etc.), so a reload resumes here rather than at the intro
            this.saveStoryState();
        } else {
            // A panel return with no saved story replays nothing: spend the flag here too,
            // so a later form return cannot replay on it (R2 m3)
            if (this.params) this.params.panelReturn = false;

            // Engine-written VARs (00 S7): after the load's sync, the saved flags and any
            // restore-and-sync above, before the knot's first Continue
            window.npcConversationStateManager?.applyEngineVariables?.(npcId, this.conversation.engine?.story, { channel: 'phone-chat' });

            // Re-assert the pretext card VARs after the (possible) restore-for-knot
            // above, before the knot's first Continue reads a choice.
            this._pretext?.fillVars?.();

            // Navigate to starting knot (either first time, or explicit navigation request)
            // A knot the story served now lacks (a deploy removed or renamed it; the game keeps
            // the scenario and saves it was created with) is replaced by the contact's entry knot.
            // A thread the player has opened that lost its saved place goes back to its home knot,
            // as a reload mid-call does (npc-manager _resumeMidCallStory), unless a knot was set
            // on the contact since it was last entered: that one is new to the player.
            const opened = conversationHistory.some(m => !m.preloaded);
            let entryTarget = targetKnot;
            if (restoreDropped && opened && npc.lastEnteredKnot && npc.currentKnot === npc.lastEnteredKnot) {
                entryTarget = callHomeKnot(npc);
            }
            let enteredKnot;
            if (explicitStartKnot) {
                console.log(`📱 Explicit navigation to knot: ${explicitStartKnot}${restoredForKnot ? ' (from the saved story state)' : ''}`);
                enteredKnot = this.conversation.goToKnotOrEntry(targetKnot);
            } else {
                console.log(`📱 Navigating to knot: ${entryTarget}`);
                enteredKnot = this.conversation.goToKnotOrEntry(entryTarget, { entry: true });
            }
            // Read silently past the lines the thread already shows, so they are not posted again.
            // A preload-only thread still plays the knot, which applies its tags.
            if (opened && (restoreDropped || (enteredKnot && enteredKnot !== targetKnot))) {
                this.conversation.settleOnSeenLines?.(conversationHistory);
            }
            
            // This run plays (and applies the tags and globals of) the knot itself, so anything a
            // preload deferred for it would be a second copy
            npc.deferredGlobals = null;
            npc.deferredGlobalsBase = null;
            this._runOwedTags?.(npc, npcId, conversationHistory);
            npc.deferredTags = null;
            
            // Continue story to get fresh content and choices
            this.continueStory();
        }
    }
    
    /**
     * Show current choices without continuing story (for reopening conversations)
     * 
     * UPDATED: If no choices are available but story can continue, 
     * keep reading until we get choices (same pattern as continueStory).
     */
    showCurrentChoices() {
        if (!this.conversation || !this.isConversationActive) {
            return;
        }
        
        // Keep the pretext card VARs current before showing restored choices (M2). The
        // choices here were built when the story state was saved, when the VARs were
        // already set, so this is a safety re-assert, not a rebuild.
        this._pretext?.fillVars?.();

        // Get current state without continuing
        const result = this.conversation.getCurrentState();

        console.log('📋 showCurrentChoices - getCurrentState result:', {
            hasChoices: result.choices?.length > 0,
            canContinue: result.canContinue,
            hasEnded: result.hasEnded
        });
        
        if (result.choices && result.choices.length > 0) {
            this.ui.addChoices(result.choices);
            this._syncHomeStubHint();
        } else if (result.canContinue) {
            // No choices but can continue - need to read more content
            console.log('📖 No choices but canContinue=true, continuing story...');
            this.continueStory();
        } else if (result.hasEnded) {
            console.log('🏁 Story has ended');
            if (this._finishPretextCall()) return;
            this._notifyConversationEnded();
            this.isConversationActive = false;
            this._releaseForcedCall();
        } else {
            console.log('ℹ️ No choices available in current state');
        }
    }
    
    /**
     * Continue the Ink story and display new content
     * 
     * UPDATED: Now reads one line at a time similar to person-chat.
     * Keeps calling continue() until choices appear, story ends, or we need player input.
     * Accumulates all NPC messages and displays them, then shows choices.
     */
    async continueStory() {
        if (!this.conversation || !this.isConversationActive) {
            return;
        }

        console.log('🎬 continueStory() called');
        console.trace('Call stack'); // This will show us where continueStory is being called from

        // A pretext call interpolates the card VARs (pretext_<fact>_name/_value) into its
        // first choices. Those are baked when the continue loop below reaches the choice
        // point, so the VARs must be set first, or the opening menu shows empty blanks and
        // the first sent line is stored blank (lab playtests L4-L6, M2). fillVars is
        // idempotent, so re-asserting it here, immediately before the loop, is safe.
        this._pretext?.fillVars?.();

        // Held locally: an ink global set mid-continue can open a cutscene that closes
        // the phone inside continue() (see _keepOutputAfterTeardown)
        const conversation = this.conversation;
        const npcId = this.currentNPCId;

        // Accumulate messages and tags until we hit choices or end
        const accumulatedMessages = [];
        const accumulatedTags = [];
        // One entry per message: the step's #delivery: note on the last line the tag ends (2.8)
        const accumulatedDeliveries = [];
        // E5: presentation tags wait for their line (see _deferLineTags); index = message index
        const lineTags = {};
        const laterTags = () => Object.keys(lineTags).map(Number).sort((a, b) => a - b).flatMap(k => lineTags[k]);
        let lastResult = null;

        // Keep reading lines until we get choices or the story ends
        while (true) {
            const result = conversation.continue();
            lastResult = result;

            console.log('📖 Story continue result:', {
                text: result.text?.substring(0, 50),
                hasChoices: result.choices?.length > 0,
                canContinue: result.canContinue,
                hasEnded: result.hasEnded,
                tags: result.tags
            });

            // Collect tags, and apply this line's state now: ink has already evaluated
            // the line, so the next continue() must see its #set_global (F16)
            if (result.tags && result.tags.length > 0) {
                accumulatedTags.push(...result.tags);
            }

            // Collect text (a line tagged #speaker:player comes back as "You: …")
            const stepLines = phoneStepLines(result.text, result.tags);
            accumulatedMessages.push(...stepLines);
            accumulatedDeliveries.push(...stepDeliveries(stepLines.length, deliveryFromTags(result.tags)));

            // A #verdict line holds the story until the answer is in. The phone may close
            // during that wait: the dead conversation must not keep reading lines.
            if (result.tags && result.tags.length > 0) {
                const runNow = this._fileLineTags(lineTags, result.tags, accumulatedMessages.length, npcId);
                const wait = runNow.length > 0 ? this._applyLineTags(runNow, npcId, conversation) : null;
                if (wait) {
                    // A gated give the server refused takes its line out (server trust S8 follow-up)
                    this._withholdIfUndelivered(await wait, stepLines.length, accumulatedMessages, accumulatedDeliveries);
                    if (this.conversation !== conversation) {
                        this._keepOutputAfterTeardown(npcId, conversation, accumulatedMessages, laterTags());
                        return;
                    }
                }
            }

            // Stop conditions:
            // 1. Story has ended
            if (result.hasEnded) {
                console.log('🏁 Story ended while accumulating');
                break;
            }

            // 2. Choices are available
            if (result.choices && result.choices.length > 0) {
                console.log(`📋 Found ${result.choices.length} choices`);
                break;
            }

            // 3. No more content to continue
            if (!result.canContinue) {
                console.log('⏸️ Cannot continue, no choices');
                break;
            }

            // 4. A minigame (#trigger_minigame, #helpdesk_request) is waiting on this line: stop
            // here, so what follows it is read when the minigame closes (see _openReturnLaunch)
            if (this._returnLaunchWaiting(result.tags)) break;

            // Otherwise, keep reading the next line
            console.log('📖 Reading next line...');
        }

        console.log('📖 Accumulated messages:', accumulatedMessages.length);
        console.log('🏷️ Accumulated tags:', accumulatedTags);
        console.log('📝 Messages detail:', accumulatedMessages);

        // The tags that ink reads ran line by line above, so they are not passed on again; the
        // presentation ones (lineTags) run in _presentOutput as their line is shown
        if (this.conversation !== conversation) {
            this._keepOutputAfterTeardown(npcId, conversation, accumulatedMessages, laterTags());
            return;
        }

        await this._presentOutput(accumulatedMessages, accumulatedTags, lastResult, { tagsApplied: true, deliveries: accumulatedDeliveries, lineTags });
    }

    /**
     * Show a batch of story output: run its tags, type its messages into the thread,
     * then show the choices (or end). Shared by continueStory and a reopen's re-run.
     * @param {string[]} accumulatedMessages - NPC lines, in order
     * @param {string[]} accumulatedTags - tags from those lines
     * @param {Object} lastResult - { choices, canContinue, hasEnded } after the batch
     * @param {Object} [opts]
     * @param {boolean} [opts.tagsApplied] - the tags already ran line by line as the
     *   story continued (continueStory), so only the lines are shown
     * @param {Array<string|null>} [opts.deliveries] - the #delivery: note for each message
     *   (same order), spoken with the line on a voiced call; never shown
     */
    async _presentOutput(accumulatedMessages, accumulatedTags, lastResult, { tagsApplied = false, deliveries = null, lineTags = null } = {}) {
        const TYPING_DELAY_MS  = 1000;
        const INTER_MESSAGE_MS = 400;
        const delay = ms => this._pace(ms);
        const batch = this._beginBatch();
        // E5: the tags that go with a line run when it has been shown (see _deferLineTags).
        // laterTags(from) is every filed tag from that line on, for a batch cut short.
        const npcId = this.currentNPCId;
        const conversation = this.conversation;
        let filed = lineTags || {};
        const laterTags = (from = 0) => Object.keys(filed).map(Number).filter(k => k >= from).sort((a, b) => a - b).flatMap(k => filed[k]);

        // If story has ended with no messages, end conversation immediately (unless the step places a
        // call: #place_call is checked once the lines have shown, before the story-end checks)
        if (lastResult.hasEnded && accumulatedMessages.length === 0 && !placeCallFromTags(accumulatedTags).found) {
            this._applyLineTags(laterTags(), npcId, conversation);
            this._dropReturnLaunch(accumulatedTags);   // the story ended on the tag: nothing to open
            console.log('🏁 Conversation ended');
            if (this._finishPretextCall()) return;
            this._notifyConversationEnded();
            this.isConversationActive = false;
            this._releaseForcedCall();
            return;
        }

        // Process accumulated game action tags BEFORE the typing animation.
        //
        // The loop below runs for as long as the text takes to type out — tens
        // of seconds on a long knot — and it returns early when the player
        // closes the conversation. Processing tags after it therefore dropped
        // every #give_item, #complete_task, #unlock_task and #set_global in the
        // batch whenever someone closed mid-typeout, silently and permanently.
        // person-chat-minigame.js has always processed tags first for exactly
        // this reason; this brings the two into line.
        //
        // The exit check stays AFTER the loop on purpose: a knot can carry
        // #exit_conversation alongside farewell text (m01's Agent HaX says
        // "Copy that. Call anytime." after its exit tag), and closing here
        // would cut that off.
        console.log('🔍 Checking for tags to process...', {
            hasTags: accumulatedTags.length > 0,
            tagsLength: accumulatedTags.length,
            tags: accumulatedTags
        });

        // pendingNpcMessages is what has not reached the history yet: if the phone is closed
        // mid-typeout, _flushPendingMessages() keeps it (see there). Set before the tags,
        // since a tag can close the phone (a cutscene's set_global, m06 N-6-1).
        let readOn = false;   // a launch was dropped with the story still to read
        if (await this._endingKeptGoing?.(accumulatedTags)) {
            // The lines go; the tags always ran (as the story was read), so they still do
            this._applyLineTags(laterTags(), npcId, conversation);
            readOn = this._dropReturnLaunch(accumulatedTags);   // nothing shows, so no form opens
            filed = {};
            accumulatedMessages = [];
            // The tags go too on a ringer call, so a #exit_conversation beside the #ending_check
            // does not hang up the call the player chose to stay on. A text thread keeps them (R2 m2).
            if (this.params?.ringerCall) accumulatedTags = [];
        }

        this._pendingNpcMessages = accumulatedMessages.filter(m => m.trim()).map(m => m.trim());
        // before the tags: one can close the phone
        const owed = this._writeAhead?.(npcId, conversation, { later: laterTags(), tags: accumulatedTags });

        if (tagsApplied) {
            // already run, line by line
        } else if (accumulatedTags.length > 0) {
            console.log('✅ Processing tags:', accumulatedTags);
            processGameActionTags(accumulatedTags.filter(t => !/^\s*lookup\s*:/i.test(String(t))), this.ui, this._tagOptions(this.currentNPCId, this.conversation));
        } else {
            console.log('⚠️ No tags to process');
        }

        // One time budget for the whole batch, and the reply cue only when choices follow the lines
        this._setBatchBudget(accumulatedMessages, TYPING_DELAY_MS, INTER_MESSAGE_MS);
        this._setRepliesCue(lastResult, accumulatedTags);

        // Display accumulated NPC messages one at a time with typing indicator.
        const exitLineAt = this._exitHoldsAfter?.(accumulatedTags) ? lastSpokenIndex(accumulatedMessages) : -1;
        for (let i = 0; i < accumulatedMessages.length; i++) {
            const message = accumulatedMessages[i];
            if (!message.trim()) { owed?.keep(laterTags(i + 1)); this._runLineTags(filed[i], npcId, conversation); continue; }
            // A ringer call's first spoken line starts at once, so the caller is on
            // screen within about a second of the chat opening.
            const typingWait = (this.params?.ringerCall && !this._ringerFirstLineShown)
                ? 0
                : this._scaledPause(TYPING_DELAY_MS);
            if (this.params?.ringerCall) this._ringerFirstLineShown = true;
            this._exitLineNext = i === exitLineAt;
            if (!(await this._showStoryLine(message, typingWait, deliveries?.[i] || null))) {
                // closed: the unshown lines' tags still run (unless a reopen already ran them)
                if (!owed || owed.keep([])) this._applyLineTags(laterTags(i), npcId, conversation);
                this._resetSkip(batch);
                return;
            }
            this._pendingNpcMessages.shift();
            owed?.keep(laterTags(i + 1));
            this._runLineTags(filed[i], npcId, conversation);   // E5: with its line
            if (i < accumulatedMessages.length - 1) await delay(this._scaledPause(INTER_MESSAGE_MS));
        }
        owed?.keep([]);
        this._runLineTags(laterTags(accumulatedMessages.length), npcId, conversation);   // a withheld line's tags
        this._resetSkip(batch);
        this._endWriteAhead?.();
        this._pendingNpcMessages = [];

        // #place_call: the thread dials (after the lines, before the exit and story-end checks)
        if (this._placeCallFromTags(accumulatedTags)) { this._dropReturnLaunch(accumulatedTags); return; }

        // `# lookup:<blank>|<question>` (pretext calls only): hold, research, come back
        if (this._startLookup(accumulatedTags)) { this._dropReturnLaunch(accumulatedTags); return; }

        // #trigger_minigame / #helpdesk_request: the lines have shown, so open it now. The
        // story rests where it was read to; the reopened call carries on from there.
        if (this._openReturnLaunch(accumulatedTags)) return;

        // A ringer call that ends on #exit_conversation before any choice closes now, as on the
        // after-choice path, not through the story-end branch two seconds later (plan 2.5)
        if (this.params?.ringerCall && accumulatedTags.some(tag => String(tag).includes('exit_conversation'))) {
            this._exitRingerCall();
            return;
        }

        // A call whose ink diverted into the contact's home knot has left the call: hang up rather than
        // put the text thread's menu on the call screen
        if (this._callRestsOnHome?.(lastResult)) {
            this._exitRingerCall();
            return;
        }

        // Display choices if available
        if (lastResult.choices && lastResult.choices.length > 0) {
            this.ui.addChoices(lastResult.choices);
            this._syncHomeStubHint();
        } else if (lastResult.hasEnded || !lastResult.canContinue) {
            // No more content and no choices - end conversation
            console.log('🏁 No more choices available');
            if (lastResult.hasEnded && this._finishPretextCall()) return;
            this.isConversationActive = false;
            this._releaseForcedCall();
        }

        // Save story state after processing
        this.saveStoryState();

        // The read stopped at a tag whose launch was dropped: pick it up so the call is not stuck
        if (readOn && !(lastResult.choices && lastResult.choices.length > 0)) this.continueStory();
    }

    /**
     * Whether this batch carried #ending_check and the player chose "Keep going". The tag's
     * own run (processGameActionTags) only skips the rest of its line's tags; the text is
     * already read by then, so the caller drops it. Asks the same shared question, so the
     * overlay is not shown twice (ending-check.js confirmEnding returns the open promise).
     * @param {string[]} tags - the batch's tags
     * @returns {Promise<boolean>} true when the player kept going
     */
    async _endingKeptGoing(tags) {
        if (!tags || !tags.some(t => String(t).trim().split(':')[0].trim().toLowerCase() === 'ending_check')) return false;
        const checker = window.endingCheck;
        if (!checker) return false;
        return !(await checker.confirm({ reason: 'tag' }));
    }

    /**
     * A wait between story lines ("receiving_" indicator, pause). Ends early on a skip
     * press; after a second press (skip-all) it does not wait at all.
     */
    _pace(ms) {
        if (this._skipAll) return Promise.resolve();
        return new Promise(resolve => {
            const wake = () => {
                clearTimeout(timer);
                if (this._paceWake === wake) {
                    this._paceWake = null;
                    this.ui?.setPaceActive?.(false);
                }
                resolve();
            };
            const timer = setTimeout(wake, ms);
            this._paceWake = wake;
            this.ui?.setPaceActive?.(true);
        });
    }

    /**
     * Start a batch of lines: clear the skip state and return the batch's token. A batch ends with
     * _resetSkip(token); a stale batch (its thread closed or swapped, a newer batch running)
     * holds an old token, so its reset does nothing (review R1 m5).
     */
    _beginBatch() {
        this._exitReadMark = null;   // the read floor counts only this batch's lines
        this._exitTapClose = false;   // a hang-up press belongs to the batch it was made in
        this._resetSkip();
        this.ui?.setSkipBatch?.(true);   // the Skip button shows for the whole batch, so it never flickers
        return this._skipBatch;
    }

    /** Clear the skip state. With a batch token, only when that batch is still the current one. */
    _resetSkip(batch) {
        if (batch !== undefined && batch !== this._skipBatch) return;
        this._skipBatch = (this._skipBatch || 0) + 1;   // any older batch's token is stale from here
        this._skipAll = false;
        this._voiceSkipPresses = 0;   // the voiced-call press count is per batch too
        this.ui?.setSkipBatch?.(false);
        this.ui?.setVoiceSkipHint?.(false);
        this._paceWake?.();   // a wait left running by a closed thread ends now
        this._disarmExitClipPress?.();   // the exit line's hang-up press ends with its batch
        this.ui?.setInstantType?.(false);
        // A batch left early (thread closed or swapped) must not leave its typing rate or cue behind
        this.ui?.setBlockChars?.(0);
        this.ui?.setRepliesExpected?.(false);
    }

    /**
     * Skip press (the Skip button, Space or Enter) in the terminal theme. First press while
     * a line types: the line finishes now. A press during the indicator or pause (or a later
     * one): skip-all, so the remaining lines appear whole with no waits and the choices come
     * at once. Returns true if it acted. Never touches audio itself: a voiced line speaks after
     * its text. The button (_onSkipButton) and the keys (_onSkipKey) run _onVoiceSkipPress first,
     * then this, so they match.
     */
    _onSkipPress() {
        if (!this.ui?.isTerminalTheme) return false;
        if (!this.ui.isTypewriting?.() && !this._paceWake) return false;
        if (this.ui.isTypewriting() && !this._skipAll) {
            this.ui.skipTypewriter();
            return true;
        }
        this._engageSkipAll();
        return true;
    }

    /** Skip-all: no more waits, lines whole at once, and (voiced threads) no more clips. Lasts until _resetSkip. */
    _engageSkipAll() {
        this._skipAll = true;
        this.ui?.setVoiceSkipHint?.(true);   // the button reads "Skip all" until _resetSkip
        this.ui?.setInstantType?.(true);
        this.ui?.skipTypewriter?.();
        this._paceWake?.();
    }

    /**
     * Skip press (the Skip button, Space or Enter) on a voiced thread. A press counts
     * when a clip is playing, or, off the terminal theme (which has its own wait handling in
     * _onSkipPress), when it lands in the wait between two voiced lines. Within one batch of
     * lines (from _presentOutput or handleChoice start to _resetSkip):
     *   first counted press  - stops the clip (or ends the wait): the next line comes, as it always did.
     *   second counted press - skip-all (_engageSkipAll): the clip stops and every remaining line of the
     *                          batch is shown at once with no waits and no clips, then the choices appear.
     * "Second" is any second counted press in the batch, however many lines apart. The count resets
     * with _skipAll (a choice, a new thread, a close). The lines are still added to the thread and the
     * history by _showStoryLine, and the batch's tags were run before the lines, so nothing is lost.
     * @returns {boolean} true if the press did something
     */
    _onVoiceSkipPress() {
        if (!isVoicedCall(this.params)) {
            // A speaking terminal that is not a voiced call keeps its old rule: a press skips the clip
            // only; skip-all there comes from _onSkipPress (the wait between lines) alone (review R1 M1)
            if (!this._callVoice?.active) return false;
            this._callVoice.skip();
            return true;
        }
        if (this._skipAll) {
            // already skipping everything: just make sure no clip is left playing
            if (this._callVoice?.active) { this._callVoice.skip(); return true; }
            return false;
        }
        const clip = !!this._callVoice?.active;
        const waiting = !clip && !this.ui?.isTerminalTheme && !!this._paceWake;
        if (!clip && !waiting) return false;
        this._voiceSkipPresses = (this._voiceSkipPresses || 0) + 1;
        if (this._voiceSkipPresses >= 2) this._engageSkipAll();
        else this.ui?.setVoiceSkipHint?.(true);   // tell the player what a second press does
        if (clip) this._callVoice.skip();
        else this._paceWake?.();
        return true;
    }

    /**
     * A press on the Skip button: what Space and Enter do (_onSkipKey), in the same order. The voice
     * press first (stops a clip or ends a voiced wait; the second in a batch is skip-all), then the
     * terminal press (finish the typing line; in a wait, skip-all). Returns true if it acted.
     */
    _onSkipButton() {
        const clip = this._onVoiceSkipPress();
        return this._onSkipPress() || clip;
    }

    /**
     * Space or Enter acts like a press on the Skip button: it runs the voice skip press (_onVoiceSkipPress:
     * stops a playing clip or ends the wait between voiced lines, and the second press in a batch
     * is skip-all; on a voiced call, in the terminal theme or on the call screen) and then the
     * terminal skip press (_onSkipPress, terminal theme only). Ignored while the thread is not on top,
     * with modifier keys held, on key repeat, or when focus is in a field or button. Swallows
     * the key only when it did something.
     */
    _onSkipKey(e) {
        if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
        if (e.key !== ' ' && e.key !== 'Enter') return;
        if (!this._threadIsTop()) return;
        const t = e.target;
        const tag = t?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || t?.isContentEditable) return;
        const a = document.activeElement;
        if (a && a !== t && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable)) return;
        const clip = this._onVoiceSkipPress();   // as the click does on a voiced thread
        if (this._onSkipPress() || clip) { e.preventDefault(); e.stopPropagation(); }
    }

    /**
     * Draw the thread's stored rows when a conversation opens, mark them read, and (for a speaking
     * terminal's first open) type and voice the unread opening lines. A method so a test can drive the
     * real order: the unread snapshot comes before markAllRead. A call screen draws only this
     * call's rows (from params.callViewFrom), so earlier unread texts stay unread and the badge stays.
     *
     * A first open is the preloaded opening of this knot, or a thread opened with no explicit
     * knot (the contact list) whose rows are all preloaded and still unread. An explicit knot
     * that is not the preloaded opening is a new call, not a first open: its lines type through
     * _showStoryLine, so the opening is not also typed beside it (review R1 major 2).
     * The rows being typed stay unread until each is on screen, so a close mid-opening leaves the
     * untyped ones unread and they speak next time (minor 9).
     * @param {Array} history - the stored rows (loadHistory)
     * @param {{conversationHistory: Array, wasPreloadedFirstOpen: boolean, explicitStartKnot: string|null,
     *   callScreenOnly: boolean, conversation: Object}} ctx
     */
    _drawOpenedHistory(history, { conversationHistory, wasPreloadedFirstOpen, explicitStartKnot, callScreenOnly, conversation }) {
        const unreadNpc = new Set(history.filter(m => m.type === 'npc' && !m.read));
        const speaking = !isVoicedCall(this.params) && !!this._terminalSpeaks?.();
        const firstOpen = wasPreloadedFirstOpen ||
            (speaking && !explicitStartKnot && conversationHistory.length > 0 &&
                conversationHistory.every(m => m.preloaded) && unreadNpc.size > 0);
        const typing = firstOpen && !callScreenOnly && !!this.ui.isTerminalTheme;
        const speakLine = firstOpen && speaking
            ? (msg) => this._speakFirstOpenLine(msg, unreadNpc, conversation) : null;
        const stale = () => this.conversation !== conversation;
        if (callScreenOnly) {
            // First open of a ringer call, or of a voiced mapping that starts a new knot:
            // callViewFrom is history.length, so this slice is empty and the opening types
            // live. A restore that speaks the preloaded opening draws that trailing run.
            // A return (form, panel) keeps the earlier index and redraws this call's lines.
            const from = this.params?.callViewFrom;
            const rows = (typeof from === 'number' && from < history.length) ? history.slice(from) : [];
            if (rows.length) {
                this.ui.addMessages(rows, { shouldStop: stale });
                rows.forEach(msg => { if (msg.type === 'npc') msg.read = true; });
            }
        } else {
            this.ui.addMessages(history, {
                // Several unread texts (or one long one) start at the first, not the last
                openAt: history.find(m => unreadNpc.has(m)) || null,
                typeTerminalOpening: firstOpen,
                speakLine,
                shouldStop: stale,
                onLineTyped: (msg) => {
                    if (msg.type === 'npc') msg.read = true;
                    if (window.updatePhoneBadge && this.phoneId) window.updatePhoneBadge(this.phoneId);
                },
            });
        }
        // Mark messages as read, and update the HUD badge now rather than on close.
        // The call screen never drew the pre-call rows, so leave those unread (review R1 M1).
        if (!callScreenOnly) this.history.markAllRead(typing ? unreadNpc : null);
        if (window.updatePhoneBadge && this.phoneId) window.updatePhoneBadge(this.phoneId);
    }

    /**
     * True when this terminal thread speaks its contact's lines though it is not a voiced call:
     * the contact has a `voice` config. Reduced motion does not silence it: only the typeout
     * changes (lines appear whole), as on a voiced call.
     */
    _terminalSpeaks() {
        if (!this.ui?.isTerminalTheme) return false;
        const contact = this.npcManager?.getNPC?.(this.currentNPCId);
        return threadSpeaks(this.params, contact);
    }

    /** The thread is showing and nothing sits over it (incoming-call panel, dialog, menu). */
    _threadIsTop() {
        if (!this.gameState?.isActive || this.ui?.getCurrentView?.() !== 'conversation') return false;
        if (this.ui.incomingCallShowing?.() && !this.ui.incomingCallCollapsed?.()) return false;
        if (openModalCount() > 0) return false;
        const box = this.ui.elements?.messagesContainer;
        return !!box && box.getClientRects().length > 0;
    }

    /** One time budget for a batch: typing speed and the pauses between lines share it (see phone-chat-ui.js). */
    _setBatchBudget(messages, typingMs, gapMs) {
        const lines = messages.map(m => String(m).trim()).filter(Boolean);
        // the 700 ms cursor blink after each typed line (TERMINAL_BLINK_MS in the UI) counts as a pause too
        const pauses = lines.length * (typingMs + 700) + Math.max(0, lines.length - 1) * gapMs;
        this.ui?.setBlockChars?.(lines.reduce((n, m) => n + m.length, 0), pauses);
    }

    /** The "reply options follow" cue: only when choices come after the lines and the tags do not end the thread. */
    _setRepliesCue(lastResult, tags) {
        this.ui?.setRepliesExpected?.(!!(lastResult?.choices && lastResult.choices.length > 0)
            && !tags.some(tag => /exit_conversation|place_call/.test(String(tag))));
    }

    _scaledPause(ms) {
        return this.ui?.scalePause ? this.ui.scalePause(ms) : ms;
    }

    /**
     * Type one story line into the open thread and record it. A line written as the
     * player's ("You: …", or tagged #speaker:player) goes in as a player bubble with the
     * prefix stripped, with no "typing…" from the NPC (U3); phone texts are not voiced, except in a voiced call (F17).
     * @param {string} raw - the line as the ink printed it
     * @param {number} typingDelayMs
     * @param {string|null} [delivery] - the line's #delivery: note, spoken on a voiced call
     * @returns {Promise<boolean>} false if the conversation was closed meanwhile
     */
    async _showStoryLine(raw, typingDelayMs, delivery = null) {
        // Set by the batch loop just before this call: the last line before a holding #exit_conversation
        const exitLine = this._exitLineNext === true;
        this._exitLineNext = false;
        // A thread closed (or swapped for another contact) during the await is no longer
        // this typeout's: its untyped lines were flushed to the right history on close
        const run = this._typeoutRun;
        const stillOurs = () => this.isConversationActive && run === this._typeoutRun;
        // Tags are processed before the typeout, and one can close the phone (a
        // cutscene's set_global): nothing left to type into (m06 N-6-1)
        if (!stillOurs()) return false;
        // A first-open typeout that is still running goes first: one typewriter and one voice at a time
        if (this.ui.openingDone) {
            await this.ui.openingDone();
            if (!stillOurs()) return false;
        }
        // Nothing types out under the session-resume overlay; it carries on after Resume
        await whenSessionOverlayClosed();
        if (!stillOurs()) return false;
        const line = classifyPhoneLine('npc', raw.trim());
        if (line.type === 'npc') {
            this.ui.showTypingIndicator();
            this.ui.scrollToBottom();
            await this._pace(typingDelayMs);
            this.ui.hideTypingIndicator();
            if (!stillOurs()) return false;
        }
        const speaks = line.type === 'npc' && (isVoicedCall(this.params) || !!this._terminalSpeaks?.());
        // The terminal look speaks while the line types out: the clip starts with the typeout and
        // the typeout is paced to it (ui.paceTypeout); the next line waits for both. A call
        // screen keeps the clip after the line, as before, and so does every voiced call, in the
        // terminal look too (m07 Architect's ringer calls, test_phone_calls caller_terminal): the
        // clip starts once the line has typed, the timing those calls had before this branch.
        const together = speaks && !isVoicedCall(this.params) && !!this.ui.isTerminalTheme && !this.ui.isCallMode;
        // One time per message: the bubble shows the time its stored row holds, so reopening
        // the thread shows the same. A written-ahead row has its time already.
        const waiting = this._aheadRows?.find(r => r && r.type === line.type && r.text === line.text);
        const arrived = Number.isFinite(waiting?.gameTime)
            ? { gameTime: waiting.gameTime } : (this.npcManager?._gameTimeAt?.() || {});
        const typed = this.ui.addMessage(line.type, line.text, true, Number.isFinite(arrived.gameTime) ? arrived : null);
        const clip = together
            ? this._speakCallLine(line, raw, { delivery, together: true }).catch(e => console.warn('⚠️ terminal line voice failed:', e?.message))
            : null;
        const npcId = this.currentNPCId;
        const typedInFull = await typed;
        if (!stillOurs()) {
            if (clip) this._callVoice?.stop();
            if (line.type === 'npc' && typedInFull !== false) this._markFlushedRowHeard(npcId, raw.trim());
            return false;
        }
        // Typed into the open thread, so already read (else the badge sticks after closing)
        // A call greeting the thread already holds (preloaded home-knot copy) is not recorded twice.
        // ringerCall too: a terminal-look phone takes a ringer call without the call screen.
        const claimed = (this.ui.isCallMode || this.params?.ringerCall) && this.history.claimPreloadedRepeat?.(line.type, raw);
        if (claimed) {
            // The claimed row is this call's opening: a later rebuild of the call view
            // (form return) redraws from here, so the greeting comes back with the rest.
            if (this.params && typeof claimed === 'object') {
                const idx = this.history.loadHistory().indexOf(claimed);
                if (idx >= 0 && (this.params.callViewFrom == null || idx < this.params.callViewFrom)) {
                    this.params.callViewFrom = idx;
                }
            }
        } else {
            const ahead = this._claimAheadRow?.(line);
            if (ahead) {
                ahead.read = true;   // written ahead at the batch start; its timestamp stays
            } else {
                // A replayed call (Call back, a re-ring after a hit) writes a line once: the earlier attempt's copy goes
                this._supersedeForReplay();
                this.history.addMessage(line.type, line.text, { read: true, ...arrived, ...this._callRowTags() });
            }
        }
        if (line.type !== 'player') this._markLineTyped(line.text);   // read floor; voiced floor kept (test)
        // The last line before a holding #exit_conversation has typed: a press during its clip hangs up
        // (typing is over, so the first press no longer only finishes the typeout). Disarmed by the
        // batch's _resetSkip, by the exit hold's arm (_clearCallHold) or by cleanup.
        if (exitLine && (together || speaks)) this._armExitClipPress();
        if (together) {
            // In the history now: off the pending list while the clip finishes, as _speakCallLine does
            const pending = this._pendingNpcMessages;
            const mine = pending && pending[0] === raw.trim() ? pending.shift() : null;
            await clip;
            if (mine !== null && stillOurs() && this._pendingNpcMessages === pending) pending.unshift(mine);
        } else if (speaks) {
            // A voiced call speaks the line now and the next one waits for it (F17). Already
            // in the history, so a close mid-line must not flush it again: always true here.
            await this._speakCallLine(line, raw, { delivery });
        }
        return true;
    }

    /**
     * BL1 write-ahead: before a text thread types a reply out, its lines go to the thread
     * unread and the story position (already read to the batch end) is saved, so a reload
     * mid-reply loses no words and does not offer the taken choice again. Each line's row
     * is marked read as it types. Calls are left alone (claimed and replayed rows).
     *
     * The tags filed with those lines (`later`) have not run yet, so they are saved beside the
     * position as npc.deferredTags, which the next open runs. The returned keep(rest) trims them
     * as lines type; it is false when a reopen has already taken them. A reply that places a call
     * or opens a form does that after its last line, and nothing saved would do it again, so it
     * is not written ahead; nor is one whose tags the save would cut (the server's caps).
     * @returns {{keep: function(string[]): boolean}|null}
     */
    _writeAhead(npcId, conversation, { later = [], tags = [] } = {}) {
        this._aheadRows = null;
        if (!npcId || !conversation || !this.npcManager?.addMessage) return null;
        if (this.ui?.isCallMode || this.params?.ringerCall || this._callKnotForRecord?.() || this._pretext) return null;
        const pending = this._pendingNpcMessages || [];
        if (pending.length === 0) return null;
        if (placeCallFromTags(tags).found || this._returnLaunchWaiting(tags)) return null;
        const npc = this.npcManager.getNPC?.(npcId);
        const caps = this.npcManager.constructor;
        if (later.length > 0 && (!npc || npc.deferredTags?.length || later.length > caps.MAX_PHONE_DEFERRED_TAGS
            || later.some(t => !caps.cpWithin(String(t), caps.MAX_PHONE_DEFERRED_TAG_CHARS)))) return null;
        const rows = [];
        for (const text of pending) {
            this.npcManager.addMessage(npcId, 'npc', text);
            const thread = this.npcManager.getConversationHistory?.(npcId);
            const row = thread?.[thread.length - 1];
            if (row) rows.push(row);
        }
        this._aheadRows = rows;
        let saved = later.length > 0 ? [...later] : null;
        if (saved) npc.deferredTags = saved;
        this._saveStoryStateFor(npcId, conversation);
        return {
            keep: (rest) => {
                if (!saved) return true;
                // looked up each time: registering the contact again replaces its entry
                const live = this.npcManager.getNPC(npcId);
                if (live?.deferredTags !== saved) return false;
                if (rest.length === saved.length) return true;
                live.deferredTags = rest.length > 0 ? [...rest] : null;
                saved = live.deferredTags;
                // at once, not at the end of the sync gap: a reload before it runs them again
                window.stateSync?.requestSoon?.();
                return true;
            }
        };
    }

    /** The first written-ahead row for this line, taken off the list; null when none. */
    _claimAheadRow(line) {
        const rows = this._aheadRows;
        if (!rows?.length) return null;
        const i = rows.findIndex(r => r && r.type === line.type && r.text === line.text);
        return i < 0 ? null : rows.splice(i, 1)[0];
    }

    /** The batch typed out: any row it did not claim was on screen anyway, so read. */
    _endWriteAhead() {
        const rows = this._aheadRows;
        this._aheadRows = null;
        if (!rows) return;
        for (const r of rows) if (r) r.read = true;
        this._requestPhoneSync?.();   // the read marks: a reload soon after shows no unread badge
        if (this.phoneId) window.updatePhoneBadge?.(this.phoneId);
    }

    /**
     * A close that came after a line was all on screen: the close's flush stored it unread, but it
     * was heard, so mark it read (only a typeout cut off by the close replays on reopen).
     */
    _markFlushedRowHeard(npcId, text) {
        if (!npcId) return;
        const rows = this.npcManager?.getConversationHistory?.(npcId) || [];
        const row = [...rows].reverse().find(m => m && m.type === 'npc' && !m.read && m.text === text);
        if (row) row.read = true;
    }

    /**
     * Choose how a reopened thread appears: the re-run's new lines (reopen.renavigated), a restart
     * after an ended story, the saved choices, and, for a voiced call that opens on the lines the
     * phone preloaded, those lines spoken. A method so a test can drive the real branches.
     */
    _showRestoredThread(npc, npcId, conversationHistory, reopen) {
        // If the saved story had ended (DONE/END), the restored story has no position and
        // would only show "Conversation ended". Restart at the NPC's knot instead. Skip when
        // the only history is the preload intro (NPC config "restartOnRetalk": false also opts out): that intro has already been shown and its
        // tags are still deferred, so replaying would duplicate both.
        const onlyPreloaded = conversationHistory.every(msg => msg.preloaded);
        if (reopen.renavigated) {
            this._presentReopened(reopen);
        } else if (npc.restartOnRetalk !== false && !onlyPreloaded &&
            // A pretext call that is still open (a reload after its last line but before it closed)
            // is not a thread to re-talk: restarting would replay the greeting over a granted call.
            // Fall through to showCurrentChoices, which reads the END and closes the call.
            !this._pretext?.resuming &&
            (this.conversation.getCurrentState().hasEnded || this.conversation.restoredStoryHasOnlyTheEnd()) &&
            this.conversation.restartAfterEnd()) {
            console.log(`🔁 Previous conversation had ended - restarting ${npcId} at knot: ${npc.currentKnot}`);
            this.continueStory();
        } else {
            // A choices-only menu left open while a newer text arrived has lapsed: rest on the home menu
            this.lapseStaleMenu?.();
            // Show current choices without continuing
            this.showCurrentChoices();
        }

        // A first call to a voiced contact (a desk-phone pretext call) opens on the lines the
        // phone preloaded into its empty thread. Drawn from the history, they were never
        // spoken (lab: Dev's "Service desk, Dev speaking"), so voice them now.
        if (onlyPreloaded && npc.voiced === true && isVoicedCall(this.params) && !this._pretext?.resuming) {
            this._speakPreloadedOpening(conversationHistory);
        }
    }

    /**
     * A choices-only menu (it printed nothing of its own) left unanswered while a newer text from
     * the contact reached the thread lapses: the story moves to the contact's home menu, so the
     * newer message's own choices are what the player sees (m03: the field-guide offer stayed in
     * front of HaX's next text). Never in a call, never for a menu with lines of its own, never
     * for a knot tagged #keep_open, and never when the home knot would print something unseen
     * (settleOnSeenLines leaves the story where it was). Moves the story only; the live caller
     * redraws the choices.
     * @returns {boolean} true when the story now rests on the home menu
     */
    lapseStaleMenu() {
        if (typeof menuShouldLapse !== 'function') return false;
        const story = this.conversation?.engine?.story;
        const npcId = this.currentNPCId;
        if (!story || !npcId || story.canContinue || !story.currentChoices?.length) return false;
        // A choice is being taken (opening fast-forward or an ending question awaiting): the buttons
        // are live and the pending index belongs to this menu, so it must not be swapped.
        if (this._handlingChoice || this._endingAsking) return false;
        if (this.params?.ringerCall || this.ui?.isCallMode) return false;
        const npc = this.npcManager?.getNPC?.(npcId);
        const home = callHomeKnot(npc);
        const parts = String(story.currentChoices[0]?.sourcePath || '').split('.');
        const knot = parts[0];
        if (!knot || knot === home) return false;
        // A pending knot move (an event mapping set currentKnot while the thread was open) is not ours to overwrite
        if (npc && npc.currentKnot !== npc.lastEnteredKnot) return false;
        let keepOpen = false;
        const paths = [knot];
        if (parts[1] && !/^\d+$/.test(parts[1])) paths.push(`${knot}.${parts[1]}`); // a stitch container
        for (const path of paths) {
            try { if ((story.TagsForContentAtPath(path) || []).some(isKeepOpenTag)) keepOpen = true; } catch (e) { /* no tags there: not opted out */ }
        }
        const rows = this.npcManager?.getConversationHistory?.(npcId) || [];
        if (!menuShouldLapse(rows, { keepOpen })) return false;
        const before = story.state.ToJson();
        const savedKnots = npc ? { currentKnot: npc.currentKnot, lastEnteredKnot: npc.lastEnteredKnot } : null;
        let settled = false;
        try {
            settled = this.conversation.goToKnot(home) && this.conversation.settleOnSeenLines(rows);
        } catch (e) { settled = false; }
        if (!settled) {
            try { story.state.LoadJson(before); } catch (e) { /* keep what we have */ }
            if (npc && savedKnots) Object.assign(npc, savedKnots);
            return false;
        }
        console.log(`📱 ${npcId}: menu in ${knot} lapsed; resting on ${home}`);
        return true;
    }

    /**
     * A newer text reached the open thread: lapse a stale menu and redraw the choices of the home menu.
     * @returns {boolean} true when the choices were redrawn, either because the menu lapsed to the
     *   home menu or because a changed global re-read them in place. The caller (npc-barks) ignores it.
     */
    onNewThreadMessage() {
        if (this._handlingChoice || this._endingAsking) return false;
        if (!this.isConversationActive || !this.ui?.elements?.choicesContainer?.querySelector?.('.choice-button')) return false;
        // No lapse: the menu stays, but a global may have changed behind it (the text that just
        // arrived was often sent by the mapping that set it), so re-read its choices
        if (!this.lapseStaleMenu()) return this.refreshChoicesForGlobals();
        this.ui.clearChoices();
        this.showCurrentChoices();
        this.saveStoryState();
        return true;
    }

    /**
     * A global changed while the thread is open and resting on choices: the choices on screen were
     * built under the old value, so one gated on the new value (m06 hub "I'm done here. Bring me
     * in." on ready_to_extract) stays hidden until some other choice is picked. The story itself
     * cannot tell us: writeGlobal() writes the new value into the open story before the event, so
     * staleness is judged against what the drawn choices were evaluated under
     * (PhoneChatConversation.recordChoiceGlobals). Redraws only when the choice texts differ, from
     * the same knot, with nothing replayed and no ink state changed (reevaluateChoicesLive).
     * A change that arrives while the thread is busy (a choice in flight, a line typing, an ending
     * question, more lines to read) sets _choiceRefreshPending and is retried once it is at rest.
     * Never in a call or a ringer call.
     * @returns {boolean} true when the choices were redrawn
     */
    refreshChoicesForGlobals() {
        if (!this.isConversationActive || !this.conversation) { this._choiceRefreshPending = false; return false; }
        if (!this.currentNPCId) return false;
        if (this.params?.ringerCall || this.ui?.isCallMode) { this._choiceRefreshPending = false; return false; }
        const story = this.conversation.engine?.story;
        if (!story) return false;
        // Cheap exit before any story copy: nothing the story declares differs from what is on screen
        const changed = this.conversation.choiceGlobalsChanged?.() || [];
        if (changed.length === 0) { this._choiceRefreshPending = false; return false; }
        if (!(story.currentChoices?.length > 0) && !story.canContinue) { this._choiceRefreshPending = false; return false; }
        const busy = this._handlingChoice || this._endingAsking || story.canContinue || this._askMenu?.active ||
            !this.ui?.elements?.choicesContainer?.querySelector?.('.choice-button') ||
            (typeof this.ui.isTypewriting === 'function' && this.ui.isTypewriting());
        if (busy) { this._choiceRefreshPending = true; return false; }
        this._choiceRefreshPending = false;
        const npcId = this.currentNPCId;
        const res = this.conversation.reevaluateChoicesLive(s => {
            window.npcConversationStateManager?.syncGlobalVariablesToStory?.(s);
            window.npcConversationStateManager?.applyEngineVariables?.(npcId, s, { channel: 'phone-chat' });
            this._pretext?.fillVars?.();
        });
        if (res.status !== 'refreshed') return false;
        // "Keep going" hides a choice until the next set: keep it hidden by its text
        const box = this.ui.elements.choicesContainer;
        const hadFocus = !!(typeof document !== "undefined" && box.contains?.(document.activeElement) && document.activeElement !== box);
        const hidden = new Set(Array.from(box.querySelectorAll('.choice-button'))
            .filter(b => b.hidden).map(b => b.dataset?.text));
        this.ui.addChoices(res.choices);
        this._syncHomeStubHint();
        if (hadFocus) this.ui._refocusChoices = true;
        if (hidden.size > 0) {
            Array.from(box.querySelectorAll('.choice-button')).forEach(b => { if (hidden.has(b.dataset?.text)) b.hidden = true; });
        }
        this.saveStoryState();
        return true;
    }

    /**
     * Watch every global change while the thread is open and refresh the resting choices once the
     * change has settled (a mapping sets several globals in a row, so the refresh waits a tick).
     * Events for globals the open story does not declare are ignored. One listener per phone,
     * removed at cleanup.
     */
    _watchChoiceGlobals() {
        if (this._choiceWatch || !window.eventDispatcher?.on) return;
        this._choiceWatch = (data, eventName) => {
            const story = this.conversation?.engine?.story;
            const name = data?.name ||
                (typeof eventName === 'string' && eventName.startsWith('global_variable_changed:')
                    ? eventName.slice('global_variable_changed:'.length) : null);
            if (!story) return;
            if (name && !story.variablesState?.GlobalVariableExistsWithName?.(name)) return;
            this._queueChoiceRefresh(0);
        };
        window.eventDispatcher.on('global_variable_changed:*', this._choiceWatch);
    }

    /** Remove the listener and any pending timer (cleanup). */
    _unwatchChoiceGlobals() {
        if (this._choiceWatch) { window.eventDispatcher?.off?.('global_variable_changed:*', this._choiceWatch); this._choiceWatch = null; }
        if (this._choiceWatchTimer) { clearTimeout(this._choiceWatchTimer); this._choiceWatchTimer = null; }
        this._choiceRefreshPending = false;
    }

    /** Run refreshChoicesForGlobals after `delay` ms; while it is refused as busy, try again soon. */
    _queueChoiceRefresh(delay) {
        if (this._choiceWatchTimer) return;
        this._choiceWatchTimer = setTimeout(() => {
            this._choiceWatchTimer = null;
            if (!this.gameState?.isActive || this._ending) return;
            try { this.refreshChoicesForGlobals(); } catch (e) { console.warn('⚠️ Choice refresh failed:', e.message); }
            if (this._choiceRefreshPending) {
                // A menu that is never at rest must not poll for ever: give up after about 20 s
                if (this._choiceRetries === undefined) this._choiceRetries = 0;
                if (++this._choiceRetries > (this._choiceRetryLimit ?? CHOICE_RETRY_LIMIT)) { this._choiceRefreshPending = false; this._choiceRetries = undefined; }
                else this._queueChoiceRefresh(300);
            } else this._choiceRetries = undefined;
        }, delay);
    }

    /**
     * Show what a reopen's re-run of the current knot printed (PhoneChatConversation
     * .reopenWithCurrentGlobals). A voiced call speaks those lines with their #delivery: notes,
     * as continueStory does (A1 R1 M1).
     * @param {{messages: string[], messageTags?: string[][], tags: string[], result: Object}} reopen
     */
    _presentReopened(reopen) {
        const deliveries = (reopen.messageTags || []).map(t => deliveryFromTags(t));
        return this._presentOutput(reopen.messages, reopen.tags, reopen.result, { deliveries });
    }

    /**
     * Voice one NPC line of a voiced call (params.voiced) and wait until it ends, the
     * player clicks the thread, or the call is left. Lines redrawn from the history on a
     * reopen don't come through here, so a resumed call doesn't replay them.
     * @param {{type: string, text: string}} line - from classifyPhoneLine
     * @param {string} raw - the line as printed (its entry in _pendingNpcMessages)
     */
    async _speakCallLine(line, raw, { preloaded = false, delivery = null, together = false } = {}) {
        // Skip-all (a second press in this batch): the line is on screen, no more clips. Voiced calls
        // only: a speaking terminal keeps its old rule, where its skip-all left later clips playing.
        if (this._skipAll && isVoicedCall(this.params)) return;
        // Only the call's own lines: a hub reply or text after the call stays silent (F20).
        // A preloaded opening came from a throwaway story, so it was never noted as one.
        if (!preloaded && this.conversation?.callKnots && !this.conversation.isCallLine(raw)) return;
        const contact = this.npcManager.getNPC(this.currentNPCId);
        const voice = phoneLineVoice(displayPhoneLine(line.type, line.text, contact), contact, this.npcManager.npcs,
            { terminal: this.ui?.isTerminalTheme === true });
        if (!voice) return;
        if (!this._callVoice) this._callVoice = new PhoneCallVoice(new TTSManager());
        // The line is in the history now, so a close while it plays must not flush it
        // again. Off the pending list while it plays; back after, for the caller's shift.
        // (A terminal line that types out beside its clip is not in the history yet: the caller
        // takes it off the pending list once it is.)
        const pending = this._pendingNpcMessages;
        const mine = !together && pending && pending[0] === raw.trim() ? pending.shift() : null;
        const run = this._typeoutRun;
        await whenSessionOverlayClosed();
        if (this._skipAll && isVoicedCall(this.params)) {   // skip-all engaged under the session overlay
            if (mine !== null && run === this._typeoutRun && this._pendingNpcMessages === pending) pending.unshift(mine);
            return;
        }
        this.ui?.setCallSpeaking?.(true);
        try {
            await this._callVoice?.speak(voice.speakerId, voice.text, this.npcManager.getNPC(voice.speakerId)?.voice?.fx || null,
                { delivery, onStart: together ? (ms) => this.ui?.paceTypeout?.(ms) : null });
        } finally {
            this.ui?.setCallSpeaking?.(false);
        }
        if (mine !== null && run === this._typeoutRun && this._pendingNpcMessages === pending) pending.unshift(mine);
    }

    /**
     * Voice one preloaded line of a speaking terminal's first open, beside its typeout
     * (ui.addMessages opts.speakLine). Only lines in `unread` speak: a reopen redraws the
     * same rows, already read, silently. `>` lines are refused by phoneLineVoice. Never
     * rejects; does nothing once the thread is closed or swapped.
     * @param {{type: string, text: string, deliveryTags?: string[]}} msg
     * @param {Set<Object>} unread - the history rows the player had not read at open
     * @param {Object} conversation - this open's conversation; a close or another contact makes it stale
     */
    async _speakFirstOpenLine(msg, unread, conversation) {
        if (msg.type !== 'npc' || !unread.has(msg)) return;
        if (!conversation || this.conversation !== conversation) return;
        try {
            await this._speakCallLine(msg, msg.text, { preloaded: true, together: true, delivery: deliveryFromTags(msg.deliveryTags) });
        } catch (e) { console.warn('⚠️ terminal opening line voice failed:', e?.message); }
    }

    /**
     * Voice the preloaded opening of a voiced contact's first call, one line after another,
     * stopping if the thread is closed or swapped meanwhile.
     * @param {Array<{type: string, text: string}>} messages - the thread's preloaded history
     */
    async _speakPreloadedOpening(messages) {
        const run = this._typeoutRun;
        const opening = this._openingRun = (this._openingRun || 0) + 1;   // _stopOpening (a choice) bumps it
        const npcId = this.currentNPCId;
        const conversation = this.conversation;
        let lineNo = -1;   // index among the opening's lines, as the preload counted them
        try {
            for (const msg of messages) {
                if (!this.isConversationActive || run !== this._typeoutRun || opening !== this._openingRun) return;
                if (msg.type !== 'npc') continue;
                lineNo++;
                try { await this._speakCallLine(msg, msg.text, { preloaded: true, delivery: deliveryFromTags(msg.deliveryTags) }); }
                catch (e) { console.warn('⚠️ opening line voice failed:', e?.message); return; }
                // E5: the tags that go with this line (read at call open, see _runOpeningTags)
                const tags = this._openingLineTags?.[lineNo];
                if (tags) { delete this._openingLineTags[lineNo]; this._runLineTags(tags, npcId, conversation); }
            }
        } finally {
            // A close or a choice cut the opening short: the tags of the lines not reached still run
            const rest = Object.values(this._openingLineTags || {}).flat();
            this._openingLineTags = null;
            if (rest.length > 0) {
                this._applyLineTags(rest, npcId, conversation);
                window.flushHeldNotifications?.();
            }
            // The opening is not a batch, so nothing else ends its skip state: with the opening over and the
            // choices up, "skip to the choices" must go. Only if this opening is still the live one (a choice,
            // a close or a swap already reset or replaced the state).
            if (opening === this._openingRun && run === this._typeoutRun) this._resetSkip();
        }
    }

    /**
     * E5: run a preload's deferred tags as the thread opens. State tags (set_global and the like) run
     * now, so the choices see them. With a voiced opening the presentation tags (complete_task,
     * unlock_aim, add_note ...) are filed under their line in _openingLineTags and run from
     * _speakPreloadedOpening as that line is spoken. Without one (a thread that shows its lines
     * at once, or tags with no saved line numbers after a reload) everything runs now, and the
     * toasts the call held come out with the lines.
     */
    _runOpeningTags(npc, npcId, voicedOpening) {
        const tags = npc.deferredTags;
        const lines = npc.deferredTagLines;
        npc.deferredTags = null;
        npc.deferredTagLines = null;
        if (!tags || tags.length === 0) return;
        console.log(`📋 Processing ${tags.length} deferred tag(s) for ${npcId}:`, tags);
        let runNow = tags;
        this._openingLineTags = null;
        if (voicedOpening && Array.isArray(lines) && lines.length === tags.length) {
            runNow = [];
            const filed = {};
            tags.forEach((tag, i) => {
                const { now, later } = this._deferLineTags([tag], npcId);
                runNow.push(...now);
                if (later.length === 0) return;
                if (!(lines[i] >= 0)) { runNow.push(...later); return; }
                filed[lines[i]] = [...(filed[lines[i]] || []), ...later];
            });
            if (Object.keys(filed).length > 0) this._openingLineTags = filed;
        }
        if (runNow.length > 0) {
            const done = processGameActionTags(runNow, this.ui, this._tagOptions(npcId, this.conversation));
            // Not a voiced opening: its lines are on screen already, so what the call held can show
            if (!this._openingLineTags) Promise.resolve(done).then(() => window.flushHeldNotifications?.());
        }
    }

    /**
     * The thread opens at another knot while it still owes tags from a reply a reload cut short
     * (_writeAhead): their lines are in the thread and are not read again, so the tags run now.
     * A preload's own tags still go: only a thread with real rows owes any, and only the kinds
     * _deferLineTags files.
     */
    _runOwedTags(npc, npcId, conversationHistory) {
        if (!npc?.deferredTags?.length || !conversationHistory.some(m => !m.preloaded)) return;
        const { later } = this._deferLineTags(npc.deferredTags, npcId);
        npc.deferredTags = null;
        this._applyLineTags(later, npcId, this.conversation);
    }

    /** A choice was taken: the preloaded opening speaks no more, and its clip in flight stops. */
    _stopOpening() {
        if (this._openingRun === undefined) return;
        this._openingRun++;
        if (this._callVoice?.active) this._callVoice.skip();
    }

    /**
     * Voice a pretext call's authored outcome line (shown on finalise) when the call is voiced.
     * Not awaited by the caller: the debrief opens while the clip plays, and closing it stops
     * the clip. A keyless server only loses the voice.
     * @param {string} text - the outcome's `line`
     */
    async speakOutcomeLine(text) {
        try {
            const contact = this.npcManager.getNPC(this.currentNPCId);
            const voice = outcomeLineVoice(text, this.params, contact, this.npcManager.npcs);
            if (!voice) return;
            // The Skip button shows while it plays (setCallSpeaking), and skips it
            if (!this._callVoice) this._callVoice = new PhoneCallVoice(new TTSManager());
            this.ui?.setCallSpeaking?.(true);
            await this._callVoice.speak(voice.speakerId, voice.text, this.npcManager.getNPC(voice.speakerId)?.voice?.fx || null);
            this.ui?.setCallSpeaking?.(false);
        } catch (e) { this.ui?.setCallSpeaking?.(false); console.warn('⚠️ outcome line voice failed:', e?.message); }
    }

    /**
     * The end-of-mission check for a choice tagged #ending_check inside its brackets, asked
     * before the choice is taken (chat-helpers.js confirmEndingBeforeChoice). Resolves true to
     * take the choice; false on "Keep going" (nothing is taken, so ink does not move and the
     * same choices stay on screen), while the question is already up, or when the phone closed
     * or moved on meanwhile. Resolves the string 'kept' for a real "Keep going" answer on a
     * phone that is still open, so a ringer call can hang up (handleChoice).
     */
    async _askEndingBeforeChoice(choiceIndex) {
        if (this._endingAsking) {
            // As person chat: nudge an open question; a lost one is dropped and asked again.
            if (window.endingCheck?.isAsking?.()) {
                window.endingCheck.nudge?.();
                return false;
            }
            this._endingAsking = false;
        }
        const askedTags = this.conversation?.engine?.story?.currentChoices?.[choiceIndex]?.tags;
        if (!choiceAsksEnding(askedTags)) return true;
        const asking = this.conversation;
        this._endingAsking = true;
        this._holdChoicesWhileAsking(true);
        let endNow = true;
        try { endNow = await confirmEndingBeforeChoice(askedTags, undefined, (this._endingVisit ||= new Set())); }
        finally { this._endingAsking = false; this._holdChoicesWhileAsking(false); }
        if (this.conversation !== asking || !this.isConversationActive) return false;
        return endNow ? true : 'kept';
    }

    /**
     * While the ending warning is up, the call's choice buttons underneath are held (hidden, inert,
     * marked), and restored the moment the question is answered, whichever way. One rule shared with
     * person chat (chat-helpers.js holdChoicesWhileAsking).
     */
    _holdChoicesWhileAsking(on) {
        holdChoicesWhileAsking(this.ui?.elements?.choicesContainer, on);
    }

    /**
     * True for a forced call (close locked) on which every visible choice asks the ending question:
     * after "Keep going" there is nothing else to pick and no way out but the hang-up.
     */
    _forcedCallHasOnlyEndingChoices() {
        if (!phoneCloseLocked(this.params)) return false;
        const buttons = Array.from(this.ui?.elements?.choicesContainer?.querySelectorAll?.('.choice-button') || []);
        const choices = this.conversation?.engine?.story?.currentChoices || [];
        const visible = buttons.map((b, i) => (b.hidden ? null : i)).filter((i) => i !== null);
        return visible.length > 0 && visible.every((i) => choiceAsksEnding(choices[i]?.tags));
    }

    /**
     * "Keep going" on a text thread: the player has just said the mission is not over, so the
     * question's own choice (Bring me in) steps aside and the conversation carries on with the
     * others (Not yet), instead of showing the same ending question again. Hidden, not removed, so
     * the buttons keep their index; the next choice set brings it back. A lone choice stays.
     */
    _setEndingChoicesAside(askedIndex) {
        const box = this.ui?.elements?.choicesContainer;
        const buttons = box?.querySelectorAll?.('.choice-button');
        if (!buttons || buttons.length < 2) return;
        const btn = buttons[askedIndex];
        if (!btn) return;
        btn.hidden = true;
        const next = Array.from(buttons).find(b => !b.hidden);
        next?.focus?.({ preventScroll: true });
    }

    /**
     * The "message sent" sound of a choice the player has taken. A text thread only: on the
     * call screen (a voiced call) the player is speaking, not sending, so it stays quiet.
     */
    playMessageSent() {
        if (this.ui?.isCallMode) return;
        try {
            if (window.game && window.game.sound) {
                const sound = window.game.sound.get('message_sent') || window.game.sound.add('message_sent');
                sound.play({ volume: 0.7 });
            }
        } catch (e) {
            // Sound not available, ignore
        }
    }

    /** True while a chosen reply's lines are still arriving (handleChoice is running). */
    isReplyInFlight() { return !!(this._handlingChoice || this._textExitHold); }

    /**
     * Run `cb` once the reply being shown has finished its last line (at once when none is in
     * flight). A timed text for this thread waits here instead of splicing between the reply's
     * lines (A34).
     */
    afterReply(cb) {
        if (typeof cb !== 'function') return;
        if (!this.isReplyInFlight()) { try { cb(); } catch (e) { console.debug('[phone-chat] afterReply hook failed:', e); } return; }
        (this._afterReplyCbs ||= []).push(cb);
    }

    _runAfterReply() {
        if (this._textExitHold) return;   // the phone is about to close: cleanup() runs them
        const cbs = this._afterReplyCbs;
        if (!cbs || cbs.length === 0) return;
        this._afterReplyCbs = [];
        for (const cb of cbs) { try { cb(); } catch (e) { console.debug('[phone-chat] afterReply hook failed:', e); } }
    }

    /** One Ask about row into the thread history (text threads only; see _openAskMenu). */
    _keepAskRow(type, text) {
        if (this.ui?.isCallMode || !this.history || typeof text !== 'string' || !text.trim()) return;
        try { this.history.addMessage(type, text, { read: true, ask: true }); } catch (e) { /* the bubble is shown anyway */ }
    }

    /**
     * Topic clues' Ask about menu (plan B 5.2), loaded on first use. The hub's replies are kept when it
     * opens and shown again on Back or when nothing is left; the ink story never moves. A text thread keeps
     * each question and answer in its history (rows marked `ask: true`, read), so they are still there when the
     * thread is reopened; a call's rows are not written (its replay redraws ink lines only). The server's `heard`
     * list keeps the answers either way. Both rows are written only once the server has answered (ask-chat.js),
     * so a refused or failed question never stays in the saved thread.
     */
    async _openAskMenu() {
        try {
            // The phone can move to another contact: a menu belongs to one speaker
            if (!this._askMenu || this._askMenu.npcId !== this.currentNPCId) {
                const { ChatAskMenu } = await import('../helpers/ask-chat.js');
                const box = () => this.ui?.elements?.choicesContainer;
                const askNpc = this.currentNPCId;
                this._askMenu = new ChatAskMenu({
                    npcId: askNpc,
                    channel: 'phone',
                    io: {
                        alive: () => !!this.isConversationActive && this.currentNPCId === askNpc,
                        render: (items) => { this.ui.addChoices(items); const b = box(); if (b) b.dataset.askMenu = '1'; },
                        menuShown: () => box()?.dataset?.askMenu === '1',
                        box: () => box(),
                        peekClass: 'phone-chat-casebook-button',
                        restoreHub: () => this.ui.addChoices(this._askHub || this.conversation?.engine?.story?.currentChoices || []),
                        showQuestion: (q) => { this.ui.addMessage('player', q); this._keepAskRow('player', q); },
                        hold: (on) => { if (on) { this.ui.clearChoices(); this.ui.showTypingIndicator(); } else this.ui.hideTypingIndicator(); },
                        showAnswer: (line) => { this.ui.addMessage('npc', line); this._keepAskRow('npc', line); },
                        nudge: (t) => this.ui.showChoiceNudge(t),
                        left: (t) => this.ui.showAskLeft(t)
                    }
                });
            }
            // The hub as ink has it now (with its tags), for Back and for the end of the menu
            this._askHub = (this.conversation?.engine?.story?.currentChoices || []).map((c, i) => ({ text: c.text, index: i, tags: c.tags }));
            if (!this._askMenu.open()) {
                const { askContextFor } = await import('../helpers/ask-chat.js');
                const { refusalText, influenceShort } = await import('../helpers/choice-gate.js');
                const ctx = askContextFor(this.currentNPCId);
                if (ctx?.capReached) this.ui.showChoiceNudge(refusalText(influenceShort(ctx.gateCtx) ? 'influence' : 'cap_reached', ctx.gateCtx));
            }
        } catch (e) {
            console.error('❌ Ask about menu failed:', e);
        }
    }

    /**
     * A click or key on a choice. One choice at a time: handleChoice's awaits (opening fast-forward,
     * ending question) leave the buttons live, and a second click or key repeat must not take a
     * second choice (terminal voice R2 major 1).
     */
    async _chooseOnce(choiceIndex) {
        if (this._handlingChoice) {
            // A second click while the ending question is up nudges it (as person chat), rather than vanishing
            if (this._endingAsking && window.endingCheck?.isAsking?.()) window.endingCheck.nudge?.();
            return;
        }
        // A held call opens once this reply has finished, even if the thread then shows a new menu.
        if (this.ui?.incomingCallCollapsed?.()) this._menuHoldChose = true;
        this._handlingChoice = true;
        try { await this.handleChoice(choiceIndex); } finally {
            this._handlingChoice = false;
            this.ui?.syncPanelButtons?.();
            this._runAfterReply();
            if (this._choiceRefreshPending) {          // a change landed mid-choice: now, not at the next retry
                if (this._choiceWatchTimer) { clearTimeout(this._choiceWatchTimer); this._choiceWatchTimer = null; }
                this._queueChoiceRefresh?.(0);
            }
        }
    }

    /**
     * Handle player choice selection
     * 
     * UPDATED: Now reads one line at a time similar to person-chat.
     * After making a choice, keeps calling continue() until choices appear or story ends.
     * 
     * @param {number} choiceIndex - Index of selected choice
     */
    async handleChoice(choiceIndex) {
        if (!this.conversation || !this.isConversationActive || this._textExitHold) {
            return;
        }

        const TYPING_DELAY_MS  = 1000;
        const INTER_MESSAGE_MS = 400;
        const delay = ms => this._pace(ms);
        const batch = this._beginBatch();

        // A choice taken while the first-open typeout still runs: the rest of the opening appears
        // at once and its clip stops, then the reply follows. No line is lost and two typewriters
        // never run together (review R1 major 1).
        if (this.ui.fastForwardOpening?.()) {
            this._callVoice?.skip();
            const conv = this.conversation;
            await this.ui.openingDone();
            if (!this.conversation || this.conversation !== conv || !this.isConversationActive) return;
        }

        // Get choice text before making choice
        const choices = this.ui.elements.choicesContainer.querySelectorAll('.choice-button');
        const choiceButton = choices[choiceIndex];
        if (!choiceButton || choiceButton.hidden) {
            console.error(`❌ Invalid choice index: ${choiceIndex}`);
            return;
        }

        // An open Ask about level owns the replies; a greyed reply says where to look; `#ask_about` opens
        // the engine's menu (choice-gate.js, plan B 5.2). None of them moves the ink story.
        if (this._askMenu?.active) { await this._askMenu.choose(choiceIndex); return; }
        const gate = this.ui.choiceGateAt?.(choiceIndex);
        if (gate?.hidden) return;   // also caught by choiceButton.hidden above; kept beside person chat's
        if (gate?.reason) { if (!gate.inline) this.ui.showChoiceNudge(gate.reason); return; }
        if (gate?.askAbout) { await this._openAskMenu(); return; }

        // Without the "1." number label the button shows
        const choiceText = choiceButton.dataset.text ?? choiceButton.textContent;

        // A choice tagged #ending_check inside its brackets asks before it is taken
        if (this._askEndingBeforeChoice) {
            const taken = await this._askEndingBeforeChoice(choiceIndex);
            if (taken === 'kept') {
                // "Keep going" on a call keeps the call: the player is back at the same choice, the call
                // still in progress and the buttons live (nothing is taken, so ink has not moved). A text
                // thread sets the asked choice aside so the same question is not put again at once.
                if (!this.params?.ringerCall) this._setEndingChoicesAside(choiceIndex);
                // A forced call (X locked) whose only visible choices are ending choices would trap the
                // player: nothing else to pick, no way to close. Only then does "Keep going" hang up.
                else if (this._forcedCallHasOnlyEndingChoices()) this._exitRingerCall({ closePhone: true });
                return;
            }
            if (!taken) return;
        }

        // A cosmetic home-stub choice whose whole text is one pair of parentheses ("(Close.)",
        // "(Ring back.)": the lesson-21 pattern) keeps the story live but is not a line the player
        // sends, so it posts no sent bubble and plays no sent sound (M1 m4). The choice is still taken.
        const silentChoice = /^\s*\([^()]*\)\s*$/.test((choiceText ?? '').trim());

        // A text to someone in the building: refused before the ink moves, so the choice stays
        this._endRingView?.();
        const message = silentChoice ? null : this._judgeMessage?.(choiceIndex);
        if (message?.refused) return;

        // The choice is taken: a voiced call's opening clips end with it (they would play inside the reply).
        // After the invalid-index and "kept" returns above, so a choice not taken leaves the opening playing.
        this._stopOpening();

        console.log(`👆 Player chose: ${choiceText}`);

        if (!silentChoice) {
            // Message sent: only for a choice that is taken (not one "Keep going" left untaken)
            this.playMessageSent?.();

            // Display player's choice as a message
            this.ui.addMessage('player', choiceText);
            this._supersedeForReplay();
            this.history.addMessage('player', choiceText, { choice: choiceIndex, ...this._callRowTags() });
        } else {
            this.ui.scrollToBottom?.(true, 'reply');   // no bubble, but still the player moving on
        }

        // Clear choices
        this.ui.clearChoices();

        // Held locally: the choice's own output can close the phone. An ink line such as
        // ~ start_debrief_cutscene = true fires the global's event synchronously inside
        // makeChoice(), its mapping opens the debrief, and the phone is torn down before
        // makeChoice() returns. this.conversation was then null, so the state wasn't saved
        // and a reopen offered the taken choice again (m06 confirmation R4 M3).
        const conversation = this.conversation;
        const npcId = this.currentNPCId;

        // Make choice in Ink story (this also continues and returns the first line)
        const firstResult = conversation.makeChoice(choiceIndex);

        // Save state immediately so closing mid-animation doesn't allow replaying the choice. No early
        // sync: the reply's lines are not in the thread until _writeAhead, which asks for one.
        this._saveStoryStateFor(npcId, conversation, { sync: false });

        // Accumulate messages and tags until we hit choices or end
        const accumulatedMessages = [];
        const accumulatedTags = [];
        const accumulatedDeliveries = [];
        // E5: presentation tags wait for their line (see _deferLineTags); index = message index
        const lineTags = {};
        const laterTags = (from = 0) => Object.keys(lineTags).map(Number).filter(k => k >= from).sort((a, b) => a - b).flatMap(k => lineTags[k]);
        let lastResult = firstResult;

        // Process the first result from makeChoice
        if (firstResult.tags && firstResult.tags.length > 0) {
            accumulatedTags.push(...firstResult.tags);
        }
        const firstLines = phoneStepLines(firstResult.text, firstResult.tags);
        accumulatedMessages.push(...firstLines);
        accumulatedDeliveries.push(...stepDeliveries(firstLines.length, deliveryFromTags(firstResult.tags)));
        if (firstResult.tags && firstResult.tags.length > 0) {
            const runNow = this._fileLineTags(lineTags, firstResult.tags, accumulatedMessages.length, npcId);
            const wait = runNow.length > 0 ? this._applyLineTags(runNow, npcId, conversation) : null;
            if (wait) {
                this._withholdIfUndelivered(await wait, firstLines.length, accumulatedMessages, accumulatedDeliveries);
                if (this.conversation !== conversation) {
                    this._keepOutputAfterTeardown(npcId, conversation, accumulatedMessages, laterTags());
                    return;
                }
            }
        }

        // Keep reading lines until we get choices or the story ends, or a minigame waits on the
        // line just read (the choice's own first line can carry the tag: see _openReturnLaunch)
        while (lastResult.canContinue && (!lastResult.choices || lastResult.choices.length === 0)
            && !this._returnLaunchWaiting(lastResult.tags)) {
            const result = conversation.continue();
            lastResult = result;

            console.log('📖 Story continue after choice:', {
                text: result.text?.substring(0, 50),
                hasChoices: result.choices?.length > 0,
                canContinue: result.canContinue,
                hasEnded: result.hasEnded
            });

            // Collect tags, applying each line's state as ink continues (F16)
            if (result.tags && result.tags.length > 0) {
                accumulatedTags.push(...result.tags);
            }

            // Collect text (a line tagged #speaker:player comes back as "You: …")
            const stepLines = phoneStepLines(result.text, result.tags);
            accumulatedMessages.push(...stepLines);
            accumulatedDeliveries.push(...stepDeliveries(stepLines.length, deliveryFromTags(result.tags)));

            // A #verdict line holds the story until the answer is in. The phone may close
            // during that wait: the dead conversation must not keep reading lines.
            if (result.tags && result.tags.length > 0) {
                const runNow = this._fileLineTags(lineTags, result.tags, accumulatedMessages.length, npcId);
                const wait = runNow.length > 0 ? this._applyLineTags(runNow, npcId, conversation) : null;
                if (wait) {
                    // A gated give the server refused takes its line out (server trust S8 follow-up)
                    this._withholdIfUndelivered(await wait, stepLines.length, accumulatedMessages, accumulatedDeliveries);
                    if (this.conversation !== conversation) {
                        this._keepOutputAfterTeardown(npcId, conversation, accumulatedMessages, laterTags());
                        return;
                    }
                }
            }

            // Stop if story ended
            if (result.hasEnded) {
                break;
            }
        }

        if (this.conversation !== conversation) {
            this._keepOutputAfterTeardown(npcId, conversation, accumulatedMessages, laterTags());
            return;
        }

        // Process accumulated game action tags BEFORE the typing animation, for
        // the same reason as the continue path above: the loop returns early if
        // the player closes mid-typeout, and tags processed after it were then
        // lost outright. The exit check below still runs after the loop so
        // farewell text following #exit_conversation is not cut off.
        console.log('🔍 Checking for tags after choice...', {
            hasTags: accumulatedTags.length > 0,
            tagsLength: accumulatedTags.length,
            tags: accumulatedTags
        });

        // As in _presentOutput, lines not yet typed are kept in _pendingNpcMessages, so
        // closing the phone mid-typeout puts them in the thread rather than losing them.
        // Set before the tags, which can close the phone themselves (m06 N-6-1).
        // A line tagged #ending_check that the player answers "Keep going" to says nothing
        // and starts nothing: its text, and any #exit_conversation with it, are dropped.
        let readOn = false;   // a launch was dropped with the story still to read
        if (await this._endingKeptGoing?.(accumulatedTags)) {
            // Their text goes, but the tags were always applied (they ran as the story was read)
            this._applyLineTags(laterTags(), npcId, conversation);
            readOn = this._dropReturnLaunch(accumulatedTags);   // nothing shows, so no form opens
            for (const k of Object.keys(lineTags)) delete lineTags[k];
            accumulatedMessages.length = 0;
            accumulatedTags.length = 0;
        }
        if (this.conversation !== conversation) { this._applyLineTags(laterTags(), npcId, conversation); return; }

        this._pendingNpcMessages = accumulatedMessages.filter(m => m.trim()).map(m => m.trim());
        const owed = this._writeAhead?.(npcId, conversation, { later: laterTags(), tags: accumulatedTags });

        // (the batch's tags already ran line by line above)

        // They read it first. The lines are already saved as pending, so a close here loses nothing.
        if (message?.read && accumulatedMessages.some(m => m.trim())) await this._watchRead(npcId, message.read);

        // Display accumulated NPC messages one at a time with typing indicator.
        this._setBatchBudget(accumulatedMessages, TYPING_DELAY_MS, INTER_MESSAGE_MS);
        this._setRepliesCue(lastResult, accumulatedTags);
        const exitLineAt = this._exitHoldsAfter?.(accumulatedTags, { afterChoice: true }) ? lastSpokenIndex(accumulatedMessages) : -1;
        for (let i = 0; i < accumulatedMessages.length; i++) {
            const message = accumulatedMessages[i];
            if (!message.trim()) { owed?.keep(laterTags(i + 1)); this._runLineTags(lineTags[i], npcId, conversation); continue; }
            this._exitLineNext = i === exitLineAt;
            if (!(await this._showStoryLine(message, this._scaledPause(TYPING_DELAY_MS), accumulatedDeliveries[i] || null))) {
                // closed: the unshown lines' tags still run (unless a reopen already ran them)
                if (!owed || owed.keep([])) this._applyLineTags(laterTags(i), npcId, conversation);
                this._resetSkip(batch);
                return;
            }
            this._pendingNpcMessages.shift();
            owed?.keep(laterTags(i + 1));
            this._runLineTags(lineTags[i], npcId, conversation);   // E5: with its line
            if (i < accumulatedMessages.length - 1) await delay(this._scaledPause(INTER_MESSAGE_MS));
        }
        owed?.keep([]);
        this._runLineTags(laterTags(accumulatedMessages.length), npcId, conversation);   // a withheld line's tags
        this._resetSkip(batch);
        this._endWriteAhead?.();
        this._pendingNpcMessages = [];

        // #place_call: the thread dials (after the lines, before the exit and story-end checks)
        if (this._placeCallFromTags(accumulatedTags)) { this._dropReturnLaunch(accumulatedTags); return; }

        // `# lookup:<blank>|<question>` (pretext calls only): hold, research, come back
        if (this._startLookup(accumulatedTags)) { this._dropReturnLaunch(accumulatedTags); return; }

        // #trigger_minigame / #helpdesk_request: the lines have shown, so open it now
        if (this._openReturnLaunch(accumulatedTags)) return;
        if (readOn && !(lastResult.choices && lastResult.choices.length > 0)) { this.continueStory(); return; }

        // Check if the story output contains the exit_conversation tag
        const shouldExit = accumulatedTags.some(tag => tag.includes('exit_conversation'));

        // If this was an exit choice, close the minigame
        if (shouldExit) {
            console.log('🚪 Exit conversation tag detected - closing minigame');

            if (this.params?.ringerCall) {
                this._exitRingerCall();
                return;
            }

            // Save state before closing
            this.saveStoryState();

            // A cosmetic "(Close.)" home stub closes the thread card, not the phone: the player
            // lands back on the contact list, so a timed-out incoming-call card needs no reopen.
            if (this._stubExitStaysInPhone(silentChoice, accumulatedTags)) {
                this.closeConversation();
                return;
            }

            // A voiced call that is not a ringer call (a voiced event mapping or timed conversation) holds
            // its last line until it can be read, as a ringer call does; a tap, End, back or Esc closes
            // at once. Pretext calls keep their own debrief close.
            if (isVoicedCall(this.params) && !this._pretext) {
                this._holdVoicedCallExit();
                return;
            }

            // Pretext calls keep their own close
            if (this._pretext) {
                this.complete(true);
                return;
            }

            // A text thread holds its last NPC line until it can be read, then closes, so a scene
            // keyed on the close starts a few seconds later
            this._holdTextExit();
            return;
        }

        // Check if conversation ended AFTER displaying the final text
        if (lastResult.hasEnded) {
            console.log('🏁 Conversation ended');
            if (this._finishPretextCall()) return;
            this._notifyConversationEnded();
            this.isConversationActive = false;
            this._releaseForcedCall();
            return;
        }

        // As in _presentOutput: a call that diverted into the home knot hangs up
        if (this._callRestsOnHome?.(lastResult)) {
            this._exitRingerCall();
            return;
        }

        // Display choices if available
        if (lastResult.choices && lastResult.choices.length > 0) {
            this.ui.addChoices(lastResult.choices);
            this._syncHomeStubHint();
        } else if (!lastResult.canContinue) {
            // No more content and no choices - end conversation
            console.log('🏁 No more choices available');
            this.isConversationActive = false;
            this._releaseForcedCall();
        }

        // Save story state for resuming later
        this.saveStoryState();
    }
    
    /**
     * "Conversation ended" toast at a story's end. A ringer call closes by itself a moment
     * later, and the toast draws unstyled outside the call screen, so it is skipped there.
     */
    // ---- outgoing calls (A5, plan 2.5) ---------------------------------------------

    /** Tell the UI whether the menu now showing is the contact's home stub (item L hint). */
    _syncHomeStubHint() {
        if (typeof this.ui?.setHomeStubMenu !== 'function') return;   // mock UIs in node harnesses
        let on = false;
        if (!this.params?.ringerCall && !this.ui.isCallMode) {
            const npc = this.npcManager?.getNPC?.(this.currentNPCId);
            const raw = this.conversation?.engine?.story?.currentChoices;
            on = isHomeStubMenu(raw, callHomeKnot(npc));
        }
        this.ui.setHomeStubMenu(on);
    }

    /** The header call button for the open thread: shown only where the ringer says the contact can be rung from this phone. */
    _refreshCallButton(npcId) {
        if (!this.ui?.setCallButton) return;
        const state = this.params?.ringerCall ? null : window.phoneRinger?.callButtonFor?.(npcId, this) || null;
        this.ui.setCallButton(state, () => this._pressCall(npcId));
        this._watchCallButton();
    }

    /**
     * The button follows the contact's `call` entries while the thread is open (A5 R1 m2): any global
     * variable change re-asks the ringer, so an entry that turns on (or off) mid-thread draws (or
     * removes) the button. One listener per phone, removed at cleanup.
     */
    _watchCallButton() {
        if (this._callWatch || !window.eventDispatcher?.on) return;
        this._callWatch = () => {
            const id = this.currentNPCId;
            if (!id || this._ending || !this.gameState?.isActive || !this.conversation) return;
            this._refreshCallButton(id);
        };
        window.eventDispatcher.on('global_variable_changed:*', this._callWatch);
    }

    _pressCall(npcId) {
        if (!this.gameState?.isActive || this.currentNPCId !== npcId || this._ending) return;
        this._flushPendingMessages();
        this.saveStoryState();
        this._seenRefused = false;
        if (window.phoneRinger?.placeCall?.(npcId, {})) return;
        if (this._seenRefused) return;
        // The dial did not start. Either the entry went away since the button was drawn (the
        // button goes too), or the call was refused while the entry still applies (a connected or
        // held call, a paused scene, a knockout): tell the player so the press is not dead (A5 n-2).
        const stillCallable = !!window.phoneRinger?.callButtonFor?.(npcId, this);
        if (stillCallable) this.ui?.showNotification?.('Can’t call right now', 'info');
        this._refreshCallButton(npcId);
    }

    /** They can see the player, so no call: one line in the thread, not voiced and not kept in history. */
    showSeenNotice(npcId) {
        this._seenRefused = true;
        if (this._threadNotice(npcId, seenText)) this._flashSight(npcId);
    }

    /** The ringer refused the call (phone-ringer-dom.js callRefusal): say why, the same way. */
    showCallRefusal(npcId, reason) {
        this._seenRefused = true;
        this._threadNotice(npcId, { fighting: fightingText, angry: angryText }[reason] || angryForGoodText);
    }

    /** One screen line under the thread, replacing any other. Returns true when it was drawn. */
    _threadNotice(npcId, text) {
        const box = this.ui?.elements?.messagesContainer;
        if (!box || this.currentNPCId !== npcId) return;
        box.querySelector('.phone-seen-notice')?.remove();
        const line = document.createElement('div');
        line.className = 'phone-seen-notice';
        line.setAttribute('role', 'status');
        line.textContent = text(this._shownName(this.npcManager?.getNPC?.(npcId)));
        box.appendChild(line);
        line.scrollIntoView?.({ block: 'nearest' });
        return true;
    }

    /**
     * A reply tapped in a text thread with someone in the building (suspect-calls.js onMessage).
     * null: not such a message. { refused: true }: nothing is sent. Otherwise { read }, set when
     * the player should watch them read it.
     */
    _judgeMessage(choiceIndex) {
        const npcId = this.currentNPCId;
        if (this.params?.ringerCall || this.ui?.isCallMode || !window.suspectCalls?.linked?.(npcId)) return null;
        if (this.conversation.choiceOnlyLeaves?.(choiceIndex)) return null;
        const answer = window.suspectCalls.onMessage?.(npcId);
        if (!answer) return null;
        if (answer.result === 'seen') {
            if (this._threadNotice(npcId, messageSeenText)) this._flashSight(npcId);
            return { refused: true };
        }
        if (answer.result === 'noAnswer') {
            this._threadNotice(npcId, noAnswerText);
            return { refused: true };
        }
        this.ui?.elements?.messagesContainer?.querySelector?.('.phone-seen-notice')?.remove();
        return { read: !this._messageSent && answer.handle ? answer : null };
    }

    /** Shrink the phone while they read: until Back, the read's end or READ_VIEW_MS. */
    _watchRead(npcId, { personId }) {
        if (!this.container || !this.gameState?.isActive || !isOnScreen(personId)) return Promise.resolve();
        this._messageSent = true;   // shown once per opening; a message with nobody in view doesn't use it up
        const name = this._shownName(window.npcManager?.getNPC?.(npcId));
        const event = `npc_phone_moment_ended:${personId}`;
        return new Promise((resolve) => {
            let timer = null;
            const done = () => {
                if (timer === null) return;
                clearTimeout(timer);
                timer = null;
                window.eventDispatcher?.off?.(event, ended);
                this._viewStop = null;
                this._endRingView();
                resolve();
            };
            const ended = (data) => { if (data?.owner === `message:${npcId}`) done(); };
            this._ringView = openRingView(this.container, {
                name, text: `Messaging ${name}...`, button: 'Back', onHangUp: done,
                edge: bannerEdge(screenFractionOf(personId))
            });
            this._viewStop = done;
            this.roomVisible = true;
            window.eventDispatcher?.on?.(event, ended);
            timer = setTimeout(done, READ_VIEW_MS);
        });
    }

    /** The first refusal of a session: shrink the phone and show the person's sight cone. */
    _flashSight(npcId) {
        const personId = window.suspectCalls?.linked?.(npcId);
        if (!personId || !this.container || this._ringView) return;
        const flash = startSightFlash(personId, { onEnd: () => this._endRingView() });
        if (!flash) return;
        const name = this._shownName(window.npcManager?.getNPC?.(npcId));
        this._ringView = openRingView(this.container, {
            name, text: `${name} can see you from here.`, button: null, onTap: () => flash.end(),
            edge: bannerEdge(screenFractionOf(personId))
        });
        this._viewStop = () => flash.end();
        this.roomVisible = true;
    }

    /**
     * Dial: "Calling..." with the ring-back for DIAL_MS, then the entry's `when` is checked. It holds
     * (or this is a callback): the call connects and the story opens on the entry's knot. It does not:
     * the call keeps ringing for RING_OUT_MS, shows "No answer" for a beat and ends, back to the
     * thread. The terminal look has no call screen, so it connects or gives up at once.
     */
    _runDial() {
        const npcId = this.currentNPCId;
        const dial = this.params.dial || {};
        const screen = !!this.ui?.isCallMode;
        const answers = () => !!dial.callback || !dial.when || !!window.npcManager?.callConditionHolds?.(dial.when);
        if (screen) {
            this.ui.showConversation(npcId);
            this.ui.setCallStatus('calling');
            this._ringback = startRingback(window);
            this._openRingView(npcId);
        }
        // Someone in the building starts to ring (suspect-calls.js; nothing for other contacts)
        window.suspectCalls?.onRinging?.(npcId, { willAnswer: answers() });
        const decide = () => {
            this._dialTimer = null;
            if (!this.gameState?.isActive || this._ending) return;
            const suspect = window.suspectCalls?.answersNow?.(npcId)?.result || 'ok';
            if (suspect !== 'ok') return this._suspectNoCall(npcId, suspect);
            if (answers()) {
                window.suspectCalls?.onConnected?.(npcId);
                if (this._ringView) this._pickUp(npcId); else this._connectOutgoing(npcId);
            } else if (screen) {
                this._dialTimer = setTimeout(() => this._ringOut(), RING_OUT_MS);
            } else {
                this._ringOut();
            }
        };
        if (screen) this._dialTimer = setTimeout(decide, dial.suspect === 'busy' ? BUSY_RING_MS : DIAL_MS); else decide();
    }

    /** 'noAnswer', 'busy' or 'seen' at the end of the dial: say so, then back to the thread. No story opens. */
    _suspectNoCall(npcId, result) {
        if (result === 'noAnswer') return this._ringOut();
        this._stopDial();
        if (!this.gameState?.isActive || this._callEndedPending) return;
        this._endedByCall = true;
        // 'seen' leaves no row, like the refused press; 'busy' takes the ringer's no-answer row
        this._noAnswer = result === 'busy';
        this._busy = result === 'busy';   // its call row says "Busy" (phone-ringer-dom.js)
        this._callEndedPending = true;
        this.ui?.setCallStatus?.('noanswer');
        const label = this.container?.querySelector?.('#call-status-bar .call-status-label');
        const caption = this.container?.querySelector?.('#call-caption');
        const word = result === 'busy' ? 'Busy' : 'Call ended';
        if (label) label.textContent = word.toUpperCase();
        if (caption) caption.textContent = word;
        if (this.ui?.elements?.choicesContainer) this.ui.elements.choicesContainer.innerHTML = '';
        if (result === 'seen') this.showSeenNotice(npcId);
        const beat = result !== 'seen' ? NO_ANSWER_BEAT_MS : SEEN_BEAT_MS + (this._ringView ? FLASH_MS : 0);
        const close = () => {
            clearTimeout(timer);
            this._callCloseNow = null;
            if (this.gameState?.isActive) this.complete(true);
        };
        const timer = setTimeout(close, beat);
        this._callCloseNow = close;   // Hang up or Esc closes it at once
    }

    /** An `inRoom` contact: shrink to the banner so the player can watch them answer. */
    _openRingView(npcId) {
        const npc = window.npcManager?.getNPC?.(npcId);
        if (!npc?.inRoom || !this.container) return;
        const edge = bannerEdge(screenFractionOf(npc.inRoom));
        this._ringView = openRingView(this.container, {
            name: this._shownName(npc),
            edge,
            onHangUp: () => this.closeConversation()
        });
        if (npc.callView !== false) window.phoneCallCamera?.start?.(npc.inRoom, { side: edge });
        this.roomVisible = true;   // npc-world-bubbles: their phone bubble draws over the room
    }

    /** They picked up: the room stays on show for a beat, then the phone comes back with the story. */
    _pickUp(npcId) {
        this._ringback?.stop?.();
        this._ringback = null;
        this._ringView.pickedUp();
        // Answered from here: a hang-up in this beat is an ended call, not one that never connected
        window.phoneRinger?.outgoingConnected?.(npcId, this.params.ringerCall?.id);
        this._outgoingConnected = true;
        this._pickingUp = true;
        this._dialTimer = setTimeout(() => {
            this._dialTimer = null;
            this._endRingView();
            if (!this.gameState?.isActive || this._ending) return;
            this._connectOutgoing(npcId);
        }, ANSWER_BEAT_MS);
    }

    _endRingView() {
        const stop = this._viewStop;   // a read or a flash still running ends with its view
        this._viewStop = null;
        stop?.();
        this._ringView?.end();
        this._ringView = null;
        this.roomVisible = !!this._dockQuery?.matches;   // a docked phone leaves the room on show
    }

    /**
     * A connected outgoing call to someone in the building: the phone sits at the side away from
     * them and the room shows. The CSS and this query share one width, so turning the window works.
     * The side is chosen once and kept on the call, which a reopen after a panel carries over.
     */
    _dock() {
        const call = this.params?.ringerCall;
        if (this._docked || call?.direction !== 'outgoing' || !this.container) return;
        if (!this.ui?.isCallMode || this.ui.isTerminalTheme) return;
        const contact = window.npcManager?.getNPC?.(this.currentNPCId);
        const personId = contact?.inRoom;
        if (!personId || contact.callView === false) return;
        if (!call.dockSide) {
            const x = window.phoneCallCamera?.personScreenX?.(personId);
            call.dockSide = x > 0.6 && x <= 1 ? 'left' : 'right';
        }
        const query = window.matchMedia?.('(min-width: 778px)') || null;
        this._docked = true;
        this._dockQuery = query;
        this.container.classList.add('phone-call-docked', `phone-call-docked-${call.dockSide}`);
        this._dockChange = () => {
            this.roomVisible = !!query?.matches || !!this._ringView;
            if (query?.matches) window.phoneCallCamera?.start?.(personId, { side: call.dockSide });
            else window.phoneCallCamera?.stop?.();   // the phone covers the screen
        };
        query?.addEventListener?.('change', this._dockChange);
        this._dockChange();
    }

    /** Every way out of the call view: the phone back to the middle, the camera back. Safe to call twice. */
    _undock() {
        window.phoneCallCamera?.stop?.();
        if (!this._docked) return;
        this._docked = false;
        this._dockQuery?.removeEventListener?.('change', this._dockChange);
        this._dockQuery = null;
        this._dockChange = null;
        this.container?.classList.remove('phone-call-docked', 'phone-call-docked-left', 'phone-call-docked-right');
        this.roomVisible = false;
    }

    _stopDial() {
        this._endRingView();
        if (this._dialTimer) clearTimeout(this._dialTimer);
        this._dialTimer = null;
        this._ringback?.stop?.();
        this._ringback = null;
    }

    /** Someone answered: row 31 in the ringer, then the story opens on the entry's knot. */
    _connectOutgoing(npcId) {
        this._ringback?.stop?.();
        this._ringback = null;
        if (!this._pickingUp) {
            window.phoneRinger?.outgoingConnected?.(npcId, this.params.ringerCall?.id);
            this._outgoingConnected = true;
        }
        this._pickingUp = false;
        this._endingVisit = null;   // a connected call is a new visit (openConversation resets too)
        this._dock?.();
        this.openConversation(npcId);
    }

    /** The person was knocked out, led away or turned hostile mid-call: it ends as a hang-up does. */
    endLostCall() {
        if (!this.params?.ringerCall || this._callEndedPending || !this.gameState?.isActive) return;
        if (window.suspectCalls?.takeLost?.(this.currentNPCId)) this.closeConversation();
    }

    /** It rang out: "No answer" for a beat, then the call ends and the thread comes back (no story was opened). */
    _ringOut() {
        this._stopDial();
        if (!this.gameState?.isActive || this._callEndedPending) return;
        this._noAnswer = true;
        this._endedByCall = true;
        if (this.ui?.isCallMode) {
            this._callEndedPending = true;
            this.ui.setCallStatus('noanswer');
            this.ui.elements?.choicesContainer && (this.ui.elements.choicesContainer.innerHTML = '');
            setTimeout(() => { if (this.gameState?.isActive) this.complete(true); }, NO_ANSWER_BEAT_MS);
        } else {
            this.complete(true);
        }
    }

    /**
     * `#place_call[:knot]` among a step's tags (plan 2.5, "When the tag runs"): once the step's lines
     * have shown, before the exit and story-end checks, the thread saves its story and dials. With
     * `-> DONE` the story has ended, so it is moved to the home knot first and rests on its choices:
     * if the call rings out (or cannot open) the thread comes back on its hub. Returns true when the
     * call is dialling and the caller must stop.
     */
    _placeCallFromTags(tags) {
        const { found, knot } = placeCallFromTags(tags);
        if (!found) return false;
        // A call cannot place a call, and a locked phone (disableClose) is not callable
        if (this.params?.ringerCall || phoneCloseLocked(this.params)) return false;
        const npcId = this.currentNPCId;
        const conversation = this.conversation;
        if (!npcId || !conversation || !window.phoneRinger?.placeCall) return false;
        const story = conversation.engine?.story;
        if (story && !story.canContinue && !(story.currentChoices?.length)) {
            const npc = this.npcManager?.getNPC(npcId);
            conversation.goToKnot(callHomeKnot(npc));
            conversation.settleOnSeenLines?.(this.npcManager?.getConversationHistory?.(npcId));
        }
        this._pendingNpcMessages = [];
        this.saveStoryState();
        if (window.phoneRinger.placeCall(npcId, { knot })) return true;
        // Not dialling (a call is on, the scene refused): the thread stays, back on its choices
        console.warn(`📞 #place_call for ${npcId} could not dial; the thread stays open`);
        this.isConversationActive = true;
        this.showCurrentChoices();
        return true;
    }

    /**
     * `# lookup:<blank>|<question>` (ca03 open-book call), once the step's lines have shown: the
     * caller is on hold, the research browser opens over the call in answer mode and, when the
     * player picks a fact that fills `blank`, the call comes back with it written into
     * `blanks[blank]`. Only a pretext call acts on the tag (anything else ignores it). The phone
     * is suspended, not closed: its story is saved on the choices, and the browser's returnTo
     * reopens the call with `lookupReturn: true`, which re-runs the knot that owns those choices.
     * Returns true when the browser is open and the caller must stop (no choices shown).
     */
    _startLookup(tags) {
        const { found, blank, question } = lookupFromTags(tags);
        if (!found || !this._pretext || !this.params?.pretextCallId) return false;
        const fw = window.MinigameFramework;
        if (!fw?.startMinigame || !this._sceneType || this.params.suspended === true) return false;
        this._pendingNpcMessages = [];
        this.saveStoryState();
        this._holdTone(true);
        this.params.suspended = true;
        // Values already given for this question and caught wrong, or not yet accepted: the browser
        // will not fill one of those in by itself, so the player can pin a different note (ca03 M1)
        const tried = this._pretext.session?.notAcceptedValues?.(blank) || [];
        const child = fw.startMinigame('osint-browser', null, {
            siteIds: Array.isArray(this.params.lookupSites) && this.params.lookupSites.length ? this.params.lookupSites : undefined,
            answer: { blank, question, callId: this.params.pretextCallId, ...(tried.length ? { tried } : {}) },
            returnTo: { sceneType: this._sceneType, params: { startKnot: undefined, blanks: {}, lookupReturn: true } }
        });
        if (!child) {
            this.params.suspended = false;
            this._holdTone(false);
            return false;
        }
        return true;
    }

    /** Tells systems/ink-minigame-launch.js this phone opens a waiting launch itself, once its lines have shown. */
    get flushesInkLaunch() { return true; }

    /**
     * True when these tags queued a #trigger_minigame / #helpdesk_request that is still waiting
     * to open (a tag that failed queued nothing, and the call reads on as usual).
     */
    _returnLaunchWaiting(tags) {
        return window.inkMinigameLaunch?.waiting?.(tags, { clone: false }) === true;
    }

    /**
     * The step's tags queued a launch, but the read did not reach _openReturnLaunch (the story
     * ended, the player kept going on an ending question, a call was placed): forget the request
     * so it cannot open later. Returns true when one was dropped and the story can still be read on.
     */
    _dropReturnLaunch(tags) {
        if (!this._returnLaunchWaiting(tags)) return false;
        window.inkMinigameLaunch.dropPending();
        return !!this.conversation?.engine?.story?.canContinue;
    }

    /**
     * A form opened by _openReturnLaunch was forced shut (a hit, a knock-out, a displacement), so
     * the minigame manager will not reopen this phone: it runs the phone's onComplete once with
     * viaChild. The phone's teardown skipped its end work while it was suspended, so it is done
     * here: the ringer call is put back on its home knot, the thread's close is announced and the
     * ringer is told the call is over (a missed call, or a forced call that rings again).
     */
    _releaseAfterFormClose(conversation) {
        if (this._formReleaseDone) return;
        this._formReleaseDone = true;
        if (this.params) this.params.suspended = false;
        this._suspendedForChild = false;
        if (!this.conversation) this.conversation = conversation;   // cleanup cleared it
        try {
            this._resetRingerCallOnTeardown();
            this._emitConversationClosed(this.currentNPCId);
        } finally {
            this.conversation = null;
        }
        try { window.phoneRinger?.onMinigameEnded?.(this); } catch (e) { console.error('phoneRinger end hook failed', e); }
    }

    /**
     * Pause the phone under a form, the Notepad or the Casebook: it is suspended, not ended, and if the
     * panel is forced shut the call is released (_releaseAfterFormClose). The caller clears
     * params.suspended when nothing opened. `_startLookup` only sets the flag: the look-up has its own
     * hold tone to undo and no release of this kind.
     */
    _suspendForPanel() {
        this.params.suspended = true;
        // A form forced shut never reopens this phone: the manager hands it a viaChild onComplete.
        // The wrapper is rewritten on every launch (the reopened phone is a new instance), over the
        // onComplete the phone had before the first one.
        const conversation = this.conversation;
        if (!('_baseOnComplete' in this.params)) this.params._baseOnComplete = this.params.onComplete;
        const base = this.params._baseOnComplete;
        this.params.onComplete = (success, result) => {
            if (result && result.viaChild === true) this._releaseAfterFormClose(conversation);
            return typeof base === 'function' ? base(success, result) : undefined;
        };
    }

    /**
     * Open the minigame a tag queued, once the line carrying it has shown, the way a person-chat
     * does. The phone is paused, not ended (params.suspended), with its story saved where it
     * was read to: a normal close of the minigame reopens the same thread with the same
     * params (minigame-manager returnTo), and the reopened call reads on from that position, so the
     * lines after the tag (which read the result) run then. Returns true when the minigame opened.
     */
    _openReturnLaunch(tags) {
        if (!this._returnLaunchWaiting(tags)) return false;
        this._pendingNpcMessages = [];
        this.saveStoryState();
        this._suspendForPanel();
        let opened = false;
        try { opened = !!window.inkMinigameLaunch.flush(); } catch (e) { opened = false; }
        const fw = window.MinigameFramework;
        if (!opened || fw?.currentMinigame === this) {
            this.params.suspended = false;   // nothing opened: the call stays as it was
            // The read stopped at the tag: pick it up again rather than leave the call with no choices
            if (this.conversation?.engine?.story?.canContinue) { this.continueStory(); return true; }
            return false;
        }
        return true;
    }

    /**
     * The Casebook the player holds, or null (the HUD button's own test, which sits under a call:
     * held and window.deductionRuntime up, as ui/casebook-button.js).
     */
    _heldCasebook() {
        if (!window.deductionRuntime) return null;
        const items = window.inventory?.items;
        return (Array.isArray(items) && items.find(el => el?.scenarioData?.type === 'case-file'
            && el.scenarioData.minigameData?.mode === 'deduction')) || null;
    }

    /**
     * A call back from the Notepad or the Casebook shows the line it was on again, as a subtitle only
     * (nothing is spoken). Only on a panel return (params.panelReturn, spent here so a later form
     * return does not repeat it) and only on the call screen: a terminal-look call draws the thread
     * from history, so the line is already there.
     */
    _replayLastLineAfterPanel(conversationHistory, reopen) {
        const panel = this._panelReturn === true || this.params?.panelReturn === true;
        this._panelReturn = false;
        if (this.params) this.params.panelReturn = false;
        if (!panel || !this.params?.ringerCall || !this.ui?.isCallMode || reopen?.renavigated) return false;
        // A return that already redrew this call's lines from history must not add the last one again
        if (this.ui.elements?.messagesContainer?.querySelector?.('.call-subtitle')) return false;
        const last = conversationHistory[conversationHistory.length - 1];
        if (!(last && last.type === 'npc' && last.text)) return false;
        this.ui.addMessage('npc', last.text, true, last);
        return true;
    }

    /**
     * Whether the Notepad and Casebook may open now: 'ready' when the call rests on its choices, 'busy'
     * while lines are still to show, a pick or the ending question is in progress, 'off' while dialling,
     * ringing out or on the player's own hang-up beat (and on a held or ended phone). A call that
     * closes itself keeps the buttons: 'busy' (shown, disabled) through the story-end gap and the exit
     * line's clip, then 'hold' (shown, enabled) while the read hold runs, so the player can note what
     * they heard (the hold is rebuilt on return, _resumeExitHold).
     */
    _panelState() {
        if (!this.params?.ringerCall || this.params.suspended === true || this._ending || !this.conversation) return 'off';
        if (this._exitHold === 'hold') return 'hold';
        if (this._exitHold === 'clip') return 'busy';
        if (this._dialTimer || this._ringback || this._callEndedPending
            || this._endedByCall || this._noAnswer) return 'off';
        if (this._callFinished) return 'busy';   // the story's end, before its read hold (the 2 s gap)
        if (this._pendingNpcMessages?.length || this._handlingChoice || this._endingAsking) return 'busy';
        return 'ready';
    }

    /**
     * Look at the Notepad or the Casebook in the middle of a ringer call. The call is held the way a
     * form holds it (suspended, story saved on the pending choices, the ringer keeps the call), and
     * the panel's own X or Esc brings the same call back at the same choice (returnTo.onOwnClose).
     * A forced close of the panel (a hit, a knock-out) releases the call as a forced form close does.
     * Returns true when the panel opened.
     */
    _openPanelOverCall(kind) {
        const fw = window.MinigameFramework;
        if (!this.params?.ringerCall || this.params.suspended === true || !this._sceneType) return false;
        if (fw?.currentMinigame !== this || this._ending) return false;
        // Only when the call rests on its choices: no unshown NPC lines (the panel would drop them), no
        // pick in progress, no ending question, and not dialling, ringing out or ended (a reopened
        // phone would dial again or replay the story)
        const state = this._panelState();
        if (state !== 'ready' && state !== 'hold') return false;
        const fromHold = state === 'hold';   // the call has ended and its read hold is running
        // The choices on screen: the same test the buttons use (syncPanelButtons), in either look
        if (!fromHold && this.ui && !this.ui._choicesUp?.()) return false;
        const held = kind === 'casebook' ? this._heldCasebook() : null;
        if (kind === 'casebook' && !held) return false;
        const returnTo = {
            sceneType: this._sceneType,
            onOwnClose: true,
            params: {
                startKnot: undefined, resume: undefined, resumeKnot: undefined, fromTag: true,
                panelReturn: true,   // only this return replays the last line as a subtitle (not a form return)
                dial: undefined,     // an outgoing call already connected: the reopened phone must not dial (and connect) again
                npcId: this.params.npcId || this.currentNPCId
            }
        };
        if (fromHold) {
            // The story already rests on the home knot (saved by the call's reset): saving again would
            // not change it. The reopened phone does not load it, it rebuilds the ended call (_resumeExitHold).
            const bar = typeof document !== 'undefined' ? document.getElementById('call-status-bar') : null;
            returnTo.params.exitHoldReturn = {
                ended: !!bar?.classList?.contains('call-ended'),
                noReopen: !!this._noReopen,
                callFinished: !!this._callFinished,
                timerText: this.ui?.elements?.callTimer?.textContent || ''
            };
        } else {
            this.saveStoryState();
        }
        this._suspendForPanel();
        try {
            if (kind === 'casebook') {
                window.startIntelBoardMinigame?.(held, { returnTo });
            } else {
                window.startNotesMinigame?.({ scenarioData: { type: 'notepad', name: 'Notepad' } }, '', '', window.notepadStartIndex?.() ?? 0, false, false, { returnTo });
            }
        } catch (e) { console.error('📱 panel over call failed to open', e); }
        if (!fw.currentMinigame || fw.currentMinigame === this) {
            this.params.suspended = false;   // nothing opened: the call stays as it was
            return false;
        }
        return true;
    }

    /**
     * The hold tone while a look-up is open (window.__beHoldTone). phone-dial is loaded on demand,
     * so no static import joins this file; `on` false stops any tone, whoever started it.
     */
    _holdTone(on) {
        try { window.__beHoldTone?.stop?.(); } catch (e) { /* a sound only */ }
        window.__beHoldTone = null;
        if (!on) return;
        import('./phone-dial.js').then((dial) => {
            // Only if the look-up is still open by the time the module arrives
            if (this.params?.suspended === true && !window.__beHoldTone) window.__beHoldTone = dial.startHoldTone(window);
        }).catch(() => { /* a sound only */ });
    }

    _notifyConversationEnded() {
        if (this.params?.ringerCall) return;
        this.ui.showNotification('Conversation ended', 'info');
    }

    /**
     * A forced call (disableClose) whose story ended without #exit_conversation has no
     * way out: no x, no Close, no Esc, no back arrow. Close it for the player once the
     * last line has been read, as person-chat's showConversationOverMessage does.
     */
    _releaseForcedCall() {
        // A ringer call closes at the story's end whether forced or not (plan 2.5, "Ending")
        const ringer = !!this.params?.ringerCall;
        if (!phoneCloseLocked(this.params) && !ringer) return;
        // Set now, so a hit in the two seconds before the timer fires is not read as a miss
        if (ringer) {
            this._callFinished = true;
            this.ui?.syncPanelButtons?.();
            this._tellRingerStoryDone();   // a reload in the gap below must not bring this call back
        }
        whenSessionOverlayClosed().then(() => setTimeout(() => {
            if (!this.gameState.isActive) return;
            if (ringer) {
                if (this._callEndedPending) return;   // End was pressed in the gap; its beat is running
                // Inside the timer: two branches save the story after this returns, so the
                // reset's save comes last
                this._endedByCall = true;
                this._resetAfterRingerCall();
                this._completeRingerCallWithBeat(true);   // the call closed itself (story end): read beat
                return;
            }
            this.complete(true);
        }, FORCED_CALL_END_CLOSE_MS));
    }

    /** True when the live call's story is still inside its call knots (see callUnfinished). */
    _callUnfinishedNow() {
        const story = this.conversation?.engine?.story;
        if (!story) return false;
        return callUnfinished({
            story,
            callKnots: this.conversation.callKnots,
            knot: PhoneChatConversation.stepKnot(story),
            flags: { callFinished: this._callFinished, callEndedPending: this._callEndedPending, noAnswer: this._noAnswer },
        });
    }

    /**
     * A ringer call has ended: leave its story on the home knot, so the thread never shows the
     * call's choices as texts (plan 2.5, "Story position after a call"). Runs synchronously while
     * the call's story is still loaded. Does nothing for a call with no `ringerCall` (callLaunch,
     * legacy voiced mappings keep their saved stories) or for a story that diverted out of the
     * call's knots on purpose.
     */
    _resetAfterRingerCall() {
        if (!this.params?.ringerCall || !this.conversation || !this.currentNPCId) return;
        if (this._ringerResetDone) return;
        this._ringerResetDone = true;
        const story = this.conversation.engine?.story;
        const npc = this.npcManager?.getNPC(this.currentNPCId);
        const home = callHomeKnot(npc);
        const knot = story?.currentChoices?.[0]?.sourcePath?.split('.')[0]
            || PhoneChatConversation.stepKnot(story);
        const ended = !story?.canContinue && !(story?.currentChoices?.length);
        if (!ended && !(knot && this.conversation.callKnots?.has(knot))) return;
        this.conversation.goToKnot(home);                     // moves without continuing
        // The thread already shows the home knot's lines (A3 R1 m1): leave the story resting on its
        // choices, so the next open adds no second copy of the hub line
        this.conversation.settleOnSeenLines?.(this.npcManager?.getConversationHistory?.(this.currentNPCId));
        this._saveStoryStateFor(this.currentNPCId, this.conversation);
    }

    /**
     * Row 32: a ringer call closed by a knockout or another minigame's startMinigame. A forced
     * call closed this way keeps its position (row 26 resumes it) unless its story had ended.
     */
    _resetRingerCallOnTeardown() {
        // Paused for a minigame (_openReturnLaunch): the call has not ended, and its story
        // position is what the reopened call continues from
        if (this.params?.suspended === true) return;
        if (this.params?.ringerCall && !this._endedByCall
            && (!phoneCloseLocked(this.params) || this._callFinished)) {
            this._resetAfterRingerCall();
        }
    }

    /**
     * The call's story is over while the call stays open for a beat or hold: what the ringer saved for it
     * (an answered call, or the Call back it was dialled from) goes now, so a reload in that gap restores
     * nothing. The ringer finds the contact from the call id (this minigame's currentNPCId is already null
     * inside closeConversation); it ignores the player's own plain dial, which is never saved.
     */
    _tellRingerStoryDone() {
        const id = this.params?.ringerCall?.id;
        if (id) window.phoneRinger?.callStoryDone?.(id);
    }

    /**
     * True when a ringer call's story has come to rest on choices of the contact's home knot (the
     * text thread's menu, where voicing stops): the call has left its own knots, so it ends through
     * the normal hang-up and the thread underneath shows the home menu. A call whose own knots include
     * the home knot (its start knot is the home knot) is not affected.
     */
    _callRestsOnHome(lastResult) {
        if (!this.params?.ringerCall || !lastResult?.choices?.length) return false;
        const callKnots = this.conversation?.callKnots;
        const npc = this.npcManager?.getNPC?.(this.currentNPCId);
        const home = callHomeKnot(npc);
        if (!home || callKnots?.has(home)) return false;
        const story = this.conversation?.engine?.story;
        const knot = String(story?.currentChoices?.[0]?.sourcePath || '').split('.')[0];
        return knot === home;
    }

    /** #exit_conversation on a ringer call: save, reset, mark the own-path end, complete. */
    _exitRingerCall({ closePhone = false } = {}) {
        // closePhone: the ringer does not reopen the thread the call was placed from (the player is
        // back in the room). The close is the normal one: complete(true) after the beat.
        if (closePhone) this._noReopen = true;
        this.saveStoryState();
        this._tellRingerStoryDone();   // before the hold starts
        this._endedByCall = true;
        this._resetAfterRingerCall();
        this._exitReadFloor = true;   // the hold also waits until the batch's last line can be read
        this._completeRingerCallWithBeat(true);   // #exit_conversation: the call closed itself, read beat
    }

    /**
     * #exit_conversation on a voiced call that is not a ringer call: hold the read floor, then complete.
     * `_callEndedPending` makes End / back / Esc close at once (closeConversation -> _callCloseNow).
     */
    _holdVoicedCallExit() {
        if (this._callEndedPending) return;
        // No NPC line in this batch (a silent "[(Put the phone away.)]" exit): nothing new to read, close at once
        if (!this._exitReadMark) { this.complete(true); return; }
        this._callEndedPending = true;
        this._exitReadFloor = true;
        const hold = () => this._holdCallOpenThenClose(this._selfCloseHoldMs(CALL_LAST_LINE_HOLD_MS));
        if (this._callVoice?.tts?.isPlaying?.()) {
            // A clip still playing: let it finish (not cut), then the read hold; a tap, End, back or Esc closes at once
            this._armCallCloseNow({ click: true });
            this._waitForCallClipThen(hold, { skipInCombat: true });
        } else hold();
    }

    /**
     * #exit_conversation on a text thread: hold the read floor (at most EXIT_READ_MAX_MS), then close.
     * Any tap, Enter, Space, back or Esc closes at once. No hint: the call hint sits over the thread.
     * While lines are still below the fold ("▼ new") the read time starts again, up to EXIT_UNSEEN_MAX_MS.
     */
    _holdTextExit() {
        if (this._callEndedPending) return;
        // No NPC line in this batch, or a fight (hits land while the phone is open): close at once
        if (!this._exitReadMark || window.playerInCombat?.()) { this.complete(true); return; }
        this._callEndedPending = true;
        this._textExitHold = true;   // counts as a reply in flight: waiting texts and calls stay waiting
        this._exitReadFloor = true;
        const finish = this._armCallCloseNow({ click: true, hint: false, anyTap: true });
        const readMs = this._selfCloseHoldMs(CALL_LAST_LINE_HOLD_MS);
        const latest = this._nowMs() + EXIT_UNSEEN_MAX_MS;
        const unseen = () => !!this.ui?.hasUnseenLines?.() && !window.playerInCombat?.();
        const wait = (ms, reading) => {
            this._callHoldTimer = setTimeout(() => {
                if (unseen() && this._nowMs() < latest) wait(EXIT_UNSEEN_POLL_MS, false);
                else if (reading || unseen()) finish();
                else wait(readMs, true);   // the player has just reached the last line
            }, ms);
        };
        if (unseen()) wait(EXIT_UNSEEN_POLL_MS, false);
        else wait(readMs, true);
    }

    /** A story line has typed out: it needs reading until now + exitLineReadMs (the latest line wins). */
    _markLineTyped(text) {
        const deadline = this._nowMs() + exitLineReadMs(String(text || '').length);
        const prev = this._exitReadMark?.deadline;
        this._exitReadMark = { deadline: Number.isFinite(prev) ? Math.max(prev, deadline) : deadline };
    }

    _nowMs() {
        return Date.now();
    }

    /**
     * The hold for a call closing itself: `floorMs` as before, or, on #exit_conversation (_exitReadFloor),
     * long enough for the batch's lines to be read (exitHoldMs). Counted from now, which is after the
     * last line typed and its clip ended (the line loop awaits both).
     */
    _selfCloseHoldMs(floorMs) {
        if (!this._exitReadFloor) return floorMs;
        // In a fight the phone is a liability (hits land while it is open): keep the old floor
        if (window.playerInCombat?.()) return floorMs;
        return exitHoldMs(this._exitReadMark, this._nowMs(), floorMs);
    }

    /**
     * Finish a ringer call the way a handset does, whichever side hung up: "Call ended m:ss" for
     * a beat, then complete(true). Shared by End / the back arrow, the story's end and
     * #exit_conversation. `_endedByCall` and `_callFinished` are set before the beat, so a hit during
     * it is still read as a call that ended.
     *
     * `selfClose` is true only when the call closed itself (#exit_conversation or the story's end):
     * then the terminal look holds a read beat (sweep item 10). A player hang-up (the back arrow or
     * Esc, `selfClose` false) closes at once in the terminal look, as before the sweep — otherwise the
     * beat freezes the partial thread with the back arrow dead (R1 m3). The handset "Call ended" beat
     * is unchanged either way.
     */
    _completeRingerCallWithBeat(selfClose = false) {
        if (this._callEndedPending) return;   // idempotent: one beat, one complete timer
        this._callEndedPending = true;
        // A call that closes itself on its call screen keeps Notepad and Casebook shown (disabled) from
        // here, so they never drop out between the story-end gap and the hold; the hold enables them
        if (selfClose && this.params?.ringerCall && this.ui?.isCallMode) this._exitHold = 'clip';
        // #exit_conversation with the last clip still playing: the handset shows CALL ENDED only after it
        const clipFirst = selfClose && this._exitReadFloor && !!this._callVoice?.tts?.isPlaying?.();
        if (clipFirst ? this.ui.isCallMode : this.ui.showCallEnded?.()) {
            // Call screen (handset look): the "Call ended m:ss" beat, then close.
            if (clipFirst) {
                // let the clip finish, then the read hold
                this._armCallCloseNow({ click: true });   // a click, End, back or Esc closes at once meanwhile
                this._exitHold = 'clip';   // Notepad and Casebook show but wait (disabled) until the clip has played
                this.ui.syncPanelButtons?.();
                this._waitForCallClipThen(() => {
                    this.ui.showCallEnded?.();
                    this._holdCallOpenThenClose(
                        this._selfCloseHoldMs(Math.max(CALL_ENDED_BEAT_MS, CALL_LAST_LINE_HOLD_MS)));
                });
                return;
            }
            this._callVoice?.stop();
            if (selfClose) {
                // The call closed itself: the same 1.5 s floor as the other looks (click/key closes early),
                // longer on #exit_conversation until the last line can be read (_selfCloseHoldMs).
                this._holdCallOpenThenClose(this._selfCloseHoldMs(Math.max(CALL_ENDED_BEAT_MS, CALL_LAST_LINE_HOLD_MS)));
                return;
            }
            // Player hang-up: the 0.9 s beat. Tracked, so cleanup clears it, and a second End closes at once.
            const finish = this._armCallCloseNow({ click: false });
            this._callHoldTimer = setTimeout(finish, CALL_ENDED_BEAT_MS);
            return;
        }
        if (selfClose && this.params?.theme === 'terminal') {
            // Terminal look (no call screen, sweep item 10): without a beat the phone closed the instant
            // #exit_conversation ran, so the last line of every Architect call showed for under 50 ms
            // (M6 R1 M2). Hold a read beat before closing; where the last clip is still playing, let it
            // finish first (the read beat then covers the unvoiced narration after it).
            // End / back / Esc close at once, even while the clip plays; on #exit_conversation a tap,
            // click, Enter or Space does too (the story's end keeps its plain read beat)
            this._armCallCloseNow({ click: !!this._exitReadFloor });
            const closeAfterBeat = () => {
                this._callVoice?.stop();
                // On #exit_conversation the beat runs until the last line can be read, and a click on the
                // phone closes it (the clip is over by now, so a click is not a clip skip)
                if (this._exitReadFloor) {
                    // click, Enter, Space and Esc close it, as in the other looks
                    this._holdCallOpenThenClose(this._selfCloseHoldMs(TERMINAL_CALL_END_READ_MS));
                    return;
                }
                this._terminalReadTimer = setTimeout(() => {
                    if (this.gameState?.isActive) this.complete(true);
                }, TERMINAL_CALL_END_READ_MS);
            };
            if (this._callVoice?.tts?.isPlaying?.()) this._waitForCallClipThen(closeAfterBeat);
            else closeAfterBeat();
            return;
        }
        // No call screen and no terminal look. A call that closed itself ("Hang up." or END) holds the
        // last line on screen for CALL_LAST_LINE_HOLD_MS (a click or Enter/Space/Escape closes early);
        // a player hang-up (selfClose false) closes at once, as before.
        if (selfClose) {
            const hold = () => this._holdCallOpenThenClose(this._selfCloseHoldMs(CALL_LAST_LINE_HOLD_MS));
            if (this._callVoice?.tts?.isPlaying?.()) {
                this._armCallCloseNow({ click: true });   // a click, X, back or Esc closes at once during the clip wait
                this._waitForCallClipThen(hold);
            }
            else hold();
            return;
        }
        this._callVoice?.stop();
        this.complete(true);
    }

    /**
     * Keep the phone open for `holdMs` so the NPC's last line can be read, then close. A click on the
     * phone panel or Enter/Space/Escape closes at once. The X button is separate and unchanged.
     * Stopping the clip on close is safe: `_callVoice.stop()` is a no-op when nothing plays.
     * A press during the exit line's clip (_armExitClipPress) already asked to hang up: close now.
     */
    _holdCallOpenThenClose(holdMs) {
        const finish = this._armCallCloseNow({ click: true });
        if (this._exitTapClose) { finish(); return; }
        this._callHoldTimer = setTimeout(finish, holdMs);
        // A ringer call on its call screen keeps Notepad and Casebook live while the hold runs
        // (set after _armCallCloseNow, whose _clearCallHold resets it)
        if (this.params?.ringerCall && this.ui?.isCallMode) {
            this._exitHold = 'hold';
            this.ui.syncPanelButtons?.();
        }
    }

    /**
     * Back from the Notepad or the Casebook that was opened during an ended call's read hold
     * (params.exitHoldReturn, from _openPanelOverCall). The call is over and its story already rests on
     * the home knot, so nothing is loaded: the call screen is rebuilt as it was (the player's last
     * choice line, if one came just before, then the exit line, both as subtitles, CALL ENDED with the same time), the ringer flags are carried, and the hold is armed
     * again for at least RETURN_HOLD_MIN_MS. The press that closed the panel must not hang up this
     * screen, so the tap listeners arm on the next tick.
     */
    _resumeExitHold(conversationHistory) {
        const er = this.params?.exitHoldReturn || {};
        this.params.exitHoldReturn = null;
        this.params.panelReturn = false;
        this._endedByCall = true;
        this._ringerResetDone = true;   // already reset by the call that ended: no second reset
        this._exitReadFloor = true;
        if (er.noReopen) this._noReopen = true;
        if (er.callFinished) this._callFinished = true;
        const history = conversationHistory || [];
        let lastIdx = -1;
        for (let k = history.length - 1; k >= 0; k--) {
            if (history[k] && history[k].type === 'npc' && history[k].text) { lastIdx = k; break; }
        }
        const last = lastIdx >= 0 ? history[lastIdx] : undefined;
        const alreadyDrawn = !!this.ui?.elements?.messagesContainer?.querySelector?.('.call-subtitle');
        if (last && this.ui?.isCallMode && !alreadyDrawn) {
            // The player's choice just before the exit line comes back first, as a subtitle only: not
            // voiced, not counted as typed, so the hold below is still timed on the exit line alone
            const before = lastIdx > 0 ? history[lastIdx - 1] : null;
            if (before && before.type === 'player' && before.text) {
                this.ui.addMessage('player', before.text, true, before);
            }
            this.ui.addMessage('npc', last.text, true, last);   // a subtitle only: nothing is spoken
            this._markLineTyped(last.text);
        }
        if (this.ui?.isCallMode) this._exitHold = 'hold';   // buttons stay live across the one tick before the hold arms
        if (er.ended) {
            this.ui?.showCallEnded?.();
            // The call timer restarts with the screen: show the time the call ended at
            const timer = this.ui?.elements?.callTimer;
            if (timer && er.timerText) timer.textContent = er.timerText;
        } else {
            this.ui?.syncPanelButtons?.();   // the state is 'hold': the buttons follow it
        }
        this._callEndedPending = true;
        // End / X in the one tick before the hold arms hang up (the tap listeners arm after it, so the
        // press that closed the panel cannot reach them; closeConversation reads this closer)
        this._callCloseNow = () => {
            this._callVoice?.stop();
            if (this.gameState?.isActive) this.complete(true);
        };
        const arm = () => {
            if (!this.gameState?.isActive || this._ending) return;
            // In a fight the phone is attackable (npc-attack-guard): the normal hold, no 3 s floor
            const ms = this._selfCloseHoldMs(CALL_LAST_LINE_HOLD_MS);
            this._holdCallOpenThenClose(window.playerInCombat?.() ? ms : Math.max(RETURN_HOLD_MIN_MS, ms));
        };
        setTimeout(arm, 0);
    }

    /**
     * Enter, Space or Escape meant for this phone (not a repeat, not typing in a field, not another
     * window's keys). Used by the self-close hold and the exit line's clip.
     */
    _isHangUpKey(e) {
        if (!e || e.repeat) return false;   // a held key must not close it early (as for Esc)
        if (!(e.key === 'Enter' || e.key === ' ' || e.key === 'Escape')) return false;
        const t = e.target;
        if (!t) return false;
        // Any target counts unless it is a text field: no element focused (body/html), the phone, or a
        // focused canvas or HUD element all hang up. Two things never count, Escape included: a key in
        // another dialog above the phone (its own keys), and, for Enter and Space, a control outside
        // the phone (button, link, role=button, summary, a tabindex stop), which keeps its own action.
        const inPhone = t === document.body || t === document.documentElement || this.container?.contains?.(t);
        const modalSel = '[role="dialog"], [aria-modal="true"], [data-blocks-ring]';
        const ownDialog = (m) => m === this.container || m.contains?.(this.container) || this.container?.contains?.(m);
        const inOtherDialog = (n) => {
            for (let m = n?.closest?.(modalSel); m; m = m.parentElement?.closest?.(modalSel)) if (!ownDialog(m)) return true;
            return false;
        };
        if (!inPhone && (inOtherDialog(t) || inOtherDialog(document.activeElement))) return false;
        // Nothing focused (body/html): a dialog or overlay shown over the call still owns the key. Shown
        // as phone-ringer-dom.js isPaused() judges it (connected, no display:none up to the body), so a
        // hidden overlay left in the DOM (credits, KO screen) does not block.
        if ((t === document.body || t === document.documentElement) && document.querySelectorAll) {
            const view = document.defaultView || window;
            const shown = (el) => {
                if (!el.isConnected) return false;
                for (let n = el; n && n !== document.body; n = n.parentElement) {
                    if (view.getComputedStyle(n).display === 'none') return false;
                }
                return true;
            };
            for (const m of document.querySelectorAll(modalSel)) if (!ownDialog(m) && shown(m)) return false;
        }
        if (!inPhone && e.key !== 'Escape') {
            const isControl = t.closest
                ? !!t.closest('button, a, [role="button"], summary') || (t.tagName !== 'CANVAS' && !!t.closest('[tabindex]:not([tabindex="-1"])'))
                : /^(BUTTON|A|SUMMARY)$/i.test(t.tagName || '');
            if (isControl) return false;
        }
        const isField = (n) => !!n && (n.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/i.test(n.tagName || ''));
        // Focus can sit in a field while the key's target is the body: typing there is not a hang-up
        if (isField(t) || isField(document.activeElement)) return false;
        return true;
    }

    /**
     * Whether a click during the exit hold / exit clip means "hang up". One rule for every hang-up
     * click listener. A click on any control (button, link, role=button, input, textarea, select) is
     * the control's own business (the Notepad and Casebook buttons, a field), so it is not taken and the
     * caller must not stop or prevent it. The phone's own End call, back arrow and X still hang up.
     */
    _isHangUpClickTarget(e) {
        const t = e?.target;
        if (!t?.closest) return true;   // no element to judge: a plain tap on the panel
        // The Skip slot is empty while the call holds: a late tap meant for Skip neither skips nor hangs up
        if (t.closest('.phone-skip-slot')) return false;
        if (!t.closest('button, a, [role="button"], input, textarea, select')) return true;
        return !!t.closest('#back-button, #call-end-button, #minigame-close');
    }

    /**
     * Arm "close the phone now" for a self-closing call: End / back arrow / Esc (closeConversation) call
     * `_callCloseNow` while the call waits for its last clip or sits in the hold. With `click`, a click
     * (tap) on the phone panel and Enter/Space/Escape do the same, and the "hang up" hint shows
     * (unless `hint` is false). `anyTap` (text threads): every tap closes, controls included, except
     * on an incoming call's card or "▼ new". Returns the closure, which is safe to call twice.
     */
    _armCallCloseNow({ click = false, hint = true, anyTap = false } = {}) {
        this._clearCallHold();
        const finish = () => {
            this._clearCallHold();
            this._callVoice?.stop();
            if (this.gameState?.isActive) this.complete(true);
        };
        this._callCloseNow = finish;
        const target = this.container;
        if (click) {
            // (the empty Skip slot of a terminal thread counts as well: a late tap meant for Skip does nothing)
            const onCallCard = (e) => anyTap && !!e?.target?.closest?.('.phone-incoming-call, .phone-skip-slot, .thread-more-cue');
            const onClick = (e) => {
                // Notepad, Casebook, fields: on a call the control acts
                if (anyTap ? onCallCard(e) : !this._isHangUpClickTarget(e)) return;
                e?.stopPropagation?.();
                e?.preventDefault?.();
                finish();
            };
            const onKey = (e) => {
                if (!this._isHangUpKey(e) || (e.key !== 'Escape' && onCallCard(e))) return;
                e.preventDefault?.();
                e.stopPropagation?.();
                finish();
            };
            target?.addEventListener?.('click', onClick, true);
            document.addEventListener('keydown', onKey, true);
            this._callHoldOff = () => {
                target?.removeEventListener?.('click', onClick, true);
                document.removeEventListener('keydown', onKey, true);
            };
            if (hint) this._showHangUpHint(true);
        }
        return finish;
    }

    /**
     * The exit line has typed and its clip is about to play, on a call that will hold after it
     * (_exitHoldsAfter): a tap, click, Enter, Space or Escape now means "hang up", not "skip the clip".
     * The press stops the clip (the line's speak() returns at once) and sets `_exitTapClose`, so the
     * exit tail that runs next closes with no hold (_holdCallOpenThenClose). Disarmed when the clip ends
     * (_showStoryLine), by _clearCallHold (any arm, cleanup) and on the press itself.
     */
    _armExitClipPress() {
        this._disarmExitClipPress();
        const target = this.container;
        const press = (e) => {
            e?.preventDefault?.();
            e?.stopPropagation?.();
            this._exitTapClose = true;
            this._disarmExitClipPress();
            this._callVoice?.stop();
        };
        const onClick = (e) => { if (this._isHangUpClickTarget(e)) press(e); };
        const onKey = (e) => { if (this._isHangUpKey(e)) press(e); };
        target?.addEventListener?.('click', onClick, true);
        document.addEventListener('keydown', onKey, true);
        this._exitClipOff = () => {
            target?.removeEventListener?.('click', onClick, true);
            document.removeEventListener('keydown', onKey, true);
        };
        this._showHangUpHint(true);
    }

    _disarmExitClipPress() {
        if (!this._exitClipOff) return;
        this._exitClipOff();
        this._exitClipOff = null;
        // the hold that follows shows it again; a batch that does not hold (a diverted exit) must not keep it
        if (!this._callHoldOff) this._showHangUpHint(false);
    }

    _showHangUpHint(on) {
        if (!on && !this._hangUpHintShown) return;
        this._hangUpHintShown = !!on;
        this.ui?.setHangUpHint?.(!!on);
    }

    /**
     * Will this batch's #exit_conversation hold the call open after its last line (so a press during
     * that line's clip should hang up)? Ringer calls always; after a choice, a voiced call that is
     * not a pretext call too (_holdVoicedCallExit). Not when the batch dials, looks up or opens a
     * minigame instead (those run before the exit check).
     */
    _exitHoldsAfter(tags, { afterChoice = false } = {}) {
        const list = (tags || []).map(t => String(t));
        if (!list.some(t => t.includes('exit_conversation'))) return false;
        if (list.some(t => /place_call|lookup\s*:|trigger_minigame|helpdesk_request/i.test(t))) return false;
        if (this.params?.ringerCall) return true;
        return afterChoice && isVoicedCall(this.params) && !this._pretext;
    }

    _clearCallHold() {
        if (this._callHoldTimer) { clearTimeout(this._callHoldTimer); this._callHoldTimer = null; }
        if (this._terminalClipTimer) { clearTimeout(this._terminalClipTimer); this._terminalClipTimer = null; }
        if (this._terminalReadTimer) { clearTimeout(this._terminalReadTimer); this._terminalReadTimer = null; }
        if (this._callHoldOff) { this._callHoldOff(); this._callHoldOff = null; }
        if (this._exitClipOff) { this._exitClipOff(); this._exitClipOff = null; }
        this._showHangUpHint(false);
        this._callCloseNow = null;
        this._exitHold = null;
    }

    /** Sweep item 10: run `fn` once the call's last clip has finished (or the wait cap is hit). */
    _waitForCallClipThen(fn, { skipInCombat = false } = {}) {
        let waited = 0;
        const poll = () => {
            if (!this.gameState?.isActive) return;
            // skipInCombat (a non-ringer story call's exit wait only): in a fight the phone is a liability,
            // so no wait for the clip, just the 1.5 s floor (_selfCloseHoldMs). Ringer and terminal waits keep the clip.
            if (!this._callVoice?.tts?.isPlaying?.() || waited >= TERMINAL_CLIP_WAIT_CAP_MS || (skipInCombat && window.playerInCombat?.())) { fn(); return; }
            waited += TERMINAL_CLIP_POLL_MS;
            this._terminalClipTimer = setTimeout(poll, TERMINAL_CLIP_POLL_MS);
        };
        poll();
    }

    /**
     * Save the current Ink story state to NPC data
     */
    saveStoryState() {
        this._saveStoryStateFor(this.currentNPCId, this.conversation);
    }

    /** saveStoryState for a given contact and story, usable after the phone has closed. */
    _saveStoryStateFor(npcId, conversation, { sync = true } = {}) {
        if (!conversation || !npcId) {
            return;
        }
        
        const npc = this.npcManager?.getNPC(npcId);
        if (npc) {
            const state = conversation.saveState();
            if (state) npc.storyState = state;
            // Only once the player has opened the chat (not at preload), so an
            // intro's deferred tags have run before its flags reach the server
            window.npcConversationStateManager?.recordInkVariables?.(npcId, conversation.engine?.story);
            console.log('💾 Saved story state for', npcId);
            if (sync) this._requestPhoneSync?.();
        }
    }

    _requestPhoneSync() {
        requestPhoneSync();
    }

    /**
     * The story closed the phone while it was being read: an ink global assignment
     * fires its global_variable_changed event synchronously inside continue(), and a
     * mapping on it can open a cutscene, which ends this minigame there and then
     * (m06: "On my way." -> ~ start_debrief_cutscene = true). Cleanup ran before this
     * batch's lines were known, so keep them here instead: the lines go to the thread
     * unread, the story position is saved (so the taken choice isn't offered again),
     * and the batch's tags still run, with no UI to report to (m06 confirmation R4 M3).
     */
    _keepOutputAfterTeardown(npcId, conversation, messages, tags) {
        console.log(`📱 Phone closed by the story's own output; keeping ${messages.length} line(s) for ${npcId}`);
        if (npcId && this.npcManager) {
            messages.filter(m => m && m.trim()).forEach(m => {
                this._supersedeForReplay();
                this.npcManager.addMessage(npcId, 'npc', m.trim(), this._callRowTags());
            });
        }
        this._saveStoryStateFor(npcId, conversation);
        if (window.updatePhoneBadge && this.phoneId) window.updatePhoneBadge(this.phoneId);
        if (tags && tags.length > 0) processGameActionTags(tags, null, this._tagOptions(npcId, conversation));
    }

    /**
     * Apply one story line's tags now, as ink continues, so a #set_global on an early
     * line of a batch has reached the story's variables and the game's globals before a
     * later line is evaluated (F16). Mirrors person-chat's tag order: tags that never
     * wait run at once; give_item / remove_npc (a server round trip each) run after,
     * one line at a time in ink order, so later lines never wait on them.
     * A tag that closes the phone leaves `this.conversation` unset: later lines of the
     * batch then run with no UI, and the caller keeps their text (_keepOutputAfterTeardown).
     */
    _applyLineTags(tags, npcId, conversation) {
        if (!tags || tags.length === 0) return;
        const ui = this.conversation === conversation ? this.ui : null;
        // `# lookup:` is read by _startLookup, never run as a game action tag
        const { fast, slow } = partitionSlowTags(tags.filter(t => !/^\s*lookup\s*:/i.test(String(t))));
        // A #verdict line is the one tag the next ink line must see the answer of (the named call beat
        // branches on deduction_outcome_<s>): the caller awaits the returned promise, so the story
        // does not run ahead of the server's answer. A gated give (giveRequires) also returns a promise, resolving
        // to { undelivered }; every other line returns at once, as before.
        let verdictWait = null;
        let giveWait = null;
        const runs = [];   // settles when every tag of this line has finished (_runLineTags flushes then)
        try {
            if (fast.length > 0) {
                // settleTasks: the promise covers a complete_task's toast, so _runLineTags' flush catches it
                const run = Promise.resolve(processGameActionTags(fast, ui, { ...this._tagOptions(npcId, conversation), settleTasks: true }))
                    .catch(err => console.error('❌ Error applying line tags:', err));
                runs.push(run);
                if (fast.some(isVerdictTag)) {
                    verdictWait = run.then(() => pushDeductionGlobalsToStory(conversation?.engine?.story));
                }
            }
        } catch (err) { console.error('❌ Error applying line tags:', err); }
        this._pushSetGlobalsToStory(fast, conversation);
        if (slow.length > 0) {
            const run = () => {
                // give_item / remove_npc read the NPC from this global, and teardown clears it
                const prev = window.currentConversationNPCId;
                window.currentConversationNPCId = npcId;
                // Held until the whole call is done: a second give_item reads it after the first's await
                return Promise.resolve(processGameActionTags(slow, this.conversation === conversation ? this.ui : null,
                    this._tagOptions(npcId, conversation)))
                    .finally(() => { if (window.currentConversationNPCId === npcId) window.currentConversationNPCId = prev; });
            };
            const chained = (this._slowTagChain || Promise.resolve()).then(run);
            this._slowTagChain = chained.catch(err => console.error('❌ Error applying line tags:', err));
            runs.push(this._slowTagChain);
            // A give the server gates (giveRequires) holds the line it sits on until the server has
            // answered: the line says the item was sent, so it is shown only if it was. Ungated gives
            // stay fire-and-forget, as before (later lines never wait on them).
            if (slow.some(t => this._isGatedGiveTag(t, npcId))) {
                // The typing indicator shows while the give waits (a refused one retries for up to a few
                // seconds), so the thread is not blank (review R1 m4).
                try { ui?.showTypingIndicator?.(); } catch (e) { /* cosmetic */ }
                const hideWait = () => { try { ui?.hideTypingIndicator?.(); } catch (e) { /* cosmetic */ } };
                giveWait = chained
                    .then(results => ({ undelivered: Array.isArray(results) && results.some(r => r && r.action === 'give_item' && r.notDelivered) }))
                    .catch(() => ({ undelivered: true }))
                    .finally(hideWait);
            }
        }
        this._lastTagsDone = Promise.all(runs);
        if (giveWait) {
            return verdictWait ? Promise.all([verdictWait, giveWait]).then(([, out]) => out) : giveWait;
        }
        return verdictWait;
    }

    /**
     * E5: split one story step's tags into those that run as ink is read and those that run when
     * the step's line is shown. A tag ink itself reads (#set_global, #verdict) or that decides
     * whether the line is shown (a gated give) must not wait. A tag that tells the player something
     * ("Task Complete", a new aim, an item, a note, an unlocked door) goes with its line: run while
     * ink was read, it fired before the first line was typed and its toast, held behind the open
     * call, came out about 190 s late (m09 HaX "Same hand.").
     * @returns {{now: string[], later: string[]}}
     */
    _deferLineTags(tags, npcId) {
        const now = [];
        const later = [];
        for (const tag of tags || []) {
            const action = String(tag).trim().split(':')[0].trim().toLowerCase();
            const shown = /^(complete_task|skip_task|unlock_task|unlock_aim|set_objective|add_note|reveal_secret|unlock_door)$/.test(action)
                || (action === 'give_item' && !this._isGatedGiveTag(tag, npcId));
            (shown ? later : now).push(tag);
        }
        return { now, later };
    }

    /**
     * E5: file a step's deferred tags under its last line in `lineTags` (index into the batch's
     * messages) and return the tags to run now. A step with no line before it has nothing to wait
     * for, so all its tags run now.
     */
    _fileLineTags(lineTags, tags, messageCount, npcId) {
        const { now, later } = this._deferLineTags(tags, npcId);
        if (later.length === 0) return now;
        if (messageCount === 0) return [...now, ...later];
        const at = messageCount - 1;
        lineTags[at] = [...(lineTags[at] || []), ...later];
        return now;
    }

    /**
     * E5: run the tags that went with a line that has just been shown, then ask for the held toasts.
     * While the call or thread is open (chatOpen in notifications.js) the flush is a no-op: toasts wait
     * for the close and show spaced, the earned Task Complete first (toast plan P, reversing m09 F10).
     * The calls stay for a flush that lands after the phone closes, and for "toastDuringCall" tasks,
     * which paint over the call when raised. Flushed again once the tags finish, since a
     * complete_task asks the server first.
     */
    _runLineTags(tags, npcId, conversation) {
        // A line with no tags still asks (a no-op while the chat is open, see above)
        window.flushHeldNotifications?.();
        if (!tags || tags.length === 0) return;
        this._applyLineTags(tags, npcId, conversation);
        window.flushHeldNotifications?.();
        Promise.resolve(this._lastTagsDone).then(() => {
            if (this.conversation === conversation) window.flushHeldNotifications?.();
        });
    }

    /** True for a #give_item tag whose item the NPC holds behind a server gate (giveRequires). */
    _isGatedGiveTag(tag, npcId) {
        const m = /^\s*give_item\s*:(.*)$/i.exec(String(tag));
        const id = npcId || window.currentConversationNPCId;
        const held = (id && this.npcManager?.getNPC?.(id)?.itemsHeld) || [];
        if (!m || !Array.isArray(held)) return false;
        const [itemType, selector] = m[1].split(/[|:]/).map(x => x.trim());
        const sel = selector ? selector.toLowerCase() : null;
        return held.some(i => i && i.giveRequires && i.type === itemType &&
            (!sel || [i.id, i.opens_lock, i.key_id, i.name].some(v => v && String(v).toLowerCase() === sel)));
    }

    /**
     * A gated give the server refused (or that failed) leaves no line behind: the story step's lines
     * come back out of the batch before they are typed or filed in the thread. `out` is what
     * _applyLineTags' promise resolved to; `count` is how many lines the step added to the end.
     */
    _withholdIfUndelivered(out, count, messages, deliveries) {
        if (!out || !out.undelivered || !(count > 0)) return;
        messages.splice(messages.length - count, count);
        if (Array.isArray(deliveries)) deliveries.splice(deliveries.length - count, count);
    }

    /** The story this phone reads is its own, not the cached one: see pushSetGlobalsToStory. */
    _pushSetGlobalsToStory(tags, conversation) {
        pushSetGlobalsToStory(tags, conversation?.engine?.story);
    }

    /**
     * Options for processGameActionTags: the NPC the tags came from, so a social tag
     * (#influence, #report, 00 S5) is not attributed through window.currentConversationNPCId,
     * which teardown has already cleared (P0-R R-04). The engine is passed only while
     * `conversation` is still the open one for that NPC: the phone reuses one InkEngine
     * across contacts. Only the social tag path reads these options, so non-social tags
     * behave exactly as before.
     */
    _tagOptions(npcId, conversation) {
        const live = conversation && conversation === this.conversation && conversation.npcId === npcId;
        const opts = { npcId: npcId || null, engine: live ? (conversation.engine || null) : null };
        // The per-run ledger id (00 §8), so an #influence / #report tag is deduped
        // under the same run as the pretext externals. Set only while this NPC's
        // social run is live; absent for every other contact and every non-social NPC.
        if (live && this._socialRunId && this._socialRunNpc === npcId) opts.runId = this._socialRunId;
        return opts;
    }

    /**
     * Begin the per-run influence ledger for a social phone conversation (00 §8;
     * P4-B). A run is one open conversation: it gives pretext_say / pretext_ask /
     * se_influence a fresh turn counter that advances on each ChooseChoiceIndex, so
     * they are idempotent under a reload replay. No social-influence service is
     * installed for m01 to m08, so this does nothing there.
     */
    _beginSocialRun(npcId) {
        const influence = (typeof window !== 'undefined') ? window.socialInfluence : null;
        const story = this.conversation?.engine?.story || this.inkEngine?.story;
        if (this._socialRunId || !npcId || !influence?.isSocialCharacter?.(npcId) || !story) return;
        this._socialRunNpc = npcId;
        this._socialRunId = `chat:${npcId}:${Date.now()}`;
        influence.beginRun?.(this._socialRunId);
        const engine = this.conversation?.engine || this.inkEngine;
        this._undoTrackTurns = influence.trackTurns?.(engine, this._socialRunId) || null;
        // se_influence in an ordinary chat (a pretext call binds it through attachPretext)
        if (!this.params?.pretextCallId) {
            try {
                influence.bindInfluenceExternals?.(engine, {
                    npcId, characterId: influence.resolveCharacter?.(npcId)?.characterId, channel: 'phone', runId: this._socialRunId
                });
            } catch (e) { console.warn('[phone-chat] bindInfluenceExternals failed:', e.message); }
        }
    }

    /** End the influence ledger run, unwrap ChooseChoiceIndex and the pretext hooks. */
    _endSocialRun() {
        const influence = (typeof window !== 'undefined') ? window.socialInfluence : null;
        if (this._undoTrackTurns) { try { this._undoTrackTurns(); } catch (e) { /* best-effort */ } this._undoTrackTurns = null; }
        if (influence && this._socialRunId) influence.endRun?.(this._socialRunId);
        this._socialRunId = null;
        this._socialRunNpc = null;
        if (this._pretext?.teardown) { try { this._pretext.teardown(); } catch (e) { /* ignore */ } this._pretext = null; }
    }
    
    /**
     * The call knot to tag a recorded row with: a ringer call's opening knot, else null (a text thread
     * or a call with no knot records untagged rows, which a replay never touches).
     * @returns {string|null}
     */
    _callKnotForRecord() {
        const knot = this.params?.ringerCall?.knot;
        return typeof knot === 'string' && knot ? knot : null;
    }

    /**
     * The tags a call-recorded row carries: the call knot and this call's id (`callAttempt`), so a later
     * replay can find exactly these rows. Empty for a text thread or a call with no knot.
     * @returns {{callKnot?: string, callAttempt?: string}}
     */
    _callRowTags() {
        const callKnot = this._callKnotForRecord();
        if (!callKnot) return {};
        const id = this.params?.ringerCall?.id;
        return typeof id === 'string' && id ? { callKnot, callAttempt: id } : { callKnot };
    }

    /**
     * When a replayed call is about to write its first row, remove the cut attempts' rows in one go: every
     * NPC and player row of the attempts that left this callback (ringerCall.attempts) on this knot. Once per
     * call. Anything stored as an index into the thread (params.callViewFrom) that sat after a removed row
     * moves up for each, so it still points at the same row.
     */
    _supersedeForReplay() {
        const callKnot = this._callKnotForRecord();
        if (!callKnot || !this._isCallReplay()) return;
        const id = this.params.ringerCall.id;
        if (this._replayClearedFor === id) return;
        this._replayClearedFor = id;
        const removed = this.history?.supersedeAttempts?.(callKnot, this.params.ringerCall.attempts) ?? [];
        if (typeof this.params.callViewFrom === 'number') {
            this.params.callViewFrom -= removed.filter(i => i < this.params.callViewFrom).length;
        }
    }

    /**
     * Is this ringer call a replay of one the player cut short? A Call back dial (`callback`), a
     * forced call that re-rings after a hit and starts its knot again, or an authored Call dialled after
     * a story call on its knot was cut short (both `replay`). A re-ring that
     * resumes the saved story (`params.resume`) carries on instead of restarting, so a line it
     * repeats (a hub "Anything else?") is a new line, not a copy. Any other plain re-dial keeps both copies.
     * @returns {boolean}
     */
    _isCallReplay() {
        const rc = this.params?.ringerCall;
        return !!rc && (rc.callback === true || (rc.replay === true && this.params?.resume !== true));
    }

    /**
     * The story runs ahead of the typeout: its tags and global changes are applied before the
     * first message appears. If the phone is closed (or the contact list reopened) before the
     * messages have all been typed, put the rest in the thread and save the story position now.
     * Otherwise the player never sees them, and a reopen finds an empty history and runs the
     * knot again against the changed globals (m02: Ghost's "You found it." was replaced by his
     * return text, because the Planted Network Device pickup opens his phone twice in 500 ms).
     */
    _flushPendingMessages() {
        this._typeoutRun = (this._typeoutRun || 0) + 1;   // any typeout still running stops
        const pending = this._pendingNpcMessages;
        this._pendingNpcMessages = [];
        if (!pending || pending.length === 0 || !this.currentNPCId) return;
        pending.forEach(text => {
            const raw = String(text ?? '').trim();
            if (!raw) return;
            // Same claim as _showStoryLine: a close during the greeting must not write a
            // second copy of the preloaded home-knot line (R2 N3).
            const line = classifyPhoneLine('npc', raw);
            if (this._claimAheadRow?.(line)) return;   // written ahead, stays unread
            // Leave read as it is: a greeting that never showed stays unread. A typeout
            // that finished still goes through _markFlushedRowHeard.
            const claimed = (this.ui?.isCallMode || this.params?.ringerCall) && this.history?.claimPreloadedRepeat?.(line.type, raw, { markRead: false });
            if (claimed) {
                if (this.params && typeof claimed === 'object') {
                    const idx = this.history.loadHistory().indexOf(claimed);
                    if (idx >= 0 && (this.params.callViewFrom == null || idx < this.params.callViewFrom)) {
                        this.params.callViewFrom = idx;
                    }
                }
                return;
            }
            this._supersedeForReplay();
            this.npcManager.addMessage(this.currentNPCId, 'npc', raw, this._callRowTags());
        });
        this._aheadRows = null;
        const npc = this.npcManager.getNPC(this.currentNPCId);
        if (npc && this.conversation) npc.storyState = this.conversation.saveState();
    }
    
    /**
     * Emit conversation_closed:<npcId>, matching person-chat, so timed messages and
     * event mappings keyed on it fire for phone contacts too.
     * @param {string|null} npcId - NPC whose conversation just closed
     */
    _emitConversationClosed(npcId) {
        if (!npcId || !this.conversation || !window.eventDispatcher) return;
        // Row 10: a phone closed for a call reopens on this thread; the event fires when the player really closes it
        if (this.params?._closingForCall) return;
        // A call paused for a look-up (open book) has not ended: the browser's returnTo reopens it, and the real close emits once
        if (this.params?.suspended === true || this._suspendedForChild === true) return;
        window.eventDispatcher.emit(`conversation_closed:${npcId}`, {
            npcId,
            timestamp: Date.now()
        });
        console.log(`📢 Emitted event: conversation_closed:${npcId}`);
    }
    
    /**
     * A pretext call that reaches END, or that the player leaves, records its
     * outcome and shows the debrief before the thread is torn down (06 §6).
     * @returns {boolean} true when the debrief has taken over
     */
    _finishPretextCall() {
        if (!this._pretext || this._pretext.finished) return false;
        this._pretext.finish();
        return true;
    }

    _leavePretextCall() {
        // Flush any still-typing NPC line into the thread before the debrief/complete, so
        // leaving a call never drops a queued message (R-3): the ordinary close path flushes,
        // and the pretext leave path must not differ.
        this._flushPendingMessages();
        this._callVoice?.stop();
        if (!this._pretext.finished) {
            this._pretext.finish();
            return;
        }
        // The debrief is already up. Leaving the thread is the same as Done.
        this.complete(true);
    }

    /**
     * A silent "(Close.)" stub on a plain thread (not a forced call) leaves the phone open. A stub
     * whose label puts the phone away or hangs up carries `# close_phone` and closes the phone.
     */
    _stubExitStaysInPhone(silentChoice, tags = []) {
        if (!silentChoice || phoneCloseLocked(this.params)) return false;
        return !(tags || []).some(tag => String(tag).trim().split(/[\s:]/)[0] === 'close_phone');
    }

    closeConversation() {
        console.log('🔙 Closing conversation');
        this._resetSkip();
        if (this._pretext) return this._leavePretextCall();   // not a ringer call: returns before _hungUpEarly

        this._flushPendingMessages();
        this._callVoice?.stop();   // a voiced call's line stops with the thread
        this.ui?.cancelOpening?.();   // Back mid-opening: the typeout stops here, the cut-off line is not heard
        // This call's view index belongs to the call that just ended. The next contact
        // (or a later reopen) must not slice its thread from a stale position.
        if (this.params) this.params.callViewFrom = null;
        if (this._callEndedPending) {
            // A second End or Esc during the "Call ended" beat closes it at once: a self-closing call's
            // clip wait or hold, and the handset's hang-up beat (the player can always end a call).
            this._callCloseNow?.();
            return;
        }
        this._stopDial?.();        // End while dialling hangs up before anyone answers
        const ringer = !!this.params?.ringerCall;
        // The hang-up left the call's knot unfinished (the ringer leaves a "Call back"). Worked out
        // while the story is loaded and still on the call, before the reset moves it home.
        // A connected outgoing call whose ink has not loaded yet is unfinished too (End before the story
        // loads keeps the Call back); _outgoingConnected stays false while dialling
        this._hungUpEarly = ringer && !this._endedByNpc
            && (!!this._pickingUp || this._callUnfinishedNow() || (!!this._outgoingConnected && !this.conversation?.engine?.story));
        if (ringer && !this._pickingUp) this._resetAfterRingerCall();   // while the story is loaded, before it is cleared
        this._endSocialRun();      // one run per open conversation (00 §8)
        this._emitConversationClosed(this.currentNPCId);
        this.isConversationActive = false;
        this.currentNPCId = null;
        this._menuHoldChose = false;
        this.conversation = null;
        this.history = null;
        if (ringer) {
            // End call / the back arrow: the player hung up (row 25). The call is over, so the
            // minigame completes; the thread comes back through the ringer's reopen, not here.
            this._endedByCall = true;
            // A call the player ends after its story left the call knots is a finished call; an early
            // hang-up (or End while still dialling, which the ringer ignores) leaves the callback as ever
            if (!this._hungUpEarly) this._tellRingerStoryDone();
            // "Call ended m:ss" for a beat before the screen goes (plan 2.5). A player hang-up, so no
            // terminal read beat (R1 m3): the terminal look closes at once, the handset shows its beat.
            this._completeRingerCallWithBeat(false);
            return;
        }
        
        // A voiced call ended by the player: the phone stays open, and whatever is opened next is a text
        // thread, not a call (it drew ON CALL over the next contact's messages, and would have voiced them)
        if (this.ui.isCallMode) {
            this.params.voiced = false;
            // The ended call's own position: reopening its contact must not play the call again
            delete this.params.resume;
            delete this.params.resumeKnot;
            this.scriptedCallOver = true;   // calls in and out work on this phone again (phone-ringer-dom.js sceneActive)
            this.ui.leaveCallMode?.();
            this._registerWithRinger();   // skipped when it opened as a call: a call now rings inside it
        }

        // Show contact list
        this.ui.showContactList(this.phoneId);
        window.MinigameFramework?.viewSwapped?.(this);   // nor does a double tap on Back open a row
        // A bark held because its contact's thread was open can show now (npc-barks.js)
        window.barkSystem?.drainDeferredBarks?.();
    }
    
    /**
     * Last lines of a note saved from the phone. The device's own date broke the story (a US date at
     * four in the morning in m02), so the stamp is the story clock when the scenario sets one
     * (scenario.gameClock), else none. Only a phone that is not the player's own is named.
     */
    /** The name the player sees for a contact now (NPCManager.contactShownName), else displayName || id. */
    _shownName(npc) {
        if (!npc) return '';
        const fn = this.npcManager?.contactShownName;
        return npc.shownName && typeof fn === 'function' ? fn.call(this.npcManager, npc) : (npc.displayName || npc.id);
    }

    /**
     * The story named a shownName contact (NPCManager, on its `until` global): a phone header
     * that still carries the contact's shown name (a ringer call's title) shows the real one.
     * @param {string[]} ids - the contacts just named
     */
    refreshShownName(ids) {
        const id = this.params?.npcId;
        if (!id || !Array.isArray(ids) || !ids.includes(id)) return;
        const npc = this.npcManager?.getNPC?.(id);
        const hidden = typeof npc?.shownName?.name === 'string' ? npc.shownName.name.trim() : '';
        const h3 = this.headerElement?.querySelector?.('h3');
        if (!hidden || !h3 || h3.textContent !== displayDashes(hidden)) return;
        const now = this._shownName(npc);
        h3.textContent = displayDashes(now);
        if (this.params.title === hidden) this.params.title = now;
    }

    noteFooter() {
        let footer = '';
        const title = String(this.params.title || '').trim();
        if (title && !/^(your )?phone$/i.test(title)) footer += `\nFrom ${title}`;
        const clock = window.gameClock;
        if (clock?.configured && typeof clock.formatStamp === 'function') footer += `\nSaved ${clock.formatStamp()}`;
        return footer;
    }

    /**
     * Save contact list to notepad
     */
    saveContactListToNotepad() {
        console.log('📝 Saving contact list to notepad');
        
        if (!this.npcManager || !window.startNotesMinigame) {
            console.warn('Cannot save to notepad: missing dependencies');
            return;
        }
        
        // The same contacts the list shows: one outside npcIds counts once it has a thread
        const npcs = this.ui.listContacts(this.phoneId, true);
        
        if (!npcs || npcs.length === 0) {
            console.warn('No contacts to save');
            return;
        }
        
        // Format contact list
        let content = `CONTACTS\n`;
        content += `${'='.repeat(30)}\n\n`;
        
        npcs.forEach(npc => {
            const unreadCount = this.history ? this.history.getUnreadCount() : 0;
            const statusText = unreadCount > 0 ? ` (${unreadCount} unread)` : '';
            content += `• ${this._shownName(npc)}${statusText}\n`;
        });
        
        content += `\n${'='.repeat(30)}${this.noteFooter()}`;
        
        // Store phone state for return
        window.pendingPhoneReturn = {
            phoneId: this.phoneId,
            title: this.params.title,
            params: this.params
        };
        
        // Create note item
        const noteItem = {
            scenarioData: {
                type: 'note',
                name: 'Contact List',
                text: content,
                observations: `Contact list from ${this.params.title || 'phone'}.`
            }
        };
        
        // Start notes minigame
        window.startNotesMinigame(
            noteItem,
            content,
            `Contact list from ${this.params.title || 'phone'}.`,
            null,
            false,
            true
        );
    }
    
    /**
     * Save current conversation to notepad
     */
    saveConversationToNotepad() {
        console.log('📝 Saving conversation to notepad');
        
        if (!this.currentNPCId || !this.history || !window.startNotesMinigame) {
            console.warn('Cannot save conversation: no active conversation or missing dependencies');
            return;
        }
        
        const npc = this.npcManager.getNPC(this.currentNPCId);
        if (!npc) {
            console.warn('Cannot find NPC for conversation');
            return;
        }
        
        // Get conversation history
        const messages = this.history.loadHistory();
        
        if (!messages || messages.length === 0) {
            console.warn('No messages to save');
            return;
        }
        
        // Format conversation. The note keeps the name as shown when saved (a shownName contact
        // saved before the story names it stays under its shown name)
        const npcName = this._shownName(npc);
        let content = `CONVERSATION WITH ${npcName.toUpperCase()}\n`;
        content += `${'='.repeat(30)}\n\n`;
        let opening = '';   // the heading and the first line: what makes a later save the same thread
        
        messages.forEach(original => {
            const message = { ...original, ...displayPhoneLine(original.type, original.text, npc) };
            if (message.type === 'npc') {
                content += `${npcName}: ${message.text}\n\n`;
            } else if (message.type === 'player') {
                content += `You: ${message.text}\n\n`;
            } else if (message.type === 'narrator') {
                content += `[${message.text}]\n\n`;
            } else if (message.type === 'choice') {
                content += `> ${message.text}\n\n`;
            } else return;
            opening = opening || content;
        });
        
        content += `${'='.repeat(30)}${this.noteFooter()}`;
        
        // Store phone state for return
        window.pendingPhoneReturn = {
            phoneId: this.phoneId,
            title: this.params.title,
            params: this.params,
            returnToNPC: this.currentNPCId // Remember which conversation to return to
        };
        
        // Create note item
        const noteItem = {
            scenarioData: {
                type: 'note',
                name: `Chat: ${npcName}`,
                text: content,
                observations: `Conversation history with ${npcName}.`,
                updatesNoteFrom: opening
            }
        };
        
        // Start notes minigame
        window.startNotesMinigame(
            noteItem,
            content,
            `Conversation history with ${npcName}.`,
            null,
            false,
            true
        );
    }
    
    /**
     * Process game action tags from Ink story
     * Tags format: # unlock_door:ceo, # give_item:keycard, etc.
     * @param {Array<string>} tags - Array of tag strings from Ink
     */
    // Note: processGameActionTags has been moved to ../helpers/chat-helpers.js
    // and is now shared with person-chat-minigame.js to avoid code duplication
    
    /**
     * Complete the minigame
     * @param {boolean} success - Whether minigame was successful
     */
    complete(success) {
        console.log('📱 PhoneChatMinigame completing', { success });
        
        // Clean up conversation
        this.isConversationActive = false;
        
        // Update phone badge in inventory
        if (window.updatePhoneBadge && this.phoneId) {
            window.updatePhoneBadge(this.phoneId);
        }
        
        // Call parent complete
        super.complete(success);
    }
    
    /**
     * Clean up resources
     */
    cleanup() {
        console.log('🧹 PhoneChatMinigame cleaning up');
        this._clearCallHold?.();

        // A conversation still open at teardown counts as closed (closeConversation()
        // clears currentNPCId/conversation, so this can't double-emit)
        this._flushPendingMessages();
        // A #trigger_minigame / #helpdesk_request still waiting on this phone's line must not open
        // later over something else (a phone suspended for its form has already flushed it)
        if (this.params?.suspended !== true) window.inkMinigameLaunch?.dropPending?.();
        this._resetRingerCallOnTeardown();   // row 32
        this._emitConversationClosed(this.currentNPCId);
        this._callVoice?.destroy();
        this._callVoice = null;
        window.phoneRinger?.unregisterPhone?.(this);
        this._stopDial?.();          // a dial still running (the call closed while ringing)
        this._undock?.();
        if (this._callWatch) { window.eventDispatcher?.off?.('global_variable_changed:*', this._callWatch); this._callWatch = null; }
        this._unwatchChoiceGlobals?.();
        this._endSocialRun();      // end any live influence run (00 §8)

        // The phone closing under its own ending question: answer it "Keep going", or a later
        // "End the mission now" commits an ending whose choice this phone can no longer take.
        if (this._endingAsking) {
            try { window.endingCheck?.dismissQuestion?.(); } catch (e) { /* best effort */ }
            this._endingAsking = false;
        }

        if (this.ui) {
            this.ui.cleanup();
        }

        // "Close the phone to fight back" is done with once the phone is closed
        // (m06 confirmation R4 M1)
        window.dismissPhoneHitNotice?.();
        
        this.isConversationActive = false;
        this.conversation = null;
        this.history = null;
        
        // Clear NPC context
        window.currentConversationNPCId = null;

        // Ended without complete() (another minigame opened over this one): a start()
        // or deferred reopen still awaiting must see the phone as closed
        this.gameState.isActive = false;

        // Texts that were waiting for a reply to finish (afterReply) go on the normal bark path now:
        // a reply that never reaches handleChoice's end (a fetch that hangs) would otherwise lose them.
        // The framework has set _ending, so the thread no longer counts as open and each hook falls
        // back to showBark. A hook already run by the choice's finally is gone from the list.
        this._handlingChoice = false;
        this._textExitHold = false;
        this._runAfterReply();

        // Call parent cleanup
        super.cleanup();
    }
}

/**
 * Return to phone-chat after notes minigame
 * Called by notes minigame when user closes it and needs to return to phone
 */
export function returnToPhoneAfterNotes() {
    console.log('Returning to phone-chat after notes minigame');
    
    // Check if there's a pending phone return
    if (window.pendingPhoneReturn) {
        const phoneState = window.pendingPhoneReturn;
        
        // Clear the pending return state
        window.pendingPhoneReturn = null;
        
        // Restart the phone-chat minigame with the saved state
        if (window.MinigameFramework) {
            const params = { ...(phoneState.params || {
                phoneId: phoneState.phoneId || 'default_phone',
                title: phoneState.title || 'Phone'
            }) };
            // Coming back from the notepad is a reopen; don't jump to (and re-run) the knot
            // the phone was first opened at
            delete params.startKnot;
            
            // Reopen on the thread the player was on, or on the list (as the ringer's reopenSurface
            // does). Opening the list then the thread 100 ms later let held toasts show over the
            // thread in between (toast-hold code review R1 m2).
            if (phoneState.returnToNPC) params.npcId = phoneState.returnToNPC;
            else delete params.npcId;
            // Nor is onInit re-run: it belongs to the first open (delta R2 N)
            delete params.onInit;
            
            window.MinigameFramework.startMinigame('phone-chat', null, params);
        }
    }
}

// Export for module usage
export default PhoneChatMinigame;
