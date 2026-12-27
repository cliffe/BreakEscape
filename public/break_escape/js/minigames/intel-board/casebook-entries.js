// The casebook's clue sources (ENGINE_PLAN.md §4): the one adapter between clue data and the book view
// (deduction-book-view.js). Everything the book says about where a clue came from is read here and nowhere else.
//
//  - A found clue is a cell (an intel fact) in every case. Its origin record, social.intelFacts[fact].origin
//    ({ how, place?, from?, channel? }, §4.1), gives the origin line (§4.4). With no record (old saves, unrecorded earns)
//    the fallback is §4.5: one route, or routes that all give the same words; otherwise nothing, and the text says only "Certain".
//  - Hearsay is today's dealt hearsay (hearsayView, with its own pencil / inked / struck) or the new mode's
//    deductionCase.heard list (§4.3), whose state the book works out by topic (§4.4).
// Pure: no DOM, no window. Every word comes from deduction-strings.js; place words and names are scenario text.

import { fillString } from '../../systems/deduction-strings.js';

const str = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** A person's display name from `people` (the id when there is none). */
const nameOf = (people, id) => (people && people[id] && str(people[id].name)) || str(id) || '';

/** ", in the harbour office" / ", by phone" / ", by email" / "" (§4.4). */
function channelPart(S, o) {
    if (o.channel === 'phone') return S.originPhone;
    if (o.channel === 'email') return S.originEmail;
    const place = str(o.place);
    return place ? fillString(S.originIn, { place }) : '';
}

/**
 * The origin line of a record (§4.4), or null when it says nothing ("story", an unknown `how`).
 * The record comes only from the server; its place words and the person's name are scenario text.
 */
export function originLine(S, origin, people) {
    if (!origin || typeof origin !== 'object') return null;
    const place = str(origin.place);
    const name = nameOf(people, origin.from);
    switch (origin.how) {
    case 'found': return place ? fillString(S.originFound, { place }) : S.originFoundAny;
    case 'breakin': return place ? fillString(S.originFound, { place }) : S.originBreakinAny;
    case 'talk': return name ? `${fillString(S.originTalk, { name })}${channelPart(S, origin)}` : null;
    case 'heard': return name ? `${fillString(S.hearsayHeard, { source: name })}${channelPart(S, origin)}` : null;
    case 'osint': return place || S.originResearch;
    case 'hack': return place || S.originHack;
    case 'mail': return place || S.originMail;
    case 'errand': return name ? fillString(S.originErrand, { name }) : null;
    case 'favour': return name ? fillString(S.originFavour, { name }) : null;
    case 'search': return name ? fillString(S.originSearch, { name }) : null;
    case 'flag': return S.originFlag;
    default: return null;
    }
}

// a route's via, as the `how` its earn point writes (§4.2)
const HOW_OF_VIA = { npc: 'talk', object: 'found', trigger: 'found', osint: 'osint', mail: 'mail', ops: 'hack' };

/**
 * The origin line of a held fact: its record, else (§4.5) the one line every route gives. Two routes that give different
 * words, or a route with nothing to say, give null: the player could have got it either way, so the book does not guess.
 */
export function factOrigin(S, fact, people) {
    if (!fact || typeof fact !== 'object') return null;
    if (fact.origin && typeof fact.origin === 'object') return originLine(S, fact.origin, people);
    const routes = fact.deduction && Array.isArray(fact.deduction.routes) ? fact.deduction.routes : [];
    if (!routes.length) return null;
    const lines = routes.map((r) => (r && HOW_OF_VIA[r.via]
        ? originLine(S, { how: HOW_OF_VIA[r.via], place: r.place, ...(r.via === 'npc' ? { from: r.id } : {}) }, people) : null));
    return lines.every((x) => x && x === lines[0]) ? lines[0] : null;
}

/** The text of a fact for the book: its own sentence, else its label. */
export function factText(fact, label) {
    return str(fact && fact.text) || str(label) || '';
}

// ---------------------------------------------------------------- the book's rows

/** The words of one proof: a found tile's origin line, else "<label> found". */
const proofOf = (S, t) => t.origin || fillString(S.bookFound, { label: t.alt || t.text || '' });

