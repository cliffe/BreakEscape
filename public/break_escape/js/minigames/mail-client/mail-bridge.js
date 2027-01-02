// Mail bridge: the send path of the mail client (SE design 01 §3, N6, N17;
// contract 00 §10, §10a; rules in systems/phish-rules.js). Packet P1-F.
//
// The composer builds a message and hands it to the shell on Send. This module
// turns that into the judged outcome the player sees and the state the mission
// reads: it applies the target's boostIfGlobal / strictIfGlobal hooks, judges
// the message, renders the stored body, writes the Sent record and (for a
// data-only target) the delivery job to the mail scheduler, updates the metrics
// and the phish_<id>_attempts global, and builds the checklist DOM and the
// §3 gameResult transform.
//
// It also handles the `link` kind (01 N4, Phase 5): it fills message.linkInfo from
// the saved landing-page record before judging, and after a send that carries a built
// page it writes the best victim outcome back onto that record (07 betterVictim) and
// adds the capture note once, the first time the outcome becomes submitted (07 N11).
// A data-only target's reply is the text job scheduled here; a target with a
// `character` gets an ink job scheduled through the mail runner (P1-J), whose
// on_email run writes the reply in character.
//
// The judging logic stays in phish-rules.js (pure). This module reads window
// only through writeGlobal; everything it needs is passed in, so the helpers
// are unit-testable without a DOM.

import { evaluateMessage, CANONICAL, missReaction, missReplyText, callAwayAsk } from '../../systems/phish-rules.js';
import { writeGlobal } from '../../systems/global-writer.js';
import { heldFactIds, heldProvides } from './mail-composer.js';
import { linkInfoFor, describeVictimOutcome, betterVictim, captureGranted, buildRecord as buildLandingRecord }
    from '../landing-page-builder/landing-page-model.js';

// The mail runner (P1-J) is loaded lazily: only a send to a character target needs
// it, and keeping it off the module's static import graph lets the data-only bridge
// tests run without it. The import is primed when this module loads, so by the time
// any send happens the runner is resolved (core/game.js also imports it at startup,
// the same cached module) and `scheduleInkReplyLazy` can add the job synchronously
// within performSend (T2-3). Only a send before the import has settled takes the
// microtask fallback; a load failure is surfaced to the caller as a false return.
let _runnerModule = null;
let _runnerNs = null;
function primeRunner() {
    if (!_runnerModule) {
        _runnerModule = import('../../systems/mail-runner.js');
        _runnerModule.then((m) => { _runnerNs = m; }).catch(() => { /* data-only path: runner not present */ });
    }
    return _runnerModule;
}
primeRunner();

/** Schedule a character target's reply. Returns true when the job was added synchronously. */
function scheduleInkReplyLazy(scheduler, opts) {
    if (_runnerNs) {
        try { _runnerNs.scheduleInkReply(scheduler, opts); return true; }
        catch (e) { console.error('[mail-bridge] scheduleInkReply failed', e); return false; }
    }
    primeRunner().then((m) => {
        try { m.scheduleInkReply(scheduler, opts); } catch (e) { console.error('[mail-bridge] scheduleInkReply failed', e); }
    }).catch((e) => console.error('[mail-bridge] could not load mail-runner', e));
    return false;
}

const ICON = '/break_escape/assets/icons/';
const BODY_PARTS = ['greeting', 'pretext', 'ask'];
const isStr = (v) => typeof v === 'string' && v.length > 0;
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const arr = (v) => (Array.isArray(v) ? v : []);

/** phishTargets is an array in 00; accept a map keyed by id too. */
export function resolveTarget(social, targetId) {
    if (!isStr(targetId)) return null;
    const list = social && social.phishTargets;
    const targets = Array.isArray(list) ? list : Object.values(list || {});
    return targets.find((t) => t && t.id === targetId) || null;
}

/**
 * Record a capture through the capture client (window.submitSECapture, set by capture-client.js):
 * it mirrors the entry, queues a server-owned `captures` sync part and runs the sync. First wins,
 * so a resend never overwrites what the first landing recorded. `input` names the target and the
 * authored fiction (credential address/secret, or a foothold host/note), never anything the player
 * typed (captures.js). No static import is added; the harnesses stub window.submitSECapture.
 */
function recordCapture(globals, input) {
    if (typeof window !== 'undefined' && typeof window.submitSECapture === 'function') {
        window.submitSECapture(input);
        return;
    }
    console.error('recordCapture: window.submitSECapture missing; capture not recorded');
}

/** The payload-kit `link` item named by message.link (a kitId string), or null (01 N4). */
function linkKitOf(config, linkId) {
    if (!isStr(linkId)) return null;
    const kit = arr(config && config.payloadKit).find((k) => k && k.id === linkId);
    return kit && kit.kind === 'link' && isStr(kit.landingPageId) ? kit : null;
}

/** The landing-page definition for a pageId (00 §11a; social.landingPages is an array). */
function findLandingPage(social, pageId) {
    if (!isStr(pageId)) return null;
    const list = social && social.landingPages;
    const pages = Array.isArray(list) ? list : Object.values(list || {});
    return pages.find((p) => p && p.id === pageId) || null;
}

/** The saved page record (se_landing_pages[pageId]) from the live globals, or null. */
function landingRecord(globals, pageId) {
    const pages = isObject(globals && globals.se_landing_pages) ? globals.se_landing_pages : null;
    return pages && isObject(pages[pageId]) ? pages[pageId] : null;
}

/**
 * SE lockout on the mail channel (00 §8, S10): a send to a social character who is
 * locked out on email is refused before evaluateMessage runs, so nothing is judged
 * or consumed (01 §3). window.socialInfluence exists only for a scenario with
 * social.characters, so shipped mail paths and the data-only bridge tests (no
 * window, no social service) are untouched. Returns true, and shows the one-line
 * refusal, when the send is refused.
 */
