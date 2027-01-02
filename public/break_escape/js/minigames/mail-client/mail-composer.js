// Mail composer: template parts with blanks, a blank picker fed from held
// evidence, and the pre-send gate (SE design 01 §2 "Compose", N10; contract
// 00 §10 "Composing: templates with blanks" and "Template and slot schema";
// 04 N11 runtime, via systems/phish-rules.js preSendGate). Packet P1-E2.
//
// What is here: the compose view that lets the player pick the To contact, a
// From/greeting/pretext/ask template per part, a subject, and fill each
// template's blanks from the evidence they hold, then builds the `message`
// (00 §3) and reports whether it can be sent. Judging the message, writing the
// sent record and the delivery job, drafts persistence and the Attach control
// for links are the mail bridge (P1-F) / Phase 5; the composer calls onSend
// with the built message and leaves those to the host.
//
// The option-building and gate helpers are pure and exported so the slice and
// the tests can read them without a DOM. A blank offers only what the player
// has found (a stale fact's value included); a blank with nothing held stays
// empty and blocks Send with the neutral pre-send line, which never names the
// missing fact (00 §10).

import { preSendGate, PRE_SEND_GATE_LINE, evaluateMessage, templateFlagLine } from '../../systems/phish-rules.js';

export { PRE_SEND_GATE_LINE };

const PARTS = ['from', 'greeting', 'pretext', 'ask'];
// The payload-kit kinds that attach as a file. `link` is a separate control (_renderLink,
// P5-G): it opens the landing-page builder (00 §1, 01 §2 Attach), not the file menu.
const ATTACHMENT_KINDS = new Set(['spreadsheet', 'document', 'pdf', 'archive', 'image', 'executable']);
const NAME_SUFFIXES = ['_first', '_short', '_formal', '_full'];
const SE_INTEL_PREFIX = 'se_intel_';
/** The "More below" strip's height (mail-client-minigame.css .mail-more): 18px line, 4px padding, 2px edge. */
const MORE_STRIP_PX = 24;
/** An empty blank's line when the host names no research screens (51; BE0 27 Dec). */
export const NO_EVIDENCE_TEXT = "You haven't found the evidence for this yet.";

const isStr = (v) => typeof v === 'string' && v.length > 0;
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const arr = (v) => (Array.isArray(v) ? v : []);

/** Person id of a sender-name value id such as baker_full or leeds_baker_full. */
function personOfName(valueId) {
    if (!isStr(valueId)) return null;
    for (const suffix of NAME_SUFFIXES) {
        if (valueId.endsWith(suffix) && valueId.length > suffix.length) {
            return valueId.slice(0, -suffix.length);
        }
    }
    return null;
}

/** An entry's `about` is matched to a slot's `about`; a missing one on either side counts as null. */
function aboutMatches(entryAbout, slotAbout) {
    return (entryAbout ?? null) === (slotAbout ?? null);
}

/** A note Mythos made itself (hearsay with source 'mythos') is not checked intel: it never goes into an email.
 *  What a person told the player is used as any other fact. */
const isFromMythos = (fact) => isObject(fact) && isObject(fact.hearsay) && fact.hearsay.source === 'mythos';

/**
 * The bare ids of the facts the player holds: the `social.intelFacts` ids whose
 * `se_intel_<id>` global is true (00 §5; docs write bare ids, the engine the
 * prefixed name). Mythos's own notes are left out.
 */
export function heldFactIds(intelFacts, globals = {}) {
    const facts = isObject(intelFacts) ? intelFacts : {};
    return Object.keys(facts).filter((id) => globals[`${SE_INTEL_PREFIX}${id}`] === true && !isFromMythos(facts[id]));
}

/** Every `provides` entry of the held facts, flattened (each tagged with its factId). */
export function heldProvides(factIds, intelFacts) {
    const facts = isObject(intelFacts) ? intelFacts : {};
    const out = [];
    for (const id of arr(factIds)) {
        if (isFromMythos(facts[id])) continue;
        for (const p of arr(facts[id] && facts[id].provides)) {
            if (isObject(p) && isStr(p.type)) out.push({ ...p, factId: id });
        }
    }
    return out;
}

/**
 * Address options (00 §1 "an `address` entry carries either a `rule` or a fixed
 * `value`"): a rule entry builds one `<person>_address` option per person the
 * player holds a sender name for, with the address taken from `social.people`;
 * a fixed entry offers its one address. No rule entry held means no built
 * addresses, so `email_pattern` without a sender name builds nothing.
 */
function addressOptions(entries, people) {
    const peopleArr = arr(people);
    const addr = entries.filter((e) => e.type === 'address');
    const out = [];
    const seen = new Set();
    if (addr.some((e) => isStr(e.rule))) {
        for (const n of entries) {
            if (n.type !== 'name' || n.about !== 'sender') continue;
            const person = personOfName(n.value);
            if (!person) continue;
            const value = `${person}_address`;
            if (seen.has(value)) continue;
            const p = peopleArr.find((pp) => pp && pp.id === person);
            if (!p || !isStr(p.address)) continue;
            out.push({ value, label: p.address, kind: n.kind || 'generic' });
            seen.add(value);
        }
    }
    for (const e of addr) {
        if (!isStr(e.value) || seen.has(e.value)) continue;
        out.push({ value: e.value, label: e.label || e.value, kind: e.kind || 'generic' });
        seen.add(e.value);
    }
    return out;
}

/**
 * The options a blank offers: the `provides` entries of held facts whose `type`
 * matches the slot and whose `about` matches the slot's (00 §10 "Template and
 * slot schema", §1 "Filter rule"). Returns [{ value, label, kind }], de-duped
 * by value id. Address slots use the rule above.
 */
export function optionsForSlot(slot, { entries, people } = {}) {
    const held = arr(entries);
    if (!isObject(slot)) return [];
    if (slot.type === 'address') return addressOptions(held, people);
    const out = [];
    const seen = new Set();
    for (const e of held) {
        if (e.type !== slot.type || !aboutMatches(e.about, slot.about)) continue;
        if (!isStr(e.value) || seen.has(e.value)) continue;
        out.push({ value: e.value, label: e.label || e.value, kind: e.kind || 'generic' });
        seen.add(e.value);
    }
    return out;
}

function templateOf(templates, id) {
    return isObject(templates) && isStr(id) && isObject(templates[id]) ? templates[id] : null;
}

/** A subject's `requiresTemplate` as a list of template ids (a string is one id). */
function subjectTemplates(subject) {
    const r = subject && subject.requiresTemplate;
    if (isStr(r)) return [r];
    return Array.isArray(r) ? r.filter(isStr) : [];
}

/** The From template's name/address slots, found by type (robust to slot id naming). */
function fromSlots(template) {
    const slots = arr(template && template.slots);
    return {
        name: slots.find((s) => s.type === 'name') || null,
        address: slots.find((s) => s.type === 'address') || null
    };
}

// ─────────────────────────────────────────────────────────── the compose view

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

/**
 * A dropdown that shows its whole choice while closed. A native closed select draws one line and cuts
 * the rest off, just when the player reads the message over before sending. The text beside it wraps
 * and sets the height; the select lies over it with its own text see-through, and works as before.
 */
export function wholeChoice(select) {
    const wrap = el('div', 'mail-compose-pick');
    const chosen = Array.from(select.children).find((o) => o.selected) || select.children[0];
    const text = el('span', 'mail-compose-pick-text', chosen ? chosen.textContent : '');
    text.setAttribute('aria-hidden', 'true');   // the select already says it
    if ((chosen && isAddressValue(chosen.textContent)) || select.classList.contains('mail-compose-sendas-select')) {
        text.classList.add('is-address');
    }
    if (select.disabled) text.classList.add('is-disabled');
    if (select.classList.contains('mail-burned')) text.classList.add('mail-burned');
    wrap.append(text, select);
    return wrap;
}

// Fonts rule (00 §address): a web/email address reads in the address font (--se-font-address),
// prose in the readable pixel font. The same regex mail-reader._appendBodyText uses, so a composed
// chip's address reads as it does in the inbox (E10 F-E10-9: "operations@quayholt.example" was in
// the pixel font). Nothing is hardcoded; detection is by the value itself.
const ADDRESS_RE = /(https?:\/\/[^\s]+|www\.[^\s]+|[^\s@]+@[^\s@]+\.[^\s@]+)/g;

/** Append `text` to `node`, wrapping any web/email address in a `.mail-blank-address` span. */
export function appendWithAddresses(node, text) {
    const s = typeof text === 'string' ? text : '';
    if (!s) return;
    ADDRESS_RE.lastIndex = 0;
    let last = 0;
    let m;
    while ((m = ADDRESS_RE.exec(s)) !== null) {
        let token = m[0];
        const start = m.index;
        const trail = (token.match(/[.,;:!?)\]}>'"]+$/) || [''])[0];
        if (trail) token = token.slice(0, token.length - trail.length);
        if (!token) continue;
        if (start > last) node.appendChild(document.createTextNode(s.slice(last, start)));
        node.appendChild(el('span', 'mail-blank-address', token));
        if (trail) node.appendChild(document.createTextNode(trail));
        last = start + m[0].length;
    }
    if (last === 0) { node.appendChild(document.createTextNode(s)); return; }
    if (last < s.length) node.appendChild(document.createTextNode(s.slice(last)));
}

/** True when the trimmed value is, in whole, a single web/email address (so it belongs in the
 *  address font): used to style a native <option> whose text is just an address. */
export function isAddressValue(text) {
    const t = String(text == null ? '' : text).trim();
    if (!t) return false;
    ADDRESS_RE.lastIndex = 0;
    const m = ADDRESS_RE.exec(t);
    return !!m && m.index === 0 && m[0].length === t.length;
}

/** A phone or a short window: the sizes where the mail's layout rules differ (mail-client-minigame.css). */
export function smallWindow(win = typeof window !== 'undefined' ? window : null) {
    return win?.matchMedia?.('(max-width: 1000px), (max-height: 500px)')?.matches === true;
}

/**
 * MI3: a short, key-order-free signature of a saved landing-page record (choices and score), so a
 * removal marker can tell the page it was made against from a page rebuilt since. Saved records
 * come back from the server with their keys reordered, so keys are sorted before hashing.
 */
function recordSig(rec) {
    if (!isObject(rec)) return '';
    const norm = (v) => {
        if (Array.isArray(v)) return v.map(norm);
        if (isObject(v)) return Object.keys(v).sort().reduce((o, k) => { o[k] = norm(v[k]); return o; }, {});
        return v;
    };
    const text = JSON.stringify(norm({ choices: rec.choices, credibility: rec.credibility, meetsThreshold: rec.meetsThreshold }));
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(16);
}

