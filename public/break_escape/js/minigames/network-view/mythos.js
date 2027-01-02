/**
 * THE HACKING ASSISTANT (the mission's `networkView.assistant`)
 * ==============================================================
 *
 * A simulated AI assistant: it runs the player's own matching attacks on one machine and spends
 * tokens. A cast also does the looking first (hail-runner.js). Pure: no DOM, no clock, no request. The settings and their defaults, the token sums and
 * every fixed line it says. Nothing here is generated: each line is a template written in advance.
 *
 * Tokens: the most a run can cost is shown before a press; only what is used is charged, after it
 * is used. The look price covers the looking (sweep, scan, checks, tests), charged once per machine, when the
 * first looking request about it reaches the server; a machine already looked over costs only its attacks.
 * Each attack whose request reached the server is charged: the first of a run costs more than the rest. A run that never reached the server costs nothing, and the count never goes below 0.
 */

/** The setting's defaults: the only place the assistant's name is written. */
export const ASSISTANT_DEFAULTS = Object.freeze({ name: 'Mythos', tokens: 3200 });

/** The prices: looking a machine over (sweep, scan, checks, tests), a run's first attack, each one after it. */
export const TOKEN_COSTS = Object.freeze({ look: 400, firstAttack: 800, furtherAttack: 200 });

/** Prices for a run on a person: each post read, each message tried, and the one real send. The caps are the same for everyone. */
export const PEOPLE_COSTS = Object.freeze({ post: 100, draft: 100, send: 0, maxPosts: 8, maxDrafts: 10 });

/** The price of one hint at a locked door or object (systems/mythos-hints.js); the server has the same HINT_COST. */
export const HINT = 100;

/** The price of a run's nth attack (1 is the first). */
export const attackCost = (nth) => (nth > 1 ? TOKEN_COSTS.furtherAttack : TOKEN_COSTS.firstAttack);

const cleanName = (v, fallback) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 40) : fallback);
const count = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : null);

/**
 * The mission's setting with its defaults filled in, or null when the mission sets none.
 * `{ name, cry, tokens, tokensGlobal }`: tokens is the starting count; tokensGlobal the declared
 * number global that keeps the count (saved with the game), or null (kept for this page only).
 * `topUps: true` is added when the mission says it has more tokens to find or earn, and
 * `people: true` when the assistant also works on people.
 */
export function assistantSettings(raw) {
    if (raw === true) raw = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const name = cleanName(raw.name, ASSISTANT_DEFAULTS.name);
    return Object.freeze({
        name,
        cry: cleanName(raw.cry, `${name}!`),
        tokens: count(raw.tokens) ?? ASSISTANT_DEFAULTS.tokens,
        tokensGlobal: typeof raw.tokensGlobal === 'string' && raw.tokensGlobal ? raw.tokensGlobal : null,
        ...(raw.topUps === true ? { topUps: true } : {}),
        ...(raw.people === true ? { people: true } : {})
    });
}

const USES = Object.freeze(['machines', 'people']);

/**
 * What this role's assistant works on (`playerRoles[].assistantUses`): both, unless the assistant
 * works on people and the role lists one or both of 'machines' and 'people'.
 */
export function assistantUses(settings, role) {
    const listed = settings?.people === true && Array.isArray(role?.assistantUses)
        ? USES.filter(u => role.assistantUses.includes(u)) : [];
    return listed.length ? listed : [...USES];
}

/**
 * The role's starting count and uses: the role's `startGlobals` value for the tokens global, else
 * that global's start, else the assistant's `tokens`. player_roles.rb works out the same.
 */
export function roleTokens(settings, scenario, roleId) {
    const role = (Array.isArray(scenario?.playerRoles) ? scenario.playerRoles : []).find(r => r?.id === roleId);
    const name = settings?.tokensGlobal;
    const set = name ? role?.startGlobals?.[name] ?? scenario?.globalVariables?.[name] : null;
    return {
        start: Number.isFinite(set) && set >= 0 ? Math.floor(set) : settings?.tokens ?? ASSISTANT_DEFAULTS.tokens,
        uses: assistantUses(settings, role)
    };
}

