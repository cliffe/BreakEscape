import { displayDashes } from '../utils/display-dashes.js';
import { parseLiteral } from '../utils/parse-literal.js';

// add/remove only (the test doubles have no classList.toggle)
const setHeldClass = (el, on) => on ? el.classList?.add('scenario-timer-clock--held') : el.classList?.remove('scenario-timer-clock--held');

// A held waitUntilIdle timer reads WAITING only after being held this long.
const HELD_DISPLAY_MS = 500;

/**
 * The HUD text for a timer's time left. By default "mm:ss" of real time. A timer
 * with "countdownHours": N (opt-in) stands for an N-hour window in the story, so
 * its whole delay is shown as N hours and the text is "<hours> h left", rounded up
 * (sis01's ICO deadline: 45 minutes of play for the 63 hours left of 72).
 * @param {Object} timer - timer config (delayMs, optional countdownHours)
 * @param {number} remainingMs - real time left
 * @returns {string}
 */
export function formatTimerCountdown(timer, remainingMs) {
  const remaining = Math.max(0, remainingMs);
  const scaleHours = Number(timer?.countdownHours);
  const delayMs = Number(timer?.delayMs);
  if (scaleHours > 0 && delayMs > 0) {
    const hoursLeft = Math.ceil((remaining / delayMs) * scaleHours);
    return `${hoursLeft} h left`;
  }
  const remainingSec = Math.ceil(remaining / 1000);
  const minutes = Math.floor(remainingSec / 60);
  const seconds = remainingSec % 60;
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}
/**
 * ScenarioTimerUI - Countdown timer HUD widget for scenario events
 * 
 * Displays a countdown to the next pending scenario timer event, with visual
 * urgency indicators (amber for < 5min, red for < 1min). Integrates with the
 * scenario timer event system to track event firing status.
 * 
 * USAGE:
 *   window.scenarioTimerUI = new ScenarioTimerUI(game, scenario);
 *   window.scenarioTimerUI.markFired('event-id');  // when timer fires
 * 
 * @class ScenarioTimerUI
 */
class ScenarioTimerUI {
  /**
   * @constructor
   * @param {Phaser.Game} game - Phaser game instance
   * @param {Object} scenario - Scenario JSON object with timers[] section
   */
  constructor(game, scenario) {
    this.game = game;
    this.scenario = scenario;
    this.timers = scenario.timers || [];
    // Scenario-level opt-in: "timerHud": { "maxClocks": 2 } shows the two soonest pending
    // visible timers. Default 1 (the soonest only), which is what every mission had before.
    const maxClocks = Number(scenario.timerHud?.maxClocks);
    this.maxClocks = maxClocks >= 2 ? 2 : 1;
    this.firedTimers = new Set();  // Track which timers have already fired
    this.startTime = Date.now();

    // Per-timer start times for startOnGlobal timers, so the countdown does not begin
    // (and the widget stays hidden) until the timer's trigger global fires. Mirrors
    // ScenarioTimerDispatcher's own tracking so the display matches the mechanic.
    // null = dormant (waiting for startOnGlobal); number = epoch ms when started.
    this._timerStartTimes = new Map();
    // timer id -> epoch ms it was first seen due and held (for the WAITING readout)
    this._heldSince = new Map();
    this._eventSubs = [];

    for (const timer of this.timers) {
      if (!timer.startOnGlobal) continue;
      const alreadySet = !!window.gameState?.globalVariables?.[timer.startOnGlobal];
      this._timerStartTimes.set(timer.id, alreadySet ? Date.now() : null);
      if (!alreadySet) {
        const eventName = `global_variable_changed:${timer.startOnGlobal}`;
        const handler = (payload) => {
          const value = payload?.value ?? window.gameState?.globalVariables?.[timer.startOnGlobal];
          if (value && this._timerStartTimes.get(timer.id) === null) {
            this._timerStartTimes.set(timer.id, Date.now());
          }
        };
        window.eventDispatcher?.on(eventName, handler);
        this._eventSubs.push({ event: eventName, handler });
      }
    }

    // Create HUD display element
    this.createDisplay();

    // Start tick loop for countdown update
    this.tickInterval = setInterval(() => this._tick(), 100);  // Update every 100ms

    console.log(`⏱️ ScenarioTimerUI initialized with ${this.timers.length} timers`);
  }

