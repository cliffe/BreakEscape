/**
 * ObjectivesManager
 * 
 * Tracks mission objectives (aims) and their sub-tasks.
 * Listens to game events and updates objective progress.
 * Syncs state with server for validation.
 * 
 * @module objectives-manager
 */

import { aimClosedBySkip, aimShownFailed, taskShownFailed, taskLostPhrase, taskRewardText } from '../utils/aim-closed-by-skip.js';
import { isDesktopApp } from '../utils/desktop-app.js';

/**
 * Code review R5 M2: a targetItemIds entry may name an item by its id, its lock ref
 * (opens_lock, or the older key_id) or its name. Items get ids at game creation
 * (container contents, NPC held items), so a task authored against a name or a lock
 * ref must still match once the item carries a stamped id. Mirrors the server's
 * validate_collection.
 */
export function targetIdMatches(targetIds, ...candidates) {
  if (!Array.isArray(targetIds) || targetIds.length === 0) return false;
  return candidates.some(c => typeof c === 'string' && c !== '' && targetIds.includes(c));
}

function lockRefOf(data) {
  return data ? (data.opens_lock ?? data.key_id) : undefined;
}

/**
 * The one rule for an aim that closed with a gap: opt-in (scenario `closedToastOnSkip`, set in the CA
 * episodes), an aim that closed with a required task skipped is closed, not completed. A skipped optional
 * task does not count while the aim has a required one (checkAimCompletion ignores it too); an aim whose
 * tasks are all optional counts them all. An aim closed purely by skip (every shown task skipped, none
 * done) gets the "closed" toast in every mission, as the panel's dash does.
 */
function aimToastIsClosedWithGap(aim) {
  const skippedGap = Array.isArray(aim?.tasks) && (() => {
    const hasRequired = aim.tasks.some(t => !t.optional);
    return aim.tasks.some(t => t.status === 'skipped' && (!hasRequired || !t.optional));
  })();
  return !!(aimClosedBySkip(aim) || aimShownFailed(aim) || (window.gameScenario?.closedToastOnSkip === true && skippedGap));
}

/** True for a queued or batched task toast that reports work done, not one that went wrong (failedWhenGlobal). */
function taskToastDone(entry) {
  return entry?.kind === 'task' && entry.title !== 'Task Failed';
}

/** The failure's own words for a task shown failed (its titleWhenGlobal entry for that global), else ''. */
function taskFailedTitle(task) {
  if (!taskShownFailed(task)) return '';
  const title = task.titleWhenGlobal?.[task.failedWhenGlobal];
  return (typeof title === 'string' && title) ? title : task.title;
}

// How long a task-complete toast holds the line before the next one shows (its 5 s plus a beat).
const TASK_DONE_TOAST_GAP_MS = 5400;
// A toast the player has just caused (a pickup) may cut the current one short, but only
// after this long on screen (counted from its paint, not from the moment it was raised: it paints
// a beat late), so the earlier line can still be read. Never two at once.
const TASK_DONE_TOAST_MIN_MS = 1500;
// How often a cut waits to see whether the toast on screen has painted yet.
const TOAST_PAINT_POLL_MS = 100;
// While a scenario clock runs, task and unlock toasts wait (the player's eyes belong on the clock).
// Re-check each second; a clock that never stops cannot hold them longer than the cap.
const CLOCK_HOLD_POLL_MS = 1000;
const CLOCK_HOLD_MAX_MS = 60000;
// A batch of objective updates lists at most this many lines, then "+N more (see Objectives)".
const TOAST_BATCH_MAX_LINES = 4;
// Batch line order: completions (task, aim complete, aim closed), then new aims, then new tasks.
const TOAST_BATCH_GROUP = { task: 0, aim: 0, lost: 0, newAim: 1, unlock: 2 };

/** A batch member's own staleIf; a throwing one keeps the member. */
function toastMemberStale(member) {
  try { return member?.staleIf?.() === true; } catch { return false; }
}

/** A task's "New Task" message showed its reward, so the objective's toast need not. */
function rewardToastShown(task) {
  task._ownUnlockToast = true;
  delete task._unlockToastDue;
}

/** That message was folded, merged or cut: the reward is still unsaid. */
function rewardToastSkipped(task) {
  delete task._unlockToastDue;
}

export class ObjectivesManager {
  constructor(eventDispatcher) {
    this.eventDispatcher = eventDispatcher;
    this.aims = [];           // Array of aim objects
    this.taskIndex = {};      // Quick lookup: taskId -> task object
    this.aimIndex = {};       // Quick lookup: aimId -> aim object
    this.listeners = [];      // UI update callbacks
    this.syncTimeouts = {};   // Debounced sync timers
    this.initialized = false;

    // Bounded in-memory re-send queue. It holds completions the server refused as
    // `retryable` (a task's completeRequires evidence not on record yet, an enter_room
    // route race) and, for every task type, completions that failed for a transient
    // reason (network error, 5xx, 429/408/425, an unreadable answer). The browser
    // `online` event, a success elsewhere and a scene closing re-post the whole queue
    // once; a backoff timer re-posts the transient entries only, each id on its own due
    // time (a `retryable` refusal is never driven by the clock). A Set keyed by task id,
    // so re-queuing an id is a no-op and the queue holds at most one entry per task.
    // Client-only: never part of any sync payload (SYNC SIZE RULE).
    this.retryQueue = new Set();
    this._drainingRetryQueue = false;
    // A trigger that arrives while a drain runs sets this, so the running drain loops once more.
    this._drainRequested = false;
    // Ids whose "could not save yet" toast has already shown this page load (one toast per id).
    this._retryAlerted = new Set();
    // Gated tasks the registration/init reconcile already posted and the server refused for good:
    // not re-posted (or re-toasted) on every later NPC registration. Client-only, per page load.
    this._reconcileRefused = new Set();
    // Reload heal for unlock_object (reconcileRoomObjects): ids and names of lockable objects a room
    // payload served with locked:false, or that the player opened this page load (handleObjectUnlock),
    // kept so a room that arrived before initialize() or a task that unlocks after its object opened is
    // read then; and the task ids that path has already posted once this page load. Client-only, never synced.
    this._servedOpenObjects = new Set();
    this._roomReconcilePosted = new Set();

    // Retry bookkeeping (in memory only, bounded by the task count; never synced).
    this._transientQueued = new Set();   // queued ids whose last failure was transient or thrown
    this._retryAttempts = new Map();     // id -> timed re-posts made, counted up to the cap
    this._retryDueAt = new Map();        // id -> epoch ms when the clock may next post it
    this._retryTimer = null;             // the one backoff timer
    this._retryTimerDueAt = 0;           // the time the pending timer was armed for
    this._sceneRecheckTimer = null;      // slow re-check for a scene that left with no event
    this._retryDelaysMs = [5000, 10000, 20000, 40000, 60000]; // by attempt count; last repeats; [] = no timers
    this._retryMaxTimedAttempts = 8;     // fast attempts per id before the slow tail
    this._retryTailMs = 300000;          // longest spacing of attempts after the cap
    this._retryTailJitter = 0.2;         // tail delay is drawn from tail * (1 - jitter) .. tail
    this._retryAfterJitter = 0.2;        // a Retry-After floor gains 0 .. jitter, never less than the header
    this._retryRandom = Math.random;     // jitter source; tests set () => 0 for exact figures
    this._retryPostTimeoutMs = 15000;    // abort time for a single-POST re-post
    this._retryNotBefore = 0;            // epoch ms before which the timer must not fire (Retry-After)
    this._retryStopped = false;          // the mission concluded: no more clock-driven retries
    this._slowNoticeShown = false;       // the one "Still trying to save" toast of this outage has shown
    this._unloadGuardOn = false;         // the beforeunload "leave page?" listener is attached
    // Leave-prompt limit (owner pick, 7 Dec 2026, card 4 b): a task whose slow-tail clock re-posts keep
    // answering the same 5xx stops arming the prompt (the task keeps retrying quietly). id -> { status, n }.
    this._tailFails = new Map();
    this._tailFailLimit = 5;             // same-5xx tail failures (about 20 minutes) before the prompt is dropped
    this._drainTailId = null;            // the id a slow-tail clock re-post is posting right now
    this._onBeforeUnload = (ev) => {     // browser prompt while an unsaved completion waits
      if (!this._hasUnsavedRetries()) return undefined;
      ev.preventDefault();
      ev.returnValue = '';
      return '';
    };
    this._lastThrottled = false;         // set after each failed answer; a timed drain stops on a 429
    this._finalMarks = new Map();        // ids the conclusion's final drain marked quiet: id -> { quiet, noToast } before the marks
    this._holdOut = false;               // a final-drain save is running: its unlock toasts and events are held
    this._heldOut = [];                  // held notices and events, replayed if the player gets the game back
    this._quietIds = new Set();          // queued ids whose first POST was a quiet one (room reconcile): re-posts and the toast stay quiet
    this._throttledIds = new Set();      // queued ids whose last answer was a 429: event-triggered drains leave them to the clock
    this._reloadAlerted = new Set();     // ids whose reload message showed this page load
    this._refreshCsrf = null;            // test seam for the CSRF token refresh
    this._pendingConclusionTaskId = null; // a lost conclusion waiting for the open scene to close
    this._conclusionHandled = false;     // handleMissionConcluded has run this page load
    // Unlock hook: ids of locked tasks whose own event arrived while a completion was pending, so the
    // task is completed at the moment it unlocks (see _reconcileUnlocked). Client-only, never synced.
    this._missedWhileLocked = new Set();
    this._missedPickups = new Map();     // taskId -> matched pickup events seen while a collect task was locked (replayed at unlock)
    // Collect tasks restored at their target: task id -> the waitFor ids the bootstrap sent. Completed
    // by _runLoadCompletions once the screen is clear (never during initialize). Client-only, never synced.
    this._loadCompletions = new Map();
    this._gameLoadedSeen = false;
    this._overlayListenerAdded = false;

    this.setupEventListeners();

    // Teach the ending warning how to rebuild a held missionConclusion-aim ending after a reload
    // (systems/ending-check.js): re-run the task completion that would conclude the mission.
    if (typeof window !== 'undefined') {
      window.endingCheck?.registerRebuilder?.('aim', (record) =>
        (record?.taskId ? () => this.completeTask(record.taskId) : null));

      // Reconnect drain: when the browser comes back online, re-post any queued
      // queued completions (the load-bearing reconnect trigger, plan section 8.3).
      if (typeof window.addEventListener === 'function') {
        window.addEventListener('online', () => this.drainRetryQueue());
        // The concluding re-check after a failed save runs on the next sync that lands. Coming back
        // online asks for that sync now rather than at the next 30 s tick; the sync carries only
        // what changed (deltas), and nothing at all when the re-check is not armed.
        window.addEventListener('online', () => {
          if (this._concludeRecheckTaskId) void Promise.resolve(window.stateSync?.sync?.()).catch(() => {});
        });
        window.addEventListener('break-escape:sync-ok', () => {
          void this._runConcludeRecheck().catch(e => console.warn('[ObjectivesManager] conclusion re-check failed:', e));
        });
      }
    }

    // A tab that was hidden holds back the slow tail; post once when the player comes back.
    if (typeof globalThis.document?.addEventListener === 'function') {
      globalThis.document.addEventListener('visibilitychange', () => {
        if (!this._pageHidden()) {
          this._armRetryTimer();
          this._syncOutageState(); // a slow notice held back while the tab was hidden shows now
        }
      });
    }
  }
  
  /**
   * Initialize objectives from scenario data
   * @param {Array} objectivesData - Array of aim objects from scenario
   * @param {Object} [options]
   * @param {boolean} [options.liveGlobalUnlock] - open a locked aim as soon as
   *   its globalVariable unlockCondition becomes true (see watchGlobalUnlocks).
   *   game.js passes true only for a scenario with a `social` block, so the
   *   Licence to Hack missions keep checking the condition on load only.
   */
  initialize(objectivesData, options = {}) {
    // A re-initialise (test harnesses) must not leave an old timer or stale retry state running.
    this.stopRetryTimer();
    this._retryStopped = false;
    this.retryQueue.clear();
    this._transientQueued.clear();
    this._slowNoticeShown = false;
    this._syncOutageState();
    this._retryAlerted.clear();
    this._reloadAlerted.clear();
    this._pendingConclusionTaskId = null;
    this._conclusionHandled = false;
    try { window.resumeScenarioTimersForMission?.(); } catch (e) { /* none ended */ }
    this._concludeRecheckTaskId = null;
    this._missedWhileLocked.clear();
    this._missedPickups.clear();
    this._loadCompletions.clear();
    this._gameLoadedSeen = false;
    this._claimedToasts?.clear();
    this._lostSaid?.clear();
    this._pendingLostLines = [];
    if (!objectivesData || !objectivesData.length) {
      console.log('📋 No objectives defined in scenario');
      return;
    }
    
    // Deep clone to avoid mutating scenario
    this.aims = JSON.parse(JSON.stringify(objectivesData));
    
    // Build indexes
    this.aims.forEach(aim => {
      this.aimIndex[aim.aimId] = aim;
      aim.tasks.forEach(task => {
        task.aimId = aim.aimId;
        // Ensure task has a status, default to 'active' if not specified
        if (!task.status) {
          task.status = 'active';
        }
        task.originalStatus = task.status; // Store for reset
        
        // Initialize submit_flags task properties
        if (task.type === 'submit_flags') {
          if (!task.submittedFlags) {
            task.submittedFlags = [];
          }
          if (task.targetCount === undefined && task.targetFlags) {
            task.targetCount = task.targetFlags.length;
          }
          if (task.currentCount === undefined) {
            task.currentCount = 0;
          }
          console.log(`📋 Initialized submit_flags task ${task.taskId}: status=${task.status}, targetFlags=${task.targetFlags?.join(', ') || 'none'}, targetCount=${task.targetCount}`);
        }
        
        // collect_items defaults to 1 item (server does the same)
        if (task.type === 'collect_items' && !task.targetCount) {
          task.targetCount = 1;
        }
        
        this.taskIndex[task.taskId] = task;
      });
    });
    
    // Sort by order
    this.aims.sort((a, b) => (a.order || 0) - (b.order || 0));
    
    // Restore state from server if available
    this.restoreState();
    
    // Reconcile with current game state (handles items collected before objectives loaded)
    this.reconcileWithGameState();

    this.watchGlobalUnlocks(!!options.liveGlobalUnlock);

    this.initialized = true;
    console.log(`📋 Objectives initialized: ${this.aims.length} aims, ${Object.keys(this.taskIndex).length} tasks`);
    this.notifyListeners();

    // Init replay (plan section 8.3): if the avatar already stands in a room on a
    // reload-in-place, the single post-reload room_entered auto-emit may have fired
    // before this manager finished initialising (handleRoomEntered returns early
    // while !this.initialized), dropping the only emit until the next crossing.
    // Replay the current room once now that tasks are loaded. Idempotent:
    // handleRoomEntered only completes an active enter_room task for that room,
    // completeTask early-returns for a completed/completing task, and the server
    // check is idempotent, so this can never double-complete or complete a task for
    // a room the player has not reached. A no-op if no room is set yet (init ran
    // before the first tick), in which case the tick's own emit is caught.
    if (typeof window !== 'undefined' && typeof window.currentPlayerRoom === 'string'
        && window.currentPlayerRoom !== '') {
      this.handleRoomEntered(window.currentPlayerRoom);
    }

    // Rooms whose payload arrived before this manager was ready (reconcileRoomObjects kept what they served open).
    this.reconcileRoomObjects();
  }

  /**
   * Reload heal for unlock_object tasks. After a reload gameState.unlockedObjects is empty, so an
   * opened safe or cabinet whose completion POST was lost never meets its task again: the object is
   * served `locked: false` and opens with no minigame, so item_unlocked never fires.
   * The room payload tells a lockable object that was opened from one that was never locked: the
   * server keeps `lockType` on a lock (and strips only the solution), and sets `locked: false` on an
   * opened one. So only an object with a lockType and `locked === false` counts. (An object authored
   * with a lockType and `locked: false` looks the same; the server then answers 422 "Object not
   * unlocked", which is dropped quietly.) Matches the task target by id or name.
   * Client-only and cheap: at most one attempt (up to four in-line POSTs) per task per page load from here (a failed one is the
   * retry queue's), never for a task that is not active, queued or completing, nothing synced.
   * @param {Object} [roomData] a room payload; omitted: re-read what earlier payloads served
   */
  reconcileRoomObjects(roomData) {
    const walk = (objs) => (Array.isArray(objs) ? objs : []).forEach((o) => {
      if (!o || typeof o !== 'object') return;
      if (o.locked === false && o.lockType) {
        if (o.id) this._servedOpenObjects.add(o.id);
        if (o.name) this._servedOpenObjects.add(o.name);
      }
      walk(o.contents);
    });
    walk(roomData?.objects);
    if (!this.initialized || !this._servedOpenObjects.size) return;
    for (const task of Object.values(this.taskIndex)) {
      if (task.type !== 'unlock_object' || task.status !== 'active') continue;
      if (!this._servedOpenObjects.has(task.targetObject)) continue;
      if (this.retryQueue.has(task.taskId) || this._roomReconcilePosted.has(task.taskId)) continue;
      this._roomReconcilePosted.add(task.taskId);
      this._quietIds.add(task.taskId);
      console.log(`📋 Reconciled ${task.taskId}: the server serves the object unlocked`);
      void Promise.resolve(this.completeTask(task.taskId, { quiet: true, timeout: true })).catch(() => {});
    }
  }
  
  /**
   * Restore objective state from player_state (passed from server via objectivesState)
   */
  restoreState() {
    const savedState = window.gameState?.objectives;
    if (!savedState) return;
    
    // Restore aim statuses
    Object.entries(savedState.aims || {}).forEach(([aimId, state]) => {
      if (this.aimIndex[aimId]) {
        this.aimIndex[aimId].status = state.status;
        this.aimIndex[aimId].completedAt = state.completedAt;
        // Shown because one of its tasks moved before its unlockCondition was met
        // (derived by the server, see Game#objectives_state_for_client)
        this.aimIndex[aimId].revealedEarly = !!state.revealedEarly;
      }
    });
    
    // Restore task statuses and progress
    Object.entries(savedState.tasks || {}).forEach(([taskId, state]) => {
      if (this.taskIndex[taskId]) {
        // Only restore status if it exists in saved state, otherwise keep original
        if (state.status) {
          this.taskIndex[taskId].status = state.status;
        }
        this.taskIndex[taskId].currentCount = state.progress || 0;
        // The server's completion record replaces the saved progress, so a finished collect_items
        // task comes back with 0. A completed task has met its target: read it as full.
        const restored = this.taskIndex[taskId];
        if (restored.status === 'completed' && restored.type === 'collect_items' && restored.targetCount > (restored.currentCount || 0)) {
          restored.currentCount = restored.targetCount;
        }
        this.taskIndex[taskId].completedAt = state.completedAt;
        if (state.skippedAt) this.taskIndex[taskId].skippedAt = state.skippedAt;
        // Restore submittedFlags for submit_flags tasks
        if (state.submittedFlags) {
          this.taskIndex[taskId].submittedFlags = state.submittedFlags;
          // Update currentCount based on submittedFlags length for submit_flags tasks
          if (this.taskIndex[taskId].type === 'submit_flags') {
            this.taskIndex[taskId].currentCount = state.submittedFlags.length;
          }
        }
      }
    });
    
    // Ensure all tasks have a valid status (use originalStatus if status is undefined)
    Object.values(this.taskIndex).forEach(task => {
      if (!task.status) {
        task.status = task.originalStatus || 'active';
        console.log(`📋 Restored task ${task.taskId} status to ${task.status} (was undefined)`);
      }
      // Also ensure submit_flags tasks have proper initialization
      if (task.type === 'submit_flags') {
        if (!task.submittedFlags) {
          task.submittedFlags = [];
        }
        if (task.targetCount === undefined && task.targetFlags) {
          task.targetCount = task.targetFlags.length;
        }
      }
    });
    
    console.log('📋 Restored objectives state from server');
  }
  
  /**
   * Recount a collect_items task from the inventory (and key ring): update its count, and return
   * true when it has reached its target. The load-time reconcile completes the task on true; the
   * unlock hook does the same for a task whose pickups arrived while it was locked.
   */
  _recountCollectTask(task) {
    // Check inventory for items matching the collect_items task
    const inventoryItems = window.inventory?.items || [];

    const matchingItems = inventoryItems.filter(item => {
      const itemType = item.scenarioData?.type || item.getAttribute?.('data-type');
      const itemId = item.scenarioData?.id;
      const itemName = item.scenarioData?.name;
      const idMatch = () => targetIdMatches(task.targetItemIds, itemId, lockRefOf(item.scenarioData), itemName);
      
      let matches = false;
      
      // Type-based matching
      if (task.targetItems && task.targetItems.length > 0) {
        matches = task.targetItems.includes(itemType);
      }
      
      // ID-based matching (more specific): id, lock ref or name (review R5 M2)
      if (task.targetItemIds && task.targetItemIds.length > 0) {
        matches = idMatch();
      }
      
      // If both specified, match either
      if (task.targetItems && task.targetItems.length > 0 && 
          task.targetItemIds && task.targetItemIds.length > 0) {
        matches = task.targetItems.includes(itemType) || idMatch();
      }
      
      return matches;
    });
    
    // Also count keys from keyRing
    const keyRingItems = window.inventory?.keyRing?.keys || [];
    const matchingKeys = keyRingItems.filter(key => {
      const keyType = key.scenarioData?.type;
      const keyName = key.scenarioData?.name;
      const idMatch = () => targetIdMatches(task.targetItemIds, key.scenarioData?.id, lockRefOf(key.scenarioData), keyName);
      
      let matches = false;
      
      // Type-based matching
      if (task.targetItems && task.targetItems.length > 0) {
        matches = task.targetItems.includes(keyType) || task.targetItems.includes('key');
      }
      
      // ID-based matching: id, lock ref or name (review R5 M2)
      if (task.targetItemIds && task.targetItemIds.length > 0) {
        matches = idMatch();
      }
      
      // If both specified, match either
      if (task.targetItems && task.targetItems.length > 0 && 
          task.targetItemIds && task.targetItemIds.length > 0) {
        const typeMatch = task.targetItems.includes(keyType) || task.targetItems.includes('key');
        matches = typeMatch || idMatch();
      }
      
      return matches;
    });
    
    const totalCount = matchingItems.length + matchingKeys.length;
    
    if (totalCount > (task.currentCount || 0)) {
      task.currentCount = totalCount;
      console.log(`📋 Reconciled ${task.taskId}: ${totalCount}/${task.targetCount}`);
      
      if (totalCount >= task.targetCount) return true;
    }
    return false;
  }

  /**
   * Reconcile objectives with current game state
   * Handles case where player collected items BEFORE objectives system initialized
   */
  reconcileWithGameState() {
    console.log('📋 Reconciling objectives with current game state...');
    
    // Check inventory for items matching collect_items tasks (_recountCollectTask reads it)
    
    Object.values(this.taskIndex).forEach(task => {
      if (task.status !== 'active') return;
      
      switch (task.type) {
        case 'collect_items':
          // Recorded, not completed: completed by _runLoadCompletions at the first clear moment
          // after game_loaded, so its events reach listeners and no conversation is cut off.
          if (this._recountCollectTask(task) || (task.currentCount || 0) >= task.targetCount) {
            const wf = window.gameState?.objectives?.tasks?.[task.taskId]?.waitFor;
            this._loadCompletions.set(task.taskId, Array.isArray(wf) ? wf.filter(id => typeof id === 'string') : []);
          }
          break;
          
        case 'unlock_object':
          // Auto-complete if the target object was already unlocked in a prior session
          // A sign-in PC is "unlocked" once the player has signed in there (access model
          // 5.3): the server's signedInPcs, restored into pc-sessions.js on load.
          // A jack is "unlocked" once a foothold has ever been gained there (slice 9.3a,
          // 3.5): the server's gainedFootholds, restored into network-links.js on load.
          // An access point is "unlocked" the same way once the player has joined there
          // (slice 9.3b, 5.3). An implant's PC is not (it meets no task on its PC: a dropped
          // stick must not satisfy a sign-in task), and implant footholds are never removed,
          // so heldAt tells an implant PC apart from a jack or access point.
          if (window.gameState?.unlockedObjects?.includes(task.targetObject) ||
              window.pcSessions?.wasSignedIn?.(task.targetObject) ||
              (window.networkLinks?.wasGained?.(task.targetObject) &&
               window.networkLinks?.heldAt?.(task.targetObject)?.via !== 'implant')) {
            console.log(`📋 Reconciled ${task.taskId}: object already unlocked`);
            this.completeTask(task.taskId);
          }
          break;

        case 'unlock_room':
        case 'enter_room':
          this._reconcileRoomTask(task);
          break;
      }
    });

    this.reconcileGatedTasks();
  }

