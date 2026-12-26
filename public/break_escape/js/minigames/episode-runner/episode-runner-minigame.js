// Awareness episode runner (SE design 11 N1; PHASE7_PACKETS §2.1 to §2.5, packet P7-A).
//
// The scene 'episode-runner', opened by a kiosk through systems/episode-starter.js. It
// reads social.awarenessEpisode, shows the step strip and runs the stages in order:
//
//   brief    drawn here: the brief and the scope note, then Start
//   osint    opens 'osint-browser' with the episode's siteIds (launchChild, returnTo here)
//   build    (E5) opens 'landing-page-builder' with attack.landingPageId and attack.target
//   write    mail: opens 'mail-client' with accountIds, defaultAccount, maxSends: 1 (returnTo
//            here); on a normal close the sent record's ids are held in the state for the flip.
//            call (E3, attack.callId set): opens 'pretext-prep' with the callId. Its Begin hands
//            over to the phone chat, which never returns here, so the runner watches for the
//            call's outcome global (pretext_<callId>_outcome), holds { kind: 'call', callId,
//            outcome } for the flip and reopens itself once the chat has closed. A reopen
//            from the kiosk after a reload finds the outcome set and moves on the same way.
//   mfa      (E3) opens 'authenticator' with episode.mfa { pushes, approvesAt, mode }
//   guess    (E9, ENG-02) opens 'password-guesser' with episode.guess: an authored guess list stepped
//            through for one colleague. The scene writes guess.landedGlobal when an account opens; the
//            flip shows the victim's seat (flipAftermath) only when that global is true
//   mistake  (consequence episodes, ENG-04) opens 'consequence-sandbox' with episode.mistake; the
//            beat choices are held in the state for the montage flip (flip.mode "montage")
//   play     (caepfix) opens the registered scene type episode.play.scene (play.params, plus landedGlobal from
//            the block and the optional unsafeBeats) and completes only on a result with finished: true.
//            The scene writes play.landedGlobal true when the attempt lands, in the same step that reports
//            finished; X writes nothing and leaves the stage open. It holds sent { kind: 'play' }. Before
//            the flip, the flip shows strings.flipPlay.landed or .missed; after it, nothing reads the record
//   flip     drawn here with renderFlipView (P7-B): the sent email, the built page (E5) or the
//            call (E3); flipMissed when something went but did not land. Continue clears the
//            held ids
//   defend   opens the triage starter with the defend set (role-swap calls merged in, 11 N15)
//            and the awareness skin; its onComplete records the round. The panel line is
//            strings.defendIntro, else a default; the heading and button fit the set
//            (messages, pages, calls, phone or voice)
//   check    (check missions) the same, with defend.stage ('pre' or 'post')
//   debrief  drawn here with renderDebrief (P7-B); Finish shows the "Episode finished" panel, and the kiosk X closes the runner.
//            In a Cyber Aware world (missionTitleStyle 'ca', not facilitated) Finish closes the kiosk and the end
//            question follows (systems/ending-check.js); an X or Esc on the unfinished results only says the results
//            are still on the kiosk (CA_RESULTS_WAITING): no end question, the stage stays debrief, so the next
//            kiosk visit opens the results again with Finish
//
// Progress lives in the declared global episode_<id>_state (ids and numbers only), written
// through the shared writer, so a reopen from the kiosk resumes at the stage it left. A
// child that ends without a normal exit (mail closed with nothing sent, triage closed
// mid-round) leaves the stage where it was and does not reopen the runner: the kiosk does.
//
// Overlay rules (00 §6): requiresKeyboardInput, its own Close, Esc through
// SocialOverlayScene. Close and Esc are a normal exit, so they never emit minigame_failed.
//
// Facilitated mode (11 N5, §5.3; packet P7-I), when episode.facilitated is true:
//   - each stage panel shows the group prompt strings.facilitator[<stage id>];
//   - the debrief on the shared screen hides the per-learner score (the round percent, the
//     headline and each card's score); the triage round itself is done individually;
//   - after each stage but the last, a pause panel (strings.facilitator.pause, then the
//     finished stage's prompt again) waits for Continue before the next stage. The pause
//     is held in memory only (a child's return or the triage reopen carries pauseAfter),
//     so a reopen from the kiosk goes straight to the stage.
//
// Step-away panel (EC1, living office), when episode.stepAway is true on a full episode:
//   - the triage reopen carries stepAwayAfter: 'defend' (memory only, like pauseAfter), and the
//     runner shows the panel in place of the debrief: Look up closes the runner and emits
//     episode_step_away once; Carry on renders the debrief. Each stores stepAwayPicked (one
//     boolean, once), so until one is picked a reopen or a reload shows the panel again, and
//     after that it resumes at the debrief; the stage still says debrief either way;
//   - Look up is enabled only while kit_defend_done is true (read at render, then on its change
//     event), so after a failed save only Carry on can be used;
//   - a facilitated run shows Look up on the pause after the defend stage instead;
//   - closing the debrief by any route marks it seen (debriefSeen, once), which releases the
//     success screen's step-away hold (systems/episode-starter.js) and lets the office mappings keyed on it
//     run (the quiet flag lowered, the step-away task skipped). In a Cyber Aware world an X on the unfinished
//     results still marks it: the success screen stays behind the CA end hold, which only End lifts, and
//     End is offered only after Finish.
//
// Test seams: params.deps may replace renderStepStrip, renderFlipView, renderDebrief,
// measure (recordTriageResult), startTriage, reemitDone (reemitTriageComplete), write (writeGlobal), now, schedule and
// clearScheduled (the call watcher's timer).

import { SocialOverlayScene, socialOverlayParams } from '../framework/social-overlay.js';
import { writeGlobal } from '../../systems/global-writer.js';
import { recordTriageResult } from '../../systems/awareness-measure.js';
import { evaluateActionCondition } from '../../utils/global-condition.js';
import { resolvePlayerSent, plainSentMessage, buildTriageMessages, withResolvedTruth } from '../inbox-triage/triage-messages.js';
import { scoreTriage, storedHeadline, bandsFor } from '../inbox-triage/triage-scoring.js';
import { buildTriageResult } from '../inbox-triage/triage-result.js';
import { awarenessWeakestLineFor } from '../inbox-triage/triage-kinds.js';
import { hintLine } from '../pretext-prep/pretext-hint.js';
import { attachMoreBelowCue } from '../../utils/scroll-cue.js';
import { renderStepStrip, applyBrand } from './step-strip.js';
import { renderFlipView } from './flip-view.js';
import { renderDebrief } from './debrief-view.js';
import { episodeDefendSet } from './role-swap.js';
import {
    stagesFor, stateKey, readState, completeStage, childLaunch, variantOf,
    sentFromRecord, findSentRecord, flipEntry, measurementCtx, defendSummary,
    writeKind, worldFor, sentFromCall, callOutcomeKey, flipPage, flipCall, CALL_LANDED,
    callModeOf, openBookBlanks, openBookLaunch, callPanelState, callSessionOf,
    awarenessSettings, reportRouteFor, flipAftermathFor, isMontage, montageProps, worldSandboxRecap, guessLanded, playLanded, unsafeBeatsOf, sandboxRecap, sandboxTallyOf,
    practicePending, practiceLaunchCopy, practiceLaunchParams, practiceRecord,
    drillPending, drillLaunchCopy, drillLaunchParams, drillRecord, drillGlobals, privacyGlobals,
    concernPending, concernLaunchCopy, pickCopyText, concernLaunchParams, concernRecord, concernRecap,
    privacyPending, privacyLaunchCopy, privacyLaunchParams, privacyRecord,
    stepAwayOn, STEP_AWAY_READY_GLOBAL, STEP_AWAY_EVENT, defendPrefix,
    stepAwayBeats, postDefendBeat, stageFollowing, RESUME_GRACE_MS, deskModeOf
} from './episode-model.js';
import { deskProgress, deskStatusText, deskNextText, deskHeading, deskUnscoredText, deskAnswers } from './desk-mode.js';

/**
 * A pretext call that did not land (reported or walked away) means the attacker never got
 * the password, so the MFA-fatigue stage ("You have the password…") must not follow it
 * (E3-1). When the write stage just closed on such a call and the next stage is mfa, mark
 * mfa done too so the runner moves straight to the flip, which shows the missed attempt.
 */
