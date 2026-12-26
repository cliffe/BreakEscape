// Awareness episodes: the flip view (11 N2, packet P7-B; the page and call flips, P7-P).
//
// renderFlipView(container, { message, page, call, missed, strings, onContinue }) -> { destroy, getState }
//
// Shows what the learner just made from the other side, then lists its tells, each with its
// canonical red-flag sentence:
//   message  the sent email: the `message` of resolvePlayerSent(...), drawn in the read-only
//            mail reader;
//   page     a built look-alike page (E5): { url, padlock, heading, fields, button, tells,
//            pageDef?, choices? }. With pageDef and choices it is drawn by the builder's renderer
//            (renderLandingPage), so the flip matches the page built; otherwise as the triage
//            `page` card;
//   call     a pretext call (E3): { callerId, claims, transcript, notes }, drawn as the
//            triage `call` card the helpdesk agent sees (the learner's own lines and the
//            facts they claimed), then the helpdesk side's notes on what would have caught it;
//   aftermath  ENG-01, optional: the victim's seat after a landed message or page.
//            { heading?, victimName?, intro?, items: [{ id, kind, note?, ... }], line? }. An
//            `email` item is one read-only sent-items row (folder, to, subject, time, note;
//            no body, no link); any other non-email kind is drawn with renderKindSurface.
//            Drawn after the message, page and call and before the defender line, only when
//            there is a message, page or landed guess and at least one valid item.
//   haul     CA R5, optional: the attacker's take, [{ condition?, label, value, next? }] (episode.flipHaul).
//            Each entry whose condition holds (none = always) is one row: label and value, then the
//            `next` line (what you would try next). label, value and next may be conditional copy
//            lists. Drawn before the aftermath and the defender line, only for a landed flip with
//            something replayed; a missed or no-send flip shows no haul. In a montage it shows
//            whenever a row's condition holds, straight after the montage intro (above the beat cards).
//   guess    ENG-02: true after a landed password guess (the runner's guess stage). It shows
//            strings.flipGuessIntro, then the aftermath; with `missed` it is ignored.
//   noSpray  true when the guess landed but its spray never ran (no staff list was built): the view
//            then uses strings.flipGuessIntroNoSpray and strings.flipDefenderLineNoSpray when authored.
//   play     caepfix: true after a play stage (a registered attacker scene, before the flip). There is
//            nothing to replay. The lead is strings.flipPlay.landed, or strings.flipPlay.missed when
//            `missed` is true, under strings.flipHeading; the aftermath follows only when landed.
//            No tells and no defender line.
// A page may come with a message (E5 sends the email that links to it). With none of them,
// the view shows flipMissed when `missed` is true (something was sent but did not land, so
// there is nothing to replay), flipLandedNoTells when `landedNoTells` is true (it landed but
// carries no tells to replay; falls back to flipMissed), and flipNoSend otherwise. With nothing
// to replay the heading is flipMissedHeading, not the "it lands on you" heading (P3 N-6).
// The defender line under the replay is choice-aware (aw2): with a `templateId` (the learner's
// chosen pretext, state.sent.templateId) and a matching strings.flipDefenderLineByChoice entry, the
// per-branch line shows (in the .aw-defender-line node); otherwise the single
// strings.flipDefenderLine (see defenderLine()).
// Montage mode (ENG-04, a consequence episode with flip.mode "montage"): the runner passes
// { montage: true, beats: [{ id, situation, optionId, taken, safe, line }], flipBeat } instead. The view
// draws flipHeading, an optional flipMontageIntro, then one .aw-montage-beat per beat, the flipBeat first
// (marked .aw-montage-headline) and the rest in authored order, each a situation and the line for the
// option shown. A learner's own option is marked .aw-montage-taken. The framing ("Your choice", "the
// version where it was taken instead") is in the authored lines. flipDefenderLine is shown only when authored.
// getState() -> { shown: 'message' | 'page' | 'call' | 'guess' | 'play' | 'playMissed' | 'missed' | 'landedNoTells' | 'noSend' | 'montage', parts,
// tells } (`shown` is the first part shown; `parts` lists every part; `tells` the sentences on screen).
// Every string goes in with textContent.

