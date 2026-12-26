// Awareness episodes: the debrief (11 stage 6, packet P7-B).
//
// renderDebrief(container, { result, set, strings, variant, onFinish, globals, drillRecap, sandboxRecap, sandboxTally, assistantRecap, concernRecap, showScore, readOnly }) -> { destroy, getState }
// `showScore` (optional, default true): when false, the score figures are dropped: the "Round score: N%"
// summary, the per-message "Score for this message: N of 100" line, and the "Reported N% of the phish"
// line. The item counts (Phish caught: N of M) stay. Set false in facilitated mode and when the host
// hides results (awarenessSettings().showResult === false).
// `episodeTrims` (optional, default false; CA 6B #3): the episode runner's defend round used the
// trimmed tell rows, so each sign row names the tick-box label and the note (chipNoteText), as the
// inbox review card did. Off, the red-flag sentence stays.
// `concernRecap` (optional, batch 13): the concern form's report, { facts: [label], missing: [label],
// conclusion: label | '' } (episode-model.js concernRecap). When it holds a fact, a "Your report"
// section lists the facts filed, any required fact left out and whether a conclusion was left in.
// Null draws nothing.
// `drillRecap` (optional): the scored sort-drill cards the learner put in a wrong bin, each
// { situation, chosen, right, reason }. When non-empty, a "Cards to look at again" section lists
// them with the right bin and reason. Absent or empty draws nothing (E17 B2 finding).
//
// `result` is the triage gameResult (answers, percent, reportRate, verifyCount); `set` is the
// triage set, read for each message's subject and `truth`. One card per answer, then the
// "one thing to do on Monday" card and the no-blame line. On variant "defendOnly" the
// strings.defendOnly paragraph stands in for anything about the learner's own message.
// `globals` (optional): the live global variables, read only to decide a conditional conceptPanel entry.
// Two optional panels sit between the cards and the Monday card: strings.conceptPanel (E2's
// macro explainer) and strings.voicePanel (E4 and E7, copied voices). Each is plain text, or
// { heading, text } of plain text; a blank line in the text starts a new paragraph.
// Three optional deployment lines (the runner resolves them from social.awareness and the
// host page's breakEscapeConfig.awareness, episode-model.js awarenessSettings):
//   reportRoute  { heading, text, configured, routeName? }: the "How to report here" box under the Monday
//                card (aw1, debrief.mondayCard "slot:customer_report_route");
//   ruleOfThumb  { heading?, text }: one line shared by every debrief, above the Monday card (aw4);
//   teamSize     the number of people on the learner's team, for the team line (aw6).
// strings.habitLine (optional, launch pick 2026-11-01): a short per-episode habit line drawn as
// a plain paragraph (.aw-habit-line) right under the shared rule-of-thumb box, for episodes whose
// lesson is not an incoming message (E15, E17, E20, E11). Absent, nothing is drawn.
// The team line (aw6) says how many phish the learner reported or checked ("by another route", or
// "checked first" with social.awareness.checkedFirstWording). Reporting warns IT and helps protect
// the team; a check keeps the learner safe. It shows only when that is at least one, and never counts misses.
// getState() -> { items: number, mondayCard: boolean, noBlame: boolean,
//                 conceptPanel: boolean, voicePanel: boolean, reportRoute: 'configured' |
//                 'generic' | null, ruleOfThumb: boolean, habitLine?: true, teamProtected: number | null,
//                 genuine: { trusted, checked, flagged } | null }.
// The real items (disc_visible) follow the cards: the real ones trusted, what made each one
// treated as a phish safe, the cost of a false alarm and why both halves matter (buildGenuine).
// Every string goes in with textContent. The wording never blames the learner.

import { untickedSeparateSigns } from '../inbox-triage/triage-scoring.js';
import { evaluateActionCondition, resolveCopyStrings } from '../../utils/global-condition.js';
import { redFlagString, skillName, chipLabel, chipNoteText, alsoTickedText, messageScoreLine, fairTickCount } from '../inbox-triage/triage-flags.js';
import { weakestFactor, flagUnits, unitAccepts, genuineFeedback, genuineFeedbackText, verdictPoints, verdictPointsOverride, FULL_VERDICT_POINTS, dedupeSentences, caughtHow, notCaughtText, notCaughtSentence, checkedFirstWordingNow, scoreTriage, criticalWhat, leftOutOfCaught, rangGivenCount, plainTeamLineNow, insteadOfActingLineNow, choiceBandsOn, answerBand, answerVerdictPoints, rangCallersOwnFirst, genuineCheckSafe } from '../inbox-triage/triage-scoring.js';
import { kindOf, isNonEmail, actionById, kindVerdictLine, defaultSubject, choiceOptionFor, choiceText, verdictFeedbackOverride, verdictVerbOverride, itemNounOf, setNounOf, CHOICE_BAND_LINES } from '../inbox-triage/triage-kinds.js';

/** What the debrief percentage measures. The stored mission score is completion, a different number. */
export const READ_RIGHT_LABEL = 'How much you read right';

const DEFAULTS = Object.freeze({
    heading: 'What happened',
    mondayCard: "What to do on Monday: if something looks wrong, report it through your organisation's usual route. Reporting is never wrong.",
    noBlameLine: 'Nobody here is being marked down for a miss. These messages are built to look right.',
    // P5-5: after a critical miss the result has just said what it cost, so the line owns the
    // points rather than denying them.
    noBlameLineCritical: 'These messages are built to fool careful people, so a miss here says more about the attack than about you. The points only show where to look next time.',
    defendOnly: 'This round is defence only. Anything you did not read the right way is picked out below.',
    allRight: 'You read every one of these the right way. Nothing to pick over here.',
    // Nothing needs a card, but a real one was reported: "every one the right way" would sit
    // oddly above the lines on it (disc_visible).
    allPhishRight: 'Every phish was caught, with every tell named.',
    // Ring back was the right choice, but the first number dialled was the one the caller gave.
    // Wording only: the marks count the choice to ring back.
    rangGivenFirst: 'On one call, the first number you rang was the caller\'s own. The caller picked that number. Start with the directory entry, because you choose that one.',
    rangGivenFirsts: 'On {n} calls, the first number you rang was the caller\'s own. The caller picked that number. Start with the directory entry, because you choose that one.',
    finish: 'Finish'
});

// Headings for the optional panels when the episode gives text only.
const PANEL_HEADINGS = Object.freeze({
    conceptPanel: 'How it works',
    voicePanel: 'A voice is not proof'
});

// The generic "How to report here" box heading (episode-model.js GENERIC_REPORT_ROUTE). It stands
// in for an organiser who set a route but no heading, so it is not a real route name and never
// names the route in a verdict line (WP-02).
const GENERIC_ROUTE_HEADING = 'How to report here';

const LINES = Object.freeze({
    phish: {
        report: 'Right call: reported. A report warns everyone else.',
        verify: 'You checked first. That is a sound habit.',
        delete: 'Safe, but not reported. Deleting protects you; reporting warns everyone else.',
        trust: 'This one was built to look right. Here is what to look for next time.'
    },
    real: {
        trust: 'Right call. This one was real.',
        report: "Good instinct; here is why this one was safe. Reporting when you are unsure is never wrong.",
        // Used when the item's verdictPoints score a report below full marks (labels.reportScoredLess overrides).
        reportScoredLess: "Reporting when you're unsure is always fine. Here, answering it or checking first scored more.",
        verify: 'Checking first is fine. This one was real.',
        // F-E13-3: the right call named for a deleted real item is Trust or Verify, so the line no
        // longer recommends reporting (which contradicted it); it names the cost of binning real mail.
        delete: 'This one was real. Deleting real mail can lose it, and the work it needed waits.'
    }
});

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;
const str = (strings, key) => (isObj(strings) && typeof strings[key] === 'string' && strings[key]) ? strings[key] : DEFAULTS[key];

function messageFor(set, id) {
    const list = Array.isArray(set?.messages) ? set.messages : [];
    return list.find((m) => isObj(m) && m.id === id) || null;
}

/**
 * CA 6B #4: the debrief title for an item, told apart from any other item in the set with the
 * same title (ca04: a real and a fake voicemail both from "Catherine Merrin"). The duplicate
 * gets its time, else its subject, in brackets: "Catherine Merrin (09:40)". With no `set`, or no
 * other item of that title, the plain title stands. Callers pass the set only under the episode
 * trims (the runner's defend round), so the pre/post/annual checks keep their pinned titles.
 */
function titleOf(msg, id, set = null) {
    const base = baseTitleOf(msg, id);
    if (!isObj(msg) || !Array.isArray(set?.messages)) return base;
    const twins = set.messages.filter((m) => isObj(m) && m !== msg && m.id !== msg.id && baseTitleOf(m, m.id) === base);
    if (!twins.length) return base;
    const time = isStr(msg.time) ? msg.time.trim() : '';
    if (time && !twins.some((m) => isStr(m.time) && m.time.trim() === time)) return `${base} (${time})`;
    const subject = isStr(msg.subject) ? msg.subject.trim() : '';
    if (subject && subject !== base && !base.includes(subject) && !twins.some((m) => isStr(m.subject) && m.subject.trim() === subject)) return `${base} (${subject})`;
    return base;
}

