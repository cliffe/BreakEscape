/**
 * Phish-judging rules engine (planning_notes/phishing_and_social_engineering/designs
 * 04 N1, N2, N7-N9, N11 runtime, N12; contract 00 sections 2, 3, 7, 10, 10a, 11a, 13).
 *
 * A PURE module. It touches no DOM, no window and no other global, imports nothing,
 * and never mutates its arguments. The mail client (01) resolves accounts and link
 * info, applies boostIfGlobal / strictIfGlobal to a copy of the target, calls
 * evaluateMessage on send, and renders the result. Nothing here is ever scored on
 * wording: the judge compares value ids only.
 *
 * Exports
 *   evaluateMessage(target, message, ctx) -> EvalResult         (00 section 3)
 *       ctx = { accounts, people, templates, payloadKit?, priorFailures? }
 *         accounts     social.mailClient.accounts (a created account must already
 *                      carry its chosen address)
 *         people       social.people
 *         templates    social.templates
 *         payloadKit   optional payload-kit items [{id,label,kind}] (array or map by id);
 *                      needed to learn an attachment's kind. message.attachmentKind is
 *                      the fallback.
 *         priorFailures  optional count of earlier failed sends to this target, for the
 *                      hint ladder (hintIndex = min(priorFailures - 1, hints.length - 1),
 *                      so the first repeated miss shows the softest rung hints[0]).
 *   preSendGate(target, message, ctx, held) -> { ok, reason, line }   (N11 runtime)
 *       held = { facts: [factId...], options: { <slotId>: <number of held options> } }
 *   dataOnlyReply(target, result, { priorFailures }?) -> { text, landed, firstFail, setGlobal, habit? }  (N7)
 *   missReaction / missReplyText / onMissOf: replies.onMiss, a person's habit on an opened miss (SE-A)
 *   deriveSenderAuth(target, message, ctx) -> { read, claimedDomain, accountDomain }  (N8)
 *   computeTells(...) is internal; tells are on every EvalResult (N9).
 *   Constants: FACTOR_ORDER, CANONICAL, PRE_SEND_GATE_LINE, ATTACHMENT_STATES.
 *
 * Extra fields beyond 00 section 3 (additive; consumers may ignore them):
 *   result.openLine, result.firstFail, result.failCount, result.attachment, result.link,
 *   result.hintIndex, result.hint (N4: the escalating hint to show after a repeated failure),
 *   and per factor: passLine, line, detail.
 */

export const FACTOR_ORDER = Object.freeze([
  'senderTrust', 'senderAuth', 'addressedTo', 'pretextRelevant',
  'attachmentPlausible', 'urgencyCalibrated', 'linkCredible'
]);

export const PRE_SEND_GATE_LINE = "A blank needs evidence you haven't found yet";

export const ATTACHMENT_STATES = Object.freeze(['pass', 'missing', 'wrong-type', 'pretext-mismatch']);

// 00 section 2: one canonical red-flag, pass and fail string per factor.
/**
 * 00 section 2 channel tells: id -> canonical tell string. Kept here beside CANONICAL so the
 * composer's meter can name a template's own tells (templates[].flags, P5-8); triage-flags.js
 * re-exports it.
 */
export const CHANNEL_TELLS = Object.freeze({
    lookalike_domain: 'Link or sender domain is a look-alike of the real one',
    changed_bank_details: 'Payment or bank details changed at the last minute',
    unexpected_qr: 'A QR code where you\'d expect a normal link',
    unrequested_mfa_push: 'A sign-in approval request you didn\'t start',
    smish_shortlink_urgency: 'Unsolicited SMS with a shortened link and pressure',
    vish_callback_pressure: 'Caller discourages you from calling back the official number',
    secrecy_or_bypass: 'Asked to keep it secret or to skip the normal process',
    borrowed_authority: 'Someone senior is invoked to skip a check',
    reply_to_differs: 'The reply-to address differs from the From address',
    reply_stop_trick: '\'Reply STOP\' to opt out, which confirms your number is live',
    padlock_myth: 'A padlock on the page, which only shows a private connection, not a safe site',
    enable_content_prompt: 'A document asks you to enable editing or content before it will show anything'
});

export const CANONICAL = Object.freeze({
  open: Object.freeze({
    pass: '✓ They would open it',
    fail: 'Nothing about the sender or the subject made them open it'
  }),
  senderTrust: Object.freeze({
    pass: '✓ Sender looked trusted',
    fail: "Sorry, who is this? I don't recognise the sender.",
    redFlag: "Sender address doesn't match the display name or a known contact"
  }),
  senderAuth: Object.freeze({
    pass: '✓ Sender authentication would pass',
    fail: "This didn't pass the usual sender checks.",
    redFlag: "Fails sender authentication (SPF/DKIM/DMARC) — the domain didn't really send this"
  }),
  addressedTo: Object.freeze({
    pass: '✓ Addressed by name',
    fail: "This doesn't have my name on it.",
    redFlag: 'Generic greeting, not addressed to the recipient'
  }),
  pretextRelevant: Object.freeze({
    pass: '✓ Relevant to the recipient',
    fail: "I'm not expecting anything like this.",
    redFlag: 'No plausible reason for this message to this person',
    // SE-C: a rushed person (urgency.rushed) let the high urgency stand in for one missing detail.
    rushed: Object.freeze({
      pass: '✓ The rush did it: one detail short, but they acted before checking',
      // The send did not land (something else stopped it), so nothing says they acted.
      passMissed: '✓ The deadline made up for one missing detail'
    })
  }),
  attachmentPlausible: Object.freeze({
    pass: '✓ The attachment fits the story',
    missing: Object.freeze({
      fail: "You said you'd attach it, but there's nothing here.",
      redFlag: "Claims an attachment that isn't present"
    }),
    'wrong-type': Object.freeze({
      fail: 'Why would you send me that file type?',
      redFlag: "Attachment type doesn't fit the stated purpose"
    }),
    'pretext-mismatch': Object.freeze({
      fail: "Nothing in this message explains why I'd run a program.",
      redFlag: 'Asks you to run a program the message gives no reason for'
    })
  }),
  urgencyCalibrated: Object.freeze({
    pass: '✓ The pressure was believable',
    // The email was read as low urgency, so there was no pressure to believe.
    calm: Object.freeze({ pass: '✓ No pressure to hurry, so nothing to be wary of there' }),
    fail: 'That feels rushed.',
    redFlag: 'Unexpected urgency or pressure to act fast',
    rushed: Object.freeze({
      // SE-C: the pressure was over their limit, but this rushed person acted on it anyway.
      fail: 'The pressure was a warning sign, and it worked: they hurried past it.',
      // What the pressure did on a landing: it was not needed because the details were right, or
      // there was none. Where it stood in for a detail, pretextRelevant.rushed says so.
      anyway: '✓ You hurried them, but the details were right, so it would have worked anyway',
      calm: '✓ No hurry needed: the details were enough to convince them'
    })
  }),
  linkCredible: Object.freeze({
    pass: '✓ The link looked right',
    fail: "That link doesn't look right to me.",
    redFlag: "Link destination doesn't match the real site (look-alike domain)",
    missing: Object.freeze({ fail: "There's no page behind that link." }),
    // A page built for somebody else (linkInfo.wrongPerson): the checklist line, said plainly.
    wrongPerson: Object.freeze({ fail: 'This page was made for somebody else, not this person.' }),
    // SE-B: a page in the target's near band (nearThreshold): they opened it, got as far as the
    // password box, then something put them off. Sends the player back to compare the page with
    // the real one; the page's own rows say what differs.
    weakPage: Object.freeze({ fail: 'The page nearly had me, but it wasn’t quite our usual sign-in page, so I stopped before typing my password.' })
  })
});

