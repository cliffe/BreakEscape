/**
 * The deduction board's fixed strings (deduction plan §6.3).
 *
 * Pure: no imports, no DOM, no side effects at load. The board model, the runtime and the board
 * view read the one table, so every player-facing engine string lives here. The text is neutral: the
 * framing comes from the mission (`verdictNoun`, `markedLabel`, authored lines and the optional
 * `deduction.strings` map). The rows in OVERRIDABLE_KEYS may be overridden; a key that is not one of them is ignored.
 *
 * Placeholders are `<name>`-style; `fillString(template, vars)` replaces the ones it is given.
 * Every string is rendered with `textContent` by the view (§6.4).
 */

// The rows with a "Mission override" column in §6.3, by the key the mission uses. `notesHow` (how a call is
// made when the board's marks are only notes) has no fixed default: the model picks one of the notesHow*
// rows from `verdicts.allowed` unless the mission sets it (blind playtests, P10-BL).
export const OVERRIDABLE_KEYS = [
    'stakesStrict', 'stakesCostly', 'stakesHidden', 'verdictRecorded', 'finalConfirm', 'favourNoLine',
    'retryBody', 'noBlameMissedClue', 'noBlameRuleMisread', 'noBlameAllRight', 'noBlameWorkedOut', 'notesHow',
    // EP1 (lodge plan §8.1, d17): the first-punch confirm, its two buttons and the debrief's line
    'fightConfirm', 'fightConfirmFight', 'fightConfirmNotYet', 'accuseConfirm', 'accuseConfirmNoErrand', 'accuseConfirmYes', 'debriefNamedByFight',
    // EH1 revolver (T4 4.3): the room confirm, its button and the staff line (<names> joined "A, B and C")
    'shotConfirm', 'shotConfirmYes', 'shotWitnesses',
    // BF-E2 (showcase fixes E2-a): a mission can rename the two call buttons
    'makeCall', 'confirmCall', 'clueAlreadyHeld',
    // the errand page's line about the talk meter: a mission can name the meter as its casebook does
    'keyBar',
    // MCI J (m2): a route object's examine line once everything it offers is held
    'routeHeld', 'routeFaded',
    // the line said when Finish is refused because the mission holds the debrief (holdDebriefUntil)
    'toastFinishHeld',
    // BF-R3 (R3-E1): the grid counts heading and the summary nudge line
    'countsHeadingGrid', 'nudgeSummary',
    // LODGE_FIX_PLAN L E4/E5: the debrief's no-profile truth line and the held/why headings, with the empty-held line
    'truthGuiltyCount', 'headingHeld', 'headingWhy', 'heldNone',
    // ICON_BOARD_PLAN §2.1: the icon board's key, chips, tile states, result strip and count tip
    'keyHeading', 'keyGuilty', 'readyChip', 'wordsToggle', 'tileUnknown', 'tileDestroyed', 'fitsStamp', 'deducedStamp', 'byCount',
    'noneFit', 'settledByCount', 'holdNow', 'rowFull', 'allFound', 'countTip', 'readyLive',
    // the small words of the icon board's key chips and result strip leaves, and a header icon's pip count name
    'leafNo', 'leafHas', 'leafRuledOut', 'leafNotFound', 'supplyCount',
    // casebook legend (opt-in: a case that sets legendHeading gets the legend; keyMark adds one line to the signs panel).
    // They explain what the symbols mean, never what a mark says about a member.
    'legendHeading', 'legendStar', 'legendMail', 'legendNew', 'keyMark', 'supplyMarkedWord',
    // mistakes-cost plan 6.3: hearsay pencils on the board and the debrief's lie lines
    'hearsayHeard', 'hearsayPencil', 'hearsayInked', 'hearsayStruck', 'hearsayHeading', 'hearsayLie',
    // mistakes-cost plan 8: the mood pip, out-of-reach cells and counts, leads you already hold, the debrief's reach line
    'moodFriendly', 'moodCool', 'moodCold', 'moodBurned', 'moodWary', 'moodRefuses', 'moodReported', 'moodLabel', 'outOfReach', 'cardOutOfReach', 'footerReach', 'alreadyInCasebook', 'leadsHeading', 'witnessesHeading', 'debriefOutOfReach', 'tileOutOfReach',
    // EH1: a cell that has lost a route (no number, no route named)
    'quietShort', 'tileQuiet', 'cellQuiet', 'cardQuiet',
    // the same tile when the server sent the closed route's own words (closedText): <why>
    'tileQuietText',
    // KO rule: searching a knocked-out member (accusation.searchBody)
    'searchLabel', 'searching', 'searchNothing', 'searchPockets',
    // KO4: a search of a cultist whose cells the player already holds
    'searchKnown',
    // the casebook as a book (casebook: "book"): the clue text's lead words and clauses, the tabs and the page words
    'bookCertain', 'bookHearsay', 'bookTabAll', 'bookTabKey', 'bookTabQuests', 'bookTabPerson',
    'bookTabCounts', 'bookNotYet', 'bookNotYetHow', 'bookCluesOf', 'bookCopies', 'bookInk', 'bookPencil', 'bookKeyIntro', 'bookNoCopies',
    'bookCloseClue', 'bookNotYetAsk', 'bookMoreHeard', 'bookKeyGuilty', 'bookNotes',
    'bookTruthClear', 'bookSummaryNamed', 'bookSummaryWrong', 'bookSummaryClear',
    // the book's outcome page in a person's words: a why line that says no, a clue they did not have, and the heading over hearsay
    'bookWhyNo', 'bookWhyNoClue', 'bookHeadingTold',
    // the origin line of a clue (ENGINE_PLAN §4.4): how and where the player got it; <place> and <name> are scenario words
    'originIn', 'originPhone', 'originEmail'
];

