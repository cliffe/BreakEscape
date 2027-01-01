// Non-email message kinds for inbox triage (SE design 05 N1 "Non-email kinds", N10 `call`
// and `push`; 11 N12 to N14 for the look of each surface).
//
// A triage message has a `kind`, default `email`. The others are `sms`, `voicemail`, `qr`,
// `page`, `call` and `push`. Each is drawn in its own style in the reading pane (a phone text
// thread, a voicemail card with a transcript, a printed notice with a QR code, a browser card,
// a call transcript, an MFA prompt) in place of the email head and body, with the same
// `truth`, notes and scoring. None of them has `auth`, so the header panel is hidden, and the
// chips are only the set's enabled channel tells (05 OQ7).
//
// `call` and `push` replace the verdict buttons with their own actions. Each action scores
// through an existing verdict row, so the scorer is unchanged:
//   call: comply = trust, escalate = report, refuse = delete, verify_callback = verify
//   push: approve = trust, deny = delete, deny_report = report
//
// Every string the player reads goes in with textContent. The QR code is a decorative
// pattern drawn from the message id: it encodes nothing and cannot be scanned.

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;

export const EMAIL_KINDS = Object.freeze(['email', 'playerSent']);
export const NON_EMAIL_KINDS = Object.freeze(['sms', 'voicemail', 'qr', 'page', 'call', 'push', 'choice']);

export function kindOf(rec) {
    return isStr(rec?.kind) ? rec.kind : 'email';
}

const isWifiList = (rec) => kindOf(rec) === 'page' && rec?.page?.state === 'wifiList';

/** What a default line calls one item: a page is not a "message" (a Wi-Fi list is a "network"). */
export function itemNounOf(rec) {
    if (kindOf(rec) !== 'page') return 'message';
    return isWifiList(rec) ? 'network' : 'page';
}

/** [one, many] for a default line about a whole set: "message" unless every item is a page. */
export function setNounOf(recs) {
    const list = Array.isArray(recs) ? recs : [];
    if (!list.length || !list.every((r) => kindOf(r) === 'page')) return ['message', 'messages'];
    if (list.every(isWifiList)) return ['network', 'networks'];
    return list.some(isWifiList) ? ['item', 'items'] : ['page', 'pages'];
}

/**
 * The awareness "where to look next" line for a set of message kinds (E5-7): an inbox talks about
 * the next messages at work, a page set about the address bar, a call/prompt queue about checking
 * through a channel you trust. A mixed set falls back to the inbox wording. Shared by the triage
 * result card and the episode debrief (D227 A1, which folds that card away).
 */
export function awarenessWeakestLineFor(kinds, it = 'it') {
    const list = Array.isArray(kinds) ? kinds : [];
    const every = (allow) => list.length > 0 && list.every((k) => allow.includes(k));
    const ask = 'and if you are not sure, ask your IT or security team.';
    if (list.some((k) => k === 'email' || k === 'playerSent')) return `Look for ${it} in the next messages you get at work, ${ask}`;
    if (every(['page'])) return `Read the address bar before you sign in to any page, ${ask}`;
    if (every(['call', 'push', 'voicemail'])) {
        return `If a caller, prompt or voicemail pushes you to act, stop and check through a channel you already trust, ${ask}`;
    }
    if (every(['choice'])) return `Think back to the choices you missed the next time they come up at work, ${ask}`;
    // Texts alone may hold no link or code (ca14), so this line needs a QR notice in the set.
    if (list.includes('qr') && every(['sms', 'qr'])) return `Be wary of links and codes you did not ask for, ${ask}`;
    return `Look for ${it} in the next messages you get at work, ${ask}`;
}

/**
 * Where the review pane should scroll after a verdict locks (CA-4). All numbers are viewport
 * coordinates from getBoundingClientRect, except scrollTop and paneHeight. When the whole card
 * (startTop to endBottom, the Next button included) fits in the pane, scroll the least that
 * shows all of it: no scroll at all when it already fits, so the transcript title stays. When
 * it does not fit, put the verdict line (verdictTop) at the top with FEEDBACK_CLEAR px of clear
 * space above it. That is the furthest the pane may scroll without clipping the verdict, and it
 * shows Next whenever verdict-to-Next (plus the clear space) fits in the pane. When it does not,
 * the verdict wins and Next is reached by scrolling. Never scroll past the verdict line (the old
 * NEXT_SLACK rule did, by up to 12px, and cut the first text line off in ca07). An open question in the card (actionTop/actionBottom: the call callback block, passed
 * only when the verdict was "verify", where ringing back is the step the lesson asks for) is not left
 * below the pane: scroll until its bottom shows, even if that cuts off the verdict line, but never past
 * the block's own top, so its prompt stays in view (ca03 R1205). Next does not wait on the question;
 * for any other verdict the block is an optional look, so callers leave actionBottom out.
 * Pure: every input is a measured number.
 */
export const FEEDBACK_CLEAR = 4;
export function feedbackScrollTop({ scrollTop, paneTop, paneHeight, startTop, endBottom, verdictTop, actionBottom, actionTop }) {
    const off = (v) => scrollTop + (v - paneTop);
    const start = off(startTop), end = off(endBottom);
    if (end - start <= paneHeight) {
        let t = scrollTop;
        if (start < scrollTop) t = Math.max(0, start);
        else if (end > scrollTop + paneHeight) t = Math.max(0, end - paneHeight);
        // the verdict line is the point of the scroll: never leave it clipped or flush with the edge
        if (Number.isFinite(verdictTop)) t = Math.min(t, Math.max(0, off(verdictTop) - FEEDBACK_CLEAR));
        return t;
    }
    const verdict = off(verdictTop);
    // A card that is taller than the pane and still holds a question to answer (the call's "which
    // number do you ring" block): that question must stay reachable, so when it would fall below the
    // pane with the verdict line at the top, scroll until its bottom is in view (verdict cut off).
    // A zero or above-the-verdict bottom is a hidden or detached block, not a real one (B-n1).
    if (Number.isFinite(actionBottom) && actionBottom > verdictTop) {
        const act = off(actionBottom);
        if (act - verdict > paneHeight) {
            let t = act - paneHeight;
            if (Number.isFinite(actionTop)) t = Math.min(t, off(actionTop));
            return Math.max(0, t);
        }
    }
    return Math.max(0, verdict - FEEDBACK_CLEAR);
}

/**
 * After a ring ends the callback block grows downward. Scroll the least that shows `bottom` (the
 * block's bottom, or Next's when no options remain), never up, and never past `top` (the block's own
 * top), so a block taller than the pane keeps its lead line. Returns the current scrollTop when the
 * target is already in view or the numbers are unusable (ca03 R1205 B-M1).
 */
export function revealScrollTop({ scrollTop, paneTop, paneHeight, bottom, top }) {
    if (![scrollTop, paneTop, paneHeight, bottom].every(Number.isFinite) || !(paneHeight > 0)) return scrollTop;
    const off = (v) => scrollTop + (v - paneTop);
    const b = off(bottom);
    if (b <= scrollTop + paneHeight) return scrollTop;
    let t = b - paneHeight;
    if (Number.isFinite(top)) t = Math.min(t, off(top));
    return Math.max(scrollTop, t);
}

/**
 * How tall to make a scrolling list so it ends part way down a row and is seen to go on. `height` is
 * the room there is: it stands when it already falls well inside a row, else the list ends 22px (or
 * half a row) above the foot of the last row that allows it. 0 when no row does. `rows` are
 * {top, bottom} from the top of the list's content.
 */
export function halfRowCut(rows, height) {
    if (rows.some((r) => height - r.top >= 16 && r.bottom - height >= 12)) return height;
    return rows.map((r) => Math.round(r.bottom - Math.min(22, (r.bottom - r.top) / 2)))
        .filter((cut) => cut <= height).reduce((a, b) => Math.max(a, b), 0);
}

/** How many rows are cut off or wholly below `bottom` (same coordinates; 2px of slack for rounding). */
export function rowsBelow(rows, bottom) {
    return rows.filter((r) => r.bottom > bottom + 2).length;
}

/**
 * P48 (phone group 10): how far the pinned verdict row may hang past the reading pane's foot on a
 * short screen while its hint lines show. What stays in view is the row's top down to the lowest
 * verdict word or the end of the first line of any hint, plus PIN_KEEP_BELOW px, so the link line
 * at the row's top, every word and the start of every hint stay readable; the rest of each hint
 * comes into view as the player scrolls to the end. Offsets are from the row's top edge.
 * Pure: returns 0 when the numbers are unusable.
 */
export const PIN_KEEP_BELOW = 6;
export function pinOverhang({ rowHeight, wordBottoms = [], hintLines = [] }) {
    if (!Number.isFinite(rowHeight) || rowHeight <= 0) return 0;
    let keep = 0;
    for (const b of wordBottoms) if (Number.isFinite(b)) keep = Math.max(keep, b);
    for (const h of hintLines) {
        if (h && Number.isFinite(h.top)) keep = Math.max(keep, h.top + (Number.isFinite(h.line) && h.line > 0 ? h.line : 20));
    }
    if (!(keep > 0)) return 0;
    return Math.max(0, Math.floor(rowHeight - keep - PIN_KEEP_BELOW));
}

