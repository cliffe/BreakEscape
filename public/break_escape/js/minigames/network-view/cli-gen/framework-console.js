/**
 * FRAMEWORK GENERATOR (Ops S6 unit 11, hack redesign slice D)
 * ===========================================================
 * What the Terminal's framework console prints: the banner, `search`, `info`, `show options`,
 * `sessions`, the prompt mark, and the lines for a confirm (`check`) and a use (`run`). Display
 * text for a simulation, built from what the server already sent. Pure: no DOM, storage, clock
 * or random source. A line is an array of spans `{ text, cls? }`; `cls` is one of prompt, head,
 * ok, bad, note.
 *
 * A module is a held attack aimed at a listed finding (terminal-grammar.js `modulesOf`). Nothing
 * printed before an attack runs says whether it fits: `check` lines name only the finding, and an
 * attack's last "running" line prints only once it has worked.
 */
import {
    findFinding, rowServices, severityWord, falseReason, findingNeeds, needLine,
    isFixed, FIXED_TEXT, statusWord, sessionWho, accessTag, useResultText, refusalLine
} from '../ops-model.js';
import { REQUEST_FAILED_TEXT, HOST_LOCKED_LABEL } from '../view-texts.js';
import { modulesOf, moduleOf, moduleOptions, moduleValues, sessionRows } from '../terminal-grammar.js';
import { hostTarget, sessionShown } from './defaults.js';
import { serviceKind, noUsualFit } from '../attack-fit.js';
import { DEFENCE_LABEL, SUCCESS_NEXT, tryNextText, NO_ATTACK_FITS_TEXT } from '../attack-words.js';
import { realismFor, fill as fillRealism } from '../realism/index.js';
import FAILURES from '../realism/failures.js';

export const id = 'framework-console';

const BANNER_TEXT = 'Metasploit Framework console';
const BANNER_HINT = "Type help for the console's commands.";
const SELECT_FIRST_TEXT = 'Select a module first: use <module>';
const NO_MODULES_TEXT = 'No modules match.';
const NO_SESSIONS_TEXT = 'No sessions held.';
const REFERENCES_TEXT = 'References:';
const CHECK_YES_TEXT = 'Yes';
const CHECK_NOTE_TEXT = 'The check tests the finding, not the attack.';

const SEARCH_HEAD = ['#', 'Name', 'Disclosure Date', 'Rank', 'Check', 'Description'];
const OPTIONS_HEAD = ['Name', 'Current Setting', 'Required', 'Description'];
const SESSIONS_HEAD = ['Id', 'Host', 'Account', 'Access'];
const INFO_LABELS = Object.freeze({
    module: 'Module: ', name: 'Name: ', rank: 'Rank: ', disclosed: 'Disclosed: ', check: 'Check: ',
    description: 'Description: ', target: 'Target: ', port: 'Port: ', finding: 'Finding: ', status: 'Status: ',
    risk: 'Risk: ', because: 'Because: '
});

/** Every fixed string this generator can print. Strings with a `<...>` part are patterns. */
export const TEMPLATES = Object.freeze([
    BANNER_TEXT, BANNER_HINT, SELECT_FIRST_TEXT, NO_MODULES_TEXT, NO_SESSIONS_TEXT, REFERENCES_TEXT, CHECK_YES_TEXT,
    CHECK_NOTE_TEXT, DEFENCE_LABEL, NO_ATTACK_FITS_TEXT, ...SEARCH_HEAD, ...OPTIONS_HEAD, ...SESSIONS_HEAD, ...Object.values(INFO_LABELS),
    '<description> (<alias>)', '<host id> (<address>)',
    '[*] <host>:<port> - Checking whether <alias> is real',
    '[+] <host>:<port> - <alias> is real.', '[-] <host>:<port> - <alias> is not real. <reason>',
    'Type open <host> to look around.', 'Type sessions -i <n> (or open <host>) to look around.',
    '[*] <host>:<port> - Running <module>', 'the attack',
    'msf >', 'msf (<module>) >', '$'
]);

const span = (text, cls) => (cls ? { text: String(text), cls } : { text: String(text) });
const lineOf = (...spans) => spans.filter(s => s !== null);
const note = (text) => [span(text, 'note')];
const str = (v) => String(v ?? '');
const labelled = (key, value) => lineOf(span(INFO_LABELS[key], 'head'), span(str(value)));

