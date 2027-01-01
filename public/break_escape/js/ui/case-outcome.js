/**
 * "How you did": the list of suspects and the score at the end of a topic-clue case.
 *
 * The server (GET /games/:id/case_outcome) knows who was in the Order and answers only once the
 * run has concluded. This module asks only when an ending is on screen (once early, as the
 * concluded credits are built, and kept for EXIT MISSION), and keeps the answer in no global. With no list (not concluded, refused, request failed twice) the ending is left as
 * it was: no error, no empty box.
 *
 * Exposed as window.caseOutcome for the success screen, the end screen and the credits, so none
 * of them has to import it.
 */
import { attachMoreBelowCue } from '../utils/scroll-cue.js';
import { displayDashes } from '../utils/display-dashes.js';
import { applyHeadshotBox, headshotSourceFor, npcRecordFor, SILHOUETTE_URL } from '../utils/npc-headshot.js';
import { scoreLabel } from '../music/conclude-mission.js';
import { evaluateGlobalCondition } from '../utils/global-condition.js';

export const HEADING = 'How you did';
const RETRY_MS = 1000;
const TIMEOUT_MS = 6000;   // a request that never answers must not hold the way out

/** True for a topic-clue case: only its case view carries the `heard` list. */
export function wanted() {
    const kase = window.deductionRuntime?.case || window.gameState?.deductionCase;
    return Array.isArray(kase?.heard);
}

/** The answer with its rows, or null. One retry after a failure or `available: false`. */
export async function fetchOutcome(deps = {}) {
    const get = deps.get || ((url) => window.ApiClient.get(url, { signal: globalThis.AbortSignal?.timeout?.(TIMEOUT_MS) }));
    const retryMs = deps.retryMs ?? RETRY_MS;
    for (let attempt = 0; attempt < 2; attempt++) {
        if (attempt) await new Promise((r) => setTimeout(r, retryMs));
        try {
            const data = await get('/case_outcome');
            if (data?.available === true && Array.isArray(data.rows) && data.rows.length) return data;
        } catch (e) { /* the ending stands without the list */ }
    }
    return null;
}

// Pixel marks on a 7x7 grid, drawn at x2; the word beside each says the same.
const MARKS = {
    right: { word: 'Right', path: 'M0 3h1v1h1v1h1V4h1V3h1V2h1V1h1v2H6v1H5v1H4v1H3v1H2V6H1V5H0z' },
    missed: { word: 'Missed', path: 'M0 0h2v1h1v1h1V1h1V0h2v2H6v1H5v1h1v1h1v2H5V6H4V5H3v1H2v1H0V5h1V4h1V3H1V2H0z' },
    wrong: { word: 'Wrong', path: 'M0 0h2v1h1v1h1V1h1V0h2v2H6v1H5v1h1v1h1v2H5V6H4V5H3v1H2v1H0V5h1V4h1V3H1V2H0z' },
    unpaid: { word: 'No points', path: 'M0 2h7v3H0z' }
};

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = displayDashes(String(text));
    return node;
}

const AIM_WORDS = { right: 'Done', missed: 'Not done' };