export class MailComposer {
    /**
     * @param {HTMLElement} parent
     * @param {object} opts
     *   people, templates, phishTargets, intelFacts, payloadKit   scenario data (00 §11)
     *   landingPages   social.landingPages, for the `link` kind (01 N4)
     *   account        resolved sending account { id, address, displayName, spoofsFrom, person, burned }
     *   accounts       every resolved account of the device (the "Send as" choices)
     *   onSendAs       (accountId) => void           the player picked another account in "Send as"
     *   onAttachLink   (kit) => void                 a `link` kit was chosen whose page is not built
     *   contacts       visible contacts [{ id, name, addresses, role, targetId, character }]
     *   globals        global variables (held facts, burned_<id>)
     *   pushLayer      (close, name) => remover    the overlay's Esc-layer hook
     *   onSend         (message, composer) => void  called on a gated-open send
     *   onChange       (draft) => void               draft changed (for P1-F persistence)
     *   draft          restored draft to prime the form
     *   onClose        () => void                    the composer's Back control
     */
    constructor(parent, opts = {}) {
        this.opts = opts;
        this.people = arr(opts.people);
        this.templates = isObject(opts.templates) ? opts.templates : {};
        this.targets = new Map(arr(opts.phishTargets).filter((t) => t && isStr(t.id)).map((t) => [t.id, t]));
        this.intelFacts = isObject(opts.intelFacts) ? opts.intelFacts : {};
        this.payloadKit = arr(opts.payloadKit);
        this.landingPages = arr(opts.landingPages);
        this.account = opts.account || null;
        this.accounts = arr(opts.accounts);
        this.contacts = arr(opts.contacts);
        this.globals = isObject(opts.globals) ? opts.globals : {};
        // The live red-flag meter (01 "red-flag meter", 04 N) is per target: the
        // target's `redFlagMeter` boolean, defaulting to mailClient.showRedFlagMeter
        // (passed in as meterDefault). `evaluate` is the shell's live judge (bias +
        // evaluateMessage); absent, the composer judges from phish-rules directly.
        this.meterDefault = opts.meterDefault === true;
        this.evaluate = typeof opts.evaluate === 'function' ? opts.evaluate : null;
        // Free-text flavour body (01 §2 "Body", §N "Free-text flavour"; 00 §10, §13): when
        // the scenario turns it on (mailClient.bodyMode "freeText" or freeTextFlavour true),
        // the composer shows one extra box under the template parts. Whatever the player types
        // rides on the message as `freeText` and is shown in the sent mail, but it is never
        // judged (phish-rules reads only the template slots) and never reaches the ink (the
        // mail runner writes no variable from it), so the templated parts still decide the send.
        this.freeTextEnabled = opts.bodyMode === 'freeText' || opts.freeTextFlavour === true;
        this.freeText = '';

        this.heldIds = heldFactIds(this.intelFacts, this.globals);
        this.entries = heldProvides(this.heldIds, this.intelFacts);

        this.contactId = null;      // selected To contact id
        this.toAddress = '';        // email_to
        this.choice = {};           // part -> template id
        this.slots = {};            // slot id -> value id
        this.attachment = null;     // payload-kit item id
        this.link = null;           // payload-kit `link` item id (a built landing page)
        // MI3 (fixSingleOptions only): the link the player took off this mail, as
        // { off: kitId, sig: <page record signature> }, so a page the builder attached does not
        // come back attached by itself. Saved in the draft's `link` key as that object.
        this._linkOff = null;
        this.gate = { ok: false, reason: 'empty-blank', line: '' };
        this._picker = null;
        this._popPicker = null;
        this._draftRestored = false;

        // pixel-scroll: the composer scrolls on a phone-sized frame (the Ask picker, flags toggle
        // and blank warning can sit below the fold); the shared pixel-art scrollbar is the "more
        // below" cue, the same one the result panel uses (ca06 m1, no scroll cue reported).
        this.root = el('div', 'mail-composer pixel-scroll');
        this.root.setAttribute('role', 'form');
        this.root.setAttribute('aria-label', 'New message');
        parent.appendChild(this.root);

        // Ink-driven plain email (systems/mail-ink.js; README_scenario_design.md "Ink-driven email"):
        // a contact the host calls 'ink' or 'both' gets suggested replies instead of the judged form.
        // opts.inkMode(contact) -> 'ink' | 'both' | other; opts.ink = { labels, prepare, plan, send };
        // opts.inkChoice picks a suggested reply on open; opts.onInkSent(result, contact) closes up.
        this.ink = null;
        this.judgedChosen = false;
        this.destroyed = false;
        this._restoreDraft(opts.draft);
        this._selectDefaultContact();
        this._pruneStaleDraft();
        // A fresh message with no stored draft takes up what was kept for its recipient
        const fresh = !this._draftRestored && !isObject(opts.carryDraft) && !opts.forceTargetId
            && !opts.presetContactId && !Number.isInteger(opts.inkChoice);
        if (fresh) this._takeKept(this.contactId);
        // "Send as" changed mid-draft: keep what is still valid for the new account (R19 F19-1).
        // The draft being carried wins over an older unsent one the new account holds (lab R20
        // F20-3); the client passes none when the learner had not touched the form.
        // A carried draft stays its first account's until the learner edits it here (55): switching
        // back untouched reopens that account's own draft, and a send clears both.
        this.carryNotice = '';
        this.edited = false;
        this.filled = false; // filled in by Mythos, or left by a failed send: see _keepForContact
        this.carriedFrom = null;
        if (isObject(opts.carryDraft)) {
            this.carriedFrom = isStr(opts.carriedFrom) ? opts.carriedFrom : null;
            this._carryOver(opts.carryDraft);
            // The recipient may have changed: drop a page link this one is not offered. The same
            // test as _pruneStaleDraft, which does not run here (a carry is not a restored draft).
            if (this.link && !this.linkKitsForTarget().some((k) => k.id === this.link)) this.link = null;
        }
        this.render();
        this._startInk();
    }

    /**
     * Carry a draft over from another account. A part is kept when the new account offers the
     * same option; otherwise it takes this account's default (or stays unchosen) and is named in
     * a one-line notice. Only the recipient, From, greeting, pretext, ask and subject can differ.
     * A part the carried draft lacks or cannot use here falls back to this account's own unsent
     * draft when that still fits (55), so a round trip through another account loses nothing.
     * The carry itself is not an edit: nothing is saved until the learner changes something.
     */
    _carryOver(prev) {
        const cleared = [];
        const filled = [];   // parts taken from this account's earlier draft, to be named (m2)
        const own = this._draftRestored || isObject(this.opts.draft) ? {
            contactId: this.contactId, to: this.toAddress, choice: { ...this.choice },
            slots: { ...this.slots }, subject: this._subjectId
        } : null;
        let contact = this.contacts.find((c) => c && c.id === prev.contactId)
            || this.contacts.find((c) => c && isStr(prev.to) && arr(c.addresses).includes(prev.to));
        let ownContact = false;
        if (!contact && own && isStr(own.contactId)) {
            contact = this.contacts.find((c) => c && c.id === own.contactId) || null;
            ownContact = !!contact;
        }
        // Start clean for whichever recipient this account has, then lay the old choices on top.
        this.contactId = null;
        this._draftRestored = false;
        this.toAddress = '';
        this.choice = {};
        this.slots = {};
        this._subjectId = null;
        if (contact) {
            this.selectContact(contact.id, false);
            const to = ownContact ? own.to : prev.to;
            if (arr(contact.addresses).includes(to)) this.toAddress = to;
            if (ownContact && (isStr(prev.contactId) || isStr(prev.to))) filled.push('To');
        } else {
            this._selectDefaultContact();
            if (isStr(prev.contactId) || isStr(prev.to)) cleared.push('To');
        }
        if (this.target) {
            const names = { from: 'From', greeting: 'greeting', pretext: 'pretext', ask: 'ask' };
            const was = isObject(prev.templates) ? prev.templates : {};
            for (const part of PARTS) {
                const id = was[part];
                const fits = isStr(id) && this.templateSet(part).includes(id);
                const ownId = own && own.choice[part];
                const src = fits ? { id, slots: prev.slots }
                    : (isStr(ownId) && this.templateSet(part).includes(ownId) ? { id: ownId, slots: own.slots } : null);
                if (src) {
                    // A hidden From is never named: the account sends as itself.
                    if (!fits && !(part === 'from' && this.fromForced)) filled.push(names[part]);
                    this.choice[part] = src.id;
                    const tpl = templateOf(this.templates, src.id);
                    for (const sl of arr(tpl && tpl.slots)) {
                        if (isObject(src.slots) && isStr(src.slots[sl.id])) this.slots[sl.id] = src.slots[sl.id];
                    }
                } else if (isStr(id) && this.choice[part] !== id) {
                    cleared.push(names[part]);
                }
            }
            const subjectFits = (id) => isStr(id) && this.visibleSubjects().some((x) => x.id === id);
            if (subjectFits(prev.subject)) this._subjectId = prev.subject;
            else if (own && subjectFits(own.subject)) { this._subjectId = own.subject; filled.push('subject'); }
            else if (isStr(prev.subject)) cleared.push('subject');
        }
        if (isStr(prev.attachment)) this.attachment = prev.attachment;
        if (isStr(prev.link)) this.link = prev.link;
        else this._restoreLinkOff(prev.link);
        if (isStr(prev.freeText)) this.freeText = prev.freeText;
        this.carryNotice = [
            cleared.length ? `Cleared for this account: ${cleared.join(', ')}.` : '',
            filled.length ? `Filled in from this account's earlier draft: ${filled.join(', ')}.` : ''
        ].filter(Boolean).join(' ');
    }

    // ── state ──────────────────────────────────────────────────────────────

    get target() {
        // A judged follow-up (01 N8 "Write your reply. This one is judged",
        // #compose_reply:<targetId>) forces the target: the thread names a phishTargets
        // entry of the same character, judged like any other send, with inReplyTo set.
        if (isStr(this.opts.forceTargetId)) return this.targets.get(this.opts.forceTargetId) || null;
        const c = this.contacts.find((x) => x && x.id === this.contactId);
        return c && isStr(c.targetId) ? this.targets.get(c.targetId) || null : null;
    }

    get contact() {
        return this.contacts.find((x) => x && x.id === this.contactId) || null;
    }

    /** An account the ink has reported (`burned_<id>`, 00 §10a): shown greyed and cannot send. */
    isBurned(acct) {
        return !!acct && (acct.burned === true || this.globals[`burned_${acct.id}`] === true);
    }

    /** True when some other listed, unreported account may spoof the From (the hint then says Switch account). */
    get anotherSpoofs() {
        return !!this.spoofingAccount;
    }

    /** The first other listed, unreported account that may spoof the From, or null; the hint names it. */
    get spoofingAccount() {
        return this.accounts.find((a) => a && this.account && a.id !== this.account.id
            && a.spoofsFrom === true && !this.isBurned(a)) || null;
    }

    /** From is forced to the account (no claimed-From blanks) when it cannot spoof (00 §10a, 01 §2). */
    get fromForced() {
        return !(this.account && this.account.spoofsFrom === true);
    }

    /**
     * The default wording for a part the composer fills in for the player (every part but
     * the pretext, which is their deliberate choice). The calmest option wins — the lowest
     * `urgency` authored on the templates, ties broken by the set's order — so a one-click
     * send never lands on a pre-selected urgent line (E6 F3). A set whose templates author no
     * urgency (From, greeting) falls back to the first, as before.
     */
    _defaultTemplate(set) {
        const list = arr(set).filter(isStr);
        if (!list.length) return null;
        const RANK = { low: 0, medium: 1, high: 2 };
        let best = list[0];
        let bestRank = Infinity;
        for (const id of list) {
            const tpl = templateOf(this.templates, id);
            const u = tpl && isStr(tpl.urgency) ? RANK[tpl.urgency] : undefined;
            const rank = Number.isFinite(u) ? u : 0; // no urgency authored reads as calm
            if (rank < bestRank) { best = id; bestRank = rank; }
        }
        return best;
    }

    /**
     * E3: a part the player must pick on purpose. The pretext always is; with fixSingleOptions
     * (the awareness skin) so is any other part that offers more than one wording, so no select
     * opens already decided. A one-option part is never a choice (it renders as fixed text).
     */
    _deliberate(part) {
        if (this.templateSet(part).length <= 1) return false;
        return part === 'pretext' || this.opts.fixSingleOptions === true;
    }

    templateSet(part) {
        const t = this.target;
        const set = (t && isObject(t.templateSets) ? arr(t.templateSets[part]) : []).filter((id) => isStr(id));
        if (part === 'from' && this.fromForced) {
            // An account that cannot spoof forces the From to itself: offer only a
            // blank-free From (from_own, else the first slotless template authored).
            if (set.includes('from_own')) return ['from_own'];
            const slotless = set.find((id) => {
                const tpl = templateOf(this.templates, id);
                return tpl && !arr(tpl.slots).length;
            });
            return slotless ? [slotless] : (set.length ? [set[0]] : ['from_own']);
        }
        return set;
    }

    _selectDefaultContact() {
        if (this.contactId) return;
        // A judged follow-up opens pre-addressed to the character it answers (01 N8):
        // the host passes presetContactId (the contact of the reply's character), so the
        // To line is fixed and the player writes straight back into the thread.
        if (isStr(this.opts.presetContactId)) {
            const preset = this.contacts.find((c) => c && c.id === this.opts.presetContactId);
            if (preset) {
                if (this._draftRestored) {
                    this.contactId = preset.id;
                    if (!this.toAddress) this.toAddress = arr(preset.addresses)[0] || '';
                } else {
                    this.selectContact(preset.id, false);
                }
                return;
            }
        }
        const withTarget = this.contacts.find((c) => c && isStr(c.targetId));
        const first = withTarget || this.contacts[0] || null;
        if (!first) return;
        // A restored draft already chose its parts; binding a default recipient
        // through selectContact would reset choice/slots/attachment, so bind it
        // directly and keep the restored form (D3: the unsent draft must come back).
        if (this._draftRestored) {
            this.contactId = first.id;
            if (!this.toAddress) this.toAddress = arr(first.addresses)[0] || '';
            return;
        }
        this.selectContact(first.id, false);
    }