import { MailReader } from '../mail-client/mail-reader.js';
import { redFlagString } from '../inbox-triage/triage-flags.js';
import { renderKindSurface, isNonEmail, clearKindTimers } from '../inbox-triage/triage-kinds.js';
import { resolveCopyStrings, pickCopyEntry, evaluateActionCondition } from '../../utils/global-condition.js';
import { renderLandingPage } from '../landing-page-builder/landing-page-render.js';

const DEFAULTS = Object.freeze({
    flipHeading: 'Your message, from the other side',
    flipIntro: 'This is the message you just wrote, as the person who receives it would see it.',
    flipPageIntro: 'This is the page you built, as the person who follows the link would see it.',
    flipHaulHeading: 'What you walked away with',
    flipGuessHeading: 'The account, from the other side',
    flipGuessIntro: 'One reused password was enough. This is what the owner of that account sees next.',
    flipCallIntro: 'This is your call from the other end of the line. Here is what would have caught it.',
    flipDefenderLine: 'People who fall for messages like this are not stupid. This one was built to look right.',
    flipMontageHeading: 'Where each choice led',
    flipMontageIntro: 'Here is where each of those choices led.',
    flipMontageTagSafe: 'Your call: the safe route',
    flipMontageTagUnsafe: 'Your call: the less safe route',
    flipMontageTagUnplayed: 'Not reached',
    flipMontageTagUnfinished: 'Left unfinished',
    flipNoSend: 'You did not send a message this time, so there is nothing to flip. On to the next step.',
    flipMissed: 'Your attempt did not land this time, so there is nothing to show from the other side. The defence is the same either way. On to the next step.',
    flipMissedHeading: 'Nothing to replay this time',
    // E10 MA4: the page section's heading. Default unchanged; a no-link design (a fake check on the
    // site's own address) overrides it (e.g. "The page you built") so it does not claim a link.
    flipPageHeading: 'The page it links to',
    continue: 'Continue'
});

const SECTION = Object.freeze({ message: 'The message' });

// The landing-page tells a built page stores (07 TELL_IDS) have no library sentence yet.
const PAGE_TELLS = Object.freeze({
    domain: 'The address bar shows a look-alike of the real address.',
    formOrigin: 'The sign-in form sends what you type to a different site.',
    hoverMismatch: 'The link text and where the link really goes are different.',
    padlock: 'The padlock only means the connection is encrypted, not that the site is genuine.',
    brand: 'The logo or name is a close copy of the real one.',
    wording: 'The wording pushes you to act before you think.',
    form: 'The page asks for more than a sign-in needs.'
});

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;
const str = (strings, key) => (strings && typeof strings[key] === 'string' && strings[key]) ? strings[key] : DEFAULTS[key];

/**
 * The first flipDefenderLineByGlobal entry whose global is truthy in `globals` (list order decides),
 * or null. Malformed entries are skipped, and only the map's own keys count (an entry naming
 * "constructor" never matches). "Truthy" is deliberate: a counter or a pretext state object
 * (always an object once a call starts) also matches, so point entries at boolean globals.
 * An entry may carry an optional `heading`, used on the missed path (see renderFlipView).
 * `globals` is read once, at render time; a later global change does not redraw an open flip.
 * Written for ca12 (several endings, each setting its own global).
 */
function globalEntry(strings, globals) {
    const byGlobal = isObj(strings) ? strings.flipDefenderLineByGlobal : null;
    if (!Array.isArray(byGlobal) || !isObj(globals)) return null;
    for (const e of byGlobal) {
        if (isObj(e) && isStr(e.global) && isStr(e.line) && Object.hasOwn(globals, e.global) && globals[e.global]) return e;
    }
    return null;
}