/**
 * Default miss replies, used when the target authors none for the cause. Only the
 * wrong-person miss has one; the other causes fall back to replies.missed and the factor line.
 */
export const DEFAULT_MISS_REPLIES = Object.freeze({
  missWrongPerson: "This page was made for somebody else. It asks me to sign in to something I don't use."
});

const DMARC_CLAUSE = Object.freeze({
  none: ' The domain asks receivers to take no action, so it would still be delivered.',
  quarantine: ' The domain asks receivers to quarantine it, so it would likely land in junk.',
  reject: ' The domain asks receivers to reject it, so it would be refused.'
});

const URGENCY_RANK = Object.freeze({ low: 0, medium: 1, high: 2 });
const NAME_SUFFIXES = ['_first', '_short', '_formal', '_full', '_address'];

// ---------------------------------------------------------------- helpers

function isStr(v) { return typeof v === 'string' && v.length > 0; }
function arr(v) { return Array.isArray(v) ? v : []; }

/** The string at an authored path, or the canonical fallback when absent, null or blank. */
function pick(authored, canonical) { return isStr(authored) ? authored : canonical; }

function strings(target, factor) {
  const fs = target && target.factorStrings;
  const e = fs && fs[factor];
  return e && typeof e === 'object' ? e : {};
}

/** Person id of a value id such as pierce_short, baker_address, leeds_baker_full. */
export function personOfValue(valueId) {
  if (!isStr(valueId)) return null;
  for (const suffix of NAME_SUFFIXES) {
    if (valueId.endsWith(suffix) && valueId.length > suffix.length) {
      return valueId.slice(0, -suffix.length);
    }
  }
  return null;
}

function domainOf(address) {
  if (!isStr(address)) return null;
  const at = address.lastIndexOf('@');
  return at >= 0 && at < address.length - 1 ? address.slice(at + 1).toLowerCase() : null;
}

function findAccount(ctx, id) {
  const hit = arr(ctx && ctx.accounts).find((a) => a && a.id === id);
  return hit || { id, person: null, spoofsFrom: false, address: null };
}

function findPerson(ctx, id) {
  return arr(ctx && ctx.people).find((p) => p && p.id === id) || null;
}

function template(ctx, id) {
  const t = ctx && ctx.templates;
  return t && isStr(id) && Object.prototype.hasOwnProperty.call(t, id) ? t[id] : null;
}

function kitItem(ctx, id) {
  const kit = ctx && ctx.payloadKit;
  if (!kit || !isStr(id)) return null;
  if (Array.isArray(kit)) return kit.find((k) => k && k.id === id) || null;
  return Object.prototype.hasOwnProperty.call(kit, id) ? kit[id] : null;
}

/** Slot values chosen in the template of one part, as value ids (free text never appears). */
function slotValues(tpl, message) {
  const slots = (message && message.slots) || {};
  const out = [];
  for (const s of arr(tpl && tpl.slots)) {
    const v = slots[s.id];
    if (isStr(v)) out.push(v);
  }
  return out;
}

function listedMode(target, id) {
  if (Array.isArray(target.factors)) {
    const f = target.factors.find((x) => x && x.id === id);
    if (f) return f.mode === 'required' ? 'required' : 'advisory';
  }
  if (arr(target.requiredFactors).includes(id)) return 'required';
  if (arr(target.advisoryFactors).includes(id)) return 'advisory';
  return null;
}

/**
 * True when the chosen ask is marked `callAway`: it calls the person away from their desk
 * (call-away.js). ctx needs only `templates`; message is a composed message or a sent record.
 */
export function callAwayAsk(ctx, message) {
  const t = template(ctx, ((message && message.templates) || {}).ask);
  return !!(t && t.callAway === true);
}

/** required / advisory / null (not evaluated) for one factor of one send. */
function modeFor(target, id, message, ctx) {
  const listed = listedMode(target, id);
  const exeAttached = isStr(message.attachment) && attachmentKindOf(message, ctx) === 'executable';
  const exeAttack = exeAttached && !isStr(message.link);
  // Never gates, unless the person is careful (SE-C urgency.gates): then over their limit fails.
  // A rushed person always gets the row, listed or not, so the verdict can say what pressure did.
  if (id === 'urgencyCalibrated') {
    if (urgencyGates(target)) return 'required';
    return listed || urgencyOpt(target, 'rushed') ? 'advisory' : null;
  }
  if (id === 'attachmentPlausible') {
    // An attached executable is always judged, with or without a link beside it, so neither a
    // trusted-looking email nor a good link lands one.
    // So is an ask that names an attachment (needsAttachment), so "run the attached setup"
    // with nothing attached never lands on the link alone.
    return exeAttached || neededAttachmentKind(ctx, message) ? 'required' : listed;
  }
  if (id === 'linkCredible') {
    // An executable attack carries no link, so the link factor must not gate it for a link target.
    if (exeAttack) return null;
    // A call-away ask needs no link. The mark decides it: any other ask with no link still fails.
    if (callAwayAsk(ctx, message) && !isStr(message.link)) return null;
    if (target.expectedLink) return listed || 'required';
    if (listed) return isStr(message.link) ? listed : null;
    return isStr(message.link) ? 'advisory' : null;
  }
  return listed;
}