  /**
   * Resolve the epoch-ms start time a timer counts from.
   * startOnGlobal timers count from when their global fired (or null if still dormant);
   * all other timers count from scene construction.
   * @private
   * @param {Object} timer
   * @returns {number|null} start time in ms, or null if the timer is dormant
   */
  _nowMs() {
    // While the dispatcher holds a load-overlay pause (the RESUME SESSION? dialog, the Continue? card) nothing
    // counts there, and the overlay's length is pushed off every start time when it closes. Read the clock at
    // the moment the pause began, so the HUD holds still and agrees with the time the timer will fire at.
    // _overlayFrom stays set until the dispatcher's next update after the close, so there is no one-frame jump.
    const from = window.scenarioTimerDispatcher?._overlayFrom;
    return (typeof from === 'number' && Number.isFinite(from)) ? Math.min(Date.now(), from) : Date.now();
  }

  _getTimerStartTime(timer) {
    // The dispatcher owns the real timing (it resumes after a reload); follow it so the
    // countdown shown is the one that fires. The widget's own times are a fallback.
    const dispatcher = window.scenarioTimerDispatcher;
    if (dispatcher?.getTimerStartTime && dispatcher.timers?.includes(timer)) {
      return dispatcher.getTimerStartTime(timer);
    }
    if (timer.startOnGlobal) {
      const startedAt = this._timerStartTimes.get(timer.id);
      return (startedAt === null || startedAt === undefined) ? null : startedAt;
    }
    return this.startTime;
  }

  /**
   * Create the HTML HUD display element
   * @private
   */
  createDisplay() {
    // Check if display already exists
    if (document.getElementById('scenario-timer-display')) {
      this.displayElement = document.getElementById('scenario-timer-display');
      this.labelElement = this.displayElement.querySelector('.scenario-timer-label');
      this.clockElement = this.displayElement.querySelector('.scenario-timer-clock');
      this.row2Element = this.displayElement.querySelector('.scenario-timer-row2');
      this.label2Element = this.displayElement.querySelector('.scenario-timer-label2');
      this.clock2Element = this.displayElement.querySelector('.scenario-timer-clock2');
      // A previous widget's bar rows are rebuilt from scratch
      this.displayElement.querySelector('.scenario-timer-bars')?.remove?.();
      return;
    }
    
    // Create container div
    this.displayElement = document.createElement('div');
    this.displayElement.id = 'scenario-timer-display';
    this.displayElement.className = 'scenario-timer-container';
    
    // Create label (event name)
    this.labelElement = document.createElement('div');
    this.labelElement.className = 'scenario-timer-label';
    this.labelElement.textContent = 'Next Event:';
    
    // Create clock display (mm:ss)
    this.clockElement = document.createElement('div');
    this.clockElement.className = 'scenario-timer-clock';
    this.clockElement.textContent = '--:--';
    
    // Assemble display
    this.displayElement.appendChild(this.labelElement);
    this.displayElement.appendChild(this.clockElement);

    // Second clock (two-clock HUD): the next pending visible timer after the soonest
    this.row2Element = document.createElement('div');
    this.row2Element.className = 'scenario-timer-row2';
    this.row2Element.style.display = 'none';
    this.label2Element = document.createElement('div');
    this.label2Element.className = 'scenario-timer-label scenario-timer-label2';
    this.clock2Element = document.createElement('div');
    this.clock2Element.className = 'scenario-timer-clock scenario-timer-clock2';
    this.row2Element.appendChild(this.label2Element);
    this.row2Element.appendChild(this.clock2Element);
    this.displayElement.appendChild(this.row2Element);
    document.body.appendChild(this.displayElement);
  }

  /**
   * Mark a timer as fired (remove from countdown display)
   * @param {string} timerId - ID of the timer that just fired
   */
  markFired(timerId) {
    this.firedTimers.add(timerId);
    console.log(`✅ Timer fired: ${timerId}, marked as complete`);
    // A running progress bar keeps the box up (the next tick redraws without the fired one)
    if (!this._getNextPendingTimer() && this._barsView().length === 0) {
      this._clearDisplay();
    }
  }