/** The line of the first matching flipDefenderLineByGlobal entry, or null. */
export function globalLine(strings, globals) {
    return globalEntry(strings, globals)?.line ?? null;
}

/**
 * The defender line for the flip (aw2). Precedence: flipDefenderLineNoSpray, flipDefenderLineByHost,
 * flipDefenderLineByGlobal (E5, first truthy global wins), flipDefenderLineByChoice, then the single
 * flipDefenderLine (then DEFAULT). When the learner's chosen pretext (state.sent.templateId)
 * has an entry in strings.flipDefenderLineByChoice, that choice-aware line is shown, so the flip
 * quotes back the lever the learner pulled. The map is keyed by template id, so one episode can
 * carry a line per pretext branch.
 */
export function defenderLine(strings, templateId, noSpray = false, hostId = null, globals = null) {
    if (noSpray === true && isStr(strings?.flipDefenderLineNoSpray)) return strings.flipDefenderLineNoSpray;
    // A fake-check page can follow the host the learner chose (flipDefenderLineByHost[hostId]).
    const byHost = isObj(strings) ? strings.flipDefenderLineByHost : null;
    if (isObj(byHost) && isStr(hostId) && isStr(byHost[hostId])) return byHost[hostId];
    const g = globalLine(strings, globals);
    if (g) return g;
    const byChoice = isObj(strings) ? strings.flipDefenderLineByChoice : null;
    if (isObj(byChoice) && isStr(templateId) && isStr(byChoice[templateId])) return byChoice[templateId];
    return str(strings, 'flipDefenderLine');
}

/** The valid items of a flipAftermath block: an `email` row or a non-email kind, each with an id. */
function aftermathItems(block) {
    if (!isObj(block) || !Array.isArray(block.items)) return [];
    return block.items.filter((it) => isObj(it) && isStr(it.id) && (it.kind === 'email' || isNonEmail(it.kind)));
}

/** The haul rows that show under `globals`: { label, value, next } with plain strings. Entries without a label and value are dropped. */
export function haulRows(haul, globals) {
    if (!Array.isArray(haul)) return [];
    const rows = [];
    for (const e of haul) {
        if (!isObj(e)) continue;
        if (e.condition !== undefined && !(isStr(e.condition) && evaluateActionCondition(e.condition, globals || {}) === true)) continue;
        const label = pickCopyEntry(e.label, globals)?.text;
        const value = pickCopyEntry(e.value, globals)?.text;
        if (!isStr(label) || !isStr(value)) continue;
        const next = pickCopyEntry(e.next, globals)?.text;
        rows.push({ label, value, ...(isStr(next) ? { next } : {}) });
    }
    return rows;
}

/** One sent-items row for an aftermath `email` item: textContent only, no body and no link. */
function aftermathEmailRow(it) {
    const row = el('div', 'aw-aftermath-email');
    const dl = el('dl', 'aw-aftermath-fields');
    // Addresses use the address font, like the flip's own From/To lines.
    const add = (k, v, cls = null) => { if (isStr(v)) dl.append(el('dt', null, k), el('dd', cls, v)); };
    add('Folder', isStr(it.folder) ? it.folder.charAt(0).toUpperCase() + it.folder.slice(1) : 'Sent');
    add('From', it.from, 'aw-aftermath-address');
    add('To', it.to, 'aw-aftermath-address');
    add('Subject', it.subject);
    add('Time', it.time);
    row.appendChild(dl);
    return row;
}

const UNKNOWN_TELL = 'Something about this one did not add up.';

/** The sentence for a tell id: the library's, else the page tells', else a neutral phrase (never the raw id). */
export function tellSentence(id, message) {
    const s = redFlagString(id, message);
    if (s !== id) return s;
    return PAGE_TELLS[id] || UNKNOWN_TELL;
}

