// Minimal NPCBarkSystem
// OPTIMIZED: Debouncing, bark limiting, efficient DOM updates
// default export class NPCBarkSystem

import { ASSETS_PATH } from '../config.js';
import TTSManager from './tts-manager.js';
import { deliveryFromTags } from './tts-delivery.js';
import { phoneBarkText } from '../minigames/phone-chat/phone-chat-speaker.js';
import { displayDashes } from '../utils/display-dashes.js';
import { releaseHeldBarks, HELD_BARK_GAP_MS, HELD_BARK_VOICE_CAP_MS, HELD_BARK_VOICE_PAUSE_MS } from './bark-release-policy.js';
import { workstationPopupOpen, phoneThreadOpenFor, openPhoneThread, threadTextKey } from '../utils/overlay-open.js';
import { barkLifetimeMs, barksToTrim, BARK_RESUME_MIN_MS, barkMaxVisible } from './bark-lifetime.js';
import { inventoryBlockedByForcedMinigame } from './forced-minigame-guard.js';
import { barkSource, arrowDirection, startHudLanes, dialogLayerOpen } from '../ui/hud-lanes.js';
import { applyHeadshotBox } from '../utils/npc-headshot.js';

// B1: how long a reaction's line stays counted after its voice ends. Same value as AUDIO_TAIL_MS in
// npc-world-bubbles.js, which keeps a bubble's last page up after the audio (a local copy, no import).
export const REACTION_TAIL_MS = 800;

// The phone notification's icon (B2 option A): 16x16 pixel art at 1x
export const PHONE_ICON_URL = '/break_escape/assets/icons/npc-phone.png';

// EH1 scene cards: a spoken card (speech from someone in the building, not a phone text) that
// has waited longer than this since its showBark call or its hold is not drawn at all. 30 s is
// past any ordinary short wait (a minigame or lock closing, the release spacing, a short chat)
// and well short of the three minutes a card had waited before it covered the terrace fight.
// Phone texts keep their thread; a pending reaction, an applyOnShow mapping and a hint are kept
// whatever their age (the player needs them, or their effect waits on the showing).
// (Here, not in bark-release-policy.js: the barks test harnesses stub this file's imports.)
export const STALE_CARD_MS = 30000;

// The longest a card's countdown waits for its voice to load (_holdForVoiceLoad)
export const BARK_VOICE_LOAD_MS = 5000;

/**
 * Is this card too old to draw? `waitedMs`: since it was last handed to showBark or held;
 * `speech`: a spoken card (not a phone text); the rest are the exemptions above.
 */
export function staleSpokenCard({ waitedMs, speech, reactionPending = false, appliesOnShow = false, hint = false,
  maxMs = STALE_CARD_MS } = {}) {
  if (!speech || reactionPending || appliesOnShow || hint) return false;
  return Number.isFinite(waitedMs) && waitedMs > maxMs;
}

/**
 * Where a bark shows (UX feedback round slice 5, o-barks): the speech bubble over a person NPC
 * whose sprite is in the player's room and on camera, with the room lit and no minigame open;
 * the toast otherwise. Phone contacts always use the toast. The voice is the same either way.
 * @param {object} f  { npcType, hasSprite, npcRoom, playerRoom, dark, minigameOpen, onCamera }
 * @returns {'bubble'|'toast'}
 */
export function routeBark({ npcType, hasSprite = false, npcRoom = null, playerRoom = null, dark = false, minigameOpen = false, onCamera = true } = {}) {
  if (npcType === 'phone') return 'toast';
  if (!hasSprite || minigameOpen || dark || onCamera === false) return 'toast';
  return (npcRoom && npcRoom === playerRoom) ? 'bubble' : 'toast';
}

export default class NPCBarkSystem {
  constructor(npcManager) {
    this.npcManager = npcManager;
    this.container = null;
    this.barkSound = null;
    this.vibrateSound = null;
    this.soundEnabled = true; // Can be toggled via settings
    
    // One TTSManager per NPC so concurrent barks from different NPCs play
    // simultaneously without sharing (and corrupting) a single audio element.
    this.ttsManagers = new Map(); // npcId → TTSManager

    // OPTIMIZATION: Limit simultaneous barks
    this.maxSimultaneousBarks = 5;
    this.activeBarkCount = 0;

    // Popups close themselves after a reading time that grows with their length
    // (bark-lifetime.js: 3 s + 300 ms a word, 5 to 20 s). Hovering one pauses it.
    
    // OPTIMIZATION: Debounce rapid bark queuing
    this.barkQueue = [];
    this.isProcessingQueue = false;

    // Barks deferred while a person-chat conversation is open
    this.deferredBarkQueue = [];
    this._ringLine = [];           // phone texts waiting for a ringing call, apart so speech never waits behind them (_parkForRing)
    this._reactionPayloads = new Set();  // B1: payloads carrying a live due-reaction token
    this.isDrainingDeferred = false;
    // The one voice gate: voices still to end for barks rendered outside the barkQueue order
    // (overMinigame shown at once) and the release's current held bark. See _holdQuiet.
    this._quietVoices = new Set();
    this._pacedLine = [];          // P139: delayed barks handed over at a minigame's close, waiting their turn (_runPaced)
    this._pacedGate = new Set();   // voices a paced bark waits for
    this._voiceCapMs = undefined;   // tests shorten it; HELD_BARK_VOICE_CAP_MS when unset

    // Set once the mission-over screen opens (BondVisualiser.open with missionOver): nothing
    // speaks or toasts for the rest of the session. See silence().
    this.silenced = false;

    this.clearAllButton = null;
    this.speechContainer = null;
  }

