/**
 * Mythos at a person: the options it may try on each part of the email, for mythos-mail-plan.js.
 * A PURE module (no DOM, no window): the mail program's data in, `{ sender, greeting, pretext, ask }` out.
 *
 * Each option is `{ key, slots, label, about, ... }` plus what the runner needs to fill it in:
 *   sender:   { account, from }      from: a From template id, or null (an account that cannot spoof sends as itself)
 *   greeting: { template }
 *   pretext:  { template, subject }  one option per subject shown with that pretext
 *   ask:      { template, attachment }
 * `slots` (slot id -> value id) is what the plan checks across steps; `about` is true when a value comes
 * from a fact about the person worked on (`aboutLabels` names those values), and those options go first.
 */

// The payload-kit kinds that attach as a file, as ATTACHMENT_KINDS in mail-composer.js (a `link` is not one).
export const FILE_KINDS = Object.freeze(['spreadsheet', 'document', 'pdf', 'archive', 'image', 'executable']);
const MAX_PER_STEP = 200;

const isStr = (v) => typeof v === 'string' && v.length > 0;
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const arr = (v) => (Array.isArray(v) ? v : []);

/** Every way to fill a list of slots: [{ slotId: { value, label, about } }]; none when a slot has no option. */
function fillings(slots, optionsFor, aboutValue) {
    let out = [{}];
    for (const slot of arr(slots)) {
        if (!isObj(slot) || !isStr(slot.id)) continue;
        const opts = arr(optionsFor(slot)).filter((o) => o && isStr(o.value));
        if (!opts.length) return [];
        const next = [];
        for (const f of out) {
            for (const o of opts) {
                next.push({ ...f, [slot.id]: { value: o.value, label: isStr(o.label) ? o.label : o.value, about: !!aboutValue(o.value) } });
                if (next.length > MAX_PER_STEP) break;
            }
        }
        out = next;
    }
    return out;
}

/** A template's words with its blanks filled by label and any other token left as "...". */
export function fillText(tpl, filling) {
    const text = isObj(tpl) && isStr(tpl.text) ? tpl.text : '';
    return text.replace(/\{([^}]+)\}/g, (m, id) => (filling && filling[id] ? filling[id].label : '...')).slice(0, 80);
}

const slotValues = (filling) => Object.fromEntries(Object.entries(filling).map(([id, f]) => [id, f.value]));
const fillKey = (filling) => Object.keys(filling).sort().map((id) => `${id}=${filling[id].value}`).join(',');
const aboutAny = (filling) => Object.values(filling).some((f) => f.about);
const aboutLabels = (filling) => Object.values(filling).filter((f) => f.about).map((f) => f.label);
const firstAbout = (list) => list.map((o, i) => ({ o, i })).sort((a, b) => (b.o.about - a.o.about) || (a.i - b.i)).map((x) => x.o);

/** The target's subjects shown while `pretextId` is the pretext: mail-composer.js visibleSubjects, for one pretext. */
export function subjectsFor(target, heldIds, pretextId) {
    const all = arr(target && target.subjects).filter((s) => isObj(s) && isStr(s.id));
    const held = arr(heldIds);
    const intelOk = (s) => !Array.isArray(s.requires) || s.requires.every((id) => held.includes(id));
    const need = (s) => (isStr(s.requiresTemplate) ? [s.requiresTemplate] : arr(s.requiresTemplate).filter(isStr));
    const ok = all.filter((s) => intelOk(s) && (!need(s).length || need(s).includes(pretextId)));
    if (ok.length) return ok;
    const intelOnly = all.filter(intelOk);
    return intelOnly.length ? intelOnly : all;
}

/** The most of `values` that can go into `slots`, one value a slot and each value once. */
function mostPlaced(slots, values, fits) {
    if (!slots.length || !values.length) return 0;
    const [slot, ...rest] = slots;
    let best = mostPlaced(rest, values, fits);
    for (const v of values) {
        if (best >= Math.min(slots.length, values.length)) break;
        if (fits(slot, v)) best = Math.max(best, 1 + mostPlaced(rest, values.filter((x) => x !== v), fits));
    }
    return best;
}

