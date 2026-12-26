// Flag chips, red-flag strings and header-panel wording for inbox triage
// (05 N3). Pure: no DOM, no globals.
//
// The factor ids and the canonical red-flag strings are 00 section 2's, imported
// from systems/phish-rules.js (CANONICAL, FACTOR_ORDER) so attack and defence
// cannot disagree about a tell. The channel tells are 00 section 2's table. This
// file adds only what 05 owns: the chip label tables and the header-panel text.
//
// Red-flag resolution (00 section 2): a per-message `factorStrings[id].redFlag`
// if the author set one, otherwise the canonical string. Never null, never empty.

import { CANONICAL, FACTOR_ORDER, CHANNEL_TELLS } from '../../systems/phish-rules.js';
import { FULL_VERDICT_POINTS, FULL_SIGN_POINTS, choiceBandsOn } from './triage-scoring.js';

export { FACTOR_ORDER };

/** 00 section 2 channel tells: id -> canonical tell string (defined beside CANONICAL in phish-rules.js). */
export { CHANNEL_TELLS };

export const NONE_ID = 'none';
export const NONE_LABEL = 'Nothing looks wrong';

/** Built-in chip labels. 05's own wording (plain), and the technical table for the lab. */
export const CHIP_LABELS = Object.freeze({
    plain: Object.freeze({
        senderTrust: "The sender's address doesn't match who it says it is",
        senderAuth: "The header checks failed or don't line up",
        addressedTo: "It doesn't use my name",
        pretextRelevant: "There's no good reason I'd get this",
        attachmentPlausible: "The attachment doesn't fit",
        urgencyCalibrated: "It's pushing me to hurry",
        linkCredible: 'The link goes somewhere else',
        enable_content_prompt: 'It asks me to turn on editing or content to see it'
    }),
    technical: Object.freeze({
        senderTrust: 'Sender trust: display name and real address differ',
        senderAuth: 'Authentication: SPF, DKIM or DMARC fails or does not align',
        addressedTo: 'Generic greeting, not addressed to me',
        pretextRelevant: 'Pretext: no plausible reason for this to reach me',
        attachmentPlausible: 'Attachment: wrong type, or claimed but missing',
        urgencyCalibrated: 'Urgency: pressure to act fast',
        linkCredible: 'Link: text and real destination differ',
        enable_content_prompt: 'Document: asks to enable editing or content (macros)'
    })
});

/** Short skill names for the Result step's breakdown. */
export const SKILL_NAMES = Object.freeze({
    senderTrust: 'Sender address',
    senderAuth: 'Header checks',
    addressedTo: 'Greeting',
    pretextRelevant: 'Relevance',
    attachmentPlausible: 'Attachments',
    urgencyCalibrated: 'Pressure',
    linkCredible: 'Links',
    lookalike_domain: 'Look-alike domains',
    changed_bank_details: 'Changed bank details',
    unexpected_qr: 'QR codes',
    unrequested_mfa_push: 'MFA prompts',
    smish_shortlink_urgency: 'Text messages',
    vish_callback_pressure: 'Callback pressure',
    secrecy_or_bypass: 'Secrecy',
    borrowed_authority: 'Borrowed authority',
    reply_to_differs: 'Reply-to address',
    reply_stop_trick: 'Reply STOP',
    padlock_myth: 'Padlock myth',
    enable_content_prompt: 'Enable-content prompts'
});

const isStr = (v) => typeof v === 'string' && v.length > 0;
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

const NON_EMAIL = ['sms', 'voicemail', 'qr', 'page', 'call', 'push', 'choice'];

// Tells that cannot apply to a kind of message, so offering them as ticks let a learner tick
// something that could never be right (N6; P3 N-4 extended it past calls, voicemails and prompts):
//   - email-structural: the reply-to header and a document's enable-content prompt;
//   - web-structural: the padlock myth (only a page has an address bar);
//   - text-message tells: a shortened link sent by SMS and the "Reply STOP" trick;
//   - a QR code (an email or a printed notice can carry one; a text, a call or a page cannot);
//   - an unrequested MFA prompt (only a sign-in prompt is one);
//   - a caller putting you off ringing back (a call or a voicemail; an email can say "don't
//     ring me" too, so email keeps it);
//   - a look-alike domain (anything with an address or a link, so not a call, voicemail or prompt).
// A tell the message is actually scored on is always kept (see chipIdsFor), so no authored flag
// is ever hidden. A scenario-local tell (a flagChips label the table does not know) is never
// filtered.
const VOICE = ['reply_to_differs', 'lookalike_domain', 'enable_content_prompt', 'padlock_myth',
    'smish_shortlink_urgency', 'reply_stop_trick', 'unexpected_qr', 'unrequested_mfa_push'];