  init() {
    // create a simple container for barks if missing
    if (!document) return;
    this.container = document.getElementById('npc-bark-container');
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'npc-bark-container';
      document.body.appendChild(this.container);
    }
    // Speech from someone in the building who is out of view has a lane of its own above the
    // caption (UI decisions H1 and B2): it is not a phone text, so it never looks like one
    this.speechContainer = document.getElementById('npc-speech-container');
    if (!this.speechContainer) {
      this.speechContainer = document.createElement('div');
      this.speechContainer.id = 'npc-speech-container';
      this.speechContainer.setAttribute('aria-live', 'polite');
      document.body.insertBefore(this.speechContainer, this.container);
    }
    // The lanes place both containers, the toasts and the caption between the top bar and dock
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function'
        && typeof window.MutationObserver === 'function' && !window.__hudLanesDisabled) {
      try { startHudLanes(document, window); } catch (e) { console.debug('[hud-lanes] not started:', e); }
    }
    
    // Preload bark notification sound
    this.loadBarkSound();

    // "Clear all" button — lives above the bark stack, hidden until barks exist
    this.clearAllButton = document.createElement('button');
    this.clearAllButton.className = 'npc-bark-clear-all';
    this.clearAllButton.textContent = 'Clear all';
    this.clearAllButton.style.display = 'none';
    this.clearAllButton.addEventListener('click', () => this._clearAllBarks());
    this.container.prepend(this.clearAllButton);
  }

  /**
   * Load the bark notification sound effect from Phaser
   */
  loadBarkSound() {
    try {
      // Access Phaser's global sound manager
      if (window.game && window.game.sound) {
        this.barkSound = window.game.sound.add('message_received');
        this.barkSound.setVolume(0.5); // 50% volume by default
        this.vibrateSound = window.game.sound.add('phone_vibrate');
        this.vibrateSound.setVolume(0.7);
        console.log('✅ NPC bark sound loaded from Phaser');
      } else {
        console.warn('⚠️ Phaser sound manager not available yet. Will try again on first bark.');
      }
    } catch (error) {
      console.warn('Failed to load bark sound:', error);
    }
  }

  /**
   * Play the bark notification sound
   */
  playBarkSound() {
    if (!this.soundEnabled) return;
    
    // Lazy load if not available during init
    if (!this.barkSound && window.game && window.game.sound) {
      this.loadBarkSound();
    }
    
    if (!this.barkSound) return;
    
    try {
      // Phaser handles sound pooling automatically
      this.barkSound.play();
      if (this.vibrateSound) {
        this.vibrateSound.play();
      }
    } catch (error) {
      console.warn('Error playing bark sound:', error);
    }
  }

  /**
   * Enable or disable bark sounds
   */
  setSoundEnabled(enabled) {
    this.soundEnabled = enabled;
    if (!enabled) { for (const mgr of this.ttsManagers.values()) mgr.stop(); }
  }

  /**
   * The mission is over and the closing screen is up: stop every voice, drop every queued and
   * held bark, take down what is on screen, and refuse new ones for the rest of the session.
   * One hook (bond-visualiser.js, missionOver) instead of a guard in every caller. The
   * ending's own audio (music, credits) does not go through the bark system.
   */
  silence() {
    if (this.silenced) return;
    this.silenced = true;
    // B1: a due reaction in a queue or still being tracked is over with the mission
    for (const p of [...this.barkQueue, ...this.deferredBarkQueue, ...(this._ringLine || []), ...(this._pacedLine || []), ...(this._reactionPayloads || [])]) this._settleReaction(p, 'silenced');
    if (this._pacedLine) this._pacedLine.length = 0;
    if (this._ringLine) this._ringLine.length = 0;
    this.barkQueue.length = 0;
    this.deferredBarkQueue.length = 0;   // in place: a running release holds this array
    for (const mgr of this.ttsManagers.values()) { try { mgr.stop(); } catch (e) { /* already stopped */ } }
    try { if (this.container) this._clearAllBarks(); } catch (e) { /* DOM gone */ }
    console.log('🔇 Mission over: barks silenced');
  }

  /**
   * The player left the scene through a panel that held barks (the lodge's GO BELOW on the rite screen,
   * deduction-runtime.js): a spoken line still waiting would be heard in the new room, from someone who is
   * not there. Drop every held and paced speech line; phone texts stay (their thread keeps them), and so does
   * a line whose mapping sets something when it shows (applyOnShow). Returns how many were dropped.
   */
  dropHeldSpeech(reason = 'left the scene') {
    let n = 0;
    for (const q of [this.deferredBarkQueue, this._pacedLine]) {
      if (!Array.isArray(q) || q.length === 0) continue;
      const kept = q.filter((p) => {
        if (!p || !this._isSpeech(p) || p.applyOnShow === true || this._mappingAppliesOnShow(p)) return true;
        this._dropHeld(p, reason);
        n++;
        return false;
      });
      if (kept.length !== q.length) q.splice(0, q.length, ...kept);   // in place: a running release holds this array
    }
    return n;
  }

  /**
   * Speak bark text via TTS for a specific NPC.
   * Each NPC gets its own TTSManager (and therefore its own <audio> element)
   * so multiple NPCs can bark simultaneously without sharing audio state.
   * Falls back to the phone beep if TTS is unavailable.
   *
   * @param {string} npcId
   * @param {string} text
   * @param {{ beep?: boolean }} [opts]  beep: false for a speech bubble, which never plays the
   *   phone's sound when there is no voice (slice 5 R1 m3)
   */
  async _speakBark(npcId, text, { beep = true, delivery = null, cancelled = null } = {}) {
    if (this.silenced) return null;
    if (!this.ttsManagers.has(npcId)) {
      this.ttsManagers.set(npcId, new TTSManager());
    }
    const mgr = this.ttsManagers.get(npcId);
    const playing = mgr.play(npcId, text, { delivery, cancelled });
    const seq = mgr.playSeq;
    const duration = await playing;
    // A later play() on this manager took over while this one loaded: its null is not "no voice",
    // so no beep, and the newer clip's audio is not this bark's
    if (mgr.playSeq !== seq) return null;
    if (cancelled?.()) return null;   // its card closed while it loaded: never played, and no beep
    // A clip whose length reads NaN (no duration in its metadata) is still playing: Infinity
    // means "playing, length unknown", so the hold waits for its ended/pause/error event
    // (capped by the release policy) instead of counting it as silent
    if (!(duration > 0) && this._voicePlaying(mgr)) return Infinity;
    if (!duration && beep) {
      // TTS unavailable — fall back to the standard notification sound
      this.playBarkSound();
    }
    return duration || null;
  }

  /** Is this TTS manager's audio playing now (started, not paused, ended or failed)? */
  _voicePlaying(mgr) {
    const a = mgr && mgr.audio;
    return !!(a && mgr.playing !== false && !a.paused && !a.ended);
  }

  /**
   * Track one bark's voice: live() is true while it is still loading or playing; cancel() stops it
   * now, or as soon as it starts if it is still loading.
   * "Ours" is this play() call (the manager's playSeq when the tracker is made, just after
   * _speakBark called play()), not the text: a requeued line replays the same text on the same
   * manager, and a cancelled tracker must not stop the replay's voice (review R1 m2).
   */
  _voiceTracker(npcId, ttsPromise, text) {
    const mgrOf = () => this.ttsManagers.get(npcId);
    const token = ttsPromise ? mgrOf()?.playSeq : undefined;
    const ours = (m) => !!(m && m.currentText === text && m.playSeq === token);
    const stopIfOurs = () => { const m = mgrOf(); if (ours(m)) m.stop(); };
    const v = {
      state: ttsPromise ? 'pending' : 'none', cancelled: false, started: ttsPromise || null,
      live: () => {
        if (v.cancelled) return false;
        if (v.state === 'pending') return true;
        if (v.state !== 'playing') return false;
        const m = mgrOf();
        return ours(m) && this._voicePlaying(m);
      },
      // E1: the clip played to its end (not cut, not replaced by another line), and the voice bus
      // was audible: a player who muted voices did not hear it (R1 m3)
      finished: () => {
        if (v.cancelled || v.state !== 'playing') return false;
        const m = mgrOf();
        if (!(ours(m) && m.audio && m.audio.ended === true)) return false;
        try {
          const s = window.MusicController?.getState?.();
          if (s && (!(s.voiceVolume > 0) || !(s.masterVolume > 0))) return false;
        } catch (e) { /* no mixer: counts as audible */ }
        return true;
      },
      cancel: () => { v.cancelled = true; stopIfOurs(); }
    };
    if (ttsPromise) {
      ttsPromise.then(ms => {
        if (v.cancelled) { stopIfOurs(); v.state = 'none'; return; }
        v.state = ms ? 'playing' : 'none';
      }, () => { v.state = 'none'; });
    }
    return v;
  }

  /** Every bark asked for this page, newest last (npcId, text, time), at most BARK_LOG_MAX: the test bridge's barkLog(). In memory only. */
  _noteBark(payload) {
    const text = payload.text || payload.message;
    if (typeof text !== 'string' || payload.continuation || payload._earshotResume) return;
    const log = (this.barkLog ||= []);
    // the same clock as phaseEvents(): scene time when the combat system has one
    log.push({ npcId: payload.npcId || null, text, eventPattern: payload.eventPattern || null, at: window.npcCombat?.sceneNow?.() ?? Date.now() });
    if (log.length > 100) log.shift();
  }

  /**
   * OPTIMIZATION: Queue bark for processing with debouncing.
   * If a person-chat conversation is currently open, defer the bark so it
   * plays (one at a time) after the conversation closes.
   */
  showBark(payload = {}) {
    this._noteBark(payload);
    payload._queuedAt = Date.now();   // EH1: the stale-card clock starts at every hand-over (a copy inherits nothing)
    this._takeReaction(payload);
    this._takeLifecycle(payload);
    this._pruneSettledQueued();
    // R2 m1: a reaction the end question's cap already expired is dropped, never played over the question
    if (payload.dueReaction?.settled) { this._reactionPayloads?.delete(payload); return null; }
    if (this.silenced) { this._settleReaction(payload, 'silenced'); return null; }   // mission over: no new barks, toasts or voices
    if (!this.container) this.init();
    // A text for another thread is already in its history: the open phone's back button counts it
    this._refreshPhoneUnread();

    // A bark repeating a line the open phone thread already shows adds nothing
    // (m06 confirmation R4 M2)
    if (this._shownInOpenThread(payload)) {
      console.debug('[barks] dropped, already in the open thread:', payload.text || payload.message);
      if (payload.npcId && phoneThreadOpenFor(payload.npcId)) this._markThreadRead(payload.npcId);
      this._settleReaction(payload, 'in thread');
      return null;
    }

    // A phone text for the contact whose conversation is open on the player's phone: the
    // thread takes it (drawn live, marked read) and no toast follows, now or after the phone
    // closes (A11). Another contact, the list view and a closed phone all keep the bark.
    // A fold deferred behind a reply settles its reaction when it lands (or falls back): settling
    // here would make the fallback showBark a no-op for a payload that carries a reaction token.
    if (this._foldIntoOpenThread(payload)) {
      if (!payload._foldDeferred) this._settleReaction(payload, 'in thread');
      return null;
    }

    // A phone text waits for a ringing call in a line of its own, and one that follows it joins that line
    if (this._ringHolds(payload) || (this._ringLine?.length > 0 && this._ringHoldable(payload))) {
      this._dropWhenThreadRead(payload);
      this._parkForRing(payload);
      return null;
    }
    // HOLD POLICY (code in bark-release-policy.js; README_scenario_design.md "Bark notifications").
    // While a person-chat or another full-screen minigame is open, hold the bark (it covered
    // the panel, D5). On release: first in, first out; each bark's conditions are re-checked
    // (payload.stillValid) and stale ones dropped; of one NPC's held barks only the newest stays,
    // and any held over 8 s (heldAt) is dropped, unless it carries something the player needs
    // (_heldBarkNeeded); one every 4.5 s (or after the last voice); more than 3 waiting drops
    // the oldest ones that also sit in a phone thread. Drops are logged with console.debug.
    // A bark arriving mid-release joins the end of the line, so it can't jump the queue.
    // The release lasts until the last held bark's voice ends (isDrainingDeferred), so a
    // bark due while that voice plays waits for it (and 0.3 s more) instead of talking over it.
    // A continuation (the rest of a bubble that lost its place, or its unread hint) belongs to
    // the line on screen now: only an open panel holds it, never the line it continues
    // (it was queued behind that line's own voice and showed after it ended).
    // An overMinigame bark never waits behind barks held only because a minigame is open: it is
    // shown at once (a warning about that minigame is no use after it closes). Once the minigame
    // has closed it joins the end of the line as usual, and a chat, dialog or call still holds it.
    // No bark talks over another's voice: a release waits for the live voices (an overMinigame
    // bark's, its own last bark's) before each held bark, and an overMinigame bark waits for
    // them too, then is checked again (it may now be held, or the minigame may have closed).
    const overMinigameNow = !!payload.overMinigame && !!window.MinigameFramework?.holdsBarks?.() && !this._shouldDefer(payload);
    // EH1: cards held by a quiet moment or card hold don't hold back a line for its speaker's
    // bubble: only the cards wait, so talk in the fight is said when it happens.
    const besideCards = !this.isDrainingDeferred && this._cardsHeld() > 0 && !this._shouldDefer(payload);
    const queueHolds = !payload.continuation && !overMinigameNow && !besideCards && (this.isDrainingDeferred || this.deferredBarkQueue.length > 0);
    // P139: delayed barks that waited out a minigame (npc-manager.js _releaseParkedDelayed) are handed over
    // together when it closes. They go one after another in that order, each voice whole, in a line of their
    // own (_runPaced), so no other line waits for them.
    // One that comes while paced lines wait or one is still spoken joins them, so it never talks over them.
    const pacedBusy = this._pacing || this._pacedLine?.length > 0 || this._pacedGate?.size > 0;
    // An applyOnShow line never waits here: its setGlobal lands when it shows, so waiting could lose it (the mission
    // ending, a reload). It shows at the close, as it always did, and the paced lines let its voice finish first.
    // One that arrives late (its own gate held it) can overlap a paced voice, as any fresh line can.
    const pacedLead = payload.afterMinigame === true && payload.applyOnShow === true;
    if (payload.afterMinigame === true && !pacedLead && !payload.continuation && !overMinigameNow && !besideCards && (pacedBusy || !this._shouldDefer(payload))) {
      (this._pacedLine ??= []).push(payload);
      if (!this._pacing) this._runPaced();
      return null;
    }
    if (this._shouldDefer(payload) || queueHolds) {
      console.log('💬 conversation/minigame open — deferring bark:', payload.text || payload.message);
      this._dropWhenThreadRead(payload);
      payload.heldAt = Date.now();   // when it was held: the release drops barks held too long
      if (this._cardsHeld()) payload._cardHeld = true;   // see _speakerGoneCard
      this.deferredBarkQueue.push(payload);
      if (!this._shouldDefer()) this.drainDeferredBarks();
      else this._watchDialogHold();
      return null;
    }

    // OPTIMIZATION: Queue bark instead of rendering immediately
    this._dropWhenThreadRead(payload);
    if (overMinigameNow) {
      if (this._quietVoices?.size > 0) { this._overWhenQuiet(payload); return null; }
      this._trackOverVoice(payload);
    }
    // P139: a waiting paced bark lets this voice finish first
    else if ((pacedLead || this._pacedLine?.length > 0) && !payload._overVoiceDone) this._holdQuiet(new Promise(r => { payload._overVoiceDone = r; }), this._pacedGate ??= new Set());
    this.barkQueue.push(payload);
    this._processBarkQueue();

    return null; // Return null since we're processing async
  }

  /**
   * P139: show the paced barks in order, one per HELD_BARK_GAP_MS and after the last one's voice (and any
   * other line's voice that came meanwhile, _pacedGate) plus the pause. Any hold, or held lines being released,
   * comes first. A bark waits here, in _pacedLine, until its turn (dismissBarksFrom and silence reach it).
   */
  async _runPaced() {
    this._pacing = true;
    const gate = this._pacedGate ??= new Set();
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    try {
      await sleep(0);   // the rest of this close's lines arrive first: an applyOnShow one among them leads
      while (this._pacedLine.length > 0 && !this.silenced) {
        const wait = (this._pacedAt ?? -Infinity) + HELD_BARK_GAP_MS - Date.now();
        if (wait > 0) { await sleep(wait); continue; }
        if (gate.size > 0) { if ((await Promise.all([...gate])).some(Boolean)) await sleep(HELD_BARK_VOICE_PAUSE_MS); continue; }
        if (this._ringHolds(this._pacedLine[0])) { this._parkForRing(this._pacedLine.shift()); continue; }
        if (this._shouldDefer(this._pacedLine[0]) || this.isDrainingDeferred || this.deferredBarkQueue.length > 0) { await sleep(250); continue; }
        const p = this._pacedLine.shift();
        // R3: its speaker was knocked out, hidden or removed while it waited: dropped, and it takes no turn
        if (this._speakerGoneCard(p, { paced: true })) { this._dropHeld(p, 'speaker gone'); continue; }
        this._pacedAt = Date.now();
        this._holdQuiet(new Promise(r => { p._overVoiceDone = r; }), gate);
        this.barkQueue.push(p);
        this._processBarkQueue();
      }
    } finally { this._pacing = false; }
  }

  /** Record the voice end of an overMinigame bark that is about to go to barkQueue (settled by _processBarkQueue). */
  _trackOverVoice(payload) {
    this._holdQuiet(new Promise(r => { payload._overVoiceDone = r; }));
  }

  /**
   * An overMinigame bark that must wait for a live voice: wait, then decide again. A chat or
   * dialog that opened meanwhile holds it; with no minigame holding barks any more it joins the
   * end of the held line (a warning about a closed minigame is stale); otherwise it shows.
   */
  async _overWhenQuiet(payload) {
    // dismissBarksFrom must reach a bark waiting here: it is in neither queue yet
    const waiting = this._overWaiting ??= new Set();
    waiting.add(payload);
    await this._waitForQuiet();
    waiting.delete(payload);
    if (payload._dismissed) return;
    if (this.silenced) { this._settleReaction(payload, 'silenced'); return; }
    const minigameHolds = !!window.MinigameFramework?.holdsBarks?.();
    if (this._shouldDefer(payload) || !minigameHolds) {
      payload.heldAt = Date.now();
      this.deferredBarkQueue.push(payload);
      if (!this._shouldDefer()) this.drainDeferredBarks();
      else this._watchDialogHold();
      return;
    }
    this._trackOverVoice(payload);
    this.barkQueue.push(payload);
    this._processBarkQueue();
  }

  /**
   * Add a voice-end promise to the gate. It leaves the set when it settles or after _voiceCapMs
   * (a voice that never settles must not stall later releases).
   */
  _holdQuiet(voiceEnd, gate = (this._quietVoices ??= new Set())) {
    let timer = null;
    const entry = new Promise(resolve => {
      timer = setTimeout(() => resolve(true), this._voiceCapMs ?? HELD_BARK_VOICE_CAP_MS);
      Promise.resolve(voiceEnd).then(v => resolve(!!v), () => resolve(false));
    });
    gate.add(entry);
    entry.then(() => { clearTimeout(timer); gate.delete(entry); });
  }

  /** Wait until no gated voice is live, with HELD_BARK_VOICE_PAUSE_MS after any that played; voices added meanwhile are waited for too. */
  async _waitForQuiet() {
    while (this._quietVoices?.size > 0) {
      const spoke = (await Promise.all([...this._quietVoices])).some(Boolean);
      if (spoke) await new Promise(r => setTimeout(r, HELD_BARK_VOICE_PAUSE_MS));
    }
  }

  /**
   * Once-only commit. A mapping's bark may carry onShown() and onDropped() (npc-manager.js
   * _barkLife): the mapping's once/maxTriggers count is spent only when the line is actually shown
   * (or already in a thread the player can reopen), and given back when the bark is dropped
   * unheard (stale on release, no text, not shown), so the event can fire it again. Whichever
   * comes first wins; the other is then a no-op. A mission-over silence does neither.
   * stillValid is wrapped here (not only for dueReaction payloads) so every stale drop releases.
   */
  _takeLifecycle(payload) {
    if (!payload || payload.continuation === true) {
      if (payload) { payload.onShown = undefined; payload.onDropped = undefined; }
      return;
    }
    if (typeof payload.onShown !== 'function' && typeof payload.onDropped !== 'function') return;
    if (payload._lifeWrapped) return;
    payload._lifeWrapped = true;
    if (typeof payload.stillValid === 'function') {
      const inner = payload.stillValid;
      payload.stillValid = (...a) => {
        const ok = inner(...a);   // a throw propagates: the release policy keeps the bark
        if (ok === false) this._lifeEnd(payload, this._hasPersistentCopy(payload) ? 'shown' : 'dropped');   // a phone thread already holds the line: not lost
        return ok;
      };
    }
  }

  /** Run the payload's onShown ('shown') or onDropped ('dropped') once; the first outcome stands. */
  _lifeEnd(payload, how, opts) {
    if (!payload || payload._lifeDone) return;
    const fn = how === 'shown' ? payload.onShown : payload.onDropped;
    if (typeof payload.onShown !== 'function' && typeof payload.onDropped !== 'function') return;
    payload._lifeDone = how;
    try { if (typeof fn === 'function') fn(opts); } catch (e) { console.warn('[barks] once-only lifecycle callback failed', e); }
  }

  /**
   * B1: a bark carrying a due-reaction token (npc-manager.js _makeReactionToken). It claims the
   * token, wraps stillValid so every stale drop settles it, and is tracked until it is heard.
   * A continuation never carries one: the original's tracker alone settles the token.
   */
  _takeReaction(payload) {
    if (!payload || !payload.dueReaction) return;
    if (payload.continuation === true) { payload.dueReaction = undefined; payload._reactionRender = undefined; return; }
    const token = payload.dueReaction;
    token.claim?.();
    if (!this._reactionPayloads) this._reactionPayloads = new Set();
    if (token.settled || this._reactionPayloads.has(payload)) return;
    this._reactionPayloads.add(payload);
    if (typeof payload.stillValid === 'function') {
      const inner = payload.stillValid;
      payload.stillValid = (...a) => {
        const ok = inner(...a);   // a throw propagates: the release policy keeps the bark
        if (ok === false) this._settleReaction(payload, 'stale');
        return ok;
      };
    }
  }

  /** B1: settle the payload's due-reaction token, if it has one. */
  _settleReaction(payload, reason, opts) {
    if (!payload) return;
    // Once-only lifecycle: a line already in a phone thread counts as delivered; a stale or
    // never-shown one is given back. 'silenced' (mission over) does neither.
    if (reason === 'in thread' || reason === 'capped') this._lifeEnd(payload, 'shown');
    else if (reason === 'stale') this._lifeEnd(payload, this._hasPersistentCopy(payload) ? 'shown' : 'dropped');   // already in a phone thread: not lost
    else if (reason === 'not shown') this._lifeEnd(payload, 'dropped', opts);
    this._reactionPayloads?.delete(payload);
    payload.dueReaction?.settle?.(reason);
  }

  /**
   * R3 n2: drop payloads whose reaction token the end question's cap already expired from both
   * queues, in place, so they take no pacing slot and do not count toward the held-bark cap.
   */
  _pruneSettledQueued() {
    for (const q of [this.deferredBarkQueue, this.barkQueue, this._ringLine]) {
      if (!q || !q.some(p => p?.dueReaction?.settled)) continue;
      const kept = q.filter(p => {
        if (!p?.dueReaction?.settled) return true;
        this._reactionPayloads?.delete(p);
        return false;
      });
      q.splice(0, q.length, ...kept);
    }
  }

  /** B1: the render number for a tagged payload (taken before _renderBark runs), else undefined. */
  _nextRender(payload) {
    if (!payload?.dueReaction) return undefined;
    payload._reactionRender = (payload._reactionRender || 0) + 1;
    return payload._reactionRender;
  }

  /**
   * B1: settle a tagged payload's token once its line has been seen and heard: its voice's end
   * plus REACTION_TAIL_MS, or its reading time when there is no voice. A render superseded by a
   * newer one (a cut bubble held and shown again) settles nothing.
   */
  async _trackReaction(payload, started, n) {
    const token = payload?.dueReaction;
    if (!token || n === undefined || token.settled) { if (token?.settled) this._reactionPayloads?.delete?.(payload); return; }
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const current = () => !token.settled && payload._reactionRender === n;
    token.voicePlaying = true;   // m3: lets the end question wait out a long (uncached) line
    let voiced;
    try { voiced = await this._voiceEnd(payload.npcId, started); }
    finally { if (payload._reactionRender === n) token.voicePlaying = false; }   // R2 n1: a newer render owns the flag
    if (!current()) return;
    const t0 = Date.now();
    if (voiced) {
      await sleep(REACTION_TAIL_MS);
      if (!current()) return;
      console.log(`[barks] reaction done ${payload.npcId}: voice ended`);
    } else {
      const text = `${payload.npcName || payload.npcId || ''}: ${payload.text || payload.message || ''}`;
      await sleep(barkLifetimeMs(text));
      if (!current()) return;
      console.log(`[barks] reaction done ${payload.npcId}: shown ${Date.now() - t0} ms, no voice`);
    }
    this._settleReaction(payload, 'heard');
  }

  /**
   * True when the bark is a phone text for the contact whose conversation is open: the
   * text goes into that thread (drawn if it isn't already, then marked read) and the
   * caller shows no toast. Speech lines and continuations are never folded in. Only the
   * open same-contact thread may be the reason the bark would be held: a text that names a
   * knot (its click opens the thread there), a call, a dialog and a workstation popup all
   * keep the old hold-and-toast path (review R1 M1, M2).
   */
  _foldIntoOpenThread(payload = {}) {
    if (payload.continuation || !payload.npcId || payload.startKnot) return false;
    if (!phoneThreadOpenFor(payload.npcId) || this._isSpeech(payload)) return false;
    try {
      const m = window.MinigameFramework?.currentMinigame;
      if (m?.ui?.isCallMode || window.phoneRinger?.callActive?.() || dialogLayerOpen() || workstationPopupOpen()) return false;
      // A reply's lines are still arriving: the text waits for the last one (A34), then goes in
      // (or, if the phone has moved on by then, takes the normal path). A bark that went stale
      // meanwhile is dropped (A4) on the fallback path only (showBark checks stillValid when it
      // renders). A text that folds in is already in the thread's history, so it is drawn and
      // marked read whatever its condition says now: dropping the live draw would leave an
      // unread row nobody was shown.
      if (typeof m?.isReplyInFlight === 'function' && m.isReplyInFlight() && typeof m.afterReply === 'function' && !payload._replyWaited) {
        payload._replyWaited = true;
        payload._foldDeferred = true;
        m.afterReply(() => {
          payload._foldDeferred = false;
          if (this._foldIntoOpenThread(payload)) { this._settleReaction(payload, 'in thread'); return; }
          this.showBark(payload);
        });
        return true;
      }
      const raw = String(payload.text || payload.message || '');
      const contact = (this.npcManager || window.npcManager)?.getNPC?.(payload.npcId) || { id: payload.npcId, displayName: payload.npcName };
      let text = raw;
      try { text = phoneBarkText(raw, contact); } catch (e) { /* keep raw */ }
      if (!text.trim()) return false;
      // stillValid is not checked: the text is already in the thread's history, so folding it
      // in is a display choice, not a delayed notification that may have gone stale.
      // The thread was cleared and its history is still loading: that draw includes this row.
      if (m?.ui?.historyDrawn !== false) {
        const key = threadTextKey(text);
        if (key && typeof m?.ui?.addMessage === 'function') {
          // A terminal thread types its lines. One already typing (first-open lines, a live
          // ink line) owns the skip handlers, so the folded text is drawn at once instead of
          // typing alongside it and replacing them (round 3 m1). Its bubble lands after the
          // one being typed, which is already in the thread.
          const ui = m.ui;
          const typing = ui.isTerminalTheme && typeof ui.isTypewriting === 'function' && ui.isTypewriting();
          const saved = ui.isTerminalTheme;
          if (typing) ui.isTerminalTheme = false;
          try { Promise.resolve(ui.addMessage('npc', text)).catch(() => {}); }
          finally { if (typing) ui.isTerminalTheme = saved; }
        }
        this._markThreadRead(payload.npcId);
        // A choices-only menu the player left open lapses behind the newer text
        try { m.onNewThreadMessage?.(); } catch (e) { /* the menu stays */ }
      }
      // else: the history draw in openConversation includes this row and its markAllRead
      // marks it, so a phone that closes during the load leaves it unread, not unseen.
      if (m?.phoneId && typeof window.updatePhoneBadge === 'function') window.updatePhoneBadge(m.phoneId);
      console.debug('[barks] folded into the open thread, no toast:', text);
      return true;
    } catch (e) { return false; }
  }

  /**
   * A held phone text is dropped at release if the player has read its thread since: the
   * thread already showed it, so the toast would tell them the same thing twice. Keyed to the
   * history row (the object markAllRead flips), not its text, so two identical texts sent at
   * different times stay separate. A payload with no unread matching row (already read, already
   * claimed by another waiting bark, or never stored) is left alone. Knot barks and speech that
   * were written into the thread do have a row and bind the same way.
   */
  _dropWhenThreadRead(payload) {
    if (!payload || payload.continuation || !payload.npcId || payload._threadRow) return;
    const manager = this.npcManager || (typeof window !== 'undefined' ? window.npcManager : null);
    const rows = manager?.conversationHistory?.get?.(payload.npcId);
    if (!Array.isArray(rows)) return;
    const raw = String(payload.text || payload.message || '');
    const contact = manager.getNPC?.(payload.npcId) || { id: payload.npcId, displayName: payload.npcName };
    let stripped = raw;
    try { stripped = phoneBarkText(raw, contact); } catch (e) { /* keep raw */ }
    const keys = [raw, stripped].map(threadTextKey).filter(Boolean);
    if (keys.length === 0) return;
    const claimed = new Set([...this.deferredBarkQueue, ...this.barkQueue, ...(this._ringLine || [])].map(p => p && p._threadRow));
    let row = null;
    for (let i = rows.length - 1; i >= 0; i--) {
      const r = rows[i];
      if (r && r.type === 'npc' && !r.read && !claimed.has(r) && keys.includes(threadTextKey(r.text))) { row = r; break; }
    }
    if (!row) return;
    payload._threadRow = row;
    const inner = payload.stillValid;
    payload.stillValid = (...a) => {
      if (row.read === true) { this._settleReaction(payload, 'in thread'); return false; }
      return typeof inner === 'function' ? inner(...a) : true;
    };
  }

  /** Mark every unread npc/call row of a contact's saved thread read (as markAllRead does). */
  _markThreadRead(npcId) {
    // main.js builds this system with no manager (as _isSpeech notes): use the global one
    const manager = this.npcManager || (typeof window !== 'undefined' ? window.npcManager : null);
    // A ringer call screen for this contact draws no history: its texts stay unread (R2 n1)
    const open = (typeof window !== 'undefined') ? window.MinigameFramework?.currentMinigame : null;
    if (open?._sceneType === 'phone-chat' && open.currentNPCId === npcId && open.params?.ringerCall) return;
    const rows = manager?.conversationHistory?.get?.(npcId) || [];
    for (const r of rows) {
      if (r && !r.read && (r.type === 'npc' || r.type === 'call')) r.read = true;
    }
  }

  /**
   * Hold this bark (or, with no payload, the held queue) for now: an open panel (_panelDefer), or
   * a scenario quiet moment (EH1 scene cards). In a quiet moment a bark that would be a card (a
   * phone text, a forced toast, a speaker out of view) waits until it ends, and the held queue
   * waits too; a bark that goes to its speaker's bubble is said as usual.
   */
  _shouldDefer(payload) {
    if (this._panelDefer(payload)) return true;
    if (!this._cardsHeld()) return false;
    if (!payload) return true;
    return !!payload.forceToast || this._routeFor(payload, null) !== 'bubble';
  }

  /** ms left of a scenario quiet moment (scenario-timer-dispatcher), 0 when none. */
  _scenarioQuiet() {
    try { return Math.max(0, Number(window.scenarioQuietLeftMs?.()) || 0); } catch (e) { return 0; }
  }

  /**
   * ms bark cards are held for: the quiet moment or, past it, a timer's `holdCardsUntil` hold
   * (scenarioCardsHeldMs); the quiet moment alone where the dispatcher does not expose it.
   */
  _cardsHeld() {
    try {
      if (typeof window.scenarioCardsHeldMs === 'function') return Math.max(0, Number(window.scenarioCardsHeldMs()) || 0);
    } catch (e) { return 0; }
    return this._scenarioQuiet();
  }

  /** The panels, dialogs and calls that hold barks (everything _shouldDefer held before EH1). */
  _panelDefer(payload) {
    if (window.currentConversationMinigameType === 'person-chat') return true;
    // The CyberChef and lab-sheet popups aren't minigames; a bark covered the
    // workstation's operations list (m04 F7). They drain the queue on close.
    if (workstationPopupOpen()) return true;
    // A bark marked overMinigame (a mapping's opt-in) is shown over an open minigame, not held
    if (window.MinigameFramework?.holdsBarks?.() && !payload?.overMinigame) return true;
    // A countdown text still waits for the title screen and for a forced scene (a scripted
    // cutscene, triage): there is no lock to act on, and the line would talk over the scene
    if (payload?.overMinigame && payload.channel === 'phone' &&
        (inventoryBlockedByForcedMinigame() || window.MinigameFramework?.isOpen?.('title-screen'))) return true;
    // A dialog or modal (tutorial prompt, confirm, pause menu, password, preferences): every
    // bark waits until it closes, as for a minigame (review R1 M1). _watchDialogHold drains.
    if (dialogLayerOpen()) return true;
    // A ringer call is on the line (or opening): hold every bark, so a click on another
    // contact's toast cannot open a thread and end the call (phone calls plan 2.9).
    if (window.phoneRinger?.callActive?.()) return true;
    // A phone text waits while a call rings too, in its own line (_parkForRing): the drain's check, with
    // no payload, doesn't count it, so a ring never keeps back what the others in the queue have to say
    if (payload && this._ringHolds(payload)) return true;
    // Phone chat keeps phone texts from other contacts on top, but speech from someone in the
    // building is not a notification for a thread: it waits until the phone closes (R1 M1)
    if (window.MinigameFramework?.isOpen?.('phone-chat')) {
      // On the phone layout the notify lane runs across the open phone, where a text would
      // take a tap meant for its back button: every bark waits, and the back button counts the
      // other threads' unread texts (review R2 M2). Wide screens keep texts on top (m04).
      if (compactHud()) return true;
      if (payload ? this._isSpeech(payload) : this.deferredBarkQueue.some(p => this._isSpeech(p))) return true;
    }
    // The phone keeps other contacts' barks on top, but a bark from the contact whose
    // thread is open waits until the phone closes (m04 confirmation N1). With no
    // payload (the drain's check), hold while any queued bark is from that contact.
    if (payload) return phoneThreadOpenFor(payload.npcId);
    return this.deferredBarkQueue.some(p => phoneThreadOpenFor(p && p.npcId));
  }

  /**
   * Is this bark's text also in a phone thread the player can reopen? Only phone NPCs'
   * threads are saved and shown; a person NPC's bark has no copy that outlasts the toast.
   */
  /** True when the bark's text is a line drawn in the open phone thread. */
  _shownInOpenThread(payload, thread = openPhoneThread()) {
    if (!thread || thread.keys.size === 0) return false;
    const raw = String(payload?.text || payload?.message || '');
    const contact = (payload?.npcId && (this.npcManager || window.npcManager)?.getNPC?.(payload.npcId))
      || { id: payload?.npcId, displayName: payload?.npcName };
    let stripped = raw;
    try { stripped = phoneBarkText(raw, contact); } catch (e) { /* keep raw */ }
    return [raw, stripped].some(t => {
      const k = threadTextKey(t);
      return !!k && thread.keys.has(k);
    });
  }

  /**
   * Close toasts already on screen that point at the thread just opened: any from
   * that contact, and any whose text the thread now shows. HaX's fight text barked
   * before the phone opened stayed beside her open thread (m06 confirmation R4 M2):
   * the hold only covers barks that arrive while the thread is open.
   */
  dismissBarksForOpenThread() {
    if (!this.container) return 0;
    const thread = openPhoneThread();
    if (!thread) return 0;
    let n = 0;
    // Only phone texts point at a thread; speech lines in the building have none
    for (const el of this.container.querySelectorAll('.npc-bark')) {
      if (el._removing) continue;
      if (el._npcId === thread.npcId
          || this._shownInOpenThread({ text: el._barkText, npcId: el._npcId }, thread)) {
        this._removeBark(el);
        n++;
      }
    }
    return n;
  }

  /**
   * Close the toasts on screen from one contact. For a text that has done its job: HaX's abort-code
   * card stayed up for its full reading time after the player pressed Launch or Abort on the device
   * (m01 R4 PX), a card telling them to do what they have just done. Queued and held payloads
   * from that contact go too (m01 R4 R1 m1: a card held while the device was open showed after
   * the press), in place, since a running release holds the deferred array. A phone contact's
   * text is still in its thread, so nothing is lost.
   */
  dismissBarksFrom(npcId) {
    if (!npcId) return 0;
    let n = 0;
    for (const el of this._barkEls()) {
      if (!el._removing && el._npcId === npcId) { this._removeBark(el); n++; }
    }
    for (const p of this._overWaiting || []) {
      if (p?.npcId !== npcId || p._dismissed) continue;
      p._dismissed = true;
      this._settleReaction(p, 'dismissed');
      n++;
    }
    for (const q of [this.deferredBarkQueue, this.barkQueue, this._pacedLine, this._ringLine]) {
      if (!q || !q.some(p => p?.npcId === npcId)) continue;
      const kept = q.filter(p => {
        if (p?.npcId !== npcId) return true;
        this._settleReaction(p, 'dismissed');
        n++;
        return false;
      });
      q.splice(0, q.length, ...kept);
    }
    return n;
  }

  _hasPersistentCopy(payload) {
    // main.js builds the bark system before the NPC manager and never links them back,
    // so fall back to the global manager rather than waking the other this.npcManager paths
    const manager = this.npcManager || (typeof window !== 'undefined' ? window.npcManager : null);
    const npc = payload?.npcId && manager?.getNPC?.(payload.npcId);
    if (!npc || npc.npcType !== 'phone') return false;
    const text = String(payload.text || payload.message || '').trim();
    if (!text) return false;
    const history = manager.getConversationHistory?.(payload.npcId) || [];
    return history.some(m => m && typeof m.text === 'string' && m.text.trim() === text);
  }

  /**
   * A held bark the release must not drop as superseded or too old, because something the
   * player needs rides on it being shown:
   *  - a due-reaction token a caller still awaits (the end question waits on that line);
   *  - an overMinigame warning (not a phone text), a continuation, or a fold waiting on a reply;
   *  - a hint (followUp) that only this bark carries;
   *  - an applyOnShow mapping: its setGlobal is applied only when the line shows (_barkLife onShown);
   *  - a phone text with no copy in the contact's thread (the toast is the only record);
   *  - a timed phone text whose start knot differs from the contact's currentKnot (clicking
   *    the toast is the only way into that knot: _knotOnlyViaToast).
   * Other mapping barks are safe to drop: onDropped gives the once-only count back (bark-only) or
   * owes the line on the next event (mixed mapping, whose other effects ran at fire).
   */
  _heldBarkNeeded(payload) {
    if (!payload) return false;
    if (payload.continuation === true || payload._foldDeferred) return true;
    // P139: a delayed bark handed over as a minigame closed, then held (a card hold): due now, none supersedes another
    if (payload.afterMinigame === true) return true;
    // A held countdown text is not kept for later: after a long chat its moment has passed, and
    // the thread and badge keep the record
    if (payload.overMinigame === true && payload.channel !== 'phone') return true;
    if (payload.dueReaction && !payload.dueReaction.settled) return true;
    if (typeof payload.followUp === 'string' && payload.followUp.trim()) return true;
    if (payload.applyOnShow === true || this._mappingAppliesOnShow(payload)) return true;
    if (payload.channel === 'phone' && payload.heldPastCap === true) return true;   // released by the cap under an open screen: not yet seen
    if (payload.channel === 'phone' && !this._hasPersistentCopy(payload)) return true;
    if (payload.channel === 'phone' && payload.startKnot && this._knotOnlyViaToast(payload)) return true;
    return false;
  }

  /**
   * A timed phone text with a targetKnot: its toast click opens that knot, but the thread opens on the
   * NPC's saved knot, so dropping the toast loses the only way in unless the NPC is already on it.
   */
  _knotOnlyViaToast(payload) {
    const manager = this.npcManager || (typeof window !== 'undefined' ? window.npcManager : null);
    const npc = manager?.getNPC?.(payload.npcId);
    return !npc || npc.currentKnot !== payload.startKnot;
  }

  /** True when an eventMapping of the payload's NPC and event pattern has applyOnShow (the payload carries no flag). */
  _mappingAppliesOnShow(payload) {
    try {
      const manager = this.npcManager || (typeof window !== 'undefined' ? window.npcManager : null);
      const npc = payload?.npcId && payload.eventPattern && manager?.getNPC?.(payload.npcId);
      if (!npc?.eventMappings || typeof manager._normalizeEventMappings !== 'function') return false;
      return manager._normalizeEventMappings(npc.eventMappings)
        .some(m => m && m.eventPattern === payload.eventPattern && m.applyOnShow === true);
    } catch (e) { return true; }   // can't tell: keep it
  }

  /** A held bark the release dropped as 'superseded' or 'too old': give back its once-only line, settle its reaction. */
  _dropHeld(payload, reason) {
    this._lifeEnd(payload, this._hasPersistentCopy(payload) ? 'shown' : 'dropped');
    this._settleReaction(payload, reason);
  }

  /**
   * Held texts for the contact whose thread is open now go into that thread (they were held
   * behind a dialog or call, which has gone): fold them and drop them from the queue, so they
   * are not toasts after the phone closes (round 2 n2). Edits the queue in place.
   */
  _foldHeldIntoOpenThread() {
    this._pruneSettledQueued?.();   // R3 n2: expired reactions take no slot
    const q = this.deferredBarkQueue;
    const kept = q.filter(p => {
      const folded = this._foldIntoOpenThread(p);
      if (folded) this._settleReaction(p, 'in thread');
      return !folded;
    }); // in arrival order
    if (kept.length !== q.length) q.splice(0, q.length, ...kept);
  }

  async drainDeferredBarks() {
    this._foldHeldIntoOpenThread();
    if (!this._shouldDefer()) this._dropStaleVisibleBarks();
    if (this.silenced) { for (const p of this.deferredBarkQueue) this._settleReaction(p, 'silenced'); this.deferredBarkQueue.length = 0; return; }
    this._parkRingHeld();
    if (this.isDrainingDeferred || this.deferredBarkQueue.length === 0) return;
    // Another minigame opened (drained when it closes), or a dialog is open: a minigame that
    // closes under a dialog drains here, so the dialog's watch must start now or nothing
    // releases the queue when the dialog goes (review R2 M1)
    if (this._shouldDefer()) { this._watchDialogHold(); return; }
    this.isDrainingDeferred = true;
    console.log(`📣 Releasing ${this.deferredBarkQueue.length} held bark(s)`);
    try {
      if (this._quietVoices?.size > 0) await this._waitForQuiet();
      await releaseHeldBarks(this.deferredBarkQueue, {
        // a call that starts mid-release takes the phone texts out of the queue: nothing left is a stop too
        shouldHold: () => { this._parkRingHeld(); return this._shouldDefer() || this.deferredBarkQueue.length === 0; },
        render: async (payload) => {
          // No held bark speaks over a live voice (a warning shown meanwhile); if a minigame or
          // dialog opened during the wait, the bark goes back to the front and the release stops
          if (this._quietVoices?.size > 0) await this._waitForQuiet();
          if (!this.silenced && this._shouldDefer()) { this.deferredBarkQueue.unshift(payload); return null; }
          if (!this.silenced && this._ringHolds(payload)) { this._parkForRing(payload); return null; }
          const n = this._nextRender(payload);
          const started = this._renderBark(payload);
          this._trackReaction(payload, started, n);
          const voiceEnd = this._voiceEnd(payload.npcId, started);
          this._holdQuiet(voiceEnd);
          return { voiceEnd };
        },
        hasPersistentCopy: (payload) => {
          const yes = payload.heldPastCap !== true && this._hasPersistentCopy(payload);   // never capped away unseen
          if (yes) this._settleReaction(payload, 'capped');
          return yes;
        },
        isNeeded: (payload) => this._heldBarkNeeded(payload),
        onDrop: (payload, reason) => this._dropHeld(payload, reason)
      });
    } finally {
      this.isDrainingDeferred = false;
    }
    // A bark that joined the queue after the policy's last look (its showBark call saw the
    // drain still running and returned) would wait for the next trigger: go round once more.
    // Each pass shows at least one bark or drops one, so this ends; the flag guards re-entry.
    if (this.deferredBarkQueue.length > 0 && !this._shouldDefer()) return this.drainDeferredBarks();
    // A dialog opened part way through: the rest go when it closes
    if (this.deferredBarkQueue.length > 0) this._watchDialogHold();
  }

  /**
   * Settles when a rendered bark's voice has finished: true if it played, false if there was
   * none (no TTS, a 503, a failed fetch). `started` is _renderBark's promise, which settles
   * with the clip length in ms once playback starts. The end is the audio element's
   * ended/pause/error/emptied event (stop() pauses it), or the clip length plus a second if no event
   * comes. The release policy also caps the whole wait.
   */
  async _voiceEnd(npcId, started) {
    let ms = null;
    try { ms = await started; } catch (e) { console.debug('[barks] held bark render failed:', e); return false; }
    if (!ms) return false;
    const audio = npcId && this.ttsManagers.get(npcId)?.audio;
    return new Promise(resolve => {
      const events = ['ended', 'pause', 'error', 'emptied'];
      let timer = null;
      const done = () => {
        clearTimeout(timer);
        if (audio) for (const ev of events) audio.removeEventListener(ev, done);
        resolve(true);
      };
      // An unknown or infinite length arms no timer: the events and the policy cap end the wait.
      if (Number.isFinite(ms) && ms > 0) timer = setTimeout(done, ms + 1000);
      if (!audio) return;
      if (audio.ended || audio.paused) { done(); return; }
      for (const ev of events) audio.addEventListener(ev, done);
    });
  }

  /**
   * OPTIMIZATION: Process queued barks with limits
   */
  async _processBarkQueue() {
    if (this.silenced) { for (const p of this.barkQueue) { this._settleReaction(p, 'silenced'); p._overVoiceDone?.(false); } this.barkQueue.length = 0; return; }
    if (this.isProcessingQueue || this.barkQueue.length === 0) return;
    
    if (this.activeBarkCount >= this.maxSimultaneousBarks) {
      // Wait before trying again
      setTimeout(() => this._processBarkQueue(), 100);
      return;
    }
    
    this.isProcessingQueue = true;
    const payload = this.barkQueue.shift();

    // EH1: a card that waited in this queue until a scenario quiet moment began is held until the
    // moment ends (before any render, so no reaction tracker starts for it)
    if (this._cardsHeld() && !this._panelDefer(payload)
        && (payload.forceToast || this._routeFor(payload, null) !== 'bubble')) {
      payload.heldAt = Date.now();
      payload._cardHeld = true;
      this.deferredBarkQueue.push(payload);
      if (payload._overVoiceDone) { payload._overVoiceDone(Promise.resolve(false)); payload._overVoiceDone = null; }
      this._watchDialogHold();
      this.isProcessingQueue = false;
      if (this.barkQueue.length > 0) this._processBarkQueue();
      return;
    }

    try {
      const n = this._nextRender(payload);
      const started = this._renderBark(payload);
      this._trackReaction(payload, started, n);
      if (payload._overVoiceDone) { payload._overVoiceDone(this._voiceEnd(payload.npcId, started)); payload._overVoiceDone = null; }
      await started;
    } finally {
      // A throw before the voice end was handed over: later paced or held lines must not wait the cap for it
      if (payload._overVoiceDone) { payload._overVoiceDone(false); payload._overVoiceDone = null; }
      this.isProcessingQueue = false;
      if (this.barkQueue.length > 0) {
        this._processBarkQueue();
      }
    }
  }

  /**
   * Actually render the bark to DOM
   */
  async _renderBark(payload = {}) {
    if (this.silenced) { this._settleReaction(payload, 'silenced'); return null; }
    if (payload.dueReaction?.settled) { this._reactionPayloads?.delete(payload); return null; }   // expired while queued or held
    // A bark that waited in the queue is checked again as it reaches the front: its condition (or
    // the global that gated it) may have changed meanwhile (A4). A throw keeps the bark.
    if (typeof payload.stillValid === 'function' && !payload.continuation) {
      let ok = true;
      try { ok = payload.stillValid() !== false; } catch (e) { ok = true; }
      if (!ok) {
        console.debug('[barks] dropped at render, no longer valid:', payload.text || payload.message);
        this._settleReaction(payload, 'stale');
        return null;
      }
    }
    const { npcId, npcName, avatar } = payload;
    // The popup and its voice carry only the NPC's own words: no "You: …" line (U3) and no
    // "Name:" prefix naming the NPC, which the popup already shows and TTS would read out
    const contact = (npcId && this.npcManager?.getNPC?.(npcId)) || { id: npcId, displayName: npcName };
    const text = phoneBarkText(payload.text || payload.message || '', contact);
    if (!text) this._settleReaction(payload, 'not shown', { keepCooldown: true });   // the knot already ran: keep its cooldown (n-C)
    if (!text) return null;
    // Checked again here: a queued or released bark can reach this after its thread opened
    if (this._shownInOpenThread(payload)) {
      console.debug('[barks] dropped, already in the open thread:', text);
      this._lifeEnd(payload, 'shown');   // the text is on screen in the thread: heard, never released
      this._settleReaction(payload, 'not shown');
      return null;
    }
    // Presence bark (npc-manager _earshotHooks): the speaker is in the player's room but off camera or beyond
    // earshot now (the player walked away while it was queued or held). Not shown and not spent: handed back to
    // wait until the player can see and hear them. Never a toast from nowhere.
    if (typeof payload.outOfEarshot === 'function' && typeof payload.onOutOfEarshot === 'function'
        && !payload.continuation && !payload.forceToast) {
      let away = false;
      try { away = payload.outOfEarshot() === true; } catch (e) { away = false; }
      if (away) {
        this._settleReaction(payload, 'earshot');   // lets any due-reaction token go; 'earshot' runs no _lifeEnd
        payload.dueReaction = undefined;
        payload.onOutOfEarshot(payload);
        return null;
      }
    }
    // EH1 scene cards: whether this line becomes a card (not its speaker's bubble)
    const card = !!payload.forceToast || this._routeFor(payload, contact) !== 'bubble';
    if (card && this._staleCard(payload)) {
      console.debug('[barks] dropped at render, stale card:', text);
      this._dropHeld(payload, 'stale card');
      return null;
    }
    if ((card && this._speakerGoneCard(payload)) || this._speakerGoneCard(payload, { paced: true })) {
      console.debug('[barks] dropped at render, held card from a speaker gone, down or hostile:', text);
      this._dropHeld(payload, 'speaker gone');
      return null;
    }
    this._lifeEnd(payload, 'shown');   // past every drop check: the line is being shown
    const playSound = payload.playSound !== false; // Default true
    const followUp = typeof payload.followUp === 'string' && payload.followUp.trim() ? payload.followUp.trim() : null;

    // A person NPC in view says it in a speech bubble over their head, in place of the toast
    // (slice 5). The rest of a line cut short by leaving view comes back here as a toast.
    // The bubble shows the line with authored " -- " as a dash, as the toast does; the voice
    // gets the raw text, so cached audio still matches (R1 m1).
    let handle = null;
    let voice = null;
    const voiced = !!(playSound && payload.useTTS && npcId && text);
    if (!payload.forceToast && this._routeFor(payload, contact) === 'bubble') {
      handle = window.npcWorldBubbles?.say?.(npcId, displayDashes(text), {
        onRemainder: (rest, info) => this._bubbleLeft(payload, rest, info, voice),
        // The last page stays up while the voice plays (a late start, or a length read as NaN)
        voiceLive: () => !!(voice && voice.live()),
        stillValid: typeof payload.stillValid === 'function' ? payload.stillValid : null,
        // A gate's lockedHint after the guard's refusal, in her bubble (R2 m3); never voiced
        followUp: followUp ? displayDashes(followUp) : null,
        tag: payload.eventPattern || null,
        // Her bubble ended before the hint was read (stillValid, closed, another gate's
        // notification): the hint as a toast of its own, so it is never lost (R3 m1)
        onFollowUpLost: (hint) => this._toastFollowUp(payload, hint)
      }) || null;
    }

    // Person NPCs with a voice config speak their bark via TTS; a toast without one gets the
    // phone's sound. A speech bubble never does: that sound belongs to phone contacts (R1 m3).
    let ttsPromise = null;
    let drawn = null;   // the card, once drawn: a voice is not played for one that has closed
    if (voiced) {
      // A knot bark's #delivery: note (payload.tags, the line's ink tags) is part of its clip's
      // key: without it the server looks for an untagged clip that was never made (D280 live proof)
      ttsPromise = this._speakBark(npcId, text, { beep: !handle, delivery: deliveryFromTags(payload.tags),
        cancelled: () => (drawn ? !!drawn._removing || !drawn.parentNode : !!voice?.cancelled) });
    } else if (playSound && !handle) {
      this.playBarkSound();
    }
    if (handle) voice = this._voiceTracker(npcId, ttsPromise, text);

    if (handle) {
      this.lastRoute = { npcId, route: 'bubble' };
      // An unknown length (Infinity) leaves the reading times; voiceLive holds the last page
      if (ttsPromise) ttsPromise.then(ms => { if (Number.isFinite(ms) && ms > 0) handle.setAudioMs(ms); }, () => {});
      return ttsPromise;
    }
    // Phone text or speech in the building (B2 option A): two looks, two places
    const manager = this.npcManager || (typeof window !== 'undefined' ? window.npcManager : null);
    const npcDef = (npcId && manager?.getNPC?.(npcId)) || null;
    // A contact with shownName: the name (and whether its face shows) is worked out now, when the
    // banner is drawn, not when the bark was queued, so a held bark is right after the story names it
    const shownSender = npcDef?.shownName && typeof manager?.contactShownName === 'function' ? manager.contactShownName(npcDef) : null;
    const hideFace = !!(npcDef?.shownName && typeof manager?.contactNameHidden === 'function' && manager.contactNameHidden(npcDef));
    const speech = this._isSpeech(payload) && !!this.speechContainer;
    const host = speech ? this.speechContainer : this.container;
    this.lastRoute = { npcId, route: 'toast', source: speech ? 'speech' : 'phone' };

    const el = document.createElement('div');
    el._continuation = payload.continuation === true;
    el.className = `npc-bark ${speech ? 'npc-bark--speech' : 'npc-bark--phone'}${payload.overMinigame ? ' npc-bark--over-minigame' : ''}`;
    el.dataset.source = speech ? 'speech' : 'phone';

    // The sender's face: an avatar the caller gave, else the character's own 32x32 headshot
    if (!hideFace && avatar && !/_headshot\.png$/i.test(String(avatar).split(/[?#]/)[0])) {
      const avatarImg = document.createElement('img');
      // Resolve avatar path to full URL if relative
      let avatarSrc = avatar;
      if (!avatarSrc.startsWith('/') && !avatarSrc.startsWith('http')) {
        if (avatarSrc.startsWith('assets/')) {
          avatarSrc = `/break_escape/${avatarSrc}`;
        } else {
          avatarSrc = `${ASSETS_PATH}/${avatarSrc}`;
        }
      }
      avatarImg.src = avatarSrc;
      avatarImg.className = 'npc-bark-avatar';
      avatarImg.alt = shownSender || npcName || npcId || 'NPC';
      el.appendChild(avatarImg);
    } else {
      const head = document.createElement('span');
      head.className = 'npc-bark-avatar npc-bark-head';
      head.setAttribute('aria-hidden', 'true');
      head.hidden = true;
      el.appendChild(head);
      const talk = npcDef?.spriteTalk || null;
      if (!hideFace) {
        try {
          applyHeadshotBox(head, { avatar: avatar || npcDef?.avatar || null, spriteSheet: npcDef?.spriteSheet || null, portrait: talk },
            { talkUrl: talk ? (talk.startsWith('/') || talk.startsWith('http') ? talk : `${ASSETS_PATH}/${talk}`) : null });
        } catch (e) { head.hidden = true; }
      }
    }

    // Add text content
    const textSpan = document.createElement('span');
    textSpan.className = 'npc-bark-text';
    const displayName = shownSender || npcName || npcId || 'NPC';
    // A follow-up (a gate's lockedHint) that could not go in a bubble rides on the toast
    textSpan.textContent = `${displayName}: ${displayDashes(followUp ? `${text} ${followUp}` : text)}`;

    if (speech) {
      // Which way the speaker is from the player, as a pixel arrow (no text, nothing to voice)
      const arrow = document.createElement('span');
      arrow.className = 'npc-bark-arrow';
      arrow.setAttribute('aria-hidden', 'true');
      const dir = this._speakerDirection(npcId);
      if (dir) arrow.dataset.dir = dir; else arrow.hidden = true;
      el.appendChild(textSpan);
      el.appendChild(arrow);
    } else {
      // A phone text: the phone icon says where it came from, and a tap opens the thread
      const icon = document.createElement('img');
      icon.className = 'npc-bark-phone-icon';
      icon.src = PHONE_ICON_URL;
      icon.alt = '';
      icon.setAttribute('aria-hidden', 'true');
      el.appendChild(icon);
      el.appendChild(textSpan);
      // Open control (E6): the toast body takes no pointer events, so a tap on the room under
      // it reaches the room; opening the thread is this small button's job
      const openBtn = document.createElement('button');
      openBtn.className = 'npc-bark-open';
      openBtn.textContent = 'Open';
      openBtn.setAttribute('aria-label', 'Open the thread');
      openBtn.addEventListener('click', e => {
        e.stopPropagation();
        el.click();   // the toast's own open handler (set below)
      });
      openBtn.addEventListener('mouseenter', () => this._pauseAutoClose(el));
      openBtn.addEventListener('mouseleave', () => this._resumeAutoClose(el));
      el.appendChild(openBtn);
      // Dismiss (x) button
      const dismissBtn = document.createElement('button');
      dismissBtn.className = 'npc-bark-dismiss';
      dismissBtn.textContent = '×';
      dismissBtn.setAttribute('aria-label', 'Dismiss');
      dismissBtn.addEventListener('mouseenter', () => this._pauseAutoClose(el));
      dismissBtn.addEventListener('mouseleave', () => this._resumeAutoClose(el));
      dismissBtn.addEventListener('click', e => {
        e.stopPropagation();
        this._removeBark(el);
      });
      el.appendChild(dismissBtn);
      // Swipe-to-dismiss (before click handlers so capture listener fires first)
      this._addSwipeGesture(el);
    }

    if (typeof payload.stillValid === 'function') el._stillValid = payload.stillValid;
    el._npcId = npcId || null;
    el._barkText = payload.text || payload.message || '';

    host.appendChild(el);
    drawn = el;
    this.activeBarkCount++;
    this._updateClearAllButton();
    this._trimBarkStackToFit(host);

    el._shownAt = Date.now();
    this._startAutoClose(el, barkLifetimeMs(textSpan.textContent));
    el._lifetime = el._autoCloseRemaining;
    // The toast stays while the voice it carries plays: its own, or (a continuation) the voice
    // of the bubble it took over from
    // (the bubble's voice may still be loading: then hold from when it starts)
    const carried = payload.continuation ? payload.continuationVoice : null;
    // Its voice is on the way: the top speech stack shows it at once (ui/hud-lanes.js)
    if (ttsPromise || carried?.live?.()) {
      el._voiceDue = true;
      // Its countdown waits for a voice still loading (BARK_VOICE_LOAD_MS at most)
      const loaded = !carried || carried.state === 'pending' ? this._holdForVoiceLoad(el) : null;
      const heard = () => { el._voiceDue = false; loaded?.(); };
      (ttsPromise || carried.started)?.then(heard, heard);
    }
    if (carried && carried.state === 'pending' && carried.started) {
      // Closed before the bubble's voice loaded: never play it (_removeBark)
      el._dropVoice = () => { if (carried.state === 'pending') carried.cancel(); };
      carried.started.then(() => { if (carried.live()) this._holdToastForVoice(el, npcId); }, () => {});
    } else if (payload.continuation) this._holdToastForVoice(el, npcId);
    else if (ttsPromise) ttsPromise.then(ms => { if (ms) this._holdToastForVoice(el, npcId); }, () => {});
    // A speech card the lane has no room for waits (ui/hud-lanes.js holdSpeechCards): paused while
    // unseen, then the rest of its reading time, which a voice hold counts from the same point
    if (speech) {
      const addedAt = Date.now();
      // Age counts from when the line was handed over or held, else from when it was drawn
      el._laneStale = () => this._staleCard(payload, Date.now(),
        Math.max(Number(payload.heldAt) || 0, Number(payload._queuedAt) || 0) || addedAt);
      el._laneKeep = () => this._keptAtAnyAge(payload);
      el._laneDrop = () => {
        // One never seen, or seen and now hidden, goes without a fade
        if (el._laneHeld || el.classList.contains('speech-waiting')) el.style.opacity = '0';
        this._removeBark(el);
      };
      host._capHeld = () => this._capHeldSpeech(host);
      host._maxCards = barkMaxVisible(0);
    }
    if (speech) el._onLaneWait = (waiting) => {
      el._laneYielded = !!waiting;
      if (waiting) return this._pauseAutoClose(el);
      el._shownAt = Date.now() - Math.max(0, el._lifetime - el._autoCloseRemaining);
      this._resumeAutoClose(el);
    };
    // A speech line has no click or hover (the voice hold above still keeps it up)
    if (speech) return ttsPromise;   // not clickable: it never takes a tap meant for Block or the room

    // A text that steps aside on a short screen (ui/hud-lanes.js) waits: its countdown pauses
    // while it is hidden and goes on when it shows again (review R1 m1)
    el._onLaneYield = (hidden) => {
      el._laneYielded = !!hidden;
      if (hidden) el._laneWaited = true;   // the next toast of a series lets it be read first (notifications.js textHasTurn)
      if (hidden) this._pauseAutoClose(el);
      else this._resumeAutoClose(el);
    };

    el.addEventListener('mouseenter', () => this._pauseAutoClose(el));
    el.addEventListener('mouseleave', () => this._resumeAutoClose(el));

    // Handle clicks - either custom handler or auto-open phone
    if (typeof payload.onClick === 'function') {
      el.addEventListener('click', () => payload.onClick(el));
    } else if (payload.openPhone !== false && npcId) {
      // Default: clicking bark opens phone chat with this NPC
      el.addEventListener('click', () => {
        // A forced call (disableClose) is not replaced by another contact's thread;
        // the text is in that thread for later (finale F14)
        if (inventoryBlockedByForcedMinigame()) return;
        this.openPhoneChat(payload);
        this._removeBark(el);
      });
    }

    return ttsPromise;
  }

  /**
   * Would a bark from this NPC, made now, show in a speech bubble? The NPC manager asks this
   * when an event mapping's bark fires, so the event's sender can tell an in-view NPC answered
   * it (a gate refusal drops its own notification then: doors.js refuseAtGate, R1 M2).
   */
  answersInView(npcId) {
    // A bark held now (a call opening, a panel) shows later, maybe in a toast: not an answer
    // in view (R2 n4)
    if (this._shouldDefer({ npcId }) || this.isDrainingDeferred || this.deferredBarkQueue.length > 0) return false;
    return this._routeFor({ npcId }, null) === 'bubble';
  }

  /** The bubble-or-toast decision for this bark, from the bubble layer's view of the NPC. */
  _routeFor(payload, contact) {
    const npcId = payload?.npcId;
    const bubbles = window.npcWorldBubbles;
    if (!npcId || !bubbles?.viewFacts) return 'toast';
    const manager = this.npcManager || window.npcManager;
    const npc = manager?.getNPC?.(npcId) || contact || {};
    let facts;
    try { facts = bubbles.viewFacts(npcId); } catch (e) { return 'toast'; }
    return routeBark({ npcType: npc.npcType, ...facts });
  }

  /**
   * The rest of a bubble line (the NPC left view, the room went dark, a minigame opened, or a
   * nearer bark took the bubble's place), as a toast with the speaker's name. Silent: the
   * audio carries on. Goes through showBark, so it is held while a panel is open.
   */
  _toastRemainder(payload, rest, voice = null, { hintOnly = false } = {}) {
    if (!rest) return;
    // The rest already holds any follow-up pages still to come. continuationVoice: the bubble's
    // voice, which the toast stays up for (it may still be loading)
    this.showBark({ ...payload, message: rest, text: undefined, followUp: null, playSound: false, useTTS: false, forceToast: true,
      continuation: true, continuationVoice: voice, dueReaction: undefined, _reactionRender: undefined, hintOnly: hintOnly === true });
  }

  /**
   * EH1: a spoken card held through a scenario quiet moment or card hold (_cardHeld) whose speaker has since
   * gone (hidden, as Eddie Tarrant once he has turned), been knocked out or turned hostile: not drawn on
   * release, as a line from someone no longer there. A card held only by a chat or minigame is never dropped
   * here. An NPC on a walk-out is still visible until they have left, so isVisible is read, not the saved
   * _npcVisibility. Phone texts, hints, pending reactions, continuations, overMinigame and applyOnShow
   * lines are kept.
   * P139 R3, paced: a delayed bark that waited out a minigame (afterMinigame), card or bubble, whose speaker
   * has since been knocked out, hidden or unregistered. A hostile speaker still says it, as other lines do.
   */
  _speakerGoneCard(payload, { paced = false } = {}) {
    if (paced ? payload?.afterMinigame !== true : !payload?._cardHeld) return false;
    if (!payload.npcId || !this._isSpeech(payload)) return false;
    if (payload.hintOnly === true || (typeof payload.followUp === 'string' && !!payload.followUp.trim())) return false;
    if (payload.applyOnShow === true || this._mappingAppliesOnShow(payload)) return false;
    // A paced line's due reaction is settled by the drop, as when its condition no longer holds
    if (payload.continuation || payload.overMinigame || (!paced && payload.dueReaction && !payload.dueReaction.settled)) return false;
    const id = payload.npcId;
    try {
      const manager = this.npcManager || window.npcManager;
      if (paced && typeof manager?.getNPC === 'function' && !manager.getNPC(id)) return true;
      if (manager?.getNPC?.(id)?.isVisible === false) return true;
      const sprite = window.npcBehaviorManager?.getBehavior?.(id)?.sprite;
      if (sprite && sprite.visible === false) return true;
    } catch (e) { /* can't tell: keep it */ }
    try {
      const hostile = window.npcHostileSystem;
      if (hostile?.isNPCKO?.(id) === true || (!paced && hostile?.isNPCHostile?.(id) === true)) return true;
    } catch (e) { /* keep it */ }
    return false;
  }

  /** The exemptions from staleSpokenCard: a pending reaction, an applyOnShow mapping, a hint. */
  _keptAtAnyAge(payload) {
    const hint = payload.hintOnly === true || (typeof payload.followUp === 'string' && !!payload.followUp.trim());
    return !!(payload.dueReaction && !payload.dueReaction.settled)
      || payload.applyOnShow === true || this._mappingAppliesOnShow(payload) || hint;
  }

  /**
   * EH1: a spoken card that has waited past STALE_CARD_MS since showBark or its hold. A pending
   * reaction, an applyOnShow mapping and a hint (followUp, or a card that is only a hint) are kept.
   */
  _staleCard(payload, now = Date.now(), since = Math.max(Number(payload.heldAt) || 0, Number(payload._queuedAt) || 0)) {
    if (!since) return false;
    return !this._keptAtAnyAge(payload)
      && staleSpokenCard({ waitedMs: now - since, speech: this._isSpeech(payload) });
  }

  /**
   * A bubble lost its place (onRemainder). A panel opening over it while its voice is still to
   * come or playing: the voice stops and the whole line is held, first in line, so it plays
   * with its voice when the panel closes (the hold policy). Otherwise the rest goes to a toast
   * at once, which stays until the voice ends.
   */
  _bubbleLeft(payload, rest, info, voice) {
    // info.read: the page on screen had its reading time; lineRest / followRest: what is left of
    // the line and of the follow-up (hints). Older callers pass only `rest`.
    const read = info?.read === true;
    const lineRest = typeof info?.lineRest === 'string' ? info.lineRest : rest;
    const followRest = typeof info?.followRest === 'string' ? info.followRest : '';
    // A quiet moment holds no voice: only a panel cancels it (the rest goes to a card, which
    // waits for the quiet moment to end)
    const deferring = this._panelDefer(payload);
    if (voice && voice.live() && deferring) {
      // B1: bump the render number first, so the cancelled voice's tracker sees a newer render and settles nothing
      if (payload.dueReaction) {
        payload._reactionRender = (payload._reactionRender || 0) + 1;
        // the cancelled voice is silent now; the tracker that runs on release sets it true again
        payload.dueReaction.voicePlaying = false;
      }
      // R1 M1: the page was read and nothing of the line is left: the voice must not play on under
      // the panel, and there is nothing to hold or replay. An unread hint still goes to a toast.
      if (read && !lineRest) {
        voice.cancel();
        // R2 M1: nothing is held, so nothing else will settle a reaction token: the line was read
        this._settleReaction(payload, 'heard');
        console.debug('[barks] panel opened over a read bubble; voice stopped, nothing held:', payload.text || payload.message);
        if (followRest) this._toastRemainder(payload, followRest, null, { hintOnly: true });
        return;
      }
      voice.cancel();
      console.debug('[barks] panel opened over a speaking bubble; line held with its voice:', payload.text || payload.message);
      payload.heldAt = Date.now();
      this.deferredBarkQueue.unshift(payload);
      // A minigame drains the queue when it closes; a dialog does not, so its watch releases it
      this._watchDialogHold();
      return;
    }
    // E1: a line whose voice played to the end was heard in full, and shown in the bubble: not shown
    // again as a toast. Its follow-up (a gate's hint) was never voiced, so that still goes.
    // A panel that is open holds the rest for after it closes: the player has not seen it yet.
    // Every unread hint goes, whole (R1 m1): the line part is what is dropped.
    if (voice && voice.finished?.() && !deferring) {
      if (!followRest) return;
      this._toastRemainder(payload, followRest, null, { hintOnly: true });
      return;
    }
    // Nothing left to show (a read page, no hint): nothing to toast. In a quiet moment this is the
    // line that lost its bubble after it was read: dropped, logged only (EH1 scene cards)
    if (!rest) {
      if (this._scenarioQuiet()) console.debug('[barks] quiet moment: read line lost its bubble, dropped:', payload.text || payload.message);
      return;
    }
    this._toastRemainder(payload, rest, voice);
  }

  /**
   * Hold a toast's countdown while its voice loads, so it does not close and then play with no
   * text. Returns the call that ends the hold; it also ends itself after BARK_VOICE_LOAD_MS.
   */
  _holdForVoiceLoad(el) {
    const from = Date.now();
    let cap = null;
    el._voiceLoading = true;
    clearTimeout(el._autoCloseTimer);
    const done = () => {
      clearTimeout(cap);
      if (!el._voiceLoading) return;
      el._voiceLoading = false;
      el._shownAt += Date.now() - from;   // the wait is not reading time
      if (el._removing || el._autoClosePaused) return;
      this._startAutoClose(el, el._autoCloseRemaining);
    };
    cap = setTimeout(done, BARK_VOICE_LOAD_MS);
    return done;
  }

  /**
   * Keep a toast up while this NPC's voice plays: no auto-close until the audio ends (or pauses,
   * fails, or HELD_BARK_VOICE_CAP_MS passes), then what is left of its reading time, at least
   * BARK_RESUME_MIN_MS. Returns true if it is holding.
   */
  _holdToastForVoice(el, npcId) {
    const mgr = npcId && this.ttsManagers.get(npcId);
    if (!el || el._removing || !this._voicePlaying(mgr)) return false;
    const audio = mgr.audio;
    const events = ['ended', 'pause', 'error', 'emptied'];
    let cap = null;
    const release = () => {
      clearTimeout(cap);
      for (const ev of events) audio.removeEventListener?.(ev, release);
      if (!el._voiceHold) return;
      el._voiceHold = false;
      if (el._removing || el._autoClosePaused) return;
      const left = (el._lifetime || 0) - (Date.now() - (el._shownAt || Date.now()));
      this._startAutoClose(el, Math.max(BARK_RESUME_MIN_MS, left));
    };
    el._voiceHold = true;
    clearTimeout(el._autoCloseTimer);
    for (const ev of events) audio.addEventListener?.(ev, release);
    cap = setTimeout(release, HELD_BARK_VOICE_CAP_MS);
    return true;
  }

  /**
   * A follow-up (a gate's lockedHint) whose bubble ended before it was read, as a toast of its
   * own. Silent, and with no stillValid: the check that closed her bubble would close it too
   * (R3 m1).
   */
  _toastFollowUp(payload, hint) {
    if (!hint) return;
    this.showBark({ ...payload, message: hint, text: undefined, followUp: null, playSound: false, useTTS: false,
      forceToast: true, stillValid: undefined, continuation: true, dueReaction: undefined, _reactionRender: undefined, onShown: undefined, onDropped: undefined,
      hintOnly: true });
  }

  _startAutoClose(el, ms) {
    clearTimeout(el._autoCloseTimer);
    el._autoCloseRemaining = ms;
    el._autoCloseStarted = Date.now();
    // Held for a voice (_holdToastForVoice): the timer starts when the voice ends
    if (el._voiceHold || el._voiceLoading) return;
    el._autoCloseTimer = setTimeout(() => this._removeBark(el), ms);
  }

  _pauseAutoClose(el) {
    if (el._removing || el._autoClosePaused) return;
    clearTimeout(el._autoCloseTimer);
    if (!el._voiceLoading) el._autoCloseRemaining = Math.max(0, el._autoCloseRemaining - (Date.now() - el._autoCloseStarted));
    el._autoClosePaused = true;
  }

  _resumeAutoClose(el) {
    if (el._removing || !el._autoClosePaused || el._laneYielded) return;
    el._autoClosePaused = false;
    this._startAutoClose(el, Math.max(BARK_RESUME_MIN_MS, el._autoCloseRemaining));
  }

  /**
   * Close toasts already on screen whose conditions no longer hold (the same stillValid()
   * the hold queue checks). Run when a conversation or minigame closes, so a toast that sat
   * behind it doesn't come back out stale.
   */
  _dropStaleVisibleBarks() {
    if (!this.container) return;
    for (const el of this._barkEls()) {
      if (el._removing || typeof el._stillValid !== 'function') continue;
      let valid = true;
      try { valid = el._stillValid(); } catch (e) { valid = true; }
      if (!valid) {
        console.debug('[barks] closed stale toast:', el.textContent);
        this._removeBark(el);
      }
    }
  }

  /**
   * OPTIMIZATION: Remove bark with animation
   */
  _removeBark(el) {
    if (!el || !el.parentNode || el._removing) return;
    el._removing = true;
    clearTimeout(el._autoCloseTimer);
    el._dropVoice?.();

    const finish = () => {
      if (el.parentNode) el.parentNode.removeChild(el);
      this.activeBarkCount--;
      this._updateClearAllButton();
      if (this.barkQueue.length > 0) this._processBarkQueue();
    };

    // If already invisible (swiped away), remove immediately without re-animating
    if (el.style.opacity === '0') {
      finish();
      return;
    }

    el.style.animation = 'bark-fade-out 0.3s ease-out';
    setTimeout(finish, 300);
  }

  _updateClearAllButton() {
    if (!this.clearAllButton) return;
    // Only phone texts can be cleared: speech lines are not clickable and close on their own
    // and only when there are two or more: one text has its own X
    const hasBarks = this.container.querySelectorAll('.npc-bark').length > 1;
    this.clearAllButton.style.display = hasBarks ? 'block' : 'none';
  }

  /** Every bark toast on screen: phone texts and speech lines, speech first (DOM order). */
  _barkEls() {
    const out = [];
    for (const c of [this.speechContainer, this.container]) {
      if (c) out.push(...c.querySelectorAll('.npc-bark'));
    }
    return out;
  }

  _clearAllBarks() {
    Array.from(this.container.querySelectorAll('.npc-bark')).forEach(el => this._removeBark(el));
  }

  /**
   * Speech held sideways keeps the MAX_VISIBLE_BARKS limit, but a waiting card goes before one being
   * read: the oldest ordinary ones, never the newest line. So with every place taken by a card on
   * screen, or by ones kept at any age (_keptAtAnyAge), the newest waits on top of the limit. With
   * none waiting, the oldest after the first goes.
   */
  _capHeldSpeech(host) {
    const live = Array.from(host.querySelectorAll('.npc-bark')).filter(el => !el._removing);
    const max = barkMaxVisible(0);
    const extra = live.length - max;
    if (extra <= 0) return;
    const rest = live.slice(1).filter(el => !el.classList.contains('npc-bark--over-minigame'));
    const keeps = el => !!el._laneKeep?.();
    const waiting = rest.filter(el => el.classList.contains('speech-waiting'));
    const notNewest = el => el !== live[live.length - 1];
    let drop;
    if (host.dataset.top) {
      // The wide screen's top stack: only waiting chatter goes, never a kept line or one on screen
      drop = waiting.filter(el => notNewest(el) && !keeps(el)).slice(0, extra);
    } else if (waiting.length) {
      const older = waiting.filter(notNewest);
      drop = older.filter(el => !keeps(el)).slice(0, extra);
      const over = waiting.length - drop.length - max;   // even kept ones have a limit
      if (over > 0) drop.push(...older.filter(keeps).slice(0, over));
    } else {
      const older = rest.filter(notNewest);
      drop = [...older.filter(el => !keeps(el)), ...older.filter(keeps)].slice(0, extra);
    }
    drop.forEach(el => el._laneDrop?.());
  }

  /**
   * Keep a stack to MAX_VISIBLE_BARKS toasts and inside its lane: the oldest close early, the
   * newest always stays (bark-lifetime.js barksToTrim). The lanes (ui/hud-lanes.js) give each
   * container a max-height; without one (no lanes yet) the phone stack keeps clear of the
   * objectives panel as before.
   */
  _trimBarkStackToFit(host = this.container) {
    requestAnimationFrame(() => {
      if (!host) return;
      // Speech held sideways: a card with no room waits its turn, and none that is being read closes early
      if (host === this.speechContainer && host.dataset.waits) return;
      const containerRect = host.getBoundingClientRect();
      const gcs = typeof window !== 'undefined' && window.getComputedStyle ? window.getComputedStyle(host) : null;
      const zoom = (gcs && parseFloat(gcs.zoom)) || 1;
      const laneMax = parseFloat(host.style.maxHeight);
      let available;
      const clearAll = (host === this.container && this.clearAllButton && this.clearAllButton.offsetHeight)
        ? this.clearAllButton.offsetHeight + 8 : 0;
      if (Number.isFinite(laneMax) && laneMax > 0) {
        available = laneMax - clearAll;          // CSS px of the container, as offsetHeight is
      } else {
        // The stack grows upward from its bottom edge (80px above the inventory bar)
        let top = 20;
        const panel = document.querySelector('.objectives-panel');
        // (the panel is position: fixed, so offsetParent can't tell whether it shows)
        if (panel && !document.body.classList.contains('minigame-active')) {
          const r = panel.getBoundingClientRect();
          const overlapsSideways = r.left < containerRect.right && r.right > containerRect.left;
          if (r.height > 0 && overlapsSideways) top = Math.max(top, r.bottom + 8);
        }
        available = (containerRect.bottom - top) / zoom - clearAll;
      }

      // Oldest barks are first in the DOM. Skip any already on their way out.
      const barks = Array.from(host.querySelectorAll('.npc-bark')).filter(el => !el._removing);
      // Phone texts placed by the lanes are not closed for want of room: the lanes step the
      // oldest aside, paused, until there is room (review R1 m1); only the count limit applies
      if (host === this.container && host.dataset.lane === 'notify') available = Infinity;
      // The two lanes share a budget of four: with toasts on screen the phone stack keeps to
      // what is left, at least one text (older ones stay in the phone thread), so the lanes
      // together do not pile up (m09 blind run)
      // The count is notifications.js shownToasts: timed toasts only, so a Key Ring or Mission
      // Brief left open does not cut the stack. The newest text being a continuation (a gate's
      // hint, not in the thread) is exempt from the budget.
      const shown = host === this.container && !barks[barks.length - 1]?._continuation
        ? (window.shownToastCount?.() || 0) : 0;
      const maxVisible = barkMaxVisible(shown);
      const drop = barksToTrim(barks.map(el => ({ height: el.offsetHeight })), available, { maxVisible });
      barks.slice(0, drop).forEach(el => this._removeBark(el));
    });
  }

  /**
   * Is this bark speech from someone in the building (the message lane) rather than a phone
   * text? Only registered phone contacts, timed messages (channel 'phone') and a caller's own
   * click handler make a phone text; anyone else is speech, registered or not (review R1 M4:
   * the client scenario has no NPC lists until a room loads).
   */
  _isSpeech(payload = {}) {
    const manager = this.npcManager || (typeof window !== 'undefined' ? window.npcManager : null);
    const npc = (payload.npcId && manager?.getNPC?.(payload.npcId)) || null;
    return barkSource({ npcType: npc?.npcType || null, channel: payload.channel || null,
      hasClickHandler: typeof payload.onClick === 'function' }) === 'speech';
  }

  /** Is this a bark a ringing call holds? Every phone text, but not an urgent one or a countdown text shown over an open minigame. Speech never is. */
  _ringHoldable(payload) {
    return !!payload && !payload.urgent && !payload.overMinigame && !this._isSpeech(payload);
  }

  /** Does a call ringing now hold this bark? */
  _ringHolds(payload) {
    return !!window.phoneRinger?.ringHoldsTexts?.() && this._ringHoldable(payload);
  }

  /**
   * Hold a phone text for the ringing call in _ringLine, not deferredBarkQueue: that queue is released
   * as a whole, so a text waiting in it would keep back speech from people in the room until it was too old.
   */
  _parkForRing(payload) {
    const now = Date.now();
    payload.heldAt ??= now;
    payload._ringSince = now;
    if (this._cardsHeld()) payload._cardHeld = true;   // see _speakerGoneCard
    this._ringLine.push(payload);
    this._watchRingHold();
  }

  /** Move phone texts a panel was holding when the call began to ring into _ringLine, oldest first. */
  _parkRingHeld() {
    const q = this.deferredBarkQueue;
    const held = q.filter(p => this._ringHolds(p));
    if (held.length === 0) return;
    q.splice(0, q.length, ...q.filter(p => !held.includes(p)));
    for (const p of held) this._parkForRing(p);
    this._ringLine.sort((a, b) => a.heldAt - b.heldAt);
  }

  /**
   * Nothing calls drainDeferredBarks when a call stops ringing: while texts wait for one, look every
   * DIALOG_HOLD_POLL_MS and, once it has gone (and the call it became, if it was answered), put them at the
   * end of the held queue for the usual release (order, gaps, voice waits). Time spent waiting for a call
   * the player let go doesn't count towards a text's age; after an answered one it does, as for any
   * text that came during the call.
   */
  _watchRingHold() {
    if (this._ringHoldTimer || typeof setInterval !== 'function') return;
    this._ringHoldTimer = setInterval(() => {
      if (window.phoneRinger?.callActive?.()) { for (const p of this._ringLine) p._ringAnswered = true; return; }
      if (window.phoneRinger?.ringHoldsTexts?.()) return;
      clearInterval(this._ringHoldTimer);
      this._ringHoldTimer = null;
      const now = Date.now();
      for (const p of this._ringLine.splice(0)) {
        if (!p._ringAnswered) p.heldAt += now - p._ringSince;
        delete p._ringSince;
        delete p._ringAnswered;
        this.deferredBarkQueue.push(p);
      }
      if (this.deferredBarkQueue.length === 0) return;
      this._foldHeldIntoOpenThread();
      if (!this._shouldDefer()) this.drainDeferredBarks();
      else this._watchDialogHold();
    }, NPCBarkSystem.DIALOG_HOLD_POLL_MS);
  }

  /**
   * Dialogs are not minigames, so nothing calls drainDeferredBarks when one closes: while barks
   * are held behind one, look every DIALOG_HOLD_POLL_MS and release them once it has gone. The
   * release itself is the usual one (order, gaps and voice waits unchanged).
   */
  _watchDialogHold() {
    this._watchQuietHold();
    if (this._dialogHoldTimer || typeof setInterval !== 'function' || !dialogLayerOpen()) return;
    this._dialogHoldTimer = setInterval(() => {
      if (dialogLayerOpen()) return;
      clearInterval(this._dialogHoldTimer);
      this._dialogHoldTimer = null;
      this._foldHeldIntoOpenThread();
      if (this.deferredBarkQueue.length > 0 && !this._shouldDefer()) this.drainDeferredBarks();
    }, NPCBarkSystem.DIALOG_HOLD_POLL_MS);
  }

  /**
   * EH1: barks held through a scenario quiet moment (or a `holdCardsUntil` card hold) are released
   * when it ends (nothing else drains the queue then). One timer, at the end plus 50 ms but at most
   * QUIET_HOLD_POLL_MS away, since a card hold ends early when its global is set; a hold still
   * running looks again.
   */
  _watchQuietHold() {
    const held = this._cardsHeld();
    if (!held || this._quietHoldTimer || typeof setTimeout !== 'function') return;
    const left = Math.min(held + 50, NPCBarkSystem.QUIET_HOLD_POLL_MS) - 50;
    this._quietHoldTimer = setTimeout(() => {
      this._quietHoldTimer = null;
      if (this.deferredBarkQueue.length === 0) return;
      if (!this._shouldDefer()) this.drainDeferredBarks();
      else {
        // a card a panel held first, still waiting under the card hold, counts as held by it
        if (this._cardsHeld()) for (const p of this.deferredBarkQueue) p._cardHeld = true;
        this._watchDialogHold();
      }
    }, left + 50);
  }

  /** The open phone's back button counts unread texts in its other threads (review R2 M2); its contact list rows are refreshed. */
  _refreshPhoneUnread() {
    try {
      const m = window.MinigameFramework?.currentMinigame;
      if (m && !m._ending && m._sceneType === 'phone-chat') {
        m.ui?.refreshBackUnread?.();
        // The contact list's rows (preview, time, badge) show the text that just arrived
        m.ui?.refreshContactList?.();
      }
    } catch (e) { /* the phone closed meanwhile */ }
  }

  /** Compass point from the player to a speaker's sprite (hud-lanes.js arrowDirection), or null. */
  _speakerDirection(npcId) {
    try {
      const sprite = window.npcWorldBubbles?._spriteAndRoom?.(npcId)?.sprite;
      const player = window.player;
      if (!sprite || !player) return null;
      return arrowDirection({ x: player.x, y: player.y }, { x: sprite.x, y: sprite.y });
    } catch (e) { return null; }
  }

  /**
   * Add swipe-to-dismiss gesture to a bark element.
   * Swiping left or right past a threshold dismisses it; releasing short snaps it back.
   */
  _addSwipeGesture(el) {
    let startX = null;
    let startY = null;
    let isDragging = false;
    let hasSwiped = false;
    const SWIPE_THRESHOLD = 80;
    const MAX_VERTICAL = 50;

    // Capture-phase click interceptor: cancel click if the pointer was dragged
    el.addEventListener('click', e => {
      if (hasSwiped) { e.stopImmediatePropagation(); hasSwiped = false; }
    }, true);

    const onStart = (clientX, clientY) => {
      startX = clientX;
      startY = clientY;
      isDragging = true;
      hasSwiped = false;
      el.style.transition = 'none';
    };

    const onMove = (clientX, clientY) => {
      if (!isDragging || startX === null) return;
      if (Math.abs(clientY - startY) > MAX_VERTICAL) { isDragging = false; return; }
      const dx = clientX - startX;
      if (Math.abs(dx) > 5) hasSwiped = true;
      el.style.transform = `translateX(${dx}px)`;
      el.style.opacity = String(Math.max(0, 1 - Math.abs(dx) / SWIPE_THRESHOLD));
    };

    const onEnd = (clientX) => {
      if (!isDragging) return;
      isDragging = false;
      const dx = clientX - startX;
      startX = null;
      if (Math.abs(dx) >= SWIPE_THRESHOLD) {
        hasSwiped = true;
        const dir = dx > 0 ? 1 : -1;
        el.style.transition = 'transform 0.2s ease-out, opacity 0.2s ease-out';
        el.style.transform = `translateX(${dir * 300}px)`;
        el.style.opacity = '0';
        setTimeout(() => this._removeBark(el), 200);
      } else {
        hasSwiped = false;
        el.style.transition = 'transform 0.3s ease-out, opacity 0.3s ease-out';
        el.style.transform = '';
        el.style.opacity = '';
      }
    };

    el.addEventListener('touchstart', e => onStart(e.changedTouches[0].clientX, e.changedTouches[0].clientY), { passive: true });
    el.addEventListener('touchmove',  e => onMove(e.changedTouches[0].clientX,  e.changedTouches[0].clientY), { passive: true });
    el.addEventListener('touchend',   e => onEnd(e.changedTouches[0].clientX));

    el.addEventListener('mousedown', e => {
      onStart(e.clientX, e.clientY);
      const onMouseMove = ev => onMove(ev.clientX, ev.clientY);
      const onMouseUp   = ev => {
        onEnd(ev.clientX);
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup',   onMouseUp);
      };
      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup',   onMouseUp);
    });
  }
  
  async openPhoneChat(payload) {
    const { npcId, npcName, avatar, inkStoryPath, startKnot } = payload;
    
    console.log('📱 Opening phone chat for NPC:', npcId, 'with payload:', payload);
    
    // Get NPC data from manager if available. main.js builds the bark system before the
    // manager, so this.npcManager is unset in game; without the global fallback the NPC's
    // phoneTheme and phoneId were lost and a terminal device opened as the player's phone.
    let npcData = null;
    const manager = this.npcManager || (typeof window !== 'undefined' ? window.npcManager : null);
    if (manager) {
      npcData = manager.getNPC(npcId);
      console.log('📋 NPC data from manager:', npcData);
    }

    // Build minigame params
    const params = {
      npcId: npcId,
      npcName: (npcData?.shownName && manager.contactShownName?.(npcData)) || npcName || (npcData && npcData.displayName) || npcId,
      avatar: avatar || (npcData && npcData.avatar),
      inkStoryPath: inkStoryPath || (npcData && npcData.storyPath),
      // Only a knot the text itself names (sendTimedMessage.targetKnot, a mapping's knot).
      // Falling back to npc.currentKnot made every notification click an explicit jump:
      // phone-chat then cleared the thread and re-ran the last knot entered, instead of
      // reopening the saved conversation (E10/E13). Without a knot it reopens the thread.
      startKnot: startKnot || null,
      phoneId: npcData?.phoneId,
      theme: npcData?.phoneTheme
    };
    
    console.log('📱 Final params for phone chat:', params);

    // Try MinigameFramework first (if in game with Phaser)
    if (window.MinigameFramework && typeof window.MinigameFramework.startMinigame === 'function') {
      const go = () => window.MinigameFramework.startMinigame('phone-chat', null, params);
      // The phone pose shows a moment before the phone opens (systems/player-poses.js)
      if (window.playerPoses?.openWithPhoneLead) window.playerPoses.openWithPhoneLead(go); else go();
      console.log('✅ Opened phone chat via MinigameFramework');
      return;
    }
    
    // Try dynamic import as fallback
    try {
      const module = await import('../minigames/phone-chat/phone-chat-minigame.js');
      if (module.PhoneChatMinigame) {
        if (window.MinigameFramework && typeof window.MinigameFramework.startMinigame === 'function') {
          window.MinigameFramework.startMinigame('phone-chat', null, params);
          console.log('✅ Opened phone chat via dynamic import + MinigameFramework');
          return;
        }
      }
    } catch (error) {
      console.warn('⚠️ Could not dynamically import phone-chat minigame:', error);
    }
    
    // Final fallback: create inline phone UI for testing environments without Phaser
    console.log('Using inline fallback phone UI (no Phaser/MinigameFramework)');
    this.createInlinePhoneUI(params);
  }

  createInlinePhoneUI(params) {
    // Create a simple phone-like chat UI inline
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position: fixed; top: 0; left: 0; right: 0; bottom: 0;
      background: rgba(0,0,0,0.8); z-index: 10000;
      display: flex; align-items: center; justify-content: center;
    `;

    const phone = document.createElement('div');
    phone.style.cssText = `
      width: 360px; height: 600px; background: #1a1a1a;
      border: 2px solid #333; display: flex; flex-direction: column;
      font-family: sans-serif;
    `;

    // Header
    const header = document.createElement('div');
    header.style.cssText = `
      background: #2a2a2a; padding: 16px; border-bottom: 2px solid #333;
      display: flex; align-items: center; justify-content: space-between;
    `;
    // The NPC name is author text: set as textContent below, never markup
    header.innerHTML = `
      <span style="color: white; font-weight: bold;"></span>
      <button id="phone-close" style="background: #d32f2f; color: white; border: none; padding: 4px 12px; cursor: pointer;">Close</button>
    `;

    const shownDef = params.npcId ? (this.npcManager || window.npcManager)?.getNPC?.(params.npcId) : null;
    if (shownDef?.shownName) header.querySelector('span').dataset.shownNameOf = shownDef.id;
    header.querySelector('span').textContent = (shownDef?.shownName && (this.npcManager || window.npcManager)?.contactShownName?.(shownDef))
      || params.npcName || 'Chat';

    // Messages container
    const messages = document.createElement('div');
    messages.id = 'phone-messages';
    messages.style.cssText = `
      flex: 1; overflow-y: auto; padding: 16px; background: #0a0a0a;
    `;

    // Choices container
    const choices = document.createElement('div');
    choices.id = 'phone-choices';
    choices.style.cssText = `
      padding: 12px; background: #1a1a1a; border-top: 2px solid #333;
      display: flex; flex-direction: column; gap: 8px;
    `;

    phone.appendChild(header);
    phone.appendChild(messages);
    phone.appendChild(choices);
    overlay.appendChild(phone);
    document.body.appendChild(overlay);

    // Close handler
    header.querySelector('#phone-close').addEventListener('click', () => {
      document.body.removeChild(overlay);
    });

    // Load and run Ink story
    if (params.inkStoryPath && window.InkEngine) {
      this.runInlineStory(params, messages, choices);
    } else {
      messages.innerHTML = '<div style="color: #999; text-align: center; margin-top: 50%;">No story path provided or InkEngine not loaded</div>';
    }
  }

  async runInlineStory(params, messagesContainer, choicesContainer) {
    try {
      // Fetch story JSON using Rails API endpoint
      const gameId = window.breakEscapeConfig?.gameId;
      const endpoint = gameId 
        ? `/break_escape/games/${gameId}/ink?npc=${encodeURIComponent(params.npcId)}`
        : params.inkStoryPath;  // Fallback to provided path if no gameId
      
      const response = await fetch(endpoint);
      const storyJson = await response.json();

      // Create engine instance
      const engine = new window.InkEngine();
      engine.loadStory(storyJson);

      // Set NPC name variable if the story supports it
      try {
        engine.setVariable('npc_name', params.npcName || params.npcId);
        console.log('✅ Set npc_name variable to:', params.npcName || params.npcId);
      } catch (e) {
        console.log('⚠️ Story does not have npc_name variable (this is ok)');
      }

      console.log('📖 Story loaded, navigating to knot:', params.startKnot);

      // Navigate to start knot if specified
      if (params.startKnot) {
        engine.goToKnot(params.startKnot);
        console.log('✅ Navigated to knot:', params.startKnot);
      }

      // Display conversation history first
      if (this.npcManager) {
        const history = this.npcManager.getConversationHistory(params.npcId);
        console.log(`📜 Loading ${history.length} messages from history for NPC: ${params.npcId}`);
        console.log('History content:', history);
        
        history.forEach(msg => {
          const msgDiv = document.createElement('div');
          if (msg.type === 'player') {
            msgDiv.style.cssText = `
              background: #4a9eff; color: white; padding: 10px;
              border-radius: 8px; margin-bottom: 8px; max-width: 80%;
              margin-left: auto; text-align: right;
            `;
          } else {
            msgDiv.style.cssText = `
              background: #2a5a8a; color: white; padding: 10px;
              border-radius: 8px; margin-bottom: 8px; max-width: 80%;
            `;
          }
          msgDiv.textContent = displayDashes(msg.text);
          messagesContainer.appendChild(msgDiv);
        });
        
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
      }

      // Continue story and render
      const continueStory = (playerChoiceText = null) => {
        console.log('📖 Continuing story...');
        
        // If player made a choice, show it as a player message and record it
        if (playerChoiceText) {
          const playerMsg = document.createElement('div');
          playerMsg.style.cssText = `
            background: #4a9eff; color: white; padding: 10px;
            border-radius: 8px; margin-bottom: 8px; max-width: 80%;
            margin-left: auto; text-align: right;
          `;
          playerMsg.textContent = displayDashes(playerChoiceText);
          messagesContainer.appendChild(playerMsg);
          messagesContainer.scrollTop = messagesContainer.scrollHeight;
          
          // Record player choice in history
          if (this.npcManager) {
            this.npcManager.addMessage(params.npcId, 'player', playerChoiceText);
          }
        }
        
        const result = engine.continue();
        
        console.log('Story result:', {
          text: result.text,
          textLength: result.text ? result.text.length : 0,
          choicesCount: result.choices ? result.choices.length : 0,
          canContinue: result.canContinue
        });
        
        // Add NPC message if there's text and record it
        if (result.text && result.text.trim()) {
          const msg = document.createElement('div');
          msg.style.cssText = `
            background: #2a5a8a; color: white; padding: 10px;
            border-radius: 8px; margin-bottom: 8px; max-width: 80%;
          `;
          msg.textContent = displayDashes(result.text.trim());
          messagesContainer.appendChild(msg);
          messagesContainer.scrollTop = messagesContainer.scrollHeight;
          console.log('✅ Message added:', result.text.trim().substring(0, 50) + '...');
          
          // Record NPC message in history
          if (this.npcManager) {
            this.npcManager.addMessage(params.npcId, 'npc', result.text.trim());
          }
        } else {
          console.warn('⚠️ No text in result');
        }

        // Clear and add choices
        choicesContainer.innerHTML = '';
        if (result.choices && result.choices.length > 0) {
          console.log('✅ Adding', result.choices.length, 'choices');
          result.choices.forEach((choice, index) => {
            const btn = document.createElement('button');
            btn.style.cssText = `
              background: #4a9eff; color: white; border: 2px solid #6ab0ff;
              padding: 10px; cursor: pointer; font-size: 14px;
              transition: background 0.2s;
            `;
            btn.textContent = displayDashes(choice.text);
            btn.addEventListener('mouseenter', () => {
              btn.style.background = '#6ab0ff';
            });
            btn.addEventListener('mouseleave', () => {
              btn.style.background = '#4a9eff';
            });
            btn.addEventListener('click', () => {
              console.log('Choice selected:', index, choice.text);
              engine.choose(index);
              // Pass the choice text so it appears as a player message
              continueStory(choice.text);
            });
            choicesContainer.appendChild(btn);
          });
        } else if (!result.canContinue) {
          // Story ended
          console.log('📕 Story ended');
          const endMsg = document.createElement('div');
          endMsg.style.cssText = 'color: #999; text-align: center; padding: 12px; font-style: italic;';
          endMsg.textContent = '— End of conversation —';
          messagesContainer.appendChild(endMsg);
          messagesContainer.scrollTop = messagesContainer.scrollHeight;
        } else {
          console.log('⚠️ No choices but story can continue');
        }
      };

      continueStory();
    } catch (err) {
      console.error('❌ Failed to run inline story:', err);
      // The error can quote ink text: plain text only
      const errEl = document.createElement('div');
      errEl.style.cssText = 'color: #f44; padding: 16px;';
      errEl.textContent = `Error loading story: ${err?.message ?? err}`;
      messagesContainer.replaceChildren(errEl);
    }
  }
}

// How often a bark held behind a dialog checks whether the dialog has closed (_watchDialogHold)
NPCBarkSystem.DIALOG_HOLD_POLL_MS = 250;
// The longest _watchQuietHold waits before looking again (a card hold can end early, on its global)
NPCBarkSystem.QUIET_HOLD_POLL_MS = 500;

// The phone layout (ui/hud-lanes.js sets body.hud-compact; css/npc-barks.css uses the same class)
function compactHud() {
  try { return !!document?.body?.classList?.contains('hud-compact'); } catch (e) { return false; }
}
