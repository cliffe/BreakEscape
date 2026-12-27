import { applyActions } from '../systems/apply-actions.js';
import { parseLiteral } from '../utils/parse-literal.js';

// `quietMs` (a timer key): a quiet moment that opens when the timer fires, so a scripted change plays in sight.
// While it lasts the HUD caption (ui/info-label.js) says nothing, info and success toasts are held (through
// window.expectPanelWithin, the hold a panel about to open uses) and the combat hint waits (systems/combat-input.js).
// Warnings, errors and NPC speech still show. It ends early when a minigame opens or the player is knocked out.
// Wall clock (Date.now), module memory only: a reload starts with no quiet moment, so it can never stick.
let quietEndsAt = 0;

/** Milliseconds left in the current quiet moment (0 when there is none). */
export function scenarioQuietLeftMs(now = Date.now()) {
  return Math.max(0, quietEndsAt - now);
}

// `holdCardsUntil` (a timer key beside quietMs): {"global": name, "maxMs": n}. From the moment the timer's quiet
// moment opens, bark cards (systems/npc-barks.js) stay held until that global is true, the player goes down, or maxMs
// (from the opening, clamped 0-60000, 60000 when left out) has passed. A minigame opening does not end it (the panel
// hold covers that). Info and success toasts are held with the cards (_tendCardHold), since on a phone one covers the
// scene as a card does; captions and the combat hint follow the quiet moment alone, and warnings and errors still show.
// Module memory only, like the quiet moment: a reload starts with none.
let cardHold = null;   // { endsAt, global }

/** Milliseconds left of the `holdCardsUntil` hold (0 when none, or its global is set, or the player is down). */
export function scenarioCardHoldLeftMs(now = Date.now()) {
  if (!cardHold) return 0;
  const left = cardHold.endsAt - now;
  let over = !(left > 0);
  try { if (!over && window.gameState?.globalVariables?.[cardHold.global]) over = true; } catch (error) { /* keep */ }
  try { if (!over && (window.breakEscapeRespawning === true || window.playerIsKnockedOut?.() === true)) over = true; } catch (error) { /* keep */ }
  if (over) { cardHold = null; return 0; }
  return left;
}

/** How long bark cards are held: the longer of the quiet moment left and the `holdCardsUntil` hold left. */
export function scenarioCardsHeldMs(now = Date.now()) {
  return Math.max(scenarioQuietLeftMs(now), scenarioCardHoldLeftMs(now));
}

/** Open a `holdCardsUntil` hold (spec as in the timer). A spec with no global, or maxMs 0, opens none. */
export function beginScenarioCardHold(spec, now = Date.now()) {
  if (!spec || typeof spec !== 'object' || typeof spec.global !== 'string' || !spec.global) return;
  const max = spec.maxMs === undefined ? CARD_HOLD_MAX_MS : Math.round(Number(spec.maxMs)) || 0;
  const ms = Math.min(Math.max(max, 0), CARD_HOLD_MAX_MS);
  if (!ms) return;
  try { if (window.gameState?.globalVariables?.[spec.global]) return; } catch (error) { /* open it */ }
  cardHold = { endsAt: now + ms, global: spec.global };
}

/** Drop any `holdCardsUntil` hold (tests, teardown). */
export function endScenarioCardHold() { cardHold = null; }

// `holdCardsUntil.maxMs`: the longest a card hold can last
const CARD_HOLD_MAX_MS = 60000;
// How far ahead a running card hold keeps toasts held, renewed each tick
const CARD_HOLD_TOAST_MS = 800;

// Mission over: once the server has concluded the mission, scenario timers and bars stop for good (no count, no
// fire, no start, off the HUD), so a finished game never changes by itself. Over means the server concluded it on
// this page (objectives-manager handleMissionConcluded, music/scenario-music-events.js credits; both call
// window.endScenarioTimersForMission) or the page loaded a finished game (breakEscapeConfig.missionConcludedAt).
// A Cyber Aware episode concludes before its debrief and keeps its timers, so it is never over here.
// Kept on window, not in module memory: test harnesses load this file more than once.
/** True once the mission is over for the scenario timers. The HUD widget reads it through window. */
export function scenarioTimersMissionOver() {
  try {
    const cfg = window.breakEscapeConfig;
    if (cfg?.missionTitleStyle === 'ca') return false;
    return window.__scenarioTimersMissionEnded === true || !!cfg?.missionConcludedAt;
  } catch (error) { return false; }
}

/**
 * Frozen: the final debrief has begun (systems/ending-check.js debriefBegun, saved as __debrief_begun). Nothing
 * counts, shows or fires, but the time left is kept, so a refused ending or a backed-out debrief carries on from
 * where it stood. Never for Cyber Aware.
 */
export function scenarioTimersFrozen() {
  try {
    if (window.breakEscapeConfig?.missionTitleStyle === 'ca') return false;
    return window.endingCheck?.debriefBegun?.() === true;
  } catch (error) { return false; }
}

/** Over or frozen: no scenario timer, timed message, timed conversation or timed mail moves. */
export function scenarioTimersStopped() {
  return scenarioTimersMissionOver() || scenarioTimersFrozen();
}

/**
 * Epoch ms the current stop began (the debrief's own stamp when it has one), or null while nothing is stopped.
 * Things armed at or after it (a debrief's own call or text) are not held by it. Kept on window.
 */
export function scenarioTimersStoppedSince(now = Date.now()) {
  try {
    if (!scenarioTimersStopped()) { window.__scenarioTimersStopSince = null; return null; }
    const stamp = Number(window.__debriefBegunAt);
    const held = window.__scenarioTimersStopSince;
    let since = Number.isFinite(held) ? held : now;
    if (Number.isFinite(stamp) && stamp < since) since = stamp;
    window.__scenarioTimersStopSince = since;
    return since;
  } catch (error) { return null; }
}

/** The server concluded the mission on this page: stop the timers. */
export function endScenarioTimersForMission() {
  try { window.__scenarioTimersMissionEnded = true; } catch (error) { /* no window */ }
  // Saved with the time it began, so a reload can tell the ending's own texts and mail from older ones
  try { window.endingCheck?.beginDebrief?.('concluded'); } catch (error) { /* timers still stop */ }
}

/** An objectives reset (a run started again without a page load): timers count again. */
export function resumeScenarioTimersForMission() {
  try { window.__scenarioTimersMissionEnded = false; } catch (error) { /* no window */ }
}

/** End the quiet moment now and let held toasts go. Safe with none running. */
export function endScenarioQuiet() {
  if (!quietEndsAt) return;
  quietEndsAt = 0;
  try { window.clearExpectedPanel?.(); } catch (error) { /* nothing held */ }
}

/**
 * ScenarioTimerDispatcher - Manages timer execution for scenario events
 * 
 * Tracks elapsed game time and fires scenario timers when their delay is reached.
 * When a timer fires, executes its setGlobal action and notifies the UI widget.
 * 
 * Timers count game time, which resumes after a reload: the dispatcher takes its
 * start from the GameClock (systems/game-clock.js) and the fired/cancelled/started
 * state saved at the last sync (exportState, sent by state-sync.js).
 *
 * USAGE:
 *   window.scenarioTimerDispatcher = ScenarioTimerDispatcher.forGame(scenario, gameClock, saved, clockSavedElapsedMs);
 *   scenarioTimerDispatcher.update(elapsedMs);  // call from game update loop
 * 
 * @class ScenarioTimerDispatcher
 */