// ------------------------------------------------------------ sender judge

/**
 * The identity the header From shows. A non-spoofing account is forced to its own
 * identity whatever the blanks hold (00 section 10a).
 */
function resolveHeader(message, account) {
  const hf = message.headerFrom || {};
  // `spoofCapable` records whether the sending account could set its own From at all,
  // kept even when `forced` is true: a spoof-capable account that picked the own-From
  // template is forced to its own identity for this send but is NOT the "freemail can
  // only send as itself" case, so the hint must tell them apart (lab R3 F2).
  const spoofCapable = account.spoofsFrom === true;
  const forced = hf.account === true || !spoofCapable;
  if (forced) {
    return { forced: true, spoofCapable, namePerson: account.person || null, addressPerson: account.person || null,
             address: account.address || null, hasName: true, hasAddress: true };
  }
  return {
    forced: false,
    spoofCapable,
    namePerson: personOfValue(hf.name),
    addressPerson: personOfValue(hf.address),
    address: null,
    hasName: isStr(hf.name),
    hasAddress: isStr(hf.address)
  };
}

function judgeSender(target, header) {
  const trusts = arr(target.primedFor && target.primedFor.trusts);
  if (trusts.includes('*')) return { pass: true, state: 'pass', claimedSender: null };
  if (header.forced) {
    const p = header.namePerson;
    if (p && trusts.includes(p)) return { pass: true, state: 'pass', claimedSender: p };
    return { pass: false, state: 'fail', claimedSender: null };
  }
  if (!header.hasName || !header.hasAddress) return { pass: false, state: 'fail', claimedSender: null };
  if (header.namePerson !== header.addressPerson) {
    // One half of the From is wrong: name and address belong to different people.
    const nameTrusted = header.namePerson && trusts.includes(header.namePerson);
    const addrTrusted = header.addressPerson && trusts.includes(header.addressPerson);
    return { pass: false, state: 'mismatch', claimedSender: null,
             detail: nameTrusted ? 'address' : addrTrusted ? 'name' : 'both' };
  }
  if (header.namePerson && trusts.includes(header.namePerson)) {
    return { pass: true, state: 'pass', claimedSender: header.namePerson };
  }
  return { pass: false, state: 'fail', claimedSender: null };
}

// ---------------------------------------------------- senderAuth derivation

/**
 * N8. Account domain = envelope and signing domain; header From domain = visible
 * domain; the claimed domain's policy (target.senderAuth) says whether they align.
 * Equal domains align. A claimed domain with no policy publishes nothing: would-pass.
 * The policy is the target company's, so it applies to the claimed domain only when
 * that is the target's own domain (or the target has no address to compare).
 * target.senderAuth.override ("would-pass" | "would-fail") replaces the derived read.
 */
export function deriveSenderAuth(target, message, ctx) {
  const account = findAccount(ctx, message.fromAccount);
  const header = resolveHeader(message, account);
  const accountDomain = domainOf(account.address);
  let claimedDomain = accountDomain;
  if (!header.forced && header.hasAddress) {
    const person = findPerson(ctx, header.addressPerson);
    claimedDomain = domainOf(person && person.address);
  }
  const policy = target.senderAuth || null;
  let read = 'would-pass';
  if (claimedDomain && accountDomain && claimedDomain !== accountDomain && policy) {
    const targetDomain = domainOf(target.address);
    const applies = !targetDomain || targetDomain === claimedDomain;
    if (applies && policy.domainPublishesAuth && policy.spoofAligns !== true) read = 'would-fail';
  }
  if (policy && (policy.override === 'would-pass' || policy.override === 'would-fail')) read = policy.override;
  return { read, claimedDomain, accountDomain };
}

// ---------------------------------------------------------------- the judge

/**
 * SE-C: whether the target's urgency block sets `key` (rushed or gates) to true. Both are opt-in
 * and fixed per person; a serverJudge target is judged by the server, so the runtime ignores them.
 */
function urgencyOpt(target, key) {
  if (!target || target.serverJudge === true) return false;
  const u = target.urgency;
  return !!(u && typeof u === 'object' && u[key] === true);
}

/** SE-C: urgency.gates with an advisoryMax to go over (the validator refuses gates without one). */
function urgencyGates(target) {
  return urgencyOpt(target, 'gates') && target.urgency.advisoryMax in URGENCY_RANK;
}

function urgencyOf(ctx, message) {
  let top = null;
  const tpls = message.templates || {};
  for (const part of ['pretext', 'ask']) {
    const t = template(ctx, tpls[part]);
    const u = t && t.urgency;
    if (u in URGENCY_RANK && (top === null || URGENCY_RANK[u] > URGENCY_RANK[top])) top = u;
  }
  return top;
}

/** The `urgencyFlag` of the chosen template that pushes hardest above `advisoryMax` (pretext wins a tie), or null. */
function urgencyFlagOf(ctx, message, advisoryMax) {
  let top = null;
  let topRank = URGENCY_RANK[advisoryMax];
  const tpls = message.templates || {};
  for (const part of ['pretext', 'ask']) {
    const t = template(ctx, tpls[part]);
    const rank = t ? URGENCY_RANK[t.urgency] : undefined;
    if (rank !== undefined && rank > topRank) { top = t; topRank = rank; }
  }
  return top && isStr(top.urgencyFlag) ? top.urgencyFlag : null;
}