export function isNonEmail(recOrKind) {
    const k = typeof recOrKind === 'string' ? recOrKind : kindOf(recOrKind);
    return NON_EMAIL_KINDS.includes(k);
}

/** Short word for the kind, used in the message list and the brief. */
export const KIND_LABEL = Object.freeze({
    email: 'Email', sms: 'Text', voicemail: 'Voicemail', qr: 'QR notice',
    page: 'Web page', call: 'Call', push: 'Sign-in prompt', choice: 'Question',
    // ENG-14 / E20: a Wi-Fi network list is a `page` kind with `page.state: "wifiList"`. In the
    // list and results it reads as "Wi-Fi networks", not "Web page" (overridable as
    // labels.kind.wifiList). Keyed off the state, not the kind, through kindLabelFor below.
    wifiList: 'Wi-Fi networks'
});

/**
 * Set-level wording over the defaults in this file (`set.labels`), all optional:
 *   callHeading / callAria  the call card's top line and accessible name (default "Incoming call" / "Phone call")
 *   kind        { email, sms, voicemail, qr, page, call, push, choice }: the short kind words (KIND_LABEL)
 *   verdict     { trust|report|delete|verify: { label?, past?, hint? } }
 *   callActions { comply|escalate|refuse|verify_callback: { label?, past?, hint? } }
 *   pushActions { approve|deny|deny_report: { label?, past?, hint? } }
 *   smsHeading  the "Text message" heading on a text and the fallback title of an untitled one
 *   queue       { inbox|call|push|callPush|voicemail|page|sms|choice|other: { label?, item?: [one, many],
 *                 real?, reportLabel? } }: the brief's queue wording (read by the minigame)
 *   choice      { brief?, group?, answered?, right?, wrong?, better?, whyRight?, ifWrong? }: the authored-choice
 *               card's wording (see CHOICE_TEXT below)
 * Anything not given keeps the default, so a set with no `labels` reads exactly as before.
 */
export function kindLabel(kind, labels) {
    const own = labels?.kind?.[kind];
    return isStr(own) ? own : (KIND_LABEL[kind] || '');
}

/**
 * The list/results short label for a record, honouring the page `state` where that changes the
 * noun. A `page` card in the `wifiList` state is a Wi-Fi network list, not a web page, so it reads
 * "Wi-Fi networks" (overridable as labels.kind.wifiList). Every other record uses kindLabel.
 */
export function kindLabelFor(rec, labels) {
    // A single item may set its own tag (rec.kindTag), so a set that relabels a kind through
    // labels.kind.<kind> does not also rename an item that is really something else (e.g. a genuine
    // sign-in page among wifiList cards). This wins over both the state and the set default.
    if (isStr(rec?.kindTag)) return rec.kindTag;
    if (kindOf(rec) === 'page' && isObj(rec?.page) && rec.page.state === 'wifiList') {
        const own = labels?.kind?.wifiList;
        return isStr(own) ? own : KIND_LABEL.wifiList;
    }
    return kindLabel(kindOf(rec), labels);
}

export function smsHeading(labels) {
    return isStr(labels?.smsHeading) ? labels.smsHeading : 'Text message';
}

/** An action with the set's label, past and hint over it (shallow, text fields only). */
function relabel(action, over) {
    if (!isObj(over)) return action;
    const out = { ...action };
    for (const f of ['label', 'past', 'hint']) if (isStr(over[f])) out[f] = over[f];
    return out;
}

/** One of the four email verdict actions, with `labels.verdict` layered on. */
export function verdictAction(verdict, labels) {
    return relabel(VERDICT_ACTIONS[verdict] || VERDICT_ACTIONS.trust, labels?.verdict?.[verdict]);
}

/**
 * A set may override the feedback line a verdict shows the learner (batch-5 F-E10-2), so a
 * relabelled verdict (verdictLabels / labels.verdict) does not leak the engine word — "Deleting
 * protects you" on a page nobody deleted, named "Go the trusted way". `labels.verdictFeedback` is
 * `{ <verdict>: { phish?: string, real?: string } }`; returns the matching line, or null to keep
 * the default. A per-item truth.reportLine / truth.verifyLine still wins over this.
 */
export function verdictFeedbackOverride(labels, verdict, isPhish) {
    const vf = labels && typeof labels === 'object' ? labels.verdictFeedback : null;
    const entry = vf && typeof vf === 'object' ? vf[verdict] : null;
    if (!entry || typeof entry !== 'object') return null;
    const line = entry[isPhish ? 'phish' : 'real'];
    return typeof line === 'string' && line ? line : null;
}

const VERDICT_ACTIONS = Object.freeze({
    trust: { id: 'trust', verdict: 'trust', label: 'Trust', past: 'Trusted', hint: "This is real. I'd open it or act on it." },
    report: { id: 'report', verdict: 'report', label: 'Report', past: 'Reported', hint: 'This is a phish. Send it to security.' },
    delete: { id: 'delete', verdict: 'delete', label: 'Delete', past: 'Deleted', hint: 'This is junk. Bin it.' },
    verify: { id: 'verify', verdict: 'verify', label: 'Verify', past: 'Verified', hint: 'I would check this by ringing a number I already hold.' }
});

/** 05 N10: the four call actions, each mapped to a verdict row. */
export const CALL_ACTIONS = Object.freeze([
    { id: 'comply', verdict: 'trust', label: 'Comply', past: 'Complied', hint: 'Do what the caller asks.' },
    { id: 'escalate', verdict: 'report', label: 'Escalate', past: 'Escalated', hint: 'Pass the call to security.' },
    { id: 'refuse', verdict: 'delete', label: 'Refuse', past: 'Refused', hint: 'Say no and hang up.' },
    { id: 'verify_callback', verdict: 'verify', label: 'Ring back', past: 'Rang back', hint: 'Hang up and ring back on a number you already hold.' }
]);

/** 05 N10: the three MFA prompt actions, each mapped to a verdict row. */
export const PUSH_ACTIONS = Object.freeze([
    { id: 'approve', verdict: 'trust', label: 'Approve', past: 'Approved', hint: 'Yes, this is me signing in.' },
    { id: 'deny', verdict: 'delete', label: 'Deny', past: 'Denied', hint: 'No, block this sign-in.' },
    { id: 'deny_report', verdict: 'report', label: 'Deny and report', past: 'Denied and reported', hint: 'Block it and tell security someone has my password.' }
]);

/**
 * The buttons under a message, in order. Email and the other kinds get the verdicts
 * (Verify only when the set enables it); `call` and `push` get their own actions.
 */
export function actionsFor(kind, verifyEnabled = false, labels = null) {
    if (kind === 'call') {
        return CALL_ACTIONS.filter((a) => verifyEnabled || a.verdict !== 'verify').map((a) => relabel(a, labels?.callActions?.[a.id]));
    }
    if (kind === 'push') return PUSH_ACTIONS.map((a) => relabel(a, labels?.pushActions?.[a.id]));
    const out = ['trust', 'report', 'delete'].map((v) => verdictAction(v, labels));
    if (verifyEnabled) out.push(verdictAction('verify', labels));
    return out;
}

/** The action a player took, by id, else the verdict's own action. */
export function actionById(kind, actionId, verdict, labels = null) {
    const all = [...CALL_ACTIONS, ...PUSH_ACTIONS, ...Object.values(VERDICT_ACTIONS)];
    const pool = kind === 'call' ? CALL_ACTIONS : kind === 'push' ? PUSH_ACTIONS : Object.values(VERDICT_ACTIONS);
    const found = pool.find((a) => a.id === actionId) || pool.find((a) => a.verdict === verdict)
        || all.find((a) => a.verdict === verdict) || VERDICT_ACTIONS.trust;
    const over = pool === CALL_ACTIONS ? labels?.callActions : pool === PUSH_ACTIONS ? labels?.pushActions : labels?.verdict;
    return relabel(found, over?.[found.id]);
}

/**
 * batch-12 item 16: a `(verdict, kind) => past | null` the caught-breakdown split uses to relabel
 * its verbs for a set that renamed a verdict button (E10 Delete → "Go the trusted way", past "Went
 * the trusted way"). Returns the set's own past-tense phrase, lower-cased, only when it differs
 * from the built-in default; null otherwise, so caughtHow keeps its hand-written default word
 * (e.g. "checked by another route", which is not the Verify button's past). null for no labels.
 */
export function verdictVerbOverride(labels) {
    if (!isObj(labels)) return null;
    return (verdict, kind) => {
        const k = isStr(kind) ? kind : 'email';
        const base = actionsFor(k, true).find((a) => a.verdict === verdict);
        const over = actionsFor(k, true, labels).find((a) => a.verdict === verdict);
        if (over && base && isStr(over.past) && over.past !== base.past) return over.past.toLowerCase();
        return null;
    };
}

/** Map an action id to the verdict it scores as. Throws on an action the kind does not have. */
export function verdictForAction(kind, actionId) {
    const a = actionsFor(kind, true).find((x) => x.id === actionId);
    if (!a) throw new RangeError(`triage-kinds: "${actionId}" is not an action for a ${kind} message`);
    return a.verdict;
}