class ScenarioTimerDispatcher {
  /**
   * @constructor
   * @param {Object} scenario - Scenario JSON object with timers[] section
   * @param {Object} [opts]
   * @param {number} [opts.startTime] - epoch ms to count from (the GameClock's start)
   * @param {Object} [opts.saved] - the last sync's timer block (elapsedMs, fired, cancelled, started)
   * @param {number} [opts.clockSavedElapsedMs] - the clock's saved elapsed from the same save;
   *   places a started timer on the clock's timeline (forGame passes it only with a clock)
   */
  constructor(scenario, opts = {}) {
    this.scenario = scenario;
    this.timers = scenario.timers || [];
    this.firedTimers = new Set();  // Track which timers have already fired
    const now = Date.now();
    // Game-time start. forGame passes opts.startTime (the GameClock's start) whenever the
    // game has a clock, so the timers resume where they were instead of restarting from
    // zero (D14). Without one, the start is now minus opts.saved.elapsedMs (the elapsed
    // time saved at the last sync), and with neither it is now.
    const savedElapsed = Number(opts.saved?.elapsedMs);
    this.startTime = Number.isFinite(opts.startTime) ? opts.startTime
      : now - (Number.isFinite(savedElapsed) && savedElapsed > 0 ? savedElapsed : 0);
    // The clock ran under the title and Resume screens but the timers did not (update()), so the
    // same save can hold less timer time than clock time. Put that difference back, or a reload
    // takes it off the player's countdown.
    const clockStart = this.startTime;
    const held = Number.isFinite(opts.startTime) && opts.saved?.elapsedMs != null
      ? Number(opts.clockSavedElapsedMs) - savedElapsed : 0;
    if (held > 0) this.startTime += held;

    // ENG-02: per-timer start times for startOnGlobal timers.
    // null = dormant (waiting for startOnGlobal to fire); number = epoch ms when started.
    this._timerStartTimes = new Map();
    // ENG-02: timers aborted via cancelOnGlobal
    this._cancelledTimers = new Set();
    // ENG-02: event subscriptions for cleanup in destroy()
    this._eventSubs = [];
    // Timers whose give_item is still settling (or gave up for this page after its
    // retries): not fired yet, so a reload tries again, but update() leaves them alone.
    this._inFlight = new Set();
    // Timers that ran a complete_task on this page -> the ids of those tasks. Until the server has confirmed the task
    // the timer is saved as still running (_awaitingTaskSave), so the next load fires it again. Memory only.
    this._taskTimers = new Map();
    // Pending give_item retry timeouts, cleared in destroy()
    this._retryTimeouts = new Set();
    // `idleForMs` timers: when the player last became not busy (null while busy, or before the first update).
    // The idle run restarts from every close of a chat, phone chat or notes screen, and after a reload.
    this._idleSince = null;
    // Same, but only for a chat or phone chat (where a choice is recorded); memory only, never stored or synced.
    this._chatIdleSince = null;
    // `waitForScreens` timers: when the last screen (any minigame, or a busy screen) closed; memory only.
    this._screensWereOpen = false;
    this._screensClosedAt = null;
    // Item 12 (CA kit follow-ups): when a page-load overlay (the session-resume dialog, the title screen) came up
    // over the running game; null while none is. Timers wait under it, and its length is taken off at its close.
    this._overlayFrom = this._loadOverlayUp() ? now : null;
    // Timers that came due while the player was down (knocked out, or Respawn under way), or were restored by a
    // reload already overdue: they fire once the player is up, the Mission Brief has closed and the player is not
    // busy (update()). Memory only, never saved or synced: a held timer is not fired, so exportState saves it as
    // started and the reload restores it overdue, which puts it back here.
    this._heldForKo = new Set();
    // The freeze (the final debrief has begun): when it began here (null while not frozen), and startOnGlobal
    // timers whose global came on during it, started at the thaw. Memory only.
    // A page that loads frozen (a saved debrief) counts from this dispatcher's start: its saved values already stop
    // where the freeze began, and a save before its first frame must not count the gap either.
    this._frozenFrom = scenarioTimersFrozen() && !scenarioTimersMissionOver() ? now : null;
    this._startAfterThaw = new Set();
    // `holdInVmContext` timers (startOnGlobal only) stand still in the VM view (_holdVmTimers) and for the linger
    // after it: when the current stint began (null while not in one), when the VM view was left (null while in
    // it) and the frame the last stint was taken off on. Memory only.
    this._vmHoldFrom = null;
    this._vmReleasedAt = null;
    this._vmEndedFrame = null;
    this._vmListeners = [];
    this._hasVmHoldTimers = this.timers.some(t => this._isVmHoldTimer(t));
    if (this._hasVmHoldTimers) this._watchVmLeave();
    // Timers with "progressBar" (an NPC preparing something): their fill is accumulated time, kept by the
    // ProgressBarTimers class passed in (ui/progress-bar-timers.js, by core/game.js through forGame). A save
    // stores the filled time as the timer's `started` entry, so it comes back here.
    this._bars = typeof opts.ProgressBars === 'function'
      ? new opts.ProgressBars(this.timers, (opts.saved?.started && typeof opts.saved.started === 'object') ? opts.saved.started : {})
      : null;
    if (!this._bars && this.timers.some(t => t?.progressBar)) {
      console.warn('⚠️ progressBar timers need ProgressBarTimers (forGame); they stay dormant');
    }

    // Saved at the last sync (exportState): timers already fired or cancelled, and how
    // long each started startOnGlobal timer had been running.
    const saved = opts.saved && typeof opts.saved === 'object' ? opts.saved : null;
    const savedFired = new Set(Array.isArray(saved?.fired) ? saved.fired : []);
    const savedCancelled = new Set(Array.isArray(saved?.cancelled) ? saved.cancelled : []);
    const savedStarted = (saved?.started && typeof saved.started === 'object') ? saved.started : {};

    for (const timer of this.timers) {
      if (savedFired.has(timer.id)) {
        this.firedTimers.add(timer.id);
        window.scenarioTimerUI?.markFired(timer.id);
        continue;
      }
      if (savedCancelled.has(timer.id)) {
        this._cancelledTimers.add(timer.id);
        window.scenarioTimerUI?.markFired(timer.id);
        continue;
      }

      // Reload/late init: don't restart a timer that has already been cancelled
      // or has already done its job (all its setGlobal keys already hold the target value).
      // (Kept for games saved before timer state was synced.)
      const globalsNow = window.gameState?.globalVariables || {};
      if (timer.cancelOnGlobal && globalsNow[timer.cancelOnGlobal]) {
        this._cancelTimer(timer, 'cancelOnGlobal already set at init');
        continue;
      }
      // A complete_task timer sets its globals before its task is confirmed, so they do not show it is done: with
      // timer state in the save, `fired` alone says so.
      const holdsTask = !!saved && Array.isArray(timer.actions) && timer.actions.some(a => a?.type === 'complete_task');
      if (!holdsTask && timer.setGlobal && typeof timer.setGlobal === 'object') {
        const keys = Object.keys(timer.setGlobal);
        if (keys.length > 0 && keys.every(k => globalsNow[k] === timer.setGlobal[k])) {
          this.firedTimers.add(timer.id);
          window.scenarioTimerUI?.markFired(timer.id);
          console.log(`ℹ️ Timer ${timer.id} skipped at init (setGlobal keys already set)`);
          continue;
        }
      }

      if (timer.startOnGlobal) {
        // Check if the variable is already true at init (e.g. game reloaded mid-session).
        // Resume from the saved running time when there is one; otherwise (an older save,
        // or the trigger fired after the last sync) start counting now.
        const alreadySet = !!window.gameState?.globalVariables?.[timer.startOnGlobal];
        const ranMs = Number(savedStarted[timer.id]);
        let startedAt = null;
        if (alreadySet) {
          // Saved: ranMs is how long this timer had run in the dispatcher's own saved frame
          // (the save's timers block). The clock was restored to clockSavedElapsed at that
          // same save, so the timer started ranMs before that point on the clock's timeline.
          // Never mix in saved.elapsedMs here: a save from before the dispatcher counted from
          // the clock has it behind the clock's by the accumulated load gaps. With no clock
          // elapsed passed (same-save tests, no clock), the two frames are the same.
          // The fallback "now - ranMs" (no usable reference) ignores the clock's timeline,
          // so it only matches the clock when the clock's start is now minus its elapsed.
          if (Number.isFinite(ranMs) && ranMs >= 0) {
            const clockSaved = Number(opts.clockSavedElapsedMs);
            const ref = Number.isFinite(clockSaved) && clockSaved >= 0 ? clockSaved : savedElapsed;
            startedAt = Number.isFinite(ref) && ref >= ranMs
              ? Math.min(now, clockStart + (ref - ranMs))
              : now - ranMs;
          } else {
            startedAt = now;
          }
        }
        this._timerStartTimes.set(timer.id, startedAt);
        // A bar is held by its own rules every frame (update), so it never needs the overdue hold
        if (saved && !this._isBar(timer) && !timer.fireWhileKnockedOut && typeof startedAt === 'number' && now - startedAt >= timer.delayMs) this._heldForKo.add(timer.id);

        if (!alreadySet) {
          const eventName = `global_variable_changed:${timer.startOnGlobal}`;
          const handler = (payload) => {
            const value = payload?.value ?? window.gameState?.globalVariables?.[timer.startOnGlobal];
            if (value && this._timerStartTimes.get(timer.id) === null && this._stopped()) {
              // Frozen: it starts at the thaw if its global is still set (never once the mission is over)
              if (!this._missionOver()) this._startAfterThaw.add(timer.id);
              return;
            }
            if (value && this._timerStartTimes.get(timer.id) === null) {
              this._timerStartTimes.set(timer.id, Date.now());
              console.log(`⏱️ Timer ${timer.id} started (startOnGlobal: ${timer.startOnGlobal})`);
            }
          };
          window.eventDispatcher?.on(eventName, handler);
          this._eventSubs.push({ event: eventName, handler });
        }
      } else if (saved && !this._isBar(timer) && !timer.fireWhileKnockedOut && now - this.startTime >= timer.delayMs) {
        // A plain timer restored already overdue (a reload, not a new game)
        this._heldForKo.add(timer.id);
      }

      if (timer.cancelOnGlobal) {
        const eventName = `global_variable_changed:${timer.cancelOnGlobal}`;
        const handler = (payload) => {
          const value = payload?.value ?? window.gameState?.globalVariables?.[timer.cancelOnGlobal];
          if (value) {
            this._cancelTimer(timer, `cancelOnGlobal: ${timer.cancelOnGlobal}`);
          }
        };
        window.eventDispatcher?.on(eventName, handler);
        this._eventSubs.push({ event: eventName, handler });
      }
    }

    // `resumeNote` timers restored counting by a reload (see _deliverResumeNotes). A new game has no saved block.
    this._resumeNotes = new Set();
    if (saved) {
      for (const timer of this.timers) {
        if (!timer?.resumeNote || typeof timer.resumeNote !== 'object' || this.isDone(timer.id)) continue;
        if (typeof this.getTimerStartTime(timer) === 'number') this._resumeNotes.add(timer.id);
      }
    }

    this._replayTints(savedFired);

    // A landed player hit on a bar's NPC pauses that bar (player-combat.js applyDamage emits it)
    if (this._bars?.size) {
      const handler = (payload) => this._onPlayerHit(payload);
      window.eventDispatcher?.on(ScenarioTimerDispatcher.PLAYER_HIT_EVENT, handler);
      this._eventSubs.push({ event: ScenarioTimerDispatcher.PLAYER_HIT_EVENT, handler });
    }

    console.log(`⏱️ ScenarioTimerDispatcher initialized with ${this.timers.length} timer(s)`);
  }

