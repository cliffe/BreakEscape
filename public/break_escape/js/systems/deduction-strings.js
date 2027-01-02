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
    'fightConfirm', 'fightConfirmFight', 'fightConfirmNotYet', 'accuseConfirm', 'accuseConfirmNoErrand', 'accuseKnown', 'accuseConfirmYes', 'debriefNamedByFight',
    // EH1 revolver (T4 4.3): the room confirm, its button and the staff line (<names> joined "A, B and C")
    'shotConfirm', 'shotConfirmYes', 'shotWitnesses',
    // BF-E2 (showcase fixes E2-a): a mission can rename the two call buttons
    'makeCall', 'makeCallAsk', 'confirmCall', 'clueAlreadyHeld',
    // a case that ends by going below (personal quests): the line the casebook shows in place of Make the call until a
    // finale trigger stands. Say what the player still has to do; never a count.
    'callWaiting',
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
    'hearsayHeard', 'hearsayAsked', 'hearsayPencil', 'hearsayInked', 'hearsayStruck', 'hearsayHeading', 'hearsayLie',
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
    // topic clues (plan B 5.3): the Ask about menu, greyed choices and the break-in picker
    'askNoOpener', 'askHeardOnly', 'askCap', 'askKnown', 'needsClue', 'breakinKnown', 'askOutOfReach', 'askTalkClosed', 'askClosed',
    'askYourself', 'askBack', 'breakinHeading', 'breakinLeave', 'breakinNotOpen', 'breakinNothingNew', 'breakinFound', 'breakinFoundLine', 'askFailed',
    // the door log that opens one name (RULES_V63_SPEC.md section 1): its lead line, rows, confirm, result and refusals
    'logPickIntro', 'logPickSealed', 'logPickSealedAfter', 'logPickOpen', 'logPickConfirm', 'logPickYes', 'logPickNo',
    'logPickKnown', 'logPickTime', 'logPickDoor', 'logPickFound', 'logPickInCasebook', 'logPickFailed', 'logPickRefusedKnown', 'logPickNotServed', 'logPickClosed',
    // the casebook as a book (casebook: "book"): the clue text's lead words and clauses, the tabs and the page words
    'bookCertain', 'bookHearsay', 'bookTabAll', 'bookTabKey', 'bookToKey', 'bookKeyBack', 'bookKeyOnLine', 'bookKeyOnLines', 'bookKeyOnNone', 'bookKeySaysNo', 'bookTabQuests', 'bookTabPerson',
    'bookTabCounts', 'bookNotYet', 'bookNotYetHow', 'bookCluesOf', 'bookUsualPlace', 'bookCopies', 'bookInk', 'bookPencil', 'bookKeyIntro', 'bookNoCopies',
    'bookCopyOne', 'bookCopiesMany', 'bookHaveOne', 'bookHaveMany', 'bookAtLeastOf', 'bookNotAtLeastOf', 'bookCountsKeyOnly', 'bookKeyCopies', 'bookToldSame', 'questInOrder', 'questNotInOrder', 'threatStopped', 'stayedNoProof', 'askCostLine', 'errandKnew', 'callOpen', 'askLeftMany', 'askLeftOne', 'influenceHave', 'influenceCost', 'influenceNeeds', 'influenceWayFind', 'influenceWayFavour', 'influenceWayMoment', 'influenceWayRapport', 'influenceWayPosts', 'influenceWayCon', 'influenceWayConLater', 'influenceWayNone', 'moodLower', 'favourDone', 'questGateOutside', 'bookWrongShows', 'bookWrongShow',
    'bookCloseClue', 'bookNotYetAsk', 'bookMoreHeard', 'bookKeyGuilty', 'bookNotes',
    'bookTruthClear', 'bookSummaryNamed', 'bookSummaryWrong', 'bookSummaryClear',
    // the book's outcome page in a person's words: a why line that says no, a clue they did not have, and the heading over hearsay
    'bookWhyNo', 'bookWhyNoClue', 'bookHeadingTold',
    // the origin line of a clue (ENGINE_PLAN §4.4): how and where the player got it; <place> and <name> are scenario words
    'originIn', 'originPhone', 'originEmail',
    // the rite screen's last-mistake warning: how it ends the mission, e.g. "ends the evening"
    'lastMistakeEnds',
    // searchBody: said once, when the first body is there to search
    'searchTip'
];