function skipMfaIfUnlanded(episode, state, outcome) {
    if (outcome === CALL_LANDED || state.stage !== 'mfa') return state;
    return completeStage(episode, state, 'mfa');
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;

// UI chrome for the stages that open another tool. Learner-facing episode lines
// (brief, flip, debrief) come from episode.strings.
const STAGE_COPY = Object.freeze({
    osint: { heading: 'Look around', text: 'Open the browser and find out what you can about the people involved. Close it when you have what you need.', button: 'Open the browser' },
    build: { heading: 'Build', text: 'Build the page your message will link to. Close the builder when the page is ready.', button: 'Open the page builder' },
    write: { heading: 'Write', text: 'Write one message using what you found. The meter gives you hints before you send. Your first Send is final.', button: 'Open the mail client' },
    mfa: { heading: 'Sign-in prompts', text: 'You have the password, but the account still wants a tap on the target\u2019s phone. Choose when to fire the sign-in prompts and how many, then see what happens. Close it when you have seen enough.', button: 'Open the phone' },
    guess: { heading: 'Guess list', text: 'Step a made-up guesser through one colleague\u2019s guess list, built from what you found. Nothing real is typed and nothing here is a real password.', button: 'Open the guesser' },
    play: { heading: 'Play', text: 'Take the other side for a moment. Close it when you are done.', button: 'Open' },
    mistake: { heading: 'Everyday choices', text: 'Work through a few ordinary choices from a normal day. They are not scored, but the debrief comes back to any worth a second look, so choose what you would really do.', button: 'Make the choices' },
    defend: { heading: 'Defend', text: 'Now you are on the receiving end. Go through the inbox and decide what to do with each message.', button: 'Open the inbox' },
    check: { heading: 'Check', text: 'Go through these messages and decide what to do with each one. Your answers are recorded.', button: 'Start' }
});
// The write stage when the attack is a pretext call (E3).
const CALL_COPY = Object.freeze({ heading: 'Make the call', text: 'Prepare your call using what you found, then ring through. Once you hang up, you come back here.', button: 'Prepare the call' });
// ca03 Part C: the kiosk panel after an open-book call that did not land (strings.callAgain overrides each key).
const CALL_AGAIN_COPY = Object.freeze({ heading: 'The call ended', text: 'That did not get you what you needed. Ring again, or carry on.', again: 'Ring again', carryOn: 'Carry on' });
// The defend stage of a defendOnly run: there was no attack stage to turn round from.
const DEFEND_ONLY_COPY = Object.freeze({ heading: 'Defend', text: 'Go through the inbox and decide what to do with each message. Take your time: there is no trick to it, just the habits that catch these.', button: 'Open the inbox' });
// The defend stage when the round is calls the learner takes (11 N15, the role swap).
const ROLE_SWAP_COPY = Object.freeze({ heading: 'Take the calls', text: 'Now you are in the seat you just called. Take each call and decide what to do with it.', button: 'Open the queue' });
const ROLE_SWAP_DEFEND_ONLY_COPY = Object.freeze({ heading: 'Take the calls', text: 'You are on the service desk. Take each call and decide what to do with it.', button: 'Open the queue' });
// The defend stage when the round is mostly sign-in pages (E5).
const PAGES_COPY = Object.freeze({ heading: 'Defend', text: 'Now you are the one following the links. Look at each page and decide what to do with it.', button: 'Open the pages' });
const PAGES_DEFEND_ONLY_COPY = Object.freeze({ heading: 'Defend', text: 'Look at each page and decide what to do with it. Take your time: there is no trick to it, just the habits that catch these.', button: 'Open the pages' });
// The defend stage when the round is mostly texts, QR notices and sign-in prompts on a work phone (E6).
const PHONE_COPY = Object.freeze({ heading: 'Defend', text: 'Now it lands on your phone. Go through the texts and notices and decide what to do with each one.', button: 'Open the phone' });
const PHONE_DEFEND_ONLY_COPY = Object.freeze({ heading: 'Defend', text: 'Go through the phone and decide what to do with each text and notice. Take your time: there is no trick to it, just the habits that catch these.', button: 'Open the phone' });
// The defend stage when the round is mostly voicemails (E7).
const VOICE_COPY = Object.freeze({ heading: 'Defend', text: 'Now you are the one picking up the messages. Go through the voicemails and decide what to do with each one.', button: 'Open the voicemail' });
const VOICE_DEFEND_ONLY_COPY = Object.freeze({ heading: 'Defend', text: 'Go through the voicemails and decide what to do with each one. Take your time: there is no trick to it, just the habits that catch these.', button: 'Open the voicemail' });
// Message kinds read as a work phone (11 E6; push is the authenticator prompt).
const PHONE_KINDS = new Set(['sms', 'qr', 'push']);
const FINISHED_TEXT = 'You have finished this training. You can close this window.';
// X1: the same card inside a Cyber Aware game world (breakEscapeConfig.missionTitleStyle 'ca'): closing it
// opens the "Episode complete" question, so the card says what comes next.
// The default shows on the reopened "Episode finished" card. The two-button end-episode modal leads with the
// send-off unless strings.finished is authored, and carries its own instructions, so this is a plain statement.
const CA_FINISHED_TEXT = "That's the episode done.";
/** A Cyber Aware kiosk closed (X or Esc) on results not yet finished: the toast, whole on a phone. */
export const CA_RESULTS_WAITING = "Your results are still on the kiosk. Press Finish there when you've read them.";
export const CA_RESULTS_WAITING_TITLE = 'Your results';
// batch-13 item 4 (E17 C4 N1): a short send-off under the "Episode finished" panel, shown only
// straight after the debrief's Finish (not on a reopen). strings.sendOff replaces it; '' drops it.
const SEND_OFF_TEXT = 'Thanks for working through this one. Take the habit with you: if something seems off, stop and check before you act.';
// ENG-10: the once-per-learner finished line (strings.alreadySeen), and the multi-card brief's
// button defaults (strings.briefDone). Card copy and the done global are data.
const ALREADY_SEEN_TEXT = 'You have seen this already. You can close this window.';
// D263: the kiosk's close hint beside the X (strings.closeHint; '' drops it), and the finished
// panel's "read the debrief again" button (strings.rereadLink).
const CLOSE_HINT_TEXT = 'Close with X';
const REREAD_TEXT = 'Read the debrief again';
const BRIEF_COPY = Object.freeze({ next: 'Next', back: 'Back', done: 'Got it' });
const CALL_WAIT_MS = 300;                 // how often the call watcher looks for the chat closing
const CALL_WAIT_LIMIT = 4 * 60 * 60 * 1000 / CALL_WAIT_MS; // gives up after four hours (a reopen still resumes)
const LAUNCH_FAILED = 'That did not open. Close this window and try the kiosk again.';
// EC1: the step-away panel's chrome. strings.stepAway / strings.stepAwayHeading replace the
// heading and line (the end-to-end shells give their own time). strings.stepAwayGo / stepAwaySkip
// replace the two button labels, stepAwayTag / stepAwayTime add the tag and time lines.
const STEP_AWAY_COPY = Object.freeze({
    heading: 'Before the debrief',
    text: 'Go and see how a case like this plays out here. It takes about 20 seconds, and your place on the kiosk is saved.',
    lookUp: 'Go and see',
    carryOn: 'Straight to the debrief',
    // the ready-wait note names the resolved Go label: `${label}${wait}`
    wait: ' is ready once your result has saved.'
});
// E3: copy for a beat that is not the post-defend one (strings.<prefix>, <prefix>Heading and <prefix>Waiting replace
// it; <prefix>Go, <prefix>Skip (choose mode) and <prefix>Back (waiting mode) replace the labels).
// The held-debrief card (a beat with holdDebrief: true) has its own default text: it names the I'm done button it shows.
// A1: how long the saving card waits for the defend round's save before today's card (with Skip) returns.
export const SLIP_SAVE_WAIT_MS = 20000;
// A1: the event the triage save raises when its confirmed sync gave up (systems/triage-starter.js savingNotifier).
export const SAVE_FAILED_EVENT = 'triage_save_failed';
const SLIP_COPY = Object.freeze({
    saving: 'Saving your result. The next step opens in a moment.'
});
const HOLD_COPY = Object.freeze({
    waiting: "The scene is still playing out in the room. The kiosk brings you back for the debrief when it is over. Press I'm done out there to leave now, which ends the scene."
});
const BEAT_COPY = Object.freeze({
    heading: 'Out in the room',
    text: "There's something to do out in the room. Go there to play it, or skip this part. Your place on the kiosk is saved.",
    waiting: "Still out there. Go back to it, or press I'm done out there when you've finished.",
    lookUp: 'Go there',
    carryOn: 'Skip this part',
    back: "I'm done out there",
    wait: ' is ready in a moment.'
});
// The tag line above a beat's heading, by role (strings.<prefix>Tag overrides it; '' drops it).
const ROLE_TAGS = Object.freeze({ attack: "Attacker's side", practice: 'Try it in the room', scene: '' });
const PAUSE_COPY = Object.freeze({
    heading: 'Pause',
    text: 'Stop here and talk it over as a group before the next step.',
    prompt: 'For the group:',
    next: 'Next step'
});

/** The facilitator's prompt for a stage (strings.facilitator[stage]), or null. */
export function facilitatorPrompt(strings, key) {
    const f = isObj(strings?.facilitator) ? strings.facilitator : null;
    return f && isStr(f[key]) ? f[key] : null;
}

/**
 * What the defend round is: 'calls', 'pages', 'phone', 'voice' or 'messages' (the default).
 * An episode with defend.calls is the role swap, so 'calls' whatever else the set holds.
 * Otherwise the most common group in the set: call; page; phone (sms, qr, push); voice
 * (voicemail); everything else (email, playerSent) as messages. A tie is read as 'messages', unless
 * the set holds no email or playerSent at all: then the first tied non-email group wins.
 */
export function defendSetKind(set, episode) {
    if (Array.isArray(episode?.defend?.calls) && episode.defend.calls.length) return 'calls';
    const list = Array.isArray(set?.messages) ? set.messages.filter(isObj) : [];
    const n = { calls: 0, pages: 0, phone: 0, voice: 0, messages: 0 };
    for (const m of list) {
        if (m.kind === 'call') n.calls++;
        else if (m.kind === 'page') n.pages++;
        else if (PHONE_KINDS.has(m.kind)) n.phone++;
        else if (m.kind === 'voicemail') n.voice++;
        else n.messages++;
    }
    const top = ['calls', 'pages', 'phone', 'voice'].find((k) => Object.keys(n).every((o) => o === k || n[k] > n[o]));
    if (top) return top;
    // A tie among the non-email groups, with no email in the set, takes the first of them
    // (calls, pages, phone, voice) rather than reading as the inbox.
    if (n.messages === 0) {
        const keys = ['calls', 'pages', 'phone', 'voice'];
        const max = Math.max(...keys.map((k) => n[k]));
        if (max > 0) return keys.find((k) => n[k] === max);
    }
    return 'messages';
}

const DEFEND_COPY = Object.freeze({
    calls: [ROLE_SWAP_COPY, ROLE_SWAP_DEFEND_ONLY_COPY],
    pages: [PAGES_COPY, PAGES_DEFEND_ONLY_COPY],
    phone: [PHONE_COPY, PHONE_DEFEND_ONLY_COPY],
    voice: [VOICE_COPY, VOICE_DEFEND_ONLY_COPY],
    messages: [STAGE_COPY.defend, DEFEND_ONLY_COPY]
});

/**
 * The defend stage's panel copy. The heading and button always follow the set's kind
 * (messages, pages, calls, phone or voice); the line is strings.defendIntro when the episode
 * sets it, else the default for the set and variant.
 */
export function defendCopy(episode, set, globals = null) {
    const defendOnly = variantOf(episode) === 'defendOnly';
    const copy = DEFEND_COPY[defendSetKind(set, episode)][defendOnly ? 1 : 0];
    // m-14: strings.defendIntro may be an array of { condition?, text } (see pickCopyText).
    const intro = isObj(episode?.strings) ? pickCopyText(episode.strings.defendIntro, globals) : null;
    return isStr(intro) ? { ...copy, text: intro } : copy;
}

/** The triage result as the shared screen shows it in facilitated mode: no per-learner score. */
export function hideScore(result) {
    if (!isObj(result)) return result;
    const { percent, headline, pass, ...rest } = result;
    if (Array.isArray(rest.answers)) {
        rest.answers = rest.answers.map((a) => {
            if (!isObj(a)) return a;
            const { score, ...keep } = a;
            return keep;
        });
    }
    return rest;
}

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

const win = () => (typeof window !== 'undefined' ? window : {});

// Gate B D2: episode ids whose defend complete event this page has re-emitted (once per page).
const REEMITTED = new Set();
/** Test seam: forget the re-emits of this page. */
export function _resetDefendReemitsForTests() {
    REEMITTED.clear();
    FACILITATED_STEPPED.clear();
    for (const id of [...stepAwayWatches.keys()]) stopStepAwayWatch(id);
    spotHeld.clear();
}

// E3: beats a facilitated run has stepped away on this page load ("<episodeId>:<beatId>"). A facilitated
// run stores no pick, so this is what keeps a reopen from offering the beat (and its event) a second time.
const FACILITATED_STEPPED = new Set();

export class EpisodeRunnerMinigame extends SocialOverlayScene {
    constructor(container, params) {
        super(container, { title: 'Training', ...(params || {}) });
        this.deps = {
            renderStepStrip, renderFlipView, renderDebrief,
            measure: recordTriageResult,
            startTriage: (lockable, options) => win().startInboxTriageMinigame?.(lockable, options) ?? null,
            // Gate B D2: triage-starter.js reemitTriageComplete, on window like startTriage.
            reemitDone: (ctx) => win().reemitTriageComplete?.(ctx) ?? null,
            // E1b: the save a desk finish makes (triage-starter.js saveTriageResultFor), on window like startTriage.
            hasStoredCheck: (set, stage) => win().hasStoredCheckResult?.(set, stage) === true,
            saveResult: (spec, result) => win().saveTriageResultFor?.(spec, result) ?? null,
            // E1a: the pass mark that applies to a set (the host's after-check mark wins), as the starter reads it.
            passPercent: (set) => (typeof win().effectivePassPercent === 'function' ? win().effectivePassPercent(set)
                : (Number.isFinite(set?.outcome?.passPercent) ? set.outcome.passPercent : 0)),
            write: writeGlobal,
            now: () => Date.now(),
            schedule: (fn, ms) => setTimeout(fn, ms),
            clearScheduled: (h) => clearTimeout(h),
            // World-play (ENG-05a): loaded on first use so a runner without `world` never touches them.
            enterWorld: (world) => import('../../utils/world-play.js').then((m) => m.enterWorld(world)),
            leaveWorld: (world) => import('../../utils/world-play.js').then((m) => m.leaveWorld(world)),
            // E3 (resumeOnDone): the step-away spot, kept in world-play apart from the call's origin.
            rememberSpot: (spot) => import('../../utils/world-play.js').then((m) => m.setStepAwaySpot(spot)),
            clearSpot: () => import('../../utils/world-play.js').then((m) => m.clearStepAwaySpot()),
            returnToSpot: () => import('../../utils/world-play.js').then((m) => m.returnToStepAwaySpot()),
            ...(isObj(this.params.deps) ? this.params.deps : {})
        };
        this.strip = null;
        this.view = null;
        this.state = null;
        this.pauseAfter = null;
        this.stepAwayPanel = false;
        this._steppedAways = new Set(); // E3: beat ids Look up was picked on, in this runner
        this._slipFellBack = new Set(); // A1: beat ids whose saving card gave up waiting (this page only, never stored)
        this._slipTimer = null;
        this._gone = false;
        this._beatPanel = null;         // E3: { beat, mode: 'choose' | 'waiting' } for a beat that is not post-defend
        this._debriefShown = false;
        this._readyOff = null;
        this._launching = null;
    }

    /** 11 N5: a facilitated (workshop) run. */
    get facilitated() {
        return this.episode.facilitated === true;
    }

    // ── data ─────────────────────────────────────────────────────────────────

    get episode() {
        return isObj(this.params.episode) ? this.params.episode : (win().gameScenario?.social?.awarenessEpisode || {});
    }

    get social() {
        return this.params.social || win().gameScenario?.social || {};
    }

    get globals() {
        return this.params.globals || win().gameState?.globalVariables || null;
    }

    get mailState() {
        return this.params.mailState || win().mailState || {};
    }

    get strings() {
        return isObj(this.episode.strings) ? this.episode.strings : {};
    }

    /** The defend set, with the role swap's calls (defend.calls) merged in first (11 N15). */
    get defendSet() {
        return episodeDefendSet(this.episode, this.social);
    }

    /** The stored state, read fresh: a child may have advanced it while the runner was closed. */
    _readState() {
        const g = this.globals;
        const key = stateKey(this.episode.id);
        const raw = g && isObj(g[key]) ? g[key] : this.params.state;
        return readState(this.episode, raw);
    }

    _saveState(state) {
        this.state = state;
        const key = stateKey(this.episode.id);
        try {
            this.deps.write(key, state, { openChat: false });
        } catch (e) {
            console.error('[episode] could not write the state global:', e);
        }
        this._writeDone(state);
        win().stateSync?.sync?.();
    }

    /**
     * ENG-10: awarenessEpisode.doneGlobal is set true once, when the last stage ends (state.stage
     * is null). An episode without the key writes nothing new.
     */
    _writeDone(state) {
        const name = this.episode.doneGlobal;
        if (!isStr(name) || state.stage) return;
        const g = this.globals;
        if (g && g[name] === true) return;
        try {
            this.deps.write(name, true, { openChat: false });
        } catch (e) {
            console.error('[episode] could not write the done global:', e);
        }
    }

    /** ENG-10: oncePerLearner, with the done global already true when the runner opens. */
    _seenAlready() {
        const name = this.episode.doneGlobal;
        if (this.episode.oncePerLearner !== true || !isStr(name)) return false;
        const g = this.globals;
        return !!g && g[name] === true;
    }

    // ── lifecycle ────────────────────────────────────────────────────────────

    init() {
        super.init();
        if (this.headerElement) this.headerElement.style.display = 'none';
        const root = el('div', 'epr-root');
        root.setAttribute('role', 'region');
        root.setAttribute('aria-label', 'Training');
        applyBrand(root, this.episode.brand);
        const kiosk = !this.facilitated;
        if (this.facilitated) root.classList.add('epr-facilitated');
        // C-ER1 (user pick B): in normal play the episode is a diegetic awareness kiosk - a
        // CSS-drawn bezel (the PC monitor's look: flat case, 2px borders, stepped corners) with
        // the X in its top strip. The screen wraps the content and scrolls inside, so the step
        // strip is never squeezed to a fixed aspect. A facilitated (shared-screen) run skips the
        // bezel and stays full-bleed for projection.
        this.container?.classList?.toggle?.('epr-kiosk', kiosk);
        this.root = root;

        const bar = el('div', 'epr-bar');
        this.stripHost = el('div', 'epr-strip');
        bar.appendChild(this.stripHost);
        root.appendChild(bar);

        this.body = el('div', 'epr-body');
        root.appendChild(this.body);

        if (kiosk) {
            const bezel = el('div', 'epr-kiosk-bezel');
            const top = el('div', 'epr-kiosk-top');
            const cap = el('div', 'epr-kiosk-cap');
            cap.textContent = 'Security Awareness';
            top.appendChild(cap);
            // D263: gate players did not know how to leave the kiosk. A short pixel-font hint sits
            // beside the X (strings.closeHint overrides it; '' drops it).
            const hint = isStr(this.strings.closeHint) ? this.strings.closeHint
                : (this.strings.closeHint === '' ? '' : CLOSE_HINT_TEXT);
            if (hint) top.appendChild(el('span', 'epr-kiosk-hint', hint));
            // R2 m2 (a): a kiosk is a diegetic device like the PC monitor, so it closes with the
            // themed steel X (the PC monitor's close look); the bar's SE overlay X has the same skin since D216.
            this.mountThemedCloseControl(top, 'Close', 'epr-kiosk-close');
            const screen = el('div', 'epr-kiosk-screen');
            screen.appendChild(root);
            bezel.appendChild(top);
            bezel.appendChild(screen);
            // K13 (D-batch4): the old chin (card slot, LED, READY label) was an empty strip; the bezel now wraps the screen.
            this.gameContainer.appendChild(bezel);
        } else {
            this.mountCloseControl(bar, 'Close');
            this.gameContainer.appendChild(root);
        }

        this.state = this._readState();
        // r1205 m1: resume the brief at the furthest card reached, not card 1.
        if (Number.isInteger(this.state.briefAt)) this.briefIndex = this.state.briefAt;
        this._reemitDefendDone();
        this.alreadySeen = this._seenAlready();
        this._settleCall();
        this._settleWorld();
        this._settleResearchNext();
        this._settleStepAwayWatch();
        // A pause carried back by a child's return or the triage reopen; only for a stage
        // that is done, and never once the episode has finished.
        const after = this.params.pauseAfter;
        this.pauseAfter = this.facilitated && isStr(after) && this.state.stage && this.state.done.includes(after)
            ? after : null;
        // EC1: the step-away panel, carried by the triage reopen only (memory, never stored).
        // The prompt shows until the player picks Look up or Carry on (stepAwayPicked, stored once), so
        // a close at the prompt and a reopen or reload shows it again. A debrief already seen or
        // finished never brings it back.
        this.stepAwayPanel = !this.facilitated && !this.alreadySeen && stepAwayOn(this.episode)
            && this.state.done.includes('defend') && this.state.stage === 'debrief'
            && this.state[this._defendBeat().pickedKey] !== true && this.state.debriefSeen !== true;
        this._beatPanel = this._pendingBeat();
        this._markResumed();
        this._holdCheckCard = this._skipsCheckCard();
        this.strip = this.deps.renderStepStrip(this.stripHost, {
            stages: stagesFor(this.episode), current: this.state.stage, done: this.state.done,
            skipped: this._skippedStages(), labels: this._stripLabels(), brand: this.episode.brand
        });
        this._render();
    }

    start() {
        super.start();
        this._focus();
        // A check opens its inbox at once: the inbox's opening screen is the one Start screen. The
        // launch card is drawn only if that launch fails, to show Start and the reason.
        if (this._holdCheckCard) {
            this.deps.schedule(() => {
                if (this._gone || !this.gameState.isActive || this._launch('check')) return;
                this._holdCheckCard = false;
                this._render();
                if (this.notice) this.notice.textContent = isStr(this.strings.launchFailed) ? this.strings.launchFailed : LAUNCH_FAILED;
                this._focus();
            }, 0);
        }
    }

    /** A self-paced check still to do, with the engine's own card words (authored ones are shown). */
    _skipsCheckCard() {
        return this.state?.stage === 'check' && !this.facilitated && !this.alreadySeen
            && !isObj(this.strings.stages?.check);
    }

    cleanup() {
        this._gone = true;
        this._clearSlipTimer();
        // A real close (not a child launch suspending this overlay) drops the kept compose picks.
        if (this.params?.suspended !== true && this.episode?.id) composeDrafts.delete(this.episode.id);
        const fromDebrief = this._debriefShown;
        // r1205 m1: the last brief card was reached, then the kiosk was closed with the X. Count the
        // brief as read (write the done global) instead of discarding the place and reopening on card 1.
        try {
            const s = this._readState();
            if (!this.facilitated && s.stage === 'brief' && s.briefRead === true) {
                this._saveState(completeStage(this.episode, s, 'brief'));
            }
        } catch (e) { console.error('[episode] could not finish the brief on close:', e); }
        // X1: only a finished debrief (Finish, in this window or before) counts as done. Closing the
        // unfinished results with the X or Esc is not: the stage stays debrief and the kiosk opens them again.
        let debriefDone = false;
        try { debriefDone = this._readState()?.done?.includes('debrief') === true; } catch (e) { /* no state to read */ }
        // A Cyber Aware learner who closed the results before Finish is told where they are; a child launch
        // suspending this overlay is not a close.
        const resultsWaiting = fromDebrief && !debriefDone && this.params?.suspended !== true && this._caWorld();
        // E3: closing the kiosk from a beat's waiting panel (picked Look up, done global not yet true)
        // leaves the beat live, so the automatic return is armed again from where the learner stands.
        const bp = this._beatPanel;
        const rewatch = bp && bp.mode === 'waiting' && bp.beat.resumeOnDone && !this.facilitated
            && this.state?.[`${bp.beat.pickedKey}Via`] === 'lookup' ? bp.beat : null;
        this._destroyView();
        if (fromDebrief) this._markDebriefSeen();
        this.strip?.destroy?.();
        this.strip = null;
        super.cleanup();
        // X1: a Cyber Aware episode asks whether to end once the debrief has been finished (systems/ending-check.js).
        // Not on a facilitated run (no game world there) and not on a re-read of the debrief.
        if (resultsWaiting) {
            // Held behind other toasts, it is dropped once the results have been finished
            const staleIf = () => this._readState()?.done?.includes('debrief') === true;
            try { win().gameAlert?.(CA_RESULTS_WAITING, 'info', CA_RESULTS_WAITING_TITLE, 7000, { whole: true, staleIf }); } catch (e) { /* a toast fault must never break the close */ }
        } else if (debriefDone && !this.facilitated && !this.rereading) {
            try { win().endingCheck?.confirmCaEnd?.({ config: win().breakEscapeConfig, lines: this._caSendOff || [], finished: isStr(this.strings.finished) ? this.strings.finished : undefined, ignore: this, reask: true }); } catch (e) { console.error('[episode] ending question failed:', e); }
        }
        if (rewatch) {
            try { this._startResumeWatch(rewatch); } catch (e) { console.error('[episode] could not restart the step-away watch:', e); }
        }
    }

    _destroyView() {
        try { this.view?.destroy?.(); } catch (e) { console.warn('[episode] view destroy failed:', e); }
        this.view = null;
        this._debriefShown = false;
        this._panelCue?.destroy();
        this._panelCue = null;
        this._unwatchReady();
        if (this.body) this.body.textContent = '';
    }

    _focus() {
        const target = this.body?.querySelector?.('.aw-band, h2, .aw-heading, button');
        try { target?.focus?.(); } catch (e) { /* focus is a nicety */ }
    }

    // ── stages ───────────────────────────────────────────────────────────────

    _render() {
        this._destroyView();
        const stage = this.state.stage;
        this.strip?.update?.({ current: stage, done: this.state.done, skipped: this._skippedStages() });
        if (this.rereading && this._canReread()) this._renderDebrief();
        else if (this.alreadySeen) this._renderFinished();
        else if (this._beatPanel && stage) this._renderBeat();
        else if (this.pauseAfter && stage) this._renderPause();
        else if (this.stepAwayPanel && stage === 'debrief') this._renderStepAway();
        else if (stage === 'debrief' && this._debriefHeld()) this._renderDebriefHold();
        else if (stage === 'brief') this._renderBrief();
        else if (stage === 'flip') this._renderFlip();
        else if (stage === 'debrief') this._renderDebrief();
        else if (stage === 'write' && this._renderOpenBookCall()) { /* the Ring again panel or a resumed call */ }
        else if (stage === 'check' && this._holdCheckCard) { /* the inbox opens instead */ }
        else if (stage && STAGE_COPY[stage]) this._renderLaunch(stage);
        else this._renderFinished();
    }

    _panel(heading, text) {
        const panel = el('section', 'epr-panel');
        const h = el('h2', 'epr-heading aw-heading', heading);
        h.tabIndex = -1;
        panel.appendChild(h);
        if (isStr(text)) panel.appendChild(el('p', 'epr-text', text));
        this.body.appendChild(panel);
        return panel;
    }

    /**
     * Phone on its side (CSS, 500px high or less): the panel's text scrolls in its own box, with the
     * "More below" cue, and the buttons sit beside it. Elsewhere the box takes no part in the layout.
     * Call it once the panel is filled.
     */
    _sideButtons(panel) {
        const box = el('div', 'epr-scrollbox');
        box.tabIndex = 0; // keys can scroll it
        for (const child of [...panel.children]) {
            if (!child.classList.contains('epr-button')) box.appendChild(child);
        }
        panel.insertBefore(box, panel.firstChild);
        this._panelCue?.destroy();
        this._panelCue = attachMoreBelowCue(box);
    }

    /** The facilitator's prompt for a stage, as an aside, in facilitated mode only. */
    _groupPrompt(host, stage) {
        if (!this.facilitated || !host) return null;
        const prompt = facilitatorPrompt(this.strings, stage);
        if (!prompt) return null;
        const aside = el('aside', 'epr-facilitator');
        aside.setAttribute('aria-label', 'Prompt for the group');
        aside.append(el('span', 'epr-facilitator-label', PAUSE_COPY.prompt), el('span', 'epr-facilitator-text', prompt));
        return aside;
    }

    _renderPause() {
        const after = this.pauseAfter;
        const panel = this._panel(PAUSE_COPY.heading, facilitatorPrompt(this.strings, 'pause') || PAUSE_COPY.text);
        panel.classList.add('epr-pause');
        const prompt = this._groupPrompt(panel, after);
        if (prompt) panel.appendChild(prompt);
        this._button(panel, PAUSE_COPY.next, () => {
            this.pauseAfter = null;
            this._render();
            this._focus();
        }, 'epr-resume');
        // EC1 (e): in an opted-in shell, the pause after the defend stage also offers Look up.
        if (after === 'defend' && stepAwayOn(this.episode) && this.state.done.includes('defend') && this._defendBeat()?.facilitated && !this._stepped(this._defendBeat()) && this._slipOnlyShowsLookUp()) this._lookUpButton(panel);
    }

    /** A1: a slipOnly beat's facilitated Look up shows only once the result is ready and slipped (a clean run has nothing to see). */
    _slipOnlyShowsLookUp() {
        const beat = this._defendBeat();
        if (!beat?.slipOnly) return true;
        return this._stepAwayReady(beat) && this.globals?.[beat.slipGlobal] !== true;
    }

    // ── the step-away panel (EC1) ────────────────────────────────────────────

    _renderStepAway() {
        const s = this.strings;
        const beat = this._defendBeat();
        // A1: a slip-gated beat decides from the saved result (saving, then slip or clean)
        const phase = this._slipPhase(beat);
        if (phase === 'saving') { this._renderSlipSaving(beat); return; }
        if (phase === 'clean' && beat.slipOnly) { this._carryOn(beat); return; }
        if (phase === 'slip') { this._renderSlipCard(beat); return; }
        const panel = this._panel(isStr(s.stepAwayHeading) ? s.stepAwayHeading : STEP_AWAY_COPY.heading,
            isStr(s.stepAway) ? s.stepAway : STEP_AWAY_COPY.text);
        panel.classList.add('epr-step-away');
        this._beatTagAndTime(panel, beat, true);
        this._lookUpButton(panel, beat);
        // a required beat is the practice scene itself: Go only, no way round it to the debrief
        if (beat?.required) { this._sideButtons(panel); return; }
        const skip = s[`${beat ? beat.strings : 'stepAway'}Skip`];
        this._button(panel, isStr(skip) ? skip : STEP_AWAY_COPY.carryOn, () => this._carryOn(beat), 'epr-carry-on aw-button-secondary');
        this._sideButtons(panel);
    }

    /**
     * A1: where a slip-gated post-defend beat stands, from synced globals alone (never stored):
     * null when the beat has no slipGlobal, the run is facilitated, the scene is done, the debrief was seen or
     * the saving card gave up (then today's card shows); 'saving' until readyGlobal is true; then 'slip' or 'clean'.
     */
    _slipPhase(beat) {
        if (!beat || !beat.slipGlobal || this.facilitated) return null;
        const g = this.globals;
        if (beat.doneGlobal && g?.[beat.doneGlobal] === true) return null;
        if (this.state?.debriefSeen === true) return null;
        if (this._slipFellBack.has(beat.id)) return null;
        if (!this._stepAwayReady(beat)) return 'saving';
        return g?.[beat.slipGlobal] === true ? 'clean' : 'slip';
    }

    /** A1: the saving card: heading, line, no buttons. Re-renders once the result has saved; falls back after SLIP_SAVE_WAIT_MS or a failed save. */
    _renderSlipSaving(beat) {
        const s = this.strings;
        const p = beat.strings;
        const heading = isStr(s[`${p}Heading`]) ? s[`${p}Heading`] : (isStr(s.stepAwayHeading) ? s.stepAwayHeading : STEP_AWAY_COPY.heading);
        const text = isStr(s[`${p}Saving`]) ? s[`${p}Saving`] : SLIP_COPY.saving;
        const panel = this._panel(heading, text);
        panel.classList.add('epr-step-away', 'epr-slip-saving');
        panel.querySelector('.epr-text')?.setAttribute('aria-live', 'polite');
        this._beatTagAndTime(panel, beat, false);
        this._watchReady(() => {
            if (this._gone || !this._stepAwayReady(beat)) return;
            this._clearSlipTimer();
            this._render();
            this._focus();
        }, beat.readyGlobal);
        const events = win().eventDispatcher;
        if (typeof events?.on === 'function') {
            const h = () => this._slipFallBack();
            events.on(SAVE_FAILED_EVENT, h);
            const prev = this._readyOff;
            this._readyOff = () => { prev?.(); try { events.off?.(SAVE_FAILED_EVENT, h); } catch (e) { /* no dispatcher */ } };
        }
        if (!this._slipTimer) {
            this._slipTimer = this.deps.schedule(() => { this._slipTimer = null; this._slipFallBack(); }, SLIP_SAVE_WAIT_MS);
        }
    }

    _clearSlipTimer() {
        if (this._slipTimer === null) return;
        try { this.deps.clearScheduled(this._slipTimer); } catch (e) { /* nothing to clear */ }
        this._slipTimer = null;
    }

    /**
     * A1: the result did not save in time (20 s, or the save gave up): today's card with Skip comes back, normal copy.
     * Its Go stays disabled until the result lands (the usual ready wait), so Go before the save does nothing.
     * A slipOnly beat carries on to the debrief. Once fallen back the card does not change in this page; a reload decides again.
     */
    _slipFallBack() {
        if (this._gone || !this.stepAwayPanel || this.state?.stage !== 'debrief') return;
        const beat = this._defendBeat();
        if (!beat || !beat.slipGlobal || this._slipFellBack.has(beat.id) || this._slipPhase(beat) !== 'saving') return;
        this._slipFellBack.add(beat.id);
        this._clearSlipTimer();
        if (beat.slipOnly) { this._carryOn(beat); return; }
        this._render();
        this._focus();
    }

    /** A1: the slip card: the beat's slip heading and line, the Go button only (no Skip). Go is the usual Look up. */
    _renderSlipCard(beat) {
        const s = this.strings;
        const p = beat.strings;
        const base = isStr(s.stepAwayHeading) ? s.stepAwayHeading : STEP_AWAY_COPY.heading;
        const heading = isStr(s[`${p}SlipHeading`]) ? s[`${p}SlipHeading`] : (isStr(s[`${p}Heading`]) ? s[`${p}Heading`] : base);
        const line = isStr(s[`${p}Slip`]) ? s[`${p}Slip`] : (isStr(s[p]) ? s[p] : STEP_AWAY_COPY.text);
        const panel = this._panel(heading, line);
        panel.classList.add('epr-step-away', 'epr-slip-card');
        this._beatTagAndTime(panel, beat, true);
        const goOwn = s[`${p}SlipGo`];
        const goLabel = isStr(goOwn) ? goOwn : (isStr(s[`${p}Go`]) ? s[`${p}Go`] : STEP_AWAY_COPY.lookUp);
        this._button(panel, goLabel, () => this._lookUp(beat), 'epr-look-up');
        this._sideButtons(panel);
    }

    /**
     * EC1/E3: whether the debrief must stay held behind the post-defend scene. Opt-in per beat
     * (holdDebrief: true; ca07 only). True when that beat is resumeOnDone with a done global, Look up was picked (via is not "carry", so not skipped), and the
     * done global is not yet true: the outcome is still playing out in the room, so a manual reopen of
     * the kiosk lands on the waiting card, never the debrief, until the scene finishes (and the watcher
     * brings the learner back). The scenario's backstop timers guarantee the done global eventually, so
     * the hold can never be permanent.
     */
    _debriefHeld() {
        if (this.facilitated || this.alreadySeen) return false;
        const beat = this._defendBeat();
        if (!beat || !beat.resumeOnDone || !beat.doneGlobal) return false;
        const s = this.state;
        if (beat.holdDebrief) {
            if (s[beat.pickedKey] !== true || s[`${beat.pickedKey}Via`] === 'carry') return false;
            return this.globals?.[beat.doneGlobal] !== true;
        }
        // A1: a slip beat holds the debrief behind its scene for a slipped player who pressed Go (Via lookup or resumed).
        // A missing Via counts as carry here, so a save picked before the shell gained slipGlobal is never held.
        if (!beat.slipGlobal) return false;
        const via = s[`${beat.pickedKey}Via`];
        if (s[beat.pickedKey] !== true || (via !== 'lookup' && via !== 'resumed')) return false;
        const g = this.globals;
        return g?.[beat.slipGlobal] !== true && g?.[beat.doneGlobal] !== true;
    }

    /** The held debrief's waiting card. It re-renders to the debrief once the beat's done global lands. */
    _renderDebriefHold() {
        const beat = this._defendBeat();
        const s = this.strings;
        const p = beat.strings;
        const heading = isStr(s[`${p}WaitingHeading`]) ? s[`${p}WaitingHeading`]
            : (isStr(s.stepAwayHeading) ? s.stepAwayHeading : STEP_AWAY_COPY.heading);
        // Opt-in (beat.outcomeGlobal + strings.<prefix>WaitingOutcome): once the outcome has happened in
        // the world but the scene is not over, the card says what happened, so a learner camping at the
        // kiosk (the modal hides the room's barks) still hears the result before the debrief.
        const outcomeText = s[`${p}WaitingOutcome`];
        const outcomeSeen = !!beat.outcomeGlobal && isStr(outcomeText) && this.globals?.[beat.outcomeGlobal] === true;
        const text = outcomeSeen ? outcomeText
            : (isStr(s[`${p}Waiting`]) ? s[`${p}Waiting`] : HOLD_COPY.waiting);
        const panel = this._panel(heading, text);
        panel.classList.add('epr-step-away', 'epr-world-beat', 'epr-debrief-hold');
        if (outcomeSeen) panel.classList.add('epr-hold-outcome');
        this._beatTagAndTime(panel, beat, false);
        const rerender = () => {
            this._render();
            this._focus();
        };
        // One watcher over the done global and (when opted in and not yet seen) the outcome global.
        const watched = [beat.doneGlobal];
        if (beat.outcomeGlobal && isStr(outcomeText) && !outcomeSeen) watched.push(beat.outcomeGlobal);
        this._watchReady(() => {
            if (this.globals?.[beat.doneGlobal] === true
                || (beat.outcomeGlobal && this.globals?.[beat.outcomeGlobal] === true)) rerender();
        }, watched);
        // The way out, so a learner who stays at the kiosk is never stuck: the same "I'm done out there" as the
        // normal waiting card. It stores the beat as carried on (which lifts the hold) and writes the done global.
        const own = s[`${p}Back`];
        this._button(panel, isStr(own) ? own : BEAT_COPY.back, () => this._carryOn(beat), 'epr-carry-on aw-button-secondary');
        this._sideButtons(panel);
    }

    /**
     * The tag line (above the heading) and the time line (under the body) of a beat card. The tag
     * is strings.<prefix>Tag, else the role's default; '' drops it. The time is strings.<prefix>Time,
     * shown only while the card offers the choice (`withTime`).
     */
    _beatTagAndTime(panel, beat, withTime) {
        const p = beat ? beat.strings : 'stepAway';
        const ownTag = this.strings[`${p}Tag`];
        const tag = typeof ownTag === 'string' ? ownTag : (ROLE_TAGS[beat?.role] || '');
        if (tag) panel.insertBefore(el('p', `epr-beat-tag epr-beat-tag-${beat?.role || 'scene'}`, tag), panel.firstChild);
        const time = this.strings[`${p}Time`];
        if (withTime && isStr(time)) {
            const line = el('p', 'epr-beat-time', time);
            const text = panel.querySelector('.epr-text');
            if (text) text.after(line); else panel.appendChild(line);
        }
    }

    /** E3: the step-away beat that follows defend (the legacy `stepAway: true` is this beat), or null. */
    _defendBeat() {
        return postDefendBeat(this.episode);
    }

    /**
     * E3: the panel of a beat that follows some other stage, shown in place of that stage's next
     * stage: "choose" (Look up and Carry on) until the beat is picked, then "waiting" (Carry on
     * only) on a reopen while its done global is set and still false. Null when none applies.
     * Facilitated runs skip a beat whose `facilitated` is false. Read from saved state, so a
     * reload before a pick shows the panel again.
     */
    _pendingBeat() {
        const state = this.state;
        if (this.alreadySeen || !state?.stage) return null;
        for (const beat of stepAwayBeats(this.episode)) {
            if (beat.after === 'defend') continue;
            if (this.facilitated && !beat.facilitated) continue;
            if (!state.done.includes(beat.after) || state.stage !== stageFollowing(this.episode, beat.after)) continue;
            if (this._stepped(beat)) continue;
            if (state[beat.pickedKey] !== true) return { beat, mode: 'choose' };
            const g = this.globals;
            if (beat.doneGlobal && state[`${beat.pickedKey}Via`] !== 'carry' && !(g && g[beat.doneGlobal] === true)) {
                return { beat, mode: 'waiting' };
            }
        }
        return null;
    }

    /** E3: whether Look up or Carry on was already chosen for the beat in this run (or, facilitated, this page load). */
    _stepped(beat) {
        return this._steppedAways.has(beat.id) || (this.facilitated && FACILITATED_STEPPED.has(`${this.episode.id}:${beat.id}`));
    }

    _markStepped(beat) {
        this._steppedAways.add(beat.id);
        if (this.facilitated) FACILITATED_STEPPED.add(`${this.episode.id}:${beat.id}`);
    }

    _renderBeat() {
        const { beat, mode } = this._beatPanel;
        const s = this.strings;
        const p = beat.strings;
        const heading = isStr(s[`${p}Heading`]) ? s[`${p}Heading`] : BEAT_COPY.heading;
        const text = mode === 'waiting'
            ? (isStr(s[`${p}Waiting`]) ? s[`${p}Waiting`] : BEAT_COPY.waiting)
            : (isStr(s[p]) ? s[p] : BEAT_COPY.text);
        const panel = this._panel(heading, text);
        panel.classList.add('epr-step-away', 'epr-world-beat');
        this._beatTagAndTime(panel, beat, mode === 'choose');
        if (mode === 'choose') this._lookUpButton(panel, beat);
        else if (beat.doneGlobal) {
            // the beat ended while the panel is up: move on to the next stage
            this._watchReady(() => {
                if (this.globals?.[beat.doneGlobal] !== true || this._beatPanel?.beat.id !== beat.id) return;
                this._beatPanel = null;
                this._markResumed();
                this._render();
                this._focus();
            }, beat.doneGlobal);
        }
        const own = s[`${p}${mode === 'waiting' ? 'Back' : 'Skip'}`];
        const fallback = mode === 'waiting' ? BEAT_COPY.back : BEAT_COPY.carryOn;
        this._button(panel, isStr(own) ? own : fallback, () => this._carryOn(beat), 'epr-carry-on aw-button-secondary');
        this._sideButtons(panel);
    }

    /**
     * Skip or "I'm done" (the class is still epr-carry-on): store the beat as picked (one boolean; a resumeOnDone beat also stores its Via),
     * write the beat's done global true once when it has one, and move on to the next stage.
     */
    _carryOn(beat) {
        this._markStepped(beat); // a facilitated run stores nothing, so remember it
        // the done-global write emits synchronously: stop listening and drop the panel first, so
        // the waiting listener cannot render the next stage as well
        this._unwatchReady();
        this._beatPanel = null;
        this._markStepAwayPicked(beat, beat.resumeOnDone ? 'carry' : null);
        const g = this.globals;
        if (beat.doneGlobal && !(g && g[beat.doneGlobal] === true)) {
            try {
                this.deps.write(beat.doneGlobal, true, { openChat: false });
                win().stateSync?.sync?.();
            } catch (e) {
                console.error('[episode] could not write the beat done global:', e);
            }
        }
        this.stepAwayPanel = false;
        this._beatPanel = null;
        this._render();
        this._focus();
    }

    /** Whether the beat's Look up is enabled: no ready global, or it is true. The legacy default is kit_defend_done. */
    _stepAwayReady(beat = this._defendBeat()) {
        const name = beat ? beat.readyGlobal : STEP_AWAY_READY_GLOBAL;
        if (!name) return true;
        const g = this.globals;
        return !!g && g[name] === true;
    }

    /** Look up, disabled until the beat's ready global is true (read now, then on its change event). */
    _lookUpButton(panel, beat = this._defendBeat()) {
        const post = !beat || beat.after === 'defend';
        const prefix = beat ? beat.strings : 'stepAway';
        const ownGo = this.strings[`${prefix}Go`];
        const label = isStr(ownGo) ? ownGo : (post ? STEP_AWAY_COPY.lookUp : BEAT_COPY.lookUp);
        const btn = this._button(panel, label, () => this._lookUp(beat), 'epr-look-up');
        // the note names the resolved Go label; every beat may replace the line with strings.<prefix>ReadyWait
        const fallback = `${label}${post ? STEP_AWAY_COPY.wait : BEAT_COPY.wait}`;
        const own = this.strings[`${prefix}ReadyWait`];
        const waitText = isStr(own) ? own : fallback;
        const note = el('p', 'epr-step-away-note', waitText);
        note.setAttribute('aria-live', 'polite');
        panel.appendChild(note);
        const sync = () => {
            const ready = this._stepAwayReady(beat);
            btn.disabled = !ready;
            note.hidden = ready;
        };
        sync();
        this._watchReady(sync, beat ? beat.readyGlobal : STEP_AWAY_READY_GLOBAL);
        return btn;
    }

    /** Calls fn when the named global (or any of an array of them) changes; one watch at a time. */
    _watchReady(fn, global = STEP_AWAY_READY_GLOBAL) {
        this._unwatchReady();
        const events = win().eventDispatcher;
        const names = (Array.isArray(global) ? global : [global]).filter(Boolean);
        if (!names.length || typeof events?.on !== 'function') return;
        const handler = () => { try { fn(); } catch (e) { /* the panel may be gone */ } };
        const events_ = names.map(g => `global_variable_changed:${g}`);
        events_.forEach(name => events.on(name, handler));
        this._readyOff = () => { try { events_.forEach(name => events.off?.(name, handler)); } catch (e) { /* no dispatcher */ } };
    }

    _unwatchReady() {
        const off = this._readyOff;
        this._readyOff = null;
        off?.();
    }

    /**
     * Look up: close the runner, then emit the beat's event once. A resumeOnDone beat first records
     * where the learner stands and starts the watcher that brings them back. The state is not
     * otherwise written (a post-defend beat's state already says debrief, so the success screen's
     * hold stays and a reopen lands on the debrief).
     */
    _lookUp(beat = this._defendBeat()) {
        if (!beat) return;
        if (this._stepped(beat) || !this._stepAwayReady(beat)) return;
        this._markStepped(beat);
        this._markStepAwayPicked(beat, beat.resumeOnDone ? 'lookup' : null);
        this.stepAwayPanel = false;
        this._beatPanel = null;
        this.pauseAfter = null;
        const episodeId = this.episode.id ?? null;
        if (beat.resumeOnDone && !this.facilitated) this._startResumeWatch(beat);
        if (this.gameState.isActive) this.close();
        try {
            const payload = beat.event === STEP_AWAY_EVENT ? { episodeId } : { episodeId, beatId: beat.id };
            win().eventDispatcher?.emit?.(beat.event, payload);
        } catch (e) {
            console.error('[episode] could not emit the step-away event:', e);
        }
    }

    /** E3: record the spot the learner stands on and start the watcher for a resumeOnDone beat. */
    _startResumeWatch(beat) {
        const id = this.episode.id;
        const p = this.params.player ?? win().player;
        const spot = p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: p.x, y: p.y } : null;
        spotHeld.add(id);
        try {
            Promise.resolve(this.deps.rememberSpot(spot)).catch((e) => console.error('[episode] could not record the step-away spot:', e));
        } catch (e) {
            console.error('[episode] could not record the step-away spot:', e);
        }
        watchStepAway({
            episode: this.episode, beat, reopen: this._reopenParams(), opener: this,
            globals: () => this.params.globals || win().gameState?.globalVariables || null,
            now: () => this.deps.now(),
            returnToSpot: () => { spotHeld.delete(id); return this.deps.returnToSpot(); },
            schedule: this.deps.schedule, clearScheduled: this.deps.clearScheduled
        });
    }

    /**
     * E3: any open of the runner other than the watcher's own ends a running watcher and forgets
     * the spot without a move: the learner is at the kiosk already and this open resumes at the next
     * stage anyway. Only touches world-play when a spot was actually recorded.
     */
    _settleStepAwayWatch() {
        const id = this.episode.id;
        stopStepAwayWatch(id);
        if (!spotHeld.delete(id)) return;
        try {
            Promise.resolve(this.deps.clearSpot()).catch((e) => console.error('[episode] could not clear the step-away spot:', e));
        } catch (e) {
            console.error('[episode] could not clear the step-away spot:', e);
        }
    }

    /**
     * E3: the first open at a resumeOnDone beat's next stage (watcher, kiosk click or reload)
     * turns its Via "lookup" into "resumed", once, so a later reload does not start the watcher.
     */
    _markResumed() {
        if (this.facilitated) return;
        const s = this.state;
        for (const beat of stepAwayBeats(this.episode)) {
            if (!beat.resumeOnDone || s[`${beat.pickedKey}Via`] !== 'lookup') continue;
            if (this._beatPanel?.beat.id === beat.id) continue; // still waiting
            this._markStepAwayPicked(beat, 'resumed');
        }
    }

    /**
     * Gate B D2: a step-away episode whose defend round reached the server with no event (every
     * confirmed-save retry failed, the pagehide keepalive flush landed) has <defendPrefix>complete
     * true and kit_defend_done false for good. On each open, re-emit the complete event once a sync
     * confirms (triage-starter.js reemitTriageComplete), so the shell's mapping sets
     * kit_defend_done. In the normal case kit_defend_done is already true and nothing is sent; a
     * successful re-emit is not repeated in this page even if no mapping sets the global.
     */
    _reemitDefendDone() {
        const g = this.globals;
        const id = this.episode.id;
        if (!g || !id || !stepAwayOn(this.episode) || REEMITTED.has(id)) return;
        const prefix = defendPrefix(id);
        if (g[`${prefix}complete`] !== true || g[STEP_AWAY_READY_GLOBAL] === true) return;
        // The set only adds outcome.messageGlobals; a set that cannot be read still re-emits complete
        let set = null;
        try { set = this.defendSet || null; } catch (e) { console.warn('[episode] could not read the defend set:', e); }
        let run = null;
        try {
            run = this.deps.reemitDone({ prefix, set, stillNeeded: () => this.globals?.[STEP_AWAY_READY_GLOBAL] !== true });
        } catch (e) {
            console.error('[episode] could not re-emit the defend round:', e);
            return;
        }
        Promise.resolve(run).then((r) => {
            if (Array.isArray(r?.emitted) && r.emitted.length) REEMITTED.add(id);
            // A1: the re-emit's own save gave up (not a skip): a saving card falls back at once, not after the timer
            if (r && r.confirmed === false && !r.skipped) this._slipFallBack();
        }).catch((e) => console.error('[episode] re-emitting the defend round failed:', e));
    }

    /**
     * A step-away beat was answered: store its picked flag (one boolean) and, for a resumeOnDone beat,
     * its Via ("lookup", "carry" or "resumed"; one short string), each only when it changes, so a
     * reopen or reload skips the prompt. A facilitated run stores nothing.
     */
    _markStepAwayPicked(beat = this._defendBeat(), via = null) {
        if (this.facilitated || !beat) return;
        const s = this._readState();
        const viaKey = `${beat.pickedKey}Via`;
        const wantVia = beat.resumeOnDone && via ? via : null;
        if (s[beat.pickedKey] === true && (!wantVia || s[viaKey] === wantVia)) return;
        const next = { ...s, [beat.pickedKey]: true };
        if (wantVia) next[viaKey] = wantVia;
        this._saveState(next);
        this.state = this._readState();
    }

    /** EC1 (d): the debrief view closed (Finish or the kiosk's X): release the step-away hold once (a CA world stays behind its end hold). */
    _markDebriefSeen() {
        if (!stepAwayOn(this.episode)) return;
        const s = this._readState();
        if (s.debriefSeen === true) return; // a debrief finished before the marker rode with Finish is backfilled here
        this._saveState({ ...s, debriefSeen: true });
    }

    _button(panel, label, onClick, cls = '') {
        const btn = el('button', `epr-button aw-button ${cls}`.trim(), label);
        btn.type = 'button';
        this.addEventListener(btn, 'click', (e) => {
            e.preventDefault?.();
            onClick();
        });
        panel.appendChild(btn);
        return btn;
    }

    _briefCards() {
        const cards = this.strings.briefCards;
        if (!Array.isArray(cards)) return [];
        return cards.filter((c) => isObj(c) && isStr(c.text) && c.text.trim());
    }

    /**
     * ENG-10: strings.briefCards, one card at a time with Back, Next and "Card n of m"; the last
     * card's button is strings.briefDone ("Got it") and completes the brief stage. Plain text, a
     * blank line starts a paragraph.
     */
    _renderBriefCards(cards) {
        const ep = this.episode;
        const last = cards.length - 1;
        const index = Math.min(Math.max(this.briefIndex || 0, 0), last);
        this.briefIndex = index;
        const card = cards[index];
        // r1205 m1: remember the furthest card reached and mark the brief read once the last card is
        // shown, so a close (the X) on the last card is not thrown away and a reopen resumes here.
        this._rememberBriefPos(index, index >= last);
        const panel = this._panel(isStr(card.heading) ? card.heading : (ep.brand?.name || this.params.title || 'Brief'));
        panel.classList.add('epr-brief-card');
        for (const para of card.text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)) {
            panel.appendChild(el('p', 'epr-text', para));
        }
        if (index === 0 && isStr(ep.scopeNote)) panel.appendChild(el('p', 'epr-scope se-notice', ep.scopeNote));
        const count = el('p', 'epr-card-count', `Card ${index + 1} of ${cards.length}`);
        count.setAttribute('aria-live', 'polite');
        panel.appendChild(count);
        const prompt = this._groupPrompt(panel, 'brief');
        if (prompt) panel.appendChild(prompt);
        const go = (to) => {
            this.briefIndex = to;
            this._render();
            this._focus();
        };
        if (index > 0) this._button(panel, BRIEF_COPY.back, () => go(index - 1), 'epr-back aw-button-secondary');
        if (index < last) this._button(panel, BRIEF_COPY.next, () => go(index + 1), 'epr-next');
        else this._button(panel, isStr(this.strings.briefDone) ? this.strings.briefDone : BRIEF_COPY.done, () => this._finishBrief(), 'epr-start epr-done');
        this._sideButtons(panel);
    }

    /**
     * r1205 m1/m2: persist the brief position. `index` is the card on screen; `reachedLast` is true
     * on the final card. A write happens only when something advanced, never on every re-render.
     */
    _rememberBriefPos(index, reachedLast) {
        if (this.facilitated) return;
        const s = this._readState();
        if (s.stage !== 'brief') return;
        const at = Math.max(Number.isInteger(s.briefAt) ? s.briefAt : 0, index | 0);
        const read = s.briefRead === true || reachedLast === true;
        if (s.briefAt === at && (s.briefRead === true) === read) return;
        this._saveState({ ...s, briefAt: at, briefRead: read });
    }

    /**
     * r1205 m2: "Got it" on the last brief card. Complete the brief, and in a Cyber Aware game world
     * (where the brief is the whole episode) close the kiosk at once, so the single "You're set"
     * success screen is the only end screen rather than an in-kiosk "Brief read" panel then the modal.
     */
    _finishBrief() {
        this._complete('brief');
        if (!this.state.stage && this._caWorld() && this.gameState.isActive) this.close();
    }

    _renderBrief() {
        const ep = this.episode;
        const cards = this._briefCards();
        if (cards.length) return this._renderBriefCards(cards);
        const panel = this._panel(ep.brand?.name || this.params.title || 'Brief', this.strings.brief);
        if (isStr(ep.scopeNote)) panel.appendChild(el('p', 'epr-scope se-notice', ep.scopeNote));
        const prompt = this._groupPrompt(panel, 'brief');
        if (prompt) panel.appendChild(prompt);
        this._button(panel, 'Start', () => this._complete('brief'), 'epr-start');
        this._sideButtons(panel);
    }

    /** The panel copy for a stage that opens another tool. */
    _stageCopy(stage) {
        // caepfix: the shared practice slot runs first in the defend stage.
        if (stage === 'defend' && practicePending(this.episode, this.state)) return practiceLaunchCopy(this.episode);
        // ENG-11: with a sort drill still to do, the defend panel opens the drill, not the inbox.
        if (stage === 'defend' && drillPending(this.episode, this.state)) return drillLaunchCopy(this.episode);
        // ENG-12: then the concern form, if the episode has one.
        if (stage === 'defend' && concernPending(this.episode, this.state)) return concernLaunchCopy(this.episode, this.globals);
        // ENG-13: then the privacy panel, if there is one.
        if (stage === 'defend' && privacyPending(this.episode, this.state)) return privacyLaunchCopy(this.episode);
        const copy = this._baseStageCopy(stage);
        // strings.stages.<stageId> { heading, text, button } replaces any of the three lines.
        const own = isObj(this.strings.stages) && isObj(this.strings.stages[stage]) ? this.strings.stages[stage] : null;
        if (!own || !copy) return copy;
        return { heading: isStr(own.heading) ? own.heading : copy.heading,
            text: isStr(own.text) ? own.text : copy.text,
            button: isStr(own.button) ? own.button : copy.button };
    }

    _baseStageCopy(stage) {
        if (stage === 'write' && writeKind(this.episode) === 'call') return CALL_COPY;
        if (stage === 'defend') {
            let set = null;
            try { set = this.defendSet; } catch (e) { console.warn('[episode] could not read the defend set:', e); }
            return defendCopy(this.episode, set, this.globals);
        }
        return STAGE_COPY[stage];
    }

    /**
     * ca03 Part C (open-book calls only). The write stage of a call that did not land and whose
     * session record says closed shows Ring again / Carry on, not the launch card. A call that is
     * still open (a reload, a forced conversation) is relaunched at once and resumes in place.
     * Returns true when it drew or launched something, false to fall through to the usual card.
     */
    _renderOpenBookCall() {
        const mode = callPanelState(this.episode, this._readState(), this.globals);
        if (mode === 'resume') {
            if (!this._resumedOnce) {
                this._resumedOnce = true;
                this._launch('write');
            }
            return true;
        }
        if (mode !== 'panel') return false;
        const c = isObj(this.strings.callAgain) ? this.strings.callAgain : {};
        const panel = this._panel(isStr(c.heading) ? c.heading : CALL_AGAIN_COPY.heading, isStr(c.text) ? c.text : CALL_AGAIN_COPY.text);
        this.notice = el('p', 'epr-notice');
        this.notice.setAttribute('aria-live', 'polite');
        panel.appendChild(this.notice);
        // The authored hint ladder for this many failed calls (no prep card shows it in open-book mode).
        const spec = (Array.isArray(this.social.pretextNpcs) ? this.social.pretextNpcs : []).find((n) => isObj(n) && n.callId === this._callId);
        const hint = hintLine(spec, this.globals);
        if (hint) {
            const p = el('p', 'pretext-hint epr-call-hint');
            p.textContent = hint;
            panel.insertBefore(p, this.notice);
        }
        this._button(panel, isStr(c.again) ? c.again : CALL_AGAIN_COPY.again, () => this._launch('write'), 'epr-launch epr-ring-again');
        this._button(panel, isStr(c.carryOn) ? c.carryOn : CALL_AGAIN_COPY.carryOn, () => this._carryOnFromCall(), 'epr-carry-on aw-button-secondary');
        return true;
    }

    /** Carry on after a failed open-book call: the write stage closes on the call's outcome, as a hand-back would. */
    _carryOnFromCall() {
        const outcome = this._callOutcome();
        if (!outcome) return;
        stopCallWatch(this.episode.id);
        const written = completeStage(this.episode, this._readState(), 'write', { sent: sentFromCall(this._callId, outcome) });
        this._saveState(skipMfaIfUnlanded(this.episode, written, outcome));
        this.pauseAfter = null;
        this._render();
    }

    _renderLaunch(stage) {
        // ca12 walk-in E1c: a desk-mode episode plays its defend stage in the room; the kiosk only shows progress.
        if (stage === 'defend' && deskModeOf(this.episode)) { this._renderDesk(deskModeOf(this.episode)); return; }
        const copy = this._stageCopy(stage);
        const panel = this._panel(copy.heading, copy.text);
        const prompt = this._groupPrompt(panel, stage);
        if (prompt) panel.appendChild(prompt);
        this.notice = el('p', 'epr-notice');
        this.notice.setAttribute('aria-live', 'polite');
        panel.appendChild(this.notice);
        // E14 F11: the compose draft is not kept across a close or reload, so a reopen starts the
        // message again. Say so on the launch panel, as the sort drill and concern form do.
        // strings.writeReloadNote: '' suppresses it; a compose write stage only (not a call).
        if (stage === 'write' && writeKind(this.episode) !== 'call') {
            const note = this.strings.writeReloadNote === '' ? ''
                : (isStr(this.strings.writeReloadNote) ? this.strings.writeReloadNote
                    : 'If you close or reload before you send, your draft starts again.');
            if (note) panel.appendChild(el('p', 'epr-reload-note se-notice', note));
        }
        this._button(panel, copy.button, () => this._launch(stage), 'epr-launch');
        // From the write stage, always offer a way back to research. A learner who closed the
        // browser without noting a contact or a fact the message needs is otherwise stuck with
        // Send disabled and no route back — the one restart-or-nothing dead end (P1 B1 blocker,
        // E5-2). Research reopens as a child; closing it leaves the write stage where it was.
        // The guess launch panel gets the same way back (A1): a learner who has not pinned a fact the
        // list needs can go and find it, and the next open rebuilds the list from the current notes.
        // Build has it too: the page builder asks for facts pinned in research, so a learner who
        // skipped the pins has a way to go and make them.
        if ((stage === 'write' || stage === 'guess' || stage === 'build') && stagesFor(this.episode).includes('osint')) {
            // It opens on the first site, where a fresh visit starts, not on the last page seen:
            // a learner coming back for something they missed needs every source in reach
            // (E1-E4 P4-10: index-based clicks landed on Friendface or Events after a return).
            this._button(panel, 'Back to research', () => this._launch('osint', { home: true }), 'epr-back-research');
        }
    }

    // ── the reception desk (ca12 walk-in, E1c and E1d) ──────────────────────────

    /**
     * The defend stage of a desk-mode episode. The first render writes `startGlobal` true (once; a
     * later render, or a reload, finds it set and writes nothing). With every item done the round is
     * finished in place; otherwise a plain-text status panel, with no list and no buttons, that
     * refreshes while it is open.
     */
    _renderDesk(cfg) {
        const g = this.globals;
        if (!this._deskStarted && !(g && g[cfg.startGlobal] === true)) {
            this._deskStarted = true;
            try { this.deps.write(cfg.startGlobal, true, { openChat: false }); } catch (e) { console.error('[episode] could not write the desk start global:', e); }
        }
        this._deskStarted = true;
        const progress = deskProgress(cfg, g);
        if (progress.complete && this._finishDesk(cfg)) return;
        // Complete but not scorable: say so, rather than a silent "6 of 6" with nothing to press.
        const text = progress.complete ? deskUnscoredText(this.strings) : deskStatusText(this.strings, progress);
        const panel = this._panel(deskHeading(this.strings), text);
        panel.classList.add('epr-desk');
        // A live region announces a change to a node that is already there, so a visitor done
        // updates this line in place; only the finish (or an unscorable finish) rebuilds the panel.
        panel.querySelector('.epr-text')?.setAttribute('aria-live', 'polite');
        if (!progress.complete) panel.appendChild(el('p', 'epr-text epr-desk-next', deskNextText(this.strings)));
        this._watchReady(() => {
            if (!this.gameState.isActive || this.state?.stage !== 'defend') return;
            const now = deskProgress(cfg, this.globals);
            const line = this.body?.querySelector('.epr-desk .epr-text');
            if (!now.complete && line) line.textContent = deskStatusText(this.strings, now);
            else this._render();
        }, Object.values(cfg.items).map((it) => it.done));
    }

    /**
     * E1d: every desk item is done, so score the answers the globals stand for, save the round and open
     * the debrief, all in this runner (the triage overlay never opens, so the list cannot come back).
     * Scored with the same call a reopened debrief makes (_rescoreDefend), saved by the starter's own
     * save (deps.saveResult, E1b). The save's confirmed sync is not awaited, as the live path does not.
     * Returns false when the round could not be scored (the status panel stays).
     */
    _finishDesk(cfg) {
        // Set once the round is scored and left set: the stage moving to debrief is what stops a second
        // finish; this only covers a re-entry while the save and measure below are running.
        if (this._deskFinishing) return true;
        let result = null;
        let answers = [];
        const set = this.defendSet;
        try {
            const probe = buildTriageMessages(set, { mailState: this.mailState, social: this.social, globals: this.globals || {} });
            answers = deskAnswers(cfg, this.globals, set, probe.messages, (id, value) => {
                if (this._deskWarned) return;
                this._deskWarned = true;
                console.error(`[episode] desk item '${id}' has an unrecognised verdict ${JSON.stringify(value)}; the ink must write trust, verify, delete or report`);
            });
            result = this._rescoreDefend(answers);
        } catch (e) {
            console.error('[episode] could not score the desk round:', e);
        }
        if (!result) return false;
        this._deskFinishing = true;
        const options = childLaunch(this.episode, 'defend')?.options || {};
        this.params.triageResult = result;
        try {
            this.deps.measure(result, measurementCtx(this.episode, set, options.stage || null, this.deps.now()));
        } catch (e) {
            console.error('[episode] recording the round failed:', e);
        }
        try {
            Promise.resolve(this.deps.saveResult({ set, stage: options.stage || null, conclusionTaskId: options.conclusionTaskId || null }, result))
                .catch((e) => console.error('[episode] saving the desk round failed:', e));
        } catch (e) {
            console.error('[episode] saving the desk round failed:', e);
        }
        const keep = debriefAfter(this.episode, 'defend') ? { defendProgress: answers } : {};
        this._saveState(completeStage(this.episode, this._readState(), 'defend', { defend: defendSummary(result), ...keep }));
        // D1: a full episode's post-defend beat opens in place after the desk, as it does after the triage round
        // (the same memory flag init sets; a reload derives it from the stored state). A twin keeps today's behaviour.
        if (variantOf(this.episode) === 'full' && !this.facilitated && stepAwayOn(this.episode) && this.state.stage === 'debrief'
            && this.state[this._defendBeat().pickedKey] !== true && this.state.debriefSeen !== true) {
            this.stepAwayPanel = true;
        }
        this._render();
        this._focus();
        return true;
    }

    /**
     * Step-strip label overrides. On a pretext-call episode (E3) the flip replays the call, not an
     * email, so the 'flip' step reads "The call" rather than the default "Your message" (E3-6).
     */
    _stripLabels() {
        // strings.stepLabels is the built home; ENG-01 adds episode.stepLabels, which wins.
        const own = isObj(this.strings.stepLabels) ? this.strings.stepLabels : null;
        const top = isObj(this.episode.stepLabels) ? this.episode.stepLabels : null;
        let base = writeKind(this.episode) === 'call' ? { flip: 'The call' } : undefined;
        // A consequence episode's flip is the montage of where the choices led (ENG-04).
        if (isMontage(this.episode)) base = { ...base, flip: 'Where it led' };
        return own || top ? { ...base, ...own, ...top } : base;
    }

    /**
     * Stages shown as skipped rather than done. A pretext call that did not land skips the
     * MFA-fatigue demo (there is no captured password to replay), yet the runner marks it done so
     * it can advance; the strip must show that step as skipped, not completed (E3-6, E3 N1).
     */
    _skippedStages() {
        const out = [];
        if (writeKind(this.episode) === 'call' && stagesFor(this.episode).includes('mfa')
            && (this.state?.done || []).includes('mfa')) {
            const outcome = this._callOutcome();
            if (outcome && outcome !== CALL_LANDED) out.push('mfa');
        }
        return out;
    }

    /** True when strings.flipDefenderLineByChoice has a non-empty line for this pretext template id. */
    _hasChoiceLine(templateId) {
        const by = this.strings?.flipDefenderLineByChoice;
        return isObj(by) && isStr(templateId) && isStr(by[templateId]);
    }

    _flipMessage() {
        if (!this.state.sent) return null;
        const set = this.defendSet;
        try {
            const out = resolvePlayerSent(flipEntry(this.episode, set), set, this.mailState, this.social,
                { globals: this.globals || {} });
            return out?.message || null;
        } catch (e) {
            console.error('[episode] could not rebuild the sent message:', e);
            return null;
        }
    }

    /**
     * What the flip shows: the sent email, the built page (E5) and the call (E3). `missed`
     * is true when something went but there is nothing to replay: a mail record with no
     * tells, or a call that did not land.
     */
    _flipProps() {
        const props = this._flipPropsBase();
        // CA R5: the attacker's haul (episode.flipHaul); the flip draws the rows whose condition holds.
        if (Array.isArray(this.episode?.flipHaul)) props.haul = this.episode.flipHaul;
        return props;
    }

    _flipPropsBase() {
        // flip.mode "montage" (ENG-04): every beat, with where the learner's choice led.
        if (isMontage(this.episode)) return montageProps(this.episode, this.state.mistakeChoices ?? null, { globals: this.globals || {}, evaluate: evaluateActionCondition });
        const sent = this.state.sent;
        const globals = this.globals || {};
        // ENG-02: a guess stage has no message, page or call to replay. It landed when the guesser wrote
        // its landed global; the flip then shows the victim's seat, else the did-not-land view.
        if (sent?.kind === 'guess') {
            const landed = guessLanded(this.episode, globals);
            const aftermath = landed ? flipAftermathFor(this.episode, { landed }) : null;
            // The spray needs the staff list. When the episode names a sprayedGlobal and the run never
            // set it, the flip must not say a spray opened accounts (only the stolen list did).
            const sprayName = isObj(this.episode?.guess) ? this.episode.guess.sprayedGlobal : null;
            const noSpray = landed && typeof sprayName === 'string' && !!sprayName && globals[sprayName] !== true;
            return { message: null, page: null, call: null, guess: landed, ...(noSpray ? { noSpray } : {}), missed: !landed, ...(aftermath ? { aftermath } : {}) };
        }
        // caepfix: a play stage (before the flip) has no message, page or call to replay. It landed when
        // the scene wrote play.landedGlobal; the flip then leads with strings.flipPlay.landed (and the
        // aftermath, if the episode carries one), else strings.flipPlay.missed.
        if (sent?.kind === 'play') {
            const landed = playLanded(this.episode, globals);
            const aftermath = landed ? flipAftermathFor(this.episode, { landed }) : null;
            return { message: null, page: null, call: null, play: true, missed: !landed, ...(aftermath ? { aftermath } : {}) };
        }
        if (sent?.kind === 'call') {
            const call = flipCall(this.episode, this.social, sent, globals, this.strings);
            return { message: null, page: null, call, missed: !call };
        }
        // The flip must follow the send's actual outcome. A mail send that did not land has
        // nothing to replay from the other side — the "they opened it and typed their password"
        // narrative would be false — so show the did-not-land view, as a failed call does (N2).
        const rec = sent?.recordId ? findSentRecord(this.mailState, sent.targetId ?? null, [sent.recordId]) : null;
        if (rec && rec.landed === false) return { message: null, page: null, call: null, missed: true };
        let message = this._flipMessage();
        // aw-ux2: a landed message with no scored tell is replayed (tells list empty) instead of the
        // "nothing to replay" view, but only when the episode authors a defender line for the pretext
        // the learner chose (strings.flipDefenderLineByChoice[templateId]); otherwise unchanged.
        if (!message && rec?.landed === true && this._hasChoiceLine(sent?.templateId)) {
            message = plainSentMessage(rec, flipEntry(this.episode, this.defendSet));
        }
        let page = null;
        try { page = flipPage(this.episode, this.social, globals); } catch (e) { console.error('[episode] could not rebuild the page:', e); }
        // Something went but there is nothing to replay. When the record says it landed (a careful
        // message with no tells), that is not a miss and gets its own line (flipLandedNoTells,
        // falling back to flipMissed); a record that cannot be found reads as a miss, as before.
        const nothing = !message && !page && !!sent?.recordId;
        const landedNoTells = nothing && rec?.landed === true;
        const out = { message, page, call: null, missed: nothing && !landedNoTells, landedNoTells };
        // ENG-01: the victim's seat, only for a landed mail or page (rec.landed === false returned above).
        const aftermath = (message || page) ? flipAftermathFor(this.episode, { landed: rec?.landed !== false }) : null;
        if (aftermath) out.aftermath = aftermath;
        return out;
    }

    _renderFlip() {
        this.view = this.deps.renderFlipView(this.body, {
            ...this._flipProps(),
            strings: this.strings,
            // aw2: the pretext the learner chose, so the flip can quote back a per-choice defender
            // line (strings.flipDefenderLineByChoice). A call has no pretext template; null there.
            templateId: this.state.sent?.templateId ?? null,
            globals: this.globals,
            onContinue: () => this._flipContinue()
        });
        this._prependPrompt('flip');
        // Phone on its side: what happened sits under the pinned Continue row, so say there is more
        const footer = this.body.querySelector('.aw-continue-row');
        this._panelCue?.destroy();
        this._panelCue = footer ? attachMoreBelowCue(this.body, { anySize: true, footer, footerInset: '16px' }) : null;
    }

    /**
     * The flip's Continue. When the episode authors an assistant block (ENG-06, E13), Continue
     * opens the authored assistant overlay in the flip region; on its normal close the runner
     * reopens (returnTo) and the stage advances to defend. Without the key, Continue completes
     * the flip exactly as before, so every built episode is unchanged.
     */
    /**
     * ca20 E3: at the flip the debrief recap becomes the card recap stored at the mistake stage
     * plus the wrong choices made in the world, saved once through the state patch (at most five
     * entries). {} when the episode has no world beats, so every other episode is unchanged.
     */
    _worldRecapPatch() {
        const world = worldSandboxRecap(this.episode, this.globals);
        if (!world.length) return {};
        const card = Array.isArray(this.state.sandbox) ? this.state.sandbox : [];
        return { sandbox: [...card.filter((r) => !world.some((w) => w.situation === r.situation)), ...world].slice(0, 5) };
    }

    /**
     * The assistant window's outcome strings, written to the globals the episode's own
     * `assistant.outcomeGlobals` names and nothing else (a stray name or a non-string is ignored).
     */
    _writeAssistantOutcomes(result) {
        const set = result?.setGlobals;
        const allowed = this.episode?.assistant?.outcomeGlobals;
        if (!isObj(set) || !isObj(allowed)) return;
        const names = Object.values(allowed).filter((n) => typeof n === 'string' && n);
        for (const [name, value] of Object.entries(set)) {
            if (names.includes(name) && typeof value === 'string') this.deps.write(name, value, { openChat: false });
        }
    }

    _flipContinue() {
        const config = this.episode.assistant;
        const recap = this._worldRecapPatch();
        if (!isObj(config)) { this._complete('flip', recap); return; }
        this._launching = 'flip';
        const child = this.launchChild('assistant-chat', socialOverlayParams({
            config,
            episodeId: this.episode.id ?? null,
            // E13 MA3: the sent pretext, so the summarise mode surfaces the branch the learner wrote.
            sentTemplateId: this.state.sent?.templateId ?? null,
            // batch 11 (E13 B2 finding 11): the assistant window hands back a recap of the wrong
            // outcomes (password left in, figures sent unchecked). It is kept in the state so the
            // debrief looks back at the assistant stage, not only the inbox. Absent/empty → no key.
            onComplete: (success, result) => {
                // A close with the draft guard unmet (finished: false) writes nothing and leaves the flip open.
                if (!isNormal(success, result) || result?.finished === false) return;
                this._writeAssistantOutcomes(result);
                this._completeWhileAway('flip', { ...recap, assistant: result?.recap ?? [] });
            }
        }));
        this._launching = null;
        if (!child) this._complete('flip', recap); // the scene did not open: do not strand the learner
    }

    /**
     * The result of `answers` scored with the live round's scorer over the built `messages`, in the
     * live result's shape (E1a: triage-result.js builds it for the live round, a reopened debrief
     * and the desk finish alike). The stage is the launch option's, else the set's, else 'mission', as in the live round.
     */
    _scoreAnswers(set, messages, answers) {
        const profile = set.scoringProfile === 'analyst' ? 'analyst' : 'awareness';
        const passPercent = this.deps.passPercent(set);
        const s = scoreTriage({
            messages, answers, profile,
            bands: set.bands, passPercent, scoring: set.scoring || null,
            caughtVerdicts: set.outcome?.messageCaughtVerdicts
        });
        const launched = childLaunch(this.episode, 'defend')?.options || {};
        return buildTriageResult(s, answers, { setId: set.id, stage: launched.stage || set.stage || 'mission', profile, passPercent, total: messages.length });
    }

    /**
     * Gate B D1: the debrief's result rebuilt from the stored verdicts (a step-away reopen), scored
     * by scoreTriage over the same built messages the triage round scored, so the cards and the
     * summary equal the live debrief's. Answers carry score and isPhish as the live result's do
     * (inbox-triage-minigame.js _buildResult). Null with no stored verdicts or no defend set.
     */
    _rescoreDefend(kept) {
        if (!Array.isArray(kept) || !kept.length) return null;
        try {
            if (!isObj(this.defendSet)) return null;
            // m-10: score the truth the live round scored (truthWhen resolved against the same globals and the stored answers).
            const set = withResolvedTruth(this.defendSet, this.globals || {}, kept);
            const { messages } = buildTriageMessages(set, { mailState: this.mailState, social: this.social, globals: this.globals || {} });
            return this._scoreAnswers(set, messages, kept);
        } catch (e) {
            console.warn('[episode] could not score the stored defend answers:', e);
            return null;
        }
    }

    /** Above a P7-B view, the stage's group prompt (facilitated mode). */
    _prependPrompt(stage) {
        const prompt = this._groupPrompt(this.body, stage);
        if (prompt) this.body.insertBefore(prompt, this.body.firstChild);
    }

    /** D263: a finished episode that ran a debrief can show it again (read only, memory only). */
    _canReread() {
        return !this.state.stage && this.state.done.includes('debrief') && stagesFor(this.episode).includes('debrief');
    }

    /** D286: the host option id the learner built the fake-check page on, read from the stored landing record (null if none). */
    _chosenHostId() {
        try { return flipPage(this.episode, this.social, this.globals)?.hostId ?? null; } catch (e) { return null; }
    }

    _renderDebrief() {
        const reread = this.rereading === true;
        const stored = this.state.defend || {};
        // EC1 (c): a step-away episode keeps the defend answers in the state, so the per-item
        // cards survive a look-up and a reload; every other episode passes an empty list as before.
        const kept = debriefAfter(this.episode, 'defend') && Array.isArray(this.state.defendProgress) ? this.state.defendProgress : [];
        // Gate B D1: the stored list keeps verdicts only (no score, no isPhish), so a reopen scores
        // it again with the live round's scorer; the stored figures win where both have one.
        let raw = this.params.triageResult;
        if (!isObj(raw)) {
            const rescored = this._rescoreDefend(kept);
            raw = rescored ? { ...rescored, ...stored, answers: rescored.answers } : { ...stored, answers: kept };
        }
        // aw1, aw4, aw6: the deployment's report route, shared rule of thumb and team size
        // (social.awareness, with the host page's breakEscapeConfig.awareness winning).
        const config = win().breakEscapeConfig;
        const settings = awarenessSettings(this.social, config);
        // Hide the per-learner score in facilitated mode (shared screen) and when the host hides
        // results (show_result false). hideScore strips the stored figures; showScore also drops the
        // report-rate percentage, which the stored result keeps. The item counts stay either way.
        const showScore = !this.facilitated && settings.showResult !== false;
        const result = showScore ? raw : hideScore(raw);
        // D227 A1: the round's result card was folded into the debrief, so the debrief opens with
        // the set's own band headline (shown even when the host hides the score, as the card did)
        // and, when scores show, the score in large type.
        const folded = foldsResult(this.episode, 'defend') && isObj(this.defendSet);
        const answersList = Array.isArray(raw?.answers) ? raw.answers : [];
        const resolvedSet = withResolvedTruth(this.defendSet, this.globals, answersList);
        const bandHeadline = folded ? foldedHeadline(raw, resolvedSet, this.globals, defendPrefix(this.episode.id)) : null;
        // A re-read changes nothing: no seen-mark on close, no Finish, no new write.
        this._debriefShown = !reread;
        this.view = this.deps.renderDebrief(this.body, {
            readOnly: reread,
            result,
            checkedLetIns: Object.entries(deskModeOf(this.episode)?.items || {}).filter(([, it]) => it.letInChecks).map(([id]) => id),
            showScore,
            folded,
            bandHeadline,
            weakestNudge: folded ? (several) => foldedWeakestNudge(resolvedSet, several) : null,
            set: resolvedSet,
            strings: this.strings,
            globals: this.globals,
            hostId: this._chosenHostId(),
            // CA 6B #3: the defend round ran with the episode trims when its set gives immediate
            // feedback (the triage minigame's episodeTrims getter; the stage here is always defend),
            // so the debrief names each sign with the same tick-box label the review card used.
            episodeTrims: isObj(resolvedSet) && resolvedSet.feedbackMode !== 'end',
            variant: variantOf(this.episode),
            reportRoute: reportRouteFor(this.episode, this.social, config),
            ruleOfThumb: settings.ruleOfThumb,
            teamSize: settings.teamSize,
            // E17 B2 finding: recap the scored sort-drill cards the learner put in the wrong bin.
            drillRecap: Array.isArray(this.state.drill?.recap) ? this.state.drill.recap : [],
            // batch 11: recap the sandbox choices and the assistant window outcomes the learner got
            // wrong, so the debrief is not only about the inbox. Empty (and so not rendered) for a
            // defend-only variant, which runs neither stage.
            sandboxRecap: Array.isArray(this.state.sandbox) ? this.state.sandbox : [],
            sandboxTally: sandboxTallyOf(this.episode, this.state),
            assistantRecap: Array.isArray(this.state.assistant) ? this.state.assistant : [],
            // batch 13: look back at the concern form's report (facts filed, required ones left
            // out, any conclusion left in). Null, and so not drawn, without a form record.
            concernRecap: concernRecap(this.episode, this.state.concern),
            // caepfix: whether the defend stage's practice slot was finished (false without a slot).
            practiceDone: this.state.practice?.done === true,
            onFinish: () => {
                // E15/E17 B2 finding: Finish must not drop the learner straight back to the world
                // (two toasts and a narration line were the only end signal). Completing the last
                // stage renders the clear "Episode finished" panel; the bar's Close then closes it.
                // CA R5 E2b: in a Cyber Aware game world Finish closes the kiosk and the "Episode complete"
                // question opens at once (its body carries the send-off), so there are two end surfaces, not three.
                if (this._caWorld()) {
                    this._caSendOff = this._sendOffLines();
                    this._saveState(completeStage(this.episode, this._readState(), 'debrief'));
                    this.pauseAfter = null;
                    this.close();
                    return;
                }
                this._sendOffDue = true; // the send-off shows under this fresh finish only
                this._complete('debrief');
                if (!this.gameState.isActive) this.close();
            }
        });
        this._prependPrompt('debrief');
    }

    /** CA R5 E2b: a Cyber Aware game world run (not facilitated, not a re-read of the debrief). */
    _caWorld() {
        return win().breakEscapeConfig?.missionTitleStyle === 'ca' && !this.facilitated && !this.rereading;
    }

    /** The send-off line and the optional replay line, as the Episode complete question shows them. */
    _sendOffLines() {
        const sendOff = typeof this.strings.sendOff === 'string' ? this.strings.sendOff : SEND_OFF_TEXT;
        const lines = [];
        if (sendOff.trim()) lines.push(sendOff);
        if (isStr(this.strings.replayLine) && this.strings.replayLine.trim()) lines.push(this.strings.replayLine);
        return lines;
    }

    /** X1: the in-world card in a Cyber Aware game, the plain "close this window" where there is no world. */
    _finishedText() {
        return win().breakEscapeConfig?.missionTitleStyle === 'ca' && !this.facilitated ? CA_FINISHED_TEXT : FINISHED_TEXT;
    }

    /** The bar's Close is the only Close: the panel says it is finished and nothing more. */
    _renderFinished() {
        const seen = this.alreadySeen;
        // E15/E17 B2 finding: the end of the episode must be unmistakable. A fresh finish reads
        // "Episode finished"; a reopen after it was seen keeps the quieter "Finished".
        const heading = seen ? 'Finished' : (isStr(this.strings.finishedHeading) ? this.strings.finishedHeading : 'Episode finished');
        const panel = this._panel(heading, seen && isStr(this.strings.alreadySeen) ? this.strings.alreadySeen
            : (seen ? ALREADY_SEEN_TEXT : (isStr(this.strings.finished) ? this.strings.finished : this._finishedText())));
        panel.classList.add('epr-finished');
        // batch-13 item 4: the send-off, once, right after Finish. A reopen of a finished episode
        // (or a once-per-learner "seen already") shows the panel without it.
        const due = this._sendOffDue === true && !seen;
        this._sendOffDue = false;
        const sendOff = typeof this.strings.sendOff === 'string' ? this.strings.sendOff : SEND_OFF_TEXT;
        if (due && sendOff.trim()) panel.appendChild(el('p', 'epr-send-off', sendOff));
        // F6: an optional replay line (strings.replayLine) under the send-off, fresh finish only.
        // No default: an episode that cannot be replayed simply leaves it out.
        if (due && isStr(this.strings.replayLine) && this.strings.replayLine.trim()) {
            panel.appendChild(el('p', 'epr-replay-line', this.strings.replayLine));
        }
        // D263: the debrief cannot be re-read from the bare panel, so offer it (shell strings.rereadLink).
        if (this._canReread() && this.strings.rereadLink !== '') {
            this._button(panel, isStr(this.strings.rereadLink) ? this.strings.rereadLink : REREAD_TEXT, () => {
                this.rereading = true;
                this._render();
                this._focus();
            }, 'epr-reread aw-button-secondary');
        }
        this._offerResult(panel);
        // Femi R1205 finding 5: in a Cyber Aware world run the player can answer "Keep looking around"
        // and reopen the kiosk to this finished panel. While the episode ending is still held, offer
        // the same "End the episode" the objectives panel carries, so the way to the conclusion screen is never
        // lost. Uses the window.endingCheck global (no new import), so the test harness copy lists are
        // unchanged.
        const ec = win().endingCheck;
        if (ec?.isCa?.() && ec?.caHeld?.() && ec?.hasHeld?.()) {
            const label = isStr(ec.heldLabel?.()) ? ec.heldLabel() : 'End the episode';
            this._button(panel, label, () => { ec.endHeld(); this.close(); }, 'epr-end-episode');
        }
        // Phone on its side: the replay line and links can sit under the fold, so say there is more.
        this._panelCue?.destroy();
        this._panelCue = attachMoreBelowCue(this.body);
    }

    /** A finished check can show its result again, read only. Not on a shared (facilitated) screen. */
    _offerResult(panel) {
        if (this.facilitated || foldsResult(this.episode, 'check') || this.state.stage || !this.state.done.includes('check')) return;
        const options = childLaunch(this.episode, 'check')?.options;
        const set = this.defendSet;
        if (!options || !set || !this.deps.hasStoredCheck(set, options.stage)) return;
        this._button(panel, 'See your result', () => this._launchTriage('check', options, true), 'epr-see-result');
    }

    /** { targetName } for the guesser's target line: the person's full (else first) name, or {} when unknown. */
    _guessTargetParams(id) {
        const people = Array.isArray(this.social?.people) ? this.social.people : [];
        const p = isStr(id) ? people.find((x) => x?.id === id) : null;
        const name = p?.forms?.full || p?.forms?.first || p?.name;
        return isStr(name) ? { targetName: name } : {};
    }

    _complete(stageId, patch = {}) {
        composeDrafts.delete(this.episode.id);
        this._saveState(completeStage(this.episode, this._readState(), stageId, patch));
        this.pauseAfter = this.facilitated && this.state.stage ? stageId : null;
        this._beatPanel = this._pendingBeat();
        if (this.gameState.isActive) {
            this._render();
            this._focus();
        }
    }

    // ── child launches (§2.3) ────────────────────────────────────────────────

    _launch(stage, opts = {}) {
        const spec = childLaunch(this.episode, stage);
        if (!spec) return;
        if (spec.kind === 'osint' && opts.home) spec.params = { ...spec.params, start: '@home' };
        let child = null;
        this._launching = stage; // read by returnParams() while launchChild builds returnTo
        if (spec.kind === 'osint') {
            child = this.launchChild(spec.sceneType, {
                ...spec.params,
                onComplete: (success, result) => {
                    if (isNormal(success, result)) this._completeWhileAway('osint');
                }
            });
        } else if (spec.kind === 'mail') {
            const target = this.episode.attack?.target ?? null;
            child = this.launchChild(spec.sceneType, {
                ...spec.params,
                // 2b: an empty Compose offers "Back to research". Mail closes as a normal exit; the reopened
                // runner sees this mark and opens research on its first site.
                // Only an episode with a research stage offers it (m6): otherwise the button would only reopen write.
                // The picks made so far ride back to the next compose open, in memory only (composeDrafts).
                ...(stagesFor(this.episode).includes('osint') ? { onBackToResearch: (picks) => {
                    researchNext.add(this.episode.id);
                    if (picks && typeof picks === 'object') composeDrafts.set(this.episode.id, picks); else composeDrafts.delete(this.episode.id);
                } } : {}),
                ...(this.state.stage === 'write' && composeDrafts.has(this.episode.id) ? { initialDraft: composeDrafts.get(this.episode.id) } : {}),
                // Record the send the moment it goes, not when the client closes: a reload with the
                // client open would otherwise lose it and leave write open for a second send.
                onSend: (message, composer, client, sendInfo) => {
                    const id = sendInfo?.record?.id;
                    if (sendInfo?.lockedOut || typeof id !== 'string') return;
                    composeDrafts.delete(this.episode.id);
                    this._recordWriteSend(target, [id]);
                },
                onComplete: (success, result) => {
                    if (!isNormal(success, result)) return; // aborted: stay on write
                    // An episode child now closes normally even with nothing sent, so returnTo
                    // reopens us on write (P1 m6/E5-11). Advance only when a message actually went.
                    const ids = Array.isArray(result?.sentIds) ? result.sentIds : [];
                    if (!ids.length) return;
                    this._recordWriteSend(target, ids);
                }
            });
        } else if (spec.kind === 'build') {
            child = this.launchChild(spec.sceneType, socialOverlayParams({
                ...spec.params,
                onComplete: (success, result) => {
                    // Closing the builder without attaching a page leaves Build open: an unscored page
                    // is not built, so Write would get no link. Reopening resumes the builder.
                    if (isNormal(success, result) && this._pageBuilt(result)) this._completeWhileAway('build');
                }
            }));
        } else if (spec.kind === 'mfa') {
            child = this.launchChild(spec.sceneType, socialOverlayParams({
                ...spec.params,
                onComplete: (success, result) => {
                    // A results table (ca03) can end a burst without a tap: stay on mfa until the player
                    // has a tap, or takes a locked-out loss on. Without a table `finished` is absent.
                    if (isNormal(success, result) && result?.finished !== false) this._completeWhileAway('mfa');
                }
            }));
        } else if (spec.kind === 'guess') {
            child = this.launchChild(spec.sceneType, socialOverlayParams({
                ...spec.params,
                // The "Target: <name>" line: guess.target is a social.people id.
                ...this._guessTargetParams(spec.params?.config?.target),
                onComplete: (success, result) => {
                    // Advance only once the rig has been switched off after every guess; closing
                    // part-way stays on the stage. The scene has already written the landed global.
                    if (isNormal(success, result) && result?.finished === true) {
                        this._completeWhileAway('guess', { sent: { kind: 'guess' } });
                    }
                }
            }));
        } else if (spec.kind === 'play') {
            // caepfix: every scene gets the optional `unsafeBeats` (ids, [] or null; see unsafeBeatsOf).
            // The stage completes only on a finished result: the scene reports `finished: true` from its
            // closing button, after writing landedGlobal in the same step. X (or any part-way close)
            // writes nothing, and the stage stays open to restart.
            const landedGlobal = this.episode.play?.landedGlobal;
            child = this.launchChild(spec.sceneType, socialOverlayParams({
                ...(isStr(landedGlobal) ? { landedGlobal } : {}),
                ...spec.params,
                unsafeBeats: unsafeBeatsOf(this._readState()),
                // The finished hour is kept from the end card until Continue, so a reload returns to the card.
                hourProgress: this._readState().hourProgress || null,
                onProgress: (ids) => this._saveHourProgress(ids),
                onComplete: (success, result) => {
                    if (isNormal(success, result) && result?.finished === true) {
                        this._completeWhileAway('play', { sent: { kind: 'play' } });
                    }
                }
            }));
        } else if (spec.kind === 'mistake') {
            child = this.launchChild(spec.sceneType, socialOverlayParams({
                ...spec.params,
                onComplete: (success, result) => {
                    // Advance only once every beat is answered; closing part-way stays on the stage.
                    if (isNormal(success, result) && result?.finished === true) {
                        const choices = result.mistakeChoices ?? {};
                        // batch 11 (E11 B2 finding 5): keep a recap of the wrong choices so the
                        // debrief can look back at them (mistakeChoices itself is cleared at the flip).
                        this._completeWhileAway('mistake', { mistakeChoices: choices, sandbox: sandboxRecap(this.episode, choices) });
                    }
                }
            }));
        } else if (spec.kind === 'call') {
            const world = worldFor(this.episode);
            // A world-play call places the learner first, so the launch is a promise (truthy);
            // it reports its own failure.
            child = world ? this._launchWorldCall(spec.params, world) : this._launchCall(spec.params);
        } else if (spec.kind === 'triage' && stage === 'defend' && practicePending(this.episode, this._readState())) {
            // caepfix: the practice slot comes first in the defend stage. It keeps `{ done: true }` only on a
            // finished result, so a reopen skips it; X (or any part-way close) keeps nothing and it restarts.
            const practice = this.episode.defend.practice;
            child = this.launchChild(practice.scene, socialOverlayParams(practiceLaunchParams(this.episode, this._readState(), this.globals, {
                onComplete: (success, result) => {
                    if (!isNormal(success, result)) return;
                    const record = practiceRecord(result);
                    if (record) this._saveState({ ...this._readState(), practice: record });
                }
            })));
        } else if (spec.kind === 'triage' && stage === 'defend' && drillPending(this.episode, this._readState())) {
            // ENG-11: the sort drill comes first in the defend stage. Its record is kept in the
            // state, so the panel then opens the inbox. A drill closed part-way keeps nothing.
            child = this.launchChild('sort-drill', socialOverlayParams(drillLaunchParams(this.episode, this._drillOverrides(), {
                onComplete: (success, result) => {
                    if (!isNormal(success, result)) return;
                    const record = drillRecord(result);
                    this._saveState({ ...this._readState(), drill: record });
                    this._writeRecordGlobals(drillGlobals(this.episode.id, record));
                }
            })));
        } else if (spec.kind === 'triage' && stage === 'defend' && concernPending(this.episode, this._readState())) {
            // ENG-12: the concern form follows any drill and comes before the inbox. Its record
            // is kept in the state, so the panel then opens the inbox. Closed part-way keeps nothing.
            child = this.launchChild('concern-form', socialOverlayParams(concernLaunchParams(this.episode, {
                onComplete: (success, result) => {
                    if (!isNormal(success, result)) return;
                    this._saveState({ ...this._readState(), concern: concernRecord(result) });
                }
            })));
        } else if (spec.kind === 'triage' && stage === 'defend' && privacyPending(this.episode, this._readState())) {
            // ENG-13: the privacy panel comes after the drill and before the inbox. Its record is
            // kept in the state. The panel reads the board's found facts and changes none of them.
            child = this.launchChild('privacy-panel', socialOverlayParams(privacyLaunchParams(this.episode, {
                social: this.social,
                globals: this.globals,
                onComplete: (success, result) => {
                    if (!isNormal(success, result)) return;
                    const record = privacyRecord(result);
                    this._saveState({ ...this._readState(), privacy: record });
                    this._writeRecordGlobals(privacyGlobals(this.episode.id, record));
                }
            })));
        } else if (spec.kind === 'triage') {
            child = this._launchTriage(stage, spec.options);
        }
        this._launching = null;
        if (!child && this.gameState.isActive && this.notice) this.notice.textContent = isStr(this.strings.launchFailed) ? this.strings.launchFailed : LAUNCH_FAILED;
        return child;
    }

    /** A deployment's per-card changes to the drill bank (breakEscapeConfig.awareness.sortDrillCards), or null. */
    _drillOverrides() {
        const o = win().breakEscapeConfig?.awareness?.sortDrillCards;
        return isObj(o) ? o : null;
    }

    // ── the pretext call (E3) ────────────────────────────────────────────────

    get _callId() {
        return writeKind(this.episode) === 'call' ? this.episode.attack.callId : null;
    }

    _callOutcome() {
        const id = this._callId;
        const v = id ? this.globals?.[callOutcomeKey(id)] : null;
        return isStr(v) ? v : null;
    }

    /**
     * E2: end a world hold. Writes the hold global true (a delta, once; a no-op when it already
     * is) so the mappings gated on it disarm, whatever ended the hold.
     */
    _writeHold(name) {
        if (!isStr(name) || this.globals?.[name]) return;
        this.deps.write(name, true, { openChat: false });
        win().stateSync?.sync?.();
    }

    /** On a reopen at the call's write stage with its outcome set, the call is over: move on. */
    _settleCall() {
        if (this.state.stage !== 'write' || !this._callId) return;
        const outcome = this._callOutcome();
        if (!outcome) return;
        // ca03 Part C: an open-book call that did not land leaves the write stage open (the kiosk
        // shows Ring again / Carry on, or resumes an open call); only got_it settles it here.
        if (callModeOf(this.episode) === 'openBook' && outcome !== CALL_LANDED) return;
        stopCallWatch(this.episode.id);
        // E2: a reload or early reopen while held settles the hold here (the stage state does
        // not yet record the call), so the flip opens with the global true.
        const hu = worldFor(this.episode)?.holdUntil;
        if (hu) this._writeHold(hu);
        const written = completeStage(this.episode, this.state, 'write', { sent: sentFromCall(this._callId, outcome) });
        this._saveState(skipMfaIfUnlanded(this.episode, written, outcome));
        this.pauseAfter = null;
    }

    /**
     * The osint-browser launch the prep card uses for its "Back to research" button (item 5): the
     * same scene and site list the write panel's Back-to-research opens, starting on the first site.
     * null when the episode has no research stage, so the prep shows no button.
     */
    _researchLaunch() {
        if (!stagesFor(this.episode).includes('osint')) return null;
        const spec = childLaunch(this.episode, 'osint');
        if (!spec || spec.kind !== 'osint') return null;
        return { scene: spec.sceneType, params: { ...spec.params, start: '@home' } };
    }

    /**
     * Open pretext-prep for the episode's call. A Close on the prep card returns here with the
     * stage unchanged. Begin replaces the prep with the phone chat, which has no way back, so
     * a watcher waits for the outcome global and for every overlay to close, then holds the
     * call for the flip and reopens the runner.
     */
    _launchCall(params, handBack = null, world = null) {
        const callId = params.callId;
        const spec = (Array.isArray(this.social.pretextNpcs) ? this.social.pretextNpcs : [])
            .find((c) => isObj(c) && c.callId === callId) || null;
        if (!spec) {
            console.error(`[episode] attack.callId "${callId}" is not a social.pretextNpcs callId`);
            return null;
        }
        const character = spec.character ?? null;
        const svc = win().socialInfluence;
        const cfg = svc?.getCharacterConfig?.(character) || this.social.characters?.[character] || {};
        const npcId = cfg?.channels?.phone || cfg?.channels?.person || null;
        const before = this._callOutcome();
        const reopen = this._reopenParams();
        const openBook = params.callMode === 'openBook' || callModeOf(this.episode) === 'openBook';
        const reportsBefore = openBook ? this._reportsCount() : null;
        const child = openBook ? this._startOpenBook(callId, npcId, handBack) : this.launchChild('pretext-prep', socialOverlayParams({ callId, character, npcId,
            // batch-12 item 5: when the episode has a research stage, hand the prep card a way back
            // to it. The prep opens research as its own child (so the player keeps their place and,
            // in a world-play call, their spot in the lobby) and returns to the card with the fact
            // now held. Without a research stage the field is absent and no button shows (E12 F1).
            researchLaunch: this._researchLaunch() }));
        if (child) {
            watchCall({
                episode: this.episode, callId, before, reopen, handBack, openBook, reportsBefore,
                hold: world?.holdUntil ? { until: world.holdUntil, maxMs: world.holdMaxMs } : null,
                now: () => this.deps.now(),
                writeHold: (name) => this._writeHold(name),
                globals: () => this.params.globals || win().gameState?.globalVariables || null,
                save: (state) => { this.deps.write(stateKey(this.episode.id), state, { openChat: false }); win().stateSync?.sync?.(); },
                schedule: this.deps.schedule, clearScheduled: this.deps.clearScheduled
            });
        }
        return child;
    }

    _reportsCount() {
        const g = this.globals || {};
        const n = Number(g[`pretext_${this._callId}_reports`]);
        return Number.isFinite(n) ? n : 0;
    }

    /**
     * ca03 Part C: start the open-book call, no prep card. A plain startMinigame, not launchChild:
     * a launchChild would give the chat a returnTo to this runner, and the watcher stops when the
     * runner is open. When the player leaves the chat part-way through a look-up (the osint
     * browser's X hands back with viaChild), the call reopens in place with startKnot absent. The
     * call then carries on from its saved session. Returns a truthy handle, or null when it cannot start.
     */
    _startOpenBook(callId, npcId, handBack) {
        const fw = win().MinigameFramework;
        const npc = win().npcManager?.getNPC?.(npcId) || null;
        const session = callSessionOf(this.episode, this.globals);
        const resume = session?.open === true;
        // A fresh call (the first, or Ring again on a closed one) starts a clean chat: the NPC's
        // chat history is memory only (never saved or synced), and without this the phone chat
        // would show the last call's lines above the new call. The pretext session record is
        // already new for a fresh call, so the debrief reads only the new call. A resumed call
        // (reload, look-up) keeps its history. Same rule as startPretextCall in interactions.js.
        if (!resume && npcId && typeof win().npcManager?.clearConversationHistory === 'function') {
            try { win().npcManager.clearConversationHistory(npcId); } catch (e) { /* no history to clear */ }
        }
        const launch = openBookLaunch(this.episode, this.social, npc, npcId, openBookBlanks(this.episode, this.social, this.globals), { resume });
        if (!launch || typeof fw?.startMinigame !== 'function') {
            console.error(`[episode] open-book call "${callId}" has no NPC to ring`);
            return null;
        }
        const params = {
            ...launch.params,
            onComplete: (success, result) => {
                if (!(result && result.aborted === true && result.viaChild === true)) return;
                if (fw._displacing) return;
                const again = openBookLaunch(this.episode, this.social, npc, npcId,
                    openBookBlanks(this.episode, this.social, win().gameState?.globalVariables || this.globals), { resume: true });
                if (again) fw.startMinigame(again.scene, null, { ...again.params, onComplete: params.onComplete });
            }
        };
        return fw.startMinigame(launch.scene, null, params) || null;
    }

    /**
     * World-play (ENG-05a): move the learner into the lobby in the costume, then open the same
     * pretext-prep card as any call. The watcher puts them back before the runner reopens for the
     * flip. If the lobby cannot be entered nothing is launched and the learner stays at the kiosk.
     */
    async _launchWorldCall(params, world) {
        const id = this.episode.id;
        const back = async () => {
            worldAway.delete(id);
            try { await this.deps.leaveWorld(world); } catch (e) { console.error('[episode] world hand-back failed:', e); }
        };
        const fail = async () => {
            await back();
            if (this.gameState.isActive && this.notice) this.notice.textContent = isStr(this.strings.launchFailed) ? this.strings.launchFailed : LAUNCH_FAILED;
            return null;
        };
        worldAway.add(id);
        let placed = false;
        try { placed = await this.deps.enterWorld(world); } catch (e) { console.error('[episode] world entry failed:', e); }
        if (!placed) return fail();
        this._launching = 'write'; // read by returnParams() while launchChild builds returnTo
        const child = this._launchCall(params, back, world);
        this._launching = null;
        return child || fail();
    }

    /**
     * A reopen with the learner still away (the prep card was closed, so no call ran): bring them
     * back. A no-op unless this module sent them away, so it costs nothing without `world`.
     */
    _settleWorld() {
        const world = worldFor(this.episode);
        if (!world || !worldAway.has(this.episode.id)) return;
        worldAway.delete(this.episode.id);
        // E2: a reopen inside the hold (the kiosk reached during the grace) ends it here.
        if (world.holdUntil && this._callOutcome()) this._writeHold(world.holdUntil);
        Promise.resolve(this.deps.leaveWorld(world)).catch((e) => console.error('[episode] world hand-back failed:', e));
    }

    /** 2b: mail's "Back to research" closed mail; open research once this reopened runner is up. */
    _settleResearchNext() {
        const id = this.episode?.id;
        if (!researchNext.has(id)) return;
        researchNext.delete(id);
        if (this.state.stage !== 'write') return;
        this.deps.schedule(() => { if (this.gameState?.isActive) this._launch('osint', { home: true }); }, 0);
    }

    /** Write a finished drill or panel's fixed-name globals (name -> value), once each. */
    _writeRecordGlobals(map) {
        for (const [name, value] of Object.entries(map)) {
            try { this.deps.write(name, value, { openChat: false }); } catch (e) { console.error('[episode] could not write a record global:', e); }
        }
        win().stateSync?.sync?.();
    }

    /** True when the episode's landing page is attached: the builder said so, or its stored record is built. */
    _pageBuilt(result) {
        if (result?.saved === true) return true;
        const pageId = this.episode?.attack?.landingPageId;
        if (typeof pageId !== 'string') return false;
        const rec = this.globals?.se_landing_pages?.[pageId];
        return !!rec && typeof rec === 'object' && rec.built === true;
    }

    /** A child's onComplete runs after this overlay has closed: save from the stored state. */
    _completeWhileAway(stageId, patch = {}) {
        this._saveState(completeStage(this.episode, this._readState(), stageId, patch));
    }

    /**
     * Complete the write stage from a sent record (at Send, and again at close). A save that would
     * change nothing is skipped, so the close after an at-Send save writes no second delta.
     */
    _recordWriteSend(target, ids) {
        const rec = findSentRecord(this.mailState, target, ids);
        const sent = sentFromRecord(rec, target);
        if (!sent) return; // no matching sent record: do not advance past write
        const before = this._readState();
        if (before.done.includes('write') && JSON.stringify(before.sent) === JSON.stringify(sent)) return;
        this._completeWhileAway('write', { sent });
    }

    /** The params this runner reopens with. */
    _reopenParams(extra = {}) {
        const { suspended, triageResult, resume, pauseAfter, stepAwayAfter, ...base } = this.params;
        return { ...base, ...extra, resume: true, suspended: false };
    }

    /** A child's return is a normal exit, so its stage is done: pause after it when facilitated. */
    returnParams() {
        return { resume: true, triageResult: null, pauseAfter: this.facilitated ? this._launching : null };
    }

    /**
     * The triage starter opens its own overlay; the runner steps aside as a suspended
     * parent (no onComplete of its own) and reopens itself from the triage onComplete.
     */
    _launchTriage(stage, options, review = false) {
        const holder = { launched: null };
        const reopenBase = this._reopenParams();
        const episode = this.episode;
        const set = this.defendSet;
        this.params.suspended = true;
        let launched = null;
        try {
            launched = this.deps.startTriage(null, {
                ...options,
                // The merged set (11 N15) and the awareness skin (the Report animation)
                ...(set ? { set } : {}),
                skin: 'awareness',
                // A debrief later in this episode carries the real-items cost and why lines, so the
                // triage result names the items only (disc_visible). A check ends on the result.
                debriefFollows: debriefAfter(episode, stage),
                // D227 A2/A3: compact tell rows and no sheet after a Trust (the triage minigame
                // applies them to a scored, immediate-feedback round only, never a check). A1: a
                // self-paced run folds the result card into the debrief; a facilitated run keeps it.
                episodeTrims: true,
                // The skipped check card said this; the inbox's opening screen says it instead.
                ...(this._skipsCheckCard() ? { answersRecorded: true } : {}),
                foldResult: foldsResult(episode, stage),
                // item 8 (E12 B2 finding 3): save each locked verdict so a reload mid-round resumes
                // where the learner was, and restore them when the round reopens. The triage
                // minigame uses these only when present, so every other scenario is unchanged.
                restoreAnswers: Array.isArray(this.state.defendProgress) ? this.state.defendProgress : null,
                onProgress: (answers) => this._saveTriageProgress(answers),
                onComplete: (success, result) => this._triageDone(stage, options, holder, reopenBase, episode, set, success, result),
                // See your result: nothing is saved or completed; closing it just brings the kiosk back
                ...(review ? { reviewOnly: true, onProgress: null, restoreAnswers: null, onComplete: (success, result) => {
                    if (isNormal(success, result)) win().MinigameFramework?.startMinigame?.('episode-runner', null, { ...reopenBase });
                } } : {})
            });
        } catch (e) {
            console.error('[episode] the triage starter failed:', e);
        }
        holder.launched = launched;
        if (!launched) this.params.suspended = false;
        return launched;
    }

    /** item 8: persist the in-progress triage verdicts without advancing the stage. */
    _saveTriageProgress(answers) {
        try {
            this._saveState({ ...this._readState(), defendProgress: Array.isArray(answers) ? answers : [] });
        } catch (e) {
            console.error('[episode] saving triage progress failed:', e);
        }
    }

    /** The play stage's finished hour (action ids), or null to drop it (Go again). Does not advance the stage. */
    _saveHourProgress(ids) {
        try {
            const s = { ...this._readState() };
            if (Array.isArray(ids) && ids.length) s.hourProgress = ids; else delete s.hourProgress;
            this._saveState(s);
        } catch (e) {
            console.error('[episode] saving the kept hour failed:', e);
        }
    }

    _triageDone(stage, options, holder, reopenBase, episode, set, success, result) {
        if (!isNormal(success, result)) return; // closed mid-round: the stage stays
        const readOnly = holder.launched?.readOnly === true || result?.reopened === true;
        if (!readOnly) {
            try {
                this.deps.measure(result, measurementCtx(episode, set, options.stage || null, this.deps.now()));
            } catch (e) {
                console.error('[episode] recording the round failed:', e);
            }
        }
        // EC1 (c): a step-away episode keeps the round's verdicts (the result's list, cleaned).
        const keep = debriefAfter(episode, 'defend') && stage === 'defend' && Array.isArray(result?.answers) && result.answers.length
            ? { defendProgress: result.answers } : {};
        const state = completeStage(episode, this._readState(), stage, { defend: defendSummary(result), ...keep });
        this._saveState(state);
        if (!state.stage) return; // a check mission ends with the triage result screen
        const fw = win().MinigameFramework;
        if (!fw?.startMinigame) return;
        const facilitated = episode.facilitated === true;
        fw.startMinigame('episode-runner', null, {
            ...reopenBase, triageResult: result, pauseAfter: facilitated ? stage : null,
            // EC1 (a): the step-away panel, for an opted-in, non-facilitated run.
            stepAwayAfter: !facilitated && stepAwayOn(episode) && stage === 'defend' ? stage : null
        });
    }

    // ── exit and test bridge ─────────────────────────────────────────────────

    closeResult() {
        return { episodeId: this.episode.id ?? null, stage: this.state?.stage ?? null, done: [...(this.state?.done || [])] };
    }

    getTestState() {
        const s = this.state || this._readState();
        return {
            ...super.getTestState(),
            episode: {
                id: this.episode.id ?? null,
                variant: variantOf(this.episode),
                stage: s.stage,
                done: [...s.done],
                sentHeld: !!s.sent,
                playHeld: s.sent?.kind === 'play',
                practiceDone: s.practice?.done === true,
                mistakeHeld: !!s.mistakeChoices,
                facilitated: this.facilitated,
                paused: !!(this.pauseAfter && s.stage),
                stepAwayPanel: !!(this.stepAwayPanel && s.stage === 'debrief'),
                slipPhase: this._slipPhase(this._defendBeat()),
                stepAwayReady: this._stepAwayReady(),
                beatPanel: this._beatPanel ? { id: this._beatPanel.beat.id, mode: this._beatPanel.mode } : null,
                debriefSeen: s.debriefSeen === true
            }
        };
    }
}