    /**
     * The sender the player set up for the current recipient: a wording other than the default, or one
     * with a blank filled in. Null when they have not touched it, so the next person gets their own default.
     * With fixSingleOptions the form fills a blank that has one option: that is not the player's doing.
     */
    _chosenSender() {
        const id = this.choice.from;
        if (!this.contactId || this.fromForced || !isStr(id)) return null;
        const slots = {};
        let filled = false;
        for (const sl of arr((templateOf(this.templates, id) || {}).slots)) {
            if (!isStr(this.slots[sl.id])) continue;
            slots[sl.id] = this.slots[sl.id];
            if (this.opts.fixSingleOptions !== true || this.optionsFor(sl).length > 1) filled = true;
        }
        const opening = this._deliberate('from') ? null : this._defaultTemplate(this.templateSet('from'));
        return id !== opening || filled ? { id, slots } : null;
    }

    /** Lay a chosen sender over the new recipient's default, where that recipient's form offers it. */
    _keepSender(sender) {
        if (!sender || !this.templateSet('from').includes(sender.id)) return;
        this.choice.from = sender.id;
        for (const sl of arr((templateOf(this.templates, sender.id) || {}).slots)) {
            const v = sender.slots[sl.id];
            if (isStr(v) && this.optionsFor(sl).some((o) => o.value === v)) this.slots[sl.id] = v;
        }
    }

    /**
     * The player picked someone else in "To". The draft for the person left behind is kept (in
     * opts.keptDrafts, page memory only) and comes back when they are picked again, with its own sender.
     * Anyone new keeps the sender the player set up, where their form offers it; never one a program filled in.
     */
    changeContact(id) {
        if (id === this.contactId) return;
        const sender = this.filled && !this.edited ? null : this._chosenSender();
        this._keepForContact();
        this.filled = false;
        this.selectContact(id, false);
        if (!this._takeKept(id)) this._keepSender(sender);
        this._emitChange();
        this.render();
        this._startInk();
    }

    _keepForContact() {
        const kept = this.opts.keptDrafts;
        if (!kept || !this.contactId || this.opts.forceTargetId || this._inkActive()) return;
        // Only what the player wrote here may replace a kept draft: not one a program filled in (`filled`
        // also marks a failed email left in the form to send again)
        if (!this.edited && (kept.has(this.contactId) || !(this._draftRestored || this.carriedFrom || this.filled))) return;
        kept.set(this.contactId, this.draft());
    }

    _takeKept(id) {
        const draft = id && !this.opts.forceTargetId ? this.opts.keptDrafts?.get(id) : null;
        if (!draft) return false;
        this._restoreDraft(draft);
        this._pruneStaleDraft();
        // The account may have changed since: a part no longer offered takes its usual default
        for (const part of PARTS) {
            if (this.choice[part] || this._deliberate(part)) continue;
            const set = this.templateSet(part);
            if (set.length) this.choice[part] = this._defaultTemplate(set);
        }
        return true;
    }

    selectContact(id, rerender = true) {
        const c = this.contacts.find((x) => x && x.id === id);
        this.judgedChosen = false;
        this.ink = null;
        this.contactId = c ? c.id : null;
        this.toAddress = c ? (arr(c.addresses)[0] || '') : '';
        this.choice = {};
        this.slots = {};
        this._subjectId = null; // each person's own: never the last person's subject
        this.attachment = null;
        this.link = null;
        for (const part of PARTS) {
            // The pretext is the player's deliberate choice (01 §2): leave it unchosen so
            // the composer opens with Send disabled until they pick one (P1-T). Every other
            // part is defaulted (From is forced, greeting/ask usually have one option).
            if (this._deliberate(part)) continue;
            const set = this.templateSet(part);
            if (set.length) this.choice[part] = this._defaultTemplate(set);
        }
        if (rerender) { this._emitChange(); this.render(); this._startInk(); }
    }

    // ── ink-driven plain email ─────────────────────────────────────────────────

    _inkMode() {
        const c = this.contact;
        if (!c || isStr(this.opts.forceTargetId) || typeof this.opts.inkMode !== 'function' || !this.opts.ink) return 'none';
        return this.opts.inkMode(c);
    }

    /** True while the plain (suggested replies) form is showing for the selected contact. */
    _inkActive() {
        const mode = this._inkMode();
        return (mode === 'ink' || mode === 'both') && !this.judgedChosen;
    }

    /**
     * Show the blanks form for a contact who also offers suggested replies, as "Write your own"
     * does. False when the contact only takes suggested replies.
     */
    useJudgedForm() {
        if (this._inkMode() === 'both' && !this.judgedChosen) {
            this.judgedChosen = true;
            this.render();
        }
        return !this._inkActive();
    }

    _inkLabels() {
        return (this.opts.ink && this.opts.ink.labels) || {};
    }

    /** Ask the host what this contact offers: pending choices, on_compose's, or a wait. */
    _startInk() {
        if (!this._inkActive()) return;
        const contact = this.contact;
        const id = contact.id;
        this.ink = { contactId: id, state: 'loading', options: [], index: null, plan: null, error: '', busy: false };
        this.render();
        Promise.resolve(this.opts.ink.prepare(contact)).then((res) => {
            if (this.destroyed || !this.ink || this.contactId !== id) return;
            this.ink.state = res && res.state ? res.state : 'none';
            this.ink.options = res && Array.isArray(res.options) ? res.options : [];
            const want = this.opts.inkChoice;
            this.opts.inkChoice = null;
            if (this.ink.state === 'choices' && Number.isInteger(want)) return this.pickInk(want);
            this.render();
            return undefined;
        }).catch((err) => {
            console.error('mail ink prepare failed:', err);
            if (this.destroyed || !this.ink) return;
            this.ink.state = 'none';
            this.render();
        });
    }

    /** The player picks a suggested reply: show the whole message it would send. */
    async pickInk(index) {
        const ink = this.ink;
        if (!ink || ink.busy) return;
        const L = this._inkLabels();
        ink.busy = true; ink.error = '';
        let plan = null;
        try { plan = await this.opts.ink.plan(this.contact, index); } catch (err) { console.error('mail ink plan failed:', err); }
        if (this.destroyed || this.ink !== ink) return;
        ink.busy = false;
        if (plan && plan.ok) { ink.index = index; ink.plan = plan; ink.error = ''; }
        else { ink.index = null; ink.plan = null; ink.error = plan && plan.reason === 'forward-missing' ? L.forwardMissing : L.unavailable; }
        this.render();
        // Show the filled message from the top, To and From first (67).
        if (this.root) this.root.scrollTop = 0;
    }

    /** Back from a filled message to the list of suggestions. */
    chooseAnotherInk() {
        if (!this.ink) return;
        this.ink.index = null; this.ink.plan = null; this.ink.error = '';
        this.render();
    }

    /** Send the filled message; the host queues the reply and closes the composer. */
    async sendInk() {
        const ink = this.ink;
        if (!ink || ink.busy || !ink.plan || !Number.isInteger(ink.index)) return;
        const L = this._inkLabels();
        ink.busy = true; ink.error = '';
        this.render();
        let res = null;
        try { res = await this.opts.ink.send(this.contact, ink.index, this.opts.inReplyTo || null); } catch (err) { console.error('mail ink send failed:', err); }
        if (this.destroyed || this.ink !== ink) return;
        ink.busy = false;
        if (res && res.ok) {
            try { this.opts.onInkSent?.(res, this.contact); } catch (err) { console.error('mail onInkSent failed:', err); }
            return;
        }
        ink.error = res && res.reason === 'forward-missing' ? L.forwardMissing : L.unavailable;
        this.render();
    }

    _renderInk() {
        const L = this._inkLabels();
        const ink = this.ink || { state: 'loading', options: [], plan: null, error: '', busy: false };
        const wrap = el('div', 'mail-ink-compose');
        const acct = this.account;
        const fromRow = el('div', 'mail-compose-row');
        fromRow.append(el('span', 'mail-compose-label', L.from || 'From'),
            el('span', 'mail-compose-value', acct ? (acct.address || acct.displayName || '') : ''));
        wrap.appendChild(fromRow);
        const plan = ink.plan;
        if (plan) {
            // An empty subject draws no row: an empty "Subject" over the chosen line read as if the
            // line were the subject (fix audit 3, 67). The line is labelled as the message instead.
            if (isStr(plan.subject)) {
                const row = el('div', 'mail-compose-row');
                row.append(el('span', 'mail-compose-label', L.subject), el('span', 'mail-compose-value mail-ink-subject', plan.subject || ''));
                wrap.appendChild(row);
            }
            if (Array.isArray(plan.attachments) && plan.attachments.length) {
                const row = el('div', 'mail-compose-row');
                row.appendChild(el('span', 'mail-compose-label', L.attachments));
                const chips = el('span', 'mail-chips');
                for (const a of plan.attachments) chips.appendChild(el('span', 'mail-chip mail-chip-attachment mail-ink-attachment', a.label || a.kitId || 'Attachment'));
                row.appendChild(chips);
                wrap.appendChild(row);
            }
            const msgRow = el('div', 'mail-compose-row mail-ink-message-row');
            msgRow.append(el('span', 'mail-compose-label', L.message || 'Message'), el('div', 'mail-ink-body', plan.body || ''));
            wrap.appendChild(msgRow);
        } else if (ink.state === 'loading') {
            wrap.appendChild(el('p', 'mail-compose-note', L.loading));
        } else if (ink.state === 'waiting') {
            wrap.appendChild(el('p', 'mail-compose-note mail-ink-waiting', L.waiting));
        } else if (ink.state === 'choices' && ink.options.length) {
            wrap.appendChild(el('p', 'mail-followup-label', L.suggestedReplies));
            const list = el('div', 'mail-suggest-list');
            list.setAttribute('role', 'group');
            list.setAttribute('aria-label', L.suggestedReplies);
            ink.options.forEach((text, i) => {
                const chip = el('button', 'mail-suggest-chip minigame-button', text);
                chip.type = 'button';
                chip.title = text;
                chip.dataset.choice = String(i);
                chip.disabled = ink.busy === true;
                chip.addEventListener('click', () => this.pickInk(i));
                list.appendChild(chip);
            });
            wrap.appendChild(list);
        } else {
            wrap.appendChild(el('p', 'mail-compose-note mail-ink-nothing', L.nothing));
        }
        if (ink.error) {
            const err = el('p', 'mail-compose-gate mail-ink-error', ink.error);
            err.setAttribute('role', 'alert');
            wrap.appendChild(err);
        }
        const bar = el('div', 'mail-compose-send-bar');
        const back = el('button', 'mail-compose-back minigame-button', 'Back');
        back.type = 'button';
        back.addEventListener('click', () => { try { this.opts.onClose?.(); } catch (e) { /* host owns close */ } });
        bar.appendChild(back);
        if (plan) {
            const another = el('button', 'mail-ink-another minigame-button', L.chooseAnother);
            another.type = 'button';
            another.disabled = ink.busy === true;
            another.addEventListener('click', () => this.chooseAnotherInk());
            const send = el('button', 'mail-compose-send mail-ink-send minigame-button', ink.busy ? L.sending : L.send);
            send.type = 'button';
            send.disabled = ink.busy === true;
            send.addEventListener('click', () => this.sendInk());
            bar.append(another, send);
            this.sendButton = send;
        } else if (this._inkMode() === 'both') {
            const own = el('button', 'mail-ink-own minigame-button', L.writeYourOwn);
            own.type = 'button';
            own.addEventListener('click', () => { this.judgedChosen = true; this.render(); });
            bar.appendChild(own);
        }
        wrap.appendChild(bar);
        this.root.appendChild(wrap);
    }

    chooseTemplate(part, id) {
        const set = this.templateSet(part);
        if (!set.includes(id)) return;
        // Drop slot values that belonged to the template being replaced.
        const old = templateOf(this.templates, this.choice[part]);
        for (const s of arr(old && old.slots)) delete this.slots[s.id];
        this.choice[part] = id;
        // P5-7: a subject bound to the template just chosen becomes the subject, so changing the
        // pretext changes the subject with it. The learner can still pick another offered one.
        const bound = this.visibleSubjects().find((s) => subjectTemplates(s).includes(id));
        if (bound) this._subjectId = bound.id;
        this._emitChange();
        this.render();
    }