  /**
   * The running progress bars (ScenarioTimerDispatcher.progressBarsView: started, not done, NPC up), or none.
   * @private
   * @returns {{ id: string, label: string, fraction: number, paused: boolean }[]}
   */
  _barsView() {
    try {
      const bars = window.scenarioTimerDispatcher?.progressBarsView?.();
      return Array.isArray(bars) ? bars : [];
    } catch (e) {
      return [];
    }
  }

  /**
   * Draw the running progress bars inside the timer box, under any clock: per bar a row with the label, a PAUSED
   * tag while a hit has stopped it, and a 2px-bordered track whose fill moves in whole 2px steps. Rows are kept
   * between ticks and rebuilt only when the set of bars changes. The label is scenario text: textContent only.
   * @private
   * @param {{ id: string, label: string, fraction: number, paused: boolean, revealText?: string }[]} bars
   * @param {boolean} withClock - a clock shows above the bars (a rule separates them)
   */
  _renderBars(bars, withClock) {
    if (!this._barsElement) {
      if (bars.length === 0) return;
      this._barsElement = document.createElement('div');
      this._barsElement.className = 'scenario-timer-bars';
      this._barRows = new Map();
      this.displayElement.appendChild(this._barsElement);
    }
    const ids = bars.map(b => b.id).join('\n');
    if (ids !== this._barIds) {
      this._barIds = ids;
      this._barsElement.textContent = '';
      this._barRows.clear();
      for (const bar of bars) {
        const row = document.createElement('div');
        row.className = 'scenario-timer-bar-row';
        const head = document.createElement('div');
        head.className = 'scenario-timer-bar-head';
        const label = document.createElement('span');
        label.className = 'scenario-timer-bar-label';
        label.textContent = displayDashes(bar.label || '');
        const state = document.createElement('span');
        state.className = 'scenario-timer-bar-state';
        head.appendChild(label);
        head.appendChild(state);
        const track = document.createElement('div');
        track.className = 'scenario-timer-bar-track';
        track.setAttribute?.('role', 'progressbar');
        track.setAttribute?.('aria-valuemin', '0');
        track.setAttribute?.('aria-valuemax', '100');
        if (bar.label) track.setAttribute?.('aria-label', displayDashes(bar.label));
        const fill = document.createElement('div');
        fill.className = 'scenario-timer-bar-fill';
        track.appendChild(fill);
        row.appendChild(head);
        // revealText (optional): a line under the label that fills in with the bar. The bar reports the value itself
        let reveal = null;
        if (bar.revealText) {
          reveal = document.createElement('div');
          reveal.className = 'scenario-timer-bar-reveal';
          reveal.setAttribute?.('aria-hidden', 'true');
          row.appendChild(reveal);
        }
        row.appendChild(track);
        this._barsElement.appendChild(row);
        this._barRows.set(bar.id, { row, state, track, fill, reveal, shown: null, paused: null, steps: null });
      }
    }
    this._barsElement.style.display = bars.length ? '' : 'none';
    if (withClock) this._barsElement.classList?.add('scenario-timer-bars--with-clock');
    else this._barsElement.classList?.remove('scenario-timer-bars--with-clock');
    for (const bar of bars) {
      const r = this._barRows.get(bar.id);
      if (!r) continue;
      // 48 steps: 2px each across the 96px desktop track, 1px each across the 48px docked one (hud.css)
      const steps = Math.max(0, Math.min(48, Math.round(bar.fraction * 48)));
      if (steps !== r.steps) {
        r.steps = steps;
        r.fill.style.width = `${(steps * 100 / 48).toFixed(4)}%`;
        r.track.setAttribute?.('aria-valuenow', String(Math.round(bar.fraction * 100)));
      }
      const paused = bar.paused === true;
      if (paused !== r.paused) {
        r.paused = paused;
        r.state.textContent = paused ? 'PAUSED' : '';
        if (paused) r.row.classList?.add('scenario-timer-bar--paused');
        else r.row.classList?.remove('scenario-timer-bar--paused');
        // The PAUSED tag sits outside the progressbar, so say it on the bar too
        if (paused) r.track.setAttribute?.('aria-valuetext', `${Math.round(bar.fraction * 100)}%, paused`);
        else r.track.removeAttribute?.('aria-valuetext');
      }
      if (r.reveal) {
        // Spaces stay and each hidden character is a dot. The text is plain ASCII (at most 28 characters) in a
        // monospaced pixel font, so the masked line is as wide as the full one
        const chars = Array.from(bar.revealText);
        const n = Math.floor(bar.fraction * chars.length);
        const shown = chars.map((c, i) => (i < n || c === ' ' ? c : '.')).join('');
        if (shown !== r.shown) {
          r.shown = shown;
          r.reveal.textContent = shown;
        }
      }
    }
  }