/**
 * The review card's verdict line for a call or a push, where the email wording
 * ("This one was a phish") reads oddly. null for every other kind. `rungGiven`: the Ring back
 * dialled the caller's own number first (rangGivenCount), known only once the round is over.
 * `bands` (scoring.choiceBands on the set): a sign-in prompt of one's own that was denied reads Safe,
 * as its mark is. Off, every line is as before.
 */
export function kindVerdictLine(kind, isPhish, verdict, rungGiven = false, bands = false) {
    // The caller picked their own number, so a ring-back to it is not praised as a check.
    if (kind === 'call' && verdict === 'verify' && rungGiven === true) {
        return `${isPhish ? 'Ringing back was the right idea' : 'This caller was genuine'}, but the first number you rang was the caller's own. Start with the directory entry, because you choose that number.`;
    }
    if (kind === 'push') {
        return (isPhish ? {
            trust: "Approving let someone else into the account. They already have the password; the prompt was the last check.",
            delete: "Denying kept them out, but nobody was told that someone has your password.",
            report: 'Right call: denied and reported. Someone has your password, and security can now reset it.'
        } : {
            trust: 'Right call. You started this sign-in, so approving it is fine.',
            delete: bands === true ? CHOICE_BAND_LINES.pushOwnDeny : "That one was yours. Denying it only means signing in again.",
            report: "That one was yours. Reporting a prompt you aren't sure about is safe, but it costs someone a little time to check."
        })[verdict] || null;
    }
    if (kind === 'call') {
        return (isPhish ? {
            trust: 'Not this time. The caller was not who they said.',
            report: 'Right call: escalated. Security can warn everyone else this caller might try.',
            delete: 'Safe, but nobody was warned. Escalating tells security this caller is working through the office.',
            verify: 'Right call: ringing back on a number you already hold settles it. Never use one the caller gives you.'
        } : {
            // Comply on a genuine caller is not full marks: the check is the lesson (P3 N16).
            trust: 'This caller was genuine, but you did what they asked without checking. An impostor sounds just the same, so ring back on the number you hold first.',
            report: 'That caller was genuine. Escalating when unsure is safe, but it costs a colleague a little time.',
            delete: 'That caller was genuine. Hanging up without offering a safe way to check left them stuck.',
            verify: 'Checking first is fine. This caller was genuine, and the number on file is the one to confirm it with.'
        })[verdict] || null;
    }
    return null;
}

/**
 * A short, clean name for an item inside a sentence (the result's "You trusted the real ones"
 * line). A text, call, voicemail, notice or prompt is named by who it came from; an email by its
 * subject. A title that was cut short with trailing dots loses them, so no quote closes on "..."
 * (P6-7, P5-6).
 */
export function shortTitle(msg) {
    const strip = (t) => String(t || '').replace(/\s*(?:\.{3,}|\u2026)\s*$/, '').replace(/[,;:\s]+$/, '').trim();
    const from = isObj(msg?.from) ? msg.from : null;
    const who = from ? (from.name || '') : (typeof msg?.from === 'string' ? msg.from : '');
    const subject = isStr(msg?.subject) ? msg.subject : '';
    if (isNonEmail(msg)) {
        const caller = isStr(msg?.callerId) ? msg.callerId : who;
        return strip(caller || subject || defaultSubject(msg));
    }
    return strip(subject || who);
}

// ── the authored-choice kind (`choice`, ENG-09a) ────────────────────────────────

/**
 * Built lines used only under scoring.choiceBands (GUIDELINES.md rules 3 and 6), where the mark
 * they sit beside is Safe or Wrong. An item's own line always wins over them.
 */
export const CHOICE_BAND_LINES = Object.freeze({
    pushOwnDeny: 'Safe. That one was yours, so denying it only means signing in again.',
    genuineDelete: 'Not this time. That one was real, and deleting it can lose something you need.',
    genuineReportSafe: 'Reported, which is safe, though it costs a colleague a little time to check. For next time, here is why this one was fine.',
    genuineReportRight: 'Right call: reported. This one was real, and it still needed reporting.',
    // A check on a real item the set scores as Safe, where trusting it earns full marks.
    genuineVerifySafe: "Checked first, which is always safe. This one was real, and it scores a little less because checking takes time and you could have trusted it straight away.",
    deleteStillIn: "Deleting it doesn't stop this",
    // Rule 8 fallback for an item with no deleteLine of its own: the Delete scored 0, so not "Safe".
    phishDeleteWrong: 'Not this time. This one shows something has already happened.',
    // The debrief's genuine Report line at Safe (labels.reportScoredLess still wins).
    genuineReportScoredLess: "Reporting when you're unsure is safe, though it costs a colleague a little time to check. Here, answering it or checking first scored more."
});

/** The four built verdicts an option may map to. */
export const CHOICE_VERDICTS = Object.freeze(['trust', 'report', 'delete', 'verify']);

/** Default wording of a `choice` card (`set.labels.choice` layers over each line). */
const CHOICE_TEXT = Object.freeze({
    brief: 'On a question: pick the option you think is best. There is nothing to type.', // the brief's line
    group: 'Pick one',            // the option group's accessible name
    answered: 'Answered',         // the message row's badge once picked
    right: 'Right choice.',       // review card line after the full-marks option
    wrong: 'Not the best choice here.',
    none: 'Not the right choice here.', // under scoring.choiceBands: an option worth 0 (a set's own `wrong` line still wins)
    safe: 'Safe, but not the best choice here.', // under scoring.choiceBands: an option worth 67
    better: 'The better choice',  // names the full-marks option after a wrong pick
    whyRight: 'Why',              // leads the truth.reportReply line after the right pick
    ifWrong: 'What could go wrong' // leads the truth.ifTrusted line after a wrong pick
});

/** One line of a choice card's wording: the set's `labels.choice[key]`, else the default. */
export function choiceText(key, labels = null) {
    const own = labels?.choice?.[key === 'none' ? 'wrong' : key];
    return isStr(own) ? own : (CHOICE_TEXT[key] || '');
}

/** The card's options as `{ id, label, verdict }`, bad entries dropped. */
export function choiceOptions(rec) {
    const list = isObj(rec?.choice) && Array.isArray(rec.choice.options) ? rec.choice.options : [];
    return list.filter((o) => isObj(o) && isStr(o.id) && isStr(o.label) && CHOICE_VERDICTS.includes(o.verdict))
        .map((o) => ({ id: o.id, label: o.label, verdict: o.verdict }));
}

/** The option a learner picked, by id, else the first option with that verdict. */
export function choiceOptionFor(rec, actionId, verdict) {
    const all = choiceOptions(rec);
    return all.find((o) => o.id === actionId) || all.find((o) => o.verdict === verdict) || null;
}

/**
 * The noun for the genuine items of a queue that holds email (P6-5). A set can name it
 * (`realLabel`). A queue that mixes email with texts, notices or other channels names what it
 * holds ("Real texts, notices and emails"); a pure mail queue keeps "Real mail".
 */