/** A machine's one name in every console line: `PRN-01 (10.20.0.12)`, or its id alone. */
export function hostName(row) {
    const address = typeof row?.address === 'string' && row.address !== '' ? row.address : '';
    return address && address !== row?.id ? `${str(row?.id)} (${address})` : str(row?.id);
}

/** The modules of a view, in the one order and numbering `use <number>` also uses (terminal-grammar.js `modulesOf`), with `host` (address) and `port`. */
export function moduleList(view) {
    return modulesOf(view).map(m => ({ ...m, host: hostTarget(m.row), port: m.service?.port ?? null }));
}

/** The module for a finding (id or alias) and an attack id, or the finding's first module with no attack id; else null. */
export function moduleFor(view, findingId, attackId = null) {
    const hit = findFinding(view, findingId);
    if (!hit) return null;
    return moduleList(view).find(m => m.findingId === hit.finding.id && (attackId === null || m.attackId === attackId)) || null;
}

/**
 * What a confirm or use offer is aimed at: `{ m, row, finding, service, entry, values }`. `m` is the module (null when the
 * attack makes none, e.g. one that does not suit the service, typed with the game verb); the rest come from the view.
 */
function aimOf(offer, view, mode = null) {
    const fid = offer?.ids?.findingId ?? null;
    const hit = fid ? findFinding(view, fid) : null;
    if (!hit) return null;
    const attackId = offer?.action === 'use' ? (offer.ids?.techniqueId ?? null) : null;
    const m = attackId ? moduleFor(view, fid, attackId) : moduleFor(view, fid);
    const service = m?.service || (Array.isArray(hit.row.services) ? hit.row.services.find(s => s && s.name === hit.finding.service) : null)
        || rowServices(hit.row).find(s => s.name === hit.finding.service) || { name: hit.finding.service };
    const user = typeof mode?.opts?.USERNAME === 'string' ? mode.opts.USERNAME : null;
    const values = m ? moduleValues(m, user)
        : { host: hostTarget(hit.row), port: service.port, product: service.product, version: service.version, kind: serviceKind(service, hit.row), user };
    return { m, row: hit.row, finding: hit.finding, service, entry: attackId ? realismFor(attackId) : null, values };
}

/** A machine's one name through a run: the name the shared result sentence uses, else `hostName`. */
const runName = (row) => (typeof row?.name === 'string' && row.name !== '' ? row.name : hostName(row));
const target = (aim) => `${runName(aim.row)}:${aim.values.port ?? ''}`;

/** A table as lines: a head line and one line per row, a span per cell, one span per cell with its width `w`. */
function table(head, rows) {
    const widths = head.map((h, i) => Math.max(h.length, ...rows.map(r => str(r[i]).length)));
    const cells = (r, cls) => r.map((c, i) => (i === r.length - 1
        ? span(str(c), cls) : { ...span(`${str(c)} `, cls), w: Math.min(80, widths[i] + 2) }));
    return [cells(head, 'head'), ...rows.map(r => cells(r))];
}

export function banner() {
    return [[span(BANNER_TEXT, 'head')], note(BANNER_HINT)];
}

/** `search [word]`: `# Name Disclosure Date Rank Check Description`, matching path, title, alias, host or product; not advisory ids, which are references only. */
export function search(view, word = '') {
    const w = str(word).trim().toLowerCase();
    const hits = moduleList(view).filter(m => !w || [
        m.module, m.title, m.alias, m.row.id, m.row.address, m.service?.product, m.service?.name
    ].some(v => str(v).toLowerCase().includes(w)));
    if (!hits.length) return [note(NO_MODULES_TEXT)];
    return table(SEARCH_HEAD, hits.map(m => [m.number, m.module, m.disclosure, m.rank, CHECK_YES_TEXT, `${m.title} (${m.alias})`]));
}

/** The selected module of a mode (finding id and attack id), with `host` and `port`. */
function selected(view, mode) {
    const m = moduleOf(view, mode);
    return m ? { ...m, host: hostTarget(m.row), port: m.service?.port ?? null } : null;
}