  /**
   * Complete an active unlock_room or enter_room task whose room state is already on record. Run at
   * load for every active task, and again by _reconcileUnlocked for a task that unlocks after its
   * event (the live handlers drop an event for a locked task when nothing is pending).
   * @param {boolean} [quiet] the unlock-time call: the player pressed nothing, and discoveredRooms can hold a
   *   room the server does not count (a tailgated or NPC-discovered one), so a refusal is dropped with no popup
   */
  _reconcileRoomTask(task, quiet = false) {
    if (task.status !== 'active') return;
    const complete = () => {
      if (!quiet) { this.completeTask(task.taskId); return; }
      this._quietIds.add(task.taskId);
      void Promise.resolve(this.completeTask(task.taskId, { quiet: true })).catch(() => {});
    };
    if (task.type === 'unlock_room') {
      // Check if room is already unlocked
      // After a reload nothing on the client fills gameState.unlockedRooms, so the bootstrap's
      // own copy is the durable source: the server sends `locked: false` for every room the
      // game has unlocked (Game#filtered_scenario_for_bootstrap).
      const unlockedRooms = window.gameState?.unlockedRooms || [];
      const isUnlocked = unlockedRooms.includes(task.targetRoom) ||
                        window.gameScenario?.rooms?.[task.targetRoom]?.locked === false ||
                        window.discoveredRooms?.has(task.targetRoom);
      if (isUnlocked) {
        console.log(`📋 Reconciled ${task.taskId}: room already unlocked`);
        complete();
      }
    } else if (task.type === 'enter_room') {
      // Check if room was already visited. discoveredRooms is empty after a reload, so the server's
      // last synced room (savedCurrentRoom, shipped in the bootstrap) stands in: an honest player who
      // reloaded while the route-room write was still in flight gets the completion re-posted (card 5).
      // The server still checks it (player_reached_room?).
      if (window.discoveredRooms?.has(task.targetRoom) ||
          (typeof window.gameScenario?.savedCurrentRoom === 'string' &&
           window.gameScenario.savedCurrentRoom === task.targetRoom)) {
        console.log(`📋 Reconciled ${task.taskId}: room already visited`);
        complete();
      }
    }
  }

  /**
   * Server trust S7 reload reconcile. A task with `completeRequires` is refused
   * ('Not yet', retryable) until its evidence is on the server. If the refusal was
   * lost with the in-memory retry queue (a reload), the mapping that completed the
   * task is onceOnly and never fires again, so heal it here. For each active gated
   * task, find the eventMappings whose completeTask names it and whose pattern is
   * `global_variable_changed:<name>` with condition `value === true`. What proves the mapping
   * has run depends on whether its fire is saved to the server (npc-manager.js, "Handlers
   * limited by onceOnly / maxTriggers"). A mapping with onceOnly or maxTriggers that opens no
   * conversation, minigame or ring has its fire persisted: triggeredEvents survives a reload
   * (exportTriggeredEvents / restoreTriggeredEvents, restored by game.js before this manager
   * initialises), so the heal also requires a count there for its
   * `${npcId}:${eventPattern}:${handlerIndex}` key. That keeps its maxTriggers and KO gates
   * intact: a mapping that has not fired is left to fire itself. Any other mapping has no
   * saved fire (no onceOnly/maxTriggers, or it opens a scene that is saved only on close), and
   * nothing re-emits a restored global on load, so it would never fire again. For those the
   * trigger global alone decides: true means re-post, and ignoring delayMs is accepted (the
   * validator WARNs). A fire reaches the server at the next state sync. An evidence refusal
   * syncs before its inline re-post, so a refused completion cannot lose its count to a
   * reload. The gap that stays is a delayMs mapping: its timer and its count can lag a reload.
   * So at load time only (no `onlyNpcId`), a persisted mapping with delayMs and a true global
   * heals at count 0 as well. The per-NPC registration path never does, because there the
   * mapping may be legitimately waiting on its timer.
   * A re-post is safe because the server's completeRequires evidence check still guards trust
   * and refuses it while the evidence is unmet.
   * A mapping carrying endingCheck is skipped only while the saved `__ending_held` global
   * names it (npcId and handlerIndex): a held or unanswered ending finishes itself through
   * restoreHeld, whose confirmed re-run posts completeTask. The global is read directly, so
   * this does not depend on whether restoreHeld has run yet. With no record for it, the
   * mapping ran (the player agreed, or nothing was open) and heals by the normal rule. An
   * unsaved endingCheck mapping is also skipped while any ending is held, since a sibling's
   * hold means this one stood down (npc-manager hasHeld) and never ran. A persisted endingCheck
   * mapping at count 0 is skipped whether or not anything is held, since it never ran either.
   * endingCheck mappings never take the delayed load-time shortcut, saved or not; with no ending
   * held a persisted one follows the normal count rule and an unsaved one is left alone.
   * Reads window.gameState.globalVariables, restored from the bootstrap before init.
   * Safe to call again: completeTask is a no-op for a task that is completing or done,
   * a task the queue owns is left to the queue, and a task the server refused for good is
   * not re-posted this page load. Client-only: nothing here is synced.
   * @param {string} [onlyNpcId] a just-registered NPC: only its mappings are read
   */
  reconcileGatedTasks(onlyNpcId) {
    const globals = window.gameState?.globalVariables;
    if (!globals) return;
    this._pruneRetryQueue();
    const gated = this._activeGatedTasks();
    if (!gated.length) return;
    const loadTime = !onlyNpcId;
    const fired = window.npcManager?.triggeredEvents;
    if (!fired || typeof fired.get !== 'function') return;
    const triggers = this._gatedTaskTriggers(onlyNpcId);
    gated.forEach(task => {
      if (this.retryQueue.has(task.taskId)) return; // the queue owns it (no duplicate POST)
      if (this._reconcileRefused.has(task.taskId)) return; // refused for good already
      const heldRec = globals.__ending_held;
      const held = heldRec && typeof heldRec === 'object' ? heldRec : null;
      const hit = (triggers[task.taskId] || []).some(t => {
        if (globals[t.name] !== true) return false;
        if (t.endingCheck && held) {
          const names = held.reason === 'mapping' && held.npcId === t.npcId && held.handlerIndex === t.index;
          if (names || !t.persisted) return false;
        }
        if (!t.persisted) return !(t.endingCheck && t.delayed);
        if ((fired.get(t.key)?.count || 0) > 0) return true;
        // A delayed fire may not have reached the server before the reload. Not for endingCheck: it
        // never re-runs, so a heal here would tick the task without its ending question (held or not).
        return loadTime && t.delayed && !t.endingCheck;
      });
      if (!hit) return;
      console.log(`📋 Reconciled ${task.taskId}: trigger mapping already fired, global true`);
      Promise.resolve(this.completeTask(task.taskId)).then(() => {
        // Still active and not queued: the server refused it for good (or the ending hold took it).
        if (task.status === 'active' && !this.retryQueue.has(task.taskId)) {
          this._reconcileRefused.add(task.taskId);
        }
      }, () => {});
    });
  }

  /** Active tasks with a completeRequires. Cheap: the npc-manager hook asks it on every registration. */
  _activeGatedTasks() {
    return Object.values(this.taskIndex).filter(t => t.status === 'active' && t.completeRequires);
  }

  /** True when some active task is gated by completeRequires (the registration hook's guard). */
  hasActiveGatedTasks() {
    return this._activeGatedTasks().length > 0;
  }

  /**
   * Map taskId -> [{ name, key, npcId, index, persisted, delayed, endingCheck }]: the trigger global names, the triggeredEvents key
   * (`${npcId}:${eventPattern}:${handlerIndex}`) of every eventMappings entry that completes
   * the task. Reads the registered NPCs (or just `onlyNpcId`), plus any NPC still carried whole
   * in the scenario object. Only `global_variable_changed:<name>` patterns whose condition is
   * `value === true` count, the shape the validator requires for a gated task. Both the array
   * and the { pattern: config } forms are read; the index is the handlerIndex.
   */
  _gatedTaskTriggers(onlyNpcId) {
    const out = {};
    const seenKeys = new Set();
    const collect = (npcId, eventMappings) => {
      const list = Array.isArray(eventMappings) ? eventMappings
        : (eventMappings && typeof eventMappings === 'object'
          ? Object.entries(eventMappings).map(([pattern, cfg]) => ({ eventPattern: pattern, ...(cfg && typeof cfg === 'object' ? cfg : {}) }))
          : []);
      list.forEach((m, index) => {
        const pat = typeof m?.eventPattern === 'string' ? m.eventPattern : '';
        if (!pat.startsWith('global_variable_changed:')) return;
        if (String(m.condition || '').replace(/\s+/g, '') !== 'value===true') return;
        const key = `${npcId}:${pat}:${index}`;
        if (seenKeys.has(key)) return;
        seenKeys.add(key);
        // Mirrors npc-manager's `triggered.persist` rule: once/maxTriggers and no scene or ring.
        const persisted = !!(m.onceOnly || m.once || m.maxTriggers)
          && !m.conversationMode && !m.openMinigame && !m.ring;
        const endingCheck = m.endingCheck === true;
        const delayed = Number(m.delayMs) > 0;
        const ids = Array.isArray(m.completeTask) ? m.completeTask : [m.completeTask];
        ids.filter(id => typeof id === 'string').forEach(id => {
          (out[id] = out[id] || []).push({ name: pat.slice('global_variable_changed:'.length), key, npcId, index, persisted, delayed, endingCheck });
        });
      });
    };
    // Registered NPCs: the live holder of every mapping the client has loaded. The bootstrap
    // strips room NPCs, so at init only the start room's (and phone) NPCs are here; the rest
    // register as their rooms load, and npc-manager re-runs this reconcile on each registration.
    const registered = window.npcManager?.npcs;
    const entries = registered instanceof Map ? [...registered.entries()]
      : (registered && typeof registered === 'object' ? Object.entries(registered) : []);
    entries.forEach(([id, npc]) => {
      if (onlyNpcId && id !== onlyNpcId) return;
      collect(id, npc?.eventMappings);
    });
    if (onlyNpcId) return out;
    // Any NPC still carried whole in the scenario object (small test scenarios, static data).
    const seen = new Set();
    const walk = (node, depth) => {
      if (!node || typeof node !== 'object' || depth > 12 || seen.has(node)) return;
      seen.add(node);
      if (node.eventMappings && typeof node.id === 'string') collect(node.id, node.eventMappings);
      (Array.isArray(node) ? node : Object.values(node)).forEach(v => { if (v && typeof v === 'object') walk(v, depth + 1); });
    };
    walk(window.gameScenario?.rooms, 0);
    return out;
  }
  
  /**
   * Setup event listeners for automatic objective tracking
   * NOTE: Event names match actual codebase implementation
   */
  setupEventListeners() {
    if (!this.eventDispatcher) {
      console.warn('📋 ObjectivesManager: No event dispatcher available');
      return;
    }
    
    // Item collection - wildcard pattern works with NPCEventDispatcher
    this.eventDispatcher.on('item_picked_up:*', (data) => {
      this.handleItemPickup(data);
    });
    
    // Room/door unlocks
    // NOTE: door_unlocked provides both 'roomId' and 'connectedRoom'
    // Use 'connectedRoom' for unlock_room tasks (the room being unlocked)
    this.eventDispatcher.on('door_unlocked', (data) => {
      this.handleRoomUnlock(data.connectedRoom);
    });
    
    this.eventDispatcher.on('door_unlocked_by_npc', (data) => {
      this.handleRoomUnlock(data.roomId);
    });
    
    // Object unlocks - NOTE: event is 'item_unlocked' (not 'object_unlocked')
    this.eventDispatcher.on('item_unlocked', (data) => {
      // data contains: { itemId, itemType, itemName, lockType }
      this.handleObjectUnlock(data.itemName, data.itemType, data.itemId);
    });
    
    // A sign-in on a sign-in PC meets an unlock_object task on that PC (access model 5.3).
    // pc-sessions.js also emits pc_signed_in:<pcId>; listening to the bare name counts once.
    // A relay sign-in (an assist invite, keyring K3c 8.3) is the holder's session, not the
    // player's sign-in there: it meets no task, as the server's signedInPcs never counts it.
    // A session token (K5) is no lasting sign-in either: the server never records it in signedInPcs.
    this.eventDispatcher.on('pc_signed_in', (data) => {
      if (data?.relay === true || data?.token === true) return;
      if (data?.pcId) this.handleObjectUnlock(data.pcId, data.pcId, data.pcId);
    });

    // A foothold gained at a jack meets an unlock_object task on that jack (slice 9.3a, 3.5).
    // network-links.js also emits it as network_foothold_gained:<jackId>; the bare name counts once.
    // An implant meets no task on its PC (slice 9.3b): a dropped stick must not satisfy a
    // sign-in task, and the server would refuse it ("Not signed in to this PC").
    this.eventDispatcher.on('network_foothold_gained', (data) => {
      if (data?.via === 'implant') return;
      if (data?.sourceId) this.handleObjectUnlock(data.sourceId, data.sourceId, data.sourceId);
    });

    // A Wi-Fi join meets an unlock_object task on that access point (slice 9.3b, 5.3). It fires
    // for a second access point of a joined network too (already: true), which gains no new
    // foothold; the server has recorded that access point in gainedFootholds by then.
    this.eventDispatcher.on('network_joined', (data) => {
      if (data?.apId) this.handleObjectUnlock(data.apId, data.apId, data.apId);
    });

    // Room entry
    this.eventDispatcher.on('room_entered', (data) => {
      this.handleRoomEntered(data.roomId);
      this._runLoadCompletions();
    });
    
    // NPC conversation completion (via ink tag)
    this.eventDispatcher.on('task_completed_by_npc', (data) => {
      // A caller may pass `waits` to learn when the completion (and its toast) has finished
      const done = this.completeTask(data.taskId);
      if (Array.isArray(data.waits)) data.waits.push(done);
    });

    // Flag submission — kept for other listeners (NPC eventMappings, music system, etc.)
    // Task completion is handled by flag_tasks_updated below, not here.
    this.eventDispatcher.on('flag_submitted', (data) => {
      this.handleFlagSubmission(data);
    });

    // Server-confirmed flag task outcomes — drives task/aim completion
    this.eventDispatcher.on('flag_tasks_updated', (data) => {
      this.handleFlagTasksUpdated(data);
    });

    // Reconcile flag-task story wiring once every system is up (NPC
    // eventMappings register before game_loaded, which initialize() does not).
    // See reconcileCompletedFlagTasks.
    this.eventDispatcher.on('game_loaded', () => {
      this.reconcileCompletedFlagTasks();
      this._gameLoadedSeen = true;
      this._runLoadCompletions();
    });

    // A scene closing may release a held concluding retry. Deferred one macrotask: a scene that
    // ends because another is starting emits this before the new scene exists (the start is
    // synchronous), so one tick later _sceneOpen() sees the successor.
    this.eventDispatcher.on('minigame_ended', () => {
      setTimeout(() => { this._onSceneClosed(); this._runLoadCompletions(); }, 0);
    });

    // The resume overlay closing is one of the moments a waiting load completion can run.
    // The flag only records that this instance added it (setupEventListeners runs from the constructor).
    if (!this._overlayListenerAdded) {
      this._overlayListenerAdded = true;
      globalThis.window?.addEventListener?.('break-escape:session-overlay-closed', () => this._runLoadCompletions());
    }

    console.log('📋 ObjectivesManager event listeners registered');
  }

  /**
   * Re-emit objective_task_completed for submit_flags tasks that are already
   * completed in the restored server state.
   *
   * A submit_flags task is completed server-side the instant its flag is
   * accepted (Game#process_flag_task_completions!), and that completion is
   * what the scenario's story wiring listens for to set the globals that open
   * the next door (e.g. objective_task_completed:submit_flag_1 → flag1_submitted
   * → the blast door). Those events fire exactly once, live, from
   * handleFlagTasksUpdated. If the live event is ever missed — a reload between
   * the submission and the global syncing, a second submission that the server
   * treats as already-submitted (so it returns no completedTasks and
   * handleFlagTasksUpdated early-returns), or a replay that inherits the
   * completed task but not the global — the global is never set and nothing
   * reconciles it, stranding the critical path permanently (the task shows
   * done, but the door never opens).
   *
   * On game_loaded we re-announce every already-completed flag task so its
   * story listeners catch up. This is idempotent: the setGlobal mappings guard
   * on !globalVars.<g>, so once the global is set a re-announcement is a no-op,
   * and onceOnly message handlers do not re-fire (their triggeredEvents are
   * restored before game_loaded). It emits only the story events — it does NOT
   * re-run processTaskCompletion (unlocks/notifications already ran when the
   * task first completed).
   */
  reconcileCompletedFlagTasks() {
    if (!this.initialized) return;

    Object.values(this.taskIndex).forEach(task => {
      if (task.type !== 'submit_flags') return;
      if (task.status !== 'completed') return;

      const payload = { taskId: task.taskId, aimId: task.aimId, task, _reconcile: true };
      this.eventDispatcher.emit('objective_task_completed', payload);
      this.eventDispatcher.emit(`objective_task_completed:${task.taskId}`, payload);
    });
  }
  
  /**
   * Handle item pickup - check collect_items tasks
   * Supports both type-based matching (targetItems) and ID-based matching (targetItemIds)
   */
  handleItemPickup(data) {
    if (!this.initialized) return;
    
    const itemType = data.itemType;
    const itemId = data.itemId;
    const itemName = data.itemName;
    
    // Find all active collect_items tasks that target this item
    const pending = this._completionPending();
    Object.values(this.taskIndex).forEach(task => {
      if (task.type !== 'collect_items') return;
      if (task.status === 'completing') {
        // A completion POST is in flight and may be rejected (it can beat the
        // inventory/collect POST). Keep the pickup and replay it after a revert.
        if (!task._pendingPickups) task._pendingPickups = [];
        task._pendingPickups.push(data);
        return;
      }
      const missed = pending && task.status === 'locked';
      if (task.status !== 'active' && !missed) return;

      // Check if item matches task criteria
      let matches = false;

      // Group-based matching (targetGroup) — takes priority when present
      const collectionGroup = data.collectionGroup;
      if (task.targetGroup) {
        matches = !!(collectionGroup && task.targetGroup === collectionGroup);
      } else {
        // Type-based matching (targetItems array)
        if (task.targetItems && task.targetItems.length > 0) {
          matches = task.targetItems.includes(itemType);
        }

        // ID-based matching (targetItemIds array) - more specific, overrides type matching.
        // Review R5 M2: the id, the lock ref (keyId / lockRef on the event) or the name
        const idMatch = () => targetIdMatches(task.targetItemIds, itemId, data.lockRef, data.keyId, itemName);
        if (task.targetItemIds && task.targetItemIds.length > 0) {
          matches = idMatch();
        }

        // If both are specified, item must match at least one
        if (task.targetItems && task.targetItems.length > 0 &&
            task.targetItemIds && task.targetItemIds.length > 0) {
          matches = task.targetItems.includes(itemType) || idMatch();
        }
      }

      if (!matches) return;

      // A locked task whose pickup arrives while a completion is pending: keep the pickup, count
      // nothing (the unlock hook replays it through _countPickup when the task unlocks).
      if (missed) { this._recordMissedPickup(task.taskId, data); return; }

      const outcome = this._countPickup(task, data);
      if (outcome === 'complete') {
        if (!this._pickupCompleteIds) this._pickupCompleteIds = new Set();
        this._pickupCompleteIds.add(task.taskId);
        this.completeTask(task.taskId);
      } else if (outcome === 'progress') {
        this._announceProgress(task);
      }
    });
  }

  /**
   * Count one matched pickup toward a collect_items task (the live path and the unlock hook's
   * replay both come here). Returns 'complete' at the target, 'progress' below it, or null when the
   * pickup counts for nothing (past the target, or an item already counted).
   */
  _countPickup(task, data) {
    // Don't count past the target (guard against server rejection + revert loops)
    if ((task.currentCount || 0) >= task.targetCount) return null;

    // Dedup: track which specific items have already been counted for this task
    if (!task._collectedItemKeys) task._collectedItemKeys = new Set();
    const itemKey = data.itemId || data.itemName;
    if (itemKey && task._collectedItemKeys.has(itemKey)) return null;
    if (itemKey) task._collectedItemKeys.add(itemKey);

    // Increment progress
    task.currentCount = (task.currentCount || 0) + 1;
    console.log(`📋 Task progress: ${task.title} (${task.currentCount}/${task.targetCount})`);
    return task.currentCount >= task.targetCount ? 'complete' : 'progress';
  }

  /** Partial progress counts as progress: show the aim it belongs to, sync it, redraw. */
  _announceProgress(task) {
    this.revealAimForTask(task);
    this.syncTaskProgress(task.taskId, task.currentCount);
    this.notifyListeners();
  }

  /**
   * Handle flag submission event.
   * Task completion is now server-authoritative and handled via handleFlagTasksUpdated.
   * This handler is kept because other systems (NPC eventMappings, music) listen to flag_submitted.
   * @param {Object} data - Event data containing flagId, flagKey, vmId, stationId
   */
  handleFlagSubmission(data) {
    // Task completion is driven by the flag_tasks_updated event (server-confirmed outcomes).
    // Nothing to do here for objectives tracking.
    console.log(`📋 flag_submitted received (task completion handled server-side):`, data.flagId);
  }

  /**
   * Handle server-confirmed flag task outcomes.
   * Called after the server has validated the flag AND persisted task/aim state.
   * Updates local UI state only — no serverCompleteTask round-trip needed.
   * @param {Object} data - { flagId, completedTasks: [...taskIds], updatedTasks: [...taskIds] }
   */
  handleFlagTasksUpdated(data) {
    if (!this.initialized) return;

    // Mark tasks completed (server already persisted this)
    (data.completedTasks || []).forEach(taskId => {
      const task = this.taskIndex[taskId];
      if (!task || task.status === 'completed') return;
      // Its own POST is in flight: that path finishes it (as applyServerCompletedTask does)
      if (task.status === 'completing') { task._serverCompleted = true; return; }

      task.status      = 'completed';
      task.completedAt = new Date().toISOString();

      if (task.silent !== true) this.raiseToast('task', task);
      this.processTaskCompletion(task);   // handles onComplete.unlockTask / unlockAim

      // Show the parent aim if it is still locked (see revealAimForTask)
      this.revealAimForTask(task);

      const silentAim = task.silent === true ? this.aimIndex[task.aimId] : null;
      if (silentAim) silentAim._noToast = true;
      try { this.checkAimCompletion(task.aimId); } finally { if (silentAim) delete silentAim._noToast; }

      // Emit events for NPC eventMappings and other listeners
      this.eventDispatcher.emit('objective_task_completed', { taskId, aimId: task.aimId, task });
      this.eventDispatcher.emit(`objective_task_completed:${taskId}`, { taskId, aimId: task.aimId, task });

      console.log(`✅ Flag task completed (server-confirmed): ${task.title}`);
    });

    // Update progress counter for partially-submitted tasks
    (data.updatedTasks || []).forEach(taskId => {
      const task = this.taskIndex[taskId];
      if (!task || task.status !== 'active') return;
      task.currentCount = (task.currentCount || 0) + 1;
      this.revealAimForTask(task);
      console.log(`📋 Flag task progress updated: ${task.title} (${task.currentCount}/${task.targetCount})`);
    });

    this.notifyListeners();
  }