function mailChannelLocked(target) {
    const svc = (typeof window !== 'undefined') ? window.socialInfluence : null;
    const characterId = target && target.character;
    if (!svc || typeof svc.isLockedOut !== 'function' || !isStr(characterId)) return false;
    if (!svc.isLockedOut(characterId, 'email')) return false;
    const name = svc.getCharacterConfig?.(characterId)?.displayName || '';
    const text = name ? `${name} will not read your mail right now.` : 'They will not read your mail right now.';
    (window.gameAlert || window.showNotification)?.(text, 'warning', '', 2500);
    return true;
}

/**
 * Apply boostIfGlobal / strictIfGlobal (00 §7): boost relaxes a factor
 * (demote to advisory, so it no longer gates), strict tightens one (promote to
 * required). Returns a modified COPY so the stored target is never mutated, or
 * the original when no hook is set (the judge stays pure, 01 §3).
 */
export function applyFactorBias(target, globals = {}) {
    if (!isObject(target)) return target;
    const boost = isObject(target.boostIfGlobal) ? target.boostIfGlobal : null;
    const strict = isObject(target.strictIfGlobal) ? target.strictIfGlobal : null;
    if (!boost && !strict) return target;

    const req = new Set();
    const adv = new Set();
    if (Array.isArray(target.factors)) {
        for (const f of target.factors) {
            if (!f || !isStr(f.id)) continue;
            (f.mode === 'required' ? req : adv).add(f.id);
        }
    } else {
        for (const id of arr(target.requiredFactors)) req.add(id);
        for (const id of arr(target.advisoryFactors)) adv.add(id);
    }
    let changed = false;
    if (boost) {
        for (const [globalName, factor] of Object.entries(boost)) {
            // Compare with === true (N-5): boost/strict name boolean flag globals
            // (00 §7: "reset_granted_pierce", "helpdesk_alerted"). A character's influence is the
            // separate route (00 §7: read by the on_email ink, not wired here), and it is a number
            // where 0 is falsy and a negative value is truthy, so only an explicit true flips a factor.
            if (globals[globalName] === true && req.has(factor)) { req.delete(factor); adv.add(factor); changed = true; }
        }
    }
    if (strict) {
        for (const [globalName, factor] of Object.entries(strict)) {
            if (globals[globalName] === true && !req.has(factor)) { req.add(factor); adv.delete(factor); changed = true; }
        }
    }
    if (!changed) return target;
    const copy = { ...target, requiredFactors: [...req], advisoryFactors: [...adv] };
    delete copy.factors;
    return copy;
}

/**
 * value-id -> display label, so a rendered body and a From line read in words.
 * Built from the player's held facts' `provides` (the same source the composer
 * offers), plus each person's own address for an `<id>_address` value id.
 */
export function buildValueLabels(social, globals = {}) {
    const labels = {};
    const intelFacts = isObject(social && social.intelFacts) ? social.intelFacts : {};
    const entries = heldProvides(heldFactIds(intelFacts, globals), intelFacts);
    for (const e of entries) {
        if (isStr(e.value) && !(e.value in labels)) labels[e.value] = e.label || e.value;
    }
    for (const p of arr(social && social.people)) {
        if (p && isStr(p.id) && isStr(p.address)) {
            const key = `${p.id}_address`;
            if (!(key in labels)) labels[key] = p.address;
        }
    }
    return labels;
}

function fillTemplate(text, slots, slotMap, labels, account) {
    return String(text).replace(/\{([a-zA-Z0-9_]+)\}/g, (whole, key) => {
        if (key === 'account_name') return account ? (account.displayName || account.address || '') : '';
        if (key === 'account_address') return account ? (account.address || '') : '';
        const valueId = slotMap[key];
        if (!isStr(valueId)) return '';
        return labels[valueId] ?? valueId;
    });
}

/** The rendered, stored body (00 §10a): greeting, pretext and ask, blanks filled. */
export function renderBodyText(message, templates, account, labels = {}) {
    const tpls = isObject(templates) ? templates : {};
    const chosen = (message && message.templates) || {};
    const slotMap = (message && message.slots) || {};
    const lines = [];
    for (const part of BODY_PARTS) {
        const tpl = tpls[chosen[part]];
        if (!tpl || !isStr(tpl.text)) continue;
        const slots = arr(tpl.slots);
        lines.push(fillTemplate(tpl.text, slots, slotMap, labels, account));
    }
    return lines.filter((l) => l.trim().length).join('\n\n');
}

/**
 * The hidden line carried on the stored record (E13 AI-assistant injection): a chosen template's
 * `hiddenText` (slots filled), concealed behind the mail reader's "Show hidden text" reveal rather
 * than shown in the visible body. Empty when no chosen template authors a hiddenText, so ordinary
 * mail — and every mission — is unchanged. The label of the first that authors one is returned too.
 */
export function renderHiddenText(message, templates, account, labels = {}) {
    const tpls = isObject(templates) ? templates : {};
    const chosen = (message && message.templates) || {};
    const slotMap = (message && message.slots) || {};
    const lines = [];
    let label = '';
    for (const part of BODY_PARTS) {
        const tpl = tpls[chosen[part]];
        if (!tpl || !isStr(tpl.hiddenText)) continue;
        lines.push(fillTemplate(tpl.hiddenText, arr(tpl.slots), slotMap, labels, account));
        if (!label && isStr(tpl.hiddenTextLabel)) label = tpl.hiddenTextLabel;
    }
    return { text: lines.filter((l) => l.trim().length).join('\n\n'), label };
}

/** The claimed From as displayed (00 §10a): the account itself, or the resolved blanks. */
export function resolveHeaderDisplay(message, account, labels = {}) {
    const hf = (message && message.headerFrom) || {};
    const forced = hf.account === true || !(account && account.spoofsFrom === true);
    if (forced || !isStr(hf.name)) {
        return { name: account ? (account.displayName || account.address || '') : '',
                 address: account ? (account.address || '') : '' };
    }
    return {
        name: labels[hf.name] ?? hf.name,
        address: isStr(hf.address) ? (labels[hf.address] ?? hf.address) : ''
    };
}

