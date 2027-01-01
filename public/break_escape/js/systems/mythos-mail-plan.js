/**
 * Mythos at a person: the order of tries on the email (MYTHOS_PEOPLE.md section 3). A PURE module: no DOM,
 * no window, no storage. Options and earlier verdicts in; the next try, "send" or "stop, because" out.
 *
 * Steps, in order: sender (an account with its From filling; an account that cannot spoof is one option),
 * greeting, pretext (with its subject, judged as one), ask (with its attachment). Each option is
 * `{ key, slots? }`; `slots` (slot id -> value id) is checked across steps, since templates share one slot
 * list: a combination whose steps set one slot to two values is never tried.
 *
 * The search is depth-first over the four steps, options already known to be good first. It leaves out
 * only what cannot land whatever the other steps hold, learnt from any judged combination:
 *   - a sender whose required sender trust or sender authentication fails (both depend on the sender only),
 *     and with it every other address under the same name (`who`), unless only the address was wrong;
 *   - a sender that passed its checks but did not get the mail opened, until some subject has opened it;
 *   - a greeting whose required addressedTo fails, a pretext whose required pretextRelevant fails;
 *   - with a sender that does not get the mail opened, a pretext whose subject does not open it either.
 * Everything else stays in play, so whenever some combination lands the plan reaches one (given enough
 * tries), and when none does it runs out and stops without sending. No combination is judged twice.
 * Going back a step (a settled part failing later, an executable's pretext-mismatch) falls out of this.
 */

export const STEPS = Object.freeze(['sender', 'greeting', 'pretext', 'ask']);
const NONE = Object.freeze({ key: '-', slots: {} });

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const arr = (v) => (Array.isArray(v) ? v : []);

/** One combination's key: the four option keys in step order. */
export function comboKey(parts) {
    return JSON.stringify(STEPS.map((s) => (parts && parts[s] && typeof parts[s].key === 'string' ? parts[s].key : '-')));
}

/**
 * Reduce an evaluateMessage result (phish-rules.js) to what the plan learns from it.
 * sender: 'strong' (gets it opened and its checks pass), 'weak' (checks pass, does not open it), 'bad'.
 * subjectOpens: true / false when the subject's pull was seen, null when the sender opened it.
 */
/** Why a sign-in page failed that Mythos cannot mend: phish-rules.js linkCauseOf reads only the page and the
 *  person's own expected link for these, never the sender, greeting or reason. Any other cause (or none) is as before. */
export const PAGE_CAUSES = Object.freeze(['wrongAddress', 'wrongService', 'wrongPerson', 'weakPage']);

export function verdictOf(result) {
    if (!isObj(result)) return null;
    const factors = arr(result.factors);
    const failsRequired = (id) => factors.some((f) => f && f.id === id && f.mode === 'required' && !f.pass);
    const via = (result.open && result.open.via) || 'none';
    const authOk = !failsRequired('senderAuth');
    let sender;
    if (via === 'sender') sender = authOk ? 'strong' : 'bad';
    else sender = authOk && !failsRequired('senderTrust') ? 'weak' : 'bad';
    const att = factors.find((f) => f && f.id === 'attachmentPlausible');
    const trust = factors.find((f) => f && f.id === 'senderTrust');
    return {
        landed: result.landed === true,
        opened: !!(result.open && result.open.opened),
        sender,
        // 'address' when the name is one they trust and only the address is wrong: then the name may still work
        // Only the sender check failed: that turns on the address, so the same name at another address may pass
        senderAuthOnly: !authOk && !failsRequired('senderTrust'),
        senderDetail: trust && trust.state === 'mismatch' && trust.detail === 'address' ? 'address' : null,
        greeting: !failsRequired('addressedTo'),
        pretext: !failsRequired('pretextRelevant'),
        subjectOpens: via === 'subject' ? true : (via === 'none' ? false : null),
        attachment: att ? att.state : 'none',
        // The page needs work: only changing the page can help (the runner adds `page`, the page it was judged with)
        linkCause: failsRequired('linkCredible') && PAGE_CAUSES.includes(result.linkCause) ? result.linkCause : null
    };
}

function consistent(chosen) {
    const seen = {};
    for (const o of chosen) {
        for (const [id, v] of Object.entries(isObj(o.slots) ? o.slots : {})) {
            if (Object.prototype.hasOwnProperty.call(seen, id) && seen[id] !== v) return false;
            seen[id] = v;
        }
    }
    return true;
}

/**
 * @param {object} options   { sender: [opt], greeting: [opt], pretext: [opt], ask: [opt] }; an empty or
 *                           absent step is one "nothing" option. The builder orders each list: options
 *                           that use details about this person first.
 * @param {object} [opts]
 * @param {Array}  [opts.known]     earlier verdicts [{ keys: { sender, greeting, pretext, ask }, verdict, tried }]:
 *                                  the marks of earlier casts (tried: true) and the free first judge (tried
 *                                  only when all four keys are set)
 * @param {number} [opts.maxTries]  paid tries this cast (PEOPLE_COSTS.maxDrafts)
 */