  /**
   * Handle room unlock - check unlock_room tasks
   */
  handleRoomUnlock(roomId) {
    if (!this.initialized) return;
    
    const pending = this._completionPending();
    Object.values(this.taskIndex).forEach(task => {
      if (task.type !== 'unlock_room') return;
      const missed = pending && task.status === 'locked';
      if (task.status !== 'active' && !missed) return;
      if (task.targetRoom !== roomId) return;
      if (missed) { this._missedWhileLocked.add(task.taskId); return; }
      
      this.completeTask(task.taskId);
    });
  }
  
  /**
   * Handle object unlock - check unlock_object tasks
   * Matches by object name or type (item_unlocked event provides itemName and itemType)
   */
  handleObjectUnlock(itemName, itemType, itemId) {
    if (!this.initialized) return;

    // Remember the opened object even when its task is still locked (or not yet reached): when the
    // task unlocks, _reconcileUnlocked re-reads this set through reconcileRoomObjects. Id and name
    // only: the server checks the object's id, so a task that targets a bare type could never pass.
    if (itemId) this._servedOpenObjects.add(itemId);
    if (itemName) this._servedOpenObjects.add(itemName);

    const pending = this._completionPending();
    Object.values(this.taskIndex).forEach(task => {
      if (task.type !== 'unlock_object') return;
      const missed = pending && task.status === 'locked';
      if (task.status !== 'active' && !missed) return;

      // Match by object ID (preferred), display name, or type
      const matches = (itemId && task.targetObject === itemId) ||
                      task.targetObject === itemName ||
                      task.targetObject === itemType;
      if (!matches) return;
      if (missed) { this._missedWhileLocked.add(task.taskId); return; }

      this.completeTask(task.taskId);
    });
  }
  
  /**
   * Handle room entry - check enter_room tasks
   */
  handleRoomEntered(roomId) {
    if (!this.initialized) return;
    
    const pending = this._completionPending();
    Object.values(this.taskIndex).forEach(task => {
      if (task.type !== 'enter_room') return;
      const missed = pending && task.status === 'locked';
      if (task.status !== 'active' && !missed) return;
      if (task.targetRoom !== roomId) return;
      if (missed) { this._missedWhileLocked.add(task.taskId); return; }
      
      this.completeTask(task.taskId);
    });
  }
  
  /**
   * Complete a task (called by event handlers or ink tags)
   * @param {string} taskId - The task ID to complete
   */
  /**
   * POST a completion, retrying while the failure looks transient.
   *
   * Write contention is bursty and short-lived -- several ink tags landing in
   * the same tick -- so a few spaced retries clear it. A genuine refusal
   * ("NPC not encountered") comes back with success:false and no transient
   * flag, and is returned on the first attempt without retrying.
   */
  /**
   * Flush pending client state (globals among it) to the server before a
   * task-completion or skip POST. A global named in a mission's
   * concludeRequires.globals, set on the same beat as the task, reaches the
   * server only with the state sync; without this flush the completion POST can
   * land first, and the server warns "Not Yet..." over an ending that concludes a
   * moment later (the conclude race). Mirrors concludeMission() in
   * music/scenario-music-events.js, which already does this before POST .../conclude.
   *
   * StateSync.sync() sends buildChanges() -- deltas only, and no request at all
   * when nothing changed -- so this never grows the synced state (SYNC SIZE RULE).
   * It never rejects. Called twice: the second is a no-op if the first saved, a
   * resend if the first was answered stale.
   *
   * Resolves false when the last sync did not land (it failed, or was answered stale), so the
   * caller knows the server may not hold the globals yet; true otherwise, also when there is no
   * stateSync (offline mode, harnesses).
   */
  async flushPendingGlobals() {
    await window.stateSync?.sync?.();
    const ok = await window.stateSync?.sync?.();
    return ok !== false;
  }

  /**
   * The concluding re-check after a failed save (backlog m1, 2026-11-13). A completion the server
   * warned "not yet" right after a flush that did not land may only be missing the globals that
   * flush carried. Arm one re-check: after the next successful state sync (which has sent those
   * globals, as deltas, with everything else still pending) the task is re-posted once, and the
   * server's idempotent re-completion re-runs its conclusion gate. The server stays the judge: it
   * concludes, or warns again and the player sees its "Not Yet". One task at a time; disarmed before
   * the POST, so two quick syncs post once. Re-armed only when that POST itself did not get an
   * answer, so each further attempt waits for another successful sync (no timer, no loop).
   * @param {string} taskId the warned concluding task
   */
  _armConcludeRecheck(taskId) {
    this._concludeRecheckTaskId = taskId;
  }

  /** Runs on a successful sync (break-escape:sync-ok). No-op unless a re-check is armed. */
  async _runConcludeRecheck() {
    const taskId = this._concludeRecheckTaskId;
    if (!taskId) return;
    this._concludeRecheckTaskId = null; // one-shot: a second sync-ok while this POST is out does nothing
    const task = this.taskIndex[taskId];
    const aim = task && this.aimIndex[task.aimId];
    if (!aim || task.status !== 'completed') return;
    if (this._conclusionHandled || window.breakEscapeConfig?.missionConcludedAt) return;
    const answer = await this.serverCompleteTask(taskId, { timeoutMs: this._retryPostTimeoutMs });
    if (this._conclusionHandled) return;
    if (!answer.success) {
      if (answer.transient && !answer.needsReload) this._armConcludeRecheck(taskId); // no answer: wait for the next sync
      else console.warn(`⚠️ Conclusion re-check refused: ${answer.error}`);
      return;
    }
    if (answer.missionConcluded) {
      this.handleMissionConcluded(aim);
    } else if (answer.message === 'Already completed' && answer.missionConcludedAt) {
      this._replayLostConclusion(taskId);
    } else if (answer.warning) {
      // The save has landed and the server still refuses: a genuine "not yet".
      console.warn(`⚠️ Mission conclusion blocked: ${answer.warning}`);
      if (window.gameAlert) window.gameAlert(answer.warning, 'warning', 'Not Yet…');
    }
  }

  /**
   * Does this scenario gate any mission conclusion on a global variable
   * (`concludeRequires.globals`)? Only such scenarios can hit the conclude race,
   * so only they pay for the pre-flush before the completion/skip POST; every
   * other scenario keeps its original timing. Computed once and cached.
   */
  scenarioGatesOnGlobals() {
    if (this._gatesOnGlobals === undefined) {
      this._gatesOnGlobals = this.aims.some(aim =>
        Array.isArray(aim.concludeRequires?.globals) && aim.concludeRequires.globals.length > 0);
    }
    return this._gatesOnGlobals;
  }