function markEl(mark, words = {}) {
    const key = MARKS[mark] ? mark : 'missed';
    const box = el('span', `co-mark co-mark-${key}`);
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    for (const [k, v] of Object.entries({ viewBox: '0 0 7 7', width: '14', height: '14', 'shape-rendering': 'crispEdges', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', MARKS[key].path);
    path.setAttribute('fill', 'currentColor');
    svg.appendChild(path);
    box.append(svg, el('span', null, words[key] || MARKS[key].word));
    return box;
}

function personOf(id) {
    const people = window.gameScenario?.social?.people;
    const person = (Array.isArray(people) ? people : []).find((p) => p && p.id === id) || {};
    const record = npcRecordFor({ npcId: person.npcId || person.npc || id });
    return { name: person.name || record?.displayName || id, record: record || person.face || null };
}

function faceEl(record) {
    const box = el('span', 'co-face');
    box.setAttribute('aria-hidden', 'true');
    const silhouette = () => { box.hidden = false; box.style.backgroundImage = `url("${SILHOUETTE_URL}")`; };
    if (record) applyHeadshotBox(box, headshotSourceFor({}, record), { scaled: true, onResult: (r) => { if (!r) silhouette(); } });
    else silhouette();
    return box;
}

// The server sends points only on a row that earned them, and none when a host owns scoring.
function addPoints(li, row) {
    if (Number.isFinite(row.points) && window.breakEscapeConfig?.showEndScore !== false) li.appendChild(el('span', 'co-points', `+${row.points}`));
}

/**
 * @param {object} data  the server's answer
 * @param {object} [opts] { heading: false when the screen's title already says it; showScore: false
 *                          when the ending has already shown the score }
 */
export function buildPanel(data, { heading = true, showScore = true } = {}) {
    const panel = el('section', 'case-outcome');
    panel.setAttribute('aria-label', HEADING);
    if (heading) panel.appendChild(el('h2', 'co-heading', HEADING));
    // score is null when a host owns scoring; "showEndScore": false hides the figure everywhere
    if (showScore && Number.isFinite(data.score) && window.breakEscapeConfig?.showEndScore !== false) {
        panel.appendChild(el('p', 'co-score', scoreLabel(data.score)));
    }
    const list = el('ul', 'co-list');
    for (const row of data.rows) {
        const { name, record } = personOf(row.id);
        const li = el('li', 'co-row');
        const text = el('div', 'co-text');
        text.append(el('span', 'co-name', name), markEl(row.mark), el('span', 'co-reason', row.reason || ''));
        li.append(faceEl(record), text);
        addPoints(li, row);
        list.appendChild(li);
    }
    for (const aim of Array.isArray(data.aims) ? data.aims : []) {
        const li = el('li', 'co-row co-aim');
        const text = el('div', 'co-text');
        text.append(el('span', 'co-name', aim.title), markEl(aim.mark, AIM_WORDS));
        if (aim.reason) text.appendChild(el('span', 'co-reason', aim.reason));
        li.appendChild(text);
        addPoints(li, aim);
        list.appendChild(li);
    }
    panel.appendChild(list);
    return panel;
}

// The screens set their sizes inline, so the phone rules need !important.
const CSS = `
.case-outcome { display:flex; flex-direction:column; align-items:center; gap:10px; width:min(680px, 100%); min-height:0; flex:0 1 auto; font-family:"VT323",monospace; color:#dddddd; }
.case-outcome .co-heading, .case-outcome .co-score { margin:0; font-family:"Press Start 2P",monospace; font-weight:normal; line-height:1.6; text-align:center; flex:none; }
.case-outcome .co-heading { font-size:16px; color:#ffffff; }
.case-outcome .co-score { font-size:14px; color:#ffd24a; }
.case-outcome .co-list { list-style:none; margin:0; padding:0; width:100%; min-height:0; flex:0 1 auto; overflow-y:auto; box-sizing:border-box; border:2px solid #555555; background:#111111; }
.case-outcome .co-row { display:flex; gap:12px; align-items:center; padding:6px 10px; border-bottom:2px solid #333333; text-align:left; }
.case-outcome .co-row:last-of-type { border-bottom:0; }
.case-outcome .co-face { flex:none; width:64px; height:64px; border:2px solid #888888; background-color:#c9b993; background-size:64px 64px; background-repeat:no-repeat; image-rendering:pixelated; }
.case-outcome .co-points { flex:none; margin-left:auto; font-size:22px; color:#ffd24a; }
.case-outcome .co-text { display:flex; flex-wrap:wrap; align-items:center; column-gap:12px; row-gap:2px; min-width:0; }
.case-outcome .co-name { font-size:22px; line-height:22px; color:#ffffff; }
.case-outcome .co-mark { display:inline-flex; align-items:center; gap:6px; font-size:20px; line-height:20px; padding:2px 6px; border:2px solid currentColor; white-space:nowrap; }
.case-outcome .co-mark-right { color:#22ff88; }
.case-outcome .co-mark-missed, .case-outcome .co-mark-wrong { color:#ff6b6b; }
.case-outcome .co-mark-unpaid { color:#ffd24a; }
.case-outcome .co-reason { flex-basis:100%; font-size:20px; line-height:22px; }
/* Toasts sit under the end screen and show faintly through it, behind the heading */
body:has(.case-outcome) #notification-container { visibility:hidden; }
.has-outcome { gap:12px !important; }
.has-outcome > h1, .has-outcome > p, .has-outcome > button, .has-outcome > div:not(.case-outcome) { flex:none; }
@media (max-height:900px) { /* five people and two aims fit without scrolling */
  .case-outcome .co-face { width:32px; height:32px; background-size:32px 32px; }
  .case-outcome .co-row { padding:4px 10px; }
}
@media (max-width:600px), (max-height:500px) {
  .has-outcome { gap:6px !important; padding:8px !important; }
  .has-outcome > h1 { font-size:14px !important; }
  .has-outcome > p { font-size:16px !important; line-height:1.2 !important; }
  .has-outcome > button, .has-outcome > div:not(.case-outcome) > button { padding:8px 16px !important; font-size:11px !important; margin-top:0 !important; }
  .has-outcome > div:not(.case-outcome) { margin-top:0 !important; }
  .case-outcome { gap:4px; }
  .case-outcome .co-heading { font-size:11px; }
  .case-outcome .co-score { font-size:11px; }
  .case-outcome .co-row { gap:8px; padding:4px 6px; }
  .case-outcome .co-face { width:32px; height:32px; background-size:32px 32px; }
  .case-outcome .co-name, .case-outcome .co-mark, .case-outcome .co-reason, .case-outcome .co-points { font-size:18px; line-height:18px; }
}
`;

function ensureStyle() {
    if (document.getElementById('case-outcome-style')) return;
    const style = el('style');
    style.id = 'case-outcome-style';
    style.textContent = CSS;
    document.head.appendChild(style);
}

/** Put a fetched list on an ending screen, above `before` (its way out). */
export function place(overlay, before, data, opts = {}) {
    if (!overlay.isConnected || overlay.querySelector('.case-outcome')) return;
    ensureStyle();
    const panel = buildPanel(data, opts);
    overlay.classList.add('has-outcome');
    overlay.insertBefore(panel, before);
    attachMoreBelowCue(panel.querySelector('.co-list'), { anySize: true, document });
}

/** An ending is on screen: fetch the list and add it, or leave the screen as it is. */
export async function mount(overlay, before, deps = {}) {
    if (!wanted()) return;
    const data = await fetchOutcome(deps);
    if (data) place(overlay, before, data);
}

// The credits' own request, kept with its game's id: resolves to the answer, or null
let early = null;
let earlyGame;
const gameId = () => window.breakEscapeConfig?.gameId;
const earlyRequest = () => (earlyGame === gameId() ? early : null);

/**
 * The credits of a concluded mission have been built: ask for the list now, without holding them.
 * With rows, the counts line under the score is marked `omit`, and the visualiser leaves it out
 * unless it is already on screen.
 */
export function askEarly(lines, deps = {}) {
    if (!wanted()) return;
    if (!earlyRequest()) {
        early = fetchOutcome(deps);
        earlyGame = gameId();
    }
    early.then((data) => { if (data) for (const line of lines || []) if (line?.counts) line.omit = true; });
}

let leaving = false;

/**
 * The way out of the credits: the list on its own screen first, with one button that leaves (and
 * the endChoices buttons when the scenario has them). With neither, leave at once. `showScore` false when the credits carried the score line.
 */
export async function leaveAfterCredits({ showScore = true, leave, deps = {} }) {
    if (leaving) return;
    leaving = true;
    try {
        // endChoices (ui/end-choices.js): Play again / Next mission join the screen's buttons, asked at the same time
        const ec = window.endChoices;
        const choicesAsked = ec?.wanted?.() ? ec.fetchChoices(deps.endChoices) : null;
        const asked = earlyRequest();   // its answer stands, even none: asking again only holds EXIT
        let data = asked ? await asked : null;
        if (!asked && (wanted() || !choicesAsked)) {
            // With the choices on, the list is given up on too: the way out must not wait on it
            const list = fetchOutcome(deps);
            data = choicesAsked ? await ec.withLimit(list, deps.endChoices?.timeoutMs).catch(() => null) : await list;
        }
        // One limit over the whole ask (save, conclusion, both tries): the screen and its way out come up
        let choices = choicesAsked ? await ec.withLimit(choicesAsked, deps.endChoices?.timeoutMs).catch(() => ({ failed: true })) : null;
        if (choicesAsked && (!choices || choices.failed) && ec.unsaved?.()) choices = { unsaved: true };
        const fill = (overlay, before) => {
            if (data) place(overlay, before, data, { heading: false, showScore });
            // Choices that did not load ({ failed }) still leave this screen, its Return to missions checking the connection
            if (choices) ec.place(overlay, before, choices, { endChoices: deps.endChoices });
        };
        if ((!data && !choices) || !window.showOutcomeScreen?.(data ? HEADING : ec.CLOSED_HEADING, fill)) leave();
    } finally {
        leaving = false;
    }
}

/** conclusionScreen.bodyVariants: the body of the first whose condition holds now, or null. */
export function conclusionBody(screen) {
    const globals = window.gameState?.globalVariables || {};
    const hit = (Array.isArray(screen?.bodyVariants) ? screen.bodyVariants : [])
        .find((v) => v && evaluateGlobalCondition(v.condition, globals));
    return typeof hit?.body === 'string' ? hit.body : null;
}

if (typeof window !== 'undefined') window.conclusionBody = conclusionBody;
if (typeof window !== 'undefined') window.caseOutcome = { wanted, mount, askEarly, leaveAfterCredits };