// ── the call watcher (module level: the runner is closed while the call runs) ─────

const callWatches = new Map(); // episode id -> { stop }
const composeDrafts = new Map(); // episode id -> compose picks kept across Back to research (memory only, never stored)
const researchNext = new Set(); // 2b: episode ids whose mail asked to go back to research
const worldAway = new Set();   // episode ids whose learner this module has moved into the world room (ENG-05a)
const stepAwayWatches = new Map(); // E3: episode id -> { stop }, the resumeOnDone watcher
const spotHeld = new Set();        // E3: episode ids with a step-away spot recorded in world-play

export function stopCallWatch(episodeId) {
    callWatches.get(episodeId)?.stop?.();
    callWatches.delete(episodeId);
}

/**
 * Wait for the pretext call to end. Heard: the outcome global changed (the change event) or
 * holds a value it did not hold at launch. Then, once no overlay is open (the chat and its
 * debrief have closed), write the write stage done with the call held, and reopen the runner.
 * If the runner is open again first (the prep card was closed), the watch ends. `handBack`
 * (optional, ENG-05a) runs before the reopen and when the watch gives up. Exposed for the tests.
 *
 * E2, the hold: `hold` is `{ until, maxMs }` (a global name and a cap). The outcome then no
 * longer hands back at once. The clock starts when the outcome is first seen; the watch waits
 * until the global `until` is truthy or `maxMs` has passed, and, as before, until no overlay is
 * open (a chat still open at the cap is waited out). When the hold ends on the cap, `writeHold`
 * writes the global true, so scenario mappings gated on it disarm; hand-back and reopen then
 * run once, on the next tick, after any overlay those mappings opened has closed. The four-hour
 * give-up writes the global only when a call outcome was heard. Without `hold` nothing here changes.
 */