  /** Show or hide the clock's own label and digits (hidden while only a bar is up). @private */
  _showClockParts(on) {
    if (!!this._clockPartsHidden === !on) return; // shown until a bar-only tick first hides them
    this._clockPartsHidden = !on;
    for (const el of [this.labelElement, this.clockElement]) {
      if (el?.style) el.style.display = on ? '' : 'none';
    }
  }

  /**
   * Hide the box and blank its text so nothing stale is left behind
   * (a timer fired or was cancelled and none is pending).
   * @private
   */
  _clearDisplay() {
    if (this.displayElement) {
      this.displayElement.style.display = 'none';
      this.displayElement.classList.remove('scenario-timer--amber', 'scenario-timer--red');
    }
    if (this.labelElement) this.labelElement.textContent = '';
    if (this.clockElement) {
      this.clockElement.textContent = '';
      this.clockElement.classList?.remove('scenario-timer-clock--held');
    }
    this._clearSecondRow();
    if (this._barsElement) {
      this._barsElement.textContent = '';
      this._barsElement.style.display = 'none';
      this._barRows.clear();
      this._barIds = null;
    }
    this._showClockParts(true);
  }

  /** Hide the second clock row and blank its text. @private */
  _clearSecondRow() {
    if (this.row2Element) {
      this.row2Element.style.display = 'none';
      this.row2Element.classList?.remove('scenario-timer--amber', 'scenario-timer--red');
    }
    if (this.label2Element) this.label2Element.textContent = '';
    if (this.clock2Element) {
      this.clock2Element.textContent = '';
      this.clock2Element.classList?.remove('scenario-timer-clock--held');
    }
  }

  /**
   * Get the next pending timer (oldest unmet condition, showCountdown=true)
   * @private
   * @returns {Object|null} Timer config or null if none pending
   */
  _getNextPendingTimer() {
    return this._getPendingTimers(1)[0] || null;
  }

  /**
   * Whether a timer is a pending visible clock: not fired or cancelled, showing a countdown, started
   * (a startOnGlobal timer is dormant until its trigger) and its condition passing.
   * @private
   * @param {Object} timer
   * @returns {boolean}
   */
  _isPendingVisible(timer) {
    // Mission over or frozen for the debrief (ui/scenario-timer-dispatcher.js scenarioTimersStopped): no clock
    // shows, nothing holds toasts
    if (window.scenarioTimersMissionOver?.() === true || window.scenarioTimersFrozen?.() === true) return false;
    // Skip if already fired or cancelled (here, or in the dispatcher: after a reload
    // it restores the timers that fired before it, which this widget never saw)
    if (this.firedTimers.has(timer.id) || window.scenarioTimerDispatcher?.isDone?.(timer.id)) {
      return false;
    }

    // A progressBar timer draws a bar (_renderBars), never a clock, even with showCountdown set
    if (timer.progressBar) {
      return false;
    }

    // Skip if not configured to show countdown
    if (!timer.showCountdown) {
      return false;
    }

    // Skip if this is a startOnGlobal timer that has not started yet (still dormant).
    // Without this, a deferred visible timer would leak its countdown from mission start.
    if (timer.startOnGlobal && this._getTimerStartTime(timer) === null) {
      return false;
    }

    // Skip if condition doesn't pass (evaluate condition string against globalVars)
    if (timer.condition) {
      try {
        const globalVars = window.gameState?.globalVariables || {};
        const conditionResult = this._evaluateCondition(timer.condition, globalVars);
        if (!conditionResult) {
          return false;
        }
      } catch (error) {
        console.warn(`⚠️ Failed to evaluate condition for timer ${timer.id}: ${error.message}`);
        return false;
      }
    }
    return true;
  }