  async serverCompleteTaskWithRetry(taskId, attempts = 4, postOpts = {}) {
    // Order the pending global sync before the completion POST (the conclude race).
    // Only scenarios that gate a conclusion on a global need this, and one sync
    // round-trip carries the global; scenarios with no global gate keep their
    // original timing. The warning fallback below re-flushes and re-posts if a
    // tight residual race still slips through.
    if (this.scenarioGatesOnGlobals()) {
      await window.stateSync?.sync?.();
    }
    let last = { success: false, error: 'No attempt made' };
    for (let i = 0; i < attempts; i++) {
      last = await this.serverCompleteTask(taskId, postOpts);
      if (last.success || !last.transient) return last;
      (this._answersLostHere ||= new Set()).add(taskId); // this page may have completed it without hearing so
      // A throttle answer: more POSTs inside two seconds only add to the throttle count.
      // A timed-out one may still hold the row lock: the queue's backoff sends it again, not this loop.
      if (last.throttled || last.timedOut) return last;
      if (i === attempts - 1) break; // no sleep after the final attempt
      const delay = 150 * Math.pow(2, i); // 150ms, 300, 600
      console.warn(`⏳ Transient failure completing ${taskId} (${last.error}); retrying in ${delay}ms`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
    return last;
  }

  /**
   * Await one state sync for ordering only, swallowing a rejection. The enter_room
   * check passes on durable server state regardless of this sync, so a rejecting or
   * absent sync must never block or fail the completion POST (plan section 8.3).
   */
  async safeSyncOnce() {
    try {
      await window.stateSync?.sync?.();
    } catch (_e) {
      // Awaited for ordering, never for success.
    }
  }

  /**
   * Add a completion the server refused as retryable, or that failed for a transient
   * or network reason, to the bounded re-send queue. Keyed by task id (a Set), so
   * re-queuing is a no-op and the queue cannot grow per attempt.
   *
   * `transient`: the failure was a network/5xx/throttle/unreadable answer. The id also
   * goes into `_transientQueued` and gets a due time for the backoff timer; a due time
   * still in the future is kept, so a failed player-driven re-post never pushes the
   * clock's next attempt later. Not transient (a `retryable` refusal): the clock never
   * drives it, and an earlier transient mark and its attempt count are dropped, so a
   * later outage starts with fast attempts again.
   */
  enqueueRetry(taskId, { transient = false } = {}) {
    if (transient) (this._answersLostHere ||= new Set()).add(taskId);
    const task = this.taskIndex[taskId];
    if (!task || this._abandoned) return;
    this.retryQueue.add(taskId);
    if (transient) {
      this._transientQueued.add(taskId);
      const due = this._retryDueAt.get(taskId);
      if (due === undefined || due <= Date.now()) {
        this._retryDueAt.set(taskId, Date.now() + this._retryDelayFor(taskId));
      }
    } else {
      this._transientQueued.delete(taskId);
      this._retryDueAt.delete(taskId);
      this._retryAttempts.delete(taskId);
      this._tailFails.delete(taskId);
    }
    this._syncOutageState();
    this._armRetryTimer();
  }

  /** Delay before the next timed re-post of an id: by attempts used so far, then the slow tail. */
  _retryDelayFor(taskId) {
    const count = this._retryAttempts.get(taskId) || 0;
    // The tail is jittered: the host's throttle window is fixed (300 s), so a fixed 300 s period
    // would land on the same offset in every window and clients would share one schedule.
    if (count >= this._retryMaxTimedAttempts) {
      return Math.round(this._retryTailMs * (1 - this._retryTailJitter * this._retryRandom()));
    }
    if (!this._retryDelaysMs.length) return 0;
    return this._retryDelaysMs[Math.min(count, this._retryDelaysMs.length - 1)];
  }

  /**
   * Drop retry marks for ids that left the queue (a task that is still `completing` keeps its
   * marks: its in-flight attempt may re-queue it), and attempt counts for settled or unknown tasks.
   */
  _syncRetryBookkeeping() {
    for (const id of Array.from(this._transientQueued)) {
      if (!this.retryQueue.has(id) && this.taskIndex[id]?.status !== 'completing') this._transientQueued.delete(id);
    }
    for (const id of Array.from(this._quietIds)) {
      if (!this.retryQueue.has(id) && this.taskIndex[id]?.status !== 'completing') this._quietIds.delete(id);
    }
    for (const id of Array.from(this._throttledIds)) {
      if (!this.retryQueue.has(id) && this.taskIndex[id]?.status !== 'completing') this._throttledIds.delete(id);
    }
    for (const id of Array.from(this._retryDueAt.keys())) {
      if (!this.retryQueue.has(id) && this.taskIndex[id]?.status !== 'completing') this._retryDueAt.delete(id);
    }
    for (const id of Array.from(this._tailFails.keys())) {
      if (!this.retryQueue.has(id) && this.taskIndex[id]?.status !== 'completing') this._tailFails.delete(id);
    }
    for (const id of Array.from(this._retryAttempts.keys())) {
      const st = this.taskIndex[id]?.status;
      if (!st || st === 'completed' || st === 'skipped') this._retryAttempts.delete(id);
    }
    this._syncOutageState();
  }

  /**
   * True while a completion that failed transiently is waiting to be saved: queued, or in flight
   * from a re-post. Only ids queued as transient count (a 5xx, a network failure, a timeout, a 429).
   * Every `retryable` refusal is left out, as it is not an outage and nothing failed to save: both
   * the 'Not yet' evidence refusal and the enter_room route-race ('Room not reached') are queued
   * as non-transient, so neither raises the leave-page prompt or the slow notice. This is a documented
   * deviation from the owner's card 10 wording ("while retries are queued"), kept by the owner's
   * card 5 pick (7 Dec 2026): a forged or never-arriving evidence refusal would hold the prompt for good,
   * and the honest enter_room race is covered instead by the load reconcile (reconcileWithGameState).
   * An id whose slow-tail re-posts keep failing with the same 5xx also stops counting after
   * `_tailFailLimit` failures (card 4 b): it keeps retrying quietly.
   */
  _hasUnsavedRetries() {
    for (const id of this._transientQueued) {
      if (this._tailGaveUp(id)) continue;
      const st = this.taskIndex[id]?.status;
      if ((st === 'active' && this.retryQueue.has(id)) || st === 'completing') return true;
    }
    return false;
  }

  /** True once an id's slow-tail re-posts have failed `_tailFailLimit` times in a row with the same 5xx. */
  _tailGaveUp(id) {
    return (this._tailFails.get(id)?.n || 0) >= this._tailFailLimit;
  }

  /**
   * Count a failed save for the leave-prompt limit. Only a slow-tail clock re-post counts, and only a
   * 5xx; any other failure kind (network, throttle, timeout) restarts the count, and a different 5xx
   * restarts it at 1. Called before the id is queued again, so the prompt state is right when it is.
   * "In a row" is the owner's pick (card 4 b): a host that alternates 503 with a 429 keeps the prompt up.
   * When the count reaches the limit one quiet toast says the page may now be left.
   */
  _noteSaveFailure(taskId, result) {
    const st = result?.httpStatus;
    if (!(st >= 500)) { this._tailFails.delete(taskId); return; }
    if (this._drainTailId !== taskId) return;
    const cur = this._tailFails.get(taskId);
    const n = cur && cur.status === st ? cur.n + 1 : 1;
    this._tailFails.set(taskId, { status: st, n });
    if (n === this._tailFailLimit) {
      globalThis.window?.gameAlert?.('Still saving in the background', 'info', '', 4000, { low: true, keep: true });
    }
  }

  /**
   * Outage bookkeeping, run whenever the queue changes: the browser's "leave page?" prompt is
   * attached only while a transient retry is pending and removed when it drains (owner pick, card
   * 10); and the one quiet "Still trying to save your progress" toast shows when an id has used
   * its fast attempts and moved to the slow tail, once per outage (card 11), the flag resetting
   * when the outage ends.
   */
  _syncOutageState() {
    const pending = !this._abandoned && this._hasUnsavedRetries();
    const w = globalThis.window;
    // The prompt is for browsers and the browser-hosted apps (the installed web app and the Play app,
    // where the dialog shows as in a tab). The Electron desktop shell has no will-prevent-unload
    // handler, so it would swallow a cancelled unload silently: the close and exit buttons would do nothing.
    if (pending && !this._unloadGuardOn && typeof w?.addEventListener === 'function' && !isDesktopApp(w)) {
      w.addEventListener('beforeunload', this._onBeforeUnload);
      this._unloadGuardOn = true;
    } else if (!pending && this._unloadGuardOn) {
      w?.removeEventListener?.('beforeunload', this._onBeforeUnload);
      this._unloadGuardOn = false;
    }
    if (!pending) { this._slowNoticeShown = false; return; }
    if (this._slowNoticeShown) return;
    let slow = false;
    for (const id of this._transientQueued) {
      if ((this._retryAttempts.get(id) || 0) >= this._retryMaxTimedAttempts) { slow = true; break; }
    }
    if (!slow) return;
    // Nobody sees a toast in a hidden tab: leave the flag alone, the visibilitychange listener retries.
    if (this._pageHidden()) return;
    this._slowNoticeShown = true;
    // keep: the notice is never folded into "+N earlier updates" while a scene holds the toasts
    w?.gameAlert?.('Still trying to save your progress', 'info', '', 4000, { low: true, keep: true, staleIf: () => !this._hasUnsavedRetries() || !!this._unsavedBox });
  }

  /**
   * Re-post queued completions. Fired from the browser `online` event, after a
   * successful completeTask answer, after a successful /unlock answer (the evidence
   * for a gated task often lands there), after the syncs this manager itself
   * awaits (the enter_room pre-flush and the inline retryable re-sync), when a scene
   * that held a concluding retry closes, and (timed mode) from the backoff timer.
   * Removes each entry, then re-runs the full this.completeTask(taskId) path, so a drained
   * completion that ends a mission still fires the end-screen and conclude-race
   * handling. A still-`retryable` refusal, a fresh transient or a thrown failure
   * re-adds the id (the feed rule in completeTask); a success or a genuinely
   * non-retryable refusal drops it. The drain is re-entry guarded (a drain never
   * starts a drain, so no duplicate POSTs). It repeats a pass only while the last pass
   * completed at least one more task (a completion can be the evidence another queued
   * task waits on), so it ends after at most one pass per task; a forge that is never
   * satisfied stays queued without spinning. Dedupe is by task id, and completeTask
   * ignores a task that is already completing or done. A trigger that arrives while a drain
   * runs (an /unlock, a success elsewhere) sets `_drainRequested`, so the running drain loops
   * once more; the drain's own completeTask calls (`opts.from`) do not count as triggers.
   *
   * Hold-back: an id whose completion would conclude the mission is left queued while a
   * conversation or minigame is open (`_heldBack`), so a retry never opens the ending over a scene.
   * One POST per drain for an id in backoff: an id that fails transiently again waits for the
   * clock or the next trigger. Timed mode (`opts.timed`, `opts.now`, from the backoff timer):
   * the first pass takes only transient ids whose own due time has passed, counts one attempt
   * each (up to the cap) and drops a plain refusal quietly; later passes post any queued id once,
   * counting nothing. A timed drain stops posting after a throttle (429) answer.
   */
  async drainRetryQueue(opts = {}) {
    if (this._abandoned) return;
    if (this._drainingRetryQueue) {
      // A trigger (an /unlock, a success) arrived mid-drain. Leave a note so the running
      // drain makes one more pass instead of losing the wake-up.
      // (Set whatever the queue holds now: the task being re-posted is out of it until it settles.)
      // The drain's own completeTask run asks for a drain too (after a refusal or a success);
      // that is not a new trigger, or a forge that is never satisfied would spin.
      if (!(opts && opts.from && opts.from === this._drainCurrentId)) this._drainRequested = true;
      return;
    }
    if (!this.retryQueue || this.retryQueue.size === 0) return;
    this._drainingRetryQueue = true;
    try {
      const timed = !!opts.timed;
      const now = opts.now ?? Date.now();
      const posted = new Set();
      let throttled = false;
      let firstPass = true;
      const doneCount = () => Object.values(this.taskIndex).filter(t => t.status === 'completed').length;
      let again = true;
      while (again) {
        this._drainRequested = false;
        this._pruneRetryQueue();
        if (this.retryQueue.size === 0) break;
        const before = doneCount();
        const ids = Array.from(this.retryQueue);
        let tookAny = false;
        for (const taskId of ids) {
          if (throttled) break;
          const task = this.taskIndex[taskId];
          // A scene is open and this completion would end the mission: leave it queued.
          if (this._heldBack(task)) continue;
          // One POST per drain for an id in backoff: it failed again in this drain.
          if (posted.has(taskId) && this._transientQueued.has(taskId)) continue;
          if (timed && firstPass) {
            if (!this._timedCandidates().includes(taskId)) continue;
            if (!((this._retryDueAt.get(taskId) ?? Infinity) <= now)) continue;
          }
          // A 429 means the server asked us to wait: an event (another task's success, an /unlock,
          // `online`) does not re-post an id the throttle refused before its own due time, nor any
          // queued transient id while the shared floor stands. The clock posts it when it is due.
          if (!(timed && firstPass) && this._waitsOutThrottle(taskId)) continue;
          this.retryQueue.delete(taskId);
          // A task skipped (or otherwise settled) since it was queued is not re-posted: the
          // server would overwrite 'skipped' with 'completed' if the evidence now exists.
          if (task?.status !== 'active') continue;
          posted.add(taskId);
          tookAny = true;
          this._drainCurrentId = taskId;
          if (timed) this._lastThrottled = false;
          try {
            if (this._transientQueued.has(taskId)) {
              const used = this._retryAttempts.get(taskId) || 0;
              if (timed && firstPass && used < this._retryMaxTimedAttempts) {
                this._retryAttempts.set(taskId, used + 1);
              }
              // The clock is consuming this due time. Clear it, or a failure within a millisecond
              // (a setTimeout can fire just before Date.now() reaches the due time) would find the old
              // due still ahead, keep it, and post this id again at once with the next backoff skipped.
              if (timed && firstPass) this._retryDueAt.delete(taskId);
              this._drainTailId = (timed && firstPass && used >= this._retryMaxTimedAttempts) ? taskId : null;
              await this.completeTask(taskId, { single: true, quiet: timed || this._quietIds.has(taskId), timeout: true });
            } else {
              await this.completeTask(taskId, (timed || this._quietIds.has(taskId)) ? { quiet: true, timeout: true } : { timeout: true });
            }
          } catch (_e) {
            // completeTask handles its own failures; never let one entry stop the pass.
          } finally {
            this._drainCurrentId = null;
            this._drainTailId = null;
          }
          if (timed && this._lastThrottled) {
            throttled = true;
            // One shared not-before floor: the whole queue waits for this id's next delay (capped at
            // the longest fast delay), so N stuck ids cost one probe per step, not N.
            const ownDue = this._retryDueAt.get(taskId);
            if (ownDue !== undefined) {
              const cap = this._retryDelaysMs.length ? this._retryDelaysMs[this._retryDelaysMs.length - 1] : 60000;
              this._retryNotBefore = Math.max(this._retryNotBefore, Math.min(ownDue, Date.now() + cap));
            }
            // Everything still queued and due waits a full delay of its own, with no attempt counted.
            for (const id of Array.from(this._transientQueued)) {
              if (this.retryQueue.has(id) && (this._retryDueAt.get(id) ?? 0) <= Math.max(Date.now(), now)) {
                this._retryDueAt.set(id, Date.now() + this._retryDelayFor(id));
              }
            }
          }
        }
        if (timed && firstPass && !tookAny) break;
        firstPass = false;
        again = !throttled && (doneCount() > before || this._drainRequested) && this.retryQueue.size > 0;
      }
    } finally {
      this._drainingRetryQueue = false;
      this._drainRequested = false;
      this._syncRetryBookkeeping();
      this._forgetMissedIfIdle();
      this._armRetryTimer();
    }
  }

  /** True for a queued id an event-triggered drain must leave alone after a 429 (see drainRetryQueue). */
  _waitsOutThrottle(taskId) {
    if (!this._transientQueued.has(taskId)) return false;
    const now = Date.now();
    if (now < this._retryNotBefore) return true;
    return this._throttledIds.has(taskId) && now < (this._retryDueAt.get(taskId) ?? 0);
  }

  /** Drop queued ids whose task is gone or no longer active (skipped, completed). */
  _pruneRetryQueue() {
    for (const id of Array.from(this.retryQueue)) {
      if (this.taskIndex[id]?.status !== 'active') this.retryQueue.delete(id);
    }
    this._syncRetryBookkeeping();
  }

  // === Backoff timer and scene hold-back ===

  _isOffline() {
    return globalThis.window?.navigator?.onLine === false;
  }

  _pageHidden() {
    return globalThis.document?.visibilityState === 'hidden';
  }

  /** True while a conversation or minigame is open (its container still on the page). */
  _sceneOpen() {
    const scene = globalThis.window?.MinigameFramework?.currentMinigame;
    return !!scene && scene.container?.isConnected !== false;
  }

  /** A completion that would end the mission waits while a scene is open. */
  _heldBack(task) {
    return !!task && this._sceneOpen() && this.wouldConcludeMission(task);
  }

  /**
   * Queued transient ids the clock may post: active, not held back, and, once an id has used
   * its fast attempts, only while the page is visible.
   */
  _timedCandidates() {
    const hidden = this._pageHidden();
    const out = [];
    for (const id of this.retryQueue) {
      if (!this._transientQueued.has(id)) continue;
      const task = this.taskIndex[id];
      if (!task || task.status !== 'active' || this._heldBack(task)) continue;
      if ((this._retryAttempts.get(id) || 0) >= this._retryMaxTimedAttempts && hidden) continue;
      out.push(id);
    }
    return out;
  }

  /** Arm the one backoff timer for the earliest due candidate (replacing a later pending timer). */
  _armRetryTimer() {
    if (!this._retryDelaysMs.length || this._retryStopped) return;
    this._armSceneRecheck();
    let wake = Infinity;
    for (const id of this._timedCandidates()) {
      const due = this._retryDueAt.get(id);
      if (due !== undefined && due < wake) wake = due;
    }
    if (wake === Infinity) return; // a pending timer is left alone; it fires, finds nothing due, ends
    wake = Math.max(wake, this._retryNotBefore);
    // navigator.onLine gives false negatives on some VM and Linux set-ups: offline still gets a
    // clock-driven attempt, at tail spacing (one POST per period costs nothing if the network is down).
    if (this._isOffline()) wake = Math.max(wake, Date.now() + Math.round(this._retryTailMs * (1 - this._retryTailJitter * this._retryRandom())));
    if (this._retryTimer && this._retryTimerDueAt <= wake) return;
    if (this._retryTimer) clearTimeout(this._retryTimer);
    this._retryTimerDueAt = wake;
    this._retryTimer = setTimeout(() => { void this._onRetryTimer(); }, Math.max(0, wake - Date.now()));
    this._retryTimer.unref?.();
  }

  async _onRetryTimer() {
    const now = Math.max(Date.now(), this._retryTimerDueAt);
    this._retryTimer = null;
    this._retryTimerDueAt = 0;
    // A Retry-After arrived after this timer was armed: nothing posts earlier than it allows.
    if (now < this._retryNotBefore) { this._armRetryTimer(); return; }
    // The running drain's `finally` arms the timer; the timer never sets _drainRequested.
    if (this._drainingRetryQueue) return;
    try {
      await this.drainRetryQueue({ timed: true, now });
    } catch (_e) {
      // The drain handles its own failures.
    }
  }

  /**
   * Arm a slow re-check while a scene is open and a held concluding id waits: it releases the id
   * when a scene's container left the page with no `minigame_ended` event.
   */
  _armSceneRecheck() {
    if (this._sceneRecheckTimer || !this._retryDelaysMs.length || !this._sceneOpen()) return;
    let held = !!this._pendingConclusionTaskId;
    for (const id of this.retryQueue) {
      if (held) break;
      if (this._heldBack(this.taskIndex[id])) held = true;
    }
    if (!held) return;
    const ms = this._retryDelaysMs[this._retryDelaysMs.length - 1];
    this._sceneRecheckTimer = setTimeout(() => {
      this._sceneRecheckTimer = null;
      this._onSceneClosed();
    }, ms);
    this._sceneRecheckTimer.unref?.();
  }

  /** The mission brief has settled (shown, or given up on): release any waiting load completion. */
  onBriefSettled() {
    this._runLoadCompletions();
  }

  /** An NPC registered: a load completion that waits for it may now run. */
  onNpcRegistered(_npcId) {
    this._runLoadCompletions();
  }

  /** True while a collect task restored at its target waits for its listener (the panel's waitingLine). */
  isWaitingForListener(taskId) {
    const waitFor = this._loadCompletions.get(taskId);
    if (!Array.isArray(waitFor) || waitFor.length === 0) return false; // no listener to wait for
    return this.taskIndex[taskId]?.status === 'active';
  }

  /** An NPC walked into another room: a waiting person listener may now be in the player's room. */
  onNpcRoomChanged(_npcId) {
    this._runLoadCompletions();
  }

  /**
   * Complete the collect tasks restored at their target (reconcileWithGameState records them).
   * Prunes entries finished by another route first, then completes each remaining task once the
   * screen is clear and every NPC in its waitFor is registered (and, for a person, in the player's
   * room). Does nothing before game_loaded or with nothing waiting. No timer: callers are the hooks.
   */
  _runLoadCompletions() {
    if (!this._loadCompletions.size) return;
    for (const id of [...this._loadCompletions.keys()]) {
      const t = this.taskIndex[id];
      if (!t || t.status === 'completed' || t.status === 'completing' || t.status === 'skipped') this._loadCompletions.delete(id);
    }
    if (!this._loadCompletions.size) return;
    if (!this._gameLoadedSeen) return;
    const w = globalThis.window;
    if (w?.missionBriefPending === true || w?.breakEscapeSessionOverlayShowing || this._sceneOpen()) return;
    for (const [id, waitFor] of [...this._loadCompletions]) {
      const ready = waitFor.every((npcId) => {
        const npc = w?.npcManager?.getNPC?.(npcId);
        if (!npc) return false;
        return npc.npcType !== 'person' || w.currentPlayerRoom === npc.roomId;
      });
      if (!ready) continue;
      this._loadCompletions.delete(id);
      void Promise.resolve(this.completeTask(id)).catch(() => {});
    }
  }

  /** A scene closed (or the re-check fired): release held concluding ids, then re-arm the clock. */
  _onSceneClosed() {
    if (this._sceneOpen()) { this._armSceneRecheck(); return; }
    if (this._pendingConclusionTaskId) {
      const pending = this._pendingConclusionTaskId;
      this._pendingConclusionTaskId = null;
      this._replayLostConclusion(pending);
    }
    let concluding = false;
    for (const id of this.retryQueue) {
      const task = this.taskIndex[id];
      if (task && this.wouldConcludeMission(task)) { concluding = true; break; }
    }
    if (concluding) void this.drainRetryQueue();
    this._armRetryTimer();
  }

  /**
   * An "Already completed" answer carried missionConcludedAt: the first answer for the concluding
   * task was lost after the server concluded. Show the ending once, unless one is already shown or
   * on its way; while a scene is open, wait for it to close.
   * @param {string} taskId the task whose re-post got the answer
   */
  _replayLostConclusion(taskId) {
    if (this._conclusionHandled) return;
    // The server has concluded: timers stop now, even while the ending waits on a scene or the music (review m1)
    try { window.endScenarioTimersForMission?.(); } catch (e) { /* timers keep running */ }
    if (window.breakEscapeConfig?.missionConcludedAt) return; // the page loaded concluded; main.js replays it
    if (this._deferredScreenAim) return;
    if (window.BondVisualiser?.isMissionOver?.()) return; // the credits are up, not a visualiser from the music widget
    if (window.endingCheck?.caEnded?.()) return;
    if (this._sceneOpen()) {
      this._pendingConclusionTaskId = taskId;
      this._armSceneRecheck();
      return;
    }
    this.applyServerMissionConcluded(taskId);
  }

  /** Is the mission-conclusion aim finished here, while this page knows of no conclusion? Returns a task of it to post, or null. */
  _missedConclusionTask() {
    if (this._conclusionHandled || this._deferredScreenAim || this._pendingConclusionTaskId) return null;
    // Only the credits (a mission-over visualiser) count as an ending on screen, not one opened from the music widget
    if (window.breakEscapeConfig?.missionConcludedAt || window.BondVisualiser?.isMissionOver?.() || window.endingCheck?.caEnded?.()) return null;
    if (window.gameState?.globalVariables?.__ending_held) return null; // "Keep going": the player ends it
    const aim = Object.values(this.aimIndex).find(a => a?.missionConclusion);
    const done = aim?.tasks?.find(t => t.status === 'completed');
    if (!done) return null;
    const hasRequired = aim.tasks.some(t => !t.optional);
    if (!aim.tasks.every(t => (hasRequired && t.optional) || this.isTaskSettled(t))) return null;
    return (aim.concludeRequires?.tasksCompleted || []).every(id => this.taskIndex[id]?.status === 'completed') ? done : null;
  }

  /**
   * The ending a reload missed. A reload in a mission's last seconds can be served before the old page's
   * concluding POST lands, while the objectives are read after it: the concluding task then loads completed,
   * nothing posts it again, and no ending shows. Ask the server once with a re-post of that task (it is
   * idempotent), and if the mission has concluded, show the ending (_showMissedEnding). Silent when the mission has not concluded: the player did nothing here.
   * Called on game_loaded (main.js) and when a loaded closing scene's record is cleared (npc-manager). While
   * that scene waits or plays it does nothing.
   */
  async recheckMissedConclusion() {
    if (this._missedConclusionBusy || window.npcManager?._sceneResumeHolds?.()) return;
    const task = this._missedConclusionTask();
    if (!task) return;
    this._missedConclusionBusy = true;
    try {
      const answer = await this.serverCompleteTaskWithRetry(task.taskId, 4, { timeoutMs: this._retryPostTimeoutMs });
      if (!answer?.success || !(answer.missionConcluded || answer.missionConcludedAt)) return;
      await this._showMissedEnding(this.aimIndex[task.aimId], answer.missionConcludedAt);
    } finally {
      this._missedConclusionBusy = false;
    }
  }

  /**
   * The page before a reload concluded the mission and this page was served before that. Show the ending as a
   * load of a concluded game does (main.js): the page's conclusion time is set and the screen opens with
   * replay, because no music event may come to carry it. A music ending that does fire here (a resumed
   * debrief's own) keeps the screen, so there is never a second one.
   * @param {number} graceMs how long the screen must be clear first, for a music ending about to start
   */
  async _showMissedEnding(aim, concludedAt, graceMs = 0) {
    // The server has concluded the mission: its scenario timers stop now, before the wait for a clear screen
    try { window.endScenarioTimersForMission?.(); } catch (e) { /* timers keep running */ }
    // The brief, any other minigame and the session overlay go first; a brief flag stuck with nothing on screen counts for 60 s
    let briefWaits = 0;
    let clearSince = Date.now();
    for (;;) {
      const busy = this._sceneOpen() || window.breakEscapeSessionOverlayShowing === true || !!window.musicEndingInFlight?.() ||
        (window.missionBriefPending === true && briefWaits++ < 240);
      if (busy) clearSince = Date.now();
      else if (Date.now() - clearSince >= graceMs) break;
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    if (this._conclusionHandled || window.breakEscapeConfig?.missionConcludedAt || window.endingCheck?.caEnded?.()) return;
    if (window.gameState?.globalVariables?.__ending_held) return; // "Keep going" chosen during the wait: a later load shows it
    // The aim may not be the concluding one: a credit elsewhere can meet its gate (applyServerMissionConcluded)
    const ending = aim?.missionConclusion ? aim : (Object.values(this.aimIndex).find(a => a?.missionConclusion) || aim);
    if (!ending) return;
    // The credits are up (a mission-over visualiser, not one opened from the music widget): only the rest of a conclusion
    if (window.musicEndingOwnsScreen?.() || window.BondVisualiser?.isMissionOver?.()) {
      this.handleMissionConcluded({ ...ending, conclusionScreen: null });
      return;
    }
    if (window.breakEscapeConfig) window.breakEscapeConfig.missionConcludedAt = concludedAt || new Date().toISOString();
    this.handleMissionConcluded(ending, { replay: true });
  }

  /**
   * This page's run is over: the player pressed Restart (session-restart-confirm.js, before the
   * reload) or the server answered 410 (the game was restarted elsewhere). Drop every queued
   * completion, stop the backoff clock and remove the leave-page prompt, so nothing from the old
   * run is re-posted and the reload is never held up. Final for this page.
   */
  abandonForRestart() {
    this._abandoned = true;
    this._retryStopped = true;
    this.stopRetryTimer();
    this.retryQueue.clear();
    this._transientQueued.clear();
    this._clearUnsavedResult();
    const w = globalThis.window;
    if (this._unloadGuardOn) w?.removeEventListener?.('beforeunload', this._onBeforeUnload);
    this._unloadGuardOn = false;
  }

  /** Stop both timers and forget the schedule. Called first thing in initialize(). */
  stopRetryTimer() {
    if (this._retryTimer) clearTimeout(this._retryTimer);
    if (this._sceneRecheckTimer) clearTimeout(this._sceneRecheckTimer);
    this._retryTimer = null;
    this._sceneRecheckTimer = null;
    this._retryAttempts.clear();
    this._tailFails.clear();
    this._retryDueAt.clear();
    this._retryNotBefore = 0;
    this._retryTimerDueAt = 0;
    this._lastThrottled = false;
    this._throttledIds.clear();
  }

  /**
   * Pause the clock when the mission concludes: the timers stop but the due times, attempt counts and
   * Retry-After floor stay, so resumeRetryClock() carries on where it left off. A credits-type
   * conclusion never resumes it; a success screen the player closes does (ui/success-screen.js).
   */
  pauseRetryClock() {
    if (this._retryTimer) clearTimeout(this._retryTimer);
    if (this._sceneRecheckTimer) clearTimeout(this._sceneRecheckTimer);
    this._retryTimer = null;
    this._sceneRecheckTimer = null;
    this._retryTimerDueAt = 0;
  }

  /** The player has the game back after the conclusion: the clock runs again for whatever is still queued. */
  resumeRetryClock() {
    if (!this._retryStopped) return;
    this._retryStopped = false;
    // The conclusion did not end the game for this player: queued saves are ordinary again, so they
    // toast as before, and what the final drain held back is shown now.
    for (const [id, was] of this._finalMarks) {
      if (!was.quiet) this._quietIds.delete(id);
      const task = this.taskIndex[id];
      if (task && !was.noToast) delete task._noToast;
    }
    this._finalMarks.clear();
    const held = this._heldOut; this._heldOut = [];
    for (const fn of held) { try { fn(); } catch (e) { console.warn('[ObjectivesManager] held notice failed:', e); } }
    this._armRetryTimer();
  }

  /**
   * Re-run pickups that arrived while a collect task was 'completing' and the
   * completion was then rejected/reverted. No-op if nothing was queued.
   */
  replayPendingPickups(task) {
    const pending = task._pendingPickups;
    task._pendingPickups = null;
    if (pending && pending.length) {
      pending.forEach(data => this.handleItemPickup(data));
    }
  }

  /**
   * Would completing this task conclude the mission? True for the last required task of a
   * missionConclusion aim whose concludeRequires tasks are all done. Used by the ending
   * warning (systems/ending-check.js); the server stays the authority on the conclusion.
   */
  wouldConcludeMission(task) {
    const aim = this.aimIndex[task.aimId];
    if (!aim?.missionConclusion || aim.status === 'completed') return false;
    const hasRequired = aim.tasks.some(t => !t.optional);
    const othersSettled = aim.tasks.every(t =>
      t === task || (hasRequired && t.optional) || this.isTaskSettled(t));
    if (!othersSettled) return false;
    const required = aim.concludeRequires?.tasksCompleted || [];
    return required.every(id => id === task.taskId || this.taskIndex[id]?.status === 'completed');
  }

  /**
   * @param {string} taskId
   * @param {Object} [opts]
   * @param {boolean} [opts.single] the main server call is one POST, with a timeout (a timed re-post)
   * @param {boolean} [opts.quiet] a plain refusal is logged and dropped with no alert
   * @param {boolean} [opts.toast] false: no task toast and no aim toast for this completion (a mapping's "toast": false)
   */
  /**
   * The completion that ends the mission: if the server has not answered for it after 6 seconds
   * (no connection, or a slow one), say the result is not saved. The retry queue keeps sending it.
   */
  _watchEndingSave(taskId) {
    this.watchUnsavedResult(() => {
      const task = this.taskIndex[taskId];
      // In flight, or queued after a connection failure. A refusal claims nothing.
      return !!task && (task.status === 'completing' || (this.retryQueue.has(taskId) && this._transientQueued.has(taskId)));
    }, () => this._sendEndingNow(taskId));
  }

  /** "Try again": give up on a request still out, then send the ending at once. */
  async _sendEndingNow(taskId) {
    const task = this.taskIndex[taskId];
    if (!task) return;
    if (task.status === 'completing') {
      this._postAborts?.get(taskId)?.abort();
      for (let i = 0; i < 100 && task.status === 'completing'; i++) await new Promise((r) => setTimeout(r, 20));
    }
    if (task.status !== 'active' || this._abandoned) return;
    this.retryQueue.delete(taskId);
    await this.completeTask(taskId, { single: true, quiet: true });
  }

  /**
   * After 6 seconds, show "not saved yet" if `waiting()` still holds. `tryNow` is its "Try again".
   * Also used by the case's Finish (systems/deduction-runtime.js).
   */
  watchUnsavedResult(waiting, tryNow) {
    if (this._unsavedTimer || this._unsavedBox || !globalThis.document?.createElement) return;
    this._unsavedTimer = setTimeout(() => {
      this._unsavedTimer = null;
      if (this._conclusionHandled || this._abandoned || !waiting()) return;
      this._showUnsavedResult(tryNow);
    }, this._unsavedAfterMs ?? 6000);
  }

  _showUnsavedResult(tryNow) {
    const box = document.createElement('div');
    box.id = 'unsaved-result';
    box.setAttribute('role', 'alert');
    box.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:200002;width:max-content;max-width:calc(100% - 32px);box-sizing:border-box;padding:12px 16px;background:#111111;border:2px solid #ffaa00;color:#ffaa00;font:20px "VT323",monospace;text-align:center';
    const text = document.createElement('p');
    text.textContent = "Your result isn't saved yet. We'll keep trying.";
    text.style.cssText = 'margin:0 0 8px';
    const again = document.createElement('button');
    again.type = 'button';
    again.textContent = 'Try again';
    again.style.cssText = 'padding:8px 16px;font:12px "Press Start 2P",monospace;background:#1d3a4d;color:#dddddd;border:2px solid #44aaff;border-radius:0;cursor:pointer';
    again.addEventListener('click', async () => {
      if (again.disabled) return;
      again.disabled = true;
      text.textContent = 'Trying again\u2026';
      try { await tryNow(); } catch (e) { /* still not saved */ }
      // Saved, or nothing left to retry: the box is gone already
      again.disabled = false;
      text.textContent = "Still not saved. We'll keep trying.";
    });
    box.append(text, again);
    document.body.appendChild(box);
    this._unsavedBox = box;
  }

  clearUnsavedResult() {
    this._clearUnsavedResult();
  }

  _clearUnsavedResult() {
    clearTimeout(this._unsavedTimer);
    this._unsavedTimer = null;
    this._unsavedBox?.remove();
    this._unsavedBox = null;
  }

  async completeTask(taskId, opts = {}) {
    // The wrapper keeps the old name (callers, tests and the ending hold replace or call it) and
    // drops the unlock hook's record after every exit of the body. The body marks `completing`
    // before its first await, so the synchronous mark is unchanged.
    try { return await this._completeTask(taskId, opts); }
    finally {
      this._forgetMissedIfIdle();
      // Pickup marks the id before completeTask. Early returns never reach
      // _completeTaskLocally, so clear it here unless that completion is still in flight.
      if (this.taskIndex[taskId]?.status !== 'completing') this._pickupCompleteIds?.delete(taskId);
    }
  }

  async _completeTask(taskId, opts = {}) {
    const task = this.taskIndex[taskId];
    if (!task || task.status === 'completed' || task.status === 'completing') return;
    // A non-quiet call is a fresh player or in-session action: a stale reconcile mark must not silence its toast.
    // (Every drain re-post of a marked id passes quiet: true.)
    if (!opts?.quiet) this._quietIds.delete(taskId);
    // Transient and unsynced: read once by _completeTaskLocally. It survives a failure that queues a
    // retry (the drain re-posts without opts, so the mark must still be there), and is dropped where
    // no retry is queued (a reload-needed or plain refusal), so a later ordinary completion toasts.
    if (opts?.toast === false) task._noToast = true;

    // The ending warning: the task that would end the mission waits while optional
    // objectives are open and the player decides. "Keep going" leaves the task undone and the
    // ending held (a button on the panel, or it ends by itself once nothing optional is open).
    if (window.endingCheck?.needsAnswer?.({ exceptTaskId: taskId }) && this.wouldConcludeMission(task)) {
      if (task._endingChecking) return;
      task._endingChecking = true;
      let endNow = true;
      const persist = { reason: 'aim', taskId };
      try {
        endNow = await window.endingCheck.confirm({ reason: 'aim', persist }, { exceptTaskId: taskId });
      } finally {
        task._endingChecking = false;
      }
      if (!endNow) {
        this._retryAttempts.delete(taskId); // "Keep going" ends this failure episode
        this._tailFails.delete(taskId);
        window.endingCheck.hold(() => this.completeTask(taskId), { reason: 'aim', persist });
        return;
      }
      if (task.status === 'completed' || task.status === 'completing') return;
    }

    // No question was due: a concluding task going ahead is the point of no return
    const committedHere = this.wouldConcludeMission(task) && window.endingCheck?.commitIfNoQuestion?.('aim', { exceptTaskId: taskId });

    // Mark as completing immediately to block further event increments (race condition guard)
    const endsMission = this.wouldConcludeMission(task);
    task.status = 'completing';
    if (endsMission) this._watchEndingSave(taskId);

    console.log(`✅ Completing task: ${task.title}`);

    // Server validation
    try {
      // enter_room pre-flush (plan section 8.3): order the soft currentRoom signal
      // before the completion POST so the server's player_reached_room? sees the
      // latest synced room. Awaited for ordering only (safeSyncOnce swallows a
      // rejection); the durable unlockedRooms/npcRouteRooms write carries the check,
      // so a rejecting, aborted or absent sync never blocks the POST. Also drain any
      // queued enter_room completions while we are flushing.
      if (task.type === 'enter_room') {
        await this.safeSyncOnce();
        void this.drainRetryQueue({ from: taskId }); // fire-and-forget: drain swallows its own errors
      }

      // Every re-post made by a drain carries the abort timeout, so one hung request cannot hold the queue.
      // (and the ending's own POST does too, so a held one is queued and can be sent again)
      const postOpts = (opts.single || opts.timeout || endsMission) ? { timeoutMs: this._retryPostTimeoutMs } : {};
      let response = await this.serverCompleteTaskWithRetry(taskId, opts.single ? 1 : 4, postOpts);

      // Inline retryable re-post (plan section 8.3): a `retryable` refusal
      // ('Room not reached') means the durable membership may not have reached the
      // completion yet (an honest ordering gap) or the room was never reached (a
      // forge). Re-sync once (for ordering, never for success) and re-post once.
      // An honest gap self-heals. A still-`retryable` result after the re-post is
      // enqueued below (R1 minor 2): once Chunk A's npcRouteRooms lands, a separate
      // method:npc route POST may still be in flight, so an honest player can briefly
      // be refused while the membership is written; the queue carries it to the next
      // drain rather than showing a hard block, and the honest player is never
      // refused. A forge is refused there too, stays queued and never completes (the
      // server keeps refusing; each drain is one completeTask run). A transient
      // re-post result (a network blip during that single re-post) also falls to the
      // transient path below (R9 minor 1). Applies to any task the server refuses as
      // `retryable` (S7: a completeRequires task whose evidence is not on record yet, as
      // well as the enter_room route race); the pre-flush above stays enter_room-only.
      if (!response.success && response.retryable) {
        await this.safeSyncOnce();
        void this.drainRetryQueue({ from: taskId }); // fire-and-forget: drain swallows its own errors
        response = await this.serverCompleteTask(taskId, postOpts);
      }

      // Answered (saved, refused, or "not yet"): nothing is waiting on the connection any more
      if (endsMission && !response.transient) this._clearUnsavedResult();

      if (!response.success && task._serverCompleted) {
        // The server completed this task itself (a credit) while its own POST was in flight and
        // refused the POST: the server's completion wins, so finish it here instead of reverting
        this._completeTaskLocally(task, taskId);
        this._pruneRetryQueue(); // the id may have been queued: the outage may be over
        return;
      }

      if (!response.success && response.otherRun) {
        task.status = 'active'; // an old run's page: quiet, never queued (abandonForRestart)
        return;
      }

      if (!response.success) {
        task.status = 'active'; // Revert on server rejection
        // Only the ending's own refusal ends a debrief freeze (ending-check.js noteEndingRefused); another task's does not
        const endsHere = this.wouldConcludeMission(task);
        if ((response.needsReload || !(response.retryable || response.transient))) window.endingCheck?.uncommit?.('aim-blocked', { thaw: endsHere });
        // A 'Not yet' answer (retryable, queued) is still the server refusing the ending: the mission goes on, so a
        // debrief-chat freeze ends (the commit stays, as before). A failed or lost request (transient) keeps it.
        else if (response.retryable && !response.transient && endsHere) { try { window.endingCheck?.noteEndingRefused?.('aim-not-yet'); } catch (e) { /* timers stay frozen */ } }
        this.replayPendingPickups(task);
        this._lastThrottled = !!response.throttled;
        if (response.throttled) this._throttledIds.add(taskId); else this._throttledIds.delete(taskId);
        if (response.needsReload) {
          // Session, access or CSRF answer: a re-post cannot succeed until the page is reloaded,
          // so it is not queued. One message per task, from any trigger.
          delete task._noToast; // no retry is queued
          this._retryAttempts.delete(taskId);
          this._tailFails.delete(taskId);
          if (!this._reloadAlerted.has(taskId)) {
            this._reloadAlerted.add(taskId);
            if (window.gameAlert) {
              window.gameAlert('Reload the page and try again.', 'error', 'Sync Error');
            }
          }
        } else if (response.retryable || response.transient) {
          // Offline, a 5xx, a throttle, an unreadable answer, an exhausted retry, an inline
          // retryable re-post that then dropped offline, or a still-`retryable` refusal after the
          // one re-sync and re-post (an honest route-room race whose method:npc membership write is
          // still in flight, or a forge). Queue it: the browser `online` event, the next awaited
          // sync and (for a transient failure) the backoff timer re-post it. A `retryable` refusal
          // is never driven by the clock; a forge stays queued and never completes (each drain is
          // one completeTask run, so the queue cannot spin).
          this._noteSaveFailure(taskId, response);
          this.enqueueRetry(taskId, { transient: !response.retryable });
          if (response.reason === 'evidence') {
            // "Not yet": the evidence is not on record. Queue it quietly. The next success,
            // /unlock or online event re-posts it; telling the player of a "sync problem" is wrong.
            console.info(`📋 ${taskId}: evidence not on record yet, queued`);
          } else if (endsMission && response.transient) {
            // The "not saved yet" box says this one (_watchEndingSave)
            console.info(`📋 ${taskId}: ending not saved yet, queued`);
          } else if (opts.quiet || this._quietIds.has(taskId)) {
            console.info(`📋 ${taskId}: quiet save failed, queued`);
          } else if (!this._retryAlerted.has(taskId)) {
            this._retryAlerted.add(taskId); // once per task: drains re-queue the same id
            if (window.gameAlert) {
              window.gameAlert('Could not save that objective yet. It will retry. Keep playing.',
                               'warning', 'Sync Pending');
            }
          }
        } else {
          delete task._noToast; // refused, no retry is queued
          this._retryAttempts.delete(taskId);
          console.warn(`⚠️ Server rejected task completion: ${response.error}`);
          if (opts.quiet) {
            console.info(`📋 ${taskId}: refused on a quiet re-post: ${response.error}`);
          } else if (window.gameAlert) {
            // The server's error text is for the console only: the player sees a plain line.
            window.gameAlert("That objective isn't finished yet.", 'warning', 'Objective Blocked');
          }
        }
        return;
      }

      // A success ends the failure episode: a later outage on this id starts with fast attempts again.
      this._retryAttempts.delete(taskId);
      this._tailFails.delete(taskId);

      // skipsOnComplete: the server closed these tasks as this one completed. Mirror them (no POST);
      // _completeTaskLocally below runs the aim check once they are marked.
      this.applyServerSkippedTasks(response.skippedTasks);

      // Server confirmed conclusion — trigger end screen if configured
      if (response.missionConcluded) {
        const aim = this.aimIndex[task.aimId];
        this.handleMissionConcluded(aim);
      } else if (response.message === 'Already completed' && response.missionConcludedAt) {
        // The first answer was lost: the server concluded the mission on that request. Presence only,
        // the timestamp is never compared. No answer lost on this page: the page before a reload concluded it.
        if (this._answersLostHere?.has(taskId)) this._replayLostConclusion(taskId);
        else void this._showMissedEnding(this.aimIndex[task.aimId], response.missionConcludedAt, ObjectivesManager.DEFER_TO_MUSIC_GRACE_MS);
      } else if (response.warning) {
        // Conclude race fallback (second line of defence). The gate is blocked
        // because a concludeRequires global had not reached the server when this
        // completion landed. Flush the globals and re-post: the server's
        // idempotent re-completion re-evaluates the gate and concludes if it is now
        // met. Only a gate that is STILL unmet after that reaches the player, so the
        // warning is never merely dropped.
        const flushed = await this.flushPendingGlobals();
        const retry = await this.serverCompleteTask(taskId, postOpts);
        if (!retry.success && (retry.transient || retry.retryable)) {
          // The re-post's answer was lost (it may have concluded the mission on the server): do not
          // finish the task locally, or nothing would post it again. Queue it; the queue's re-post
          // gets "Already completed" with missionConcludedAt and takes the branch above.
          // The throttle marks are set as in the ordinary failure branch, so a 429 here is waited out like any other.
          // The answered first POST cleared _retryAttempts, so each such cycle restarts at the 5 s step; that is
          // bounded, because a second answered POST in a row ends the branch.
          task.status = 'active';
          this.replayPendingPickups(task);
          this._lastThrottled = !!retry.throttled;
          if (retry.throttled) this._throttledIds.add(taskId); else this._throttledIds.delete(taskId);
          this._noteSaveFailure(taskId, retry);
          this.enqueueRetry(taskId, { transient: !retry.retryable });
          return;
        }
        if (retry.missionConcluded) {
          this.handleMissionConcluded(this.aimIndex[task.aimId]);
        } else if (retry.warning) {
          console.warn(`⚠️ Mission conclusion blocked: ${retry.warning}`);
          window.endingCheck?.uncommit?.('aim-refused'); // the ending did not happen: hostiles resume
          if (!flushed) {
            // The save did not land, so the server judged without this beat's globals. Re-check
            // once it is back (_runConcludeRecheck), and say what happened rather than "Not Yet".
            this._armConcludeRecheck(taskId);
            if (window.gameAlert) {
              window.gameAlert('The connection dropped before your progress saved. The game will carry on when it is back.',
                               'warning', 'Connection Lost');
            }
          } else if (window.gameAlert) {
            window.gameAlert(retry.warning, 'warning', 'Not Yet…');
          }
        }
      }
    } catch (error) {
      // Completing locally after a failed sync is what stranded game 1021: the
      // player sees the task done, the server never records it, and any
      // conclusion gated on it can no longer be met. Leave the task active so a
      // later trigger can retry it, and say so plainly.
      console.error('Failed to sync task completion with server:', error);
      if (task._serverCompleted) {
        this._completeTaskLocally(task, taskId);
        return;
      }
      task.status = 'active';
      this.replayPendingPickups(task);
      // An enter_room completion that threw (the second failure feed, plan
      // section 8.3) also enters the re-send queue, so it re-posts on reconnect or
      // the next awaited sync rather than waiting for the next boundary crossing.
      this._lastThrottled = false;
      this._throttledIds.delete(taskId);
      this._tailFails.delete(taskId);
      this.enqueueRetry(taskId, { transient: true });
      if (!this._retryAlerted.has(taskId)) {
        this._retryAlerted.add(taskId);
        if (window.gameAlert) {
          window.gameAlert('Could not save that objective. It will retry. Keep playing.',
                           'error', 'Sync Error');
        }
      }
      return;
    }

    this._completeTaskLocally(task, taskId);
    // A completion can be the evidence a queued task waits on (S7): drain after a success.
    void this.drainRetryQueue({ from: taskId });
  }

  /**
   * Which tasks go to the retry queue after a transient failure (offline, 5xx, a throttle, an
   * unreadable answer, a thrown fetch): every type. The completion event of an unlock task
   * fires once and a conversation, custom or manual task has no reload heal, so a failed first
   * attempt would otherwise leave the objective stuck. Kept as a method for callers and tests.
   */
  _retriesTransient(_task) {
    return true;
  }

  /**
   * Tasks the server skipped by itself (skipsOnComplete, answered as skippedTasks). The server holds
   * them already, so this only marks them here: no POST, no aim check (the caller's completion runs
   * it). Unknown ids and settled tasks are left alone. A skipped task shows struck through, with its
   * skippedLabel; a task still locked stays hidden whatever its status.
   * @param {string[]} ids
   */
  applyServerSkippedTasks(ids) {
    let changed = false;
    for (const id of Array.isArray(ids) ? ids : []) {
      const t = this.taskIndex[id];
      if (!t || this.isTaskSettled(t) || t.status === 'completing') continue;
      t.status = 'skipped';
      t.skippedAt = new Date().toISOString();
      this.eventDispatcher.emit('objective_task_skipped', { taskId: id, aimId: t.aimId, task: t });
      changed = true;
    }
    if (changed) {
      this.notifyListeners(); // an empty (or all-settled) list must not re-render the panel
      this._pruneRetryQueue(); // a queued id that was skipped leaves the queue: the outage may be over
    }
  }

  /**
   * A task the server completed on its own (a creditOnPass credit during a sync or door unlock,
   * reported in serverCompletedTasks). The server already holds it, so this runs only the local
   * completion (toast, onComplete, aim reveal and check, events) with no POST. A task already
   * completed here, or unknown to this page, is left alone, and so is one whose own POST is in
   * flight ('completing'): the server answers that POST "Already completed" and it finishes there.
   * @param {string} taskId
   * @returns {boolean} true when the task was completed here
   */
  applyServerCompletedTask(taskId) {
    const task = this.taskIndex[taskId];
    if (!task || task.status === 'completed') return false;
    if (task.status === 'completing') {
      // Its own POST is in flight. If the POST succeeds it finishes there; if the server refuses
      // it, the server's completion still wins (completeTask checks this flag)
      task._serverCompleted = true;
      return false;
    }
    this._completeTaskLocally(task, taskId);
    this._pruneRetryQueue(); // a queued id the server credited leaves the queue: the outage may be over
    return true;
  }

  /**
   * The server concluded the mission as the result of its own credit (serverMissionConcluded on a
   * sync or unlock answer): show the ending as a client completion would.
   * @param {string} taskId the credited task that concluded the mission
   */
  applyServerMissionConcluded(taskId) {
    const task = this.taskIndex[taskId];
    if (!task) return;
    // The credited task's own aim concluded the mission when it is the missionConclusion aim.
    // Otherwise (the server's recheck_pending_mission_conclusions! path, where a credit met a
    // concludeRequires gate held by another aim) fall back to the missionConclusion aim, as
    // main.js does on reload and as the POST path's server answer implies.
    const own = this.aimIndex[task.aimId];
    const aim = own?.missionConclusion
      ? own
      : (Object.values(this.aimIndex).find(a => a?.missionConclusion) || own);
    this.handleMissionConcluded(aim);
  }

  /** The local tail of a completion, after the server has recorded it. */
  _completeTaskLocally(task, taskId) {
    // Update local state
    task._pendingPickups = null;
    delete task._serverCompleted;
    task.status = 'completed';
    task.completedAt = new Date().toISOString();
    // The open final debrief chat's own task: the debrief has begun for good (ending-check.js D3)
    try { window.endingCheck?.noteTaskCompleted?.(taskId); } catch (e) { /* the conclusion still freezes */ }

    const fromPickup = this._pickupCompleteIds?.has(taskId) === true;
    if (fromPickup) {
      this._pickupCompleteIds.delete(taskId);
      this._pickupWaveId = (this._pickupWaveId || 0) + 1;
      this._pickupToastWave = true;
    }
    // A save the conclusion's final drain makes runs over the credits: its unlock toasts and the
    // events NPC mappings hear (phone messages, barks) are held, and replayed if the game comes back.
    const held = this._retryStopped && this._finalMarks.has(taskId);
    try {
    // Show notification (a mapping's "toast": false marks the task silent, for it and the aim it closes;
    // a scenario task's "silent": true always is, e.g. a tide event's hidden fix task)
    const silent = task._noToast === true || task.silent === true;
    delete task._noToast;
    if (!silent) this.raiseToast('task', task);

    const wasHolding = this._holdOut;
    if (held) this._holdOut = true;

    // Process onComplete actions
    try { this.processTaskCompletion(task); } finally { this._holdOut = wasHolding; }

    // If the parent aim is locked, make it visible so the completed task shows up
    // (story-gated aims excepted, see revealAimForTask)
    this.revealAimForTask(task);

    // Check aim completion
    const silentAim = silent ? this.aimIndex[task.aimId] : null;
    if (silentAim) silentAim._noToast = true;
    try { this.checkAimCompletion(task.aimId); } finally { if (silentAim) delete silentAim._noToast; }
    } finally {
      if (fromPickup) this._pickupToastWave = false;
    }
    
    // Emit both generic and specific events for NPC eventMappings
    // Generic event for wildcard listeners (objective_task_completed:*)
    const emitDone = () => {
      this.eventDispatcher.emit('objective_task_completed', {
        taskId,
        aimId: task.aimId,
        task
      });

      // Specific event for NPC eventMappings (objective_task_completed:talk_to_alice)
      this.eventDispatcher.emit(`objective_task_completed:${taskId}`, {
        taskId,
        aimId: task.aimId,
        task
      });
    };
    if (held) this._heldOut.push(emitDone); else emitDone();
    
    this.notifyListeners();
  }
  
  /**
   * Is this task out of the way for its aim? Completed, or skipped: the
   * story closed it off (sis01: a SEVER without sign-offs leaves both sign-off
   * tasks undoable). A skipped task never counts as completed for the score;
   * it only stops blocking the aim, which then completes with a gap.
   */
  isTaskSettled(task) {
    return task.status === 'completed' || task.status === 'skipped';
  }

  /**
   * Mark a task skipped: it can no longer be done, so it shows struck through
   * with a "skipped" label instead of staying open forever. Called by the
   * `skipTask` eventMapping field and the `#skip_task:<id>` ink tag. Does
   * nothing to a completed or already skipped task. The server records it
   * (POST .../objectives/tasks/:id/skip) so it survives a reload, and it is
   * left out of tasks_completed. A skipped task can still be completed later.
   * @param {string} taskId
   */
  async skipTask(taskId) {
    const task = this.taskIndex[taskId];
    if (!task || this.isTaskSettled(task) || task.status === 'completing') return;

    const previous = task.status;
    task.status = 'skipped';
    task.skippedAt = new Date().toISOString();
    console.log(`⏭️ Task skipped: ${task.title}`);

    const gameId = window.breakEscapeConfig?.gameId;
    if (gameId) {
      // Order the pending global sync before the skip POST: skip_task! also
      // re-checks mission conclusions server-side (the conclude race). Only
      // scenarios that gate a conclusion on a global pay for it; one sync
      // round-trip carries the global.
      if (this.scenarioGatesOnGlobals()) {
        await window.stateSync?.sync?.();
      }
      try {
        const response = await fetch(`/break_escape/games/${gameId}/objectives/tasks/${taskId}/skip`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': document.querySelector('meta[name="csrf-token"]')?.content || ''
          }
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.success) throw new Error(result.error || `HTTP ${response.status}`);
        if (result.missionConcluded) {
          this.handleMissionConcluded(this.aimIndex[task.aimId]);
        } else if (result.warning && !this._conclusionHandled) {
          // The skip would have concluded the mission but its requirements aren't met: say so, as a
          // completion does. No re-post: the server answers a repeated skip without re-checking.
          console.warn(`⚠️ Mission conclusion blocked: ${result.warning}`);
          if (window.gameAlert) window.gameAlert(result.warning, 'warning', 'Not Yet…');
        }
      } catch (error) {
        console.warn(`📋 Could not record skipped task ${taskId}:`, error);
        // Leave it open rather than show a state the server doesn't have.
        // A completion that landed meanwhile stays completed.
        if (task.status === 'skipped') task.status = previous;
        this.notifyListeners();
        return;
      }
    }

    this.checkAimCompletion(task.aimId);
    this.eventDispatcher.emit('objective_task_skipped', { taskId, aimId: task.aimId, task });
    this.notifyListeners();
    this._pruneRetryQueue();
  }

  /**
   * Is an aim's unlockCondition satisfied right now?
   * Aims without a recognised condition return true.
   */
  isUnlockConditionMet(aim) {
    const cond = aim && aim.unlockCondition;
    if (!cond) return true;
    if (cond.aimCompleted) return this.aimIndex[cond.aimCompleted]?.status === 'completed';
    if (Array.isArray(cond.aimsCompleted)) {
      return cond.aimsCompleted.every(id => this.aimIndex[id]?.status === 'completed');
    }
    if (cond.globalVariable) {
      const expected = cond.equals === undefined ? true : cond.equals;
      const actual = window.gameState?.globalVariables?.[cond.globalVariable];
      return expected === true ? !!actual : actual === expected;
    }
    return true;
  }

  /**
   * Is this aim held back by a story gate? A globalVariable unlockCondition
   * keeps an aim hidden until the player has worked something out (m05's
   * "Find Out Why" opens on torres_suspected, so the list never names the
   * suspect early). aimCompleted / aimsCompleted conditions only order the
   * aims, and give way to visible progress (see revealAimForTask).
   * Mirrors Game#story_gated? on the server.
   */
  isStoryGated(aim) {
    const cond = aim && aim.unlockCondition;
    if (!cond || !cond.globalVariable) return false;
    return !this.isUnlockConditionMet(aim);
  }

  /**
   * Live globalVariable unlocks (DOCS_GAPS gap 20). Without this, a
   * globalVariable unlockCondition is checked only when the game loads (the
   * server derives it, Game#objectives_state_for_client), so the aim opens in
   * play only if something also calls unlockAim (an eventMapping or an
   * #unlock_aim tag), which is how m03, m05 and m07 do it. With live set, the
   * manager listens on global_variable_changed:<name> for every such aim and
   * unlocks it when the condition holds; it also checks once now, for a global
   * already set before the objectives loaded. unlockAim is idempotent, so a
   * scenario that also calls it gets one unlock and one notification.
   */
  watchGlobalUnlocks(live) {
    (this._globalUnlockSubs || []).forEach(([name, fn]) => this.eventDispatcher?.off?.(name, fn));
    this._globalUnlockSubs = [];
    if (!live || !this.eventDispatcher) return;

    const check = () => {
      this.aims.forEach(aim => {
        if (aim.status !== 'locked' && !(aim.status === 'active' && aim.revealedEarly)) return;
        if (!aim.unlockCondition?.globalVariable) return;
        if (this.isUnlockConditionMet(aim)) this.unlockAim(aim.aimId);
      });
    };
    const names = new Set(this.aims.map(a => a.unlockCondition?.globalVariable).filter(Boolean));
    names.forEach(name => {
      const event = `global_variable_changed:${name}`;
      this.eventDispatcher.on(event, check);
      this._globalUnlockSubs.push([event, check]);
    });
    if (names.size) check();
  }

  /**
   * A task in a locked aim completed, made progress or was unlocked: show the
   * aim, so the player sees the progress they are making, even though its
   * unlockCondition may not be met yet (an optional-looking earlier task left
   * undone kept every later aim hidden in sis01 game 1529). Its locked tasks
   * stay hidden. Story-gated aims stay hidden; the task is recorded and shows
   * once the aim is unlocked. Mirrors Game#objectives_state_for_client.
   */
  revealAimForTask(task) {
    const parentAim = task && this.aimIndex[task.aimId];
    if (!parentAim || parentAim.status !== 'locked') return false;
    if (this.isStoryGated(parentAim)) {
      console.log(`🔒 Task moved early; story-gated aim stays hidden until unlocked: ${parentAim.title}`);
      return false;
    }
    parentAim.status = 'active';
    // unlockAim still has work to do when the condition is met (first task)
    parentAim.revealedEarly = true;
    console.log(`🔓 Aim revealed by task progress: ${parentAim.title}`);
    this.showAimUnlockedNotification(parentAim);
    return true;
  }

  /**
   * Process task.onComplete actions (unlock next task/aim)
   */
  processTaskCompletion(task) {
    if (!task.onComplete) return;

    if (task.onComplete.unlockTask) {
      this.unlockTask(task.onComplete.unlockTask);
    }

    if (task.onComplete.unlockAim) {
      this.unlockAim(task.onComplete.unlockAim);
    }

    const { setGlobal, addGlobal } = task.onComplete;
    // By the prototype: callers may run this method on a plain object
    ObjectivesManager.prototype.applyGlobalWrites.call(this, { setGlobal, addGlobal });
  }

  /**
   * Write a setGlobal map and add an addGlobal map (name -> number), then announce each key.
   * A task's onComplete uses it, and so does an item's addGlobal once the server has counted
   * it (inventory.js, the inventory add answer's addedGlobals).
   */
  applyGlobalWrites({ setGlobal = null, addGlobal = null } = {}) {
    if ((setGlobal || addGlobal) && window.gameState?.globalVariables) {
      // Write every key, then announce: the live game keeps no key order in one setGlobal (jsonb)
      const announce = [];
      const write = (varName, value) => {
        const oldValue = window.gameState.globalVariables[varName];
        window.gameState.globalVariables[varName] = value;
        if (window.npcConversationStateManager) {
          window.npcConversationStateManager.broadcastGlobalVariableChange(varName, value, null);
        }
        // An unchanged value was already announced (a server credit wrote it through the shared
        // writer first), so listeners do not hear it a second time
        if (oldValue !== value) announce.push({ name: varName, value, oldValue });
      };
      Object.entries(setGlobal || {}).forEach(([name, value]) => write(name, value));
      // addGlobal adds to what is there now. The server adds to its own copy and does not send
      // the total back, so the amount is counted once on each side.
      Object.entries(addGlobal || {}).forEach(([name, amount]) => {
        if (!Number.isFinite(amount)) return;
        const held = window.gameState.globalVariables[name];
        write(name, (Number.isFinite(held) ? held : 0) + amount);
      });
      // A key a listener has since changed is skipped: that write announced itself.
      announce.forEach(data => {
          if (Object.is(window.gameState.globalVariables[data.name], data.value)) window.eventDispatcher?.emit(`global_variable_changed:${data.name}`, data);
      });
    }
  }
  
  /**
   * Unlock a task (make it active)
   * @param {string} taskId - The task ID to unlock
   */
  unlockTask(taskId) {
    const task = this.taskIndex[taskId];
    if (!task || task.status !== 'locked') return;
    
    task.status = 'active';
    // Its "New Task" message is on the way; _ownUnlockToast is set only once that shows the reward
    task._unlockToastDue = true;
    console.log(`🔓 Task unlocked: ${task.title}`);
    this.persistUnlock('task', taskId);
    this.revealAimForTask(task);
    
    this.queueTaskUnlockToast(task);
    this.notifyListeners();
    this._reconcileUnlocked(task);
  }

  /** True while a completion is in flight or waiting on a transient failure (a `retryable` refusal alone is not). */
  _completionPending() {
    if (this._transientQueued.size > 0) return true;
    return Object.values(this.taskIndex).some(t => t.status === 'completing');
  }

  /** Forget the unlock hook's record once no completion is pending (its window closed). The window stays open while any completion is pending, not only the one that opened it. */
  _forgetMissedIfIdle() {
    if (this._missedWhileLocked.size && !this._completionPending()) {
      this._missedWhileLocked.clear();
      this._missedPickups.clear();
    }
  }

  /** Keep a matched pickup for a locked collect task so the unlock hook can count it (notes never reach the inventory). */
  _recordMissedPickup(taskId, data) {
    this._missedWhileLocked.add(taskId);
    if (!this._missedPickups.has(taskId)) this._missedPickups.set(taskId, []);
    const held = this._missedPickups.get(taskId);
    const key = data?.itemId || data?.itemName;
    if (key && held.some(d => (d.itemId || d.itemName) === key)) return;
    held.push(data);
  }

  /**
   * Unlock hook: a task that just became active, whose own event arrived while it was locked and a
   * completion was pending (a late door unlock, say), is completed now. Only a recorded task is
   * touched, so ordinary play with nothing pending is unchanged. The server still validates it.
   */
  _reconcileUnlocked(task) {
    if (!task) return;
    // An unlock_object task that became active after its room was served (a chain child) never met the
    // room payload that showed its object open: read what the rooms served again (owner pick, 7 Dec 2026, card 15).
    // The re-read covers every active unlock_object task, not only this one; each is posted at most once per page load.
    if (task.type === 'unlock_object') this.reconcileRoomObjects();
    const missed = this._missedWhileLocked.delete(task.taskId);
    // A room task whose room was unlocked or entered while it was locked: read the room state again
    // (a recorded miss completes below, so it is not read twice).
    if (!missed && (task.type === 'unlock_room' || task.type === 'enter_room')) this._reconcileRoomTask(task, true);
    // A collect task already at target (its items were taken before a reload) completes here too.
    if (!missed && !(task.type === 'collect_items' && (task.currentCount || 0) >= task.targetCount)) return;
    if (task.type === 'collect_items') {
      // Count what was picked up while locked the way the live handler does (a note goes to the
      // Notepad and is never in the inventory), then take the inventory's count if it is higher. The
      // two are a max, not a sum: items held from before the window and not in the record count only
      // when they alone outnumber the replayed ones.
      const seen = this._missedPickups.get(task.taskId) || [];
      this._missedPickups.delete(task.taskId);
      const before = task.currentCount || 0;
      seen.forEach(data => this._countPickup(task, data));
      const reached = this._recountCollectTask(task) || (task.currentCount || 0) >= task.targetCount;
      if (!reached) {
        if ((task.currentCount || 0) > before) this._announceProgress(task);
        return;
      }
      // At target while the game has not loaded, a brief is pending or a scene is open: wait for the
      // clear moment and the task's listeners, as a task restored at target does.
      const w = globalThis.window;
      if (!this._gameLoadedSeen || w?.missionBriefPending === true || w?.breakEscapeSessionOverlayShowing || this._sceneOpen()) {
        const wf = w?.gameState?.objectives?.tasks?.[task.taskId]?.waitFor;
        this._loadCompletions.set(task.taskId, Array.isArray(wf) ? wf.filter(id => typeof id === 'string') : []);
        return;
      }
    }
    // Quiet from the first POST and every re-post (and the held branch's scene-close drain): the
    // player pressed nothing for this task
    this._quietIds.add(task.taskId);
    if (this._heldBack(task)) { this.enqueueRetry(task.taskId); return; }
    void Promise.resolve(this.completeTask(task.taskId, { quiet: true })).catch(() => {});
  }
  
  /**
   * Unlock an aim (make it active)
   * @param {string} aimId - The aim ID to unlock
   */
  unlockAim(aimId) {
    const aim = this.aimIndex[aimId];
    if (!aim) return;
    // An aim already on show because a task moved early still gets its proper
    // unlock (first task, server record), without a second "New Objective"
    const shownEarly = aim.status === 'active' && aim.revealedEarly;
    if (aim.status !== 'locked' && !shownEarly) return;
    
    aim.status = 'active';
    aim.revealedEarly = false;
    this.persistUnlock('aim', aimId);
    
    // Also activate first task
    const firstTask = aim.tasks[0];
    if (firstTask && firstTask.status === 'locked') {
      firstTask.status = 'active';
      this.persistUnlock('task', firstTask.taskId);
      this._reconcileUnlocked(firstTask);
    }
    
    console.log(`🔓 Aim unlocked: ${aim.title}`);
    if (!shownEarly) this.showAimUnlockedNotification(aim);
    this.notifyListeners();

    // Tasks may have been completed while the aim was hidden
    if (aim.tasks.some(t => this.isTaskSettled(t))) this.checkAimCompletion(aimId);
  }
  
  /**
   * Record an unlock on the server so it survives a reload. The server already
   * records onComplete unlocks and derives unlockCondition ones on load; this
   * covers #unlock_aim / #unlock_task ink tags and eventMapping unlocks, which
   * were client-only. Fire-and-forget: the unlock already applies this session.
   */
  persistUnlock(kind, objectiveId) {
    const gameId = window.breakEscapeConfig?.gameId;
    if (!gameId) return;
    fetch(`/break_escape/games/${gameId}/objectives/unlock`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': document.querySelector('meta[name="csrf-token"]')?.content || ''
      },
      body: JSON.stringify({ kind, objective_id: objectiveId })
    }).catch(error => console.warn(`📋 Could not record ${kind} unlock ${objectiveId}:`, error));
  }