// A mission's own reasons for `#needs_reason:<key>` (choice-gate.js): any key that starts with `needs_`.
// Plain text only (the view sets textContent), trimmed and cut to NEEDS_REASON_MAX characters.
export const NEEDS_REASON_PREFIX = 'needs_';
export const NEEDS_REASON_MAX = 120;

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
    // personal quests: people are accused as the game goes, and nobody is named at the final call
    notesHowQuests: 'Accuse people to their faces, before you make the final call.',
    // final call
    finalUndecided: 'Anyone still Undecided will be cleared.',
    finalGuessing: 'You are guessing on: <names>.',
    finalRests: 'Every mark rests on the evidence.',
    finalConfirm: 'This closes the case.',
    makeCall: 'Make the call',
    // a topic-clue case, asked before a final call with no way back from it
    makeCallAsk: "Make the final call now? You can't accuse anyone after this.",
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
    // somebody who already showed their side when their favour was done: shown in place of the question
    accuseKnown: '<name> has already shown you who they are. There is nothing left to accuse them of.',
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
    callRefused: "The case file can't take that call.",
    callWaiting: "Not yet. There's more to do before you can make the call.",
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
    searchTip: 'Search <name> before you move on.',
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
    hearsayAsked: 'Asked you for <item>.',
    hearsayPencil: 'Unconfirmed',
    hearsayInked: 'Confirmed',
    hearsayStruck: 'Wrong',
    hearsayHeading: 'What you were told',
    // a clue Mythos gave: its source is no person, and its casebook entry says how the player's own check came out
    mythosName: 'Mythos',
    mythosWasRight: 'You checked this another way, and Mythos was right.',
    mythosWasWrong: 'Mythos was wrong: always check what an AI tells you.',
    mythosCheckIt: 'Always check what an AI tells you.', // after a line that has just said Mythos was wrong
    // the casebook as a book: a clue's text reads "<lead>: <text>. <source>." then the backed or proved-false clause.
    // <by> is one or more sources joined by "; " (today's cases: "<label> found").
    bookCertain: 'Certain',
    bookHearsay: 'Hearsay',
    bookTabAll: 'Everyone',
    bookTabKey: 'Key',
    // from a clue on a person's page to the key and back. They say where the clue is on the key, never who fits
    bookToKey: '<clue>. Find it on the key.',
    bookKeyBack: 'Back to <name>',
    bookKeyOnLine: '<clue>: on the marked line.',
    bookKeyOnLines: '<clue>: on the marked lines.',
    bookKeyOnNone: '<clue>: not on the key.',
    bookKeySaysNo: '"No" means they must not have it.',
    bookTabQuests: 'Quests',
    bookTabPerson: 'Person',
    bookTabCounts: 'Counts',
    bookNotYet: '<topic>: not yet known',
    bookNotYetHow: 'Ask about it, or search their things',
    // a case with no search (no accusation.searchBody): bookNotYetHow would hint at a move the player does not have
    bookNotYetAsk: 'Ask about it, or look around',
    bookMoreHeard: '<n> more heard: see their page',
    bookCluesOf: '<found> of <total> clues',
    bookUsualPlace: 'Usually in: <usual>',
    bookCopies: 'x<n>',
    bookInk: 'Ink: certain, you saw it',
    bookPencil: 'Pencil: hearsay, someone told you',
    // owner point 27: each line of the key is its own row (intel-board-casebook-book.css), so "one line" is one row
    bookKeyIntro: 'Someone fits if they match all of one line.',
    // the book's count of how many fit: no "x", which the key's lines use for copies in play
    bookKeyGuilty: '<k> to find',
    bookNoCopies: 'none in play',
    // the book key says copies in words ("1 copy", "2 copies") and an "any n" rule as "Any three of these" (<n> is a word)
    bookCopyOne: '<n> copy',
    bookCopiesMany: '<n> copies',
    // the Counts tab's number in a topicClues case: people, not "copies" (<n> is the number as a word)
    bookHaveOne: '<n> person has one of these',
    bookHaveMany: '<n> people have one of these',
    // a topicClues case's Counts tab: only key clues have a fixed count, so only they show one (<n> is the suspects, a word)
    bookCountsKeyOnly: 'How many of the <n> have each clue on the key.',
    // under the key's title in a topicClues case: what the number by a clue means there and on the Person page (<n> is the suspects, a word)
    bookKeyCopies: 'The number by a clue: how many of the <n> have it.',
    // on a certain clue's Person card, for each one who told you the same clue (<source> is their names): no second card
    bookToldSame: '<source> told you the same.',
    // a topicClues case's Quests card once the errand is handed in (never before): the hand-in has shown it, as the stamp
    // and the trust count do. <noun> is the case's verdictNoun.guilty ("Order"); with none, the line is left out
    questInOrder: '<name> is one of the <noun>.',
    questNotInOrder: '<name> is not one of the <noun>, and trusts you now.',
    threatStopped: '<name> was stopped on proof.',
    // said once when a member is beaten without proof found beforehand (<threat> is "the " and doom.label)
    stayedNoProof: 'You had no proof on <name>, so <threat> stays.',
    askCostLine: 'Each question raises <threat> a little.',
    errandKnew: 'You already knew: <clue>.',
    callOpen: 'The case file is ready for your final call.',
    askLeftMany: '<name> will answer <n> more.',
    askLeftOne: '<name> will answer one more.',
    // influence (helpers/influence-view.js): held with a person, a question's cost, and what would raise it. The
    // ways follow "You have 1." as one sentence: "Find something out about Colin, or do them a favour."
    influenceHave: 'Influence <n>',
    influenceCost: '<n> influence',
    influenceNeeds: 'Needs <n> influence. You have <have>.',
    influenceWayFind: 'find something out about <name>',
    influenceWayFavour: 'do them a favour',
    influenceWayMoment: 'win them over as you talk',
    influenceWayRapport: 'talk about what they posted',
    influenceWayPosts: 'read their posts',
    influenceWayCon: 'con them',
    influenceWayConLater: 'get on better terms, then con them',
    influenceWayNone: 'search, or ask somebody else',
    moodLower: '<name> is less friendly now',
    favourDone: 'You did <name> a favour.',
    questGateOutside: 'Helped someone outside the <noun>: <n> of <k>. That opens the final call.',
    bookWrongShows: '<who> was wrong: <source> shows otherwise.',
    bookWrongShow: '<who> was wrong: <source> show otherwise.',
    bookAtLeastOf: 'any <n> of these',
    bookNotAtLeastOf: 'fewer than <n> of these',
    originIn: ', in <place>',
    originPhone: ', by phone',
    originEmail: ', by email',
    // the debrief reads in the past tense: <text> is the item's reported-speech line, so it reads "Ada Quill says ... That was wrong."
    // (an item may carry its own `debriefText`, which ships with the reveal only, to say it in the past: "Harriet told you Delphine posts under her own name. She doesn't.")
    hearsayLie: '<text> That was wrong.',
    // relic quests: a suspect's request is hearsay (origin how 'request'); the hand-in's errand origin names the relic.
    // <item> is the relic's authored name ("the brass compass"); the casebook puts "Certain." before the errand line
    originRequest: '<name> asked you for <item>.',
    originErrandItem: '<name> told you when you brought back <item>.',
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
    // the rite screen's last-mistake warning: "One more mistake, here or below, <this>."
    lastMistakeEnds: 'ends the mission',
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
    // "any 3 of" key lines (topic clues plan A 2.6): the sentence, its negation and the key's small caption
    atLeastAlt: 'any <n> of <labels>',
    notAtLeastAlt: 'fewer than <n> of <labels>',
    atLeastOf: '<n> of',
    notAtLeastOf: 'fewer than <n> of',
    // close hint default
    closeHint: "Everyone has a verdict. Close the case when you're ready.",
    // topic clues (plan B 5.3): reasons on greyed choices, the server's refusals, menu and picker words
    askNoOpener: 'Find out something about <name> first.',
    askHeardOnly: 'You\'ve only heard talk about <name>. Find something yourself first.', // hearsay held, nothing found
    askCap: '<name> has nothing more to tell you.',
    askKnown: 'You already know that for certain.',
    needsClue: 'Not yet. Find what this needs first.',
    breakinKnown: 'You already know this.',
    askOutOfReach: 'Go and find them first.',
    askTalkClosed: "They won't talk to you now.",
    askClosed: 'The case is closed.',
    // a failed call or a busy server (POST ask / break-in): nothing was asked, the player can try again
    askFailed: 'No answer. Try again in a moment.',
    // the game has no dealt case (server not_dealt); not overridable
    caseNotReady: "The case isn't ready.",
    askYourself: 'Yourself',
    askBack: 'Back',
    // under an Ask about answer: <name> is who it was about, <clue> the case's clue name
    notedHearsay: 'Noted as hearsay: <name>, <clue>.',
    breakinHeading: 'Look for:',
    // under the heading: whose things they are (<name> is the break-in's name) and that it is one go; not overridable
    breakinWhose: '<name>. You have time to look for one thing.',
    breakinLeave: 'Leave it',
    // what a break-in turned up, shown in the window
    breakinFound: 'You found something',
    breakinFoundLine: '<name>: <clue>.',
    // the break-in's own refusals (POST deduction/breakin): the object is not open yet; every clue of the topic is held
    breakinNotOpen: "It's still locked.",
    breakinNothingNew: "Nothing here you don't already know.",
    // a location log that opens one name (RULES_V63_SPEC.md section 1). <name> is the person's name, <whose> its
    // possessive, <found> the place words the server sends. Never a hint about which name is worth opening.
    logPickIntro: 'This log opens one name only. Once you open an entry, the others stay sealed.',
    // a sealed row says only this; the rule is the banner's (logPickIntro), and after the pick the banner is logPickSealedAfter
    logPickSealed: 'Sealed',
    logPickSealedAfter: 'You opened <whose> entry. The others stay sealed.',
    logPickOpen: 'Open <whose> entry',
    logPickConfirm: 'Open <whose> entry? You can only open one.',
    logPickYes: 'Open it',
    logPickNo: 'Cancel',
    logPickKnown: 'Already known',
    logPickTime: 'Time',
    logPickDoor: 'Door',
    logPickFound: 'Where <name> was: <found>.',
    logPickInCasebook: 'Added to your casebook.',
    logPickFailed: "Couldn't reach the log. Nothing was used up. Try again.",
    logPickRefusedKnown: 'You already know where <name> was. Nothing was used up.',
    logPickNotServed: "This log isn't open to you from here.",
    logPickClosed: 'The case is closed.',

    // topicClues.earlyCatch: on the person's casebook page once the fight has settled
    stoppedOnProof: 'Stopped early, on proof.'
};