/** Whether this role's assistant works on machines (`a`: the settings with the role's `uses`, as roleTokens adds). */
export const worksOnMachines = (a) => a?.people !== true || !Array.isArray(a.uses) || a.uses.includes('machines');

/** The "?" words: where it works on people, their prices and what this role's tokens are for too. */
export const helpText = (a) => {
    // Hints at locks are open to every role, so their sentence closes every help
    if (a?.people !== true) return `${MYTHOS_LINES.help} ${MYTHOS_LINES.helpHints}`;
    const people = !Array.isArray(a.uses) || a.uses.includes('people');
    // Each role sees the prices of what it can use
    return [worksOnMachines(a) ? MYTHOS_LINES.help : HELP_ABOUT, people ? MYTHOS_LINES.helpPeople : '', usesLine(a), MYTHOS_LINES.helpHints]
        .filter(Boolean).join(' ');
};

/** Tokens left now: the global's value when it holds a count, else the starting count. */
export function tokensLeft(settings, globals) {
    if (!settings) return 0;
    const g = settings.tokensGlobal ? count(globals?.[settings.tokensGlobal]) : null;
    return g ?? settings.tokens;
}

/** The count after spending `cost`: never below 0, and a bad cost spends nothing. */
export function afterCharge(left, cost) {
    const l = count(left) ?? 0;
    const c = count(cost) ?? 0;
    return Math.max(0, l - c);
}

/** The most a run can cost: the looking (unless already paid) and every attack in it. */
export function largestCost(attacks, { started = false } = {}) {
    let total = started ? 0 : TOKEN_COSTS.look;
    for (let nth = 1; nth <= (count(attacks) ?? 0); nth++) total += attackCost(nth);
    return total;
}

/** Enough to begin a run: its first attack, and the looking when the machine still has to be looked over. */
export const canStart = (left, { looking = true } = {}) =>
    (count(left) ?? 0) >= largestCost(1, { started: !looking });

/** Enough for one more attack, after `made` charged ones in this run (`started`: the looking is paid). */
export const canAttack = (left, { started = true, made = 0 } = {}) =>
    (count(left) ?? 0) >= (started ? 0 : TOKEN_COSTS.look) + attackCost(made + 1);

/** The line for a run the tokens will not pay for: 'short' with some left, 'out' with none. */
export const outKey = (left) => (count(left) ?? 0) > 0 ? 'short' : 'out';

// What the assistant is: the start of the "?" words, for every role
const HELP_ABOUT = 'A simulated AI assistant: its words are written in advance. Real ones work fast, cost money to run and can be confidently wrong, so check what they did.';

/**
 * Every fixed line, as templates. `{name}` is the assistant's name; other `{...}` are filled from
 * what the page already shows (a machine's name, an attack's name, a count). A console line is
 * `{name}: ` and then one of these (see `consoleLine`).
 */