  /**
   * After a reload, put back the object tints (tint_objects) of the timers that fired before it, in the order they
   * fired so a later colour wins. Only that action: the others (sounds, messages, rewards) had their moment.
   * A timer skipped by its condition is saved as fired too, and one's alarm may since have been called off, so a timer
   * counts only while every global it set to true is still true, or, with none, when it had no condition to fail.
   * @private
   */
  _replayTints(savedFired) {
    const globals = window.gameState?.globalVariables || {};
    for (const id of new Set([...savedFired, ...this.firedTimers])) {
      const timer = this.timers.find(t => t.id === id);
      const tints = Array.isArray(timer?.actions) ? timer.actions.filter(a => a?.type === 'tint_objects') : [];
      if (tints.length === 0) continue;
      const raised = Object.entries(timer.setGlobal || {}).filter(([, v]) => v === true).map(([k]) => k);
      const ran = raised.length > 0 ? raised.every(k => globals[k] === true) : !timer.condition;
      if (ran) applyActions(tints, { source: `timer:${id}:resume` });
    }
  }

  /**
   * The dispatcher a game starts with. It always counts from the game clock's start when
   * there is a clock, so the HUD timers and every other clock reader agree after a reload
   * however long the page took to load; `saved` (the last sync's timer block) only carries
   * the fired, cancelled and started state. `clockSavedElapsedMs` is the elapsed time the
   * clock was restored to (scenarioClock.elapsedMs, same save): a started timer's run time
   * is placed on the clock's timeline from it, which also holds for saves made when the
   * dispatcher's own elapsed time had drifted behind the clock's. With no clock it resumes
   * from its own saved elapsed time.
   */
  static forGame(scenario, gameClock, saved = null, clockSavedElapsedMs = undefined, ProgressBars = undefined) {
    const clockStart = gameClock?.startTime;
    const hasClock = Number.isFinite(clockStart);
    return new ScenarioTimerDispatcher(scenario, {
      startTime: hasClock ? clockStart : undefined,
      saved,
      ProgressBars,
      // The clock's saved elapsed only means something on the clock's timeline: with no
      // clock the dispatcher counts from its own saved elapsed, so the two must not mix.
      clockSavedElapsedMs: hasClock ? clockSavedElapsedMs : undefined
    });
  }

  /**
   * Epoch ms a timer counts from: the game start, or (startOnGlobal) the moment its
   * trigger fired; null while a startOnGlobal timer is dormant. The HUD widget reads
   * this so its countdown is always the one the dispatcher fires on.
   */
  getTimerStartTime(timer) {
    if (timer?.startOnGlobal) {
      const startedAt = this._timerStartTimes.get(timer.id);
      return (startedAt === null || startedAt === undefined) ? null : startedAt;
    }
    return this.startTime;
  }

  /**
   * Push every start time on by `ms`, so time spent paused (a modal over a paused game) does not count towards a
   * timer, the game's elapsed time or a reload's saved elapsed values.
   */
  shiftTimers(ms, { clock: shiftClock = true, now = Date.now() } = {}) {
    if (!Number.isFinite(ms) || ms <= 0) return;
    // A VM stint under way moves with the start times, so the pause is not taken off twice at its release.
    // A stint that began inside the pause starts now; one from before it keeps its earlier part
    if (typeof this._vmHoldFrom === 'number') this._vmHoldFrom = Math.min(now, this._vmHoldFrom + ms);
    if (typeof this._vmReleasedAt === 'number') this._vmReleasedAt = Math.min(now, this._vmReleasedAt + ms);
    if (Number.isFinite(this.startTime)) this.startTime += ms;
    if (Number.isFinite(this._idleSince)) this._idleSince += ms;
    if (Number.isFinite(this._chatIdleSince)) this._chatIdleSince += ms;
    if (Number.isFinite(this._screensClosedAt)) this._screensClosedAt += ms;
    // A save made during the pause read the clock ahead; take the pause off this tab's high-water mark too. The server
    // keeps the larger value, so a save that already went out still restores slightly ahead after a reload
    if (Number.isFinite(this._exportedMs)) this._exportedMs = Math.max(0, this._exportedMs - ms);
    for (const [id, startedAt] of this._timerStartTimes) {
      if (typeof startedAt === 'number') this._timerStartTimes.set(id, startedAt + ms);
    }
    // The game clock counts wall time too: one call moves both, so there is no second path to forget.
    // { clock: false } leaves it: under a load overlay the world keeps running, so game time must not step back
    const clock = shiftClock && typeof window !== 'undefined' ? window.gameClock : null;
    if (clock && Number.isFinite(clock.startTime)) clock.startTime += ms;
    if (clock && Number.isFinite(clock._exportedMs)) clock._exportedMs = Math.max(0, clock._exportedMs - ms);
  }

  /** True once the mission is over (scenarioTimersMissionOver); notes when it was first seen. @private */
  _missionOver(now = Date.now()) {
    if (!scenarioTimersMissionOver()) { this._overAt = null; return false; }
    if (!Number.isFinite(this._overAt)) this._overAt = Math.min(now, scenarioTimersStoppedSince(now) ?? now);
    return true;
  }

  /** True while over or frozen (the final debrief has begun). @private */
  _stopped(now = Date.now()) {
    return this._missionOver(now) || this._frozen(now);
  }

  /** True while frozen; notes when the freeze began. @private */
  _frozen(now = Date.now()) {
    if (!scenarioTimersFrozen()) return false;
    if (!Number.isFinite(this._frozenFrom)) this._frozenFrom = Math.min(now, scenarioTimersStoppedSince(now) ?? now);
    return true;
  }

  /**
   * The freeze has ended (a refused ending, a backed-out debrief): the frozen time is not counted. Called once per
   * freeze, from update() or a save (exportState), whichever comes first; the timers it held start in update()
   * (_startThawed). @private
   */
  _thaw(now) {
    const away = now - this._frozenFrom;
    this._frozenFrom = null;
    if (away > 0) this.shiftTimers(away, { clock: false, now });
    // The stop is over: the next one notes its own start, not this one's (window.__scenarioTimersStopSince)
    scenarioTimersStoppedSince(now);
  }

  /** startOnGlobal timers whose global came on while frozen start now, if it is still set (update only). @private */
  _startThawed(now) {
    const globals = window.gameState?.globalVariables || {};
    for (const id of this._startAfterThaw) {
      const timer = this.timers.find(t => t.id === id);
      if (timer && globals[timer.startOnGlobal] && this._timerStartTimes.get(id) === null) this._timerStartTimes.set(id, now);
    }
    this._startAfterThaw.clear();
  }

  /** True once a timer has fired (or was skipped by its condition) or was cancelled. */
  isDone(timerId) {
    return this.firedTimers.has(timerId) || this._cancelledTimers.has(timerId);
  }

  /** True while any timer is counting down: a plain one not yet done, or a started startOnGlobal one. */
  isCounting() {
    if (this._stopped()) return false;
    return this.timers.some(t => !this.isDone(t.id) &&
      (!t.startOnGlobal || typeof this._timerStartTimes.get(t.id) === 'number'));
  }

