/**
 * The completion result of a triage round, built from the scorer's output and the learner's
 * answers (ca12 walk-in E1a). One builder serves the live round (inbox-triage-minigame.js
 * _buildResult), the debrief's rebuild after a reload (episode runner _rescoreDefend) and the
 * desk finish, so the three always give the same object for the same answers.
 *
 * No imports: it is a pure function, safe to load from any module or test harness.
 */

/** A Map of id -> answer, a plain { id: answer } object or a list of answers with an id; anything else is empty. */
function answerLookup(answers) {
    if (answers instanceof Map) return (id) => answers.get(id) || {};
    if (Array.isArray(answers)) {
        const byId = new Map(answers.filter((a) => a && typeof a === 'object' && typeof a.id === 'string').map((a) => [a.id, a]));
        return (id) => byId.get(id) || {};
    }
    const obj = answers && typeof answers === 'object' ? answers : {};
    return (id) => (Object.prototype.hasOwnProperty.call(obj, id) && obj[id] ? obj[id] : {});
}

/**
 * @param {Object} score        scoreTriage's return value
 * @param {Map|Object|Array} answersById  the learner's answers (verdict, flags, ms, action, none, sheetless, rang)
 * @param {Object} meta         { setId, stage, profile, passPercent, total, skipped }
 *                              skipped: the ids (or { id } entries) of messages left out of the round
 * @returns {Object} the result the debrief, the measurement store and the starter read
 */
export function buildTriageResult(score, answersById, meta = {}) {
    const s = score || {};
    const get = answerLookup(answersById);
    const skipped = Array.isArray(meta.skipped) ? meta.skipped.map((x) => (x && typeof x === 'object' ? x.id : x)) : [];
    return {
        setId: meta.setId,
        stage: meta.stage,
        scoringProfile: meta.profile,
        percent: s.percent,
        headline: s.headline,
        bandKey: s.bandKey,
        pass: s.pass === true,
        passPercent: meta.passPercent,
        phishCaught: s.phishCaught,
        phishTotal: s.phishTotal,
        reportCount: s.reportCount,
        reportRate: s.reportRate,
        verifyCount: s.verifyCount,
        falseAlarms: s.falseAlarms,
        flagRecall: s.flagRecall,
        perFactor: s.perFactor,
        falseByFactor: s.falseByFactor,
        realHandledRight: s.realHandledRight,
        realTotal: s.realTotal,
        criticalMisses: s.criticalMisses,
        criticalKinds: s.criticalKinds,
        criticalLabels: s.criticalLabels,
        criticalPenalty: s.criticalPenalty,
        criticalPenaltyPer: s.criticalPenaltyPer,
        criticalPenaltyCapped: s.criticalPenaltyCapped,
        clamped: s.clamped,
        phishVerified: s.phishVerified,
        total: typeof meta.total === 'number' ? meta.total : (Array.isArray(s.perMessage) ? s.perMessage.length : 0),
        skipped,
        // Per-answer ms stays in memory (05): the starter writes only the four globals.
        answers: (Array.isArray(s.perMessage) ? s.perMessage : []).map((pm) => {
            const a = get(pm.id);
            // isPhish rides along for the measurement store's discrimination figure (aw3).
            const out = { id: pm.id, verdict: pm.verdict, flags: a.flags || [], score: pm.score, ms: a.ms ?? 0, isPhish: pm.isPhish === true };
            if (a.action) out.action = a.action;
            // batch-12 item 3: "Nothing looks wrong" is a graded answer, so the debrief can tell
            // it apart from a learner who named no flags (the "nothing to grade" case).
            if (a.none === true) out.none = true;
            // outcome.messageCaughtVerdicts: a Delete the set does not count as a catch for this message.
            if (pm.notCaught === true) out.notCaught = true;
            // D227 A3: a Trust with no sheet, so the debrief names its tells neutrally.
            if (a.sheetless === true) out.sheetless = true;
            if (pm.tellsCredited === true) out.tellsCredited = true;
            if (Array.isArray(a.rang) && a.rang.length) out.rang = [...a.rang];
            return out;
        })
    };
}

export default buildTriageResult;