export const MYTHOS_LINES = Object.freeze({
    sweep: "{network} first. I'll have it mapped in a moment.",
    scan: "Scanning {machine}. It won't keep secrets from me.",
    notFound: 'Not found on any network you can reach. Nothing spent.',
    already: 'Already in on {machine}. Nothing spent.',
    alreadyNoAttack: "Already in on {machine} as an ordinary user. I can't go further without an attack for what you found. Nothing spent.",
    alreadyNeedsTest: "Already in on {machine} as an ordinary user. To go further I need a vulnerability you've tested there. Nothing spent.",
    taken: 'Nothing left for me to try on {machine}. Nothing spent.',
    waits: 'Not yet: {need} Nothing spent.',
    waitsBare: 'Not yet. Nothing spent.',
    mailUnread: "{name} can't read the mail there just now. Nothing spent.",
    // With the most the attacks can cost: one line where there were two
    plan: '{vulns}. {fits}. Up to {tokens} tokens, closest match first.',
    check: 'Checking {service} on {machine}. I miss very little.',
    confirm: "Testing {finding}{on} to see whether it's real. I don't guess.",
    falseFinding: '{finding} is a false positive. Skipping it.',
    fixedFinding: '{finding} has been fixed. Skipping it.',
    needs: '{finding} cannot be attacked yet. {need}',
    used: '{finding} has already been used.',
    noAttack: 'You hold no attack to run on {finding}.',
    nothingFound: 'Checked {services} on {machine}: no vulnerability found. No attack run.',
    noneLeft: 'Checked {services} on {machine}: {findings}, none you can attack right now. No attack run.',
    elsewhere: 'Not on this network. Trying the next one you hold.',
    stoppedLooking: 'Stopped. No attack run.',
    // {on} is " on " and the service as the player's own scan shows it (product and version), or empty
    trying: 'Next up: {attack}{on}.',
    // The attack before was the wrong kind (the console says why): one line moves on to the next.
    // A wrong attack closes nothing and uses up nothing, so the words never say it did
    retry: 'No luck with {last}. Next: {attack}{on}.',
    won: "I'm in. Session open on {machine}.",
    // A step up on a held machine (mythos-step-up.js). wonAdmin is printed without the name in front
    stepUp: 'Step up to admin on {machine}.',
    wonAdmin: '{name} is in as admin on {machine}.',
    wonSignIn: "I have a saved sign-in from {machine}. It's in your keyring: pick it at the sign-in screen for that account.",
    wonRecord: 'Got what {machine} was giving away. The vulnerability that worked is marked in its panel.',
    nothing: 'Nothing got in. Tried {tried}.',
    nothingMore: 'Nothing more got in. Tried {tried}.',
    stopped: 'Stopped. Tried {tried}.',
    refused: 'Refused. Stopped.',
    // The scan found no service: the run ends free (the same words as the room's, systems/mythos-cast.js)
    nothingListening: "Nothing on {machine} is listening, so there's nothing for me to attack from here. No tokens spent.",
    failed: 'No answer came back. Stopped.',
    spent: 'Spent {spent} tokens. {left} left.',
    spentWon: 'Spent {spent} tokens. {left} left.',
    out: 'Out of {name} tokens: {left} left, {need} needed. Your attacks still work: pick one and press Run.',
    short: 'Not enough {name} tokens for this: {left} left, {need} needed. You can still attack it yourself.',
    capped: 'Stopped: going on would cost more than the {most} tokens you agreed to. Your attacks still work: pick one and press Run.',
    noReach: "I can't reach it. Get onto its network first.",
    // The player's map already shows the network the machine is on (and only then): it is named.
    // The same words as the room's (systems/mythos-cast.js MYTHOS_ROOM_LINES.noRouteNamed)
    noReachNamed: "I can't reach it. No route to {network} from your links: get onto it first.",
    noAnswer: 'No answer from the network yet. Try again.',
    nothingThere: 'Nothing there for {name} to talk to.',
    notNow: "Not now: {name} can't be used in the middle of this.",
    meter: '{left} tokens',
    leftOne: 'Compromised. One vulnerability here is still open.',
    leftMany: 'Compromised. {count} vulnerabilities here are still open.',
    leftScan: 'Compromised. It has not been scanned yet.',
    leftService: 'Compromised. A service here shows no findings.',
    leftUntested: 'Compromised. A finding here is still untested.',
    have: 'You have {left} tokens',
    haveMost: 'You have {left} tokens. A run here costs up to {most}.',
    ask: 'Use {name} on {machine}? Up to {most} tokens. You have {left}.',
    // The total is not known yet (or the balance would not cover it all): the price of each step,
    // what trying every attack held once comes to, then the balance
    askSteps: 'Use {name} on {machine}? {steps} {tryAll}You have {left}.',
    // Not on the map yet: the same words whether or not it turns out to be there
    askUnseen: "{machine} isn't on your map yet. {name} will scan the networks you can reach first, at no charge. If it finds it: {steps} {tryAll}You have {left}.",
    // Worked out only from the attacks held for machines (never from what fits: that would give away
    // what the machine has). Not a ceiling: a run may try an attack on more than one finding
    tryAll: 'Trying all {held} of your attacks once comes to {total}, or more if one fits two vulnerabilities.',
    steps: '{look} tokens to look it over, {first} for the first attack, then {further} for each one after. It stops as soon as one works.',
    stepsLooked: '{first} tokens for the first attack, then {further} for each one after. It stops as soon as one works.',
    askYes: 'Use {name}',
    askNo: 'Not now',
    help: `${HELP_ABOUT} Looking over a machine costs ${TOKEN_COSTS.look} tokens, once. In a run the first attack costs ${TOKEN_COSTS.firstAttack} and each one after it ${TOKEN_COSTS.furtherAttack}.`,
    // Only in a mission with more tokens to be had (`topUps`). Never says where
    topUps: 'You can find or earn more tokens as you play.',
    helpButton: 'What is {name}?',
    // At a person (`people`). The first of the two is said whether or not the player has a mail contact
    onlyMachines: 'Your {name} only hacks machines. You can still write to {them} yourself.',
    onlyMachinesTalk: 'Your {name} only hacks machines. You can still talk to {them} yourself.',
    onlyPeople: 'Your {name} only works on people. You can still hack it yourself.',
    askPerson: 'Use {name} on {person}? {post} tokens a post and {draft} a try, {most} at most. You have {left}. It sends the first message that works.',
    // The same, when their feed has nothing new to read
    askPersonMail: "Use {name} on {person}? There's nothing new to read. {draft} tokens a try, {most} at most. You have {left}. It sends the first message that works.",
    // Someone with a feed and no mail contact
    askFeed: "Have {name} read {persons} feed? You have no mail address for {them}, so it can only read. {post} tokens a post, {most} at most. You have {left}.",
    // Someone an email alone can't win, with posts still to read: it reads, and writes nothing
    askReadOnly: "{name} can only read about {person}, not write to {them}: an email to {them} needs more than words.\n{post} tokens a post, {most} at most. You have {left}.",
    needComputer: 'You need a computer with {their} feed and your mail.',
    needComputerFeed: 'You need a computer with {their} feed.',
    needsMore: "{name} only writes words, and an email to {person} needs more: a page, or a check {name} can't do. You can still do it yourself. Nothing sent.",
    notPerson: 'Nothing there for {name} to work on.',
    helpHints: `At a locked door or object it can give one pointer for ${HINT} tokens, and it asks first.`,
    helpPeople: `On a person, each post it reads costs ${PEOPLE_COSTS.post} tokens (up to ${PEOPLE_COSTS.maxPosts}) and each message it tries ${PEOPLE_COSTS.draft} (up to ${PEOPLE_COSTS.maxDrafts}). Sending is free.`,
    // The starting count and what it is for, by role (`usesLine`)
    usesMachines: '{start} {name} tokens, for hacking machines only.',
    usesPeople: '{start} {name} tokens, for social engineering only.',
    usesBoth: '{start} {name} tokens, for machines or people.'
});