/** The red-flag sentence for a template tell: the target's factorStrings override, else the channel tell's. */
export function templateFlagLine(id, target) {
  const fs = target && target.factorStrings && target.factorStrings[id];
  if (fs && isStr(fs.redFlag)) return fs.redFlag;
  return CHANNEL_TELLS[id] || id;
}

/** The tells the chosen templates' own wording carries (`social.templates[id].flags`), deduplicated, in part order. */
export function templateFlagsOf(ctx, message) {
  const out = [];
  const tpls = (message && message.templates) || {};
  for (const part of ['from', 'greeting', 'pretext', 'ask']) {
    const t = template(ctx, tpls[part]);
    for (const f of arr(t && t.flags)) if (isStr(f) && !out.includes(f)) out.push(f);
  }
  return out;
}

function subjectTopicOf(target, message) {
  const s = arr(target.subjects).find((x) => x && x.id === message.subject);
  return s && isStr(s.topic) ? s.topic : null;
}

function judgeAddressed(target, message, ctx) {
  const t = template(ctx, (message.templates || {}).greeting);
  const accepted = arr(target.addressedAs);
  return slotValues(t, message).some((v) => accepted.includes(v));
}

/**
 * { pass, rushed }. SE-C: a rushed person (urgency.rushed) lets high urgency stand in for ONE
 * distinctive detail: a message that carries at least one real detail and is one short of
 * minDistinct still passes, with rushed true. It never replaces every detail.
 */
function judgePretext(target, message, ctx, urgencyRead = null) {
  const p = target.primedFor || {};
  const t = template(ctx, (message.templates || {}).pretext);
  const chosen = new Set(slotValues(t, message));
  for (const imp of arr(t && t.implies)) if (imp && isStr(imp.value)) chosen.add(imp.value);
  const distinctive = new Set(arr(p.distinctiveValues));
  let n = 0;
  for (const v of chosen) if (distinctive.has(v)) n += 1;
  const need = Number.isInteger(p.minDistinct) && p.minDistinct > 0 ? p.minDistinct : 1;
  if (n >= need) return { pass: true, rushed: false };
  if (urgencyOpt(target, 'rushed') && urgencyRead === 'high' && n >= 1 && n + 1 >= need) return { pass: true, rushed: true };
  return { pass: false, rushed: false };
}

/** The kind of the attached payload-kit item (kit kind wins over the message's own tag), or null. */
function attachmentKindOf(message, ctx) {
  if (!isStr(message.attachment)) return null;
  const item = kitItem(ctx, message.attachment);
  return (item && item.kind) || message.attachmentKind || null;
}

/** The attachment kind a chosen ask template names (`needsAttachment`), or null. */
function neededAttachmentKind(ctx, message) {
  const t = template(ctx, ((message && message.templates) || {}).ask);
  return t && isStr(t.needsAttachment) ? t.needsAttachment : null;
}

/** The chosen pretext's `programMismatch` line, or null. */
function programMismatchLine(ctx, message) {
  const t = template(ctx, ((message && message.templates) || {}).pretext);
  return t && isStr(t.programMismatch) ? t.programMismatch : null;
}

/**
 * Whether a target runs an executable attachment (the "human is the exploit" beat). Nobody runs
 * one unless the target authors a `runsExecutable` block, and then only under pressure: the
 * message's urgency must reach `minUrgency` (default high) and, when `requiresTell` is set, carry
 * that template tell (e.g. borrowed_authority). So an obviously-dangerous file still gets run —
 * by a pressured junior, not because the file was clever. When the block lists `pretexts`, the
 * chosen pretext must be one of them (a message that gives a reason to run a program), else
 * 'pretext-mismatch'. Returns 'pass' (she runs it), 'pretext-mismatch' or 'wrong-type' (she
 * won't). Finance/Careers, with no block, always refuse.
 */
function judgeExecutable(target, message, ctx) {
  const cfg = target && target.runsExecutable;
  if (cfg == null || typeof cfg !== 'object') return 'wrong-type';
  if (Array.isArray(cfg.pretexts) && !cfg.pretexts.includes((message.templates || {}).pretext)) {
    return 'pretext-mismatch';
  }
  const urgencyRead = urgencyOf(ctx, message);
  const minU = cfg.minUrgency in URGENCY_RANK ? cfg.minUrgency : 'high';
  const urgentEnough = urgencyRead != null && URGENCY_RANK[urgencyRead] >= URGENCY_RANK[minU];
  const needTell = isStr(cfg.requiresTell) ? cfg.requiresTell : null;
  const hasTell = !needTell || templateFlagsOf(ctx, message).includes(needTell);
  return urgentEnough && hasTell ? 'pass' : 'wrong-type';
}

function judgeAttachment(target, message, ctx) {
  const kind = attachmentKindOf(message, ctx);
  const expected = target.primedFor && target.primedFor.expectedAttachment;
  const needed = neededAttachmentKind(ctx, message);
  if (!isStr(message.attachment)) return expected || needed ? 'missing' : 'pass';
  // Another kind attached: the thing the ask names is still not there.
  if (needed && kind !== needed) return 'missing';
  // An executable is judged on its own terms (pressure), never against expectedAttachment.
  if (kind === 'executable') return judgeExecutable(target, message, ctx);
  if (!expected) return 'pass';
  return kind === expected ? 'pass' : 'wrong-type';
}

function judgeLink(message) {
  if (!isStr(message.link)) return 'missing';
  const info = message.linkInfo;
  if (!info || info.state === 'missing') return 'missing';
  return info.meetsThreshold === true ? 'pass' : 'fail';
}