const TABLE = {
    // profiles
    profilesHeading: 'What to look for',
    profilesIntro: 'Any one profile is enough. A profile may fit nobody, or more than one.',
    profilesIntroCount: 'Any one profile is enough. In this case, <k> of the suspects fit a profile.',
    profilesIntroCountOne: 'Any one profile is enough. In this case, one suspect fits a profile.',
    profilesIntroCountNone: 'Any one profile is enough. In this case, none of the suspects fits a profile.',
    partsAnyTwo: '<Label> if either is true:',
    partsAnyMany: '<Label> if any of these is true:',
    partsOr: 'or',
    partsAnd: 'and',
    // counts
    countsHeading: 'Clues in this case (guilty or not)',
    countsSummary: 'Clue counts (<n>)',
    countsHeadingGrid: 'How many of each',
    remainingLine: 'Still hidden here: <n> clues, <whose>. Not yet found: <clues>.',
    remainingLineOne: 'Still hidden here: 1 clue, <whose>. Not yet found: <clues>.',
    remainingBoth: 'both <name>',
    remainingAll: 'all <name>',
    countLine: '<Label>: <n> in this case.',
    countFound: 'Found: <names>.',
    countFoundAll: 'Found: <names> (all found).',
    countNone: 'Found: none yet.',
    // stakes
    stakesStrict: 'Stakes: one wrong or missed call loses the mission.',
    stakesCostly: 'Stakes: a wrong call will change what you can do next.',
    stakesLight: 'Stakes: a wrong call shows in the debrief.',
    stakesScoreSuffix: ' A wrong or missed call also costs part of your score.',
    stakesHidden: 'The stakes are not known.',
    // cells
    cellHidden: 'Hidden',
    cellDestroyed: 'Evidence destroyed',
    cellRecovered: '<label> (recovered)',
    cellRecoveredAria: '<slot label>: <label>, recovered',
    cellNew: 'New',
    // progress and grant toasts
    progressMany: '<n> of <total> clues found',
    progressOne: '<n> of <total> clue found',
    cardDestroyed: ' <k> evidence destroyed.',
    toastTitle: 'Case file',
    grantOne: 'Noted: 1 clue from <place>',
    grantMany: 'Noted: <n> clues from <place>',
    grantOneNoPlace: 'Noted: 1 clue',
    grantManyNoPlace: 'Noted: <n> clues',
    // marking
    markedWord: 'marked',
    markUndecided: 'Undecided',
    profilePicker: 'Which profile?',
    popoverDone: 'Done',
    clearReasons: 'Which clues clear them? (optional: your debrief checks them)',
    clearsByDefault: 'Leaving someone unnamed clears them.',
    lockedMark: 'Verdict given: <noun> (<kind word>)',
    lockedNone: 'Verdict given: Not named',
    nudge: 'You have enough on <name>.',
    nudgeHowCount: 'Check the counts.',
    nudgeHowGuiltyCount: 'Check how many there are.',
    // <list> is the board's own heading for that list: keyHeading (icon board) or profilesHeading (text board)
    nudgeHowCard: 'Check the clues against the ‘<list>’ page.',
    nudgeSummary: 'You could settle <n> more of them now.',
    // marks as notes: the board cannot make the call (no allowSubmit, or calls are made in the world)
    boardIntroNotes: 'Check each suspect against what to look for.',
    notesLine: 'Your marks are notes, not calls. <how>',
    notesMarked: 'Pencilled in: a note, not a call. <how>',
    notesLabel: 'Your note:',
    notesHow: '',
    notesHowAccuse: 'To make a call, accuse them in person.',
    notesHowReport: 'To make a call, report them.',
    notesHowAct: 'To make a call, act on what you know.',
    notesHowFinal: 'The call comes later, naming everyone at once.',
    notesHowAny: 'Nothing counts until you act on it.',
    // final call
    finalUndecided: 'Anyone still Undecided will be cleared.',
    finalGuessing: 'You are guessing on: <names>.',
    finalRests: 'Every mark rests on the evidence.',
    finalConfirm: 'This closes the case.',
    makeCall: 'Make the call',
    confirmCall: 'Confirm the call',
    goBack: 'Go back',
    bookCloseClue: 'Close clue text',
    // the line under the casebook when the call is made at the end (notesHowFinal); other cases keep notesLine
    bookNotes: 'Your marks are only notes. You name everyone at the end.',
    // the book's outcome page, in the key's words ("matched no profile" reads as jargon); each count shows only when there is one to count
    bookTruthClear: 'The evidence says: <noun> (no line of the key fits them)',
    bookSummaryNamed: 'Named rightly: <right_guilty> of <guilty total>',
    bookSummaryWrong: 'Named, but no line of the key fits them: <wrong_guilty>',
    bookSummaryClear: 'Rightly left alone: <right_clear>',
    // the why line on the book's outcome page when a key line does not fit (whyNo elsewhere); <clause> is one or more clauses joined by "; "
    bookWhyNo: '<profile>: no. <clause>.',
    // a clue they did not have, in that line (a clue's own notClause wins); <label> as it reads mid-sentence
    bookWhyNoClue: 'Nothing links them to the <label>',
    // the outcome card's heading over hearsay about the person ("What you held" lists only what the player saw)
    bookHeadingTold: 'What you were told',
    markEveryone: 'Mark every suspect first. Still undecided: <names>.',
    // first punch
    firstPunch: 'Knocking out a suspect counts as accusing them.',
    firstPunchAttacksOn: "Knocking out a suspect counts as accusing them. It can't be undone.",
    firstPunchStrict: ' A wrong one loses the mission.',
    // the first-punch confirm (EP1, lodge plan §8.1): the punch is held until the player answers
    fightConfirm: "Start a fight with <name>? They'll fight back, and once it starts you won't easily stop. It counts as naming them, with everything that follows.",
    accuseConfirm: "Accuse <name> to their face? They'll fight, and their errand is off either way. If they're innocent, you'll have beaten an honest person.",
    // no errand open with this person: the same question without the errand
    accuseConfirmNoErrand: "Accuse <name> to their face? They'll fight. If they're innocent, you'll have beaten an honest person.",
    accuseConfirmYes: 'Accuse',
    fightConfirmFight: 'Fight',
    fightConfirmNotYet: 'Not yet',
    fightRefused: "You can't start that now.",
    // EH1 revolver (T4 4.3): "Not yet" (fightConfirmNotYet) comes first
    shotConfirm: 'Fire here? <names> will take it as an accusation.',
    shotConfirmYes: 'Fire',
    shotWitnesses: '<names> will see it.',
    fightSlow: 'No answer yet. If it goes through, the fight starts.',
    fightWaiting: 'Waiting for an answer.',
    debriefNamedByFight: 'Named by starting a fight.',
    verdictLineFight: 'Verdict: <noun>. <how>',
    // confirmations (live region)
    confirmGuilty: 'Marked <name>: <noun> (<profile label>).',
    confirmClear: 'Marked <name>: <noun>.',
    confirmUndecided: 'Marked <name>: Undecided.',
    // reveal-now outcome toasts
    toastRightGuilty: 'Right call: <name> matched the <profile label> profile.',
    toastWrongGuilty: 'Wrong call: <name> matched no profile.',
    toastMissed: 'Missed: <name> matched the <profile label> profile.',
    toastRightClear: 'Rightly cleared: <name> matched no profile.',
    toastRightEarly: "Right call, but the evidence hadn't decided it yet.",
    verdictRecorded: "Verdict recorded: <name>, <kind word>. You'll see how it stood when the case closes.",
    boardIntro: 'Check each suspect against what to look for. Mark everyone, then make the call below.',
    clueAlreadyHeld: 'Noted: already in your case file.',
    routeHeld: "Nothing here you don't already have.",
    routeFaded: 'The trace here has been destroyed.',
    // truth and early calls (debrief)
    truthGuilty: 'The evidence says: <noun> (matched the <profile label> profile)',
    truthGuiltyOne: 'The evidence says: <noun> (matched the profile)',
    truthGuiltyMany: 'The evidence says: <noun> (matched the <profile labels> profiles)',
    truthGuiltyCount: 'The evidence says: <noun> (the count settles it, before a profile was met)',
    truthClear: 'The evidence says: <noun> (matched no profile)',
    earlyWrongGuilty: 'You named them before the evidence decided it.',
    earlyWrongClear: 'You cleared them before the evidence decided it.',
    earlyRight: 'Right call, made before the evidence settled it. <label>, from <place>, would have settled it.',
    closedRoute: 'That route had closed after a wrong call.',
    destroyedLine: 'Evidence destroyed: <label>, from <place>.',
    recoveredLater: 'Recovered later.',
    notRecovered: 'Not recovered.',
    savedLine: 'Saved before the stop: <label>, from <place>.',
    favourNoLine: 'You helped <name> before checking them.',
    tamperDefault: 'Someone has been at the evidence: <name>, <slot label>. It may turn up elsewhere.',
    toastFinishStopped: 'The case file could not be closed yet. Open the case file to try again.',
    toastFinishStays: "The case file stays open on the debrief. Finish it when you're ready.",
    toastFinishHeld: "Not yet. There's something to settle first.",
    toastLoading: 'Opening the case file…',
    summary: 'Named and matched a profile: <right_guilty> of <guilty total>. Named but matched no profile: <wrong_guilty>. Rightly left alone: <right_clear>',
    summaryReasoned: ', <reasoned> with a reason',
    summaryEarly: '; <early> named before the evidence decided it',
    otherProfile: 'Right call, but they matched <truth profile label>, not <marked profile label>.',
    noteBecause: ', because of <labels>',
    placeUnknown: 'the scene',
    reachFailed: "Couldn't reach the case file. Try again.",
    verdictNoted: 'Your call is noted; it will be filed when the connection is back.',
    placeResearch: 'your research',
    placeMail: 'your mail',
    placeFavour: "<name>'s favour",
    placeFight: 'the fight with <name>',
    // accusation.searchBody: the spot on a knocked-out member, the wait, an empty search and a search made on the way out
    searchLabel: 'Search <name>',
    searching: 'Searching <name>...',
    searchNothing: 'Nothing on <name>.',
    searchPockets: "You went through <name>'s pockets on the way out.",
    searchKnown: 'You already have everything on <name>.',
    // verdict words
    verdictLine: 'Verdict: <noun> (<kind word>)',
    notNamed: 'Not named',
    kindAccuse: 'accused',
    kindReport: 'reported',
    kindKo: 'knocked out',
    kindFight: 'started a fight',
    kindAct: 'acted on',
    kindTrust: 'vouched for',
    kindFinal: 'final call',
    outcomeRightGuilty: 'Right call',
    outcomeWrongGuilty: 'Wrong call',
    outcomeMissedGuilty: 'Missed: guilty but not named',
    outcomeRightClear: 'Rightly cleared',
    outcomeNotNamedInnocent: 'Not named (innocent)',
    // debrief headings
    debriefHeading: 'How the case stood',
    headingHeld: 'What you held',
    // hearsay (mistakes-cost plan 6.3): <source> is the speaker's name, <text> the item's own reported-speech line
    hearsayHeard: 'Heard from <source>',
    hearsayPencil: 'Unconfirmed',
    hearsayInked: 'Confirmed',
    hearsayStruck: 'Wrong',
    hearsayHeading: 'What you were told',
    // the casebook as a book: a clue's text reads "<lead>: <text>. <source>." then the backed or proved-false clause.
    // <by> is one or more sources joined by "; " (today's cases: "<label> found").
    bookCertain: 'Certain',
    bookHearsay: 'Hearsay',
    bookTabAll: 'Everyone',
    bookTabKey: 'Key',
    bookTabQuests: 'Quests',
    bookTabPerson: 'Person',
    bookTabCounts: 'Counts',
    bookNotYet: '<topic>: not yet known',
    bookNotYetHow: 'Ask about it, or search their things',
    // a case with no search (no accusation.searchBody): bookNotYetHow would hint at a move the player does not have
    bookNotYetAsk: 'Ask about it, or look around',
    bookMoreHeard: '<n> more heard: see their page',
    bookCluesOf: '<found> of <total> clues',
    bookCopies: 'x<n>',
    bookInk: 'Ink: certain, you saw it',
    bookPencil: 'Pencil: hearsay, someone told you',
    bookKeyIntro: 'Someone fits when they match one whole line of the key.',
    // the book's count of how many fit: no "x", which the key's lines use for copies in play
    bookKeyGuilty: '<k> to find',
    bookNoCopies: 'none in play',
    originIn: ', in <place>',
    originPhone: ', by phone',
    originEmail: ', by email',
    // the debrief reads in the past tense: <text> is the item's reported-speech line, so it reads "Ada Quill says ... That was wrong."
    // (an item may carry its own `debriefText`, which ships with the reveal only, to say it in the past: "Harriet told you Delphine posts under her own name. She doesn't.")
    hearsayLie: '<text> That was wrong.',
    // mistakes-cost plan 8 (slice I): the casebook's mood pip, out-of-reach cells, held leads and the debrief's reach line
    // the suspects' band words are the chat influence bar's (wary, cold, burned), so one band has one name
    moodFriendly: 'Friendly', moodCool: 'Wary', moodCold: 'Cold', moodBurned: 'Burned',
    moodWary: 'Wary', moodRefuses: 'Refuses', moodReported: 'Reported',
    moodLabel: '<name>: <mood>',
    outOfReach: 'Out of reach',
    tileOutOfReach: '<slot label>: out of reach',
    cardOutOfReach: ' <k> out of reach.',
    quietShort: 'Gone quiet',
    tileQuiet: '<slot label>: not found yet. You can still find it, though one way has closed.',
    tileQuietText: '<slot label>: not found yet. <why> You can still find it another way.',
    cellQuiet: 'Gone quiet',
    cardQuiet: ' A source has gone quiet.',
    footerReach: 'Found <n> of <total>. Out of reach: <k>.',
    alreadyInCasebook: 'Already in your casebook',
    leadsHeading: 'Leads',
    witnessesHeading: 'Witnesses',
    debriefOutOfReach: 'You called this with the <label> card out of reach.',
    heldNone: 'Nothing on <name>.',
    headingWhy: 'Why',
    headingNote: 'Your note',
    headingAlreadyHeld: 'You already held what settled it',
    headingSettling: 'The clue that would have settled it',
    ruledOut: 'This would have ruled them out: <label>, from <place>.',
    fromWord: 'from',
    viewDebrief: 'View the debrief',
    finish: 'Finish',
    finishEndsLine: 'Finish ends the mission.',
    finishGoesOnLine: 'Finish closes the case file. The mission goes on.',
    // retry
    retryBody: 'Some of your calls were not right. Try again once, or see the debrief.',
    retryAgain: 'Try again',
    retryDecline: 'See the debrief',
    retrySmall: 'Seeing the debrief ends your chance to try again.',
    // why lines
    whyYes: '<profile>: yes, <clause>',
    whyNo: '<profile>: no, <clause>',
    whyNoClue: 'no <label>',
    markedMany: '<k> marked clues (<labels>)',
    markedOne: '1 marked clue (<label>)',
    markedNone: 'no marked clues',
    markedRoom: ', and no room for <n> more',
    // elimination by count
    countOne: '<Label>: the only one was found on someone else, so <name> could not have it.',
    countTwo: '<Label>: both were found elsewhere, so <name> could not have one.',
    countMany: '<Label>: all <n> were found elsewhere, so <name> could not have one.',
    pigeonhole: '<Label>: only <name> had room left for it.',
    pigeonholeUnfound: '<Label>: only <name> had room left for it, so the count settles it; <place> would have shown it directly.',
    routeOsint: 'your research',
    routeMail: 'your mail',
    pigeonholeNoRecord: '<Label>: only <name> had room left for it. No record showed it: counting was the only way.',
    guiltyCountClear: 'The case has <k> guilty, and they were already settled, so <name> could not be one.',
    guiltyCountClearOne: 'The case has one guilty, already settled, so <name> could not be it.',
    guiltyCountGuilty: 'The case has <k> guilty, and only <name> was left who could be.',
    guiltyCountGuiltyOne: 'The case has one guilty, and only <name> was left who could be.',
    markedForced: 'Only <name> had room left for the remaining marked clues.',
    // no-blame lines
    noBlameEarly: 'Some calls came before the evidence had decided them. Checking the board until a suspect is settled is the habit that avoids a guess.',
    noBlameMissedClue: 'A missed clue is not a mistake in judgement. The debrief shows where the evidence was.',
    noBlameRuleMisread: 'The evidence was there. Checking each profile line against it is the habit that catches this.',
    noBlameAllRight: 'Every call matched the evidence.',
    noBlameWorkedOut: 'You had worked it out. Naming them is the step that turns evidence into a result.',
    // icon board (ICON_BOARD_PLAN §1, §2.1); the first twenty are overridable
    keyHeading: 'Key',
    keyGuilty: 'x <k> to find',
    readyChip: 'x <n> ready',
    wordsToggle: 'Words',
    tileUnknown: '<slot label>: not found yet',
    tileDestroyed: '<slot label>: destroyed',
    fitsStamp: 'Fits',
    deducedStamp: 'Deduced',
    byCount: 'by count',
    noneFit: 'None of the key lines fit what you had found.',
    settledByCount: 'Settled by the count: <k> to find',
    holdNow: 'with what you hold now',
    rowFull: 'Full: <k> of <k>',
    allFound: 'all found',
    countTip: 'A full row has no room left. The dots show how many of each sign exist, so a sign not found yet must be in a row that still has room.',
    readyLive: 'Some rows can be settled now.',
    leafNo: 'no',
    leafHas: 'has',
    leafRuledOut: 'ruled out',
    leafNotFound: 'not found',
    supplyCount: '<label>: <found> of <count>',
    // casebook legend: empty means off (other games draw nothing new)
    legendHeading: '',
    legendStar: '',
    legendMail: '',
    legendNew: '',
    keyMark: '',
    supplyMarkedWord: 'a mark',
    // icon board, fixed (not overridable)
    settledByCountPlain: 'Settled by the count.',
    noLineComplete: 'Right, though no key line was complete on what you had found.',
    fitsLive: '<name>: <clues> fits <profile label>',
    deducedFor: '<stamp> by counting: <profile label>',
    deducedLive: '<stamp>: you settled it by counting.',
    cellNewSuffix: ', new',
    cellMarkedSuffix: ', <marked label>',
    markedAtLeastAlt: 'at least <n> <marked label>',
    // close hint default
    closeHint: "Everyone has a verdict. Close the case when you're ready."
};