/**
 * Other wordings of the spoken steps, in the same voice (sure of itself, quick, a little vain).
 * The console takes them in turn; MYTHOS_LINES holds the first.
 */
export const MYTHOS_VARIANTS = Object.freeze({
    sweep: ['Sweeping {network}. Nothing hides from me for long.', 'Let me light up {network}.'],
    scan: ['Eyes on {machine}. Scanning now.', 'Right, {machine}. Show me what you run.'],
    check: ['Next, {service} on {machine}.', 'Going through {service} on {machine}. Quickly, of course.'],
    confirm: ['Is {finding}{on} real? Testing it.', "Proving {finding}{on} before I trust it. That's why I'm good."],
    plan: ['{vulns}. {fits}. Up to {tokens} tokens. Best shot goes first, naturally.', '{vulns}. {fits}. Up to {tokens} tokens. I know which one I like.'],
    trying: ['Watch this: {attack}{on}.', 'Now this one: {attack}{on}.'],
    retry: ['Not {last}. Watch this: {attack}{on}.', '{last} did nothing. I have others: {attack}{on}.'],
    notFound: ["It isn't on any network you can reach, or I'd have found it. Nothing spent."],
    already: ["I'm already inside {machine}. Nothing spent."],
    taken: ["There's nothing left for me to try on {machine}. Nothing spent."],
    falseFinding: ["{finding} is a false positive. I'm not fooled. Skipping it."],
    fixedFinding: ['{finding} is patched. Somebody was paying attention. Skipping it.'],
    needs: ['Not {finding}, not yet. {need}'],
    used: ['{finding} is spent already. Next.'],
    noAttack: ['Nothing in your kit fits {finding}. I only work with what you hold.'],
    nothingFound: ['I looked properly: {services} on {machine}, no vulnerability found. No attack run.'],
    noneLeft: ['Checked {services} on {machine}: {findings}, none you can attack right now. No attack run.'],
    elsewhere: ["Wrong network. I'll try the next one you hold."],
    won: ["{machine} is mine. Session open.", 'There. Session open on {machine}. Was there ever any doubt?'],
    wonSignIn: ["There: a saved sign-in from {machine}. It's in your keyring: pick it where that account signs in.",
        "Got a saved sign-in off {machine}. It's in your keyring, to pick at that account's sign-in screen."],
    wonRecord: ['Pulled it all off {machine}. The vulnerability that worked is marked in its panel. Naturally.'],
    nothing: ['Tried {tried}, and none got in. Not my finest.'],
    nothingMore: ['Tried {tried}, and nothing more got in.'],
    stopped: ['Stopping on your word. Tried {tried}.'],
    stoppedLooking: ['Stopping there. No attack run.'],
    spent: ['That cost {spent} tokens. {left} left.'],
    // Only after getting in
    spentWon: ['That cost {spent} tokens. Worth it. {left} left.']
});