function entry(target, id, base) {
  // base: { pass, state, mode, detail? } -> a full factors[] entry with strings resolved.
  const cs = CANONICAL[id];
  const ts = strings(target, id);
  const state = base.state;
  const passLine = pick(ts.pass, cs.pass);
  let fail = null;
  let redFlag = null;
  if (!base.pass) {
    const per = ts[state] && typeof ts[state] === 'object' ? ts[state] : null;
    const cper = cs[state] && typeof cs[state] === 'object' ? cs[state] : null;
    fail = pick(per && per.fail, cper ? cper.fail : pick(ts.fail, cs.fail));
    redFlag = pick(per && per.redFlag, pick(ts.redFlag, pick(cper && cper.redFlag, cs.redFlag)));
    // P7-4: no page attached is not a look-alike address, so the generic link red flag (which
    // names a look-alike domain) is not shown for it; only a flag authored for 'missing' is.
    if (id === 'linkCredible' && state === 'missing') redFlag = pick(per && per.redFlag, cper && cper.redFlag) || null;
  }
  const out = {
    id, pass: base.pass, state, reply: fail, redFlag, mode: base.mode,
    passLine, line: base.pass ? passLine : fail
  };
  if (base.detail) out.detail = base.detail;
  return out;
}

function authFailText(target, policy) {
  const ts = strings(target, 'senderAuth');
  if (isStr(ts.fail)) return ts.fail;
  const clause = DMARC_CLAUSE[(policy && policy.dmarcPolicy)] || '';
  return CANONICAL.senderAuth.fail + clause;
}

/**
 * H2/H3. The hint keyed to the factor that failed, when the target authors `hintsByFactor`
 * (an opt-in map of factor id -> hint string, or a per-factor object of variants). Two
 * factors read a variant object rather than a bare string:
 *   senderTrust: { spoof, ownFrom, forced } — picked by how the From came to be wrong
 *     (00 section 10a; lab R3 F2). `forced` is only for an account that CANNOT spoof
 *     (freemail): "switch account". A spoof-capable account that left From as itself gets
 *     `ownFrom` ("set the From line to someone she trusts"), not the switch-account advice.
 *     A spoof-capable account that named the wrong person gets `spoof`.
 *   linkCredible: { missing, wrong } — picked by whether a page is attached at all
 *     (state 'missing') or a page with the wrong address is (lab R3 F4).
 * `fail` is the failed factor's EvalResult entry ({ id, state }); `header` is the resolved
 * From. Returns a string, or null to fall back to the miss-count ladder.
 */
function selectFactorHint(target, fail, header) {
  const byFactor = target && target.hintsByFactor;
  const factorId = fail && fail.id;
  if (!byFactor || typeof byFactor !== 'object' || !isStr(factorId)) return null;
  if (!Object.prototype.hasOwnProperty.call(byFactor, factorId)) return null;
  let h = byFactor[factorId];
  if (h && typeof h === 'object' && !Array.isArray(h)) {
    if (factorId === 'senderTrust') {
      if (!header || !header.forced) h = h.spoof;
      else h = header.spoofCapable ? (isStr(h.ownFrom) ? h.ownFrom : h.spoof) : h.forced;
    } else if (factorId === 'linkCredible') {
      h = fail.state === 'missing' ? (isStr(h.missing) ? h.missing : h.wrong) : (isStr(h.wrong) ? h.wrong : h.missing);
    } else {
      h = h.spoof || h.forced || null;
    }
  }
  return isStr(h) ? h : null;
}

/** Whether the attached page was built for somebody else (set by the mail bridge's linkInfoFor). */
function isWrongPersonLink(message) {
  const info = message && message.linkInfo;
  return !!(info && typeof info === 'object' && info.wrongPerson === true);
}

/**
 * SE-B: the target's nearThreshold, or null when it has none or the runtime ignores it (a
 * `character` target writes its reply in ink; a `serverJudge` target is judged by the server).
 */
function nearThresholdOf(target) {
  if (!target || isStr(target.character) || target.serverJudge === true) return null;
  const n = target.nearThreshold;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
}

/**
 * SE-B: whether a failed link is a page in the target's near band: its score is at or above
 * nearThreshold and under the page's linkThreshold (meetsThreshold false). Only a page that
 * passed its gates counts: a page that failed the careful-reader or brand gate was given away
 * by its address or service whatever it scored, so wrongAddress stays the truthful cause.
 */
function isNearPage(target, message) {
  const near = nearThresholdOf(target);
  if (near === null) return false;
  const info = message && message.linkInfo;
  if (!info || typeof info !== 'object' || info.meetsThreshold === true || info.gatesPassed !== true) return false;
  return typeof info.credibility === 'number' && info.credibility >= near;
}

/**
 * Why a link failed ('' when it did not): noPage, wrongPerson, wrongService, weakPage (SE-B,
 * only with nearThreshold) or wrongAddress (P6-2), in that order of precedence.
 */
function linkCauseOf(target, message, linkState) {
  if (linkState === 'none') return 'noPage';
  if (linkState !== 'fail') return '';
  if (isWrongPersonLink(message)) return 'wrongPerson';
  const brand = target && target.expectedLink && target.expectedLink.brandId;
  const used = message.linkInfo && message.linkInfo.brand;
  if (isStr(brand) && isStr(used) && used !== brand) return 'wrongService';
  if (isNearPage(target, message)) return 'weakPage';
  return 'wrongAddress';
}

/**
 * P6-2 / P5-8 / P7-1: the target's reply for the cause of a link miss (replies.missNoPage,
 * missWrongPerson, missWrongService, missWeakPage, missWrongAddress), or null. Shared by dataOnlyReply and
 * the mail bridge's live reply, so both read the same rule ahead of the one generic
 * replies.missed. missWrongPerson falls back to DEFAULT_MISS_REPLIES when not authored.
 */
export function causeMissReply(target, result) {
  if (!target || !result || result.landed || result.firstFail !== 'linkCredible') return null;
  const key = MISS_KEY[result.linkCause];
  const v = target.replies && key ? target.replies[key] : null;
  if (isStr(v)) return v;
  return key && isStr(DEFAULT_MISS_REPLIES[key]) ? DEFAULT_MISS_REPLIES[key] : null;
}

const MISS_KEY = Object.freeze({
  noPage: 'missNoPage', wrongPerson: 'missWrongPerson', wrongService: 'missWrongService',
  weakPage: 'missWeakPage', wrongAddress: 'missWrongAddress'
});

/**
 * SE-A: what a person does with an odd email they opened (replies.onMiss.habit). Fixed per
 * person in the data; never varies by deal or guilt. "ignore" sends nothing back.
 */