  /**
   * Timer state for the server (state-sync.js, as scenarioClock.timers), so a reload
   * resumes the timers: elapsed game time, fired and cancelled ids, and how long each
   * started startOnGlobal timer has been running.
   */
  exportState(now = Date.now()) {
    const unsaved = this._awaitingTaskSave();
    const done = (id) => this.isDone(id) && !unsaved.has(id);
    // A thaw no frame has seen yet (a save straight after "not yet"): take the frozen time off here, as update()
    // would, so it is never saved as elapsed. Only the shift: nothing starts or fires inside a save.
    if (Number.isFinite(this._frozenFrom) && !scenarioTimersMissionOver() && !scenarioTimersFrozen()) this._thaw(now);
    // Under a load overlay nothing counts (update), so a save made then (state-sync interval, pagehide) measures at
    // the moment the overlay came up. Otherwise the server keeps the larger value and the overlay's length is saved.
    if (this._overlayFrom !== null && this._overlayFrom !== undefined) now = Math.min(now, this._overlayFrom);
    const started = {};
    // Mission over: nothing runs, so time stops where it ended and no run time is sent (the server keeps the last
    // values it had, and fired/cancelled as ever), which also ends state-sync's fast countdown saves
    const over = this._missionOver(now);
    if (over) now = Math.min(now, this._overAt, Number.isFinite(this._frozenFrom) ? this._frozenFrom : Infinity);
    // Frozen (the final debrief has begun): the time left is saved as it stood when the freeze began
    else if (this._frozen(now)) now = Math.min(now, this._frozenFrom);
    for (const [id, startedAt] of over ? [] : this._timerStartTimes) {
      if (typeof startedAt !== 'number' || done(id)) continue;
      // A save from inside the VM view (a hidden tab) counts none of the stint
      const held = typeof this._vmHoldFrom === 'number' && this._isVmHoldTimer(this.timers.find(t => t.id === id));
      started[id] = Math.max(0, (held ? Math.min(now, this._vmHoldFrom) : now) - startedAt);
    }
    // A bar saves its filled time instead (it only grows, as the server's kept maximum expects). The remaining hit
    // pause is not saved: the server keeps only these keys, and a reload loses at most one pause.
    for (const timer of over ? [] : this.timers) {
      if (!this._isBar(timer) || done(timer.id) || this.getTimerStartTime(timer) === null) continue;
      started[timer.id] = Math.round(this._bars.filledMs(timer.id));
    }
    // Never lower than an earlier save: a pause moves startTime forward (shiftTimers)
    this._exportedMs = Math.max(this._exportedMs || 0, now - this.startTime, 0);
    return {
      elapsedMs: this._exportedMs,
      fired: Array.from(this.firedTimers).filter(id => !unsaved.has(id)),
      cancelled: Array.from(this._cancelledTimers),
      started
    };
  }

  /**
   * Fired timers whose complete_task is not settled yet: its POST is out or waiting for a retry, the ending question
   * is up, the ending is held ("Keep going"), or the server refused it (a lost session asks for a reload). Saved as
   * fired, the task would be lost for good with a page closed now: nothing else completes a plain custom task on
   * reload, and the server never takes a fired timer back. So the next load fires the timer again, with all its
   * actions; a task the server still refuses is refused again.
   * @private
   * @returns {Set<string>} timer ids
   */
  _awaitingTaskSave() {
    const tasks = window.objectivesManager?.taskIndex;
    const open = (id) => !!tasks?.[id] && tasks[id].status !== 'completed' && tasks[id].status !== 'skipped';
    const out = new Set();
    for (const [timerId, taskIds] of this._taskTimers) {
      if (!this._cancelledTimers.has(timerId) && taskIds.some(open)) out.add(timerId);
    }
    return out;
  }

  /**
   * Run a timer's actions, noting the tasks its complete_task actions really started (one whose condition failed is
   * not noted). A task whose ending the player already holds is left to the hold: after a reload the panel button is
   * back, and firing the timer again must not ask the question a second time.
   * @private
   */
  _runActions(timer) {
    const om = window.objectivesManager;
    const record = window.endingCheck?.hasHeld?.() ? window.gameState?.globalVariables?.__ending_held : null;
    const isHeld = (a) => a?.type === 'complete_task' && !!a.taskId && record?.taskId === a.taskId;
    const gives = applyActions(timer.actions.filter(a => !isHeld(a)), { source: `timer:${timer.id}` }) || [];
    // completeTask marks the task before its first await, so this is settled by now
    const begun = (a) => {
      const task = a?.type === 'complete_task' ? om?.taskIndex?.[a.taskId] : null;
      return !!task && (isHeld(a) || task.status === 'completing' || !!task._endingChecking);
    };
    const taskIds = timer.actions.filter(begun).map(a => a.taskId);
    if (taskIds.length > 0) this._taskTimers.set(timer.id, taskIds);
    return gives;
  }

  /**
   * Cancel a timer and stop its HUD countdown
   * @private
   */
  _cancelTimer(timer, reason) {
    this._cancelledTimers.add(timer.id);
    this._heldForKo?.delete(timer.id);
    window.scenarioTimerUI?.markFired(timer.id);
    console.log(`🚫 Timer ${timer.id} cancelled (${reason})`);
  }

  /**
   * Update timer state (call once per game loop tick)
   * Pass the current timestamp to calculate elapsed time from dispatcher initialization
   * @param {number} currentTimeMs - Current timestamp in milliseconds (e.g., Date.now())
   */
  update(currentTimeMs) {
    // Mission over: nothing counts or fires again, and a quiet moment or card hold still open lets go
    if (this._missionOver(currentTimeMs)) {
      if (quietEndsAt) endScenarioQuiet();
      if (cardHold) endScenarioCardHold();
      return;
    }
    // Frozen: nothing counts or fires; at the thaw the frozen time is taken off every start time
    if (this._frozen(currentTimeMs)) {
      if (quietEndsAt) endScenarioQuiet();
      if (cardHold) endScenarioCardHold();
      return;
    }
    if (Number.isFinite(this._frozenFrom)) this._thaw(currentTimeMs);
    else scenarioTimersStoppedSince(currentTimeMs);   // nothing stopped: forget any earlier stop's start
    if (this._startAfterThaw.size) this._startThawed(currentTimeMs);
    // A reload boots the world under the Resume / Start over dialog (and a new game under the title screen), with the
    // clock running. Nothing counts while it is up: its length is pushed off every start time when it closes, as a
    // paused modal's is, so a kit idle timer neither comes due nor lapses under it.
    if (this._loadOverlayUp()) {
      if (this._overlayFrom === null) this._overlayFrom = currentTimeMs;
      return;
    }
    if (this._overlayFrom !== null) {
      const away = currentTimeMs - this._overlayFrom;
      this._overlayFrom = null;
      // Scenario timers only: the world ran under the dialog, so the game clock (message and bark stamps,
      // visible countdowns) is left alone
      this.shiftTimers(away, { clock: false, now: currentTimeMs });
    }
    this._trackIdle(currentTimeMs);
    this._trackScreens(currentTimeMs);
    this._tendQuiet();
    this._tendCardHold();
    this._holdVmTimers(currentTimeMs);
    this._holdForcedCallTimers(currentTimeMs);
    for (const timer of this.timers) {
      // Skip if already fired or cancelled, or its give_item is still settling
      if (this.firedTimers.has(timer.id)) continue;
      if (this._cancelledTimers.has(timer.id)) continue;
      if (this._inFlight.has(timer.id)) continue;
      if (timer.progressBar) continue; // run below, after every other timer
      if (this._vmHoldFrom !== null && this._isVmHoldTimer(timer)) continue; // standing still in the VM view

      // Determine elapsed time: per-timer for startOnGlobal timers, global otherwise
      let elapsedMs;
      if (timer.startOnGlobal) {
        const startedAt = this._timerStartTimes.get(timer.id);
        if (startedAt === null || startedAt === undefined) continue; // dormant
        elapsedMs = currentTimeMs - startedAt;
      } else {
        elapsedMs = currentTimeMs - this.startTime;
      }

      // Check if delay has elapsed. A waitUntilIdle timer that is due holds (nothing is
      // stored, so a reload resumes it from the same wall-clock arithmetic) until the
      // first frame the player is not busy.
      if (elapsedMs >= timer.delayMs) {
        // A cancel global that is set wins at zero, even when it was stored with no change event
        if (timer.cancelOnGlobal && window.gameState?.globalVariables?.[timer.cancelOnGlobal]) {
          this._cancelTimer(timer, `cancelOnGlobal: ${timer.cancelOnGlobal}`);
          continue;
        }
        // Knocked out, or Respawn under way: the clock keeps counting (00:00 on the HUD and the KO card) but the
        // beat waits, so its setGlobal, actions and the mappings they set off play where the player can see them.
        // `fireWhileKnockedOut: true` opts out (a timer that must end the run under the card).
        if (!timer.fireWhileKnockedOut && this._playerDown()) { this._heldForKo.add(timer.id); continue; }
        // Held by a knockout, or restored overdue: also wait out the Mission Brief and anything that keeps the
        // player busy, as waitUntilIdle does, so the beat is not buried under them after a reload.
        if (this._heldForKo.has(timer.id) && (window.missionBriefPending === true || this._playerBusy())) continue;
        const idleFor = Number(timer.idleForMs) > 0 ? Number(timer.idleForMs) : 0;
        if ((timer.waitUntilIdle || idleFor) && this._playerBusy()) continue;
        // `waitOutCombat: true`: also hold while the player is in a fight (player-damage-interrupt.js playerInFight)
        if (timer.waitOutCombat === true && this._playerInFight()) continue;
        // `holdWhileGlobal: "<name>"` or `["<name>", ...]`: also hold (not drop) while that global (any of them) is true,
        // so two tide creatures are never up together: each one's entry timer holds on the other's `_up` global
        if ([].concat(timer.holdWhileGlobal).some(name => typeof name === 'string' && window.gameState?.globalVariables?.[name] === true)) continue;
        // ...and under the "take the tutorial?" prompt, so a beat never lands behind the game's first question
        if (timer.waitUntilIdle && this._tutorialPromptUp()) continue;
        // `waitForScreens: true` (with waitUntilIdle): also hold while ANY minigame is open (a lock, container,
        // reader), then `settleMs` (0-10 s, default 0) after the last one closes, so the beat plays in sight.
        if (timer.waitUntilIdle && timer.waitForScreens === true) {
          // A panel about to open (the contents window that follows a lock, expectPanelWithin) holds it too, so the
          // beat cannot fire in the gap between the two. The expectation lapses by itself, so it never hangs.
          if (this._screenOpen() || this._panelExpected()) continue;
          const settle = Math.min(Math.max(Number(timer.settleMs) || 0, 0), ScenarioTimerDispatcher.SETTLE_MAX_MS);
          if (settle && this._screensClosedAt !== null && currentTimeMs - this._screensClosedAt < settle) continue;
        }
        // `idleForMs`: once due it also waits until the player has been idle that long since the last
        // time they were busy (a chat closed). The delay runs on regardless; the wait is only ever added to it.
        // `idleMaxWaitMs` (optional): the wait is capped. Once the timer has been due that long it fires after a shorter
        // quiet spell, min(idleForMs, 30 s), counted from the last time the player was busy. Never on the frame a chat,
        // phone, notes screen, VM or modal closes: a lapse right after a close would be unfair (the player was busy
        // through the cap and never had a chance). The spell restarts if they become busy again. So a player who keeps
        // reopening notes or a modal is not held off for good, once the timer has been due two caps the spell is
        // dropped for those; it then fires on the first frame the player is not busy. A chat or phone chat is where a
        // choice is recorded, so the spell still counts from its last close however late it is (a player who keeps
        // reopening chats is engaged, not stuck).
        const cap = Number(timer.idleMaxWaitMs) > 0 ? Number(timer.idleMaxWaitMs) : 0;
        const capped = cap > 0 && elapsedMs >= timer.delayMs + cap;
        if (idleFor) {
          const hardBound = cap > 0 && elapsedMs >= timer.delayMs + 2 * cap;
          const need = capped ? Math.min(idleFor, ScenarioTimerDispatcher.CAP_GRACE_MS) : idleFor;
          if (hardBound) {
            if (this._chatIdleSince === null || currentTimeMs - this._chatIdleSince < need) continue;
          } else if (this._idleSince === null || currentTimeMs - this._idleSince < need) continue;
        }
        this._lastFiredOk = null;
        this._fireTimer(timer);
        // `quietMs`: only when it really ran (a failed condition marks it fired and does nothing)
        if (Number(timer.quietMs) > 0 && this._lastFiredOk === timer.id) this._beginQuiet(timer);
      }
    }
    // After the timers: a beat restored overdue fires above on this same frame, and its note is then dropped
    if (this._resumeNotes.size) this._deliverResumeNotes(currentTimeMs);
    // Bars last: a cancel global set by another timer on this frame beats a bar filling on it, whatever the order
    for (const timer of this.timers) {
      if (timer.progressBar && !this.isDone(timer.id) && !this._inFlight.has(timer.id)) this._updateBar(timer, currentTimeMs);
    }
  }

