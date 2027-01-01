// The casebook's clue sources (ENGINE_PLAN.md §4): the one adapter between clue data and the book view
// (deduction-book-view.js). Everything the book says about where a clue came from is read here and nowhere else.
//
//  - A found clue is a cell (an intel fact) in every case. Its origin record, social.intelFacts[fact].origin
//    ({ how, place?, from?, channel? }, §4.1), gives the origin line (§4.4). With no record (old saves, unrecorded earns)
//    the fallback is §4.5: one route, or routes that all give the same words; otherwise nothing, and the text says only "Certain".
//  - Hearsay is today's dealt hearsay (hearsayView, with its own pencil / inked / struck) or the new mode's
//    deductionCase.heard list (§4.3), whose state the book works out by topic (§4.4).
// Pure: no DOM, no window. Source and proof sentences are in WORDS below, the other words in deduction-strings.js;
// place words and names are scenario text, used as authored.

import { fillString, relicOriginLine } from '../../systems/deduction-strings.js';

const str = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** A person's display name from `people` (the id when there is none). */
const nameOf = (people, id) => (people && people[id] && str(people[id].name)) || (id === 'mythos' ? 'Mythos' : str(id)) || '';

// The source lines and the proof sentences. Each has to read well whatever the source is called.
const WORDS = {
    from: 'From <place>.', room: 'Seen in <place>.', breakin: 'You found it when you broke into <place>.', said: '<name> said so<where>.',
    errand: '<name> told you after you did their errand.', favour: 'From a favour <name> did you.', search: 'Found when you searched <name>.',
    foundAny: 'You found this yourself.', breakinAny: 'You found it when you broke in.', research: 'From your research.',
    hack: 'You saw it in <place>.', hackAny: 'From a hack.', readOn: 'You read it on <place>.', readIn: 'You read it in <place>.',
    mail: 'From your mail.', errandAny: 'You were told after an errand.', favourAny: 'From a favour.', searchAny: 'Found in a search.',
    flag: 'From a flag you submitted.', brief: 'From your briefing.', someone: 'Someone',
    wrongIn: "<who> was wrong: it's in <source>.", wrongTold: '<who> was wrong: <source> told you otherwise.',
    wrongShows: '<who> was wrong: <source> shows otherwise.', backs: '<source> backs <who> up.', back: '<source> back <who> up.',
    that: 'That', it: 'it', found: 'what you found'
};

/** Fill <slots> once: a name that itself looks like a slot stays as written. */
const fill = (template, values) => template.replace(/<(\w+)>/g, (m, k) => (k in values ? values[k] : m));

/** ", in the harbour office" / ", by phone" / ", by email" / "" (§4.4). */
function channelPart(S, o) {
    if (o.channel === 'phone') return S.originPhone;
    if (o.channel === 'email') return S.originEmail;
    const place = str(o.place);
    return place ? fillString(S.originIn, { place }) : '';
}

/** A place or source name mid-sentence: only a leading "The door log" style article loses its capital. */
const midSentence = (place) => place.replace(/^(The|An|A)(?= [a-z])/, (a) => a.toLowerCase()).replace(/[.!?]+$/, '');

/**
 * The source line of a record (§4.4), or null when it says nothing ("story", an unknown `how`).
 * The record comes only from the server; its place words and the person's name are scenario text.
 */