    setSlot(slotId, value) {
        if (isStr(value)) this.slots[slotId] = value; else delete this.slots[slotId];
        this._emitChange();
        this.render();
    }

    setAttachment(kitId) {
        this.attachment = isStr(kitId) ? kitId : null;
        this._emitChange();
        this.render();
    }

    /**
     * Update the unscored free-text flavour (01 §2 Body). It changes no gate, no judged
     * factor and no meter, so it does not re-render (that would drop the caret mid-type);
     * it only updates state and saves the draft.
     */
    setFreeText(text) {
        this.freeText = typeof text === 'string' ? text : '';
        this._emitChange();
    }

    /** The landing-page definition for a `link` kit, or null. */
    _pageOf(kit) {
        if (!kit || !isStr(kit.landingPageId)) return null;
        return this.landingPages.find((p) => p && p.id === kit.landingPageId) || null;
    }

    /** The saved page record (se_landing_pages[pageId]) for a `link` kit, or null. */
    _recordOf(kit) {
        if (!kit || !isStr(kit.landingPageId)) return null;
        const pages = isObject(this.globals.se_landing_pages) ? this.globals.se_landing_pages : null;
        return pages && isObject(pages[kit.landingPageId]) ? pages[kit.landingPageId] : null;
    }

    /** The `link` kits offered for the current target: the kit's page lists this target (01 N4). */
    linkKitsForTarget() {
        const t = this.target;
        if (!t) return [];
        return this.payloadKit.filter((k) => {
            if (!k || k.kind !== 'link' || !isStr(k.landingPageId)) return false;
            const page = this._pageOf(k);
            return page && isObject(page.targets) && Object.prototype.hasOwnProperty.call(page.targets, t.id);
        });
    }

    /**
     * Choose a `link` kit (01 N4). A built page attaches at once; an unbuilt one asks the
     * host to open the builder (onAttachLink), which returns here and attaches on close when
     * the page is now built. Choosing the same, already-attached kit detaches it.
     */
    setLink(kit) {
        if (!kit || !isStr(kit.id)) { this.link = null; this._emitChange(); this.render(); return; }
        if (this.link === kit.id) {
            this.link = null;
            // MI3: remember the removal, so the builder's earlier attach does not put it back.
            if (this.opts.fixSingleOptions === true) this._linkOff = { off: kit.id, sig: recordSig(this._recordOf(kit)) };
            this._emitChange();
            this.render();
            return;
        }
        const rec = this._recordOf(kit);
        if (rec && rec.built === true) {
            this.link = kit.id;
            this._linkOff = null;
            this._emitChange();
            this.render();
            return;
        }
        // Not built yet: hand off to the host to launch the builder.
        try { this.opts.onAttachLink?.(kit); } catch (err) { console.error('composer onAttachLink failed:', err); }
    }

    /** Called by the host after the builder closes: attach the link if its page is now built. */
    attachLinkIfBuilt(kitId) {
        const kit = this.payloadKit.find((k) => k && k.id === kitId && k.kind === 'link');
        const rec = this._recordOf(kit);
        if (kit && rec && rec.built === true) {
            this.link = kit.id;
            this._linkOff = null;
            this._announcePage = true;
            this._emitChange();
        }
        if (this.root) this.render();
    }

    /**
     * The host, after Attach in a builder opened from the desktop. A restored draft keeps its
     * recipient and everything typed; a fresh one is addressed to the person the page was made
     * for. A draft to someone the page is not offered for is left alone, and says so.
     */
    attachFromDesktop(kit, targetId, firstName = '') {
        const contact = this.contacts.find((c) => c && c.targetId === targetId);
        if (!this._draftRestored && this.target?.id !== targetId && contact) {
            this.selectContact(contact.id, false);
            // A 'both' contact goes to the judged form below; an ink-only one needs its replies
            if (this._inkMode() === 'ink') this._startInk();
        }
        if (this.target?.id === targetId && this._inkActive() && this._inkMode() === 'both') this.judgedChosen = true;
        if (!this._inkActive() && this.linkKitsForTarget().some((k) => k.id === kit.id)) {
            this.attachLinkIfBuilt(kit.id);
        } else {
            this._elsewhere = { kit, targetId, firstName, noContact: !contact };
            this._announcePage = true;
            this.render();
        }
    }

    /** At the top of the form, so it shows without scrolling: the page attached, or why not. */
    _renderPageLine(inkForm) {
        if (typeof this.opts.pageText !== 'function') return;
        const kit = !inkForm && this.linkKitsForTarget().find((k) => k.id === this.link);
        let line = '';
        if (kit) {
            line = this.opts.pageText(this._pageOf(kit), 'attachedInEmail').replace('{name}', kit.label || kit.id);
        } else if (this._elsewhere) {
            const { kit: other, targetId, firstName, noContact } = this._elsewhere;
            const plainOnly = inkForm && this._inkMode() === 'ink' && this.contact?.targetId === targetId;
            if (!plainOnly && this.linkKitsForTarget().some((k) => k.id === other.id)) return;
            const person = this.contacts.find((c) => c && c.targetId === targetId);
            const first = firstName || String(person?.name || '').split(' ')[0] || 'them';
            const key = noContact ? 'attachedNoContact' : plainOnly ? 'attachedPlainOnly' : 'attachedOtherPerson';
            line = this.opts.pageText(this._pageOf(other), key).replaceAll('{firstName}', first);
            const where = typeof this.opts.contactWhere === 'string' ? this.opts.contactWhere.trim() : '';
            if (noContact && where) line += ` ${where}`;
        }
        if (!line) return;
        const p = el('p', 'mail-compose-attached', line);
        // Announced once; the form is rebuilt on every pick
        if (this._announcePage) p.setAttribute('role', 'status');
        this._announcePage = false;
        this.root.appendChild(p);
    }

    /** MI3: take a saved removal marker ({ off, sig }) from a draft's `link`, option on only. */
    _restoreLinkOff(link) {
        if (this.opts.fixSingleOptions !== true || !isObject(link) || !isStr(link.off)) return;
        this._linkOff = { off: link.off, sig: isStr(link.sig) ? link.sig : '' };
    }

    /**
     * MI3 (fixSingleOptions only): the builder's "Attach to email" is the attach. Its record's
     * built flag is set by that press alone (Score and any later change write built: false), so a
     * mail offering exactly one link whose page is built starts with it attached. A link the
     * player removed stays off while the page record is the one they removed it from; a page
     * that is stale or unbuilt is never attached, and a marker for such a page is dropped, so a
     * later attach in the builder counts again. Two or more links on offer: no change.
     */
    _attachBuiltLink() {
        if (this.opts.fixSingleOptions !== true || !this.target) return;
        let changed = false;
        if (this._linkOff) {
            const kit = this.payloadKit.find((k) => k && k.id === this._linkOff.off && k.kind === 'link');
            const rec = this._recordOf(kit);
            if (!kit || !rec || rec.built !== true || recordSig(rec) !== this._linkOff.sig) {
                this._linkOff = null;
                changed = true;
            }
        }
        const kits = this.linkKitsForTarget();
        if (isStr(this.link) && kits.length === 1) {
            const kit = this.payloadKit.find((k) => k && k.id === this.link && k.kind === 'link');
            const rec = this._recordOf(kit);
            if (kit && !(rec && rec.built === true)) { this.link = null; changed = true; }
        }
        if (!isStr(this.link) && kits.length === 1) {
            const kit = kits[0];
            const rec = this._recordOf(kit);
            const removed = this._linkOff && this._linkOff.off === kit.id;
            if (rec && rec.built === true && !removed) { this.link = kit.id; changed = true; }
        }
        if (changed) this._emitChange();
    }

    /**
     * Every slot across the chosen templates, as [{ part, slot }]. A From forced to an account
     * that cannot spoof is the account itself (the judge and the sent mail both ignore its
     * blanks), and its row is hidden, so its blanks are not counted (fix audit 3, 50).
     */
    activeSlots() {
        const out = [];
        for (const part of PARTS) {
            if (part === 'from' && this.fromForced) continue;
            const tpl = templateOf(this.templates, this.choice[part]);
            for (const s of arr(tpl && tpl.slots)) out.push({ part, slot: s });
        }
        return out;
    }

    optionsFor(slot) {
        return optionsForSlot(slot, { entries: this.entries, people: this.people });
    }

    /**
     * A template's text with its blanks shown filled in rather than as raw
     * `{placeholders}` (A4). A chosen blank reads as its evidence label; an unfilled
     * blank reads as its slot label in brackets ("[name to greet them by]"), never a
     * value the player has not found; account tokens read as the sending account.
     */
    _fillPreview(tpl) {
        if (!isObject(tpl) || !isStr(tpl.text)) return tpl && isStr(tpl.text) ? tpl.text : '';
        const slotById = {};
        for (const s of arr(tpl.slots)) if (s && isStr(s.id)) slotById[s.id] = s;
        return String(tpl.text).replace(/\{([a-zA-Z0-9_]+)\}/g, (whole, key) => {
            if (key === 'account_name') return this.account ? (this.account.displayName || this.account.address || '') : '';
            if (key === 'account_address') return this.account ? (this.account.address || '') : '';
            const slot = slotById[key];
            const chosen = this.slots[key];
            if (isStr(chosen)) {
                const opt = slot ? this.optionsFor(slot).find((o) => o.value === chosen) : null;
                if (opt) return opt.label;
                const e = this.entries.find((x) => x.value === chosen);
                return e ? (e.label || e.value) : chosen;
            }
            const label = slot && isStr(slot.label) ? slot.label : key;
            return `[${label}]`;
        });
    }

    /** Whether the live red-flag meter shows for the current target (01, 04). */
    _meterOn() {
        const t = this.target;
        if (!t) return false;
        return typeof t.redFlagMeter === 'boolean' ? t.redFlagMeter : this.meterDefault;
    }

    /** Judge the current draft for the meter: the shell's bias-aware judge, else phish-rules direct. */
    _liveResult() {
        const target = this.target;
        if (!target) return null;
        const message = this.buildMessage();
        try {
            if (this.evaluate) return this.evaluate(message) || null;
            const ctx = { accounts: this.accounts, people: this.people, templates: this.templates, payloadKit: this.payloadKit };
            return evaluateMessage(target, message, ctx);
        } catch (err) {
            console.error('composer meter judge failed:', err);
            return null;
        }
    }

    /**
     * Whether the forged sender in the From line is still a placeholder, so the forged-From
     * warning would name a name and address the player has not chosen yet (E6/E7 F1). A From
     * forced to the sending account is not a placeholder; a spoofable From with its name or
     * address blank is.
     */
    _senderUnset() {
        if (this.fromForced) return false;
        const fromTpl = templateOf(this.templates, this.choice.from);
        const fs = fromSlots(fromTpl);
        if (fs.name && !isStr(this.slots[fs.name.id])) return true;
        if (fs.address && !isStr(this.slots[fs.address.id])) return true;
        return false;
    }

    /**
     * The line the meter shows as advice once a forged, trusted sender is chosen: the target's
     * own senderTrust redFlag text (which describes the forgery and why it reads as trusted),
     * or a plain fallback. Presented as advice, not a fault (E6/E7 F1).
     */
    _forgedFromAdvice() {
        const t = this.target;
        const fs = t && isObject(t.factorStrings) ? t.factorStrings.senderTrust : null;
        if (fs && isStr(fs.redFlag)) return fs.redFlag;
        return 'The From line is forged to show a name and address they trust — that is what makes this land.';
    }

