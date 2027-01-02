/**
 * PhoneChatUI - UI Rendering and Management
 * 
 * Manages the phone chat UI, rendering contact lists, conversation views,
 * message bubbles, and choice buttons. Based on phone-messages minigame visual style.
 * 
 * @module phone-chat-ui
 */

import { ASSETS_PATH } from '../../config.js';
import TTSManager from '../../systems/tts-manager.js';
import voiceDuck from '../../music/voice-duck.js';
import MusicController from '../../music/music-controller.js';
import { displayPhoneLine, otherSpeaker } from './phone-chat-speaker.js';
import { displayDashes } from '../../utils/display-dashes.js';
import { messageClockText } from '../../systems/game-clock.js';
import { hasHiddenChoicesBelow, numberedChoiceText } from './phone-chat-choices.js';
import { menuHasKinds, fillKindButton } from '../helpers/choice-kinds.js';
import { choicesNeedGate, gateContextFor, gateOf, applyGate, regate, showNudge, showAskLeft } from '../helpers/choice-gate.js';
import { labelFor, applyCost, syncInfluenceLabel } from '../helpers/influence-view.js';
import { createBottomPin } from './phone-chat-scroll.js';
import { portraitFor } from '../../utils/portrait-variants.js';
import { headshotCandidates } from '../../utils/npc-headshot.js';
import { ChatInfluence } from '../../ui/pretext-chrome.js';
import PhoneChatConversation from './phone-chat-conversation.js';
import { npcDmFields, onAccentColour } from './phone-app.js';
import { isPhoneCallMode, callLabelFor, formatCallDuration, callSubtitle, callHeaderState, applyCallHeader, CALL_STATUS_HTML, CALL_SPEAKING_HTML, CALL_CONTROLS_HTML, TERMINAL_CALL_BUTTONS_HTML } from './phone-call-ui.js';

import InkEngine from '../../systems/ink/ink-engine.js';
import { escapeHtml as escHtml } from '../../utils/escape-html.js';

/**
 * The Skip button in its fixed slot (calls in the status bar, terminal threads at the right end of the
 * header). "Skip all" when the next press skips every line left; otherwise "Skip". The slot is the only
 * place a press skips: a tap on the thread no longer does (a late tap there could land on a reply).
 */
export const SKIP_LABEL = 'Skip';
export const SKIP_ALL_LABEL = 'Skip all';
const SKIP_ARIA = { [SKIP_LABEL]: 'Skip this line', [SKIP_ALL_LABEL]: 'Skip all lines' };
/** How long a tap on the thread lights the Skip button (a pointer to where Skip went). */
export const SKIP_NUDGE_MS = 700;

/** Shown while a call that ended itself holds its last line open: a tap or key hangs up now. */
export function hangUpHintText() {
    try {
        const w = globalThis.window;
        if (w?.matchMedia?.('(pointer: coarse)')?.matches || w?.matchMedia?.('(hover: none)')?.matches) return 'Tap to hang up';
    } catch (e) { /* fall through */ }
    return 'Click or press Enter to hang up';
}

/** Terminal typing speed: 28 ms a character, but a whole batch of lines types in about 12 s at most (never under 10 ms a character). */
export const TERMINAL_CHAR_DELAY_MS = 28;
export const TERMINAL_BLOCK_MAX_MS = 12000;
export function typewriterCharDelay(totalChars) {
    const n = Math.max(1, Number(totalChars) || 1);
    return Math.max(10, Math.min(TERMINAL_CHAR_DELAY_MS, Math.floor(TERMINAL_BLOCK_MAX_MS / n)));
}

/** A whole batch (typing plus the "typing" pauses and gaps between lines) aims to finish in about 15 s. */
export const TERMINAL_BATCH_TOTAL_MS = 15000;
/** The cursor blink after each terminal line: part of the pauses, so it shrinks with them. */
export const TERMINAL_BLINK_MS = 700;
/**
 * Factor to multiply the pauses by so a batch of `lines` lines and `totalChars` characters,
 * with `pauseMs` of pauses in all, fits the total budget. 1 for a short batch; never under 0.15,
 * so the "typing" indicator still shows for a moment.
 */
export function batchPauseScale(totalChars, pauseMs, typed = true) {
    const chars = Math.max(0, Number(totalChars) || 0);
    const pauses = Math.max(0, Number(pauseMs) || 0);
    if (!pauses) return 1;
    const typing = chars && typed ? typewriterCharDelay(chars) * chars : 0;
    if (typing + pauses <= TERMINAL_BATCH_TOTAL_MS) return 1;
    return Math.max(0.15, (TERMINAL_BATCH_TOTAL_MS - typing) / pauses);
}

/** The player's OS asks for less motion: terminal lines appear whole. */
function prefersReducedMotion() {
    try { return globalThis.window?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true; } catch (e) { return false; }
}

export default class PhoneChatUI {
    /**
     * Create a PhoneChatUI instance
     * @param {HTMLElement} container - Container element for the UI
     * @param {Object} params - Configuration parameters
     * @param {Object} npcManager - NPCManager instance
     * @param {Array<string>} allowedNpcIds - Optional array of NPC IDs to show (filters contact list)
     */
    constructor(container, params, npcManager, allowedNpcIds = null) {
        if (!container) {
            throw new Error('PhoneChatUI requires a container element');
        }
        
        this.container = container;
        this.params = params || {};
        this.isTerminalTheme = this.params.theme === 'terminal';
        // The device's app block (title, accent, chrome), resolved by the minigame; null for
        // every phone that has none, which then renders exactly as before
        this.app = this.params.app || null;
        this.isSocialTheme = this.params.theme === 'social';
        this.appChrome = this.app?.chrome === 'app';
        // A voiced call draws a call screen with subtitles, not a message thread
        this.isCallMode = isPhoneCallMode(this.params);
        this._callTimer = null;
        this._homeStubMenu = false;   // item L: the open menu is the contact's home stub
        this._typewriterCancel = null;
        this.npcManager = npcManager;
        this.allowedNpcIds = allowedNpcIds;  // Filter contacts to only these NPCs if provided
        this.currentView = 'contact-list'; // 'contact-list' or 'conversation'
        this.currentNPCId = null;
        this.elements = {};
        
        // Server TTS (primary)
        this.ttsManager = new TTSManager();

        // Browser speech synthesis (fallback)
        this.speechSynthesis = window.speechSynthesis;
        this.currentUtterance = null;
        this.isPlaying = false;
        this.currentPlayButton = null;
        this.speechAvailable = !!this.speechSynthesis;
        this.selectedVoice = null;
        this.voiceSettings = {
            rate: 1.0,
            pitch: 1.0,
            volume: 1.0
        };

        // Setup voice selection for fallback
        if (this.speechAvailable) {
            this.setupVoiceSelection();
        }
        
        console.log('📱 PhoneChatUI initialized', { allowedNpcIds });
    }
    
    /**
     * Render the complete phone UI structure
     * Matches phone-messages-minigame.js structure
     */
    render() {
        this.container.innerHTML = `
            <div class="phone-messages-container">
                <div class="phone-screen">
                    ${this.appChrome ? '' : `<div class="phone-header">
                        <div class="signal-bars">
                            <span class="bar"></span>
                            <span class="bar"></span>
                            <span class="bar"></span>
                            <span class="bar"></span>
                        </div>
                        <div class="battery">85%</div>
                    </div>`}
                    
                    <!-- Contact List View -->
                    <div class="contact-list-view" id="contact-list-view">
                        <div class="contact-list-header">
                            ${this.appTitleHtml()}
                        </div>
                        <div class="contact-list" id="contact-list">
                            <!-- Contacts will be populated here -->
                        </div>
                    </div>
                    
                    <!-- Conversation View -->
                    <div class="conversation-view" id="conversation-view" style="display: none;">
                        <div class="conversation-header" id="conversation-header">
                            <button class="back-button" id="back-button">←</button>
                            <div class="conversation-info">
                                <span class="npc-name" id="npc-name"></span>
                            </div>
                        </div>
                        <div class="messages-container" id="messages-container">
                            <!-- Message bubbles will be added here -->
                        </div>
                        <div class="thread-more-anchor"><div class="thread-more-cue" id="thread-more-cue" aria-hidden="true">▼ new</div></div>
                        <div class="typing-indicator" id="typing-indicator" style="display: none;">
                            <span></span>
                            <span></span>
                            <span></span>
                        </div>
                        <div class="choices-container" id="choices-container"></div>
                        <div class="choices-more-cue" id="choices-more-cue" aria-hidden="true">▼ more choices</div>
                    </div>
                </div>
            </div>
        `;
        
        if (this.isTerminalTheme) {
            this.container.querySelector('.phone-messages-container')
                .classList.add('phone-terminal-theme');
            // "Your reply options follow": shown only while lines play before a reply set (syncSkipHint).
            // Skip itself is the header button now; this pill only says what the wait is for.
            const hint = document.createElement('div');
            hint.className = 'phone-skip-hint';
            hint.id = 'phone-skip-hint';
            hint.setAttribute('aria-hidden', 'true');
            hint.hidden = true;
            const cue = document.createElement('div');
            cue.className = 'phone-skip-hint-cue';
            cue.textContent = 'Your reply options follow';
            cue.hidden = true;
            hint.appendChild(cue);
            this.container.querySelector('.phone-screen')?.appendChild(hint);
            const header = this.container.querySelector('#conversation-header');
            // A ringer call in the terminal look: Notepad and Casebook at the right end of the header
            // (no End call: the back arrow and the X stay as they are)
            if (this.params.ringerCall) {
                header?.classList.add('terminal-call-header');
                header?.insertAdjacentHTML('beforeend', TERMINAL_CALL_BUTTONS_HTML);
            }
            // The Skip slot is the header row's last item, so nothing that appears later moves it
            if (header) header.appendChild(this._buildSkipSlot());
        }
        if (this.isCallMode) this._renderCallChrome();
        if (this.isSocialTheme) {
            const shell = this.container.querySelector('.phone-messages-container');
            shell.classList.add('phone-social-theme');
            if (this.appChrome) shell.classList.add('phone-app-chrome');
            if (this.app?.accent) {
                shell.style.setProperty('--dm-accent', this.app.accent);
                shell.style.setProperty('--dm-on-accent', onAccentColour(this.app.accent));
            }
        }

        // Store element references
        this.elements = {
            contactListView: document.getElementById('contact-list-view'),
            contactList: document.getElementById('contact-list'),
            conversationView: document.getElementById('conversation-view'),
            conversationHeader: document.getElementById('conversation-header'),
            npcName: document.getElementById('npc-name'),
            backButton: document.getElementById('back-button'),
            messagesContainer: document.getElementById('messages-container'),
            typingIndicator: document.getElementById('typing-indicator'),
            choicesContainer: document.getElementById('choices-container'),
            choicesMoreCue: document.getElementById('choices-more-cue'),
            threadMoreCue: document.getElementById('thread-more-cue'),
            callTimer: document.getElementById('call-timer'),
            callEndButton: document.getElementById('call-end-button'),
            callNotesButton: document.getElementById('call-notes-button'),
            callCasebookButton: document.getElementById('call-casebook-button')
        };

        // The cue sits below the list, not over it (m08 R4: it covered the fourth choice)
        this.elements.choicesMoreCue?.addEventListener('click', (e) => {
            e.stopPropagation();
            const box = this.elements.choicesContainer;
            box?.scrollBy?.({ top: box.clientHeight, behavior: 'smooth' });
        });
        
        // Show or hide the "more choices" cue as the player scrolls the list
        this.elements.choicesContainer?.addEventListener('scroll', () => this.updateChoicesScrollCue());
        this._watchReplyGroupTab(this.elements.choicesContainer);
        // Re-check when the list or the window changes size (rotation, fonts loading, a taller
        // header): a cue decided once at render went stale (sis02: shown on four choices that fit)
        this._cueResizeObserver?.disconnect?.();
        this._cueResizeObserver = null;
        if (typeof ResizeObserver === 'function' && this.elements.choicesContainer) {
            this._cueResizeObserver = new ResizeObserver(() => this.updateChoicesScrollCue());
            this._cueResizeObserver.observe(this.elements.choicesContainer);
        }
        if (typeof window !== 'undefined' && window.addEventListener) {
            if (this._cueOnResize) window.removeEventListener('resize', this._cueOnResize);
            this._cueOnResize = () => {
                this._syncCallLastLine();
                this.updateChoicesScrollCue();
            };
            window.addEventListener('resize', this._cueOnResize);
        }
        if (typeof document !== 'undefined') {
            document.fonts?.ready?.then?.(() => {
                this._syncCallLastLine();
                this.updateChoicesScrollCue();
            });
        }

        // Keep the last bubble above the choices as the panel fills in or changes
        // height, and when the window resizes (round 7, m06 M2)
        this._bottomPin?.destroy();
        this._bottomPin = createBottomPin(this.elements.messagesContainer, {
            watch: [this.elements.choicesContainer, this.elements.typingIndicator],
            // Unread texts that do not all fit: say so, the replies are on screen under them
            onUnseen: (below) => this.elements.threadMoreCue?.classList.toggle('visible', below)
        });
        this.elements.threadMoreCue?.addEventListener('click', (e) => {
            e.stopPropagation();
            this._bottomPin?.pageDown();
        });

        console.log('✅ Phone UI rendered');
    }
    