function baseTitleOf(msg, id) {
    if (!isObj(msg)) return id;
    const subject = isStr(msg.subject) ? msg.subject : '';
    const who = isObj(msg.from) ? (msg.from.name || msg.from.address || '') : (typeof msg.from === 'string' ? msg.from : '');
    // A call, voicemail, text, QR notice, page or prompt has no From/subject: use the caller or
    // a kind-appropriate title, never the raw message id (D2/E3-5).
    if (isNonEmail(kindOf(msg))) {
        const caller = isStr(msg.callerId) ? msg.callerId : who;
        return caller || subject || defaultSubject(msg) || id;
    }
    if (subject && who && who !== subject && msg.kind && msg.kind !== 'email') return `${who} · ${subject}`;
    return subject || who || id;
}

/**
 * The word for what the learner did and the line that follows it, in the set's own vocabulary:
 * a call or sign-in prompt uses its action labels (Ring back, Escalate, Deny and report) and
 * its own review lines, not the email verdicts (D3).
 */
function verdictWordAndLine(answer, msg, phish, labels = null, scoring = null, verifyOn = false) {
    const kind = kindOf(msg);
    // batch-13 item 3 (E17 C4 D2): a genuine item's own truth.trustLine / truth.deleteLine is its
    // review line on the inbox card (inbox-triage-minigame.js _verdictLine), so the debrief card
    // uses it too, for every kind, rather than a set-wide or built line that may say otherwise.
    // ca08: a deleteLine wins on an item to report as well, as it does on the inbox card.
    const ownLine = isObj(msg?.truth)
        ? (answer.verdict === 'delete' ? msg.truth.deleteLine : (answer.verdict === 'trust' && !phish ? msg.truth.trustLine : null)) : null;
    // THE SWITCH (scoring.choiceBands): each line says what the answer's band says (Right, Safe, Wrong).
    const bands = choiceBandsOn(scoring);
    const band = bands ? answerBand(msg, answer, 'awareness', scoring) : null;
    if (kind === 'choice') {
        // An authored-choice card (ENG-09a): the option's own label, then right or wrong, not the email verdicts.
        const right = wrongVerdict(answer, msg, 'awareness', scoring) === false;
        return { word: choiceOptionFor(msg, answer.action, answer.verdict)?.label || String(answer.verdict ?? ''),
            line: choiceText(band === 'wrong' ? 'none' : band || (right ? 'right' : 'wrong'), labels) };
    }
    // Under the switch a Ring back to the caller's own number first is Safe (rule 5): its line says so,
    // over the set's labels.verdictFeedback, as the inbox card does.
    if (bands && rangCallersOwnFirst(msg, answer, scoring)) {
        return { word: actionById(kind, answer.action, answer.verdict, labels).label, line: kindVerdictLine('call', phish, 'verify', true) };
    }
    if (kind === 'call' || kind === 'push') {
        const action = actionById(kind, answer.action, answer.verdict, labels);
        // batch-6 (item over set): an item's own kindLine wins over the set's labels.verdictFeedback
        // here too, as it does on the email path below, so a genuine-but-report caller is not
        // described as a phish by a set-wide feedback line.
        const callKindLine = phish && answer.verdict === 'trust' && isObj(msg?.truth) && isStr(msg.truth.kindLine) ? msg.truth.kindLine : null;
        return { word: action.label,
            line: isStr(ownLine) ? ownLine : callKindLine ? `${callKindLine} Here is what to look for next time.`
                : (verdictFeedbackOverride(labels, answer.verdict, phish) || kindVerdictLine(kind, phish, answer.verdict, rangGivenCount([answer], [msg]) > 0, bands) || '') };
    }
    // truth.kindLine (optional): what a genuine-but-report item really was, in place of "built to look right".
    const kindLine = phish && answer.verdict === 'trust' && isObj(msg?.truth) && isStr(msg.truth.kindLine) ? msg.truth.kindLine : null;
    // E11 m2: a phish answered Verify shows the flat "That is a sound habit" by default, which reads
    // as full praise above a half-credit score. The item's own truth.verifyLine (if any) is written
    // to the score — "half of the answer", "the right call was Report" — so it wins here, as the
    // in-game review card already uses it (inbox-triage verdictLine).
    // n2: it wins on the email path for genuine items too, as on the triage card.
    const ownVerifyLine = answer.verdict === 'verify' && isObj(msg?.truth) && isStr(msg.truth.verifyLine) ? msg.truth.verifyLine : null;
    // F-E10-2: name the verdict with the set's relabelled label (not the engine word "Delete"),
    // and let the set override the feedback line per verdict so it does not leak "Deleting".
    const word = actionById('email', answer.action, answer.verdict, labels).label || String(answer.verdict ?? '');
    const fb = verdictFeedbackOverride(labels, answer.verdict, phish);
    // A genuine item reported where the set scores that below full marks: "reporting is never
    // wrong" would contradict the score beside it, so say what the score says (labels.reportScoredLess).
    // truth.cardReportLine (opt-in): this item's own line for Report, where the generic one reads oddly
    let reportLine = answer.verdict === 'report' && isStr(msg?.truth?.cardReportLine) ? msg.truth.cardReportLine : null;
    if (!reportLine && !phish && answer.verdict === 'report' && !fb && wrongVerdict(answer, msg, 'awareness', scoring)) {
        reportLine = isStr(labels?.reportScoredLess) ? labels.reportScoredLess
            : (bands ? CHOICE_BAND_LINES.genuineReportScoredLess : LINES.real.reportScoredLess);
        // A web page has no reply button, so the built line says "trusting it"; it keeps "or checking
        // first" where the set offers Check first (set.verifyVerdict, as actionsFor does).
        if (kind === 'page' && !isStr(labels?.reportScoredLess)) {
            reportLine = reportLine.replace('answering it or checking first', verifyOn ? 'trusting it or checking first' : 'trusting it');
        }
    }
    // Under the switch the built lines follow the band where the old one would say otherwise: a
    // genuine Report the item scores at 60, a genuine Delete (Wrong), a rule-8 Delete (Wrong, not "Safe").
    let bandLine = null;
    if (bands && !fb && band) {
        if (!phish && answer.verdict === 'report' && band === 'right') bandLine = CHOICE_BAND_LINES.genuineReportRight;
        else if (genuineCheckSafe(msg, answer, scoring)) bandLine = CHOICE_BAND_LINES.genuineVerifySafe;
        else if (!phish && answer.verdict === 'delete') bandLine = CHOICE_BAND_LINES.genuineDelete;
        else if (phish && answer.verdict === 'delete' && band === 'wrong') bandLine = CHOICE_BAND_LINES.phishDeleteWrong;
    }
    return { word,
        line: isStr(ownLine) ? ownLine : kindLine ? `${kindLine} Here is what to look for next time.`
            : (ownVerifyLine || reportLine || bandLine || fb || LINES[phish ? 'phish' : 'real'][answer.verdict] || '') };
}

/**
 * Whether an item is worth a review card (Cut A): the learner did not get full marks on it
 * (a wrong verdict or a missed tell both drop the score below 100). Without a per-message
 * score, fall back to the verdict and the authored flags.
 */
function reviewNeeded(answer, msg) {
    if (Number.isFinite(answer?.score)) return answer.score < 100;
    const truth = isObj(msg?.truth) ? msg.truth : {};
    const phish = truth.isPhish === true;
    const v = answer?.verdict;
    const verdictRight = phish ? (v === 'report' || v === 'verify') : (v === 'trust' || v === 'verify');
    if (!verdictRight) return true;
    if (phish && Array.isArray(truth.flags)) {
        const picked = new Set(Array.isArray(answer.flags) ? answer.flags : []);
        return flagUnits(truth.flags, truth.flagAlternatives).some((u) => !unitAccepts(u).some((m) => picked.has(m)));
    }
    return false;
}

/** The item as this answer was scored (its kind, and isPhish as the answer says), for answerVerdictPoints. */
const asAnswered = (msg, kind, phish) => ({ ...msg, kind, truth: { ...msg?.truth, isPhish: phish } });

/**
 * Whether the learner's verdict on an item fell short of full marks: a phish trusted or
 * deleted, a real one deleted, a genuine caller complied with unchecked. A missed tick alone
 * is not a wrong verdict.
 */
function wrongVerdict(answer, msg, profile, scoring = null) {
    if (!isStr(answer?.verdict)) return false;
    const phish = answer.isPhish === true || (isObj(msg?.truth) && msg.truth.isPhish === true);
    const kind = kindOf(msg);
    try {
        return answerVerdictPoints(asAnswered(msg, kind, phish), answer, profile, scoring) < FULL_VERDICT_POINTS;
    } catch (e) {
        return false;
    }
}

/**
 * For the card fold only: the verdict is a string the profile knows and it earned full verdict
 * points. An unknown verdict string is not treated as right (wrongVerdict's catch says false).
 */
function rightVerdictKnown(answer, msg, scoring = null) {
    if (!isStr(answer?.verdict)) return false;
    const phish = answer.isPhish === true || (isObj(msg?.truth) && msg.truth.isPhish === true);
    const kind = kindOf(msg);
    try {
        return answerVerdictPoints(asAnswered(msg, kind, phish), answer, 'awareness', scoring) >= FULL_VERDICT_POINTS;
    } catch (e) {
        return false;
    }
}

/**
 * Per skill, how many of its un-ticked tells sat on an item the learner handled right (the verdict
 * earned full marks; only the tick was skipped). The weakest-skill line uses it so a correct
 * "Deny and report" is not described as a miss ("caught 0 of 1", p_ca09 R8).
 */