export function watchCall({ episode, callId, before = null, reopen = {}, handBack = null, openBook = false, reportsBefore = null, hold = null, now = Date.now, writeHold = null, globals, save, schedule, clearScheduled }) {
    stopCallWatch(episode.id);
    const w = win();
    const key = callOutcomeKey(callId);
    const eventName = `global_variable_changed:${key}`;
    let heard = false;
    let timer = null;
    let ticks = 0;
    let endedAt = null; // E2: when the outcome was first seen
    let holdWritten = false; // E2: the cap write has been made; hand back on a later tick
    const holdOpen = (g) => !!hold && !g[hold.until];
    const endHold = (g) => { if (hold && !g[hold.until]) { try { writeHold?.(hold.until); } catch (e) { console.error('[episode] hold write failed:', e); } } };
    const onEvent = () => { heard = true; };
    const stop = () => {
        if (timer !== null) clearScheduled?.(timer);
        timer = null;
        try { w.eventDispatcher?.off?.(eventName, onEvent); } catch (e) { /* no dispatcher */ }
    };
    try { w.eventDispatcher?.on?.(eventName, onEvent); } catch (e) { /* no dispatcher */ }
    const tick = () => {
        timer = null;
        const fw = w.MinigameFramework;
        const current = fw?.currentMinigame || null;
        if (current && current._sceneType === 'episode-runner') { stopCallWatch(episode.id); return; }
        const g = globals() || {};
        const outcome = isStr(g[key]) ? g[key] : null;
        // ca03 Part C: an open-book call can end on the same outcome as the last (a second failed call),
        // so the reports counter, which finalisePretext raises on every failed call, also ends it.
        const reportsNow = Number(g[`pretext_${callId}_reports`]);
        const reported = reportsBefore !== null && Number.isFinite(reportsNow) && reportsNow > reportsBefore;
        const ended = outcome && (heard || outcome !== before || reported);
        if (ended && hold && endedAt === null) endedAt = now();
        // Held: not over until the global is true or the cap has passed (and no overlay is open).
        const held = ended && holdOpen(g) && now() - endedAt < hold.maxMs;
        if (ended && !current && !held) {
            // The cap write fires the hold global's mappings, which may open an overlay. Give them
            // one tick, then hand back once nothing is open (a failed write is not waited on twice).
            if (hold && !g[hold.until] && !holdWritten) {
                holdWritten = true;
                endHold(g);
                timer = schedule(tick, CALL_WAIT_MS);
                return;
            }
            stopCallWatch(episode.id);
            const finish = () => {
                // Open book, not landed: leave write open and reopen the runner at the kiosk, which shows
                // Ring again / Carry on. Only got_it closes the write stage.
                if (openBook && outcome !== CALL_LANDED) {
                    fw?.startMinigame?.('episode-runner', null, { ...reopen, pauseAfter: null });
                    return;
                }
                const written = completeStage(episode, readState(episode, g[stateKey(episode.id)]), 'write',
                    { sent: sentFromCall(callId, outcome) });
                const state = skipMfaIfUnlanded(episode, written, outcome);
                save(state);
                fw?.startMinigame?.('episode-runner', null, {
                    ...reopen,
                    pauseAfter: episode.facilitated === true ? 'write' : null
                });
            };
            // World-play (ENG-05a): the learner comes back to the kiosk room, and the costume
            // comes off, before the flip. Whatever the outcome, and even if the hand-back fails.
            if (typeof handBack === 'function') {
                Promise.resolve().then(handBack).catch((e) => console.error('[episode] world hand-back failed:', e)).then(finish);
            } else {
                finish();
            }
            return;
        }
        if (++ticks > CALL_WAIT_LIMIT) {
            console.warn(`[episode] ${episode.id}: call watch gave up after ${CALL_WAIT_LIMIT} ticks`);
            stopCallWatch(episode.id);
            // Only a heard call ends the hold: a learner who never finished the chat can retry and hold then.
            if (isStr(g[key]) && (heard || g[key] !== before)) endHold(g);
            if (typeof handBack === 'function') Promise.resolve().then(handBack).catch(() => {});
            return;
        }
        timer = schedule(tick, CALL_WAIT_MS);
    };
    callWatches.set(episode.id, { stop, tick });
    timer = schedule(tick, CALL_WAIT_MS);
    return { stop: () => stopCallWatch(episode.id), tick };
}