    /**
     * Turn the conversation view into a call screen: the ON CALL bar, the speaking
     * indicator under the portrait, and the end-call button below the choices.
     */
    _renderCallChrome() {
        const shell = this.container.querySelector('.phone-messages-container');
        shell?.classList.add('phone-call-mode');
        const view = this.container.querySelector('#conversation-view');
        const header = this.container.querySelector('#conversation-header');
        if (!view || !header) return;
        view.insertAdjacentHTML('afterbegin', CALL_STATUS_HTML);
        header.insertAdjacentHTML('beforeend', CALL_SPEAKING_HTML);
        view.insertAdjacentHTML('beforeend', CALL_CONTROLS_HTML);
        // Resolve the caption now, before the first paint: otherwise the static "Voice call" shows
        // for a frame or two until showConversation sets the real one (M1 R4/R5 n1). currentNPCId is
        // not set at first render, so read the contact from params.npcId (a call opens one contact).
        const caption = header.querySelector('#call-caption');
        if (caption) {
            const npc = this.params?.npcId ? this.npcManager?.getNPC?.(this.params.npcId) : null;
            caption.textContent = callLabelFor(this.params, npc);
        }
        const messages = view.querySelector('#messages-container');
        messages?.setAttribute('aria-live', 'polite');
        // The Skip slot sits in the status bar between its label and the timer: the one strip that is the
        // same at every height and never holds a reply. A sibling of the label, so relabelling it (ON CALL,
        // CALLING, CALL ENDED) never removes it.
        const bar = view.querySelector('#call-status-bar');
        bar?.insertBefore(this._buildSkipSlot(), bar.querySelector('#call-timer'));
    }

    /**
     * The voiced call is over and this phone goes on to its contact list: take the call screen down, so
     * the next thread opened here is an ordinary one. Undoes _renderCallChrome. No-op without a call screen.
     */
    leaveCallMode() {
        if (!this.isCallMode) return;
        this.stopCallTimer();
        this.isCallMode = false;
        this.container?.querySelector('.phone-messages-container')?.classList.remove('phone-call-mode');
        // The Skip slot sits in the status bar and goes with it
        for (const id of ['call-status-bar', 'call-caption', 'call-speaking', 'call-controls']) {
            this.container?.querySelector(`#${id}`)?.remove();
        }
        const { conversationView: view, messagesContainer: messages } = this.elements || {};
        view?.classList.remove('call-has-choices', 'call-speaking-now', 'call-panel-buttons', 'call-panel-casebook');
        view?.style?.removeProperty?.('--call-last-line-h');
        messages?.removeAttribute?.('aria-live');
        for (const key of ['callTimer', 'callEndButton', 'callNotesButton', 'callCasebookButton']) {
            if (this.elements) this.elements[key] = null;
        }
    }

    /**
     * The Skip slot: a box that keeps its place and size for the whole conversation, holding the Skip
     * button while lines play and nothing (but still taking taps) otherwise, so a late tap meant for Skip
     * never rings the contact, opens a panel or hangs up. Both labels sit in one grid cell, so the box is
     * as wide as "Skip all" whichever shows. Text goes in with textContent.
     */
    _buildSkipSlot() {
        const slot = document.createElement('span');
        slot.className = 'phone-skip-slot phone-skip-slot--empty';
        slot.id = 'phone-skip-slot';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'phone-skip-button';
        btn.id = 'phone-skip-button';
        btn.title = 'Space or Enter';
        const label = document.createElement('span');
        label.className = 'phone-skip-label';
        label.textContent = SKIP_LABEL;
        const sizer = document.createElement('span');
        sizer.className = 'phone-skip-sizer';
        sizer.setAttribute('aria-hidden', 'true');
        sizer.textContent = SKIP_ALL_LABEL;
        btn.append(label, sizer);
        btn.setAttribute('aria-label', SKIP_ARIA[SKIP_LABEL]);
        slot.appendChild(btn);
        // One handler for the whole slot: a press on the button skips, a press on the empty slot does
        // nothing, and neither reaches anything behind it
        slot.addEventListener('click', (e) => {
            e.stopPropagation();
            e.preventDefault();
            if (!slot.classList.contains('phone-skip-slot--empty')) this.onSkipPress?.();
        });
        return slot;
    }

    /** Lines of a batch are playing (from the batch's start to its end): the Skip button shows throughout. */
    setSkipBatch(on) {
        this._skipBatchOn = !!on;
        this.syncSkipHint();
    }

    /**
     * A tap on the thread while lines play: light the Skip button for a moment so the player sees where
     * Skip is. Skips nothing. Not for a link or control, the end of a text selection, or the scrollbar.
     * Returns true when it lit the button.
     */
    nudgeSkipButton(e) {
        const slot = this.container?.querySelector?.('#phone-skip-slot');
        if (!slot || slot.classList.contains('phone-skip-slot--empty')) return false;
        const t = e?.target;
        if (t?.closest?.('a, button, [role="button"], input, textarea, select')) return false;
        const sel = globalThis.window?.getSelection?.();
        if (sel && !sel.isCollapsed && String(sel).length) return false;
        const box = this.elements?.messagesContainer;
        if (t && t === box && (e.offsetX > box.clientWidth || e.offsetY > box.clientHeight)) return false;
        const btn = slot.querySelector('.phone-skip-button');
        if (!btn) return false;
        btn.classList.add('phone-skip-nudge');
        clearTimeout(this._skipNudgeTimer);
        this._skipNudgeTimer = setTimeout(() => btn.classList.remove('phone-skip-nudge'), SKIP_NUDGE_MS);
        return true;
    }

    /**
     * The Notepad and Casebook buttons of a ringer call: on the call bar, or in the terminal look's header.
     * The phone supplies `panelState()` ('ready' when the call rests on its choices, 'busy' while lines or
     * a pick are in flight, 'off' while dialling, ringing out or ended) and `casebookHeld()`. Busy disables
     * them; off hides them. 'ready' counts only while the choices are on screen (_choicesUp, the test
     * _openPanelOverCall uses too). The classes on the conversation view tell the CSS how much room the
     * status bar must leave (no :has needed). End call is the last button in the row and never moves.
     */
    syncPanelButtons() {
        const { callNotesButton: notes, callCasebookButton: book, conversationView: view } = this.elements || {};
        if (!notes && !book) return;
        const bar = typeof document !== 'undefined' ? document.getElementById('call-status-bar') : null;
        let state = typeof this.panelState === 'function' ? this.panelState() : 'ready';
        // A call that closes itself keeps its buttons under CALL ENDED: 'busy' (disabled) until the exit
        // line's clip is done, then 'hold' (live). Any other state under CALL ENDED is off.
        const barOff = !!bar && (bar.classList.contains('call-dialling')
            || (bar.classList.contains('call-ended') && state !== 'hold' && state !== 'busy'));
        if (barOff) state = 'off';
        if (state === 'ready' && !this._choicesUp()) state = 'busy';
        const showBook = state !== 'off' && !!(typeof this.casebookHeld === 'function' && this.casebookHeld());
        const live = state === 'ready' || state === 'hold';
        if (notes) { notes.hidden = state === 'off'; notes.disabled = !live; }
        if (book) { book.hidden = !showBook; book.disabled = !live; }
        view?.classList.toggle('call-panel-buttons', state !== 'off');
        view?.classList.toggle('call-panel-casebook', showBook);
    }

    /** Start the call's running time, or carry it on when this is a reopened call (from the time it connected, not zero). */
    startCallTimer() {
        this.stopCallTimer();
        const el = this.elements?.callTimer;
        if (!el) return;
        // A call held under the Notepad or the Casebook reopens this screen: the running time goes on
        // from when the call connected, not from zero
        const rc = this.params?.ringerCall;
        const started = (rc && typeof rc === 'object') ? (rc.uiStartedAt ||= Date.now()) : Date.now();
        el.textContent = formatCallDuration(Date.now() - started);
        this._callTimer = setInterval(() => {
            if (!this.elements?.callTimer) return this.stopCallTimer();
            this.elements.callTimer.textContent = formatCallDuration(Date.now() - started);
        }, 1000);
    }

    stopCallTimer() {
        if (this._callTimer) clearInterval(this._callTimer);
        this._callTimer = null;
    }

    /**
     * Freeze the call screen on "Call ended m:ss" (plan 2.5, Ending). Returns false when
     * there is no call screen (terminal look, thread view), so the caller closes at once.
     */
    showCallEnded() {
        const bar = document.getElementById('call-status-bar');
        const timer = this.elements?.callTimer;
        if (!this.isCallMode || !bar || !timer) return false;
        this._revertCallHeaderToCaller();
        const shown = timer.textContent || '0:00';
        this.stopCallTimer();
        const label = bar.querySelector('.call-status-label');
        if (label) label.textContent = 'CALL ENDED';   // upper case, as the ON CALL bar it replaces (the dot goes with the text)
        timer.textContent = shown;
        bar.classList.add('call-ended');
        this.syncPanelButtons();
        this.elements.choicesContainer && (this.elements.choicesContainer.innerHTML = '');
        this._syncCallLastLine?.();
        // no replies left, so no "more choices" cue either
        this.elements.choicesMoreCue?.classList.remove('visible');
        return true;
    }

    /**
     * The call bar's state (plan 2.5): 'oncall' (the running time), 'calling' (an outgoing call
     * dialling: no timer, the bar reads CALLING and the caption keeps the callLabel), 'noanswer' (it rang out). A no-op without a call screen.
     */
    setCallStatus(mode) {
        if (!this.isCallMode) return;
        const bar = document.getElementById('call-status-bar');
        const timer = this.elements?.callTimer;
        if (!bar || !timer) return;
        const label = bar.querySelector('.call-status-label');
        const caption = this.container.querySelector('#call-caption');
        bar.classList.toggle('call-ended', mode === 'noanswer');
        bar.classList.toggle('call-dialling', mode === 'calling');
        this.syncPanelButtons();
        if (mode === 'oncall') {
            if (label) label.innerHTML = '<span class="call-status-dot" aria-hidden="true"></span>ON CALL';
            return;
        }
        this.stopCallTimer();
        timer.textContent = '';
        if (label) label.textContent = mode === 'calling' ? 'CALLING' : 'NO ANSWER';
        // 'calling': the caption stays who is being rung (showConversation set it: the entry's or contact's callLabel, else "Voice call"); the bar says CALLING (A5 R1 m3)
        if (caption && mode === 'noanswer') caption.textContent = 'No answer';
    }

    /** The menu now showing is the contact's home stub (item L): the hint may show. */
    setHomeStubMenu(on) {
        this._homeStubMenu = !!on;
        this.syncCallHint();
    }