function unnamedOnRightCalls(answers, set, profile, scoring) {
    const out = {};
    for (const a of answers) {
        if (a?.sheetless === true && choiceBandsOn(scoring)) continue; // not asked (askedPerFactor)
        const msg = messageFor(set, a.id);
        const truth = isObj(msg?.truth) ? msg.truth : null;
        if (!truth || !Array.isArray(truth.flags)) continue;
        if (!isStr(a.verdict) || wrongVerdict(a, msg, profile, scoring)) continue;
        const picked = new Set(Array.isArray(a.flags) ? a.flags : []);
        for (const u of flagUnits(truth.flags, truth.flagAlternatives)) {
            if (!unitAccepts(u).some((m) => picked.has(m))) out[u.note] = (out[u.note] || 0) + 1;
        }
    }
    return out;
}

/**
 * The per-skill counts the weakest-skill line reads. Without the switch, or when every answer had
 * its sign question, the round's own perFactor. Under scoring.choiceBands with a sheetless answer
 * (no sign question was put: a Trust, or a desk item whose question went unanswered), the same
 * scorer over the asked items only, so its rules (fair-to-notice, credited tells) still hold.
 */
function askedPerFactor(answers, set, result) {
    const own = isObj(result?.perFactor) ? result.perFactor : {};
    if (!choiceBandsOn(set?.scoring) || !answers.some((a) => a.sheetless === true)) return own;
    const asked = answers.filter((a) => a.sheetless !== true && isObj(messageFor(set, a.id)));
    const messages = asked.map((a) => messageFor(set, a.id));
    try {
        return scoreTriage({ messages, answers: asked, profile: set?.scoringProfile === 'analyst' ? 'analyst' : 'awareness', scoring: set.scoring }).perFactor;
    } catch (e) {
        return own;
    }
}

function buildCard(answer, msg, set = null, routeName = null, showScore = true, episodeTrims = false) {
    const truth = isObj(msg?.truth) ? msg.truth : { isPhish: false, flags: [] };
    const phish = truth.isPhish === true;
    const verdict = answer.verdict;
    const card = el('article', 'aw-card');
    card.dataset.messageId = answer.id;
    const title = el('h3', 'aw-card-title', titleOf(msg, answer.id, episodeTrims === true ? set : null));
    title.tabIndex = -1;
    card.appendChild(title);
    const { word, line } = verdictWordAndLine(answer, msg, phish, set?.labels, set?.scoring, set?.verifyVerdict === true);
    card.appendChild(el('p', 'aw-card-verdict', `You chose ${word}. ${line}`.trim()));

    // aw1 (WP-02): after a Report verdict (email Report, call Escalate, push Deny and report, all
    // verdict 'report'), name the organisation's own route, so the learner knows what "report it"
    // means where they work. Only when the host configured a route (routeName is null otherwise);
    // a choice card's own outcome wording stands alone.
    if (routeName && answer.verdict === 'report' && kindOf(msg) !== 'choice') {
        const tail = /[.!?]$/.test(routeName) ? '' : '.';
        card.appendChild(el('p', 'aw-card-route', `At work, that means: ${routeName}${tail}`));
    }

    const picked = new Set(Array.isArray(answer.flags) ? answer.flags : []);
    const notes = isObj(truth.perFlagNote) ? truth.perFlagNote : {};
    if (phish && Array.isArray(truth.flags) && truth.flags.length) {
        const ul = el('ul', 'aw-flags');
        // One line per tell: an either-tick group (truth.flagAlternatives) is listed once, under
        // the member the learner ticked, else its first member, as the message feedback does (P3 N6).
        let gaveHeadingShown = false; // m-11: "What gave them away:" is printed once per card
        for (const unit of flagUnits(truth.flags, truth.flagAlternatives)) {
            const hit = unitAccepts(unit).find((m) => picked.has(m));
            const caught = !!hit || answer.tellsCredited === true;
            // CA 6B #2: a sign the verdict credited (tellsCreditedByVerdict) with no tick of the
            // player's own reads neutrally ("Also worth noticing:"), not "Spotted:", which claimed
            // the player named a sign they never ticked. Display only; the mark is unchanged.
            const neutralCredit = !hit && answer.tellsCredited === true;
            // Different signs in one group (alternativesAreSeparateSigns): name the one they ticked.
            const id = hit && (unit.members.includes(hit) || truth.alternativesAreSeparateSigns === true) ? hit : unit.note;
            const li = el('li', `aw-flag ${caught ? 'aw-flag-caught' : 'aw-flag-missed'}${neutralCredit ? ' aw-flag-soft' : ''}`);
            li.dataset.flag = id;
            const sentence = redFlagString(id, msg, set);
            // D227 A3: a risky item the learner let in with no tick sheet names its tells as
            // "What gave them away:", as the removed result card did.
            const missWord = answer.sheetless === true && wrongVerdict(answer, msg, 'awareness', set?.scoring) ? (isStr(truth.tellsLabel) && truth.tellsLabel.trim() ? `${truth.tellsLabel.trim()} ` : 'What gave them away: ') : 'Look for: ';
            const gaveRow = !caught && answer.sheetless === true && missWord !== 'Look for: ';
            if (!(gaveRow && gaveHeadingShown)) li.append(el('span', 'aw-flag-word', neutralCredit ? 'Also worth noticing: ' : (caught ? (leftOutOfCaught(set, msg.id, answer.verdict) ? 'You ticked: ' : 'Spotted: ') : missWord)));
            if (gaveRow) gaveHeadingShown = true;
            // CA 6B #3: under the episode trims the inbox card names the sign with the tick-box label
            // and the note (chipNoteText); the debrief does the same, so the learner sees the words
            // they ticked. Every other host keeps the sentence in both places.
            const trimmed = episodeTrims === true ? chipNoteText(set, id, notes[id] || notes[unit.note]) : null;
            li.append(
                el('span', 'aw-flag-text', trimmed || (typeof notes[id] === 'string' && notes[id] ? `${sentence} (${notes[id]})` : sentence)));
            ul.appendChild(li);
            // A different sign the learner did not tick, as on the inbox card (truth.alsoNotice).
            if (!neutralCredit) {
                for (const other of untickedSeparateSigns(truth, unit.note, id, answer.flags)) {
                    const row = el('li', 'aw-flag aw-flag-missed aw-flag-soft aw-flag-separate');
                    row.dataset.flag = other;
                    if (!gaveRow) row.append(el('span', 'aw-flag-word', 'Also worth noticing: '));
                    row.append(el('span', 'aw-flag-text', (episodeTrims === true ? chipNoteText(set, other, notes[other]) : null) || `${redFlagString(other, msg, set)} (${notes[other]})`));
                    ul.appendChild(row);
                }
            }
            // A second tick from the same either-tick group is covered by the first: say so.
            if (caught) {
                const also = unitAccepts(unit).filter((m) => m !== hit && picked.has(m));
                for (const extra of also) {
                    const more = el('li', 'aw-flag aw-flag-caught aw-flag-also');
                    more.dataset.flag = extra;
                    more.append(el('span', 'aw-flag-word', 'Also ticked: '),
                        el('span', 'aw-flag-text', alsoTickedText(set, truth, extra, id, extra === also[also.length - 1])));
                    ul.appendChild(more);
                }
            }
        }
        card.appendChild(ul);
    }
    if (!phish && isObj(truth.whyFine)) {
        let lines = Object.entries(truth.whyFine)
            .filter(([k, v]) => k !== 'default' && typeof v === 'string' && v).map(([, v]) => v);
        if (typeof truth.whyFine.default === 'string' && truth.whyFine.default) lines.push(truth.whyFine.default);
        lines = dedupeSentences(lines); // P5-9: each sentence once
        if (lines.length) {
            const ul = el('ul', 'aw-why-fine');
            ul.setAttribute('aria-label', 'Why this one was fine');
            for (const l of lines) ul.appendChild(el('li', null, l));
            card.appendChild(ul);
        }
    }
    if (kindOf(msg) === 'choice') {
        // The right pick shows why (reportReply); a wrong one shows the better option and what could go wrong.
        // Under the switch a Safe pick names the better option but not "What could go wrong" (the inbox card does the same).
        const band = choiceBandsOn(set?.scoring) ? answerBand(msg, answer, 'awareness', set?.scoring) : null;
        const right = band ? band === 'right' : wrongVerdict(answer, msg, 'awareness', set?.scoring) === false;
        const labels = set?.labels;
        if (right && typeof truth.reportReply === 'string' && truth.reportReply) {
            card.appendChild(el('p', 'aw-if-trusted', `${choiceText('whyRight', labels)}: ${truth.reportReply}`));
        } else if (!right) {
            const best = (Array.isArray(msg?.choice?.options) ? msg.choice.options : [])
                .find((o) => isObj(o) && o.verdict === truth.correct);
            if (best && isStr(best.label)) card.appendChild(el('p', 'aw-choice-better', `${choiceText('better', labels)}: ${best.label}`));
            if (band !== 'safe' && typeof truth.ifTrusted === 'string' && truth.ifTrusted) {
                card.appendChild(el('p', 'aw-if-trusted', `${choiceText('ifWrong', labels)}: ${truth.ifTrusted}`));
            }
        }
    } else if (phish && (verdict === 'trust' || verdict === 'delete') && typeof truth.ifTrusted === 'string' && truth.ifTrusted) {
        // E12 B2 finding 14: show "what they were after" only when the verdict actually let the
        // attacker in. Trust on a phish always does; a Delete / Turn away does only when it did
        // not earn full verdict points (E12 scores a desk visitor turned away at the full 60, so
        // the attacker was stopped and the line would read oddly).
        const kind = kindOf(msg) || 'email';
        const profile = set?.scoringProfile === 'analyst' ? 'analyst' : 'awareness';
        const deletePts = verdictPoints(profile, true, 'delete', kind, verdictPointsOverride(truth, kind, set?.scoring, true));
        const attackerIn = verdict === 'trust' || deletePts < FULL_VERDICT_POINTS;
        if (attackerIn) {
            // Under the switch a Delete in the Wrong band (rule 8: harm already under way) stopped
            // nothing, so the line leads with that (the inbox card does the same).
            const stillIn = verdict === 'delete' && profile === 'awareness' && choiceBandsOn(set?.scoring)
                && deletePts <= 0 && kind !== 'call' && kind !== 'push';
            const lead = verdict === 'trust' ? 'What could have happened'
                : stillIn ? CHOICE_BAND_LINES.deleteStillIn
                    : (kind === 'call' ? (set?.labels?.callAfterLead || 'What this caller was after') : 'What this one was after');
            const said = verdict === 'delete' && isStr(truth.ifDeleted) ? truth.ifDeleted : truth.ifTrusted;
            card.appendChild(el('p', 'aw-if-trusted', `${lead}: ${said}`));
        }
    }
    if (showScore && Number.isFinite(answer.score)) card.appendChild(el('p', 'aw-card-score', messageScoreLine(set?.labels, answer.score, scoreDetail(answer, msg, set), itemNounOf(msg))));
    return card;
}