/** The subject text for a chosen subject id (stored and used for the Re: reply). */
export function subjectTextOf(target, subjectId) {
    const s = arr(target && target.subjects).find((x) => x && x.id === subjectId);
    return s && isStr(s.text) ? s.text : '';
}

/** thread key: "<character>:<accountId>", or "<targetId>:<accountId>" for a data-only target (00 §13). */
export function threadKey(target, accountId) {
    const who = isStr(target && target.character) ? target.character : (target && target.id);
    return `${who}:${accountId}`;
}

/**
 * Increment the per-target metrics (00 §10a). Returns the updated entry; the
 * caller writes phish_<id>_attempts = entry.sent. `calledAway` (a landed call-away ask) counts the
 * send only: it is neither a landing nor a miss.
 */
export function updateMetrics(metrics, targetId, landed, { calledAway = false } = {}) {
    if (!isObject(metrics[targetId])) metrics[targetId] = { sent: 0, failed: 0, landed: 0, firstTryLanded: false };
    const m = metrics[targetId];
    // A restored or trimmed save may carry an entry missing some counters; initialise them so
    // the increments below never produce NaN.
    if (!Number.isFinite(m.sent)) m.sent = 0;
    if (!Number.isFinite(m.failed)) m.failed = 0;
    if (!Number.isFinite(m.landed)) m.landed = 0;
    if (typeof m.firstTryLanded !== 'boolean') m.firstTryLanded = false;
    const firstSend = m.sent === 0;
    m.sent += 1;
    if (calledAway) return m;
    if (landed) { m.landed += 1; if (firstSend) m.firstTryLanded = true; }
    else m.failed += 1;
    return m;
}

/** red-flag strings for the §3 gameResult transform (failed factors + tells). */
function redFlagsOf(result) {
    const out = [];
    for (const f of arr(result && result.factors)) {
        if (!f.pass && isStr(f.redFlag)) out.push(f.redFlag);
    }
    return out;
}
function tellStringsOf(result) {
    const out = [];
    for (const id of arr(result && result.tells)) {
        const rf = CANONICAL[id] && CANONICAL[id].redFlag;
        if (isStr(rf)) out.push(rf);
    }
    return out;
}

/** The 01 §3 "Closing the client" gameResult transform for one send. */
export function gameResultOf(result, targetId, { calledAway = false } = {}) {
    if (!result) {
        return { targetId: targetId || null, landed: null, redFlags: [], tells: [], outcome: 'sent' };
    }
    return {
        targetId: targetId || null,
        landed: result.landed === true,
        redFlags: redFlagsOf(result),
        tells: tellStringsOf(result),
        // A landed call-away ask sends them off their desk; it never reads as the person won.
        outcome: result.landed !== true ? 'failed' : (calledAway ? 'called_away' : 'landed')
    };
}

// The composed-message fields the withReply re-judge reads (evaluateMessage,
// renderBodyText, resolveHeaderDisplay). Only these are persisted on the sent
// record's pendingMessage, bounding the stored object to a known key set (P5-R F2).
const PENDING_MESSAGE_KEYS = Object.freeze([
    'fromAccount', 'to', 'targetId', 'subject', 'headerFrom',
    'templates', 'slots', 'attachment', 'attachmentKind',
    'link', 'linkText', 'linkInfo', 'inReplyTo'
]);

function trimPendingMessage(message) {
    const out = {};
    if (!isObject(message)) return out;
    for (const k of PENDING_MESSAGE_KEYS) {
        if (message[k] !== undefined) out[k] = message[k];
    }
    return out;
}

// ─────────────────────────────────────────────────────── the send orchestration

/**
 * Judge a built message and commit its record, job and metrics to the scheduler
 * (01 §3, N6/N17). `scene` supplies the live scheduler, social data, globals,
 * account and clock. Returns { result, record, target, gameResult, claimedFrom }.
 * `result` is null for a non-target recipient (kept in Sent, never judged, 01 §2).
 */