export function info(view, mode) {
    const m = selected(view, mode);
    if (!m) return [note(SELECT_FIRST_TEXT)];
    const f = m.finding;
    const lines = [
        labelled('module', m.module),
        labelled('name', m.title),
        labelled('rank', m.rank),
        ...(m.disclosure ? [labelled('disclosed', m.disclosure)] : []),
        labelled('check', CHECK_YES_TEXT)
    ];
    if (m.attack?.summary) lines.push(labelled('description', m.attack.summary));
    if (m.attack?.defence) lines.push(lineOf(span(`${DEFENCE_LABEL} `, 'head'), span(m.attack.defence)));
    if (m.advisory) lines.push([span(REFERENCES_TEXT, 'head')], [span(`  ${m.advisory}`)]);
    lines.push(
        labelled('target', hostName(m.row)),
        labelled('port', m.port ?? ''),
        labelled('finding', f.alias),
        labelled('status', statusWord(f.status)),
        ...(f.severity ? [labelled('risk', severityWord(f.severity))] : [])
    );
    const why = falseReason(f);
    if (why) lines.push(labelled('because', why));
    // Every held attack makes a module where none is a usual fit for the service: say so, as the Panels do
    if (noUsualFit(view, m.row, f)) lines.push(note(NO_ATTACK_FITS_TEXT));
    return lines;
}

export function showOptions(view, mode) {
    const m = selected(view, mode);
    if (!m) return [note(SELECT_FIRST_TEXT)];
    return table(OPTIONS_HEAD, moduleOptions(m, mode).map(o => [o.name, o.value, o.required, o.description]));
}

/** `sessions`: `Id Host Account Access`, numbered as `set SESSION` and `sessions -i` read them (terminal-grammar.js `sessionRows`). */
export function sessions(view) {
    const rows = sessionRows(view).map((row, i) => {
        // Panels name the account only on an open row; a locked one shows the badge
        const open = sessionShown(row) === 'open';
        return [i + 1, hostName(row), open ? sessionWho(row.session) : HOST_LOCKED_LABEL, open ? accessTag(row.session) : ''];
    });
    if (!rows.length) return [note(NO_SESSIONS_TEXT)];
    return table(SESSIONS_HEAD, rows);
}

/** The prompt mark for a mode: `$`, `msf >` or `msf (<module path>) >`. */
export function promptMark(mode, view) {
    if (mode?.prompt !== 'msf') return '$';
    const m = moduleOf(view, mode);
    return m ? `msf (${m.module}) >` : 'msf >';
}

/** The running lines of an attack, filled: all but the last before it runs, the last once it has worked. */
function runningLines(aim) {
    return (aim?.entry?.running || []).map(l => fillRealism(l, { ...aim.values, host: runName(aim.row) }));
}

const bracketed = (text, fallback = 'note') => {
    const m = /^\[([*+-])\]\s?(.*)$/.exec(text);
    if (!m) return [span(text)];
    const cls = { '*': 'note', '+': 'ok', '-': 'bad' }[m[1]] || fallback;
    return lineOf(span(`[${m[1]}]`, cls), span(` ${m[2]}`));
};

export function started(offer, view, mode = null) {
    const aim = aimOf(offer, view, mode);
    if (!aim) return [];
    if (offer.action === 'confirm') {
        return [lineOf(span('[*]', 'note'), span(` ${target(aim)} - Checking whether ${str(aim.finding.alias)} is real`))];
    }
    if (offer.action === 'use') {
        // An attack with no realism entry still says it is running
        if (!aim.entry) return [bracketed(`[*] ${target(aim)} - Running ${aim.m?.module || 'the attack'}`)];
        return runningLines(aim).slice(0, -1).map(l => bracketed(l));
    }
    return [];
}

function confirmResult(offer, answer, view) {
    const aim = aimOf(offer, view);
    const f = answer.finding && typeof answer.finding === 'object' ? answer.finding : aim?.finding;
    if (!aim || !f || (f.status !== 'confirmed' && f.status !== 'false')) return [note(REQUEST_FAILED_TEXT)];
    const alias = str(f.alias ?? aim.finding.alias);
    if (f.status === 'false') {
        const why = falseReason(f);
        const lines = [lineOf(span('[-]', 'bad'), span(` ${target(aim)} - ${alias} is not real.${why ? ` ${why}` : ''}`))];
        const next = tryNextText('false_positive');
        if (next) lines.push(note(next));
        return lines;
    }
    const lines = [lineOf(span('[+]', 'ok'), span(` ${target(aim)} - ${alias} is real.`)), note(CHECK_NOTE_TEXT)];
    for (const need of findingNeeds(f)) lines.push([span(`  ${needLine(need)}`, need.met ? 'ok' : 'bad')]);
    if (isFixed(f)) lines.push([span(`  ${FIXED_TEXT}`, 'note')]);
    return lines;
}

