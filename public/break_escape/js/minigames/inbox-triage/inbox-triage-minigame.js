// Inbox triage overlay (SE design 05 N1; packet P3-B. Phase 7: the non-email kinds, N10's
// call and push actions and N11's pre/post comparison).
//
// The defender's seat: sort a fixed set of incoming messages into Trust, Report or
// Delete, name the red flags that made you say so, read feedback, see a score. The
// minigame holds no content. A scenario supplies `social.triageSets`; the object
// that starts a round carries only `minigameData: { triageSetId }`.
//
// Steps: 1 Brief, 2 Sort, 3 Review, 4 Result. The reading pane is the mail client's
// own MailReader (read-only: no Compose, no Send), so a fix to how the mail client
// shows a From line fixes this too. Scoring is the pure scorer in triage-scoring.js.
// Replayed player mail (`playerSent`) is built by triage-messages.js. Messages of kind
// sms, voicemail, qr, page, call and push are drawn by triage-kinds.js in their own style
// (no header panel, chips from the set's channel tells only); call and push swap the verdict
// buttons for their own actions, scored through the existing verdict rows. A post-stage
// round shows the comparison from triage-comparison.js on its result step.
//
// Starter params (P3-C passes them; all optional unless marked):
//   set               object    the triage set; else resolved from triageSetId
//   triageSetId       string    id in social.triageSets
//   stage             string    'pre' | 'post' | 'training' | 'mission' overrides set.stage
//   social            object    the social block (default window.gameScenario.social)
//   mailState         object    live mailState for playerSent (default window.mailState)
//   globals           object    global variables (default window.gameState.globalVariables)
//   storedResult      object    { percent, reportRate, headline? }: a read-only result and nothing else
//                               (the pre/post first-attempt reopen, N6)
//   persistResult     function  (result) => Promise<{ confirmed }>. Called once each time the Result
//                               step is shown for a finished round (systems/triage-starter.js). The first
//                               attempt holds Finish and leaves the note blank ('pending'). The saving
//                               notice appears only when the starter calls setSavingState('saving') on a
//                               retry (05). 'saved' or a settled confirmed:true clears it and unlocks
//                               Finish; 'failed' or confirmed:false shows that it will save the next time
//                               the round is opened. (`onResult` is accepted as an alias.)
//   setSavingState    method    ('pending' | 'saving' | 'saved' | 'failed'): the starter calls it on the open overlay.
//   onComplete        function  (success, result) as for every minigame
// Completion: Finish sets gameResult to the result (see _buildResult) and complete(true).
// Close or Esc anywhere before the Result step sets { aborted: true } and complete(false).
// requiresKeyboardInput and disableClose come from SocialOverlayScene.
//
// Every string the player reads or compares goes in with textContent.

import { SocialOverlayScene } from '../framework/social-overlay.js';
import { MailReader } from '../mail-client/mail-reader.js';
import { scoreTriage, weakestFactor, bandFor, verdictPoints, verdictPointsOverride, FULL_VERDICT_POINTS, FULL_SIGN_POINTS, CRITICAL_PENALTY, criticalWhat,
    genuineFeedback, genuineFeedbackText, dedupeSentences, missedPhishText, bandsFor, wrongTickEntries, caughtHow, rangGivenCount, notCaughtText, notCaughtSentence, checkedFirstWordingOf, plainTeamLineOf, verdictRow, leftOutOfCaught,
    choiceBandsOn, answerBand, answerVerdictPoints, rangCallersOwnFirst, genuineCheckSafe, savedHeadlineMatches } from './triage-scoring.js';
import { buildTriageMessages, resolveTruth } from './triage-messages.js';
import { buildHeaderPanel } from './header-panel.js';
import { untickedSeparateSigns } from './triage-scoring.js';
import { buildTriageResult } from './triage-result.js';
import { attachMoreBelowCue } from '../../utils/scroll-cue.js';
import {
    FACTOR_ORDER, NONE_ID, chipIdsFor, chipLabel, chipNoteText, alsoTickedText, endSentence, groupSize, redFlagString, skillName, skillRows, skillCounts, messageScoreLine,
    fairToNoticeOf, fairTickCount
} from './triage-flags.js';
import {
    awarenessWeakestLineFor, feedbackScrollTop, revealScrollTop, kindOf, itemNounOf, setNounOf, isNonEmail, actionsFor, actionById, kindVerdictLine, renderKindSurface, clearKindTimers, leaveKindSurface, kindLabel, kindLabelFor, verdictAction, emailHiddenReveal,
    shortTitle, realNounFor, choiceOptions, choiceOptionFor, choiceText, verdictFeedbackOverride, verdictVerbOverride, CHOICE_BAND_LINES,
    hintPolicy, verdictHintShown, defaultHintSchedule, pinOverhang, PIN_KEEP_BELOW, halfRowCut, rowsBelow
} from './triage-kinds.js';
import { comparisonFor, comparisonText } from './triage-comparison.js';
import { normaliseCallback, rungIds, offeredOptions, ringSummary } from './triage-callback.js';
import { buildStepItems, applyStepStates } from '../helpers/step-stepper.js';

const ICON = '/break_escape/assets/icons/';
const NARROW_QUERY = '(max-width: 767px)';
const STEPS = [['brief', 'Brief'], ['sort', 'Sort'], ['review', 'Review'], ['result', 'Result']];
// The pre and post stages are Cyber Aware's checks; their labels match the Hacktivity titles
// ("Starting check: All staff", "Final check: All staff").
const STAGE_LABEL = { pre: 'Starting check', post: 'Final check', training: 'Training round', mission: 'Inbox check' };
// Shown only while an end-of-round set is being sorted, so it is the same for a phish and a real item.
const REPORT_THANKS_END = 'Thanks for reporting.';

/**
 * "Weakest skill: Links (caught 0 of 1)." — or, when several skills tie on both counts, every
 * one of them: "Weakest skills: Greeting and Attachments (caught 0 of 1 each)." (P4-10: the
 * first zero used to win with no word about the others.)
 */