  /**
   * Check if all tasks in an aim are complete
   */
  checkAimCompletion(aimId) {
    const aim = this.aimIndex[aimId];
    if (!aim) return;

    // Story-gated aim still hidden: defer completion until it is unlocked
    // (any other locked aim was revealed by its task before this runs)
    if (aim.status === 'locked' && this.isStoryGated(aim)) return;
    
    // Skipped tasks don't block the aim (it completes with a gap; see skipTask).
    // Optional tasks don't block it either, unless every task is optional: then
    // the aim completes only once each one is settled, not on the first (m07 U5).
    // Mirrors Game#check_aim_completion on the server.
    const hasRequired = aim.tasks.some(task => !task.optional);
    const allComplete = aim.tasks.every(task => (hasRequired && task.optional) || this.isTaskSettled(task));
    
    if (allComplete && aim.status !== 'completed') {
      aim.status = 'completed';
      aim.completedAt = new Date().toISOString();
      
      console.log(`🏆 Aim completed: ${aim.title}`);
      if (!aim._noToast) this.raiseToast('aim', aim);
      
      // Check if aim completion unlocks another aim
      this.aims.forEach(otherAim => {
        const cond = otherAim.unlockCondition;
        if (!cond) return;
        if (cond.aimCompleted === aimId) {
          this.unlockAim(otherAim.aimId);
        } else if (Array.isArray(cond.aimsCompleted) && cond.aimsCompleted.includes(aimId)) {
          // All listed aims must be completed before unlocking
          const allDone = cond.aimsCompleted.every(id => this.aimIndex[id]?.status === 'completed');
          if (allDone) this.unlockAim(otherAim.aimId);
        }
      });
      
      // Emit both generic and specific events for NPC eventMappings
      // Generic event for wildcard listeners (objective_aim_completed:*)
      this.eventDispatcher.emit('objective_aim_completed', {
        aimId,
        aim
      });
      
      // Specific event for NPC eventMappings (objective_aim_completed:secret_mission)
      this.eventDispatcher.emit(`objective_aim_completed:${aimId}`, {
        aimId,
        aim
      });
    }
  }
  