/** The session number a new session on `row` gets: its place in `sessions` (the next free one when not listed yet). */
function sessionNumber(view, row) {
    const list = sessionRows(view, row?.id ?? null);
    const at = row ? list.findIndex(r => r.id === row.id) : -1;
    return at >= 0 ? at + 1 : list.length + 1;
}

function useSuccess(offer, answer, view, mode) {
    const aim = aimOf(offer, view, mode);
    const sentence = useResultText(answer, view, aim ? aim.row.id : null);
    const tag = answer.grant === 'session' && answer.session && typeof answer.session === 'object' ? accessTag(answer.session) : '';
    const last = lineOf(span('[+]', 'ok'), span(` ${sentence}`), tag ? span(` ${tag}`, 'ok') : null);
    // A repeat reads the same sentence: nothing new ran
    if (!aim || answer.already === true) return [last];
    const values = { ...aim.values, session: String(sessionNumber(view, aim.row)) };
    const user = answer.session && typeof answer.session === 'object' ? (answer.session.username || '') : '';
    // The account the attack signed in as (USERNAME) stays the one named; an attack with none names the one it got
    if (user && !values.user) values.user = user;
    const running = runningLines({ ...aim, values });
    const success = (aim.entry?.success?.[answer.grant] || []).map(l => fillRealism(l, { ...values, host: runName(aim.row) }));
    const lines = [...running.slice(-1), ...success].map(l => bracketed(l));
    lines.push(last);
    const next = Object.prototype.hasOwnProperty.call(SUCCESS_NEXT, answer.grant) ? SUCCESS_NEXT[answer.grant] : '';
    // Name the command that works on the session just opened, not a general "open it"
    if (answer.grant === 'session') lines.push(note(openLine(aim.row.id, values.session, mode)));
    else if (next) lines.push(note(next));
    return lines;
}

/** The line after a session opens: `open <host>` works at either prompt, `sessions -i <n>` in the framework console. */
function openLine(host, number, mode) {
    return mode?.prompt === 'msf'
        ? `Type sessions -i ${number} (or open ${host}) to look around.`
        : `Type open ${host} to look around.`;
}

/** A refusal: the attack's console line for the code (realism failures), then the line both views share, unless it says the same. */
function refusal(offer, answer, view, mode) {
    const shared = refusalLine(answer, view, offer?.target);
    const aim = aimOf(offer, view, mode);
    const reason = typeof answer.reason === 'string' ? answer.reason : 'no_answer';
    const table = aim?.entry?.failures || FAILURES;
    const template = Object.prototype.hasOwnProperty.call(table, reason) ? table[reason] : '';
    if (!template) return [lineOf(span('[-]', 'bad'), span(` ${shared}`))];
    const finding = answer.finding && typeof answer.finding === 'object' ? answer.finding : aim?.finding;
    const need = answer.need && typeof answer.need === 'object' ? needLine({ label: answer.need.label, met: false }) : '';
    const values = { ...(aim?.values || {}), ...(aim ? { host: runName(aim.row) } : {}), reason: falseReason(finding) || '', need };
    const own = fillRealism(template, values);
    const lines = [bracketed(own)];
    if (!own.includes(shared)) lines.push([span(shared, 'bad')]);
    return lines;
}

export function result(offer, answer, view, mode = null) {
    if (answer === null || answer === undefined || typeof answer !== 'object') return [note(REQUEST_FAILED_TEXT)];
    if (answer.success === false) {
        if (offer?.action === 'use' || offer?.action === 'confirm') return refusal(offer, answer, view, mode);
        return [lineOf(span('[-]', 'bad'), span(` ${refusalLine(answer, view, offer?.target)}`))];
    }
    if (offer?.action === 'confirm') return confirmResult(offer, answer, view);
    if (offer?.action === 'use') return useSuccess(offer, answer, view, mode);
    return [];
}