export function performSend(scene, message) {
    const scheduler = scene.scheduler;
    const social = scene.social || {};
    const globals = scene.globals || {};
    const account = scene.account;
    const config = scene.config || {};
    const mailState = scene.mailState;
    const accountId = account ? account.id : (message && message.fromAccount) || null;
    const mailboxId = account ? account.mailbox : null;
    const labels = buildValueLabels(social, globals);
    const target = resolveTarget(social, message && message.targetId);

    // A non-target recipient: stored in Sent, never judged, delivers nothing (01 §2).
    if (!target) {
        const record = buildRecord({ message, result: null, account, social, labels, subjectText: message && message.subject ? String(message.subject) : '', target: null, accountId, payloadKit: config.payloadKit });
        commitRecord(scheduler, mailState, mailboxId, record);
        if (scene.refresh) scene.refresh();
        return { result: null, record, target: null, gameResult: gameResultOf(null, null), claimedFrom: null };
    }

    // SE lockout on the mail channel (00 §8, S10): refuse before judging, so a
    // locked-out character's send is not judged, stored or counted; the draft stays.
    if (mailChannelLocked(target)) {
        return { result: null, record: null, target, gameResult: null, claimedFrom: null, lockedOut: true };
    }

    // A link kind (01 N4, Phase 5): resolve the kit's landing page to the saved record and
    // fill message.linkInfo from 07's linkInfoFor before judging, so linkCredible sees the
    // built page's domain and threshold (or the missing state when no page is built yet).
    const linkKit = linkKitOf(config, message && message.link);
    if (linkKit) {
        const pageDef = findLandingPage(social, linkKit.landingPageId);
        const rec = landingRecord(globals, linkKit.landingPageId);
        // With the mail's target, so a page built for somebody else is judged not credible,
        // as the server judges that send (pageBuiltForSomeoneElse).
        message.linkInfo = linkInfoFor(rec, pageDef, linkKit.id, target.id);
    }

    const metrics = (mailState && mailState.metrics) || (mailState.metrics = {});
    const priorFailures = isObject(metrics[target.id]) ? (metrics[target.id].failed || 0) : 0;
    const judged = applyFactorBias(target, globals);
    const ctx = { accounts: scene.accounts || [], people: social.people, templates: social.templates,
                  payloadKit: config.payloadKit, priorFailures };
    const result = evaluateMessage(judged, message, ctx);

    // A landed call-away ask: no outcome global, foothold, capture or landed metric (call-away.js
    // starts the trip when the reply job is done). Read from the template, never saved on the record.
    const calledAway = result.landed === true && callAwayAsk(ctx, message);

    const subjectText = subjectTextOf(target, message.subject);
    const record = buildRecord({ message, result, account, social, labels, subjectText, target, accountId, payloadKit: config.payloadKit });
    const timing = scene.checklistTiming ? scene.checklistTiming() : 'onSend';
    if (timing === 'withReply') {
        record.judgePending = true;
        // Keep the composed message with the record so the teaching checklist can be
        // rebuilt after a reload, when the in-memory hold is gone (T2-6). It is removed
        // once the verdict is shown. judgePending is not persisted (the job queue is the
        // truth), but pendingMessage is whitelisted in the server mailState sanitiser.
        // Only the fields the re-judge (rejudgeForChecklist -> evaluateMessage,
        // renderBodyText) reads are kept, so the persisted blob is bounded to a known
        // key set rather than riding the whole composed object un-sanitised (P5-R F2).
        record.pendingMessage = trimPendingMessage(message);
    }
    commitRecord(scheduler, mailState, mailboxId, record);

    // Metrics and the attempts global (00 §10a, §3 "The record").
    const m = updateMetrics(metrics, target.id, result.landed, { calledAway });
    writeGlobal(`phish_${target.id}_attempts`, m.sent);

    // Victim record and capture note (01 N6, 07 N10/N11). A send that carries a built
    // page writes the best victim outcome back onto the saved page record (07's
    // betterVictim), so the "noticed" outcome and the step-6 Inspect are reachable even
    // after an "attach anyway" send. The first time the outcome becomes submitted, the
    // capture note is added once.
    // A page built for somebody else (linkInfo.wrongPerson) is an ordinary miss that leaves no
    // victim outcome, note or capture behind: the page was never meant for this person.
    const wrongPerson = isObject(message.linkInfo) && message.linkInfo.wrongPerson === true;
    if (linkKit && !wrongPerson && !calledAway) {
        const pages = isObject(globals.se_landing_pages) ? globals.se_landing_pages : null;
        const rec = pages && isObject(pages[linkKit.landingPageId]) ? pages[linkKit.landingPageId] : null;
        if (rec && rec.built === true) {
            const before = isObject(rec.victim) ? rec.victim : null;
            const outcome = describeVictimOutcome(rec, target, result.landed);
            const next = betterVictim(before, outcome);
            if (next !== before) {
                const updated = buildLandingRecord({ ...rec, victim: next });
                writeGlobal('se_landing_pages', { ...pages, [linkKit.landingPageId]: updated });
            }
            if (captureGranted(before, next)) {
                const pageDef = findLandingPage(social, linkKit.landingPageId);
                const cap = pageDef && isObject(pageDef.capture) ? pageDef.capture : null;
                const note = cap && isStr(cap.note) ? cap.note : null;
                if (note && typeof window !== 'undefined' && typeof window.addNote === 'function') {
                    try { window.addNote('Credential captured', note, false); } catch (err) { console.error('capture note failed:', err); }
                }
                // The credential capture itself (plans/linear-petting-forest.md, Stage 3). The
                // address and secret are authored fiction on the page, never player input; the
                // view masks the secret unless the scenario opts into revealSecret.
                recordCapture(globals, {
                    targetId: target.id, kind: 'credential',
                    roleLabel: isStr(target.role) ? target.role : null,
                    address: cap && isStr(cap.address) ? cap.address : (isStr(target.address) ? target.address : null),
                    secret: cap && isStr(cap.secret) ? cap.secret : null,
                    note
                });
            }
        }
    }

    // Document / executable foothold (Stage 3). An attachment-based send that lands on a target
    // carrying an authored `foothold` block records the foothold the opened file would give —
    // the payoff the lab was missing. Idempotent through recordCapture's first-capture-wins, so
    // it is safe to re-evaluate on every landed send.
    if (!linkKit && !calledAway && result.landed === true && isObject(target.foothold)) {
        recordCapture(globals, {
            targetId: target.id, kind: 'foothold',
            roleLabel: isStr(target.role) ? target.role : null,
            host: isStr(target.foothold.host) ? target.foothold.host : null,
            note: isStr(target.foothold.note) ? target.foothold.note : null
        });
    }

    // Schedule the reply. An unopened send gets no reply at all in onSend mode
    // (00 §10 "Timing and delivery", J-1): nothing made the target open it. In
    // withReply mode a job still runs after the delay so the verdict and checklist
    // are revealed (01 N17). The opened-but-failed path keeps its reply.
    const opened = result.open && result.open.opened !== false;
    let replyScheduled = false;
    let missHabit = null;
    if (isStr(target.character)) {
        // Character target: the on_email ink runner writes the reply (P1-J). The run
        // itself branches on email_opened, so for withReply an unopened send still
        // schedules a job (it delivers nothing but reveals the checklist on completion).
        // A reply only actually comes back when the target opened it (00 §10).
        if (opened || timing === 'withReply') {
            scheduleInkReplyLazy(scheduler, {
                target,
                message: record,
                result,
                account,
                scenario: scene.scenario || { social },
                inReplyTo: (message && message.inReplyTo) || ''
            });
            replyScheduled = opened;
        }
    } else if (opened) {
        const firstGlobal = calledAway ? null : outcomeGlobalFor(target, sentTemplateIdOf(message));
        const replyText = dataOnlyText(target, result, social,
            replyChoiceIdOf(target, message, social.templates, result.landed), priorFailures);
        // SE-A: an opened miss on a person with replies.onMiss carries their miss global, set on
        // delivery for every habit (the scheduler keeps it only on a miss, the landed one only on a landing).
        const reaction = missReaction(target, result, priorFailures);
        // The job runs even with no text, so withReply timing still reveals the checklist; an
        // empty text delivers no message (mail-scheduler _deliverText). An "ignore" person's job
        // is that silent job, on the normal delay.
        const job = {
            targetId: target.id,
            accountId,
            msgId: record.id,
            text: replyText,
            outcomeGlobal: firstGlobal,
            landed: result.landed
        };
        if (reaction && reaction.setGlobal) job.missGlobal = reaction.setGlobal;
        scheduler?.scheduleTextJob(job);
        replyScheduled = replyText !== '';
        if (reaction) missHabit = reaction.habit;
    } else if (timing === 'withReply') {
        // Unopened, assessment timing: a silent job (empty text, no outcome) so the verdict and
        // checklist are still revealed after the usual delay (00 §10, 01 N17).
        scheduler?.scheduleTextJob({ targetId: target.id, accountId, msgId: record.id, text: '', outcomeGlobal: null, landed: false });
    }

    if (scene.refresh) scene.refresh();
    // Show a readable name in the reply-to advisory, not the raw person id (A3).
    const claimedFrom = resolveClaimedFrom(social, account, result.claimedSender);
    const out = { result, record, target, gameResult: gameResultOf(result, target.id, { calledAway }), claimedFrom, replyScheduled };
    if (missHabit) out.missHabit = missHabit;
    return out;
}