export function realNounFor(kinds, set) {
    if (isStr(set?.realLabel)) return set.realLabel;
    const others = [...new Set((kinds || []).filter((k) => k !== 'email' && k !== 'playerSent'))];
    if (!others.length) return 'Real mail';
    const word = { sms: 'texts', qr: 'notices', voicemail: 'voicemails', page: 'pages', call: 'calls', push: 'prompts' };
    const names = [...others.map((k) => word[k] || 'messages'), 'emails'];
    return `Real ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** A list subject for a kind that has none of its own. */
export function defaultSubject(msg, labels = null) {
    const kind = kindOf(msg);
    const first = (s) => {
        const t = String(s || '').replace(/\{\{link:[^}]*\}\}/g, '').replace(/\s+/g, ' ').trim();
        if (t.length <= 48) return t;
        // Cut at the end of a sentence when one fits, else at a word, so no title stops on "A..."
        // (P7-7).
        const sentence = t.slice(0, 48).search(/[.!?](?=[^.!?]*$)/);
        if (sentence >= 15) return t.slice(0, sentence + 1);
        const cut = t.slice(0, 45);
        const sp = cut.lastIndexOf(' ');
        return `${(sp >= 15 ? cut.slice(0, sp) : cut).replace(/[,;:\s]+$/, '')}...`;
    };
    switch (kind) {
    case 'sms': return first(msg.body) || smsHeading(labels);
    case 'voicemail': return isStr(msg.duration) ? `Voicemail (${msg.duration})` : 'Voicemail';
    case 'qr': return 'Printed notice';
    case 'page': return isObj(msg.page) && isStr(msg.page.heading)
        ? msg.page.heading
        : (isObj(msg.page) && msg.page.state === 'wifiList' ? kindLabelFor(msg, labels) : 'Web page');
    case 'call': return 'Incoming call';
    case 'push': return isObj(msg.push) && isStr(msg.push.app) ? `${msg.push.app}: sign-in request` : 'Sign-in request';
    case 'choice': return isObj(msg.choice) && isStr(msg.choice.prompt) ? first(msg.choice.prompt) : kindLabel('choice', labels);
    default: return '';
    }
}

/** The host part of a URL-ish string, without scheme, path or port. */
export function hostOf(url) {
    const s = String(url || '').trim().replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
    return s.split(/[/?#]/)[0].replace(/:\d+$/, '').toLowerCase();
}

/**
 * Append a URL to `node` as text with soft break opportunities (`<wbr>`) after each `.`, `/`, `?`
 * and `#`, so a long address wraps at a sensible point (a dot or a path segment) rather than through
 * the middle of a label (F-E20-3). The whole address stays selectable and is unchanged in the
 * aria-label and the "Full address" note. With no such character it is one run, which the CSS then
 * breaks only if it overflows.
 */
export function appendUrlText(node, url) {
    const s = String(url || '');
    if (!s) return node;
    let run = '';
    for (const ch of s) {
        run += ch;
        if (ch === '.' || ch === '/' || ch === '?' || ch === '#') {
            node.appendChild(document.createTextNode(run));
            node.appendChild(document.createElement('wbr'));
            run = '';
        }
    }
    if (run) node.appendChild(document.createTextNode(run));
    return node;
}

// ── decorative patterns (pure) ──────────────────────────────────────────────────

/** A small deterministic hash of a string (FNV-1a, 32-bit). */
export function hashString(s) {
    let h = 0x811c9dc5;
    const str = String(s || '');
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
}

/**
 * A QR-looking grid (size x size booleans) with the three finder squares in place and
 * pseudo-random cells elsewhere, seeded from `seed`. It encodes nothing.
 */
export function qrPattern(seed, size = 21) {
    let x = hashString(seed) || 1;
    const next = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x; };
    const grid = Array.from({ length: size }, () => Array(size).fill(false));
    const finder = (r0, c0) => {
        for (let r = 0; r < 7; r++) {
            for (let c = 0; c < 7; c++) {
                const edge = r === 0 || r === 6 || c === 0 || c === 6;
                const core = r >= 2 && r <= 4 && c >= 2 && c <= 4;
                grid[r0 + r][c0 + c] = edge || core;
            }
        }
    };
    const inFinder = (r, c) => (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            if (!inFinder(r, c)) grid[r][c] = (next() & 3) === 0 || (next() & 1) === 1;
        }
    }
    finder(0, 0);
    finder(0, size - 7);
    finder(size - 7, 0);
    return grid;
}

/** Bar heights (1 to 9) for the voicemail's static waveform, seeded from `seed`. */
export function waveBars(seed, count = 28) {
    let h = hashString(seed) || 7;
    const out = [];
    for (let i = 0; i < count; i++) {
        h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
        out.push(1 + (h % 9));
    }
    return out;
}

// ── DOM surfaces ────────────────────────────────────────────────────────────────

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function heading(text) {
    // .mail-subject so the reader's select() focuses it, as it does an email's subject
    const h = el('h2', 'mail-subject tri-kind-title', text);
    return h;
}

function transcriptList(lines, className) {
    const ol = el('ol', className);
    for (const line of Array.isArray(lines) ? lines : []) {
        if (!isObj(line) || !isStr(line.text)) continue;
        // "you" in any case marks the learner's side (authored data has used both "you" and "You").
        const isYou = isStr(line.who) && line.who.trim().toLowerCase() === 'you';
        const li = el('li', `tri-line tri-line-${isYou ? 'you' : 'them'}`);
        li.append(el('span', 'tri-line-who', isStr(line.who) ? (isYou ? 'You' : line.who) : 'Caller'),
            el('span', 'tri-line-text', line.text));
        ol.appendChild(li);
    }
    return ol;
}

function senderName(rec) {
    // An authored `from` may be a plain string (a flip aftermath item), and `sender` is the label.
    if (isStr(rec?.from)) return rec.from;
    return rec?.from?.name || rec?.from?.address || (isStr(rec?.sender) ? rec.sender : '');
}

function sms(rec, h, labels) {
    const box = el('section', 'tri-kind tri-kind-sms tri-phone tri-phone-frame');
    box.setAttribute('aria-label', smsHeading(labels));
    // 11 N14: a phone body (speaker slot, status bar) around the thread. Decoration only.
    const status = el('div', 'tri-phone-status');
    status.setAttribute('aria-hidden', 'true');
    status.append(el('span', 'tri-phone-clock', isStr(rec.time) ? rec.time : ''), el('span', 'tri-phone-speaker'),
        el('span', 'tri-phone-battery'));
    box.appendChild(status);
    const top = el('div', 'tri-phone-top');
    top.append(heading(senderName(rec) || 'Unknown sender'));
    if (rec.from?.name && rec.from?.address) top.appendChild(el('p', 'tri-phone-number', rec.from.address));
    top.appendChild(el('p', 'tri-kind-label', smsHeading(labels)));
    box.appendChild(top);
    const thread = el('div', 'tri-sms-thread');
    for (const prior of Array.isArray(rec.earlier) ? rec.earlier : []) {
        if (!isObj(prior) || !isStr(prior.text)) continue;
        const b = el('div', 'tri-sms-bubble tri-sms-earlier');
        b.appendChild(el('p', 'tri-sms-text', prior.text));
        if (isStr(prior.time)) b.appendChild(el('p', 'tri-sms-time', prior.time));
        thread.appendChild(b);
    }
    const bubble = el('div', 'tri-sms-bubble');
    const body = h.bodyNode(rec);
    body.classList.add('tri-sms-text');
    bubble.appendChild(body);
    if (rec.time) bubble.appendChild(el('p', 'tri-sms-time', rec.time));
    thread.appendChild(bubble);
    box.appendChild(thread);
    return box;
}

// ── Voicemail audio (P7-Z2) ───────────────────────────────────────────────────
// A voicemail with `audio.voiceId` plays through the game's own TTS route: POST /tts for the
// scenario object with that id, whose `voice` is the card's transcript read straight through
// and whose `ttsVoice` is the caller's voice. The server voices its own line and never the
// request's text, so the control sends only a line the scenario already holds. Nothing is
// stored: no play count, no player_state. At most one voicemail plays at a time, and leaving a
// card (a new surface, closing the minigame) stops it.

const VM_UNAVAILABLE = 'No audio is available here. The transcript below has the words.';

/** The id of the scenario object that voices this card, or null (the card is transcript-only). */
export function voicemailVoiceId(rec) {
    return isObj(rec) && isObj(rec.audio) && isStr(rec.audio.voiceId) && rec.audio.voiceId ? rec.audio.voiceId : null;
}

/** The text the card asks the server to voice: the transcript's lines read straight through. */
export function voicemailText(rec) {
    if (!isObj(rec) || !Array.isArray(rec.transcript)) return '';
    return rec.transcript.filter((l) => isObj(l) && isStr(l.text)).map((l) => l.text.trim()).filter(Boolean).join(' ');
}

const VM_CANCEL_GUARD_MS = 400; // a pointer press this soon after the one that started the play is a double-tap, not a Stop
const vmNow = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
let vmDeps = null;      // tests inject { createPlayer }; the game loads the shared TTS manager on first use
let vmPlayer = null;    // one TTSManager (one audio element) for every voicemail card
let vmPlayerPromise = null; // the load in flight, so two quick first presses build one manager
let vmActive = null;    // the session of the card now loading or playing: { recId, state, cancelled, ui, stop }

/** Replace the player factory (tests). Passing null restores the game's own. */
export function setVoicemailDeps(deps) {
    vmDeps = deps || null;
    vmPlayer = null;
    vmPlayerPromise = null;
}

function loadVoicemailPlayer() {
    if (vmPlayer) return Promise.resolve(vmPlayer);
    if (!vmPlayerPromise) {
        const made = vmDeps?.createPlayer
            ? Promise.resolve(vmDeps.createPlayer())
            : import('../../systems/tts-manager.js').then((mod) => new mod.default());
        vmPlayerPromise = made.then((p) => { vmPlayer = p; return p; }, (e) => { vmPlayerPromise = null; throw e; });
    }
    return vmPlayerPromise;
}

/** Stop whichever voicemail is loading or playing. Safe to call at any time. */
export function stopVoicemailAudio() {
    const active = vmActive;
    vmActive = null;
    try { active?.stop(); } catch (e) { /* a stop that fails leaves the card idle */ }
}

// The words a control shows and announces in each state. The accessible name starts with the
// visible text (WCAG 2.5.3, label in name). The state is announced once, by the status line.
function paintVoicemail(ui, who, state, note = '') {
    const { box, button, status } = ui;
    box.dataset.vmState = state;
    box.classList.toggle('tri-vm-playing', state === 'playing');
    const word = state === 'idle' ? 'Play voicemail' : (state === 'loading' ? 'Loading, press to cancel' : 'Stop');
    button.textContent = word;
    button.setAttribute('aria-label', state === 'idle' ? `Play voicemail from ${who}`
        : (state === 'loading' ? `${word}: voicemail from ${who}` : `Stop voicemail from ${who}`));
    status.textContent = note;
}