/**
 * MI3: the item's own breakdown for messageScoreLine's signs sentence, scored again from the stored
 * answer with the round's scorer. Null when it cannot be scored (the plain line then stands); the
 * sentence also checks the rescored figure equals the one on the card.
 */
function scoreDetail(answer, msg, set) {
    if (!isObj(msg) || !isStr(answer?.verdict)) return null;
    const profile = set?.scoringProfile === 'analyst' ? 'analyst' : 'awareness';
    try {
        const per = scoreTriage({ messages: [msg], answers: [answer], profile, scoring: set?.scoring || null }).perMessage[0];
        return { per, kind: kindOf(msg), profile, scoring: set?.scoring, fairTicks: fairTickCount(msg.truth, per) };
    } catch (e) {
        return null;
    }
}

/**
 * MI3 (ca01 66% from a mean of 81): with the round's result card folded into the debrief, nothing
 * else says a critical miss took points off the figure. Shown only when scores show, a penalty was
 * taken, and the item scores, the penalty and the shown figure agree (a reopened debrief whose
 * stored figure differs gets no line). '' otherwise.
 */
export function penaltyLine(result, set, episodeTrims = false) {
    const misses = Array.isArray(result?.criticalMisses) ? result.criticalMisses : [];
    const off = Number(result?.criticalPenalty);
    const answers = Array.isArray(result?.answers) ? result.answers.filter(isObj) : [];
    if (!misses.length || !Number.isFinite(off) || off <= 0 || !Number.isFinite(result?.percent) || !answers.length) return '';
    if (!answers.every((a) => Number.isFinite(a.score))) return '';
    const mean = Math.floor(answers.reduce((n, a) => n + a.score, 0) / answers.length + 0.5);
    const clamped = mean - off < 0;
    if (Math.max(0, mean - off) !== result.percent) return '';
    const n = set?.labels?.itemNoun;
    const noun = isStr(n) && n.trim() ? n.trim()
        : (Array.isArray(n) && n.length === 2 && n.every(isStr) ? n[0] : '');
    // Each miss under its own words, joined by "and"; misses of one kind share the words.
    const join = (xs) => (xs.length === 1 ? xs[0] : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
    const byWhat = new Map();
    misses.forEach((id, i) => {
        const what = criticalWhat([result.criticalKinds?.[i]], [result.criticalLabels?.[i]], set?.criticalWhat) || 'a critical miss';
        byWhat.set(what, [...(byWhat.get(what) || []), `'${titleOf(messageFor(set, id), id, episodeTrims === true ? set : null)}'`]);
    });
    const named = join([...byWhat].map(([what, titles]) => `${what} (${join(titles)})`));
    // With no itemNoun the set may be all calls or prompts, so the plural names no kind.
    const lead = answers.length === 1 ? `Your ${noun || itemNounOf(messageFor(set, answers[0].id))} scored ${mean}%.`
        : `Your ${answers.length} ${noun ? `${noun} ` : ''}scores average ${mean}%.`;
    const end = clamped ? 'so the figure stops at 0%.' : `so the figure is ${result.percent}%.`;
    // A phish the learner trusted that scored 0 without being a critical miss: say it is counted,
    // or the line above reads as though it was forgotten.
    const VERB = { call: 'complying with', push: 'approving' };
    const zeros = answers
        .filter((a) => a.verdict === 'trust' && a.score === 0 && a.isPhish !== false && !misses.includes(a.id))
        .map((a) => `${VERB[kindOf(messageFor(set, a.id) || {})] || 'trusting'} '${titleOf(messageFor(set, a.id), a.id, episodeTrims === true ? set : null)}'`);
    const too = zeros.length ? ` ${join(zeros).replace(/^./, (c) => c.toUpperCase())} scored 0 too, which is already in that average.` : '';
    return `${lead} ${off} ${off === 1 ? 'point comes' : 'points come'} off that for ${named}, ${end}${too}`;
}

/**
 * An optional plain-text panel (strings.conceptPanel, strings.voicePanel), or null. `raw` is the
 * panel's value when given (ENG-09b: one entry of a conceptPanel array), else strings[key].
 */
function buildPanel(strings, key, raw = isObj(strings) ? strings[key] : null, globals = null) {
    const text = typeof raw === 'string' ? raw : (isObj(raw) && typeof raw.text === 'string' ? raw.text : '');
    if (!text.trim()) return null;
    const heading = isObj(raw) && typeof raw.heading === 'string' && raw.heading.trim() ? raw.heading : PANEL_HEADINGS[key];
    const cls = key === 'voicePanel' ? 'aw-voice-panel' : 'aw-concept-panel';
    const panel = el('aside', `aw-panel ${cls}`);
    panel.setAttribute('aria-label', heading);
    panel.appendChild(el('h3', 'aw-panel-heading', heading));
    for (const para of text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)) {
        panel.appendChild(el('p', 'aw-panel-text', para));
    }
    // B3: an entry may carry `lines: [{ condition?, text }]`; each line whose condition holds against the
    // live globals (a line without one always shows) is one more paragraph in the same panel.
    if (isObj(raw) && Array.isArray(raw.lines)) {
        for (const line of raw.lines) {
            if (!isObj(line) || !isStr(line.text) || !line.text.trim() || !conceptEntryShown(line, globals)) continue;
            panel.appendChild(el('p', 'aw-panel-text aw-panel-line', line.text.trim()));
        }
    }
    return panel;
}

/**
 * aw6: phish reported or checked (by another route, or "checked first") this round. A stored `teamProtected` (the
 * debrief reopened from the state global) wins; else the result's reportCount + phishVerified.
 */
function teamProtectedOf(result) {
    const n = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : null);
    if (!isObj(result)) return null;
    if (n(result.teamProtected) !== null) return n(result.teamProtected);
    if (n(result.reportCount) === null) return null;
    return n(result.reportCount) + (n(result.phishVerified) ?? 0);
}

/**
 * The team line (aw6), or '' when there is nothing to thank the learner for. `template` is the
 * optional strings.teamLine override (aw-ux2): `{n}` becomes the count and `{team}` the team size.
 * A template that uses {team} when no team size is set falls back to the default wording.
 * `checkedFirst` (social.awareness.checkedFirstWording, off by default) swaps the legacy wording for the
 * corrected one. Off keeps the old strings byte-for-byte (the pinned pre/post/annual certified shells
 * render with the flag off and must not change). On gives the true wording: reporting cannot recall a
 * sent message, so it "warns IT and helps protect" the team rather than keeping phish from reaching it.
 * The template override keeps priority either way.
 * `split` (CA 6B #5, optional): { reported, checked } adding up to `count`. Only a report warns IT and
 * helps protect colleagues; a check keeps the phish from catching the learner out. With a split the
 * line says which did what. Without one (the pre/post/annual checks, a reopened debrief with only the
 * stored total) the wording names both. `split.rungGiven` (rangGivenCount) is the phish checked only
 * by ringing the number they gave: never counted as a check, and with `checkedFirst` said plainly.
 * `insteadOfActing` (social.awareness.insteadOfActingLine, the start, end and annual checks): the owner's
 * wording for a check, which says only what the learner did. The template and the ring-only line win over it.
 */