/**
 * The book's rows, one per icon board row: its tiles (each found one with `entry`: { certain, text, label, origin }) and its
 * hearsay (today's items and, in the new mode, the `heard` list's entries for that suspect), each with `entry`, `state`
 * (pencil / inked / struck) and `by` (the proofs that backed or struck it).
 *  ib:    model.iconBoard; its rows' found tiles carry `text` and `origin` (deduction-model.js, through factOrigin)
 *  heard: optional deductionCase.heard (§4.3); `clues` (deduction.clues) gives its labels and icons; `people` the names
 */
export function bookRows(ib, S, { heard = null, clues = {}, people = {} } = {}) {
    const topics = ib.heads.map((hd) => ({ id: hd.slot, icon: hd.icon, label: hd.label, short: hd.short }));
    const list = Array.isArray(heard) ? heard.filter((e) => e && typeof e === 'object').slice().sort((a, b) => a.n - b.n) : [];
    const rows = ib.rows.map((r) => {
        const tiles = r.tiles.map((t) => (t.state === 'found'
            ? { ...t, entry: { certain: true, text: t.text || t.alt || '', label: t.alt || '', origin: t.origin || null } }
            : { ...t, entry: null }));
        const found = tiles.filter((t) => t.entry);
        const cellsIn = (topic) => tiles.filter((t) => t.slot === topic);
        const today = (r.hearsay || []).map((x) => {
            const same = found.filter((t) => t.slot === x.slot);
            const by = x.state === 'inked' ? same.filter((t) => t.clue === x.clue).map((t) => proofOf(S, t))
                : x.state === 'struck' ? same.map((t) => proofOf(S, t)) : [];
            const text = x.said ? `"${x.said}"` : (x.text || x.label || '');
            return { ...x, by, entry: { certain: false, text, label: x.label || '', origin: x.origin || x.heard || null } };
        });
        const fresh = list.filter((e) => e.about === r.suspect).map((e) => {
            const inTopic = cellsIn(e.topic);
            const held = inTopic.filter((t) => t.entry);
            const backed = held.filter((t) => t.clue === e.clue);
            const state = backed.length ? 'inked' : (inTopic.length && held.length === inTopic.length ? 'struck' : 'pencil');
            const by = (state === 'inked' ? backed : state === 'struck' ? held : []).map((t) => proofOf(S, t));
            const def = clues[e.clue] || {};
            const label = str(def.label) || str(e.text) || '';
            const sourceName = nameOf(people, e.from);
            const stateWord = { inked: S.hearsayInked, struck: S.hearsayStruck, pencil: S.hearsayPencil }[state];
            const origin = originLine(S, { how: 'heard', from: e.from, channel: e.channel, place: e.place }, people);
            const heardWord = fillString(S.hearsayHeard, { source: sourceName });
            return {
                fact: `heard-${e.n}`, clue: e.clue, slot: e.topic, source: e.from, sourceName, label, text: str(e.text) || label, state, stateWord, heard: heardWord,
                icon: def.icon, short: str(def.short) || label, aria: `${heardWord}: ${str(e.text) || label} ${stateWord}.`.replace(/\s+/g, ' '),
                by, entry: { certain: false, text: str(e.text) || label, label, origin }
            };
        });
        return { suspect: r.suspect, tiles, hearsay: today.concat(fresh), row: r };
    });
    return { topics, rows };
}

// ---------------------------------------------------------------- the words

const endStop = (s) => (/[.!?"')]$/.test(s) ? s : `${s}.`);

/**
 * The hover / tap text of one clue (§4.4): "<Certain|Hearsay>: <text>. <origin line>." then, for hearsay, the backed or
 * proved-false clause. `item` is a tile or a hearsay item from bookRows.
 */
export function clueText(item, S) {
    const e = item && item.entry;
    if (!e) return '';
    const parts = [`${e.certain ? S.bookCertain : S.bookHearsay}: ${endStop(e.text || e.label || '')}`];
    if (e.origin) parts.push(endStop(e.origin));
    const by = !e.certain && Array.isArray(item.by) ? item.by : [];
    if (by.length && item.state === 'inked') parts.push(fillString(S.bookBacked, { by: by.join('; ') }));
    if (by.length && item.state === 'struck') parts.push(fillString(S.bookProvedFalse, { by: by.join('; ') }));
    return parts.join(' ');
}