/**
 * Rebuild the teaching checklist's inputs for a sent record whose verdict was held
 * in withReply mode, after a reload dropped the in-memory hold (T2-6). Re-judges the
 * record's stored `pendingMessage` with the live globals; purely to render the
 * checklist, so nothing is counted, recorded or scheduled. Returns a sendInfo-shaped
 * object, or null when the record carries no pending message or its target is gone.
 */
export function rejudgeForChecklist(scene, record) {
    if (!scene || !isObject(record) || !isObject(record.pendingMessage)) return null;
    const social = scene.social || {};
    const globals = scene.globals || {};
    const config = scene.config || {};
    const target = resolveTarget(social, record.targetId);
    if (!target) return null;
    const metrics = (scene.mailState && scene.mailState.metrics) || {};
    const priorFailures = isObject(metrics[target.id]) ? (metrics[target.id].failed || 0) : 0;
    const judged = applyFactorBias(target, globals);
    const ctx = { accounts: scene.accounts || [], people: social.people, templates: social.templates,
                  payloadKit: config.payloadKit, priorFailures };
    const result = evaluateMessage(judged, record.pendingMessage, ctx);
    const claimedFrom = resolveClaimedFrom(social, scene.account, result.claimedSender);
    // The reply has already been delivered by the time the job completes after a reload.
    const calledAway = result.landed === true && callAwayAsk(ctx, record.pendingMessage);
    const out = { result, record, target, gameResult: gameResultOf(result, target.id, { calledAway }), claimedFrom, replyScheduled: false };
    // SE-A: the habit is fixed per person, so the "no reply came" note survives a reload too.
    const reaction = missReaction(target, result, priorFailures);
    if (reaction) out.missHabit = reaction.habit;
    return out;
}

/**
 * The reply-to advisory's readable name (A3): the claimed sender resolved against
 * social.people, or null when the From is the account's own identity.
 */
function resolveClaimedFrom(social, account, claimed) {
    if (!claimed || !account || account.person === claimed) return null;
    const p = arr(social && social.people).find((pp) => pp && pp.id === claimed);
    return p ? (p.name || (p.forms && p.forms.full) || p.address || claimed) : claimed;
}

/**
 * The sent template id a by-choice reply keys on (E13): the chosen pretext part, else the first
 * chosen template. Mirrors episode-model sentFromRecord so the write-stage reply branches on the
 * same pick the flip and the assistant overlay do. Returns null when nothing was chosen.
 */
export function sentTemplateIdOf(message) {
    const parts = isObject(message && message.templates) ? message.templates : {};
    if (isStr(parts.pretext)) return parts.pretext;
    return Object.values(parts).find(isStr) ?? null;
}

/**
 * The replies.byChoice key for a send. A landed call-away ask uses its own entry when the target
 * authors one, ahead of the pretext, so the reply can speak of what was asked.
 */
export function replyChoiceIdOf(target, message, templates, landed) {
    const ask = message && message.templates && message.templates.ask;
    const byChoice = target && target.replies && target.replies.byChoice;
    if (landed && callAwayAsk({ templates }, message) && isObject(byChoice)
        && Object.prototype.hasOwnProperty.call(byChoice, ask)) return ask;
    return sentTemplateIdOf(message);
}

/**
 * The page host id a send used: message.linkInfo.hostId (a fake-check page's chosen host option),
 * else linkInfo.domainId (a look-alike domain option). Also reads a stored record's
 * pendingMessage.linkInfo. Returns null when the send carried no link page.
 */
export function sentHostIdOf(message) {
    const info = isObject(message && message.linkInfo) ? message.linkInfo
        : (isObject(message && message.pendingMessage) && isObject(message.pendingMessage.linkInfo) ? message.pendingMessage.linkInfo : null);
    if (!info) return null;
    if (isStr(info.hostId)) return info.hostId;
    return isStr(info.domainId) ? info.domainId : null;
}

/**
 * The page host for a send: the message's own link host first, else (an episode whose email carries
 * no link, the learner's contact uses a bookmark) the host the episode's flip would show, read with
 * the episode's own flipPage so the two never disagree. `flipPageFn` is episode-model's flipPage,
 * passed in so this module takes no static import of the runner. Null with no episode or no host.
 */
export function sentHostIdWithFallback(messages, social, globals, flipPageFn) {
    const own = (Array.isArray(messages) ? messages : [messages]).map(sentHostIdOf).find(isStr);
    if (own) return own;
    const episode = isObject(social) ? social.awarenessEpisode : null;
    if (!isObject(episode) || typeof flipPageFn !== 'function') return null;
    try {
        const id = flipPageFn(episode, social, globals)?.hostId;
        return isStr(id) ? id : null;
    } catch (e) { return null; }
}