const EMAIL_EXCLUDE = ['padlock_myth', 'smish_shortlink_urgency', 'reply_stop_trick', 'unrequested_mfa_push'];
const KIND_TELL_EXCLUDE = Object.freeze({
    email: EMAIL_EXCLUDE,
    playerSent: EMAIL_EXCLUDE,
    sms: ['reply_to_differs', 'enable_content_prompt', 'padlock_myth', 'unexpected_qr', 'unrequested_mfa_push',
        'vish_callback_pressure'],
    qr: ['reply_to_differs', 'enable_content_prompt', 'padlock_myth', 'smish_shortlink_urgency', 'reply_stop_trick',
        'unrequested_mfa_push', 'vish_callback_pressure'],
    page: ['reply_to_differs', 'enable_content_prompt', 'smish_shortlink_urgency', 'reply_stop_trick', 'unexpected_qr',
        'unrequested_mfa_push', 'vish_callback_pressure'],
    call: VOICE,
    voicemail: VOICE,
    // A sign-in prompt carries an app, an account, a time and a place: nothing on it can invoke
    // someone senior, ask for secrecy or change bank details (P4-6).
    push: ['reply_to_differs', 'lookalike_domain', 'enable_content_prompt', 'padlock_myth',
        'smish_shortlink_urgency', 'reply_stop_trick', 'unexpected_qr', 'vish_callback_pressure',
        'secrecy_or_bypass', 'borrowed_authority', 'changed_bank_details']
});

// An email can put you off ringing back ("reply here rather than calling"). P4-6 offered the tick
// only on an email that talks about calling at all; P5-10 narrows it to one whose words actually
// discourage a call or steer you to reply (EMAIL_TELL_NEEDS below).

// P5-10: emails still offered 9 to 11 ticks, some of which the message could never carry.
// Each tell below is offered on an email only when the email's own words (or attachments)
// could carry it. The tests read every message alike, real or fake, so a tick's presence never
// hints at the verdict, and a tell the message is scored on is always kept (chipIdsFor).
//   vish_callback_pressure  only an email that puts you off ringing or steers you to reply;
//   changed_bank_details    only an email about money or bank details;
//   unexpected_qr           only an email that mentions a QR code or scanning;
//   enable_content_prompt   only an email with an attachment, or that talks about enabling.
const CALL_DISCOURAGE = /\b(?:(?:don'?t|do not|no need to|please don'?t|can'?t|cannot|won'?t be able to|not able to|unable to)\s+(?:\w+\s+){0,2}(?:call|ring|phone|reach)|(?:rather than|instead of)\s+(?:a\s+)?(?:call(?:ing)?|ring(?:ing)?|phon(?:e|ing))|reply (?:here|to this|by email)|just (?:reply|email)|(?:not|no) (?:a )?callback|in (?:a )?meetings?|on (?:a|the) (?:plane|flight|train)|about to board|no signal|unreachable)\b/i;
const MONEY_WORDS = /\b(bank|sort code|iban|account (?:number|details)|payee|payment|pay|paid|invoice|transfer|remit|salary|payroll|refund|card|supplier details)\b/i;
const QR_WORDS = /\b(qr|scan(?:ning)?)\b/i;
const ENABLE_WORDS = /\b(enable|macros?|editing|content)\b/i;
const EMAIL_TELL_NEEDS = Object.freeze({
    vish_callback_pressure: (m) => CALL_DISCOURAGE.test(messageText(m)),
    changed_bank_details: (m) => MONEY_WORDS.test(messageText(m)),
    unexpected_qr: (m) => QR_WORDS.test(messageText(m)),
    enable_content_prompt: (m) => (Array.isArray(m?.attachments) && m.attachments.length > 0) || ENABLE_WORDS.test(messageText(m))
});
function messageText(message) {
    return [message?.subject, message?.body, message?.preview]
        .map((v) => (typeof v === 'string' ? v : (Array.isArray(v) ? v.join(' ') : ''))).join(' ');
}