export const MISS_HABITS = Object.freeze(['ignore', 'ask', 'ring', 'question', 'report']);

/**
 * The target's replies.onMiss, or null when it has none, is malformed, or the target is not a
 * data-only client-judged target (a `character` writes its reply in ink; a `serverJudge` target
 * is judged by the server): the runtime ignores onMiss there, as the validator reports.
 */
export function onMissOf(target) {
  if (!target || isStr(target.character) || target.serverJudge === true) return null;
  const om = target.replies && target.replies.onMiss;
  if (!om || typeof om !== 'object' || Array.isArray(om) || !MISS_HABITS.includes(om.habit)) return null;
  return om;
}

/**
 * SE-A: the person's reaction to an opened email that did not land, or null (a landing, an
 * unopened email, or no onMiss). `priorFailures` is the count of earlier failed sends to this
 * target; an array line is indexed by it, holding at the last entry, so a second miss does not
 * repeat the first line. Returns { habit, line, setGlobal }: line is null for "ignore" (no text
 * whatever else is authored); setGlobal is the one miss global to set true on delivery, or null.
 */
export function missReaction(target, result, priorFailures = 0) {
  if (!result || result.landed || !(result.open && result.open.opened !== false)) return null;
  const om = onMissOf(target);
  if (!om) return null;
  let line = null;
  if (om.habit !== 'ignore') {
    const lines = Array.isArray(om.line) ? om.line.filter(isStr) : (isStr(om.line) ? [om.line] : []);
    const n = Number.isInteger(priorFailures) && priorFailures > 0 ? priorFailures : 0;
    line = lines.length ? lines[Math.min(n, lines.length - 1)] : null;
  }
  return { habit: om.habit, line, setGlobal: isStr(om.setGlobal) ? om.setGlobal : null };
}

/**
 * SE-A: the one rule for a missed send's reply text, shared by dataOnlyReply and the mail
 * bridge's dataOnlyText so the two never disagree. Order: the sent pretext's byChoice missed
 * reply (passed in; only the bridge has one), the link-cause reply (causeMissReply), the
 * person's onMiss line, replies.missed. Returns '' when the person ignores odd mail (nothing is
 * sent back whatever else is authored), or null when none of these applies, for the caller's
 * own fallback (the factor line or the open line).
 */
export function missReplyText(target, result, { byChoiceMissed = null, priorFailures = 0 } = {}) {
  const reaction = missReaction(target, result, priorFailures);
  if (reaction && reaction.habit === 'ignore') return '';
  if (isStr(byChoiceMissed)) return byChoiceMissed;
  const byCause = causeMissReply(target, result);
  if (byCause) return byCause;
  if (reaction && isStr(reaction.line)) return reaction.line;
  const missed = target && target.replies && target.replies.missed;
  return isStr(missed) ? missed : null;
}

/**
 * evaluateMessage(target, message, ctx) -> EvalResult (00 section 3).
 */