export function weakestText(weak, one, many, set = null) {
    const ids = Array.isArray(weak.ties) && weak.ties.length ? weak.ties : [weak.id];
    const counts = `caught ${weak.caught} of ${weak.caught + weak.missed}`;
    if (ids.length === 1) return `${one}: ${skillName(ids[0], set)} (${counts}).`;
    const names = ids.map((id) => skillName(id, set));
    return `${many}: ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} (${counts} each).`;
}
const VERDICT_ICON = { trust: 'mark-tick', report: 'mark-exclamation', delete: 'mark-cross', verify: 'mark-question' };

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function icon(name) {
    const img = el('img', 'mail-icon tri-icon');
    img.src = `${ICON}${name}.png`;
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    return img;
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;
// The tick is true of the message but is not one of its signs: it costs nothing and earns nothing.
const FAIR_TO_NOTICE_LEAD = 'Fair to notice:';
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export class InboxTriageMinigame extends SocialOverlayScene {
    constructor(container, params) {
        super(container, params);
        this.set = null;
        this.messages = [];
        this.skipped = [];
        this.stage = 'mission';
        this.step = 'brief';
        this.answers = new Map();
        this.openedAt = new Map();
        this.sheet = null;
        this.view = { glossaryOpen: false, explain: null };
        this.result = null;
        this.comparison = null;
        this.stored = null;
        this.saving = false;
        this.saveFailed = false;
        this.headerSeen = new Set();
        this._popSheet = null;
        this._live = '';
    }

    // ── data ─────────────────────────────────────────────────────────────────

    get social() {
        return this.params.social || (typeof window !== 'undefined' ? window.gameScenario?.social : null) || {};
    }

    /** social.awareness.checkedFirstWording (opt-in plain "checked first" wording); off by default. */
    get checkedFirst() {
        return checkedFirstWordingOf(this.social, typeof window !== 'undefined' ? window.breakEscapeConfig : null);
    }

    /** social.awareness.plainTeamLine (opt-in team-badge correction); off by default. */
    get plainTeamLine() {
        return plainTeamLineOf(this.social, typeof window !== 'undefined' ? window.breakEscapeConfig : null);
    }

    get globals() {
        return this.params.globals || (typeof window !== 'undefined' ? window.gameState?.globalVariables : null) || {};
    }

    get mailState() {
        return this.params.mailState || (typeof window !== 'undefined' ? window.mailState : null) || {};
    }

    get profile() {
        return this.set?.scoringProfile === 'analyst' ? 'analyst' : 'awareness';
    }

    get feedbackMode() {
        return this.set?.feedbackMode === 'end' ? 'end' : 'immediate';
    }

    get verifyEnabled() {
        return this.set?.verifyVerdict === true && this.profile === 'awareness';
    }

    /** The set's wording overrides (`set.labels`, see triage-kinds.js), or null. */
    get labels() {
        const base = isObj(this.set?.labels) ? this.set.labels : null;
        // ENG-03a: fold the `verdictLabels` shorthand ({ trust, report, delete, verify }) into
        // labels.verdict.<v>.label, so the existing label mechanism relabels the buttons and the
        // review-card wording with no second code path. Absent, returns `base` unchanged.
        const vl = this.set?.verdictLabels;
        if (!isObj(vl)) return base;
        const verdict = { ...(isObj(base?.verdict) ? base.verdict : {}) };
        for (const v of ['trust', 'report', 'delete', 'verify']) {
            if (typeof vl[v] === 'string' && vl[v]) verdict[v] = { ...(isObj(verdict[v]) ? verdict[v] : {}), label: vl[v] };
        }
        return { ...(base || {}), verdict };
    }

    get passPercent() {
        // The host's after-check pass mark (params.hostPassPercent, set by the triage starter) wins
        // over the set's own; it applies to the whole check, so it holds across a "try the other set".
        const host = this.params?.hostPassPercent;
        if (Number.isFinite(host) && host > 0) return host;
        const p = this.set?.outcome?.passPercent;
        return Number.isFinite(p) ? p : 0;
    }

    /** Whether to show the result percent. Default yes; only a host false (params.showResult) hides it. */
    get showResult() {
        return this.params?.showResult !== false;
    }

    _findSet(id) {
        const sets = Array.isArray(this.social.triageSets) ? this.social.triageSets : [];
        return sets.find((s) => isObj(s) && s.id === id) || null;
    }

    _loadSet(set) {
        this.set = set;
        this.stage = this.params.stage || set?.stage || 'mission';
        const built = buildTriageMessages(set, { mailState: this.mailState, social: this.social, globals: this.globals });
        this.messages = built.messages;
        this.skipped = built.skipped;
        this.answers = new Map();
        this._refreshTruth();
        this.openedAt = new Map();
        this.headerSeen = new Set();
        this.result = null;
        this.view = { glossaryOpen: set?.glossary === 'open', explain: null };
        // The verdict hint layer (ca02_hint): the buttons' one-line definitions show after a wrong
        // lock or a pause. The policy is fixed for the set; the state is overlay-local.
        this._cancelHintTimer();
        this.hintShownFor = new Set();
        this._hintGen = (this._hintGen || 0);
        this._hintRenders = this._hintRenders || 0;
        const voicemailOnly = this.messages.length > 0 && this.messages.every((m) => kindOf(m) === 'voicemail');
        this.hintPolicy = hintPolicy(set, { skin: this.params?.skin, stage: this.stage, voicemailOnly });
    }

    // ── verdict hint layer ───────────────────────────────────────────────────

    /** The tone of the last locked answer, or null. A choice card is judged by `_isRight`, as its list badge is. */
    _lastTone() {
        let last = null;
        for (const a of this.answers.values()) last = a;
        if (!last) return null;
        const rec = this.messages.find((m) => m.id === last.id);
        if (!rec) return null;
        if (kindOf(rec) === 'choice' && !this._bandsOn()) return this._isRight(rec, last.verdict) ? 'right' : 'wrong';
        return this._verdictTone(rec, last.verdict, last);
    }

    _hintsShownFor(id) {
        return verdictHintShown({ policy: this.hintPolicy, paused: id != null && this.hintShownFor.has(id), lastTone: this._lastTone() });
    }

    _cancelHintTimer() {
        const t = this._hintTimer;
        this._hintTimer = null;
        if (t && typeof t.cancel === 'function') { try { t.cancel(); } catch (e) { /* nothing to cancel */ } }
    }

    /** Start the pause for a message just opened in the Sort step. Always cancels the previous one first. */
    _startHintTimer(rec) {
        this._cancelHintTimer();
        const pol = this.hintPolicy;
        if (!pol || pol.mode !== 'layer' || pol.afterMs <= 0 || this.step !== 'sort') return;
        if (this.answers.has(rec.id) || kindOf(rec) === 'choice' || this.hintShownFor.has(rec.id)) return;
        // The carry already shows the lines for this message: no pause to wait out.
        if (this._hintsShownFor(rec.id)) return;
        const gen = ++this._hintGen;
        const id = rec.id;
        const schedule = typeof this.params?.hintSchedule === 'function' ? this.params.hintSchedule : defaultHintSchedule;
        const cancel = schedule(() => this._fireHint(id, gen), pol.afterMs);
        this._hintTimer = { id, gen, cancel: typeof cancel === 'function' ? cancel : () => {} };
    }

    /** The pause ran out: un-hide the lines in place, with no redraw, so focus and scroll stay. */
    _fireHint(id, gen) {
        const t = this._hintTimer;
        if (!t || t.gen !== gen || t.id !== id) return;
        this._hintTimer = null;
        if (this.step !== 'sort' || this.reader?.selectedId !== id || this.answers.has(id)) return;
        this.hintShownFor.add(id);
        this._revealHints(this.reader.readPane);
    }

    /**
     * P48 (phone group 10): on a short screen with the hint lines showing, the pinned verdict row
     * hangs past the pane's foot (CSS, max-height: 500px, var --tri-pin-overhang) so only its top
     * stays pinned: the link line, the words and each hint's first line. Measured again whenever
     * the row changes size: a hint shown, a link line written, the buttons wrapping on a resize.
     */
    _watchPin(box) {
        this._pinObserver?.disconnect?.();
        this._pinObserver = null;
        if (!box || typeof ResizeObserver !== 'function') return;
        const obs = new ResizeObserver(() => this._fitPin(box));
        obs.observe(box);
        this._pinObserver = obs;
    }

    _fitPin(box) {
        if (!box?.isConnected || typeof window === 'undefined') return;
        const top = box.getBoundingClientRect().top;
        const wordBottoms = [...box.querySelectorAll('.tri-verdict-word')].map(w => w.getBoundingClientRect().bottom - top);
        const hintLines = [...box.querySelectorAll('.tri-verdict-hint:not([hidden])')].map(h => ({
            top: h.getBoundingClientRect().top - top,
            line: parseFloat(window.getComputedStyle(h).lineHeight)
        }));
        const over = pinOverhang({ rowHeight: box.offsetHeight, wordBottoms, hintLines });
        box.style.setProperty('--tri-pin-overhang', `${over}px`);
    }

    /** The control under an event in the reading pane, or null for plain text and for the pinned row. */
    _paneControl(pane, target) {
        const c = target?.closest?.('button, a, [role="button"], [tabindex], .mail-chip-link');
        if (!c || c === pane || !pane.contains(c) || c.closest('.tri-actions')) return null;
        return c;
    }

    /**
     * P49: the pinned verdict row grows upwards when a tapped link's address appears in it, and used
     * to cover a link low in the pane. After a tap or click (never a hover) the pane scrolls the
     * least that shows the link above the row. On a touch screen the row can grow before the click
     * arrives and take it, so the control is remembered from the press.
     */
    _watchLinkTaps(pane) {
        let pressed = null;
        this.addEventListener(pane, 'pointerdown', (e) => { pressed = this._paneControl(pane, e.target); }, true);
        this.addEventListener(pane, 'click', (e) => {
            const link = this._paneControl(pane, e.target) || pressed;
            pressed = null;
            this._clearOfPin(pane, link);
        });
    }

    _clearOfPin(pane, link) {
        const box = pane.querySelector('.tri-actions-open');
        if (!link?.isConnected || !box || !this.reader?.linkStatus?.textContent) return;
        this._fitPin(box);   // the row's new size, now rather than at the observer's next turn
        const paneTop = pane.getBoundingClientRect().top;
        const r = link.getBoundingClientRect();
        this._scrollPaneTo(pane, revealScrollTop({
            scrollTop: pane.scrollTop, paneTop,
            paneHeight: box.getBoundingClientRect().top - paneTop - PIN_KEEP_BELOW,
            bottom: r.bottom, top: r.top
        }));
    }

    _revealHints(pane) {
        for (const btn of pane?.querySelectorAll?.('.tri-actions .tri-verdict') || []) {
            const span = btn.querySelector('.tri-verdict-hint');
            if (!span) continue;
            span.hidden = false;
            if (span.id) btn.setAttribute('aria-describedby', span.id);
        }
    }

    /** The episode runner's awareness skin is on (params.skin, set by the triage starter). */
    get awarenessSkin() {
        return this.params?.skin === 'awareness';
    }

    /**
     * D227 A2/A3: the episode runner's timing trims (compact tell rows, no tick sheet after a
     * Trust). Only the episode runner sets params.episodeTrims, and only a scored round with
     * immediate feedback takes them: a pre/post check and an end-of-round set stay as they were,
     * so the check forms' measure does not move. Every other host (campaign missions, the lab,
     * a workstation with the awareness skin) is unchanged.
     */
    get episodeTrims() {
        return this.params?.episodeTrims === true && this.feedbackMode === 'immediate'
            && !['pre', 'post'].includes(this.stage);
    }

    /**
     * D227 A1: the last "See result" goes straight to the episode debrief, which opens with the
     * band headline and the score. Only with the trims on, a debrief following and a live round
     * (a read-only reopen keeps its result card).
     */
    get foldResult() {
        return this.episodeTrims && this.params?.foldResult === true && this.params?.debriefFollows === true && !this.stored;
    }

    // ── lifecycle ────────────────────────────────────────────────────────────

    init() {
        super.init();
        this.set = isObj(this.params.set) ? this.params.set : this._findSet(this.params.triageSetId);
        if (!this.set) this.set = { id: this.params.triageSetId || 'missing', messages: [] };
        this._loadSet(this.set);
        if (isObj(this.params.storedResult)) this.stored = this.params.storedResult;

        const root = el('div', 'mail-client triage-client');
        root.setAttribute('role', 'region');
        root.setAttribute('aria-label', this._headerNoun());
        // The awareness skin (11 N8, P7-P): the episode runner passes skin 'awareness', which
        // gives the Report action its positive animation and a thank-you line.
        if (this.awarenessSkin) root.classList.add('aw-skin');
        this.root = root;
        this.gameContainer.appendChild(root);

        this._buildToolbar(root);
        this.liveEl = el('p', 'mail-notice tri-live');
        this.liveEl.setAttribute('aria-live', 'polite');
        // batch-12 item 1: with immediate feedback the review card is the visible confirmation
        // (F-E19-3 dropped the in-pane lock line), so the accent "Verdict locked: …" notice at the
        // top is now redundant and three B2 testers read it as the whole response, missing the card
        // below it. Keep the live region for screen readers (aria-live) but hide it from sight in
        // immediate mode. End-of-round feedback has no card during the sort, so it stays visible.
        if (this.feedbackMode === 'immediate') this.liveEl.classList.add('tri-live-sr');
        root.appendChild(this.liveEl);

        this.stageEl = el('div', 'tri-stage');
        root.appendChild(this.stageEl);

        this.briefEl = el('section', 'tri-panel tri-brief');
        this.sortEl = el('div', 'tri-sort');
        this.progressEl = el('p', 'tri-progress');
        this.sortEl.appendChild(this.progressEl);
        // aw6: the awareness skin's "team kept safe" tally: phish reported or checked by another
        // route so far. Shown only with immediate feedback, where each verdict's truth is already
        // on screen, so the count gives nothing away. Private and positive: no denominator.
        this.teamEl = null;
        if (this.awarenessSkin && this.feedbackMode === 'immediate') {
            this.teamEl = el('p', 'aw-team-tally');
            this.teamEl.setAttribute('aria-live', 'polite');
            this.sortEl.appendChild(this.teamEl);
            this._renderTeamTally(false);
        }
        this.reader = new MailReader(this.sortEl, {
            pushLayer: (close, name) => this.pushLayer(close, name),
            influence: false,
            // Triage renders its own hidden-text reveal through _afterBody (ENG-06), placed after
            // the status line, so the reader must not also add one (it would show twice).
            hiddenReveal: false,
            // Triage marks its own pane ("More below" above the answer row), so no second strip.
            noMoreBelow: true,
            linkPrefix: 'This would have gone to: ',
            detailsLabels: { show: 'Show details', hide: 'Hide details' },
            detailsAlwaysOpen: this.set.headerPanel === 'open',
            noDetails: this.set.headerPanel === 'off',
            detailsRenderer: (rec) => this._headerPanel(rec),
            afterBody: (rec, pane) => this._afterBody(rec, pane),
            // Non-email kinds (05 N1, N10) draw their own surface; email keeps the reader's layout.
            paneRenderer: (rec, h) => (isNonEmail(rec) ? renderKindSurface(rec, h, this.labels) : null),
            // Runs before every pane redraw, including Back to list and a dropped selection, so a
            // voicemail never plays on after its card has gone. The same card redrawn keeps playing.
            beforePane: (rec) => { this._dropPaneCue(); leaveKindSurface(rec); },
            // The kind tag, unless the row's subject already opens with it ("Voicemail (0:24)"
            // read "Voicemail Voicemail (0:24)", P3 N-16).
            rowTag: (rec) => {
                if (!isNonEmail(rec)) return null;
                const tag = kindLabelFor(rec, this.labels);
                return String(rec.subject || '').toLowerCase().startsWith(String(tag).toLowerCase()) ? null : tag;
            },
            rowBadge: (rec) => {
                const a = this.answers.get(rec.id);
                if (!a) return null;
                // Carry the verdict's tone so the list never shows a success tick on a wrong call
                // (F-E19-7): a right or acceptable call keeps the tick, a wrong one shows a cross.
                const right = this._isRight(rec, a.verdict);
                // An end-of-round set says how each call went on the Review step, so until then
                // every sorted row looks the same. No mark: a green tick reads as "correct".
                if (this.feedbackMode === 'end') {
                    const done = kindOf(rec) === 'choice' ? choiceText('answered', this.labels)
                        : actionById(isNonEmail(rec) ? kindOf(rec) : 'email', a.action, a.verdict, this.labels).past;
                    return { word: done, tone: 'locked', mark: null };
                }
                if (kindOf(rec) === 'choice' && !this._bandsOn()) {
                    return { word: choiceText('answered', this.labels), tone: right ? 'right' : 'wrong',
                        mark: right ? 'mark-tick' : 'mark-cross' };
                }
                const word = kindOf(rec) === 'choice' ? choiceText('answered', this.labels)
                    : actionById(isNonEmail(rec) ? kindOf(rec) : 'email', a.action, a.verdict, this.labels).past;
                // Under the switch the tone is the answer's band, ring-back included, so a call rung
                // on the caller's own number first never shows a Right tick in the list.
                const tone = this._verdictTone(rec, a.verdict, a); // 'right' | 'acceptable' | 'wrong'
                if (this._plainTone(tone)) return { word, tone: 'plain', mark: null };
                return { word, tone, mark: tone === 'wrong' ? 'mark-cross' : 'mark-tick' };
            },
            emptyText: 'There is nothing to sort in this round.',
            placeholderText: `Select a ${setNounOf(this.messages)[0]} to read it.`,
            listLabel: setNounOf(this.messages)[1].replace(/^./, (c) => c.toUpperCase()),
            onOpen: (rec) => this._onOpen(rec)
        });
        this._watchLinkTaps(this.reader.readPane);
        // headerPanel 'off' removes the toggle too: the panel renderer returns an empty note.
        this.reviewEl = el('section', 'tri-panel tri-review');
        this.resultEl = el('section', 'tri-panel tri-result');
        this.stageEl.append(this.briefEl, this.sortEl, this.reviewEl, this.resultEl);

        this.reader.setMessages(this.messages, 'inbox');
        if (this.stored) {
            this._restoreChoices();
            this._showStep('result');
        } else if (this._restoreProgress()) {
            // item 8: resumed mid-round from saved per-verdict progress (step set inside).
        } else {
            this._showStep('brief');
        }
    }

    /**
     * item 8 (opt-in): restore a mid-round triage from the launcher's saved verdicts
     * (params.restoreAnswers) so a reload resumes where the learner was. Returns false when there
     * is nothing to restore, so the brief shows as normal. When every item was already answered
     * before the reload, it finishes the round as the last lock would have.
     */
    _restoreProgress() {
        const list = Array.isArray(this.params?.restoreAnswers) ? this.params.restoreAnswers : null;
        if (!list || !list.length) return false;
        const byId = new Map(this.messages.map((m) => [m.id, m]));
        let restored = 0;
        for (const a of list) {
            if (!isObj(a) || !isStr(a.id) || !isStr(a.verdict) || !byId.has(a.id) || this.answers.has(a.id)) continue;
            const answer = { id: a.id, verdict: a.verdict, flags: Array.isArray(a.flags) ? a.flags.filter(isStr) : [],
                ms: Number.isFinite(a.ms) ? a.ms : 0 };
            if (isStr(a.action)) answer.action = a.action;
            if (a.unflagged === true) answer.unflagged = true;
            if (a.none === true) answer.none = true;
            if (a.sheetless === true) answer.sheetless = true;
            if (Array.isArray(a.rang)) answer.rang = a.rang.filter(isStr);
            this.answers.set(a.id, answer);
            byId.get(a.id).read = true;
            restored += 1;
        }
        if (!restored) return false;
        this._refreshTruth();
        this.progressEl.textContent = `${this.answers.size} of ${this.messages.length} sorted`;
        if (this.answers.size >= this.messages.length) {
            // The whole round was answered before the reload; finish as the last lock would have.
            if (this.feedbackMode === 'end') { this._showStep('review'); return true; }
            // D227 A1: a folded round has no result card, so the reload lands back on the last
            // item's review card, whose "See result" opens the debrief (finishing from init would
            // close the overlay before it has started).
            if (!this.foldResult) {
                this._finishSort();
                return true;
            }
        }
        if (this.answers.size >= this.messages.length) {
            const last = [...this.messages].reverse().find((m) => this.answers.has(m.id));
            this._showStep('sort');
            if (last) this.reader.select(last.id);
            return true;
        }
        this._showStep('sort');
        // The workstation resume also keeps the message that was open (params.restoreSelectedId);
        // otherwise, as for the episode runner, the first one not yet answered.
        const at = isStr(this.params?.restoreSelectedId) ? byId.get(this.params.restoreSelectedId) : null;
        const next = at || this.messages.find((m) => !this.answers.has(m.id));
        if (next) this.reader.select(next.id);
        this._showResumeNotice();
        return true;
    }

    /**
     * A reopened result: take back this device's kept choices (params.storedAnswers) so the feedback
     * on each message can be drawn again. They are used only when they answer every message and score
     * to the saved result; the saved figures are what the screen shows either way.
     */
    _restoreChoices() {
        const list = this.params?.storedAnswers;
        try {
            const ids = new Set(this.messages.map((m) => m.id));
            if (!Array.isArray(list) || list.length !== ids.size) return;
            for (const a of list) if (ids.has(a.id)) this.answers.set(a.id, { ...a, ms: 0 });
            if (this.answers.size !== ids.size) { this.answers.clear(); return; }
            this._refreshTruth();
            const again = this._buildResult();
            const headline = this.stored.headline || bandFor(this.stored.percent, this.set.bands).headline;
            if (again.percent === this.stored.percent && Math.abs(again.reportRate - this.stored.reportRate) < 1e-6
                && savedHeadlineMatches(headline, again.headline, again.bandKey, bandsFor(this.set.bands, this.profile))) return;
        } catch (e) { /* damaged entry: the fallback line */ }
        this.answers.clear();
        this._refreshTruth();
    }

    /** One plain line under the count saying the round was picked up (params.resumeNotice); gone at the next answer. */
    _showResumeNotice() {
        const text = this.params?.resumeNotice;
        if (!isStr(text) || !text || !this.sortEl) return;
        try {
            const note = el('p', 'tri-resumed se-notice', text);
            note.setAttribute('role', 'status');
            this.sortEl.insertBefore(note, this.progressEl?.nextSibling || null);
            this.resumeEl = note;
        } catch (e) { /* the line is a courtesy */ }
    }

    _dropResumeNotice() {
        const note = this.resumeEl;
        this.resumeEl = null;
        try { note?.remove?.(); } catch (e) { /* ignore */ }
    }

    start() {
        super.start();
        this._focusStep();
    }

    cleanup() {
        this._closeSheet(false);
        this._resultCue?.destroy();
        this._resultCue = null;
        this._briefCue?.destroy();
        this._briefCue = null;
        this._briefPanelCue?.destroy();
        this._briefPanelCue = null;
        this._dropPaneCue?.(); // optional: a test calls cleanup on a bare object
        clearKindTimers();
        this._cancelHintTimer();
        this._stopCallbacks();
        this._pinObserver?.disconnect?.();
        this._pinObserver = null;
        this.reader?.destroy?.();
        this.reader = null;
        super.cleanup();
    }

    // ── chrome ───────────────────────────────────────────────────────────────

    _buildToolbar(root) {
        const bar = el('div', 'mail-toolbar tri-toolbar');
        this.titleEl = el('h2', 'tri-title', this._headerNoun());
        this.stepsEl = el('ol', 'tri-steps');
        this.stepsEl.setAttribute('aria-label', 'Steps');
        bar.append(this.titleEl, this.stepsEl);
        this.mountCloseControl(bar, 'Close');
        root.appendChild(bar);
        this.toolbar = bar;
    }

    _renderSteps() {
        // A folded round ends on the last item's inline review card in Sort, then "See result" opens the debrief.
        // So it never opens Result, and (being an immediate-feedback round) never opens the end-mode Review step either.
        const folded = this.foldResult;
        const steps = STEPS
            .filter(([id]) => !(folded && (id === 'result' || (id === 'review' && this.feedbackMode !== 'end'))))
            .map(([id, label], i) => ({ id, label: `${i + 1} ${label}` }));
        const found = steps.findIndex((s) => s.id === this.step);
        // A step the strip does not list (a folded round left on Sort is listed, but be safe) ends on the last shown one.
        const here = found >= 0 ? found : steps.length - 1;
        const items = buildStepItems(this.stepsEl, steps, { stepClass: 'tri-step', dataKey: 'step', label: { as: 'text' } });
        applyStepStates(items, steps, { currentClass: 'current', doneClass: 'done', srClass: 'tri-step-sr', srDone: ' (done)' },
            (step, i) => ({ current: i === here, done: i < here }));
    }

    /** The announcement for a message's locked verdict (also what keeps it on screen while that message stays open). */
    _lockedLine(id) {
        const rec = this.messages.find((m) => m.id === id);
        const a = this.answers.get(id);
        return rec && a ? `Verdict locked: ${this._actionLabel(rec, a)}.` : null;
    }

    _announce(text) {
        this._live = text;
        if (this.liveEl) this.liveEl.textContent = text;
    }

    _showStep(step) {
        // Leaving the Sort step (to the result, say) must not leave a voicemail talking.
        clearKindTimers();
        this._cancelHintTimer();
        this.step = step;
        this.briefEl.hidden = step !== 'brief';
        this.sortEl.hidden = step !== 'sort';
        this.reviewEl.hidden = step !== 'review';
        this.resultEl.hidden = step !== 'result';
        this.root.dataset.step = step;
        this._renderSteps();
        // Cyber Aware: the last "Verdict locked" line is about the last message sorted, not the review.
        if (step === 'review' && this.profile === 'awareness' && this._live) this._announce('');
        if (step === 'brief') this._renderBrief();
        if (step === 'sort') this._renderSort();
        if (step === 'review') this._renderReviewList();
        if (step === 'result') this._renderResult();
        this._focusStep();
    }

    _focusStep() {
        const target = {
            brief: () => this.briefEl.querySelector('.tri-start'),
            sort: () => this.sortEl.querySelector('.mail-row.selected') || this.sortEl.querySelector('.mail-row'),
            review: () => this.reviewEl.querySelector('.tri-review-title'),
            result: () => this.resultEl.querySelector('.tri-result-title')
        }[this.step]?.();
        if (target) { if (!target.matches?.('button, [tabindex]')) target.tabIndex = -1; target.focus?.({ preventScroll: this.step === 'brief' }); }
        // On a phone, focusing Start scrolled a long brief to its foot, past the words to read first.
        if (this.step === 'brief' && this.briefEl) this.briefEl.scrollTop = 0;
    }

    // ── 1 Brief ──────────────────────────────────────────────────────────────

    /**
     * How to word the round for the kind of queue it is (E3-4/E5-7/D4/D5, Cut C). An email or
     * mixed-with-email queue keeps the inbox wording; a queue that is all calls, prompts or
     * voicemails gets its own label, item noun, "real X" noun and report-line wording, and drops
     * the generic Trust/Report/Delete/Verify legend (the email verbs do not apply to those kinds;
     * under the hint layer the brief's own "On a call:" / "On a sign-in prompt:" lines say what
     * the actions mean, and a voicemail-only queue defaults to always-visible hints).
     */
    /**
     * Phone group 8: true when the brief step lists every action this kind of message shows,
     * with its meaning. Mirrors the brief: the verdict legend unless the queue drops it, the
     * "On a call:" / "On a sign-in prompt:" lines for those kinds, and none of it under
     * set.compactBrief. False when the player never saw the brief (a reload mid-round resumes in
     * the Sort step), and under the hint layer, where a shown line is help the player has just earned.
     */
    _briefExplainsActions(kind) {
        if (!this._briefShown || this.hintPolicy.mode !== 'always') return false;
        if (this.set?.compactBrief === true) return false;
        if (kind === 'call' || kind === 'push') return true;
        return !this._queueInfo().dropLegend;
    }

    _queueInfo() {
        const kinds = this.messages.map((m) => kindOf(m));
        const every = (allow) => kinds.length > 0 && kinds.every((k) => allow.includes(k));
        // set.labels.queue[key] is layered over the entry for that key (see triage-kinds.js).
        const pick = (key, info) => {
            const out = { ...info };
            let itemSet = false;
            const own = this.labels?.queue?.[key];
            if (isObj(own)) {
                if (typeof own.label === 'string' && own.label) out.label = own.label;
                if (Array.isArray(own.item) && own.item.length === 2 && own.item.every((w) => typeof w === 'string' && w)) { out.item = [...own.item]; itemSet = true; }
                if (typeof own.real === 'string' && own.real) out.real = own.real;
                if (typeof own.reportLabel === 'string' && own.reportLabel) out.reportLabel = own.reportLabel;
            }
            // labels.itemNoun (batch-5 F-E10-8 / F-E12-6): a blanket item-noun override for a set
            // whose kind the derived noun names wrongly ("visitor" on a reception desk, not "call").
            // A string gives [noun, noun+'s']; a [singular, plural] pair is taken as-is. A per-queue
            // labels.queue.<key>.item wins over it. Absent, the derived default stands.
            if (!itemSet) {
                const n = this.labels?.itemNoun;
                if (typeof n === 'string' && n.trim()) out.item = [n.trim(), `${n.trim()}s`];
                else if (Array.isArray(n) && n.length === 2 && n.every((w) => typeof w === 'string' && w)) out.item = [...n];
            }
            return out;
        };
        if (kinds.some((k) => k === 'email' || k === 'playerSent')) {
            return pick('inbox', { label: 'Inbox check', item: ['message', 'messages'], real: realNounFor(kinds, this.set),
                reportLabel: 'Reported rather than just deleted', dropLegend: false });
        }
        if (every(['choice'])) return pick('choice', { label: 'Decisions', item: ['decision', 'decisions'], real: 'Sound choices',
            reportLabel: 'Reported rather than just deleted', dropLegend: true });
        if (every(['call'])) return pick('call', { label: 'Service desk queue', item: ['call', 'calls'], real: 'Real callers',
            reportLabel: 'Escalated rather than just refused', dropLegend: true });
        if (every(['push'])) return pick('push', { label: 'Sign-in prompts', item: ['prompt', 'prompts'], real: 'Expected sign-ins',
            reportLabel: 'Reported rather than just denied', dropLegend: true });
        if (every(['call', 'push'])) return pick('callPush', { label: 'Service desk queue', item: ['item', 'items'], real: 'Real callers',
            reportLabel: 'Escalated or reported rather than just refused', dropLegend: true });
        if (every(['voicemail'])) return pick('voicemail', { label: 'Voicemail', item: ['voicemail', 'voicemails'], real: 'Real voicemails',
            reportLabel: 'Reported rather than just deleted', dropLegend: true });
        if (every(['page'])) {
            // E20: a page queue may hold Wi-Fi network lists (page.state "wifiList"). Name the queue
            // for what is in it so the brief and title don't call networks "pages".
            const isWifi = (m) => kindOf(m) === 'page' && isObj(m.page) && m.page.state === 'wifiList';
            if (this.messages.every(isWifi)) {
                return pick('page', { label: 'Wi-Fi networks', item: ['network', 'networks'], real: 'Safe networks',
                    reportLabel: 'Reported rather than just deleted', dropLegend: false });
            }
            if (this.messages.some(isWifi)) {
                return pick('page', { label: 'Pages and networks', item: ['item', 'items'], real: 'Safe ones',
                    reportLabel: 'Reported rather than just deleted', dropLegend: false });
            }
            return pick('page', { label: 'Pages to check', item: ['page', 'pages'], real: 'Real pages',
                reportLabel: 'Reported rather than just deleted', dropLegend: false });
        }
        if (every(['sms', 'qr'])) return pick('sms', { label: 'Messages', item: ['message', 'messages'], real: 'Real messages',
            reportLabel: 'Reported rather than just deleted', dropLegend: false });
        return pick('other', { label: 'Messages to check', item: ['message', 'messages'], real: 'Real messages',
            reportLabel: 'Reported rather than just deleted', dropLegend: false });
    }

    /**
     * The noun for the overlay title and region label. A set may name it with `set.title`; otherwise
     * it follows the kinds present (the queue label), so a set of pages or Wi-Fi lists is not called
     * "Inbox check". An email or email-mixed set still defaults to "Inbox check".
     */
    _headerNoun() {
        return (isStr(this.set?.title) && this.set.title) ? this.set.title : this._queueInfo().label;
    }

    /**
     * m-10: re-resolve each message's truth against the live globals and the answers so far
     * (truthWhen, see resolveTruth). The authored truth is kept on the record, so a re-run starts
     * from it. A message with no truthWhen is left alone.
     */
    _refreshTruth() {
        for (const m of this.messages) {
            if (!Array.isArray(m.truthWhen)) continue;
            if (!m._truth0) m._truth0 = m.truth;
            m.truth = resolveTruth({ truth: m._truth0, truthWhen: m.truthWhen }, this.globals, this.answers);
        }
    }

    _renderBrief() {
        this._briefShown = true;
        const panel = this.briefEl;
        panel.textContent = '';
        this._briefCue?.destroy();
        this._briefPanelCue?.destroy();
        // The text has its own box so a short screen can scroll it beside Start (CSS; no box elsewhere).
        const p = el('div', 'tri-brief-body');
        p.tabIndex = 0; // keys can scroll it
        const n = this.messages.length;
        const info = this._queueInfo();
        // A pre/post/training round keeps its assessment label; otherwise the queue's own label.
        const stageLabel = ['pre', 'post', 'training'].includes(this.stage) ? STAGE_LABEL[this.stage] : null;
        const label = stageLabel || info.label;
        p.appendChild(el('h3', 'tri-brief-title', `${label}: ${plural(n, info.item[0], info.item[1])}`));
        if (typeof this.set.brief === 'string' && this.set.brief) p.appendChild(el('p', 'tri-brief-text', this.set.brief));

        // The email verdict legend is dropped on a call/prompt/voicemail queue (Cut C/D5): those
        // kinds show their own action buttons during the sort; under the hint layer the brief's
        // own "On a call:" / "On a sign-in prompt:" lines explain them, since their hints start hidden.
        // m-6: set.compactBrief drops the verdict legend, the call/prompt lines and the score line,
        // leaving the set's own brief plus the short engine notes. The hint layer still defines each
        // button after a wrong lock or a pause, so nothing is lost.
        const compact = this.set.compactBrief === true;
        if (!info.dropLegend && !compact) {
            const dl = el('dl', 'tri-brief-buttons');
            const verdicts = ['trust', 'report', 'delete', ...(this.verifyEnabled ? ['verify'] : [])];
            for (const v of verdicts) dl.append(el('dt', null, verdictAction(v, this.labels).label), el('dd', null, verdictAction(v, this.labels).hint));
            p.appendChild(dl);
        }
        // Calls and sign-in prompts have their own buttons (05 N10); say so before the round.
        const kinds = new Set(this.messages.map((m) => kindOf(m)));
        for (const [kind, lead] of [['call', 'On a call'], ['push', 'On a sign-in prompt']]) {
            if (compact || !kinds.has(kind)) continue;
            const shown = actionsFor(kind, this.verifyEnabled, this.labels);
            p.appendChild(el('p', `tri-brief-kind tri-brief-${kind}`,
                `${lead}: ${shown.map((a) => `${a.label} (${a.hint.replace(/\.$/, '').toLowerCase()})`).join('; ')}.`));
        }

        if (kinds.has('choice')) {
            p.appendChild(el('p', 'tri-brief-kind tri-brief-choice', choiceText('brief', this.labels)));
        }

        // A check with a pass mark says so before Start (compact or not): the result step's "Below
        // the pass mark" must not be the first the learner hears of it.
        const isCheck = ['pre', 'post'].includes(this.stage);
        const passMark = isCheck ? this.passPercent : 0;
        const passLine = passMark > 0
            ? `You need ${passMark}% to pass this check. If you fall short, you can try again from the course page while the check is open to you.` : '';
        // With no pass mark a pre/post check is completion-scored (finishing it is what counts; the
        // breakdown is formative feedback). Either way the "right call is most of the score" weighting
        // belongs to a scored round (a training round or an episode's defend phase), not the checks.
        if (compact) {
            // no weighting line: the Result step explains it
            if (passLine) p.appendChild(el('p', 'tri-brief-score', passLine));
        } else if (isCheck) {
            // Cyber Aware (MI3): the check is completion-scored, but the item figures shown at the end
            // follow the 60/40 split, so say so when this set really marks every item that way.
            const costs = this.set.scoring?.falseClaimsCost === true;
            let marks = '';
            if (this._checkMarksSplit()) {
                const split = ` Each ${info.item[0]} is marked out of ${FULL_VERDICT_POINTS + FULL_SIGN_POINTS}: ${FULL_VERDICT_POINTS} for the right choice and ${FULL_SIGN_POINTS} for the signs`;
                // Under the switch a Wrong choice earns no signs, a real one included.
                marks = costs
                    ? `${split}. A real one keeps the ${FULL_SIGN_POINTS} if you tick nothing${this._bandsOn() ? ', unless the choice is wrong' : ''}.`
                    : `${split}, which you earn on a scam by ticking the ones you spotted (a real one gets the ${FULL_SIGN_POINTS} anyway).`;
            }
            p.appendChild(el('p', 'tri-brief-score', `${passLine || 'Finishing the check is what counts here.'}${marks}`));
        } else {
            // labels.scoreLine (optional) overrides this, for a set where "flags" collides with the
            // compose meter's "Red flags" (weak-line #5). Absent, the default reads as before.
            p.appendChild(el('p', 'tri-brief-score', isStr(this.labels?.scoreLine)
                ? this.labels.scoreLine
                : `Right call is most of the score; naming the ${this._bandsOn() ? 'signs' : 'flags'} is the rest.`));
        }
        // Where a wrong tick costs marks, any round says so before the first item, compact or not.
        if (this.profile === 'awareness' && this.set.scoring?.falseClaimsCost === true) {
            p.appendChild(el('p', 'tri-brief-score tri-brief-ticks', 'Tick only the signs you can see: each wrong tick costs marks.'));
        }
        // The set's own brief often already says "You'll see how you did at the end"; the engine
        // line then says it once, not twice (P3 N13/N-9). An end-of-round set shows each item
        // marked on the Review step and a short item list on the Result step, so "right and
        // wrong" is true.
        const briefSaysEnd = typeof this.set.brief === 'string' && /\bat the end\b/i.test(this.set.brief);
        const endLine = "You'll see what you got right and wrong at the end.";
        const noun = info.item[0];
        let when;
        // "Just to see where you are" isn't true of a check that has a pass mark.
        if (this.stage === 'pre' && !passLine) when = briefSaysEnd ? 'This one is just to see where you are.' : `This one is just to see where you are. ${endLine}`;
        else if (this.feedbackMode === 'end') when = briefSaysEnd ? '' : endLine;
        else when = `You'll get feedback after each ${noun}.`;
        if (when) p.appendChild(el('p', 'tri-brief-when', when));
        // The episode trims lock a Trust at once, with no tick step (D227 A3), so a set's "then
        // tick what you noticed" holds for the other answers only. Say so before the round.
        if (this.episodeTrims) {
            const trustWords = [...new Set(this.messages.filter((m) => kindOf(m) !== 'choice').map((m) => {
                const k = kindOf(m);
                return actionsFor(isNonEmail(m) ? k : 'email', this.verifyEnabled, this.labels).find((a) => a.verdict === 'trust')?.label;
            }).filter(Boolean))];
            if (trustWords.length) {
                p.appendChild(el('p', 'tri-brief-trust', `${trustWords.join(' or ')} locks your answer straight away. The other answers ask what you noticed.`));
            }
        }
        // F12: closing or reloading mid-round restarts it from the top (only the result is
        // ever saved), so say so here rather than leave a student puzzled by a reset.
        // Batch 11 item 8: a launcher that saves each verdict (params.onProgress) resumes instead.
        const recorded = this.params?.answersRecorded === true;
        p.appendChild(el('p', 'tri-brief-restart se-notice', typeof this.params?.onProgress === 'function'
            ? `Your answers are ${recorded ? 'recorded and ' : ''}saved as you go, so a reload picks up where you left off.`
            : `${recorded ? 'Your answers are recorded. ' : ''}Closing or reloading before the end restarts this round from the first ${setNounOf(this.messages)[0]}.`));
        // Nothing sent yet (reason 'no-sent-record') is no fault, so a first-time player hears nothing of it.
        if (this.skipped.some((x) => x.reason !== 'no-sent-record')) {
            p.appendChild(el('p', 'tri-brief-note', 'One or more of your own messages could not be replayed, so this round is shorter.'));
        }

        const start = el('button', 'tri-start minigame-button', 'Start');
        start.type = 'button';
        if (!n) { start.disabled = true; }
        this.addEventListener(start, 'click', () => this._start());
        panel.append(p, start);
        this._briefCue = attachMoreBelowCue(p);
        // Taller screens scroll the whole brief: mark it when it runs over (any size, laptops too).
        this._briefPanelCue = attachMoreBelowCue(panel, { anySize: true });
    }

    _start() {
        this._showStep('sort');
    }

    // ── 2 Sort ───────────────────────────────────────────────────────────────

    _renderSort() {
        const done = this.answers.size;
        this.progressEl.textContent = `${done} of ${this.messages.length} sorted`;
        this._renderTeamTally(false);
        this.reader.render();
    }

    /** aw6: phish answered Report or Verify so far (a call's Escalate is Report, Ring back Verify). */
    teamProtectedCount() {
        // batch-12 item 2: a set whose badge says only "reported" (not "stopped" / "reported or
        // checked") can opt out of counting a Verify, so the number matches the word (E12 F4, E16
        // B3). Default true → report and verify both count, byte-identical with the default badge
        // and its "reported or checked by another route" (or "checked first") hover text.
        const countChecked = this.labels?.teamBadgeCountsChecked !== false;
        let n = 0;
        for (const m of this.messages) {
            const a = this.answers.get(m.id);
            if (!a || kindOf(m) === 'choice' || m.truth?.isPhish !== true) continue;
            if (a.verdict === 'report' || (countChecked && a.verdict === 'verify')) n += 1;
        }
        return n;
    }

    _renderTeamTally(pop) {
        if (!this.teamEl) return;
        const n = this.teamProtectedCount();
        this.teamEl.textContent = '';
        // aw-ux2: set.labels.teamBadge ({n}) and set.labels.teamBadgeTitle override the wording for
        // sets whose reported items are not all phish; unset keeps the phish wording.
        const own = this.labels;
        // The default badge counts checks as well as reports, so "stopped for the team" is not true of a
        // check (it kept the learner safe, not the team). Under the correction it reads plainly; the
        // pinned shells (neither flag) keep the old words byte-for-byte.
        const defaultBadge = (this.checkedFirst || this.plainTeamLine)
            ? `Phish reported or checked: ${n}` : `Phish stopped for the team: ${n}`;
        const badge = typeof own?.teamBadge === 'string' && own.teamBadge.trim()
            ? own.teamBadge.replace(/\{n\}/g, String(n)) : defaultBadge;
        // 04-3: no green tick beside a zero, which read as praise after a miss.
        if (n > 0) this.teamEl.append(icon('mark-tick'));
        this.teamEl.append(el('span', 'aw-team-tally-text', badge));
        this.teamEl.title = typeof own?.teamBadgeTitle === 'string' && own.teamBadgeTitle.trim()
            ? own.teamBadgeTitle : (this.checkedFirst ? 'Phish you reported or checked first this round' : 'Phish you reported or checked by another route this round');
        this.teamEl.classList.remove('aw-team-pop');
        if (pop) {
            void this.teamEl.offsetWidth; // restart the animation
            this.teamEl.classList.add('aw-team-pop');
        }
    }

    _onOpen(rec) {
        // The "Verdict locked" line is about the message just sorted; opening another must not leave it
        // reading as that message's verdict (lab R18 F-d).
        if (this._live && this._live !== this._lockedLine(rec.id)) this._announce('');
        // A pending verdict (the "What made you say that?" sheet) belongs to the message it was
        // chosen on. Opening another message clears it, so a lock never lands on a message the
        // player is not looking at (D254 R5 M1). The verdict is not kept: they choose again.
        if (this.sheet && this.sheet.messageId !== rec.id) this._closeSheet(false);
        rec.read = true;
        this.openedAt.set(rec.id, Date.now());
        this._startHintTimer(rec);
        // A text thread opens at its newest message, once the reader has drawn it and reset the scroll.
        queueMicrotask(() => this._showNewestInThread(rec.id));
        // The workstation resume (triage-starter.js) keeps the open message, so a reload lands on it.
        if (typeof this.params?.onOpenMessage === 'function') {
            try { this.params.onOpenMessage(rec.id); } catch (e) { /* best-effort */ }
        }
    }

    /**
     * "More below" on the reading pane, the box that scrolls at every size. Unanswered, it sits on
     * top of the pinned answer row. The size watch catches content that grows with no new node (a
     * hint or hidden line shown).
     */
    _watchPaneCue(pane, box) {
        this._dropPaneCue();
        const footer = box.classList.contains('tri-actions-open') ? box : null;
        this._paneCue = attachMoreBelowCue(pane, { anySize: true, footer, hiddenBelow: () => this._paneHidden(pane) });
        if (typeof ResizeObserver !== 'function') return;
        this._paneSizes = new ResizeObserver(() => this._paneCue?.update());
        for (const child of pane.children) if (child !== this._paneCue.cue) this._paneSizes.observe(child);
    }

    _dropPaneCue() {
        this._paneSizes?.disconnect();
        this._paneSizes = null;
        this._paneCue?.destroy();
        this._paneCue = null;
    }

    /**
     * How far the reading pane's lowest text or control ends below what can be seen (the answer row's
     * top, or the pane's inner foot). Padding, borders, card frames and the blank a line box leaves
     * under its letters do not count. null: no layout.
     */
    _paneHidden(pane) {
        const view = pane.getBoundingClientRect();
        if (!view.height) return null;
        const row = pane.querySelector('.tri-actions-open');
        const foot = row ? row.getBoundingClientRect().top : view.top + pane.clientTop + pane.clientHeight;
        const pen = document.createElement('canvas').getContext?.('2d');
        let low = null;
        for (const node of pane.querySelectorAll('*')) {
            if (row?.contains(node) || node.classList.contains('scroll-cue')) continue;
            const whole = node.matches('a, button, input, select, textarea, img, svg, video, canvas, [role="img"], .tri-qr');
            if (!whole && ![...node.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
            if (node.checkVisibility && !node.checkVisibility()) continue; // inside a closed <details>
            const r = node.getBoundingClientRect();
            if (!r.width || !r.height) continue;
            const cs = whole ? null : window.getComputedStyle(node);
            let bottom = r.bottom - (parseFloat(cs?.paddingBottom) || 0) - (parseFloat(cs?.borderBottomWidth) || 0);
            const ink = whole ? null : this._lettersBottom(node, cs, pen);
            if (ink !== null) {
                bottom = Math.min(bottom, ink);
                // any letter under the foot shows the label: add back the cue's 2 px of end slack
                if (bottom - foot > 0.5) bottom += 2;
            }
            if (low === null || bottom > low) low = bottom;
        }
        return low === null ? null : low - foot;
    }

    /** Where the lowest letter of an element's own text is drawn, descenders included. null: can't tell. */
    _lettersBottom(node, cs, pen) {
        if (!pen) return null;
        pen.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const range = document.createRange();
        let low = null;
        for (const child of node.childNodes) {
            if (child.nodeType !== 3 || !child.textContent.trim()) continue;
            range.selectNodeContents(child);
            const box = range.getBoundingClientRect?.(); // the font's ascent to descent, last line
            const text = cs.textTransform === 'uppercase' ? child.textContent.toUpperCase() : child.textContent;
            const m = pen.measureText(text);
            const ink = box?.height ? box.bottom - m.fontBoundingBoxDescent + m.actualBoundingBoxDescent : NaN;
            if (Number.isNaN(ink)) return null;
            if (low === null || ink > low) low = ink;
        }
        return low;
    }

    /** Scroll just far enough to show the newest text of a thread, or its start if it is too tall. */
    _showNewestInThread(id) {
        const pane = this.reader?.readPane;
        if (!pane || this.reader.selectedId !== id) return;
        const bubbles = pane.querySelectorAll('.tri-sms-thread .tri-sms-bubble');
        if (bubbles.length < 2) return; // a single message opens at the top
        const newest = bubbles[bubbles.length - 1].getBoundingClientRect();
        const view = pane.getBoundingClientRect();
        const pinned = pane.querySelector('.tri-actions-open');
        let foot = pinned?.getBoundingClientRect().top;
        if (!pinned) {
            // answered: the label sits inside the pane's border and padding, over its own height
            const cs = window.getComputedStyle(pane);
            foot = view.bottom - (parseFloat(cs.borderBottomWidth) || 0) - (parseFloat(cs.paddingBottom) || 0)
                - (this._paneCue?.cue?.offsetHeight || 0);
        }
        const by = Math.min(newest.bottom - foot, newest.top - view.top - 8);
        if (by > 0) pane.scrollTop += by;
    }

    _headerPanel(rec) {
        const mode = this.set.headerPanel;
        if (mode === 'off') return el('p', 'tri-header-off', 'Header details are not part of this round.');
        // The details are on screen for this message, so its header tells can now be ticked (F7).
        if (rec?.id) this.headerSeen.add(rec.id);
        return buildHeaderPanel(rec, this.view, {
            glossary: this.set.glossary || 'closed',
            onToggleGlossary: () => { this.view.glossaryOpen = !this.view.glossaryOpen; this._rerender('[data-glossary="toggle"]'); },
            onToggleExplain: (mech) => {
                this.view.explain = this.view.explain === mech ? null : mech;
                this._rerender(`[data-explain="${mech}"]`);
            }
        }, { plain: this.profile === 'awareness' || this.awarenessSkin });
    }

    /** Rebuild the reading pane and return focus to the control the player just used. */
    _rerender(focusSelector) {
        this.reader.render();
        if (focusSelector) this.reader.readPane.querySelector?.(focusSelector)?.focus?.();
    }

    _afterBody(rec, pane) {
        // ENG-06: an email that carries a white-text "note for AI assistants" line shows a
        // "show hidden text" reveal on its surface, in any step. Guarded by rec.hiddenText, so
        // every other email card (every mission and the lab) is unchanged.
        if (!isNonEmail(rec)) {
            const reveal = emailHiddenReveal(rec);
            if (reveal) pane.appendChild(reveal);
        }
        if (this.step !== 'sort') return;
        const ans = this.answers.get(rec.id);
        const box = el('div', 'tri-actions');
        if (!ans && kindOf(rec) === 'choice') {
            // ENG-09a: one decision, so the card's own options replace the verdict row. Each option
            // is scored as the built verdict it maps to, with no "What made you say that?" sheet
            // (a choice card authors no flags). The verdict is not on the button: a colour or icon
            // would give the right option away.
            const group = el('div', 'tri-verdicts tri-choice-options');
            group.setAttribute('role', 'group');
            group.setAttribute('aria-label', choiceText('group', this.labels));
            for (const o of choiceOptions(rec)) {
                const btn = el('button', 'tri-choice-option minigame-button');
                btn.type = 'button';
                btn.dataset.action = o.id;
                btn.dataset.verdict = o.verdict;
                btn.appendChild(el('span', 'tri-choice-label', o.label));
                this.addEventListener(btn, 'click', () => this._pickChoice(rec, o));
                group.appendChild(btn);
            }
            box.appendChild(group);
        } else if (!ans) {
            box.classList.add('tri-actions-open');
            // Phone group 8: a short screen drops the hint lines only where the brief already
            // said what each of these buttons means (CSS, max-height: 500px).
            if (this._briefExplainsActions(kindOf(rec))) box.classList.add('tri-actions-briefed');
            // Phone group 9: the link's address line sits at the top of this pinned row. In the pane
            // below the message it was drawn behind the row, so a tapped link seemed to do nothing.
            if (this.reader?.linkStatus) box.appendChild(this.reader.linkStatus);
            const showHint = this._hintsShownFor(rec.id);
            const group = el('div', 'tri-verdicts');
            group.setAttribute('role', 'group');
            group.setAttribute('aria-label', 'Your verdict');
            // Email and most kinds: Trust, Report, Delete (and Verify). A call or a push has its
            // own actions, each scored through one of those verdict rows (05 N10).
            const actions = actionsFor(kindOf(rec), this.verifyEnabled, this.labels);
            // Cyber Aware: a tick, warning or cross beside a renamed button ("Go the trusted way")
            // would judge the answer before the learner has, so a renamed row has no icons at all.
            const standard = actionsFor(kindOf(rec), this.verifyEnabled);
            const plain = this.profile === 'awareness' && actions.some((a, i) => a.label !== standard[i].label);
            for (const a of actions) {
                const v = a.verdict;
                const reportSkin = this.awarenessSkin && v === 'report' ? ' aw-report-btn' : '';
                const btn = el('button', `tri-verdict minigame-button verdict-${v}${reportSkin}${plain ? ' tri-verdict-plain' : ''}`);
                btn.type = 'button';
                btn.dataset.verdict = v;
                btn.dataset.action = a.id;
                const hintEl = el('span', 'tri-verdict-hint', a.hint);
                if (!plain) btn.append(icon(VERDICT_ICON[v]));
                btn.append(el('span', 'tri-verdict-word', a.label), hintEl);
                if (this.hintPolicy.mode !== 'always') {
                    // The hint layer: a stable accessible name, and the line as the description only while shown.
                    btn.setAttribute('aria-label', a.label);
                    hintEl.id = `tri-vh-${++this._hintRenders}-${a.id}`;
                    if (showHint) btn.setAttribute('aria-describedby', hintEl.id); else hintEl.hidden = true;
                }
                // D227 A3: under the episode trims a Trust / Let in locks at once, with no
                // "What made you say that?" sheet (the sheet still opens for every other verdict).
                btn.addEventListener('click', () => (this.episodeTrims && v === 'trust'
                    ? this._lockSheetless(rec, v, a.id) : this._openSheet(rec, v, a.id)));
                group.appendChild(btn);
            }
            box.appendChild(group);
        } else {
            // The report's positive beat plays once, on the render right after the report was locked.
            const isReport = this.awarenessSkin && ans.verdict === 'report' && kindOf(rec) !== 'choice';
            const win = isReport && this._reportWin === rec.id;
            if (this.feedbackMode === 'immediate') {
                // F-E19-3: in immediate mode the review card's verdict line is the single
                // confirmation. The separate "Your verdict: … Locked in." lock line and the
                // standalone thanks line are dropped (three near-identical lines → one); the card
                // verdict line carries the report-win pop and thanks beat via the same classes.
                const card = this._card(rec);
                if (isReport) {
                    const vEl = card.querySelector?.('.tri-card-verdict');
                    if (vEl) {
                        vEl.classList.add('aw-report-thanks');
                        if (win) { vEl.classList.add('aw-report-win'); this._reportWin = null; }
                    }
                }
                box.appendChild(card);
                box.appendChild(this._nextButton(rec));
            } else {
                // End mode keeps the lock line: there is no review card during the sort, so this is
                // the only confirmation until the Review step. No tick: it would read as "correct".
                const lock = el('p', 'tri-locked');
                lock.append(el('span', null, `Your verdict: ${this._actionLabel(rec, ans)}. Locked in.`));
                box.appendChild(lock);
                if (isReport) {
                    const thanks = el('p', `aw-report-thanks${win ? ' aw-report-win' : ''}`, REPORT_THANKS_END);
                    if (win) {
                        lock.classList.add('aw-report-win');
                        this._reportWin = null;
                    }
                    box.appendChild(thanks);
                }
                // The last verdict moves straight to Review, so there is no button once all are sorted
                // (a finished round reopened on Sort lists them only).
                if (this._nextUnanswered(rec.id)) box.appendChild(this._nextButton(rec));
            }
        }
        pane.appendChild(box);
        this._watchPin(box.classList.contains('tri-actions-open') ? box : null);
        this._watchPaneCue(pane, box);
    }

    /** The button under a sorted message: on to the next unsorted one, or the result. */
    _nextButton(rec) {
        const next = el('button', 'tri-next minigame-button');
        next.type = 'button';
        const nextRec = this._nextUnanswered(rec.id);
        // labels.next (batch-5 F-E10-8 / F-E12-6) overrides the "Next message" button; the
        // default follows the queue's item noun ("Next call", "Next visitor"), so a non-email
        // set no longer reads "Next message". Unchanged for an email set (noun 'message').
        next.textContent = nextRec
            ? (isStr(this.labels?.next) ? this.labels.next : `Next ${this._queueInfo().item[0]}`)
            : 'See result';
        next.addEventListener('click', () => {
            if (nextRec) this.reader.select(nextRec.id);
            else this._finishSort();
        });
        return next;
    }

    _nextUnanswered(afterId) {
        // E11 B2 finding 6: "Next" goes to the first unsorted message in list order, not forward-
        // and-wrap from the item just answered. A learner who answered an item out of order (for
        // example opening a later email before a call sitting near the top) would otherwise strand
        // the earlier unsorted item — the DC Rowley call went unread until it was the only one
        // left. In a straight top-to-bottom run this is the same next item as before. afterId is
        // already answered by the time this is called, so it is never the one returned.
        void afterId;
        return this.messages.find((m) => !this.answers.has(m.id)) || null;
    }

    // ── the "What made you say that?" sheet ────────────────────────────────────

    /** The awareness round hides header tells until this message's header details are open (F7). */
    _hideHeaderTells(rec) {
        if (!(this.profile === 'awareness' || this.awarenessSkin)) return false;
        if (isNonEmail(rec)) return false;
        const mode = this.set.headerPanel;
        if (mode === 'open') return false;
        return mode === 'off' || !this.headerSeen.has(rec.id);
    }

    _chipIds(rec) {
        // The awareness round lists the set's own tells and the kind's channel tells before the generic
        // email ones (E8 F4); set.chipOrder "default" keeps the old order.
        const relevantFirst = this.set.chipOrder === 'relevantFirst' || (this.awarenessSkin && this.set.chipOrder !== 'default');
        return chipIdsFor(this.set, kindOf(rec), rec, { hideHeaderTells: this._hideHeaderTells(rec), relevantFirst });
    }

    /** The word for what the player did: the call or push action's label, else the verdict's. */
    _actionLabel(rec, ans) {
        if (!ans) return '';
        if (kindOf(rec) === 'choice') return choiceOptionFor(rec, ans.action, ans.verdict)?.label || '';
        return actionById(isNonEmail(rec) ? kindOf(rec) : 'email', ans.action, ans.verdict, this.labels).label;
    }

    _openSheet(rec, verdict, action = verdict) {
        if (this.sheet || this.answers.has(rec.id)) return;
        const ids = this._chipIds(rec);
        const backdrop = el('div', 'tri-sheet-backdrop');
        const sheet = el('div', 'tri-sheet');
        sheet.setAttribute('role', 'dialog');
        sheet.setAttribute('aria-modal', 'true');
        sheet.setAttribute('aria-labelledby', 'tri-sheet-title');
        sheet.appendChild(Object.assign(el('h3', 'tri-sheet-title', 'What made you say that?'), { id: 'tri-sheet-title' }));
        sheet.appendChild(el('p', 'tri-sheet-chosen', `You chose: ${this._actionLabel(rec, { verdict, action })}. Tick anything you noticed.`));

        // A div group, not a fieldset: a fieldset will not reliably clip its own scroll area, and
        // the tick list must scroll above the Confirm/Back bar (lab R16 N8).
        const fs = el('div', 'tri-chips');
        fs.setAttribute('role', 'group');
        fs.setAttribute('aria-label', 'What made you say that?');
        const inputs = new Map();
        const addChip = (id) => {
            const label = el('label', `tri-chip${id === NONE_ID ? ' tri-chip-none' : ''}`);
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.value = id;
            input.dataset.chip = id;
            label.append(input, el('span', 'tri-chip-label', chipLabel(this.set, id)));
            fs.appendChild(label);
            inputs.set(id, input);
        };
        ids.forEach(addChip);
        // "Nothing looks wrong" sits below the scrolling list so it is always in view.
        addChip(NONE_ID);
        const noneLabel = fs.querySelector('.tri-chip-none');
        if (noneLabel) noneLabel.remove();
        if (this._hideHeaderTells(rec) && this.set.headerPanel !== 'off') {
            fs.appendChild(el('p', 'tri-chip-header-note',
                "Header checks are under 'Show details'. Go back and open them to tick a header tell."));
        }
        for (const [id, input] of inputs) {
            this.addEventListener(input, 'change', () => {
                if (!input.checked) return;
                for (const [other, o] of inputs) {
                    if (other !== id && ((id === NONE_ID) || other === NONE_ID)) o.checked = false;
                }
            });
        }
        sheet.appendChild(fs);
        // Shown by _fitSheet only when the list is longer than its box. A pointer shortcut: the
        // keyboard and screen readers walk the ticks themselves, so it stays out of their way.
        const more = el('button', 'tri-chips-more');
        more.type = 'button';
        more.tabIndex = -1;
        more.hidden = true;
        more.setAttribute('aria-hidden', 'true');
        this.addEventListener(more, 'mousedown', (e) => e.preventDefault());   // leave focus on the list
        this.addEventListener(more, 'click', () => this._scrollPaneTo(fs, fs.scrollTop + Math.max(44, fs.clientHeight - 44)));
        this.addEventListener(fs, 'scroll', () => this._markMoreChips());
        sheet.appendChild(more);
        if (noneLabel) sheet.appendChild(noneLabel);

        const bar = el('div', 'tri-sheet-bar');
        const confirm = el('button', 'tri-confirm minigame-button', 'Confirm');
        confirm.type = 'button';
        const cancel = el('button', 'tri-cancel minigame-button', 'Back');
        cancel.type = 'button';
        this.addEventListener(confirm, 'click', () => this._confirmSheet());
        this.addEventListener(cancel, 'click', () => this._closeSheet(true));
        bar.append(confirm, cancel);
        sheet.appendChild(bar);
        backdrop.appendChild(sheet);

        this.root.appendChild(backdrop);
        this.stageEl.inert = true;
        this.sheet = { messageId: rec.id, verdict, action, el: backdrop, sheetEl: sheet, chipsEl: fs, moreEl: more, bar, inputs, returnFocus: document.activeElement, prompted: false };
        this._popSheet = this.pushLayer(() => this._closeSheet(true), 'chip-sheet');
        this._watchSheet(backdrop);
        inputs.values().next().value?.focus?.();
    }

    /** Fit the reasons list now, when the frame changes size, and once the pixel font has loaded. */
    _watchSheet(backdrop) {
        this._fitSheet();
        const refit = () => { if (this.sheet?.el === backdrop) this._fitSheet(); };
        if (typeof ResizeObserver === 'function') {
            this._sheetObserver = new ResizeObserver(refit);
            this._sheetObserver.observe(backdrop);
            // A late font swap changes the rows, not the frame.
            for (const row of this.sheet?.chipsEl?.children || []) this._sheetObserver.observe(row);
        }
        try { document.fonts?.ready?.then?.(refit); } catch (e) { /* the first fit stands */ }
    }

    /**
     * When the reasons do not all fit, end the list half way down a row and show how many are still
     * below, so a list that scrolls never looks finished (ca01 at 390x844 hid the last two).
     */
    _fitSheet() {
        const { chipsEl: list, moreEl: more } = this.sheet || {};
        if (!list?.style || !more) return;
        const top = list.scrollTop;
        list.style.maxHeight = '';
        more.hidden = true;
        // Up to 4px over is only a row's border and padding. A header note that runs over is not marked.
        const rows = this._chipRows(list);
        if (rowsBelow(rows, list.clientHeight + 2)) {
            more.hidden = false;
            const cut = halfRowCut(rows, list.clientHeight);
            if (cut) list.style.maxHeight = `${cut}px`;
        }
        list.scrollTop = top;
        this._markMoreChips();
    }

    /** Each reason's top and bottom in the list's own scroll coordinates (not the header note). */
    _chipRows(list) {
        const base = list.getBoundingClientRect().top - list.scrollTop;
        return [...list.children].filter((c) => c.classList.contains('tri-chip')).map((c) => {
            const r = c.getBoundingClientRect();
            return { top: r.top - base, bottom: r.bottom - base };
        });
    }

    _markMoreChips() {
        const { chipsEl: list, moreEl: more } = this.sheet || {};
        if (!list || !more || more.hidden) return;
        const n = rowsBelow(this._chipRows(list), list.scrollTop + list.clientHeight);
        more.classList.toggle('tri-chips-more-done', n === 0);
        if (n) more.textContent = `\u25BC ${n} more below`;
    }

    _closeSheet(restoreFocus) {
        const s = this.sheet;
        if (!s) return;
        this._sheetObserver?.disconnect?.();
        this._sheetObserver = null;
        if (this._popSheet) { this._popSheet(); this._popSheet = null; }
        s.el.remove?.();
        this.sheet = null;
        if (this.stageEl) this.stageEl.inert = false;
        // preventScroll: focusing a button on the pinned row scrolled the pane to its foot (scroll-padding)
        if (restoreFocus) s.returnFocus?.focus?.({ preventScroll: true });
    }

    _confirmSheet() {
        const s = this.sheet;
        if (!s) return;
        const flags = [...s.inputs.entries()].filter(([id, i]) => i.checked && id !== NONE_ID).map(([id]) => id);
        const opened = this.openedAt.get(s.messageId);
        const ms = Number.isFinite(opened) ? Math.max(0, Date.now() - opened) : 0;
        const answer = { id: s.messageId, verdict: s.verdict, flags, ms };
        if (s.action && s.action !== s.verdict) answer.action = s.action;
        // E8 F11: Confirm is allowed with nothing ticked (naming a flag is never required), but mark
        // it so the immediate review card can nudge the learner to tick next time. Choosing
        // "Nothing looks wrong" is a deliberate answer and is not nudged.
        const choseNone = !!s.inputs.get(NONE_ID)?.checked;
        // E11 B2 finding 7: the first Confirm with nothing ticked and no "Nothing looks wrong"
        // shows a gentle prompt on the sheet instead of locking; a second Confirm locks. Only when
        // there is something worth ticking (a chip other than "Nothing looks wrong").
        // batch-13 item 6 (owner decision): on by default for every set; `confirmPrompt: false`
        // on a set turns it off (one Confirm locks, as before).
        const hasTickableChip = [...s.inputs.keys()].some((id) => id !== NONE_ID);
        if (this._confirmPromptOn() && hasTickableChip && !flags.length && !choseNone && !s.prompted) {
            s.prompted = true;
            this._showSheetPrompt(s);
            return;
        }
        if (!flags.length && !choseNone) answer.unflagged = true;
        // E17 B2 finding 4: "Nothing looks wrong" is an answer, not silence, so the result screen
        // must not then say the learner "didn't tick anything you noticed".
        if (choseNone) answer.none = true;
        this._lockAnswer(s.messageId, answer);
    }

    /** Show the gentle "tick something or confirm again" prompt inside the open sheet (item 7). */
    _showSheetPrompt(s) {
        if (!s?.sheetEl) return;
        let note = s.sheetEl.querySelector('.tri-sheet-prompt');
        if (!note) {
            note = el('p', 'tri-sheet-prompt');
            note.setAttribute('role', 'status');
            note.setAttribute('aria-live', 'polite');
            if (s.bar && s.bar.parentNode === s.sheetEl) s.sheetEl.insertBefore(note, s.bar);
            else s.sheetEl.appendChild(note);
        }
        note.textContent = this._confirmPromptLine();
        this._fitSheet();
        try { note.focus?.(); } catch (e) { /* focus is a nicety */ }
    }

    /**
     * The one-line nudge shown on the review card when Confirm was pressed with nothing ticked
     * (E8 F11); overridable via set.sheetNudge. E13 B2 finding 9 / E16 B1: the verdict is already
     * locked and only "Next" is offered by the time this shows, so the line is retrospective
     * ("next time") and never asks the learner to "Confirm again", an action that is no longer
     * possible.
     */
    _nudgeLine() {
        return isStr(this.set?.sheetNudge) ? this.set.sheetNudge
            : 'Next time, tick what made you decide.';
    }

    /** batch-13 item 6: the no-ticks prompt is on unless the set says `confirmPrompt: false`. */
    _confirmPromptOn() {
        return this.set?.confirmPrompt !== false;
    }

    /**
     * The gentle one-off prompt shown on the flag sheet when Confirm is pressed with nothing
     * ticked (E11 B2 finding 7). On by default (batch 13); `confirmPrompt: false` turns it off.
     * set.confirmPrompt may be a string (the prompt wording) or true / absent (the default
     * wording); naming a flag is never required, so a second Confirm always locks.
     */
    _confirmPromptLine() {
        const own = this.set?.confirmPrompt;
        if (isStr(own) && own.trim()) return own;
        // batch-12 item 17 (E15 C3 D2): the prompt shows in the open sheet before the verdict locks,
        // so Next is not yet offered; "Confirm again to move on" read as a required second step.
        // Say plainly that ticking is optional and a second Confirm locks the answer as it is.
        return 'Nothing ticked. Tick what you noticed, or press Confirm again to lock your answer as it is.';
    }

    /**
     * D227 A3: a Trust under the episode trims, locked with no sheet and no ticks. On a genuine item
     * naming tells never changes the score; on a risky one the tell points are 0 (nothing was
     * named) and the card lists the tells as "What gave them away:", not "Missed:".
     */
    _lockSheetless(rec, verdict, action = verdict) {
        if (this.sheet || this.answers.has(rec.id)) return;
        const opened = this.openedAt.get(rec.id);
        const ms = Number.isFinite(opened) ? Math.max(0, Date.now() - opened) : 0;
        const answer = { id: rec.id, verdict, flags: [], ms, sheetless: true };
        if (action && action !== verdict) answer.action = action;
        this._lockAnswer(rec.id, answer);
    }

    /** A choice card's option is the whole answer: no flags, no sheet (ENG-09a). */
    _pickChoice(rec, option) {
        if (this.sheet || this.answers.has(rec.id)) return;
        const opened = this.openedAt.get(rec.id);
        const ms = Number.isFinite(opened) ? Math.max(0, Date.now() - opened) : 0;
        this._lockAnswer(rec.id, { id: rec.id, verdict: option.verdict, flags: [], ms, action: option.id });
    }

    /** Record an answer, close the sheet if one is open, and move the round on. */
    _lockAnswer(messageId, answer) {
        const teamBefore = this.teamEl ? this.teamProtectedCount() : 0;
        this._cancelHintTimer();
        this.answers.set(messageId, answer);
        this._refreshTruth();
        const answered = this.messages.find((m) => m.id === messageId);
        if (this.awarenessSkin && answer.verdict === 'report' && kindOf(answered) !== 'choice') {
            this._reportWin = messageId;
            // The report sting (11 §4.3, §8): a short positive sound with the pop animation.
            try { window.soundManager?.play?.('ui_confirm'); } catch (e) { /* sound is optional */ }
        }
        this._closeSheet(false);
        this._dropResumeNotice();
        const rec = this.messages.find((m) => m.id === messageId);
        this._announce(this._lockedLine(rec.id));
        this.progressEl.textContent = `${this.answers.size} of ${this.messages.length} sorted`;
        // item 8 (opt-in): hand the launcher each locked verdict so a reload mid-round can resume.
        // Only when the launcher wired params.onProgress (the episode runner); best-effort.
        if (typeof this.params?.onProgress === 'function') {
            try { this.params.onProgress([...this.answers.values()], this.set?.id); } catch (e) { /* save is best-effort */ }
        }

        if (this.answers.size >= this.messages.length) {
            if (this.feedbackMode === 'end') { this._showStep('review'); return; }
            // immediate: the last message's review card stays, with "See result".
        }
        this.reader.render();
        // E17 B2 finding 10: update the live "team kept safe" tally only after the review card is
        // drawn, so the counter never ticks up (revealing the answer was right) before the feedback
        // for the just-answered item is on screen to read.
        if (this.teamEl) this._renderTeamTally(this.teamProtectedCount() > teamBefore);
        const focus = this.reader.readPane.querySelector?.('.tri-card-title') || this.reader.readPane.querySelector?.('.tri-next');
        if (focus) { focus.tabIndex = focus.tabIndex < 0 ? -1 : focus.tabIndex; focus.focus?.({ preventScroll: true }); }
        else this.reader.readPane.querySelector?.('.tri-next')?.focus?.({ preventScroll: true });
        this._scrollToFeedback();
    }

    /**
     * After Confirm, scroll the reading pane the least that shows the feedback card and Next (the
     * verdict line goes to the top only when the card is taller than the pane). Instant when the player
     * prefers reduced motion.
     */
    _scrollToFeedback() {
        const pane = this.reader?.readPane;
        // Immediate mode drops the .tri-locked line (F-E19-3), so fall back to the review card's
        // verdict line, which is now the single confirmation.
        const target = pane?.querySelector?.('.tri-locked') || pane?.querySelector?.('.tri-card-verdict');
        if (!target || typeof target.getBoundingClientRect !== 'function') return;
        // CA-4: scroll the least that shows the whole card and Next; only a card taller than the
        // pane puts its verdict line at the top.
        const card = pane.querySelector('.tri-review-card') || target;
        const end = pane.querySelector('.tri-next') || card;
        const pr = pane.getBoundingClientRect();
        const top = feedbackScrollTop({
            scrollTop: pane.scrollTop, paneTop: pr.top, paneHeight: pane.clientHeight,
            startTop: card.getBoundingClientRect().top, endBottom: end.getBoundingClientRect().bottom,
            verdictTop: target.getBoundingClientRect().top,
            // an open ring-back question (call callback block) stays in reach, but only when the
            // verdict was verify: for any other verdict the block is an optional look, and the verdict
            // line is worth more than it
            ...this._openQuestionRect(pane)
        });
        this._scrollPaneTo(pane, top);
    }

    /** Scroll the reading pane to `top`; instant when the player prefers reduced motion. */
    _scrollPaneTo(pane, top) {
        if (top === pane.scrollTop) return;
        let reduce = false;
        try { reduce = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* default */ }
        if (typeof pane.scrollTo === 'function') pane.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
        else pane.scrollTop = top;
    }

    /** Rect numbers of the callback block when its answer is a "verify" verdict, else {}. */
    _openQuestionRect(pane) {
        const cb = pane?.querySelector?.('.tri-callback');
        if (!cb || typeof cb.getBoundingClientRect !== 'function') return {};
        if (this.answers.get(cb.dataset?.callback)?.verdict !== 'verify') return {};
        const r = cb.getBoundingClientRect();
        return { actionTop: r.top, actionBottom: r.bottom };
    }

    /**
     * After a ring ends the callback block has grown downward (ring-out line, answer, note, summary,
     * maybe a second button). Scroll the least that shows its bottom, or Next when no options remain,
     * without passing the top of the row just rung (`optId`), else the block's own top, so the new
     * answer is read from its first line. Instant under reduced motion.
     */
    _scrollToCallbackEnd(recId, optId) {
        const pane = this.reader?.readPane;
        const cb = pane?.querySelector?.(`.tri-callback[data-callback="${recId}"]`);
        if (!pane || !cb || typeof cb.getBoundingClientRect !== 'function') return;
        const more = !!cb.querySelector('.tri-callback-btn');
        const next = more ? null : pane.querySelector('.tri-next');
        const pr = pane.getBoundingClientRect();
        const cr = cb.getBoundingClientRect();
        const row = optId == null ? null : [...(cb.querySelectorAll?.('.tri-callback-ring') || [])].find((el) => el.dataset?.option === String(optId));
        const rowTop = row && typeof row.getBoundingClientRect === 'function' ? row.getBoundingClientRect().top : cr.top;
        const top = revealScrollTop({
            scrollTop: pane.scrollTop, paneTop: pr.top, paneHeight: pane.clientHeight,
            bottom: next ? next.getBoundingClientRect().bottom : cr.bottom, top: rowTop
        });
        this._scrollPaneTo(pane, top);
    }

    // ── review cards ───────────────────────────────────────────────────────────

    /**
     * MI3: this check marks every item 60 for the choice and 40 for the signs: the awareness
     * profile, no choice cards, no authored verdict points per kind and no tells credited by the
     * verdict. Any of those and the split is not stated. A cost for wrong ticks keeps the split (the
     * brief words the signs differently). Per-message
     * verdictPoints keep the split only on a genuine item where each one gives the full 60 (one more
     * right choice) or marks a check Safe.
     */
    _checkMarksSplit() {
        if (this.profile !== 'awareness' || !this.messages.length) return false;
        const sc = isObj(this.set?.scoring) ? this.set.scoring : {};
        if (isObj(sc.kindPoints) || (Array.isArray(sc.tellsCreditedByVerdict) && sc.tellsCreditedByVerdict.length)) return false;
        return this.messages.every((m) => kindOf(m) !== 'choice'
            && (!isObj(m?.truth?.verdictPoints)
                || (m.truth.isPhish !== true && Object.entries(m.truth.verdictPoints).every(([v, p]) => p === FULL_VERDICT_POINTS
                    || (v === 'verify' && genuineCheckSafe(m, { verdict: 'verify' }, sc))))));
    }

    _scoreOne(rec) {
        const ans = this.answers.get(rec.id);
        if (!ans) return null;
        return scoreTriage({ messages: [rec], answers: [ans], profile: this.profile, scoring: this.set?.scoring, caughtVerdicts: this.set?.outcome?.messageCaughtVerdicts }).perMessage[0];
    }

    _verdictLine(rec, verdict, ans = null) {
        const phish = rec.truth.isPhish === true;
        const aware = this.profile === 'awareness';
        const bands = this._bandsOn();
        // Under the switch a Ring back whose first number was the caller's own is Safe (rule 5), so its
        // line says so, over an item's own verifyLine that praises the check.
        const rungGiven = bands && rangCallersOwnFirst(rec, ans && ans.verdict === verdict ? ans : null, this.set?.scoring);
        if (rungGiven) return kindVerdictLine('call', phish, 'verify', true);
        // A set may override the per-verdict feedback line (F-E10-2) so a relabelled verdict does
        // not leak the engine word; a per-item truth.reportLine / verifyLine still wins (below).
        const fb = verdictFeedbackOverride(this.labels, verdict, phish);
        const kind = kindOf(rec);
        // batch-6 (item over set, C5): an item's own feedback line always wins, for every kind.
        // A per-item reportLine / verifyLine, or a kindLine that says what a genuine-but-report
        // item really was, beats both the set's labels.verdictFeedback and the kind's built line.
        if (phish) {
            if (verdict === 'report' && isStr(rec.truth.reportLine)) return rec.truth.reportLine;
            if (verdict === 'verify' && isStr(rec.truth.verifyLine)) return rec.truth.verifyLine;
            // ca08: "Deleting protects you" is untrue for a sign that someone is already in the account,
            // so such an item says what deleting does and what to do next.
            if (verdict === 'delete' && isStr(rec.truth.deleteLine)) return rec.truth.deleteLine;
            if (verdict === 'trust' && isStr(rec.truth.kindLine)) return `Not this time. ${rec.truth.kindLine}`;
        } else {
            // E12 C4: a genuine item's own trustLine / deleteLine must also win before the call and
            // push kinds' set override below, or a call set with labels.verdictFeedback never shows them.
            // E8 m2 (ca08 R1205): a genuine item that is right to report or check (a colleague's data
            // slip, where the generic "a report costs a little time" line reads as over-caution) may
            // carry its own reportLine / verifyLine, winning the same way, for every kind.
            if (verdict === 'report' && isStr(rec.truth.reportLine)) return rec.truth.reportLine;
            if (verdict === 'verify' && isStr(rec.truth.verifyLine)) return rec.truth.verifyLine;
            if (verdict === 'trust' && isStr(rec.truth.trustLine)) return rec.truth.trustLine;
            if (verdict === 'delete' && isStr(rec.truth.deleteLine)) return rec.truth.deleteLine;
        }
        // The call and push kinds carry their own built lines (phone wording: "ring back on the
        // number you hold"); a set that relabels them for another setting (E12's reception desk)
        // overrides them through the same labels.verdictFeedback (batch-5 E12 follow-up, 844177620).
        const own = (fb && (kind === 'call' || kind === 'push')) ? fb : kindVerdictLine(kind, phish, verdict, false, bands);
        if (own) return own;
        if (phish) {
            // truth.kindLine (optional) says what this item really was, for a genuine message the
            // learner should still report, where "This one was a phish" would be false.
            const what = isStr(rec.truth.kindLine) ? rec.truth.kindLine : 'This one was a phish.';
            // The item's own reportLine/verifyLine/kindLine were handled above; here only the set
            // override (fb) and the generic defaults remain.
            const verify = `Checking first is a sound habit. ${what}`;
            // Under the switch a Delete the item scores 0 (rule 8) is Wrong, so the built "Safe" line would contradict it.
            if (bands && aware && !fb && verdict === 'delete' && this._answerPoints(rec, { verdict }) <= 0) return CHOICE_BAND_LINES.phishDeleteWrong;
            return {
                report: fb || 'Right call: reported. A report warns everyone else.',
                delete: fb || 'Safe, but not reported. Deleting protects you; reporting warns everyone else.',
                trust: fb || `Not this time. ${what}`,
                verify: fb || verify
            }[verdict];
        }
        // E13 F-10 (item over set): a per-item truth.trustLine is the genuine-trust line for this
        // one item, so an episode need not bend the set-wide labels.verdictFeedback.trust.real to
        // praise every genuine item the same way. It wins over the set override (fb) and the default.
        if (verdict === 'trust' && isStr(rec.truth.trustLine)) return rec.truth.trustLine;
        // batch-12 item 8: the same per-item win for a genuine item turned away / deleted
        // (truth.deleteLine), so an episode can word the "that one was real" line for the thing it
        // actually was — a colleague, not a "visitor" (E12 B3 F5) — without bending the set default.
        if (verdict === 'delete' && isStr(rec.truth.deleteLine)) return rec.truth.deleteLine;
        if (bands && !fb && aware) {
            // Under the switch the genuine lines follow the mark: a Report is keyed on its points
            // (Safe below 60, Right at 60 where the item says so), a Delete is Wrong.
            if (verdict === 'report') {
                return this._answerPoints(rec, ans && ans.verdict === verdict ? ans : { verdict }) >= FULL_VERDICT_POINTS
                    ? CHOICE_BAND_LINES.genuineReportRight : CHOICE_BAND_LINES.genuineReportSafe;
            }
            if (verdict === 'delete') return CHOICE_BAND_LINES.genuineDelete;
            if (genuineCheckSafe(rec, { verdict }, this.set?.scoring)) return CHOICE_BAND_LINES.genuineVerifySafe;
        }
        return fb || {
            trust: 'Right call. This one was real.',
            report: aware
                ? `Reported, which is safe, though a genuine ${itemNounOf(rec)} costs a colleague a little time to check. For next time, here is why this one was fine.`
                : "That one was real. Reporting when you're unsure is safe, but it costs a colleague a little time. Here's what to check next time.",
            // F-E13-3: the right call named for a deleted real item is Trust or Verify, so the line
            // no longer recommends reporting (which contradicted it); it names the cost of binning
            // real mail instead. A set override (labels.verdictFeedback.delete.real) still wins.
            delete: aware
                ? 'That one was real. Deleting real mail can lose it, and the work it needed waits.'
                : 'That one was real. Deleting real work loses it; if you are unsure, report it.',
            verify: 'Checking first is fine. This one was real.'
        }[verdict];
    }

    /**
     * The verdict line, plus the "The right call was ..." sentence when the verdict fell short.
     * batch-13 item 3 (E17 C4 D2): an authored line (a per-item deleteLine, or the set's
     * labels.verdictFeedback) that already names the right call is not followed by the built one,
     * which read "... was the right call here. The right call was Trust or Verify."
     */
    _verdictWithRightCall(rec, verdict, tone, ans = null) {
        const line = this._verdictLine(rec, verdict, ans) || '';
        // Under the switch a Safe answer on a threat (no cross now) still names the right call, as the
        // same answer did when it was painted wrong; a Safe ring-back already says what to ring.
        const safeThreat = this._bandsOn() && tone === 'acceptable' && rec.truth.isPhish === true
            && !rangCallersOwnFirst(rec, ans && ans.verdict === verdict ? ans : null, this.set?.scoring);
        if ((tone !== 'wrong' && !safeThreat) || /\bright call\b/i.test(line)) return line;
        return line + this._rightCallLine(rec);
    }

    /**
     * The sentence that names the right call, added to a card whose verdict fell short: the actions
     * that earn full verdict marks on this item, in this set's own words, at most two.
     */
    _rightCallLine(rec) {
        // truth.rightCall (opt-in): the whole sentence, in the item's own words (e.g. for a genuine
        // colleague where "Trust or Verify" reads wrong). Replaces the built " The right call was ...".
        if (typeof rec.truth?.rightCall === 'string' && rec.truth.rightCall.trim()) return ` ${rec.truth.rightCall.trim()}`;
        const phish = rec.truth.isPhish === true;
        const kind = kindOf(rec);
        const override = verdictPointsOverride(rec.truth, kind, this.set?.scoring, phish);
        const full = actionsFor(kind, this.verifyEnabled, this.labels)
            .filter((a) => verdictPoints(this.profile, phish, a.verdict, kind, override) >= FULL_VERDICT_POINTS);
        const order = phish ? ['report', 'verify'] : ['trust', 'verify', 'report'];
        const rank = (a) => { const i = order.indexOf(a.verdict); return i < 0 ? 99 : i; };
        const sorted = [...full].sort((a, b) => rank(a) - rank(b));
        const names = [...new Set(sorted.map((a) => a.label))].slice(0, 2);
        if (!names.length) return '';
        return ` The right call was ${names.join(' or ')}.`;
    }

    /** Right means full verdict marks under the set's profile, the same rule the result grid uses. */
    _isRight(rec, verdict) {
        const kind = kindOf(rec);
        return verdictPoints(this.profile, rec.truth.isPhish === true, verdict, kind,
            verdictPointsOverride(rec.truth, kind, this.set?.scoring, rec.truth.isPhish === true)) >= FULL_VERDICT_POINTS;
    }

    /**
     * How the review card paints a verdict. Report on real mail is not a failure:
     * the line says reporting is never wrong, and under awareness that call is
     * full marks (05). A danger-coloured cross would contradict the sentence.
     */
    _verdictTone(rec, verdict, ans = null) {
        if (this._bandsOn()) {
            // THE SWITCH: the tone is the answer's band (Right tick, Safe no mark, Wrong cross), from
            // the same points as the mark, ring-back rule included. A genuine Report the item scores
            // at 60 is Right; at 40 it is Safe.
            const band = answerBand(rec, ans && ans.verdict === verdict ? ans : { verdict }, this.profile, this.set?.scoring);
            if (band) return band === 'right' ? 'right' : band === 'safe' ? 'acceptable' : 'wrong';
        }
        if (rec.truth.isPhish !== true && verdict === 'report') return 'acceptable';
        return this._isRight(rec, verdict) ? 'right' : 'wrong';
    }

    /** Whether this set marks by the choice bands (scoring.choiceBands, awareness profile only). */
    _bandsOn() {
        return this.profile === 'awareness' && choiceBandsOn(this.set?.scoring);
    }

    /**
     * Under the switch, the results line for genuine items answered Report in the Safe band:
     * "You reported 3 real messages. That's safe, but each one takes a colleague's time." Null when
     * there are none, without the switch, or when the genuine summary below prints its cost line (which
     * makes the same point). The noun is the reported items' own (_reportedNoun).
     */
    _realReportsLine() {
        if (!this._bandsOn()) return null;
        const reported = this.messages.filter((m) => {
            const ans = this.answers.get(m.id);
            return ans && ans.verdict === 'report' && m?.truth?.isPhish !== true && kindOf(m) !== 'choice'
                && answerBand(m, ans, this.profile, this.set?.scoring) === 'safe';
        });
        const n = reported.length;
        if (!n || this._summaryShowsCost() || this._summaryCountsReports()) return null;
        const [one, many] = this._reportedNoun(reported);
        return n === 1
            ? `You reported a real ${one}. That's safe, but it takes a colleague's time to check.`
            : `You reported ${n} real ${many}. That's safe, but each one takes a colleague's time.`;
    }

    /** [one, many] for the reported items: their one kind's noun, "items" when the kinds differ. */
    _reportedNoun(recs) {
        const nounOf = (m) => ({ call: ['call', 'calls'], push: ['sign-in prompt', 'sign-in prompts'], sms: ['text', 'texts'],
            voicemail: ['voicemail', 'voicemails'], qr: ['QR notice', 'QR notices'] })[kindOf(m)] || setNounOf([m]);
        const nouns = new Map(recs.map((m) => [nounOf(m)[0], nounOf(m)]));
        if (nouns.size !== 1) return ['item', 'items'];
        const own = isStr(this.labels?.itemNoun) && this.labels.itemNoun.trim() ? this.labels.itemNoun.trim() : null;
        return own && !recs.some((m) => kindOf(m) === 'push') ? [own, `${own}s`] : [...nouns.values()][0];
    }

    /** Whether the result screen's genuine summary prints a cost line (_genuineSummary). */
    _summaryShowsCost() {
        if (this.params.debriefFollows === true) return false;
        const genuine = this._genuineFeedback();
        return !!(genuine && genuineFeedbackText(genuine, { detail: false, strings: this.set?.genuineCopy, checkedFirst: this.checkedFirst })?.cost);
    }

    /** Whether the result screen's genuine summary already says a real item was reported (_genuineSummary). */
    _summaryCountsReports() {
        if (this.feedbackMode === 'end') return false;
        const genuine = this._genuineFeedback();
        const text = genuine && genuineFeedbackText(genuine, { detail: false, strings: this.set?.genuineCopy, checkedFirst: this.checkedFirst });
        return /just in case/.test(text?.flaggedLead || '');
    }

    /**
     * Under the switch, the ticks on a truth.fairToNotice reason that are not scored signs: the
     * scorer leaves them out (neither right nor wrong), so they are not in falseClaims, but the
     * learner who ticked one still sees its "Fair to notice:" line. Empty without the switch, where
     * they are false claims and already listed.
     */
    _fairTicks(rec, ans) {
        if (!this._bandsOn() || !Array.isArray(ans?.flags)) return [];
        const authored = new Set(Array.isArray(rec?.truth?.flags) ? rec.truth.flags : []);
        return [...new Set(ans.flags)].filter((f) => !authored.has(f) && fairToNoticeOf(rec.truth, f));
    }

    /** The choice points of one answer, ring-back rule included (triage-scoring.js answerVerdictPoints). */
    _answerPoints(rec, ans) {
        try { return answerVerdictPoints(rec, ans, this.profile, this.set?.scoring); } catch (e) { return 0; }
    }

    /**
     * Cyber Aware: a genuine item the learner reported was safe to check, but it was still taken for
     * a trick, so it carries no tick (and no cross). Display only: the marks are not touched.
     */
    _plainTone(tone) {
        return tone === 'acceptable' && this.profile === 'awareness';
    }

    /** A card's title: the subject, led by the sender for a non-email kind (two calls both read "Incoming call"). */
    _cardTitle(rec) {
        // A subject cut short with trailing dots (a text's body preview) loses the three dots (P7-7) and
        // ends on one ellipsis character, so the title does not just stop mid-sentence.
        const subject = String(rec.subject || '(no subject)').replace(/\s*(?:\.{3,}|\u2026)\s*$/, '\u2026');
        const who = rec.from?.name || rec.from?.address || '';
        return isNonEmail(rec) && who && who !== subject ? `${who} · ${subject}` : subject;
    }

    /** The card's verdict line: tone, tick or cross, and the line. Redrawn after a ring under the switch. */
    _cardVerdict(rec, ans) {
        const isChoice = kindOf(rec) === 'choice';
        const tone = this._verdictTone(rec, ans.verdict, ans);
        const verdict = el('p', `tri-card-verdict ${tone}`);
        if (!this._plainTone(tone)) verdict.appendChild(icon(tone === 'wrong' ? 'mark-cross' : 'mark-tick'));
        const choiceKey = this._bandsOn() ? (tone === 'acceptable' ? 'safe' : tone === 'right' ? 'right' : 'none')
            : (this._isRight(rec, ans.verdict) ? 'right' : 'wrong');
        verdict.append(
            el('span', null, `You chose ${this._actionLabel(rec, ans)}. ${isChoice
                ? choiceText(choiceKey, this.labels)
                : this._verdictWithRightCall(rec, ans.verdict, tone, ans)}`));
        return verdict;
    }

    /** One review card (05 step 3): verdict line, caught and missed flags, false flags, what would have happened. */
    _card(rec) {
        const ans = this.answers.get(rec.id);
        const per = this._scoreOne(rec);
        const truth = rec.truth;
        const card = el('article', 'tri-review-card');
        const isChoice = kindOf(rec) === 'choice';
        card.dataset.messageId = rec.id;
        card.dataset.kind = kindOf(rec);
        const title = el('h3', 'tri-card-title', this._cardTitle(rec));
        title.tabIndex = -1;
        card.appendChild(title);

        card.appendChild(this._cardVerdict(rec, ans));
        if (isChoice) return this._choiceCard(card, rec, ans, per);

        // lab3 (opt-in): mark the player's own sends on the flip, so the attack-to-defence mirror
        // lands in the mandatory review and not only in an NPC's optional topic. Shown only when the
        // triage set authors `flagPlayerSent` (a string, or true for a plain default); off elsewhere.
        if (rec.playerSent === true && this.set && this.set.flagPlayerSent) {
            const sentLine = typeof this.set.flagPlayerSent === 'string' ? this.set.flagPlayerSent : 'You sent this one.';
            card.appendChild(el('p', 'tri-player-sent', sentLine));
        }

        const notes = isObj(truth.perFlagNote) ? truth.perFlagNote : {};
        if (truth.isPhish) {
            // One row per tell: an either-tick group is one row, shown under the member the
            // learner ticked (its own note), or under its first member when missed.
            const ul = el('ul', 'tri-flags');
            const units = Array.isArray(per.units) ? per.units : [];
            // F-E9-6: when the verdict itself was right (full marks), an un-ticked tell is not a
            // "Missed:" failure — the player handled the item correctly, they just did not name
            // this sign. Soften those rows to "Also worth noticing:" so a correct call does not
            // read as a mistake. A wrong verdict keeps "Missed:".
            // D227 A3: after a Trust with no sheet the learner was never asked what they noticed,
            // so the rows name the tells neutrally ("What gave them away:"), never "Missed:".
            const softMiss = ans.sheetless === true ? 'gave' : this._isRight(rec, ans.verdict);
            for (const u of units) {
                if (!u.caught) continue;
                ul.appendChild(this._flagRow(rec, u.shown, true, notes[u.shown] || notes[u.note], false, false, u.credited === true));
                const also = Array.isArray(u.also) ? u.also : [];
                this._addSeparateSignRows(ul, rec, u, ans, also.length > 0);
                // A second tick from the same either-tick group: say it is covered, not ignored.
                also.forEach((extra, i) => ul.appendChild(this._alsoTickedRow(rec, extra, u.shown, i === also.length - 1)));
            }
            // m-11: under 'gave' the heading "What gave them away:" is printed once, on the first
            // such row; the rows after it carry the text alone.
            let gaveHeadingShown = false;
            for (const u of units) {
                if (u.caught) continue;
                ul.appendChild(this._flagRow(rec, u.note, false, notes[u.note], softMiss, softMiss === 'gave' && gaveHeadingShown));
                if (softMiss === 'gave') gaveHeadingShown = true;
                this._addSeparateSignRows(ul, rec, u, ans);
            }
            card.appendChild(ul);
        }
        // whyFine sentences already printed on a "Not a flag here" line, so the "why this one was
        // fine" list below does not print the same sentence a second time (P4-5).
        const shownWhy = new Set();
        const claimIds = [...per.falseClaims, ...this._fairTicks(rec, ans)];
        if (claimIds.length) {
            const why = isObj(truth.whyFine) ? truth.whyFine : {};
            const ul = el('ul', 'tri-false-flags');
            for (const id of claimIds) {
                const li = el('li', 'tri-false-flag');
                li.dataset.flag = id;
                // E19 m-5: use a flag-specific reason when the author gave one; otherwise the short
                // generic line. The message's general whyFine.default is no longer pulled onto the
                // false-flag row (it read as "Not a flag here: <chip>. <whole-message explanation>",
                // the chip label and the explanation running together); it stays in the why-fine
                // list below. The chip label and its reason are separate spans so they do not read
                // as one run-on sentence.
                const sign = this.awarenessSkin || this.profile === 'awareness' ? 'warning signs' : 'tells';
                // truth.fairToNotice: a true observation that is not one of the scored signs reads
                // FAIR_TO_NOTICE_LEAD with its own line, which takes the place of any whyFine entry
                // for the same reason (that entry is then not repeated in the list below).
                const fair = fairToNoticeOf(truth, id);
                if (fair) li.classList.add('tri-fair-notice');
                const reason = fair || (isStr(why[id]) ? why[id] : `It wasn't one of this ${itemNounOf(rec)}'s ${sign}.`);
                if (isStr(why[id])) shownWhy.add(String(why[id]).trim());
                if (fair) shownWhy.add(fair.trim());
                li.append(icon('mark-question'), el('span', 'tri-flag-word', fair ? FAIR_TO_NOTICE_LEAD : this._notAFlagLabel()),
                    el('span', 'tri-flag-label', `${chipLabel(this.set, id)}.`),
                    el('span', 'tri-flag-text', reason));
                ul.appendChild(li);
            }
            card.appendChild(ul);
        }
        // E12 B2 finding 14: show "what they were after" only when the verdict let the attacker
        // in. Trust on a phish always does; a Delete / Refuse does only when it did not earn full
        // verdict points (a desk visitor turned away at the full 60 stopped the attacker, so the
        // line would read oddly).
        const attackerIn = ans.verdict === 'trust' || (ans.verdict === 'delete' && per.verdictPoints < FULL_VERDICT_POINTS);
        if (truth.isPhish && attackerIn && truth.ifTrusted) {
            // After Trust it is what the learner let happen; after a safe Delete/Refuse nothing
            // happened, so name it as what the attacker was after (E1-E4 P4-6).
            // truth.ifDeleted is for an item whose ifTrusted says the harm was done (ca07: the money went).
            // Under the switch a Delete in the Wrong band (rule 8: harm already under way) did not stop
            // anything, so the line leads with that, not with what the attacker was after.
            const stillIn = ans.verdict === 'delete' && this._bandsOn() && per.verdictPoints <= 0
                && kindOf(rec) !== 'call' && kindOf(rec) !== 'push';
            const lead = ans.verdict === 'trust' ? 'What would have happened'
                : stillIn ? CHOICE_BAND_LINES.deleteStillIn
                    : (kindOf(rec) === 'call' ? (this.labels?.callAfterLead || 'What this caller was after') : 'What this one was after');
            const said = ans.verdict === 'delete' && isStr(truth.ifDeleted) ? truth.ifDeleted : truth.ifTrusted;
            card.appendChild(el('p', 'tri-if-trusted', `${lead}: ${said}`));
        }
        if (!truth.isPhish) {
            const why = isObj(truth.whyFine) ? truth.whyFine : {};
            let lines = Object.entries(why).filter(([k, v]) => k !== 'default' && typeof v === 'string' && v)
                .map(([, v]) => v);
            if (typeof why.default === 'string' && why.default) lines.push(why.default);
            // Each sentence once: not again after a "Not a flag here" line, and not twice in the list.
            // P5-9: and no sentence twice across lines (a reworded subject still counts).
            lines = dedupeSentences(lines, [...shownWhy]);
            if (lines.length) {
                const ul = el('ul', 'tri-why-fine');
                ul.setAttribute('aria-label', 'Why this one was fine');
                for (const l of lines) ul.appendChild(el('li', null, l));
                card.appendChild(ul);
            }
        }
        if (typeof truth.headerNote === 'string' && truth.headerNote) {
            // Cyber Aware: office staff read "Sender details"; an analyst set keeps "Header note".
            const lead = this.profile === 'awareness' ? 'Sender details' : 'Header note';
            card.appendChild(el('p', 'tri-header-note', `${lead}: ${truth.headerNote}`));
        }
        // batch-12 item 7: a per-item truth.reportReplyByVerdict maps the IT Security reply to the
        // verdict the learner actually took, so the reply no longer describes an action they did not
        // take (a Report reply shown after a Verify, or a genuine item "declined and asked his
        // manager" after a plain Report — E16 B2 D3). When it has a line for this verdict, it is
        // shown for any verdict, not only Report. Absent, the Report-only default below is unchanged.
        const byVerdict = isObj(truth.reportReplyByVerdict) ? truth.reportReplyByVerdict : null;
        const perVerdictReply = byVerdict && isStr(byVerdict[ans.verdict]) ? byVerdict[ans.verdict] : null;
        if (perVerdictReply) {
            card.appendChild(el('p', 'tri-it-reply', `${this._replyFrom()}: ${perVerdictReply}`));
        } else if (ans.verdict === 'report') {
            // batch-8: a per-item truth.reportReply wins; else the set's own reportReply default
            // (set.reportReply), for a non-phishing set where "Confirmed as a phish ... inboxes" is
            // wrong across every reported item; else the built phish wording, unchanged.
            const reply = truth.isPhish
                ? (truth.reportReply || (isStr(this.set?.reportReply) && this.set.reportReply.trim() ? this.set.reportReply
                    : "Thanks. Confirmed as a phish, we've pulled it from the other inboxes."))
                : null;
            if (reply) card.appendChild(el('p', 'tri-it-reply', `${this._replyFrom()}: ${reply}`));
        }
        // E8 F11: the learner confirmed without ticking anything (and did not choose "Nothing looks
        // wrong"), so a one-line nudge invites naming what they noticed next time. Allowed, never
        // blocked; shown only on the immediate review card, only when truly nothing was ticked.
        // F-E12-5 / F-E13-4: only when there was something to tick that would have been scored — a
        // phish with authored tells. On a genuine item (where naming tells never changes the score)
        // or an item with no scorable tells, "tick what made you decide" read oddly under a right
        // answer, so it is suppressed.
        const scorableTells = truth.isPhish === true && Array.isArray(per.units) && per.units.length > 0;
        if (ans.unflagged === true && scorableTells) card.appendChild(el('p', 'tri-card-nudge', this._nudgeLine()));
        this._callbackBlock(card, rec, ans);
        // A score figure: hidden with the host's show_result false, as in the episode debrief.
        // Cyber Aware (MI3): a right choice with signs unticked says where the other points went,
        // and a deleted email says Delete earns half the choice marks (this card only, not the debrief).
        if (this.showResult) card.appendChild(this._cardScore(rec, per));
        return card;
    }

    /** The card's score figure (shown only with showResult). Redrawn after a ring under the switch. */
    _cardScore(rec, per) {
        return el('p', 'tri-card-score', messageScoreLine(this.labels, per.score,
            { per, kind: kindOf(rec), profile: this.profile, scoring: this.set?.scoring, explainDelete: true, fairTicks: fairTickCount(rec.truth, per),
                row: this.profile === 'awareness' ? verdictRow(rec.truth, kindOf(rec), this.profile, this.set?.scoring) : null }, itemNounOf(rec)));
    }

    /**
     * Under the switch a ring changes the mark (rule 5: the caller's own number first is Safe), so the
     * card's tone, line and score, and the row badge, are drawn again from the new answer. Off, the
     * ring touches only the callback block, as before.
     */
    _redrawAfterRing(rec) {
        if (!this._bandsOn()) return;
        const ans = this.answers.get(rec.id);
        const card = ans && [...this.container.querySelectorAll('.tri-review-card')].find((c) => c.dataset.messageId === rec.id);
        if (!card) return;
        const oldVerdict = card.querySelector('.tri-card-verdict');
        if (oldVerdict) oldVerdict.replaceWith(this._cardVerdict(rec, ans));
        const oldScore = card.querySelector('.tri-card-score');
        if (oldScore) oldScore.replaceWith(this._cardScore(rec, this._scoreOne(rec)));
        try {
            const list = this.reader?.list;
            const top = list ? list.scrollTop : 0;
            this.reader?._renderList?.();
            if (list) list.scrollTop = top;
        } catch (e) { /* the badge is redrawn on the next pick */ }
    }

    // ── ring-back in a call card (ca03 part B) ───────────────────────────────

    /** The normalised callback block of a call message, cached per message id. */
    _callbackOf(rec) {
        if (kindOf(rec) !== 'call' || !isObj(rec.callback)) return null;
        this._cbCache = this._cbCache || new Map();
        if (!this._cbCache.has(rec.id)) this._cbCache.set(rec.id, normaliseCallback(rec.callback));
        return this._cbCache.get(rec.id);
    }

    /**
     * After the verdict on a call that carries a `callback` block: which number do you ring, the
     * tone, then who answers. Any verdict gets it; a verdict other than Ring back is told this is
     * what the check would have found. State is `ans.rang` (ids rung, in order), saved through
     * params.onProgress, so a reload shows the same rungs again without tone or voice.
     */
    _callbackBlock(card, rec, ans) {
        const cb = this._callbackOf(rec);
        // A reopened result shows only the numbers the learner rang
        if (!cb || (this.stored && !rungIds(this.answers.get(rec.id)).length)) return;
        const wrap = el('div', 'tri-callback');
        wrap.dataset.callback = rec.id;
        wrap.setAttribute('aria-live', 'polite');
        card.appendChild(wrap);
        this._drawCallback(wrap, rec, cb);
    }

    _drawCallback(wrap, rec, cb) {
        const ans = this.answers.get(rec.id);
        if (!ans) return;
        const st = (this._cbState = this._cbState || new Map()).get(rec.id) || {};
        wrap.textContent = '';
        wrap.classList.remove('tri-callback-amber');
        const rung = rungIds(ans);
        const byId = new Map(cb.options.map((o) => [o.id, o]));
        const lead = ans.verdict === 'verify' ? cb.prompt : `What the check would have found. ${cb.prompt}`;
        wrap.appendChild(el('p', 'tri-callback-lead', lead));
        rung.forEach((id, i) => {
            const o = byId.get(id);
            if (!o) return;
            const live = st.ringing === id && i === rung.length - 1;
            const row = el('div', 'tri-callback-ring');
            row.dataset.option = id;
            row.appendChild(el('p', 'tri-callback-dialled', `${o.label}: ${o.number}`));
            if (live) {
                const p = el('p', 'tri-callback-ringing', 'Ringing...');
                p.setAttribute('role', 'status');
                row.appendChild(p);
            } else {
                if (o.ringOut) row.appendChild(el('p', 'tri-callback-ringout', o.ringOut));
                if (o.answer) row.appendChild(el('p', 'tri-callback-answer', `\u201c${o.answer.text}\u201d`));
                if (o.amber) {
                    row.classList.add('tri-callback-amber');
                    wrap.classList.add('tri-callback-amber');
                    row.appendChild(el('p', 'tri-callback-note', o.amber));
                }
            }
            wrap.appendChild(row);
        });
        if (!st.ringing) {
            const sum = ringSummary(cb, ans);
            if (sum) wrap.appendChild(el('p', 'tri-callback-summary', sum));
            const offered = this.stored ? [] : offeredOptions(cb, ans);
            if (offered.length) {
                const group = el('div', 'tri-callback-options');
                group.setAttribute('role', 'group');
                group.setAttribute('aria-label', cb.prompt);
                for (const o of offered) {
                    const b = el('button', 'tri-callback-btn minigame-button');
                    b.type = 'button';
                    b.dataset.option = o.id;
                    b.append(el('span', 'tri-callback-number', o.number), el('span', 'tri-callback-source', o.source || o.label));
                    b.addEventListener('click', () => this._ring(rec, cb, o));
                    group.appendChild(b);
                }
                wrap.appendChild(group);
            }
        }
    }

    _redrawCallback(recId) {
        const rec = this.messages.find((m) => m.id === recId);
        const cb = rec && this._callbackOf(rec);
        const wrap = cb && this.stageEl?.querySelector?.(`.tri-callback[data-callback="${recId}"]`);
        if (wrap) this._drawCallback(wrap, rec, cb);
    }

    /** Tests inject params.callbackDeps { schedule, tone, voice, writeGlobal }. */
    _cbDeps() { return this.params?.callbackDeps || {}; }

    _ring(rec, cb, opt) {
        const ans = this.answers.get(rec.id);
        if (!ans || this._cbState?.get(rec.id)?.ringing) return;
        const first = rungIds(ans).length === 0;
        ans.rang = [...rungIds(ans), opt.id];
        (this._cbState = this._cbState || new Map()).set(rec.id, { ringing: opt.id });
        if (typeof this.params?.onProgress === 'function') {
            try { this.params.onProgress([...this.answers.values()], this.set?.id); } catch (e) { /* save is best-effort */ }
        }
        if (first && opt.firstGlobal) this._cbWriteGlobal(opt.firstGlobal);
        this._redrawCallback(rec.id);
        this._cbStartTone();
        const done = () => {
            this._cbTimer = null;
            this._cbStopTone();
            this._cbState.set(rec.id, {});
            this._redrawCallback(rec.id);
            this._redrawAfterRing(rec);
            this._scrollToCallbackEnd(rec.id, opt.id);
            if (opt.answer?.speaker) this._cbSpeak(opt.answer.speaker, opt.answer.text);
        };
        const schedule = this._cbDeps().schedule || ((fn, ms) => setTimeout(fn, ms));
        this._cbTimer = schedule(done, cb.ringMs);
    }

    async _cbWriteGlobal(name) {
        try {
            const dep = this._cbDeps().writeGlobal;
            if (dep) { dep(name, true, { openChat: false }); return; }
            const mod = await import('../../systems/global-writer.js');
            mod.writeGlobal(name, true, { openChat: false });
        } catch (e) { /* the global is a nicety for Darren's line */ }
    }

    async _cbStartTone() {
        try {
            const dep = this._cbDeps().tone;
            if (dep) { this._cbTone = dep(); return; }
            const mod = await import('../phone-chat/phone-dial.js');
            const tone = mod.startRingback();
            if (this._cbTimer === null || this._cbDestroyed) tone.stop?.(); else this._cbTone = tone;
        } catch (e) { /* the tone is optional */ }
    }

    _cbStopTone() {
        try { this._cbTone?.stop?.(); } catch (e) { /* ignore */ }
        this._cbTone = null;
    }

    async _cbSpeak(speaker, text) {
        try {
            const dep = this._cbDeps().voice;
            if (dep) { dep(speaker, text); return; }
            if (!this._cbVoice) {
                const [v, t] = await Promise.all([import('../phone-chat/phone-call-voice.js'), import('../../systems/tts-manager.js')]);
                if (this._cbDestroyed) return;
                this._cbVoice = new v.PhoneCallVoice(new t.default());
            }
            await this._cbVoice.speak(speaker, text);
        } catch (e) { /* a missing clip only loses the voice */ }
    }

    _stopCallbacks() {
        this._cbDestroyed = true;
        if (this._cbTimer !== null && this._cbTimer !== undefined) { try { clearTimeout(this._cbTimer); } catch (e) { /* ignore */ } }
        this._cbTimer = null;
        this._cbStopTone();
        try { this._cbVoice?.destroy?.(); } catch (e) { /* ignore */ }
        this._cbVoice = null;
    }

    /**
     * The rest of an authored-choice review card (ENG-09a). There are no tells to list: the right
     * pick shows why (truth.reportReply), a wrong one names the better option and what could go
     * wrong (truth.ifTrusted). A real item's whyFine lines still show.
     */
    _choiceCard(card, rec, ans, per) {
        const truth = rec.truth;
        // Under the switch the card follows the band: a Safe pick (67) names the better option but
        // nothing went wrong, so "What could go wrong" is left to a Wrong pick.
        const band = this._bandsOn() ? answerBand(rec, ans, this.profile, this.set?.scoring) : null;
        const right = band ? band === 'right' : this._isRight(rec, ans.verdict);
        if (right && typeof truth.reportReply === 'string' && truth.reportReply) {
            card.appendChild(el('p', 'tri-choice-why', `${choiceText('whyRight', this.labels)}: ${truth.reportReply}`));
        }
        if (!right) {
            const best = choiceOptions(rec).find((o) => o.verdict === truth.correct);
            if (best) card.appendChild(el('p', 'tri-choice-better', `${choiceText('better', this.labels)}: ${best.label}`));
            if (band !== 'safe' && typeof truth.ifTrusted === 'string' && truth.ifTrusted) {
                card.appendChild(el('p', 'tri-if-trusted', `${choiceText('ifWrong', this.labels)}: ${truth.ifTrusted}`));
            }
        }
        if (!truth.isPhish) {
            const why = isObj(truth.whyFine) ? truth.whyFine : {};
            const lines = dedupeSentences(Object.values(why).filter((v) => typeof v === 'string' && v));
            if (lines.length) {
                const ul = el('ul', 'tri-why-fine');
                ul.setAttribute('aria-label', 'Why this one was fine');
                for (const l of lines) ul.appendChild(el('li', null, l));
                card.appendChild(ul);
            }
        }
        // A score figure: hidden with the host's show_result false, as in the episode debrief.
        if (this.showResult) card.appendChild(el('p', 'tri-card-score', messageScoreLine(this.labels, per.score)));
        return card;
    }

    /** The row for a second tick in an either-tick group: acknowledged, covered by the first tick. */
    _alsoTickedRow(rec, id, firstId, last = true) {
        const li = el('li', 'tri-flag caught tri-flag-also');
        li.dataset.flag = id;
        li.append(icon('mark-tick'), el('span', 'tri-flag-word', 'Also ticked:'),
            el('span', 'tri-flag-text', alsoTickedText(this.set, rec.truth, id, firstId, last)));
        return li;
    }

    /**
     * The group's other sign, when the two are different signs and it was not ticked: always "Also
     * worth noticing:", since the one tick was enough. After a Trust with no sign question the row
     * sits under the one "What gave them away:" heading with the rest, and says nothing about ticks,
     * because the learner was never asked for any. Nor does a sign named in truth.alsoNotice, which
     * keeps the row short. A sign the verdict earned adds no row. The "only need one" sentence prints
     * once, on the last row; `saidBelow` leaves it to the "Also ticked:" rows.
     */
    _addSeparateSignRows(ul, rec, u, ans, saidBelow = false) {
        if (u.credited === true) return;
        const gave = ans?.sheetless === true;
        const others = untickedSeparateSigns(rec.truth, u.note, u.shown || u.note, ans?.flags);
        for (const id of others) {
            const li = this._flagRow(rec, id, false, rec.truth.perFlagNote[id], gave ? 'gave' : true, gave);
            li.classList.add('tri-flag-separate');
            if (!gave && !saidBelow && rec.truth.alternativesAreSeparateSigns === true && id === others[others.length - 1]) {
                li.lastChild.textContent = endSentence(li.lastChild.textContent);
                li.lastChild.append(groupSize(rec.truth, id) > 2 ? ' You only need one of these signs.'
                    : ` You only need one of the two: this or '${chipLabel(this.set, u.shown || u.note)}'.`);
            }
            ul.appendChild(li);
        }
    }

    _flagRow(rec, id, caught, note, softMiss = false, headingShown = false, credited = false) {
        // softMiss (F-E9-6): the verdict was right, so an un-ticked tell is "Also worth noticing:",
        // a neutral question mark, not a danger-red "Missed:" cross.
        // softMiss 'gave' (D227 A3): a Trust locked with no sheet, so the tells read "What gave
        // them away:", neutral like the soft row.
        // credited (CA 6B #2): the verdict (Deny and report on a sign-in prompt) credited this sign,
        // but the player did not tick it. It reads neutrally like a soft row rather than "Caught:",
        // which claimed the player named a sign they never ticked. Display only; the mark is unchanged.
        const soft = !caught && !!softMiss;
        const gave = !caught && softMiss === 'gave';
        const neutralCredit = caught && !!credited;
        const li = el('li', `tri-flag ${caught ? 'caught' : 'missed'}${(soft || neutralCredit) ? ' tri-flag-soft' : ''}${gave ? ' tri-flag-gave' : ''}`);
        li.dataset.flag = id;
        const leftOut = caught && this.profile === 'awareness' && leftOutOfCaught(this.set, rec.id, this.answers.get(rec.id)?.verdict);
        const word = neutralCredit ? 'Also worth noticing:' : (caught ? (leftOut ? 'You ticked:' : 'Caught:') : (gave ? (typeof rec.truth?.tellsLabel === 'string' && rec.truth.tellsLabel.trim() ? rec.truth.tellsLabel.trim() : 'What gave them away:') : (soft ? 'Also worth noticing:' : 'Missed:')));
        li.append(icon((soft || neutralCredit) ? 'mark-question' : (caught ? 'mark-tick' : 'mark-cross')));
        // m-11: a row after the first 'gave' row leaves the repeated heading out.
        if (!(gave && headingShown)) li.append(el('span', 'tri-flag-word', word));
        li.append(el('span', 'tri-flag-text', this._flagRowText(rec, id, note)));
        return li;
    }

    /**
     * A tell row's text: the red-flag sentence and the author's note in brackets. D227 A2: under
     * the episode trims, a row with a note prints the chip label and the note instead, because
     * the generic sentence repeats what the label says and every specific detail is in the note.
     * A message's own sentence for the tell (factorStrings.redFlag) is dropped too: in the episode
     * sets it restates the tell's definition (ca12 "Someone followed an authorised person through a
     * secure door"), and the specifics are in the note. A row with no note keeps the sentence.
     */
    _flagRowText(rec, id, note) {
        const sentence = redFlagString(id, rec, this.set);
        if (!note) return sentence;
        if (this.episodeTrims) {
            const trimmed = chipNoteText(this.set, id, note);
            if (trimmed) return trimmed;
        }
        return `${sentence} (${note})`;
    }

    // ── 3 Review (end mode) ────────────────────────────────────────────────────

    _renderReviewList() {
        const p = this.reviewEl;
        p.textContent = '';
        const title = el('h3', 'tri-review-title', `Review: how each ${setNounOf(this.messages)[0]} went`);
        title.tabIndex = -1;
        p.appendChild(title);

        const scored = this.messages.filter((m) => this.answers.has(m.id))
            .map((m, i) => ({ m, i, s: this._scoreOne(m).score }))
            .sort((a, b) => (a.s - b.s) || (a.i - b.i));

        const jump = el('div', 'tri-jump');
        const lab = el('label', null, `Jump to a ${setNounOf(this.messages)[0]}`);
        lab.htmlFor = 'tri-jump-select';
        const sel = el('select', 'tri-jump-select');
        sel.id = 'tri-jump-select';
        for (const { m } of scored) {
            const full = this._cardTitle(m) || m.id;
            const o = el('option', null, full);
            o.value = m.id;
            o.title = full;
            sel.appendChild(o);
        }
        // the box cuts long titles with an ellipsis, so the full one is the hover/long-press title
        const syncJumpTitle = () => { sel.title = sel.selectedOptions?.[0]?.textContent || ''; };
        syncJumpTitle();
        this.addEventListener(sel, 'change', () => {
            syncJumpTitle();
            const card = p.querySelector(`[data-message-id="${sel.value}"]`);
            card?.scrollIntoView?.({ block: 'start' });
            card?.querySelector('.tri-card-title')?.focus?.();
        });
        jump.append(lab, sel);
        p.appendChild(jump);

        const list = el('div', 'tri-cards');
        for (const { m } of scored) list.appendChild(this._card(m));
        p.appendChild(list);

        const next = el('button', 'tri-next minigame-button', 'See result');
        next.type = 'button';
        this.addEventListener(next, 'click', () => this._finishSort());
        p.appendChild(next);
    }

    _finishSort() {
        // D227 A1: a folded round skips its result card; the episode debrief that follows opens
        // with the band headline and the score. The starter's onComplete saves the result.
        if (this.foldResult) {
            // The result card's own save still runs (_notifyResult), and the overlay closes once it
            // settles, as Finish would have.
            const result = this._buildResult();
            this.result = result;
            this.gameResult = result;
            const saving = this._notifyResult(result);
            const done = () => { if (this.gameState?.isActive) this.complete(true); };
            if (saving) saving.then(done, done); else done();
            return;
        }
        this._showStep('result');
    }

    // ── 4 Result ─────────────────────────────────────────────────────────────

    _answerList() {
        return [...this.answers.values()];
    }

    /**
     * The result screen's pointer lines. A lab set (analyst profile, no skin) sends the
     * student to the mail client and the lab sheet; the awareness product (the episode
     * runner's skin, or an awareness-profile set) has neither, so it points at the
     * learner's own inbox and their security team instead.
     */
    _resultCopy(several = false) {
        // `several`: the weakest line names tied skills, so the nudge says "them", not "it".
        const it = several ? 'them' : 'it';
        const copy = this._defaultResultCopy(it);
        // set.resultCopy { weakest, noFlags } replaces either line; {it} in `weakest` becomes it/them.
        const own = isObj(this.set?.resultCopy) ? this.set.resultCopy : {};
        if (typeof own.weakest === 'string' && own.weakest) copy.weakest = own.weakest.split('{it}').join(it);
        if (typeof own.noFlags === 'string' && own.noFlags) copy.noFlags = own.noFlags;
        if (typeof own.noFlagsLead === 'string' && own.noFlagsLead) copy.noFlagsLead = own.noFlagsLead;
        return copy;
    }

    /** The label on a wrongly ticked sign: plain words for Cyber Aware, the analysts' "flag" elsewhere. */
    _notAFlagLabel() {
        return this.awarenessSkin || this.profile === 'awareness' ? 'Not a warning sign here:' : 'Not a flag here:';
    }

    _defaultResultCopy(it) {
        // noFlagsLead (batch-5 E17): the sentence before noFlags, overridable for a non-phishing set
        // where "name any flags" reads wrongly. Default unchanged.
        const noFlagsLead = `You didn't name any flags on these ${setNounOf(this.messages)[1]}, so there's nothing to grade skill by skill.`;
        if (this.awarenessSkin || this.profile === 'awareness') {
            return {
                weakest: this._awarenessWeakestLine(it),
                noFlags: 'Next time, tick what looks off. The review cards show what gave each fake one away.',
                noFlagsLead: `You didn't tick any warning signs on these ${setNounOf(this.messages)[1]}, so there's nothing to show sign by sign.`
            };
        }
        return {
            weakest: `Practise ${it} in the mail client, then look ${it} up in your lab sheet.`,
            noFlags: 'Tick what looks off next time, then check your lab sheet.',
            noFlagsLead
        };
    }

    /** The prefix on the reply after a report: set.reportReplyFrom, else "IT Security". */
    _replyFrom() {
        const from = this.set?.reportReplyFrom;
        return typeof from === 'string' && from ? from : 'IT Security';
    }

    /**
     * The "where to look next" line, worded for the kind of thing this round checked (E5-7): an
     * inbox talks about the next messages at work, a page set about reading the address bar, a
     * call/prompt queue about checking through a channel you trust. All point at the IT/security
     * team. A mixed set falls back to the inbox wording.
     */
    _awarenessWeakestLine(it = 'it') {
        return awarenessWeakestLineFor(this.messages.map((m) => kindOf(m)), it);
    }

    _score() {
        return scoreTriage({
            messages: this.messages, answers: this._answerList(), profile: this.profile,
            bands: this.set.bands, passPercent: this.passPercent, scoring: this.set.scoring,
            caughtVerdicts: this.set.outcome?.messageCaughtVerdicts
        });
    }

    /** The completion result (05 "Completion"), plus the scorer's detail (built by triage-result.js). */
    _buildResult() {
        return buildTriageResult(this._score(), this.answers, {
            setId: this.set.id,
            stage: this.stage,
            profile: this.profile,
            passPercent: this.passPercent,
            total: this.messages.length,
            skipped: this.skipped
        });
    }

    _renderResult() {
        const p = this.resultEl;
        p.textContent = '';
        const stored = this.stored;
        const result = stored ? null : this._buildResult();
        if (!stored) this.result = result;
        const percent = stored ? stored.percent : result.percent;
        const headline = stored ? (stored.headline || bandFor(percent, bandsFor(this.set.bands, this.profile)).headline) : result.headline;
        const reportRate = stored ? stored.reportRate : result.reportRate;

        const title = el('h3', 'tri-result-title', headline);
        title.tabIndex = -1;
        p.appendChild(title);
        // The result percent is hidden when the host turns it off (awareness show_result = false).
        if (this.showResult) {
            const score = el('p', 'tri-score', `${percent}%`);
            score.setAttribute('aria-label', `Score ${percent} percent`);
            p.appendChild(score);
        }
        // Under the switch: how many genuine items were reported at Safe (a Report the item scores
        // as Right is not counted), as one plain line. Not on a reopened result (no live answers).
        const realReports = stored ? null : this._realReportsLine();
        if (realReports) p.appendChild(el('p', 'tri-real-reports', realReports));
        // A check with a pass mark says the mark and which side of it this is. Below: Hacktivity lets the learner retake it from the course page.
        const passMark = this.passPercent;
        if (['pre', 'post'].includes(this.stage) && passMark > 0) {
            p.appendChild(percent < passMark
                ? el('p', 'tri-below-pass', `Below the pass mark of ${passMark}%: you can try again from the course page while the check is open to you.`)
                : el('p', 'tri-passed', `You passed: the pass mark is ${passMark}%.`));
        }

        const nums = el('dl', 'tri-numbers');
        const addNum = (k, v, key) => { const dd = el('dd', null, v); dd.dataset.number = key; nums.append(el('dt', null, k), dd); };
        let appendNums = true;
        if (stored && !this.showResult) {
            // The reopened card's only figure is the report rate (a percentage); with the result
            // hidden there is nothing left to show on it.
            appendNums = false;
        } else if (stored) {
            // batch-8: the reopened result card shares the debrief's reportedPct override
            // (set.resultCopy.reportedPct, {pct} is the percentage), so a non-phishing set reads the
            // same on reopen as it does in the debrief. The debrief's reportRate line (debrief-view.js)
            // reads the same key off the set. Set → one sentence in place of the label/value pair;
            // unset → the default "Reported rather than just deleted" / "N% of the phish", unchanged.
            const reopenTmpl = isObj(this.set?.resultCopy) && isStr(this.set.resultCopy.reportedPct) && this.set.resultCopy.reportedPct.trim()
                ? this.set.resultCopy.reportedPct : null;
            if (reopenTmpl) {
                p.appendChild(el('p', 'tri-reported', reopenTmpl.replace(/\{pct\}/g, String(Math.round(reportRate * 100)))));
                appendNums = false;
            } else {
                addNum('Reported rather than just deleted', `${Math.round(reportRate * 100)}% of the phish`, 'reportRate');
            }
        } else {
            const info = this._queueInfo();
            // A genuine item is handled right when its verdict earned full marks, the same rule
            // the review card uses: Trust, Verify / Ring back, and (under awareness) Report, which
            // is "never wrong" (D4, P3 N-2). Comply on an unchecked genuine caller is not. The
            // noun follows the queue's kind.
            // labels.phishCaughtLabel (optional) overrides the counter label, for a non-phishing set
            // (E17 acceptable-use) where "Phish caught" is wrong; default unchanged (E17-M2).
            // batch-11 item 1: the result-grid count lines can be made to "say what they count"
            // without changing the pinned default strings. `set.resultCopy.caughtBreakdown` true
            // appends the same "(N reported, M deleted...)" split the debrief shows, so a
            // half-credit Delete counted under "Phish caught" is named, not a bare catch (E11 F6,
            // E16 B1). `set.resultCopy.handledRightLabel` overrides the "{real} handled right"
            // label so the genuine-items line is not read against "Phish caught" beside it
            // (E16 F-E16-12, E11 B2 #4); `{real}` expands to the derived real noun. Both default
            // off → every default line is byte-identical.
            const rc = isObj(this.set?.resultCopy) ? this.set.resultCopy : {};
            // Ring-backs to the caller's own number are not called a check (the counts are the same).
            const rung = rangGivenCount(result.answers, this.messages, true);
            const checkedWords = this.checkedFirst ? 'checked first' : 'checked by another route';
            const verifiedWords = !rung ? checkedWords : rung >= result.phishVerified ? 'rung back' : `${checkedWords} or rung back`;
            let caughtValue = `${result.phishCaught} of ${result.phishTotal}`;
            if (rc.caughtBreakdown === true) {
                // batch-12 item 16: relabel the split's verbs for a set that renamed its verdicts.
                const how = caughtHow(result, (id) => kindOf(this.messages.find((m) => m.id === id)),
                    verdictVerbOverride(this.labels), this.checkedFirst, rung);
                const noted = notCaughtText(result, this.set?.scoring, (id) => kindOf(this.messages.find((m) => m.id === id)));
                const apart = this.profile === 'awareness';
                const parts = how.length ? how.join(', ') + (noted && !apart ? `; ${noted}` : '') : (apart ? '' : noted);
                if (parts) caughtValue += ` (${parts})`;
                if (apart && noted) caughtValue += `. ${notCaughtSentence(noted, result.phishCaught)}.`;
            }
            addNum(isStr(this.labels?.phishCaughtLabel) ? this.labels.phishCaughtLabel : 'Phish caught',
                caughtValue, 'phishCaught');
            // A phish checked by another route (Verify, Ring back) was caught, not missed: say so
            // on the same line, so "1 of 4" beside two correct Ring backs is not read as a miss (N7).
            addNum(info.reportLabel, `${result.reportCount} of ${result.phishTotal}` +
                (result.phishVerified ? `, and ${result.phishVerified} more ${verifiedWords}` : ''), 'reported');
            const handledRightLabel = isStr(rc.handledRightLabel) && rc.handledRightLabel.trim()
                ? rc.handledRightLabel.split('{real}').join(info.real) : `${info.real} handled right`;
            // A check that scores Safe on a real item is not a slip: name it beside the count, as the
            // report line does for phish checked by another route.
            const safeChecks = this.profile !== 'awareness' ? 0 : (result.answers || []).filter((a) =>
                genuineCheckSafe(this.messages.find((m) => m.id === a.id), a, this.set?.scoring)).length;
            addNum(handledRightLabel, `${result.realHandledRight} of ${result.realTotal}` +
                (safeChecks ? `, and ${safeChecks} more safely checked` : ''), 'realTrusted');
            if (this.profile === 'analyst') addNum('False alarms', String(result.falseAlarms), 'falseAlarms');
            // E11 m4: this row sits beside "reported ... and N more checked by another route", which
            // counts phish checked (phishVerified). Count the same thing here so the two agree; a
            // Verify on a genuine item is a "handled right", not a phish caught by another route.
            if (this.verifyEnabled && result.phishVerified) addNum(verifiedWords[0].toUpperCase() + verifiedWords.slice(1), String(result.phishVerified), 'verify');
        }
        if (appendNums) p.appendChild(nums);

        if (!stored && result.criticalMisses?.length) {
            // When every critical miss carries its own truth.missLabel (a genuine item that should
            // still be reported), the line does not claim an attacker was let in.
            const labels = Array.isArray(result.criticalLabels) ? result.criticalLabels : [];
            const allLabelled = labels.length === result.criticalMisses.length && labels.every((l) => isStr(l));
            // Name the item(s) that actually cost the points, so the line is not read against a
            // correct Trust on a genuine item listed below it (F-E15-1). criticalMisses are message ids.
            const missItems = result.criticalMisses
                .map((id) => this.messages.find((m) => m.id === id))
                .filter(Boolean)
                .map((m) => shortTitle(m) || this._cardTitle(m));
            const nameLine = missItems.length
                ? ` ${missItems.length === 1 ? 'The item was' : 'The items were'} ${missItems.map((t) => `'${t}'`).join(missItems.length === 2 ? ' and ' : ', ')}.`
                : '';
            // batch-8: the "let an attacker straight in" lead is overridable (set.resultCopy.criticalLead)
            // for a non-phishing set where no attacker is let in (an acceptable-use or data-handling
            // miss); default unchanged. The allLabelled branch already reads without "attacker".
            const criticalLead = (isObj(this.set?.resultCopy) && isStr(this.set.resultCopy.criticalLead) && this.set.resultCopy.criticalLead.trim())
                ? this.set.resultCopy.criticalLead : 'let an attacker straight in';
            // P4-batch10: name the points actually taken off. With the default penalty (15) and no
            // cap the per-miss wording is unchanged; with an authored cap or a custom per-miss rate
            // the line reads the real total instead ("took 30 points off the round"), so "each" never
            // overstates a capped round.
            // The points clause names a score figure, so it is dropped when the result is hidden
            // (owner decision): the lead and the item names stay, the points off do not.
            const per = Number.isFinite(result.criticalPenaltyPer) ? result.criticalPenaltyPer : CRITICAL_PENALTY;
            const off = Number.isFinite(result.criticalPenalty) ? result.criticalPenalty : per * result.criticalMisses.length;
            const penaltyLine = !this.showResult ? ''
                : (result.criticalPenaltyCapped || per !== CRITICAL_PENALTY)
                ? `That took ${off} points off the round, on top of the item itself.`
                : `That costs ${per} points off the round${result.criticalMisses.length === 1 ? "" : " each"}, on top of the item itself.`;
            p.appendChild(el('p', 'tri-critical',
                `${result.criticalMisses.length === 1 ? 'One answer' : `${result.criticalMisses.length} answers`} ${allLabelled ? 'missed something that needed reporting' : criticalLead} ` +
                `(${criticalWhat(result.criticalKinds, labels, this.set?.criticalWhat) || "approving a sign-in you didn't start, or doing what an impostor asked on a call"}).` + nameLine +
                (penaltyLine ? ` ${penaltyLine}` : '')));
            // E11 B2 finding 8: when those penalties floored the round at 0, say the score stops
            // there, so "0%" beside a right answer does not read as unexplained. Overridable via
            // set.resultCopy.clampedNote (''/absent keeps the default; shown only when clamped).
            // The clamped note names the "0%" score, so it is dropped when the result is hidden.
            if (this.showResult && result.clamped && percent === 0) {
                const own = isObj(this.set?.resultCopy) ? this.set.resultCopy.clampedNote : undefined;
                const note = own === '' ? '' : (isStr(own) && own.trim() ? own
                    : 'The round score stops at 0%, so the points taken off do not show below it.');
                if (note) p.appendChild(el('p', 'tri-clamped', note));
            }
        }
        // The genuine items (FUN_DECISIONS disc_visible): which real ones the learner trusted, what
        // made each flagged one safe and why both halves matter. End-of-round feedback puts the
        // "what made it safe" lines under the item list; immediate feedback names the items only,
        // because each card already said why.
        const genuine = stored ? null : this._genuineFeedback();
        if (!stored && this.feedbackMode === 'end') p.appendChild(this._itemList(genuine));
        const genuineBox = genuine ? this._genuineSummary(genuine) : null;
        if (genuineBox) p.appendChild(genuineBox);
        // Opt-in (lab R20 F20-1): name the phish that were trusted, beside the real ones above.
        if (!stored && this.set?.missedPhishLine === true) {
            const line = missedPhishText(result.answers, this.messages, (m) => shortTitle(m) || this._cardTitle(m),
                this.awarenessSkin ? 'awareness' : this.profile);
            if (line) p.appendChild(el('p', 'tri-missed-phish', line));
        }

        if (!stored) {
            const entries = Object.entries(result.perFactor);
            if (entries.length) {
                // The per-factor "caught 0 of N" breakdown and the "Weakest skill" pointer
                // only make sense once the student has ticked at least one flag. When they
                // named none, the skill-by-skill lines read as if they tried and failed every
                // skill (lab R5 J10 / R6 triage card), so hide the whole breakdown and print
                // only the "nothing to grade" line. Any flag ticked shows up as a catch
                // (flagRecall) or a false claim (falseByFactor).
                // Choosing "Nothing looks wrong" on an item is a deliberate answer (E17 B2 finding
                // 4), so the "you named no flags, nothing to grade" line is wrong for it: the
                // breakdown stands, showing which tells that answer missed.
                const choseNone = this._answerList().some((a) => a && a.none === true);
                const namedAnyFlags = (result.flagRecall?.caught || 0) > 0
                    || Object.keys(result.falseByFactor || {}).length > 0
                    || choseNone;
                if (namedAnyFlags) {
                    const order = [...FACTOR_ORDER, ...Object.keys(result.perFactor).filter((k) => !FACTOR_ORDER.includes(k))];
                    // F-E11-12: the breakdown said "caught 1 of 2" without saying which message the
                    // miss was on. Map each tell to the items that missed it, so the line can name them.
                    const missedBy = {};
                    for (const m of this.messages) {
                        const per = this._scoreOne(m);
                        for (const f of (per && Array.isArray(per.missed) ? per.missed : [])) {
                            (missedBy[f] = missedBy[f] || []).push(shortTitle(m) || this._cardTitle(m));
                        }
                    }
                    const ul = el('ul', 'tri-skills');
                    ul.setAttribute('aria-label', 'Skill breakdown');
                    for (const c of skillRows(result.perFactor, this.set, order)) {
                        const names = c.missed > 0 ? [...new Set(c.ids.flatMap((id) => missedBy[id] || []))] : [];
                        const where = names.length
                            ? `: missed on ${names.map((t) => `‘${t}’`).join(names.length === 2 ? ' and ' : ', ')}`
                            : '';
                        const li = el('li', 'tri-skill', `${c.name}: caught ${c.caught} of ${c.caught + c.missed}${where}`);
                        li.dataset.factor = c.ids[0];
                        ul.appendChild(li);
                    }
                    p.appendChild(ul);
                    // Wrong ticks sit apart from the skill rows above: those count only messages
                    // that carry the skill, so a tick on a genuine message never reads as a miss.
                    // A tick on a phish that its truth.fairToNotice calls fair is not listed as "not a
                    // warning sign here": its card says it was fair to notice.
                    const wrong = wrongTickEntries(this.messages.map((m) => this._scoreOne(m))).map((w) => {
                        if (w.genuine) return w;
                        const t = this.messages.find((x) => x.id === w.id)?.truth;
                        return { ...w, flags: w.flags.filter((f) => !fairToNoticeOf(t, f)) };
                    }).filter((w) => w.flags.length);
                    if (wrong.length) {
                        const wl = el('ul', 'tri-wrong-ticks');
                        wl.setAttribute('aria-label', 'Ticks that did not apply');
                        for (const w of wrong) {
                            const m = this.messages.find((x) => x.id === w.id);
                            const title = m ? (shortTitle(m) || this._cardTitle(m)) : w.id;
                            const what = w.flags.map((f) => chipLabel(this.set, f)).join('; ');
                            const sign = this.awarenessSkin || this.profile === 'awareness' ? 'warning sign' : 'tell';
                            const li = el('li', 'tri-wrong-tick',
                                `${w.genuine ? `Ticked on a genuine ${itemNounOf(m)}` : `Ticked, but not a ${sign} here`}: ‘${title}’ (${what}).`);
                            li.dataset.message = w.id;
                            wl.appendChild(li);
                        }
                        p.appendChild(wl);
                    }
                    const weak = weakestFactor(skillCounts(result.perFactor, this.set));
                    if (weak) {
                        const nudges = isObj(this.set.nudges) ? this.set.nudges : {};
                        p.appendChild(el('p', 'tri-weakest',
                            `${weakestText(weak, 'Weakest skill', 'Weakest skills', this.set)} ` +
                            (nudges[weak.id] || this._resultCopy(Array.isArray(weak.ties) && weak.ties.length > 1).weakest)));
                    }
                } else {
                    const copy = this._resultCopy();
                    p.appendChild(el('p', 'tri-weakest', `${copy.noFlagsLead} ${copy.noFlags}`));
                }
            }
        }
        // 05 N11: after a post round, compare with the pre round's imported globals, or say
        // there is no baseline. Shown on a fresh round and on the read-only reopen alike.
        this.comparison = comparisonFor(this.set, this.stage, this.globals, { percent, reportRate });
        const cmpText = comparisonText(this.comparison);
        // The before/after panel is nothing but scores, so it is hidden whole when the host
        // turns the result off (show_result false): no "N%" is left on the screen.
        if (this.showResult && cmpText) {
            const box = el('section', `tri-compare ${this.comparison.baseline ? 'has-baseline' : 'no-baseline'}`);
            box.dataset.baseline = this.comparison.baseline ? 'true' : 'false';
            box.setAttribute('aria-label', cmpText.heading);
            box.appendChild(el('h4', 'tri-compare-title', cmpText.heading));
            for (const line of cmpText.lines) box.appendChild(el('p', 'tri-compare-line', line));
            p.appendChild(box);
        }
        if (this.stage === 'pre') p.appendChild(el('p', 'tri-come-back', 'Come back for the final check after your training.'));

        if (stored) this._appendKeptFeedback(p);

        this.saveNote = el('p', 'tri-save-note');
        this.saveNote.setAttribute('role', 'status');
        p.appendChild(this.saveNote);

        // The text scrolls in its own body and the action bar sits below it, so the skill breakdown
        // is never underneath Finish (E8 F5).
        this._resultCue?.destroy();
        const body = el('div', 'tri-result-body pixel-scroll');
        while (p.firstChild) body.appendChild(p.firstChild);
        p.appendChild(body);

        const bar = el('div', 'tri-result-bar');
        this.finishBtn = el('button', 'tri-finish minigame-button', 'Finish');
        this.finishBtn.type = 'button';
        this.addEventListener(this.finishBtn, 'click', () => this.finish());
        bar.appendChild(this.finishBtn);
        if (!stored) {
            if (['training', 'mission'].includes(this.stage) && result.pass === false) {
                const again = el('button', 'tri-again minigame-button', 'Try again');
                again.type = 'button';
                this.addEventListener(again, 'click', () => this._restart(this.set));
                bar.appendChild(again);
            }
            if (this.stage === 'training' && this.set.pairedWith && this._findSet(this.set.pairedWith)) {
                const other = el('button', 'tri-other minigame-button', 'Try the other set');
                other.type = 'button';
                this.addEventListener(other, 'click', () => this._restart(this._findSet(this.set.pairedWith)));
                bar.appendChild(other);
            }
        }
        p.appendChild(bar);
        this._resultCue = attachMoreBelowCue(body);

        this._announce(this.showResult ? `Score ${percent} percent. ${headline}` : headline);
        if (!stored) this._notifyResult(result);
    }

    /** On a reopened result: the review card for each message, or one line saying there are none here. */
    _appendKeptFeedback(p) {
        if (this.answers.size) {
            try {
                const box = el('section', 'tri-kept');
                box.appendChild(el('h4', 'tri-items-title', `Review: how each ${setNounOf(this.messages)[0]} went`));
                const list = el('div', 'tri-cards');
                // The review step's order: lowest score first
                this.messages.map((m, i) => ({ m, i, s: this._scoreOne(m).score }))
                    .sort((a, b) => (a.s - b.s) || (a.i - b.i))
                    .forEach(({ m }) => list.appendChild(this._card(m)));
                box.appendChild(list);
                p.appendChild(box);
                return;
            } catch (e) { console.warn('[triage] the kept choices could not be drawn:', e); }
        }
        p.appendChild(el('p', 'tri-not-kept', 'Feedback on each message is not kept on this device.'));
    }

    /**
     * A short item-by-item list for an end-of-round set (a pre/post check): each item's title, what
     * the learner did and a plain right / worth-another-look mark, so the brief's "right and wrong
     * at the end" holds on the last screen too (P3 N-9). Same rule as the review cards; the
     * wording never blames.
     */
    _itemList(genuine = null) {
        // disc_visible: a real item treated as a phish gets what made it safe under its own line.
        // Three or more fold away, so the list stays short.
        const fold = (genuine?.flagged?.length || 0) > 2;
        const box = el('section', 'tri-items');
        box.setAttribute('aria-label', 'Item by item');
        box.appendChild(el('h4', 'tri-items-title', 'Item by item'));
        const ol = el('ol', 'tri-item-list');
        for (const m of this.messages) {
            const ans = this.answers.get(m.id);
            if (!ans) continue;
            const tone = this._verdictTone(m, ans.verdict, ans);
            const right = this._isRight(m, ans.verdict) || tone === 'acceptable';
            const li = el('li', `tri-item ${right ? 'right' : 'review'}`);
            li.dataset.messageId = m.id;
            const why = genuine?.flagged.find((f) => f.id === m.id);
            // Cyber Aware: a real item the learner reported was fine to check, but "right call" beside
            // "It was real" read as a contradiction (owner list point 7). The mark is unchanged.
            // THE SWITCH: the words follow the band, so a Safe answer is not called the right call.
            const mark = !right ? 'worth another look'
                : this._bandsOn() ? (tone === 'acceptable' ? 'safe, not the best call' : 'right call')
                    : (why && this.profile === 'awareness' ? 'fine to check' : 'right call');
            const itemIcon = icon(right ? 'mark-tick' : 'mark-question');
            if (this._plainTone(tone)) itemIcon.classList.add('tri-icon-blank'); // no tick, titles stay in line
            li.append(itemIcon,
                el('span', 'tri-item-title', this._cardTitle(m)),
                el('span', 'tri-item-verdict', ` · ${this._actionLabel(m, ans)}: ${mark}`));
            if (why) {
                const line = why.why ? `It was real. What made it safe: ${why.why}${why.cost ? ` ${why.cost}` : ''}`
                    : `It was real.${why.cost ? ` ${why.cost}` : ''}`;
                if (fold) {
                    const d = el('details', 'tri-item-why');
                    d.append(el('summary', null, 'It was real: what made it safe'), el('p', null, line.replace(/^It was real\. What made it safe: /, '')));
                    li.appendChild(d);
                } else {
                    li.appendChild(el('p', 'tri-item-why', line));
                }
            }
            // Card 22: the authored per-sign notes for what this item missed, so the last screen of a
            // check says which sign each answer overlooked, not only that it was worth another look.
            const signs = this._itemSigns(m, ans, this._isRight(m, ans.verdict),
                why ? `${why.why || ''} ${why.cost || ''}` : '', !right);
            if (signs) li.appendChild(signs);
            ol.appendChild(li);
        }
        box.appendChild(ol);
        return box;
    }

    /**
     * Card 22: short per-sign notes under an item the learner got wrong or only partly right, for
     * the result screen of an end-of-round set (a pre/post check). Only authored text is shown: a
     * missed sign that has a truth.perFlagNote, and a sign claimed wrongly that has a truth.whyFine
     * entry of its own. The rows are the review card's own (_flagRow), so the wording is the same
     * as in a scored round's card. An item with no such text gets no list (null), as does a
     * choice item (its card has its own wording) and one the learner answered fully right.
     * R22: when the verdict itself was wrong (`wrong`), the signs the learner did name also show
     * their note ("Caught:"), because the note carries what to do about it, which a wrong call
     * got wrong. An item with a right verdict lists only the signs it missed.
     */
    _itemSigns(rec, ans, right, shownText = '', wrong = false) {
        if (!rec?.truth || kindOf(rec) === 'choice') return null;
        const per = this._scoreOne(rec);
        if (!per) return null;
        const truth = rec.truth;
        const notes = isObj(truth.perFlagNote) ? truth.perFlagNote : {};
        const why = isObj(truth.whyFine) ? truth.whyFine : {};
        const softMiss = ans.sheetless === true ? 'gave' : right;
        const ul = el('ul', 'tri-flags tri-item-signs');
        ul.setAttribute('aria-label', 'Signs on this item');
        let gaveHeadingShown = false;
        if (truth.isPhish) {
            for (const u of Array.isArray(per.units) ? per.units : []) {
                if (u.caught) {
                    const cn = notes[u.shown] || notes[u.note];
                    if (wrong && isStr(cn) && cn.trim()) ul.appendChild(this._flagRow(rec, u.shown, true, cn));
                    this._addSeparateSignRows(ul, rec, u, ans);
                    continue;
                }
                if (!isStr(notes[u.note]) || !notes[u.note].trim()) continue;
                ul.appendChild(this._flagRow(rec, u.note, false, notes[u.note], softMiss, softMiss === 'gave' && gaveHeadingShown));
                if (softMiss === 'gave') gaveHeadingShown = true;
                this._addSeparateSignRows(ul, rec, u, ans);
            }
        }
        for (const id of [...(Array.isArray(per.falseClaims) ? per.falseClaims : []), ...this._fairTicks(rec, ans)]) {
            // truth.fairToNotice wins over whyFine, as on the review card, and needs no whyFine entry.
            const fair = fairToNoticeOf(truth, id);
            const text = fair || (isStr(why[id]) && why[id].trim() ? why[id] : null);
            if (!text) continue;
            // The item's "what made it safe" line can be this very sentence (no whyFine.default, so
            // genuineFeedback falls back to the first entry): show it once, as the review card does.
            if (shownText && shownText.includes(text.trim())) continue;
            const li = el('li', fair ? 'tri-false-flag tri-fair-notice' : 'tri-false-flag');
            li.dataset.flag = id;
            li.append(icon('mark-question'), el('span', 'tri-flag-word', fair ? FAIR_TO_NOTICE_LEAD : this._notAFlagLabel()),
                el('span', 'tri-flag-label', `${chipLabel(this.set, id)}.`),
                el('span', 'tri-flag-text', text));
            ul.appendChild(li);
        }
        return ul.children.length ? ul : null;
    }

    /** genuineFeedback() for this round, or null (no answered real item, or the set opts out). */
    _genuineFeedback() {
        if (this.set?.genuineFeedback === false) return null;
        return genuineFeedback({
            messages: this.messages, answers: this._answerList(), profile: this.profile,
            titleOf: (m) => shortTitle(m) || this._cardTitle(m), actionLabel: (m, a) => this._actionLabel(m, a),
            actionPast: (m, a) => actionById(isNonEmail(m) ? kindOf(m) : 'email', a.action, a.verdict, this.labels).past,
            // Passed only under the switch, so a set without it reads as before.
            ...(this._bandsOn() ? { scoring: this.set.scoring, safeLine: (m, a) => this._verdictLine(m, a.verdict, a) } : {})
        });
    }

    /**
     * The result screen's few lines on the real items: who was trusted, which were treated as a
     * phish (named here under immediate feedback; under end-of-round feedback the item list above
     * carries what made each safe), the cost of a false alarm and why both halves matter. When an
     * episode debrief follows (params.debriefFollows), the cost and why lines are left to it.
     */
    _genuineSummary(genuine) {
        const text = genuineFeedbackText(genuine, { detail: false, strings: this.set?.genuineCopy, checkedFirst: this.checkedFirst });
        if (!text) return null;
        const box = el('section', 'tri-genuine');
        box.setAttribute('aria-label', 'The real ones');
        const later = this.params.debriefFollows === true;
        if (text.trusted) box.appendChild(el('p', 'tri-genuine-trusted', text.trusted));
        for (const s of text.safer || []) box.appendChild(el('p', 'tri-genuine-safer', s.text));
        if (text.flaggedLead && this.feedbackMode !== 'end') box.appendChild(el('p', 'tri-genuine-flagged', text.flaggedLead));
        if (text.cost && !later) box.appendChild(el('p', 'tri-genuine-cost', text.cost));
        if (text.why && !later) box.appendChild(el('p', 'tri-genuine-why', text.why));
        return box.childNodes.length ? box : null;
    }

    _notifyResult(result) {
        try { this.params.keepChoices?.([...this.answers.values()], this.set?.id); } catch (e) { /* keeping them is best-effort */ }
        const fn = this.params.persistResult || this.params.onResult;
        if (typeof fn !== 'function') return null;
        let out;
        try { out = fn(result); } catch (err) { console.error('triage persistResult failed:', err); return null; }
        if (out && typeof out.then === 'function') {
            // Hold Finish quietly on the first attempt. The saving notice is for a
            // retry (05: shown while syncConfirmed is retrying), which the starter
            // reports with setSavingState('saving').
            this.setSavingState('pending');
            const settle = (state) => { if (this.result === result) this.setSavingState(state); };
            out.then((res) => settle(res === false || res?.confirmed === false ? 'failed' : 'saved'), () => settle('failed'));
            return out;
        }
        return null;
    }

    /** The starter reports the save: 'saving' holds Finish, 'saved' clears the note, 'failed' says it will save on the next open. */
    setSavingState(state) {
        // 'pending' holds Finish with no notice (the first attempt is in flight).
        // 'saving' is the retry notice. Both keep Finish disabled until the save confirms.
        this.saving = state === 'saving' || state === 'pending';
        this.saveFailed = state === 'failed';
        if (this.saveNote) {
            this.saveNote.textContent = state === 'saving' ? (this.params.savingNotice || 'Saving your result...')
                : state === 'failed' ? "We couldn't save your result yet. It will save the next time you open this round."
                : '';
        }
        if (this.finishBtn) {
            this.finishBtn.disabled = this.saving;
            // Say why Finish is held: the first save can take a while under load (P3 new).
            this.finishBtn.textContent = this.saving ? 'Saving…' : 'Finish';
            this.finishBtn.setAttribute('aria-busy', this.saving ? 'true' : 'false');
        }
    }

    _restart(set) {
        this._closeSheet(false);
        this._dropResumeNotice();
        this.params?.onNewAttempt?.();
        this._loadSet(set);
        this.stored = null;
        this.saving = false;
        this.saveFailed = false;
        this.titleEl.textContent = this._headerNoun();
        this.reader.opts.detailsAlwaysOpen = set.headerPanel === 'open';
        this.reader.opts.noDetails = set.headerPanel === 'off';
        this.reader.selectedId = null;
        this.reader.setMessages(this.messages, 'inbox');
        this._announce('');
        this._showStep('brief');
    }

    /** Finish: a normal exit with the round's result. */
    finish() {
        if (!this.gameState.isActive || this.saving) return;
        this.gameResult = this.stored
            ? { setId: this.set.id, stage: this.stage, reopened: true, percent: this.stored.percent, reportRate: this.stored.reportRate }
            : (this.result || this._buildResult());
        this.complete(true);
    }

    // ── exit ─────────────────────────────────────────────────────────────────

    /** Before the Result step, Close and Esc end the run as { aborted: true }: a half-finished round is never scored. */
    get closeMode() {
        return this.step === 'result' ? 'close' : 'abort';
    }

    /**
     * Close or Esc partway through a round, with at least one answer given, asks first (N-19):
     * the round is not kept, so reopening starts it again. "Keep going" (or Esc) returns to the
     * round; "Close anyway" (or Close pressed again) leaves as before. A round with no answers
     * yet, and the Result step, close at once. A launcher that saves each verdict
     * (params.onProgress, the episode runner) resumes the round, so nothing is lost and
     * there is nothing to ask: X closes at once, matching the brief's "saved as you go".
     */
    requestClose() {
        if (this.closeMode === 'abort' && !this.stored && this.answers.size > 0
            && typeof this.params?.onProgress !== 'function') {
            if (this._closeAsk) { this._dropCloseAsk(); this.abort(); return; }
            this._askClose();
            return;
        }
        super.requestClose();
    }

    _askClose() {
        const box = el('div', 'tri-close-ask');
        box.setAttribute('role', 'alertdialog');
        box.setAttribute('aria-label', 'Close this round?');
        const n = this.answers.size;
        box.appendChild(el('p', 'tri-close-ask-text',
            `Close now and the ${n === 1 ? 'answer' : `${n} answers`} you've given so far won't be kept. ` +
            'The round starts again from the first item next time.'));
        const keep = el('button', 'tri-close-keep minigame-button', 'Keep going');
        keep.type = 'button';
        const leave = el('button', 'tri-close-leave minigame-button', 'Close anyway');
        leave.type = 'button';
        this.addEventListener(keep, 'click', () => this._dropCloseAsk(true));
        this.addEventListener(leave, 'click', () => { this._dropCloseAsk(); this.abort(); });
        const row = el('div', 'tri-close-ask-actions');
        row.append(keep, leave);
        box.appendChild(row);
        (this.toolbar?.parentNode || this.container).insertBefore(box, this.toolbar?.nextSibling || null);
        this._closeAsk = { box, pop: this.pushLayer(() => this._dropCloseAsk(true), 'close-ask') };
        keep.focus?.();
    }

    _dropCloseAsk(restoreFocus = false) {
        const ask = this._closeAsk;
        if (!ask) return;
        this._closeAsk = null;
        ask.pop?.();
        ask.box.remove();
        if (restoreFocus) this.closeButton?.focus?.();
    }

    closeResult() {
        if (this.stored) return { setId: this.set.id, stage: this.stage, reopened: true, percent: this.stored.percent, reportRate: this.stored.reportRate };
        return this.result || this._buildResult();
    }

    close() {
        if (this.saving) return; // the save notice is up; Finish unlocks when it settles
        super.close();
    }

    // ── test bridge ──────────────────────────────────────────────────────────

    getTestState() {
        const narrow = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
            ? window.matchMedia(NARROW_QUERY).matches : false;
        const reader = this.reader?.getState?.() || null;
        const answered = (id) => this.answers.get(id)?.verdict || null;
        return {
            ...super.getTestState(),
            triage: {
                step: this.step,
                setId: this.set?.id ?? null,
                stage: this.stage,
                scoringProfile: this.profile,
                feedbackMode: this.feedbackMode,
                headerPanel: this.set?.headerPanel || 'collapsed',
                glossary: this.set?.glossary || 'closed',
                verifyEnabled: this.verifyEnabled,
                total: this.messages.length,
                answered: this.answers.size,
                skipped: this.skipped.map((x) => ({ ...x })),
                selectedId: reader?.selectedId ?? null,
                detailsOpen: reader?.detailsOpen ?? false,
                linkNote: reader?.linkNote ?? '',
                headerState: { ...this.view },
                surface: this.reader?.readPane?.querySelector?.('[data-kind-surface]')?.dataset.kindSurface || null,
                skin: this.awarenessSkin ? 'awareness' : null,
                reportThanks: !!this.reader?.readPane?.querySelector?.('.aw-report-thanks'),
                reportWin: !!this.reader?.readPane?.querySelector?.('.aw-report-win'),
                teamTally: this.teamEl ? this.teamProtectedCount() : null,
                callClaims: [...(this.reader?.readPane?.querySelectorAll?.('.tri-call-claim') || [])]
                    .map((c) => ({ fact: c.dataset.fact, value: c.querySelector('.tri-claim-value')?.textContent || '' })),
                verdictHints: {
                    mode: this.hintPolicy.mode, afterMs: this.hintPolicy.afterMs, afterWrong: this.hintPolicy.afterWrong,
                    shown: this._hintsShownFor(reader?.selectedId ?? null),
                    pending: !!this._hintTimer && this._hintTimer.id === (reader?.selectedId ?? null)
                },
                actionButtons: [...(this.reader?.readPane?.querySelectorAll?.('.tri-verdict, .tri-choice-option') || [])]
                    .map((b) => b.dataset.action),
                comparison: this.step === 'result' && this.comparison ? JSON.parse(JSON.stringify(this.comparison)) : null,
                // The real-items lines on the result screen (disc_visible): what is drawn, by class.
                genuine: this.step === 'result' && this.resultEl ? {
                    trusted: this.resultEl.querySelector('.tri-genuine-trusted')?.textContent || '',
                    flagged: this.resultEl.querySelector('.tri-genuine-flagged')?.textContent || '',
                    itemWhy: [...this.resultEl.querySelectorAll('.tri-item-why')].map((n) => n.textContent),
                    cost: this.resultEl.querySelector('.tri-genuine-cost')?.textContent || '',
                    why: this.resultEl.querySelector('.tri-genuine-why')?.textContent || ''
                } : null,
                messages: this.messages.map((m) => ({
                    id: m.id,
                    kind: kindOf(m),
                    action: this.answers.get(m.id)?.action || null,
                    who: m.from?.name || m.from?.address || '',
                    address: m.from?.address || '',
                    subject: m.subject || '',
                    time: m.time || '',
                    unread: m.read !== true,
                    playerSent: m.playerSent === true,
                    verdict: answered(m.id)
                })),
                verdictButtons: [...(this.reader?.readPane?.querySelectorAll?.('.tri-verdict') || [])]
                    .map((b) => b.dataset.verdict),
                sheet: this.sheet ? {
                    open: true,
                    messageId: this.sheet.messageId,
                    verdict: this.sheet.verdict,
                    chips: [...this.sheet.inputs.entries()].map(([id, i]) => ({
                        id, label: i.parentNode?.textContent || '', checked: i.checked
                    }))
                } : { open: false },
                review: {
                    cards: [...(this.root?.querySelectorAll?.('.tri-review-card') || [])].map((c) => ({
                        id: c.dataset.messageId,
                        caught: [...c.querySelectorAll('.tri-flag.caught')].map((x) => x.dataset.flag),
                        missed: [...c.querySelectorAll('.tri-flag.missed')].map((x) => x.dataset.flag),
                        falseClaims: [...c.querySelectorAll('.tri-false-flag')].map((x) => x.dataset.flag)
                    }))
                },
                result: this.result ? {
                    percent: this.result.percent, headline: this.result.headline, pass: this.result.pass,
                    phishCaught: this.result.phishCaught, phishTotal: this.result.phishTotal,
                    reportRate: this.result.reportRate, falseAlarms: this.result.falseAlarms,
                    perFactor: this.result.perFactor
                } : null,
                stored: this.stored ? { ...this.stored } : null,
                saving: this.saving,
                saveFailed: this.saveFailed,
                live: this._live,
                narrow
            }
        };
    }
}

export default InboxTriageMinigame;