/** Header-panel tells: only readable once the header details are open (P3 F7). */
export const HEADER_TELLS = Object.freeze(['senderAuth', 'reply_to_differs']);

/**
 * The ids a set shows as chips, in the fixed order. An email (the default kind) gets the
 * seven factors, then the enabled channel tells. A non-email kind gets only the enabled
 * channel tells, because the email factors do not apply to it (05 OQ7). A scenario-local
 * tell counts as enabled when the set gives it a `flagChips` label (00 section 2).
 *
 * `message` (optional) is the triage message the chips are for: a tell that cannot apply to
 * its kind is dropped (KIND_TELL_EXCLUDE), unless the message is scored on it (its
 * `truth.flags`), which keeps every authored flag tickable. Without a message nothing is
 * dropped from an email's list (the set-level view).
 *
 * `opts.relevantFirst` puts the set's own tells (flagChips labels) first, then the built-in channel
 * tells, then the generic email factors; the awareness round passes it (see _chipIds).
 *
 * `opts.hideHeaderTells` drops the header-panel tells (HEADER_TELLS) whether or not they are
 * authored: the awareness round passes it while the header details for this message are still
 * closed, so the learner is never asked to judge a header they have not opened. It is applied
 * to every message alike, so the presence of a chip never hints at the answer.
 */
export function chipIdsFor(set, kind = 'email', message = null, opts = {}) {
    if (kind === 'choice') return []; // a choice card (ENG-09a) has no flags to tick
    const local = (id) => isObj(set?.flagChips) && isStr(set.flagChips[id]) && !FACTOR_ORDER.includes(id);
    const tells = (Array.isArray(set?.channelTells) ? set.channelTells : []).filter((id) => CHANNEL_TELLS[id] || local(id));
    const email = !NON_EMAIL.includes(kind);
    let ids = email ? [...FACTOR_ORDER, ...tells] : tells;
    const exclude = KIND_TELL_EXCLUDE[email ? 'email' : kind];
    // Kept whatever the kind: the message's authored flags and every member of its either-tick
    // groups (truth.flagAlternatives), so nothing the message is scored on is ever hidden.
    const keep = new Set(Array.isArray(message?.truth?.flags) ? message.truth.flags : []);
    for (const g of Array.isArray(message?.truth?.flagAlternatives) ? message.truth.flagAlternatives : []) {
        if (Array.isArray(g)) for (const id of g) if (isStr(id)) keep.add(id);
    }
    if (exclude && (message || !email)) {
        ids = ids.filter((id) => !exclude.includes(id) || keep.has(id));
    }
    if (email && message) {
        ids = ids.filter((id) => keep.has(id) || !EMAIL_TELL_NEEDS[id] || EMAIL_TELL_NEEDS[id](message));
    }
    // N-14: a text, notice or other channel item can author an email factor it carries (pressure on
    // a QR barrier notice: truth.flags has urgencyCalibrated). Offer it as a chip so it can be
    // ticked and scored. Only the message's own authored factors are added, never the whole list.
    if (!email && message) {
        const extra = FACTOR_ORDER.filter((id) => keep.has(id) && !ids.includes(id));
        if (extra.length) ids = [...extra, ...ids];
    }
    // E11 F8 (opt-in): an item may narrow its own chip list. truth.chips keeps only the listed ids
    // (plus anything the item is scored on, which is never hidden); truth.chipsOmit drops the listed
    // ids. Both leave the set-wide list unchanged for every other item. Absent, nothing changes.
    const truth = isObj(message?.truth) ? message.truth : null;
    if (truth && Array.isArray(truth.chips)) {
        const only = new Set(truth.chips.filter(isStr));
        ids = ids.filter((id) => only.has(id) || keep.has(id));
    }
    if (truth && Array.isArray(truth.chipsOmit)) {
        const drop = new Set(truth.chipsOmit.filter(isStr));
        ids = ids.filter((id) => !drop.has(id) || keep.has(id));
    }
    if (opts.hideHeaderTells) ids = ids.filter((id) => !HEADER_TELLS.includes(id));
    // Opt-in order (F4): the set's own tells first, then the channel tells for this kind, then the
    // generic email factors. The same order for every message of a kind, so it never hints at the
    // answer. Array.sort is stable, so the order inside each group is unchanged.
    if (opts.relevantFirst === true) {
        const rank = (id) => (local(id) ? 0 : (CHANNEL_TELLS[id] && !FACTOR_ORDER.includes(id) ? 1 : 2));
        ids = [...ids].sort((a, b) => rank(a) - rank(b));
    }
    return ids;
}