export function stopStepAwayWatch(episodeId) {
    stepAwayWatches.get(episodeId)?.stop?.();
    stepAwayWatches.delete(episodeId);
}

/**
 * E3 (resumeOnDone): after Look up on a beat with a done global, wait for that global to turn
 * true. Then, once no minigame is open for the grace (RESUME_GRACE_MS, so a closing bark finishes;
 * a chat that opens, or a walk under way, restarts the grace; a beat's own resumeGraceMs replaces it, and a beat's
 * resumeAfterGlobal holds the whole return until that global is true), move the learner to the recorded spot (`returnToSpot`,
 * which also forgets it) and reopen the runner at the next stage. Another open of the runner
 * (anything but `opener`, which is still closing) ends the watch with no move. Started by Look up
 * and, on a reload, by systems/episode-starter.js from the saved state. Gives up after four hours.
 * Exposed for the tests.
 */
export function watchStepAway({ episode, beat, reopen = {}, opener = null, globals, now = Date.now, returnToSpot = null, schedule, clearScheduled, graceMs = RESUME_GRACE_MS }) {
    stopStepAwayWatch(episode.id);
    const w = win();
    let timer = null;
    let ticks = 0;
    let graceAt = null;
    const stop = () => {
        if (timer !== null) clearScheduled?.(timer);
        timer = null;
    };
    const end = () => { stopStepAwayWatch(episode.id); };
    const tick = () => {
        timer = null;
        const fw = w.MinigameFramework;
        const current = fw?.currentMinigame || null;
        if (current && current._sceneType === 'episode-runner' && current !== opener) {
            // Another open: the learner is at the kiosk and that open resumes at the next stage. A runner
            // that Look up is still closing is not "another open".
            end();
            return;
        }
        const g = globals() || {};
        const done = g[beat.doneGlobal] === true && (!beat.resumeAfterGlobal || g[beat.resumeAfterGlobal] === true);
        // A learner still walking (to a character, say) is not free: the kiosk would open over the tap
        // that ends the walk, and the tap on the character would come back unrelated-minigame.
        const walking = typeof w.isPlayerWalking === 'function' && w.isPlayerWalking() === true;
        if (done && !current && !walking) {
            if (graceAt === null) graceAt = now();
            if (now() - graceAt >= (Number.isFinite(beat.resumeGraceMs) ? beat.resumeGraceMs : graceMs)) {
                end();
                const reopenNow = () => { fw?.startMinigame?.('episode-runner', null, { ...reopen }); };
                Promise.resolve().then(() => (typeof returnToSpot === 'function' ? returnToSpot() : null))
                    .catch((e) => console.error('[episode] step-away return failed:', e))
                    .then(reopenNow);
                return;
            }
        } else {
            graceAt = null;
        }
        if (++ticks > CALL_WAIT_LIMIT) {
            console.warn(`[episode] step-away watch gave up after ${CALL_WAIT_LIMIT} ticks; the episode stays closed`);
            end(); return;
        }
        timer = schedule(tick, CALL_WAIT_MS);
    };
    stepAwayWatches.set(episode.id, { stop, tick });
    timer = schedule(tick, CALL_WAIT_MS);
    return { stop: () => stopStepAwayWatch(episode.id), tick };
}