export function createMailPlan(options, { known = [], maxTries = 10, page = null } = {}) {
    const lists = {};
    for (const s of STEPS) {
        const l = arr(options && options[s]).filter((o) => o && typeof o.key === 'string');
        lists[s] = l.length ? l : [NONE];
    }
    const byKey = {};
    for (const s of STEPS) byKey[s] = new Map(lists[s].map((o) => [o.key, o]));
    const memo = { sender: new Map(), greeting: new Map(), pretext: new Map(), subject: new Map() };
    // Senders that failed, by who (one name: every address it goes with fails the same way, unless only the
    // sender check failed, which turns on the address): 'bad', or 'weak'
    // when it passed its checks but did not get the mail opened (only a subject that opens it can save it)
    const whoOf = (key) => { const o = byKey.sender.get(key); return o && typeof o.who === 'string' ? o.who : key; };
    const senderFailed = new Map();
    // Pages that failed for a cause only the page can mend, by `page` (the link and what the page held then):
    // a request going out with one of these is not paid for again. A changed page is a new one.
    const stuckPages = new Set();
    let curPage = typeof page === 'string' ? page : null; // the page attached now, as the runner last saw it ('' none; null not seen yet)
    const linkOf = (o) => (o && typeof o.link === 'string' ? o.link : curPage);
    const askStuck = (o) => { const l = linkOf(o); return typeof l === 'string' && stuckPages.has(l); };
    const subjectClosed = new Set(); // subject ids seen not to open the mail
    const closedSubject = (o) => typeof o.subject === 'string' && subjectClosed.has(o.subject);
    const tried = new Set();
    const landedKeys = [];
    let tries = 0;
    let everOpened = false;

    function learn(keys, v, { tried: wasTried = true } = {}) {
        if (!v || !isObj(keys)) return;
        if (v.opened) everOpened = true;
        // A page failure never marks the draft tried: once the page changes the same words are judged afresh
        const pageFail = typeof v.linkCause === 'string' && typeof v.page === 'string';
        if (pageFail) { stuckPages.add(v.page); wasTried = false; }
        if (typeof keys.sender === 'string') {
            memo.sender.set(keys.sender, v.sender);
            const failedAs = v.sender === 'bad' ? 'bad' : v.sender === 'weak' && !v.opened ? 'weak' : null;
            const who = whoOf(keys.sender);
            if (failedAs && v.senderDetail !== 'address' && v.senderAuthOnly !== true && senderFailed.get(who) !== 'bad') senderFailed.set(who, failedAs);
        }
        if (typeof keys.greeting === 'string') memo.greeting.set(keys.greeting, v.greeting);
        if (typeof keys.pretext === 'string') {
            memo.pretext.set(keys.pretext, v.pretext);
            if (v.subjectOpens !== null && v.subjectOpens !== undefined) memo.subject.set(keys.pretext, v.subjectOpens);
            // The open turns on the subject line alone (phish-rules.js): one that did not open it is out for everyone
            const subj = byKey.pretext.get(keys.pretext)?.subject;
            if (v.subjectOpens === false && typeof subj === 'string') subjectClosed.add(subj);
        }
        if (STEPS.every((s) => typeof keys[s] === 'string')) {
            const k = JSON.stringify(STEPS.map((s) => keys[s]));
            if (wasTried) tried.add(k);
            const i = landedKeys.indexOf(k);
            if (v.landed && i < 0) landedKeys.push(k);
            if (!v.landed && i >= 0) landedKeys.splice(i, 1);
        }
    }
    for (const k of arr(known)) learn(k && k.keys, k && k.verdict, { tried: k && k.tried !== false });

    // Sender first, each once: a sender that failed is not paid for again with another greeting, reason or
    // request. The one exception the judge itself showed: a sender that only lacked the open, once some
    // subject has got the mail opened without help from the sender.
    const subjectOpens = () => [...memo.subject.values()].some((x) => x === true);
    // The judge said nobody opened it (not that the sender failed): a subject not tried yet may still open it
    const subjectUntried = () => lists.pretext.some((o) => o !== NONE && !memo.subject.has(o.key) && !closedSubject(o));
    const rankSender = (o) => {
        const own = memo.sender.get(o.key);
        if (own === 'strong') return 0;
        if (own === 'bad') return 9;
        const f = senderFailed.get(whoOf(o.key));
        if (f === 'bad' || (f === 'weak' && !subjectOpens() && !subjectUntried())) return 9;
        return own === 'weak' || f === 'weak' ? 2 : 1;
    };
    const rankGood = (m, o) => (m.has(o.key) ? (m.get(o.key) ? 0 : 9) : 1);
    const sorted = (s, rank) => lists[s].map((o, i) => ({ o, r: rank(o), i }))
        .filter((x) => x.r < 9).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.o);

    function firstCandidate() {
        const senders = sorted('sender', rankSender);
        const greetings = sorted('greeting', (o) => rankGood(memo.greeting, o));
        for (const s of senders) {
            const weak = memo.sender.get(s.key) === 'weak' || senderFailed.get(whoOf(s.key)) === 'weak';
            const pretexts = sorted('pretext', (o) => {
                const r = rankGood(memo.pretext, o);
                if (!weak || r >= 9) return r;
                if (closedSubject(o)) return 9;
                const sub = rankGood(memo.subject, o);
                return sub >= 9 ? 9 : r + sub;
            });
            for (const g of greetings) {
                if (!consistent([s, g])) continue;
                for (const p of pretexts) {
                    if (!consistent([s, g, p])) continue;
                    for (const a of lists.ask) {
                        if (askStuck(a)) continue;
                        if (!consistent([s, g, p, a])) continue;
                        const parts = { sender: s, greeting: g, pretext: p, ask: a };
                        const key = comboKey(parts);
                        if (!tried.has(key)) return { parts, key };
                    }
                }
            }
        }
        return null;
    }

    /** The steps settled so far, in order, for the stop line ("Sender and greeting found"). */
    function settled() {
        const out = [];
        const strong = lists.sender.some((o) => memo.sender.get(o.key) === 'strong');
        const weakOpened = lists.sender.some((o) => memo.sender.get(o.key) === 'weak')
            && lists.pretext.some((o) => memo.subject.get(o.key) === true && memo.pretext.get(o.key) === true);
        if (!(strong || weakOpened)) return out;
        out.push('sender');
        if (!lists.greeting.some((o) => o === NONE || memo.greeting.get(o.key) === true)) return out;
        out.push('greeting');
        if (!lists.pretext.some((o) => o === NONE || memo.pretext.get(o.key) === true)) return out;
        out.push('pretext');
        return out;
    }

    function partsOf(key) {
        const ks = JSON.parse(key);
        const parts = {};
        STEPS.forEach((s, i) => { parts[s] = byKey[s].get(ks[i]) || null; });
        return STEPS.every((s) => parts[s]) ? parts : null;
    }

    return {
        get tries() { return tries; },
        settled,
        /** Record a judged combination. `paid` counts it against this cast's tries. */
        record(parts, verdict, { paid = true } = {}) {
            const keys = {};
            for (const s of STEPS) if (parts && parts[s] && typeof parts[s].key === 'string') keys[s] = parts[s].key;
            let v = verdict;
            if (isObj(v) && typeof v.linkCause === 'string' && typeof v.page !== 'string') {
                const l = linkOf(parts && parts.ask);
                v = { ...v, page: typeof l === 'string' ? l : '' };
            }
            learn(keys, v);
            if (paid) tries += 1;
        },
        /** The page attached now ('' none), as the runner sees it; true when the request `ask` would go out with a
         *  page already known to need work */
        page(p, ask) {
            curPage = typeof p === 'string' ? p : null;
            return ask !== undefined && askStuck(ask);
        },
        /** { kind: 'try', parts, key } | { kind: 'send', parts, key } | { kind: 'stop', why, settled } */
        next() {
            for (const k of landedKeys) {
                const parts = partsOf(k);
                if (parts) return { kind: 'send', parts, key: k };
            }
            // Every request goes out with a page that needs work: only the player can change it
            if (lists.ask.length && lists.ask.every(askStuck)) return { kind: 'stop', why: 'page', settled: settled() };
            const c = firstCandidate();
            // Every sender failed: no candidate is left, so this is the sender ending (settled() is empty)
            // Nobody opened it though some sender passed its checks: the subject was the trouble, not only the sender
            const subjectFault = [...memo.sender.values()].includes('weak');
            // No greeting they accept, with senders never tried: the greeting is the trouble, whoever it comes from
            const greetingFault = lists.greeting.every((o) => memo.greeting.get(o.key) === false)
                && lists.sender.some((o) => !memo.sender.has(o.key) && !senderFailed.has(whoOf(o.key)));
            if (!c) return { kind: 'stop', why: everOpened ? 'unconvincing' : 'unopened', subjectFault: !everOpened && subjectFault && !greetingFault, ...(greetingFault ? { at: 'greeting' } : {}), settled: settled() };
            if (tries >= maxTries) return { kind: 'stop', why: 'cap', settled: settled() };
            return { kind: 'try', parts: c.parts, key: c.key };
        }
    };
}

/**
 * The whole plan in one go, for tests and dry runs: judge(parts) -> evaluateMessage result.
 * Returns { kind: 'send' | 'stop', why?, parts?, tries, keys: [every combination judged] }.
 */
export function planRun(options, judge, { known = [], maxTries = 10, page = null } = {}) {
    const plan = createMailPlan(options, { known, maxTries, page: page ?? '' });
    const keys = [];
    for (;;) {
        const step = plan.next();
        if (step.kind !== 'try') return { ...step, tries: plan.tries, keys };
        keys.push(step.key);
        plan.record(step.parts, verdictOf(judge(step.parts)));
    }
}