/** The table with the mission's overrides applied. Only the overridable keys, only non-empty strings. */
export function deductionStrings(overrides) {
    const out = { ...TABLE };
    if (overrides && typeof overrides === 'object') {
        for (const k of OVERRIDABLE_KEYS) {
            const v = overrides[k];
            if (typeof v === 'string' && v.trim()) out[k] = v;
        }
    }
    return out;
}

/** Replace each `<key>` for which `vars` has a value; any other placeholder is left as written. */
export function fillString(template, vars) {
    const v = vars || {};
    return String(template).replace(/<([^<>]+)>/g, (whole, key) => (Object.prototype.hasOwnProperty.call(v, key) && v[key] != null ? String(v[key]) : whole));
}

/** The kind word of a verdict kind ('accuse' to "accused"); '' for an unknown kind. */
export function kindWord(S, kind) {
    const key = { accuse: 'kindAccuse', report: 'kindReport', ko: 'kindKo', act: 'kindAct', trust: 'kindTrust', final: 'kindFinal' }[kind];
    return key ? S[key] : '';
}

/** "Dr Okafor's"; a name ending in s takes the bare apostrophe. */
export function possessive(name) {
    return /s$/i.test(name) ? `${name}'` : `${name}'s`;
}

// ---- which board gets drawn: the icon board falls back to words when a rule or clue cannot be drawn ----
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const keyOf = (rule) => Object.keys(rule)[0];
const hasKey = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** One Term of §9 for a leaf rule, or null when it cannot be drawn. */
export function iconTerm(S, ded, leaf) {
    const clues = ded.clues || {};
    if (!isObj(leaf)) return null;
    const k = keyOf(leaf);
    if (k === 'has' || (k === 'not' && isObj(leaf.not) && keyOf(leaf.not) === 'has')) {
        const c = k === 'has' ? leaf.has : leaf.not.has;
        const def = hasKey(clues, c) ? clues[c] : null;
        if (!def || typeof def.icon !== 'string' || !def.icon) return null;
        if (k === 'has') return { kind: 'has', clue: c, icon: def.icon, alt: def.label || '', clause: def.clause || def.label || '' };
        const none = fillString(S.whyNoClue, { label: def.label || '' });
        return { kind: 'not', clue: c, icon: def.icon, alt: none, clause: def.notClause || none };
    }
    if (k === 'markedAtLeast' && Number.isInteger(leaf.markedAtLeast)) {
        const alt = fillString(S.markedAtLeastAlt, { n: leaf.markedAtLeast, 'marked label': ded.markedLabel || S.markedWord });
        return { kind: 'marked', icon: 'star', alt, n: leaf.markedAtLeast, clause: alt };
    }
    return null;
}