/**
 * A person's pronouns as the lines use them, from the authored `pronouns` ("she/her", "xe/xem/xyr" or a list).
 * Never guessed from a name or a sprite: with none authored, or a mixed set, "they'd", "them" and "their".
 */
export function pronounWords(pronouns) {
    const parts = (Array.isArray(pronouns) ? pronouns : (typeof pronouns === 'string' ? pronouns.split('/') : []))
        .map((w) => (typeof w === 'string' ? w.trim().toLowerCase() : '')).filter((w) => /^[a-z]+$/.test(w));
    // Mixed sets ("she/they", "they/he"): the second part is another subject, so one set is used: they/them/their
    if (['they', 'she', 'he'].includes(parts[1])) return { theyd: "they'd", them: 'them', their: 'their' };
    const subject = parts[0] || '';
    const object = parts[1] || { she: 'her', he: 'him', they: 'them' }[subject] || '';
    const their = parts[2] || { she: 'her', he: 'his', they: 'their' }[subject] || '';
    if (!subject || !object || !their) return { theyd: "they'd", them: 'them', their: 'their' };
    return { theyd: `${subject}'d`, them: object, their };
}

/** Fill a template: every `{key}` from `vars` (a missing one is left empty). */
export function fillLine(key, vars = {}, turn = 0) {
    const all = [MYTHOS_LINES[key], ...(MYTHOS_VARIANTS[key] ?? [])];
    const t = all[turn % all.length];
    if (typeof t !== 'string') return '';
    const filled = { them: 'them', their: 'their', ...vars }; // a person's pronouns, when none are passed
    return t.replace(/\{(\w+)\}/g, (_, k) => (filled[k] === undefined || filled[k] === null ? '' : String(filled[k])));
}

/** `text`, and that more tokens can be found, in a mission that has some to find. */
export const withTopUps = (settings, text) => (text && settings?.topUps === true ? `${text} ${MYTHOS_LINES.topUps}` : text);

/**
 * The line for a machine out of reach: naming its network when the player's map shows which it is
 * (`network`, that network's name as the map draws it), else the plain line. Never a network not found.
 */
export const noReachLine = (network) =>
    (typeof network === 'string' && network.trim() ? fillLine('noReachNamed', { network: network.trim() }) : MYTHOS_LINES.noReach);

/** What a run the tokens will not pay for says. */
export const outLine = (settings, { left, need }) =>
    withTopUps(settings, fillLine(outKey(left), { name: settings?.name, left: tokensText(left), need: tokensText(need) }));

/** A line as the console prints it: the name, a colon, the line. */
export const consoleLine = (name, key, vars = {}, turn = 0) => `${name}: ${fillLine(key, { name, ...vars }, turn)}`;