/** The chip label for one id: the set's `flagChips` override, else the built-in table for its `chipStyle`. */
export function chipLabel(set, id) {
    if (id === NONE_ID) return (isObj(set?.flagChips) && isStr(set.flagChips.none)) ? set.flagChips.none : NONE_LABEL;
    if (isObj(set?.flagChips) && isStr(set.flagChips[id])) return set.flagChips[id];
    const table = set?.chipStyle === 'technical' ? CHIP_LABELS.technical : CHIP_LABELS.plain;
    return table[id] || CHANNEL_TELLS[id] || id;
}

/**
 * A tell row under the episode trims (D227 A2): the chip label the learner ticked, then the
 * author's note, e.g. "It's pushing me to hurry. The deadline is today." Null when there is no
 * note or no label, so the caller keeps its sentence. Shared by the inbox review card and the
 * awareness debrief so both name a sign with the tick-box wording (CA 6B #3).
 */
export function chipNoteText(set, id, note) {
    if (!isStr(note)) return null;
    const label = String(chipLabel(set, id) || '').trim().replace(/[.:;,]+$/, '');
    if (!label) return null;
    // Authored notes often leave off the final full stop (they also sit inside brackets).
    const text = note.trimEnd();
    return `${label}${/[!?]$/.test(label) ? '' : '.'} ${text}${/[.!?\u2026]['"\u2019\u201d)]*$/.test(text) ? '' : '.'}`;
}

/** How many signs share the either-tick group that `id` belongs to (0 when it is in none). */
export function groupSize(truth, id) {
    const group = (Array.isArray(truth?.flagAlternatives) ? truth.flagAlternatives : []).find((g) => Array.isArray(g) && g.includes(id));
    return group ? group.length : 0;
}