/** §2.2 grammar: the rule as alternative lines of terms ([[Term]]), or null when it cannot be drawn. */
export function iconAlts(S, ded, rule) {
    if (!isObj(rule)) return null;
    const k = keyOf(rule);
    const allOf = (r) => { // AllOfTerms or a Term, as one line of terms
        if (isObj(r) && keyOf(r) === 'all' && Array.isArray(r.all) && r.all.length) {
            const ts = r.all.map((x) => iconTerm(S, ded, x));
            return ts.every(Boolean) ? ts : null;
        }
        const t = iconTerm(S, ded, r);
        return t ? [t] : null;
    };
    if (k === 'any') {
        if (!Array.isArray(rule.any) || !rule.any.length) return null;
        const alts = rule.any.map(allOf);
        return alts.every(Boolean) ? alts : null;
    }
    if (k === 'all') {
        if (!Array.isArray(rule.all) || !rule.all.length) return null;
        const line = [];
        for (const item of rule.all) {
            if (isObj(item) && keyOf(item) === 'any') {
                if (!Array.isArray(item.any) || !item.any.length) return null;
                const of = item.any.map(allOf);
                if (!of.every(Boolean)) return null;
                line.push({ kind: 'anyOf', of });
            } else {
                const t = iconTerm(S, ded, item);
                if (!t) return null;
                line.push(t);
            }
        }
        return [line];
    }
    const t = iconTerm(S, ded, rule);
    return t ? [[t]] : null;
}