  /**
   * `resumeNote` (a timer key): {"actions": [...], "condition": "...", "minRemainingMs": n}. After a reload that
   * restored the timer still counting, its actions run once, to say what is still pending (eh_lodge: "The lights are
   * still out." while the town's fix is on its way). Sent on the first frame a held beat could fire (the Mission Brief
   * closed, the player up and not busy), after the timers, and only if the timer has not fired or been cancelled, its
   * own condition and the note's hold, and at least minRemainingMs (default 0) is left. So a beat restored overdue,
   * or one that came due under the brief, is announced by itself and never next to a note saying it has not happened.
   * Checked once per page, whatever the outcome. Memory only. @private
   */
  _deliverResumeNotes(now) {
    if (window.missionBriefPending === true || this._playerDown() || this._playerBusy()) return;
    const ids = [...this._resumeNotes];
    this._resumeNotes.clear();
    const globals = window.gameState?.globalVariables || {};
    const holds = (cond) => {
      if (!cond) return true;
      try { return !!this._evaluateCondition(cond, globals); } catch (error) { return false; }
    };
    for (const id of ids) {
      const timer = this.timers.find(t => t.id === id);
      const note = timer?.resumeNote;
      if (!note || this.isDone(id) || this._inFlight.has(id)) continue;
      const startedAt = this.getTimerStartTime(timer);
      if (typeof startedAt !== 'number') continue;
      const left = timer.delayMs - (now - startedAt);
      if (left < Math.max(0, Number(note.minRemainingMs) || 0)) continue;
      if (!holds(timer.condition) || !holds(note.condition)) continue;
      if (Array.isArray(note.actions) && note.actions.length) applyActions(note.actions, { source: `timer_resume:${id}` });
    }
  }

  /** True for a timer this dispatcher runs as a progress bar. @private */
  _isBar(timer) {
    return !!timer && !!this._bars?.has(timer.id);
  }

  /** The "take the tutorial?" prompt is up: a plain overlay, not on the modal stack (systems/tutorial-manager.js). @private */
  _tutorialPromptUp() {
    return typeof document !== 'undefined' && !!document.querySelector?.('.tutorial-prompt-overlay');
  }

  /** True while the NPC a bar watches is knocked out (a restored KO included). @private */
  _barNpcDown(timer) {
    const npcId = timer.progressBar?.npc;
    try { return typeof npcId === 'string' && window.npcHostileSystem?.isNPCKO?.(npcId) === true; } catch (e) { return false; }
  }

  /**
   * True while a bar's fill stands still: the player is busy (_playerBusy: chat, phone, notes, modal, VM view),
   * in any other open minigame, under the Mission Brief or the tutorial prompt, knocked out or respawning, or the
   * tab is hidden.
   * (A page-load overlay stops update() altogether, and a paused game runs no frames.)
   */
  _barHeld() {
    if (window.missionBriefPending === true || this._playerDown() || this._playerBusy()) return true;
    if (typeof document !== 'undefined' && document.hidden === true) return true;
    if (this._tutorialPromptUp()) return true;
    try {
      const cur = window.MinigameFramework?.currentMinigame;
      if (cur && !cur._ending) return true;
    } catch (error) { /* read as none open */ }
    return false;
  }

  /**
   * One frame of a progress-bar timer. A knocked-out NPC ends it for good; a full bar fires through the normal
   * path, unless its cancelOnGlobal is already set (the knockout or the cancel wins a same-frame race).
   * @private
   */
  _updateBar(timer, currentTimeMs) {
    if (!this._bars) return;
    if (this.getTimerStartTime(timer) === null) return; // dormant
    if (this._barNpcDown(timer)) { this._cancelTimer(timer, `progressBar NPC ${timer.progressBar.npc} knocked out`); return; }
    if (!this._bars.tick(timer, currentTimeMs, this._barHeld())) return;
    if (this._barHeld()) return;
    if (timer.cancelOnGlobal && window.gameState?.globalVariables?.[timer.cancelOnGlobal]) {
      this._cancelTimer(timer, `cancelOnGlobal: ${timer.cancelOnGlobal}`);
      return;
    }
    this._fireTimer(timer);
  }

  /**
   * A landed player hit (CombatEvents.NPC_HIT_BY_PLAYER): every running bar watching that NPC pauses for its
   * pauseOnHitMs (restarted, not added), and the first time sets its firstPauseGlobal, if it has one.
   * @private
   */
  _onPlayerHit(payload) {
    const npcId = payload?.npcId;
    if (!npcId || !this._bars || this._stopped()) return;
    for (const timer of this.timers) {
      if (!this._isBar(timer) || timer.progressBar.npc !== npcId) continue;
      if (this.isDone(timer.id) || this._inFlight.has(timer.id) || this.getTimerStartTime(timer) === null) continue;
      if (this._barNpcDown(timer)) continue; // the knockout hit ends the bar instead
      this._bars.pause(timer);
      const g = timer.progressBar.firstPauseGlobal;
      if (typeof g === 'string' && g && !window.gameState?.globalVariables?.[g]) this._executeSetGlobal({ [g]: true });
    }
  }