/** The table with the mission's overrides applied. Only the overridable keys and `needs_*` reasons, only non-empty strings. */
export function deductionStrings(overrides) {
    const out = { ...TABLE };
    if (overrides && typeof overrides === 'object') {
        for (const k of OVERRIDABLE_KEYS) {
            const v = overrides[k];
            if (typeof v === 'string' && v.trim()) out[k] = v;
        }
        for (const [k, v] of Object.entries(overrides)) {
            if (!k.startsWith(NEEDS_REASON_PREFIX) || k === NEEDS_REASON_PREFIX || typeof v !== 'string') continue;
            const text = v.replace(/\s+/g, ' ').trim();
            if (text) out[k] = text.length > NEEDS_REASON_MAX ? `${text.slice(0, NEEDS_REASON_MAX - 1).trimEnd()}…` : text;
        }
    }
    return out;
}

/** Replace each `<key>` for which `vars` has a value; any other placeholder is left as written. */
// The verdict noun as the name of the whole group, for "one of the <noun>" and "outside the <noun>": "Cultist" gives
// "Cultists". A noun that already names a group ("Order") or ends in s stays. TopicCaseScore.group_noun is the same rule.
const GROUP_WORDS = /\b(order|circle|cult|lodge|coven|society|brotherhood|sisterhood|family|crew|cell|ring|group|court|guilty)$/i;