    /**
     * Item L: a stub-only thread whose contact can be rung gets one UI row above the stub,
     * "Call to talk": a button for the same call as the header's. UI text, not NPC speech: built
     * with textContent, never in thread history.
     */
    syncCallHint() {
        const box = this.elements?.choicesContainer;
        if (!box) return;
        box.querySelector?.('.phone-call-hint')?.remove();
        if (!this._homeStubMenu || !this._callState || this.isCallMode) return;
        const hint = document.createElement('button');
        hint.type = 'button';
        hint.className = 'phone-call-hint';
        if (this._callState.ariaLabel) hint.setAttribute('aria-label', `${this._callState.ariaLabel} to talk`);
        hint.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); this._callPress?.(); });
        const glyph = document.createElement('span');
        glyph.className = 'phone-call-hint-glyph';
        glyph.setAttribute('aria-hidden', 'true');
        glyph.textContent = '☎';
        const text = document.createElement('span');
        text.className = 'phone-call-hint-text';
        text.textContent = `${this._callState.label} to talk`;
        hint.appendChild(glyph);
        hint.appendChild(text);
        box.insertBefore(hint, box.firstChild);
        this.updateChoicesScrollCue?.();
    }

    /**
     * The header call button (plan 2.5): green phone, "Call" or "Call back". `state` is
     * `{ label, ariaLabel }` from phoneRinger.callButtonFor, or null to remove it. `onClick` runs on a press.
     */
    setCallButton(state, onClick) {
        const header = this.elements?.conversationHeader;
        if (!header) return;
        header.querySelector('.call-button')?.remove();
        // Kept for the missed row's own "Call back" button (A6)
        this._callState = state || null;
        this._callPress = onClick || null;
        this.refreshRowCallBack();
        this.syncCallHint();
        if (!state) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'call-button';
        btn.setAttribute('aria-label', state.ariaLabel || state.label);
        btn.title = state.label;
        const glyph = document.createElement('span');
        glyph.className = 'call-button-glyph';
        glyph.setAttribute('aria-hidden', 'true');
        glyph.textContent = '\u260E';
        btn.appendChild(glyph);
        const text = document.createElement('span');
        text.className = 'call-button-text';
        text.textContent = state.label;
        btn.appendChild(text);
        btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); onClick?.(); });
        // Before the Skip slot (the terminal look's last item), so the slot never moves
        const slot = header.querySelector(':scope > .phone-skip-slot');
        if (slot) header.insertBefore(btn, slot);
        else header.appendChild(btn);
    }

    /**
     * The latest "Missed call" row carries a small "Call back" button while the contact has a pending
     * callback (plan 2.6): the same call as the header button. Older missed rows have none.
     */
    refreshRowCallBack() {
        const box = this.elements?.messagesContainer;
        if (!box) return;
        box.querySelectorAll('.call-row-callback').forEach((b) => b.remove());
        const state = this._callState;
        if (!state || state.kind !== 'callback') return;
        const rows = box.querySelectorAll('.message-call-row.missed');
        const last = rows[rows.length - 1];
        if (!last) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'call-row-callback';
        btn.setAttribute('aria-label', state.ariaLabel || state.label);
        btn.textContent = 'Call back';
        btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); this._callPress?.(); });
        last.appendChild(btn);
    }

    /** The speaking indicator under the portrait: on while a call line plays. */
    setCallSpeaking(on) {
        this._clipPlaying = !!on;   // Skip or Space stops the clip, so the Skip button shows while it plays
        this.syncSkipHint();
        if (!this.isCallMode) return;
        this.elements?.conversationView?.classList.toggle('call-speaking-now', !!on);
    }

    /** One subtitle line of a call (replaces a bubble in call mode). */
    _addCallSubtitle(type, text, contact, scrollToBottom) {
        const other = type === 'npc' ? this._shownOther(otherSpeaker(text, contact, this._knownSpeakerNames(), this._knownSpeakerIds())) : null;
        const sub = callSubtitle(type, text, contact, other, contact ? this._shownName(contact) : null);
        if (!sub.text) return Promise.resolve();
        this._followCallSpeaker(type, other);
        const line = document.createElement('div');
        line.className = `call-subtitle ${type}`;
        if (sub.speaker) {
            const who = document.createElement('span');
            who.className = 'call-subtitle-speaker';
            const namedId = type !== 'npc' ? null : (other ? other.shownNameOf : (contact?.shownName && contact.id));
            if (namedId) who.dataset.contactId = namedId;
            who.textContent = `${displayDashes(sub.speaker)}:`;
            line.appendChild(who);
            line.appendChild(document.createTextNode(' '));
        }
        const body = document.createElement('span');
        body.className = 'call-subtitle-text';
        body.textContent = displayDashes(sub.text);
        line.appendChild(body);
        this.elements.messagesContainer.appendChild(line);
        this._syncCallLastLine?.();
        if (scrollToBottom) this.scrollToBottom(false);
        return Promise.resolve();
    }

    /**
     * Keep the call header on whoever is speaking: a third party cutting in shows their
     * headshot and name with "(on the line)", the caller's own line puts the caller back,
     * player and Narrator lines leave it alone.
     */
    _followCallSpeaker(type, other) {
        let speakerNpc = null;
        if (other) {
            const npcs = this.npcManager?.npcs;
            if (other.id && this.npcManager?.getNPC) speakerNpc = this.npcManager.getNPC(other.id);
            if (!speakerNpc && npcs && typeof npcs.values === 'function') {
                const want = String(other.name || '').toLowerCase();
                speakerNpc = Array.from(npcs.values()).find(n => String(n?.displayName || '').toLowerCase() === want) || null;
            }
            // A third party still unnamed by the story keeps the placeholder, no face
            if (speakerNpc) speakerNpc = this._nameHidden(speakerNpc) ? { id: speakerNpc.id } : portraitFor(speakerNpc);
        }
        // No `avatar` (an in-person NPC): derive a headshot from the sprite sheet or portrait
        const fallbacks = speakerNpc && !speakerNpc.avatar
            ? headshotCandidates({ spriteSheet: speakerNpc.spriteSheet || null, portrait: speakerNpc.portrait || null })
            : [];
        const state = callHeaderState(type, other, speakerNpc, fallbacks);
        // Kept so a reveal mid-call can put the third party back over a redrawn header
        if (state?.kind === 'other') this._onTheLineState = { ...state, shownNameOf: other.shownNameOf };
        this._applyCallHeaderState(state);
    }

    _applyCallHeaderState(state) {
        const info = this.elements?.conversationHeader?.querySelector('.conversation-info');
        applyCallHeader(info, state, (avatar) => {
            if (avatar.startsWith('/') || avatar.startsWith('http')) return avatar;
            return avatar.startsWith('assets/') ? `/break_escape/${avatar}` : `${ASSETS_PATH}/${avatar}`;
        });
    }

    /** The call is over: put the caller's header back on the Call ended freeze. */
    _revertCallHeaderToCaller() {
        if (!this.isCallMode) return;
        const info = this.elements?.conversationHeader?.querySelector('.conversation-info');
        if (!info?.dataset?.onTheLine) return;   // already on the caller
        this._applyCallHeaderState({ kind: 'caller' });
    }

    /** The contact-list heading: "Messages", or the app's title (and logo). */
    appTitleHtml() {
        const title = this.app?.title;
        if (!title) return '<h3>Messages</h3>';
        const logo = this.app.logo
            ? `<img class="app-logo" src="/break_escape/assets/logos/${escHtml(this.app.logo)}" alt="">`
            : '';
        return `<h3 class="app-title">${logo}<span>${escHtml(title)}</span></h3>`;
    }

    /**
     * Setup voice selection for speech synthesis
     */
    setupVoiceSelection() {
        if (!this.speechSynthesis) return;
        
        const voices = this.speechSynthesis.getVoices();
        console.log('🎤 Initial voices count:', voices.length);
        
        if (voices.length === 0) {
            // Wait for voices to load
            this.speechSynthesis.addEventListener('voiceschanged', () => {
                console.log('🎤 Voices changed, count:', this.speechSynthesis.getVoices().length);
                this.selectBestVoice();
            });
            
            // Fallback: try again after a delay
            setTimeout(() => {
                const delayedVoices = this.speechSynthesis.getVoices();
                if (delayedVoices.length > 0) {
                    this.selectBestVoice();
                }
            }, 1000);
        } else {
            this.selectBestVoice();
        }
    }
    
    /**
     * Select the best available voice for speech synthesis
     */
    selectBestVoice() {
        if (!this.speechSynthesis) return;
        
        const voices = this.speechSynthesis.getVoices();
        console.log('🎤 Available voices:', voices.map(v => v.name));
        
        // Prefer natural-sounding voices
        const preferredVoices = [
            'Google UK English Female',
            'Google UK English Male',
            'Google US English',
            'Microsoft Zira Desktop',
            'Microsoft David Desktop',
            'en-US',
            'en-GB'
        ];
        
        for (const preferredName of preferredVoices) {
            const voice = voices.find(v => 
                v.name.includes(preferredName) || 
                v.lang.includes(preferredName)
            );
            if (voice) {
                this.selectedVoice = voice;
                console.log('🎤 Selected voice:', voice.name);
                return;
            }
        }
        
        // Fallback to first English voice
        const englishVoice = voices.find(v => v.lang.startsWith('en'));
        if (englishVoice) {
            this.selectedVoice = englishVoice;
            console.log('🎤 Selected fallback voice:', englishVoice.name);
        }
    }
    
    /**
     * Play a voice message — tries server TTS first, falls back to browser speech synthesis
     * @param {string} text - Text to speak (already stripped of "voice:" prefix)
     * @param {HTMLElement} playButton - Play button element to update
     */
    async playVoiceMessage(text, playButton) {
        // If already playing, stop and return
        if (this.isPlaying) {
            this.stopVoiceMessage(playButton);
            return;
        }

        // --- Try server TTS first (only if NPC has a voice config) ---
        const npcId = this.currentNPCId;
        const npcData = npcId && this.npcManager.getNPC(npcId);
        const npcHasVoice = !!npcData?.voice;
        if (npcHasVoice) {
            // Apply this NPC's voice FX (e.g. Ghost's masked comms) so phone contacts match the video call.
            if (npcData.voice.fx) {
                this.ttsManager.setVoiceFX(npcId, npcData.voice.fx);
            }
            try {
                this.isPlaying = true;
                this.currentPlayButton = playButton;
                this.updatePlayButton(playButton, true);

                this.ttsManager.onEnded(() => {
                    this.isPlaying = false;
                    this.currentPlayButton = null;
                    this.updatePlayButton(playButton, false);
                });

                const playing = this.ttsManager.play(npcId, text);
                const seq = this.ttsManager.playSeq;
                const duration = await playing;
                // A later play() took over while this one loaded: the button state is its now,
                // and this message must not fall back to speech synthesis over it
                if (this.ttsManager.playSeq !== seq) return;
                if (duration !== null) {
                    console.log('🎤 Playing voice message via server TTS');
                    return;
                }
            } catch (e) {
                // fall through to speech synthesis
            }
            // TTS failed — reset state before fallback
            this.isPlaying = false;
            this.currentPlayButton = null;
            this.updatePlayButton(playButton, false);
        }


        // --- Fallback: browser speech synthesis ---
        if (!this.speechAvailable) {
            console.warn('🎤 Neither server TTS nor speech synthesis available');
            return;
        }

        this.speechSynthesis.cancel();
        this._releaseSpeechDuck?.();

        this.currentUtterance = new SpeechSynthesisUtterance(text);
        this.currentUtterance.rate = this.voiceSettings.rate;
        this.currentUtterance.pitch = this.voiceSettings.pitch;
        // Speech synthesis is outside Web Audio; approximate Voice × Master from music widget
        const st = MusicController.getState() || {};
        const vw = typeof st.voiceVolume === 'number' ? st.voiceVolume : 1;
        const mw = typeof st.masterVolume === 'number' ? st.masterVolume : 1;
        this.currentUtterance.volume = Math.max(0, Math.min(1, vw * mw * this.voiceSettings.volume));

        if (this.selectedVoice) {
            this.currentUtterance.voice = this.selectedVoice;
        }

        // The music drops while the browser voice speaks (voice-duck.js)
        const duckToken = this._newSpeechDuck?.();

        this.currentUtterance.onstart = () => {
            this._holdSpeechDuck?.(duckToken);
            this.isPlaying = true;
            this.currentPlayButton = playButton;
            this.updatePlayButton(playButton, true);
        };

        this.currentUtterance.onend = () => {
            this._releaseSpeechDuck?.(duckToken);
            this.isPlaying = false;
            this.currentPlayButton = null;
            this.updatePlayButton(playButton, false);
        };

        this.currentUtterance.onerror = (event) => {
            this._releaseSpeechDuck?.(duckToken);
            console.error('🎤 Speech synthesis error:', event);
            this.isPlaying = false;
            this.currentPlayButton = null;
            this.updatePlayButton(playButton, false);
        };

        try {
            this.speechSynthesis.speak(this.currentUtterance);
            console.log('🎤 Playing voice message via speech synthesis (fallback)');
        } catch (error) {
            console.error('🎤 Failed to start speech synthesis:', error);
            this._releaseSpeechDuck?.(duckToken);
            this.isPlaying = false;
            this.currentPlayButton = null;
            this.updatePlayButton(playButton, false);
        }
    }
    
    /** A ducking token for one utterance; it reads as ended once the browser stops speaking. */
    _newSpeechDuck() {
        const synth = this.speechSynthesis;
        this._speechDuck = { get audio() { return { paused: !synth.speaking || synth.paused }; } };
        return this._speechDuck;
    }

    /** Ignored for an utterance that has since been cancelled or replaced. */
    _holdSpeechDuck(token) {
        if (token && token === this._speechDuck) voiceDuck.hold(token);
    }

    /** With no token, whichever utterance is current. */
    _releaseSpeechDuck(token = this._speechDuck) {
        if (!token) return;
        if (token === this._speechDuck) this._speechDuck = null;
        voiceDuck.release(token);
    }

    /**
     * Stop current voice message playback (TTS or speech synthesis)
     * @param {HTMLElement} playButton - Play button element to update
     */
    stopVoiceMessage(playButton) {
        this.ttsManager.stop();

        if (this.speechSynthesis && this.isPlaying) {
            this.speechSynthesis.cancel();
        }
        this._releaseSpeechDuck?.();

        this.isPlaying = false;
        const btn = playButton || this.currentPlayButton;
        this.currentPlayButton = null;
        this.updatePlayButton(btn, false);
        console.log('🎤 Stopped voice message');
    }
    
    /**
     * Update play button appearance
     * @param {HTMLElement} playButton - Play button element
     * @param {boolean} playing - Whether message is playing
     */
    updatePlayButton(playButton, playing) {
        if (!playButton) return;
        
        if (playing) {
            // Show stop icon
            playButton.innerHTML = '<img src="/break_escape/assets/icons/stop.png" alt="Stop" class="icon">';
            playButton.title = 'Stop';
        } else {
            // Show play icon
            playButton.innerHTML = '<img src="/break_escape/assets/icons/play.png" alt="Play" class="icon">';
            playButton.title = 'Play';
        }
    }
    
    /**
     * Show the contact list view
     * @param {string} phoneId - Optional phone ID to filter contacts
     */
    showContactList(phoneId = null) {
        // Torn down (the phone closed while a start was still awaiting): nothing to show
        if (!this.elements.contactListView || !this.elements.conversationView) {
            console.warn('⚠️ Phone UI torn down; not showing the contact list');
            return;
        }
        // Back from a thread opened with the keyboard returns focus to that contact's row
        const returnTo = this.currentView === 'conversation' && this._threadByKeyboard ? this.currentNPCId : null;
        this._threadByKeyboard = false;
        this.currentView = 'contact-list';
        this.currentNPCId = null;
        this.syncSkipHint();
        this.stopCallTimer();
        
        // Hide conversation, show contact list
        this.elements.conversationView.style.display = 'none';
        this.elements.contactListView.style.display = 'flex';
        this.elements.contactListView.setAttribute('role', 'region');
        this.elements.contactListView.setAttribute('aria-label', 'Messages');
        this._placeHeldCallStrip();
        
        // Populate contacts
        this.populateContactList(phoneId);
        this._seenOwed({ phoneId });
        
        this.focusIntoPhone();
        if (returnTo) this.focusContactRow(returnTo);
        console.log('📋 Showing contact list');
    }

    /**
     * Put keyboard focus inside the phone: the visible view itself (tabindex -1), so the
     * first Tab reaches the view's first control instead of a toast behind the phone (A1).
     * Left alone when the player is typing in a field outside the phone, or focus is
     * already on a control inside the phone's visible view.
     */
    focusIntoPhone() {
        try {
            const view = this.currentView === 'conversation'
                ? this.elements.conversationView : this.elements.contactListView;
            const doc = this.container?.ownerDocument;
            if (!view || !doc || typeof view.focus !== 'function') return false;
            const active = doc.activeElement;
            const editable = (el) => !!el && (el.isContentEditable
                || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName || ''));
            if (active && active !== doc.body && !this.container.contains(active) && editable(active)) return false;
            if (active && active !== view && view.contains(active)) return false;
            if (!view.hasAttribute('tabindex')) view.setAttribute('tabindex', '-1');
            view.style.outline = 'none';
            view.focus({ preventScroll: true });
            return doc.activeElement === view;
        } catch (e) { return false; }
    }
    
    /**
     * The contacts the list shows for this phone (remembered for the back button's count).
     * @param {string} phoneId - Optional phone ID to filter contacts
     * @returns {Object[]}
     */
    listContacts(phoneId = null, quiet = false) {
        this._listPhoneId = phoneId;
        // Get NPCs for this phone
        let npcs;
        if (phoneId) {
            npcs = this.npcManager.getNPCsByPhone(phoneId);
        } else {
            // Get all NPCs (convert Map to array)
            npcs = Array.from(this.npcManager.npcs.values());
            // The all-contacts list leaves out people in a previewed room (room preload)
            if (!(this.allowedNpcIds && this.allowedNpcIds.length > 0)) npcs = npcs.filter(n => !window.roomDormancy?.isNpcDormant?.(n.id));
        }
        
        // Filter to only allowed NPCs if npcIds was specified
        if (this.allowedNpcIds && this.allowedNpcIds.length > 0) {
            if (!quiet) console.log(`🔍 Filtering contacts: allowed NPCs = ${this.allowedNpcIds.join(', ')}`);
            npcs = npcs.filter(npc => {
                // Include if in allowed list
                if (this.allowedNpcIds.includes(npc.id)) {
                    return true;
                }
                // Include if has conversation history (i.e., has been activated by events)
                const history = this.npcManager.getConversationHistory(npc.id);
                return history && history.length > 0;
            });
            if (!quiet) console.log(`✅ Filtered to ${npcs.length} contacts`);
        }
        
        return npcs || [];
    }

    /** Unread texts and missed calls in one contact's thread (the list's badge). */
    unreadCountFor(npcId) {
        const history = this.npcManager.getConversationHistory(npcId) || [];
        return history.filter(msg => msg && !msg.read &&
            (msg.type === 'npc' || (msg.type === 'call' && msg.callEvent === 'missed'))).length;
    }

    /**
     * The back button counts unread texts in the phone's other threads, so a text that came in
     * while a thread is open (held on a phone screen, review R2 M2) is not missed. Plain text.
     * @returns {number} the count shown
     */
    refreshBackUnread() {
        const btn = this.elements?.backButton;
        if (!btn || !btn.isConnected) return 0;
        let n = 0;
        try {
            for (const npc of this.listContacts(this._listPhoneId ?? this.params.phoneId ?? 'player_phone', true)) {
                if (npc && npc.id !== this.currentNPCId) n += this.unreadCountFor(npc.id);
            }
        } catch (e) { n = 0; }
        let badge = btn.querySelector('.back-unread');
        if (n > 0) {
            if (!badge) {
                badge = document.createElement('span');
                badge.className = 'back-unread unread-badge';
                btn.appendChild(badge);
            }
            badge.textContent = String(n);
            btn.setAttribute('aria-label', `Back, ${n} unread`);
        } else {
            badge?.remove();
            btn.setAttribute('aria-label', 'Back');
        }
        return n;
    }
    
    /**
     * A text or call row arrived while the contact list is showing: bring each row's preview,
     * time and unread badge up to date in place (the rows keep their place and focus). A
     * contact the list has not shown yet rebuilds the whole list. Does nothing in a thread.
     * @returns {boolean} whether the list was refreshed
     */
    refreshContactList() {
        try {
            const list = this.elements?.contactList;
            if (this.currentView !== 'contact-list' || !list || !list.isConnected) return false;
            const npcs = this.listContacts(this._listPhoneId ?? this.params.phoneId ?? 'player_phone', true);
            const rows = Array.from(list.querySelectorAll('.contact-item'));
            const rowFor = (id) => rows.find(r => r.dataset.npcId === id);
            if (rows.length !== npcs.length || npcs.some(npc => !rowFor(npc.id))) {
                // A contact came or went: rebuild, keeping the scroll position
                const top = list.scrollTop;
                this.populateContactList(this._listPhoneId);
                list.scrollTop = top;
                return true;
            }
            for (const npc of npcs) {
                const row = rowFor(npc.id);
                const fresh = this.createContactItem(npc);
                // The story may have named a shownName contact since the row was drawn
                if (npc.shownName) {
                    for (const sel of ['.contact-name', '.contact-avatar']) row.querySelector(sel)?.replaceWith(fresh.querySelector(sel));
                }
                const meta = row.querySelector('.contact-meta');
                const freshMeta = fresh.querySelector('.contact-meta');
                if (meta && freshMeta) meta.replaceWith(freshMeta);
                // The swapped meta may add or drop the unread badge: keep the description ids in step
                const freshDesc = fresh.getAttribute('aria-describedby');
                if (freshDesc) row.setAttribute('aria-describedby', freshDesc);
                else row.removeAttribute('aria-describedby');
                const last = row.querySelector('.contact-last-message');
                const freshLast = fresh.querySelector('.contact-last-message');
                if (!last || !freshLast) continue;
                if (npc.livePreview !== true) {
                    last.className = freshLast.className;
                    last.textContent = freshLast.textContent;
                } else {
                    // A livePreview row shows its own dry-run line; a new text in its thread
                    // makes that stale, so show the history line and run the dry run again
                    const length = String(this.npcManager.getConversationHistory(npc.id).length);
                    if (row.dataset.historyLength !== length) {
                        last.className = freshLast.className;
                        last.textContent = freshLast.textContent;
                        row.dataset.historyLength = length;
                        this.refreshLivePreview(npc, row).catch(() => {});
                    }
                }
            }
            return true;
        } catch (e) { return false; }
    }

    /**
     * Populate the contact list with NPCs
     * @param {string} phoneId - Optional phone ID to filter contacts
     */
    populateContactList(phoneId = null) {
        const contactList = this.elements.contactList;
        // A rebuild drops the focused row: remember it and focus its replacement
        const active = document.activeElement;
        const focusedId = active && contactList.contains(active) && active.classList?.contains('contact-item')
            ? active.dataset.npcId : null;
        contactList.innerHTML = '';
        const npcs = this.listContacts(phoneId);
        
        if (!npcs || npcs.length === 0) {
            contactList.innerHTML = `
                <div class="no-contacts">
                    <p>No contacts available</p>
                </div>
            `;
            // The focused contact left and none remain: keep focus inside the phone
            if (focusedId) this.focusIntoPhone();
            return;
        }
        
        // Create contact items
        npcs.forEach(npc => {
            const contactItem = this.createContactItem(npc);
            contactList.appendChild(contactItem);
            // Opt-in (NPC "livePreview": true, lab R5 F4): a looping hint contact
            // previews the line opening its thread would add now
            if (npc.livePreview === true) {
                contactItem.dataset.historyLength = String(this.npcManager.getConversationHistory(npc.id).length);
                this.refreshLivePreview(npc, contactItem);
            }
        });

        // The focused row's contact left the list: keep focus inside the phone
        if (focusedId && !this.focusContactRow(focusedId)) this.focusIntoPhone();
        console.log(`📋 Populated ${npcs.length} contacts`);
    }

    /**
     * Focus the contact row for an NPC, if the list has one.
     * @returns {boolean} whether a row took focus
     */
    focusContactRow(npcId) {
        try {
            const rows = Array.from(this.elements?.contactList?.querySelectorAll('.contact-item') || []);
            const row = rows.find(r => r.dataset.npcId === npcId);
            if (!row) return false;
            row.focus({ preventScroll: true });
            return true;
        } catch (e) { return false; }
    }

    /**
     * Replace an opted-in contact's preview with the line its thread would gain if
     * opened now (PhoneChatConversation.previewReopen). A dry run: the thread, the
     * unread count and the saved story are not touched. The row keeps its history
     * preview if the run adds nothing, fails, or the row or thread changed meanwhile.
     * @param {Object} npc - the NPC entry
     * @param {HTMLElement} contactItem - its row in the list
     * @returns {Promise<string|null>} the preview shown, or null
     */
    async refreshLivePreview(npc, contactItem) {
        const historyLength = this.npcManager.getConversationHistory(npc.id).length;
        const stateManager = typeof window !== 'undefined' ? window.npcConversationStateManager : null;
        const raw = await PhoneChatConversation.previewReopen(npc, this.npcManager, new InkEngine(`${npc.id}-preview`), {
            syncGlobals: story => {
                stateManager?.syncGlobalVariablesToStory?.(story);
                stateManager?.applyEngineVariables?.(npc.id, story, { channel: 'phone-chat' });
            }
        });
        if (!raw || !contactItem?.isConnected) return null;
        // The thread was opened (or texted) while the dry run ran: its own line stands
        if (this.npcManager.getConversationHistory(npc.id).length !== historyLength) return null;
        const el = contactItem.querySelector('.contact-last-message');
        if (!el) return null;
        const preview = this.previewText({ type: 'npc', text: raw }, npc);
        if (preview === null) return null;
        el.textContent = displayDashes(preview);
        el.classList.remove('missed');
        return preview;
    }

    /**
     * A message's text as the contact list previews it: the speaker prefix handled,
     * "You: " on the player's lines, cut to 40 characters. Null for narration.
     * @param {Object} message - { type, text }
     * @param {Object} npc - the contact
     * @returns {string|null}
     */
    previewText(message, npc) {
        const maxLength = 40;
        const line = displayPhoneLine(message.type, message.text, npc);
        if (line.type === 'narrator') return null;
        let previewText = line.type === 'player' ? `You: ${line.text}` : line.text;
        if (line.type === 'npc') {
            // As the thread draws it: no "voice:" marker, and another character's line under the
            // name the player may see (never a raw id, nor a shownName contact's name too early)
            previewText = previewText.trim().replace(/^voice:\s*/i, '');
            const other = this._shownOther(otherSpeaker(previewText, npc, this._knownSpeakerNames(), this._knownSpeakerIds()));
            if (other) previewText = `${other.name}: ${other.text}`;
        }
        return previewText.length > maxLength
            ? previewText.substring(0, maxLength) + '...'
            : previewText;
    }
    
    /**
     * Whether the row carries the "Call back" mark: a call to this contact is still owed, whatever its last
     * line says (after an early hang-up that line is "Incoming call, 0:09"). A mark, not a button: the row
     * opens the thread, whose header has the button.
     */
    _owesCallBack(npcId) {
        if (this.params?.disableClose || this.params?.ringerCall) return false;
        try { return window.phoneRinger?.owesCallBack?.(npcId) === true; } catch (e) { return false; }
    }

    /** This view offers Call back itself, so a "Missed call" toast over it goes (phone-ringer-dom seenOnPhone). */
    _seenOwed(what) {
        try { window.phoneRinger?.seenOnPhone?.(what); } catch (e) { /* cosmetic */ }
    }

    /**
     * Create a contact list item
     * @param {Object} npc - NPC data
     * @returns {HTMLElement} Contact item element
     */
    createContactItem(npc) {
        const history = this.npcManager.getConversationHistory(npc.id);
        // The preview is the last line that isn't narration ("Narrator: …" is no one's text)
        const isNarration = msg => displayPhoneLine(msg.type, msg.text, npc).type === 'narrator';
        let lastMessage = null;
        for (let i = history.length - 1; i >= 0; i--) {
            if (!isNarration(history[i])) { lastMessage = history[i]; break; }
        }
        // A missed call counts as unread, like a text (plan 2.6)
        const unreadCount = this.unreadCountFor(npc.id);
        const lastIsMissedCall = !!lastMessage && lastMessage.type === 'call' && lastMessage.callEvent === 'missed';
        const owesCallBack = this._owesCallBack(npc.id);
        
        const contactItem = document.createElement('div');
        contactItem.className = 'contact-item';
        contactItem.dataset.npcId = npc.id;
        // Keyboard-operable row: Tab reaches it, Enter or Space opens the thread through the
        // same click path as the mouse. Its name is its text, which starts with the contact name.
        contactItem.setAttribute('role', 'button');
        contactItem.tabIndex = 0;
        contactItem.addEventListener('keydown', (e) => {
            if (e.target !== contactItem || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            // A thread opened this way gives focus back to its row on Back
            this._kbOpen = true;
            try { contactItem.click(); } finally { this._kbOpen = false; }
        });
        contactItem.addEventListener('click', () => { this._threadByKeyboard = !!this._kbOpen; });
        
        // Format last message preview
        let lastMessagePreview = 'No messages yet';
        let lastMessageTime = '';
        
        if (lastMessage) {
            lastMessagePreview = this.previewText(lastMessage, npc);
            lastMessageTime = this.formatTimestamp(lastMessage.timestamp);
        }
        
        // Resolve avatar path to full URL if relative (portraitVariants may swap it). No face
        // while a shownName contact is still unnamed, as on a withheld ring.
        const avatar = this._nameHidden(npc) ? null : portraitFor(npc)?.avatar;
        let avatarSrc = avatar;
        if (avatar && !avatar.startsWith('/') && !avatar.startsWith('http')) {
            if (avatar.startsWith('assets/')) {
                avatarSrc = `/break_escape/${avatar}`;
            } else {
                avatarSrc = `${ASSETS_PATH}/${avatar}`;
            }
        }

        const nameId = `contact-name-${String(npc.id).replace(/[^A-Za-z0-9_-]/g, '_')}`;
        contactItem.innerHTML = `
            <div class="contact-avatar">
                ${avatar ? `<img src="${escHtml(avatarSrc)}" alt="">` : '<span aria-hidden="true">👤</span>'}
            </div>
            <div class="contact-info">
                <div class="contact-name" id="${nameId}">${escHtml(this._shownName(npc))}</div>
                ${npcDmFields(npc).handle ? `<div class="contact-handle" id="${nameId}-handle">${escHtml(npcDmFields(npc).handle)}</div>` : ''}
                <div class="contact-last-message${lastIsMissedCall ? ' missed' : ''}">${escHtml(displayDashes(lastMessagePreview))}</div>
            </div>
            <div class="contact-meta">
                ${unreadCount > 0 ? `<div class="unread-badge" id="${nameId}-unread">${unreadCount}<span class="contact-sr-only"> unread</span></div>` : ''}
                <div class="contact-time" id="${nameId}-time">${escHtml(lastMessageTime)}</div>
                ${owesCallBack ? `<div class="contact-callback" id="${nameId}-callback"><span aria-hidden="true">☎ </span>Call back<span class="contact-sr-only"> owed</span></div>` : ''}
            </div>
        `;
        // Name = the contact name alone (the row's ::before "// " is not part of it);
        // the preview and time are the description
        contactItem.querySelector('.contact-last-message')?.setAttribute('id', `${nameId}-preview`);
        contactItem.setAttribute('aria-labelledby', nameId);
        // The role=button children are presentational, so the handle and the unread count
        // must be named here to be heard: "preview time handle N unread"
        const described = [`${nameId}-preview`, `${nameId}-time`];
        if (contactItem.querySelector(`#${nameId}-handle`)) described.push(`${nameId}-handle`);
        if (unreadCount > 0) described.push(`${nameId}-unread`);
        if (owesCallBack) described.push(`${nameId}-callback`);
        contactItem.setAttribute('aria-describedby', described.join(' '));
        
        return contactItem;
    }
    
    /**
     * Show conversation view with specific NPC
     * @param {string} npcId - NPC identifier
     */
    showConversation(npcId) {
        this._refocusChoices = false;
        if (!npcId) {
            console.error('❌ No NPC ID provided');
            return;
        }
        
        const npc = this.npcManager.getNPC(npcId);
        if (!npc) {
            console.error(`❌ NPC not found: ${npcId}`);
            return;
        }
        
        // Torn down (the phone closed while a start was still awaiting): nothing to show
        if (!this.elements.contactListView || !this.elements.conversationView) {
            console.warn(`⚠️ Phone UI torn down; not showing conversation with ${npcId}`);
            return;
        }

        this.currentView = 'conversation';
        this.currentNPCId = npcId;
        this._seenOwed({ npcId });
        // Only a thread opened by a keyboard press on its row returns focus to that row on Back;
        // a bark or ring that opens a thread does not
        if (!this._kbOpen) this._threadByKeyboard = false;
        // The thread is cleared below and redrawn from the history once that loads; a text
        // that arrives in between is part of that draw (npc-barks _foldIntoOpenThread)
        this.historyDrawn = false;
        this.syncSkipHint();
        
        // Hide contact list, show conversation
        this.elements.contactListView.style.display = 'none';
        this.elements.conversationView.style.display = 'flex';
        this.elements.conversationView.setAttribute('role', 'region');
        this.elements.conversationView.setAttribute('aria-label', `Conversation with ${this._shownName(npc)}`);
        this._placeHeldCallStrip();
        
        // Update header with avatar
        this.updateHeader(this._shownName(npc), npc.id);
        this.refreshBackUnread();
        
        // Clear messages and choices
        this.elements.messagesContainer.innerHTML = '';
        this.elements.choicesContainer.innerHTML = '';
        this._syncCallLastLine?.();
        this._homeStubMenu = false;
        this._addPrunedNotice(npc.id);
        this._bottomPin?.pin(false);
        if (this.isCallMode) {
            this.elements.conversationView.classList.remove('call-has-choices', 'call-speaking-now');
            const caption = this.elements.conversationView.querySelector('#call-caption');
            if (caption) caption.textContent = callLabelFor(this.params, npc);
            this.setCallStatus('oncall');
            this.startCallTimer();
        }
        
        this.focusIntoPhone();
        console.log(`💬 Showing conversation with ${npc.displayName || npcId}`);
    }
    
    /**
     * The name the player sees for a contact now: its `shownName` until the story names it
     * (NPCManager.contactShownName), else displayName || id exactly as before.
     */
    _shownName(npc) {
        if (!npc) return '';
        const fn = this.npcManager?.contactShownName;
        return npc.shownName && typeof fn === 'function' ? fn.call(this.npcManager, npc) : (npc.displayName || npc.id);
    }

    /** True while a shownName contact is still unnamed: no face is drawn for it. */
    _nameHidden(npc) {
        const fn = this.npcManager?.contactNameHidden;
        return !!(npc && typeof fn === 'function' && fn.call(this.npcManager, npc));
    }

    /**
     * The story just named a shownName contact: rewrite the speaker names already drawn for them,
     * and, when the open thread is theirs, redraw its header and region label. A third party on a
     * call keeps the header. Called by NPCManager when `shownName.until` turns true.
     */
    refreshContactName(npcId) {
        if (this.currentView !== 'conversation') return;
        const npc = this.npcManager?.getNPC?.(npcId);
        if (!npc || !this.elements?.conversationView) return;
        const name = this._shownName(npc);
        for (const el of this.elements.messagesContainer?.querySelectorAll('[data-contact-id]') || []) {
            if (el.dataset.contactId !== npcId) continue;
            el.textContent = displayDashes(el.classList.contains('call-subtitle-speaker') ? `${name}:` : name);
        }
        const info = this.elements.conversationHeader?.querySelector('.conversation-info');
        const onTheLine = info?.dataset.onTheLine ? this._onTheLineState : null;
        if (onTheLine?.shownNameOf === npcId) onTheLine.name = name;
        if (this.currentNPCId === npcId) {
            this.elements.conversationView.setAttribute('aria-label', `Conversation with ${name}`);
            this.updateHeader(name, npcId);
        }
        if (onTheLine) this._applyCallHeaderState(onTheLine);
    }

    /**
     * One line at the top of a thread that has lost its oldest rows to the 150-row cap
     * (round-2 pick 13). Plain text, no call-mode subtitle view.
     */
    _addPrunedNotice(npcId) {
        if (this.isCallMode || !this.npcManager?.isPhoneThreadPruned?.(npcId)) return;
        const note = document.createElement('div');
        note.className = 'message-pruned-note';
        note.textContent = 'Earlier messages not kept';
        this.elements.messagesContainer.appendChild(note);
    }

    /**
     * Update the conversation header
     * @param {string} npcName - NPC display name
     * @param {string} npcId - NPC identifier
     */
    updateHeader(npcName, npcId) {
        // portraitVariants may swap the avatar (a knocked-out headshot, say). No face while a
        // shownName contact is still unnamed: the placeholder, as for a contact with no avatar.
        const contact = this.npcManager.getNPC(npcId);
        const npc = this._nameHidden(contact) ? null : portraitFor(contact);
        
        // Clear and rebuild header content
        const conversationInfo = this.elements.conversationHeader.querySelector('.conversation-info');
        if (conversationInfo) {
            conversationInfo.innerHTML = '';
            delete conversationInfo.dataset.onTheLine;
            
            // Add avatar if available
            if (npc?.avatar) {
                const avatarImg = document.createElement('img');
                // Resolve avatar path to full URL if relative
                let avatarSrc = npc.avatar;
                if (!avatarSrc.startsWith('/') && !avatarSrc.startsWith('http')) {
                    if (avatarSrc.startsWith('assets/')) {
                        avatarSrc = `/break_escape/${avatarSrc}`;
                    } else {
                        avatarSrc = `${ASSETS_PATH}/${avatarSrc}`;
                    }
                }
                avatarImg.src = avatarSrc;
                avatarImg.alt = npcName;
                avatarImg.className = 'conversation-avatar';
                conversationInfo.appendChild(avatarImg);
            } else {
                // Placeholder avatar
                const avatarPlaceholder = document.createElement('div');
                avatarPlaceholder.className = 'conversation-avatar-placeholder';
                avatarPlaceholder.textContent = '👤';
                conversationInfo.appendChild(avatarPlaceholder);
            }
            
            // Add name
            const nameSpan = document.createElement('span');
            nameSpan.className = 'npc-name';
            nameSpan.textContent = npcName;
            const { handle, profile } = npcDmFields(this.npcManager.getNPC(npcId));
            if (handle || profile) {
                // Name, handle and the profile link stack beside the avatar
                const block = document.createElement('div');
                block.className = 'npc-id-block';
                block.appendChild(nameSpan);
                if (handle) {
                    const handleEl = document.createElement('span');
                    handleEl.className = 'npc-handle';
                    handleEl.textContent = handle;
                    block.appendChild(handleEl);
                }
                // No profile link in a judged chat: leaving it would close the call
                if (profile && !this.params.pretextCallId) {
                    const link = document.createElement('button');
                    link.type = 'button';
                    link.className = 'npc-profile-link';
                    link.dataset.siteId = profile.siteId;
                    link.dataset.person = profile.person;
                    link.textContent = 'View profile';
                    block.appendChild(link);
                }
                conversationInfo.appendChild(block);
            } else {
                conversationInfo.appendChild(nameSpan);
            }
            
            // Update reference
            this.elements.npcName = nameSpan;
        } else {
            // Fallback to old method
            this.elements.npcName.textContent = npcName;
        }
        this.mountInfluenceBar(npcId);
        this.syncInfluence();
    }

    /** "Influence 2" beside the contact's name (influence-view.js). */
    syncInfluence() {
        syncInfluenceLabel(this.elements?.npcName, labelFor(gateContextFor(this.currentNPCId)));
    }

    /**
     * Influence bar and tells for a social contact (06 N4, P4-E).
     * Tells also land in the thread as render-only bubbles, not history.
     * A non-social contact mounts nothing.
     */
    _social() {
        if (!this._chatInfluence) {
            this._chatInfluence = new ChatInfluence({
                parent: () => this.elements?.conversationHeader || null,
                messages: () => this.elements?.messagesContainer || null,
                mount: 'phone-chat',
                place: 'end',
                onBand: (band) => {
                    const header = this.elements?.conversationHeader;
                    if (!header) return;
                    header.dataset.band = String(band);
                    const img = header.querySelector('.conversation-avatar');
                    if (!img) return;
                    // A third party's headshot never takes the caller's tint: keep it for the caller's return
                    if (header.querySelector('.conversation-info')?.dataset.onTheLine) img.dataset.callerBand = String(band);
                    else img.dataset.band = String(band);
                }
            });
        }
        return this._chatInfluence;
    }

    /** Influence changed while the chat is open (ui/influence-notice.js): the number, and "Ask about..." greyed or not. */
    refreshInfluence() {
        this.syncInfluence();
        this._gates = regate(this.elements?.choicesContainer, this._gatedTags, this.currentNPCId) || this._gates;
    }

    mountInfluenceBar(npcId) {
        // One influence on screen: a person with the number to spend shows that, never the older bar as well
        if (labelFor(gateContextFor(npcId))) return null;
        return this._social().mountBar(npcId);
    }
    mountPretext(opts) { return this._social().mountPretext(opts); }
    refreshPretext() { return this._social().refresh(); }
    socialHeaderState() { return this._chatInfluence ? this._chatInfluence.state() : null; }
    
    /**
     * Add a message bubble to the conversation
     * @param {string} type - Message type ('npc' or 'player')
     * @param {string} text - Message text
     * @param {boolean} scrollToBottom - Whether to auto-scroll
     * @param {Object} [message] - the history entry being shown (its timestamp and
     *   gameTime give the time on the bubble); omitted for a line arriving now
     */
    addMessage(type, text, scrollToBottom = true, message = null) {
        if (!text || text.trim() === '') {
            return Promise.resolve();
        }
        this.clearNoted();
        // Drawn without a scroll: history, already read (not a live arrival to hold on)
        if (!scrollToBottom && !this.isCallMode) this._bottomPin?.markRead?.();

        // A "You: …" line is the player's bubble, prefix stripped (U3); the contact's own
        // "Name:" prefix is dropped from its lines (also before any voice: transcript)
        const contact = this.currentNPCId ? this.npcManager?.getNPC(this.currentNPCId) : null;
        ({ type, text } = displayPhoneLine(type, text.trim(), contact));
        const trimmedText = text.trim();
        // Only the NPC's lines are voice messages: a player line is never voiced in their voice
        const isVoiceMessage = type === 'npc' && trimmedText.toLowerCase().startsWith('voice:');

        // A thread row is not something the caller said: a call screen that replays the
        // thread (a legacy voiced call) leaves rows out (A4 R1 m3)
        if (this.isCallMode && type === 'call') return Promise.resolve();
        if (this.isCallMode) return this._addCallSubtitle(type, trimmedText, contact, scrollToBottom);

        if (type === 'call') return this._addCallRow(message, trimmedText, scrollToBottom);

        if (this.isTerminalTheme && type === 'npc' && !isVoiceMessage) {
            return this._typewriterMessage(displayDashes(trimmedText), scrollToBottom);
        }

        if (type === 'narrator') {
            // Narration: centred, italic, muted; no bubble, tail, avatar, time or typeout
            const narration = document.createElement('div');
            narration.className = 'message-narration';
            narration.textContent = displayDashes(trimmedText);
            this.elements.messagesContainer.appendChild(narration);
            if (scrollToBottom) {
                this.scrollToBottom();
            }
            return Promise.resolve();
        }

        const messageBubble = document.createElement('div');
        messageBubble.className = `message-bubble ${type}`;

        if (isVoiceMessage) {
            // Extract transcript (remove "voice:" prefix)
            const transcript = trimmedText.substring(6).trim();
            
            // Create voice message display
            const voiceDisplay = document.createElement('div');
            voiceDisplay.className = 'voice-message-display';
            
            // Audio controls
            const audioControls = document.createElement('div');
            audioControls.className = 'audio-controls';
            audioControls.style.cursor = 'pointer';
            
            const playButton = document.createElement('div');
            playButton.className = 'play-button';
            const playIcon = document.createElement('img');
            playIcon.src = '/break_escape/assets/icons/play.png';
            playIcon.alt = 'Play';
            playIcon.className = 'icon';
            playButton.appendChild(playIcon);
            
            const audioSprite = document.createElement('img');
            audioSprite.src = '/break_escape/assets/mini-games/audio.png';
            audioSprite.alt = 'Audio';
            audioSprite.className = 'audio-sprite';
            
            audioControls.appendChild(playButton);
            audioControls.appendChild(audioSprite);
            
            // Add click handler to play/stop voice message
            audioControls.addEventListener('click', () => {
                this.playVoiceMessage(transcript, playButton);
            });
            
            // Transcript
            const transcriptDiv = document.createElement('div');
            transcriptDiv.className = 'transcript';
            // The transcript is ink text: plain text after the label
            const transcriptLabel = document.createElement('span');
            transcriptLabel.className = 'mg-field-label';
            transcriptLabel.textContent = 'Transcript:';
            transcriptDiv.append(transcriptLabel, document.createElement('br'), displayDashes(transcript));
            
            voiceDisplay.appendChild(audioControls);
            voiceDisplay.appendChild(transcriptDiv);
            messageBubble.appendChild(voiceDisplay);
            
            console.log(`🎤 Added voice message: ${transcript.substring(0, 30)}...`);
        } else {
            // Regular text message
            const messageText = document.createElement('div');
            messageText.className = 'message-text';
            // Another character's line in this thread ("Name: …") gets their name over
            // the bubble, prefix dropped, instead of reading as the contact's own (F14)
            let bodyText = trimmedText;
            const other = type === 'npc' ? this._shownOther(otherSpeaker(trimmedText, contact, this._knownSpeakerNames(), this._knownSpeakerIds())) : null;
            if (other) {
                const sender = document.createElement('div');
                sender.className = 'message-sender';
                if (other.shownNameOf) sender.dataset.contactId = other.shownNameOf;
                sender.textContent = displayDashes(other.name);
                messageBubble.appendChild(sender);
                messageBubble.classList.add('other-speaker');
                bodyText = other.text;
            }
            // Terminal theme adds its own "> " prompt in CSS; skip it when the line already starts with one
            if (/^\s*>/.test(bodyText)) messageText.classList.add('has-own-prompt');
            messageText.textContent = displayDashes(bodyText);
            
            messageBubble.appendChild(messageText);
            
            console.log(`💬 Added ${type} message: ${trimmedText.substring(0, 30)}...`);
        }
        
        // Add timestamp, but only an in-world one. A scenario with a gameClock stamps each
        // bubble with the game time it arrived at. Without one the only time to show would be
        // the player's real clock ("12:29" in a mission set at night), so the bubble carries no
        // time and the thread's order is the only time cue (F18 item 5).
        if (typeof window !== 'undefined' && window.gameClock?.configured) {
            const messageTime = document.createElement('div');
            messageTime.className = 'message-time';
            messageTime.textContent = message ? messageClockText(message) : this.getCurrentTime();
            messageBubble.appendChild(messageTime);
        }
        
        this.elements.messagesContainer.appendChild(messageBubble);
        
        if (scrollToBottom) {
            // The player's own line ends any hold and starts a new turn
            this.scrollToBottom(true, type === 'player' ? 'reply' : null);
        }

        return Promise.resolve();
    }

    /**
     * An otherSpeaker() result as the player may see it: a speaker prefix written with a shownName
     * contact's real name is labelled with the shown name until the story names them. The id is
     * carried so the call header still finds them.
     */
    _shownOther(other) {
        if (!other) return other;
        let npc = other.id ? this.npcManager?.getNPC?.(other.id) : null;
        if (!npc) {
            const want = String(other.name || '').toLowerCase();
            const same = Array.from(this.npcManager?.npcs?.values?.() || [])
                .filter(n => String(n?.displayName || '').trim().toLowerCase() === want);
            npc = same.find(n => n.shownName) || null;
        }
        return npc?.shownName ? { ...other, id: npc.id, shownNameOf: npc.id, name: this._shownName(npc) } : other;
    }

    /** Display names of every registered character, for otherSpeaker(). */
    _knownSpeakerNames() {
        const npcs = this.npcManager?.npcs;
        if (!npcs || typeof npcs.values !== 'function') return [];
        return Array.from(npcs.values()).map(n => n?.displayName).filter(Boolean);
    }

    /** Registered id -> display name of every character, for otherSpeaker() id prefixes (plan 2.10). */
    _knownSpeakerIds() {
        const npcs = this.npcManager?.npcs;
        const ids = new Map();
        if (!npcs || typeof npcs.values !== 'function') return ids;
        // The value is the name drawn over the line: a shownName contact's shown name while unnamed
        for (const n of npcs.values()) if (n?.id) ids.set(n.id, this._shownName(n));
        return ids;
    }

    /** True while a terminal line is typing out (or in its closing blink). */
    isTypewriting() {
        return typeof this._typewriterFinish === 'function';
    }

    /** A wait between story lines is running (set by the minigame's pace timer). */
    setPaceActive(on) {
        this._paceActive = !!on;
        this.syncSkipHint();
    }

    /** A panel over the thread (the pretext debrief) is up or gone: the hint hides while it is. */
    setOverlayOpen(on) {
        this._overlayOpen = !!on;
        this.syncSkipHint();
    }

    /** A reply set is on screen. */
    _choicesUp() {
        return !!this.elements?.choicesContainer?.querySelector?.('.choice-button');
    }

    /**
     * Sync the Skip slot and the terminal's "Your reply options follow" pill. The Skip button shows from a
     * batch's start to its end and while a line types, a wait runs or a clip plays (an outcome line can play
     * with the replies up). The slot empties, but stays, on the contact list, under an overlay panel or an
     * incoming call's card, and while a call that ended itself holds (a press there hangs up instead).
     */
    syncSkipHint() {
        const playing = this.isTypewriting() || !!this._paceActive || !!this._clipPlaying;
        const open = this.currentView === 'conversation' && !this._hangUpHint && !this._overlayOpen
            && !this.incomingCallCoversThread();
        this._syncSkipSlot(open && (playing || !!this._skipBatchOn));
        const hint = this.container?.querySelector?.('#phone-skip-hint');
        if (!hint) return;
        const cue = hint.querySelector('.phone-skip-hint-cue');
        hint.hidden = !(this.isTerminalTheme && open && !this._choicesUp() && cue && !cue.hidden && playing);
    }

    /** Fill or empty the Skip slot and set its label from the skip state. */
    _syncSkipSlot(show) {
        const slot = this.container?.querySelector?.('#phone-skip-slot');
        if (!slot) return;
        slot.classList.toggle('phone-skip-slot--empty', !show);
        const btn = slot.querySelector('.phone-skip-button');
        if (!btn) return;
        if (!show) btn.classList.remove('phone-skip-nudge');
        // Next press skips everything: a voiced call's second press, or a terminal press in a wait
        const all = !!this._voiceHintAgain || (this.isTerminalTheme && !!this._paceActive && !this.isTypewriting());
        const text = all ? SKIP_ALL_LABEL : SKIP_LABEL;
        const label = btn.querySelector('.phone-skip-label');
        if (label && label.textContent !== text) label.textContent = text;
        btn.setAttribute('aria-label', SKIP_ARIA[text]);
    }

    /**
     * One skip press counted on a voiced call (on) or the batch over / skip-all engaged (off): the next
     * press skips all the lines left, so the Skip button reads "Skip all" until then.
     */
    setVoiceSkipHint(on) {
        this._voiceHintAgain = !!on;
        this.syncSkipHint();
    }

    /**
     * A call that ended itself (#exit_conversation) holds its last line open: say that a tap or key
     * hangs up now, in place of the skip hints. Any look (call screen, terminal, thread). Same pixel
     * style as the voice skip hint. Text goes in with textContent; off removes the element.
     */
    setHangUpHint(on) {
        this._hangUpHint = !!on;
        const host = this.container?.querySelector?.('.phone-screen') || this.container;
        let hint = host?.querySelector?.('.phone-hangup-hint') || null;
        if (on && host) {
            if (!hint) {
                hint = document.createElement('div');
                hint.className = 'phone-voice-skip-hint phone-hangup-hint';
                hint.setAttribute('aria-hidden', 'true');
                host.appendChild(hint);
            }
            hint.textContent = hangUpHintText();
            hint.hidden = false;
        } else if (hint) {
            hint.remove();
        }
        this.syncSkipHint();
    }

    /** Finish the line being typed at once. Returns true if there was one. */
    skipTypewriter() {
        if (!this.isTypewriting()) return false;
        this._typewriterFinish();
        return true;
    }

    /** Characters in the batch about to type (0 clears), so the whole block shares one time budget. */
    setBlockChars(n, pauseMs = 0) {
        this._blockChars = Number(n) || 0;
        // Only the terminal types lines out (not a call screen), so only it shares a time budget;
        // under reduced motion the lines appear whole, so the pauses get the whole budget
        const terminal = this.isTerminalTheme && !this.isCallMode;
        this._pauseScale = this._blockChars && terminal
            ? batchPauseScale(this._blockChars, pauseMs, !prefersReducedMotion()) : 1;
    }

    /** A pause (typing indicator, gap between lines) shortened so the batch fits its total budget. */
    scalePause(ms) {
        return Math.round(ms * (this._pauseScale ?? 1));
    }

    /** Show the "reply options follow" cue only when choices will come after the lines. */
    setRepliesExpected(on) {
        const cue = this.container?.querySelector?.('.phone-skip-hint-cue');
        if (cue) cue.hidden = !on;
        this.syncSkipHint();
    }

    /**
     * A clip for the line now typing has started and runs `clipMs`: type the rest of the line to
     * end about when the clip does, so the words land as they are spoken. Never faster than 10 ms
     * a character or slower than 120 (a long clip with a short line ends its typing early rather
     * than crawl). Does nothing when no line is typing (reduced motion, already finished).
     */
    paceTypeout(clipMs) {
        if (typeof this._typewriterRepace === 'function') this._typewriterRepace(Number(clipMs) || 0);
    }

    /** While on, terminal lines appear whole (the remaining queued lines after a second skip). */
    setInstantType(on) {
        this._instantType = !!on;
    }

    _typewriterMessage(text, scrollToBottom) {
        const CHAR_DELAY = typewriterCharDelay(this._blockChars || text.length);
        const BLINK_DURATION = this.scalePause(TERMINAL_BLINK_MS);

        const messageBubble = document.createElement('div');
        messageBubble.className = 'message-bubble npc';

        const messageText = document.createElement('span');
        messageText.className = 'message-text terminal-typing';
        if (/^\s*>/.test(text)) messageText.classList.add('has-own-prompt');

        const cursor = document.createElement('span');
        cursor.className = 'terminal-cursor';
        cursor.textContent = '█';

        messageBubble.appendChild(messageText);
        messageBubble.appendChild(cursor);
        this.elements.messagesContainer.appendChild(messageBubble);

        const chars = [...text];
        let i = 0;
        let cancelled = false;
        let charDelay = CHAR_DELAY;
        let anchorAt = 0;     // typing runs i = anchorI + elapsed / charDelay from here
        let anchorI = 0;

        return new Promise(resolve => {
            const cancel = () => {
                cancelled = true;
                if (this._typewriterFinish === finish) this._typewriterFinish = null;
                if (this._typewriterCancel === cancel) this._typewriterCancel = null;
                if (this._typewriterRepace === repace) this._typewriterRepace = null;
                this.syncSkipHint();
                // false when the close cut the line off before its last character; true once it
                // was all on screen (the closing blink), which counts as read
                resolve(i >= chars.length);
            };
            this._typewriterCancel = cancel;
            const repace = (clipMs) => {
                if (cancelled || !(clipMs > 0) || i >= chars.length) return;
                charDelay = Math.max(10, Math.min(120, Math.floor(clipMs * 0.92 / (chars.length - i))));
                anchorAt = Date.now();
                anchorI = i;
            };
            this._typewriterRepace = repace;
            // Skip: the rest of the line appears at once, the cursor goes, and the line
            // resolves now. Text only: a voiced line's audio is a separate step that
            // starts after this promise resolves, so a skip never touches it.
            const finish = () => {
                if (cancelled) return;
                cancelled = true;
                if (this._typewriterFinish === finish) this._typewriterFinish = null;
                if (this._typewriterRepace === repace) this._typewriterRepace = null;
                this.syncSkipHint();
                messageText.textContent = text;
                messageText.classList.remove('terminal-typing');
                cursor.remove();
                if (scrollToBottom) this.scrollToBottom(false, 'live');
                resolve();
            };
            this._typewriterFinish = finish;
            this.syncSkipHint();
            // Reduced motion: lines appear whole (no character-by-character typing)
            if (this._instantType || prefersReducedMotion()) { finish(); return; }

            // Timers run late (nested timeouts, a busy frame), so type by elapsed time: the line
            // takes chars x CHAR_DELAY however late each tick is, and the batch keeps its budget
            anchorAt = Date.now();
            const tick = () => {
                if (cancelled) return;
                if (i < chars.length) {
                    const due = Math.max(i + 1, anchorI + Math.floor((Date.now() - anchorAt) / charDelay));
                    const upTo = Math.min(chars.length, due);
                    messageText.textContent += chars.slice(i, upTo).join('');
                    i = upTo;
                    if (scrollToBottom) this.scrollToBottom(false, 'live');
                    setTimeout(tick, charDelay);
                } else {
                    if (this._typewriterRepace === repace) this._typewriterRepace = null;
                    messageText.classList.remove('terminal-typing');
                    cursor.classList.add('blink');
                    setTimeout(() => {
                        if (cancelled) return;
                        if (this._typewriterFinish === finish) this._typewriterFinish = null;
                        this.syncSkipHint();
                        cursor.remove();
                        resolve();
                    }, BLINK_DURATION);
                }
            };
            setTimeout(tick, CHAR_DELAY);
        });
    }

    /**
     * A call row (plan 2.6): "Missed call", "Incoming call, 1:24" and the like. Centred and muted
     * like narration, with a phone glyph; plain text only, never voiced or barked.
     */
    _addCallRow(message, text, scrollToBottom) {
        const row = document.createElement('div');
        const event = message && typeof message.callEvent === 'string' ? message.callEvent : '';
        row.className = `message-call-row${event === 'missed' ? ' missed' : ''}`;
        if (event) row.dataset.callEvent = event;
        const glyph = document.createElement('span');
        glyph.className = 'call-row-glyph';
        glyph.setAttribute('aria-hidden', 'true');
        glyph.textContent = '\u260E';
        const label = document.createElement('span');
        label.className = 'call-row-text';
        label.textContent = displayDashes(text);
        row.append(glyph, label);
        this.elements.messagesContainer.appendChild(row);
        if (event === 'missed') this.refreshRowCallBack();
        if (scrollToBottom) this.scrollToBottom();
        return Promise.resolve();
    }

    /** Resolves when the first-open terminal typeout (addMessages) has ended; at once when none runs. */
    openingDone() {
        return this._openingRun || Promise.resolve();
    }

    /**
     * The thread was left (Back) while the first-open typeout runs: cut the line off where it is
     * (a cut-off line is not counted as typed) and let go of the run, so the next contact's lines
     * never wait for this one. The run itself ends on its caller's shouldStop().
     */
    cancelOpening() {
        if (typeof this._typewriterCancel === 'function') this._typewriterCancel();
        this._openingRun = null;
    }

    /**
     * A choice was made while the first-open typeout still runs: the rest of the opening appears
     * at once instead of typing, and the line now typing is finished. The caller stops the clip.
     * Nothing is dropped, and the reply types only after openingDone().
     * @returns {boolean} true when an opening was running
     */
    fastForwardOpening() {
        if (!this._openingRun) return false;
        this._openingFast = true;
        if (typeof this._typewriterFinish === 'function') this._typewriterFinish();
        return true;
    }

    /**
     * Add multiple messages at once (for loading history)
     * @param {Array} messages - Array of message objects
     * @param {Object} [opts]
     * @param {Object} [opts.openAt] - the entry to open the thread on (the first unread one);
     *   without it the thread opens on its last bubble
     */
    addMessages(messages, opts = {}) {
        if (!messages || messages.length === 0) {
            return;
        }

        const savedTheme = this.isTerminalTheme;

        // A terminal contact's preloaded first open types its lines out in order, like
        // live terminal output, instead of the instant history dump. Only on first open
        // (opts.typeTerminalOpening) and only for a terminal theme; everything else keeps
        // the instant draw below. The caller does not await it, so the choices and the rest of
        // openConversation appear as usual while it types; whatever types or speaks next in the
        // thread waits on openingDone() (one typewriter and one voice at a time), and a choice
        // taken meanwhile calls fastForwardOpening(): the rest appears at once, unspoken.
        //   opts.speakLine(msg)   voices the line beside its typeout; never rejects
        //   opts.onLineTyped(msg) the row is on screen (the caller marks it read)
        //   opts.shouldStop()     the thread was closed or swapped: stop, leaving the rest untyped
        if (opts.typeTerminalOpening && savedTheme) {
            const shouldStop = typeof opts.shouldStop === 'function' ? opts.shouldStop : () => false;
            this._openingFast = false;
            const run = (async () => {
                for (const msg of messages) {
                    if (shouldStop()) return;
                    let clip = null, typed;
                    if (this._openingFast) {
                        // A choice was made: finish the opening at once, no typeout and no clip
                        this.isTerminalTheme = false;
                        try { this.addMessage(msg.type, msg.text, true, msg); } finally { this.isTerminalTheme = savedTheme; }
                    } else {
                        // A speaking terminal voices the line as it types; the next line waits for both
                        typed = this.addMessage(msg.type, msg.text, true, msg);
                        clip = opts.speakLine ? opts.speakLine(msg) : null;
                        typed = await typed;
                    }
                    // A close that lands after the line was all on screen still counts it heard; one that
                    // cut the typeout off (typed === false) leaves it unread to replay on reopen
                    if (shouldStop()) {
                        if (typed !== false) opts.onLineTyped?.(msg);
                        return;
                    }
                    opts.onLineTyped?.(msg);
                    await clip;
                }
                this.scrollToBottom();
            })().catch(e => console.warn('⚠️ terminal opening failed:', e?.message));
            const tracked = run.finally(() => { if (this._openingRun === tracked) this._openingRun = null; });
            this._openingRun = tracked;
            console.log(`💬 Typing out ${messages.length} preloaded terminal opening line(s)`);
            return;
        }

        this.isTerminalTheme = false;
        let openRow = null;
        messages.forEach(msg => {
            this.addMessage(msg.type, msg.text, false, msg);
            if (opts.openAt && msg === opts.openAt) openRow = this.elements.messagesContainer.lastElementChild;
        });
        this.isTerminalTheme = savedTheme;

        if (openRow && this._bottomPin?.openAt) this._bottomPin.openAt(openRow);
        else this.scrollToBottom();
        console.log(`💬 Added ${messages.length} messages from history`);
    }
    
    /**
     * Clear all messages from the conversation
     */
    clearMessages() {
        this.elements.messagesContainer.innerHTML = '';
        this.elements.threadMoreCue?.classList.remove('visible');
        console.log('🗑️ Cleared all messages');
    }
    
    /**
     * The "Noted as hearsay" row (ask-chat.js): under the answer, in the thread's column, until the next message.
     * Not a message: it never enters the history, so a reopened thread does not have it.
     */
    showNoted(row) {
        this.clearNoted();
        const thread = this.elements?.messagesContainer;
        if (!thread) return;
        thread.appendChild(row);
        this._noted = row;
        this.scrollToBottom(true, 'live');
    }

    clearNoted() {
        this._noted?.remove();
        this._noted = null;
    }

    /**
     * Add choice buttons to the conversation
     * @param {Array} choices - Array of choice objects from Ink
     */
    addChoices(choices) {
        if (!choices || choices.length === 0) {
            this.clearChoices();
            return;
        }
        // Header left as is: it follows the last line on screen (a third party keeps
        // "(on the line)"); the replies still go to the caller's conversation.
        if (this.isCallMode) this.elements.conversationView?.classList.add('call-has-choices');

        const box = this.elements.choicesContainer;
        // Honour the hand-off only while focus has not gone anywhere else since the pick
        const active = typeof document !== 'undefined' ? document.activeElement : null;
        const focusFree = !active || active === document.body || box.contains(active);
        const refocus = this._refocusChoices && focusFree;
        this._refocusChoices = false;
        this.elements.choicesContainer.innerHTML = '';
        // Any render ends an open Ask about level (ask-chat.js reads the mark)
        delete this.elements.choicesContainer.dataset.askMenu;
        this._gates = [];
        this._gatedTags = null;
        this._homeStubMenu = false;   // the minigame sets it again once it has checked the new menu

        // A `#kind:<name>` tag inside a choice's brackets puts a kind icon beside it (choice-kinds.js);
        // a menu with no tagged choice renders exactly as before
        const withKinds = menuHasKinds(choices);
        // `#ask_about` and `#needs:` choices are greyed or hidden (choice-gate.js); a menu with neither renders as before
        const gateCtx = choicesNeedGate(choices) ? gateContextFor(this.currentNPCId) : undefined;
        this._gatedTags = gateCtx !== undefined ? choices.map((c) => c.tags) : null;
        choices.forEach((choice, index) => {
            const choiceButton = document.createElement('button');
            choiceButton.className = 'choice-button';
            choiceButton.dataset.index = index;
            // Number prefix for choices 1-9, as person-chat shows (keys 1-9 pick them)
            // The plain text is kept for the player's message bubble
            choiceButton.dataset.text = displayDashes(choice.text);
            const text = numberedChoiceText(choiceButton.dataset.text, index);
            if (withKinds) fillKindButton(choiceButton, text, choice.tags);
            else choiceButton.textContent = text;
            if (gateCtx !== undefined) {
                this._gates[index] = gateOf(choice.tags, gateCtx);
                applyGate(choiceButton, this._gates[index]);
            }
            // An Ask about row (ask-menu.js) brings its own: greyed when it costs more influence than is held, else its cost
            if (choice.gate) applyGate(choiceButton, choice.gate);
            else if (choice.cost) applyCost(choiceButton, choice.cost);
            
            this.elements.choicesContainer.appendChild(choiceButton);
        });

        // A new reply set starts at the top: the old set may have been scrolled to its last
        // reply, which would hide replies 1-3 and the "more choices" cue (call mode, short screens).
        // Reset after the buttons are in: Chromium restores the old offset on the emptied box
        // once content comes back, so a reset before the append is undone (live, 844x390)
        box.scrollTop = 0;
        // A labelled group, so a keyboard player lands on the set, not on a reply: a late Space or Enter
        // meant for Skip picks nothing (number keys pick, Tab reaches reply 1)
        box.setAttribute('role', 'group');
        box.setAttribute('aria-label', `Replies, ${choices.length}`);
        if (refocus) {
            box.tabIndex = -1;
            box.focus({ preventScroll: true });
        }
        // Notepad and Casebook (either look) go live now the choices are on screen
        this.syncPanelButtons();

        // Sideways call: the CSS needs the last line's height
        this._syncCallLastLine?.();

        // A thread just opened on its first unread message stays there while its replies fill in
        if (this._bottomPin?.settle) this._bottomPin.settle();
        else this.scrollToBottom();
        this.updateChoicesScrollCue();
        this.syncInfluence();
        this.syncSkipHint();
        // Measure again once the buttons have laid out
        if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(() => this.updateChoicesScrollCue());
        }
        console.log(`🔘 Added ${choices.length} choices`);
    }
    
    /**
     * --call-last-line-h on the conversation view: the height the call thread needs to show its last
     * line whole (the line, a tell trailing it, the thread's padding and borders). Set while a call's replies are
     * on screen, removed otherwise; the sideways-phone CSS reads it before giving the replies more room.
     */
    _syncCallLastLine() {
        const view = this.elements?.conversationView;
        const thread = this.elements?.messagesContainer;
        if (!this.isCallMode || !view?.style?.setProperty || !thread) return;
        const lines = thread.querySelectorAll('.call-subtitle');
        const line = lines[lines.length - 1];
        if (!line?.getBoundingClientRect().height || !this.elements.choicesContainer?.querySelector('.choice-button')) {
            view.style.removeProperty('--call-last-line-h');
            return;
        }
        let height = line.getBoundingClientRect().height;
        const tail = thread.lastElementChild;
        if (tail?.classList.contains('pretext-tell') || tail?.classList.contains('ask-noted')) height += tail.getBoundingClientRect().height;
        const style = getComputedStyle(thread);
        for (const edge of [style.paddingTop, style.paddingBottom, style.borderTopWidth, style.borderBottomWidth]) {
            height += parseFloat(edge) || 0;
        }
        // No scroll here: the thread's size observer re-pins it, and leaves a reader who scrolled up
        view.style.setProperty('--call-last-line-h', `${Math.ceil(height)}px`);
    }

    /**
     * Tab from the reply group goes to reply 1. The group is tabindex -1, so the minigame's focus trap
     * does not know where it sits and would start again at the panel's first control ("End call" in a
     * call). The trap listens on document in the capture phase; this runs before it, on window, and
     * only while the group itself has focus. Shift+Tab stays with the trap.
     */
    _watchReplyGroupTab(box) {
        if (!box || typeof window === 'undefined') return;
        const stop = () => window.removeEventListener('keydown', onKey, true);
        const onKey = (e) => {
            if (document.activeElement !== box) { stop(); return; }   // the box went without a blur
            if (e.key !== 'Tab' || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented) return;
            const first = box.querySelector('.choice-button');
            if (!first) return;
            e.preventDefault();
            first.focus();
        };
        box.addEventListener('focus', () => window.addEventListener('keydown', onKey, true));
        box.addEventListener('blur', stop);
    }

    /**
     * Show the "more choices" cue only while choices are hidden below the fold
     */
    updateChoicesScrollCue() {
        const box = this.elements?.choicesContainer;
        const cue = this.elements?.choicesMoreCue;
        if (!box || !cue) return;
        // Measure with the cue's row out of the layout. While it shows it takes height from the
        // list (the list can shrink to make room), so the list overflowed only because the cue was
        // there and the cue never went away. Class changes here are synchronous: no paint between.
        const wasVisible = cue.classList.contains?.('visible') === true;
        if (wasVisible) cue.classList.remove('visible');
        const overflows = hasHiddenChoicesBelow(box);
        if (overflows || wasVisible) cue.classList.toggle('visible', overflows);
    }

    /**
     * Clear all choice buttons
     */
    /** The gate of the reply at `i` in the last rendered set: null, {askAbout}, {hidden} or {reason}. */
    choiceGateAt(i) {
        return (this._gates && this._gates[i]) || null;
    }

    showAskLeft(text) {
        return showAskLeft(this.elements?.choicesContainer, text);
    }

    /** One nudge line just under the bubbles, above the replies (a greyed reply's reason); '' removes it. */
    showChoiceNudge(text) {
        const box = this.elements?.choicesContainer;
        if (!box) return null;
        const p = showNudge(box, text);
        // under an Ask about level's cost line the nudge stays at the foot, so no reply moves
        if (p && box.firstChild !== p && !box.querySelector(':scope > p.ask-left')) box.insertBefore(p, box.firstChild);
        return p;
    }

    clearChoices() {
        // A reply picked from the keyboard leaves focus on a button that is about to go (or on the
        // reply group itself): remember it so the next reply set's group takes focus, not BODY
        const box = this.elements.choicesContainer;
        // (keyboard picks only: a mouse pick keeps today's behaviour, where Space/Enter skip the typewriter)
        const active = typeof document !== 'undefined' ? document.activeElement : null;
        if (box && active && box.contains(active)) {
            let keyboard = false;
            try { keyboard = active.matches(':focus-visible'); } catch { keyboard = false; }
            this._refocusChoices = keyboard;
        }
        this.elements.choicesContainer.innerHTML = '';
        delete this.elements.choicesContainer.dataset.askMenu;
        this._homeStubMenu = false;
        this.elements.choicesMoreCue?.classList.remove('visible');
        if (this.isCallMode) this.elements.conversationView?.classList.remove('call-has-choices');
        this._syncCallLastLine?.();
        this.syncPanelButtons();
        this.syncSkipHint();
    }
    
    /**
     * Show typing indicator (NPC is "typing")
     */
    showTypingIndicator() {
        // The phone can be torn down under a typeout: a tag on the chosen line
        // (start_debrief_cutscene) closes it before the reply is typed (m06 N-6-1)
        const el = this.elements?.typingIndicator;
        if (!el) return;
        el.style.display = 'flex';
        this.scrollToBottom();
    }
    
    /**
     * Hide typing indicator
     */
    hideTypingIndicator() {
        const el = this.elements?.typingIndicator;
        if (el) el.style.display = 'none';
    }
    
    /** Lines the player hasn't reached are below the fold: "▼ new" is showing. */
    hasUnseenLines() {
        return !!this.elements?.threadMoreCue?.classList?.contains('visible');
    }

    /**
     * Scroll messages container to bottom
     * @param {boolean} smooth - Whether to use smooth scrolling
     * @param {string} [how] - 'reply': the player's line, the end and a new turn;
     *   'live': the last row is typing out, so it stays in view
     */
    scrollToBottom(smooth = true, how = null) {
        const container = this.elements?.messagesContainer;
        if (!container) return;
        if (this._bottomPin) {
            // A call or a voiced thread follows the voice to its last line, as before. A chat
            // holds a tall arrival at its start (follow); a typing line is never held above.
            if (this.isCallMode || this.params?.voiced === true || !this._bottomPin.follow) this._bottomPin.pin(smooth);
            else if (how === 'reply') this._bottomPin.pin(smooth, { follow: true });
            else this._bottomPin.follow(smooth, { live: how === 'live' });
            return;
        }
        container.scrollTo({
            top: container.scrollHeight,
            behavior: smooth ? 'smooth' : 'auto'
        });
    }
    
    /**
     * Get current time as formatted string
     * @returns {string} Time in HH:MM format
     */
    getCurrentTime() {
        // Game time when the scenario has an in-game clock, else the wall clock (h:mm)
        return messageClockText(null);
    }
    
    /**
     * Format timestamp into human-readable string
     * @param {number} timestamp - Unix timestamp in milliseconds
     * @returns {string} Formatted time string
     */
    formatTimestamp(timestamp) {
        if (!timestamp) return '';
        
        const now = Date.now();
        const diff = now - timestamp;
        
        // Less than 1 minute
        if (diff < 60000) {
            return 'Just now';
        }
        
        // Less than 1 hour
        if (diff < 3600000) {
            const minutes = Math.floor(diff / 60000);
            return `${minutes}m`;
        }
        
        // Less than 24 hours
        if (diff < 86400000) {
            const hours = Math.floor(diff / 3600000);
            return `${hours}h`;
        }
        
        // More than 24 hours - show time
        const date = new Date(timestamp);
        const hours = date.getHours();
        const minutes = date.getMinutes();
        const displayHours = hours % 12 || 12;
        const displayMinutes = minutes < 10 ? `0${minutes}` : minutes;
        
        return `${displayHours}:${displayMinutes}`;
    }
    
    /**
     * Show a temporary message/notification
     * @param {string} message - Message to display
     * @param {string} type - Type ('info', 'success', 'error')
     * @param {number} duration - Duration in milliseconds
     */
    showNotification(message, type = 'info', duration = 2000) {
        const notification = document.createElement('div');
        notification.className = `phone-notification ${type}`;
        notification.textContent = message;
        // C-PH1: show the toast inside the phone screen, not as raw text on the backdrop below
        // the phone. Fall back to the container only if the screen is not rendered yet.
        const host = this.container.querySelector('.phone-screen') || this.container;
        // In a conversation the replies fill the bottom of the screen, often just after the notice
        // appears, so it goes at the top of the messages instead (m09: it covered the only reply).
        const messages = this.elements?.messagesContainer?.getBoundingClientRect?.();
        if (this.currentView === 'conversation' && messages?.height > 0) {
            const box = host.getBoundingClientRect();
            notification.style.top = `${Math.round(messages.top - box.top + 8)}px`;
            notification.style.bottom = 'auto';
        }
        host.appendChild(notification);
        
        setTimeout(() => {
            notification.classList.add('fade-out');
            setTimeout(() => {
                notification.remove();
            }, 300);
        }, duration);
    }
    
    /**
     * Get the current view
     * @returns {string} Current view ('contact-list' or 'conversation')
     */
    getCurrentView() {
        return this.currentView;
    }
    
    /**
     * Get the current NPC ID
     * @returns {string|null} Current NPC ID or null
     */
    getCurrentNPCId() {
        return this.currentNPCId;
    }
    
    /**
     * Cleanup and remove UI
     */
    /**
     * Row 10 (phone calls plan 2.4): an incoming call rings inside the phone, as a panel over its
     * content with the caller's avatar, name, caption and Answer / Decline buttons.
     * @param {{npcId, name, caption, avatar, withheld, forced, connecting, menuHold, typingOnly, onAnswer, onDecline, onHangUp}} view
     */
    showIncomingCall(view) {
        this.hideIncomingCall();
        const host = this.container.querySelector('.phone-screen') || this.container;
        const panel = document.createElement('div');
        panel.dataset.npcId = view.npcId || '';
        // Answered and held for a menu on another contact: a slim strip, thread still usable.
        if (view.menuHold) {
            panel.className = 'phone-incoming-call phone-incoming-call-held';
            panel.setAttribute('role', 'status');
            panel.setAttribute('aria-label', `${view.name} is on the line`);
            const line = document.createElement('div');
            line.className = 'phone-incoming-call-held-text';
            const then = view.typingOnly ? 'The call opens when this message ends.'
                : 'Pick a reply, or wait, and the call opens.';
            line.textContent = `${view.name || 'Caller'} is on the line. ${then}`;
            panel.appendChild(line);
            if (view.onHangUp) {
                const hang = document.createElement('button');
                hang.type = 'button';
                hang.className = 'phone-incoming-call-decline';
                hang.textContent = 'Hang up';
                hang.setAttribute('aria-label', 'Hang up');
                hang.addEventListener('click', () => view.onHangUp());
                panel.appendChild(hang);
            }
            this._incomingCallPanel = panel;
            this._placeHeldCallStrip();
            return;
        }
        panel.className = 'phone-incoming-call';
        panel.setAttribute('role', 'alertdialog');
        panel.setAttribute('aria-label', `Incoming call from ${view.name}`);
        const avatar = document.createElement('div');
        avatar.className = 'phone-incoming-call-avatar';
        if (view.avatar) {
            const img = document.createElement('img');
            img.alt = '';
            img.src = view.avatar;
            avatar.appendChild(img);
        } else {
            avatar.textContent = '\u260E';   // a plain handset glyph
        }
        panel.appendChild(avatar);
        const name = document.createElement('div');
        name.className = 'phone-incoming-call-name';
        name.textContent = view.name || '';
        panel.appendChild(name);
        if (view.caption) {
            const caption = document.createElement('div');
            caption.className = 'phone-incoming-call-caption';
            caption.textContent = view.caption;
            panel.appendChild(caption);
        }
        const status = document.createElement('div');
        status.className = 'phone-incoming-call-status';
        status.textContent = view.connecting ? 'Connecting\u2026' : 'Incoming call';
        panel.appendChild(status);
        const buttons = document.createElement('div');
        buttons.className = 'phone-incoming-call-buttons';
        if (view.connecting) {
            // Answered, not open yet: nothing to answer or decline (A3 R1 m3, m4)
            if (view.onHangUp) {
                const hang = document.createElement('button');
                hang.type = 'button';
                hang.className = 'phone-incoming-call-decline';
                hang.textContent = 'Hang up';
                hang.setAttribute('aria-label', 'Hang up');
                hang.addEventListener('click', () => view.onHangUp());
                buttons.appendChild(hang);
            }
            panel.appendChild(buttons);
            host.appendChild(panel);
            this._incomingCallPanel = panel;
            return;
        }
        const answer = document.createElement('button');
        answer.type = 'button';
        answer.className = 'phone-incoming-call-answer';
        answer.textContent = 'Answer';
        answer.setAttribute('aria-label', `Answer call from ${view.name}`);
        answer.addEventListener('click', () => view.onAnswer?.());
        buttons.appendChild(answer);
        if (!view.forced) {
            const decline = document.createElement('button');
            decline.type = 'button';
            decline.className = 'phone-incoming-call-decline';
            decline.textContent = 'Decline';
            decline.setAttribute('aria-label', 'Decline call');
            decline.addEventListener('click', () => view.onDecline?.());
            buttons.appendChild(decline);
        }
        panel.appendChild(buttons);
        host.appendChild(panel);
        this._incomingCallPanel = panel;
    }

    /**
     * Held strip sits in the layout flow: after the conversation header in a thread,
     * or after the status bar on the contact list. Content below shifts down.
     */
    _placeHeldCallStrip() {
        const panel = this._incomingCallPanel;
        if (!panel?.classList?.contains('phone-incoming-call-held')) return;
        const host = this.container?.querySelector?.('.phone-screen') || this.container;
        if (!host) return;
        const conv = host.querySelector('.conversation-view');
        const convShown = !!(conv && conv.style.display !== 'none');
        const convHeader = convShown ? conv.querySelector('.conversation-header') : null;
        if (convHeader) {
            convHeader.after(panel);
            return;
        }
        const status = host.querySelector('.phone-header');
        if (status) {
            status.after(panel);
            return;
        }
        const listHeader = host.querySelector('.contact-list-header');
        if (listHeader) {
            listHeader.after(panel);
            return;
        }
        host.insertBefore(panel, host.firstChild);
    }

    hideIncomingCall() {
        if (this._incomingCallPanel) {
            const covered = this.incomingCallCoversThread();
            this._incomingCallPanel.remove();
            this._incomingCallPanel = null;
            // A double tap on Decline must not pick the reply under it
            if (covered) this.elements?.choicesContainer?.choiceTaps?.uncovered();
        }
    }

    incomingCallShowing() {
        return !!this._incomingCallPanel;
    }

    /** True while the answered call is a slim strip and the thread underneath stays usable. */
    incomingCallCollapsed() {
        return !!this._incomingCallPanel?.classList?.contains('phone-incoming-call-held');
    }

    /** Full-screen ring or Connecting panel: the thread is covered. The held strip does not cover it. */
    incomingCallCoversThread() {
        return this.incomingCallShowing() && !this.incomingCallCollapsed();
    }

    cleanup() {
        this.hideIncomingCall();
        this._refocusChoices = false;
        this.stopCallTimer();
        this._chatInfluence?.destroy();
        this._chatInfluence = null;
        // Stop and destroy TTS manager
        this.ttsManager.destroy();

        // Stop any browser speech synthesis
        if (this.speechSynthesis && this.isPlaying) {
            this.speechSynthesis.cancel();
        }
        this._releaseSpeechDuck?.();

        this.isPlaying = false;
        this.currentPlayButton = null;
        if (this._typewriterCancel) {
            this._typewriterCancel();
            this._typewriterCancel = null;
        }
        this._bottomPin?.destroy();
        this._bottomPin = null;
        this._cueResizeObserver?.disconnect?.();
        this._cueResizeObserver = null;
        if (this._cueOnResize && typeof window !== 'undefined') window.removeEventListener('resize', this._cueOnResize);
        this._cueOnResize = null;
        this.container.innerHTML = '';
        this.elements = {};
        this.currentView = 'contact-list';
        this.currentNPCId = null;
        console.log('🧹 Phone UI cleaned up');
    }
}
