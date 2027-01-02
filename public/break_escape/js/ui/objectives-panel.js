/**
 * ObjectivesPanel
 * 
 * HUD element displaying current mission objectives (top-left).
 * Collapsible panel with aim/task hierarchy.
 * Pixel-art aesthetic with sharp corners and 2px borders.
 * 
 * @module objectives-panel
 */
import { aimClosedBySkip, aimShownFailed, taskShownFailed, taskLostPhrase, taskRewardText, aimNoLongerNeeded, KO_LOST_PHRASE } from '../utils/aim-closed-by-skip.js';
import { displayDashes } from '../utils/display-dashes.js';
import { openModalCount } from './modal-stack.js';
import { isCompactViewport } from './hud-lanes.js';

// A person's quest and a favour for them (task.kind), as icon-art.js jobKind has them. Not imported: a score of tests load this
// file alone. test/js/influence-view.test.mjs keeps the two the same.
const TASK_KINDS = Object.freeze({
  quest: { icon: '/break_escape/assets/icons/kind-quest.png', label: 'Quest', hint: 'Quest: this could change things' },
  favour: { icon: '/break_escape/assets/icons/kind-favour.png', label: 'Favour', hint: 'Favour: this raises their influence' }
});

// Ids are scenario data: escaped for a quoted attribute (quotes included, no dash display),
// and for a quoted attribute selector when looked up again.
const escapeAttr = (value) => String(value ?? '').replace(/[&<>"']/g, ch => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const selectorValue = (value) => String(value ?? '').replace(/["\\]/g, '\\$&').replace(/\n/g, '\\a ');

// Pixel-art arrow (assets/icons/chevron-down.png), drawn as a mask in the text
// colour; a toggle with .is-collapsed turns it to point right
const CHEVRON = '<i class="obj-chevron" aria-hidden="true"></i>';

export class ObjectivesPanel {
  constructor(objectivesManager) {
    this.manager = objectivesManager;
    this.container = null;
    this.content = null;
    this.isCollapsed = false;
    this.isMinimized = false;
    this.aimCollapsed = {}; // tracks user-toggled collapse state per aimId
    this.aimStatus = {};   // tracks last known status to detect completions

    this.createPanel();
    // Phones (UI decision H1 option A): the panel is a one-line pill in the top bar, the current
    // aim and its count. It never opens by itself; a tap opens it as a sheet with an X.
    this._pillFlashTimer = null;
    this._wasCompact = ObjectivesPanel.compactNow();
    if (this._wasCompact) this.setCollapsed(true);
    this._compactCue = () => {
      const compact = ObjectivesPanel.compactNow();
      if (compact && !this._wasCompact) this.setCollapsed(true);
      this._wasCompact = compact;
      this.updatePill();
      this.container.classList.toggle('objectives-sheet', compact && !this.isCollapsed);
    };
    window.addEventListener?.('resize', this._compactCue);
    // Esc closes the open sheet before the game's Esc opens the pause menu, as Esc closes any
    // pop-up first (review R1 M3). Capture phase on window, so it runs before game-menu.js.
    // On a desktop the open list is a side panel, not a pop-up, so Esc still opens the menu,
    // unless keyboard focus is inside the panel (a player who tabbed to its toggle): then Esc
    // folds it first, like any open thing the player is working in (m04 R4 follow-up).
    this._escCue = (e) => {
      if (e.key !== 'Escape' || !ObjectivesPanel.escFolds(this.container, this.isCollapsed, document.activeElement)) return;
      // A pop-up over the sheet (a read note, a confirm) takes the Esc first; modal-stack closes it
      if (openModalCount() > 0) return;
      // So does the ending question (systems/ending-check.js, not on the modal stack): the panel's
      // End button opens it over the open sheet, and Esc there means "Keep going", not "fold"
      if (document.getElementById('ending-check-overlay')) return;
      // So does an open minigame (not on the modal stack; its Esc listener is on document, in
      // the bubble phase): focus can still sit on the toggle when E opens one (review S1)
      if (window.MinigameFramework?.currentMinigame) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      this.setCollapsed(true);
    };
    window.addEventListener?.('keydown', this._escCue, true);
    this._onAims = (aims) => this.render(aims);
    // The beats that move the pill are in the scenario, which may load after the panel is built
    this._onGameLoaded = () => { this._ensureBeatSub(); if (this._beatFn) this._beatFn(); else this.updatePill(); };
    window.eventDispatcher?.on?.('game_loaded', this._onGameLoaded);
    this.manager.addListener(this._onAims);

    // Desktop: the open list covered a third of the view at mission start (m08 and m09 blind
    // runs). It stays open for AUTO_COLLAPSE_MS of time it is actually on screen (a minigame, the
    // briefing or a hidden tab do not count), so a new player reads it, then folds to a one-line
    // summary unless the player has used it.
    this._autoCollapseTimer = null;
    this._autoCollapseDone = false;
    this._autoFolded = false;      // folded by the timer, not by the player
    this._visibleMs = 0;           // on-screen time counted toward the fold
    this._hadHeld = false;
    this._userTouched = false;
    this._hovering = false;
    this.container.addEventListener?.('mouseenter', () => { this._hovering = true; this._graceSteps = 0; });
    this._graceSteps = 0;          // fold steps to wait after the pointer leaves (review R2 n3)
    this.container.addEventListener?.('mouseleave', () => {
      this._hovering = false;
      this._graceSteps = ObjectivesPanel.HOVER_GRACE_STEPS;
    });

    // Initial render
    this.render(this.manager.getActiveAims());
  }
  