export function groupNoun(noun) {
    const n = String(noun);
    if (GROUP_WORDS.test(n)) return n;
    if (/(ch|sh|x|ss)$/i.test(n)) return `${n}es`;
    if (/s$/i.test(n)) return n;
    return /[^aeiou]y$/i.test(n) ? `${n.slice(0, -1)}ies` : `${n}s`;
}

// A hand-in answered after its chat closed (not overridable). The gift's own toast names the item, so the
// landed line says only that it went and where the thanks are. The failed line replaces the reach warning.
export const QUEST_AWAY_STRINGS = Object.freeze({
    landed: '<name> has it now. Talk to them again.',
    failed: 'The hand-over to <name> did not go through. Talk to them to try again.',
});

export function fillString(template, vars) {
    const v = vars || {};
    return String(template).replace(/<([^<>]+)>/g, (whole, key, at, line) => {
        if (!Object.prototype.hasOwnProperty.call(v, key) || v[key] == null) return whole;
        if (key === 'place') return placeAt(line.slice(0, at), v[key]);
        // "the <profile label>" with a label such as "The cabinet": the article is said once
        const value = String(v[key]);
        return /\bthe $/i.test(line.slice(0, at)) ? value.replace(/^the /i, '') : value;
    });
}

/** A place is authored as it starts a line ("The camera stills"): after other words the article goes lower-case. */
export function placeAt(before, place) {
    const text = String(place);
    const starts = /(^|[.!?:\n])\s*$/.test(before);
    return starts ? text : text.replace(/^The /, 'the ');
}