  /**
   * The running bars for the HUD (ui/scenario-timer.js): started, not done, not settling, NPC up.
   * @returns {{ id: string, label: string, fraction: number, paused: boolean }[]}
   */
  progressBarsView() {
    const out = [];
    if (!this._bars || this._stopped()) return out;
    for (const timer of this.timers) {
      if (!this._isBar(timer) || this.isDone(timer.id) || this._inFlight.has(timer.id)) continue;
      if (this.getTimerStartTime(timer) === null || this._barNpcDown(timer)) continue;
      const v = this._bars.view(timer);
      const reveal = timer.progressBar.revealText;
      if (v) out.push({ id: timer.id, label: timer.label || '', fraction: v.fraction, paused: v.paused,
        ...(typeof reveal === 'string' && reveal ? { revealText: reveal } : {}) });
    }
    return out;
  }

  /**
   * Test bridge (systems/test-bridge/scenario-clock.js): fill every running bar by `ms`, as that much play with
   * the player standing still would. A held bar does not move, as in play.
   */
  advanceProgressBars(ms) {
    if (!this._bars || !(ms > 0) || this._barHeld() || this._stopped()) return;
    for (const timer of this.timers) {
      if (!this._isBar(timer) || this.isDone(timer.id) || this._inFlight.has(timer.id)) continue;
      if (this.getTimerStartTime(timer) === null || this._barNpcDown(timer)) continue;
      this._bars.advance(timer, ms);
    }
  }

  /** Unheld time until a running bar is full (fill left plus pause left), or null when it is not running. */
  progressBarRemainingMs(timer) {
    if (!this._isBar(timer) || this.isDone(timer.id) || this.getTimerStartTime(timer) === null) return null;
    return this._bars.remainingMs(timer);
  }

  /**
   * Open the timer's quiet moment (`quietMs`, clamped to QUIET_MAX_MS). A longer one already running is kept.
   * @private
   */
  _beginQuiet(timer) {
    const ms = Math.min(Math.max(Math.round(Number(timer.quietMs)) || 0, 0), ScenarioTimerDispatcher.QUIET_MAX_MS);
    if (!ms) return;
    const now = Date.now();
    quietEndsAt = Math.max(quietEndsAt, now + ms);
    try { window.expectPanelWithin?.(quietEndsAt - now, now); } catch (error) { /* toasts just show */ }
    // Toasts held by the window that just closed are let go moments before this: clear them as an opening screen
    // does (one barely seen is shown again afterwards).
    try { window.holdRecentNotifications?.(now); } catch (error) { /* they time out by themselves */ }
    // `holdCardsUntil`: cards stay held past the quiet moment, counted from now
    if (timer.holdCardsUntil) beginScenarioCardHold(timer.holdCardsUntil, now);
  }

  /**
   * End a quiet moment early when a minigame opens (it holds toasts itself) or the player goes down.
   * @private
   */
  _tendQuiet() {
    if (!scenarioQuietLeftMs()) { quietEndsAt = 0; return; }
    let open = false;
    try { const cur = window.MinigameFramework?.currentMinigame; open = !!cur && !cur._ending; } catch (error) { open = false; }
    if (open || this._playerDown()) endScenarioQuiet();
  }

  /**
   * Keep info and success toasts held while a `holdCardsUntil` hold runs. A short expectation is renewed each tick
   * rather than one set for the whole hold, so toasts go within CARD_HOLD_TOAST_MS of its global being set.
   * @private
   */
  _tendCardHold() {
    const left = scenarioCardHoldLeftMs();
    if (!left) return;
    try { window.expectPanelWithin?.(Math.min(left, CARD_HOLD_TOAST_MS)); } catch (error) { /* toasts just show */ }
  }

  /**
   * True while some code has said a panel is about to open (systems/notifications.js panelExpected, read through
   * window). A quiet moment and a card hold use the same expectation to hold toasts, so it is ignored while one runs: the later
   * timers of the scene must still play inside it.
   * @private
   */
  _panelExpected() {
    try {
      if (scenarioCardsHeldMs() > 0) return false;
      return window.panelExpected?.() === true;
    } catch (error) { return false; }
  }

  /**
   * True while a forced minigame (opened with disableClose: no X, no Esc, it closes itself) is on screen.
   * @returns {boolean}
   */
  _forcedMinigameOpen() {
    try {
      const cur = window.MinigameFramework?.currentMinigame;
      return !!cur && !cur._ending && cur.params?.disableClose === true;
    } catch (error) { return false; }
  }

  /**
   * True while the current forced minigame is waiting on a player choice (its chat choice
   * buttons are on screen). While lines are playing the player cannot act, so the clock holds;
   * the moment a choice appears the player can answer, so the clock must run again. Otherwise a
   * player who leaves a forced call open on its choice freezes the clock for ever (m07 friction).
   * Only chats render `.choice-button`, so other forced minigames are unaffected.
   * @returns {boolean}
   * @private
   */
  _forcedCallAwaitingChoice() {
    try {
      const cur = window.MinigameFramework?.currentMinigame;
      if (!cur || cur._ending) return false;
      const btns = cur.container?.querySelectorAll?.('.choice-button');
      if (!btns) return false;
      for (const el of btns) { if (el && el.offsetParent !== null) return true; }
      return false;
    } catch (error) { return false; }
  }

  /**
   * `holdWhileForced` timers (startOnGlobal only): the running time does not grow while a forced minigame is up.
   * The player cannot act in one (it has no way out), so a clock that ran through it would take things away
   * with no chance to answer. Each frame under one pushes the timer's start on by the frame's length, the way a
   * pause does (shiftTimers), so the HUD countdown, a save and a reload all see the clock stopped. The clock
   * runs as normal everywhere the player is free (an ordinary chat they can close included).
   * @private
   */
  _holdForcedCallTimers(currentTimeMs) {
    // Hold only while the player cannot act (a forced call playing its lines). A forced call
    // that is waiting on a player choice does NOT hold: the player can answer it, and leaving
    // it open on the choice must not buy unlimited time (m07 friction fix, Dec 2026).
    const forced = this._forcedMinigameOpen() && !this._forcedCallAwaitingChoice();
    const last = this._forcedTick;
    this._forcedTick = forced ? currentTimeMs : null;
    if (!forced || !Number.isFinite(last)) return;
    const dt = currentTimeMs - last;
    if (!(dt > 0)) return;
    for (const timer of this.timers) {
      if (!timer.holdWhileForced || !timer.startOnGlobal || this.isDone(timer.id)) continue;
      // The VM stint covers it, the frame that takes the stint off included
      if ((this._vmHoldFrom !== null || this._vmEndedFrame === currentTimeMs) && this._isVmHoldTimer(timer)) continue;
      const startedAt = this._timerStartTimes.get(timer.id);
      if (typeof startedAt === 'number') this._timerStartTimes.set(timer.id, startedAt + dt);
    }
  }

  /** A timer that opted in to standing still in the VM view. A progress bar holds by its own rules. @private */
  _isVmHoldTimer(timer) {
    return !!timer && timer.holdInVmContext === true && !!timer.startOnGlobal && !timer.progressBar;
  }

  /**
   * `holdInVmContext` timers: none of the time the player is in the VM view (isVmContextActive: a VM scene, the VM
   * Controls overlay, a hidden tab or a blurred window) counts, nor the VM_PAUSED_LINGER_MS after it, for as long
   * as the HUD reads PAUSED. The stint is stamped on its first held frame, or by _watchVmLeave when no frames run,
   * and taken off the start times on the first frame after the linger. Back in the view within the linger, the
   * same stint carries on.
   * @private
   */
  _holdVmTimers(currentTimeMs) {
    if (!this._hasVmHoldTimers) return;
    if (window.isVmContextActive?.()) {
      this._enterVm(currentTimeMs);
      return;
    }
    if (this._vmHoldFrom === null) return;
    if (this._vmReleasedAt === null) this._vmReleasedAt = currentTimeMs;
    if (currentTimeMs - this._vmReleasedAt < ScenarioTimerDispatcher.VM_PAUSED_LINGER_MS) return;
    this._endVmStint();
    this._vmEndedFrame = currentTimeMs;
  }

  /** In the VM view at `at`: start a stint, or carry on the one still lingering. @private */
  _enterVm(at) {
    // A linger that ran out with no frame since ends its own stint first
    if (this._vmReleasedAt !== null && at - this._vmReleasedAt >= ScenarioTimerDispatcher.VM_PAUSED_LINGER_MS) {
      this._endVmStint();
    }
    this._vmReleasedAt = null;
    this._vmHoldFrom = this._vmHoldFrom === null ? at : Math.min(this._vmHoldFrom, at);
  }

  /** Take a finished stint, up to the end of its linger, off the start times. @private */
  _endVmStint() {
    const end = this._vmReleasedAt + ScenarioTimerDispatcher.VM_PAUSED_LINGER_MS;
    for (const timer of this.timers) {
      if (!this._isVmHoldTimer(timer) || this.isDone(timer.id)) continue;
      const startedAt = this._timerStartTimes.get(timer.id);
      if (typeof startedAt !== 'number') continue;
      // A timer started during the stint only loses the time since it started
      const gap = end - Math.max(this._vmHoldFrom, startedAt);
      if (gap > 0) this._timerStartTimes.set(timer.id, startedAt + gap);
    }
    this._vmHoldFrom = null;
    this._vmReleasedAt = null;
  }