    /**
     * The red flags the current draft would raise, de-duped (00 §2, §13: failed factors), plus
     * any advice (E6/E7 F1). The forged-From warning is held back while the sender is still a
     * placeholder, and returns as advice — not a counted fault — once a trusted sender is forged,
     * so the meter agrees with the flip and debrief instead of ending at "reads clean".
     */
    /**
     * batch-12 item 11: the meter's "fewer flags means harder to spot" line says nothing for a
     * hidden-line brief, which scores zero visible flags on purpose (E13 F-6). A template may set
     * its own `meterHint` (or '' to drop it), and a chosen template that carries a hidden line
     * (`hiddenText`) drops the default line too. An explicit opts.meterHint still wins.
     */
    _meterHint() {
        for (const part of PARTS) {
            const tpl = templateOf(this.templates, this.choice[part]);
            if (tpl && typeof tpl.meterHint === 'string') return tpl.meterHint;
        }
        if (typeof this.opts.meterHint === 'string') return this.opts.meterHint;
        const hidesLine = PARTS.some((part) => {
            const tpl = templateOf(this.templates, this.choice[part]);
            return tpl && isStr(tpl.hiddenText);
        });
        return hidesLine ? '' : 'Fewer flags means harder to spot.';
    }

    _meterData() {
        if (!this._meterOn()) return { on: false, flags: [], advice: [], clean: false, landed: false };
        const result = this._liveResult();
        const senderUnset = this._senderUnset();
        const flags = [];
        const seen = new Set();
        const push = (s) => { if (isStr(s) && !seen.has(s)) { seen.add(s); flags.push(s); } };
        if (result) {
            if (result.open && result.open.opened === false) push(result.openLine || 'Nothing here would make them open it.');
            for (const f of arr(result.factors)) {
                if (f.pass || !isStr(f.redFlag)) continue;
                // Hold back the forged-From warning while no sender has been picked: it would
                // name an address the player has not chosen. It returns below as advice.
                if (f.id === 'senderTrust' && senderUnset) continue;
                push(f.redFlag);
            }
            // P5-8: the tells the chosen wording carries (templates[].flags: secrecy, borrowed
            // authority), so the meter names what the flip and the defend card name.
            for (const id of arr(result.templateFlags)) push(templateFlagLine(id, this.target));
        }
        const advice = [];
        if (result && arr(result.tells).includes('senderTrust')) {
            const line = this._forgedFromAdvice();
            if (isStr(line)) advice.push(line);
        }
        return { on: true, flags, advice, clean: flags.length === 0 && advice.length === 0, landed: !!(result && result.landed) };
    }

    /** The composed message (00 §3). */
    buildMessage() {
        const fromTpl = templateOf(this.templates, this.choice.from);
        const fs = fromSlots(fromTpl);
        let headerFrom;
        if (!fromTpl || !fs.name || this.fromForced) {
            headerFrom = { account: true };
        } else {
            headerFrom = {
                name: this.slots[fs.name.id] || null,
                address: fs.address ? (this.slots[fs.address.id] || null) : null
            };
        }
        const kit = this.payloadKit.find((k) => k && k.id === this.attachment) || null;
        // The link is a kitId string (01 N4); the bridge fills linkInfo from the saved
        // page record before judging. linkText comes from the page the kit names.
        const linkKit = isStr(this.link) ? this.payloadKit.find((k) => k && k.id === this.link && k.kind === 'link') : null;
        const linkPage = linkKit ? this._pageOf(linkKit) : null;
        const templates = { ...this.choice };
        const slots = { ...this.slots };
        if (this.fromForced) {
            // The account sends as its plain self: no hidden sender wording, so none of its
            // blanks or tells go out (or show on the meter).
            const own = templateOf(this.templates, 'from_own');
            templates.from = own && !arr(own.slots).length ? 'from_own' : null;
            const kept = ['greeting', 'pretext', 'ask']
                .flatMap((part) => arr(templateOf(this.templates, this.choice[part])?.slots).map((x) => x.id));
            for (const id of Object.keys(this.templates)) {
                const tpl = templateOf(this.templates, id);
                if (tpl?.part !== 'from') continue;
                for (const x of arr(tpl.slots)) if (!kept.includes(x.id)) delete slots[x.id];
            }
        }
        return {
            fromAccount: this.account ? this.account.id : null,
            to: this.toAddress || '',
            targetId: isStr(this.opts.forceTargetId)
                ? this.opts.forceTargetId
                : (this.contact && isStr(this.contact.targetId) ? this.contact.targetId : null),
            subject: this.subjectId || null,
            headerFrom,
            templates,
            slots,
            attachment: kit ? kit.id : null,
            attachmentKind: kit ? kit.kind : null,
            link: linkKit ? linkKit.id : null,
            linkText: linkPage && isStr(linkPage.linkText) ? linkPage.linkText : null,
            linkInfo: null,
            // Unscored flavour (01 §2 Body, 00 §13): carried so the sent mail shows it, read by
            // neither the judge nor the ink. Only present when the scenario enabled the box.
            freeText: this.freeTextEnabled && isStr(this.freeText) ? this.freeText : null,
            // A judged follow-up carries the id of the reply it answers (00 §10,
            // email_in_reply_to); empty for a fresh crafted message.
            inReplyTo: isStr(this.opts.inReplyTo) ? this.opts.inReplyTo : ''
        };
    }

    /** Recompute the pre-send gate (04 N11 via phish-rules.preSendGate). */
    evaluateGate() {
        if (this.isBurned(this.account)) {
            this.gate = { ok: false, reason: 'account-burned',
                line: 'This address has been reported. Send as another account.' };
            return this.gate;
        }
        const target = this.target;
        if (!target) {
            // A non-target contact can be written to but is never judged (01 §2 To).
            this.gate = { ok: !!this.contactId, reason: this.contactId ? null : 'no-recipient',
                // With nobody noted, the To row already carries the one message (59): no second line here.
                line: this.contactId || !this.contacts.length ? '' : 'Pick someone to write to.' };
            return this.gate;
        }
        // The pretext is chosen deliberately: block Send until the player picks one, so a
        // single click never lands on the default wording (P1-T). preSendGate does not
        // see an unchosen part, so the composer gates it here.
        if (this._deliberate('pretext') && !isStr(this.choice.pretext)) {
            this.gate = { ok: false, reason: 'pretext-unchosen', line: 'Choose how to word your message.' };
            return this.gate;
        }
        // A part with one option is already chosen (forced From is a one-option set), so this
        // only gates parts that really offer a choice, for spoofing and own-account senders alike.
        for (const part of ['from', 'greeting', 'ask']) {
            if (this.opts.fixSingleOptions === true && this._deliberate(part) && !isStr(this.choice[part])) {
                this.gate = { ok: false, reason: `${part}-unchosen`,
                    line: part === 'ask' ? 'Choose your ask.' : 'Choose how to word your message.' };
                return this.gate;
            }
        }
        const options = {};
        for (const { slot } of this.activeSlots()) options[slot.id] = this.optionsFor(slot).length;
        const held = { facts: this.heldIds, options };
        const message = this.buildMessage();
        const ctx = { templates: this.templates };
        this.gate = preSendGate(target, message, ctx, held);
        return this.gate;
    }

    /**
     * The target's subjects the player may use: a subject with `requires` (intel fact ids) is
     * offered only once every one is held, so a subject naming a detail (E1's "Invoice
     * INV-2217") is not handed over before it is found (P3 N15). If that would leave none, the
     * full list stands, so a target always has a subject.
     */
    visibleSubjects() {
        const t = this.target;
        const all = arr(t && t.subjects);
        const held = arr(this.heldIds);
        const intelOk = (s) => !Array.isArray(s?.requires) || s.requires.every((id) => held.includes(id));
        // P5-7: a subject with `requiresTemplate` (template ids) is offered only while one of
        // those templates is chosen, so the subject follows the pretext ("Action needed: sign
        // in again" never goes out on the newsletter pretext). If that would leave none, the
        // template binding is dropped first, then the intel one.
        const chosen = Object.values(this.choice || {}).filter(isStr);
        const tplOk = (s) => {
            const need = subjectTemplates(s);
            return !need.length || need.some((id) => chosen.includes(id));
        };
        const ok = all.filter((s) => intelOk(s) && tplOk(s));
        if (ok.length) return ok;
        const intelOnly = all.filter(intelOk);
        return intelOnly.length ? intelOnly : all;
    }

    get subjectId() {
        const subjects = this.visibleSubjects();
        if (!subjects.length) return null;
        if (this._subjectId && subjects.some((s) => s.id === this._subjectId)) return this._subjectId;
        return subjects[0].id;
    }

    setSubject(id) {
        this._subjectId = id;
        this._emitChange();
        this.render();
    }

    _restoreDraft(draft) {
        if (!isObject(draft)) return;
        if (isStr(draft.to)) this.toAddress = draft.to;
        if (isStr(draft.subject)) this._subjectId = draft.subject;
        if (isObject(draft.templates)) this.choice = { ...draft.templates };
        if (isObject(draft.slots)) this.slots = { ...draft.slots };
        if (isStr(draft.attachment)) this.attachment = draft.attachment;
        if (isStr(draft.link)) this.link = draft.link;
        else this._restoreLinkOff(draft.link);
        if (isStr(draft.freeText)) this.freeText = draft.freeText;
        if (isStr(draft.contactId)) this.contactId = draft.contactId;
        // A draft saved before contactId was persisted (or a non-target one)
        // still names its recipient by address: recover it from `to` (D3).
        else if (isStr(draft.to)) {
            const c = this.contacts.find((x) => x && arr(x.addresses).includes(draft.to));
            if (c) this.contactId = c.id;
        }
        // Mark the form as restored so _selectDefaultContact does not reset it.
        this._draftRestored = isStr(draft.to) || isStr(draft.contactId) ||
            (isObject(draft.templates) && Object.keys(draft.templates).length > 0) ||
            isStr(draft.attachment) || isStr(draft.link) || (isObject(draft.slots) && Object.keys(draft.slots).length > 0);
    }

    /**
     * A restored draft may name things that no longer exist (a contact, a wording, a blank value,
     * a kit). Drop each such pick quietly; a pick that is still offered stays. Runs once, after the
     * recipient is bound, and only when a draft was restored.
     */
    _pruneStaleDraft() {
        if (!this._draftRestored) return;
        if (this.contactId && !this.contacts.some((c) => c && c.id === this.contactId)) {
            this.contactId = null;
            this.toAddress = '';
        }
        for (const part of Object.keys(this.choice)) {
            if (!isStr(this.choice[part]) || !this.templateSet(part).includes(this.choice[part])) delete this.choice[part];
        }
        const live = new Map(this.activeSlots().map(({ slot }) => [slot.id, slot]));
        for (const id of Object.keys(this.slots)) {
            const slot = live.get(id);
            if (!slot || !this.optionsFor(slot).some((o) => o.value === this.slots[id])) delete this.slots[id];
        }
        if (this.attachment && !this.payloadKit.some((k) => k && k.id === this.attachment)) this.attachment = null;
        if (this.link && !this.linkKitsForTarget().some((k) => k.id === this.link)) this.link = null;
        if (!this.contactId) this._draftRestored = false;
        if (!this.contactId && !this.toAddress) this._selectDefaultContact();
    }

    draft() {
        return {
            contactId: this.contactId,
            to: this.toAddress,
            subject: this.subjectId,
            templates: { ...this.choice },
            slots: { ...this.slots },
            attachment: this.attachment,
            link: this.link == null && this._linkOff && this.opts.fixSingleOptions === true ? { ...this._linkOff } : this.link,
            freeText: this.freeTextEnabled && isStr(this.freeText) ? this.freeText : ''
        };
    }

    _emitChange() {
        // The plain (suggested replies) form has no draft: leave the judged one the player may be keeping.
        if (this._inkActive()) return;
        this.carryNotice = '';
        this.edited = true;
        try { this.opts.onChange?.(this.draft()); } catch (err) { console.error('composer onChange failed:', err); }
    }

    send() {
        const gate = this.evaluateGate();
        if (!gate.ok) { this.render(); return false; }
        const message = this.buildMessage();
        try { this.opts.onSend?.(message, this); } catch (err) { console.error('composer onSend failed:', err); }
        return true;
    }

    // ── rendering ────────────────────────────────────────────────────────────

    /** A selector that finds the control again after render() rebuilds the form, or null. */
    _focusKey() {
        const a = typeof document !== 'undefined' ? document.activeElement : null;
        if (!a || !this.root.contains?.(a) || a === this.root) return null;
        if (a.id) return `#${a.id}`;
        if (a.classList.contains('mail-blank') && a.dataset.slot) return `.mail-blank[data-slot="${a.dataset.slot}"]`;
        if (a.classList.contains('mail-compose-template') && a.dataset.part) return `.mail-compose-template[data-part="${a.dataset.part}"]`;
        for (const c of ['mail-compose-send', 'mail-compose-back']) if (a.classList.contains(c)) return `.${c}`;
        return null;
    }