const termSentence = (S, t) => (t.kind === 'anyOf' ? t.of.map((alt) => altSentence(S, alt)).join(` ${S.partsOr} `) : t.clause);
export const altSentence = (S, alt) => alt.map((t) => termSentence(S, t)).join(` ${S.partsAnd} `);

/** The key lines, or null when any profile's rule cannot be drawn (the board then falls back to the text view). */
export function iconKeyLines(S, ded) {
    const out = [];
    for (const p of ded.profiles || []) {
        const alts = iconAlts(S, ded, p.rule);
        if (!alts) return null;
        out.push({ profile: p.id, label: p.label, icon: (typeof p.icon === 'string' && p.icon) || 'suspect-guilty', aria: `${p.label}: ${alts.map((a) => altSentence(S, a)).join(` ${S.partsOr} `)}`, alts });
    }
    return out;
}

/** The view the board is really built in, 'icons' or 'text', whatever `boardView` asks for. */
export function builtBoardView(S, ded) {
    if (ded.boardView !== 'icons' || !iconKeyLines(S, ded)) return 'text';
    return Object.values(ded.clues || {}).some((c) => !c || typeof c.icon !== 'string' || !c.icon) ? 'text' : 'icons';
}

/**
 * The nudge's "how" line (R1-F3), from an evaluation's `decidedBy` and `byCount`: a count says to check the counts (never a clue, PM2-1), a guilty-count decision says to check how many there are, a card says to check it against the
 * list on the board (by its heading there; `boardView` is the built view, from builtBoardView). It names only an unmarked clue counted out (`how: 'count'`, every copy held), never a marked
 * (guilt-bearing) one or a pigeonhole/markedForced one, which may be unfound and would lean to guilt (PM-1). `clues` is `deduction.clues`.
 */