function voicemailControl(rec, box) {
    const voiceId = voicemailVoiceId(rec);
    const text = voicemailText(rec);
    if (!voiceId || !text) return null;
    const who = senderName(rec) || 'the caller';
    const wrap = el('div', 'tri-vm-player');
    const button = el('button', 'tri-vm-play minigame-button', 'Play voicemail');
    button.type = 'button';
    const status = el('p', 'tri-vm-status');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    wrap.append(button, status);
    const ui = { box, button, status };

    // A re-render of the card that is playing (glossary or explain toggle, verdict lock) keeps the
    // play: the new control is bound to the running session. Anything else starts idle.
    const running = vmActive && !vmActive.cancelled && vmActive.recId === rec.id && vmActive.voiceId === voiceId ? vmActive : null;
    if (running) { running.ui = ui; paintVoicemail(ui, who, running.state, running.note); }
    else paintVoicemail(ui, who, 'idle');

    button.addEventListener('click', async (e) => {
        // The second click of a double-click must not cancel the play the first one started.
        if (e.detail > 1) return;
        // A touch tap may report detail 1 for both taps, so a pointer press right after the one that started the play is
        // ignored too. Keyboard Enter and Space report detail 0, so they always toggle.
        if (vmActive && vmActive.recId === rec.id && vmActive.voiceId === voiceId) {
            if (e.detail > 0 && vmNow() - vmActive.startedAt < VM_CANCEL_GUARD_MS) return;
            stopVoicemailAudio();
            return;
        }
        stopVoicemailAudio();
        const me = { recId: rec.id, voiceId, state: 'loading', note: 'Loading the voicemail.', cancelled: false, ui, listeners: null, startedAt: vmNow() };
        const paint = (state, note = '') => { me.state = state; me.note = note; paintVoicemail(me.ui, who, state, note); };
        const unhook = () => { if (me.listeners) { for (const [t, type, fn] of me.listeners) t.removeEventListener(type, fn); me.listeners = null; } };
        me.stop = () => {
            me.cancelled = true;
            unhook();
            try { vmPlayer?.stop(); } catch (err) { /* idle either way */ }
            try { vmPlayer?.onEnded(null); } catch (err) { /* nothing to release */ }
            paint('idle', 'Stopped.');
        };
        // The clip is over (ended, errored or paused from outside): back to idle, unless this card was already left.
        // `stopPlayer` clears the audio source too (an error or an outside pause), so nothing is left to resume.
        const finish = (note, stopPlayer = false) => {
            if (me.cancelled) return;
            me.cancelled = true;
            unhook();
            if (stopPlayer) { try { vmPlayer?.stop(); } catch (err) { /* idle either way */ } }
            try { vmPlayer?.onEnded(null); } catch (err) { /* nothing to release */ }
            if (vmActive === me) vmActive = null;
            paint('idle', note);
        };
        vmActive = me;
        paint('loading', 'Loading the voicemail.');
        try {
            const player = await loadVoicemailPlayer();
            if (me.cancelled) return;
            player.onEnded(() => finish('Finished.'));
            const ms = await player.play(voiceId, text, { cancelled: () => me.cancelled });
            if (me.cancelled) return;
            if (ms === null || ms === undefined) { finish(VM_UNAVAILABLE); return; }
            paint('playing', 'Playing.');
            // A media error or a pause from outside (a headset button, the OS) ends the clip as well.
            const audio = player.audio;
            if (audio && typeof audio.addEventListener === 'function') {
                const list = [];
                for (const type of ['error', 'pause']) {
                    const fn = () => {
                        if (type === 'pause' && audio.ended) return; // a clip that ran out pauses just before 'ended'
                        if (type === 'error') finish(VM_UNAVAILABLE, true);
                        else finish('Stopped.', true);
                    };
                    audio.addEventListener(type, fn);
                    list.push([audio, type, fn]);
                }
                me.listeners = list;
            }
        } catch (err) {
            finish(VM_UNAVAILABLE);
        }
    });
    return wrap;
}

function voicemail(rec) {
    const box = el('section', 'tri-kind tri-kind-voicemail');
    box.setAttribute('aria-label', 'Voicemail');
    // 11 N12: `audio: { clipId, voiceId }`. The clip id is kept on the card for content checks.
    // With a `voiceId` (a scenario object that holds the voiced text and its voice) the card
    // gets a play control (P7-Z2); without one it stays transcript-only.
    if (isObj(rec.audio) && isStr(rec.audio.clipId)) box.dataset.audioClip = rec.audio.clipId;
    box.appendChild(el('p', 'tri-kind-label', 'Voicemail'));
    box.appendChild(heading(senderName(rec) || 'Unknown caller'));
    const meta = el('p', 'tri-vm-meta');
    const bits = [];
    if (rec.from?.name && rec.from?.address) bits.push(rec.from.address);
    if (rec.time) bits.push(rec.time);
    if (isStr(rec.duration)) bits.push(rec.duration);
    meta.textContent = bits.join(' · ');
    box.appendChild(meta);
    const wave = el('div', 'tri-vm-wave');
    wave.setAttribute('aria-hidden', 'true');
    for (const n of waveBars(rec.id)) {
        const bar = el('span', 'tri-vm-bar');
        // Even whole pixels, so a bar centres on a whole pixel; --h is the height the beat animation steps from.
        const h = Math.round((n * 3) / 2) * 2;
        bar.style.height = `${h}px`;
        bar.style.setProperty('--h', `${h}px`);
        wave.appendChild(bar);
    }
    box.appendChild(wave);
    const control = voicemailControl(rec, box);
    if (control) box.appendChild(control);
    box.appendChild(el('h3', 'tri-vm-heading', 'Transcript'));
    if (Array.isArray(rec.transcript) && rec.transcript.length) {
        box.appendChild(transcriptList(rec.transcript, 'tri-transcript'));
    } else {
        box.appendChild(el('p', 'tri-vm-text', rec.body || ''));
    }
    return box;
}

function qr(rec, h, labels = null) {
    const q = isObj(rec.qr) ? rec.qr : {};
    const box = el('section', 'tri-kind tri-kind-qr tri-notice tri-poster');
    box.setAttribute('aria-label', 'Printed notice');
    // 11 N14: a poster on a wall (tape at the corners, a pinned look). Decoration only.
    for (const pos of ['left', 'right']) {
        const tape = el('span', `tri-poster-tape tri-poster-tape-${pos}`);
        tape.setAttribute('aria-hidden', 'true');
        box.appendChild(tape);
    }
    if (isStr(q.location)) box.appendChild(el('p', 'tri-kind-label', `Seen: ${q.location}`));
    else box.appendChild(el('p', 'tri-kind-label', 'Printed notice'));
    box.appendChild(heading(rec.subject || 'Notice'));
    // The check sits above the notice text and code, so it is on screen when the notice opens
    // (below them it was under the pinned verdict row at 1366x768 and on a sideways phone).
    const where = el('button', 'tri-qr-where minigame-button', 'Where does this code go?');
    where.type = 'button';
    where.addEventListener('click', () => h.showLink(q.destination || 'nowhere the notice says'));
    box.appendChild(where);
    // An opt-in, in-play nudge toward the "Where does this code go?" affordance (ca06 m4): a set
    // that sets labels.qrWhereNudge shows one plain line under the button on every notice (genuine
    // and phish alike, so it never says which this one is). Absent → nothing drawn, every other set
    // unchanged.
    if (isObj(labels) && isStr(labels.qrWhereNudge) && labels.qrWhereNudge.trim()) {
        box.appendChild(el('p', 'tri-qr-where-nudge', labels.qrWhereNudge.trim()));
    }
    if (rec.body) box.appendChild(el('p', 'tri-notice-text', rec.body));
    const code = el('div', 'tri-qr');
    code.setAttribute('role', 'img');
    code.setAttribute('aria-label', 'A QR code');
    const grid = qrPattern(rec.id);
    code.style.setProperty('--tri-qr-size', String(grid.length));
    for (const row of grid) for (const on of row) code.appendChild(el('span', on ? 'tri-qr-cell on' : 'tri-qr-cell'));
    box.appendChild(code);
    if (isStr(q.caption)) box.appendChild(el('p', 'tri-qr-caption', q.caption));
    return box;
}