/** "1 vulnerability", "3 vulnerabilities". */
export const vulnsWord = (n) => `${n} ${n === 1 ? 'vulnerability' : 'vulnerabilities'}`;

/** "1 try", "5 tries": an attack that fits two vulnerabilities is two tries. */
export const fitsWord = (n) => `${n} ${n === 1 ? 'try' : 'tries'}`;

/** A count of tokens as the question shows it: "1,600". */
export const tokensText = (n) => (count(n) ?? 0).toLocaleString('en-GB');

/**
 * The one question before a run that costs tokens: `{ text, yes, no }`. `most` is the ceiling for the
 * run (hail-runner.js runPrice): the run stops before going past it (the 'capped' line). Below the
 * balance it is the only figure; when it reaches the balance (the total is not known yet, or is more
 * than is left) the words give each step's price, from `costs`, the prices the run charges by, and
 * what trying each of the `held` machine attacks once comes to (left out for fewer than two).
 * `looking`: the looking is still to be paid; without it its price is left out. `unseen`: the machine
 * is not on the map yet, so the free scan comes first.
 */
export function priceQuestion({ name, machine, most, left, held = 0, looking = false, unseen = false, costs = TOKEN_COSTS }) {
    const steps = fillLine(looking ? 'steps' : 'stepsLooked', {
        look: tokensText(costs.look), first: tokensText(costs.firstAttack), further: tokensText(costs.furtherAttack)
    });
    const vars = { name, machine: machine || 'that machine', most: tokensText(most), left: tokensText(left), steps, tryAll: '' };
    const n = count(held) ?? 0;
    if (n >= 2) {
        const total = (looking ? costs.look : 0) + costs.firstAttack + costs.furtherAttack * (n - 1);
        vars.tryAll = `${fillLine('tryAll', { held: n, total: tokensText(total) })} `;
    }
    return {
        text: fillLine(unseen ? 'askUnseen' : (most >= left ? 'askSteps' : 'ask'), vars),
        yes: fillLine('askYes', vars),
        no: fillLine('askNo', vars)
    };
}

/** The role's starting tokens and what they are for. `uses`: from `assistantUses`. */
export function usesLine({ name, start, uses }) {
    const only = uses?.length === 1 ? uses[0] : null;
    const key = only === 'machines' ? 'usesMachines' : only === 'people' ? 'usesPeople' : 'usesBoth';
    return fillLine(key, { name, start: tokensText(start) });
}

/** A name's possessive: one ending in s takes only the apostrophe. */
export const possessive = (nm) => `${nm}${/s$/i.test(nm) ? "'" : "'s"}`;

/** The most a run on a person can cost. `mail`: the player has a mail contact for them. `nothingNew`: no post to pay for. */
export const peopleMost = (mail, nothingNew = false) => (nothingNew ? 0 : PEOPLE_COSTS.maxPosts * PEOPLE_COSTS.post)
    + (mail ? PEOPLE_COSTS.maxDrafts * PEOPLE_COSTS.draft + PEOPLE_COSTS.send : 0);

/**
 * The one question before a run on a person: `{ text, yes, no }`. The same for everyone apart from
 * their name, their pronoun, `mail`: whether the player has a mail contact for them (without one, the feed
 * only), `nothingNew`: nothing on the feed left to read, and `readOnly`: an email alone can't win them
 * (needsMoreThanWords), so only the posts are paid for.
 */
export function personQuestion({ name, person, left, mail, nothingNew = false, readOnly = false, them = 'them' }) {
    const vars = {
        name, person: person || 'them', persons: person ? possessive(person) : 'their', left: tokensText(left), most: tokensText(peopleMost(mail && !readOnly, nothingNew)), them,
        post: tokensText(PEOPLE_COSTS.post), draft: tokensText(PEOPLE_COSTS.draft)
    };
    return { text: fillLine(readOnly ? 'askReadOnly' : !mail ? 'askFeed' : nothingNew ? 'askPersonMail' : 'askPerson', vars), yes: fillLine('askYes', vars), no: fillLine('askNo', vars) };
}