  /**
   * Pending visible timers, at most `limit`. With `limit` 1 (the default HUD) this is the
   * first in list order, as it always was. With 2, soonest first. A timer whose label matches
   * one already listed is skipped, so staged timers of one thing (sis01's "Patient
   * Deterioration" steps) show as one clock, the next stage.
   * @private
   * @param {number} [limit=2]
   * @returns {Object[]}
   */
  _getPendingTimers(limit = 2) {
    const pending = [];
    for (const timer of this.timers) {
      if (!this._isPendingVisible(timer)) continue;
      pending.push(timer);
      // One clock (the default): stop at the first pending visible timer in list order,
      // exactly as the HUD did before two clocks existed (no sorting, no label collapse).
      if (limit < 2) return pending;
    }

    const now = this._nowMs();
    const remaining = (t) => t.delayMs - (now - (this._getTimerStartTime(t) ?? this.startTime));
    pending.sort((a, b) => remaining(a) - remaining(b));  // stable: list order breaks ties
    const out = [];
    for (const timer of pending) {
      const label = displayDashes(timer.label || 'Incoming Event');
      if (out.some(t => displayDashes(t.label || 'Incoming Event') === label)) continue;
      out.push(timer);
      if (out.length >= limit) break;
    }
    return out;
  }

  /**
   * True while a visible clock that opted in with "holdToasts": true is counting down. The objectives
   * manager holds its task and unlock toasts meanwhile (m02's ward clocks). Every pending timer is
   * checked, not just the one the HUD shows first.
   * @returns {boolean}
   */
  hasToastHoldingClock() {
    try {
      return this.timers.some((timer) => timer.holdToasts === true && this._isPendingVisible(timer));
    } catch (e) {
      return false;
    }
  }

  /**
   * Tell the objectives manager when the last holding clock ends, so the held toasts are looked at
   * now and not at its next 1 s poll, and so it can drop them when the clock ran out. Called every tick.
   * `failed`: a holding clock fired (it was not cancelled and its condition did not simply go false).
   * @private
   */
  _watchToastClock() {
    const now = new Set();
    try {
      for (const timer of this.timers) {
        if (timer.holdToasts === true && this._isPendingVisible(timer)) now.add(timer.id);
      }
    } catch (e) { return; }
    const before = this._holdingIds || new Set();
    this._holdingIds = now;
    if (!before.size || now.size) return;
    const cancelled = window.scenarioTimerDispatcher?._cancelledTimers;
    const failed = [...before].some((id) => this.firedTimers.has(id) && !cancelled?.has?.(id));
    try { window.objectivesManager?.onToastClockEnd?.({ failed }); } catch (e) { console.warn(`⚠️ toast clock end: ${e.message}`); }
  }