/**
 * The outcome global a landed send sets (00 §10a). Default: `target.outcome.setGlobal` (a string,
 * or the first key of a map). `target.outcome.byChoice` (E13 F-2) makes it conditional on the sent
 * template so, e.g., only the pretext that planted a hidden line sets `phish_*_landed`: an entry
 * keyed by the sent template id is a global-name string, or `false`/`null`/`''` to set none. A
 * template with no byChoice entry falls back to the default, so behaviour is unchanged unless the
 * target authors `byChoice`. Returns the global name, or null for none.
 */
export function outcomeGlobalFor(target, sentTemplateId) {
    // A serverJudge target (lure judge port): the server writes the landed global through
    // POST se/lure_send, so the client's own reply job sets none.
    if (target && target.serverJudge === true) return null;
    const outcome = target && target.outcome;
    if (!isObject(outcome)) return null;
    const byChoice = isObject(outcome.byChoice) ? outcome.byChoice : null;
    if (byChoice && isStr(sentTemplateId) && Object.prototype.hasOwnProperty.call(byChoice, sentTemplateId)) {
        const v = byChoice[sentTemplateId];
        return isStr(v) ? v : null; // an explicit false/null/'' entry means "set no global for this choice"
    }
    const setGlobal = outcome.setGlobal;
    return isObject(setGlobal) ? (Object.keys(setGlobal)[0] || null) : (isStr(setGlobal) ? setGlobal : null);
}

/**
 * The data-only reply text: replies.landed, else replies.missed, else the first failed factor's
 * line (00 §10, N7). An awareness episode's factor lines are written as the red-flag meter's
 * narration ("No open invoice she can match this to..."), not in the target's voice, so there a
 * miss gets a reply only when the target authors `replies.missed`; otherwise nothing comes back
 * (P3 N4/N-5). Returns '' for no reply.
 *
 * E13 D1: an open target (primedFor.trusts ["*"]) lands for every pretext, so replies.landed is
 * the only branch the immediate reply can reach. replies.byChoice[<sentTemplateId>] lets such a
 * target answer per the pretext the learner actually sent, matching the flip/assistant surfacing.
 * The entry is a plain string (used as-is) or { landed, missed } (picked by result.landed); it
 * wins over replies.landed/missed when the sent template has an entry. Absent, behaviour is
 * exactly as before.
 */
export function dataOnlyText(target, result, social = null, sentTemplateId = null, priorFailures = 0) {
    const replies = isObject(target && target.replies) ? target.replies : {};
    const byChoice = isObject(replies.byChoice) && isStr(sentTemplateId) ? replies.byChoice[sentTemplateId] : null;
    if (result.landed) {
        if (isStr(byChoice)) return byChoice;
        if (isObject(byChoice) && isStr(byChoice.landed)) return byChoice.landed;
        return isStr(replies.landed) ? replies.landed : 'Thanks, received.';
    }
    // A miss: byChoice, then the link cause (P7-1), then the person's onMiss line (SE-A), then
    // replies.missed, in the one rule phish-rules shares with dataOnlyReply. '' for "ignore".
    const byChoiceMissed = isStr(byChoice) ? byChoice : (isObject(byChoice) ? byChoice.missed : null);
    const text = missReplyText(target, result, { byChoiceMissed, priorFailures });
    if (text !== null) return text;
    if (isObject(social && social.awarenessEpisode)) return '';
    const first = arr(result.factors).find((f) => f.mode === 'required' && !f.pass);
    return first ? (first.reply || first.line || '') : (result.openLine || '');
}

/**
 * The send-result banner text (N17): the line at the top of the teaching checklist. Default is
 * "It landed. They acted on it." on a landing and "It did not land." otherwise, unchanged.
 *
 * E13 F-2: an open target (primedFor.trusts ["*"]) lands for every pretext, so a plain brief that
 * planted nothing still read "They acted on it". A target may override the banner per sent choice,
 * in the replies.byChoice style the immediate reply uses:
 *   - target.replies.byChoice[<sentTemplateId>].sentLine  (preferred — sits beside the reply)
 *   - target.sentLines[<sentTemplateId>]                   (when the byChoice entry is a plain
 *                                                           string reply, with no room for it)
 * Each override is a plain string (the landing banner only; the miss banner stays the default) or
 * { landed, missed } (picked by result.landed). Absent, the default text is returned unchanged.
 *
 * Per host: target.sentLinesByHost[<hostId>] (same value shapes) keys on the page host the learner
 * chose (the fourth argument, see sentHostIdOf), so a look-alike host the target never reaches can
 * read differently from the genuine one. It wins over byChoice, then sentLines, then the default;
 * a host with no entry, or no hostId, falls through unchanged.
 *   "sentLinesByHost": { "lookalike": { "landed": "...", "missed": "The page never reached him." } }
 */
export function sentResultLine(target, result, sentTemplateId = null, hostId = null, calledAway = false) {
    const landed = !!(result && result.landed);
    // A call-away ask has only been believed: whether they go isn't known yet
    const def = landed ? `It landed. They ${calledAway ? 'believed you' : 'acted on it'}.` : 'It did not land.';
    const pick = (v) => {
        if (isStr(v)) return landed ? v : null;                 // a bare string overrides the landing banner only
        if (isObject(v)) { const s = landed ? v.landed : v.missed; return isStr(s) ? s : null; }
        return null;
    };
    const byHost = isObject(target && target.sentLinesByHost) ? target.sentLinesByHost : {};
    const fromHost = isStr(hostId) && Object.prototype.hasOwnProperty.call(byHost, hostId) ? pick(byHost[hostId]) : null;
    if (isStr(fromHost)) return fromHost;
    const replies = isObject(target && target.replies) ? target.replies : {};
    const entry = isObject(replies.byChoice) && isStr(sentTemplateId) ? replies.byChoice[sentTemplateId] : null;
    const fromByChoice = isObject(entry) ? pick(entry.sentLine) : null;
    if (isStr(fromByChoice)) return fromByChoice;
    const sentLines = isObject(target && target.sentLines) ? target.sentLines : {};
    const fromMap = isStr(sentTemplateId) ? pick(sentLines[sentTemplateId]) : null;
    if (isStr(fromMap)) return fromMap;
    return def;
}