    render() {
        const focusKey = this._focusKey();
        this._closePicker();
        this._recordSingleBlanks();
        this._attachBuiltLink();
        this.evaluateGate();
        this.root.textContent = '';
        this.root.appendChild(el('h2', 'mail-compose-title', 'New message'));
        const inkForm = this._inkActive();
        this._renderPageLine(inkForm);
        if (!inkForm) this._renderSendAs();
        if (this.carryNotice && !inkForm) this.root.appendChild(el('p', 'mail-compose-hint mail-compose-carry', this.carryNotice));
        this._renderTo();
        if (inkForm) { this._renderInk(); return; }
        if (this.judgedChosen && this._inkMode() === 'both') {
            const back = el('button', 'mail-ink-suggestions minigame-button', this._inkLabels().backToSuggestions);
            back.type = 'button';
            back.addEventListener('click', () => { this.judgedChosen = false; this._startInk(); });
            this.root.appendChild(back);
        }
        if (this.contact && !this.target) {
            this.root.appendChild(el('p', 'mail-compose-note',
                "They won't reply. Your message is kept in Sent."));
        }
        if (this.target) {
            this._renderFrom();
            this._renderSubject();
            this._renderBody();
            this._renderFreeText();
            this._renderAttach();
            this._renderLink();
            this._renderMeter();
        }
        this._renderSend();
        // Rebuilding the form drops focus to the page; put it back where the player was.
        if (focusKey) {
            const again = this.root.querySelector(focusKey);
            if (again && !again.disabled) again.focus?.();
        }
    }

    /**
     * True when the From line only repeats the sending account, so the account row
     * carries it and no separate From row is drawn: the From is forced to the
     * account, or there is a single wording with no blanks to fill. A single
     * wording that HAS blanks must still be drawn, so those blanks appear on screen
     * and the pre-send gate (which counts them) and the screen agree (F-1).
     */
    _fromIsOwn() {
        if (!this.target) return false;
        if (this.fromForced) return true;
        const set = this.templateSet('from');
        if (set.length > 1) return false;
        const tpl = templateOf(this.templates, this.choice.from || set[0]);
        return !arr(tpl && tpl.slots).length;
    }

    _renderSendAs() {
        const row = el('div', 'mail-compose-row mail-compose-sendas');
        row.appendChild(el('span', 'mail-compose-label', 'Send as'));
        const acct = this.account;
        const burned = this.isBurned(acct);
        const text = (a) => `${a.displayName || a.address} <${a.address}>${this.isBurned(a) ? ' (this address has been reported)' : ''}`;
        const line = el('span', 'mail-compose-value',
            acct ? `${acct.displayName || acct.address} <${acct.address}>` : 'No account');
        if (burned) { line.classList.add('mail-burned'); line.append(' — this address has been reported'); }
        const hasSelect = this.accounts.length > 1 && !!acct;
        if (hasSelect) {
            // Several accounts on this device (P1-L): a select. A reported one stays listed but cannot be picked.
            const select = el('select', 'mail-compose-sendas-select');
            select.id = 'mail-compose-sendas';
            select.setAttribute('aria-label', 'Send as');
            for (const a of this.accounts) {
                const opt = el('option', null, text(a));
                opt.value = a.id;
                if (this.isBurned(a) && a.id !== acct.id) opt.disabled = true;
                if (a.id === acct.id) opt.selected = true;
                select.appendChild(opt);
            }
            select.addEventListener('change', () => {
                if (select.value === acct.id) return;
                try { this.opts.onSendAs?.(select.value); } catch (err) { console.error('composer onSendAs failed:', err); }
            });
            if (burned) select.classList.add('mail-burned');
            row.appendChild(wholeChoice(select));
            line.textContent = '';
            line.className = 'mail-compose-value';
        }
        // One row for the address: when the From is just this account, the account row carries it.
        if (this._fromIsOwn()) line.classList.add('mail-compose-from-own');
        // The hint shows as soon as the account is chosen, even before a recipient is picked (R18 F-b).
        if (this.fromForced) {
            const other = this.spoofingAccount;
            line.append(el('span', 'mail-compose-hint', other
                ? ` You can only send as yourself from this address. Switch to the ${other.displayName || other.address} account to send as someone else.`
                : ' You can only send as yourself from this address.'));
        }
        if (!hasSelect || line.textContent) row.appendChild(line);
        this.root.appendChild(row);
    }

    /**
     * E3: a blank with exactly one held option is not a choice. With fixSingleOptions the value
     * is recorded here (before the gate reads it) and the blank renders as fixed text.
     */
    _recordSingleBlanks() {
        if (this.opts.fixSingleOptions !== true || !this.target) return;
        let changed = false;
        for (const { slot } of this.activeSlots()) {
            const options = this.optionsFor(slot);
            if (options.length === 1 && this.slots[slot.id] !== options[0].value) {
                this.slots[slot.id] = options[0].value;
                changed = true;
            }
        }
        if (changed) this._emitChange();
    }

    _renderTo() {
        if (this.opts.fixSingleOptions === true && this.contacts.length === 1) {
            const only = this.contacts[0];
            const row = el('div', 'mail-compose-row');
            row.appendChild(el('span', 'mail-compose-label', 'To'));
            const fixed = el('p', 'mail-compose-value mail-compose-fixed mail-compose-to-fixed',
                `${only.name || only.id}${only.role ? ` (${only.role})` : ''}`);
            row.appendChild(fixed);
            this.root.appendChild(row);
            this._renderBackToResearch();
            return;
        }
        const row = el('div', 'mail-compose-row');
        const id = 'mail-compose-to';
        const label = el('label', 'mail-compose-label', 'To');
        label.htmlFor = id;
        if (!this.contacts.length) {
            // Nobody noted (59): plain text, not a drop-down that looks usable, and the only message
            // about it. A scenario may say what to note (mailClient.emptyToText); else the host's
            // contactWhere names where people are found (the Browser), else a neutral line.
            const custom = typeof this.opts.emptyToText === 'string' ? this.opts.emptyToText.trim() : '';
            const where = typeof this.opts.contactWhere === 'string' ? this.opts.contactWhere.trim() : '';
            const research = typeof this.opts.onBackToResearch === 'function' ? 'Find who to write to in your research first.' : '';
            const text = custom || ((where || research) ? `Nobody to write to yet. ${where || research}` : 'Nobody to write to yet: find who to send it to first.');
            row.append(el('span', 'mail-compose-label', 'To'),
                el('p', 'mail-compose-value mail-compose-fixed mail-compose-to mail-compose-to-empty', text));
            this.root.appendChild(row);
            this._renderBackToResearch();
            return;
        }
        const select = el('select', 'mail-compose-to');
        select.id = id;
        for (const c of this.contacts) {
            const opt = el('option', null, `${c.name || c.id}${c.role ? ` (${c.role})` : ''}`);
            opt.value = c.id;
            if (c.id === this.contactId) opt.selected = true;
            select.appendChild(opt);
        }
        select.addEventListener('change', () => this.changeContact(select.value));
        row.append(label, wholeChoice(select));
        this.root.appendChild(row);
        this._renderBackToResearch();
    }

    /**
     * 2b: with nobody noted the composer is a dead end. A host that can send the learner back to
     * research (the episode runner) gets a button here; without the callback nothing is drawn.
     * It stays once a To is set too, also under fixSingleOptions: a blank can still need evidence
     * from research (ca06 M2).
     */
    _renderBackToResearch() {
        if (typeof this.opts.onBackToResearch !== 'function') return;
        const back = el('button', 'mail-compose-back-research minigame-button', 'Back to research');
        back.type = 'button';
        back.addEventListener('click', () => this.opts.onBackToResearch());
        this.root.appendChild(back);
    }

    _renderFrom() {
        if (this._fromIsOwn()) {
            // The address is already on the "Send as" row; record the chosen wording and show no second row.
            if (!this.choice.from) this.choice.from = this._defaultTemplate(this.templateSet('from')) || 'from_own';
            return;
        }
        const row = el('div', 'mail-compose-row mail-compose-part');
        row.appendChild(el('span', 'mail-compose-label', 'From'));
        const fromSet = this.templateSet('from');
        if (this.opts.fixSingleOptions === true && fromSet.length === 1) {
            if (!this.choice.from) this.choice.from = fromSet[0];
            const only = templateOf(this.templates, fromSet[0]);
            const fixed = el('p', 'mail-compose-value mail-compose-fixed');
            appendWithAddresses(fixed, String(only ? this._fillPreview(only) : fromSet[0]));
            row.appendChild(fixed);
        } else {
            this._renderPartSelect(row, 'from');
        }
        this.root.appendChild(row);
        this._renderPartBlanks('from');
    }

    _renderSubject() {
        const subjects = this.visibleSubjects();
        if (!subjects.length) return;
        const row = el('div', 'mail-compose-row');
        const id = 'mail-compose-subject';
        if (subjects.length === 1) {
            // One subject is not a choice: plain text, not a picker that looks like one (04-4).
            row.appendChild(el('span', 'mail-compose-label', 'Subject'));
            const fixed = el('p', 'mail-compose-value mail-compose-fixed mail-compose-subject-fixed', subjects[0].text || subjects[0].id);
            fixed.dataset.subject = subjects[0].id;
            row.appendChild(fixed);
            this.root.appendChild(row);
            return;
        }
        const label = el('label', 'mail-compose-label', 'Subject');
        label.htmlFor = id;
        const select = el('select', 'mail-compose-subject');
        select.id = id;
        for (const s of subjects) {
            const opt = el('option', null, s.text || s.id);
            opt.value = s.id;
            if (s.id === this.subjectId) opt.selected = true;
            select.appendChild(opt);
        }
        select.addEventListener('change', () => this.setSubject(select.value));
        row.append(label, wholeChoice(select));
        this.root.appendChild(row);
    }

    _renderBody() {
        for (const part of ['greeting', 'pretext', 'ask']) {
            const set = this.templateSet(part);
            if (!set.length) continue;
            const row = el('div', 'mail-compose-row mail-compose-part');
            row.dataset.part = part;
            const label = part.charAt(0).toUpperCase() + part.slice(1);
            row.appendChild(el('span', 'mail-compose-label', label));
            if (set.length <= 1) {
                // A single option is not a choice: show the wording as plain text and
                // record it, not a greyed-out disabled control (P1-T).
                if (!this.choice[part]) this.choice[part] = set[0];
                const only = templateOf(this.templates, set[0]);
                // An address in a single-option fixed value (a lone From sender, a reply-to) reads
                // in the address font too, like the chosen-blank and select cases (E10 F-E10-9).
                const fixed = el('p', 'mail-compose-value mail-compose-fixed');
                appendWithAddresses(fixed, String(only ? this._fillPreview(only) : set[0]));
                row.appendChild(fixed);
            } else {
                this._renderPartSelect(row, part);
            }
            this.root.appendChild(row);
            this._renderPartBlanks(part);
            // E13 B2 finding 12: a template may carry a line in white text "for the assistant"
            // (hiddenText). It is invisible to the reader by design, so choosing the hidden-line
            // pretext changed nothing in the preview. Show it as a labelled, visually distinct
            // "hidden from the reader" line so the learner sees what their choice plants. Nothing
            // renders for a template without hiddenText (every existing one), so defaults hold.
            const chosenTpl = templateOf(this.templates, this.choice[part]);
            if (chosenTpl && isStr(chosenTpl.hiddenText) && chosenTpl.hiddenText.trim()) {
                const hid = el('div', 'mail-compose-hidden');
                hid.dataset.part = part;
                hid.appendChild(el('span', 'mail-compose-hidden-label', 'Hidden from the reader'));
                const body = el('p', 'mail-compose-hidden-text');
                appendWithAddresses(body, chosenTpl.hiddenText);
                hid.appendChild(body);
                this.root.appendChild(hid);
            }
        }
    }