/**
 * True when no reason the mission wrote can convince this person, whatever the player finds out: every one of
 * the target's pretexts carries fewer of the details they need than they ask for (phish-rules.js judgePretext:
 * the pretext's own slots and its `implies`, against primedFor). Anything the page can't be sure of counts as
 * possible: a detail no fact here gives (the server keeps back facts not earned yet), and an address, which the
 * composer can build. So a wrong answer here is always "could be won". False too for a person whose mail needs a
 * page or the server's own check.
 */
export function noReasonFits(target, templates, intelFacts) {
    if (!isObj(target) || !isObj(target.primedFor) || !arr(target.requiredFactors).includes('pretextRelevant')) return false;
    if (target.serverJudge === true || target.expectedLink || arr(target.requiredFactors).includes('linkCredible')) return false;
    const pretexts = arr(isObj(target.templateSets) ? target.templateSets.pretext : null)
        .map((id) => (isStr(id) && isObj(templates) ? templates[id] : null)).filter(isObj);
    if (!pretexts.length) return false;
    const details = [...new Set(arr(target.primedFor.distinctiveValues).filter(isStr))];
    const min = target.primedFor.minDistinct;
    let need = Number.isInteger(min) && min > 0 ? min : 1;
    // A rushed person lets high urgency stand in for one detail, never for all of them
    if (isObj(target.urgency) && target.urgency.rushed) need = Math.max(1, need - 1);
    const given = new Map(); // value -> the { type, about } pairs the facts here give it as
    for (const fact of Object.values(isObj(intelFacts) ? intelFacts : {})) {
        for (const p of arr(fact && fact.provides)) {
            if (!isObj(p) || !isStr(p.value)) continue;
            if (!given.has(p.value)) given.set(p.value, []);
            given.get(p.value).push(p);
        }
    }
    const fits = (slot, v) => slot.type === 'address' || !given.has(v)
        || given.get(v).some((p) => p.type === slot.type && (p.about ?? null) === (slot.about ?? null));
    return pretexts.every((tpl) => {
        const implied = new Set(arr(tpl.implies).map((i) => i && i.value).filter((v) => details.includes(v)));
        const left = details.filter((v) => !implied.has(v));
        return implied.size + mostPlaced(arr(tpl.slots).filter(isObj).slice(0, 8), left.slice(0, 12), fits) < need;
    });
}

/**
 * @param {object} d
 * @param {object} d.target        the phishTargets entry
 * @param {object} d.templates     social.templates
 * @param {Array}  d.accounts      the accounts Mythos may send from, in order (current first, reported ones left out)
 * @param {Function} d.optionsFor  slot -> [{ value, label }] (the composer's optionsFor: what the player holds)
 * @param {Array}  [d.heldIds]     intel fact ids held, for subjects that require one
 * @param {Array}  [d.payloadKit]  mailClient.payloadKit
 * @param {Function} [d.aboutValue] value id -> true when it comes from a fact about the person worked on
 */
