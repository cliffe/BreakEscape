/**
 * ProgressBarTimers - the fill state of scenario timers that opt in with "progressBar" (an enemy preparing
 * something: a bar fills while the NPC works, a landed player hit stops the fill for a moment).
 *
 * The dispatcher (ui/scenario-timer-dispatcher.js) owns the rules: when a bar has started, when it is held,
 * when the NPC is down, and firing. This module only keeps the numbers per timer:
 *   filledMs     working time done so far (accumulated, never now minus start)
 *   pauseLeftMs  what is left of the pause from the last landed hit (a new hit restarts it, it does not add)
 *   lastTick     the time of the last frame, so each frame adds its own length
 * A frame step is clamped to MAX_STEP_MS, so a hidden tab, a paused game or a slow frame never jumps the bar.
 * A held frame (the player busy, down, in a minigame or under the Mission Brief) adds nothing and does not use up
 * the pause either: the pause runs on the same clock as the fill.
 *
 * No imports: the dispatcher is given this class (ScenarioTimerDispatcher.forGame's last argument, from
 * core/game.js), so the node harnesses that inline the dispatcher's source keep working unchanged.
 */
export class ProgressBarTimers {
  /**
   * @param {Object[]} timers - the scenario's timers; only those with a progressBar object are kept
   * @param {Object} [savedStarted] - the saved timers block's `started` map: a bar saves its filled time there
   */
  constructor(timers, savedStarted = {}) {
    this._bars = new Map();
    for (const timer of Array.isArray(timers) ? timers : []) {
      if (!ProgressBarTimers.isBarTimer(timer)) continue;
      const delay = Number(timer.delayMs);
      const saved = Number(savedStarted?.[timer.id]);
      const filledMs = Number.isFinite(saved) && saved > 0 ? Math.min(saved, delay) : 0;
      this._bars.set(timer.id, { filledMs, pauseLeftMs: 0, lastTick: null });
    }
  }

  /** True for a timer that draws a progress bar (a progressBar object and a positive delay). */
  static isBarTimer(timer) {
    return !!timer && typeof timer.progressBar === 'object' && timer.progressBar !== null &&
      !Array.isArray(timer.progressBar) && Number(timer.delayMs) > 0;
  }

  has(id) { return this._bars.has(id); }

  get size() { return this._bars.size; }

  filledMs(id) { return this._bars.get(id)?.filledMs ?? 0; }

  pauseLeftMs(id) { return this._bars.get(id)?.pauseLeftMs ?? 0; }

  /**
   * One frame. Adds the frame's length (clamped) unless `held`; the hit pause is paid first.
   * @returns {boolean} true when the bar is full
   */
  tick(timer, now, held) {
    const bar = this._bars.get(timer.id);
    if (!bar) return false;
    const last = bar.lastTick;
    bar.lastTick = now;
    if (!held && Number.isFinite(last)) {
      const step = Math.min(Math.max(0, now - last), ProgressBarTimers.MAX_STEP_MS);
      this._add(bar, timer, step);
    }
    return bar.filledMs >= Number(timer.delayMs);
  }

  /** Move a bar on by `ms` of unheld time in one go (the test bridge's clock jump). */
  advance(timer, ms) {
    const bar = this._bars.get(timer.id);
    if (bar && Number.isFinite(ms) && ms > 0) this._add(bar, timer, ms);
  }

  /** @private */
  _add(bar, timer, ms) {
    let step = ms;
    if (bar.pauseLeftMs > 0) {
      const used = Math.min(step, bar.pauseLeftMs);
      bar.pauseLeftMs -= used;
      step -= used;
    }
    if (step > 0) bar.filledMs = Math.min(Number(timer.delayMs), bar.filledMs + step);
  }

  /** A landed hit: the fill stops for pauseOnHitMs, restarted (not added) by each hit. */
  pause(timer) {
    const bar = this._bars.get(timer.id);
    const ms = Number(timer.progressBar?.pauseOnHitMs);
    if (bar && ms > 0) bar.pauseLeftMs = ms;
  }

  /** Unheld time until the bar is full: the rest of the fill plus what is left of the pause. */
  remainingMs(timer) {
    const bar = this._bars.get(timer.id);
    if (!bar) return null;
    return Math.max(0, Number(timer.delayMs) - bar.filledMs) + bar.pauseLeftMs;
  }

  /** { fraction 0..1, paused } for the HUD. */
  view(timer) {
    const bar = this._bars.get(timer.id);
    if (!bar) return null;
    return { fraction: Math.max(0, Math.min(1, bar.filledMs / Number(timer.delayMs))), paused: bar.pauseLeftMs > 0 };
  }
}

// Longest step one frame may add: a background tab, a paused game or a stalled frame adds at most this much.
ProgressBarTimers.MAX_STEP_MS = 100;

if (typeof window !== 'undefined') {
  window.ProgressBarTimers = ProgressBarTimers;
}