/** The montage: the flipBeat first, then the rest in order. Returns the beat ids shown. */
/** The haul block: a heading and one .aw-haul-row per row (label, value, optional next line). textContent only. */
function haulSection(rows, strings) {
    const sec = el('section', 'aw-flip-haul');
    sec.appendChild(el('h3', 'aw-flip-section', str(strings, 'flipHaulHeading')));
    const list = el('dl', 'aw-haul');
    for (const row of rows) {
        const wrap = el('div', 'aw-haul-row');
        wrap.appendChild(el('dt', 'aw-haul-label', row.label));
        wrap.appendChild(el('dd', 'aw-haul-value', row.value));
        if (row.next) wrap.appendChild(el('dd', 'aw-haul-next', row.next));
        list.appendChild(wrap);
    }
    sec.appendChild(list);
    return sec;
}

function renderMontage(root, container, { beats, flipBeat, strings, haul, globals, onContinue }) {
    const list = Array.isArray(beats) ? beats.filter((b) => isObj(b) && isStr(b.id)) : [];
    const head = list.find((b) => b.id === flipBeat);
    const ordered = head ? [head, ...list.filter((b) => b !== head)] : list;
    root.appendChild(el('p', 'aw-lead aw-montage-intro', str(strings, 'flipMontageIntro')));
    // M-B1: the haul comes straight after the intro, above the beat cards, so a learner sees the attacker's take
    // before the sticky Continue however many cards follow. The defender line still closes the page.
    const haulList = haulRows(haul, globals);
    if (haulList.length) root.appendChild(haulSection(haulList, strings));
    const wrap = el('ol', 'aw-montage');
    wrap.setAttribute('aria-label', 'Where each choice led');
    const neutralTags = isStr(strings?.flipMontageTagSafe) && strings.flipMontageTagSafe === strings.flipMontageTagUnsafe;
    for (const b of ordered) {
        const item = el('li', 'aw-montage-beat');
        item.dataset.beat = b.id;
        if (b === head) item.classList.add('aw-montage-headline');
        if (b.taken) item.classList.add('aw-montage-taken');
        // The shown option's safety, so a beat handled well does not read like a mistake. A beat the
        // learner took also carries a words-not-colour tag; a stand-in line (not taken) stays neutral.
        // When both tags read the same ("Your call"), the episode does not judge the route in words,
        // so the card does not judge it in colour either: neutral for every beat, no safe/unsafe cue.
        // An unfinished beat was not a call the learner made, so it is not judged either.
        const unfinished = b.taken && b.unfinished === true;
        if (neutralTags || unfinished) item.classList.add('aw-montage-neutral');
        else item.classList.add(b.safe === true ? 'aw-montage-safe' : 'aw-montage-unsafe');
        // A beat the learner never reached: tagged in words, never as their own call.
        if (b.unplayed === true) {
            item.classList.add('aw-montage-unplayed');
            item.appendChild(el('p', 'aw-montage-tag', str(strings, 'flipMontageTagUnplayed')));
        }
        const takenTag = unfinished ? 'flipMontageTagUnfinished' : b.safe === true ? 'flipMontageTagSafe' : 'flipMontageTagUnsafe';
        if (b.taken) item.appendChild(el('p', 'aw-montage-tag', str(strings, takenTag)));
        if (isStr(b.optionId)) item.dataset.option = b.optionId;
        if (isStr(b.situation)) item.appendChild(el('p', 'aw-montage-situation', b.situation));
        if (isStr(b.line)) item.appendChild(el('p', 'aw-montage-line', b.line));
        wrap.appendChild(item);
    }
    root.appendChild(wrap);
    if (isStr(strings?.flipDefenderLine)) root.appendChild(el('p', 'aw-defender-line', strings.flipDefenderLine));
    const next = el('button', 'aw-button aw-continue', str(strings, 'continue'));
    next.type = 'button';
    next.addEventListener('click', () => { if (typeof onContinue === 'function') onContinue(); });
    // The row is a sticky footer inside the kiosk's scroll area (episode-runner.css), so Continue stays in view.
    const row = el('div', 'aw-continue-row');
    row.appendChild(next);
    root.appendChild(row);
    container.appendChild(root);
    const ids = ordered.map((b) => b.id);
    return {
        destroy() { clearKindTimers(); root.remove(); },
        getState() { return { shown: 'montage', parts: haulList.length ? ['haul', 'montage'] : ['montage'], tells: [], beats: [...ids] }; }
    };
}