export function buildMailOptions(d) {
    const target = isObj(d && d.target) ? d.target : {};
    const templates = isObj(d.templates) ? d.templates : {};
    const optionsFor = typeof d.optionsFor === 'function' ? d.optionsFor : () => [];
    const aboutValue = typeof d.aboutValue === 'function' ? d.aboutValue : () => false;
    const sets = isObj(target.templateSets) ? target.templateSets : {};
    const setOf = (part) => arr(sets[part]).filter((id) => isStr(id) && isObj(templates[id]));
    const out = { sender: [], greeting: [], pretext: [], ask: [] };

    for (const acct of arr(d.accounts)) {
        if (!isObj(acct) || !isStr(acct.id)) continue;
        const name = isStr(acct.displayName) ? acct.displayName : (isStr(acct.address) ? acct.address : acct.id);
        if (acct.spoofsFrom !== true) {
            out.sender.push({ key: `a:${acct.id}`, who: `a:${acct.id}`, account: acct.id, from: null, slots: {}, label: name, about: false, aboutLabels: [] });
            continue;
        }
        for (const id of setOf('from')) {
            const tpl = templates[id];
            for (const f of fillings(tpl.slots, optionsFor, aboutValue)) {
                const nameSlot = arr(tpl.slots).find((s) => s && s.type === 'name');
                // {account_name} is the sending account's own name, as the composer fills it
                const label = nameSlot && f[nameSlot.id] ? f[nameSlot.id].label : (fillText(tpl, { account_name: { label: name }, ...f }) || name);
                // One sender is one name: every address it is paired with counts as the same sender
                const nameVal = nameSlot && f[nameSlot.id] ? f[nameSlot.id].value : fillKey(f);
                const addrSlot = arr(tpl.slots).find((x) => x && x.type === 'address');
                const addrVal = addrSlot && f[addrSlot.id] ? f[addrSlot.id].value : null;
                // A built address ("sam_address") that goes with the name ("sam_full"): the pair the player can see fits
                const paired = !addrVal || (addrVal.endsWith('_address') && nameVal.startsWith(addrVal.slice(0, -'address'.length)));
                out.sender.push({ key: `a:${acct.id}|${id}|${fillKey(f)}`, who: `a:${acct.id}|${id}|${nameVal}`, paired, account: acct.id, from: id, slots: slotValues(f), label, about: aboutAny(f), aboutLabels: aboutLabels(f) });
            }
        }
    }

    for (const part of ['greeting', 'pretext', 'ask']) {
        for (const id of setOf(part)) {
            const tpl = templates[id];
            for (const f of fillings(tpl.slots, optionsFor, aboutValue)) {
                const base = { template: id, slots: slotValues(f), label: fillText(tpl, f), about: aboutAny(f), aboutLabels: aboutLabels(f) };
                const k = `${id}|${fillKey(f)}`;
                if (part === 'greeting') out.greeting.push({ key: k, ...base });
                else if (part === 'pretext') {
                    for (const s of subjectsFor(target, d.heldIds, id)) out.pretext.push({ key: `${k}|${s.id}`, ...base, subject: s.id });
                } else {
                    const kits = arr(d.payloadKit).filter((x) => isObj(x) && isStr(x.id) && FILE_KINDS.includes(x.kind));
                    const need = isStr(tpl.needsAttachment) ? tpl.needsAttachment : null;
                    const atts = need ? kits.filter((x) => x.kind === need).map((x) => x.id) : [null, ...kits.map((x) => x.id)];
                    for (const a of atts) out.ask.push({ key: `${k}|${a || '-'}`, ...base, attachment: a });
                }
            }
        }
    }
    for (const s of Object.keys(out)) out[s] = firstAbout(out[s]).slice(0, MAX_PER_STEP);
    // The sender list keeps its account order (the current one first), facts about the person first within each
    const order = new Map(arr(d.accounts).map((a, i) => [a && a.id, i]));
    out.sender = out.sender.map((o, i) => ({ o, i })).sort((a, b) => (order.get(a.o.account) - order.get(b.o.account)) || (a.i - b.i)).map((x) => x.o);
    // Each sender's options together, in the order the senders first come, the name with its own address first:
    // the plan tries each sender once, so the first of its options is the one that can pass
    const firstAt = new Map();
    out.sender.forEach((o, i) => { if (!firstAt.has(o.who)) firstAt.set(o.who, i); });
    out.sender = out.sender.map((o, i) => ({ o, i }))
        .sort((a, b) => (firstAt.get(a.o.who) - firstAt.get(b.o.who)) || ((b.o.paired === true) - (a.o.paired === true)) || (a.i - b.i))
        .map((x) => x.o);
    return out;
}