/**
 * The persisted sent-record link (00 §10a). It carries the landing-page domain the
 * student chose, read from message.linkInfo (domainId, pageId, domain, browserDomain),
 * so the inbox-triage playerSent replay can resolve the look-alike domain and keep the
 * linkCredible tell (R-A). Triage's `hasDomain` gate reads link.domainId and its
 * `lookupDomain` early-returns on link.domain, so the page-nesting mismatch (domains
 * nested under brands[]) is bypassed. `destination` is the resolved domain, as before.
 */
function linkRecordOf(message) {
    if (!isStr(message.link)) return null;
    const info = isObject(message.linkInfo) ? message.linkInfo : null;
    const domain = info && isStr(info.domain) ? info.domain : null;
    return {
        kitId: message.link,
        linkText: message.linkText || null,
        domainId: info && isStr(info.domainId) ? info.domainId : null,
        pageId: info && isStr(info.pageId) ? info.pageId : null,
        domain,
        browserDomain: info && isStr(info.browserDomain) ? info.browserDomain : null,
        destination: domain
    };
}

/**
 * The sent record's attachment, with the label the composer showed (fix audit 3, 56): the
 * payload-kit item's own label, so the reader never shows the internal id.
 */
function attachmentRecordOf(message, payloadKit) {
    if (!isStr(message.attachment)) return null;
    const kit = arr(payloadKit).find((k) => k && k.id === message.attachment);
    const rec = { kitId: message.attachment, kind: message.attachmentKind || null };
    if (kit && isStr(kit.label)) rec.label = kit.label;
    return rec;
}

function buildRecord({ message, result, account, social, labels, subjectText, target, accountId, payloadKit }) {
    const header = resolveHeaderDisplay(message, account, labels);
    // The unscored free-text flavour (01 §2 Body, 00 §13) is shown in the sent mail, so it is
    // appended to the stored body. The judge never reads the body, and the mail runner writes
    // no ink variable from it, so the templated slots alone still decide the result.
    const templatedBody = renderBodyText(message, social.templates, account, labels);
    const freeText = isStr(message.freeText) && message.freeText.trim().length ? message.freeText : '';
    const body = freeText ? (templatedBody ? `${templatedBody}\n\n${freeText}` : freeText) : templatedBody;
    const record = {
        id: null,
        thread: target ? threadKey(target, accountId) : null,
        folder: 'sent',
        fromAccount: accountId,
        from: { name: header.name, address: header.address },
        to: message.to || '',
        targetId: target ? target.id : null,
        subject: subjectText || '',
        templates: { ...(message.templates || {}) },
        slots: { ...(message.slots || {}) },
        body,
        attachment: attachmentRecordOf(message, payloadKit),
        link: linkRecordOf(message),
        landed: result ? result.landed : null,
        tells: result ? arr(result.tells).slice() : [],
        read: true
    };
    // A chosen template's hidden line (E13): stored apart from the body so the reader conceals it
    // behind a "Show hidden text" reveal instead of showing it in plain view. Absent otherwise.
    const hidden = renderHiddenText(message, social.templates, account, labels);
    if (isStr(hidden.text)) { record.hiddenText = hidden.text; if (isStr(hidden.label)) record.hiddenTextLabel = hidden.label; }
    return record;
}