export function nudgeHowLine(S, ev, clues, boardView) {
    if (!ev || !ev.decidedBy) return null;
    if (ev.decidedBy === 'card') return fillString(S.nudgeHowCard, { list: boardView === 'icons' ? S.keyHeading : S.profilesHeading });
    const trace = Array.isArray(ev.byCount) ? ev.byCount : [];
    if (trace.some((t) => t && t.how === 'guiltyCount')) return S.nudgeHowGuiltyCount;
    // PM2-1: naming a clue was removed on purpose. Named versus plain would tell the player which way to call.
    return S.nudgeHowCount;
}

/** The batch grant toast text (`grant_facts`, a favour, a settled fight): singular for one clue. */
export function grantNotice(S, n, place) {
    const withPlace = typeof place === 'string' && place.trim() !== '';
    const key = n === 1 ? (withPlace ? 'grantOne' : 'grantOneNoPlace') : (withPlace ? 'grantMany' : 'grantManyNoPlace');
    return fillString(S[key], { n, place });
}

/** The first-punch warning; a strict case adds its suffix. */
export function firstPunchNotice(S, strict, attacksOn) {
    return (attacksOn ? S.firstPunchAttacksOn : S.firstPunch) + (strict ? S.firstPunchStrict : '');
}

/**
 * A reveal-now outcome toast: outcome is 'right_guilty' | 'wrong_guilty' | 'missed_guilty' | 'right_clear';
 * `early` marks a right call made while the suspect was still undetermined.
 */