    _renderPartSelect(row, part) {
        const set = this.templateSet(part);
        const select = el('select', 'mail-compose-template');
        select.dataset.part = part;
        select.setAttribute('aria-label', `${part} wording`);
        if (!isStr(this.choice[part])) {
            // No option chosen yet (the pretext): a placeholder the player must act on.
            const ph = el('option', null, 'Choose how to word this…');
            ph.value = '';
            ph.disabled = true;
            ph.selected = true;
            select.appendChild(ph);
        }
        for (const id of set) {
            const tpl = templateOf(this.templates, id);
            // batch-12 item 9: a template may name its own `optionLabel` for the dropdown, so the
            // chooser can read as a short choice while the body stays full prose (and the label text
            // never leaks into the sent body). Default: the filled preview, as before.
            const preview = tpl && isStr(tpl.optionLabel) ? tpl.optionLabel : (tpl ? this._fillPreview(tpl) : id);
            const opt = el('option', null, preview);
            opt.value = id;
            // A native <option> cannot split fonts, but one whose whole text is an address (a
            // From sender address) should read in the address font, not the pixel font (E10 F-E10-9).
            if (isAddressValue(preview)) {
                opt.classList.add('mail-compose-template-address');
                opt.style.fontFamily = 'var(--se-font-address)';
            }
            if (id === this.choice[part]) {
                opt.selected = true;
                // Reflect the selected option's face on the closed select box.
                select.style.fontFamily = isAddressValue(preview) ? 'var(--se-font-address)' : '';
            }
            select.appendChild(opt);
        }
        select.addEventListener('change', () => this.chooseTemplate(part, select.value));
        row.appendChild(wholeChoice(select));
    }

    /**
     * Where evidence for an empty blank is found, as one short line (51). The host names its own
     * research screens (opts.evidenceWhere; the mail client names the Browser and Case file only
     * when the game has both); with none, the line says only that it hasn't been found.
     */
    _evidenceWhere() {
        const own = typeof this.opts.evidenceWhere === 'string' ? this.opts.evidenceWhere.trim() : '';
        return own || NO_EVIDENCE_TEXT;
    }

    /**
     * Scroll the composer so `node` sits above its pinned foot. The foot (or, where the foot is
     * display:contents, the Send bar) is sticky over the bottom of the scrolling panel, so
     * scrollIntoView 'nearest' counts a line behind it as already in view and leaves it cut off.
     * The "More below" strip lies over the panel on the foot's top edge, so its height is kept clear
     * too, shown or not: it may only appear once the disclosure has opened.
     */
    _revealAbovePinned(node) {
        const box = this.root;
        if (!box?.getBoundingClientRect || !node?.getBoundingClientRect) return;
        const foot = box.querySelector?.('.mail-compose-foot');
        const pinned = foot?.offsetHeight ? foot : box.querySelector?.('.mail-compose-send-bar');
        const view = box.getBoundingClientRect();
        const rect = node.getBoundingClientRect();
        const strip = pinned ? (pinned.querySelector?.('.mail-more')?.offsetHeight || MORE_STRIP_PX) : 0;
        const over = rect.bottom + 4 + strip - (pinned ? pinned.getBoundingClientRect().top : view.bottom);
        // Never so far that the top of the line leaves the panel.
        if (over > 0) box.scrollTop += Math.min(over, Math.max(0, rect.top - view.top));
    }

    /** The collapsed "Stuck?" disclosure naming where to look, never the value. */
    _stuckPointer(text) {
        const stuck = el('details', 'mail-blank-stuck');
        stuck.append(el('summary', 'mail-blank-stuck-summary', 'Stuck? Show me where to look'),
            el('span', 'mail-blank-stuck-text', text));
        stuck.addEventListener?.('toggle', () => { if (stuck.open) this._revealAbovePinned(stuck); });
        return stuck;
    }

    _renderPartBlanks(part) {
        const tpl = templateOf(this.templates, this.choice[part]);
        const slots = arr(tpl && tpl.slots);
        if (!slots.length) return;
        const wrap = el('div', 'mail-compose-blanks');
        wrap.dataset.part = part;
        // One where-to-look line for the whole row (m1). The neutral sentence only repeats the
        // blank's own "no evidence yet", so it waits for a tap.
        const where = el('p', 'mail-blank-gate', this._evidenceWhere());
        let anyEmpty = false;
        for (const slot of slots) {
            const options = this.optionsFor(slot);
            const blankLabel = isStr(slot.label) ? slot.label : slot.id;
            const field = el('div', 'mail-blank-field');
            field.dataset.slot = slot.id;
            const btn = el('button', 'mail-blank minigame-button');
            btn.type = 'button';
            btn.dataset.slot = slot.id;
            const chosen = this.slots[slot.id];
            const chosenOpt = options.find((o) => o.value === chosen);
            if (!options.length) {
                btn.textContent = `${blankLabel}: no evidence yet`;
                // Not `disabled`: a disabled button swallows the click, and a player who picked a
                // pretext before pinning its evidence needs a click to say where to look.
                btn.setAttribute('aria-disabled', 'true');
                btn.dataset.empty = 'true';
                field.appendChild(btn);
                anyEmpty = true;
                // Optional where-to-look pointer from the template slot (lab R15 N5), behind
                // the same "Stuck?" disclosure the Case file board uses. It names a source,
                // never the value, so the gate line itself stays neutral.
                let stuckEl = null;
                // Tough (EH start screens) hides this hint layer: window.beHintLayers is false
                if (isStr(slot.stuck) && slot.stuck.trim() && globalThis.beHintLayers !== false) {
                    stuckEl = this._stuckPointer(slot.stuck);
                    field.appendChild(stuckEl);
                }
                // A click on the empty blank gives the same nudge as "Stuck?": it opens that
                // pointer, or with none, says which blank needs pinning from the research. It
                // never fills the blank or names the value.
                // The reply sits right under the tapped blank and is scrolled into view, so the tap
                // visibly does something where the player is looking (52).
                btn.addEventListener('click', () => {
                    // On a small screen 'nearest' leaves the reply under the pinned foot and its strip.
                    const block = smallWindow(this.root.ownerDocument?.defaultView) ? 'center' : 'nearest';
                    if (stuckEl) {
                        stuckEl.open = true;
                        stuckEl.scrollIntoView?.({ block });
                        this._revealAbovePinned(stuckEl);
                        return;
                    }
                    where.classList.add('mail-blank-nudge');
                    where.textContent = `Pin the evidence for "${blankLabel}" from your research first, then come back.`;
                    btn.after(where);
                    where.scrollIntoView?.({ block });
                    this._revealAbovePinned(where);
                });
            } else if (this.opts.fixSingleOptions === true && options.length === 1) {
                // E3: one held option is no choice. Show it as fixed text. A bare "found" tag marks
                // evidence the player earned for a non-address blank in the body; From and address
                // blanks never carry it (the value already shows in the From line, and the meter
                // may warn about an address), and the tag repeats nothing and stays neutral.
                const only = options[0];
                const fixed = el('p', 'mail-blank-fixed');
                fixed.dataset.slot = slot.id;
                fixed.appendChild(el('span', 'mail-blank-fixed-label', `${blankLabel}: `));
                const val = el('span', 'mail-blank-fixed-value');
                appendWithAddresses(val, String(only.label ?? ''));
                fixed.appendChild(val);
                if (part !== 'from' && slot.type !== 'address') fixed.appendChild(el('span', 'mail-blank-found', 'found'));
                field.appendChild(fixed);
            } else {
                if (chosenOpt) {
                    // The label prefix stays in the readable pixel font; an address in the chosen
                    // value (a From sender address, a reply-to) renders in the address font.
                    btn.appendChild(document.createTextNode(`${blankLabel}: `));
                    appendWithAddresses(btn, String(chosenOpt.label ?? ''));
                } else {
                    btn.textContent = `${blankLabel}: choose…`;
                }
                btn.dataset.chosen = chosen || '';
                btn.setAttribute('aria-haspopup', 'listbox');
                btn.addEventListener('click', () => this.openPicker(slot, btn));
                field.appendChild(btn);
                // A blank that already offers only the wrong options (lab R16 N9): the slot's
                // stuckUntil { target, value, text } shows a pointer for that target until the
                // option that earns the right sender is held.
                const su = slot.stuckUntil;
                if (isObject(su) && isStr(su.text) && su.text.trim() && isStr(su.value)
                    && (!isStr(su.target) || (this.target && this.target.id === su.target))
                    && !options.some((o) => o.value === su.value)) {
                    field.appendChild(this._stuckPointer(su.text));
                }
            }
            wrap.appendChild(field);
        }
        if (anyEmpty && where.textContent !== NO_EVIDENCE_TEXT) wrap.appendChild(where);
        this.root.appendChild(wrap);
    }

    /**
     * The unscored free-text flavour box (01 §2 Body). Shown only when the scenario enabled it.
     * A label and help line say plainly that it is not checked, so the player never mistakes it
     * for a judged part. Typing updates state without a re-render, so the caret stays put.
     */
    _renderFreeText() {
        if (!this.freeTextEnabled) return;
        const row = el('div', 'mail-compose-row mail-compose-freetext-row');
        const id = 'mail-compose-freetext';
        const label = el('label', 'mail-compose-label', 'Your own words');
        label.htmlFor = id;
        const field = el('div', 'mail-compose-freetext-field');
        const area = el('textarea', 'mail-compose-freetext');
        area.id = id;
        area.rows = 3;
        area.placeholder = 'Add anything in your own words (optional).';
        area.value = isStr(this.freeText) ? this.freeText : '';
        const help = el('p', 'mail-compose-freetext-help',
            'Flavour only. This is shown in the message but is not checked, and the recipient never reads it to decide.');
        help.id = 'mail-compose-freetext-help';
        area.setAttribute('aria-describedby', help.id);
        area.addEventListener('input', () => this.setFreeText(area.value));
        field.append(area, help);
        row.append(label, field);
        this.root.appendChild(row);
    }

    _renderAttach() {
        const items = this.payloadKit.filter((k) => k && ATTACHMENT_KINDS.has(k.kind));
        if (!items.length) return;
        const row = el('div', 'mail-compose-row');
        const id = 'mail-compose-attach';
        const label = el('label', 'mail-compose-label', 'Attach');
        label.htmlFor = id;
        const select = el('select', 'mail-compose-attach');
        select.id = id;
        const none = el('option', null, 'No attachment');
        none.value = '';
        select.appendChild(none);
        for (const k of items) {
            const opt = el('option', null, `${k.label || k.id} (${k.kind})`);
            opt.value = k.id;
            if (k.id === this.attachment) opt.selected = true;
            select.appendChild(opt);
        }
        select.addEventListener('change', () => this.setAttachment(select.value));
        row.append(label, wholeChoice(select));
        this.root.appendChild(row);
    }

    /**
     * The `link` kind (01 N4): a button per landing-page link offered for this target. A built
     * page attaches at once; an unbuilt one opens the builder through the host (onAttachLink).
     * The link is never a blank and never a real URL.
     */
    _renderLink() {
        const kits = this.linkKitsForTarget();
        if (!kits.length) return;
        const row = el('div', 'mail-compose-row mail-compose-link-row');
        row.append(el('span', 'mail-compose-label', 'Link'));
        for (const k of kits) {
            const rec = this._recordOf(k);
            const built = !!(rec && rec.built === true);
            const attached = this.link === k.id;
            const btn = el('button', 'mail-compose-link minigame-button');
            btn.type = 'button';
            btn.dataset.kit = k.id;
            btn.setAttribute('aria-pressed', attached ? 'true' : 'false');
            const base = k.label || k.id;
            btn.textContent = attached ? `${base} — attached (tap to remove)`
                : built ? `Attach ${base}` : `Build & attach ${base}`;
            btn.addEventListener('click', () => this.setLink(k));
            row.appendChild(btn);
        }
        this.root.appendChild(row);
    }