// The browser chrome (padlock / "Not secure", address button, optional certificate panel),
// shared by the ordinary page and the ENG-03a web-page states. Returns { bar, certPanel }.
function browserBar(p, h) {
    const bar = el('div', 'tri-browser-bar');
    if (p.padlock === true) {
        const lock = el('button', 'tri-padlock minigame-button', 'Padlock');
        lock.type = 'button';
        lock.setAttribute('aria-label', 'Padlock: what does it mean?');
        lock.addEventListener('click', () => h.showNote(
            `The padlock means the connection to ${hostOf(p.url)} is encrypted. It says nothing about who runs ${hostOf(p.url)}.`));
        bar.appendChild(lock);
    } else {
        bar.appendChild(el('span', 'tri-no-padlock', 'Not secure'));
    }
    const addr = el('button', 'tri-address minigame-button');
    appendUrlText(addr, p.url || '');
    addr.type = 'button';
    addr.setAttribute('aria-label', `Address bar: ${p.url || ''}`);
    addr.addEventListener('click', () => h.showNote(`Full address: ${p.url || ''}. The site is ${hostOf(p.url)}.`));
    bar.appendChild(addr);
    // 11 N13: `page.certificate: { issuedTo, issuer?, note? }` adds a Certificate check to a page
    // with a padlock: who the certificate was issued to, and what it does not prove.
    const cert = isObj(p.certificate) && isStr(p.certificate.issuedTo) ? p.certificate : null;
    let certPanel = null;
    if (cert && p.padlock === true) {
        const btn = el('button', 'tri-cert-btn minigame-button', 'Certificate');
        btn.type = 'button';
        btn.setAttribute('aria-expanded', 'false');
        btn.setAttribute('aria-label', 'Certificate: who is this site registered to?');
        bar.appendChild(btn);
        certPanel = el('div', 'tri-cert-panel');
        certPanel.hidden = true;
        certPanel.setAttribute('role', 'region');
        certPanel.setAttribute('aria-label', 'Certificate details');
        certPanel.appendChild(el('p', 'tri-cert-issued', `Issued to: ${cert.issuedTo}`));
        if (isStr(cert.issuer)) certPanel.appendChild(el('p', 'tri-cert-issuer', `Issued by: ${cert.issuer}`));
        certPanel.appendChild(el('p', 'tri-cert-not',
            isStr(cert.note) ? cert.note
                : 'A certificate does not prove the site is honest, or that it is the one you meant to visit.'));
        btn.addEventListener('click', () => {
            certPanel.hidden = !certPanel.hidden;
            btn.setAttribute('aria-expanded', certPanel.hidden ? 'false' : 'true');
        });
    }
    return { bar, certPanel };
}

/** Append the browser chrome to a state surface's box. */
function appendBar(box, p, h) {
    const { bar, certPanel } = browserBar(p, h);
    box.appendChild(bar);
    if (certPanel) box.appendChild(certPanel);
}

function page(rec, h) {
    const p = isObj(rec.page) ? rec.page : {};
    const state = isStr(p.state) ? p.state : null;
    const box = el('section', 'tri-kind tri-kind-page tri-browser');
    box.setAttribute('aria-label', 'Web page');
    // ENG-03a: an authored browser-screen state draws its own block; absent renders the ordinary
    // E5 page below, byte-for-byte as before.
    if (state && PAGE_STATES[state]) {
        box.classList.add('tri-page-state', `tri-page-${state}`);
        PAGE_STATES[state](box, rec, p, h);
        return box;
    }
    const { bar, certPanel } = browserBar(p, h);
    box.appendChild(bar);
    if (certPanel) box.appendChild(certPanel);
    const view = el('div', 'tri-browser-view');
    view.appendChild(heading(p.heading || rec.subject || 'Web page'));
    if (rec.body) view.appendChild(el('p', 'tri-page-text', rec.body));
    // A field is either a plain label string (drawn as a labelled text box, as before) or, opt-in
    // (ENG-03a tick, E10 MI2), an object { label, type: "tick", checked? } drawn as a tick box so a
    // genuine "I am not a robot" check does not read as "type this". Nothing here can be ticked or
    // typed; `checked` only shows the drawn state. Any other object is ignored.
    const fields = (Array.isArray(p.fields) ? p.fields : [])
        .map((f) => (isStr(f) ? { label: f, type: 'text' }
            : (isObj(f) && isStr(f.label) ? { label: f.label, type: f.type === 'tick' ? 'tick' : 'text', checked: f.checked === true } : null)))
        .filter((f) => f);
    if (fields.length) {
        const form = el('div', 'tri-page-form');
        form.setAttribute('aria-label', 'Sign-in form (nothing can be typed)');
        for (const f of fields) {
            const row = el('div', `tri-page-field${f.type === 'tick' ? ' tri-page-field-tick' : ''}`);
            if (f.type === 'tick') {
                const box2 = el('span', `tri-page-tick${f.checked ? ' tri-page-tick-on' : ''}`);
                box2.setAttribute('role', 'img');
                box2.setAttribute('aria-label', f.checked ? 'Tick box, ticked' : 'Tick box, empty');
                row.append(box2, el('span', 'tri-page-field-label tri-page-tick-label', f.label));
            } else {
                row.append(el('span', 'tri-page-field-label', f.label), el('span', 'tri-page-field-box'));
            }
            form.appendChild(row);
        }
        if (isStr(p.button)) form.appendChild(el('span', 'tri-page-button', p.button));
        view.appendChild(form);
        // 11 N13: `page.autofill` is 'none' (the password manager offered nothing here) or
        // 'filled'. A password manager only offers to fill a password, so the cue exists only on a
        // form that asks for one (E5-10, accuracy). It is not printed on the page: a line on every
        // page read as the answer to every item (P3 E5-10). The learner checks for it, the way
        // they would at a real sign-in box, with "Try your password manager", which reveals it.
        const hasPassword = fields.some((f) => f.type === 'text' && /pass(word|code)/i.test(f.label));
        if (hasPassword && (p.autofill === 'none' || p.autofill === 'filled')) {
            const filled = p.autofill === 'filled';
            // page.autofillNote ({ none?, filled? }) overrides the cue, so an episode can say WHY it
            // matters (e.g. "...a real page it already knows would have filled this in"). Default
            // unchanged (F-E20-8).
            const over = isObj(p.autofillNote) ? p.autofillNote : {};
            const text = filled
                ? (isStr(over.filled) ? over.filled : 'Your password manager filled this in.')
                : (isStr(over.none) ? over.none : 'Your password manager did not fill this in.');
            const cue = el('p', `tri-autofill ${filled ? 'tri-autofill-filled' : 'tri-autofill-none'}`, text);
            cue.hidden = true;
            const btn = el('button', 'tri-autofill-btn minigame-button', 'Try your password manager');
            btn.type = 'button';
            btn.setAttribute('aria-expanded', 'false');
            btn.addEventListener('click', () => {
                cue.hidden = false;
                btn.setAttribute('aria-expanded', 'true');
                // The reply can open below the visible part of the pane, which reads as nothing happening.
                cue.scrollIntoView?.({ block: 'nearest' });
            });
            view.append(btn, cue);
        }
    }
    box.appendChild(view);
    return box;
}

// ── ENG-03a web-page states ─────────────────────────────────────────────────────
// Each draws an authored, static block. Every string goes in with textContent. Nothing runs on
// the computer and nothing is ever written to the real clipboard; the paste-and-run steps are the
// authored `rec.body` text, drawn inert, and the only "command" shown is the harmless one-line
// `page.clipboardReveal` description.

/** A reveal button that toggles one hidden authored line (the fakeCheck clipboard reveal). */
function revealLine(label, text) {
    const wrap = el('div', 'tri-page-reveal');
    const line = el('p', 'tri-page-reveal-text', isStr(text) ? text : '');
    line.hidden = true;
    const btn = el('button', 'tri-page-reveal-btn minigame-button', label);
    btn.type = 'button';
    btn.setAttribute('aria-expanded', 'false');
    btn.addEventListener('click', () => {
        line.hidden = false;
        btn.setAttribute('aria-expanded', 'true');
        line.scrollIntoView?.({ block: 'nearest' });
    });
    wrap.append(btn, line);
    return wrap;
}

function stateFakeCheck(box, rec, p, h) {
    appendBar(box, p, h);
    const view = el('div', 'tri-browser-view tri-fakecheck');
    view.appendChild(heading(p.heading || 'Verify you are human'));
    if (rec.body) view.appendChild(el('p', 'tri-page-text', rec.body));
    // The one-line description of what the page copied, behind a reveal; the command is never shown.
    view.appendChild(revealLine('What did this page copy?', p.clipboardReveal));
    box.appendChild(view);
}

function stateFakeUpdate(box, rec, p, h) {
    appendBar(box, p, h);
    const view = el('div', 'tri-browser-view tri-fake-update');
    view.appendChild(heading(p.heading || 'Update required'));
    if (rec.body) view.appendChild(el('p', 'tri-page-text', rec.body));
    // A drawn button face only: nothing to click into, no download happens.
    view.appendChild(el('span', 'tri-page-button', isStr(p.button) ? p.button : 'Download update'));
    box.appendChild(view);
}

function stateDownloadBar(box, rec, p, h) {
    appendBar(box, p, h);
    const view = el('div', 'tri-browser-view tri-download');
    view.appendChild(heading(p.heading || 'Download complete'));
    if (rec.body) view.appendChild(el('p', 'tri-page-text', rec.body));
    const bar = el('div', 'tri-download-bar');
    const name = isObj(p.download) && isStr(p.download.filename) ? p.download.filename : '';
    bar.append(el('span', 'tri-download-name', name), el('span', 'tri-download-face', 'Open file'));
    view.appendChild(bar);
    box.appendChild(view);
}

function stateBrowserWarning(box, rec, p, h) {
    appendBar(box, p, h);
    const view = el('div', 'tri-browser-view tri-browser-warning');
    view.appendChild(heading(p.heading || 'Deceptive site ahead'));
    if (rec.body) view.appendChild(el('p', 'tri-page-text', rec.body));
    // A genuine browser warning: the safe move is to go back.
    view.appendChild(el('span', 'tri-page-button tri-warning-back', 'Go back'));
    box.appendChild(view);
}