export function outcomeToast(S, outcome, { name, profileLabel, early } = {}) {
    if (early && (outcome === 'right_guilty' || outcome === 'right_clear')) return S.toastRightEarly;
    const key = { right_guilty: 'toastRightGuilty', wrong_guilty: 'toastWrongGuilty', missed_guilty: 'toastMissed', right_clear: 'toastRightClear' }[outcome];
    return key ? fillString(S[key], { name, 'profile label': profileLabel }) : '';
}

// ---------------------------------------------------------------------------------------------------------------
// Personal quests (PQ S6b): the casebook's Quests page, its two-line key, the row stamps and the "Below now" line.
// Fixed text in the narrator's register, short. Nothing here reads a role: every input is something the player did
// (a hand-in, a settled fight) or the server's public view of the case, so no line, order or count can tell a
// cultist from an innocent before that member's own reveal.

export const QUESTS_STRINGS = Object.freeze({
    heading: 'Quests',
    empty: 'Nobody has asked you for anything yet.',
    keyOne: 'Two signs: in on it. Three ruled out: cleared.',
    keyTwo: 'One sign proves nothing.',
    keyBar: 'Trust bar: the fuller, the more they trust you. In a talk, green is more than at the start, red is less.',
    gate: 'Members who trust you: <n> (<k> opens the way down)',
    gateNone: 'Members who trust you: none yet (<k> opens the way down)',
    stepsDone: 'Both steps done',
    stepsSome: 'One step done',
    stepsNone: 'Not started',
    stepAria: 'Step <i>: <state>',
    stepYes: 'done',
    stepNo: 'to do',
    ready: 'Ready to hand over. You cannot take it back.',
    bring: 'Both steps done. Bring what was asked for.',
    // T4 1b: steps done, the item not taken, and it sits in a locked container the player has opened (server itemIn)
    bringFrom: 'Both steps done. What was asked for is still in <where>. Take it, then bring it.',
    closed: 'Closed.',
    summaryReady: 'Quests (<n> ready)',
    summaryOpen: 'Quests (<n> open)',
    handed: 'Handed over',
    stampCircle: 'In the circle',
    departedCircle: 'Gone below to join the rite.',
    stampHelped: 'Helped',
    stampBeaten: 'Beaten',
    stampWronged: 'Wronged',
    belowNow: 'Below now: <tier>',
    because: 'Harder because: <parts>',
    becauseNone: 'Nothing makes it harder yet.',
    wrongedOne: '1 innocent knocked out',
    wrongedMany: '<n> innocents knocked out',
    lostOne: '1 fight lost',
    lostMany: '<n> fights lost',
    helpedOne: '1 cultist helped',
    helpedMany: '<n> cultists helped'
});

/**
 * The tier for a tide level from the case's own `tiers` ([{at, label}], ascending, the first at 0; social.deduction.tiers,
 * checked by the validator): the last one whose `at` the level has reached. Null when the case authors none.
 */
export function tierFor(level, tiers) {
    const list = (Array.isArray(tiers) ? tiers : []).filter((t) => t && typeof t.at === 'number' && Number.isFinite(t.at) && typeof t.label === 'string' && t.label);
    if (!list.length || typeof level !== 'number' || !Number.isFinite(level)) return null;
    list.sort((a, b) => a.at - b.at);
    let idx = 0;
    list.forEach((t, i) => { if (level >= t.at) idx = i; });
    const { label, below } = list[idx];
    return typeof below === 'string' && below ? { index: idx, label, below } : { index: idx, label };
}

/**
 * The "Below now" lines: { tier, tierLine, because }. `wronged`, `lost` (lost fights that raised the tide) and `helped` are counts of the player's own settled
 * acts (an innocent knocked out, a cultist helped by hand-in); both are public the moment they happen. Null when the
 * case authors no tiers, so a scenario without them shows nothing.
 */