  /**
   * The running visible clocks as text ("STERLING LEAVING 03:21"), soonest first, for a screen that
   * covers the HUD (the knocked-out screen: the clocks keep running while it is up). A clock that has
   * reached 00:00 and is only waiting to fire (held for a knockout or a chat) is not running, so it is left out.
   * @returns {string[]}
   */
  runningClockLines() {
    try {
      return this._getPendingTimers(2).flatMap((timer) => {
        const left = timer.delayMs - (this._nowMs() - (this._getTimerStartTime(timer) ?? this.startTime));
        if (left <= 0) return [];
        return [`${displayDashes(timer.label || 'Incoming Event')} ${formatTimerCountdown(timer, left)}`];
      });
    } catch (e) {
      return [];
    }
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
   * Calculate elapsed time and update display
   * @private
   */
  _tick() {
    // A clock that vanishes because the mission ended was not fired, so the toast clock end is not a failure
    this._watchToastClock();
    const pending = this._getPendingTimers(this.maxClocks);
    const bars = this._barsView();

    if (pending.length === 0 && bars.length === 0) {
      // No pending timers - hide display and clear its text
      this._clearDisplay();
      return;
    }

    // Show display. Keep 'block'/'none' as the only inline values: hud.css's compact dock
    // matches [style*="display: none"] / [style*="display: block"].
    this.displayElement.style.display = 'block';
    this._renderBars(bars, pending.length > 0);

    if (pending.length === 0) {
      // Only a progress bar: no clock text, no urgency colour, no second row
      this._showClockParts(false);
      this.displayElement.classList.remove('scenario-timer--amber', 'scenario-timer--red');
      this._clearSecondRow();
      return;
    }
    this._showClockParts(true);

    // Time remaining runs from each timer's own start (scene start, or the moment its
    // startOnGlobal trigger fired). _getPendingTimers already excluded dormant timers.
    const remainingOf = (timer) =>
      timer.delayMs - (this._nowMs() - (this._getTimerStartTime(timer) ?? this.startTime));
    // A waitUntilIdle timer that is due but held (the player is in a chat, notes or the VM)
    // reads WAITING and takes no urgency colour, instead of sitting at a flashing 00:00.
    // It only reads WAITING once held for HELD_DISPLAY_MS, so a timer firing on the next
    // frame, or one whose give_item is still settling, shows 00:00 and never flashes it.
    const nowMs = Date.now();
    const inFlight = (timer) => !!window.scenarioTimerDispatcher?._inFlight?.has?.(timer.id);
    // A knockout hold, or a reload's overdue timer waiting for the brief, reads WAITING once the player is up
    // (under the KO card it stays at 00:00).
    const heldAfterKo = (timer) => {
      const d = window.scenarioTimerDispatcher;
      return !!d?._heldForKo?.has(timer.id) && !d._playerDown();
    };
    // A holdInVmContext timer in the VM view (and just after) reads PAUSED at once, whatever time it has left
    const inVm = (timer) => !!window.scenarioTimerDispatcher?.isHeldInVm?.(timer);
    const isHeld = (timer, ms) => {
      if (inVm(timer)) return true;
      if (!(timer.waitUntilIdle || Number(timer.idleForMs) > 0 || heldAfterKo(timer)) || ms > 0 || inFlight(timer)) {
        this._heldSince.delete(timer.id);
        return false;
      }
      if (!this._heldSince.has(timer.id)) this._heldSince.set(timer.id, nowMs);
      return nowMs - this._heldSince.get(timer.id) >= HELD_DISPLAY_MS;
    };
    const clockText = (timer, ms) => isHeld(timer, ms) ? (inVm(timer) ? 'PAUSED' : 'WAITING') : formatTimerCountdown(timer, ms);
    const urgency = (remainingSec) => remainingSec < 60 ? 'scenario-timer--red'
      : remainingSec < 300 ? 'scenario-timer--amber' : null;

    const first = pending[0];
    const remainingMs = remainingOf(first);
    // "mm:ss", or "<n> h left" for a timer with countdownHours
    this.labelElement.textContent = displayDashes(first.label || 'Incoming Event');
    this.clockElement.textContent = clockText(first, remainingMs);
    setHeldClass(this.clockElement, isHeld(first, remainingMs));

    // Urgency class on the box follows the soonest clock
    this.displayElement.classList.remove('scenario-timer--amber', 'scenario-timer--red');
    const cls = isHeld(first, remainingMs) ? null : urgency(Math.max(0, Math.ceil(remainingMs / 1000)));
    if (cls) this.displayElement.classList.add(cls);

    // Second clock
    const second = pending[1];
    if (second && this.row2Element) {
      const ms2 = remainingOf(second);
      this.row2Element.style.display = 'block'; // hud.css dock matches [style*="display: block"]
      this.label2Element.textContent = displayDashes(second.label || 'Incoming Event');
      this.clock2Element.textContent = clockText(second, ms2);
      setHeldClass(this.clock2Element, isHeld(second, ms2));
      this.row2Element.classList?.remove('scenario-timer--amber', 'scenario-timer--red');
      const cls2 = isHeld(second, ms2) ? null : urgency(Math.max(0, Math.ceil(ms2 / 1000)));
      if (cls2) this.row2Element.classList?.add(cls2);
    } else {
      this._clearSecondRow();
    }
  }

  /**
   * Cleanup: stop update interval and remove display element
   */
  destroy() {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
    }
    if (this._eventSubs) {
      this._eventSubs.forEach(sub => window.eventDispatcher?.off(sub.event, sub.handler));
      this._eventSubs = [];
    }
    if (this.displayElement && this.displayElement.parentNode) {
      this.displayElement.parentNode.removeChild(this.displayElement);
    }
    console.log(`🗑️ ScenarioTimerUI destroyed`);
  }
}

// ES6 named export
export { ScenarioTimerUI };

// Also attach to window for global access
if (typeof window !== 'undefined') {
  window.ScenarioTimerUI = ScenarioTimerUI;
}