  /** A hidden or covered game runs no frames, so note the moment the player leaves. @private */
  _watchVmLeave() {
    const stamp = (at) => this._enterVm(at);
    const listen = (target, type, handler) => {
      if (!target?.addEventListener) return;
      target.addEventListener(type, handler);
      this._vmListeners.push({ target, type, handler });
    };
    if (typeof document !== 'undefined') {
      listen(document, 'visibilitychange', () => { if (document.hidden) stamp(Date.now()); });
    }
    listen(window, 'blur', () => {
      const at = Date.now();
      // vm-context-pause.js reads the blur in its own setTimeout, registered first; focus moving into one of the
      // page's iframes does not count
      setTimeout(() => { if (!this._destroyed && window.isVmContextActive?.()) stamp(at); }, 0);
    });
  }

  /** True while a `holdInVmContext` timer stands still: in the VM view and the linger after it (the HUD). */
  isHeldInVm(timer) {
    if (!this._isVmHoldTimer(timer) || this.isDone(timer.id) || this.getTimerStartTime(timer) === null) return false;
    return this._vmHoldFrom !== null;
  }

  /**
   * True while the player is down: knocked out (the hold starts with the knockout hit, a second before the card
   * shows) or Respawn under way (HP already reset, page not reloaded yet). Same test as npc-manager.js _koHold.
   * @private
   */
  _playerDown() {
    try {
      if (window.breakEscapeRespawning === true) return true;
      return window.playerIsKnockedOut?.() === true;
    } catch (error) { return false; }
  }

  /**
   * True while a page-load overlay covers the game: the session-resume dialog (games/show.html.erb sets
   * window.breakEscapeSessionOverlayShowing, see utils/session-overlay-pause.js) or the title screen.
   * The dialog flag is read first because both can be up at once on a reload (the title screen is built under
   * the Resume dialog), and the dialog is the one that lasts; MinigameFramework.isOpen is false while the title
   * scene is ending, which is the right answer for the moment it closes.
   * @private
   */
  _loadOverlayUp() {
    try {
      if (window.breakEscapeSessionOverlayShowing === true) return true;
      return !!window.MinigameFramework?.isOpen?.('title-screen');
    } catch (error) { return false; }
  }

  /**
   * Keep `_idleSince` (the start of the current idle run) while a timer with `idleForMs` is still waiting.
   * Costs nothing in a scenario without one.
   * @private
   */
  _trackIdle(currentTimeMs) {
    const waiting = this.timers.some(t => Number(t.idleForMs) > 0 && !this.firedTimers.has(t.id) && !this._cancelledTimers.has(t.id));
    if (!waiting) { this._idleSince = null; this._chatIdleSince = null; return; }
    if (this._chatOpen()) this._chatIdleSince = null;
    else if (this._chatIdleSince === null) this._chatIdleSince = currentTimeMs;
    if (this._playerBusy()) this._idleSince = null;
    else if (this._idleSince === null) this._idleSince = currentTimeMs;
  }

  /**
   * Note when the last screen closed, for `waitForScreens` timers' `settleMs`. Costs nothing without one.
   * @private
   */
  _trackScreens(currentTimeMs) {
    if (!this.timers.some(t => t.waitForScreens === true && !this.firedTimers.has(t.id) && !this._cancelledTimers.has(t.id))) return;
    const open = this._screenOpen();
    if (open) this._screensClosedAt = null;
    else if (this._screensWereOpen) this._screensClosedAt = currentTimeMs;
    this._screensWereOpen = open;
  }

  /**
   * True while any minigame window is open and not mid-close (locks, containers, readers, chats), or the player
   * is busy (`_playerBusy`). Used by `waitForScreens` timers.
   * @returns {boolean}
   */
  _screenOpen() {
    try {
      const cur = window.MinigameFramework?.currentMinigame;
      if (cur && !cur._ending) return true;
    } catch (error) { /* read as not open */ }
    return this._playerBusy();
  }

  /**
   * True while a person chat or phone chat is open (or a child screen opened from one): the screens where a
   * choice is recorded. A subset of `_playerBusy`.
   * @returns {boolean}
   */
  _chatOpen() {
    try {
      const fw = window.MinigameFramework;
      const chats = ['person-chat', 'phone-chat'];
      const cur = fw?.currentMinigame;
      if (fw?.isOpen) {
        for (const scene of chats) {
          if (fw.isOpen(scene) && !(cur && cur._ending)) return true;
        }
      }
      if (cur && !cur._ending && chats.includes(cur.params?.returnTo?.sceneType)) return true;
    } catch (error) { /* read as not open */ }
    return false;
  }

  /** True while the player is in a fight (window.playerInFight); false when it is missing or throws. @private */
  _playerInFight() {
    try { return window.playerInFight?.() === true; } catch (e) { return false; }
  }

  /**
   * True while the player is away from the game or in a screen that a timed event
   * should not interrupt: the VM context (flag station, VM launcher, VM controls, a hidden
   * tab or a window blurred to a console, read as core/game.js does, from window) or an open
   * conversation, phone chat or notebook (which also shows the mission brief), or a modal on the modal stack / game confirm. The recovery
   * console ('backup-recovery') is deliberately not busy. Used by `waitUntilIdle` timers.
   * @returns {boolean}
   */
  _playerBusy() {
    try {
      if (window.isVmContextActive?.()) return true;
      // A modal on the modal stack (a dialog over the game) or a game confirm is open. The mail client, OSINT browser,
      // intel board and PC container do not register with either, so they are not read as busy.
      if ((window.openModalCount?.() || 0) > 0 || window.gameConfirmOpen?.()) return true;
      // The rite screen (ui/rite-screen.js) is a modal over the running game: a timed chat waits for it to close
      if (typeof document !== 'undefined' && document.querySelector?.('.rite-overlay')) return true;
      const fw = window.MinigameFramework;
      const busyScenes = ['person-chat', 'phone-chat', 'notes'];
      // A minigame that is mid-close still reports as current; it no longer counts.
      const cur = fw?.currentMinigame;
      if (fw?.isOpen) {
        for (const scene of busyScenes) {
          if (fw.isOpen(scene) && !(cur && cur._ending)) return true;
        }
      }
      // A child minigame opened from a chat (a pretext lookup, a chained screen) names
      // the chat as its returnTo, so the player is still in the conversation.
      if (cur && !cur._ending && busyScenes.includes(cur.params?.returnTo?.sceneType)) return true;
    } catch (error) {
      console.warn(`⚠️ waitUntilIdle busy check failed: ${error.message}`);
    }
    return false;
  }

  /**
   * Execute a timer's actions
   * @private
   * @param {Object} timer - Timer configuration object
   */
  _fireTimer(timer) {
    console.log(`🔥 Timer fired: ${timer.id} (delayMs: ${timer.delayMs})`);
    this._heldForKo?.delete(timer.id);

    // Evaluate timer condition if present
    if (timer.condition) {
      try {
        const globalVars = window.gameState?.globalVariables || {};
        const conditionResult = this._evaluateCondition(timer.condition, globalVars);
        if (!conditionResult) {
          console.log(`ℹ️ Timer condition failed for ${timer.id}, skipping execution`);
          this.firedTimers.add(timer.id);  // Still mark as fired (condition block)
          window.scenarioTimerUI?.markFired(timer.id);
          return;
        }
      } catch (error) {
        console.warn(`⚠️ Failed to evaluate condition for timer ${timer.id}: ${error.message}`);
        this.firedTimers.add(timer.id);
        window.scenarioTimerUI?.markFired(timer.id);
        return;
      }
    }

    this._lastFiredOk = timer.id;   // the condition passed: a quietMs moment may open (update)
    // Execute setGlobal action if present
    if (timer.setGlobal && typeof timer.setGlobal === 'object') {
      this._executeSetGlobal(timer.setGlobal);
    }

    // Execute additional actions if present (tint_objects, show_end_screen, etc.)
    let gives = [];
    if (Array.isArray(timer.actions) && timer.actions.length > 0) {
      gives = this._runActions(timer);
    }

    // A give_item reward is only done once the server has answered. Until then the
    // timer is in flight, not fired: a page closed meanwhile re-fires it on reload.
    // Each give is paired with the action it ran (p.action), never by position: a give
    // skipped by its condition starts no promise, so positions would pair a later give's
    // result with the skipped one's action and a retry would re-apply the wrong action.
    if (gives.length > 0) {
      this._inFlight.add(timer.id);
      Promise.all(gives.map(p => this._settleGive(timer, p.action, p, 0)))
        .then(results => {
          if (results.every(Boolean)) {
            this._inFlight.delete(timer.id);
            this._markFired(timer);
          } else if (this._cancelledTimers.has(timer.id)) {
            this._inFlight.delete(timer.id); // called off mid-retry: cancelled, never fired
          } else {
            // Gave up for this page: left unfired (and in flight, so it is not retried
            // in a loop). exportState still lists it as started, so the next load
            // re-fires it once the server is reachable again.
            console.warn(`⚠️ Timer ${timer.id}: give_item still failing after retries; left unfired for the next load`);
          }
        });
      return;
    }

    this._markFired(timer);
  }