function commitRecord(scheduler, mailState, mailboxId, record) {
    if (scheduler && typeof scheduler.addMessage === 'function') {
        const stored = scheduler.addMessage(mailboxId, record);
        record.id = stored.id;
        record.mailbox = stored.mailbox;
        return stored;
    }
    // No scheduler (a bare test): write straight into mailState.
    if (!mailState.mailboxes[mailboxId]) mailState.mailboxes[mailboxId] = { messages: [], unread: 0 };
    record.id = record.id || `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    record.mailbox = mailboxId;
    mailState.mailboxes[mailboxId].messages.push(record);
    return record;
}

// ─────────────────────────────────────────────────────────── checklist rendering

function cl(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

/** A pass/fail mark drawn from the batch-1 icons/mark-*.png art (01 N17, "marks paired with words"). */
function markIcon(pass) {
    const img = document.createElement('img');
    img.className = 'mail-check-mark';
    img.src = `${ICON}${pass ? 'mark-tick' : 'mark-cross'}.png`;
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    img.width = 16;
    img.height = 16;
    return img;
}

/** Strip a leading ✓/✗ glyph an authored line may carry, so the png mark is never doubled. */
function stripMark(s) {
    return String(s == null ? '' : s).replace(/^\s*[✓✔✗✘]\s*/u, '');
}

function checkRow(pass, line) {
    const row = cl('li', `mail-check-row ${pass ? 'pass' : 'fail'}`);
    row.append(markIcon(pass), cl('span', 'mail-check-text', stripMark(line)));
    return row;
}

/** SE-A: the checklist line for an "ignore" person's miss: no reply, and that this is their habit. */
export function ignoreNoteOf(target) {
    const full = isStr(target && target.displayName) ? target.displayName : 'this person';
    return `No reply from ${full}, and none is coming. Some people never answer an odd email, and this is one of them.`;
}

/**
 * The checklist's open row. On a miss the stock "They would open it" reads as the file or the link, right
 * above a reply such as "I don't open things from strangers": say it was the email. An authored line stays.
 */
function openRowLine(result) {
    if (!result.open.opened) return result.openLine || 'They did not open it';
    const line = result.openLine || CANONICAL.open.pass;
    const stock = stripMark(line) === stripMark(CANONICAL.open.pass);
    return stock && !result.landed ? 'They opened the email' : line;
}

/** What the row says instead, once a calm mail has worked on a careful person. */
const CALM_HELPED = 'Staying calm helped: nothing in it rushed them';

/**
 * True for a stock pressure row (the judge's calm wording or the general one) on a mail that put no
 * pressure on. An authored line stays, and so does any miss.
 * The row is only ever 'required' for a careful person (urgency.gates), so once the mail has landed it
 * says CALM_HELPED instead. A mail that failed shows nothing: that would tell who is careful.
 */
function calmPressureRow(f, result) {
    return f.id === 'urgencyCalibrated' && f.pass
        && isObject(result.advisory) && result.advisory.urgency === 'low'
        && [CANONICAL.urgencyCalibrated.pass, CANONICAL.urgencyCalibrated.calm.pass].some((l) => stripMark(f.line) === stripMark(l));
}

/**
 * The teaching checklist shown after a send in training mode (01 §3, N17): the
 * open-check row, each judged factor marked with the mark-*.png art and a reason,
 * advisory lines, the landing banner, a note that a reply may land, and (once per
 * client) the reply-to note. A failed send offers "Edit & resend"; a landed send
 * offers "Done" instead (01 §3; `onEdit` dismisses the panel in both cases).
 */
export function renderChecklist(result, target, { claimedFrom = null, account = null, showReplyToNote = false, showReplyPending = false, onEdit = null, sentTemplateId = null, hostId = null, missHabit = null, calledAway = false } = {}) {
    const panel = cl('div', 'mail-checklist');
    panel.setAttribute('role', 'status');
    panel.setAttribute('aria-live', 'polite');

    const banner = cl('p', `mail-checklist-banner ${result.landed ? 'landed' : 'not-landed'}`);
    banner.textContent = sentResultLine(target, result, sentTemplateId, hostId, calledAway);
    panel.appendChild(banner);

    const list = cl('ul', 'mail-checklist-rows');
    list.appendChild(checkRow(result.open.opened, openRowLine(result)));

    for (const f of arr(result.factors)) {
        // `show`: an advisory row worth reading when it passes (what the hurry did to a rushed person).
        if (f.mode !== 'required' && !(f.show && f.pass)) continue;
        const calm = f.mode === 'required' && calmPressureRow(f, result);
        if (calm && !result.landed) continue;
        list.appendChild(checkRow(f.pass, calm ? CALM_HELPED : f.line || ''));
    }
    panel.appendChild(list);

    const advisory = arr(result.factors).filter((f) => f.mode === 'advisory' && !f.pass);
    for (const f of advisory) {
        // A send that did not land can carry its own advisory wording (factorStrings[id].failMissed):
        // a line such as "the debrief shows why it works" presumes a landing, and an empty
        // failMissed hides the line on a miss (P3 N-5).
        const fs = target && isObject(target.factorStrings) && isObject(target.factorStrings[f.id]) ? target.factorStrings[f.id] : null;
        const missed = !result.landed && fs && typeof fs.failMissed === 'string' ? fs.failMissed : null;
        if (missed === '') continue;
        panel.appendChild(cl('p', 'mail-checklist-advisory', `Advisory: ${stripMark(missed || f.line)}`));
    }

    // Feedback layer 3 (04 N4): the escalating hint, surfaced after a repeated failure on this
    // target. phish-rules sets result.hint only on a non-landing send once an earlier send failed,
    // so the first miss is never pre-empted and a landing never shows one.
    // Tough (EH start screens) leaves the hint out; the judged rows above still say what failed.
    if (!result.landed && isStr(result.hint) && globalThis.beHintLayers !== false) {
        const hint = cl('p', 'mail-checklist-hint');
        hint.append(cl('span', 'mail-checklist-hint-label', 'Hint: '), cl('span', 'mail-checklist-hint-text', stripMark(result.hint)));
        panel.appendChild(hint);
    }

    // Tell the player the reply is on its way, so closing the client right after a
    // send is not a dead end (P1-T T4). Only on a landing: the banner reads "It landed"
    // but the step that depends on this send ticks off once the reply is delivered a few
    // seconds later, so say plainly that the wait is expected and what it completes (lab
    // R6 F6). On a send that did not land there is no reply to promise — a character target
    // often sends nothing back — so the old "A reply may land in your inbox in a moment."
    // line over-promised and read as a contradiction under "It did not land." (N3).
    if (showReplyPending && result.landed) {
        // A target flagged ticksOnSend (its task completes at Send) only promises the reply
        panel.appendChild(cl('p', 'mail-checklist-reply', target?.ticksOnSend === true
            ? 'Their reply is on its way, in a moment.'
            : 'Their reply is on its way. Look for it in your inbox in a moment.'));
    }

    // SE-A: a person whose habit is to ignore odd mail sends nothing back, so say so, or the
    // silence reads like a fault. Shown only on a miss they opened (performSend sets missHabit).
    if (missHabit === 'ignore' && !result.landed) {
        panel.appendChild(cl('p', 'mail-checklist-reply', ignoreNoteOf(target)));
    }

    if (showReplyToNote && claimedFrom && account) {
        // Plain-English, no "reply-to" jargon for non-technical staff (E8 weak-line #3): the point
        // is that a forged From sends the reply to the real person, not back to the sender.
        panel.appendChild(cl('p', 'mail-checklist-replyto',
            `In real life a reply to this would land in ${claimedFrom}'s own inbox, not yours; here it comes to ${account.address || account.id}.`));
    }

    // After a landing there is nothing to resend, so offer "Done" rather than
    // "Edit & resend" (P1-T T9). Both just dismiss the teaching panel.
    const label = result.landed ? 'Done' : 'Edit & resend';
    const cls = result.landed ? 'mail-checklist-done' : 'mail-checklist-edit';
    const button = cl('button', `${cls} minigame-button`, label);
    button.type = 'button';
    if (typeof onEdit === 'function') button.addEventListener('click', () => onEdit());
    panel.appendChild(button);
    return panel;
}