  createPanel() {
    // Create container
    this.container = document.createElement('div');
    this.container.id = 'objectives-panel';
    this.container.className = 'objectives-panel';
    
    // Create header
    const header = document.createElement('div');
    header.className = 'objectives-header';
    header.innerHTML = `
      <span class="objectives-title"><i class="objectives-clipboard" aria-hidden="true"></i><span class="objectives-title-text">Objectives</span></span>
      <span class="objectives-pill-summary" aria-live="polite"><span class="objectives-pill-count"></span><span class="objectives-pill-text"></span></span>
      <div class="objectives-controls">
        <button type="button" class="objectives-toggle" aria-label="Close objectives" aria-expanded="true" aria-controls="objectives-content" title="Collapse/Expand">${CHEVRON}</button>
      </div>
    `;
    
    // Toggle collapse on header click
    header.querySelector('.objectives-toggle').addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleCollapse();
    });
    
    // Also allow clicking the header itself
    header.addEventListener('click', () => {
      this.toggleCollapse();
    });

    // The themed frame is a border (8px on a phone pill) outside the padding box, where the
    // toggle's hit pseudo-element cannot reach (overflow clips it); a tap there lands on the
    // panel itself, so a folded panel opens from it too. Header taps bubble with a different target.
    this.container.addEventListener('click', (e) => {
      if (e.target === this.container && this.isCollapsed) this.toggleCollapse();
    });
    
    // Create content area
    this.content = document.createElement('div');
    this.content.className = 'objectives-content';
    this.content.id = 'objectives-content';
    
    // A postponed ending's button sits in a footer under the list, so a long list never scrolls it
    // out of sight (review R2 m1)
    this.footer = document.createElement('div');
    this.footer.className = 'objectives-footer';
    this.footer.hidden = true;
    this.footer.addEventListener('click', (e) => {
      // A postponed ending (systems/ending-check.js): "End the mission" asks first, then finishes it
      // (askEndHeld; a stand-in without it, in a test, ends at once)
      if (!e.target.closest('.objectives-end-button')) return;
      const check = window.endingCheck;
      if (check?.askEndHeld) check.askEndHeld();
      else check?.endHeld?.();
    });

    // Delegate aim header clicks to toggle individual aim collapse
    this.content.addEventListener('click', (e) => {
      const aimHeader = e.target.closest('.aim-header');
      if (!aimHeader) return;
      const aimEl = aimHeader.closest('.objective-aim');
      if (!aimEl?.dataset.aimId) return;   // the waiting-results row has nothing to fold
      const aimId = aimEl.dataset.aimId;
      this.aimCollapsed[aimId] = !this.aimCollapsed[aimId];
      aimEl.classList.toggle('aim-collapsed', this.aimCollapsed[aimId]);
      const toggle = aimHeader.querySelector('.aim-toggle');
      if (toggle) toggle.classList.toggle('is-collapsed', this.aimCollapsed[aimId]);
    });

    this.container.appendChild(header);
    this.container.appendChild(this.content);
    this.container.appendChild(this.footer);
    document.body.appendChild(this.container);

    // The "more below" cue follows the list as it scrolls, folds and resizes
    const cue = () => this.updateMoreBelow();
    this._moreBelowCue = cue;
    this.content.addEventListener('scroll', cue, { passive: true });
    this.content.addEventListener('transitionend', cue);   // an aim folding open or shut
    window.addEventListener?.('resize', cue);
    if (typeof ResizeObserver === 'function') {
      this._moreBelowObserver = new ResizeObserver(cue);
      this._moreBelowObserver.observe(this.content);
    }
    // A late web font changes the list's height with no resize of the list's own box
    document.fonts?.ready?.then?.(cue).catch?.(() => {});
  }

  /** Watch the rendered list too: an aim folding inside it changes its height, not the panel's (review m3). */
  _observeListBody() {
    const first = this.content?.firstElementChild;
    if (!this._moreBelowObserver || !first || first === this._observedBody) return;
    if (this._observedBody) this._moreBelowObserver.unobserve(this._observedBody);
    this._observedBody = first;
    this._moreBelowObserver.observe(first);
  }

  /**
   * Whether the list goes on below what can be seen. The scrollbar was the only sign,
   * and a long list ended mid-line at the panel's edge (lab playtest round 2). A pixel
   * or two of rounding (a zoomed HUD) is not more below.
   */
  static hasMoreBelow({ scrollTop = 0, scrollHeight = 0, clientHeight = 0 } = {}) {
    return scrollHeight - scrollTop - clientHeight > 2;
  }

  /** Show or hide the fade and arrow at the panel's bottom edge (css/objectives.css). */
  updateMoreBelow() {
    this._observeListBody();
    const c = this.content;
    const panel = this.container;
    if (!c || !panel?.classList) return;
    const more = !this.isCollapsed && ObjectivesPanel.hasMoreBelow(c);
    panel.classList.toggle('has-more-below', more);
  }
  
  /**
   * Whether the one-off desktop auto-fold should happen now. Pure; tested. Never on a phone
   * (the pill is already collapsed), after the player has used the panel, or while it is
   * collapsed, hovered or has keyboard focus inside.
   */
  static shouldAutoCollapse({ compact, collapsed, userTouched, hovering, focusInside, done }) {
    return !(compact || collapsed || userTouched || hovering || focusInside || done);
  }

  /** Whether the panel can be seen now: no minigame over it, not hidden by code, tab in front. */
  _onScreen() {
    if (!this.container?.classList) return false;
    if (typeof document !== 'undefined' && document.hidden) return false;
    if (document.body?.classList?.contains('minigame-active')) return false;
    // A minigame (the opening briefing's person chat, the title screen) is drawn over the HUD
    if (window.MinigameFramework?.currentMinigame) return false;
    return !(this.container.classList.contains('hidden') || this.container.style.display === 'none');
  }

  /**
   * Start the auto-fold clock once, when the first aims have been shown. It steps every
   * AUTO_COLLAPSE_STEP_MS and counts a step only while the panel is on screen, so the opening
   * briefing (a minigame that hides the panel) does not use up the reading time. In use (hover,
   * focus) or holding an ending's button, the count keeps going but the fold waits.
   */
  _startAutoCollapse() {
    if (this._autoCollapseDone || this._autoCollapseTimer || this._userTouched) return;
    const step = () => {
      this._autoCollapseTimer = null;
      if (!this.container?.classList) return;
      if (this._autoCollapseDone) return;   // a held ending opened it for good   // torn down, or a test's stand-in panel
      if (this._onScreen()) {
        this._visibleMs += ObjectivesPanel.AUTO_COLLAPSE_STEP_MS;
      } else {
        this._hovering = false;   // a hover cannot be ended while the panel is hidden
      }
      const focusInside = !!this.container?.contains?.(document.activeElement);
      const held = !!window.endingCheck?.hasHeld?.();
      const grace = !this._hovering && this._graceSteps > 0;
      if (grace) this._graceSteps -= 1;   // the pointer just left: a moment before it folds
      if (this._visibleMs >= ObjectivesPanel.AUTO_COLLAPSE_MS && this._onScreen() && !this._hovering && !grace && !focusInside && !held) {
        if (ObjectivesPanel.shouldAutoCollapse({
          compact: ObjectivesPanel.compactNow(), collapsed: this.isCollapsed,
          userTouched: this._userTouched, hovering: false, focusInside: false, done: this._autoCollapseDone
        })) { this.setCollapsed(true); this._autoFolded = true; }
        this._autoCollapseDone = true;
        return;
      }
      this._autoCollapseTimer = setTimeout(step, ObjectivesPanel.AUTO_COLLAPSE_STEP_MS);
      this._autoCollapseTimer?.unref?.();
    };
    this._autoCollapseTimer = setTimeout(step, ObjectivesPanel.AUTO_COLLAPSE_STEP_MS);
    this._autoCollapseTimer?.unref?.();   // node: never keeps a test process alive
  }

  /** Give the fold a fresh AUTO_COLLAPSE_MS of visible time. */
  _rearmAutoCollapse() {
    clearTimeout(this._autoCollapseTimer);
    this._autoCollapseTimer = null;
    this._autoCollapseDone = false;
    this._visibleMs = 0;
  }

  toggleCollapse() {
    this._userTouched = true;
    clearTimeout(this._autoCollapseTimer);
    this._autoCollapseTimer = null;
    this._autoFolded = false;
    this.setCollapsed(!this.isCollapsed);
    if (!this.isCollapsed && ObjectivesPanel.compactNow()) this.revealOpenTask();
    if (window.getTutorialManager) window.getTutorialManager().notifyObjectivesToggled();
  }

  setCollapsed(collapsed) {
    this.isCollapsed = !!collapsed;
    this.container.classList.toggle('collapsed', this.isCollapsed);
    // Opened on a phone it is a sheet over the map, closed by its X (the toggle)
    this.container.classList.toggle('objectives-sheet', ObjectivesPanel.compactNow() && !this.isCollapsed);
    this.updateMoreBelow();
    const toggle = this.container.querySelector('.objectives-toggle');
    toggle?.classList.toggle('is-collapsed', this.isCollapsed);
    toggle?.setAttribute('aria-label', this.isCollapsed ? 'Open objectives' : 'Close objectives');
    toggle?.setAttribute('aria-expanded', String(!this.isCollapsed));
  }

  /** Esc folds the panel: it is open as a sheet (phone), or open with focus inside it. Pure; tested. */
  static escFolds(container, isCollapsed, active) {
    if (!container || isCollapsed) return false;
    if (container.classList?.contains('objectives-sheet')) return true;
    return !!(active && active !== container.ownerDocument?.body && container.contains?.(active));
  }

  /** The folded pill's line when every aim is done or still locked (it used to go blank: ca05, ca13). */
  static get NO_ACTIVE_TEXT() { return 'No active objectives'; }

  /** The next step while a Cyber Aware learner's results wait on the kiosk (closed before Finish). */
  static get RESULTS_WAITING_TEXT() { return 'Finish your results at the kiosk'; }

  /**
   * Whether the panel shows RESULTS_WAITING_TEXT as the next step: the results are waiting
   * (systems/episode-starter.js), no ending is held, and no shown required task is open (that one is
   * named instead), leaving out an ending the pill holds back (_endsEarly). An open optional task does not hide it. Pure; tested.
   */
  static showResultsWaiting(aims, waiting, held) {
    if (!waiting || held) return false;
    return !(aims || []).some(a => a && a.status === 'active' && a.optional !== true && !ObjectivesPanel._endsEarly(a, aims)
      && (a.tasks || []).some(t => t.status === 'active' && t.optional !== true));
  }

  _resultsWaiting(aims) {
    return ObjectivesPanel.showResultsWaiting(aims, !!window.episodeResultsWaiting?.(), !!window.endingCheck?.hasHeld?.());
  }

  /** The phone layout (ui/hud-lanes.js isCompactViewport: under 900 px wide or 500 px tall). */
  static compactNow(win = (typeof window !== 'undefined' ? window : null)) {
    if (!win || !win.innerWidth) return false;
    return isCompactViewport(win.innerWidth, win.innerHeight);
  }

  /**
   * The pill's line: the aim it names (pillAim) and how many of that aim's visible tasks are done,
   * as { title, done, total }, or null with no active aim. A lost task is in neither number. Pure;
   * tested.
   */
  static pillSummary(aims, ctx = null) {
    // A focus rule with its own words has no tasks to count
    if (ctx?.focus?.title) return { title: ctx.focus.title, done: 0, total: 0 };
    if (ctx?.resultsWaiting) return { title: ObjectivesPanel.RESULTS_WAITING_TEXT, done: 0, total: 0 };
    const aim = ObjectivesPanel.pillAim(aims, ctx);
    if (!aim) return null;
    // A lost optional task (lostWhenGlobal) is neither done nor to do; with none left, total 0 shows no count
    const counted = (aim.tasks || []).filter(t => t.status !== 'locked' && !taskLostPhrase(t, aim));
    const done = counted.filter(t => t.status === 'completed' || t.status === 'skipped').length;
    return { title: aim.title || '', done, total: counted.length };
  }

  /**
   * True for a closed aim whose shown tasks were all skipped, none done (see
   * utils/aim-closed-by-skip.js, shared with the aim toast). Such an aim reads as skipped, not
   * as a completion.
   */
  static aimClosedBySkip(aim) {
    return aimClosedBySkip(aim);
  }

  /**
   * The aim the pill names: the main next step first. That is the first active aim, in the list's
   * order, with a required task the player can do now; with none open anywhere, the first with an
   * optional task open; with none of those either, the first active aim, passing over one whose tasks
   * are all done or lost (_isSpent) unless no other aim is active. So an optional aim that comes
   * earlier in the list no longer holds the pill (m07's "Trace the Intrusion" did, all through the
   * Mercer scene), and an aim whose required tasks are still locked is passed over. Every task of an
   * aim marked `optional` counts as optional. A task being sent (`completing`) is not open.
   * The missionConclusion aim is passed over (then an optional task, then the first active aim) while
   * its only required task left would end the mission although another active aim still has required
   * work, locked included: the pill must not send the player off early in a gap between two beats.
   * Its own concludeRequires, once met, settle that the mission may end, so it is named then.
   * Order over all of this: a focus rule's own title, results waiting (both in pillSummary), an
   * `objectivesFocus` rule naming an active aim (ctx.focus.aimId), then a CA episode's step-away or world beat (ctx.ca && ctx.beatLive): the last active aim that is
   * not the missionConclusion aim and has an open task (an optional one counts), so the pill names the
   * place the player was sent to and not the kiosk task. Pure; tested.
   */
  static pillAim(aims, ctx = null) {
    const list = aims || [];
    const active = (a) => a && a.status !== 'completed' && a.status !== 'locked' && !aimNoLongerNeeded(a);
    if (ctx?.focus?.aimId) {
      const named = list.find(a => active(a) && a.aimId === ctx.focus.aimId);
      if (named) return named;
    }
    const isOpen = ObjectivesPanel._isOpenTask;
    const openTask = (a) => (a.tasks || []).some(t => isOpen(t, a));
    const openRequired = (a) => a.optional !== true && (a.tasks || []).some(t => isOpen(t, a) && t.optional !== true);
    if (ctx && ctx.ca && ctx.beatLive) {
      for (let i = list.length - 1; i >= 0; i--) {
        const a = list[i];
        if (active(a) && !a.missionConclusion && openTask(a)) return a;
      }
    }
    const now = list.filter(a => active(a) && !ObjectivesPanel._endsEarly(a, list));
    const unspent = (a) => !ObjectivesPanel._isSpent(a);
    return now.find(openRequired) || now.find(openTask) || now.find(unspent)
      || list.find(a => active(a) && unspent(a)) || list.find(active) || null;
  }

  /** An aim with tasks, every one done (completed or skipped) or lost. A locked task is neither. */
  static _isSpent(aim) {
    const tasks = aim.tasks || [];
    return tasks.length > 0 && tasks.every(t => t.status === 'completed' || t.status === 'skipped' || !!taskLostPhrase(t, aim));
  }

  /** A task the player can do now: not locked, settled, being sent or lost (lostWhenGlobal). */
  static _isOpenTask(t, aim = null) {
    return !['locked', 'completed', 'skipped', 'completing'].includes(t.status) && !taskLostPhrase(t, aim);
  }

  /** Whether doing this aim's next task would end the mission with another active aim's required work undone. */
  static _endsEarly(aim, list) {
    if (!aim.missionConclusion) return false;
    const undone = (a) => (a.tasks || []).filter(t => t.optional !== true && t.status !== 'completed' && t.status !== 'skipped');
    // An aim with no required task ends the mission on its last optional one (wouldConcludeMission)
    const hasRequired = (aim.tasks || []).some(t => t.optional !== true);
    const left = hasRequired ? undone(aim) : (aim.tasks || []).filter(t => t.status !== 'completed' && t.status !== 'skipped');
    if (left.length > 1) return false;
    const needed = aim.concludeRequires?.tasksCompleted || [];
    const done = (id) => list.some(a => (a.tasks || []).some(t => t.taskId === id && t.status === 'completed'));
    if (needed.length && needed.every(id => done(id) || left[0]?.taskId === id)) return false;
    return list.some(a => a && a !== aim && a.optional !== true
      && a.status !== 'completed' && a.status !== 'locked' && undone(a).length > 0);
  }

  /** Title of the first open task of the pill's aim, or ''. Pure; tested. */
  static nextTaskTitle(aims, ctx = null) {
    if (ctx?.focus?.title) return ctx.focus.title;
    if (ctx?.resultsWaiting) return ObjectivesPanel.RESULTS_WAITING_TEXT;
    const aim = ObjectivesPanel.pillAim(aims, ctx);
    const open = (aim?.tasks || []).filter(t => ObjectivesPanel._isOpenTask(t, aim));
    // A required task first; an optional one only when nothing required is open (review R2 m3)
    const t = open.find(x => x.optional !== true) || open[0];
    return t?.title || '';
  }

  /**
   * The live rule of the scenario's `objectivesFocus` list (opt-in): the first whose `condition`
   * (globals only, the action-condition grammar) holds. A rule carries `title`, the words the pill
   * shows, or `aimId`, the aim it names ahead of an earlier one. An aimId rule whose aim is not
   * active is passed over. It changes the pill alone: the list, the tasks, the toasts and the score
   * are as they were. m02 uses it for the Ward 3 strike, so the pill and the handler agree. Pure; tested.
   */
  static focusRule(rules, aims, globals = {}, holds = window.evaluateActionCondition) {
    if (!Array.isArray(rules) || typeof holds !== 'function') return null;
    const active = (id) => (aims || []).some(a => a && a.aimId === id && a.status !== 'completed' && a.status !== 'locked' && !aimNoLongerNeeded(a));
    return rules.find(r => r && holds(r.condition, globals) && (r.title || (r.aimId && active(r.aimId)))) || null;
  }

  /** The live focus rule for this game, watching every global the rules read. */
  _focus(aims) {
    const rules = window.gameScenario?.objectivesFocus;
    if (!Array.isArray(rules) || !rules.length) return null;
    const names = rules.flatMap(r => Array.from(String(r?.condition ?? '').matchAll(/globalVars\.(\w+)/g), m => m[1]));
    this._watchTitleGlobals(names);
    return ObjectivesPanel.focusRule(rules, aims, window.gameState?.globalVariables || {});
  }

  /** What the pill's choice of aim depends on besides the aims (see pillAim). */
  _pillCtx(aims) {
    return { ca: !!window.endingCheck?.isCa?.(), beatLive: !!window.episodeBeatLive?.(), focus: this._focus(aims), resultsWaiting: this._resultsWaiting(aims) };
  }

  /**
   * Write the pill's line: the count first, in a box of its own that never shrinks, then the
   * next task (or the aim), cut with an ellipsis; the whole line is the pill's title (review R1 M2).
   */
  updatePill(aims = this._lastAims) {
    const el = this.container?.querySelector('.objectives-pill-summary');
    if (!el) return;
    this._ensureBeatSub();
    const ctx = this._pillCtx(aims);
    const sum = ObjectivesPanel.pillSummary(aims, ctx);
    const count = sum && sum.total ? `${sum.done}/${sum.total}` : '';
    const countEl = el.querySelector('.objectives-pill-count');
    const textEl = el.querySelector('.objectives-pill-text');
    // Write only on a change: with aria-live polite a rewrite of the same words is read out again (review R1 F12)
    if (countEl) { if (countEl.textContent !== count) countEl.textContent = count; if (countEl.hidden !== !count) countEl.hidden = !count; }
    // A held ending says so; else the folded line names the next task, on desktop and phone alike (an aim
    // such as "Disrupt the Cell" tells a player back from a knockout nothing), and the aim when no task is open
    const held = !!window.endingCheck?.hasHeld?.();
    const heldWords = ObjectivesPanel.heldWords(held ? window.endingCheck?.heldReason?.() : null);
    const compact = ObjectivesPanel.compactNow();
    const next = ObjectivesPanel.nextTaskTitle(aims, ctx);
    const want = held ? heldWords.pill : (sum ? (next || sum.title) : ObjectivesPanel.NO_ACTIVE_TEXT);
    if (textEl && textEl.textContent !== want) textEl.textContent = want;
    // The desktop toast carries the news aloud; only the phone pill announces itself
    el.setAttribute('aria-live', compact ? 'polite' : 'off');
    const header = this.container.querySelector('.objectives-header');
    let full = sum ? (count ? `${sum.title} (${count})` : sum.title) : 'Objectives';
    if (sum && next && next !== sum.title) full += `: ${next}`;
    if (held) full += ` (${heldWords.header})`;
    if (header) header.title = full;
  }

  /**
   * Our own label marks its "the " so sideways phones can read "End mission" in the header row
   * (objectives.css); a host's label is plain text, cut with an ellipsis there.
   */
  static fillEndLabel(btn, label) {
    btn.textContent = '';
    if (label !== ObjectivesPanel.END_LABEL) { btn.textContent = label; return; }
    const the = document.createElement('span');
    the.className = 'objectives-end-the';
    the.textContent = 'the ';
    btn.append('End ', the, 'mission');
  }

  /** The pill and header words for a held ending: CA says "episode"; a finished CA episode offers the way out. */
  static heldWords(reason) {
    if (reason === 'ca-episode-done') return { pill: 'Finished: go back', header: 'the episode has ended', tip: 'The episode has ended' };
    if (reason === 'ca-episode') return { pill: 'Open to end the episode', header: 'the episode can be ended', tip: 'You can keep looking around first' };
    return { pill: 'Open to end the mission', header: 'the mission can be ended', tip: 'Some optional objectives are still open' };
  }

  /**
   * Refresh the pill when a step-away or world beat starts or ends (systems/episode-starter.js). The
   * beats come from the loaded scenario, so this waits for it: once, on the first update that sees
   * a CA episode (or on game_loaded).
   */
  _ensureBeatSub() {
    if (this._beatSubbed || !window.gameScenario?.social?.awarenessEpisode || typeof window.onEpisodeBeatChange !== 'function') return;
    this._beatSubbed = true;
    this._beatFn = this._beatFn || (() => {
      // The results' own row comes and goes with the episode's state: redraw the list only when it does
      if (this._lastAims && this._resultsWaiting(this._lastAims) !== !!this._shownWaiting) this.render(this._lastAims);
      else this.updatePill();
    });
    this._beatOff = window.onEpisodeBeatChange(this._beatFn);
  }

  /** Blink the folded panel's outline (restarts a running pulse). */
  _pulse(ms = ObjectivesPanel.PILL_FLASH_MS) {
    if (!this.container) return;
    this.container.classList.remove('pill-pulse');
    void this.container.offsetWidth;   // restart the pulse
    this.container.classList.add('pill-pulse');
    clearTimeout(this._pillFlashTimer);
    this._pillFlashTimer = setTimeout(() => this.container?.classList.remove('pill-pulse'), ms);
  }

  /**
   * On a phone the pill blinks for an objective's news (task complete, new task, aim complete,
   * new aim). It shows no text of its own, so the count stays readable: a new task or aim shows
   * in the pill's line and sheet; a finished task or aim also gets a short line in the notify
   * lane (objectives-manager.js), since the pill moves on from it (review R1 M2). Returns true
   * on the phone layout with the pill showing.
   */
  foldToast(title, message, ms = ObjectivesPanel.PILL_FLASH_MS) {
    // Desktop, folded to its summary line: blink it for news, and let the toast show as usual
    if (!ObjectivesPanel.compactNow() && this.isCollapsed && this.container && !this.container.classList.contains('hidden')
      && !document.body?.classList?.contains('minigame-active')) {
      this._pulse(ms);
      return false;
    }
    if (!ObjectivesPanel.compactNow() || !this.container || this.container.classList.contains('hidden')) return false;
    if (document.body?.classList?.contains('minigame-active')) return false;   // pill hidden: keep the toast
    this._pulse(ms);
    return true;
  }

  /**
   * Required tasks get a '*' only in an aim that has at least one visible
   * optional task, so aims (and missions) without optional tasks look as they
   * always did. Only open tasks carry it: a completed or skipped task is
   * settled. Purely presentational; task.title is never changed.
   * An aim flagged `"optional": true` is optional as a whole: none of its tasks
   * gets a '*', even the one that completes it (lab blind playtest finding 1:
   * a starred task inside "Wireless (optional)" read as required). How the aim
   * completes is unchanged.
   */
  static requiredMarkerTaskIds(aim) {
    if (aim?.optional === true) return new Set();
    const visible = (aim.tasks || []).filter(t => t.status !== 'locked');
    if (!visible.some(t => t.optional === true)) return new Set();
    return new Set(visible
      .filter(t => t.optional !== true && t.status !== 'completed' && t.status !== 'skipped')
      .map(t => t.taskId));
  }

  /**
   * The "* required" key sits in the header of each aim that shows a '*', not
   * in the panel header: a panel-wide key read as if unmarked tasks were
   * optional in every aim, including aims with no optional tasks (m08 E1).
   */
  static requiredKeyHtml() {
    return '<span class="aim-required-key" title="In this aim, tasks marked ! are required; unmarked tasks are optional.">'
      + '<span class="task-required-mark" aria-hidden="true">!</span> required</span>';
  }

  /**
   * The words shown for a task. A task may carry `titleWhenGlobal: { "<global>": "<title>" }`
   * (scenario data, opt-in): while that global is truthy the row reads the new title, first match
   * wins. Presentational only (task.title, its status and its toasts are unchanged). sis01 uses it
   * so a restore ticked off but reinfected reads "Restore failed". The panel redraws when one of
   * the named globals changes.
   */
  _taskTitle(task) {
    const map = task && task.titleWhenGlobal;
    if (!map || typeof map !== 'object') return task.title;
    const globals = window.gameState?.globalVariables || {};
    this._watchTitleGlobals(Object.keys(map));
    for (const [name, title] of Object.entries(map)) {
      if (globals[name] && typeof title === 'string' && title) return title;
    }
    return task.title;
  }

  /**
   * True once, when a task this page saw finish well is now shown failed (failedWhenGlobal landing
   * late: sis01's cloud restore is reinfected 30 s after it completed). A task first drawn as done
   * (a reload) never counts, so its failure is not announced again.
   */
  _failedLate(task) {
    this._taskSeen = this._taskSeen || {};
    const was = this._taskSeen[task.taskId];
    const now = task.status !== 'completed' ? 'open' : taskShownFailed(task) ? 'failed' : (was === 'open' || was === 'ok') ? 'ok' : 'loaded';
    this._taskSeen[task.taskId] = now;
    return was === 'ok' && now === 'failed';
  }

  /**
   * True once per task, when a task this page saw open is now shown lost (lostWhenGlobal) during play.
   * Silent on a first draw (reload, resume), for a task locked or done, and until
   * LOST_QUIET_MS after game_loaded: globals set by the load's own events are not news.
   */
  _lostNow(task, aim) {
    this._lostState = this._lostState || {};
    const was = this._lostState[task.taskId];
    const optional = task.optional === true || aim.optional === true;
    const now = taskLostPhrase(task, aim) ? 'lost' : (task.status === 'active' && optional) ? 'open' : 'other';
    this._lostState[task.taskId] = now;
    const loadedAt = window.gameLoadedAt;
    return was === 'open' && now === 'lost' && !!loadedAt && Date.now() - loadedAt >= ObjectivesPanel.LOST_QUIET_MS;
  }

  /** Redraw on any knockout, once subscribed (a task with lostWhenKO asks for it). */
  _watchKO() {
    if (this._koWatched) return;
    const dispatcher = window.eventDispatcher;
    if (!dispatcher || typeof dispatcher.on !== 'function') return;
    const handler = () => {
      try { this.render(this.manager.getActiveAims()); } catch (e) { console.debug('[objectives] KO redraw failed', e); }
    };
    dispatcher.on('npc_ko', handler);
    this._koWatched = true;
    this._titleHandlers = this._titleHandlers || [];
    this._titleHandlers.push(['npc_ko', handler]);
  }

  _watchTitleGlobals(names) {
    this._titleWatched = this._titleWatched || new Set();
    this._titleHandlers = this._titleHandlers || [];
    const dispatcher = window.eventDispatcher;
    // Without a dispatcher yet, remember nothing: a later render subscribes
    if (!dispatcher || typeof dispatcher.on !== 'function') return;
    for (const name of names) {
      if (this._titleWatched.has(name)) continue;
      const event = `global_variable_changed:${name}`;
      const handler = () => {
        try { this.render(this.manager.getActiveAims()); } catch (e) { console.debug('[objectives] title redraw failed', e); }
      };
      dispatcher.on(event, handler);
      this._titleWatched.add(name);
      this._titleHandlers.push([event, handler]);
    }
  }

  render(aims) {
    this._lastAims = aims;
    this.updatePill(aims);
    this._shownWaiting = this._resultsWaiting(aims);
    const waitingHtml = this._shownWaiting
      ? `<div class="objective-aim aim-active objective-results-waiting"><div class="aim-header"><span class="aim-icon">◆</span><span class="aim-title">${ObjectivesPanel.RESULTS_WAITING_TEXT}</span></div></div>`
      : '';
    if (!aims || aims.length === 0) {
      this.content.innerHTML = waitingHtml || '<div class="no-objectives">No active objectives</div>';
      this.updateMoreBelow();
      return;
    }
    
    let html = waitingHtml;
    const failedLate = [];
    const lostNow = [];
    // Aims that appear after the first render (a "New Objective") are scrolled into
    // view below: a long list hid the new Debrief aim under the fold (lab playtest E9)
    const newAimIds = ObjectivesPanel.newAimIds(aims, this.aimStatus);
    
    aims.forEach(aim => {
      const isCompleted = aim.status === 'completed';
      const skippedAim = ObjectivesPanel.aimClosedBySkip(aim);
      // A finished aim with a failed task (failedWhenGlobal): a cross, and it stays open so the row shows
      const failedAim = aimShownFailed(aim);
      // A lost task (lostWhenGlobal) keeps a finished aim open, so its mark is seen; the aim keeps its tick
      const lostIds = (aim.tasks || []).filter(t => taskLostPhrase(t, aim)).map(t => t.taskId);
      const keptOpen = failedAim || lostIds.length > 0;
      // Nothing left but favours that can no longer be done: closed like a skipped aim, and tagged
      const notNeeded = aimNoLongerNeeded(aim);
      const closed = skippedAim || notNeeded;
      const aimClass = closed ? 'aim-skipped' : (failedAim ? 'aim-failed' : (isCompleted ? 'aim-completed' : 'aim-active'));
      const aimIcon = closed ? '–' : (failedAim ? '✗' : (isCompleted ? '✓' : '◆'));
      const aimTag = notNeeded ? `<span class="task-skipped-label">${KO_LOST_PHRASE}</span>` : '';

      // Auto-collapse: on first encounter collapse if already completed;
      // also collapse when an aim transitions to completed mid-game.
      const wasCompleted = this.aimStatus[aim.aimId] === 'completed';
      if (!(aim.aimId in this.aimCollapsed)) {
        this.aimCollapsed[aim.aimId] = isCompleted && !keptOpen;
      } else if (isCompleted && !wasCompleted && !keptOpen) {
        // Aim just became completed — animate collapse after a short delay
        // so the completion flash plays first, then it folds away.
        this.aimCollapsed[aim.aimId] = true;
        setTimeout(() => {
          const aimEl = this.content.querySelector(`[data-aim-id="${selectorValue(aim.aimId)}"]`);
          if (!aimEl || !this.aimCollapsed[aim.aimId]) return;   // it failed, lost a task or was opened, meanwhile
          aimEl.classList.add('aim-collapsed');
          const toggle = aimEl.querySelector('.aim-toggle');
          if (toggle) toggle.classList.add('is-collapsed');
        }, 800);
      }
      // The failure can land after the aim has folded away: open it once
      this._aimFailedSeen = this._aimFailedSeen || {};
      if (failedAim && !this._aimFailedSeen[aim.aimId]) {
        this._aimFailedSeen[aim.aimId] = true;
        this.aimCollapsed[aim.aimId] = false;
      }
      // A task lost after its finished aim folded opens it, once per task. One lost while the aim was
      // still active is only noted, so a fold made by hand stays.
      this._aimLostSeen = this._aimLostSeen || new Set();
      for (const id of lostIds) {
        if (this._aimLostSeen.has(id)) continue;
        this._aimLostSeen.add(id);
        if (isCompleted) this.aimCollapsed[aim.aimId] = false;
      }
      this.aimStatus[aim.aimId] = aim.status;
      const collapsed = this.aimCollapsed[aim.aimId];
      const markedIds = ObjectivesPanel.requiredMarkerTaskIds(aim);
      const requiredKey = markedIds.size > 0 && !isCompleted && !notNeeded ? ObjectivesPanel.requiredKeyHtml() : '';

      html += `
        <div class="objective-aim ${aimClass}${collapsed ? ' aim-collapsed' : ''}" data-aim-id="${escapeAttr(aim.aimId)}">
          <div class="aim-header">
            <span class="aim-icon">${aimIcon}</span>
            <span class="aim-title">${this.escapeHtml(aim.title)}</span>${aimTag}${requiredKey}
            <span class="aim-toggle${collapsed ? ' is-collapsed' : ''}">${CHEVRON}</span>
          </div>
          <div class="aim-tasks">
      `;
      
      // An aim whose one visible task carries the aim's own title would print the same line twice
      // (P3 F11: "Check the work phone" under "Check the work phone"). The aim line already says it
      // and ticks when the task does, so that task row is left out.
      const norm = (t) => String(t || '').trim().toLowerCase();
      const visible = aim.tasks.filter(t => t.status !== 'locked');
      const echoTaskId = visible.length === 1 && !lostIds.includes(visible[0].taskId)
        && norm(visible[0].title) === norm(aim.title) ? visible[0].taskId : null;

      aim.tasks.forEach(task => {
        const canFail = typeof task.failedWhenGlobal === 'string' && !!task.failedWhenGlobal;
        if (canFail) {
          this._watchTitleGlobals([task.failedWhenGlobal]);
          if (this._failedLate(task)) failedLate.push(task);
        }
        // lostWhenGlobal: redraw when one of its globals changes, whatever the task's status now
        if (task.lostWhenGlobal && typeof task.lostWhenGlobal === 'object') {
          this._watchTitleGlobals(Object.keys(task.lostWhenGlobal));
          if (this._lostNow(task, aim)) lostNow.push([task, taskLostPhrase(task, aim)]);
        }
        // lostWhenKO: redraw when anyone is knocked out (the person this task is for may be)
        if (typeof task.lostWhenKO === 'string' && task.lostWhenKO) {
          this._watchKO();
          // (a task with lostWhenGlobal too was checked just above: one check per render)
          if (!(task.lostWhenGlobal && typeof task.lostWhenGlobal === 'object') && this._lostNow(task, aim)) lostNow.push([task, taskLostPhrase(task, aim)]);
        }
        if (task.status === 'locked') return; // Don't show locked tasks
        if (task.taskId === echoTaskId) return;
        
        // Skipped: the story closed it off. Greyed and struck through with a
        // label, never a tick (it doesn't count as done; see skipTask)
        // Lost (lostWhenGlobal): an open optional task the story has put out of reach. It looks skipped,
        // with its phrase as the label, but its status stays active; a tick wins once it is completed.
        const lostPhrase = taskLostPhrase(task, aim);
        const skipped = task.status === 'skipped' || !!lostPhrase;
        // Waiting: a collect task found complete on load that waits for its listener (the manager's
        // _loadCompletions). A task with a scenario-supplied waitingLine shows ticked-pending with that
        // line under it; one without stays an ordinary open task (never engine text).
        // A 'completing' task (its POST in flight or retrying) keeps the waiting style: the manager drops
        // the _loadCompletions entry when it starts completing, so the row must not fall back to open.
        const hasLine = typeof task.waitingLine === 'string' && task.waitingLine.trim() !== '';
        const waitingLine = !lostPhrase && hasLine && (task.status === 'completing'
          || (task.status === 'active' && this.manager?.isWaitingForListener?.(task.taskId))) ? task.waitingLine.trim() : '';
        // Done, but it went wrong (failedWhenGlobal): a cross and no strike, never a tick
        const failed = taskShownFailed(task);
        const taskClass = failed ? 'task-failed' : task.status === 'completed' ? 'task-completed' : (skipped ? (lostPhrase ? 'task-skipped task-lost' : 'task-skipped') : (waitingLine ? 'task-active task-waiting' : 'task-active'));
        const taskIcon = failed ? '✗' : task.status === 'completed' ? '✓' : (skipped ? '–' : (waitingLine ? '~' : '○'));

        let progressText = '';
        if (task.showProgress && (task.type === 'collect_items' || task.type === 'submit_flags') && task.status !== 'completed' && !skipped) {
          progressText = ` <span class="task-progress">(${task.currentCount || 0}/${task.targetCount})</span>`;
        }
        // task.skippedLabel (scenario data, opt-in) replaces the default word, e.g. "lost"
        const skippedWord = lostPhrase || ((typeof task.skippedLabel === 'string' && task.skippedLabel.trim()) ? task.skippedLabel.trim() : 'skipped');
        const skippedLabel = skipped ? `<span class="task-skipped-label">${this.escapeHtml(skippedWord)}</span>` : '';
        // Every task of an optional aim is shown as optional (dimmer), like optional tasks elsewhere.
        const optionalClass = (task.optional === true || aim.optional === true) ? ' task-optional' : '';
        // task.reward (opt-in): what the person gives for it, shown while the task is open
        const rewardLine = !skipped && !failed && (task.status === 'active' || task.status === 'completing') ? taskRewardText(task) : '';
        const requiredMark = markedIds.has(task.taskId)
          ? '<span class="task-required-mark" aria-label="required">!</span>' : '';
        
        // task.kind (opt-in): a person's quest and a favour for them are told apart by icon
        const job = Object.prototype.hasOwnProperty.call(TASK_KINDS, task.kind) ? TASK_KINDS[task.kind] : null;
        const jobIcon = job ? `<img class="task-kind-icon" src="${job.icon}" alt="${job.label}:" title="${task.suspect ? job.hint : job.label}" width="16" height="16" draggable="false">` : '';
        const title = `<span class="task-title">${jobIcon}${this.escapeHtml(this._taskTitle(task))}${requiredMark}${progressText}${waitingLine ? `<span class="task-waiting-line">${this.escapeHtml(waitingLine)}</span>` : ''}${rewardLine ? `<span class="task-reward-line">${this.escapeHtml(rewardLine)}</span>` : ''}</span>`;
        // A tag shares a wrapping box with the title, so it drops under it rather than squeezing it
        const body = skippedLabel ? `<span class="task-body">${title}${skippedLabel}</span>` : title;

        html += `
          <div class="objective-task ${taskClass}${optionalClass}" data-task-id="${escapeAttr(task.taskId)}">
            <span class="task-icon">${taskIcon}</span>
            ${body}
          </div>
        `;
      });
      
      html += `
          </div>
        </div>
      `;
    });
    
    const heldNow = !!window.endingCheck?.hasHeld?.();
    if (this.footer) {   // (a test's stand-in panel has none)
      this.footer.textContent = '';
      if (heldNow) {
        // Built as elements: the label can come from the host (a shell's return label), so it is text only
        const wrap = document.createElement('div');
        wrap.className = 'objectives-end-held';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'objectives-end-button';
        const label = window.endingCheck?.heldLabel?.() || ObjectivesPanel.END_LABEL;
        const tip = ObjectivesPanel.heldWords(window.endingCheck?.heldReason?.() ?? (window.endingCheck?.isCa?.() ? 'ca-episode' : null)).tip;
        // A label cut short (sideways phones) still has its full words in the title, then the tip
        btn.title = `${label}. ${tip}`;
        ObjectivesPanel.fillEndLabel(btn, label);
        wrap.appendChild(btn);
        this.footer.appendChild(wrap);
      }
      this.footer.hidden = !heldNow;
    }
    this.container?.classList?.toggle?.('has-end-footer', heldNow);
    this.content.innerHTML = html;
    // Its tick, green toast and chime have already played, so the failure gets its own toast
    for (const task of failedLate) this.manager?.showTaskCompleteNotification?.(task);
    for (const [task, phrase] of lostNow) this.manager?.showTaskLostNotification?.(task, phrase);
    // A new aim lengthens the list: if the player has not taken the panel over, it gets another
    // AUTO_COLLAPSE_MS of visible time to be read before it folds again (m08 part 2: three aims, a
    // third of the view). One that the timer folded opens again for it.
    if (newAimIds.length && !this._userTouched) {
      if (this.isCollapsed && this._autoFolded && !ObjectivesPanel.compactNow()) {
        this.setCollapsed(false);
        this._autoFolded = false;
      }
      if (!this.isCollapsed) this._rearmAutoCollapse();
    }
    // A held ending's button lives in the list: when it first appears the panel opens (desktop) so
    // the way out is in view, and stays open while it is there. If the player folded the panel
    // themselves, or on a phone, the folded line says so and blinks.
    const hasHeld = !!window.endingCheck?.hasHeld?.();
    if (hasHeld && !this._hadHeld) {
      if (!this._userTouched && !ObjectivesPanel.compactNow()) {
        this.setCollapsed(false);
        this._autoFolded = false;
        this._autoCollapseDone = true;   // it stays open while held: stop the clock (review R2 n2)
      } else if (this.isCollapsed) {
        this._pulse();
      }
    }
    this._hadHeld = hasHeld;
    if (hasHeld) this.updatePill(aims);
    this._startAutoCollapse();
    if (newAimIds.length) this.revealAim(this.aimToReveal(newAimIds, aims));
    this.updateMoreBelow();
  }

  /**
   * Which aim to bring into view when new ones arrive. Normally the first new one.
   * Aims that unlock together arrive in separate renders a moment apart (one per
   * unlock), and revealing each in turn left the list on the last of them: in
   * lab_physical_pentest the three core aims and the optional list unlock at once,
   * and the player was shown the optional list with the core aims scrolled off the
   * top. So within REVEAL_BURST_MS of a reveal, the aim revealed first is kept in
   * view while it is still listed.
   */
  aimToReveal(newAimIds, aims, now = Date.now()) {
    const last = this._lastReveal;
    const listed = (id) => (aims || []).some(a => a.aimId === id);
    if (last && now - last.at < ObjectivesPanel.REVEAL_BURST_MS && listed(last.id)) {
      last.at = now;
      return last.id;
    }
    this._lastReveal = { id: newAimIds[0], at: now };
    return newAimIds[0];
  }

  /** Reveals this close together (ms) are one burst: the first-revealed aim stays in view. */
  static REVEAL_BURST_MS = 1500;

  /**
   * Ids of aims not shown before. Empty on the first render (nothing has been shown
   * yet, so nothing is new: a reload must not jump the list).
   */
  static newAimIds(aims, seenStatus) {
    if (!seenStatus || Object.keys(seenStatus).length === 0) return [];
    return (aims || []).filter(a => !(a.aimId in seenStatus)).map(a => a.aimId);
  }

  /**
   * Where the list should scroll so a block is fully in view, moving as little as
   * possible; a block taller than the view shows its top. All numbers in px, the
   * block's top measured from the top of the list's content. `fade` is the strip
   * at the foot of the view that is covered while the list goes on below (the
   * "more below" fade and arrow): the block is put above it. Scrolled to the very
   * end there is no strip, so the last block lands there.
   */
  static scrollTopToReveal({ scrollTop, viewHeight, top, height, scrollHeight = 0, fade = 0 }) {
    if (top < scrollTop) return Math.max(0, top);
    const covered = (at) => (ObjectivesPanel.hasMoreBelow({ scrollTop: at, scrollHeight, clientHeight: viewHeight }) ? fade : 0);
    if (top + height <= scrollTop + viewHeight - covered(scrollTop)) return scrollTop;
    let want = top + height - viewHeight;
    if (covered(want)) want = Math.min(want + fade, scrollHeight - viewHeight);
    return Math.max(0, Math.min(want, top));
  }

  /** Height of the "more below" strip (css/objectives.css, .has-more-below::after). */
  static MORE_BELOW_FADE_PX = 40;

  /**
   * A phone's sheet opens on what is left to do: a sideways phone shows three or four lines, and a
   * long aim filled them with ticked tasks. If the pill's next task is out of view, the list scrolls
   * to it with the line above still showing, so it is clear that the list goes up. The order of the
   * list never changes, and a list the player has scrolled to that task is left alone.
   */
  revealOpenTask() {
    const c = this.content;
    const ctx = this._pillCtx(this._lastAims);
    if (ctx.resultsWaiting || ctx.focus?.title) return;   // the pill names no task then
    const aim = ObjectivesPanel.pillAim(this._lastAims, ctx);
    const el = aim && c?.querySelector?.(`[data-aim-id="${selectorValue(aim.aimId)}"]`);
    const row = el?.querySelector?.('.task-active:not(.task-optional)') || el?.querySelector?.('.task-active');
    if (!row?.getBoundingClientRect) return;
    const box = row.getBoundingClientRect();
    if (!box.height) return;   // its aim is folded
    const view = c.getBoundingClientRect();
    const k = c.offsetHeight && view.height ? view.height / c.offsetHeight : 1;   // HUD zoom, as in revealAim
    const top = (box.top - view.top) / k + c.scrollTop;
    const height = box.height / k;
    // The foot of the list fades out while there is more below (40 px, solid from 24), so a task under it is out of view
    const seen = c.clientHeight - (ObjectivesPanel.hasMoreBelow(c) ? 32 : 0);
    if (top >= c.scrollTop && top + height <= c.scrollTop + seen) return;
    c.scrollTop = Math.max(0, top - Math.min(height, 32));
    this.updateMoreBelow();
  }

  /** Scroll the list (never the page) so an aim and its tasks can be seen. */
  revealAim(aimId) {
    const c = this.content;
    const el = c?.querySelector?.(`[data-aim-id="${selectorValue(aimId)}"]`);
    if (!el || !el.getBoundingClientRect) return;
    const box = el.getBoundingClientRect();
    const view = c.getBoundingClientRect();
    // The HUD is zoomed on large monitors (css/hud.css --hud-zoom, 1.5 at 1440p, 2 at
    // 4K). Rectangles come back in zoomed, on-screen pixels; scrollTop and clientHeight
    // are in the list's own. k converts one to the other, and is 1 without a zoom.
    const k = c.offsetHeight && view.height ? view.height / c.offsetHeight : 1;
    c.scrollTop = ObjectivesPanel.scrollTopToReveal({
      scrollTop: c.scrollTop,
      viewHeight: c.clientHeight,
      top: (box.top - view.top) / k + c.scrollTop,
      height: box.height / k,
      scrollHeight: c.scrollHeight,
      fade: ObjectivesPanel.MORE_BELOW_FADE_PX
    });
  }
  
  /**
   * Escape HTML to prevent XSS
   */
  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = displayDashes(text);
    return div.innerHTML;
  }
  
  /**
   * Highlight a newly completed task with animation
   */
  highlightTask(taskId) {
    const taskEl = this.content.querySelector(`[data-task-id="${selectorValue(taskId)}"]`);
    if (taskEl) {
      taskEl.classList.add('new-task');
      setTimeout(() => taskEl.classList.remove('new-task'), 1000);
    }
  }
  
  /**
   * Highlight a newly completed aim with animation
   */
  highlightAim(aimId) {
    const aimEl = this.content.querySelector(`[data-aim-id="${selectorValue(aimId)}"]`);
    if (aimEl) {
      aimEl.classList.add('new-objective');
      setTimeout(() => aimEl.classList.remove('new-objective'), 1000);
    }
  }
  
  show() {
    this.container.style.display = '';   // back to the stylesheet's flex column
  }
  
  hide() {
    this.container.style.display = 'none';
  }
  
  destroy() {
    if (this.container && this.container.parentNode) {
      this.container.parentNode.removeChild(this.container);
    }
    if (this._moreBelowCue) window.removeEventListener?.('resize', this._moreBelowCue);
    if (this._compactCue) window.removeEventListener?.('resize', this._compactCue);
    if (this._escCue) window.removeEventListener?.('keydown', this._escCue, true);
    clearTimeout(this._pillFlashTimer);
    clearTimeout(this._autoCollapseTimer);
    this._moreBelowObserver?.disconnect();
    this._moreBelowObserver = null;
    this.manager.removeListener(this._onAims);
    if (this._onGameLoaded) window.eventDispatcher?.off?.('game_loaded', this._onGameLoaded);
    for (const [event, handler] of this._titleHandlers || []) window.eventDispatcher?.off?.(event, handler);
    this._titleHandlers = [];
    this._titleWatched = null;
    this._koWatched = false;
    if (typeof this._beatOff === 'function') this._beatOff();
    this._beatOff = null;
  }
}

ObjectivesPanel.PILL_FLASH_MS = 4000;
/** How long after game_loaded a lost task stays unannounced (load-time events still setting globals). */
ObjectivesPanel.LOST_QUIET_MS = 3000;
/** Desktop: how long (ms of visible time) the list stays open at mission start before it folds, and the clock's step. */
ObjectivesPanel.AUTO_COLLAPSE_MS = 25000;
/** The fold clock steps this often, counting only the steps taken with the panel on screen. */
ObjectivesPanel.AUTO_COLLAPSE_STEP_MS = 1000;
ObjectivesPanel.HOVER_GRACE_STEPS = 2;   // 2 s after the pointer leaves
/** The End button's own label (ending-check.js PANEL_BUTTON_LABEL); a host may send another. */
ObjectivesPanel.END_LABEL = 'End the mission';

export default ObjectivesPanel;