  /**
   * Get active aims for UI display
   * @returns {Array} Array of active/completed aims
   */
  getActiveAims() {
    return this.aims.filter(aim => aim.status === 'active' || aim.status === 'completed');
  }
  
  /**
   * Get all aims (for debug/admin)
   * @returns {Array} All aims
   */
  getAllAims() {
    return this.aims;
  }
  
  /**
   * Get a specific task by ID
   * @param {string} taskId - The task ID
   * @returns {Object|null} The task or null
   */
  getTask(taskId) {
    return this.taskIndex[taskId] || null;
  }
  
  /**
   * Get a specific aim by ID
   * @param {string} aimId - The aim ID
   * @returns {Object|null} The aim or null
   */
  getAim(aimId) {
    return this.aimIndex[aimId] || null;
  }
  
  // === Server Communication ===
  
  /**
   * POST one completion. Classifies the answer (in this order):
   *  1. a throw or abort                         -> transient
   *  2. 429 (throttled), 408, 425                -> transient (no body read)
   *  3. status >= 500                            -> transient
   *  4. a redirect, 401, 403, 419                -> needsReload (no body read)
   *  5. an unreadable body, any status           -> transient (the re-post is idempotent server-side)
   *  6. a CSRF failure body                      -> one token refresh and one re-post, else needsReload
   *  7. a body with no boolean `success`         -> transient
   *  8. anything else                            -> the parsed verdict
   * @param {string} taskId
   * @param {Object} [postOpts]
   * @param {number} [postOpts.timeoutMs] abort the request after this long (where AbortSignal.timeout exists)
   * @param {string} [postOpts.csrfToken] token to send instead of the meta tag's
   * @param {boolean} [postOpts.refreshed] a token refresh was already tried for this call
   */
  async serverCompleteTask(taskId, { timeoutMs, csrfToken, refreshed = false } = {}) {
    const gameId = window.breakEscapeConfig?.gameId;
    if (!gameId) return { success: true }; // Offline mode
    
    const task = this.taskIndex[taskId];
    const body = {};
    
    // For submit_flags tasks, include submittedFlags in the completion request
    // so server can validate against latest data
    if (task && task.type === 'submit_flags' && task.submittedFlags) {
      body.submittedFlags = task.submittedFlags;
      console.log(`📋 Including submittedFlags in completion request:`, task.submittedFlags);
    }

    // For collect_items tasks, send currentCount as a claim: the server checks it against its own
    // record and refuses a count it cannot back.
    if (task && task.type === 'collect_items' && task.currentCount !== undefined) {
      body.currentCount = task.currentCount;
    }
    // The run this page plays (state-sync.js runStamp), on first tries and re-posts alike.
    Object.assign(body, window.stateSync?.runStamp?.() || {});
    
    const usedToken = csrfToken ?? (document.querySelector('meta[name="csrf-token"]')?.content || '');
    const reloadAnswer = { success: false, needsReload: true, error: 'Reload the page and try again.' };
    let response;
    try {
      // RESTful route: POST /break_escape/games/:id/objectives/tasks/:task_id
      const init = {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': usedToken
        },
        body: Object.keys(body).length > 0 ? JSON.stringify(body) : undefined
      };
      if (timeoutMs && typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
        // Its own controller, so "Try again" can give up on a hung request at once
        const ctl = new AbortController();
        const limit = AbortSignal.timeout(timeoutMs);
        limit.addEventListener?.('abort', () => ctl.abort(limit.reason));
        init.signal = ctl.signal;
        (this._postAborts ||= new Map()).set(taskId, ctl);
      }
      response = await fetch(`/break_escape/games/${gameId}/objectives/tasks/${taskId}`, init);
    } catch (error) {
      // fetch() rejects on a network failure or an abort. Both are retryable.
      console.warn(`Server task completion error: ${error?.message || error}`);
      const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
      return { success: false, transient: true, timedOut, error: error?.message };
    }

    // 410: the game was restarted, so this page plays an old run. Nothing was written. Drop every
    // queued completion and stop: a refusal is never re-posted and shows the player no error.
    if (response.status === 410) {
      this.abandonForRestart();
      return { success: false, otherRun: true, error: 'restarted' };
    }

    // A throttle (the host's default answer is plain text, so no body is read) or a timeout answer.
    if (response.status === 429) {
      const ms = this._retryAfterMs(response);
      if (ms > 0) {
        // Proportional part plus an absolute 0 to 2 s, so a short header still spreads the clients.
        const spread = Math.round((ms * this._retryAfterJitter + 2000) * this._retryRandom());
        this._retryNotBefore = Math.max(this._retryNotBefore, Date.now() + ms + spread);
      }
      return { success: false, transient: true, throttled: true, error: 'Server busy (429)' };
    }
    if (response.status === 408 || response.status === 425) {
      return { success: false, transient: true, error: `Server busy (${response.status})` };
    }
    // A 5xx is the server failing to record a completion it did not refuse --
    // most often SQLite write contention when an ink line fires several tags
    // at once. That is transient and must be retried, not treated as a
    // refusal: game 1021 lost talk_to_gary to a 500 and could never conclude.
    if (response.status >= 500) {
      return { success: false, transient: true, httpStatus: response.status, error: `Server error ${response.status}` };
    }
    // A session or access answer (the host's sign-in redirect, 401, 403, 419): a re-post cannot
    // succeed until the page is reloaded.
    if (response.redirected === true || [401, 403, 419].includes(response.status)) {
      return reloadAnswer;
    }

    let data;
    try {
      data = await response.json();
    } catch (error) {
      // A body that will not parse: we cannot tell what the server did. The re-post is
      // idempotent on the server and the backoff bounds it.
      console.error('Server task completion error (unreadable answer):', error);
      return { success: false, transient: true, error: `Unreadable answer (${response.status})` };
    }