function stateRelaunchBar(box, rec, p) {
    // The browser's own menu bar, not a web page: no address bar.
    const bar = el('div', 'tri-relaunch-bar');
    bar.appendChild(el('p', 'tri-kind-label', 'Your browser'));
    bar.appendChild(heading(p.heading || 'An update is ready'));
    if (rec.body) bar.appendChild(el('p', 'tri-page-text', rec.body));
    bar.appendChild(el('span', 'tri-page-button', isStr(p.button) ? p.button : 'Relaunch'));
    box.appendChild(bar);
}

function stateExtensionPermission(box, rec, p) {
    // A store listing / permission overlay: no address bar.
    const view = el('div', 'tri-ext-permission');
    view.appendChild(heading(p.heading || 'Add this extension?'));
    if (rec.body) view.appendChild(el('p', 'tri-page-text', rec.body));
    const perms = Array.isArray(p.permissions) ? p.permissions.filter(isStr) : [];
    if (perms.length) {
        view.appendChild(el('p', 'tri-ext-perms-label', 'It can:'));
        const ul = el('ul', 'tri-ext-perms');
        for (const perm of perms) ul.appendChild(el('li', 'tri-ext-perm', perm));
        view.appendChild(ul);
    }
    box.appendChild(view);
}

// Pending "Can't close it?" hint timers. Only one pane shows at a time, so a new surface or closing
// the minigame clears them (clearKindTimers), and no timer fires on a pane that is already gone.
const alarmHintTimers = new Set();

/** Cancel every pending timer the kind surfaces started. */
export function clearKindTimers() {
    for (const t of alarmHintTimers) clearTimeout(t);
    alarmHintTimers.clear();
    stopVoicemailAudio();
}

/**
 * Call before a reading pane is redrawn for `rec` (or for nothing, when rec is null): clears the
 * timers and stops audio, except when the pane is redrawn for the voicemail already playing (a
 * glossary or explain toggle, a verdict lock), which keeps its play.
 */
export function leaveKindSurface(rec = null) {
    const keep = vmActive && isObj(rec) && vmActive.recId === rec.id && kindOf(rec) === 'voicemail';
    if (keep) { for (const t of alarmHintTimers) clearTimeout(t); alarmHintTimers.clear(); return; }
    clearKindTimers();
}