/** `text` with a full stop, unless it already ends in one (or in ! or ?): a sentence follows it. */
export function endSentence(text) {
    const t = String(text || '').trimEnd();
    return !t || /[.!?]['")]?$/.test(t) ? t : `${t}.`;
}

/**
 * The text of an "Also ticked:" row: a second tick from an either-tick group (truth.flagAlternatives).
 * Normally the group is one tell under two names. `truth.alternativesAreSeparateSigns: true` marks a
 * group of two or more different signs where any one earns the mark, so the row must not call them
 * the same. `last` false leaves the "was enough" sentence to the group's last row, so it prints once.
 */
export function alsoTickedText(set, truth, id, firstId, last = true) {
    if (truth?.alternativesAreSeparateSigns === true) {
        const label = String(chipLabel(set, id) || '').trim().replace(/[.:;,]+$/, '');
        const named = endSentence(chipNoteText(set, id, truth.perFlagNote?.[id]) || label);
        if (!last) return named;
        return `${named} ${groupSize(truth, id) > 2 ? 'Any one of these signs was enough.' : 'Either one of these two was enough.'}`;
    }
    return `${chipLabel(set, id)}. This names the same tell as '${chipLabel(set, firstId)}', so it is covered by that tick and not counted twice.`;
}

/**
 * The red-flag sentence for a tell on one message (00 section 2). `message` supplies
 * `factorStrings` (per-message override), its `attachments` (to pick the attachment
 * state) and nothing else.
 */
export function redFlagString(id, message, set = null) {
    const fs = isObj(message?.factorStrings) ? message.factorStrings[id] : null;
    if (id === 'attachmentPlausible') {
        const has = Array.isArray(message?.attachments) && message.attachments.length > 0;
        const state = has ? 'wrong-type' : 'missing';
        const own = isObj(fs) && isObj(fs[state]) && isStr(fs[state].redFlag) ? fs[state].redFlag
            : (isObj(fs) && isStr(fs.redFlag) ? fs.redFlag : null);
        return own || CANONICAL.attachmentPlausible[state].redFlag;
    }
    if (isObj(fs) && isStr(fs.redFlag)) return fs.redFlag;
    if (CANONICAL[id] && isStr(CANONICAL[id].redFlag)) return CANONICAL[id].redFlag;
    // A scenario-local tell: the set's own sentence (set.tellStrings), before the raw id.
    if (CHANNEL_TELLS[id]) return CHANNEL_TELLS[id];
    return isObj(set?.tellStrings) && isStr(set.tellStrings[id]) ? set.tellStrings[id] : id;
}

/**
 * The skill name for a tell id: the set's `skillNames` override wins (so an episode can rename a
 * shared tell, e.g. E9 "MFA prompts" -> "Sign-in approval requests"), then the built-in table,
 * then the id. With no override the result is unchanged (F-E9, skillName precedence).
 * A Cyber Aware set on the choice bands names the sign in the words of the tick box, so a results
 * line never uses a short name ("Greeting") that was not on screen.
 */
export function skillName(id, set = null) {
    if (isObj(set?.skillNames) && isStr(set.skillNames[id])) return set.skillNames[id];
    if (set?.scoring?.choiceBands === true && set.scoringProfile !== 'analyst') {
        const label = String(chipLabel(set, id) || '').trim().replace(/[.:;,]+$/, '');
        if (label && label !== id) return label;
    }
    return SKILL_NAMES[id] || id;
}

/**
 * The rows of the results "skill breakdown": one per name the learner reads. Two signs can share a
 * name (a padlock and "press Windows+R" are both "Fake-page signs"), and two rows with the same
 * words read as a mistake, so their counts are added up. `ids` keeps the signs behind each row.
 */
export function skillRows(perFactor, set = null, order = Object.keys(perFactor || {})) {
    const rows = new Map();
    for (const id of order) {
        const c = perFactor?.[id];
        if (!c) continue;
        const name = skillName(id, set);
        const row = rows.get(name) || { name, ids: [], caught: 0, missed: 0 };
        row.ids.push(id);
        row.caught += c.caught;
        row.missed += c.missed;
        rows.set(name, row);
    }
    return [...rows.values()];
}

/**
 * The same counts keyed by sign, for "Weakest skill", so that line and the breakdown agree. Signs
 * that share a name sit under the one missed most.
 */
export function skillCounts(perFactor, set = null) {
    const out = {};
    for (const { ids, caught, missed } of skillRows(perFactor, set)) {
        const key = ids.reduce((a, b) => (perFactor[b].missed > perFactor[a].missed ? b : a));
        out[key] = { caught, missed };
    }
    return out;
}

// ── Header panel wording (05 "The header panel"; concept level, fictional) ───────────

export const MECHANISMS = Object.freeze(['spf', 'dkim', 'dmarc']);
export const MECHANISM_LABEL = Object.freeze({ spf: 'SPF', dkim: 'DKIM', dmarc: 'DMARC' });
// Plain labels for the awareness skin (11 §7: "no jargon, only 'this domain isn't theirs'").
// The lab keeps the technical names above. Chosen with MECHANISM_LABEL_FOR(plain).
export const MECHANISM_LABEL_PLAIN = Object.freeze({ spf: 'Sending server', dkim: 'Signature', dmarc: 'Domain check' });
export const AUTH_TITLE = Object.freeze({ technical: 'Authentication-Results', plain: 'Did the domain really send this?' });
/** The mechanism label map for the skin: plain words under awareness, SPF/DKIM/DMARC otherwise. */
export function mechanismLabels(plain) { return plain ? MECHANISM_LABEL_PLAIN : MECHANISM_LABEL; }

/** One-line meaning of each result. Pass lines are 05's own sample text. */
export const RESULT_MEANING = Object.freeze({
    spf: Object.freeze({
        pass: 'The server that sent this is on the list its domain publishes.',
        fail: 'The server that sent this is not on the list the sending domain publishes.',
        none: 'The sending domain publishes no list, so there is no verdict either way.'
    }),
    dkim: Object.freeze({
        pass: "The message carries a signature its domain vouches for, and it wasn't changed.",
        fail: "The signature doesn't check out: the message was changed in transit, or it isn't the key it claims.",
        none: 'The message is not signed.'
    }),
    dmarc: Object.freeze({
        pass: 'SPF or DKIM passed AND matched the From domain, so the domain\'s policy is met.',
        fail: "Neither SPF nor DKIM passed in line with the From domain, so the domain's policy is not met.",
        none: 'The From domain publishes no policy.'
    })
});

// The awareness skin's plain meaning lines (11 §7, "no jargon"). Only DMARC's default text
// names SPF and DKIM, so only it is overridden; SPF and DKIM already read in plain words.
export const RESULT_MEANING_PLAIN = Object.freeze({
    dmarc: Object.freeze({
        pass: "The From address you see lines up with who really sent it, so this domain's own check is met.",
        fail: "The From address you see doesn't line up with who really sent it, so this domain's check is not met.",
        none: 'The From domain sets no rule, so there is no verdict either way.'
    })
});
/** The result-meaning map for the skin: plain DMARC wording under awareness, the sample text otherwise. */
export function resultMeaning(plain) {
    return plain ? { ...RESULT_MEANING, dmarc: RESULT_MEANING_PLAIN.dmarc } : RESULT_MEANING;
}

/** Three-line explainer per mechanism: what it checks, how to read a result, what it does not tell you. */
export const EXPLAINERS = Object.freeze({
    spf: Object.freeze({
        checks: "SPF checks that the sending server is on the list the envelope sender's domain publishes. It does not look at the From address you see.",
        reading: 'Pass means listed. Fail means not listed. None means the domain publishes no list.',
        notTell: 'A pass does not make the sender honest, and a fail on its own is a clue, not proof: forwarding often breaks SPF.'
    }),
    dkim: Object.freeze({
        checks: 'DKIM checks a cryptographic signature the sending domain added over parts of the message.',
        reading: "Pass means the signature is valid and the signed parts are unchanged. Fail means it doesn't verify. None means unsigned.",
        notTell: 'A valid signature says which domain signed it, not that the domain is trustworthy. Mailing lists that rewrite a message often break it.'
    }),
    dmarc: Object.freeze({
        checks: 'DMARC ties SPF or DKIM to the From domain you see: one of them must pass and match that domain.',
        reading: "Pass means the domain's policy is met. Fail means it is not. The domain's policy says what receivers should do about a fail. None means no policy.",
        notTell: 'A pass proves which domain sent it, not that you should trust that domain. An attacker who owns a look-alike domain can pass all three. None is a reason for more care, not less.'
    })
});

export const RESULT_WORD = Object.freeze({ pass: 'Pass', fail: 'Fail', none: 'None' });

export function normaliseResult(v) {
    return v === 'pass' || v === 'fail' ? v : 'none';
}

/**
 * The per-message score line. Default "Score for this message: N of 100". A set may soften it with
 * `labels.cardScore` ({score} filled in) and `labels.cardScoreNone` (used when the score is 0), so a
 * zero does not read as a mark against the learner (ca17 baseline: "0 of 100" after "Not this time").
 * `detail` (optional, see signsShortfallLine) adds the sentence that explains a signs shortfall to
 * the default line; a set's own template is extended only by HALF_SIGNS_LINE (see halfSignsLine).
 */
export function messageScoreLine(labels, score, detail = null, noun = 'message') {
    const own = (k) => (labels && typeof labels[k] === 'string' && labels[k] ? labels[k] : null);
    if (score === 0 && own('cardScoreNone')) return own('cardScoreNone');
    const tpl = own('cardScore');
    if (tpl) {
        const filled = tpl.split('{score}').join(String(score));
        const half = halfSignsLine(score, detail);
        return half ? `${filled}${/[.!?]$/.test(filled) ? '' : '.'} ${half}` : filled;
    }
    const line = `Score for this ${noun}: ${score} of 100`;
    const why = deleteMarksLine(score, detail, labels) || signsShortfallLine(score, detail);
    return why ? `${line}. ${why}` : line;
}

/**
 * truth.fairToNotice (display only): the line for a reason the learner ticked that is true of the
 * message but is not one of its scored signs. Null when the message has no non-blank line for it.
 */
export function fairToNoticeOf(truth, id) {
    const map = isObj(truth) && isObj(truth.fairToNotice) ? truth.fairToNotice : null;
    return map && isStr(map[id]) && map[id].trim() ? map[id] : null;
}

/** How many of the item's wrong ticks are fair to notice (`detail.fairTicks` below). */
export function fairTickCount(truth, per) {
    return Array.isArray(per?.falseClaims) ? per.falseClaims.filter((id) => fairToNoticeOf(truth, id)).length : 0;
}

/**
 * How many ticks cost marks, as "1 that wasn't there". A tick its item calls fair to notice was
 * there, so it reads "1 that counts as wrong here" and is told apart from the ones that weren't.
 */
function wrongTicks(n, noun = '', fairTicks = 0) {
    const fair = Math.min(Number.isInteger(fairTicks) && fairTicks > 0 ? fairTicks : 0, n);
    const some = (k, what, one, many) => `${k}${what ? ` ${what}${k === 1 ? '' : 's'}` : ''} that ${k === 1 ? one : many}`;
    const parts = [];
    if (fair) parts.push(some(fair, noun, "counts as wrong here", "count as wrong here"));
    if (n > fair) parts.push(some(n - fair, fair ? '' : noun, "wasn't there", "weren't there"));
    return parts.join(' and ');
}

const wrongTickCount = (per) => (Array.isArray(per?.falseClaims) ? per.falseClaims.length : 0);

/**
 * MI3 (ca01: a real email deleted showed "70 of 100" beside "worth another look"): on an email the
 * learner deleted, say that Delete earns half the choice marks. Cyber Aware only, and only when the
 * caller asks for it (`detail.explainDelete`, the inbox review card; the debrief's repeat of the
 * same item leaves it out). '' unless every number it states is this item's own: Delete worth half
 * of the best choice, the best choice worth full marks (Report on a scam, as the sentence says),
 * and the figure equal to the two parts. A set that relabels Delete or credits tells by the verdict
 * keeps the plain line. Where wrong ticks cost marks, a real item no longer gets the signs marks
 * come what may, so the sentence says what the ticks earned instead.
 *
 * `detail.row` is verdictRow(truth, kind, profile, scoring) for the item.
 */
export function deleteMarksLine(score, detail, labels = null) {
    if (!detail || typeof detail !== 'object' || detail.explainDelete !== true) return '';
    const { per, kind, profile, scoring, row, fairTicks } = detail;
    if (profile !== 'awareness' || !per || typeof per !== 'object' || !row || typeof row !== 'object') return '';
    if (per.answered === false || per.verdict !== 'delete' || per.tellsCredited === true || kind !== 'email') return '';
    if (isObj(scoring) && Array.isArray(scoring.tellsCreditedByVerdict) && scoring.tellsCreditedByVerdict.length) return '';
    if (isObj(labels) && isObj(labels.verdict) && labels.verdict.delete !== undefined) return '';
    const costs = isObj(scoring) && scoring.falseClaimsCost === true;
    const best = Math.max(...Object.values(row).filter((n) => Number.isFinite(n)));
    const half = row.delete;
    if (best !== FULL_VERDICT_POINTS || half * 2 !== best || per.verdictPoints !== half) return '';
    if (per.score !== score || score !== half + per.flagPoints) return '';
    const wrong = costs ? wrongTickCount(per) : 0;
    const signs = `so your signs scored ${per.flagPoints} of ${FULL_SIGN_POINTS}`;
    const share = `half the marks for the choice (${half} of ${best})`;
    if (per.isPhish === true) {
        if (row.report !== best) return '';
        const line = `Deleting it earns ${share}.`;
        return wrong ? `${line} You ticked ${wrongTicks(wrong, 'sign', fairTicks)}, ${signs}.` : line;
    }
    if (per.isPhish !== false) return '';
    if (wrong) return `Deleting a real one earns ${share}. You ticked ${wrongTicks(wrong, 'sign', fairTicks)}, ${signs}.`;
    if (per.flagPoints !== FULL_SIGN_POINTS) return '';
    return costs
        ? `Deleting a real one earns ${share}, plus the full ${FULL_SIGN_POINTS} for signs, as you made no wrong ticks.`
        : `Deleting a real one earns ${share}, plus the ${FULL_SIGN_POINTS} every real one gets for signs.`;
}

/**
 * Marks review (MI3, section 1): say how a figure was made up where nothing else on the card links
 * it to the signs. On a phish whose choice earned full marks but whose ticks did not, it says where
 * the rest went. Where wrong ticks cost marks (`scoring.falseClaimsCost`), it also says how many
 * ticks were not there, on any choice and on real items too. Cyber Aware only (the awareness
 * profile). Returns '' unless every number it would print is the one this item was marked on, so
 * tells credited by the verdict or a choice card keeps the plain line.
 *
 * `detail` is { per, kind, profile, scoring, fairTicks }: `per` is the item's scoreTriage perMessage
 * entry, `fairTicks` its fairTickCount (wording only: those ticks cost the same).
 */
export function signsShortfallLine(score, detail) {
    return [shortfallLine(score, detail), halfSignsLine(score, detail)].filter(Boolean).join(' ');
}

export const HALF_SIGNS_LINE = 'On a safe but not best choice, signs count half.';

/**
 * THE SWITCH (scoring.choiceBands): HALF_SIGNS_LINE on a threat answered Safe with a sign ticked
 * (one caught, or a wrong tick), where the card's figure is the choice plus the signs. Else ''.
 */
function halfSignsLine(score, detail) {
    if (!detail || typeof detail !== 'object') return '';
    const { per, kind, profile, scoring } = detail;
    if (profile !== 'awareness' || !choiceBandsOn(scoring) || !per || typeof per !== 'object') return '';
    if (per.answered === false || per.tellsCredited === true || kind === 'choice' || per.isPhish !== true) return '';
    if (!(per.verdictPoints > 0 && per.verdictPoints < FULL_VERDICT_POINTS)) return '';
    if (per.score !== score || score !== per.verdictPoints + per.flagPoints) return '';
    const caught = Array.isArray(per.units) && per.units.some((u) => u && u.caught === true);
    return caught || wrongTickCount(per) ? HALF_SIGNS_LINE : '';
}

function shortfallLine(score, detail) {
    if (!detail || typeof detail !== 'object') return '';
    const { per, kind, profile, scoring, fairTicks } = detail;
    if (profile !== 'awareness' || !per || typeof per !== 'object') return '';
    if (per.answered === false || per.tellsCredited === true || kind === 'choice') return '';
    const costs = isObj(scoring) && scoring.falseClaimsCost === true;
    const wrong = costs ? wrongTickCount(per) : 0;
    const phish = per.isPhish === true;
    if (!phish && !wrong) return '';
    // The card's figure must be exactly the choice marks plus the signs marks.
    if (per.score !== score || score !== per.verdictPoints + per.flagPoints) return '';
    const units = Array.isArray(per.units) ? per.units : [];
    const total = units.length;
    const ticked = units.filter((u) => u && u.caught === true).length;
    if (phish && !total) return '';
    const signs = `so your signs scored ${per.flagPoints} of ${FULL_SIGN_POINTS}`;
    if (per.verdictPoints !== FULL_VERDICT_POINTS) {
        return wrong
            ? `That is ${per.verdictPoints} of ${FULL_VERDICT_POINTS} for the choice and ${per.flagPoints} of ${FULL_SIGN_POINTS} for signs. You ticked ${wrongTicks(wrong, 'sign', fairTicks)}.`
            : '';
    }
    if (!phish) return `The right choice earns ${FULL_VERDICT_POINTS}. You ticked ${wrongTicks(wrong, 'sign', fairTicks)}, ${signs}.`;
    const lead = `The right choice earns ${FULL_VERDICT_POINTS}; the other ${FULL_SIGN_POINTS} is for ticking its signs`;
    if (wrong) return `${lead}. You spotted ${ticked} of its ${total} and ticked ${wrongTicks(wrong, '', fairTicks)}, ${signs}.`;
    if (ticked >= total || per.flagPoints !== Math.floor((FULL_SIGN_POINTS * ticked) / total + 0.5)) return '';
    return `${lead}, and you spotted ${ticked} of its ${total}.`;
}