/** Whether the episode's debrief comes after `stage` (the triage result is then not the last word). */
export function debriefAfter(episode, stage) {
    const stages = stagesFor(episode);
    const at = stages.indexOf(stage);
    return at >= 0 && stages.indexOf('debrief') > at;
}

/**
 * D227 A1: whether the triage round for `stage` skips its result card, so the debrief opens with
 * the band headline and the score. A self-paced run with a debrief after the round; a facilitated
 * run (a shared screen that hides the per-learner score) keeps its result card as before.
 */
export function foldsResult(episode, stage) {
    // episode.foldResult === false opts out: the sort keeps its own result card (ca16, whose debrief waits
    // behind world beats, so the score would otherwise not be seen until then).
    return episode?.facilitated !== true && episode?.foldResult !== false && debriefAfter(episode, stage);
}

/**
 * D227 A1: the folded round's band headline: the live result's, else the band saved with the round
 * (`globals[<prefix>band]`, storedHeadline), else the set's band for its percent (an older save).
 */
export function foldedHeadline(result, set, globals = null, prefix = null) {
    if (!isObj(result)) return null;
    if (isStr(result.headline)) return result.headline;
    // The saved band belongs to the kept (best) round, whose percent is <prefix>percent; the result may be a
    // later, lower round. Match the key against the kept percent, the result's own when none is saved.
    const kept = prefix && globals && typeof globals === 'object' ? globals[`${prefix}percent`] : null;
    const percent = Number.isFinite(kept) ? kept : result.percent;
    if (!Number.isFinite(percent)) return null;
    const headline = storedHeadline(globals, prefix, percent, bandsFor(set?.bands, set?.scoringProfile));
    return isStr(headline) ? headline : null;
}

/**
 * D227 A1: the folded card's next step for the weakest skill when the set authors no `nudges` line:
 * the set's resultCopy.weakest ({it} becomes it/them), else the awareness line for its message kinds.
 */
export function foldedWeakestNudge(set, several = false) {
    const it = several ? 'them' : 'it';
    const own = isObj(set?.resultCopy) && isStr(set.resultCopy.weakest) ? set.resultCopy.weakest : null;
    if (own) return own.split('{it}').join(it);
    const kinds = (Array.isArray(set?.messages) ? set.messages : []).filter(isObj).map((m) => (isStr(m.kind) ? m.kind : 'email'));
    return awarenessWeakestLineFor(kinds, it);
}

function isNormal(success, result) {
    return success === true && !(result && result.aborted === true);
}

export default EpisodeRunnerMinigame;