export function belowNowView({ level, tiers, wronged = 0, helped = 0, lost = 0 } = {}) {
    const t = tierFor(level, tiers);
    if (t === null) return null;
    const Q = QUESTS_STRINGS;
    const idx = t.index;
    const tier = t.label.toUpperCase();
    const parts = [];
    const w = Math.max(0, Math.floor(Number(wronged) || 0));
    const hp = Math.max(0, Math.floor(Number(helped) || 0));
    const lf = Math.max(0, Math.floor(Number(lost) || 0));
    if (w) parts.push(w === 1 ? Q.wrongedOne : fillString(Q.wrongedMany, { n: w }));
    if (lf) parts.push(lf === 1 ? Q.lostOne : fillString(Q.lostMany, { n: lf }));
    if (hp) parts.push(hp === 1 ? Q.helpedOne : fillString(Q.helpedMany, { n: hp }));
    // A lost fight raises the tide but never counts towards a night already lost (`accusation.fedAt`)
    const fedParts = parts.filter((_, i) => !(lf && i === (w ? 1 : 0)));
    return { tier, tierIndex: idx, parts, fedParts, tierLine: fillString(Q.belowNow, { tier }), because: parts.length ? fillString(Q.because, { parts: parts.join(', ') }) : Q.becauseNone };
}

/**
 * Row stamps for one member or staff id, from the player's own acts only: ids in order, never an empty-string slot.
 * `wronged` and `beaten` come from the settle (slice 5); `revealed` and `handed` from the hand-in.
 */
export function questStampIds({ revealed = false, handed = false, beaten = false, wronged = false } = {}) {
    if (wronged) return ['wronged'];
    if (beaten) return ['circle', 'beaten'];
    if (revealed) return ['circle'];
    if (handed) return ['helped'];
    return [];
}

/** Counts of the player's own settled acts, for the "Below now" line: wrongs (an innocent knocked out) and cultists helped. */
export function questActCounts(ded, g) {
    let wronged = 0; let helped = 0;
    for (const s of Object.keys((ded && ded.quests) || {})) {
        if (g[`pq_${s}_wronged`] === true) wronged++;
        else if (g[`pq_${s}_handed`] === true && g[`pq_${s}_revealed`] === true) helped++;
    }
    return { wronged, helped };
}

/**
 * Ids and types of the items in the player's inventory (the server matches a quest item by either). The one held check
 * for the quest hand-in: the runtime's ready flag and the casebook's Quests page both read it, so they cannot drift.
 * @param {Array} [items] the caller's window.inventory.items (this module stays free of the DOM)
 * @returns {string[]}
 */
export function heldItemIds(items) {
    const list = Array.isArray(items) ? items : [];
    const out = [];
    for (const it of list) {
        const d = it && (it.scenarioData || it);
        if (d && typeof d.id === 'string') out.push(d.id);
        if (d && typeof d.type === 'string') out.push(d.type);
    }
    return out;
}

/** The hand-over question when the quest carries no `handOver` wording of its own. */
export const QUEST_GIVE_DEFAULT = 'Give <item> to <name>?';

/**
 * The owner-approved hand-over warning (`roleSets.rules.questConfirm: "vouch"`). The same words for every suspect,
 * "they/them" throughout, so the popup says nothing about a role. <give>, <item> and <name> are filled in; <give> is
 * the quest's own `handOver` question when it has one, else "Give <item> to <name>?".
 */
export const QUEST_CONFIRM_VOUCH = Object.freeze({
    heading: '<give>',
    body: "You're vouching for them. This is your final word on them, and you can't take it back. If they're a cultist, you'll have cleared one, and things will get worse.",
    confirm: 'Hand it over',
    cancel: 'Keep it for now'
});

/**
 * The popup before a quest hand-over, or null when the setting is off or malformed (then no popup, as before).
 * setting: "vouch" or { heading?, body, confirm, cancel } (author text, shown as plain text). item and name fill
 * <item> and <name>; give (the quest's `handOver`, e.g. "Give Mei Lin her phone back?") fills <give>, and with none
 * <give> reads "Give <item> to <name>?" as before. Nothing here reads a role.
 * @returns {{ message: string, confirm: string, cancel: string } | null}
 */
export function questConfirmPrompt(setting, { item = '', name = '', give = '' } = {}) {
    let t = null;
    if (setting === 'vouch') t = QUEST_CONFIRM_VOUCH;
    else if (setting && typeof setting === 'object' && !Array.isArray(setting) &&
             ['body', 'confirm', 'cancel'].every((k) => typeof setting[k] === 'string' && setting[k].trim() !== '')) {
        t = { heading: typeof setting.heading === 'string' ? setting.heading : QUEST_CONFIRM_VOUCH.heading,
              body: setting.body, confirm: setting.confirm, cancel: setting.cancel };
    }
    if (!t) return null;
    const vars = { item: String(item || ''), name: String(name || '') };
    vars.give = (typeof give === 'string' && give.trim()) ? give.trim() : fillString(QUEST_GIVE_DEFAULT, vars);
    const heading = fillString(t.heading, vars).trim();
    const body = fillString(t.body, vars).trim();
    return { message: heading ? `${heading}\n\n${body}` : body, confirm: fillString(t.confirm, vars), cancel: fillString(t.cancel, vars) };
}

/** The display name of a held item by id (scenarioData.name, then name), else the id itself. */
export function heldItemName(items, id) {
    const list = Array.isArray(items) ? items : [];
    for (const it of list) {
        const d = it && (it.scenarioData || it);
        if (d && (d.id === id || d.type === id)) {
            const n = (typeof d.name === 'string' && d.name.trim()) || (it && typeof it.name === 'string' && it.name.trim());
            if (n) return n;
        }
    }
    return String(id || '');
}