    if (data?.error === 'invalid_authenticity_token') {
      if (refreshed) return reloadAnswer;
      const token = await this._freshCsrfToken(usedToken);
      if (!token) return reloadAnswer;
      const meta = document.querySelector('meta[name="csrf-token"]');
      if (meta) meta.content = token;
      return this.serverCompleteTask(taskId, { timeoutMs, csrfToken: token, refreshed: true });
    }
    if (!data || typeof data !== 'object' || typeof data.success !== 'boolean') {
      return { success: false, transient: true, error: `Unexpected answer (${response.status})` };
    }
    return data;
  }

  /** Retry-After in ms (whole seconds or an HTTP date), clamped to the last backoff delay; 0 when absent. */
  _retryAfterMs(response) {
    const value = response.headers?.get?.('Retry-After');
    if (value === null || value === undefined || value === '') return 0;
    const text = String(value).trim();
    let ms = /^\d+$/.test(text) ? Number(text) * 1000 : Date.parse(text) - Date.now();
    if (!Number.isFinite(ms) || ms <= 0) return 0;
    const cap = this._retryDelaysMs.length ? this._retryDelaysMs[this._retryDelaysMs.length - 1] : 60000;
    return Math.min(ms, cap);
  }

  /** A fresh CSRF token without a reload, or '' (any failure). */
  async _freshCsrfToken(oldToken) {
    try {
      if (this._refreshCsrf) return (await this._refreshCsrf(oldToken)) || '';
      const mod = await import('../music/conclude-mission.js');
      return (await mod.refreshCsrfToken(oldToken)) || '';
    } catch (_e) {
      return '';
    }
  }

  syncTaskProgress(taskId, progress) {
    const gameId = window.breakEscapeConfig?.gameId;
    if (!gameId) return;
    
    // Debounce sync by 1 second
    if (this.syncTimeouts[taskId]) {
      clearTimeout(this.syncTimeouts[taskId]);
    }
    
    this.syncTimeouts[taskId] = setTimeout(() => {
      // RESTful route: PUT /break_escape/games/:id/objectives/tasks/:task_id
      fetch(`/break_escape/games/${gameId}/objectives/tasks/${taskId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': document.querySelector('meta[name="csrf-token"]')?.content || ''
        },
        body: JSON.stringify({ progress })
      }).catch(err => console.warn('Failed to sync progress:', err));
    }, 1000);
  }
  
  // === UI Notifications ===

  /**
   * One last quiet drain when the mission concludes: the clock is stopped (for good after credits; an
   * end_screen the player closes calls resumeRetryClock(), which undoes the marks made here), so this is
   * the only timed-style attempt the queued transient ids get. If a transient item is still queued
   * afterwards the leave-page prompt stays (the save is still pending); once only non-transient
   * items remain, the drain's own bookkeeping takes the prompt off.
   */
  async _finalQuietDrain() {
    for (const id of this.retryQueue) {
      if (!this._finalMarks.has(id)) {
        this._finalMarks.set(id, { quiet: this._quietIds.has(id), noToast: this.taskIndex[id]?._noToast === true });
      }
      this._quietIds.add(id); // no failure alert over the credits
      if (this.taskIndex[id]) this.taskIndex[id]._noToast = true; // nor a "Task Complete" toast
    }
    try { await this.drainRetryQueue(); } catch (e) { console.warn('[ObjectivesManager] final drain failed:', e); }
    this._pruneRetryQueue();
  }

  /**
   * Handle mission conclusion: emit event and trigger end screen if configured on the aim.
   * Called when the server confirms missionConcluded:true in a complete_task response,
   * and also from main.js on reload when breakEscapeConfig.missionConcludedAt is set.
   * @param {Object} aim - The aim object with missionConclusion:true
   */
  handleMissionConcluded(aim, { replay = false } = {}) {
    if (!aim) return;
    // A conclusion already shown (a replay of a lost answer, then the ordinary answer of a second
    // request) must not show again. A reload replay passes replay:true on a fresh page, so it is not held.
    if (this._conclusionHandled && !replay) return;
    this._conclusionHandled = true;
    this._clearUnsavedResult();
    // The server concluded it: scenario timers stop for good (ui/scenario-timer-dispatcher.js)
    try { window.endScenarioTimersForMission?.(); } catch (e) { /* timers keep running */ }
    try { window.endingCheck?.commit?.('concluded'); } catch (e) { /* the stand-down is best effort */ }
    this._pendingConclusionTaskId = null; // a held replay has nothing left to show

    // The server has concluded the mission: stop the retry clock, so a late "Task Complete"
    // toast never shows over the credits. (A player-driven or `online` drain still runs.)
    this._retryStopped = true;
    this.pauseRetryClock();
    // The clock never runs again on this page. One last quiet attempt for the queued transient ids,
    // then the leave-page prompt comes off if only items that no retry can save remain.
    if (this.retryQueue?.size) void this._finalQuietDrain();

    console.log(`🏁 Mission concluded via aim: ${aim.aimId}`);

    // Phone calls plan 2.3 row 28: the server has agreed (or this is a reload of a concluded game), so
    // nothing rings over the credits. The ending check does not close the ringer: a conclude can be refused.
    try { window.phoneRinger?.close?.(); } catch (e) { console.warn('[ObjectivesManager] phoneRinger.close failed:', e); }

    // Emit event for any listeners (music system, analytics, etc.)
    this.eventDispatcher.emit('mission_concluded', { aimId: aim.aimId, aim });

    const screen = aim.conclusionScreen;
    if (!screen) return;

    // conclusionScreen.deferToMusic (opt-in): a music ending carries the screen. Skip this one only on
    // a live conclude (replay false) while an ending entry can still fire; otherwise it opens as always,
    // so a refused /conclude or a "Keep going" never leaves the player without a screen.
    if (screen.deferToMusic === true && !replay) {
      if (window.musicEndingCanFire?.(window.gameScenario)) {
        this._deferredScreenAim = aim;
        return;
      }
      // No ending can fire yet, but the task answer can beat the ending's trigger global to the browser
      // (the answer first, the global a moment later). Wait a short grace; a music ending that fires in it
      // takes the screen over (musicEndingTookOver), so the player never gets two end screens.
      this._deferredScreenAim = aim;
      clearTimeout(this._deferGraceTimer);
      this._deferGraceTimer = setTimeout(() => {
        this._deferGraceTimer = null;
        if (!this._deferredScreenAim) return;
        // the global arrived but its event has not run yet: the ending is coming, keep waiting for it
        if (window.musicEndingCanFire?.(window.gameScenario)) return;
        this.openDeferredConclusionScreen();
      }, ObjectivesManager.DEFER_TO_MUSIC_GRACE_MS);
      return;
    }
    this._openConclusionScreen(aim, screen, replay);
  }

  /**
   * deferToMusic: a music ending has started (its condition held). The grace wait is over: the ending owns
   * the screen. The aim stays deferred, so a refused conclude or "Keep going" still opens it.
   */
  musicEndingTookOver() {
    clearTimeout(this._deferGraceTimer);
    this._deferGraceTimer = null;
  }

  /** deferToMusic: the music ending will not show (refused, or held by "Keep going"), so open the aim's own screen. */
  openDeferredConclusionScreen() {
    const aim = this._deferredScreenAim;
    this._deferredScreenAim = null;
    clearTimeout(this._deferGraceTimer);
    this._deferGraceTimer = null;
    if (aim?.conclusionScreen) this._openConclusionScreen(aim, aim.conclusionScreen, false);
  }

  _openConclusionScreen(aim, screen, replay) {
    if (screen.type === 'end_screen') {
      // Trigger the generic end-screen overlay
      if (window.showEndScreen) {
        window.showEndScreen(screen);
      } else {
        console.warn('[ObjectivesManager] window.showEndScreen is not defined');
      }
    } else if (screen.type === 'bond_visualiser') {
      // Open the fullscreen bond visualiser (used for mission credits / victory sequence)
      if (window.BondVisualiser) {
        // The mission has concluded: the visualiser offers EXIT MISSION, never a way back in.
        const opts = { ...(screen.bondVisualiserOpts || {}), missionOver: true };
        // On reload nothing re-fires the music event that carried the credits, so
        // rebuild them from the saved globals (F22) unless the aim brings its own.
        if (replay && !opts.credits?.length) {
          const replayOpts = window.endingReplayOptions?.(window.gameScenario) || {};
          if (screen.deferToMusic === true) {
            // the one matching entry (the win or the lost ending) fills header, status and outcome;
            // a key it does not set keeps the aim's own
            for (const [key, value] of Object.entries(replayOpts)) if (value !== undefined) opts[key] = value;
          } else {
            Object.assign(opts, replayOpts);
          }
          // ...and play the ending's own track with them. The credits wait for it
          // (creditsAfter), since a fresh page may hold audio until the first click.
          if (opts.credits?.length) {
            Object.assign(opts, window.startEndingReplayMusic?.(window.gameScenario) || {});
          }
        }
        window.BondVisualiser.open(opts);
      } else {
        console.warn('[ObjectivesManager] window.BondVisualiser is not defined');
      }
    } else if (screen.type === 'success') {
      // The simple success screen for short training episodes (ui/success-screen.js):
      // waits until no minigame is open, shows once per page load, and can be closed.
      if (window.showSuccessScreen) {
        window.showSuccessScreen(screen);
      } else {
        console.warn('[ObjectivesManager] window.showSuccessScreen is not defined');
      }
    }
  }

  /**
   * Desktop objective toasts (task complete, aim complete, new aim, unlocks) show one at a time, in
   * the order they were raised: the first at once when the queue is idle, each next one after the
   * current one has had its 5 s on screen. Several tasks closing in quick succession (m09: one per
   * event) used to stack on top of each other, and a queue for task toasts alone let "Objective
   * Complete!" jump ahead of the task that completed it. Phone fold lines never come through here:
   * they are lines in a list, not overlapping popups, so they show at once. Works with a bare `this`
   * (callers invoke it that way). The chime belongs in `show`, so it plays when the toast does.
   */
  queueDesktopToast(show, meta = {}) {
    if (!meta._claimed && !ObjectivesManager.prototype._claimToast.call(this, meta)) return;
    if (!this._doneToasts) this._doneToasts = { waiting: [], busy: false, timer: null, shownAt: 0, current: null, el: null, replays: [] };
    const q = this._doneToasts;
    const playerAction = meta.playerAction === true || this._pickupToastWave === true;
    // a batch flushes a microtask after its pickup wave ended, so it carries the wave it was raised in
    const wave = playerAction ? (meta.wave || this._pickupWaveId || 1) : 0;
    q.waiting.push({
      show,
      playerAction,
      wave,
      kind: meta.kind || null,
      id: meta.id ?? null,
      text: meta.text || '',
      title: meta.title || '',
      staleIf: typeof meta.staleIf === 'function' ? meta.staleIf : null,
      members: Array.isArray(meta.members) ? meta.members : null,
    });
    // A pickup wave jumps non-pickup backlog only. Earlier pickup waves keep their place,
    // and raise order within every wave stays.
    if (playerAction) ObjectivesManager.prototype._promotePickupWave.call(this, wave);
    if (q.busy) {
      if (playerAction) ObjectivesManager.prototype._expediteDoneToast.call(this);
      // A held run is waiting out a clock and this is not a held kind (an aim, the next step): end the hold now
      else if (q.polling && !ObjectivesManager.prototype._clockHeldKind.call(this, meta)) ObjectivesManager.prototype._pumpDoneToasts.call(this);
      return;
    }
    ObjectivesManager.prototype._pumpDoneToasts.call(this);
  }

  /**
   * A toast that carries kind and id shows once per manager (m09: "New Objective" and "Task Complete"
   * each came twice). Returns false, and logs, for a later raise of a kind:id already claimed, whether
   * it is waiting, on screen or long gone. Replays of cut toasts go straight onto the queue, so they
   * never pass through here. A toast with no id is never deduplicated.
   */
  _claimToast(meta) {
    const id = meta?.id;
    if (!meta?.kind || !id) return true;
    if (!this._claimedToasts) this._claimedToasts = new Set();
    // A task that goes wrong after its tick (failedWhenGlobal) gets one toast more, for the failure
    const key = meta.kind === 'task' && meta.title === 'Task Failed' ? `task-failed:${id}` : `${meta.kind}:${id}`;
    if (this._claimedToasts.has(key)) {
      console.debug('[objectives] dropped duplicate toast', meta.kind, id);
      return false;
    }
    this._claimedToasts.add(key);
    return true;
  }

  _doneToastGap() {
    return this._doneToastGapMs ?? TASK_DONE_TOAST_GAP_MS;
  }

  _pumpDoneToasts() {
    const q = this._doneToasts;
    if (!q) return;
    if (q.timer) { clearTimeout(q.timer); q.timer = null; }
    q.polling = false;
    // A replay whose condition no longer holds is dropped, not shown late. Dropped before the clock is
    // asked, so the entry behind it is still held when it should be.
    const staleReplay = (e) => { try { return e?.replayed === true && e.staleIf?.() === true; } catch { return false; } };
    const dropStaleReplays = () => { while (staleReplay(q.waiting[0])) q.waiting.shift(); };
    dropStaleReplays();
    if (ObjectivesManager.prototype._holdForClock.call(this, q)) {
      // Replays are exempt from the hold: a cut toast that has not come back yet shows now
      ObjectivesManager.prototype._flushReplaysAfterWave.call(this, null);
      dropStaleReplays();
      if (q.waiting[0]?.replayed !== true) return;
      if (q.timer) { clearTimeout(q.timer); q.timer = null; }
      q.polling = false;
    }
    const entry = q.waiting.shift();
    if (!entry) {
      q.busy = false; q.current = null; q.el = null;
      ObjectivesManager.prototype._flushReplaysAfterWave.call(this, null);
      if (q.waiting.length) ObjectivesManager.prototype._pumpDoneToasts.call(this);
      return;
    }
    q.busy = true;
    q.current = entry;
    q.shownAt = Date.now();
    // First show stamps the raise time. A replay raises the toast again as seen, with that time, so the
    // notification hold can pull it back at most once and drop it once it is old.
    if (typeof entry.originAt !== 'number') entry.originAt = Date.now();
    q.el = (entry.replayed === true && typeof window.asToastReplay === 'function'
      ? window.asToastReplay(entry.originAt, () => entry.show())
      : entry.show()) || null;
    const gap = ObjectivesManager.prototype._doneToastGap.call(this);
    q.timer = setTimeout(() => ObjectivesManager.prototype._pumpDoneToasts.call(this), gap);   // the override is for tests
    q.timer?.unref?.();
    // The cutter's wave. A replay on screen has none: it was placed ahead of the wave that cut, so
    // replays from the same cut go behind that pickup wave (the first one waiting) too.
    const cutterWave = q.current?.replayed === true ? q.waiting.find((e) => e.playerAction)?.wave : q.current?.wave;
    ObjectivesManager.prototype._flushReplaysAfterWave.call(this, cutterWave);
    // Expedite only for a later pickup wave, never for the current wave's own later toasts.
    if (q.waiting.some((e) => e.playerAction && e.wave !== q.current?.wave)) {
      ObjectivesManager.prototype._expediteDoneToast.call(this);
    }
  }

  /**
   * Task and unlock toasts are the ones a holding clock holds; aim toasts always pass. A batch is
   * held only when every member is a held kind: an aim in it is the player's next step.
   */
  _clockHeldKind(meta) {
    if (meta?.kind === 'batch') return !!meta.members?.length && meta.members.every((m) => m.kind === 'task' || m.kind === 'unlock');
    return meta?.kind === 'task' || meta?.kind === 'unlock';
  }

  /** The mission is over (won or lost): a held toast would only land on the end screen. */
  _missionEnded() {
    const g = window.gameState?.globalVariables;
    return !!(g?.mission_complete || g?.mission_failed);
  }

  /**
   * Whether the held run at the head of the queue waits on a clock now. Only a timer with
   * "holdToasts": true holds (ScenarioTimerUI.hasToastHoldingClock). The hold does not apply once the
   * 60 s cap tripped, once the mission is over, or while a non-held entry (an aim: the player's next
   * step) waits behind the run, which releases the run at once instead.
   */
  _clockHoldPlan(q) {
    const P = ObjectivesManager.prototype;
    const clock = window.scenarioTimerUI?.hasToastHoldingClock?.() === true;
    if (!clock) q.holdCapped = false;
    // A replay of a toast the player already saw is shown straight after the toast that cut it: a
    // clock never holds it, and it never counts as the interruption that ends a hold
    const isHeld = (e) => e?.replayed !== true && P._clockHeldKind.call(this, e);
    const headHeld = q.waiting.length > 0 && isHeld(q.waiting[0]);
    const clockActive = clock && !q.holdCapped;
    const interrupted = q.waiting.some((e) => e.replayed !== true && !isHeld(e));
    const ended = P._missionEnded.call(this);
    return { isHeld, headHeld, clockActive, interrupted, ended, hold: headHeld && clockActive && !interrupted && !ended };
  }

  /**
   * Called at the top of each pump. While a holdToasts clock runs and the head entry is a held kind,
   * leave the queue alone and look again in a second (true: the pump is done). When the hold ends
   * (the clock stopped, 60 s passed, or an aim waits behind the run) the run of held entries at the
   * head shows as one toast: a lone one as normal, two or more as "N updates" with the last one's
   * text. Entries gone stale during the hold are dropped; after a failed mission (a hold clock ran
   * out, or mission_failed) so are the entries the objectives panel already keeps.
   */
  _holdForClock(q) {
    const P = ObjectivesManager.prototype;
    const plan = P._clockHoldPlan.call(this, q);
    if (!plan.headHeld) return false;
    if (plan.hold) {
      if (q.holdSince == null) q.holdSince = Date.now();
      if (Date.now() - q.holdSince < CLOCK_HOLD_MAX_MS) {
        q.busy = true; q.current = null; q.el = null; q.polling = true;
        q.timer = setTimeout(() => ObjectivesManager.prototype._pumpDoneToasts.call(this), CLOCK_HOLD_POLL_MS);
        q.timer?.unref?.();
        return true;
      }
      q.holdCapped = true;   // no more holding until that clock has ended
    }
    if (q.holdSince == null && !plan.clockActive) return false;   // never held: shows as normal
    q.holdSince = null;
    const failed = q.clockFailed === true || window.gameState?.globalVariables?.mission_failed || plan.ended;
    q.clockFailed = false;
    let n = 0;
    while (n < q.waiting.length && plan.isHeld(q.waiting[n])) n++;
    let run = q.waiting.splice(0, n);
    run = run.filter((e) => {
      try { if (e.staleIf?.() === true) return false; } catch { /* keep it */ }
      return !(failed && P._doneToastKept.call(this, e));
    });
    if (run.length > 1) {
      const count = run.length;
      const last = run[count - 1];
      // a run of unlocks only is info, no chime
      const hasTask = run.some((e) => taskToastDone(e) || e.members?.some(taskToastDone));
      if (run.some((e) => e.members?.length)) {
        // A batch in the run: the merged entry keeps every member, so _doneToastKept and the cut
        // replay still see them, and its body lists the members still fresh when it shows.
        const members = run.flatMap((e) => (e.members?.length ? e.members : [P._entryAsToastMember.call(this, e)]));
        // "N updates" whatever the titles, success and a chime only with a task in it, as the plain merge
        const clock = { hasTask };
        run = [{
          show: () => P._showToastBatch.call(this, members, clock),
          playerAction: false, wave: 0, kind: 'batch', id: null,
          text: P._composeToastBatch.call(this, members, clock)?.text || '', title: `${members.length} updates`,
          staleIf: () => members.every(toastMemberStale), members,
        }];
      } else {
        run = [{
          show: () => {
            if (hasTask && window.playUISound) window.playUISound('objective_complete');
            return window.gameAlert?.(last.text, hasTask ? 'success' : 'info', `${count} updates`, 5000, { overEpisode: true });
          },
          playerAction: false, wave: 0, kind: last.kind, id: last.id, text: last.text, title: `${count} updates`, staleIf: null,
        }];
      }
    }
    q.waiting.unshift(...run);
    return false;
  }

  /**
   * A holdToasts clock ended (ScenarioTimerUI, on the clock's own end): clear the cap state, and look
   * at the held run now instead of at the next 1 s poll. `failed` means the clock ran out (fired), not
   * that it was cancelled or its condition went false: the held entries the panel keeps are dropped.
   */
  onToastClockEnd({ failed = false } = {}) {
    const q = this._doneToasts;
    if (!q) return;
    q.holdCapped = false;
    if (q.holdSince == null) return;   // nothing was held
    if (failed) q.clockFailed = true;
    if (q.polling) ObjectivesManager.prototype._pumpDoneToasts.call(this);
  }

  /** Place this pickup wave after still-waiting earlier pickup waves, ahead of other backlog. */
  _promotePickupWave(wave) {
    const q = this._doneToasts;
    if (!q) return;
    const earlier = [];
    const mine = [];
    const rest = [];
    for (const e of q.waiting) {
      if (e.playerAction && e.wave === wave) mine.push(e);
      else if (e.playerAction && e.wave > 0 && e.wave < wave) earlier.push(e);
      else if (e.replayed === true) earlier.push(e);   // a replay already waiting keeps its place ahead of the new wave
      else rest.push(e);
    }
    q.waiting = earlier.concat(mine, rest);
  }

  /**
   * Replays of cut toasts go straight after the cutting wave: behind the last waiting entry of the
   * wave of the toast now on screen (`wave`, the cutter's), so a pickup wave is never split and the
   * replay is not itself cut by the wave's next toast. With no such entry waiting (or no wave) they go
   * to the head of the line. They keep cut order. One whose message no longer applies is dropped: the panel holds it by now, its
   * own staleIf says so, or the same toast is on screen or waiting (a replay is never a second copy).
   */
  _flushReplaysAfterWave(wave) {
    const q = this._doneToasts;
    if (!q?.replays?.length) return;
    const replays = q.replays;
    q.replays = [];
    const same = (a, b) => a && b && a.kind && a.id && a.kind === b.kind && a.id === b.id
      || (a && b && a.text && a.text === b.text && a.title === b.title);
    const live = replays.filter((r) => {
      try { if (r.staleIf?.() === true) return false; } catch { /* keep it */ }
      if (ObjectivesManager.prototype._doneToastKept.call(this, r)) return false;
      return !(same(r, q.current) || q.waiting.some((e) => same(r, e)));
    });
    let at = 0;
    if (wave) {
      for (let i = 0; i < q.waiting.length; i++) {
        if (q.waiting[i].wave === wave && q.waiting[i].replayed !== true) at = i + 1;
      }
    }
    q.waiting.splice(at, 0, ...live);
  }

  /** A pickup toast is waiting: let the current one finish a 1.5 s read, then advance. */
  _expediteDoneToast() {
    const q = this._doneToasts;
    if (!q?.busy) return;
    // a toast that will only be held is no reason to cut the one on screen
    if (ObjectivesManager.prototype._clockHoldPlan.call(this, q).hold) return;
    if (q.current?.playerAction && !q.waiting.some((e) => e.playerAction && e.wave !== q.current.wave)) return;
    const minMs = this._doneToastMinMs ?? TASK_DONE_TOAST_MIN_MS;
    const gap = ObjectivesManager.prototype._doneToastGap.call(this);
    if (gap <= minMs) return;
    ObjectivesManager.prototype._scheduleDoneToastCut.call(this);
  }

  /**
   * When the toast on screen has been up its read time, cut it and move on. The read time counts from
   * the paint (notifications.js paints a beat after the raise, and a toast waiting for a place paints
   * later still), so a toast is never cut before it could be read. One that has not painted by the time
   * its own slot ends is cut as before.
   */
  _scheduleDoneToastCut() {
    const q = this._doneToasts;
    if (!q) return;
    const minMs = this._doneToastMinMs ?? TASK_DONE_TOAST_MIN_MS;
    const gap = ObjectivesManager.prototype._doneToastGap.call(this);
    const step = () => {
      const now = Date.now();
      const deadline = (q.shownAt || 0) + gap;
      const paintedAt = ObjectivesManager.prototype._doneToastPaintedAt.call(this, q);
      // a clock that started since the cut was scheduled holds the queue: leave the toast to its slot
      if (ObjectivesManager.prototype._clockHoldPlan.call(this, q).hold) {
        q.timer = setTimeout(() => ObjectivesManager.prototype._pumpDoneToasts.call(this), Math.max(0, deadline - now));
        q.timer?.unref?.();
        return;
      }
      // the player is reading it (hover or focus): wait out the slot, then move the queue on without
      // cutting it, so it stays up (and is never replayed) until the player lets go
      const shown = Array.isArray(q.el) ? q.el.element : q.el;
      if (shown?._hoverHeld || shown?._focusHeld) {
        if (now < deadline) {
          q.timer = setTimeout(step, Math.min(TOAST_PAINT_POLL_MS, deadline - now));
          q.timer?.unref?.();
        } else {
          ObjectivesManager.prototype._pumpDoneToasts.call(this);
        }
        return;
      }
      const due = paintedAt == null ? Math.min(now + TOAST_PAINT_POLL_MS, deadline) : paintedAt + minMs;
      if (now < due && now < deadline) {
        q.timer = setTimeout(step, Math.max(0, due - now));
        q.timer?.unref?.();
        return;
      }
      ObjectivesManager.prototype._cutCurrentDoneToast.call(this);
      ObjectivesManager.prototype._pumpDoneToasts.call(this);
    };
    if (q.timer) clearTimeout(q.timer);
    q.timer = setTimeout(step, 0);
    q.timer?.unref?.();
  }

  /**
   * When the current toast painted: a Date.now() time, or null while it has not painted yet (a
   * deferred or waiting toast: gameAlert returns a handle with no element, or null). A stand-in
   * element with no _toast record (tests) counts from the raise.
   */
  _doneToastPaintedAt(q) {
    const el = Array.isArray(q.el) ? q.el.element : q.el;
    if (!el) return Array.isArray(q.el) ? null : (q.shownAt || 0);
    const t = el._toast;
    if (!t) return q.shownAt || 0;
    return t.pending || typeof t.shownAt !== 'number' ? null : t.shownAt;
  }

  _cutCurrentDoneToast() {
    const q = this._doneToasts;
    if (!q) return;
    const cur = q.current;
    const handle = q.el;
    q.current = null;   // the cut toast is gone: it is not a copy a replay must avoid
    // A deferred toast is a handle: its element once painted. One with no element is held for a
    // panel or waiting for a place; it shows by itself, so there is nothing to cut or replay.
    const el = Array.isArray(handle) ? (handle.element || null) : handle;
    const unpainted = Array.isArray(handle) && !handle.element;
    q.el = null;
    // a toast that ran its full time has been read; it closed itself
    const finished = el?._toast?.closing === true;
    if (unpainted) return;
    if (el) {
      try {
        if (typeof window.removeNotification === 'function') window.removeNotification(el);
        else if (el.style) el.style.display = 'none';
      } catch { /* a toast cut must never undo the pickup */ }
    }
    // BE0: a cut toast the panel does not already hold is shown again after the pickup wave.
    // A replay is never queued again: one toast, one replay (pickups arrive in waves, and each wave
    // used to cut the replay on screen and queue another).
    if (el && !finished && cur && cur.replayed !== true && !ObjectivesManager.prototype._doneToastKept.call(this, cur)) {
      if (!q.replays) q.replays = [];
      // A cut batch replays only the members the panel does not hold: on its own, a kept task's
      // tick would not have come back, so it must not come back inside the batch either.
      let show = cur.show;
      let members = cur.members || null;
      let staleIf = cur.staleIf || null;
      if (members?.length) {
        const P = ObjectivesManager.prototype;
        const unkept = members.filter((m) => !P._doneToastKept.call(this, { kind: m.kind, id: m.id }));
        if (unkept.length < members.length) {
          members = unkept;
          show = () => P._showToastBatch.call(this, unkept);
          staleIf = () => unkept.every(toastMemberStale);
        }
      }
      q.replays.push({
        show,
        replayed: true,
        originAt: cur.originAt,
        playerAction: false,
        wave: 0,
        kind: cur.kind || null,
        id: cur.id ?? null,
        text: cur.text,
        title: cur.title,
        staleIf,
        members,
      });
    }
  }

  /**
   * Kept by identity: the panel already holds this task or aim, so a cut toast need not replay.
   * A batch is kept only when every member is.
   */
  _doneToastKept(entry) {
    if (entry?.members?.length) return entry.members.every((m) => ObjectivesManager.prototype._doneToastKept.call(this, { kind: m.kind, id: m.id }));
    const kind = entry?.kind;
    const id = entry?.id;
    if (!id) return false;
    if (kind === 'task') return this.taskIndex?.[id]?.status === 'completed';
    if (kind === 'aim') return this.aimIndex?.[id]?.status === 'completed';
    if (kind === 'newAim') return this.aimIndex?.[id]?.status === 'active';
    // Unlocked tasks leave 'locked' and appear on the panel (objectives-panel.js skips locked rows).
    if (kind === 'unlock') {
      const status = this.taskIndex?.[id]?.status;
      return !!status && status !== 'locked';
    }
    return false;
  }

  /**
   * Show a desktop toast. A task toast always goes through the ordered queue. Any other objective
   * toast shows at once unless a task toast is still waiting, in which case it waits behind it so it
   * cannot show first ("Objective Complete!" before the task that completed it). Cyber awareness
   * episodes merge and order their own toasts in flushToastQueue, so only their task toasts wait.
   * A toastDuringCall task (meta.duringCall) shows at once while a chat is open: it takes no queue
   * slot, so the queue's next entry keeps its own time, and the queued entries are held by the chat.
   */
  showDesktopToast(show, alwaysQueue = false, meta = {}) {
    if (!meta._claimed && !ObjectivesManager.prototype._claimToast.call(this, meta)) return;
    meta = { ...meta, _claimed: true };
    if (meta.duringCall === true && window.chatOpen?.() === true) { show(); return; }
    const waiting = this._doneToasts?.waiting?.length > 0;
    // A pickup wave keeps its own toasts on the queue so the task still shows
    // before its aim-complete, even when the waiting line is empty.
    if (this._pickupToastWave === true || meta.playerAction === true) {
      ObjectivesManager.prototype.queueDesktopToast.call(this, show, meta);
      return;
    }
    const clockHold = ObjectivesManager.prototype._clockHeldKind.call(this, meta)
      && window.scenarioTimerUI?.hasToastHoldingClock?.() === true;
    if (!alwaysQueue && !clockHold && (!waiting || ObjectivesManager.prototype.isEpisodeToastQueue.call(this))) { show(); return; }
    ObjectivesManager.prototype.queueDesktopToast.call(this, show, meta);
  }

  /**
   * Objective toasts raised in one synchronous run (a task, the aim it closed, the next aim and its
   * task) show as ONE desktop toast. Every member waits one microtask, so a later member of the run
   * can join; a lone member then shows exactly as it did on its own. Not batched: cyber awareness
   * episodes (their own queue in flushToastQueue), phone fold lines (checked before this), a
   * toastDuringCall task, and a bare `this` (no manager state), which shows at once.
   * Each member is claimed now, so a repeat raise is dropped and never shows inside a batch.
   * Returns true when the member was taken (or dropped as a repeat).
   */
  _batchToast(member) {
    const P = ObjectivesManager.prototype;
    if (!(this instanceof ObjectivesManager) || P.isEpisodeToastQueue.call(this)) return false;
    if (!P._claimToast.call(this, member.meta)) return true;
    member.playerAction = this._pickupToastWave === true;
    member.wave = member.playerAction ? (this._pickupWaveId || 1) : 0;
    P._openToastBatch.call(this);
    this._toastBatch.push(member);
    return true;
  }

  /** Open the batch for this run, flushed one microtask later. */
  _openToastBatch() {
    if (this._toastBatch) return;
    this._toastBatch = [];
    queueMicrotask(() => ObjectivesManager.prototype._flushToastBatch.call(this));
  }

  _flushToastBatch() {
    const P = ObjectivesManager.prototype;
    // Unlocks raised after the first member of the run join it here (this replaces the unlock microtask).
    if (this._pendingUnlockToasts?.length) this.flushUnlockToasts();
    const members = this._toastBatch || [];
    this._toastBatch = null;
    if (!members.length) return;
    // No episode kiosk case here: a kiosk opens only for social.awarenessEpisode, and that mission
    // never batches (isEpisodeToastQueue), so a batch never meets an open kiosk.
    P._showMemberBatch.call(this, members);
  }

  /** Show members collected in one run: a lone member as its own toast, two or more as one batch. */
  _showMemberBatch(members) {
    const P = ObjectivesManager.prototype;
    const playerAction = members.some((m) => m.playerAction);
    const wave = playerAction ? Math.max(...members.map((m) => m.wave || 0)) : 0;
    if (members.length === 1) {
      const m = members[0];
      P.showDesktopToast.call(this, m.show, m.alwaysQueue, { ...m.meta, _claimed: true, playerAction, wave });
      return;
    }
    const hasTask = members.some((m) => m.kind === 'task');
    const composed = P._composeToastBatch.call(this, members);
    P.showDesktopToast.call(this, () => P._showToastBatch.call(this, members), hasTask, {
      _claimed: true,
      kind: 'batch',
      id: null,
      members,
      text: composed?.text || '',
      title: composed?.title || '',
      staleIf: () => members.every(toastMemberStale),
      playerAction,
      wave,
    });
  }

  /** A plain queue entry as a batch member, for a #491 clock merge that includes a batch. */
  _entryAsToastMember(e) {
    const completes = taskToastDone(e) || (e.kind === 'aim' && e.title === 'Objective Complete!');
    // a closed aim's own toast is its bare title under "Objective Closed"; as a line it needs the prefix
    const closed = e.kind === 'aim' && e.title === 'Objective Closed';
    return {
      kind: e.kind, id: e.id ?? null, line: closed ? `Objective Closed: ${e.text || ''}` : (e.text || ''), title: e.title || '',
      staleIf: e.staleIf || null, group: TOAST_BATCH_GROUP[e.kind] ?? 0, completes, overEpisode: true,
      // a lone survivor (a cut replay, a held merge rebuilt) shows and reads as the entry's own toast
      show: e.show, meta: { text: e.text || '', title: e.title || '' },
    };
  }

  /** The batch body: completions first, then new aims, then new tasks, at most four lines. */
  _toastBatchLines(members) {
    const lines = members
      .map((m, i) => ({ m, i }))
      .sort((a, b) => ((a.m.group ?? 0) - (b.m.group ?? 0)) || (a.i - b.i))
      .map(({ m }) => m.line);
    if (lines.length <= TOAST_BATCH_MAX_LINES) return lines.join('\n');
    return [...lines.slice(0, TOAST_BATCH_MAX_LINES), `+${lines.length - TOAST_BATCH_MAX_LINES} more (see Objectives)`].join('\n');
  }

  /**
   * What a batch shows now, from the members still fresh (each by its own staleIf): null for none,
   * `lone` for one (it shows as its own toast), `unlocks` for unlocks only (the merged unlock
   * wording), else the batch toast's text, title and type. `clock` (a #491 clock merge) keeps that
   * merge's wording: "N updates" always, success only with a task in it.
   */
  _composeToastBatch(members, clock = null) {
    const live = members.filter((m) => !toastMemberStale(m));
    if (!live.length) return null;
    if (live.length === 1) return { lone: live[0], text: live[0].meta?.text || live[0].line, title: live[0].meta?.title || live[0].title };
    if (clock) {
      return {
        count: live.length,
        text: ObjectivesManager.prototype._toastBatchLines.call(this, live),
        title: `${live.length} updates`,
        type: clock.hasTask ? 'success' : 'info',
        chime: clock.hasTask,
        completes: live.some((m) => m.completes),
        overEpisode: true,
      };
    }
    if (live.every((m) => m.kind === 'unlock' && m.subject)) {
      const tasks = live.map((m) => m.subject);
      return { unlocks: tasks, count: live.length, text: ObjectivesManager.prototype._tasksUnlockedText.call(this, tasks), title: 'Objective Updated' };
    }
    const titles = new Set(live.map((m) => m.title));
    const completes = live.some((m) => m.completes);
    // Lost tasks sharing one phrase: the title says it, so the lines are the bare task titles
    const sayOnce = titles.size === 1 && live.every((m) => m.kind === 'lost' && m.line.startsWith(`${m.title}: `));
    const shown = sayOnce ? live.map((m) => ({ ...m, line: m.line.slice(m.title.length + 2) })) : live;
    return {
      count: live.length,
      text: ObjectivesManager.prototype._toastBatchLines.call(this, shown),
      title: titles.size === 1 ? live[0].title : `${live.length} updates`,
      type: completes ? 'success' : 'info',
      chime: completes,
      completes,
      overEpisode: live.some((m) => m.overEpisode),
    };
  }

  /**
   * Paint a batch (built now, at paint time). One chime if any member completed. The toast carries
   * refresh: held through a call or behind a panel, notifications.js asks it again just before the
   * toast shows, so a member that went stale meanwhile is left out (a lone survivor then reads as
   * its own toast) and a batch with nothing left is dropped. Members are only ever removed, never
   * added, so nothing already shown comes back.
   */
  _showToastBatch(members, clock = null) {
    const P = ObjectivesManager.prototype;
    const c = P._composeToastBatch.call(this, members, clock);
    if (!c) return null;
    if (c.lone) return c.lone.show();
    const refresh = () => {
      const now = P._composeToastBatch.call(this, members, clock);
      return now ? { title: now.title, message: now.text, count: now.lone ? 1 : now.count } : null;
    };
    const staleIf = () => members.every(toastMemberStale);
    // batchCount: a panel covering it before it could be read pulls it back once (notifications.js glimpsedBatch)
    const batchCount = c.count;
    for (const m of members) {
      if (m.kind !== 'unlock' || !m.subject) continue;
      // Merged wording and lines past the cut carry no reward
      if (!c.unlocks && c.text.includes(m.line) && taskRewardText(m.subject)) rewardToastShown(m.subject);
      else rewardToastSkipped(m.subject);
    }
    if (c.unlocks) return window.gameAlert?.(c.text, 'info', 'Objective Updated', 5000, { staleIf, refresh, batchCount });
    if (c.chime && window.playUISound) window.playUISound('objective_complete');
    return window.gameAlert?.(c.text, c.type, c.title, 5000, {
      ...(c.overEpisode ? { overEpisode: true } : {}),
      ...(c.completes ? { completes: true } : {}),
      staleIf,
      refresh,
      batchCount,
    });
  }

  showTaskCompleteNotification(task) {
    this.flushUnlockToasts?.();   // optional: callers may invoke these with a bare `this`
    // A task can carry its own completion line (completionText) so the toast says what was done,
    // not the instruction again (ca16 R5: "Task Complete" repeated the long instruction).
    // A task that went wrong (failedWhenGlobal) names the failure: no tick, green or chime.
    const doneText = taskFailedTitle(task) || ((typeof task.completionText === 'string' && task.completionText) ? task.completionText : task.title);
    // "completionNeutral": true for a task any answer completes (ca16 answer_craig): a tick, the
    // green toast and the chime would read as approval of a poor answer.
    const failed = taskShownFailed(task);
    const neutral = failed || task.completionNeutral === true;
    const line = failed ? `✗ ${doneText}` : (neutral ? doneText : `✓ ${doneText}`);
    const type = neutral ? 'info' : 'success';
    const chime = () => { if (!neutral && window.playUISound) window.playUISound('objective_complete'); };
    // "toastDuringCall": true shows this tick over an open call or thread, with the line that earned it
    const duringCall = task.toastDuringCall === true;
    const callOption = duringCall ? { toastDuringCall: true } : {};
    // A phone: the pill blinks and the task's full text shows as a short line in the notify lane,
    // wrapping as it needs, with no title over it (review R1 M2)
    if (window.objectivesPanel?.foldToast?.(failed ? 'Failed' : 'Done', doneText)) {
      chime();
      window.gameAlert?.(line, type, '', 5000, { brief: true, overEpisode: true, ...callOption });
      return;
    }
    const show = () => {
      chime();
      // overEpisode: an episode kiosk stays open for the whole episode, so a hold until it closes put
      // a Write-half tick about ten minutes late (ca07 blind run, 07-p3)
      return window.gameAlert?.(line, type, failed ? 'Task Failed' : 'Task Complete', 5000, { overEpisode: true, ...callOption });
    };
    const meta = { text: line, title: failed ? 'Task Failed' : 'Task Complete', kind: 'task', id: task.taskId || null, ...(duringCall ? { duringCall: true } : {}) };
    if (!duringCall && ObjectivesManager.prototype._batchToast.call(this, {
      kind: 'task', id: meta.id, line, title: meta.title, group: TOAST_BATCH_GROUP.task,
      completes: !neutral, overEpisode: true, staleIf: null, show, alwaysQueue: true, meta,
    })) return;
    ObjectivesManager.prototype.showDesktopToast.call(this, show, true, meta);
  }

  /**
   * A task became lost during play (lostWhenGlobal; the panel decides when and calls once). Plain
   * info, no chime, tick or cross: the lost phrase as the title, the task's title as the text. It
   * joins the run's batch like any objective toast, where its line names both. Said once per task
   * per page. A phone's brief line waits a microtask, so a task the same event loses and completes
   * says nothing; the next objective toast flushes it first (flushUnlockToasts), keeping raise order.
   */
  showTaskLostNotification(task, phrase) {
    if (this._lostSaid?.has(task.taskId)) return;
    // Pending unlocks go first. Not with a lost line waiting: that would flush it before its check.
    if (!this._pendingLostLines?.length) this.flushUnlockToasts?.();
    const line = `${phrase}: ${task.title}`;
    // Done or being sent before the toast shows (the same event lost and completed it): say nothing
    const staleIf = () => !taskLostPhrase(task, this.aimIndex?.[task.aimId]);
    if (window.objectivesPanel?.foldToast?.(phrase, task.title)) {
      (this._pendingLostLines ||= []).push({ id: task.taskId, line, staleIf });
      queueMicrotask(() => ObjectivesManager.prototype._flushLostLines.call(this));
      return;
    }
    (this._lostSaid ||= new Set()).add(task.taskId);
    const show = () => (staleIf() ? null : window.gameAlert?.(task.title, 'info', phrase, 5000, { overEpisode: true, staleIf }));
    const meta = { text: line, title: phrase, kind: 'lost', id: task.taskId || null, staleIf };
    if (ObjectivesManager.prototype._batchToast.call(this, {
      kind: 'lost', id: meta.id, line, title: phrase, group: TOAST_BATCH_GROUP.lost,
      completes: false, overEpisode: true, staleIf, show, alwaysQueue: false, meta,
    })) return;
    ObjectivesManager.prototype.showDesktopToast.call(this, show, false, meta);
  }

  /** The phone's waiting "Too late" lines, less any task done or being sent meanwhile. */
  _flushLostLines() {
    const lines = this._pendingLostLines || [];
    this._pendingLostLines = [];
    for (const { id, line, staleIf } of lines) {
      if (staleIf() || this._lostSaid?.has(id)) continue;
      (this._lostSaid ||= new Set()).add(id);
      window.gameAlert?.(line, 'info', '', 5000, { brief: true, overEpisode: true });
    }
  }

  /**
   * Unlock toasts raised in the same synchronous run (an eventMapping with several
   * unlockTask ids, an ink line with several #unlock_task tags) merge into one toast.
   * Only the notification is batched; the unlock itself, its persistence and the panel
   * update happen at once. One unlock in the run shows exactly the usual toast, in the
   * same task (a microtask later). A task or aim toast raised in the run flushes the pending
   * unlocks first: on a phone their fold lines keep raise order, and on a desktop they join
   * that run's batch (one toast). Outside episodes the batch microtask flushes them; in an
   * episode they go through the episode queue.
   *
   * Known and accepted: a lone unlock toast fires one microtask late, so it can swap order with
   * a non-objective gameAlert raised later in the same synchronous handler. Nothing depends on
   * that order today.
   */
  queueTaskUnlockToast(task) {
    if (this._holdOut) { this._heldOut.push(() => { if (task.status === 'active') this.queueTaskUnlockToast(task); }); return; }
    if (this.isEpisodeToastQueue()) { this.raiseToast('unlock', task); return; }
    if (!this._pendingUnlockToasts) this._pendingUnlockToasts = [];
    this._pendingUnlockToasts.push(task);
    ObjectivesManager.prototype._openToastBatch.call(this);
  }

  /**
   * S2 (R1205): cyber awareness episodes (scenario social.awarenessEpisode) queue task, aim and unlock
   * toasts in the order raised and flush them in one microtask, so a task that closes its aim in the
   * same tick is one toast, not "Task Complete" then "Objective Complete!". Every other mission
   * batches its desktop objective toasts per run instead (_batchToast). The queue is local and never synced.
   */
  isEpisodeToastQueue() {
    const ep = window.gameScenario?.social?.awarenessEpisode;
    return !!ep && typeof ep === 'object';
  }

  /** @param {'task'|'aim'|'unlock'} kind */
  raiseToast(kind, subject) {
    if (!this.isEpisodeToastQueue()) {
      if (kind === 'task') this.showTaskCompleteNotification(subject);
      else if (kind === 'aim') this.showAimCompleteNotification(subject);
      else this.showTaskUnlockedNotification(subject);
      return;
    }
    if (!this._toastQueue) this._toastQueue = [];
    this._toastQueue.push({ kind, subject });
    if (this._toastFlushQueued) return;
    this._toastFlushQueued = true;
    queueMicrotask(() => this.flushToastQueue());
  }

  /**
   * Show the queued toasts in raised order. A task followed at once by the aim it closed is one toast;
   * unlocks raised in a row merge as before; anything between keeps its place.
   *
   * Chime rule (R1205 S2): one chime per toast shown, never one per event. A task and the aim it closed
   * merge into ONE toast with ONE chime. Several tasks of one aim in a tick: each task shows its own toast
   * and chime in the order raised, and the aim comes last, merged into the final task's toast (so N tasks
   * closing an aim give N toasts and N chimes, none lost or doubled). Skip-closed aims chime as before (none).
   */
  flushToastQueue() {
    this._toastFlushQueued = false;
    const q = this._toastQueue || [];
    this._toastQueue = [];
    for (let i = 0; i < q.length; i++) {
      const e = q[i];
      if (e.kind === 'unlock') {
        const run = [e.subject];
        while (q[i + 1]?.kind === 'unlock') run.push(q[++i].subject);
        if (run.length === 1) this.showTaskUnlockedNotification(run[0]);
        else this.showTasksUnlockedNotification(run);
      } else if (e.kind === 'task') {
        const next = q[i + 1];
        if (next?.kind === 'aim' && e.subject.aimId === next.subject.aimId && this.aimToastIsComplete(next.subject)) {
          i++;
          this.showTaskAimCompleteNotification(e.subject, next.subject);
        } else {
          this.showTaskCompleteNotification(e.subject);
        }
      } else {
        this.showAimCompleteNotification(e.subject);
      }
    }
  }

  /** The aim gets the trophy toast (not "closed by skip"), the only kind a task toast folds into. */
  aimToastIsComplete(aim) {
    return !aimToastIsClosedWithGap(aim);
  }

  /** One toast for a task and the aim it closed in the same tick: one chime, one phone fold line. Episodes only, never batched. */
  showTaskAimCompleteNotification(task, aim) {
    if (window.playUISound) window.playUISound('objective_complete');
    const doneText = (typeof task.completionText === 'string' && task.completionText) ? task.completionText : task.title;
    const line = doneText === aim.title ? aim.title : `${doneText} · ${aim.title}`;
    if (window.objectivesPanel?.foldToast?.('Aim complete', line)) {
      window.gameAlert?.(`🏆 ${line}`, 'success', '', 5000, { brief: true, overEpisode: true });
      return;
    }
    // One-task aims often share the task's title: say it once
    const taskLine = task.completionNeutral === true ? doneText : `✓ ${doneText}`;
    const body = doneText === aim.title ? `🏆 ${aim.title}` : `${taskLine}\n🏆 ${aim.title}`;
    window.gameAlert?.(body, 'success', 'Objective Complete!', 5000, { overEpisode: true });
  }

  flushUnlockToasts() {
    if (this._pendingLostLines?.length) this._flushLostLines();
    if (this._toastQueue?.length) { this.flushToastQueue(); return; }
    this._unlockToastQueued = false;
    const tasks = this._pendingUnlockToasts || [];
    this._pendingUnlockToasts = [];
    if (tasks.length === 0) return;
    if (tasks.length === 1) {
      this.showTaskUnlockedNotification(tasks[0]);
      return;
    }
    this.showTasksUnlockedNotification(tasks);
  }

  /** "3 new optional tasks: A, B, C and 1 more" (the merged unlock wording). */
  _tasksUnlockedText(tasks) {
    const allOptional = tasks.every(t => t.optional === true || this.aimIndex?.[t.aimId]?.optional === true);
    const headline = `${tasks.length} new ${allOptional ? 'optional tasks' : 'tasks'}`;
    const MAX_LISTED = 3;
    // "Optional: " in a title repeats the headline when every task is optional
    const titles = tasks.slice(0, MAX_LISTED).map(t => allOptional ? String(t.title).replace(/^Optional:\s*/i, '') : String(t.title));
    const more = tasks.length > MAX_LISTED ? ` and ${tasks.length - MAX_LISTED} more` : '';
    // A title that ends in a full stop loses it before ", " or " and N more" (no "debrief., test")
    const names = titles.map((n, i) => (i < titles.length - 1 || more) ? n.replace(/\.\s*$/, '') : n).join(', ');
    return `${headline}: ${names}${more}`;
  }

  showTasksUnlockedNotification(tasks) {
    const allOptional = tasks.every(t => t.optional === true || this.aimIndex[t.aimId]?.optional === true);
    const headline = `${tasks.length} new ${allOptional ? 'optional tasks' : 'tasks'}`;
    // A phone: the pill blinks and its count and sheet show the new tasks
    if (window.objectivesPanel?.foldToast?.('New tasks', headline)) return tasks.forEach(rewardToastSkipped);
    if (window.gameAlert) {
      // Outside episodes each unlock joins the run's batch; a batch of unlocks only keeps this wording
      if (this instanceof ObjectivesManager && !this.isEpisodeToastQueue()) {
        tasks.forEach((t) => ObjectivesManager.prototype._batchToast.call(this, ObjectivesManager.prototype._unlockToastMember.call(this, t)));
        return;
      }
      tasks.forEach(rewardToastSkipped);
      const text = ObjectivesManager.prototype._tasksUnlockedText.call(this, tasks);
      const staleIf = () => !tasks.some(t => t.status === 'active');
      ObjectivesManager.prototype.showDesktopToast.call(this, () => window.gameAlert(text, 'info', 'Objective Updated', 5000, {
        staleIf,
      }), false, { text, title: 'Objective Updated', kind: 'unlock', id: tasks[0]?.taskId || null, staleIf });
    }
  }

  /** One unlocked task as a batch member; its show is the lone "New Task" toast. */
  _unlockToastMember(task) {
    const staleIf = () => task.status !== 'active';
    // task.reward: the player knows what the person gives before doing it
    const reward = task._rewardSaidByAim ? '' : taskRewardText(task);
    const text = reward ? `New Task: ${task.title}\n${reward}` : `New Task: ${task.title}`;
    return {
      kind: 'unlock', id: task.taskId || null, line: text, title: 'Objective Updated', group: TOAST_BATCH_GROUP.unlock,
      completes: false, overEpisode: false, staleIf, subject: task, alwaysQueue: false,
      show: () => { if (reward) rewardToastShown(task); return window.gameAlert(text, 'info', 'Objective Updated', 5000, { staleIf }); },
      meta: { text, title: 'Objective Updated', kind: 'unlock', id: task.taskId || null, staleIf },
    };
  }

  // The three unlock toasts wait behind an open panel (the episode kiosk included) and carry staleIf:
  // a held unlock whose task or aim has moved on by the time the panel closes (the debrief task ticked
  // by Finish) is dropped, not shown late beside "Episode complete".
  showTaskUnlockedNotification(task) {
    // A phone: the pill blinks and its count and sheet show the new task (H1 option A)
    if (window.objectivesPanel?.foldToast?.('New task', task.title)) return rewardToastSkipped(task);
    if (window.gameAlert) {
      const member = ObjectivesManager.prototype._unlockToastMember.call(this, task);
      if (ObjectivesManager.prototype._batchToast.call(this, member)) return;
      ObjectivesManager.prototype.showDesktopToast.call(this, member.show, false, member.meta);
    }
  }

  showAimCompleteNotification(aim) {
    this.flushUnlockToasts?.();   // optional: callers may invoke these with a bare `this`
    // Closed with a gap (rule in aimToastIsClosedWithGap): no trophy, no sound, no "complete" wording
    // for work the player did not do.
    if (aimToastIsClosedWithGap(aim)) {
      if (window.objectivesPanel?.foldToast?.('Aim closed', aim.title)) {
        window.gameAlert?.(`Aim closed: ${aim.title}`, 'info', '', 5000, { brief: true, overEpisode: true });
        return;
      }
      const show = () => window.gameAlert?.(aim.title, 'info', 'Objective Closed', 5000, { overEpisode: true });
      const meta = { text: aim.title, title: 'Objective Closed', kind: 'aim', id: aim.aimId || null };
      if (ObjectivesManager.prototype._batchToast.call(this, {
        kind: 'aim', id: meta.id, line: `Objective Closed: ${aim.title}`, title: 'Objective Closed', group: TOAST_BATCH_GROUP.aim,
        completes: false, overEpisode: true, staleIf: null, show, alwaysQueue: false, meta,
      })) return;
      ObjectivesManager.prototype.showDesktopToast.call(this, show, false, meta);
      return;
    }
    // A phone: as for a task, a short line (the pill moves on to the next aim)
    if (window.objectivesPanel?.foldToast?.('Aim complete', aim.title)) {
      if (window.playUISound) window.playUISound('objective_complete');
      window.gameAlert?.(`🏆 ${aim.title}`, 'success', '', 5000, { brief: true, overEpisode: true });
      return;
    }
    const show = () => {
      if (window.playUISound) window.playUISound('objective_complete');
      return window.gameAlert?.(`🏆 ${aim.title}`, 'success', 'Objective Complete!', 5000, { overEpisode: true });
    };
    const meta = { text: `🏆 ${aim.title}`, title: 'Objective Complete!', kind: 'aim', id: aim.aimId || null };
    if (ObjectivesManager.prototype._batchToast.call(this, {
      kind: 'aim', id: meta.id, line: `🏆 ${aim.title}`, title: 'Objective Complete!', group: TOAST_BATCH_GROUP.aim,
      completes: true, overEpisode: true, staleIf: null, show, alwaysQueue: false, meta,
    })) return;
    ObjectivesManager.prototype.showDesktopToast.call(this, show, false, meta);
  }

  showAimUnlockedNotification(aim) {
    if (this._holdOut) { this._heldOut.push(() => { if (aim.status === 'active') this.showAimUnlockedNotification(aim); }); return; }
    this.flushUnlockToasts?.();   // optional: callers may invoke these with a bare `this`
    // A phone: the pill blinks and its line shows the new aim (H1 option A)
    if (window.objectivesPanel?.foldToast?.('New aim', aim.title)) return;
    if (window.gameAlert) {
      // Stale once the aim is done, or while its last open task is completing: the aim
      // stays active for one server round trip after that task leaves 'active'. An aim
      // with no active task for another reason (later tasks still locked) stays fresh.
      const staleIf = () => aim.status !== 'active'
        || (aim.tasks.some(t => t.status === 'completing') && !aim.tasks.some(t => t.status === 'active'));
      // The first open task's reward, unless that task says it itself in its "New Task" toast
      const first = (aim.tasks || []).find(t => t.status === 'active');
      // Its message still to come says it, except in an episode: there this toast shows first and the
      // message may be merged away, so the reward is said here and left off that message
      const episode = this.isEpisodeToastQueue?.() === true;
      const covered = first && (first._ownUnlockToast || (first._unlockToastDue && !episode));
      const said = first && !covered ? taskRewardText(first) : '';
      if (said && first._unlockToastDue) first._rewardSaidByAim = true;
      const reward = said ? `\n${said}` : '';
      const text = `New Objective: ${aim.title}${reward}`;
      const show = () => window.gameAlert(text, 'info', 'Mission Updated', 5000, { staleIf });
      const meta = { text, title: 'Mission Updated', kind: 'newAim', id: aim.aimId || null };
      if (ObjectivesManager.prototype._batchToast.call(this, {
        kind: 'newAim', id: meta.id, line: text, title: 'Mission Updated', group: TOAST_BATCH_GROUP.newAim,
        completes: false, overEpisode: false, staleIf, show, alwaysQueue: false, meta,
      })) return;
      ObjectivesManager.prototype.showDesktopToast.call(this, show, false, meta);
    }
  }
  
  // === Listener Pattern for UI Updates ===
  
  addListener(callback) {
    this.listeners.push(callback);
  }
  
  removeListener(callback) {
    this.listeners = this.listeners.filter(l => l !== callback);
  }
  
  notifyListeners() {
    this.listeners.forEach(callback => callback(this.getActiveAims()));
  }
  
  // === Debug Utilities ===
  
  /**
   * Get debug info for all objectives
   */
  getDebugInfo() {
    return {
      aims: this.aims.map(aim => ({
        aimId: aim.aimId,
        title: aim.title,
        status: aim.status,
        tasks: aim.tasks.map(task => ({
          taskId: task.taskId,
          title: task.title,
          status: task.status,
          type: task.type,
          progress: task.currentCount || 0,
          target: task.targetCount || 1
        }))
      }))
    };
  }
  
  /**
   * Reset all objectives to initial state
   */
  reset() {
    this._loadCompletions.clear();
    this._claimedToasts?.clear();
    this._lostSaid?.clear();
    this._pendingLostLines = [];
    if (this._doneToasts?.timer) clearTimeout(this._doneToasts.timer);
    this._doneToasts = null;
    this._conclusionHandled = false;
    try { window.resumeScenarioTimersForMission?.(); } catch (e) { /* none ended */ }
    // Restart: the debrief freeze goes too (not in initialize(), which also runs on a reload)
    try { window.endingCheck?.endDebrief?.('restart'); } catch (e) { /* none begun */ }
    this._pendingConclusionTaskId = null;
    this.aims.forEach(aim => {
      aim.status = aim.originalStatus || 'active';
      aim.completedAt = null;
      aim.tasks.forEach(task => {
        task.status = task.originalStatus || 'active';
        task.currentCount = 0;
        task.completedAt = null;
      });
    });
    this.notifyListeners();
    console.log('📋 Objectives reset to initial state');
  }
}

/** conclusionScreen.deferToMusic: how long (ms) an aim screen waits for a music ending whose global has not arrived yet. */
ObjectivesManager.DEFER_TO_MUSIC_GRACE_MS = 1500;

// Export singleton accessor
let instance = null;
export function getObjectivesManager(eventDispatcher) {
  if (!instance && eventDispatcher) {
    instance = new ObjectivesManager(eventDispatcher);
  }
  return instance;
}

// Export for global debug access
window.debugObjectives = {
  showAll: () => {
    if (instance) {
      console.table(instance.getDebugInfo().aims);
      instance.aims.forEach(aim => {
        console.log(`\n📋 ${aim.title}:`);
        console.table(aim.tasks.map(t => ({
          taskId: t.taskId,
          title: t.title,
          status: t.status,
          type: t.type
        })));
      });
    }
  },
  reset: () => instance?.reset(),
  getManager: () => instance
};

export default ObjectivesManager;