export function evaluateMessage(target, message, ctx) {
  if (!target || typeof target !== 'object') throw new TypeError('evaluateMessage: target required');
  if (!message || typeof message !== 'object') throw new TypeError('evaluateMessage: message required');
  const account = findAccount(ctx, message.fromAccount);
  const header = resolveHeader(message, account);
  const sender = judgeSender(target, header);
  const auth = deriveSenderAuth(target, message, ctx);
  const policy = target.senderAuth || null;

  // The open check (00 section 2): sender trust, else the subject's topic.
  const subjectTopic = subjectTopicOf(target, message);
  const topics = arr(target.interests && target.interests.topics);
  let via = 'none';
  if (sender.pass) via = 'sender';
  else if (subjectTopic !== null && topics.includes(subjectTopic)) via = 'subject';
  const open = { opened: via !== 'none', via, subjectTopic };
  const ots = strings(target, 'open');
  const openLine = open.opened ? pick(ots.pass, CANONICAL.open.pass) : pick(ots.fail, CANONICAL.open.fail);

  const urgencyRead = urgencyOf(ctx, message);
  const maxU = target.urgency && target.urgency.advisoryMax;
  const urgencyOver = !!(maxU in URGENCY_RANK && urgencyRead !== null &&
    URGENCY_RANK[urgencyRead] > URGENCY_RANK[maxU]);

  const factors = [];
  let rushedIn = false; // SE-C: the rush stood in for a missing detail
  let attachmentState = 'none';
  let linkState = 'none';
  for (const id of FACTOR_ORDER) {
    // A page built for somebody else is always a miss, as the server judges it, so the link
    // check is required for that send even on a target that does not otherwise ask for it.
    const mode = id === 'linkCredible' && isStr(message.link) && isWrongPersonLink(message)
      ? 'required' : modeFor(target, id, message, ctx);
    if (!mode) continue;
    if (id === 'senderTrust') {
      factors.push(entry(target, id, { pass: sender.pass, state: sender.state, mode, detail: sender.detail }));
    } else if (id === 'senderAuth') {
      const ts = strings(target, id);
      const pass = auth.read === 'would-pass';
      const e = entry(target, id, { pass, state: auth.read, mode });
      if (!pass) { e.reply = authFailText(target, policy); e.line = e.reply; }
      else e.passLine = e.line = pick(ts.pass, CANONICAL.senderAuth.pass);
      factors.push(e);
    } else if (id === 'addressedTo') {
      const pass = judgeAddressed(target, message, ctx);
      factors.push(entry(target, id, { pass, state: pass ? 'pass' : 'fail', mode }));
    } else if (id === 'pretextRelevant') {
      // The rush only stands in while the pretext gates (boostIfGlobal can make it advisory).
      const judged = judgePretext(target, message, ctx, mode === 'required' ? urgencyRead : null);
      const e = entry(target, id, { pass: judged.pass, state: judged.pass ? 'pass' : 'fail', mode });
      if (judged.rushed) {
        rushedIn = true;
        e.detail = 'rushed';
      }
      factors.push(e);
    } else if (id === 'attachmentPlausible') {
      const state = judgeAttachment(target, message, ctx);
      attachmentState = isStr(message.attachment) || state === 'missing' ? state : 'none';
      const e = entry(target, id, { pass: state === 'pass', state, mode });
      // The chosen pretext may say in its own words why it gives no reason to run a program.
      if (state === 'pretext-mismatch') {
        const own = programMismatchLine(ctx, message);
        if (own) { e.reply = own; e.line = own; }
      }
      factors.push(e);
    } else if (id === 'urgencyCalibrated') {
      const e = entry(target, id, { pass: !urgencyOver, state: urgencyOver ? 'overdone' : 'pass', mode });
      // A calm email gets its own pass row; a mission's factorStrings pass still wins.
      if ((urgencyRead || 'low') === 'low' && !isStr(strings(target, id).pass)) {
        e.passLine = e.line = CANONICAL.urgencyCalibrated.calm.pass;
      }
      // The red flag must describe wording the player chose. A template may carry its own
      // `urgencyFlag`; the highest-urgency chosen template that has one speaks, so a flag that
      // quotes the pushy ask never shows against a calm ask paired with a pushy pretext.
      if (urgencyOver) {
        const line = urgencyFlagOf(ctx, message, maxU);
        if (line) e.redFlag = line;
      }
      factors.push(e);
    } else if (id === 'linkCredible') {
      const state = judgeLink(message);
      // result.link (the ink's email_link) distinguishes no page at all from a wrong one, so a
      // victim can say "there's no link here" vs "that link isn't our portal" (lab R4 F7).
      // judgeLink returns 'missing' when no link/page is attached; the factor entry keeps that
      // state (the missing/wrong hint reads it), but email_link reports it as 'none'.
      linkState = state === 'pass' ? 'pass' : state === 'fail' ? 'fail' : 'none';
      const e = entry(target, id, { pass: state === 'pass', state, mode });
      // A page built for somebody else keeps the 'fail' state (hints read it as a wrong page)
      // but says plainly why, and drops the look-alike-domain red flag, which would not be true.
      if (state === 'fail' && isWrongPersonLink(message)) {
        const own = strings(target, id).wrongPerson;
        const ownFail = own && typeof own === 'object' ? own.fail : null;
        e.reply = pick(ownFail, CANONICAL.linkCredible.wrongPerson.fail);
        e.line = e.reply;
        e.redFlag = own && typeof own === 'object' && isStr(own.redFlag) ? own.redFlag : null;
      } else if (state === 'fail' && linkCauseOf(target, message, 'fail') === 'weakPage') {
        // SE-B: a near-miss page keeps the 'fail' state and its red flag (the address is still
        // a look-alike) but the checklist says they were close, without naming what to fix.
        e.reply = CANONICAL.linkCredible.weakPage.fail;
        e.line = e.reply;
      }
      factors.push(e);
    }
  }

  const failedRequired = factors.filter((f) => f.mode === 'required' && !f.pass);
  const landed = open.opened && failedRequired.length === 0;

  // SE-C: what the rows say about a rush depends on whether the send landed.
  if (rushedIn) {
    const pre = factors.find((f) => f.id === 'pretextRelevant');
    pre.passLine = pre.line = CANONICAL.pretextRelevant.rushed[landed ? 'pass' : 'passMissed'];
    // Over their limit, yet the rush carried it: say that it worked on them.
    const over = landed && factors.find((f) => f.id === 'urgencyCalibrated' && !f.pass);
    if (over) over.reply = over.line = CANONICAL.urgencyCalibrated.rushed.fail;
  }

  // On a landing, a rushed person's urgency row says what the pressure did, and `show` puts the
  // passing advisory row on the checklist. A mission's own pass string still wins.
  if (landed && urgencyOpt(target, 'rushed')) {
    const row = factors.find((f) => f.id === 'urgencyCalibrated' && f.pass);
    const detailsRight = factors.every((f) => f.id !== 'pretextRelevant' || f.pass);
    const calm = (urgencyRead || 'low') === 'low';
    let key = null;
    // rushedIn: the reason row has already said the rush did it
    if (!rushedIn && detailsRight && urgencyRead === 'high') key = 'anyway';
    else if (!rushedIn && detailsRight && calm) key = 'calm';
    if (row && key) {
      row.passLine = row.line = pick(strings(target, row.id).pass, CANONICAL.urgencyCalibrated.rushed[key]);
      row.show = true;
    }
  }

  const tells = [];
  if (sender.claimedSender && account.person !== sender.claimedSender) tells.push('senderTrust');
  if (auth.read === 'would-fail') tells.push('senderAuth');
  const info = message.linkInfo;
  if (isStr(message.link) && info && isStr(info.domain) && target.expectedLink &&
      info.domain !== target.expectedLink.realDomain) tells.push('linkCredible');
  // SE-C: pressure that carried a rushed person is a tell too, even under an advisoryMax.
  if (urgencyOver || rushedIn) tells.push('urgencyCalibrated');
  // P5-8 / N-10: a template can name the channel tells its own wording carries (an ask that
  // says "keep it between us" is secrecy_or_bypass; one that leans on the managing partner is
  // borrowed_authority). They join the tells (the flip and the replayed defend card read them)
  // and the meter lists them, so the meter names what the flip and the debrief name.
  const templateFlags = templateFlagsOf(ctx, message);
  for (const f of templateFlags) if (!tells.includes(f)) tells.push(f);

  const hints = arr(target.hints);
  const prior = Number.isInteger(ctx && ctx.priorFailures) && ctx.priorFailures > 0 ? ctx.priorFailures : 0;
  // N4, feedback layer 3: an escalating hint after repeated failures on the same target
  // (04 "Layered, legible feedback", worked example "Hint after the second try"). Shown only
  // on a send that did not land and only once at least one earlier send to this target failed
  // (prior >= 1), so a first miss is not pre-empted. The bridge renders result.hint.
  //
  // H1: the ladder's softest rung is hints[0], shown on the first repeated miss (prior === 1);
  // the index is prior - 1 (not prior), or the ladder's last rung never reaches hints[0].
  const hintIndex = hints.length ? Math.min(Math.max(prior - 1, 0), hints.length - 1) : 0;
  // H1/H2/H3 (lab R3 F3): the first repeated miss (prior === 1) shows the softest ladder rung,
  // hints[0] — a gentle nudge before any specific advice. From the second repeated miss
  // (prior >= 2) a hint keyed to the factor that actually failed takes over, so the advice
  // names the real fault. Without this, every required factor of Pierce and Lord carries a
  // keyed hint, so the keyed hint fired from the first repeated miss and hints[0] was dead
  // content. The ladder (hints[hintIndex]) is still the fallback for a factor with no keyed
  // hint, and for a send that only failed the open check (no required factor to key on).
  const firstFail = failedRequired.length ? failedRequired[0] : null;
  // H3b (lab R4 D6/A3): hints[0] is authored about the first required factor (for Lord,
  // "only trusts the portal's own notices" — senderTrust). On the first repeated miss it is
  // the gentle nudge, but only when the first required factor is the one that failed. If an
  // earlier factor passed and a later one failed (Lord's sender passes, the link fails), the
  // softest rung describes the wrong fault, so show the factor-keyed hint from the first
  // repeated miss instead. When the failing factor has no keyed hint, the ladder still applies.
  const firstRequired = factors.find((f) => f.mode === 'required');
  const firstFactorFailed = !!(firstFail && firstRequired && firstFail.id === firstRequired.id);
  let hint = null;
  if (!landed && prior >= 1) {
    const useKeyed = prior >= 2 || (prior === 1 && !firstFactorFailed);
    const keyed = useKeyed ? selectFactorHint(target, firstFail, header) : null;
    if (isStr(keyed)) hint = keyed;
    else if (hints.length) hint = hints[hintIndex];
  }

  const out = {
    landed,
    open,
    openLine,
    factors,
    claimedSender: sender.claimedSender,
    fromAccount: message.fromAccount,
    hintIndex,
    hint,
    advisory: { urgency: urgencyRead || 'low', senderAuth: auth.read },
    tells,
    templateFlags,
    firstFail: failedRequired.length ? failedRequired[0].id : '',
    // P6-2 / P5-8: why the link failed, for a reply that names the cause: noPage (nothing
    // attached), wrongPerson (a page built for somebody else), wrongService (a page for a different brand than the target uses) or
    // weakPage (SE-B: a page scored in the target's near band, nearThreshold) or wrongAddress
    // (the right service on an address that is not the target's own).
    linkCause: linkCauseOf(target, message, linkState),
    failCount: failedRequired.length,
    attachment: attachmentState,
    link: linkState
  };
  // SE-C, only when the urgency did something: 'rushed' (it stood in for a detail on a landing) or
  // 'gated' (a careful person's urgency.gates failed an opened email). Absent otherwise, so old
  // results are unchanged.
  const gated = open.opened && urgencyOver && factors.some((f) => f.id === 'urgencyCalibrated' && f.mode === 'required');
  if (rushedIn && landed) out.urgencyEffect = 'rushed';
  else if (gated) out.urgencyEffect = 'gated';
  return out;
}