  /** Delays (ms) before each retry of a give_item lost to the network. */
  static get GIVE_RETRY_DELAYS() { return [1000, 3000, 10000]; }

  /**
   * Resolve true once a give has settled (accepted, already held, refused or invalid):
   * anything but a network/unexpected error. On an error, retry the give alone after
   * 1 s, 3 s and 10 s; resolve false if the last retry fails too, or the timer's
   * cancelOnGlobal lands before the next try.
   * @private
   */
  _settleGive(timer, giveAction, promise, attempt) {
    return Promise.resolve(promise)
      .catch(err => ({ ok: false, reason: 'error', message: err?.message }))
      .then(result => {
        if (result?.reason !== 'error') return true;
        if (this._calledOff(timer)) return false;
        const delays = ScenarioTimerDispatcher.GIVE_RETRY_DELAYS;
        if (!giveAction || attempt >= delays.length || this._destroyed) return false;
        console.warn(`⚠️ Timer ${timer.id}: give_item failed (${result.message || 'error'}); retry ${attempt + 1} in ${delays[attempt]} ms`);
        return new Promise(resolve => {
          const handle = setTimeout(() => {
            this._retryTimeouts.delete(handle);
            if (this._calledOff(timer)) { resolve(false); return; }
            // The give already passed its condition when the timer fired; a retry finishes
            // that give, so the condition is not read again (a global that changed since
            // would otherwise drop the item and count the retry as settled). That holds
            // within this page: a reload after the retries give up fires the timer again
            // and reads the conditions afresh
            const { condition, ...unconditioned } = giveAction;
            const [retry] = applyActions([unconditioned], { source: `timer:${timer.id}` }) || [];
            resolve(this._settleGive(timer, giveAction, retry, attempt + 1));
          }, delays[attempt]);
          this._retryTimeouts.add(handle);
        });
      });
  }

  /** True once a timer is cancelled; cancels it here if its cancelOnGlobal was stored with no change event. @private */
  _calledOff(timer) {
    if (this._cancelledTimers.has(timer.id)) return true;
    if (!timer.cancelOnGlobal || !window.gameState?.globalVariables?.[timer.cancelOnGlobal]) return false;
    this._cancelTimer(timer, `cancelOnGlobal: ${timer.cancelOnGlobal}`);
    return true;
  }

  /** Mark a timer fired and tell the HUD. @private */
  _markFired(timer) {
    this.firedTimers.add(timer.id);
    if (window.scenarioTimerUI) {
      window.scenarioTimerUI.markFired(timer.id);
    }
    console.log(`✅ Timer ${timer.id} completed`);
  }

  /**
   * Execute a setGlobal action (set variables and broadcast)
   * @private
   * @param {Object} globalVarUpdates - Map of variable names to values
   */
  _executeSetGlobal(globalVarUpdates) {
    const globalVars = window.gameState?.globalVariables || {};
    // Write every key, then announce: the live game keeps no key order in one setGlobal (jsonb)
    const announce = [];

    for (const [varName, value] of Object.entries(globalVarUpdates)) {
      const oldValue = globalVars[varName];
      globalVars[varName] = value;
      // The open chat's story too (same value, so no second event): a lapsed step-away beat must reach a chat left open.
      window.stateSync?.writeGlobal?.(varName, value, { openChat: true });
      
      console.log(`🌐 Timer setGlobal: ${varName} = ${value} (was ${oldValue})`);
      announce.push({ varName, oldValue, value, source: 'scenario-timer' });
    }

    // Broadcast variable change events for NPC eventMappings to react
    // A key a listener has since changed is skipped: that write announced itself.
    announce.forEach(data => {
        if (Object.is(globalVars[data.varName], data.value)) window.eventDispatcher?.emit(`global_variable_changed:${data.varName}`, data);
    });
  }

  /**
   * Evaluate a condition string against globalVariables
   * Supports compound conditions with &&, equality checks, and string/number literals
   * Examples:
   *   - "globalVars.timer_test_active" (truthy check)
   *   - "globalVars.bed_state_1 === 'alert'" (string equality)
   *   - "globalVars.timer_test_active && globalVars.bed_state_1 === 'alert'" (compound)
   *   - "!globalVars.locked" (negation)
   * @private
   * @param {string} condition - Condition expression
   * @param {Object} globalVars - Map of global variable values
   * @returns {boolean} Evaluation result
   */
  _evaluateCondition(condition, globalVars) {
    // Helper: evaluate a single condition (no &&)
    const evaluateSingleCondition = (expr) => {
      expr = expr.trim();

      // Handle negation: !globalVars.X
      if (expr.startsWith('!')) {
        const varName = expr.replace('!globalVars.', '').trim();
        return !globalVars[varName];
      }

      // Handle equality/inequality: globalVars.X === 'value' or globalVars.X !== 'value'
      if (expr.includes('===') || expr.includes('!==')) {
        const op = expr.includes('===') ? '===' : '!==';
        const [left, right] = expr.split(op).map(s => s.trim());
        const varName = left.replace('globalVars.', '').trim();
        const varValue = globalVars[varName];
        const rightValue = parseLiteral(right);
        return op === '===' ? varValue === rightValue : varValue !== rightValue;
      }

      // Handle comparison operators: >, <, >=, <=
      const compMatch = expr.match(/globalVars\.(\w+)\s*(>=|<=|>|<)\s*(.+)/);
      if (compMatch) {
        const varName = compMatch[1];
        const op = compMatch[2];
        const rightValue = parseLiteral(compMatch[3]);
        const varValue = globalVars[varName];
        switch (op) {
          case '>=': return varValue >= rightValue;
          case '<=': return varValue <= rightValue;
          case '>': return varValue > rightValue;
          case '<': return varValue < rightValue;
        }
      }

      // Default: check if globalVars.X exists and is truthy
      const varMatch = expr.match(/globalVars\.(\w+)/);
      if (varMatch) {
        const varName = varMatch[1];
        return !!globalVars[varName];
      }

      return false;
    };

    // Handle compound conditions with &&
    if (condition.includes('&&')) {
      return condition.split('&&').every(part => evaluateSingleCondition(part));
    }

    return evaluateSingleCondition(condition);
  }

  /**
   * Cleanup: stop processing timers
   */
  destroy() {
    for (const { target, type, handler } of this._vmListeners || []) target.removeEventListener?.(type, handler);
    this._vmListeners = [];
    this._destroyed = true;
    this._eventSubs.forEach(sub => window.eventDispatcher?.off(sub.event, sub.handler));
    this._eventSubs = [];
    this._retryTimeouts.forEach(handle => clearTimeout(handle));
    this._retryTimeouts.clear();
    console.log(`🗑️ ScenarioTimerDispatcher destroyed`);
  }
}

// Quiet spell a capped (`idleMaxWaitMs`) timer needs after the player was last busy, at most (see update()).
ScenarioTimerDispatcher.CAP_GRACE_MS = 30000;
// `waitForScreens` timers: the most `settleMs` can add after the last screen closes
ScenarioTimerDispatcher.SETTLE_MAX_MS = 10000;
// `quietMs`: the longest quiet moment a timer can open
ScenarioTimerDispatcher.QUIET_MAX_MS = 15000;
// How long a holdInVmContext timer stays held, the HUD reading PAUSED, after the VM view is left (_holdVmTimers).
ScenarioTimerDispatcher.VM_PAUSED_LINGER_MS = 2000;
// A player hit that landed on an NPC (CombatEvents.NPC_HIT_BY_PLAYER, events/combat-events.js; spelt out here
// because the node harnesses inline this file and cannot resolve a new import)
ScenarioTimerDispatcher.PLAYER_HIT_EVENT = 'npc_hit_by_player';

// ES6 named export
export { ScenarioTimerDispatcher };

// Also attach to window for global access
if (typeof window !== 'undefined') {
  window.ScenarioTimerDispatcher = ScenarioTimerDispatcher;
  window.scenarioQuietLeftMs = scenarioQuietLeftMs;
  window.endScenarioQuiet = endScenarioQuiet;
  window.scenarioCardsHeldMs = scenarioCardsHeldMs;
  window.scenarioTimersMissionOver = scenarioTimersMissionOver;
  window.endScenarioTimersForMission = endScenarioTimersForMission;
  window.resumeScenarioTimersForMission = resumeScenarioTimersForMission;
  window.scenarioTimersFrozen = scenarioTimersFrozen;
  window.scenarioTimersStopped = scenarioTimersStopped;
  window.scenarioTimersStoppedSince = scenarioTimersStoppedSince;
}