export function renderFlipView(container, { message = null, page = null, call = null, aftermath = null, haul = null, guess = false, play = false, noSpray = false, missed = false, landedNoTells = false, templateId = null, globals = null, montage = false, beats = null, flipBeat = null, strings: rawStrings = {}, onContinue } = {}) {
    // CA R5 E2: any copy key may be a conditional array of { condition?, text }; resolve it against the live globals first.
    const strings = resolveCopyStrings(rawStrings, globals);
    const root = el('section', 'aw-flip');
    if (montage === true) {
        const own = isStr(strings?.flipHeading) ? strings.flipHeading : DEFAULTS.flipMontageHeading;
        const h = el('h2', 'aw-heading', own);
        h.tabIndex = -1;
        root.appendChild(h);
        return renderMontage(root, container, { beats, flipBeat, strings, haul, globals, onContinue });
    }
    const hasGuess = guess === true && !missed;
    const hasPlay = play === true;
    const heading = el('h2', 'aw-heading', hasGuess && !isStr(strings?.flipHeading) ? DEFAULTS.flipGuessHeading : str(strings, 'flipHeading'));
    heading.tabIndex = -1;
    root.appendChild(heading);

    let reader = null;
    const parts = [];
    const tells = [];
    const hasMessage = isObj(message);
    const hasPage = isObj(page) && typeof page.url === 'string' && !!page.url;
    const callNotes = isObj(call) && Array.isArray(call.notes) ? call.notes.filter((n) => typeof n === 'string' && n) : [];
    const callLines = isObj(call) && Array.isArray(call.transcript) ? call.transcript.filter(isObj) : [];
    const hasCall = callNotes.length > 0 || callLines.length > 0;
    const both = hasMessage && hasPage;
    const movedToPage = [];

    const tellList = (ids, msg, label) => {
        const list = el('ul', 'aw-tells');
        list.setAttribute('aria-label', label);
        for (const id of ids) {
            const sentence = tellSentence(id, msg);
            tells.push(sentence);
            const li = el('li', 'aw-tell', sentence);
            li.dataset.flag = id;
            list.appendChild(li);
        }
        if (ids.length) root.appendChild(list);
    };

    // ENG-02: a landed password guess has nothing to replay; it leads straight into the aftermath below.
    if (hasGuess) {
        parts.push('guess');
        root.appendChild(el('p', 'aw-lead', noSpray === true && isStr(strings?.flipGuessIntroNoSpray) ? strings.flipGuessIntroNoSpray : str(strings, 'flipGuessIntro')));
    }

    // caepfix: a play stage has nothing to replay; its lead is the landed or missed line, and the
    // aftermath below follows only when it landed.
    if (hasPlay) {
        const flipPlay = isObj(strings?.flipPlay) ? strings.flipPlay : {};
        const line = missed ? flipPlay.missed : flipPlay.landed;
        parts.push(missed ? 'playMissed' : 'play');
        if (isStr(line)) root.appendChild(el('p', `aw-lead aw-play${missed ? ' aw-missed' : ''}`, line));
    }

    if (hasMessage) {
        parts.push('message');
        if (both) root.appendChild(el('h3', 'aw-flip-section', SECTION.message));
        root.appendChild(el('p', 'aw-lead', str(strings, 'flipIntro')));
        const readerHost = el('div', 'aw-flip-reader');
        root.appendChild(readerHost);
        reader = new MailReader(readerHost, { influence: false, noDetails: true, noBack: true, emptyText: '' });
        reader.setMessages([message], 'inbox');
        if (message.id) reader.select(message.id);
        const all = [...new Set(Array.isArray(message.truth?.flags) ? message.truth.flags : [])];
        // With a page as well, the page's own tells (the look-alike address, where the form
        // posts) are listed under the page; the link's hover mismatch stays with the message.
        const onPage = (id) => both && id in PAGE_TELLS && id !== 'hoverMismatch';
        movedToPage.push(...all.filter(onPage));
        tellList(all.filter((id) => !onPage(id)), message, 'What gave it away');
    }

    if (hasPage) {
        parts.push('page');
        if (both) root.appendChild(el('h3', 'aw-flip-section', str(strings, 'flipPageHeading')));
        root.appendChild(el('p', 'aw-lead', isObj(strings?.flipPageIntroByHost) && isStr(strings.flipPageIntroByHost[page.hostId]) ? strings.flipPageIntroByHost[page.hostId] : str(strings, 'flipPageIntro')));
        const note = el('p', 'aw-flip-note');
        note.setAttribute('aria-live', 'polite');
        const rec = {
            id: 'flip_page', kind: 'page',
            page: {
                url: page.url, padlock: page.padlock === true,
                heading: typeof page.heading === 'string' ? page.heading : '',
                fields: Array.isArray(page.fields) ? page.fields.filter((f) => typeof f === 'string') : [],
                button: typeof page.button === 'string' ? page.button : 'Sign in'
            }
        };
        // A page that carries its definition and the learner's choices is drawn with the
        // builder's own renderer, so the flip shows the page that was built and scored: the same
        // logo, wording and button face (P4-1). Without them, the triage page card stands in.
        let surface = null;
        if (isObj(page.pageDef) && isObj(page.choices)) {
            try {
                const drawn = renderLandingPage({ pageDef: page.pageDef, choices: page.choices, mode: 'build', doc: root.ownerDocument });
                if (drawn && !drawn.blocked) { surface = drawn.root; surface.classList.add('aw-flip-built'); }
            } catch (e) { surface = null; }
        }
        if (!surface) {
            surface = renderKindSurface(rec, {
                showNote: (t) => { note.textContent = t; },
                showLink: (t) => { note.textContent = t; },
                bodyNode: () => el('div')
            });
        }
        const host = el('div', 'aw-flip-page');
        if (surface) host.appendChild(surface);
        root.append(host, note);
        const ids = [...new Set([...(Array.isArray(page.tells) ? page.tells.filter((t) => typeof t === 'string') : []), ...movedToPage])];
        tellList(ids, null, 'What gives the page away');
    }

    if (hasCall) {
        parts.push('call');
        root.appendChild(el('p', 'aw-lead', str(strings, 'flipCallIntro')));
        if (callLines.length) {
            const surface = renderKindSurface({
                id: 'flip_call', kind: 'call',
                callerId: typeof call.callerId === 'string' && call.callerId ? call.callerId : 'Caller',
                claims: Array.isArray(call.claims) ? call.claims.filter(isObj) : [],
                transcript: callLines
            }, { showNote() {}, showLink() {}, bodyNode: () => el('div') });
            const host = el('div', 'aw-flip-call');
            if (surface) host.appendChild(surface);
            root.appendChild(host);
        }
        if (callNotes.length) {
            const list = el('ul', 'aw-tells aw-call-notes');
            list.setAttribute('aria-label', 'What would have caught it');
            for (const n of callNotes) {
                tells.push(n);
                list.appendChild(el('li', 'aw-tell', n));
            }
            root.appendChild(list);
        }
    }

    // The attacker's haul, after the replay and before the victim's seat.
    const haulList = (hasMessage || hasPage || hasGuess || hasPlay || hasCall) && !missed && !landedNoTells ? haulRows(haul, globals) : [];
    if (haulList.length) {
        parts.push('haul');
        root.appendChild(haulSection(haulList, strings));
    }

    // ENG-01: the victim's seat, after the replay and before the defender line. Only with
    // something replayed from a landed attack (a missed or no-send flip never reaches it).
    const aftermathList = (hasMessage || hasPage || hasGuess || hasPlay) && !missed && !landedNoTells ? aftermathItems(aftermath) : [];
    if (aftermathList.length) {
        parts.push('aftermath');
        const sec = el('section', 'aw-flip-aftermath');
        if (isStr(aftermath.heading)) sec.appendChild(el('h3', 'aw-flip-section', aftermath.heading));
        if (isStr(aftermath.intro)) sec.appendChild(el('p', 'aw-lead', aftermath.intro));
        if (isStr(aftermath.victimName)) sec.dataset.victim = aftermath.victimName;
        for (const it of aftermathList) {
            const item = el('div', 'aw-aftermath-item');
            item.dataset.id = it.id;
            item.dataset.kind = it.kind;
            const note = el('p', 'aw-aftermath-note');
            const setNote = (t) => { note.textContent = t; };
            if (it.kind === 'email') {
                item.appendChild(aftermathEmailRow(it));
            } else {
                // The item's own body is drawn (an sms bubble was empty), and a sender label falls back
                // to the item's subject so the heading never reads "Unknown sender".
                const rec = !it.from && !it.sender && isStr(it.subject) ? { ...it, sender: it.subject } : it;
                const bodyNode = (r) => { const d = el('div'); if (isStr(r?.body)) d.textContent = r.body; return d; };
                const surface = renderKindSurface(rec, { showNote: setNote, showLink: setNote, bodyNode });
                if (surface) item.appendChild(surface);
            }
            if (isStr(it.note)) { note.textContent = it.note; item.appendChild(note); }
            sec.appendChild(item);
        }
        if (isStr(aftermath.line)) sec.appendChild(el('p', 'aw-aftermath-line', aftermath.line));
        root.appendChild(sec);
    }

    if (hasPlay) {
        // No defender line: it speaks of a message or page the learner made.
    } else if (parts.length) {
        root.appendChild(el('p', 'aw-defender-line', defenderLine(strings, templateId, hasGuess && noSpray, hasPage ? page.hostId : null, globals)));
    } else if (missed || landedNoTells) {
        const landed = !missed && landedNoTells;
        parts.push(landed ? 'landedNoTells' : 'missed');
        // E5: a global-chosen line replaces the generic missed text (a call flip with walked_away or
        // reported has no call to replay, but the world still recorded what happened).
        const byG = globalEntry(strings, globals);
        heading.textContent = byG && isStr(byG.heading) ? byG.heading : str(strings, 'flipMissedHeading');
        if (byG) {
            root.appendChild(el('p', `aw-defender-line${landed ? ' aw-landed-no-tells' : ''}`, byG.line));
        } else {
            const line = landed && isStr(strings?.flipLandedNoTells) ? strings.flipLandedNoTells : str(strings, 'flipMissed');
            root.appendChild(el('p', `aw-lead aw-missed${landed ? ' aw-landed-no-tells' : ''}`, line));
        }
    } else {
        parts.push('noSend');
        root.appendChild(el('p', 'aw-lead aw-no-send', str(strings, 'flipNoSend')));
    }

    const next = el('button', 'aw-button aw-continue', str(strings, 'continue'));
    next.type = 'button';
    next.addEventListener('click', () => { if (typeof onContinue === 'function') onContinue(); });
    // The row is a sticky footer inside the kiosk's scroll area (episode-runner.css), so Continue stays in view.
    const row = el('div', 'aw-continue-row');
    row.appendChild(next);
    root.appendChild(row);
    container.appendChild(root);

    return {
        destroy() { clearKindTimers(); reader?.destroy?.(); root.remove(); },
        getState() { return { shown: parts[0], parts: [...parts], tells: [...tells], ...(haulList.length ? { haul: haulList.length } : {}) }; }
    };
}