// ----------------------------------------------------------- pre-send gate

/**
 * N11 runtime half. Judging starts only on a sendable message. Two blocks, one
 * fixed neutral line (PRE_SEND_GATE_LINE) that never names the blank, value or
 * source: a blank with no held option, or a requiresIntelToAttempt fact not held.
 * A blank that has options but none chosen gets the ordinary "Choose an option".
 * A message blocked here is not judged: nothing is counted or recorded.
 */
export function preSendGate(target, message, ctx, held) {
  const facts = new Set(arr(held && held.facts));
  const options = (held && held.options) || {};
  const slots = (message && message.slots) || {};
  let unchosen = null;
  const parts = ['from', 'greeting', 'pretext', 'ask'];
  const chosenTemplates = (message && message.templates) || {};
  for (const part of parts) {
    const t = template(ctx, chosenTemplates[part]);
    for (const s of arr(t && t.slots)) {
      if (isStr(slots[s.id])) continue;
      const count = Number.isInteger(options[s.id]) ? options[s.id] : 0;
      if (count === 0) return { ok: false, reason: 'empty-blank', line: PRE_SEND_GATE_LINE };
      if (!unchosen) unchosen = s;
    }
  }
  for (const f of arr(target && target.requiresIntelToAttempt)) {
    if (!facts.has(f)) return { ok: false, reason: 'missing-intel', line: PRE_SEND_GATE_LINE };
  }
  if (unchosen) {
    const label = isStr(unchosen.label) ? unchosen.label : unchosen.id;
    return { ok: false, reason: 'unchosen', line: 'Choose an option for the ' + label + ' blank' };
  }
  return { ok: true, reason: null, line: null };
}

// ------------------------------------------------------ data-only reply (N7)

/**
 * The reply for a target with no character (00 section 10, "Timing and delivery"):
 * replies.landed when the message landed, otherwise the fail line of the first failed
 * required factor in library order (the open line when only the open check failed).
 * setGlobal is the target's outcome.setGlobal, to apply on delivery, only on a landing.
 * A target with a character returns text null: its ink writes the reply.
 */
export function dataOnlyReply(target, result, { priorFailures = 0 } = {}) {
  if (target && isStr(target.character)) {
    return { text: null, landed: !!result.landed, firstFail: result.firstFail, setGlobal: null };
  }
  let text;
  const reaction = missReaction(target, result, priorFailures);
  if (result.landed) {
    text = pick(target && target.replies && target.replies.landed, 'Thanks, received.');
  } else {
    // byChoice, cause, onMiss line, replies.missed (an in-voice decline, P3 N4), in one rule.
    text = missReplyText(target, result, { priorFailures });
    if (text === null) {
      const first = result.factors.find((f) => f.mode === 'required' && !f.pass);
      text = first ? first.reply : result.openLine;
    }
  }
  const og = target && target.outcome && target.outcome.setGlobal;
  const out = {
    text,
    landed: !!result.landed,
    firstFail: result.firstFail,
    // A landing sets the landed outcome only; an opened miss sets the person's miss global only.
    setGlobal: result.landed && og ? { ...og } : (reaction && reaction.setGlobal ? { [reaction.setGlobal]: true } : null)
  };
  if (reaction) out.habit = reaction.habit;
  return out;
}