export function teamLine(count, teamSize, template = null, checkedFirst = false, split = null, insteadOfActing = false) {
    if (!Number.isFinite(count) || count < 1) return '';
    const sized = Number.isInteger(teamSize) && teamSize >= 2;
    const whole = (v) => Number.isInteger(v) && v >= 0;
    // Ring-backs to the caller's own number count in the total but earn no "you checked" credit.
    const rung = isObj(split) && whole(split.rungGiven) ? split.rungGiven : 0;
    // Nothing but those rings: under the corrected wording, say what the ring was; no thank-you.
    if (checkedFirst === true && rung >= count) {
        const team = sized ? `the ${teamSize} people on your team` : 'the rest of your team';
        return rung === 1
            ? `For one phish, the first number you rang was the one it gave you, so that ring was not a separate check. Reporting it warns IT and helps protect ${team}.`
            : `For ${rung} phish, the first number you rang was the one each gave you, so those rings were not separate checks. Reporting them warns IT and helps protect ${team}.`;
    }
    if (typeof template === 'string' && template.trim() && (sized || !template.includes('{team}'))) {
        const n = checkedFirst === true ? count - rung : count;
        return template.replace(/\{n\}/g, String(n)).replace(/\{team\}/g, String(teamSize));
    }
    if (insteadOfActing === true && count > rung) {
        const n = count - rung;
        return `Of the phish this round, you reported or checked ${n === 1 ? 'one' : n}.`;
    }
    const what = count === 1 ? 'one phish' : `${count} phish`;
    if (isObj(split) && whole(split.reported) && whole(split.checked) && split.reported + split.checked === count) {
        const r = split.reported, c = Math.max(0, split.checked - rung);
        const phish = (n) => (n === 1 ? 'one phish' : `${n} phish`);
        const team = sized ? `the ${teamSize} people on your team` : 'the rest of your team';
        if (r === 0 && c === 0) return '';
        if (c === 0) {
            return checkedFirst === true
                ? `You reported ${phish(r)} this round, which warns IT and helps protect ${team}.`
                : `Your reports this round kept ${phish(r)} away from ${team}.`;
        }
        if (r === 0) {
            const it = c === 1 ? 'it' : 'them';
            const did = `You checked ${phish(c)} before acting on ${it} this round, so ${c === 1 ? 'it' : 'they'} did not catch you out.`;
            return checkedFirst === true
                ? `${did} Reporting ${it} as well warns IT and helps protect ${team}.`
                : `${did} Reporting ${it} as well warns ${team}.`;
        }
        const more = c === 1 ? 'one more' : `${c} more`;
        return checkedFirst === true
            ? `You reported ${phish(r)} this round, which warns IT and helps protect ${team}, and you checked ${more} before acting.`
            : `Your reports this round kept ${phish(r)} away from ${team}, and you checked ${more} before acting.`;
    }
    if (rung > 0) return teamLine(count - rung, teamSize, null, checkedFirst);
    if (checkedFirst === true) {
        return sized
            ? `You reported or checked ${what} this round. Reporting warns IT and helps protect the ${teamSize} people on your team.`
            : `You reported or checked ${what} this round. Reporting warns IT and helps protect the rest of your team.`;
    }
    return sized
        ? `Your reports and checks this round kept ${what} away from the ${teamSize} people on your team.`
        : `Your reports and checks this round kept ${what} away from the rest of your team.`;
}

/**
 * The real items (FUN_DECISIONS disc_visible): which real ones the learner trusted, what made each
 * one they treated as a phish safe, the cost of a false alarm and why both halves matter. An item
 * with a card above points at it rather than repeating its "why this one was fine" lines. Three or
 * more items fold into a <details>. Returns { node, trusted, flagged } or null.
 */
function buildGenuine(set, answers, reviewedIds, profile, episodeTrims = false, checkedLetIns = null) {
    const messages = Array.isArray(set?.messages) ? set.messages.filter(isObj) : [];
    const fb = genuineFeedback({
        messages, answers, profile, scoring: set?.scoring, checkedLetIns,
        titleOf: (m) => titleOf(m, m.id, episodeTrims === true ? set : null),
        actionLabel: (m, a) => verdictWordAndLine(a, m, false, set?.labels, set?.scoring, set?.verifyVerdict === true).word,
        actionPast: (m, a) => actionById(kindOf(m) === 'call' || kindOf(m) === 'push' ? kindOf(m) : 'email', a.action, a.verdict, set?.labels).past,
        safeLine: (m, a) => verdictWordAndLine(a, m, false, set?.labels, set?.scoring, set?.verifyVerdict === true).line
    });
    const text = fb ? genuineFeedbackText(fb, { detail: true, strings: set?.genuineCopy, checkedFirst: checkedFirstWordingNow() }) : null;
    if (!text) return null;
    const box = el('section', 'aw-genuine');
    box.setAttribute('aria-label', 'The real ones');
    if (text.trusted) box.appendChild(el('p', 'aw-genuine-trusted', text.trusted));
    for (const s of text.safer || []) {
        // An item with a card above already shows its own line there; the joint line for the safe
        // checks goes when every item it names has one.
        const ids = s.id ? [s.id] : (s.ids || []);
        if (!ids.length || ids.some((id) => !reviewedIds.has(id))) box.appendChild(el('p', 'aw-genuine-safer', s.text));
    }
    if (text.items.length) {
        const ul = el('ul', 'aw-genuine-list');
        for (const f of fb.flagged) {
            const line = reviewedIds.has(f.id)
                ? `‘${f.title}’ (you chose ${f.action}). Its card above says what made it safe.${f.cost ? ` ${f.cost}` : ''}`
                : text.items.find((it) => it.id === f.id)?.text || '';
            const li = el('li', 'aw-genuine-item', line);
            li.dataset.genuineId = f.id; // not data-message-id, which marks a card
            ul.appendChild(li);
        }
        if (fb.flagged.length > 2) {
            const d = el('details', 'aw-genuine-fold');
            d.append(el('summary', 'aw-genuine-flagged', text.flaggedLead), ul);
            box.appendChild(d);
        } else {
            box.append(el('p', 'aw-genuine-flagged', text.flaggedLead), ul);
        }
    }
    if (text.cost) box.appendChild(el('p', 'aw-genuine-cost', text.cost));
    if (text.why) box.appendChild(el('p', 'aw-genuine-why', text.why));
    return { node: box, trusted: fb.trusted.length, checked: (fb.checked || []).length, flagged: fb.flagged.length };
}

// batch-13 item 2: the concern form recap's default wording; strings.<key> replaces each line.
const CONCERN_RECAP = Object.freeze({
    concernRecapHeading: 'Your report',
    concernRecapFacts: 'The facts you included:',
    concernRecapMissing: 'Left out, and it mattered most: {missing}.',
    concernRecapConclusion: 'You also left in a conclusion: ‘{conclusion}’. Facts on their own let whoever looks into it reach their own view.',
    concernRecapNoConclusion: 'You kept your conclusion out of it, so the report sticks to what you saw.'
});

/**
 * batch-13 item 2: "Your report", the concern form looked back at: the facts filed, any required
 * fact left out, and the conclusion if one was left in. Null (nothing drawn) without a recap that
 * holds a fact. An empty string in strings.concernRecapNoConclusion drops that line.
 */
function buildConcernRecap(recap, strings) {
    if (!isObj(recap)) return null;
    const facts = Array.isArray(recap.facts) ? recap.facts.filter(isStr) : [];
    if (!facts.length) return null;
    const missing = Array.isArray(recap.missing) ? recap.missing.filter(isStr) : [];
    const conclusion = isStr(recap.conclusion) ? recap.conclusion : '';
    const line = (key) => (isObj(strings) && typeof strings[key] === 'string' ? strings[key] : CONCERN_RECAP[key]);
    const box = el('section', 'aw-concern-recap');
    const heading = line('concernRecapHeading') || CONCERN_RECAP.concernRecapHeading;
    box.setAttribute('aria-label', heading);
    box.appendChild(el('h3', 'aw-concern-recap-title', heading));
    box.appendChild(el('p', 'aw-concern-recap-lead', line('concernRecapFacts') || CONCERN_RECAP.concernRecapFacts));
    const ul = el('ul', 'aw-concern-recap-list');
    for (const f of facts) ul.appendChild(el('li', 'aw-concern-recap-fact', f));
    box.appendChild(ul);
    if (missing.length) {
        const tmpl = line('concernRecapMissing') || CONCERN_RECAP.concernRecapMissing;
        box.appendChild(el('p', 'aw-concern-recap-missing', tmpl.split('{missing}').join(missing.join(', '))));
    }
    if (conclusion) {
        const tmpl = line('concernRecapConclusion') || CONCERN_RECAP.concernRecapConclusion;
        box.appendChild(el('p', 'aw-concern-recap-conclusion', tmpl.split('{conclusion}').join(conclusion)));
    } else {
        const none = line('concernRecapNoConclusion');
        if (none) box.appendChild(el('p', 'aw-concern-recap-no-conclusion', none));
    }
    return { node: box, state: { facts: facts.length, missing: missing.length, conclusion: !!conclusion } };
}

function textBox(tag, className, label, block) {
    const box = el(tag, className);
    box.setAttribute('aria-label', label);
    if (block.heading) box.appendChild(el('h3', `${className}-heading`, block.heading));
    for (const para of block.text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)) {
        box.appendChild(el('p', `${className}-text`, para));
    }
    return box;
}

// A conceptPanel array entry with a `condition` shows only when it holds against the live globals.
function conceptEntryShown(entry, globals) {
    if (!isObj(entry) || !('condition' in entry)) return true;
    if (!isObj(globals) || !isStr(entry.condition)) return false;
    return evaluateActionCondition(entry.condition, globals) === true;
}