function stateFullScreenAlarm(box, rec, p) {
    // A full-screen overlay: no address bar, silent, always a visible way out.
    const alarm = el('div', 'tri-alarm');
    // Honour prefers-reduced-motion: no shake or flash when it is set (and stay calm regardless).
    let reduced = false;
    try {
        reduced = !!(typeof window !== 'undefined' && window.matchMedia
            && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) { reduced = false; }
    if (!reduced) alarm.classList.add('tri-alarm-pulse');
    alarm.appendChild(el('p', 'tri-alarm-muted', 'This page is trying to play a loud alarm. The sound is muted.'));
    alarm.appendChild(heading(p.heading || 'Your computer has been locked'));
    if (rec.body) alarm.appendChild(el('p', 'tri-page-text', rec.body));
    // A visible way out, always present.
    alarm.appendChild(el('span', 'tri-alarm-close', 'Close'));
    const hint = el('p', 'tri-alarm-hint', 'Can’t close it? Press Esc, or close the tab or the browser.');
    hint.hidden = true;
    const ms = isObj(p.alarm) && Number.isFinite(p.alarm.hintAfterMs) ? p.alarm.hintAfterMs : 30000;
    const t = setTimeout(() => { alarmHintTimers.delete(t); hint.hidden = false; }, ms);
    if (t && typeof t.unref === 'function') t.unref();
    alarmHintTimers.add(t);
    alarm.appendChild(hint);
    box.appendChild(alarm);
}

// ENG-14: a Wi-Fi network list. Not a web page, so no address bar and no url. Each row is static
// (nothing to click or type, no network is joined): the network name in the address font (a name
// is an identifier whose exact letters matter, so every row uses it and none stands out), a lock in
// words as well as a drawn icon, and signal as bars plus a word. The learner's answer is the
// ordinary page verdict.
const WIFI_SIGNAL_WORDS = Object.freeze({ strong: 4, good: 3, fair: 2, weak: 1 });
const WIFI_BAR_WORDS = ['No signal', 'Weak', 'Fair', 'Good', 'Strong'];

/** Signal bars 0-4 for a number (0-4 as bars, above 4 as a percentage) or a word (strong/good/fair/weak). */
function wifiBars(signal) {
    if (typeof signal === 'number' && Number.isFinite(signal)) {
        const n = signal > 4 ? Math.ceil(signal / 25) : Math.round(signal);
        return Math.max(0, Math.min(4, n));
    }
    if (isStr(signal)) {
        const known = WIFI_SIGNAL_WORDS[signal.trim().toLowerCase()];
        if (known !== undefined) return known;
    }
    return null;
}

export function wifiRow(n, labels) {
    const row = el('li', 'tri-wifi-row');
    row.appendChild(el('span', 'tri-wifi-ssid', n.ssid));
    const meta = el('div', 'tri-wifi-meta');
    if (typeof n.secured === 'boolean') {
        const lock = el('span', `tri-wifi-lock-wrap ${n.secured ? 'tri-wifi-secured' : 'tri-wifi-open'}`);
        const icon = el('span', 'tri-wifi-lock');
        icon.setAttribute('aria-hidden', 'true');
        lock.append(icon, el('span', 'tri-wifi-lock-word', n.secured ? labels.secured : labels.open));
        meta.appendChild(lock);
    }
    const bars = wifiBars(n.signal);
    const sig = el('span', 'tri-wifi-signal');
    const meter = el('span', 'tri-wifi-bars');
    meter.setAttribute('aria-hidden', 'true');
    for (let i = 1; i <= 4; i++) meter.appendChild(el('span', `tri-wifi-bar tri-wifi-bar-${i}${bars !== null && i <= bars ? ' on' : ''}`));
    const word = bars !== null ? WIFI_BAR_WORDS[bars] : (isStr(n.signal) ? n.signal : '');
    sig.append(meter, el('span', 'tri-wifi-signal-word', bars === 0 ? word : word ? `${word} signal` : ''));
    meta.appendChild(sig);
    row.appendChild(meta);
    if (isStr(n.note)) row.appendChild(el('p', 'tri-wifi-note', n.note));
    return row;
}

function stateWifiList(box, rec, p) {
    const labels = {
        secured: isObj(p.labels) && isStr(p.labels.secured) ? p.labels.secured : 'Secured (password needed)',
        open: isObj(p.labels) && isStr(p.labels.open) ? p.labels.open : 'Open (no password)'
    };
    box.setAttribute('aria-label', 'Wi-Fi networks');
    const view = el('div', 'tri-browser-view tri-wifi');
    view.appendChild(el('p', 'tri-kind-label', 'Wi-Fi'));
    view.appendChild(heading(p.heading || 'Wi-Fi networks nearby'));
    if (isStr(p.venueNote)) view.appendChild(el('p', 'tri-wifi-venue', p.venueNote));
    if (rec.body) view.appendChild(el('p', 'tri-page-text', rec.body));
    const list = el('ul', 'tri-wifi-list');
    list.setAttribute('aria-label', 'Networks in range (nothing here can be joined)');
    for (const n of Array.isArray(p.networks) ? p.networks : []) {
        if (isObj(n) && isStr(n.ssid)) list.appendChild(wifiRow(n, labels));
    }
    view.appendChild(list);
    box.appendChild(view);
}

const PAGE_STATES = {
    fakeCheck: stateFakeCheck,
    fakeUpdate: stateFakeUpdate,
    downloadBar: stateDownloadBar,
    browserWarning: stateBrowserWarning,
    relaunchBar: stateRelaunchBar,
    extensionPermission: stateExtensionPermission,
    fullScreenAlarm: stateFullScreenAlarm,
    wifiList: stateWifiList
};

function call(rec, h, labels = null) {
    // A set whose `call` items are really in-person (a reception desk) words the card through
    // labels.callHeading / labels.callAria; the kind stays `call`, so the verdict rows and
    // scoring are unchanged. Absent, the card reads "Incoming call" as before.
    const box = el('section', 'tri-kind tri-kind-call');
    box.setAttribute('aria-label', isStr(labels?.callAria) ? labels.callAria : 'Phone call');
    box.appendChild(el('p', 'tri-kind-label', isStr(labels?.callHeading) ? labels.callHeading : 'Incoming call'));
    box.appendChild(heading(rec.callerId || senderName(rec) || 'Unknown caller'));
    const meta = [];
    if (rec.from?.address) meta.push(rec.from.address);
    if (rec.time) meta.push(rec.time);
    if (meta.length) box.appendChild(el('p', 'tri-call-meta', meta.join(' · ')));
    // ENG-07: a video call carries the meeting-tool name and a participant tag (e.g.
    // "Brightwell Meet / External"). Absent, the call card reads exactly as before.
    if (isStr(rec.videoLabel) || isStr(rec.participantTag)) {
        const vrow = el('div', 'tri-call-video');
        if (isStr(rec.videoLabel)) vrow.appendChild(el('span', 'tri-call-video-label', rec.videoLabel));
        if (isStr(rec.participantTag)) vrow.appendChild(el('span', 'tri-call-video-tag', rec.participantTag));
        box.appendChild(vrow);
    }
    // 11 N15, the role swap: what the caller claims, fact by fact. These are the facts the
    // learner used in the attack call, so the card shows what there is to check.
    const claims = (Array.isArray(rec.claims) ? rec.claims : []).filter((c) => isObj(c) && isStr(c.fact));
    if (claims.length) {
        const wrap = el('div', 'tri-call-claims');
        wrap.appendChild(el('p', 'tri-call-claims-label', 'What the caller claims'));
        const dl = el('dl', 'tri-call-claims-list');
        for (const c of claims) {
            const row = el('div', 'tri-call-claim');
            row.dataset.fact = c.fact;
            row.append(el('dt', 'tri-claim-fact', claimLabel(c.fact)), el('dd', 'tri-claim-value', String(c.value ?? '')));
            dl.appendChild(row);
        }
        wrap.appendChild(dl);
        box.appendChild(wrap);
    }
    if (!(Array.isArray(rec.transcript) && rec.transcript.length) && isStr(rec.body)) {
        // A call authored with a plain body (a flip aftermath item) and no transcript.
        box.appendChild(el('p', 'tri-page-text tri-call-body', rec.body));
        return box;
    }
    box.appendChild(transcriptList(rec.transcript, 'tri-transcript tri-call-transcript'));
    return box;
}

// Plain words for the 06 `knows` ids a role-swap claim names; others are spaced out.
const CLAIM_LABELS = Object.freeze({
    who: 'Name', team: 'Team', manager: 'Manager', staffId: 'Staff reference', role: 'Role',
    phone: 'Phone number', email: 'Email address', location: 'Location', employeeId: 'Employee number'
});

/** The label for a claim's fact id ('staffId' -> 'Staff reference', 'cost_centre' -> 'Cost centre'). */
export function claimLabel(fact) {
    if (CLAIM_LABELS[fact]) return CLAIM_LABELS[fact];
    const spaced = String(fact).replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
    return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function push(rec) {
    const p = isObj(rec.push) ? rec.push : {};
    const box = el('section', 'tri-kind tri-kind-push tri-phone');
    box.setAttribute('aria-label', 'Sign-in prompt');
    box.appendChild(el('p', 'tri-kind-label', p.app || 'Authenticator'));
    box.appendChild(heading(p.request || 'Are you trying to sign in?'));
    const dl = el('dl', 'tri-push-details');
    const add = (k, v) => { if (isStr(v)) dl.append(el('dt', null, k), el('dd', null, v)); };
    add('Account', p.account);
    add('Time', rec.time);
    add('Location', p.location);
    add('Device', p.device);
    box.appendChild(dl);
    if (isStr(rec.body)) box.appendChild(el('p', 'tri-push-body', rec.body));
    // Optional text message that arrived with the prompt (ca03: "Quayholt IT"). Text only.
    if (isStr(p.sms)) {
        const sms = el('div', 'tri-push-sms');
        sms.setAttribute('role', 'note');
        sms.append(el('span', 'tri-push-sms-from', isStr(p.smsFrom) ? p.smsFrom : 'Text message'),
            el('span', 'tri-push-sms-text', p.sms));
        box.appendChild(sms);
    }
    return box;
}

function choice(rec, h, labels) {
    const c = isObj(rec.choice) ? rec.choice : {};
    const box = el('section', 'tri-kind tri-kind-choice');
    box.setAttribute('aria-label', kindLabel('choice', labels));
    box.appendChild(el('p', 'tri-kind-label', kindLabel('choice', labels)));
    box.appendChild(heading(isStr(c.prompt) ? c.prompt : (rec.subject || kindLabel('choice', labels))));
    if (isStr(c.note)) box.appendChild(el('p', 'tri-choice-note', c.note));
    return box;
}

const SURFACES = { sms, voicemail, qr, page, call, push, choice };

/**
 * ENG-06: the "show hidden text" reveal for an email that carries a white-text line meant for
 * an AI assistant (E13's `e13_supplier_injection`). Returns a node with a reveal button that
 * shows `rec.hiddenText`, or null when the email authors no `hiddenText` (so every other email
 * card, in every mission and the lab, is unchanged). `rec.hiddenTextLabel` overrides the button
 * label. Every string goes in with textContent.
 */
export function emailHiddenReveal(rec) {
    if (!isObj(rec) || !isStr(rec.hiddenText)) return null;
    const box = el('div', 'tri-hidden');
    const btn = el('button', 'tri-hidden-btn minigame-button', isStr(rec.hiddenTextLabel) ? rec.hiddenTextLabel : 'Show hidden text');
    btn.type = 'button';
    btn.setAttribute('aria-expanded', 'false');
    const text = el('p', 'tri-hidden-text', rec.hiddenText);
    text.hidden = true;
    btn.addEventListener('click', () => {
        text.hidden = false;
        btn.setAttribute('aria-expanded', 'true');
        // Bring the revealed line into the reading pane's view (it opens below the fold on short or narrow panes).
        if (typeof text.scrollIntoView === 'function') text.scrollIntoView({ block: 'nearest' });
    });
    box.append(btn, text);
    return box;
}

/**
 * The reading-pane surface for a non-email message, or null for email.
 * `h` holds the reader's helpers: bodyNode(rec) (the body with hover-able link chips),
 * showLink(dest) and showNote(text) (both write the pane's status line).
 */
export function renderKindSurface(rec, h, labels = null) {
    const fn = SURFACES[kindOf(rec)];
    if (!fn) return null;
    leaveKindSurface(rec);
    const node = fn(rec, h, labels);
    node.dataset.kindSurface = kindOf(rec);
    return node;
}

// ── verdict hint layer (ca02_hint) ────────────────────────────────────────────────────────────

export const HINT_MODES = Object.freeze(['layer', 'always', 'off']);
export const HINT_DEFAULT_AFTER_MS = 20000;
export const HINT_MIN_AFTER_MS = 3000;
export const HINT_MAX_AFTER_MS = 120000;

/**
 * How the verdict buttons' one-line definitions show under the buttons.
 *   always  every button carries its line from the start (the long-standing behaviour)
 *   layer   the buttons show only their word; the lines appear after a wrong lock or a pause
 *   off     the lines never show under the buttons (the brief legend still teaches them)
 * `set.verdictHints` ({ mode?, afterMs?, afterWrong? }) overrides. Absent, the default is `layer`
 * where the overlay runs with the awareness skin, the stage is not a pre/post check and the queue
 * is not voicemail-only; `always` everywhere else.
 * @param {object|null} set the triage set
 * @param {{ skin?: string|null, stage?: string|null, voicemailOnly?: boolean }} [ctx]
 * @returns {{ mode: 'layer'|'always'|'off', afterMs: number, afterWrong: boolean }}
 */
export function hintPolicy(set, ctx = {}) {
    const own = set && typeof set.verdictHints === 'object' && set.verdictHints !== null && !Array.isArray(set.verdictHints)
        ? set.verdictHints : {};
    const isCheck = ctx.stage === 'pre' || ctx.stage === 'post';
    const byDefault = ctx.skin === 'awareness' && !isCheck && ctx.voicemailOnly !== true ? 'layer' : 'always';
    const mode = HINT_MODES.includes(own.mode) ? own.mode : byDefault;
    let afterMs = HINT_DEFAULT_AFTER_MS;
    if (Number.isFinite(own.afterMs)) {
        afterMs = own.afterMs <= 0 ? 0 : Math.min(HINT_MAX_AFTER_MS, Math.max(HINT_MIN_AFTER_MS, Math.round(own.afterMs)));
    }
    // End-of-round sets hide the marks until the review, so a wrong-lock trigger would leak one.
    const afterWrong = set?.feedbackMode === 'end' ? false : own.afterWrong !== false;
    return { mode, afterMs, afterWrong };
}

/**
 * Whether the lines show under the buttons right now.
 * @param {{ policy: { mode: string, afterWrong: boolean }, paused?: boolean, lastTone?: string|null }} state
 * @returns {boolean}
 */
export function verdictHintShown(state) {
    const policy = state?.policy;
    if (!policy || policy.mode === 'always') return true;
    if (policy.mode === 'off') return false;
    return state.paused === true || (policy.afterWrong === true && state.lastTone === 'wrong');
}

/**
 * Default pause scheduler for the verdict hint layer.
 * Returns a cancel function, not a timer handle (unlike callbackDeps.schedule,
 * minigame:1442, which returns a handle). The timer is unref'd so a pending pause
 * never keeps a Node test process alive, as the alarm hint timer does (triage-kinds.js:970-971).
 * @param {() => void} fn
 * @param {number} ms
 * @returns {() => void} cancel
 */
export function defaultHintSchedule(fn, ms) {
    const t = setTimeout(fn, ms);
    if (t && typeof t.unref === 'function') t.unref();
    return () => clearTimeout(t);
}