    /**
     * The live red-flag meter (01, 04): a side panel that, for a target with the meter
     * on, shows the red flags the current draft would raise and clears them as the draft
     * improves. A teaching aid for the first target; it reads the message as a defender
     * would and never names a fact the player has not found.
     */
    _renderMeter() {
        const data = this._meterData();
        if (!data.on) return;
        const panel = el('aside', 'mail-redflag-meter');
        panel.dataset.count = String(data.flags.length);
        panel.dataset.advice = String(arr(data.advice).length);
        // E3/E2c: with the awareness option on, narrow screens (and the phone frame) collapse the
        // meter to a one-line disclosure; the list opens on tap. The live region sits on the count
        // row, not the toggle, so opening or closing is not announced as a change.
        const collapsible = this.opts.fixSingleOptions === true;
        if (collapsible) {
            panel.classList.add('mail-redflag-meter--collapsible');
            this._meterSeq = (this._meterSeq || 0) + 1;
            panel.id = `mail-redflag-meter-${this._meterSeq}`;
            const label = () => `${this._meterOpen ? '- Hide' : '+ Show'} red flags: ${data.flags.length}`;
            const toggle = el('button', 'mail-redflag-toggle', label());
            toggle.type = 'button';
            toggle.setAttribute('aria-expanded', this._meterOpen ? 'true' : 'false');
            toggle.setAttribute('aria-controls', panel.id);
            toggle.addEventListener('click', () => {
                this._meterOpen = !this._meterOpen;
                panel.dataset.open = this._meterOpen ? 'true' : 'false';
                toggle.setAttribute('aria-expanded', this._meterOpen ? 'true' : 'false');
                toggle.textContent = label();
            });
            panel.dataset.open = this._meterOpen ? 'true' : 'false';
            panel.appendChild(toggle);
        } else {
            panel.setAttribute('role', 'status');
            panel.setAttribute('aria-live', 'polite');
            panel.setAttribute('aria-label', 'Red-flag check');
        }
        const head = el('div', 'mail-redflag-head');
        head.appendChild(el('span', 'mail-redflag-title', 'Red flags'));
        head.appendChild(el('span', 'mail-redflag-count', String(data.flags.length)));
        if (collapsible) {
            head.setAttribute('role', 'status');
            head.setAttribute('aria-live', 'polite');
            head.setAttribute('aria-label', 'Red-flag check');
        }
        panel.appendChild(head);
        // In the attacker seat a lower count is better, so the meter needs one line to say so, or
        // "Red flags 1" reads as a mistake to fix and 0 looks like nothing matters (E8 F8). Authored
        // override: opts.meterHint; '' hides it.
        const hint = this._meterHint();
        if (hint) panel.appendChild(el('p', 'mail-redflag-sub', hint));
        const mark = (cls, src) => {
            const img = el('img', cls);
            img.src = src;
            img.alt = '';
            img.setAttribute('aria-hidden', 'true');
            img.width = 16;
            img.height = 16;
            return img;
        };
        if (data.flags.length) {
            const list = el('ul', 'mail-redflag-list');
            for (const flag of data.flags) {
                const li = el('li', 'mail-redflag-item');
                li.append(mark('mail-redflag-mark', '/break_escape/assets/icons/mark-cross.png'),
                    el('span', 'mail-redflag-text', flag));
                list.appendChild(li);
            }
            panel.appendChild(list);
        } else if (!arr(data.advice).length) {
            const ok = el('p', 'mail-redflag-clean');
            ok.append(mark('mail-redflag-mark', '/break_escape/assets/icons/mark-tick.png'),
                el('span', 'mail-redflag-text', 'No red flags right now: to the person reading it, this looks routine so far.'
                    + (isStr(this.link) ? ' A closer check of the link or sender could still show signs.' : '')));
            panel.appendChild(ok);
        }
        // Advice (E6/E7 F1): the forged From is what makes the message land, shown as a note
        // rather than a counted fault, so the meter agrees with the flip and debrief.
        // Labelled, so the badge (flags only) does not look like it undercounts the lines below it.
        if (arr(data.advice).length) panel.appendChild(el('p', 'mail-redflag-advice-head', 'Note, not counted above:'));
        for (const line of arr(data.advice)) {
            const item = el('p', 'mail-redflag-advice');
            item.append(mark('mail-redflag-mark mail-redflag-advice-mark', '/break_escape/assets/icons/mark-exclamation.png'),
                el('span', 'mail-redflag-text', line));
            panel.appendChild(item);
        }
        this.root.appendChild(panel);
    }

    _renderSend() {
        const bar = el('div', 'mail-compose-send-bar');
        const back = el('button', 'mail-compose-back minigame-button', 'Back');
        back.type = 'button';
        back.addEventListener('click', () => { try { this.opts.onClose?.(); } catch (e) { /* host owns close */ } });
        const send = el('button', 'mail-compose-send minigame-button', 'Send');
        send.type = 'button';
        send.disabled = !this.gate.ok;
        send.addEventListener('click', () => this.send());
        const line = el('p', 'mail-compose-gate');
        line.setAttribute('aria-live', 'polite');
        line.textContent = this.gate.ok ? '' : (this.gate.line || '');
        if (!this.gate.ok && this.gate.line) send.setAttribute('aria-describedby', 'mail-compose-gate-line');
        line.id = 'mail-compose-gate-line';
        bar.append(back, send, line);
        this.sendButton = send;
        this.gateLineEl = line;
        // With the red-flag meter on, the meter and the Send bar share one footer pinned to the foot
        // of the panel, so the hints are always on screen beside Send (E8 F2), however tall the form.
        const meter = this.root.querySelector?.('.mail-redflag-meter');
        if (meter) {
            const foot = el('div', 'mail-compose-foot');
            foot.append(meter, bar);
            this.root.appendChild(foot);
        } else {
            this.root.appendChild(bar);
        }
    }

    // ── the blank picker (a listbox; arrow keys, Enter/click, Esc) ────────────

    openPicker(slot, anchor) {
        this._closePicker();
        const options = this.optionsFor(slot);
        if (!options.length) return;
        const panel = el('div', 'mail-picker');
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-label', `Choose ${isStr(slot.label) ? slot.label : slot.id}`);
        const list = el('ul', 'mail-picker-list');
        list.setAttribute('role', 'listbox');
        list.setAttribute('aria-label', `${isStr(slot.label) ? slot.label : slot.id} options`);
        list.tabIndex = 0;
        const chosen = this.slots[slot.id];
        let active = Math.max(0, options.findIndex((o) => o.value === chosen));
        const items = [];
        options.forEach((opt, i) => {
            const li = el('li', 'mail-picker-option');
            li.setAttribute('role', 'option');
            li.dataset.value = opt.value;
            li.id = `mail-picker-opt-${i}`;
            li.append(el('span', 'mail-picker-label', opt.label));
            // No kind tag on the option (lab R14 m1, R15 N4): "an older detail" marked the
            // stale decoy and "a specific detail" marked every right answer, since only true
            // facts are distinctive. The student reasons from the board, not the label.
            li.setAttribute('aria-selected', opt.value === chosen ? 'true' : 'false');
            li.addEventListener('click', () => this._pick(slot, opt.value));
            items.push(li);
            list.appendChild(li);
        });
        const setActive = (i) => {
            active = (i + items.length) % items.length;
            items.forEach((li, j) => li.classList.toggle('active', j === active));
            list.setAttribute('aria-activedescendant', items[active].id);
        };
        list.addEventListener('keydown', (e) => {
            // Tab stays in the open picker; Esc (the layer) and a choice are the ways out.
            if (e.key === 'Tab') e.preventDefault();
            else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
            else if (e.key === 'End') { e.preventDefault(); setActive(items.length - 1); }
            else if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
            else if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                this._pick(slot, options[active].value);
            }
        });
        panel.appendChild(list);
        this.root.appendChild(panel);
        this._placePicker(panel, list, anchor);
        // A turned phone or a resize while it is open: place it again (m6).
        const win = this.root.ownerDocument?.defaultView;
        const replace = () => {
            panel.style.height = '';
            panel.style.top = '';
            list.classList.remove('mail-picker-list--anchored');
            list.style.cssText = '';
            this._placePicker(panel, list, anchor);
        };
        win?.addEventListener('resize', replace);
        this._picker = { panel, slot, anchor, off: () => win?.removeEventListener('resize', replace) };
        this._popPicker = this.opts.pushLayer?.(() => this._closePicker(true), 'blank-picker') || null;
        setActive(active);
        list.focus?.({ preventScroll: true });
    }

    /**
     * Fix audit 3, 54: the composer scrolls, so a panel at inset 0 sat at the top of the content,
     * out of sight. The tapped blank is brought into view, the panel covers just the visible part
     * (the composer holds still while it is open), and the list opens under the blank, or over it
     * when there is more room above. On a small screen the list never lies over its blank: it takes
     * the room on that side and scrolls inside itself. The bottom sheet of the phone frame in a large
     * window keeps its place.
     */
    _placePicker(panel, list, anchor) {
        const root = this.root;
        if (!root || typeof root.getBoundingClientRect !== 'function') return;
        const win = root.ownerDocument?.defaultView;
        const small = smallWindow(win);
        anchor?.scrollIntoView?.({ block: small ? 'center' : 'nearest' });
        root.classList.add('mail-picker-open');
        panel.style.top = `${root.scrollTop}px`;
        panel.style.bottom = 'auto';
        panel.style.height = `${root.clientHeight}px`;
        const sheet = win?.getComputedStyle?.(panel).alignItems === 'flex-end';
        if ((sheet && !small) || !anchor?.getBoundingClientRect) return;
        const box = panel.getBoundingClientRect();
        const at = anchor.getBoundingClientRect();
        if (!box.height || !at.height) return;
        const gap = 4;
        const below = box.bottom - at.bottom - gap * 2;
        const above = at.top - box.top - gap * 2;
        const natural = list.scrollHeight ? list.scrollHeight + 4 : 0; // + its 2px border, top and bottom
        const under = below >= natural || below >= above;
        // The whole list stays in view: as tall as it needs, up to the visible height, beside the
        // blank where it fits and slid up or down just enough where it does not.
        const room = small ? (under ? below : above) : box.height - gap * 2;
        const h = Math.max(0, Math.min(natural || room, room));
        const want = under ? at.bottom - box.top + gap : at.top - box.top - gap - h;
        const top = small ? want : Math.max(gap, Math.min(want, box.height - h - gap));
        list.classList.add('mail-picker-list--anchored');
        list.style.maxHeight = `${Math.floor(small ? h : box.height - gap * 2)}px`;
        list.style.top = `${Math.round(top)}px`;
        if (sheet) { list.style.left = `${gap}px`; return; } // full width, from the CSS
        list.style.left = `${Math.max(gap, Math.min(at.left - box.left, box.width - Math.max(240, at.width) - gap))}px`;
        list.style.minWidth = `${Math.max(240, Math.round(at.width))}px`;
    }

    /** A choice made in the picker: close it, set the blank, and return focus to that blank's button. */
    _pick(slot, value) {
        this._closePicker();
        this.setSlot(slot.id, value);
        this.root.querySelector?.(`.mail-blank[data-slot="${slot.id}"]`)?.focus?.();
    }

    _closePicker(focusAnchor = false) {
        if (this._popPicker) { this._popPicker(); this._popPicker = null; }
        if (this._picker) {
            const anchor = this._picker.anchor;
            this._picker.off?.();
            this._picker.panel.remove?.();
            this.root?.classList?.remove('mail-picker-open');
            this._picker = null;
            if (focusAnchor) anchor?.focus?.();
        }
    }

    get pickerOpen() {
        return !!this._picker;
    }

    getState() {
        const picker = this._picker
            ? {
                slot: this._picker.slot.id,
                options: this.optionsFor(this._picker.slot).map((o) => ({ value: o.value, label: o.label, kind: o.kind }))
            }
            : null;
        const blanks = this.activeSlots().map(({ part, slot }) => ({
            part,
            slot: slot.id,
            options: this.optionsFor(slot).map((o) => o.value),
            chosen: this.slots[slot.id] || null
        }));
        return {
            contactId: this.contactId,
            to: this.toAddress,
            targetId: this.target ? this.target.id : null,
            subject: this.subjectId,
            templates: { ...this.choice },
            slots: { ...this.slots },
            attachment: this.attachment,
            link: this.link,
            freeTextEnabled: this.freeTextEnabled,
            freeText: this.freeTextEnabled && isStr(this.freeText) ? this.freeText : '',
            linkKits: this.linkKitsForTarget().map((k) => ({ id: k.id, built: !!(this._recordOf(k) && this._recordOf(k).built === true) })),
            blanks,
            picker,
            account: this.account ? this.account.id : null,
            sendAs: this.accounts.map((a) => ({ id: a.id, burned: this.isBurned(a) })),
            sendEnabled: this.gate.ok,
            gateLine: this.gate.ok ? '' : (this.gate.line || ''),
            gateReason: this.gate.reason || null,
            redFlagMeter: this._meterData()
        };
    }

    destroy() {
        this.destroyed = true;
        this._closePicker();
        this.root.remove?.();
    }
}