/**
 * The casebook's source line for a relic quest's origin record, or null for any other record (the caller's own lines
 * apply then): a request ({ how: 'request', item }) or a relic hand-in ({ how: 'errand', item }). An errand without
 * an item is an ordinary errand and gets null. The item and the person's name are scenario text, used as authored.
 */
export function relicOriginLine(S, origin, name) {
    if (!origin || typeof origin !== 'object' || typeof origin.item !== 'string' || !origin.item.trim()) return null;
    const vars = { item: origin.item.trim(), name: (typeof name === 'string' && name.trim()) || 'Someone' };
    if (origin.how === 'request') return fillString(S.originRequest, vars);
    if (origin.how === 'errand') return fillString(S.originErrandItem, vars);
    return null;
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
    if (k === 'atLeast' || (k === 'not' && isObj(leaf.not) && keyOf(leaf.not) === 'atLeast')) return atLeastTerm(S, clues, k === 'atLeast' ? leaf.atLeast : leaf.not.atLeast, k === 'not');
    return null;
}

// "any n of these clues" (plan A 2.6) as one Term: the n, then the listed clues' icons in order. Null when the shape is
// wrong or a listed clue has no icon, so the board falls back to words as it does for any rule it cannot draw.
function atLeastTerm(S, clues, spec, negated) {
    if (!isObj(spec) || !Number.isInteger(spec.n) || !Array.isArray(spec.of) || !spec.of.length) return null;
    const of = [];
    for (const c of spec.of) {
        const def = typeof c === 'string' && hasKey(clues, c) ? clues[c] : null;
        if (!def || typeof def.icon !== 'string' || !def.icon) return null;
        of.push({ clue: c, icon: def.icon, alt: def.label || '' });
    }
    const vars = { n: spec.n, labels: of.map((x) => x.alt).join(', ') };
    const alt = fillString(negated ? S.notAtLeastAlt : S.atLeastAlt, vars);
    return { kind: negated ? 'notAtLeast' : 'atLeast', n: spec.n, of, caption: fillString(negated ? S.notAtLeastOf : S.atLeastOf, vars), alt, clause: alt };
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
    // a quest with one step, or with three or more
    stepsAll: 'All done',
    stepsSome: 'One step done',
    stepsCount: '<done> of <total> steps done',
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
    // a relic quest (no steps): one plain line naming the person and the relic
    relicWant: 'Wants <item>.',
    relicFind: 'Find <item> for <name>.',
    relicFindNone: 'Find what <name> asked for.',
    relicHeld: 'You have <item>. Take it to <name>.',
    relicHeldNone: 'You have what <name> asked for. Take it to them.',
    relicGiven: 'You gave <item> to <name>.',
    relicGivenNone: 'You gave <name> what they asked for.',
    // beaten in a fight before any hand-in: the errand is over, whoever they turned out to be
    relicOff: 'Too late. You fought <name>.',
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
// The finale triggers public globals show, in the server's order (deduction_accusation.rb deduction_finale_trigger). Each
// global is server-owned and set only from the player's own public acts. Twin of apply-actions.js's list for open_rite.
// The 'tide' slot is riteTideFull, not a global of its own.
export const RITE_AUTO_ORDER = Object.freeze([['pq_all_revealed', 'all_revealed'], ['doom_threshold_rite', 'tide'], ['pq_seal', 'seal'], ['pq_last_bell', 'last_bell'], ['pq_wrong_ko_finale', 'wrong_ko']]);
const riteOn = (v) => v === true || v === 'true';
/**
 * The page's tide rule for going below, the twin of the server's deduction_tide_full? (deduction_accusation.rb): the
 * threat at its max, or the rite's mark already crossed (one-way, so a later fall keeps it). `doom_level` and
 * `doom_threshold_rite` are server-written globals; `doomMax` is the public doom view's `max` (scenario.doom.max).
 * apply-actions.js keeps a twin; test/fixtures/doom/rite_tide_cases.json runs the same cases through all three.
 */
export function riteTideFull(globals, doomMax) {
    const g = globals && typeof globals === 'object' ? globals : {};
    if (riteOn(g.doom_threshold_rite)) return true;
    const max = Number(doomMax);
    const level = Number(g.doom_level);
    return doomMax !== null && doomMax !== undefined && g.doom_level !== null && g.doom_level !== undefined && g.doom_level !== ''
        && Number.isFinite(max) && Number.isFinite(level) && level >= max;
}
/** The first finale trigger standing in `globals` (the tide by riteTideFull), or null: what the casebook's call opens the rite with. */
export function riteTriggerNow(globals, doomMax) {
    const g = globals && typeof globals === 'object' ? globals : {};
    const hit = RITE_AUTO_ORDER.find(([name, trigger]) => (trigger === 'tide' ? riteTideFull(g, doomMax) : riteOn(g[name])));
    return hit ? hit[1] : null;
}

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
 * Is there nobody left to get wrong? True when the player has settled every suspect and been told how it went: knocked
 * out (right or wrong), or given their item and shown for a cultist. Read only from results the player has already seen:
 * somebody given their item who has shown nothing yet can still be accused, so they keep it false.
 */
export function everyoneJudged(ded, g) {
    const suspects = Array.isArray(ded && ded.suspects) ? ded.suspects : [];
    return suspects.length > 0 && suspects.every((s) => g[`pq_${s}_beaten`] === true || g[`pq_${s}_wronged`] === true
        || (g[`pq_${s}_handed`] === true && g[`pq_${s}_revealed`] === true));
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

/** The same warning in a topicClues case: the popup is about one person, so it says who. */
export const QUEST_CONFIRM_VOUCH_NAMED = Object.freeze({
    ...QUEST_CONFIRM_VOUCH,
    body: "You're vouching for <name>. This is your final word, and you can't take it back. If <name> is a cultist, you'll have cleared one, and things will get worse."
});

/**
 * The popup before a quest hand-over, or null when the setting is off or malformed (then no popup, as before).
 * setting: "vouch" or { heading?, body, confirm, cancel } (author text, shown as plain text). item and name fill
 * <item> and <name>; give (the quest's `handOver`, e.g. "Give Mei Lin her phone back?") fills <give>, and with none
 * <give> reads "Give <item> to <name>?" as before. Nothing here reads a role.
 * @returns {{ message: string, confirm: string, cancel: string } | null}
 */
export function questConfirmPrompt(setting, { item = '', name = '', give = '', named = false } = {}) {
    let t = null;
    if (setting === 'vouch') t = named && name ? QUEST_CONFIRM_VOUCH_NAMED : QUEST_CONFIRM_VOUCH;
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