export function originLine(S, origin, people) {
    if (!origin || typeof origin !== 'object') return null;
    // a relic quest's request or hand-in names the item; any other record falls through to the lines below
    const name = nameOf(people, origin.from);
    const relic = relicOriginLine(S, origin, name || WORDS.someone);
    if (relic) return relic;
    const place = str(origin.place) ? midSentence(str(origin.place)) : null;
    const named = (template, without) => (name ? fill(template, { name }) : without);
    const placed = (template, without) => (place ? fill(template, { place }) : without);
    switch (origin.how) {
    case 'found': return placed(place && /\broom$/i.test(place) ? WORDS.room : WORDS.from, WORDS.foundAny);
    case 'breakin': return placed(WORDS.breakin, WORDS.breakinAny);
    case 'talk':
    case 'heard': return fill(WORDS.said, { name: name || WORDS.someone, where: channelPart(S, origin) });
    case 'osint': return placed(place && /\b(?:page|profile|feed|site|website)$/i.test(place) ? WORDS.readOn : WORDS.readIn, WORDS.research);
    case 'hack': return placed(WORDS.hack, WORDS.hackAny);
    case 'mail': return placed(WORDS.from, WORDS.mail);
    case 'errand': return named(WORDS.errand, WORDS.errandAny);
    case 'favour': return named(WORDS.favour, WORDS.favourAny);
    case 'search': return named(WORDS.search, WORDS.searchAny);
    case 'flag': return WORDS.flag;
    case 'brief': return WORDS.brief; // topicClues.opening: held from the start, before anything was opened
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

// the hows that are someone's words: talk, heard (phone too) and mail; every other origin is something the player found
const WORDS_HOW = new Set(['talk', 'heard', 'mail']);

/**
 * Whether a held fact came only from someone's words (the owner's rule: anything told is hearsay until something found
 * backs it). Returns { from } (the speaker's id, or null when the routes name no one person) or null when it is certain.
 * With a record, its `how` decides; without one, every route has to be words (via npc or mail).
 */
export function factTold(fact) {
    if (!fact || typeof fact !== 'object') return null;
    if (fact.origin && typeof fact.origin === 'object') {
        return WORDS_HOW.has(fact.origin.how) ? { from: str(fact.origin.from) } : null;
    }
    const routes = fact.deduction && Array.isArray(fact.deduction.routes) ? fact.deduction.routes : [];
    if (!routes.length || !routes.every((r) => r && (r.via === 'npc' || r.via === 'mail'))) return null;
    const ids = [...new Set(routes.map((r) => (r.via === 'npc' ? str(r.id) : null)))];
    return { from: ids.length === 1 ? ids[0] : null };
}

/** The text of a fact for the book: its own sentence, else its label. */
export function factText(fact, label) {
    return str(fact && fact.text) || str(label) || '';
}

// ---------------------------------------------------------------- the book's rows

// What a source line names, read back from the line (a found tile carries only its words). The first match wins.
const PROOF_SOURCES = [
    [/^(.+?) said so(?:,.*)?\.$/, 'told', (x) => (x === WORDS.someone ? null : x)],
    [/^(.+) told you after you did their errand\.$/, 'shows', (x) => `${x}'s errand`],
    [/^From a favour (.+) did you\.$/, 'shows', (x) => `${x}'s favour`],
    [/^Found when you searched (.+)\.$/, 'shows', (x) => `your search of ${x}`],
    [/^From a flag you submitted\.$/, 'shows', () => 'your flag'],
    [/^(?:You were told after an errand|From (?:a favour|a hack|your research|your mail))\.$/, 'shows', () => null],
    [/^You found it when you broke in\.$/, 'in', () => 'their things'],
    [/^(?:From|Seen in|You saw it in|You read it (?:on|in)|You found it when you broke into) (.+)\.$/, 'in', (x) => x]
];

/** One proof: { kind: 'in' | 'told' | 'shows', name } from a found tile's source line; name null when it has none. */
function proofOf(t) {
    const line = str(t.origin);
    for (const [re, kind, nameFrom] of line ? PROOF_SOURCES : []) {
        const m = line.match(re);
        if (m) return { kind, name: nameFrom(m[1]) };
    }
    return { kind: 'shows', name: null };
}

/** "Colin was wrong: it's in the corridor rota." / "The corridor rota backs Colin up." */
export function proofLine(state, speaker, by, topicS = null) {
    const who = str(speaker);
    // nameless sources, and the speaker as their own proof, are left out
    const named = by.filter((p) => p.name && p.name !== who);
    const names = [...new Set(named.map((p) => p.name))];
    const source = names.length ? names.join(' and ') : WORDS.found;
    const Source = source.charAt(0).toUpperCase() + source.slice(1);
    if (state === 'inked') return fill(names.length > 1 ? WORDS.back : WORDS.backs, { source: Source, who: who || WORDS.it });
    // a topicClues case (topicS: its strings) never says "it's in <source>": that reads as if the thing is there
    if (topicS) {
        // one place name can be plural ("the camera stills"); a person's errand, favour or search is one thing
        const many = names.length > 1 || (named[0] && named[0].kind === 'in' && /(?:[^s']s|^their things)$/.test(source));
        return fill(many ? topicS.bookWrongShow : topicS.bookWrongShows, { who: who || WORDS.that, source: names.length ? source : WORDS.found });
    }
    const kinds = new Set(named.map((p) => p.kind));
    const kind = kinds.size === 1 ? [...kinds][0] : 'shows';
    const template = { in: WORDS.wrongIn, told: WORDS.wrongTold, shows: WORDS.wrongShows }[kind];
    return fill(template, { who: who || WORDS.that, source });
}

const readableId = (id) => { const w = str(id).replace(/^clue[_-]+/i, '').replace(/[_-]+/g, ' ').trim(); return w ? w[0].toUpperCase() + w.slice(1) : ''; };
/**
 * A clue's name in the book: the scenario's clue label ("Store-room key"), else the fact's label when it reads as words
 * rather than an id, else the clue id made readable ("clue_store_key" -> "Store key"). Never a bare id.
 */
export function clueName(clues, clue, factLabel) {
    const def = (clues && clue && clues[clue]) || {};
    if (str(def.label)) return str(def.label);
    const f = str(factLabel);
    if (f && !/^[\w.-]+$/.test(f)) return f;
    return readableId(clue) || readableId(f);
}

/**
 * The book's rows, one per icon board row: its tiles (each found one with `entry`: { certain, text, label, origin }) and its
 * hearsay (today's items and, in the new mode, the `heard` list's entries for that suspect), each with `entry`, `state`
 * (pencil / inked / struck) and `by` (the proofs that backed or struck it, as proofOf gives them).
 *  ib:    model.iconBoard; its rows' found tiles carry `text` and `origin` (deduction-model.js, through factOrigin)
 *  heard: optional deductionCase.heard (§4.3); `clues` (deduction.clues) gives its labels and icons; `people` the names
 */
export function bookRows(ib, S, { heard = null, clues = {}, people = {} } = {}) {
    const topics = ib.heads.map((hd) => ({ id: hd.slot, icon: hd.icon, label: hd.label, short: hd.short }));
    const list = Array.isArray(heard) ? heard.filter((e) => e && typeof e === 'object').slice().sort((a, b) => a.n - b.n) : [];
    const rows = ib.rows.map((r) => {
        // a found tile that came only from someone's words (t.told, deduction-model.js) is hearsay: "Heard from <name>", never Certain
        const tiles = r.tiles.map((t) => {
            if (t.state !== 'found') return { ...t, entry: null };
            // the clue's own name heads its card and labels its tile, in place of the fact's label ("marlow where")
            const name = clueName(clues, t.clue, t.alt);
            // the card's words: the fact's own sentence; with none (the model falls back to the fact's label), the clue's name
            const text = (t.text && t.text !== t.alt ? t.text : '') || name;
            const aria = t.aria && t.alt && name !== t.alt ? t.aria.split(t.alt).join(name) : t.aria;
            t = { ...t, alt: name, label: name, ...(aria ? { aria } : {}) };
            if (!t.told) return { ...t, entry: { certain: true, text, label: name, origin: t.origin || null } };
            const sourceName = t.told.from ? nameOf(people, t.told.from) : '';
            const heardWord = sourceName ? fillString(S.hearsayHeard, { source: sourceName }) : null;
            return { ...t, source: t.told.from || null, sourceName, heard: heardWord, entry: { certain: false, told: true, text, label: name, origin: heardWord } };
        });
        // only what was found proves or strikes anything a person said; a note Mythos made is settled by what a person told you too
        const found = tiles.filter((t) => t.entry && t.entry.certain);
        const cellsIn = (topic) => tiles.filter((t) => t.slot === topic);
        // the same clue from the same person shows once: as the told tile, else as its first hearsay item
        const seen = new Set(tiles.filter((t) => t.entry && t.entry.told).map((t) => `${t.clue}|${t.source || ''}`));
        const once = (x) => { const k = `${x.clue}|${x.source || ''}`; if (seen.has(k)) return false; seen.add(k); return true; };
        const today = (r.hearsay || []).filter(once).map((x) => {
            const same = (x.source === 'mythos' ? tiles.filter((t) => t.entry) : found).filter((t) => t.slot === x.slot);
            const by = x.state === 'inked' ? same.filter((t) => t.clue === x.clue).map((t) => proofOf(t))
                : x.state === 'struck' ? same.map((t) => proofOf(t)) : [];
            const label = clueName(clues, x.clue, x.label);
            const text = x.said ? `"${x.said}"` : (x.text || label || '');
            // Mythos only, and only once the player's own cells settle it: how the check came out
            const checked = x.source !== 'mythos' ? '' : x.state === 'inked' ? S.mythosWasRight : x.state === 'struck' ? S.mythosWasWrong : '';
            return { ...x, label, by, entry: { certain: false, ...(checked ? { checked } : {}), text, label, origin: x.origin || originLine(S, { how: 'heard', from: x.source }, { [x.source]: { name: x.sourceName } }) } };
        });
        const fresh = list.filter((e) => e.about === r.suspect && once({ clue: e.clue, source: e.from })).map((e) => {
            const inTopic = cellsIn(e.topic);
            const held = inTopic.filter((t) => t.entry && t.entry.certain);
            const backed = held.filter((t) => t.clue === e.clue);
            const state = backed.length ? 'inked' : (inTopic.length && held.length === inTopic.length ? 'struck' : 'pencil');
            const by = (state === 'inked' ? backed : state === 'struck' ? held : []).map((t) => proofOf(t));
            const def = clues[e.clue] || {};
            const label = clueName(clues, e.clue, str(e.text));
            const sourceName = nameOf(people, e.from);
            const stateWord = { inked: S.hearsayInked, struck: S.hearsayStruck, pencil: S.hearsayPencil }[state];
            // a relic request is something they asked of you, not something you heard from them
            const asked = e.how === 'request' && str(e.item);
            const origin = originLine(S, { how: asked ? 'request' : 'heard', from: e.from, channel: e.channel, place: e.place, ...(asked ? { item: asked } : {}) }, people);
            const heardWord = asked ? fillString(S.hearsayAsked, { item: asked }) : fillString(S.hearsayHeard, { source: sourceName });
            return {
                fact: `heard-${e.n}`, clue: e.clue, slot: e.topic, source: e.from, sourceName, label, text: str(e.text) || label, state, stateWord, heard: heardWord, asked: !!asked,
                icon: def.icon, short: str(def.short) || label, aria: `${heardWord.replace(/\.$/, '')}: ${str(e.text) || label} ${stateWord}.`.replace(/\s+/g, ' '),
                by, entry: { certain: false, text: str(e.text) || label, label, origin }
            };
        });
        return { suspect: r.suspect, tiles, hearsay: today.concat(fresh), row: r };
    });
    return { topics, rows };
}

/**
 * Where the ledger draws hearsay: a pencil item takes the place of a not-found tile of its topic (never a lost, out of
 * reach or gone-quiet one, whose marker would be hidden), in the order heard, so a row keeps one box per clue. The same
 * clue from more people is one clue: it takes one box, and its other tellers go in `also`. Inked and struck hearsay
 * show only on the person page (the clue in ink, or the proof, is already in the row). Returns tile index -> hearsay
 * index; `also` maps a box's tile index to the other hearsay of its clue (a found tile's tellers too, inked or pencil);
 * `over` lists, per topic, the clues with no free box (each a list of hearsay indexes), and `extra` counts them ("+n").
 */
/** A row's filled boxes: clues found or told, plus hearsay standing in an empty one (the "+n" extras have no box). */
export const boxesFilled = (br) => br.tiles.filter((t) => t.entry).length + ledgerPlaces(br).size;

export function ledgerPlaces(br) {
    const out = new Map();
    out.extra = {};
    out.over = {};
    out.also = new Map();
    const also = (i, k) => { if (!out.also.has(i)) out.also.set(i, []); out.also.get(i).push(k); };
    const byClue = new Map(); // topic|clue -> its tile index, or its list in `over`
    br.hearsay.forEach((x, k) => {
        if (x.state === 'struck') return;
        // a clue that already has a found tile in the row (told by someone else) adds no box: its teller joins the tile
        const found = br.tiles.findIndex((t) => t.state === 'found' && t.clue === x.clue);
        if (found >= 0) { if (x.state === 'pencil' || x.state === 'inked') also(found, k); return; }
        if (x.state !== 'pencil') return;
        const key = x.clue ? `${x.slot}|${x.clue}` : null;
        const at = key ? byClue.get(key) : undefined;
        if (typeof at === 'number') { also(at, k); return; }
        if (at) { at.push(k); return; }
        const i = br.tiles.findIndex((t, j) => t.slot === x.slot && t.state === 'unknown' && !out.has(j));
        if (i >= 0) { out.set(i, k); if (key) byClue.set(key, i); return; }
        const g = [k];
        (out.over[x.slot] = out.over[x.slot] || []).push(g);
        if (key) byClue.set(key, g);
        out.extra[x.slot] = (out.extra[x.slot] || 0) + 1;
    });
    return out;
}

// ---------------------------------------------------------------- the words

const endStop = (s) => (/[.!?"')]$/.test(s) ? s : `${s}.`);

/**
 * The hover / tap text of one clue (§4.4): "<Certain|Hearsay>: <text>. <source line>" then, for hearsay, the backed or
 * proved-false sentence. `item` is a tile or a hearsay item from bookRows.
 */
export function clueText(item, S, topic = false) {
    const e = item && item.entry;
    if (!e) return '';
    const parts = [`${e.certain ? S.bookCertain : S.bookHearsay}: ${endStop(e.text || e.label || '')}`];
    if (e.origin) parts.push(endStop(e.origin));
    const by = !e.certain && Array.isArray(item.by) ? item.by : [];
    if (by.length && (item.state === 'inked' || item.state === 'struck')) parts.push(proofLine(item.state, item.sourceName, by, topic ? S : null));
    const checked = checkedText(item, S);
    if (checked) parts.push(checked);
    return parts.join(' ');
}

/** How the check of a Mythos clue came out, said once: a proof line that backs it is enough, and one that says it was wrong leaves only the advice. */
export function checkedText(item, S) {
    const e = item && item.entry;
    if (!e || !e.checked) return '';
    const proved = !e.certain && Array.isArray(item.by) && item.by.length > 0;
    if (proved && item.state === 'inked') return '';
    return proved && item.state === 'struck' ? S.mythosCheckIt : e.checked;
}

/** "A", "A and B", "A, B and C". */
export function joinNames(names) {
    const n = names.filter(Boolean);
    return n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}` : (n[0] || '');
}

/**
 * The hover / tap text of one clue the player has from several sources (`items`: its tile and hearsay items from bookRows,
 * in the order they came in). The clue is said once. Found: the Certain line, then who told you the same. Only heard: the
 * Hearsay line, then each source's own line (one source keeps clueText's one line; more go one to a line).
 */
export function sourcesText(items, S, topic = false) {
    const list = (items || []).filter((x) => x && x.entry);
    if (list.length <= 1) return clueText(list[0], S, topic);
    const lead = list.find((x) => x.entry.certain) || list[0];
    if (lead.entry.certain) {
        const names = [...new Set(list.filter((x) => x !== lead).map((x) => str(x.sourceName)).filter(Boolean))];
        const base = clueText(lead, S, topic);
        const told = names.length && S.bookToldSame ? [fillString(S.bookToldSame, { source: joinNames(names) })] : [];
        return [base, ...told, ...checkedLines(list.filter((x) => x !== lead))].join(' ');
    }
    const head = `${S.bookHearsay}: ${endStop(lead.entry.text || lead.entry.label || '')}`;
    const lines = [...new Set(list.map((x) => (str(x.entry.origin) ? endStop(str(x.entry.origin)) : null)).filter(Boolean))];
    if (lines.length <= 1) return [head, ...lines, ...checkedLines(list)].join(' ');
    return [head, ...lines.map((l) => `- ${l}`), ...checkedLines(list)].join('\n');
}

const checkedLines = (items) => [...new Set(items.map((x) => x.entry.checked).filter(Boolean))];

/** The words of every clue under one ledger box (`groups`: one item list per clue, the box's own first), a blank line apart. */
export function cluesText(groups, S, topic = false) {
    return (groups || []).map((g) => sourcesText(g, S, topic)).filter(Boolean).join('\n\n');
}