export function renderDebrief(container, { result, set, strings: rawStrings = {}, variant = 'full', onFinish,
    reportRoute = null, ruleOfThumb = null, teamSize = null, drillRecap = [], sandboxRecap = [], sandboxTally = null, assistantRecap = [],
    concernRecap = null, showScore = true, readOnly = false, globals = null, folded = false, bandHeadline = null, weakestNudge = null, hostId = null,
    episodeTrims = false, checkedLetIns = null } = {}) {
    // CA R5 E2: any copy key may be a conditional array of { condition?, text }; resolve it against the live globals first.
    const strings = resolveCopyStrings(rawStrings, globals);
    const root = el('section', 'aw-debrief');
    const heading = el('h2', 'aw-heading', DEFAULTS.heading);
    heading.tabIndex = -1;
    root.appendChild(heading);

    // Cut A: the learner read the full reasoning for every item in immediate feedback, so the
    // debrief dwells only on what they got wrong. These drive the cards below and the "nothing
    // missed" line; computed up front so the defendOnly lead is not shown on a clean round.
    const answers = Array.isArray(result?.answers) ? result.answers.filter(isObj) : [];
    const reviewed = answers.filter((a) => reviewNeeded(a, messageFor(set, a.id)));

    // The defendOnly lead stands in for the write-stage recap, but its wording points at "the ones
    // you were caught out by ... shown below" (E19 m-2); on a clean round (answers, nothing to
    // review) nothing is below and the "nothing to pick over here" line carries it instead, so the
    // lead is suppressed there. With no answers at all (nothing carries it) it still shows.
    const cleanRound = reviewed.length === 0 && answers.length > 0;
    if (variant === 'defendOnly' && !cleanRound) root.appendChild(el('p', 'aw-lead aw-defend-only', str(strings, 'defendOnly')));

    // D227 A1: with the triage result card folded away (folded, set by the episode runner for a
    // self-paced run), the debrief opens with the set's own band headline and the score in large
    // type, the payoff the card used to carry. The summary line then drops its "Round score".
    const bigScore = folded === true && showScore && Number.isFinite(result?.percent);
    if (folded === true && (isStr(bandHeadline) || bigScore)) {
        const band = el('div', 'aw-band');
        band.tabIndex = -1; // the runner's focus lands here, so the headline and score are read first
        if (isStr(bandHeadline)) band.appendChild(el('p', 'aw-band-headline', bandHeadline));
        if (bigScore) {
            // The figure measures how well the case was read, not the mission score (which is
            // completion), so it carries its own plain-words label and is never called a "score".
            band.appendChild(el('p', 'aw-band-score-label', READ_RIGHT_LABEL));
            const big = el('p', 'aw-band-score', `${result.percent}%`);
            big.setAttribute('aria-label', `${READ_RIGHT_LABEL}: ${result.percent} percent`);
            band.appendChild(big);
        }
        // The payoff comes first in the DOM too, so reading order matches what sighted users see.
        root.insertBefore(band, heading);
    }

    // Ring-backs that went to the caller's own number first: said below, and never called a check.
    const rangGiven = rangGivenCount(answers, set?.messages);
    const rangGivenPhish = rangGivenCount(answers, set?.messages, true);
    const summary = el('p', 'aw-summary');
    const bits = [];
    if (showScore && !bigScore && Number.isFinite(result?.percent)) bits.push(`${READ_RIGHT_LABEL}: ${result.percent}%`);
    // F-E10-2: the triage result card above the debrief already shows the band headline as its
    // title, so the debrief summary does not repeat it ("Round score: N% — headline" alongside the
    // same headline read as a duplication). The summary keeps the score and the caught counts.
    // N7: "Reported 67% of the phish" beside a 97% round read as a miss. With the counts to hand,
    // say how many phish were caught and how: reported, checked by another route or checked first (Verify, Ring
    // back) or deleted. All three are catches, except in a set that opts in with
    // scoring.headlineUsesCaughtVerdicts and lists a message's own caught verdicts
    // (outcome.messageCaughtVerdicts, e.g. the ca19 ransom heads-up caught by Report or Verify): a
    // Delete there is not in the count and is named "deleted without reporting".
    const total = Number(result?.phishTotal);
    let outside = '';
    if (Number.isFinite(total) && total > 0 && Number.isFinite(result?.phishCaught)) {
        // E8 F6 / E13 F-10: a caught phish handled with a safe refuse is not a "delete" — a push
        // Deny and a call Refuse (both verdict 'delete') read as denied / turned away, never
        // "deleted". batch-12 item 16: the split is now the shared caughtHow(), relabelling its
        // verbs from the set's own verdict names (E10 Delete → "went the trusted way").
        const how = caughtHow(result, (id) => kindOf(messageFor(set, id)), verdictVerbOverride(set?.labels), checkedFirstWordingNow(), rangGivenPhish);
        // batch-5 (E17): the counter label follows the set's labels.phishCaughtLabel, as the result
        // grid does, so a non-phishing set ("Requests handled") reads the same in the debrief.
        const caughtLabel = isObj(set?.labels) && isStr(set.labels.phishCaughtLabel) ? set.labels.phishCaughtLabel : 'Phish caught';
        // deleteCountsAsCaught: false leaves the deletes out of the count; name them so they do not vanish.
        const noted = notCaughtText(result, set?.scoring, (id) => kindOf(messageFor(set, id)));
        // Awareness puts them in their own sentence, so they do not read as part of the count.
        const apart = set?.scoringProfile !== 'analyst';
        const parts = how.length ? how.join(', ') + (noted && !apart ? `; ${noted}` : '') : (apart ? '' : noted);
        bits.push(`${caughtLabel}: ${result.phishCaught} of ${total}${parts ? ` (${parts})` : ''}`);
        if (apart && noted) {
            outside = notCaughtSentence(noted, result.phishCaught);
            bits.push(outside);
        }
        // resultCopy.stoppedNotReported (opt-in, {n}): the phish stopped but not reported or checked
        // (the deletes and denies worth fewer marks), so a "5 of 5" headline shows the gap.
        const reportedN = Number.isFinite(result.reportCount) ? result.reportCount : Math.round((result.reportRate || 0) * total);
        const stopped = Number(result.phishCaught) - reportedN - (Number(result.phishVerified) || 0);
        const stoppedTmpl = isObj(set?.resultCopy) && isStr(set.resultCopy.stoppedNotReported) && set.resultCopy.stoppedNotReported.trim() ? set.resultCopy.stoppedNotReported : null;
        if (stoppedTmpl && stopped > 0) bits.push(stoppedTmpl.replace(/\{n\}/g, String(stopped)));
    } else if (!(Number.isFinite(total) && total === 0)) {
        // batch-6 C3: "Reported N% of the phish" is overridable (strings.reportedPct, {pct}) and
        // hidden entirely when the set has no phish at all (total 0), where the line is meaningless.
        if (showScore && Number.isFinite(result?.reportRate)) {
            const pct = Math.round(result.reportRate * 100);
            // batch-8: the set's resultCopy.reportedPct is the single source shared with the reopened
            // result card (inbox-triage-minigame.js); the debrief's own strings.reportedPct still wins
            // where it is set, then the default. {pct} is the percentage.
            const fromSet = isObj(set?.resultCopy) && isStr(set.resultCopy.reportedPct) ? set.resultCopy.reportedPct : null;
            const tmpl = fromSet || (isObj(strings) && isStr(strings.reportedPct) ? strings.reportedPct : 'Reported {pct}% of the phish');
            bits.push(tmpl.replace(/\{pct\}/g, String(pct)));
        }
        if (Number.isFinite(result?.verifyCount) && result.verifyCount > 0) bits.push(`${checkedFirstWordingNow() ? 'Checked first' : 'Checked by another route'}: ${result.verifyCount}`);
    }
    summary.textContent = bits.join('. ') + (outside && bits[bits.length - 1] === outside ? '.' : '');
    if (bits.length) root.appendChild(summary);
    if (rangGiven > 0) {
        root.appendChild(el('p', 'aw-rang-given', str(strings, rangGiven === 1 ? 'rangGivenFirst' : 'rangGivenFirsts').replace(/\{n\}/g, String(rangGiven))));
    }
    // MI3: the folded result card carried the penalty line; with it folded, the debrief says it.
    if (showScore && folded === true) {
        const pen = penaltyLine(result, set, episodeTrims === true);
        if (pen) root.appendChild(el('p', 'aw-penalty', pen));
    }

    // A card per missed item, then one weakest-skill line; if nothing was missed, one short line
    // says so. The score summary, panels, Monday card and no-blame line stay. (`answers` and
    // `reviewed` were computed above, before the defendOnly lead.)
    // aw1 (WP-02): a configured route's own name, to name after a Report verdict (buildCard).
    // Hacktivity sends a short route name (reportRoute.routeName) built from the organiser's first
    // reporting option, which completes "At work, that means: ..." naturally; prefer it. Otherwise
    // fall back to the organiser's route heading, but never the generic 'How to report here'
    // fallback (that heading means no name was typed), and nothing without a configured route.
    let routeName = null;
    if (isObj(reportRoute) && reportRoute.configured === true) {
        if (isStr(reportRoute.routeName) && reportRoute.routeName.trim()) {
            routeName = reportRoute.routeName.trim();
        } else if (isStr(reportRoute.heading) && reportRoute.heading.trim()
            && reportRoute.heading.trim() !== GENERIC_ROUTE_HEADING) {
            routeName = reportRoute.heading.trim();
        }
    }
    const cards = el('div', 'aw-cards');
    // ca19 m3 (opt-in, strings.debriefCardsFold: true): a card the learner got right keeps its title,
    // its "You chose ..." line, any "At work, that means" route line and every missed "Look for:" row,
    // and folds the caught rows, the score and any why-right line into a closed <details>, so a
    // debrief that already follows the same replies in immediate feedback stays short. A card with a
    // wrong (or unknown) verdict stays fully open: its consequence and missed signs are the lesson.
    // Absent, as before.
    const foldCards = isObj(strings) && strings.debriefCardsFold === true;
    const foldLabel = isStr(strings?.debriefCardsFoldLabel) && strings.debriefCardsFoldLabel.trim() ? strings.debriefCardsFoldLabel.trim() : 'Why';
    for (const a of reviewed) {
        const msg = messageFor(set, a.id);
        const card = buildCard(a, msg, set, routeName, showScore, episodeTrims === true);
        if (foldCards && rightVerdictKnown(a, msg, set?.scoring)) {
            // A right-verdict card is in the debrief only because a sign was missed or the score fell
            // short, so the missed "Look for:" rows stay open under the verdict; the caught rows, the
            // score and any "why it was right" line are what fold. Nothing left to fold: no fold.
            const flagsList = card.querySelector(':scope > .aw-flags');
            let missedList = null;
            if (flagsList) {
                const missed = Array.from(flagsList.children).filter((li) => li.classList.contains('aw-flag-missed'));
                if (missed.length) {
                    missedList = el('ul', 'aw-flags');
                    for (const li of missed) missedList.appendChild(li);
                    flagsList.before(missedList);
                }
                if (!flagsList.children.length) flagsList.remove();
            }
            const open = new Set([card.querySelector(':scope > .aw-card-title'), card.querySelector(':scope > .aw-card-verdict'),
                card.querySelector(':scope > .aw-card-route'), missedList]);
            const rest = Array.from(card.children).filter((child) => !open.has(child));
            if (rest.length && !(rest.length === 1 && rest[0].classList.contains('aw-card-score'))) {
                const fold = el('details', 'aw-card-fold');
                fold.appendChild(el('summary', 'aw-card-fold-summary', foldLabel));
                for (const child of rest) fold.appendChild(child);
                card.appendChild(fold);
            }
        }
        cards.appendChild(card);
    }
    root.appendChild(cards);

    // batch-12 item 3: the "signs most often missed" line only makes sense once the learner named at
    // least one flag (a catch, a false claim, or a deliberate "Nothing looks wrong"). With nothing
    // named, every skill reads "caught 0 of 1", which contradicts the result's "nothing to grade
    // skill by skill" lead (E16 B3 persona 2). Same test the result screen uses, so the two agree.
    const namedAnyFlags = (result?.flagRecall?.caught || 0) > 0
        || Object.keys(result?.falseByFactor || {}).length > 0
        || answers.some((a) => a && a.none === true);
    // D227 A1: the folded result card's weakest-skill line lives on here, so a folded debrief shows
    // it whenever a tell was missed, even on a round with no wrong verdict.
    if ((reviewed.length || folded === true) && namedAnyFlags) {
        // Under scoring.choiceBands the skill counts take in only the items the learner was asked
        // about: a visitor let in (no sign question) or one whose question was never answered at the
        // desk (sheetless) adds no misses, so "spotted 0 of 3" cannot count signs nobody asked for.
        // Marks are untouched: this is the line's own count.
        const perFactor = askedPerFactor(answers, set, result);
        const weak = weakestFactor(perFactor);
        if (weak && weak.missed > 0) {
            const ids = Array.isArray(weak.ties) && weak.ties.length ? weak.ties : [weak.id];
            // Every miss in the weakest skill(s) was a tick skipped on an item whose call was right
            // (denied and reported, reported the phish): say so, and say "named", not "spotted".
            const profile = set?.scoringProfile === 'analyst' ? 'analyst' : 'awareness';
            const unnamed = unnamedOnRightCalls(answers, set, profile, set?.scoring);
            const onlyUnnamed = ids.every((id) => (unnamed[id] || 0) >= (perFactor[id]?.missed || 0));
            const counts = `${onlyUnnamed ? 'named' : 'spotted'} ${weak.caught} of ${weak.caught + weak.missed}`;
            // CA 6B #6: in Cyber Aware the skill names sit mid-sentence with capitals ("...missed:
            // Sign-in approval requests and Greeting"), so each is quoted as the label it is. Not
            // lower-cased: an authored name may start with a proper noun. Analyst text unchanged.
            const names = ids.map((id) => skillName(id, set)).map((n) => (profile === 'awareness' ? `‘${n}’` : n));
            // M1 (ca02 persona R, 5 Dec): the "Your call(s) were right, but ..." phrasing is a global
            // claim and must never appear when the learner got a verdict wrong. On a mixed round (a
            // tell skipped on an item they did call right, alongside at least one wrong call) the line
            // speaks only of the right calls, so it no longer reads as "so that one was fine after all".
            const anyWrong = answers.some((a) => wrongVerdict(a, messageFor(set, a.id), profile, set?.scoring));
            // batch-8: the "tell(s) most often missed" frame is overridable (strings.weakestTell /
            // weakestTells, with {names} and {counts}) for a non-phishing set where "tell" reads as
            // phishing jargon; the skill names themselves already follow set.skillNames. Default unchanged.
            const one = names.length === 1;
            const joined = one ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
            const tmpl = onlyUnnamed
                ? (anyWrong
                    ? (one
                        ? (isObj(strings) && isStr(strings.weakestUnnamedMixed) ? strings.weakestUnnamedMixed : (profile === 'analyst' ? 'One tell slipped past on a call you did get right: {names} ({counts}).' : 'One warning sign slipped past on a call you did get right: {names} ({counts}).'))
                        : (isObj(strings) && isStr(strings.weakestUnnamedsMixed) ? strings.weakestUnnamedsMixed : (profile === 'analyst' ? 'These tells slipped past on the calls you did get right: {names} ({counts} each).' : 'These warning signs slipped past on the calls you did get right: {names} ({counts} each).')))
                    : (one
                        ? (isObj(strings) && isStr(strings.weakestUnnamed) ? strings.weakestUnnamed : 'Your call was right, but you did not name this tell: {names} ({counts}).')
                        : (isObj(strings) && isStr(strings.weakestUnnameds) ? strings.weakestUnnameds : 'Your calls were right, but you did not name these tells: {names} ({counts} each).')))
                : one
                ? (isObj(strings) && isStr(strings.weakestTell) ? strings.weakestTell : 'The tell most often missed: {names} ({counts}).')
                : (isObj(strings) && isStr(strings.weakestTells) ? strings.weakestTells : 'The tells most often missed: {names} ({counts} each).');
            // D227 A1: the folded card's next step for that skill, when the set authors one (set.nudges).
            // With no authored line, the generic next step (weakestNudge) so the pointer is not lost.
            let nudgeText = isObj(set?.nudges) && isStr(set.nudges[weak.id]) ? set.nudges[weak.id] : null;
            if (!nudgeText && typeof weakestNudge === 'function') nudgeText = weakestNudge(ids.length > 1);
            const nudge = folded === true && isStr(nudgeText) ? ` ${nudgeText}` : '';
            const weakLine = el('p', 'aw-weakest', tmpl.replace(/\{names\}/g, joined).replace(/\{counts\}/g, counts) + nudge);
            // ca12 m4 (opt-in, strings.weakestFirst: true): the weakest-skill line sits straight after
            // the score summary, before the per-item cards, so the lesson is not buried mid-page.
            if (isObj(strings) && strings.weakestFirst === true) root.insertBefore(weakLine, cards);
            else root.appendChild(weakLine);
        }
    }
    // disc_visible: the real items, after the cards it may point at.
    const genuine = set?.genuineFeedback === false ? null
        : buildGenuine(set, answers, new Set(reviewed.map((a) => a.id)), set?.scoringProfile === 'analyst' ? 'analyst' : 'awareness', episodeTrims === true, checkedLetIns);
    // Not after a ring to the caller's own number: "Nothing to pick over here" would be untrue.
    if (!reviewed.length && answers.length && !rangGiven) {
        root.appendChild(el('p', 'aw-all-right', genuine?.flagged ? str(strings, 'allPhishRight') : str(strings, 'allRight')));
    }
    if (genuine) root.appendChild(genuine.node);

    // E17 B2 finding: recap the scored sort-drill cards the learner put in the wrong bin, with the
    // right bin and the reason. Present only when the episode ran a scored drill with misses.
    const recapList = Array.isArray(drillRecap) ? drillRecap.filter((r) => isObj(r) && isStr(r.situation)) : [];
    if (recapList.length) {
        const box = el('section', 'aw-drill-recap');
        box.setAttribute('aria-label', 'Cards to look at again');
        box.appendChild(el('h3', 'aw-drill-recap-title',
            isObj(strings) && isStr(strings.drillRecapHeading) ? strings.drillRecapHeading : 'Cards to look at again'));
        const ul = el('ul', 'aw-drill-recap-list');
        for (const r of recapList) {
            const li = el('li', 'aw-drill-recap-item');
            li.appendChild(el('p', 'aw-drill-recap-situation', r.situation));
            if (isStr(r.chosen) && isStr(r.right) && r.chosen && r.right) {
                li.appendChild(el('p', 'aw-drill-recap-move', `You put this in ${r.chosen}. It goes in ${r.right}.`));
            }
            if (isStr(r.reason) && r.reason) li.appendChild(el('p', 'aw-drill-recap-reason', r.reason));
            ul.appendChild(li);
        }
        box.appendChild(ul);
        root.appendChild(box);
    }

    // E13 B2 finding 11 / E11 B2 finding 5: recap the other scored-or-chosen stages the learner
    // got wrong, the same shape as the drill recap, so the debrief is not only about the inbox.
    // Each list is { situation, chosen?, right?, reason? }; the move line and heading are
    // overridable, and an absent or empty list renders nothing (so defend-only, which runs
    // neither stage, is unaffected). `move` is a template with {chosen}/{right}.
    const recapSection = (list, { cls, headingKey, headingDefault, moveKey, moveDefault, noReason = null }) => {
        const items = Array.isArray(list) ? list.filter((r) => isObj(r) && isStr(r.situation)) : [];
        if (!items.length) return 0;
        const box = el('section', cls);
        const heading = isObj(strings) && isStr(strings[headingKey]) ? strings[headingKey] : headingDefault;
        box.setAttribute('aria-label', heading);
        box.appendChild(el('h3', `${cls}-title`, heading));
        const moveTmpl = isObj(strings) && isStr(strings[moveKey]) ? strings[moveKey] : moveDefault;
        const ul = el('ul', `${cls}-list`);
        for (const r of items) {
            const li = el('li', `${cls}-item`);
            li.appendChild(el('p', `${cls}-situation`, r.situation));
            if (isStr(r.chosen) && r.chosen && isStr(r.right) && r.right) {
                // Unfinished is not something the learner chose, so it is not worded as "You chose".
                const tmpl = r.unfinished !== true ? moveTmpl
                    : isObj(strings) && isStr(strings[`${moveKey}Unfinished`]) ? strings[`${moveKey}Unfinished`]
                    : 'Left unfinished. The safer move was ‘{right}’.';
                li.appendChild(el('p', `${cls}-move`, tmpl.split('{chosen}').join(r.chosen).split('{right}').join(r.right)));
            }
            if (isStr(r.reason) && r.reason && !(noReason && isObj(strings) && strings[noReason] === false)) li.appendChild(el('p', `${cls}-reason`, r.reason));
            ul.appendChild(li);
        }
        box.appendChild(ul);
        root.appendChild(box);
        return items.length;
    };
    // ca19: the unscored afternoon count (shut / half shut / left open), above the recap. Null draws nothing.
    if (isObj(sandboxTally)) {
        const tmpl = isObj(strings) && isStr(strings.sandboxTallyLine) ? strings.sandboxTallyLine
            : isObj(strings) && isObj(strings.sandbox) && isStr(strings.sandbox.tally) ? strings.sandbox.tally
            : 'Your afternoon: {shut} shut, {partly} half shut, {open} left open.';
        root.appendChild(el('p', 'aw-sandbox-tally',
            tmpl.split('{shut}').join(String(sandboxTally.shut)).split('{partly}').join(String(sandboxTally.partly))
                .split('{open}').join(String(sandboxTally.open))));
    }
    // ca19 (opt-in): strings.sandboxRecap: false leaves the whole "Choices worth a second look" list out,
    // for an episode whose flip already walked every choice. The tally above still draws. Absent or true: unchanged.
    const sandboxShown = recapSection(isObj(strings) && strings.sandboxRecap === false ? [] : sandboxRecap, {
        cls: 'aw-sandbox-recap', headingKey: 'sandboxRecapHeading', headingDefault: 'Choices worth a second look',
        moveKey: 'sandboxRecapMove', moveDefault: 'You chose ‘{chosen}’. The safer move was ‘{right}’.',
        // ca19 m3 (opt-in): strings.sandboxRecapReason: false leaves out the "where it led" line the flip already showed.
        noReason: 'sandboxRecapReason' });
    const assistantShown = recapSection(assistantRecap, {
        cls: 'aw-assistant-recap', headingKey: 'assistantRecapHeading', headingDefault: 'In the assistant window',
        moveKey: 'assistantRecapMove', moveDefault: 'You chose ‘{chosen}’. The safer move was ‘{right}’.' });
    const concernShown = buildConcernRecap(concernRecap, strings);
    if (concernShown) root.appendChild(concernShown.node);

    // ENG-09b: conceptPanel may be an array of { heading?, text }, drawn in order; an entry with
    // no text is skipped. An array entry may carry `condition` (a global condition string, the
    // global-condition.js grammar): it is drawn only when it holds against `globals` now. No
    // globals, a malformed condition or a non-string condition all hide it (fails closed).
    // A string or one object draws one panel, exactly as before.
    const conceptRaw = isObj(strings) ? strings.conceptPanel : null;
    const conceptList = Array.isArray(conceptRaw)
        ? conceptRaw.filter((r) => conceptEntryShown(r, globals)).map((r) => buildPanel(strings, 'conceptPanel', r, globals)).filter(Boolean)
        : [buildPanel(strings, 'conceptPanel')].filter(Boolean);
    const concept = conceptList.length > 0;
    for (const panel of conceptList) root.appendChild(panel);
    const voice = buildPanel(strings, 'voicePanel');
    if (voice) root.appendChild(voice);
    // D286: a fake-check episode can add one line keyed to the host the learner built the page on
    // (strings.debriefHostLineByHost[hostId], the same id the flip's ByHost lines use). The runner
    // reads the id from the stored landing record; no id, or no line for it, draws nothing.
    const byHost = isObj(strings) ? strings.debriefHostLineByHost : null;
    if (isObj(byHost) && isStr(hostId) && isStr(byHost[hostId]) && byHost[hostId]) {
        root.appendChild(el('p', 'aw-host-line', byHost[hostId]));
    }

    // aw6: a thank-you for the phish the learner kept from the team. Positive only: no
    // denominator and nothing about what was missed.
    const team = teamProtectedOf(result);
    // CA 6B #5: under the episode trims the line tells a report (protects the team) from a check
    // (protects the learner), from the round's own counts. The checks pass no trims and keep the
    // pinned wording; a reopen with only a stored total keeps it too (the split must add up).
    const n0 = (v) => (Number.isInteger(v) && v >= 0 ? v : null);
    // A ring to the caller's own number is carried even with no usable split, so it earns no check credit.
    const teamSplit = (episodeTrims === true || rangGivenPhish > 0) && n0(result?.reportCount) !== null
        ? { reported: n0(result.reportCount), checked: n0(result?.phishVerified) ?? 0, rungGiven: rangGivenPhish }
        : rangGivenPhish > 0 ? { rungGiven: rangGivenPhish } : null;
    // The team-line correction is on under either switch: checkedFirstWording (combined shells) or
    // plainTeamLine (the _defend twins). A strings.teamLine template still wins over both.
    const teamText = teamLine(team, teamSize, isObj(strings) ? strings.teamLine : null, checkedFirstWordingNow() || plainTeamLineNow(), teamSplit, insteadOfActingLineNow());
    if (teamText) root.appendChild(el('p', 'aw-team', teamText));

    // aw4: one rule of thumb, the same in every debrief of a deployment.
    const rule = isObj(ruleOfThumb) && isStr(ruleOfThumb.text) ? ruleOfThumb : null;
    if (rule) root.appendChild(textBox('aside', 'aw-rule', rule.heading || 'The habit to keep', rule));
    // Launch pick (2026-11-01): an optional per-episode habit line beside the shared rule of
    // thumb, for episodes whose lesson is not an incoming message (E15, E17, E20, E11), where
    // the shared money-and-codes line reads off-topic. Opt-in: set strings.habitLine on just
    // those episodes; absent, nothing is drawn and the shared line stands alone as before.
    const habit = isObj(strings) && isStr(strings.habitLine) ? strings.habitLine : null;
    if (habit) root.appendChild(el('p', 'aw-habit-line', habit));

    const monday = el('aside', 'aw-monday', str(strings, 'mondayCard'));
    monday.setAttribute('aria-label', 'One thing to do on Monday');
    root.appendChild(monday);
    // aw1: the organisation's own route to report, or the generic "find out how" line.
    const route = isObj(reportRoute) && isStr(reportRoute.text) ? reportRoute : null;
    if (route) {
        const box = textBox('aside', 'aw-report-route', 'How to report here', { heading: route.heading || 'How to report here', text: route.text });
        box.dataset.configured = route.configured === true ? 'true' : 'false';
        root.appendChild(box);
    }
    // The no-blame line answers a miss; after a round with nothing missed it read oddly
    // ("A miss here is no reflection on you" under 100%: N-17), and after a missed tick alone it
    // read oddly at 98% (P5-15), so it shows only after a wrong verdict. After a critical miss
    // the result has just said what it cost, so a line that owns the points stands in (P5-5).
    const profile = set?.scoringProfile === 'analyst' ? 'analyst' : 'awareness';
    const noBlame = !answers.length || answers.some((a) => wrongVerdict(a, messageFor(set, a.id), profile, set?.scoring));
    const critical = Array.isArray(result?.criticalMisses) && result.criticalMisses.length > 0;
    if (noBlame) {
        root.appendChild(el('p', `aw-no-blame${critical ? ' aw-no-blame-critical' : ''}`,
            str(strings, critical ? 'noBlameLineCritical' : 'noBlameLine')
                .replace(/^These messages /, `These ${setNounOf(set?.messages)[1]} `)));
    }

    // D263: a re-read after Finish is read only; the kiosk's X closes it, so there is no Finish.
    if (!readOnly) {
        const finish = el('button', 'aw-button aw-finish', DEFAULTS.finish);
        finish.type = 'button';
        finish.addEventListener('click', () => { if (typeof onFinish === 'function') onFinish(); });
        // E2c: the button sits in a sticky footer row so it never ends up below the fold.
        const finishRow = el('div', 'aw-finish-row');
        finishRow.appendChild(finish);
        root.appendChild(finishRow);
    }
    container.appendChild(root);

    return {
        destroy() { root.remove(); },
        getState() {
            return { items: reviewed.length, mondayCard: true, noBlame, conceptPanel: concept, voicePanel: !!voice,
                ...(recapList.length ? { drillRecap: recapList.length } : {}),
                ...(sandboxShown ? { sandboxRecap: sandboxShown } : {}),
                ...(assistantShown ? { assistantRecap: assistantShown } : {}),
                ...(concernShown ? { concernRecap: concernShown.state } : {}),
                ...(Array.isArray(conceptRaw) ? { conceptPanels: conceptList.length } : {}),
                reportRoute: route ? (route.configured === true ? 'configured' : 'generic') : null,
                ruleOfThumb: !!rule, ...(habit ? { habitLine: true } : {}), teamProtected: teamText || rangGivenPhish > 0 ? team : null,
                genuine: genuine ? { trusted: genuine.trusted, checked: genuine.checked, flagged: genuine.flagged } : null };
        }
    };
}
